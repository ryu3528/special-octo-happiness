import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);
const lattice = ({ weaves = 25, keystones = 1, cadences = 1, anchors = 0, conv = 1 } = {}) => {
  const s = fresh();
  s.conv = conv;
  s.weaves = weaves;
  s.keystones = keystones;
  s.cadences = cadences;
  s.anchors = anchors;
  // A fixture with existing levels represents a purchase in the current cycle.
  s.cadenceCycle = cadences > 0 ? conv : 0;
  s.anchorCycle = anchors > 0 ? conv : 0;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  return s;
};

// ---- rule, gating, and numerical behavior ---------------------------------

test("Anchor starts hidden, locked, and at the original first milestone", () => {
  const s = fresh();
  assert.equal(s.anchors, 0);
  assert.equal(E.anchorsOf(s), 0);
  assert.equal(E.anchorsUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "anchor"), false);
  assert.equal(E.unlockNeed("anchor"), "set 1 Lattice Cadence");
  assert.equal(E.unlockLabel("anchor"), "Lattice Anchor");
  assert.equal(E.milestoneFirst(s), C.GEN_MILESTONE_FIRST);
  assert.equal(E.genMilestoneSteps(24, C.GEN_MILESTONE_STEP, E.milestoneFirst(s)), 0);
  assert.equal(E.genMilestoneSteps(25, C.GEN_MILESTONE_STEP, E.milestoneFirst(s)), 1);
});

test("Anchor opens only after a Cadence level is actually set", () => {
  const s = lattice({ cadences: 0, anchors: 0 });
  assert.equal(E.cadencesUnlocked(s), true);
  assert.equal(E.anchorsUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "anchor"), false);
  s.cadences = C.ANCHOR_UNLOCK_CADENCES;
  assert.equal(E.anchorsUnlocked(s), true);
  assert.equal(E.isUnlocked(s, "anchor"), true);
  E.syncUnlocks(s);
  assert.equal(s.unlocks.anchor, 1, "discovery is persisted");
});

test("each Anchor level lowers the first milestone threshold", () => {
  const s = lattice();
  const expectedFirsts = [25, 18, 12, 8];
  for (let level = 0; level <= C.ANCHOR_MAX_LEVELS; level++) {
    s.anchors = level;
    assert.equal(E.milestoneFirst(s), expectedFirsts[level], `level ${level}`);
    assert.equal(C.ANCHOR_FIRSTS[level], expectedFirsts[level]);
  }
});

test("the anchored milestone ladder stays exact at base and tightest Cadence steps", () => {
  for (const step of [C.GEN_MILESTONE_STEP, 1.3248]) {
    for (const first of C.ANCHOR_FIRSTS) {
      for (let k = 0; k < 6; k++) {
        const threshold = Math.ceil(first * Math.pow(step, k));
        assert.equal(
          E.genMilestoneSteps(threshold, step, first), k + 1,
          `first ${first}, step ${step}, threshold ${k}`
        );
        assert.equal(
          E.genMilestoneSteps(threshold - 1, step, first), k,
          `before first ${first}, step ${step}, threshold ${k}`
        );
      }
    }
  }
});

test("the tightest Anchor remains exact and bounded at the generator cap", () => {
  const s = lattice({ cadences: C.CADENCE_MAX_LEVELS, anchors: C.ANCHOR_MAX_LEVELS });
  const step = E.milestoneStep(s);
  const first = E.milestoneFirst(s);
  const steps = E.genMilestoneSteps(E.MAX_GEN_COUNT, step, first);
  assert.ok(Number.isFinite(step) && step > 1);
  assert.ok(steps > 0 && steps < C.GEN_MILESTONE_MAX_STEPS);
  assert.ok(E.MAX_GEN_COUNT < first * Math.pow(step, steps));
  const threshold = Math.ceil(first * Math.pow(step, steps - 1));
  assert.equal(E.genMilestoneSteps(threshold, step, first), steps);
  assert.equal(E.genMilestoneSteps(threshold - 1, step, first), steps - 1);
  s.gens[0] = E.MAX_GEN_COUNT;
  assert.equal(E.genNextMilestone(s, 0), null);
  assert.ok(E.genMilestoneMult(s, 0).gt(0));
});

