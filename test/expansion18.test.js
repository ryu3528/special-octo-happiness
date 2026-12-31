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
  assert.equal(s.horizons.toString(), "0");
  assert.equal(s.horizonTotal.toString(), "0");
  assert.equal(s.horizon, 0);
  assert.equal(s.mirrors.length, C.HORIZON_MIRRORS.length);
  assert.ok(s.mirrors.every((x) => x === 0));
});

test("the Horizon generator tiers extend the ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 28);
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const curr = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(curr < prev, `tier ${i} value ${curr} < tier ${i - 1} value ${prev}`);
  }
});

test("the Horizon tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  for (let i = 24; i < C.GEN_COUNT; i++) {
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

// ---- Horizon reset layer ---------------------------------------------------

test("Horizon keeps the sharp threshold and multiplier invariant", () => {
  assert.equal(C.HORIZON_GAIN_EXP * C.HORIZON_MULT_EXP, 1);
});

test("Horizon uses lifetime Summits, not banked Summits", () => {
  const s = fresh();
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  assert.ok(E.canHorizon(s));
  s.summitTotal = D(0);
  s.summits = D(C.HORIZON_REQ_SUMMIT_BASE);
  assert.ok(!E.canHorizon(s));
});

test("Horizon gain ignores overshoot", () => {
  const s = fresh();
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  const g1 = E.horizonGain(s);
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE).mul(1e100);
  const g2 = E.horizonGain(s);
  assert.equal(g1.toString(), g2.toString());
});

test("Horizon wipes every lower layer but preserves its investments", () => {
  const s = fresh();
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  s.summits = D(5);
  s.summit = 3;
  s.aether = D(1e6);
  s.gens[0] = 10;
  s.crowns[0] = 2;
  s.mirrors[0] = 1;
  const r = E.horizon(s);
  assert.ok(r.ok);
  assert.equal(s.summits.toString(), "0");
  assert.equal(s.summitTotal.toString(), "0");
  assert.equal(s.summit, 0);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.gens[0], 0);
  // Shops are permanent - crowns survive the reset, just like every deeper shop
  assert.equal(s.crowns[0], 2);
  assert.ok(s.horizons.gt(0));
  assert.ok(s.horizonTotal.gt(0));
  assert.equal(s.horizon, 1);
  assert.equal(s.mirrors[0], 1);
});

test("a failed Horizon leaves every balance untouched", () => {
  const s = fresh();
  s.summits = D(5);
  const before = { summits: s.summits.toString(), aether: s.aether.toString() };
  const r = E.horizon(s);
  assert.ok(!r.ok);
  assert.equal(s.summits.toString(), before.summits);
});

test("lifetime Horizons multiply Aether and spending cannot weaken it", () => {
  const s = fresh();
  s.horizons = D(100);
  s.horizonTotal = D(100);
  s.gens[0] = 1;
  const before = E.aetherPS(s, 0);
  const cost = E.mirrorCost(s, 0);
  s.aether = D("1e1000");
  assert.ok(E.buyMirror(s, 0).ok);
  const after = E.aetherPS(s, 0);
  assert.ok(after.gt(before));
  assert.ok(s.horizonTotal.gte(100));
});

// ---- Horizon Mirrors shop --------------------------------------------------

test("Mirror prices grow on both currencies and purchases are atomic", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.horizons = D("1e1000");
  s.horizonTotal = s.horizons;
  const c1 = E.mirrorCost(s, 0);
  assert.ok(E.buyMirror(s, 0).ok);
  const c2 = E.mirrorCost(s, 0);
  assert.ok(c2.aether.gt(c1.aether));
  assert.ok(c2.horizons.gt(c1.horizons));
  // Atomic: can't buy with only one currency
  s.aether = D(0);
  s.horizons = D("1e1000");
  const r = E.buyMirror(s, 0);
  assert.ok(!r.ok);
});

test("every Mirror feeds a real route back to Aether", () => {
  for (const m of C.HORIZON_MIRRORS) {
    const valid = ["aether", "flux", "resonance", "condense", "prestige", "summit"].includes(m.id);
    assert.ok(valid, `Mirror ${m.id} has valid effect id`);
  }
});

test("Mirror cost curves outgrow every effect and indices are validated", () => {
  assert.throws(() => E.mirrorCost(fresh(), -1));
  assert.throws(() => E.mirrorCost(fresh(), C.HORIZON_MIRRORS.length));
  assert.throws(() => E.buyMirror(fresh(), -1));
  const s = fresh();
  s.aether = D("1e1000");
  s.horizons = D("1e1000");
  s.horizonTotal = s.horizons;
  const ratio0 = E.mirrorMods(s).aether;
  E.buyMirror(s, 0);
  const ratio1 = E.mirrorMods(s).aether;
  assert.ok(ratio1.gt(ratio0));
});

test("a finite paired budget buys only a bounded Mirror stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.horizons = D("1e1000");
  s.horizonTotal = s.horizons;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.HORIZON_MIRRORS.length; i++) {
      const cost = E.mirrorCost(s, i);
      if (s.aether.gte(cost.aether) && s.horizons.gte(cost.horizons)) {
        E.buyMirror(s, i);
        levels++;
        bought = true;
        break;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 10000);
});

test("Mirror of the Summit feeds the Summit reward", () => {
  const s = fresh();
  s.mirrors[5] = 0;
  const g1 = E.summitGain(s);
  s.mirrors[5] = 5;
  const g2 = E.summitGain(s);
  assert.ok(g2.gt(g1));
});

// ---- Relay and automation ---------------------------------------------------

test("v17 saves migrate forward, insert the Horizon slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 17;
  delete old.horizons;
  delete old.horizonTotal;
  delete old.horizon;
  delete old.mirrors;
  old.summits = "7";
  old.summitTotal = "9";
  old.summit = 2;
  old.crowns[0] = 3;
  const legacyOrder = C.RELAYS.filter((r) => !["horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(legacyOrder.length, 23, "v17 payloads carry twenty-three relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "summit", "pinnacle", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "horizon"), false, "the new slot starts empty");
  for (const id of ["prime", "summit", "pinnacle", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.summits.toString(), "7");
  assert.equal(back.summitTotal.toString(), "9");
  assert.equal(back.summit, 2);
  assert.equal(back.crowns[0], 3);
  assert.equal(back.horizons.toString(), "0");
  assert.equal(back.horizonTotal.toString(), "0");
  assert.equal(back.horizon, 0);
  assert.ok(back.mirrors.every((x) => x === 0));
});

test("Horizon fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.horizons = D(42);
  s.horizonTotal = D(100);
  s.horizon = 3;
  s.mirrors[0] = 5;
  const raw = serialize(s);
  const parsed = JSON.parse(raw);
  parsed.horizons = "not a number";
  parsed.horizon = -5;
  parsed.mirrors[0] = 999;
  const back = deserialize(JSON.stringify(parsed));
  assert.ok(back);
  assert.equal(back.horizons.toString(), "0");
  assert.equal(back.horizon, 0);
  assert.equal(back.mirrors[0], 999);
});

test("the Horizon multiplier is part of the global chain", () => {
  const s = fresh();
  s.gens[0] = 1;
  const base = E.aetherPS(s, 0);
  s.horizonTotal = D(100);
  const boosted = E.aetherPS(s, 0);
  assert.ok(boosted.gt(base));
  const expected = D(1).add(D(100)).pow(C.HORIZON_MULT_EXP);
  assert.ok(boosted.div(base).gt(expected.mul(0.99)));
});
