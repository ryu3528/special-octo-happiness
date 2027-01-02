import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earned(level = 0, tier = 1) {
  const s = fresh();
  s.zenith = 1;
  s.unlocks.reliquary = 1;
  s.reliquary = level;
  s.relicTier = tier;
  return s;
}

function testified(count = 100000, level = 2, tier = 1) {
  const s = earned(level, tier);
  s.gens[tier - 1] = count;
  return s;
}

// ---- schema, migration and validation ------------------------------------

test("v45 adds the Reliquary without adding a reset rung, shop or relay", () => {
  assert.ok(C.SAVE_VERSION >= 45);
  const s = fresh();
  assert.equal(s.reliquary, 0);
  assert.equal(s.relicTier, 1);
  assert.equal(E.UNLOCK_IDS.includes("reliquary"), true);
  assert.equal(E.unlockLabel("reliquary"), "Aetheric Reliquary");
  assert.equal(E.unlockNeed("reliquary"), "reach Zenith once");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v44 payload migrates to v45 with zero reliquary and preserved progress", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 44;
  old.residue = 4;
  old.palimpsest = 3;
  old.continuance = 3;
  old.unlocks.continuance = 1;
  old.unlocks.palimpsest = 1;
  old.unlocks.residue = 1;
  delete old.reliquary;
  delete old.relicTier;
  const step = migrateForTest(old);
  assert.equal(step.v, 45);
  assert.equal(step.reliquary, 0);
  assert.equal(step.relicTier, 1);
  assert.equal(step.residue, 4);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.palimpsestLevel(back), 3);
  assert.equal(E.residueLevel(back), 4);
  assert.equal(E.reliquaryLevel(back), 0);
  assert.equal(E.relicTierOf(back), 1);
});

test("the Reliquary round-trips and clamps tampered claims", () => {
  const s = earned(3, 2);
  const payload = JSON.parse(serialize(s));
  assert.equal(payload.reliquary, 3);
  assert.equal(payload.relicTier, 2);
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(E.reliquaryLevel(back), 3);
  assert.equal(E.relicTierOf(back), 2);
  assert.equal(E.reliquaryUnlocked(back), true);

  payload.reliquary = 999999999;
  payload.relicTier = C.GEN_COUNT + 40;
  const clamped = deserialize(JSON.stringify(payload));
  assert.ok(clamped);
  assert.equal(E.reliquaryLevel(clamped), C.RELIQUARY_MAX_LEVELS);
  assert.equal(E.relicTierOf(clamped), 1, "an out-of-range tier falls back to the first tier");

  payload.reliquary = -20;
  payload.relicTier = 0;
  const negative = deserialize(JSON.stringify(payload));
  assert.ok(negative);
  assert.equal(E.reliquaryLevel(negative), 0);
  assert.equal(E.relicTierOf(negative), 1);
});

test("a lone forged flag or reliquary claim cannot mint testimony", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.reliquary = 6;
  raw.relicTier = 5;
  raw.unlocks.reliquary = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.reliquaryLevel(back), 0);
  assert.equal(E.relicTierOf(back), 1);
  assert.equal(back.unlocks.reliquary, 0);
  assert.equal(E.reliquaryEarned(back), false);
  assert.ok(E.reliquaryPrestige(back).eq(1));
});

test("a lifetime deep total is direct evidence after cycle counters reset", () => {
  const raw = JSON.parse(serialize(earned(4, 3)));
  raw.zenith = 0;
  raw.eternityTotal = D(1).toJSON();
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.reliquaryLevel(back), 4);
  assert.equal(E.relicTierOf(back), 3);
  assert.equal(E.reliquaryUnlocked(back), true);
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
    const s = fresh();
    mutate(s);
    assert.equal(E.reliquaryEarned(s), true);
    assert.ok(E.reliquaryPrestige(s).gte(1));
  }
  assert.equal(E.reliquaryEarned(fresh()), false);
  assert.equal(E.reliquaryEarned(null), false);
});

// ---- gating, pricing and atomic purchase ----------------------------------