test("Anchor raises output from units already owned without changing unit prices", () => {
  const s = lattice({ anchors: 0 });
  s.gens[0] = 18;
  const costBefore = E.genUnitCost(s, 0);
  const outputBefore = E.genAetherOutput(s, 0);
  assert.equal(E.genMilestoneSteps(18, E.milestoneStep(s), E.milestoneFirst(s)), 0);

  s.anchors = C.ANCHOR_MAX_LEVELS;
  assert.equal(E.milestoneFirst(s), 8);
  assert.ok(E.genMilestoneSteps(18, E.milestoneStep(s), E.milestoneFirst(s)) > 0);
  assert.ok(E.genAetherOutput(s, 0).gt(outputBefore), "the same owned units produce more Aether");
  assert.equal(
    E.genUnitCost(s, 0).toString(), costBefore.toString(),
    "Anchor never touches the exponential unit-price curve"
  );

  // The exponential price still rises per unit at the deepest Anchor.
  s.gens[0]++;
  assert.ok(E.genUnitCost(s, 0).gt(costBefore));
});

test("milestone multipliers do not mix cache entries across first thresholds", () => {
  const power = C.GEN_MILESTONE_POWER;
  const step = C.GEN_MILESTONE_STEP;
  assert.equal(E.genMilestoneMultFor(18, power, step, 25).toNumber(), 1);
  assert.equal(E.genMilestoneMultFor(18, power, step, 18).toNumber(), power);
  // A repeat call at the base threshold still returns the base value.
  assert.equal(E.genMilestoneMultFor(18, power, step, 25).toNumber(), 1);
  assert.equal(E.genMilestoneMultFor(100, power, step, 8).toNumber(), power ** 4);
  assert.equal(E.genMilestoneMultFor(100, power, step, 25).toNumber(), power ** 3);
});

test("Anchor prices rise geometrically on both currencies, anchored to tier depth", () => {
  const s = lattice({ anchors: 0 });
  const first = E.anchorCost(s);
  s.anchors = 1;
  const second = E.anchorCost(s);
  s.anchors = 2;
  const third = E.anchorCost(s);
  // Anchor #k is priced at tier (k-1)'s ladder origin: baseCost x
  // GEN_COST_MULT^GEN_MILESTONE_FIRST x MULT^k. No inherited Lattice
  // `weave x 1000^anchors` wall, and no deep-count `12^count` import.
  const origin = (tier) => D(C.GENERATORS[tier].baseCost)
    .mul(D(C.GEN_COST_MULT).pow(C.GEN_MILESTONE_FIRST));
  assert.equal(first.aether.toString(),
    origin(0).mul(C.ANCHOR_AETHER_PRICE_MULT).toString());
  assert.equal(second.aether.toString(),
    origin(1).mul(C.ANCHOR_AETHER_PRICE_MULT ** 2).toString());
  assert.equal(third.aether.toString(),
    origin(2).mul(C.ANCHOR_AETHER_PRICE_MULT ** 3).toString());
  assert.ok(second.aether.gt(first.aether) && third.aether.gt(second.aether));
  assert.equal(second.resonance.div(first.resonance).toNumber(),
    origin(1).div(origin(0)).toNumber() * C.ANCHOR_RESONANCE_PRICE_MULT);
  // Aether scales far steeper than Resonance, keeping it sovereign.
  assert.ok(C.ANCHOR_AETHER_PRICE_MULT > C.ANCHOR_RESONANCE_PRICE_MULT);
});

test("an Anchor purchase is atomic and charges Aether and Resonance together", () => {
  const s = lattice();
  const cost = E.anchorCost(s);
  s.aether = cost.aether.div(2);
  s.resonance = D("1e1000");
  const resonanceBefore = s.resonance;
  let result = E.buyAnchor(s);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "resources");
  assert.equal(s.anchors, 0);
  assert.equal(s.resonance.toString(), resonanceBefore.toString(), "nothing is charged on failure");

  s.aether = D("1e1000");
  s.resonance = cost.resonance.div(2);
  const aetherBefore = s.aether;
  result = E.buyAnchor(s);
  assert.equal(result.ok, false);
  assert.equal(s.anchors, 0);
  assert.equal(s.aether.toString(), aetherBefore.toString(), "nothing is charged on failure");

  s.resonance = D("1e1000");
  result = E.buyAnchor(s);
  assert.equal(result.ok, true);
  assert.equal(s.anchors, 1);
  assert.ok(result.cost.aether.gt(0) && result.cost.resonance.gt(0));
});

test("one Anchor per Convergence cycle cannot be swept", () => {
  const s = lattice({ conv: 5, anchors: 0 });
  s.anchorCycle = 0;
  assert.equal(E.anchorCycleReady(s), true);
  assert.equal(E.buyAnchor(s).ok, true);
  assert.equal(s.anchors, 1);
  assert.equal(s.anchorCycle, 5);

  // Rich on both currencies, but the cycle gate still refuses a second level.
  assert.equal(E.canAnchor(s), false);
  const second = E.buyAnchor(s);
  assert.equal(second.ok, false);
  assert.equal(second.reason, "cycle");
  assert.equal(s.anchors, 1);

  s.conv = 6;
  assert.equal(E.anchorCycleReady(s), true);
  assert.equal(E.anchorCycleProgress(s), 6);
  assert.equal(E.buyAnchor(s).ok, true);
  assert.equal(s.anchors, 2);
  assert.equal(s.anchorCycle, 6);
});

