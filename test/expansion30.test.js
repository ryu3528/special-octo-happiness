import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(0);

/** A state past the two-Anchor gate, funded on every currency. */
const breachLive = ({ anchors = 2 } = {}) => {
  const s = fresh();
  s.conv = 2;
  s.weaves = 40;
  s.keystones = 1;
  s.cadences = 1;
  s.anchors = anchors;
  s.cadenceCycle = 1;
  s.anchorCycle = 1;
  s.gens[0] = 120;
  s.gens[1] = 40;
  s.essence = D("1e9");
  s.essenceTotal = D("1e12");
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  E.syncUnlocks(s);
  return s;
};

test("the save format gains an inert Breach field and a persisted unlock", () => {
  assert.ok(C.SAVE_VERSION >= 30);
  const s = fresh();
  assert.equal(s.breaches.length, C.BREACH_COUNT);
  assert.ok(s.breaches.every((level) => level === 0));
  assert.equal(E.breachLevels(s), 0);
  assert.equal(E.breachMult(s).toString(), "1");
  assert.equal(E.breachUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "breach"), false);
  assert.ok(E.UNLOCK_IDS.includes("breach"));
  assert.equal(E.unlockLabel("breach"), "Growing Breach");
  assert.equal(E.unlockNeed("breach"), "set 2 Lattice Anchors");
});

test("the Breach opens only after two Anchors and discovery is persisted", () => {
  const one = breachLive({ anchors: 1 });
  assert.equal(E.breachUnlocked(one), false);
  one.anchors = 2;
  E.syncUnlocks(one);
  assert.equal(E.breachUnlocked(one), true);
  assert.equal(one.unlocks.breach, 1);

  // Anchors are permanent, so the gate survives a full reset that wipes the
  // run-scoped counters.
  const reset = breachLive({ anchors: 2 });
  reset.conv = 0;
  reset.weaves = 0;
  reset.gens = new Array(C.GEN_COUNT).fill(0);
  assert.equal(E.breachUnlocked(reset), true);
});

test("locked Breach refuses purchases and charges nothing", () => {
  const s = breachLive({ anchors: 1 });
  const before = s.aether.toString();
  assert.deepEqual(E.buyBreach(s, 0), { ok: false, reason: "locked" });
  assert.equal(s.aether.toString(), before);
  assert.equal(E.breachLevels(s), 0);
});

test("Breach prices: Resonance grows x100 per level, Essence exponent saturates at 1", () => {
  const s = breachLive();
  const first = E.breachCost(s);
  assert.equal(first.resonance.toString(), D("1e12").toString());
  // Level 0 exponent is 0, so Essence scale is neutral: 1e12 x 1e3.
  assert.equal(first.aether.toString(), D("1e15").toString());

  s.breaches[0] = 1;
  s.essenceTotal = D("1e100");
  const second = E.breachCost(s);
  assert.equal(second.resonance.div(first.resonance).toNumber(), C.BREACH_RESONANCE_MULT);
  // Exponent 1 - 0.9 = 0.1: (1e100)^0.1 = 1e10 on top of 1e14 x 1e3.
  const log = second.aether.log10().toNumber();
  assert.ok(Math.abs(log - 27) < 1e-6, `aether log10 ${log} should be ~27`);
  // The Aether ratio per level never drops below the Resonance ratio, so the
  // Essence exponent can never make deeper levels cheaper in Aether.
  assert.ok(second.aether.div(first.aether).gte(D(C.BREACH_RESONANCE_MULT)));
});

test("Breach multiplier is 1 + POWER x levels x Resonance price and feeds global output", () => {
  const s = breachLive();
  s.breaches[0] = 1;
  const expected = D(1).add(D(C.BREACH_POWER).mul(D("1e14")));
  assert.equal(E.breachMult(s).toString(), expected.toString());

  const bare = breachLive();
  const withBreach = breachLive();
  withBreach.breaches[0] = 1;
  const ratio = E.globalMult(withBreach, 0).div(E.globalMult(bare, 0));
  const mult = E.breachMult(withBreach);
  assert.ok(mult.gt(1));
  assert.ok(ratio.gt(mult.mul("0.999999")) && ratio.lt(mult.mul("1.000001")),
    "globalMult carries the Breach factor exactly");
});

