import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earned(level = 0, epochs = 4000) {
  const s = fresh();
  s.zenith = 1;
  s.unlocks.chronicle = 1;
  s.unlocks.continuance = 1;
  s.epochs = epochs;
  s.chronicle = level;
  return s;
}

// ---- schema, migration and validation ------------------------------------

test("v46 adds the Chronicle without adding a reset rung, shop or relay", () => {
  assert.ok(C.SAVE_VERSION >= 46);
  const s = fresh();
  assert.equal(s.chronicle, 0);
  assert.equal(E.UNLOCK_IDS.includes("chronicle"), true);
  assert.equal(E.unlockLabel("chronicle"), "Aetheric Chronicle");
  assert.equal(E.unlockNeed("chronicle"), "reach Zenith once");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v45 payload migrates to v46 with zero chronicle and preserved progress", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 45;
  old.zenith = 1;
  old.reliquary = 2;
  old.relicTier = 3;
  old.epochs = 1234;
  old.unlocks.continuance = 1;
  old.unlocks.reliquary = 1;
  delete old.chronicle;
  const step = migrateForTest(old);
  assert.equal(step.v, 46);
  assert.equal(step.chronicle, 0);
  assert.equal(step.reliquary, 2);
  assert.equal(step.epochs, 1234);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.reliquaryLevel(back), 2);
  assert.equal(E.chronicleLevel(back), 0);
  assert.equal(E.continuanceEpochs(back), 1234);
});

test("the Chronicle round-trips and clamps tampered claims", () => {
  const s = earned(3);
  const payload = JSON.parse(serialize(s));
  assert.equal(payload.chronicle, 3);
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(E.chronicleLevel(back), 3);
  assert.equal(E.chronicleUnlocked(back), true);

  payload.chronicle = 999999999;
  const clamped = deserialize(JSON.stringify(payload));
  assert.ok(clamped);
  assert.equal(E.chronicleLevel(clamped), C.CHRONICLE_MAX_LEVELS);

  payload.chronicle = -20;
  const negative = deserialize(JSON.stringify(payload));
  assert.ok(negative);
  assert.equal(E.chronicleLevel(negative), 0);
});

test("a lone forged flag or chronicle claim cannot mint testimony", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.chronicle = 6;
  raw.epochs = 4000;
  raw.unlocks.chronicle = 1;
  raw.unlocks.continuance = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.chronicleLevel(back), 0);
  assert.equal(back.unlocks.chronicle, 0);
  assert.equal(E.chronicleUnlocked(back), false);
  assert.ok(E.chroniclePrestige(back).eq(1));
});

test("a lifetime deep total is direct evidence after cycle counters reset", () => {
  const raw = JSON.parse(serialize(earned(4)));
  raw.zenith = 0;
  raw.eternityTotal = D(1).toJSON();
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.chronicleLevel(back), 4);
  assert.equal(E.chronicleUnlocked(back), true);
});

test("evidence from the deepest reached rung survives shallower wipes", () => {
  // A deeper reset zeroes shallower counters and totals, so a player who
  // reached Apex/Firmament keeps evidence only on that deepest rung.
  for (const mutate of [
    (s) => { s.apexTotal = D(1); },
    (s) => { s.firmament = 2; },
    (s) => { s.ultimaTotal = D(1); },
    (s) => { s.loom = 1; },
  ]) {
    const s = earned(2, 100);
    mutate(s);
    s.zenith = 0;
    assert.equal(E.chronicleUnlocked(s), true);
    assert.ok(E.chroniclePrestige(s).gt(1));
  }
  assert.equal(E.chronicleUnlocked(fresh()), false);
  assert.ok(E.chroniclePrestige(null).eq(1));
});

// ---- gating, pricing and atomic purchase ----------------------------------

