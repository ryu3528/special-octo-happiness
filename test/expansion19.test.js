import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

function fresh() {
  return E.createState(0);
}

// ---- New content presence --------------------------------------------------

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.eschatons.toString(), "0");
  assert.equal(s.eschatonTotal.toString(), "0");
  assert.equal(s.eschaton, 0);
  assert.equal(s.verdicts.length, C.ESCHATON_VERDICTS.length);
  assert.ok(s.verdicts.every((x) => x === 0));
  assert.equal(s.relays.length, C.RELAYS.length);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
  assert.equal(s.resGens.length, C.RES_COUNT);
});

test("the Eschaton generator tiers extend the ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 28);
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const curr = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(curr < prev, `tier ${i} value ${curr} < tier ${i - 1} value ${prev}`);
  }
});

test("the Eschaton tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  for (let i = 26; i < C.GEN_COUNT; i++) {
    s.aether = D("1e200");
    const r = E.buyGen(s, i, 5);
    assert.ok(r.ok, `buy tier ${i}`);
    assert.equal(s.gens[i], 5);
    assert.ok(E.genAetherOutput(s, i).gt(0));
    assert.ok(E.genFluxOutput(s, i).gt(0));
    assert.ok(E.buyUpg(s, i).ok);
    assert.ok(E.genAetherOutput(s, i).gt(0));
    s.aether = D("1e200");
    assert.ok(E.buyConduit(s, i, 1).ok);
    assert.ok(E.conduitAetherMult(s, i).gt(1));
  }
});

test("the deep resonator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.RES_COUNT >= 14);
  for (let i = 1; i < C.RES_COUNT; i++) {
    const prev = C.RESONATORS[i - 1].res / C.RESONATORS[i - 1].baseCost;
    const curr = C.RESONATORS[i].res / C.RESONATORS[i].baseCost;
    assert.ok(curr < prev, `resonator ${i} value ${curr} < resonator ${i - 1} value ${prev}`);
  }
});

// ---- Eschaton reset layer ---------------------------------------------------

test("Eschaton keeps the sharp threshold and multiplier invariant", () => {
  assert.equal(C.ESCHATON_GAIN_EXP * C.ESCHATON_MULT_EXP, 1);
  // The requirement step continues the deep layers' +24 exponent progression.
  assert.equal(Math.round(Math.log10(C.ESCHATON_REQ_MULT) - Math.log10(C.HORIZON_REQ_MULT)), 24);
  assert.equal(C.ESCHATON_REQ_HORIZON_BASE, 1e24);
});

test("Eschaton uses lifetime Horizons, not banked Horizons", () => {
  const s = fresh();
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  assert.ok(E.canEschaton(s));
  s.horizonTotal = D(0);
  s.horizons = D(C.ESCHATON_REQ_HORIZON_BASE);
  assert.ok(!E.canEschaton(s));
});

test("Eschaton gain ignores overshoot", () => {
  const s = fresh();
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  const g1 = E.eschatonGain(s);
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE).mul("1e100");
  const g2 = E.eschatonGain(s);
  assert.equal(g1.toString(), g2.toString());
});

test("Eschaton wipes every lower layer but preserves its investments", () => {
  const s = fresh();
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  s.horizons = D(5);
  s.horizon = 3;
  s.summitTotal = D(9);
  s.aether = D(1e6);
  s.gens[0] = 10;
  s.mirrors[0] = 2;
  s.verdicts[0] = 1;
  const r = E.eschaton(s);
  assert.ok(r.ok);
  assert.equal(s.horizons.toString(), "0");
  assert.equal(s.horizonTotal.toString(), "0");
  assert.equal(s.horizon, 0);
  assert.equal(s.summitTotal.toString(), "0");
  assert.equal(s.summit, 0);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.gens[0], 0);
  // Shops are permanent - mirrors and verdicts survive the reset
  assert.equal(s.mirrors[0], 2);
  assert.equal(s.verdicts[0], 1);
  assert.ok(s.eschatons.gt(0));
  assert.ok(s.eschatonTotal.gt(0));
  assert.equal(s.eschaton, 1);
});

test("a Horizon reset does not wipe Eschatons or Verdicts", () => {
  const s = fresh();
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  s.eschatons = D(7);
  s.eschatonTotal = D(11);
  s.eschaton = 2;
  s.verdicts[0] = 3;
  const r = E.horizon(s);
  assert.ok(r.ok);
  assert.equal(s.eschatons.toString(), "7");
  assert.equal(s.eschatonTotal.toString(), "11");
  assert.equal(s.eschaton, 2);
  assert.equal(s.verdicts[0], 3);
});