test("buyBreach charges both currencies atomically and only touches the chosen link", () => {
  const s = breachLive();
  const cost = E.breachCost(s);
  s.resonance = cost.resonance.div(2);
  const aether = s.aether.toString();
  assert.equal(E.buyBreach(s, 3).reason, "resources");
  assert.equal(s.aether.toString(), aether, "no partial Aether charge");
  assert.equal(E.breachLevels(s), 0);

  s.resonance = D("1e1000");
  s.aether = cost.aether.mul(2);
  const result = E.buyBreach(s, 3);
  assert.equal(result.ok, true);
  assert.equal(E.breachLevel(s, 3), 1);
  assert.equal(E.breachLevels(s), 1);
  assert.equal(s.aether.toString(), cost.aether.toString(), "exactly one Aether price left");
  assert.equal(E.breachUnlocked(s), true);
});

test("Breach value per price falls at every level and Essence total", () => {
  const valueAt = (level, essence) => {
    const s = breachLive();
    s.breaches[0] = level;
    s.essenceTotal = D(essence);
    const cost = E.breachCost(s);
    const before = E.breachMult(s);
    s.breaches[0] = level + 1;
    const gain = E.breachMult(s).div(before).sub(1);
    return { aether: gain.div(cost.aether), resonance: gain.div(cost.resonance) };
  };
  for (const essence of ["1e6", "1e100", "1e1000"]) {
    let previous = null;
    for (let level = 0; level < 12; level++) {
      const value = valueAt(level, essence);
      assert.ok(value.aether.gte(0) && value.resonance.gte(0));
      if (previous) {
        assert.ok(value.aether.lt(previous.aether), `aether value at ${essence} level ${level}`);
        assert.ok(value.resonance.lt(previous.resonance), `resonance value at ${essence} level ${level}`);
      }
      previous = value;
    }
  }
});

test("Anchor prices no longer inherit the weave curve or the current deep count", () => {
  const shallow = fresh();
  const deep = fresh();
  deep.weaves = 400;
  deep.gens[0] = 4000;
  deep.upg[0] = 500;
  deep.conduits[0] = 500;
  const a = E.anchorCost(shallow);
  const b = E.anchorCost(deep);
  assert.equal(a.aether.toString(), b.aether.toString());
  assert.equal(a.resonance.toString(), b.resonance.toString());
  // Anchor #2 is finite and reachable: it prices tier 1 at its ladder origin.
  deep.anchors = 1;
  const second = E.anchorCost(deep);
  assert.ok(second.aether.lt(D("1e60")));
  assert.ok(second.resonance.lt(D("1e60")));
});

test("Tether prices no longer import target stack depth or weave depth", () => {
  const base = breachLive();
  const woven = breachLive();
  woven.weaves = 800;
  const a = E.tetherCost(base, 1);
  const b = E.tetherCost(woven, 1);
  assert.equal(a.aether.toString(), b.aether.toString());
  assert.equal(a.resonance.toString(), b.resonance.toString());

  const stacked = breachLive();
  stacked.upg[1] = 300;
  stacked.conduits[1] = 100;
  const c = E.tetherCost(stacked, 1);
  assert.equal(c.resonance.toString(), a.resonance.toString(), "steps, not stack, price Resonance");
  assert.equal(c.aether.toString(), a.aether.toString(), "Aether also prices bounded steps, not the target stack");
});

test("the Breach Relay sits before Realization and buys out of reserve", () => {
  const index = C.RELAYS.findIndex((r) => r.id === "breach");
  assert.ok(index > 0);
  assert.equal(C.RELAYS[index].currency, "essence");
  assert.equal(C.RELAYS[index].cost, C.BREACH_RELAY_ESSENCE_RESERVE);
  assert.equal(C.RELAYS[index + 1].id, "realize");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");

  const s = breachLive();
  s.relays[E.relayIndex("breach")] = 1;
  const cost = E.breachCost(s);
  s.aether = cost.aether.mul(C.BREACH_RELAY_AETHER_RESERVE * 2);
  s.resonance = cost.resonance.mul(C.BREACH_RELAY_RESONANCE_RESERVE * 2);
  E.runAutomation(s, 0, { tethers: false });
  assert.equal(E.breachLevels(s), 1, "relay charges exactly one level per pass");
  assert.equal(E.breachLevel(s, 0), 1, "shallowest link charges first");

  // Below the Essence reserve the relay sits still, even when rich.
  const shy = breachLive();
  shy.relays[E.relayIndex("breach")] = 1;
  shy.essence = D(C.BREACH_RELAY_ESSENCE_RESERVE).div(2);
  E.runAutomation(shy, 0, { tethers: false });
  assert.equal(E.breachLevels(shy), 0);

  // Un-owned, the relay does nothing at all.
  const idle = breachLive();
  E.runAutomation(idle, 0, { tethers: false });
  assert.equal(E.breachLevels(idle), 0);
});