test("the Chronicle stays locked until a Zenith is actually earned", () => {
  const locked = fresh();
  assert.equal(E.chronicleUnlocked(locked), false);
  assert.equal(E.canChronicle(locked), false);
  assert.deepEqual(E.buyChronicle(locked), { ok: false, reason: "locked" });

  // A deeper lifetime total earns the disclosure on its own.
  const deep = fresh();
  deep.eternityTotal = D(1);
  deep.aether = D("1e600");
  deep.zeniths = D("1e9");
  assert.equal(E.reliquaryEarned(deep), true);
  assert.equal(E.buyChronicle(deep).ok, true);
  assert.equal(E.chronicleLevel(deep), 1);
});

test("chronicle prices are geometric in both currencies and value per level falls", () => {
  const prices = [];
  for (let level = 0; level < 5; level++) prices.push(E.chronicleCost(earned(level)));
  for (let level = 0; level < prices.length - 1; level++) {
    assert.ok(prices[level].aether.mul(D(C.CHRONICLE_AETHER_MULT)).eq(prices[level + 1].aether));
    assert.ok(prices[level].zeniths.mul(D(C.CHRONICLE_ZENITH_MULT)).eq(prices[level + 1].zeniths));
  }
  let previous = Infinity;
  for (let level = 0; level < prices.length; level++) {
    // A fixed banked ledger at every level: the linear voice cannot chase a
    // geometric price, so value per level must fall monotonically.
    const value = D((level + 1) * C.CHRONICLE_POWER * 4000)
      .div(prices[level].aether).log10().toNumber();
    assert.ok(value < previous, `value falls at level ${level}`);
    previous = value;
  }
});

test("chronicle purchase is atomic in Aether and banked Zeniths", () => {
  const s = earned(0);
  const cost = E.chronicleCost(s);
  s.aether = cost.aether.mul(2);
  s.zeniths = D(0);
  assert.deepEqual(E.buyChronicle(s), { ok: false, reason: "cost" });
  assert.ok(s.aether.eq(cost.aether.mul(2)), "aether is not charged alone");
  assert.equal(E.chronicleLevel(s), 0);

  s.zeniths = cost.zeniths;
  const bought = E.buyChronicle(s);
  assert.equal(bought.ok, true);
  assert.equal(E.chronicleLevel(s), 1);
  assert.ok(s.aether.eq(cost.aether));
  assert.ok(s.zeniths.isZero());
  assert.equal(s.unlocks.chronicle, 1);
});

// ---- exact prestige, permanence, bounds and reset scope -------------------

test("prestige is an exact linear function of level and banked epochs", () => {
  const s = earned(2, 4000);
  assert.ok(E.chroniclePrestige(s).eq(D(1).add(D(C.CHRONICLE_POWER * 2 * 4000))));

  const empty = earned(3, 0);
  assert.ok(E.chroniclePrestige(empty).eq(1), "an empty ledger testifies nothing");

  const unlevelled = earned(0, 4000);
  assert.ok(E.chroniclePrestige(unlevelled).eq(1), "no inscription, no voice");
});

test("the banked testimony survives the ladder wipe that silences the Reliquary", () => {
  const s = earned(4, 4000);
  s.reliquary = 2;
  s.gens[0] = 100000;
  const before = E.chroniclePrestige(s);
  assert.ok(before.gt(1));
  assert.ok(E.reliquaryPrestige(s).gt(1));
  s.gens = new Array(C.GEN_COUNT).fill(0);
  s.amp = 999;
  assert.ok(E.reliquaryPrestige(s).eq(1), "the live voice is silenced");
  assert.ok(E.chroniclePrestige(s).eq(before), "the banked voice is not");
  assert.equal(E.chronicleLevel(s), 4);
});

test("invalid epoch ledgers never produce negative, NaN or infinite prestige", () => {
  for (const bad of [Number.NaN, -4, Number.POSITIVE_INFINITY, 2.5, "many"]) {
    const s = earned(3);
    s.epochs = bad;
    const prestige = E.chroniclePrestige(s);
    assert.ok(Number.isFinite(prestige.m) && Number.isFinite(prestige.e) && prestige.gte(1), `epochs ${bad}`);
    assert.ok(prestige.eq(1), `epochs ${bad} testifies nothing`);
  }
  const capped = earned(1, 1e12);
  assert.ok(E.chroniclePrestige(capped).eq(
    D(1).add(D(C.CHRONICLE_POWER * C.CONTINUANCE_EPOCH_MAX))
  ), "the ledger itself is clamped by the shared epoch cap");
});