test("the Reliquary stays locked until a Zenith is actually earned", () => {
  const locked = fresh();
  assert.equal(E.reliquaryUnlocked(locked), false);
  assert.equal(E.canReliquary(locked), false);
  assert.deepEqual(E.buyReliquary(locked), { ok: false, reason: "locked" });
  assert.deepEqual(E.setRelicTier(locked, 2), { ok: false, reason: "locked" });

  // A deeper lifetime total earns the disclosure on its own.
  const deep = fresh();
  deep.eternityTotal = D(1);
  assert.equal(E.reliquaryEarned(deep), true);
  assert.deepEqual(E.setRelicTier(deep, 2), { ok: true, tier: 2 });
});

test("relic election accepts only real tiers and leaves state clean on failure", () => {
  const s = earned(0, 1);
  assert.deepEqual(E.setRelicTier(s, 3), { ok: true, tier: 3 });
  assert.equal(s.unlocks.reliquary, 1);
  for (const bad of [0, -1, C.GEN_COUNT + 1, 2.5, Number.NaN, "third"]) {
    assert.deepEqual(E.setRelicTier(s, bad), { ok: false, reason: "tier" }, `tier ${bad}`);
    assert.equal(E.relicTierOf(s), 3);
  }
});

test("reliquary prices are geometric in both currencies and value per level falls", () => {
  const prices = [];
  for (let level = 0; level < 5; level++) prices.push(E.reliquaryCost(earned(level)));
  for (let level = 0; level < prices.length - 1; level++) {
    assert.ok(prices[level].aether.mul(D(C.RELIQUARY_AETHER_MULT)).eq(prices[level + 1].aether));
    assert.ok(prices[level].zeniths.mul(D(C.RELIQUARY_ZENITH_MULT)).eq(prices[level + 1].zeniths));
  }
  let previous = Infinity;
  for (let level = 0; level < prices.length; level++) {
    // Ten live steps at every level: the linear voice cannot chase a
    // geometric price, so value per level must fall monotonically.
    const value = D((level + 1) * C.RELIQUARY_POWER * 10)
      .div(prices[level].aether).log10().toNumber();
    assert.ok(value < previous, `value falls at level ${level}`);
    previous = value;
  }
});

test("reliquary purchase is atomic in Aether and banked Zeniths", () => {
  const s = earned(0);
  const cost = E.reliquaryCost(s);
  s.aether = cost.aether.mul(2);
  s.zeniths = D(0);
  assert.deepEqual(E.buyReliquary(s), { ok: false, reason: "cost" });
  assert.ok(s.aether.eq(cost.aether.mul(2)), "aether is not charged alone");
  assert.equal(E.reliquaryLevel(s), 0);

  s.zeniths = cost.zeniths;
  const bought = E.buyReliquary(s);
  assert.equal(bought.ok, true);
  assert.equal(E.reliquaryLevel(s), 1);
  assert.ok(s.aether.eq(cost.aether));
  assert.ok(s.zeniths.isZero());
  assert.equal(s.unlocks.reliquary, 1);
});

// ---- exact prestige, silence, bounds and reset scope ----------------------

test("prestige is an exact linear function of level and live steps", () => {
  const s = testified(100000, 2);
  const steps = E.relicSteps(s);
  assert.ok(steps > 0 && steps <= C.GEN_MILESTONE_MAX_STEPS);
  assert.ok(E.reliquaryPrestige(s).eq(D(1).add(D(C.RELIQUARY_POWER * 2 * steps))));

  // A different elected tier reads that tier's own stack.
  const deep = testified(1, 3, 4);
  assert.equal(E.relicSteps(deep), 0);
  deep.gens[0] = 100000;
  assert.equal(E.relicSteps(deep), 0, "only the elected tier testifies");
  deep.gens[3] = 100000;
  assert.ok(E.relicSteps(deep) > 0);
});

test("an emptied ladder silences the testimony until the Relic is rebuilt", () => {
  const s = testified(100000, 4);
  assert.ok(E.reliquaryPrestige(s).gt(1));
  s.gens = new Array(C.GEN_COUNT).fill(0);
  assert.equal(E.relicSteps(s), 0);
  assert.ok(E.reliquaryPrestige(s).eq(1), "levels persist but testify nothing at zero steps");
  assert.equal(E.reliquaryLevel(s), 4);
});

