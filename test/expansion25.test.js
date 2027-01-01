import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A valid, already-earned Lattice state with two reachable adjacent tiers. */
const tethered = ({ anchors = 2 } = {}) => {
  const s = fresh();
  s.conv = 1;
  s.weaves = 25;
  s.keystones = 1;
  s.cadences = 1;
  s.anchors = anchors;
  s.cadenceCycle = anchors > 0 ? 1 : 0;
  s.anchorCycle = anchors > 0 ? 1 : 0;
  s.gens[0] = 100;
  s.gens[1] = 10;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  E.syncUnlocks(s);
  return s;
};

const finiteDecimal = (value) => Number.isFinite(value.m) && !value.isNegative();

test("the save format gains an inert per-tier tether track without moving relay slots", () => {
  const s = fresh();
  assert.equal(C.SAVE_VERSION, 26);
  assert.equal(s.tethers.length, C.GEN_COUNT);
  assert.ok(s.tethers.every((level) => level === 0));
  assert.equal(E.tetherCount(s), 0);
  assert.equal(E.tetherTotal(s), 0);
  assert.equal(E.tethersUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "tethers"), false);
  assert.equal(E.unlockNeed("tethers"), "set 2 Lattice Anchors");
  assert.equal(E.unlockLabel("tethers"), "Aetheric Tethers");
  assert.equal(C.RELAYS.some((relay) => relay.id === "tether"), false);
  assert.equal(C.RELAYS.length, 28, "the appended Loom relay leaves historical indices stable");
});

test("Tethers open only after two Anchors and discovery is persisted", () => {
  const s = tethered({ anchors: 1 });
  assert.equal(E.tethersUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "tethers"), false);
  s.anchors = 2;
  assert.equal(E.tethersUnlocked(s), true);
  assert.equal(E.isUnlocked(s, "tethers"), true);
  E.syncUnlocks(s);
  assert.equal(s.unlocks.tethers, 1);
  s.anchors = 0; // a later reset cannot take the discovery flag away
  assert.equal(E.isUnlocked(s, "tethers"), true);
});

test("a link needs both tiers and a real predecessor milestone", () => {
  const s = tethered();
  assert.equal(E.tetherEligible(s, 0), false);
  s.gens[0] = 0;
  assert.equal(E.tetherEligible(s, 1), false, "an empty predecessor has no stream");
  s.gens[0] = 11;
  s.gens[1] = 1;
  assert.equal(E.tetherSteps(s, 1), 0, "Anchor's first threshold is 12 here");
  assert.equal(E.tetherEligible(s, 1), false, "a ×1 purchase is not allowed");
  s.gens[0] = 12;
  assert.equal(E.tetherSteps(s, 1), 1);
  assert.equal(E.tetherEligible(s, 1), true);
  s.gens[1] = 0;
  assert.equal(E.tetherEligible(s, 1), false, "the target tier is required too");
});

test("the tether multiplier is feed-forward and exactly follows predecessor milestones", () => {
  const s = tethered();
  const targetBefore = E.genAetherOutput(s, 1);
  const predecessorBefore = E.genAetherOutput(s, 0);
  const steps = E.tetherSteps(s, 1);
  s.tethers[1] = 1;
  const expected = D(1).add(D(steps).mul(D(C.TETHER_POWER)));
  assert.equal(E.tetherMult(s, 1).toString(), expected.toString());
  assert.equal(E.genAetherOutput(s, 1).toString(), targetBefore.mul(expected).toString());
  assert.equal(E.genAetherOutput(s, 0).toString(), predecessorBefore.toString());
  assert.equal(E.tetherMult(s, 0).toString(), "1", "there is no link into tier zero");
});

test("predecessor marginal value includes only an actual cross-tier milestone gain", () => {
  const s = tethered();
  s.gens[0] = 11; // the next unit reaches the first Anchor-adjusted milestone
  s.gens[1] = 10;
  s.tethers[1] = 0;
  const without = E.genMarginalAether(s, 0);
  s.tethers[1] = 1;
  const withTether = E.genMarginalAether(s, 0);
  const targetBefore = E.genAetherOutput(s, 1);
  s.gens[0] = 12;
  const targetAfter = E.genAetherOutput(s, 1);
  assert.equal(withTether.sub(without).toString(), targetAfter.sub(targetBefore).toString());

  s.gens[0] = 100;
  s.tethers[1] = 0;
  const flatWithout = E.genMarginalAether(s, 0);
  s.tethers[1] = 1;
  assert.equal(E.genMarginalAether(s, 0).toString(), flatWithout.toString(),
    "a purchase within the same milestone interval has no induced Tether gain");
});

