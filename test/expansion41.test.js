import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";
import { CONTINUANCE_RUN_FLOOR, manualResetChainReady } from "../tools/simulation-policy.mjs";

const fresh = () => E.createState(0);

function earnedWard(level = 1, epochs = 0) {
  const s = fresh();
  s.conv = 1;
  s.unlocks.continuance = 1;
  s.continuance = level;
  s.epochs = epochs;
  return s;
}

// ---- schema, migration and numerical hygiene ------------------------------

test("v41 adds the Continuance ward and epoch ledger without a new reset rung", () => {
  assert.equal(C.SAVE_VERSION, 41);
  const s = fresh();
  assert.equal(s.continuance, 0);
  assert.equal(s.epochs, 0);
  assert.equal(E.UNLOCK_IDS.includes("continuance"), true);
  assert.equal(E.unlockLabel("continuance"), "Aetheric Continuance");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v40 payload migrates to v41 with clean Continuance defaults", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 40;
  old.conv = 1;
  delete old.continuance;
  delete old.epochs;
  const step = migrateForTest(old);
  assert.equal(step.v, 41);
  assert.equal(step.continuance, 0);
  assert.equal(step.epochs, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.continuanceLevel(back), 0);
  assert.equal(E.continuanceEpochs(back), 0);
  assert.equal(E.continuanceUnlocked(back), true);
});

test("Continuance round-trips through save/load and clamps tampered counters", () => {
  const s = earnedWard(3, 42);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.continuanceLevel(back), 3);
  assert.equal(E.continuanceEpochs(back), 42);
  assert.equal(E.continuanceUnlocked(back), true);

  const raw = JSON.parse(serialize(s));
  raw.continuance = 999;
  raw.epochs = 1e20;
  const clamped = deserialize(JSON.stringify(raw));
  assert.ok(clamped);
  assert.equal(E.continuanceLevel(clamped), C.CONTINUANCE_MAX_LEVELS);
  assert.equal(E.continuanceEpochs(clamped), C.CONTINUANCE_EPOCH_MAX);
});

test("a payload with no Convergence evidence cannot claim ward progress", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.continuance = C.CONTINUANCE_MAX_LEVELS;
  raw.epochs = 1000;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.continuanceLevel(back), 0);
  assert.equal(E.continuanceEpochs(back), 0);
  assert.equal(E.continuanceUnlocked(back), false);
  assert.equal(E.continuanceEpochMult(back).toString(), "1");
});

// ---- purchase, gating and the permanent Aether factor ---------------------

test("Continuance is locked before the first Convergence and buys atomically after it", () => {
  const locked = fresh();
  assert.equal(E.continuanceUnlocked(locked), false);
  assert.equal(E.continuanceCarry(locked), 0);
  assert.deepEqual(E.buyContinuance(locked), { ok: false, reason: "locked" });

  const s = earnedWard(0);
  // Use balances near the price so the test observes the deduction rather than
  // Decimal's intentional significant-digit rounding at 1e700 versus 1e610.
  s.aether = D("2e610");
  s.axioms = D("2e3");
  const aether = s.aether;
  const axioms = s.axioms;
  const cost = E.continuanceCost(s);
  assert.equal(E.canContinuance(s), true);
  assert.equal(E.buyContinuance(s).ok, true);
  assert.equal(E.continuanceLevel(s), 1);
  assert.equal(E.continuanceCarry(s), C.CONTINUANCE_CARRY_PER_LEVEL);
  assert.ok(s.aether.lt(aether));
  assert.ok(s.axioms.lt(axioms));
  assert.ok(cost.aether.gt(0));

  const poor = earnedWard(0);
  poor.aether = D("1e700");
  poor.axioms = D(0);
  assert.deepEqual(E.buyContinuance(poor), { ok: false, reason: "cost" });
  assert.equal(E.continuanceLevel(poor), 0);
});

test("the epoch ledger feeds globalMult and the ward has a finite cap", () => {
  const s = earnedWard(1, 0);
  const before = E.globalMult(s, 0);
  s.epochs = 100;
  assert.equal(E.continuanceEpochMult(s).toString(), D(2).toString());
  assert.ok(E.globalMult(s, 0).gt(before));
  s.continuance = C.CONTINUANCE_MAX_LEVELS;
  assert.deepEqual(E.buyContinuance(s), { ok: false, reason: "max" });
  assert.equal(E.continuanceCarry(s), 0.18);
  assert.equal(E.canContinuance(s), false);
});

// ---- Convergence inheritance versus ordinary reset wipes -----------------

test("Convergence carries actual stack and banks logarithmic run-depth epochs", () => {
  const s = earnedWard(2, 10);
  s.runSeconds = 600;
  s.gens[0] = 100;
  s.gens[1] = 40;
  s.echoTotal = E.convergenceReq(s);
  const result = E.converge(s);
  assert.equal(result.ok, true);
  assert.equal(s.gens[0], 6); // floor(100 * 6%)
  assert.equal(s.gens[1], 2); // floor(40 * 6%)
  // level 2 x (1 + floor(log10(1 + 600/60))) = 4 epochs
  assert.equal(E.continuanceEpochs(s), 14);
  assert.equal(E.continuanceEpochMult(s).toString(), D("1.14").toString());
});

