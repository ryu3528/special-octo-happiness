import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);
const lattice = ({ weaves = 25, keystones = 1, cadences = 0 } = {}) => {
  const s = fresh();
  s.conv = C.LATTICE_UNLOCK_CONVERGENCE;
  s.weaves = weaves;
  s.keystones = keystones;
  s.cadences = cadences;
  // A fixture with existing levels represents a purchase in the current cycle.
  s.cadenceCycle = cadences > 0 ? s.conv : 0;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  return s;
};

// ---- rule, gating, and numerical behavior ---------------------------------

test("Cadence starts hidden, locked, and at the original milestone spacing", () => {
  const s = fresh();
  assert.equal(s.cadences, 0);
  assert.equal(E.cadencesOf(s), 0);
  assert.equal(E.cadencesUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "cadence"), false);
  assert.equal(E.unlockNeed("cadence"), "set 1 Lattice Keystone");
  assert.equal(E.unlockLabel("cadence"), "Lattice Cadence");
  assert.equal(E.milestoneStep(s), C.GEN_MILESTONE_STEP);
  assert.equal(E.genMilestoneSteps(25), 1);
  assert.equal(E.genMilestoneSteps(49), 1);
  assert.equal(E.genMilestoneSteps(50), 2);
});

test("Cadence opens only after a Keystone is actually set", () => {
  const s = lattice({ weaves: C.KEYSTONE_UNLOCK_WEAVES, keystones: 0 });
  assert.equal(E.keystonesUnlocked(s), true);
  assert.equal(E.cadencesUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "cadence"), false);
  s.keystones = C.CADENCE_UNLOCK_KEYSTONES;
  assert.equal(E.cadencesUnlocked(s), true);
  assert.equal(E.isUnlocked(s, "cadence"), true);
  E.syncUnlocks(s);
  assert.equal(s.unlocks.cadence, 1, "discovery is persisted");
});

test("each Cadence level tightens the geometric milestone ladder", () => {
  const s = lattice();
  const expectedSteps = [2, 1.6, 1.44, 1.3248];
  for (let level = 0; level <= C.CADENCE_MAX_LEVELS; level++) {
    s.cadences = level;
    const step = E.milestoneStep(s);
    assert.ok(Math.abs(step - expectedSteps[level]) < 1e-12, `level ${level}`);
    for (let k = 0; k < 6; k++) {
      const threshold = Math.ceil(C.GEN_MILESTONE_FIRST * Math.pow(step, k));
      assert.equal(E.genMilestoneSteps(threshold, step), k + 1, `level ${level}, threshold ${k}`);
      if (k > 0) {
        assert.equal(E.genMilestoneSteps(threshold - 1, step), k, `before level ${level}, threshold ${k}`);
      }
    }
  }
});

test("the tightest Cadence remains exact and bounded at the generator cap", () => {
  const s = lattice({ cadences: C.CADENCE_MAX_LEVELS });
  const step = E.milestoneStep(s);
  const steps = E.genMilestoneSteps(E.MAX_GEN_COUNT, step);
  assert.ok(Number.isFinite(step) && step > 1);
  assert.ok(steps > 0 && steps < C.GEN_MILESTONE_MAX_STEPS);
  assert.ok(E.MAX_GEN_COUNT < C.GEN_MILESTONE_FIRST * Math.pow(step, steps));
  const threshold = Math.ceil(C.GEN_MILESTONE_FIRST * Math.pow(step, steps - 1));
  assert.equal(E.genMilestoneSteps(threshold, step), steps);
  assert.equal(E.genMilestoneSteps(threshold - 1, step), steps - 1);
  s.gens[0] = E.MAX_GEN_COUNT;
  assert.equal(E.genNextMilestone(s, 0), null);
  assert.ok(E.genMilestoneMult(s, 0).gt(0));
  assert.equal(E.genMilestoneSteps(100, Number.NaN), E.genMilestoneSteps(100, C.GEN_MILESTONE_STEP));
  assert.equal(E.genMilestoneSteps(Number.POSITIVE_INFINITY, step), 0);
});