test("tampered tether levels cannot activate output before the Anchor gate", () => {
  const s = tethered({ anchors: 0 });
  s.tethers[1] = C.TETHER_MAX_LEVELS;
  const before = E.genAetherOutput(s, 1);
  assert.equal(E.tethersUnlocked(s), false);
  assert.equal(E.tetherMult(s, 1).toString(), "1");
  assert.equal(E.genAetherOutput(s, 1).toString(), before.toString());
  assert.equal(E.buyTether(s, 1).reason, "locked");
});

test("the multiplier cache separates level and milestone-step domains", () => {
  const a = tethered();
  a.tethers[1] = 1;
  const first = E.tetherMult(a, 1).toString();
  const b = tethered();
  b.gens[0] = 1000;
  b.tethers[1] = 2;
  const second = E.tetherMult(b, 1).toString();
  assert.notEqual(first, second);
  assert.equal(E.tetherMult(a, 1).toString(), first, "cached values are immutable and reusable");
  assert.equal(E.tetherMult(b, 1).toString(), second);
});

test("both tether prices include target, predecessor, Lattice, tier, and level curves", () => {
  const s = tethered();
  const depth = D(C.GEN_COST_MULT).pow(s.gens[0]);
  const expectedAether = E.genUnitCost(s, 1)
    .mul(depth).mul(D(C.TETHER_WEAVE_AETHER_MULT).pow(E.weavesOf(s)))
    .mul(D(C.TETHER_AETHER_BASE));
  const expectedResonance = D(C.TETHER_WEAVE_RESONANCE_MULT).pow(E.weavesOf(s))
    .mul(depth).mul(D(C.TETHER_RESONANCE_TIER_MULT).pow(0));
  const first = E.tetherCost(s, 1);
  assert.equal(first.aether.toString(), expectedAether.toString());
  assert.equal(first.resonance.toString(), expectedResonance.toString());
  s.tethers[1] = 1;
  const second = E.tetherCost(s, 1);
  assert.equal(second.aether.div(first.aether).toNumber(), C.TETHER_AETHER_MULT);
  assert.equal(second.resonance.div(first.resonance).toNumber(), C.TETHER_RESONANCE_LEVEL_MULT);
  assert.equal(C.TETHER_AETHER_MULT, 100, "each level adds a fixed bonus for 100x the price");
});

test("Tether purchases are atomic in Aether and Resonance", () => {
  const s = tethered();
  const cost = E.tetherCost(s, 1);
  s.aether = cost.aether.div(2);
  const resonanceBefore = s.resonance;
  assert.equal(E.buyTether(s, 1).reason, "resources");
  assert.equal(s.tethers[1], 0);
  assert.equal(s.resonance.toString(), resonanceBefore.toString());

  s.aether = D("1e1000");
  s.resonance = cost.resonance.div(2);
  const aetherBefore = s.aether;
  assert.equal(E.buyTether(s, 1).reason, "resources");
  assert.equal(s.aether.toString(), aetherBefore.toString());
  assert.equal(s.tethers[1], 0);

  s.aether = cost.aether;
  s.resonance = cost.resonance;
  assert.equal(E.buyTether(s, 1).ok, true);
  assert.equal(s.tethers[1], 1);
  assert.ok(s.aether.isZero() && s.resonance.isZero(), "exact purchases never leave a negative or dust balance");
});

test("capped, ineligible, and hostile tether counters cannot create free or invalid purchases", () => {
  const s = tethered();
  s.tethers[1] = C.TETHER_MAX_LEVELS;
  const aether = s.aether;
  const resonance = s.resonance;
  assert.equal(E.buyTether(s, 1).reason, "cap");
  assert.equal(s.aether.toString(), aether.toString());
  assert.equal(s.resonance.toString(), resonance.toString());

  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "2", 1.5, 1e9]) {
    s.tethers[1] = bad;
    const level = E.tetherLevel(s, 1);
    assert.ok(Number.isInteger(level) && level >= 0 && level <= C.TETHER_MAX_LEVELS);
    assert.ok(finiteDecimal(E.tetherMult(s, 1)));
  }
  s.tethers[1] = 3;
  s.gens[0] = E.MAX_GEN_COUNT;
  s.gens[1] = E.MAX_GEN_COUNT;
  assert.ok(finiteDecimal(E.tetherMult(s, 1)));
  assert.ok(finiteDecimal(E.genAetherOutput(s, 1)));
  assert.ok(finiteDecimal(E.tetherCost(s, 1).aether));
  assert.ok(finiteDecimal(E.tetherCost(s, 1).resonance));
});

test("Tether levels and discovery survive a run reset", () => {
  const s = tethered();
  s.tethers[1] = 2;
  E.syncUnlocks(s);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  assert.equal(s.tethers[1], 2);
  assert.equal(s.anchors, 2);
  assert.equal(E.isUnlocked(s, "tethers"), true);
  assert.ok(s.gens.every((count) => count === 0));
});

