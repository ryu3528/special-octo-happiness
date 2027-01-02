import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earned(level = 0, turns = 800) {
  const s = fresh();
  s.zenith = 1;
  s.unlocks.recurrence = 1;
  s.unlocks.continuance = 1;
  s.turns = turns;
  s.recurrence = level;
  return s;
}

// ---- schema, migration and validation ------------------------------------

test("v47 adds the Recurrence without adding a reset rung, shop or relay", () => {
  assert.ok(C.SAVE_VERSION >= 47);
  const s = fresh();
  assert.equal(s.recurrence, 0);
  assert.equal(s.turns, 0);
  assert.equal(E.UNLOCK_IDS.includes("recurrence"), true);
  assert.equal(E.unlockLabel("recurrence"), "Aetheric Recurrence");
  assert.equal(E.unlockNeed("recurrence"), "reach Zenith once");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v46 payload migrates to v47 with zero recurrence and preserved progress", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 46;
  old.zenith = 1;
  old.reliquary = 2;
  old.relicTier = 3;
  old.chronicle = 1;
  old.epochs = 1234;
  old.unlocks.continuance = 1;
  old.unlocks.reliquary = 1;
  old.unlocks.chronicle = 1;
  delete old.recurrence;
  delete old.turns;
  const step = migrateForTest(old);
  assert.equal(step.v, 47);
  assert.equal(step.recurrence, 0);
  assert.equal(step.turns, 0);
  assert.equal(step.chronicle, 1);
  assert.equal(step.reliquary, 2);
  assert.equal(step.epochs, 1234);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.reliquaryLevel(back), 2);
  assert.equal(E.chronicleLevel(back), 1);
  assert.equal(E.recurrenceLevel(back), 0);
  assert.equal(E.recurrenceTurns(back), 0);
  assert.equal(E.continuanceEpochs(back), 1234);
});

test("the Recurrence round-trips and clamps tampered claims", () => {
  const s = earned(3);
  const payload = JSON.parse(serialize(s));
  assert.equal(payload.recurrence, 3);
  assert.equal(payload.turns, 800);
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(E.recurrenceLevel(back), 3);
  assert.equal(E.recurrenceTurns(back), 800);
  assert.equal(E.recurrenceUnlocked(back), true);

  payload.recurrence = 999999999;
  payload.turns = 999999999999;
  const clamped = deserialize(JSON.stringify(payload));
  assert.ok(clamped);
  assert.equal(E.recurrenceLevel(clamped), C.RECURRENCE_MAX_LEVELS);
  assert.equal(E.recurrenceTurns(clamped), C.RECURRENCE_TURNS_MAX);

  payload.recurrence = -20;
  payload.turns = -5;
  const negative = deserialize(JSON.stringify(payload));
  assert.ok(negative);
  assert.equal(E.recurrenceLevel(negative), 0);
  assert.equal(E.recurrenceTurns(negative), 0);
});

test("turns counted before the first Zenith survive a reload", () => {
  // A pre-Zenith player has Convergence evidence (the Continuance record), so
  // the turn ledger is retained even though no stitch can be bought yet.
  const s = fresh();
  s.conv = 12;
  s.turns = 340;
  s.unlocks.continuance = 1;
  const back = deserialize(JSON.stringify(JSON.parse(serialize(s))));
  assert.ok(back);
  assert.equal(E.recurrenceTurns(back), 340);
  assert.equal(E.recurrenceLevel(back), 0);
  assert.equal(E.recurrenceUnlocked(back), false);
  assert.ok(E.recurrencePrestige(back).eq(1));
});

test("a lone forged flag or recurrence claim cannot mint testimony", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.recurrence = 6;
  raw.turns = 900;
  raw.unlocks.recurrence = 1;
  raw.unlocks.continuance = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.recurrenceLevel(back), 0);
  assert.equal(back.unlocks.recurrence, 0);
  assert.equal(E.recurrenceUnlocked(back), false);
  assert.ok(E.recurrencePrestige(back).eq(1));

  // And with no Convergence evidence either, the forged turns are dropped.
  const bare = JSON.parse(serialize(fresh()));
  bare.recurrence = 6;
  bare.turns = 900;
  const bareBack = deserialize(JSON.stringify(bare));
  assert.ok(bareBack);
  assert.equal(E.recurrenceTurns(bareBack), 0);
});

test("a lifetime deep total is direct evidence after cycle counters reset", () => {
  const raw = JSON.parse(serialize(earned(4)));
  raw.zenith = 0;
  raw.eternityTotal = D(1).toJSON();
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.recurrenceLevel(back), 4);
  assert.equal(E.recurrenceTurns(back), 800);
  assert.equal(E.recurrenceUnlocked(back), true);
});

