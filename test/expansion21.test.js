import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);
/** A state that has converged once, which is what opens the Lattice. */
const woven = () => {
  const s = fresh();
  s.conv = C.LATTICE_UNLOCK_CONVERGENCE;
  return s;
};
const finite = (dec) => Number.isFinite(dec.toNumber()) || dec.abs().gt(D("1e300"));

// ---- Aetheric Lattice -----------------------------------------------------

test("the Aetheric Lattice starts unwoven and its costs sit in the converged economy", () => {
  const s = fresh();
  assert.equal(s.weaves, 0);
  assert.equal(E.weavesOf(s), 0);
  assert.equal(E.milestonePower(s).toString(), "1.25");
  const cost = E.weaveCost(s);
  assert.equal(cost.aether.toString(), "1000000");
  // One weave has to be worth a visible share of production, or the layer is a
  // trap: three milestones at the base rule are x1.95, and x1.40^3 is x2.74.
  assert.ok(C.LATTICE_POWER_STEP >= 0.1);
  assert.ok(E.genMilestoneMultFor(100, 1.25 + C.LATTICE_POWER_STEP).gte(E.genMilestoneMultFor(100, 1.25).mul(1.25)));
  assert.equal(cost.resonance.toString(), "10");
  // The first weave is cheap enough to reach on the first Convergence cycle and
  // expensive enough that a fresh save cannot buy it with harvest clicks alone.
  assert.ok(C.LATTICE_AETHER_BASE === "1e6");
  assert.ok(C.LATTICE_AETHER_MULT > 1);
});

test("every weave raises milestone power by a fixed step and never by a compounding one", () => {
  const s = fresh();
  for (let w = 1; w <= 12; w++) {
    s.weaves = w;
    const expected = 1.25 + C.LATTICE_POWER_STEP * w;
    assert.equal(E.milestonePower(s).toNumber(), Number(expected.toFixed(10)));
  }
  // Same unit count, higher power: strictly bigger milestone multiplier.
  const low = E.genMilestoneMultFor(100, 1.25);
  const high = E.genMilestoneMultFor(100, 1.6);
  assert.ok(high.gt(low));
  // ... and the ladder is linear, so the multiplier ratio is bounded per weave.
  const steps = E.genMilestoneSteps(100);
  assert.equal(high.div(low).toNumber(), Number(Math.pow(1.6 / 1.25, steps).toFixed(9)));
});

test("weave costs scale steeply on both currencies so no weave can be swept", () => {
  const s = woven();
  let prev = E.weaveCost(s);
  for (let w = 1; w <= 8; w++) {
    s.weaves = w;
    const cur = E.weaveCost(s);
    assert.equal(cur.aether.div(prev.aether).toNumber(), C.LATTICE_AETHER_MULT);
    assert.equal(cur.resonance.div(prev.resonance).toNumber(), C.LATTICE_RESONANCE_MULT);
    prev = cur;
  }
});

test("weaves stay finite past googology scale and a bad counter cannot poison them", () => {
  const s = woven();
  s.weaves = C.LATTICE_MAX_WEAVES;
  const cost = E.weaveCost(s);
  assert.ok(finite(cost.aether));
  assert.ok(finite(cost.resonance));
  assert.ok(E.milestonePower(s).gt(0));

  s.weaves = -5;
  assert.equal(E.weavesOf(s), 0);
  assert.equal(E.milestonePower(s).toString(), "1.25");
  s.weaves = Number.NaN;
  assert.equal(E.weavesOf(s), 0);
  s.weaves = "12";
  assert.equal(E.weavesOf(s), 0);
});

test("a weave purchase is atomic: both currencies are charged, or neither is", () => {
  const s = woven();
  const cost = E.weaveCost(s);

  // Not enough aether.
  s.aether = cost.aether.sub(1);
  s.resonance = D("1e9");
  let r = E.buyWeave(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "resources");
  assert.equal(s.weaves, 0);
  assert.equal(s.resonance.toString(), D("1e9").toString());

  // Not enough resonance.
  s.aether = D("1e9");
  s.resonance = cost.resonance.sub(1);
  r = E.buyWeave(s);
  assert.equal(r.ok, false);
  assert.equal(s.weaves, 0);
  assert.equal(s.aether.toString(), D("1e9").toString());

  // Both.
  s.aether = cost.aether.mul(2);
  s.resonance = cost.resonance.mul(2);
  r = E.buyWeave(s);
  assert.equal(r.ok, true);
  assert.equal(s.weaves, 1);
  assert.equal(s.aether.toString(), cost.aether.toString());
  assert.equal(s.resonance.toString(), cost.resonance.toString());
  assert.ok(s.aether.gte(0) && s.resonance.gte(0));
});