test("locked and capped Anchor purchases charge nothing", () => {
  const locked = lattice({ cadences: 0, anchors: 0 });
  const lockedCost = E.anchorCost(locked);
  assert.equal(E.buyAnchor(locked).reason, "locked");
  assert.equal(locked.aether.toString(), D("1e1000").toString());
  assert.ok(lockedCost.aether.gt(0));

  const capped = lattice({ anchors: C.ANCHOR_MAX_LEVELS });
  const before = capped.aether;
  assert.equal(E.buyAnchor(capped).reason, "cap");
  assert.equal(capped.anchors, C.ANCHOR_MAX_LEVELS);
  assert.equal(capped.aether.toString(), before.toString());
});

test("Anchor value per aether falls as Anchor level grows", () => {
  const COUNTS = [1e5, 1e6, 1e7];
  const valueAt = (level) => {
    const state = lattice({ anchors: level });
    const next = { ...state, anchors: level + 1 };
    const power = E.milestonePower(state).toNumber();
    const step = E.milestoneStep(state);
    let best = D(0);
    for (const count of COUNTS) {
      const before = E.genMilestoneMultFor(count, power, step, E.milestoneFirst(state));
      const after = E.genMilestoneMultFor(count, power, step, E.milestoneFirst(next));
      const gain = after.div(before).sub(1);
      if (gain.gt(best)) best = gain;
    }
    return best.div(E.anchorCost(state).aether);
  };
  let previous = null;
  for (let level = 0; level < C.ANCHOR_MAX_LEVELS; level++) {
    const value = valueAt(level);
    assert.ok(value.gte(0), `finite non-negative value at level ${level}`);
    if (previous !== null) assert.ok(value.lt(previous), `level ${level}`);
    previous = value;
  }
});

test("hostile Anchor counters cannot create NaN, Infinity, or early thresholds", () => {
  const s = lattice();
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "2", 1.5]) {
    s.anchors = bad;
    assert.equal(E.anchorsOf(s), 0);
    assert.equal(E.milestoneFirst(s), C.GEN_MILESTONE_FIRST);
    assert.ok(Number.isFinite(E.milestoneFirst(s)));
  }
  s.anchors = 1e9;
  assert.equal(E.anchorsOf(s), C.ANCHOR_MAX_LEVELS);
  assert.equal(E.milestoneFirst(s), C.ANCHOR_FIRSTS[C.ANCHOR_MAX_LEVELS]);
  assert.ok(E.genMilestoneMultFor(1e12, E.milestonePower(s).toNumber(), E.milestoneStep(s), E.milestoneFirst(s)).gt(0));

  // A tampered first-threshold argument falls back to the base ladder.
  assert.equal(E.genMilestoneSteps(100, 2, Number.NaN), E.genMilestoneSteps(100, 2, 25));
  assert.equal(E.genMilestoneSteps(100, 2, 0), E.genMilestoneSteps(100, 2, 25));
  assert.equal(E.genMilestoneSteps(Number.POSITIVE_INFINITY, 2, 8), 0);
  assert.equal(E.genMilestoneSteps(-5, 2, 8), 0);
});

test("Anchor survives shallow resets and deep resets rebuild only its cycle", () => {
  const shallow = lattice({ anchors: 2 });
  assert.equal(E.ascend(shallow).ok, true);
  assert.equal(shallow.anchors, 2);
  assert.equal(shallow.anchorCycle, shallow.conv, "Ascension is not a Convergence cycle rebuild");

  const deep = lattice({ anchors: 2 });
  deep.axiomTotal = D("1e1000");
  assert.equal(E.unbind(deep).ok, true);
  assert.equal(deep.anchors, 2, "levels are permanent");
  assert.equal(deep.conv, 0);
  assert.equal(deep.anchorCycle, 0, "the next Anchor waits for a fresh Convergence");
  assert.equal(E.milestoneFirst(deep), 12);

  const deepest = lattice({ anchors: 1 });
  deepest.eschatonTotal = D("1e1000");
  assert.equal(E.firmament(deepest).ok, true);
  assert.equal(deepest.anchors, 1);
  assert.equal(deepest.anchorCycle, 0);
});

// ---- save migration and pruning -------------------------------------------

