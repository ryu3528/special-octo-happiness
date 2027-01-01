import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(0);
const finite = (v) => Number.isFinite(v.m) && !v.isNegative() && !/NaN|Infinity/.test(v.toString());

/** A state with Capacitance open and one charged Capacitor, so Harmonics is live. */
const harmonicsLive = () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.gens[0] = 25;
  s.gens[1] = 25;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.flux = D("1e1000");
  s.resonance = D("1e1000");
  assert.equal(E.buyCapacitor(s, 0).ok, true);
  return s;
};

test("Harmonics opens on the first Capacitor level and not before", () => {
  assert.ok(C.SAVE_VERSION >= 28);
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  assert.equal(E.capacitorLevels(s), 0);
  assert.equal(E.harmonicsUnlocked(s), false);
  s.capacitors[0] = 1;
  assert.equal(E.harmonicsUnlocked(s), true);
  assert.ok(E.UNLOCK_IDS.includes("harmonics"));
  assert.equal(E.unlockLabel("harmonics"), "Aetheric Harmonics");
  E.syncUnlocks(s);
  assert.equal(E.isUnlocked(s, "harmonics"), true);
});

test("locked Harmonics returns a price but refuses purchases", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  // The price is quoted even while locked, but the purchase is refused.
  const cost = E.harmonicCost(s, 0);
  assert.equal(cost.aether.toString(), D(C.HARMONIC_AETHER_BASE).toString());
  assert.equal(cost.resonance.toString(), D(C.HARMONIC_RESONANCE_BASE).toString());
  assert.equal(E.buyHarmonic(s, 0).ok, false);
  assert.equal(s.harmonics[0], 0);
});

test("Harmonic Order weights each tier's Capacitor levels by its milestone steps", () => {
  const s = harmonicsLive();
  s.capacitors[0] = 2;
  s.capacitors[1] = 3;
  const steps0 = E.genMilestoneSteps(s.gens[0], E.milestoneStep(s), E.milestoneFirst(s));
  const steps1 = E.genMilestoneSteps(s.gens[1], E.milestoneStep(s), E.milestoneFirst(s));
  assert.equal(E.harmonicOrder(s), 2 * (1 + steps0) + 3 * (1 + steps1));
  assert.equal(E.harmonicLevels(s), 0);
  s.harmonics[0] = 4;
  s.harmonics[2] = 5;
  assert.equal(E.harmonicLevels(s), 9);
});

test("the global Harmonic multiplier follows 1 + power x Order x levels", () => {
  const s = harmonicsLive();
  s.capacitors[0] = 2;
  const order = E.harmonicOrder(s);
  assert.equal(E.harmonicMult(s).toString(), "1");
  s.harmonics[1] = 3;
  const expected = D(1).add(D(C.HARMONIC_POWER * order * 3));
  assert.equal(E.harmonicMult(s).toString(), expected.toString());
  // The multiplier feeds the global Aether production multiplier.
  assert.equal(E.globalMult(s).toString(), expected.toString());
});

test("Harmonics charge both currencies atomically and reject bad indices", () => {
  const s = harmonicsLive();
  const cost = E.harmonicCost(s, 0);
  s.aether = cost.aether.sub(1);
  s.resonance = cost.resonance;
  const before = serialize(s);
  assert.equal(E.buyHarmonic(s, 0).ok, false);
  assert.equal(serialize(s), before, "a refused purchase must not move either currency");
  s.aether = cost.aether;
  assert.equal(E.buyHarmonic(s, 0).ok, true);
  assert.equal(s.harmonics[0], 1);
  assert.ok(s.aether.isZero());
  assert.ok(s.resonance.isZero());
  assert.throws(() => E.harmonicCost(s, -1));
  assert.throws(() => E.harmonicCost(s, C.HARMONICS.length));
  assert.throws(() => E.buyHarmonic(s, C.HARMONICS.length));
  assert.ok(finite(E.harmonicCost(s, C.HARMONICS.length - 1).aether));
  assert.ok(finite(E.harmonicCost(s, C.HARMONICS.length - 1).resonance));
});

test("Harmonic prices grow geometrically on both currencies", () => {
  const s = harmonicsLive();
  let prevA = null;
  let prevR = null;
  for (let level = 0; level < 40; level++) {
    s.harmonics[0] = level;
    const cost = E.harmonicCost(s, 0);
    if (prevA !== null) {
      assert.ok(cost.aether.gt(prevA), `aether price must rise at level ${level}`);
      assert.ok(cost.resonance.gt(prevR), `resonance price must rise at level ${level}`);
    }
    prevA = cost.aether;
    prevR = cost.resonance;
  }
  assert.equal(E.harmonicCost(s, 1).aether.toString(), E.harmonicCost(s, 2).aether.toString(),
    "every track shares the same price curve");
});

test("the Harmonics Relay sits in the Resonance group without moving Loom or Realization", () => {
  const harmonic = C.RELAYS.find((r) => r.id === "harmonic");
  assert.ok(harmonic);
  assert.equal(harmonic.currency, "resonance");
  assert.equal(harmonic.cost, 1.5e6);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize");
  assert.ok(C.RELAYS.length >= 29);
});