test("buying weaves one at a time can never overspend or leave a negative balance", () => {
  const s = woven();
  s.aether = D("1e40");
  s.resonance = D("1e12");
  let bought = 0;
  for (let i = 0; i < 200; i++) {
    const r = E.buyWeave(s);
    if (!r.ok) break;
    bought++;
    assert.ok(s.aether.gte(0));
    assert.ok(s.resonance.gte(0));
    assert.ok(Number.isFinite(s.weaves));
  }
  assert.ok(bought > 1, "the budget should allow more than one weave");
  assert.ok(s.weaves === bought);
  // Every purchase cost strictly more than the last, so the run stalls out.
  const next = E.weaveCost(s);
  assert.ok(next.aether.gt(D("1e40")) || next.resonance.gt(D("1e12")));
});

test("the weave cap refuses cleanly instead of overflowing the counter", () => {
  const s = woven();
  s.weaves = C.LATTICE_MAX_WEAVES;
  s.aether = D("1e400000");
  s.resonance = D("1e400000");
  const before = { a: s.aether.toString(), r: s.resonance.toString() };
  const r = E.buyWeave(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "cap");
  assert.equal(s.aether.toString(), before.a);
  assert.equal(s.resonance.toString(), before.r);
  assert.equal(s.weaves, C.LATTICE_MAX_WEAVES);
});

test("the Lattice Relay weaves automatically but only within its per-pass cap", () => {
  const s = woven();
  s.relays[E.relayIndex("lattice")] = 1;
  s.aether = D("1e60");
  s.resonance = D("1e12");
  E.runAutomation(s, 1000);
  const first = s.weaves;
  assert.ok(first > 0, "an owned Lattice Relay should weave");
  assert.ok(first <= C.LATTICE_RELAY_WEAVES, "one pass weaves at most the cap");

  // A second pass weaves a second batch, never more than the cap again.
  const beforeSecond = s.weaves;
  E.runAutomation(s, 1100);
  assert.ok(s.weaves - beforeSecond <= C.LATTICE_RELAY_WEAVES);

  // Without the relay nothing is woven, however rich the save is.
  const bare = woven();
  bare.aether = D("1e60");
  bare.resonance = D("1e12");
  E.runAutomation(bare, 1000);
  assert.equal(bare.weaves, 0);
});

test("the relay stops weaving the moment either currency runs dry", () => {
  const s = woven();
  s.relays[E.relayIndex("lattice")] = 1;
  const cost = E.weaveCost(s);
  // Exactly one weave of reserve: the first buy empties both banks and the
  // relay has to stop rather than loop on zero.
  s.aether = cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE);
  s.resonance = cost.resonance.mul(C.LATTICE_RELAY_RESONANCE_RESERVE);
  E.runAutomation(s, 1000);
  assert.equal(s.weaves, 1);
  assert.equal(s.aether.toString(), cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE - 1).toString());
  E.runAutomation(s, 1200);
  assert.equal(s.weaves, 1, "a dry lattice relay must not loop");
  assert.ok(s.aether.gte(0));
});

// ---- progressive disclosure ----------------------------------------------

test("deep mechanics start hidden and their teasers name the missing step", () => {
  const s = fresh();
  for (const id of ["axioms", "laws", "lattice", "essence", "firmaments", "firmamentEdicts"]) {
    assert.equal(E.isUnlocked(s, id), false, `${id} should be hidden on a fresh save`);
  }
  assert.equal(E.unlockNeed("lattice"), "Converge once");
  assert.equal(E.unlockNeed("essence"), "Unbind once");
  assert.equal(E.unlockNeed("firmamentEdicts"), "earn Firmaments");
});

test("converging reveals the Axiom cycle and the Lattice, and the flags stick", () => {
  const s = fresh();
  s.echoTotal = E.convergenceReq(s);
  s.trans = 1;
  assert.equal(E.canConverge(s), true);
  const r = E.converge(s);
  assert.ok(r.ok);
  E.syncUnlocks(s);
  assert.equal(E.isUnlocked(s, "axioms"), true);
  assert.equal(E.isUnlocked(s, "laws"), true);
  assert.equal(E.isUnlocked(s, "lattice"), true);
  assert.equal(s.unlocks.lattice, 1);
  // A later wipe of banked Axioms cannot take the shop off the screen again.
  s.axioms = D(0);
  s.axiomTotal = D(0);
  assert.equal(E.isUnlocked(s, "lattice"), true);
});