test("a failed Eschaton leaves every balance untouched", () => {
  const s = fresh();
  s.horizons = D(5);
  const before = s.horizons.toString();
  const r = E.eschaton(s);
  assert.ok(!r.ok);
  assert.equal(s.horizons.toString(), before);
});

test("lifetime Eschatons multiply Aether and spending cannot weaken it", () => {
  const s = fresh();
  s.eschatons = D(100);
  s.eschatonTotal = D(100);
  s.gens[0] = 1;
  const before = E.aetherPS(s, 0);
  s.aether = D("1e1200");
  assert.ok(E.buyVerdict(s, 0).ok);
  const after = E.aetherPS(s, 0);
  assert.ok(after.gt(before));
  assert.ok(s.eschatonTotal.gte(100));
});

// ---- Eschaton Verdicts shop -------------------------------------------------

test("Verdict prices grow on both currencies and purchases are atomic", () => {
  const s = fresh();
  s.aether = D("1e1200");
  s.eschatons = D("1e1200");
  s.eschatonTotal = s.eschatons;
  const c1 = E.verdictCost(s, 0);
  assert.ok(E.buyVerdict(s, 0).ok);
  const c2 = E.verdictCost(s, 0);
  assert.ok(c2.aether.gt(c1.aether));
  assert.ok(c2.eschatons.gt(c1.eschatons));
  // Atomic: can't buy with only one currency
  s.aether = D(0);
  s.eschatons = D("1e1200");
  const r = E.buyVerdict(s, 0);
  assert.ok(!r.ok);
  assert.equal(s.verdicts[0], 1, "failed purchase must not add a level");
});

test("every Verdict feeds a real route back to Aether", () => {
  for (const v of C.ESCHATON_VERDICTS) {
    const valid = ["aether", "flux", "resonance", "condense", "prestige", "horizon"].includes(v.id);
    assert.ok(valid, `Verdict ${v.id} has valid effect id`);
  }
});

test("Verdict cost curves outgrow every effect and indices are validated", () => {
  assert.ok(C.VERDICT_AETHER_COST_MULT > 2);
  assert.ok(C.VERDICT_ESCHATON_COST_MULT > 2);
  for (const v of C.ESCHATON_VERDICTS) assert.ok(v.power <= 2);
  assert.throws(() => E.verdictCost(fresh(), -1));
  assert.throws(() => E.verdictCost(fresh(), C.ESCHATON_VERDICTS.length));
  assert.throws(() => E.buyVerdict(fresh(), -1));
});

test("a finite paired budget buys only a bounded Verdict stack", () => {
  const s = fresh();
  s.aether = D("1e1200");
  s.eschatons = D("1e1200");
  s.eschatonTotal = s.eschatons;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.ESCHATON_VERDICTS.length; i++) {
      const cost = E.verdictCost(s, i);
      if (s.aether.gte(cost.aether) && s.eschatons.gte(cost.eschatons)) {
        E.buyVerdict(s, i);
        levels++;
        bought = true;
        break;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 10000, `bounded stack, got ${levels}`);
});

test("Verdict of the Horizon feeds the Horizon reward - and only that reward", () => {
  const s = fresh();
  const horizonBefore = E.horizonGain(s);
  const eschatonBefore = E.eschatonGain(s);
  const summitBefore = E.summitGain(s);
  s.verdicts[5] = 5;
  assert.ok(E.horizonGain(s).gt(horizonBefore), "Horizon feeder lifts Horizon gain");
  assert.equal(E.eschatonGain(s).toString(), eschatonBefore.toString(), "feeder must not double-dip into Eschaton gain");
  assert.equal(E.summitGain(s).toString(), summitBefore.toString(), "feeder must not leak into the Summit reward");
});

test("Verdict tracks are wired into every production route", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.resGens[0] = 10;
  const fluxBefore = E.fluxPS(s);
  const resBefore = E.resonancePS(s);
  const condenseBefore = E.condenseGain(s, 0);
  s.verdicts[1] = 3; // flux
  s.verdicts[2] = 3; // resonance
  s.verdicts[3] = 3; // condense
  assert.ok(E.fluxPS(s).gt(fluxBefore));
  assert.ok(E.resonancePS(s).gt(resBefore));
  assert.ok(E.condenseGain(s, 0).gt(condenseBefore));
  // Recurrence lifts reset rewards at the bottom of the ladder too
  const ascBefore = E.ascensionGain(s);
  s.verdicts[4] = 3;
  assert.ok(E.ascensionGain(s).gt(ascBefore));
});

