import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(0);

/** A state that has Realized once, so Convection is open, with deep stacks. */
const convectionLive = () => {
  const s = fresh();
  s.realize = 1;
  E.syncUnlocks(s);
  s.gens[0] = 120;
  s.gens[1] = 60;
  s.upg[0] = 40;
  s.conduits[0] = 25;
  s.aether = D("1e2000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e2000");
  return s;
};

test("Convection opens on the first Realization and not before", () => {
  assert.ok(C.SAVE_VERSION >= 29);
  const s = fresh();
  assert.equal(E.convectionUnlocked(s), false);
  assert.equal(E.convectionLevels(s), 0);
  assert.equal(E.convectionMult(s, 0).toString(), "1");
  assert.equal(E.convectionBestMult(s).toString(), "1");
  assert.ok(E.UNLOCK_IDS.includes("convection"));
  assert.equal(E.unlockLabel("convection"), "Aetheric Convection");

  // A Nova bank alone is enough: a run that has spent its Novae keeps the layer.
  s.novae = D(3);
  E.syncUnlocks(s);
  assert.equal(E.convectionUnlocked(s), true);
  assert.equal(E.isUnlocked(s, "convection"), true);
});

test("locked Convection quotes nothing and refuses purchases", () => {
  const s = fresh();
  s.aether = D("1e5000");
  s.resonance = D("1e5000");
  const cost = E.convectionCost(s, 0);
  assert.equal(cost.aether.toString(), "0");
  assert.equal(cost.resonance.toString(), "0");
  assert.equal(E.canConvection(s, 0), false);
  assert.deepEqual(E.buyConvection(s, 0), { ok: false, reason: "locked" });
  assert.equal(E.convectionLevels(s), 0);
});

test("Convection Depth is that tier's Upgrade and Conduit stack in log space", () => {
  const s = convectionLive();
  // Shallow stacks are exact: 1 + 1.5^25 of Upgrade power folded with Conduits.
  s.upg[0] = 0;
  s.conduits[0] = 25;
  const exact = Math.log10(1 + Math.pow(C.CONDUITS[0].power, 25));
  assert.ok(Math.abs(E.convectionDepth(s, 0) - exact) < 1e-9);

  // Depth rises with either stack and never overflows, even absurdly deep ones.
  s.conduits[0] = 4000;
  const deep = E.convectionDepth(s, 0);
  assert.ok(Number.isFinite(deep) && deep > 1000);
  s.upg[0] = 1000;
  assert.ok(E.convectionDepth(s, 0) > deep);
  // The deep path is log-space: no 1e1200 Decimal ever materialises.
  s.upg[0] = 1e6;
  assert.ok(Number.isFinite(E.convectionDepth(s, 0)));
});

test("Convection multiplier is linear in level and depth", () => {
  const s = convectionLive();
  const depth = E.convectionDepth(s, 0);
  s.convection[0] = 0;
  assert.equal(E.convectionMult(s, 0).toString(), "1");
  s.convection[0] = 10;
  const m10 = E.convectionMult(s, 0).toNumber();
  assert.ok(Math.abs(m10 - (1 + C.CONVECTION_POWER * 10 * depth)) < 1e-9);
  s.convection[0] = 20;
  const m20 = E.convectionMult(s, 0).toNumber();
  assert.ok(Math.abs(m20 - (1 + C.CONVECTION_POWER * 20 * depth)) < 1e-9);
  // Doubling levels doubles the *lift*, so the layer is worth more the deeper
  // the tier it amplifies is stacked.
  assert.ok(Math.abs((m20 - 1) - 2 * (m10 - 1)) < 1e-9);
  assert.equal(E.convectionLevels(s), 20);
  assert.equal(E.convectionBestMult(s).toString(), E.convectionMult(s, 0).toString());
});

test("Convection lifts that tier's output and nothing else's", () => {
  const s = convectionLive();
  s.gens[2] = 10;
  const before = E.genAetherOutput(s, 0);
  const other = E.genAetherOutput(s, 2);
  const marginalBefore = E.genMarginalAether(s, 0);
  s.convection[0] = 7;
  const mult = E.convectionMult(s, 0);
  assert.ok(mult.gt(1));
  assert.equal(E.genAetherOutput(s, 0).div(before).toNumber().toFixed(9), mult.toNumber().toFixed(9));
  assert.equal(E.genAetherOutput(s, 2).toString(), other.toString());
  assert.ok(E.genMarginalAether(s, 0).gt(marginalBefore));
});