test("evidence from the deepest reached rung survives shallower wipes", () => {
  for (const mutate of [
    (s) => { s.apexTotal = D(1); },
    (s) => { s.firmament = 2; },
    (s) => { s.ultimaTotal = D(1); },
    (s) => { s.loom = 1; },
  ]) {
    const s = earned(2, 100);
    mutate(s);
    s.zenith = 0;
    assert.equal(E.recurrenceUnlocked(s), true);
    assert.ok(E.recurrencePrestige(s).gt(1));
  }
  assert.equal(E.recurrenceUnlocked(fresh()), false);
  assert.ok(E.recurrencePrestige(null).eq(1));
});

// ---- gating, pricing and atomic purchase ----------------------------------

test("the Recurrence stays locked until a Zenith is actually earned", () => {
  const locked = fresh();
  assert.equal(E.recurrenceUnlocked(locked), false);
  assert.equal(E.canRecurrence(locked), false);
  assert.deepEqual(E.buyRecurrence(locked), { ok: false, reason: "locked" });

  const deep = fresh();
  deep.eternityTotal = D(1);
  deep.aether = D("1e600");
  deep.zeniths = D("1e9");
  assert.equal(E.reliquaryEarned(deep), true);
  assert.equal(E.buyRecurrence(deep).ok, true);
  assert.equal(E.recurrenceLevel(deep), 1);
});

test("recurrence prices are geometric in both currencies and value per level falls", () => {
  const prices = [];
  for (let level = 0; level < 5; level++) prices.push(E.recurrenceCost(earned(level)));
  for (let level = 0; level < prices.length - 1; level++) {
    assert.ok(prices[level].aether.mul(D(C.RECURRENCE_AETHER_MULT)).eq(prices[level + 1].aether));
    assert.ok(prices[level].zeniths.mul(D(C.RECURRENCE_ZENITH_MULT)).eq(prices[level + 1].zeniths));
  }
  let previous = Infinity;
  for (let level = 0; level < prices.length; level++) {
    // A fixed counted-turn ledger at every level: the linear voice cannot
    // chase a geometric price, so value per level must fall monotonically.
    const value = D((level + 1) * C.RECURRENCE_POWER * 800)
      .div(prices[level].aether).log10().toNumber();
    assert.ok(value < previous, `value falls at level ${level}`);
    previous = value;
  }
});

test("recurrence purchase is atomic in Aether and banked Zeniths", () => {
  const s = earned(0);
  const cost = E.recurrenceCost(s);
  s.aether = cost.aether.mul(2);
  s.zeniths = D(0);
  assert.deepEqual(E.buyRecurrence(s), { ok: false, reason: "cost" });
  assert.ok(s.aether.eq(cost.aether.mul(2)), "aether is not charged alone");
  assert.equal(E.recurrenceLevel(s), 0);

  s.zeniths = cost.zeniths;
  const bought = E.buyRecurrence(s);
  assert.equal(bought.ok, true);
  assert.equal(E.recurrenceLevel(s), 1);
  assert.ok(s.aether.eq(cost.aether));
  assert.ok(s.zeniths.isZero());
  assert.equal(s.unlocks.recurrence, 1);
});

// ---- exact prestige, permanence, bounds and reset scope -------------------

test("prestige is an exact linear function of level and counted turns", () => {
  const s = earned(2, 800);
  assert.ok(E.recurrencePrestige(s).eq(D(1).add(D(C.RECURRENCE_POWER * 2 * 800))));

  const empty = earned(3, 0);
  assert.ok(E.recurrencePrestige(empty).eq(1), "an empty ledger testifies nothing");

  const unstitch = earned(0, 800);
  assert.ok(E.recurrencePrestige(unstitch).eq(1), "no stitch, no voice");
});

test("only Convergence counts a turn; deeper resets never uncount one", () => {
  const s = earned(1, 10);
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.converge(s).ok, true);
  assert.equal(E.recurrenceTurns(s), 11, "one Convergence, one counted turn");
  assert.equal(E.recurrenceLevel(s), 1);

  // The shallower and deeper resets keep their established wipes and do not
  // add turns of their own.
  const asc = earned(1, 25);
  asc.runAether = E.ascensionReq(asc);
  assert.ok(E.ascensionGain(asc).gt(0));
  assert.equal(E.ascend(asc).ok, true);
  assert.equal(E.recurrenceTurns(asc), 25, "Ascension is not a turn");
});

test("the turn testimony survives the ladder wipe that silences the Reliquary", () => {
  const s = earned(4, 800);
  s.reliquary = 2;
  s.gens[0] = 100000;
  const before = E.recurrencePrestige(s);
  assert.ok(before.gt(1));
  assert.ok(E.reliquaryPrestige(s).gt(1));
  s.gens = new Array(C.GEN_COUNT).fill(0);
  s.amp = 999;
  assert.ok(E.reliquaryPrestige(s).eq(1), "the live voice is silenced");
  assert.ok(E.recurrencePrestige(s).eq(before), "the counted voice is not");
  assert.equal(E.recurrenceLevel(s), 4);
});