test("Cadence raises output at an existing stack without changing unit-price growth", () => {
  const s = lattice({ cadences: 0 });
  s.gens[0] = 100;
  const before = E.genAetherOutput(s, 0);
  const beforeSteps = E.genMilestoneSteps(s.gens[0], E.milestoneStep(s));
  s.cadences = C.CADENCE_MAX_LEVELS;
  const after = E.genAetherOutput(s, 0);
  assert.ok(after.gt(before), "the same owned units produce more Aether");
  assert.ok(E.genMilestoneSteps(s.gens[0], E.milestoneStep(s)) > beforeSteps);
  const cost = E.genUnitCost(s, 0);
  s.gens[0]++;
  assert.ok(E.genUnitCost(s, 0).gt(cost), "the exponential unit price still rises");
});

test("Cadence prices rise geometrically on both currencies", () => {
  const s = lattice();
  s.cadences = 0;
  const first = E.cadenceCost(s);
  s.cadences = 1;
  const second = E.cadenceCost(s);
  s.cadences = 2;
  const third = E.cadenceCost(s);
  assert.equal(second.aether.div(first.aether).toNumber(), C.CADENCE_AETHER_PRICE_MULT);
  assert.equal(third.aether.div(second.aether).toNumber(), C.CADENCE_AETHER_PRICE_MULT);
  assert.equal(second.resonance.div(first.resonance).toNumber(), C.CADENCE_RESONANCE_PRICE_MULT);
  assert.equal(third.resonance.div(second.resonance).toNumber(), C.CADENCE_RESONANCE_PRICE_MULT);
});

test("a Cadence purchase is atomic and charges Aether and Resonance together", () => {
  const s = lattice();
  const cost = E.cadenceCost(s);
  s.aether = cost.aether.div(2);
  s.resonance = D("1e1000");
  let result = E.buyCadence(s);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "resources");
  assert.equal(s.cadences, 0);
  assert.equal(s.resonance.toString(), D("1e1000").toString());

  s.aether = D("1e1000");
  s.resonance = cost.resonance.div(2);
  result = E.buyCadence(s);
  assert.equal(result.ok, false);
  assert.equal(s.cadences, 0);
  assert.equal(s.aether.toString(), D("1e1000").toString());

  s.aether = cost.aether.mul(2);
  s.resonance = cost.resonance.mul(2);
  result = E.buyCadence(s);
  assert.equal(result.ok, true);
  assert.equal(s.cadences, 1);
  assert.equal(s.aether.toString(), cost.aether.toString());
  assert.equal(s.resonance.toString(), cost.resonance.toString());
  assert.ok(s.aether.gte(0) && s.resonance.gte(0));
});

test("Cadence cannot be swept inside one Convergence cycle", () => {
  const s = lattice({ keystones: 3 });
  s.conv = 1;
  assert.equal(E.buyCadence(s).ok, true);
  assert.equal(s.cadences, 1);
  const aether = s.aether;
  const resonance = s.resonance;
  assert.equal(E.canCadence(s), false);
  assert.equal(E.buyCadence(s).reason, "cycle");
  assert.equal(s.aether.toString(), aether.toString());
  assert.equal(s.resonance.toString(), resonance.toString());
  s.conv = 2;
  assert.equal(E.buyCadence(s).ok, true);
  assert.equal(s.cadences, 2);
  s.conv = 0;
  assert.equal(E.cadenceCycleReady(s), false, "a deeper reset rebuilds the cycle");
  assert.equal(E.cadenceCycleReq(s), 3);
  s.conv = 3;
  assert.equal(E.buyCadence(s).ok, true);
  assert.equal(s.cadences, 3);
  assert.equal(E.buyCadence(s).reason, "cap");
});