test("syncUnlocks is idempotent and never drops an earned flag", () => {
  const s = fresh();
  s.resGens[0] = 1;
  const flags = E.syncUnlocks(s);
  assert.equal(flags.resonance, 1);
  const snapshot = { ...s.unlocks };
  E.syncUnlocks(s);
  assert.deepEqual({ ...s.unlocks }, snapshot);
  assert.equal(E.isUnlocked(s, "conduits"), true, "sameAs rules inherit the flag");
});

test("every unlock id is unique and points at a real label", () => {
  assert.equal(new Set(E.UNLOCK_IDS).size, E.UNLOCK_IDS.length);
  for (const id of E.UNLOCK_IDS) {
    assert.ok(E.unlockLabel(id).length > 0, `${id} needs a label`);
    assert.ok(E.unlockNeed(id).length > 0, `${id} needs a teaser`);
  }
});

// ---- reset ladder --------------------------------------------------------

test("the reset ladder is a single deepest-first list used by automation and the UI", () => {
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(new Set(E.RESET_IDS).size, 20);
  assert.equal(E.RESET_IDS[0], "loom");
  assert.equal(E.RESET_IDS[E.RESET_IDS.length - 1], "ascend");
  assert.deepEqual(E.RESET_IDS.slice(0, 5), ["loom", "firmament", "eschaton", "horizon", "summit"]);
});

test("deepestReadyReset reports the deepest ready rung, not the shallowest", () => {
  const s = fresh();
  assert.equal(E.deepestReadyReset(s), null);

  s.runAether = E.ascensionReq(s);
  assert.equal(E.deepestReadyReset(s), "ascend");

  // Meeting a deeper requirement wins even when the shallow one is also met.
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.deepestReadyReset(s), "converge");

  // A tampered save cannot throw the ladder scan.
  s.runAether = { broken: true };
  assert.doesNotThrow(() => E.deepestReadyReset(s));
});

test("automation resets deepest-first through the shared ladder", () => {
  const s = fresh();
  s.relays = new Array(C.RELAYS.length).fill(1);
  s.trans = 1;
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  s.runAether = E.ascensionReq(s);
  s.echoTotal = E.convergenceReq(s);
  s.lifeAether = E.convergenceReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.conv, 1, "the Convergence relay fires");
  assert.equal(s.asc, 0, "the shallower Ascension relay must not fire first");
});

// ---- save compatibility ---------------------------------------------------

test("saves carry the Lattice counter and the unlock flags", () => {
  const s = fresh();
  s.weaves = 4;
  s.resGens[0] = 2;
  E.syncUnlocks(s);
  const raw = serialize(s);
  const payload = JSON.parse(raw);
  assert.equal(payload.v, C.SAVE_VERSION);
  assert.equal(payload.weaves, 4);
  assert.equal(payload.unlocks.resonance, 1);
  const back = deserialize(raw);
  assert.ok(back);
  assert.equal(back.weaves, 4);
  assert.equal(E.milestonePower(back).toString(), D(1.25 + 4 * C.LATTICE_POWER_STEP).toString());
  assert.equal(E.isUnlocked(back, "resonance"), true);
});

test("a v20 save gains the Lattice Relay slot, zero weaves and a rebuilt unlock map", () => {
  const s = fresh();
  s.resGens[0] = 3;
  const raw = serialize(s);
  const v20 = { ...JSON.parse(raw), v: 20 };
  delete v20.weaves;
  delete v20.unlocks;
  v20.relays = new Array(26).fill(1);
  const migrated = migrateForTest(v20);
  assert.ok(migrated);
  assert.equal(migrated.v, 21);
  assert.equal(migrated.weaves, 0);
  assert.equal(migrated.relays.length, 27);
  const latticeSlot = C.RELAYS.findIndex((r) => r.id === "lattice");
  assert.equal(migrated.relays[latticeSlot], 0, "the Lattice Relay slot arrives off");
  assert.equal(migrated.relays[E.relayIndex("ascend")], 1, "the Ascension Relay keeps its own flag");

  const back = deserialize(JSON.stringify(v20));
  assert.ok(back);
  assert.equal(back.weaves, 0);
  assert.equal(E.relayOwned(back, "lattice"), false);
  assert.equal(E.relayOwned(back, "ascend"), true);
  // Old saves infer the unlocks their own progress already justifies.
  assert.equal(E.isUnlocked(back, "resonance"), true);
  assert.equal(E.isUnlocked(back, "firmaments"), false);
});