test("zero-length resets do not mint epochs and ordinary resets keep old wipes", () => {
  const zero = earnedWard(2, 5);
  zero.runSeconds = 0;
  zero.gens[0] = 100;
  zero.echoTotal = E.convergenceReq(zero);
  assert.equal(E.converge(zero).ok, true);
  assert.equal(E.continuanceEpochs(zero), 5);
  assert.equal(zero.gens[0], 6);

  const ordinary = earnedWard(2, 5);
  ordinary.runSeconds = 600;
  ordinary.gens[0] = 100;
  ordinary.runAether = E.ascensionReq(ordinary);
  assert.equal(E.ascend(ordinary).ok, true);
  assert.equal(ordinary.gens[0], 0);
  assert.equal(E.continuanceEpochs(ordinary), 5);
});

test("manual reset routing holds a disclosed zero-length run for one real tick", () => {
  // The simulator imports this exact predicate around its deepest-first chain.
  // Early-game behavior stays unchanged before disclosure; a fresh disclosed
  // reset cannot immediately trigger another reset without a production tick.
  const locked = fresh();
  locked.runSeconds = 0;
  assert.equal(manualResetChainReady(locked, false), true);

  const disclosed = earnedWard(1);
  disclosed.runSeconds = 0;
  assert.equal(manualResetChainReady(disclosed, true), false);
  disclosed.runSeconds = CONTINUANCE_RUN_FLOOR - 0.5;
  assert.equal(manualResetChainReady(disclosed, true), false);
  disclosed.runSeconds = CONTINUANCE_RUN_FLOOR;
  assert.equal(manualResetChainReady(disclosed, true), true);
  disclosed.runSeconds = Number.NaN;
  assert.equal(manualResetChainReady(disclosed, true), false);
});

test("Convergence inheritance quarantines invalid counts and preserves the tier array", () => {
  const s = earnedWard(1, 0);
  s.runSeconds = 60;
  s.gens[0] = Number.NaN;
  s.gens[1] = -4;
  s.gens[2] = Number.POSITIVE_INFINITY;
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.converge(s).ok, true);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.ok(s.gens.every((n) => Number.isFinite(n) && n >= 0));
  assert.equal(s.gens[0], 0);
  assert.equal(s.gens[1], 0);
  assert.equal(s.gens[2], 0);
});

// ---- UI disclosure and source hooks --------------------------------------

function stubEl(id = "") {
  const classes = new Set();
  return {
    id, innerHTML: "", textContent: "", dataset: {},
    classList: {
      toggle(name, on) {
        const want = on === undefined ? !classes.has(name) : !!on;
        if (want) classes.add(name); else classes.delete(name);
      },
      add: (n) => classes.add(n),
      remove: (n) => classes.delete(n),
      contains: (n) => classes.has(n),
    },
    addEventListener() {},
    querySelectorAll(sel) {
      if (sel !== ".tab") return [];
      return [...this.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => ({
        dataset: { tab: m[1] }, classList: { toggle() {} },
      }));
    },
  };
}

const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) els.set(id, stubEl(id));
  return els.get(id);
};
globalThis.document = { getElementById: getEl, addEventListener() {}, querySelectorAll: () => [] };
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout };
const { UI } = await import("../js/ui.js");
const anyAction = new Proxy({}, { get: () => () => {} });
const render = (state, tab) => {
  const ui = new UI(state, anyAction);
  ui.tab = tab;
  ui.renderView();
  ui.renderHeader(1000);
  return ui.el.view.innerHTML;
};

test("Continuance is progressively disclosed and exposes a real purchase control", () => {
  const locked = render(fresh(), "continuance");
  assert.match(locked, /Aetheric Continuance/);
  assert.match(locked, /first Convergence/);
  assert.doesNotMatch(locked, /data-action="buy-continuance"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="continuance"/);

  const s = earnedWard(0);
  s.aether = D("1e700");
  s.axioms = D("1e100");
  E.syncUnlocks(s);
  const html = render(s, "continuance");
  assert.match(html, /data-action="buy-continuance"/);
  assert.match(render(s, "permanent"), /data-section="continuance"/);
  assert.equal(getEl("res-continuance").classList.contains("hidden"), false);
  assert.match(getEl("continuanceSub").textContent, /L0 · 0% carry · 0 epochs/);

  s.continuance = 2;
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.match(getEl("continuanceSub").textContent, /L2 · 6% carry · 0 epochs/);
  assert.equal(getEl("res-continuance").classList.contains("is-warded"), true);
});

test("the internal codename and reduced-motion styling stay out of player copy", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*41/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /continuance-hold/);
  assert.match(css, /\.row\[data-layer="continuance"\]\.afford\s*\{[^}]*animation: none/s);
});