test("a forged epoch ledger without the Continuance disclosure testifies nothing", () => {
  const s = earned(2, 4000);
  delete s.unlocks.continuance;
  s.conv = 0;
  assert.equal(E.continuanceUnlocked(s), false);
  assert.ok(E.chroniclePrestige(s).eq(1));
});

test("Zenith and deeper gains pay the banked testimony; Apotheosis does not", () => {
  const plain = () => earned(0);

  const zen = plain();
  zen.zenith = 5;
  zen.luminaryTotal = E.zenithReq(zen);
  const zenPlain = E.zenithGain(zen);
  zen.chronicle = 2;
  const zenPaid = E.zenithGain(zen);
  assert.ok(zenPaid.gte(zenPlain));
  assert.ok(zenPlain.mul(E.chroniclePrestige(zen)).sub(zenPaid).lt(zenPlain),
    "the banked gain is the plain gain times the prestige, floored");

  const inf = plain();
  inf.infinitude = 2;
  inf.eternityTotal = E.infinitudeReq(inf);
  const infPlain = E.infinitudeGain(inf);
  inf.chronicle = 3;
  const infPaid = E.infinitudeGain(inf);
  assert.ok(infPaid.gte(infPlain));
  assert.ok(infPlain.mul(E.chroniclePrestige(inf)).sub(infPaid).lt(infPlain));

  const apo = plain();
  apo.aeonTotal = E.apotheosisReq(apo);
  const apoPlain = E.apotheosisGain(apo);
  apo.chronicle = 4;
  assert.ok(E.apotheosisGain(apo).eq(apoPlain), "the Chronicle speaks only from Zenith upward");
});

test("levels and prestige survive the Zenith and Eternity resets they enlarge", () => {
  const s = earned(2);
  s.luminaryTotal = E.zenithReq(s);
  const before = E.chroniclePrestige(s);
  const gain = E.zenithGain(s);
  assert.equal(E.zenith(s).ok, true);
  assert.ok(s.zeniths.eq(gain), "the Zenith payout itself carries the testimony");
  assert.equal(E.chronicleLevel(s), 2);
  assert.equal(s.gens[0], 0, "the ladder was emptied");
  assert.ok(E.chroniclePrestige(s).eq(before), "the ledger was not");
  assert.equal(E.continuanceEpochs(s), 4000);

  const e = earned(1);
  e.zenithTotal = E.eternityReq(e);
  assert.equal(E.eternity(e).ok, true);
  assert.equal(E.chronicleLevel(e), 1);
  assert.ok(e.zeniths.isZero(), "Eternity still wipes the banked Zenith price currency");
  assert.ok(E.chroniclePrestige(e).gt(1), "banked epochs still testify after Eternity");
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

test("the Chronicle is progressively disclosed with its inscription control", () => {
  const locked = render(fresh(), "chronicle");
  assert.match(locked, /Aetheric Chronicle/);
  assert.match(locked, /first Zenith/);
  assert.doesNotMatch(locked, /data-action="buy-chronicle"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="chronicle"/);

  const s = earned(1);
  const html = render(s, "chronicle");
  assert.match(html, /data-action="buy-chronicle"/);
  assert.match(html, /epochs banked/);
  assert.match(render(s, "permanent"), /data-section="chronicle"/);
  assert.equal(getEl("res-chronicle").classList.contains("hidden"), false);
  assert.match(getEl("chronicleSub").textContent, /epochs/);
  assert.equal(getEl("res-chronicle").classList.contains("is-chronicled"), true);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*46/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /chronicle-banks/);
  assert.match(css, /\.row\[data-layer="chronicle"\]\.afford\s*\{[^}]*animation: none/s);
});