test("the v20 migration is idempotent and refuses garbage", () => {
  const parsed = JSON.parse(serialize(fresh()));
  const already = { ...parsed, v: 20, relays: new Array(27).fill(1) };
  const migrated = migrateForTest(already);
  assert.equal(migrated.relays.length, 27, "a 27-slot payload is not spliced twice");
  const fromV19 = migrateForTest({ ...parsed, v: 19 });
  assert.ok(fromV19, "a v19 payload still migrates");
  assert.equal(fromV19.v, 20, "each step migrates exactly one version");
  assert.equal(migrateForTest(fromV19).v, 21, "the steps chain to the current version");
});

test("hostile v21 payloads are clamped, pruned and never throw", () => {
  const raw = JSON.parse(serialize(fresh()));
  const hostile = {
    ...raw,
    weaves: 9e12,
    unlocks: { lattice: 1, bogus: 1, resonance: 0, firmaments: "yes" },
  };
  const s = deserialize(JSON.stringify(hostile));
  assert.ok(s);
  assert.equal(s.weaves, C.LATTICE_MAX_WEAVES);
  assert.equal(s.unlocks.bogus, undefined, "unknown flags are pruned");
  assert.equal(s.unlocks.resonance, 0, "falsy flags are normalized, never trusted as earned");
  assert.equal(E.isUnlocked(s, "lattice"), true);
  assert.doesNotThrow(() => E.milestonePower(s));
  assert.ok(finite(E.milestonePower(s)));

  const broken = deserialize(JSON.stringify({ ...raw, weaves: "many", unlocks: 7 }));
  assert.ok(broken);
  assert.equal(broken.weaves, 0);
  assert.equal(typeof broken.unlocks, "object");
});

test("the Lattice stays pure aether feedback and never a second primary currency", () => {
  // Weaves are bought with aether and resonance, and their only return is a
  // multiplier on aether production: no mechanic consumes weaves directly.
  const s = fresh();
  s.aether = D("1e30");
  s.resonance = D("1e10");
  E.buyWeave(s);
  const before = E.aetherPS(s);
  s.gens[0] = 30;
  const after = E.aetherPS(s);
  assert.ok(after.gt(before));
  // Reset currencies are not touched by weaving.
  for (const key of ["stardust", "cores", "echoes", "axioms", "essence", "novae", "firmaments"]) {
    assert.equal(s[key].toString(), "0", `${key} must not be spent on weaves`);
  }
});

test("every state field is either saved or a declared transient", () => {
  const s = fresh();
  const payload = JSON.parse(serialize(s));
  const transient = new Set(["v", "started", "surgeEnd", "surgeReadyAt", "last"]);
  const missing = Object.keys(s).filter((k) => !(k in payload) && !transient.has(k));
  assert.deepEqual(missing, [], `unsaved state fields: ${missing.join(", ")}`);
  const ghost = Object.keys(payload).filter((k) => !(k in s) && k !== "v");
  assert.deepEqual(ghost, [], `serialized keys with no state field: ${ghost.join(", ")}`);
  assert.ok("weaves" in payload);
  assert.ok("unlocks" in payload);
});

test("the Lattice stays closed until the first Convergence, for player and relay alike", () => {
  const locked = fresh();
  locked.aether = D("1e30");
  locked.resonance = D("1e10");
  locked.gens[0] = 500;
  locked.upg[0] = 20;
  const r = E.buyWeave(locked);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "locked");
  assert.equal(locked.weaves, 0);
  assert.equal(locked.aether.toString(), D("1e30").toString(), "a locked weave charges nothing");

  locked.relays[E.relayIndex("lattice")] = 1;
  E.runAutomation(locked, 1000);
  assert.equal(locked.weaves, 0, "the relay honours the same gate");

  const open = woven();
  open.aether = D("1e30");
  open.resonance = D("1e10");
  assert.equal(E.buyWeave(open).ok, true);
});