test("Convection's dual price outruns its output on both curves", () => {
  const s = convectionLive();
  // Value per Aether is compared in log space: after twenty levels the price is
  // ~1e120 tiers deep and a plain ratio would collapse to 0 or Infinity.
  const valuePerAether = [];
  let prev = null;
  let prevLift = 0;
  for (let level = 1; level <= 20; level++) {
    s.convection[0] = level;
    const cost = E.convectionCost(s, 0);
    if (prev) {
      assert.ok(cost.aether.gt(prev.aether), "Aether price must rise every level");
      assert.ok(cost.resonance.gt(prev.resonance), "Resonance price must rise every level");
    }
    const lift = E.convectionMult(s, 0).toNumber() - 1;
    assert.ok(lift > prevLift, "the additive lift still rises every level");
    // log10(value) - log10(price); if this falls every level the curve is honest.
    valuePerAether.push(Math.log10(lift) - cost.aether.log10());
    prev = cost;
    prevLift = lift;
  }
  for (let i = 1; i < valuePerAether.length; i++) {
    assert.ok(valuePerAether[i] < valuePerAether[i - 1], `value per level rose at level ${i + 1}`);
  }
  // The Aether half is anchored on the tier's own unit price, so it tracks the
  // generator ladder instead of drifting away from it.
  s.convection[0] = 0;
  const unit = E.genUnitCost(s, 0);
  assert.equal(E.convectionCost(s, 0).aether.div(unit).toString(), D(C.CONVECTION_AETHER_BASE).toString());
});

test("buyConvection charges both currencies atomically", () => {
  const s = convectionLive();
  const cost = E.convectionCost(s, 3);
  // Resonance short: no Aether is spent and no level is installed.
  s.resonance = cost.resonance.div(2);
  const aetherBefore = s.aether.toString();
  assert.deepEqual(E.buyConvection(s, 3), { ok: false, reason: "resources" });
  assert.equal(s.aether.toString(), aetherBefore);
  assert.equal(E.convectionLevel(s, 3), 0);

  // Aether short, Resonance in hand: same contract.
  s.aether = cost.aether.div(2);
  s.resonance = D("1e2000");
  const resonanceBefore = s.resonance.toString();
  assert.deepEqual(E.buyConvection(s, 3), { ok: false, reason: "resources" });
  assert.equal(s.resonance.toString(), resonanceBefore);
  assert.equal(E.convectionLevel(s, 3), 0);

  // Both in hand: one level, both banks charged exactly once.
  s.aether = cost.aether.mul(10);
  s.resonance = cost.resonance.mul(10);
  const a0 = s.aether.toString();
  const r0 = s.resonance.toString();
  const a = E.buyConvection(s, 3);
  assert.equal(a.ok, true);
  assert.equal(E.convectionLevel(s, 3), 1);
  assert.ok(s.aether.lt(D(a0)));
  assert.ok(s.resonance.lt(D(r0)));
  assert.ok(E.convectionCost(s, 3).aether.gt(cost.aether));
});

test("Convection levels are clamped at the configurable cap", () => {
  const s = convectionLive();
  s.convection[0] = C.CONVECTION_MAX_LEVELS + 5000;
  assert.equal(E.convectionLevel(s, 0), C.CONVECTION_MAX_LEVELS);
  s.aether = D("1e2000");
  s.resonance = D("1e2000");
  assert.equal(E.canConvection(s, 0), false);
  assert.deepEqual(E.buyConvection(s, 0), { ok: false, reason: "cap" });
  // Tampered negative or non-finite levels read as zero, never negative credit.
  s.convection[0] = -12;
  assert.equal(E.convectionLevel(s, 0), 0);
  s.convection[0] = NaN;
  assert.equal(E.convectionLevel(s, 0), 0);
});