test("an ahead Convergence counter permits one catch-up purchase, not a sweep", () => {
  const s = lattice({ keystones: 3, cadences: 0 });
  s.conv = 5;
  assert.equal(E.cadenceCycleReq(s), 1);
  assert.equal(E.buyCadence(s).ok, true);
  assert.equal(s.cadences, 1);
  assert.equal(s.cadenceCycle, 5);
  assert.equal(E.cadenceCycleReq(s), 6);
  assert.equal(E.buyCadence(s).reason, "cycle");
  assert.equal(s.cadences, 1);
});

test("deep resets clear the Cadence purchase cycle", () => {
  const s = lattice({ keystones: 3, cadences: 1 });
  s.axiomTotal = D("1e120");
  assert.equal(E.unbind(s).ok, true);
  assert.equal(s.conv, 0);
  assert.equal(s.cadenceCycle, 0);
  assert.equal(E.cadenceCycleReq(s), 1);
  s.conv = 1;
  assert.equal(E.cadenceCycleReady(s), true);

  const deepest = lattice({ keystones: 3, cadences: 1 });
  deepest.conv = 4;
  deepest.cadenceCycle = 4;
  deepest.eschatonTotal = E.firmamentReq(deepest);
  assert.equal(E.firmament(deepest).ok, true);
  assert.equal(deepest.conv, 0);
  assert.equal(deepest.cadenceCycle, 0);
  assert.equal(E.cadenceCycleReq(deepest), 1);
});

test("locked and capped Cadence purchases refuse without charging", () => {
  const locked = lattice({ keystones: 0 });
  const lockedCost = E.cadenceCost(locked);
  const aether = locked.aether;
  const resonance = locked.resonance;
  assert.equal(E.buyCadence(locked).reason, "locked");
  assert.equal(locked.aether.toString(), aether.toString());
  assert.equal(locked.resonance.toString(), resonance.toString());
  assert.ok(lockedCost.aether.gt(0));

  const capped = lattice({ cadences: C.CADENCE_MAX_LEVELS });
  const before = capped.aether;
  assert.equal(E.buyCadence(capped).reason, "cap");
  assert.equal(capped.cadences, C.CADENCE_MAX_LEVELS);
  assert.equal(capped.aether.toString(), before.toString());
});

test("hostile Cadence counters cannot create NaN, Infinity, or negative steps", () => {
  const s = lattice();
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "2", 1.5]) {
    s.cadences = bad;
    assert.equal(E.cadencesOf(s), 0);
    assert.equal(E.milestoneStep(s), C.GEN_MILESTONE_STEP);
    assert.ok(Number.isFinite(E.milestoneStep(s)));
  }
  s.cadences = 1e9;
  assert.equal(E.cadencesOf(s), C.CADENCE_MAX_LEVELS);
  assert.ok(E.milestoneStep(s) > 1);
  assert.ok(E.genMilestoneMultFor(1e12, E.milestonePower(s).toNumber(), E.milestoneStep(s)).gt(0));
});

test("Cadence survives an ordinary run reset", () => {
  const s = lattice({ cadences: 2 });
  assert.equal(E.ascend(s).ok, true);
  assert.equal(s.cadences, 2);
  assert.equal(E.milestoneStep(s), 2 * C.CADENCE_STEP_MULTS[0] * C.CADENCE_STEP_MULTS[1]);
});

// ---- save migration and pruning -------------------------------------------

test("Cadence levels round-trip through the current save format", () => {
  const s = lattice({ weaves: 30, keystones: 2, cadences: 2 });
  const payload = JSON.parse(serialize(s));
  assert.equal(payload.v, C.SAVE_VERSION);
  assert.equal(payload.cadences, 2);
  assert.equal(payload.cadenceCycle, 1);
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.cadences, 2);
  assert.equal(E.milestoneStep(back), E.milestoneStep(s));
});

test("a v22 save migrates to the current version with zero Cadence", () => {
  const s = lattice({ weaves: 30, keystones: 2 });
  const old = JSON.parse(serialize(s));
  old.v = 22;
  delete old.cadences;
  const step = migrateForTest(old);
  assert.equal(step.v, 23);
  assert.equal(step.cadences, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.cadences, 0);
  assert.equal(back.cadenceCycle, 0);
  assert.equal(back.keystones, 2);
});