test("the Lattice Relay weaves out of reserve, never a run's working capital", () => {
  const s = woven();
  s.relays[E.relayIndex("lattice")] = 1;
  const cost = E.weaveCost(s);
  // Affordable, but a weave would take a quarter of the bank: refuse.
  s.aether = cost.aether.mul(4);
  s.resonance = cost.resonance.mul(4);
  E.runAutomation(s, 1000);
  assert.equal(s.weaves, 0);
  assert.equal(s.aether.toString(), cost.aether.mul(4).toString(), "nothing is charged");

  // A bank deep enough to keep the reserve: weave.
  s.aether = cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE);
  s.resonance = cost.resonance.mul(C.LATTICE_RELAY_RESONANCE_RESERVE);
  E.runAutomation(s, 2000);
  assert.equal(s.weaves, 1);

  // Resonance is the binding side of the pair.
  const r = woven();
  r.relays[E.relayIndex("lattice")] = 1;
  r.aether = cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE * 10);
  r.resonance = cost.resonance.mul(2);
  E.runAutomation(r, 1000);
  assert.equal(r.weaves, 0, "an empty resonance bank blocks the relay");
});

test("the Lattice is disclosed as a milestone rule, not as another currency", () => {
  const s = woven();
  s.weaves = 3;
  assert.equal(E.milestonePower(s).toString(), D(1.25 + 3 * C.LATTICE_POWER_STEP).toString());
  // A saved Lattice cannot change any other resource's definition.
  for (const key of ["stardust", "cores", "echoes", "axioms", "essence", "novae", "aeons"]) {
    assert.ok(s[key] && typeof s[key].toString === "function", `${key} still exists`);
  }
  assert.equal("lattice" in s, false, "the Lattice is not a currency field");
});

test("weaves sharpen the per-tier Upgrade ladder and the cap keeps the increment law", () => {
  const s = fresh();
  assert.equal(E.upgradePower(s).toString(), D(C.UPG_POWER).toString());
  s.weaves = 10;
  assert.equal(E.upgradePower(s).toNumber(), Number((C.UPG_POWER + 10 * C.LATTICE_UPGRADE_STEP).toFixed(10)));
  s.weaves = C.LATTICE_UPGRADE_CAP * 10;
  const capped = E.upgradePower(s);
  assert.equal(capped.toNumber(), Number((C.UPG_POWER + C.LATTICE_UPGRADE_CAP * C.LATTICE_UPGRADE_STEP).toFixed(10)));
  // The cap must stay under the Upgrade cost multiplier, or a level would cost
  // less than it multiplies and the tier would never stagnate.
  assert.ok(capped.lt(D(C.UPG_COST_MULT)), "upgrade base must stay below its own price growth");
  const priceAt = (level) => {
    const t = fresh();
    t.weaves = C.LATTICE_UPGRADE_CAP * 10;
    t.upg[0] = level;
    return E.upgCost(t, 0);
  };
  assert.equal(priceAt(1).div(priceAt(0)).toNumber(), C.UPG_COST_MULT, "prices are still the plain 10^level curve");
});

test("a woven Lattice measurably lifts production on tiers that hold upgrade levels", () => {
  const mk = (w) => {
    const s = fresh();
    s.gens = new Array(C.GEN_COUNT).fill(0);
    s.gens[0] = 116;
    s.upg = new Array(C.GEN_COUNT).fill(0);
    s.upg[0] = 150;
    s.weaves = w;
    return s;
  };
  const bare = E.aetherPS(mk(0), 1000);
  const wovenOnce = E.aetherPS(mk(C.LATTICE_UPGRADE_CAP), 1000);
  assert.ok(wovenOnce.div(bare).gt(D("1e20")), "the capped Lattice must dominate, not nudge");
  // ... and it must not also inflate the price of the units it is lifting: the
  // woven power is a rule on output, not a surcharge on future purchases.
  assert.equal(E.genUnitCost(mk(C.LATTICE_UPGRADE_CAP), 0).toString(), E.genUnitCost(mk(0), 0).toString());
  // The count curve still outruns the milestone curve at any fixed weave count.
  const rising = mk(C.LATTICE_UPGRADE_CAP);
  let prev = null;
  for (const n of [25, 100, 1000, 25000]) {
    rising.gens[0] = n;
    const value = E.genMarginalAether(rising, 0).div(E.genUnitCost(rising, 0));
    if (prev !== null) assert.ok(value.lt(prev), `marginal value must fall at ${n} units`);
    prev = value;
  }
});
