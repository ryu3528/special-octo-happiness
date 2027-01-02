import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earnedWard(level = 1, focus = 0) {
  const s = fresh();
  s.conv = 1;
  s.unlocks.continuance = 1;
  s.unlocks.ephemeris = 1;
  s.continuance = level;
  s.continuanceFocus = focus;
  return s;
}

function runningWard(level = 1) {
  const s = earnedWard(level);
  s.gens[0] = 1000;
  s.gens[1] = 1000;
  s.gens[2] = 1000;
  return s;
}

// ---- schema, migration and validation -------------------------------------

test("v42 adds Ephemeris without adding a reset rung, shop or relay", () => {
  assert.equal(C.SAVE_VERSION, 42);
  const s = fresh();
  assert.equal(s.continuanceFocus, 0);
  assert.equal(E.UNLOCK_IDS.includes("ephemeris"), true);
  assert.equal(E.unlockLabel("ephemeris"), "Aetheric Ephemeris");
  assert.equal(E.unlockNeed("ephemeris"), "install a Continuance ward");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v41 payload migrates to v42 with broadcast defaults and preserved wards", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 41;
  old.conv = 1;
  old.continuance = 2;
  old.epochs = 7;
  old.unlocks.continuance = 1;
  delete old.continuanceFocus;
  const step = migrateForTest(old);
  assert.equal(step.v, 42);
  assert.equal(step.continuanceFocus, 0);
  assert.equal(step.continuance, 2);
  assert.equal(step.epochs, 7);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.continuanceLevel(back), 2);
  assert.equal(E.continuanceEpochs(back), 7);
  assert.equal(E.continuanceFocusTier(back), 0);
  assert.equal(E.ephemerisUnlocked(back), true);
});

test("Ephemeris round-trips and clamps a tampered focus tier", () => {
  const s = runningWard(2);
  assert.equal(E.setContinuanceFocus(s, 2).ok, true);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.continuanceFocusTier(back), 2);
  assert.equal(E.ephemerisUnlocked(back), true);

  const raw = JSON.parse(serialize(s));
  raw.continuanceFocus = 999;
  const clamped = deserialize(JSON.stringify(raw));
  assert.ok(clamped);
  assert.equal(E.continuanceFocusTier(clamped), C.GEN_COUNT);
  raw.continuanceFocus = -20;
  const negative = deserialize(JSON.stringify(raw));
  assert.ok(negative);
  assert.equal(E.continuanceFocusTier(negative), 0);
});

test("a lone forged flag or focus claim cannot mint Ephemeris progress", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.continuanceFocus = 4;
  raw.epochs = 100;
  raw.unlocks.ephemeris = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.continuanceFocusTier(back), 0);
  assert.equal(E.continuanceEpochs(back), 0);
  assert.equal(back.unlocks.ephemeris, 0);
  assert.equal(E.ephemerisUnlocked(back), false);
});

test("a legitimate ward keeps disclosure after a deeper reset wipes cycle evidence", () => {
  const raw = JSON.parse(serialize(runningWard(1)));
  raw.conv = 0;
  raw.axioms = D(0).toJSON();
  raw.axiomTotal = D(0).toJSON();
  raw.continuanceFocus = 2;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.continuanceLevel(back), 1);
  assert.equal(E.ephemerisUnlocked(back), true);
  assert.equal(E.continuanceFocusTier(back), 2);
});

// ---- gating and exact routing ---------------------------------------------

test("Ephemeris is locked before a ward and validates focus targets", () => {
  const locked = fresh();
  assert.equal(E.ephemerisUnlocked(locked), false);
  assert.deepEqual(E.setContinuanceFocus(locked, 1), { ok: false, reason: "locked" });
  assert.deepEqual(E.continuanceFocusCandidates(locked), []);

  const s = runningWard(1);
  assert.deepEqual(E.setContinuanceFocus(s, 4), { ok: false, reason: "eligible" });
  assert.deepEqual(E.setContinuanceFocus(s, 999), { ok: false, reason: "tier" });
  assert.equal(E.setContinuanceFocus(s, 1).ok, true);
  assert.equal(E.continuanceFocusTier(s), 1);
  assert.equal(E.broadcastContinuance(s).ok, true);
  assert.equal(E.continuanceFocusTier(s), 0);
});