test("invalid turn ledgers never produce negative, NaN or infinite prestige", () => {
  for (const bad of [Number.NaN, -4, Number.POSITIVE_INFINITY, 2.5, "many"]) {
    const s = earned(3);
    s.turns = bad;
    const prestige = E.recurrencePrestige(s);
    assert.ok(Number.isFinite(prestige.m) && Number.isFinite(prestige.e) && prestige.gte(1), `turns ${bad}`);
    assert.ok(prestige.eq(1), `turns ${bad} testifies nothing`);
  }
  const capped = earned(1, 1e12);
  assert.ok(E.recurrencePrestige(capped).eq(
    D(1).add(D(C.RECURRENCE_POWER * C.RECURRENCE_TURNS_MAX))
  ), "the ledger itself is clamped by the turn cap");
});

test("a forged turn ledger without the Continuance disclosure testifies nothing", () => {
  const s = earned(2, 800);
  delete s.unlocks.continuance;
  s.conv = 0;
  s.axioms = D(0);
  s.axiomTotal = D(0);
  assert.equal(E.continuanceUnlocked(s), false);
  assert.ok(E.recurrencePrestige(s).eq(1));
});

test("Zenith and deeper gains pay the turn testimony; Apotheosis does not", () => {
  const plain = () => earned(0);

  const zen = plain();
  zen.zenith = 5;
  zen.luminaryTotal = E.zenithReq(zen);
  const zenPlain = E.zenithGain(zen);
  zen.recurrence = 2;
  const zenPaid = E.zenithGain(zen);
  assert.ok(zenPaid.gte(zenPlain));
  assert.ok(zenPlain.mul(E.recurrencePrestige(zen)).sub(zenPaid).lt(zenPlain),
    "the turned gain is the plain gain times the prestige, floored");

  const inf = plain();
  inf.infinitude = 2;
  inf.eternityTotal = E.infinitudeReq(inf);
  const infPlain = E.infinitudeGain(inf);
  inf.recurrence = 3;
  const infPaid = E.infinitudeGain(inf);
  assert.ok(infPaid.gte(infPlain));
  assert.ok(infPlain.mul(E.recurrencePrestige(inf)).sub(infPaid).lt(infPlain));

  const apo = plain();
  apo.aeonTotal = E.apotheosisReq(apo);
  const apoPlain = E.apotheosisGain(apo);
  apo.recurrence = 4;
  assert.ok(E.apotheosisGain(apo).eq(apoPlain), "the Recurrence speaks only from Zenith upward");
});

test("levels and prestige survive the Zenith and Eternity resets they enlarge", () => {
  const s = earned(2);
  s.luminaryTotal = E.zenithReq(s);
  const before = E.recurrencePrestige(s);
  const gain = E.zenithGain(s);
  assert.equal(E.zenith(s).ok, true);
  assert.ok(s.zeniths.eq(gain), "the Zenith payout itself carries the testimony");
  assert.equal(E.recurrenceLevel(s), 2);
  assert.equal(s.gens[0], 0, "the ladder was emptied");
  assert.ok(E.recurrencePrestige(s).eq(before), "the turn count was not");
  assert.equal(E.recurrenceTurns(s), 800);

  const e = earned(1);
  e.zenithTotal = E.eternityReq(e);
  assert.equal(E.eternity(e).ok, true);
  assert.equal(E.recurrenceLevel(e), 1);
  assert.ok(e.zeniths.isZero(), "Eternity still wipes the banked Zenith price currency");
  assert.ok(E.recurrencePrestige(e).gt(1), "counted turns still testify after Eternity");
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

test("the Recurrence is progressively disclosed with its stitch control", () => {
  const locked = render(fresh(), "recurrence");
  assert.match(locked, /Aetheric Recurrence/);
  assert.match(locked, /first Zenith/);
  assert.doesNotMatch(locked, /data-action="buy-recurrence"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="recurrence"/);

  const s = earned(1);
  const html = render(s, "recurrence");
  assert.match(html, /data-action="buy-recurrence"/);
  assert.match(html, /turns counted/);
  assert.match(render(s, "permanent"), /data-section="recurrence"/);
  assert.equal(getEl("res-recurrence").classList.contains("hidden"), false);
  assert.match(getEl("recurrenceSub").textContent, /turns/);
  assert.equal(getEl("res-recurrence").classList.contains("is-turned"), true);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*47/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /recurrence-stitches/);
  assert.match(css, /\.row\[data-layer="recurrence"\]\.afford\s*\{[^}]*animation: none/s);
});