test("the Convection Relay sits in the Nova group and buys out of reserve", () => {
  const index = C.RELAYS.findIndex((r) => r.id === "convection");
  assert.ok(index > 0);
  assert.equal(C.RELAYS[index].currency, "novae");
  assert.equal(C.RELAYS[index + 1].id, "breach");
  assert.equal(C.RELAYS[index + 2].id, "realize");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");

  const s = convectionLive();
  // Only tier 0 holds units, so the cheapest eligible tier is unambiguous.
  s.gens[1] = 0;
  s.unlocks.convection = true;
  s.relays[E.relayIndex("convection")] = 1;
  s.novae = D(0);
  // A single level is unaffordable out of reserve, so the relay must sit still.
  s.aether = E.convectionCost(s, 0).aether.mul(C.CONVECTION_RELAY_RESERVE - 1);
  s.resonance = D("1e2000");
  E.runAutomation(s, 0, { tethers: false });
  assert.equal(E.convectionLevels(s), 0, "relay must not eat below its reserve");

  // Funded comfortably, one pass buys exactly CONVECTION_RELAY_LEVELS.
  s.aether = D("1e2000");
  const before = E.convectionLevels(s);
  E.runAutomation(s, 0, { tethers: false });
  assert.equal(E.convectionLevels(s) - before, C.CONVECTION_RELAY_LEVELS);

  // Un-owned, the relay does nothing at all.
  const idle = convectionLive();
  idle.gens[1] = 0;
  idle.unlocks.convection = true;
  idle.relays[E.relayIndex("convection")] = 0;
  const aether = idle.aether.toString();
  E.runAutomation(idle, 0, { tethers: false });
  assert.equal(E.convectionLevels(idle), 0);
  assert.equal(idle.aether.toString(), aether);
});

test("v28 saves migrate to v29 with an empty Convection array", () => {
  const s = convectionLive();
  s.convection = new Array(C.GEN_COUNT).fill(0);
  s.convection[2] = 9;
  const save = JSON.parse(serialize(s));
  save.v = 28;
  delete save.convection;
  // The frozen v28 layout parked Realize at index 27; the live registry parks it
  // at 28 because Convection took the slot before it. Switching it on proves
  // the migration remaps flags by relay identity, not by position.
  save.relays = historicalRelays(28).map((r) => (r.id === "realize" ? 1 : 0));
  assert.equal(historicalRelays(28).findIndex((r) => r.id === "realize"), 27);
  assert.notEqual(C.RELAYS.findIndex((r) => r.id === "realize"), 27);

  const migrated = deserialize(JSON.stringify(save));
  assert.ok(migrated);
  assert.equal(migrated.v, C.SAVE_VERSION);
  assert.equal(migrated.convection.length, C.GEN_COUNT);
  assert.ok(migrated.convection.every((l) => l === 0));
  assert.equal(E.relayOwned(migrated, "realize"), true, "Realize keeps its flag after the shift");
  assert.equal(E.relayOwned(migrated, "convection"), false, "the new slot starts off");
});

test("Convection levels and its relay flag round-trip through a save", () => {
  const s = convectionLive();
  s.convection = new Array(C.GEN_COUNT).fill(0);
  s.convection[0] = 4;
  s.convection[7] = 2;
  s.relays[E.relayIndex("convection")] = 1;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.relayOwned(back, "convection"), true);
  assert.equal(E.convectionLevel(back, 0), 4);
  assert.equal(E.convectionLevel(back, 7), 2);
  assert.equal(E.convectionLevels(back), 6);
  assert.ok(E.convectionMult(back, 0).gt(1));
});

test("an unearned Convection flag and out-of-range levels are pruned", () => {
  const s = fresh();
  s.relays[E.relayIndex("convection")] = 1;
  s.convection = new Array(C.GEN_COUNT).fill(0);
  s.convection[0] = 1e9;
  s.convection[C.GEN_COUNT - 1] = 3;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.realize, 0);
  assert.equal(E.relayOwned(back, "convection"), false, "flag pruned while locked");
  assert.equal(E.convectionLevels(back), 0, "levels pruned while locked");
  assert.equal(back.convection.length, C.GEN_COUNT);
});