test("focus transfers only existing carried units and preserves the total up to floors", () => {
  const s = runningWard(1);
  const carry = E.continuanceCarry(s);
  const broadcast = E.continuanceInherited(s, carry, 0);
  const focused = E.continuanceInherited(s, carry, 1);
  assert.deepEqual(broadcast.slice(0, 3), [30, 30, 30]);
  assert.deepEqual(focused.slice(0, 3), [44, 23, 23]);
  assert.equal(E.continuanceFocusTransfer(s, 1), 14);
  const sum = (a) => a.reduce((total, n) => total + n, 0);
  assert.ok(sum(focused) <= sum(broadcast));
  assert.ok(focused[0] > broadcast[0]);
  assert.ok(focused.slice(1).every((n, i) => n <= broadcast[i + 1]));
});

test("the focused-tier cap limits movement without deleting carried units", () => {
  const s = earnedWard(6);
  s.gens = new Array(C.GEN_COUNT).fill(E.MAX_GEN_COUNT);
  const carry = E.continuanceCarry(s);
  const broadcast = E.continuanceInherited(s, carry, 0);
  const focused = E.continuanceInherited(s, carry, 1);
  const sum = (a) => a.reduce((total, n) => total + n, 0);
  assert.equal(focused[0], E.MAX_GEN_COUNT);
  assert.equal(sum(focused), sum(broadcast));
  assert.ok(focused.slice(1).every((n, i) => n <= broadcast[i + 1]));
  assert.ok(E.continuanceFocusTransfer(s, 1) > 0);
});

test("Convergence consumes the armed focus and applies the real inheritance exactly once", () => {
  const s = runningWard(1);
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.setContinuanceFocus(s, 1).ok, true);
  assert.equal(E.converge(s).ok, true);
  assert.deepEqual(s.gens.slice(0, 3), [44, 23, 23]);
  assert.equal(E.continuanceFocusTier(s), 0);

  const broadcast = runningWard(1);
  broadcast.echoTotal = E.convergenceReq(broadcast);
  assert.equal(E.converge(broadcast).ok, true);
  assert.deepEqual(broadcast.gens.slice(0, 3), [30, 30, 30]);
});

test("any reset consumes an armed focus, including a reset without inheritance", () => {
  const s = runningWard(1);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.setContinuanceFocus(s, 1).ok, true);
  assert.equal(E.ascend(s).ok, true);
  assert.equal(E.continuanceFocusTier(s), 0);
  assert.ok(s.gens.every((n) => n === 0));
});

test("invalid counts never produce negative, NaN or infinite inherited stacks", () => {
  const s = runningWard(1);
  s.gens[0] = Number.NaN;
  s.gens[1] = -4;
  s.gens[2] = Number.POSITIVE_INFINITY;
  const inherited = E.continuanceInherited(s, E.continuanceCarry(s), 1);
  assert.equal(inherited.length, C.GEN_COUNT);
  assert.ok(inherited.every((n) => Number.isFinite(n) && n >= 0));
  assert.deepEqual(inherited.slice(0, 3), [0, 0, 0]);
});

// ---- UI disclosure and source hygiene -------------------------------------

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

test("Ephemeris is progressively disclosed with real focus and broadcast controls", () => {
  const locked = render(fresh(), "ephemeris");
  assert.match(locked, /Aetheric Ephemeris/);
  assert.match(locked, /Continuance ward/);
  assert.doesNotMatch(locked, /data-action="focus-continuance"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="ephemeris"/);

  const s = runningWard(1);
  const html = render(s, "ephemeris");
  assert.match(html, /data-action="focus-continuance"/);
  assert.match(html, /Broadcast next reset|Uniform inheritance/);
  assert.match(render(s, "permanent"), /data-section="ephemeris"/);
  assert.equal(getEl("res-ephemeris").classList.contains("hidden"), false);
  assert.match(getEl("ephemerisSub").textContent, /focus transfer/);

  assert.equal(E.setContinuanceFocus(s, 1).ok, true);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-ephemeris").classList.contains("is-armed"), true);
  assert.match(getEl("ephemeris").textContent, /T1/);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*42/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /ephemeris-arm/);
  assert.match(css, /\.row\[data-layer="ephemeris"\]\.afford\s*\{[^}]*animation: none/s);
});