// ---- Relay and automation ---------------------------------------------------

test("a ready Eschaton blocks the Horizon relay until its own relay exists", () => {
  const s = fresh();
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  s.relays[E.relayIndex("horizon")] = 1;
  E.runAutomation(s, 0);
  assert.equal(s.horizon, 0, "shallower relay must not fire beneath a ready Eschaton");
  assert.equal(s.eschaton, 0);
});

test("the Eschaton Relay fires deepest-first after the run-age floor", () => {
  const s = fresh();
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  s.relays[E.relayIndex("eschaton")] = 1;
  // Below the floor: no reset yet.
  s.runSeconds = 0;
  E.runAutomation(s, 0);
  assert.equal(s.eschaton, 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 0);
  assert.equal(s.eschaton, 1);
  assert.equal(s.horizonTotal.toString(), "0", "Eschaton wipes the Horizon cycle");
});

// ---- Save migration ---------------------------------------------------------

test("v18 saves migrate forward, insert the Eschaton slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 18;
  delete old.eschatons;
  delete old.eschatonTotal;
  delete old.eschaton;
  delete old.verdicts;
  old.horizons = "7";
  old.horizonTotal = "9";
  old.horizon = 2;
  old.mirrors[0] = 3;
  old.gens = old.gens.slice(0, 26);
  old.resGens = old.resGens.slice(0, 12);
  const legacyOrder = C.RELAYS.filter((r) => r.id !== "eschaton" && r.id !== "firmament" && r.id !== "lattice");
  assert.equal(legacyOrder.length, 24, "v18 payloads carry twenty-four relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "horizon", "summit", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "eschaton"), false, "the new slot starts empty");
  for (const id of ["prime", "horizon", "summit", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.horizons.toString(), "7");
  assert.equal(back.horizonTotal.toString(), "9");
  assert.equal(back.horizon, 2);
  assert.equal(back.mirrors[0], 3);
  assert.equal(back.eschatons.toString(), "0");
  assert.equal(back.eschatonTotal.toString(), "0");
  assert.equal(back.eschaton, 0);
  assert.ok(back.verdicts.every((x) => x === 0));
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[26], 0, "new generator tiers pad to zero");
  assert.equal(back.gens[27], 0);
  assert.equal(back.resGens.length, C.RES_COUNT);
  assert.equal(back.resGens[12], 0, "new resonator tiers pad to zero");
});

test("v17 saves chain through both deep relay insertions", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 17;
  for (const f of ["horizons", "horizonTotal", "horizon", "mirrors", "eschatons", "eschatonTotal", "eschaton", "verdicts"]) {
    delete old[f];
  }
  const v17Order = C.RELAYS.filter((r) => !["horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(v17Order.length, 23, "v17 payloads carry twenty-three relay entries");
  old.relays = v17Order.map(() => 0);
  old.relays[v17Order.findIndex((r) => r.id === "summit")] = 1;
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "summit"), true);
  assert.equal(E.relayOwned(back, "horizon"), false);
  assert.equal(E.relayOwned(back, "eschaton"), false);
});

test("Eschaton fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.eschatons = D(42);
  s.eschatonTotal = D(100);
  s.eschaton = 3;
  s.verdicts[0] = 5;
  const raw = serialize(s);
  const parsed = JSON.parse(raw);
  parsed.eschatons = "not a number";
  parsed.eschatonTotal = { m: -5, e: 3 };
  parsed.eschaton = -5;
  parsed.verdicts = [-1, "x", null, 999, 4, 5];
  const back = deserialize(JSON.stringify(parsed));
  assert.ok(back);
  assert.equal(back.eschatons.toString(), "0");
  assert.equal(back.eschatonTotal.toString(), "0");
  assert.equal(back.eschaton, 0);
  assert.deepEqual(back.verdicts, [0, 0, 0, 999, 4, 5]);
});

test("the Eschaton multiplier is part of the global chain", () => {
  const s = fresh();
  s.gens[0] = 1;
  const base = E.aetherPS(s, 0);
  s.eschatonTotal = D(100);
  const boosted = E.aetherPS(s, 0);
  assert.ok(boosted.gt(base));
  const expected = D(1).add(D(100)).pow(C.ESCHATON_MULT_EXP);
  assert.ok(boosted.div(base).gt(expected.mul(0.99)));
});