test("v24 saves migrate to v25 with zero Tethers and no relay remapping", () => {
  const s = tethered();
  s.tethers[1] = 2;
  const old = JSON.parse(serialize(s));
  old.v = 24;
  delete old.tethers;
  old.unlocks.tethers = 0;
  const migrated = migrateForTest(old);
  assert.equal(migrated.v, 25);
  assert.deepEqual(migrated.tethers, new Array(C.GEN_COUNT).fill(0));
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.deepEqual(back.tethers, new Array(C.GEN_COUNT).fill(0));
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("save round-trips preserve Tethers and prune unknown unlock keys", () => {
  const s = tethered();
  s.tethers[1] = 2;
  const raw = JSON.parse(serialize(s));
  raw.unlocks.obsoleteExpansionKey = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.tethers[1], 2);
  assert.equal(back.tethers[0], 0);
  assert.equal(Object.hasOwn(back.unlocks, "obsoleteExpansionKey"), false);
  assert.equal(E.isUnlocked(back, "tethers"), true);
});

test("Tethers and their discovery flag survive a deep reset", () => {
  const s = tethered();
  s.tethers[1] = 2;
  E.syncUnlocks(s);
  s.axiomTotal = D("1e1000");
  assert.equal(E.unbind(s).ok, true);
  assert.equal(s.anchors, 2, "Anchor levels are permanent");
  assert.equal(s.tethers[1], 2);
  assert.equal(s.unlocks.tethers, 1);
  assert.equal(E.isUnlocked(s, "tethers"), true);
  assert.equal(E.tethersUnlocked(s), true);
});

test("a disclosure flag cannot preserve unearned Tether claims on load", () => {
  const raw = JSON.parse(serialize(tethered()));
  raw.anchors = 1;
  raw.unlocks.tethers = 1;
  raw.tethers = new Array(C.GEN_COUNT).fill(3);
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.ok(back.tethers.every((level) => level === 0));
  assert.equal(E.tethersUnlocked(back), false);
  assert.equal(E.tetherMult(back, 1).toString(), "1");
  assert.equal(E.buyTether(back, 1).reason, "locked");
});

test("load clamps hostile Tether arrays and drops claims without two Anchors", () => {
  const raw = JSON.parse(serialize(tethered()));
  raw.tethers = [99, -2, "3", 1.5, null, Number.POSITIVE_INFINITY];
  raw.unlocks.tethers = 0;
  const clamped = deserialize(JSON.stringify(raw));
  assert.ok(clamped);
  assert.equal(clamped.tethers[0], 0);
  assert.ok(clamped.tethers.every((level) => Number.isInteger(level) && level >= 0 && level <= C.TETHER_MAX_LEVELS));

  raw.anchors = 1;
  raw.tethers = new Array(C.GEN_COUNT).fill(3);
  const dropped = deserialize(JSON.stringify(raw));
  assert.ok(dropped);
  assert.ok(dropped.tethers.every((level) => level === 0));
});

test("the Lattice Relay can be controlled without changing Anchor production", () => {
  const s = tethered();
  // Keep Weave locked so this unit test isolates the Tether automation branch.
  s.conv = 0;
  s.relays[E.relayIndex("lattice")] = 1;
  const cost = E.tetherCost(s, 1);
  s.aether = cost.aether.mul(C.TETHER_RELAY_AETHER_RESERVE);
  s.resonance = cost.resonance.mul(C.TETHER_RELAY_RESONANCE_RESERVE);
  const firstThreshold = E.milestoneFirst(s);
  E.runAutomation(s, 0, { tethers: false });
  assert.equal(s.tethers[1], 0);
  assert.equal(E.milestoneFirst(s), firstThreshold);
  E.runAutomation(s, 0, { tethers: true });
  assert.equal(s.tethers[1], 1);
  assert.equal(E.milestoneFirst(s), firstThreshold);
  assert.ok(s.aether.gte(0) && s.resonance.gte(0));
});

test("the simulator generator-ranking hook uses normal atomic generator purchases", () => {
  const s = tethered();
  s.relays.fill(0);
  s.relays[E.relayIndex("gen")] = 1;
  s.runAether = D(0);
  const before = s.gens[1];
  const seen = [];
  E.runAutomation(s, 0, {
    generatorValue: (state, i) => {
      seen.push(i);
      return D(i === 1 ? 1 : 0);
    },
  });
  assert.ok(seen.includes(1), "the hook is consulted for affordable tiers");
  assert.ok(s.gens[1] > before, "the prioritized tier is bought");
  assert.equal(s.gens[0], 100, "unselected tiers are untouched");
  assert.ok(s.aether.gte(0), "the normal charge path cannot overdraw Aether");
});
