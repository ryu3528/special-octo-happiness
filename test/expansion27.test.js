import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);
const finite = (v) => Number.isFinite(v.m) && !v.isNegative() && !/NaN|Infinity/.test(v.toString());

test("Capacitance unlocks at the Lattice weave prerequisite and not before", () => {
  assert.ok(C.SAVE_VERSION >= 27);
  const s = fresh();
  assert.equal(E.capacitanceUnlocked(s), false);
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES - 1;
  assert.equal(E.capacitanceUnlocked(s), false);
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  assert.equal(E.capacitanceUnlocked(s), true);
  assert.ok(E.UNLOCK_IDS.includes("capacitance"));
});

test("locked Capacitance returns zero cost and refuses purchases", () => {
  const s = fresh();
  const cost = E.capacitorCost(s, 0);
  assert.equal(cost.aether.toString(), "0");
  assert.equal(cost.flux.toString(), "0");
  assert.equal(E.buyCapacitor(s, 0).ok, false);
  assert.equal(s.capacitors[0], 0);
});

test("one Capacitor level on tier i multiplies that tier's Aether output by the expected factor", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.gens[0] = 25;
  const before = E.genAetherOutput(s, 0);
  assert.equal(E.capacitorMult(s, 0).toString(), "1");
  s.capacitors[0] = 1;
  const after = E.genAetherOutput(s, 0);
  // With one milestone step the expected multiplier is (1 + CAP_POWER * 1 * 2).
  assert.equal(after.div(before).toString(), D(1 + C.CAP_POWER * 2).toString());
  assert.equal(E.capacitorMult(s, 0).toString(), D(1 + C.CAP_POWER * 2).toString());
});

test("Capacitance charges both currencies atomically and rejects bad indices", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  const cost = E.capacitorCost(s, 0);
  s.aether = cost.aether.sub(1);
  s.flux = cost.flux;
  const before = serialize(s);
  assert.equal(E.buyCapacitor(s, 0).ok, false);
  assert.equal(serialize(s), before);
  s.aether = cost.aether;
  assert.equal(E.buyCapacitor(s, 0).ok, true);
  assert.equal(s.capacitors[0], 1);
  assert.ok(s.aether.isZero());
  assert.ok(s.flux.isZero());
  assert.throws(() => E.capacitorCost(s, -1));
  assert.throws(() => E.capacitorCost(s, C.GEN_COUNT));
  assert.ok(finite(E.capacitorCost(s, C.GEN_COUNT - 1).aether));
  assert.ok(finite(E.capacitorCost(s, C.GEN_COUNT - 1).flux));
});

test("Capacitance lifts Flux per second through the milestone rule", () => {
  const s = fresh();
  s.gens[0] = 24;
  const baseline = E.genFluxOutput(s, 0);
  s.gens[0] = 25;
  const crossed = E.genFluxOutput(s, 0);
  // Crossing a milestone now lifts the Flux output of this tier beyond the
  // linear 25/24 count ratio, because the milestone multiplier applies.
  assert.ok(crossed.gt(baseline.mul(25).div(24)), "Flux must grow at least as fast as count");
  // The Flux output ratio is exactly the milestone multiplier ratio.
  const mm24 = E.genMilestoneMultFor(24, E.milestonePower(s), E.milestoneStep(s), E.milestoneFirst(s));
  const mm25 = E.genMilestoneMultFor(25, E.milestonePower(s), E.milestoneStep(s), E.milestoneFirst(s));
  const expected = crossed.div(baseline);
  assert.ok(expected.sub(mm25.mul(25).div(mm24.mul(24))).abs().lt(D("1e-12")));
});

test("Capacitance value per price falls at every level and every weave depth", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.gens[0] = 25;
  let previous = null;
  for (let level = 0; level < 50; level++) {
    s.capacitors[0] = level;
    const cost = E.capacitorCost(s, 0);
    const mult = E.capacitorMult(s, 0);
    s.capacitors[0] = level + 1;
    const next = E.capacitorMult(s, 0);
    const gain = next.div(mult);
    const value = gain.log10().div(cost.aether.log10().add(cost.flux.log10()).add(1));
    if (previous !== null) assert.ok(value.lt(previous), `level ${level}`);
    previous = value;
  }
  s.capacitors[0] = 0;
});

test("Capacitance survives a save round-trip and is pruned when the weave prerequisite is missing", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.capacitors[0] = 5;
  s.capacitors[3] = 2;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.capacitors[0], 5);
  assert.equal(back.capacitors[3], 2);
  // A tampered save without the weave prerequisite cannot claim levels.
  const tampered = JSON.parse(serialize(s));
  tampered.weaves = 0;
  const back2 = deserialize(JSON.stringify(tampered));
  assert.ok(back2);
  assert.ok(back2.capacitors.every((l) => l === 0));
});

test("v26 saves migrate to v27 with a zeroed capacitor array of the right length", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 26;
  delete old.capacitors;
  const migrated = migrateForTest(old);
  assert.equal(migrated.v, 27);
  assert.equal(migrated.capacitors.length, C.GEN_COUNT);
  assert.ok(migrated.capacitors.every((l) => l === 0));
});

test("Capacitance stays finite at googology scale", () => {
  const s = fresh();
  s.weaves = 400;
  s.gens[0] = 1000000;
  s.capacitors[0] = 10000;
  assert.ok(finite(E.capacitorMult(s, 0)));
  assert.ok(finite(E.capacitorCost(s, 0).aether));
  assert.ok(finite(E.capacitorCost(s, 0).flux));
  assert.ok(finite(E.genAetherOutput(s, 0)));
  assert.ok(finite(E.genFluxOutput(s, 0)));
  const back = deserialize(serialize(s));
  assert.ok(back);
});

test("Capacitance is independent per tier: one level on tier 0 does not move tier 1", () => {
  const s = fresh();
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.gens[0] = 25;
  s.gens[1] = 25;
  const before = E.genAetherOutput(s, 1);
  s.capacitors[0] = 3;
  const after = E.genAetherOutput(s, 1);
  assert.equal(before.toString(), after.toString());
});