test("the Harmonics Relay charges a Capacitor then tunes a Harmonic, out of reserve", () => {
  const s = harmonicsLive();
  // Keep the bank small enough that the Decimal precision can represent the
  // spend exactly (1e1000 - 1e6 would round back to 1e1000).
  s.aether = D("1e20");
  s.resonance = D("1e20");
  s.capacitors[0] = 0;
  s.harmonics = [0, 0, 0];
  const aetherBefore = s.aether;
  s.relays[E.relayIndex("harmonic")] = 1;
  const actions = E.runAutomation(s, 0, { tethers: false });
  assert.ok(actions >= 1, "the relay performs work");
  assert.equal(s.capacitors[0], 1, "the relay charged the first Capacitor");
  assert.ok(s.aether.lt(aetherBefore));
  // The reserve keeps ten times the next price in the bank on both currencies.
  const capCost = E.capacitorCost(s, 0);
  assert.ok(s.aether.gte(capCost.aether.mul(C.HARMONIC_RELAY_AETHER_RESERVE)));
  const harmCost = E.harmonicCost(s, 0);
  assert.ok(s.resonance.gte(harmCost.resonance.mul(C.HARMONIC_RELAY_RESONANCE_RESERVE)));
});

test("a v27 save migrates to v28 with Harmonics zeroed and relay flags remapped", () => {
  const s = fresh();
  // Earn Loom so the anti-tamper sanitizer keeps the relay flag we set.
  s.firmaments = E.loomReq(s);
  s.firmamentTotal = s.firmaments;
  s.loomshards = D(1);
  s.loomshardTotal = D(1);
  s.loom = 1;
  // Rebuild the frozen historical v27 layout with the Loom Relay switched on.
  const v27relays = historicalRelays(27).map((r) => (r.id === "loom" ? 1 : 0));
  assert.equal(v27relays.length, 28);
  const v27 = { ...JSON.parse(serialize(s)), v: 27, relays: v27relays };
  delete v27.harmonics;
  const migrated = migrateForTest(v27);
  assert.equal(migrated.v, 28);
  assert.equal(migrated.harmonics.length, C.HARMONICS.length);
  assert.ok(migrated.harmonics.every((l) => l === 0));
  assert.equal(migrated.relays.length, C.RELAYS.length);
  assert.equal(migrated.relays[E.relayIndex("loom")], 1, "Loom keeps its flag");
  assert.equal(migrated.relays[E.relayIndex("harmonic")], 0, "the new slot starts off");

  const back = deserialize(JSON.stringify(v27));
  assert.ok(back);
  // A v27 payload now migrates through v28 to the current version.
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.relayOwned(back, "loom"), true);
  assert.equal(E.relayOwned(back, "harmonic"), false);
});

test("Harmonics survive a save round-trip and are pruned without a Capacitor", () => {
  const s = harmonicsLive();
  s.harmonics = [3, 0, 7];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.deepEqual(back.harmonics, [3, 0, 7]);
  // A tampered save with no Capacitor levels cannot claim Harmonic levels.
  const tampered = JSON.parse(serialize(s));
  tampered.capacitors = new Array(C.GEN_COUNT).fill(0);
  const back2 = deserialize(JSON.stringify(tampered));
  assert.ok(back2);
  assert.ok(back2.harmonics.every((l) => l === 0));
  assert.equal(E.relayOwned(back2, "harmonic"), false);

  // Harmonic pruning is independent of the Loom gate: a payload that has Loom
  // but no Capacitor levels still cannot keep the Harmonics Relay.
  const loomButNoCap = JSON.parse(serialize(s));
  loomButNoCap.capacitors = new Array(C.GEN_COUNT).fill(0);
  loomButNoCap.loomshards = D(1).toJSON();
  loomButNoCap.loomshardTotal = D(1).toJSON();
  loomButNoCap.relays[E.relayIndex("loom")] = 1;
  loomButNoCap.relays[E.relayIndex("harmonic")] = 1;
  const back3 = deserialize(JSON.stringify(loomButNoCap));
  assert.ok(back3);
  assert.equal(E.relayOwned(back3, "loom"), true, "the Loom record is intact");
  assert.equal(E.relayOwned(back3, "harmonic"), false, "Harmonics are pruned without a Capacitor");
});

test("Harmonics stay finite at googology scale", () => {
  const s = harmonicsLive();
  s.weaves = 5000;
  s.gens = new Array(C.GEN_COUNT).fill(1000000);
  s.capacitors = new Array(C.GEN_COUNT).fill(100000);
  s.harmonics = [100000, 100000, 100000];
  assert.ok(Number.isFinite(E.harmonicOrder(s)));
  assert.ok(finite(E.harmonicMult(s)));
  assert.ok(finite(E.harmonicCost(s, 0).aether));
  assert.ok(finite(E.harmonicCost(s, 0).resonance));
  assert.ok(finite(E.globalMult(s)));
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.ok(finite(E.harmonicMult(back)));
});