test("Anchor levels round-trip through the current save format", () => {
  const s = lattice({ weaves: 30, keystones: 2, cadences: 2, anchors: 2, conv: 4 });
  const payload = JSON.parse(serialize(s));
  assert.equal(payload.v, C.SAVE_VERSION);
  assert.equal(payload.anchors, 2);
  assert.equal(payload.anchorCycle, 4);
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.anchors, 2);
  assert.equal(E.milestoneFirst(back), E.milestoneFirst(s));
});

test("a v23 save migrates to the current version with zero Anchor", () => {
  const s = lattice({ weaves: 30, keystones: 2, cadences: 2 });
  const old = JSON.parse(serialize(s));
  old.v = 23;
  delete old.anchors;
  delete old.anchorCycle;
  const step = migrateForTest(old);
  assert.equal(step.v, 24);
  assert.equal(step.anchors, 0);
  assert.equal(step.anchorCycle, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.anchors, 0);
  assert.equal(back.anchorCycle, 0);
  assert.equal(back.cadences, 2);
});

test("a tampered Anchor cycle marker cannot lock or unlock purchases", () => {
  const s = lattice({ cadences: 1, anchors: 1, conv: 2 });
  const payload = JSON.parse(serialize(s));
  payload.anchorCycle = Number.MAX_SAFE_INTEGER;
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.anchorCycle, 2);
  assert.equal(E.anchorCycleReady(back), false);
  payload.anchorCycle = -100;
  const unlocked = deserialize(JSON.stringify(payload));
  assert.ok(unlocked);
  assert.equal(unlocked.anchorCycle, 0);
  assert.equal(E.anchorCycleReady(unlocked), true);
});

test("a save claiming Anchor without earning Cadence loses the claim", () => {
  const s = lattice({ cadences: 0, anchors: 3 });
  const payload = JSON.parse(serialize(s));
  payload.anchors = 3;
  payload.cadences = 0;
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.anchors, 0);
  assert.equal(back.anchorCycle, 0);
  assert.equal(E.milestoneFirst(back), C.GEN_MILESTONE_FIRST);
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

test("Anchor stays completely hidden while Cadence is the next locked milestone", async () => {
  const { UI } = await loadUI();
  const html = new UI(lattice({ weaves: 12, keystones: 0, cadences: 0 }), noop())._lattice(0);
  assert.match(html, /Lattice Keystone/);
  assert.doesNotMatch(html, /Lattice Anchor/);
});

test("the Lattice panel teases Anchor without exposing its purchase while locked", async () => {
  const { UI } = await loadUI();
  const html = new UI(lattice({ cadences: 0, anchors: 0 }), noop())._lattice(0);
  assert.match(html, /Lattice Anchor/);
  assert.match(html, /Locked/);
  assert.match(html, /0\/1 cadence/);
  assert.doesNotMatch(html, /buy-anchor/);
  assert.doesNotMatch(html, /Expansion\s*\[?24\]?/i);
});

test("the Lattice panel opens Anchor after the first Cadence and shows its rule", async () => {
  const { UI } = await loadUI();
  const s = lattice({ cadences: 1, anchors: 0 });
  const html = new UI(s, noop())._lattice(0);
  assert.match(html, /buy-anchor/);
  assert.match(html, /Lv 0\/3/);
  assert.match(html, /first count milestone|first milestone/);
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Infinity/);
  assert.equal(E.canAnchor(s), true);
});

test("the Lattice panel shows the Convergence gate between Anchor levels", async () => {
  const { UI } = await loadUI();
  const s = lattice({ cadences: 1, anchors: 1, conv: 1 });
  const html = new UI(s, noop())._lattice(0);
  assert.match(html, /Next lowering requires Convergence 2/);
  assert.match(html, /current 1\/2/);
  assert.equal(E.canAnchor(s), false);
});

test("the Lattice panel updates Anchor level and removes the action at the cap", async () => {
  const { UI } = await loadUI();
  const s = lattice({ cadences: 1, anchors: 1 });
  assert.match(new UI(s, noop())._lattice(0), /Lv 1\/3/);
  s.anchors = C.ANCHOR_MAX_LEVELS;
  const html = new UI(s, noop())._lattice(0);
  assert.doesNotMatch(html, /buy-anchor/);
  assert.match(html, /Every anchor is set/);
});

test("the Generators panel reports the anchored first threshold", async () => {
  const { UI } = await loadUI();
  const s = lattice({ cadences: 1, anchors: C.ANCHOR_MAX_LEVELS });
  const html = new UI(s, noop())._gens(0);
  assert.match(html, /begin at 8 units/);
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Infinity/);
});