test("invalid Relic stacks never produce negative, NaN or infinite prestige", () => {
  for (const bad of [Number.NaN, -4, Number.POSITIVE_INFINITY, 2.5, "many"]) {
    const s = testified(10, 3);
    s.gens[0] = bad;
    const prestige = E.reliquaryPrestige(s);
    assert.ok(Number.isFinite(prestige.m) && Number.isFinite(prestige.e) && prestige.gte(1), `count ${bad}`);
    assert.ok(E.reliquaryPrestige(s).eq(1), `count ${bad} testifies nothing`);
  }
  const capped = testified(Number.MAX_SAFE_INTEGER, 1);
  assert.ok(E.relicSteps(capped) <= C.GEN_MILESTONE_MAX_STEPS);
});

test("Zenith and deeper gains pay the testimony; Apotheosis does not", () => {
  const plain = () => {
    const s = testified(100000, 0);
    return s;
  };

  const zen = plain();
  zen.zenith = 5;
  zen.luminaryTotal = E.zenithReq(zen);
  const zenPlain = E.zenithGain(zen);
  zen.reliquary = 2;
  const zenPaid = E.zenithGain(zen);
  assert.ok(zenPaid.gte(zenPlain));
  assert.ok(zenPlain.mul(E.reliquaryPrestige(zen)).sub(zenPaid).lt(zenPlain),
    "the testified gain is the plain gain times the prestige, floored");

  const inf = plain();
  inf.infinitude = 2;
  inf.eternityTotal = E.infinitudeReq(inf);
  const infPlain = E.infinitudeGain(inf);
  inf.reliquary = 3;
  const infPaid = E.infinitudeGain(inf);
  assert.ok(infPaid.gte(infPlain));
  assert.ok(infPlain.mul(E.reliquaryPrestige(inf)).sub(infPaid).lt(infPlain));

  const apo = plain();
  apo.aeonTotal = E.apotheosisReq(apo);
  const apoPlain = E.apotheosisGain(apo);
  apo.reliquary = 4;
  assert.ok(E.apotheosisGain(apo).eq(apoPlain), "the Reliquary speaks only from Zenith upward");
});

test("levels and election survive the Zenith and Eternity resets that silence them", () => {
  const s = testified(100000, 2, 2);
  s.luminaryTotal = E.zenithReq(s);
  const plainGain = E.zenithGain({ ...s, reliquary: 0 });
  const testifiedGain = E.zenithGain(s);
  assert.ok(testifiedGain.gt(plainGain));
  assert.equal(E.zenith(s).ok, true);
  assert.ok(s.zeniths.eq(testifiedGain), "the Zenith payout itself carries the testimony");
  assert.equal(E.reliquaryLevel(s), 2);
  assert.equal(E.relicTierOf(s), 2);
  assert.equal(s.gens[1], 0, "the ladder was emptied");
  assert.ok(E.reliquaryPrestige(s).eq(1), "silenced until rebuilt");

  const e = testified(100000, 1, 1);
  e.zenithTotal = E.eternityReq(e);
  assert.equal(E.eternity(e).ok, true);
  assert.equal(E.reliquaryLevel(e), 1);
  assert.equal(E.relicTierOf(e), 1);
  assert.ok(e.zeniths.isZero(), "Eternity still wipes the banked Zenith price currency");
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

test("the Reliquary is progressively disclosed with election and consecration controls", () => {
  const locked = render(fresh(), "reliquary");
  assert.match(locked, /Aetheric Reliquary/);
  assert.match(locked, /first Zenith/);
  assert.doesNotMatch(locked, /data-action="buy-reliquary"/);
  assert.doesNotMatch(locked, /data-action="elect-relic"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="reliquary"/);

  const s = testified(100000, 1);
  const html = render(s, "reliquary");
  assert.match(html, /data-action="buy-reliquary"/);
  assert.match(html, /data-action="elect-relic"/);
  assert.match(html, /live milestone steps/);
  assert.match(render(s, "permanent"), /data-section="reliquary"/);
  assert.equal(getEl("res-reliquary").classList.contains("hidden"), false);
  assert.match(getEl("reliquarySub").textContent, /steps/);
  assert.equal(getEl("res-reliquary").classList.contains("is-kept"), true);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*45/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /reliquary-keeps/);
  assert.match(css, /\.row\[data-layer="reliquary"\]\.afford\s*\{[^}]*animation: none/s);
});