test("a tampered Cadence cycle marker cannot lock or unlock purchases", () => {
  const s = lattice({ keystones: 1, cadences: 1 });
  s.conv = 2;
  const payload = JSON.parse(serialize(s));
  payload.cadenceCycle = Number.MAX_SAFE_INTEGER;
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.cadenceCycle, 2);
  assert.equal(E.cadenceCycleReady(back), false);
  payload.cadenceCycle = -100;
  const unlocked = deserialize(JSON.stringify(payload));
  assert.ok(unlocked);
  assert.equal(unlocked.cadenceCycle, 0);
  assert.equal(E.cadenceCycleReady(unlocked), true);
});

test("a save claiming Cadence without earning a Keystone loses the claim", () => {
  const s = lattice({ weaves: 10, keystones: 0, cadences: 3 });
  const payload = JSON.parse(serialize(s));
  payload.cadences = 3;
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.cadences, 0);
  assert.equal(E.milestoneStep(back), C.GEN_MILESTONE_STEP);
});

// ---- progressive disclosure in the Lattice panel --------------------------

let uiModule = null;
async function loadUI() {
  if (uiModule) return uiModule;
  const els = new Map();
  const stub = (id = "") => ({
    id,
    innerHTML: "",
    textContent: "",
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    addEventListener() {},
    querySelectorAll: () => [],
  });
  globalThis.document = {
    getElementById: (id) => {
      if (!els.has(id)) els.set(id, stub(id));
      return els.get(id);
    },
    addEventListener() {},
    querySelectorAll: () => [],
  };
  globalThis.window = { addEventListener() {}, setTimeout, clearTimeout };
  uiModule = await import("../js/ui.js");
  return uiModule;
}

const noop = () => new Proxy({}, { get: () => () => {} });

test("Cadence stays completely hidden while Keystone is the next locked milestone", async () => {
  const { UI } = await loadUI();
  const html = new UI(lattice({ weaves: 12, keystones: 0 }), noop())._lattice(0);
  assert.match(html, /Lattice Keystone/);
  assert.doesNotMatch(html, /Lattice Cadence/);
});

test("the Lattice panel teases Cadence without exposing its purchase while locked", async () => {
  const { UI } = await loadUI();
  const html = new UI(lattice({ keystones: 0 }), noop())._lattice(0);
  assert.match(html, /Lattice Cadence/);
  assert.match(html, /Locked/);
  assert.match(html, /0\/1 keystone/);
  assert.doesNotMatch(html, /buy-cadence/);
  assert.doesNotMatch(html, /Expansion\s*\[?23\]?/i);
});

test("the Lattice panel opens Cadence after the first Keystone and shows its rule", async () => {
  const { UI } = await loadUI();
  const s = lattice({ keystones: 1, cadences: 0 });
  const html = new UI(s, noop())._lattice(0);
  assert.match(html, /buy-cadence/);
  assert.match(html, /Lv 0\/3/);
  assert.match(html, /threshold step|milestone step|count-milestone step/);
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Infinity/);
  assert.equal(E.canCadence(s), true);
});

test("the Lattice panel shows the Convergence gate between Cadence levels", async () => {
  const { UI } = await loadUI();
  const s = lattice({ keystones: 1, cadences: 1 });
  s.conv = 1;
  const html = new UI(s, noop())._lattice(0);
  assert.match(html, /Next tightening requires Convergence 2/);
  assert.match(html, /current 1\/2/);
  assert.equal(E.canCadence(s), false);
});

test("the Lattice panel updates Cadence level and removes the action at the cap", async () => {
  const { UI } = await loadUI();
  const s = lattice({ keystones: 1, cadences: 1 });
  assert.match(new UI(s, noop())._lattice(0), /Lv 1\/3/);
  s.cadences = C.CADENCE_MAX_LEVELS;
  const html = new UI(s, noop())._lattice(0);
  assert.doesNotMatch(html, /buy-cadence/);
  assert.match(html, /Every cadence is set/);
});