test("v29 saves migrate to v30 by relay identity with an empty Breach field", () => {
  const flags = historicalRelays(29).map((r, i) => (i % 2 === 0 ? 1 : 0));
  const migrated = migrateForTest({ v: 29, relays: flags.slice() });
  assert.ok(migrated);
  assert.equal(migrated.v, 30);
  assert.equal(migrated.breaches.length, C.BREACH_COUNT);
  assert.ok(migrated.breaches.every((level) => level === 0));
  assert.equal(migrated.relays.length, C.RELAYS.length);
  for (const r of historicalRelays(29)) {
    const oldIndex = historicalRelays(29).findIndex((x) => x.id === r.id);
    assert.equal(
      migrated.relays[E.relayIndex(r.id)], flags[oldIndex],
      `${r.id} keeps its flag by identity`,
    );
  }
  assert.equal(migrated.relays[E.relayIndex("breach")], 0, "the new slot starts off");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom", "Loom stays final");

  // End to end through deserialize: a v29 payload with Realize owned keeps it.
  const s = breachLive();
  s.realize = 1;
  const save = JSON.parse(serialize(s));
  save.v = 29;
  delete save.breaches;
  save.relays = historicalRelays(29).map((r) => (r.id === "realize" ? 1 : 0));
  const back = deserialize(JSON.stringify(save));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.breaches.length, C.BREACH_COUNT);
  assert.ok(back.breaches.every((level) => level === 0));
  assert.equal(E.relayOwned(back, "realize"), true);
  assert.equal(E.relayOwned(back, "breach"), false);
});

test("earned Breach levels and the Breach Relay round-trip through a save", () => {
  const s = breachLive();
  s.breaches[5] = 3;
  s.breaches[0] = 1;
  s.relays[E.relayIndex("breach")] = 1;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.breachLevel(back, 5), 3);
  assert.equal(E.breachLevel(back, 0), 1);
  assert.equal(E.breachLevels(back), 4);
  assert.equal(E.relayOwned(back, "breach"), true);
});

test("an unearned Breach and its relay flag are pruned on load", () => {
  const s = fresh();
  s.breaches[0] = 4;
  s.relays[E.relayIndex("breach")] = 1;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.breachLevels(back), 0, "levels pruned while locked");
  assert.equal(E.relayOwned(back, "breach"), false, "flag pruned while locked");
  assert.equal(back.breaches.length, C.BREACH_COUNT);
});

test("hostile Breach counters cannot create NaN, Infinity, or negative levels", () => {
  const s = breachLive();
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "2", 1.5]) {
    s.breaches[0] = bad;
    assert.equal(E.breachLevel(s, 0), 0);
    assert.ok(Number.isFinite(E.breachMult(s).toNumber()) || E.breachMult(s).gt(0));
  }
  s.breaches[0] = 1e12;
  assert.equal(E.breachLevel(s, 0), C.BREACH_MAX_LEVELS);
  assert.throws(() => E.breachLevel(s, C.BREACH_COUNT), RangeError);
});

test("Breach levels survive resets that wipe the run (permanent field)", () => {
  const s = breachLive();
  E.buyBreach(s, 2);
  assert.equal(E.breachLevels(s), 1);
  // Convergence and Unbinding both leave the permanent field installed; the
  // track is only ever rewritten by purchases and load-time tamper pruning.
  s.conv = 0;
  s.weaves = 0;
  s.gens = new Array(C.GEN_COUNT).fill(0);
  assert.equal(E.breachLevel(s, 2), 1);
  assert.ok(E.breachMult(s).gt(1));
});
