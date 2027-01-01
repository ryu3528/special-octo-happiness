import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A Realization-earned state with three adjacent tiers and enough funds. */
const prismLive = () => {
  const s = fresh();
  s.realize = 1;
  s.novae = D(10000);
  s.novaTotal = D(10000);
  s.gens[0] = 100;
  s.gens[1] = 40;
  s.gens[2] = 10;
  s.aether = D("1e30");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.flux = D(1000);
  s.resonance = D(1000);
  E.syncUnlocks(s);
  return s;
};

test("the save format gains inert prism tracks and a safe default route", () => {
  assert.equal(C.SAVE_VERSION, 35);
  const s = fresh();
  assert.equal(s.prisms.length, C.GEN_COUNT);
  assert.ok(s.prisms.every((level) => level === 0));
  assert.equal(s.prismRoute, 1);
  assert.equal(E.prismTotal(s), 0);
  assert.equal(E.prismCount(s), 0);
  assert.equal(E.prismLevel(s, 0), 0, "index zero is inert");
  assert.equal(E.prismEligible(s, 0), false);
  assert.equal(E.prismUnlocked(s), false);
  assert.equal(E.prismRawAetherPS(s).toString(), "0");
  assert.ok(E.UNLOCK_IDS.includes("prisms"));
  assert.equal(E.unlockLabel("prisms"), "Aetheric Prisms");
  assert.equal(E.unlockNeed("prisms"), "Realize once");
});

test("the first Realization unlocks Prisms and disclosure survives a reset", () => {
  const s = prismLive();
  assert.equal(E.prismUnlocked(s), true);
  assert.equal(s.unlocks.prisms, 1);
  s.realize = 0;
  s.novae = D(0);
  s.novaTotal = D(0);
  s.gens = new Array(C.GEN_COUNT).fill(0);
  E.syncUnlocks(s);
  assert.equal(E.prismUnlocked(s), true, "the persisted discovery flag remains");
  assert.equal(E.prismRawAetherPS(s).toString(), "0", "a reset cannot create a route from empty tiers");
});

test("routing requires the Realization and both adjacent running tiers", () => {
  const s = prismLive();
  assert.equal(E.canPrism(s, 0), false);
  assert.deepEqual(E.routePrism(s, 0), { ok: false, reason: "eligible" });
  assert.deepEqual(E.buyPrism(s, 0), { ok: false, reason: "eligible" });
  assert.equal(E.prismEligible(s, 1), true);
  assert.equal(E.prismEligible(s, 3), false);
  assert.deepEqual(E.routePrism(s, 3), { ok: false, reason: "eligible" });
  s.gens[1] = 0;
  assert.equal(E.prismEligible(s, 1), false);
  assert.deepEqual(E.buyPrism(s, 1), { ok: false, reason: "eligible" });
  const locked = fresh();
  assert.deepEqual(E.routePrism(locked, 1), { ok: false, reason: "locked" });
});

test("Prism prices use fixed ladder origins and geometric Aether/Nova curves", () => {
  const shallow = prismLive();
  const deep = prismLive();
  deep.gens[1] = 1e6;
  deep.upg[1] = 500;
  deep.conduits[1] = 500;
  deep.weaves = 1000;
  const a = E.prismCost(shallow, 1);
  const b = E.prismCost(deep, 1);
  assert.equal(a.aether.toString(), b.aether.toString(), "deep stacks do not import a price throttle");
  assert.equal(a.novae.toString(), b.novae.toString());
  shallow.prisms[1] = 1;
  const second = E.prismCost(shallow, 1);
  assert.equal(second.aether.div(a.aether).toString(), D(C.PRISM_AETHER_MULT).toString());
  assert.equal(second.novae.div(a.novae).toString(), D(C.PRISM_NOVA_MULT).toString());
  assert.equal(E.prismCost(shallow, 2).novae.div(a.novae).toString(), D(C.PRISM_NOVA_TIER_MULT).toString());
});

test("buying a Prism is atomic and selects the purchased route", () => {
  const s = prismLive();
  const cost = E.prismCost(s, 2);
  s.novae = cost.novae.div(2);
  const aether = s.aether.toString();
  assert.deepEqual(E.buyPrism(s, 2), { ok: false, reason: "resources" });
  assert.equal(s.aether.toString(), aether, "a short Nova bank charges no Aether");
  assert.equal(E.prismLevel(s, 2), 0);
  s.novae = D(10000);
  s.aether = D(0);
  const novaBefore = s.novae.toString();
  assert.deepEqual(E.buyPrism(s, 2), { ok: false, reason: "resources" });
  assert.equal(s.novae.toString(), novaBefore, "a short Aether bank charges no Novae");
  s.novae = D(10000);
  s.aether = cost.aether.mul(2);
  const result = E.buyPrism(s, 2);
  assert.equal(result.ok, true);
  assert.equal(E.prismLevel(s, 2), 1);
  assert.equal(E.prismRoute(s), 2);
  assert.equal(s.aether.toString(), cost.aether.toString());
  assert.equal(s.novae.toString(), D(10000).sub(cost.novae).toString());
  s.prisms[2] = C.PRISM_MAX_LEVELS;
  s.aether = D(0);
  s.novae = D(0);
  assert.equal(E.canPrism(s, 2), false);
  assert.deepEqual(E.buyPrism(s, 2), { ok: false, reason: "cap" });
});

test("only the active route diverts Flux and converts it at the target ratio", () => {
  const s = prismLive();
  s.gens = new Array(C.GEN_COUNT).fill(0);
  s.gens[0] = 100;
  s.gens[1] = 40;
  s.prisms[1] = 2;
  s.prismRoute = 1;
  const sourceFlux = E.genFluxOutput(s, 0);
  const diverted = E.prismDivertedFlux(s);
  assert.equal(diverted.toString(), sourceFlux.mul(D(C.PRISM_FLUX_FRACTION)).toString());
  const expectedRate = D(C.GENERATORS[1].aether).div(D(C.GENERATORS[1].flux))
    .mul(D(1).add(D(C.PRISM_POWER).mul(2)));
  assert.equal(E.prismConversionRate(s, 1).toString(), expectedRate.toString());
  assert.equal(E.prismRawAetherPS(s).toString(), diverted.mul(expectedRate).toString());
  const unrouted = prismLive();
  unrouted.gens = new Array(C.GEN_COUNT).fill(0);
  unrouted.gens[0] = 100;
  unrouted.gens[1] = 40;
  assert.ok(E.fluxPS(s).lt(E.fluxPS(unrouted)), "the route removes Flux from the normal stream");
  assert.equal(E.aetherPS(s, 0).toString(),
    E.baseAetherPS(s).add(E.prismRawAetherPS(s)).mul(E.globalMult(s, 0)).toString());
});

test("real ticks apply the route and empty ladders preserve its permanent state", () => {
  const s = prismLive();
  s.gens = new Array(C.GEN_COUNT).fill(0);
  s.gens[0] = 100;
  s.gens[1] = 40;
  const control = deserialize(serialize(s));
  s.prisms[1] = 2;
  s.prismRoute = 1;
  assert.ok(E.prismRawAetherPS(s).gt(0));
  const routed = E.tick(s, 1, 0);
  const unrouted = E.tick(control, 1, 0);
  assert.ok(routed.aether.gt(unrouted.aether), "the converted stream adds Aether");
  assert.ok(routed.flux.lt(unrouted.flux), "the tap removes raw Flux from the normal stream");
  assert.equal(routed.aether.toString(), E.aetherPS(s, 0).toString());
  assert.equal(routed.flux.toString(), E.fluxPS(s).toString());

  s.gens = new Array(C.GEN_COUNT).fill(0);
  assert.equal(E.prismLevel(s, 1), 2);
  assert.equal(E.prismRoute(s), 1);
  assert.equal(E.prismRawAetherPS(s).toString(), "0");
  assert.equal(E.prismDivertedFlux(s).toString(), "0");
  assert.ok(E.ascend(s).ok, "a real Ascension preserves permanent Prism levels");
  assert.equal(E.prismLevel(s, 1), 2);
  assert.equal(E.prismRoute(s), 1);
  assert.equal(E.prismRawAetherPS(s).toString(), "0");
});

test("inactive levels are inert until an existing route is selected", () => {
  const s = prismLive();
  s.prisms[2] = 4;
  s.prismRoute = 1;
  assert.equal(E.prismRawAetherPS(s).toString(), "0");
  assert.equal(E.prismDivertedFlux(s).toString(), "0");
  assert.equal(E.routePrism(s, 2).ok, true);
  assert.equal(E.prismRoute(s), 2);
  assert.ok(E.prismRawAetherPS(s).gt(0));
});

test("Prism value per geometric price falls at every level", () => {
  const s = prismLive();
  let previousAether = null;
  let previousNova = null;
  for (let level = 0; level < 16; level++) {
    s.prisms[1] = level;
    const cost = E.prismCost(s, 1);
    const rate = E.prismConversionRate(s, 1);
    s.prisms[1] = level + 1;
    const gain = E.prismConversionRate(s, 1).sub(rate);
    const aetherValue = gain.div(cost.aether);
    const novaValue = gain.div(cost.novae);
    if (previousAether !== null) {
      assert.ok(aetherValue.lt(previousAether), `Aether value rose at level ${level}`);
      assert.ok(novaValue.lt(previousNova), `Nova value rose at level ${level}`);
    }
    previousAether = aetherValue;
    previousNova = novaValue;
  }
});

test("v30 saves migrate with empty Prism fields and relay flags stay unchanged", () => {
  const old = JSON.parse(serialize(prismLive()));
  old.v = 30;
  delete old.prisms;
  delete old.prismRoute;
  const relays = old.relays.slice();
  const migrated = migrateForTest(old);
  assert.equal(migrated.v, 31);
  assert.equal(migrated.prisms.length, C.GEN_COUNT);
  assert.ok(migrated.prisms.every((level) => level === 0));
  assert.equal(migrated.prismRoute, 1);
  assert.deepEqual(migrated.relays, relays);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.prismTotal(back), 0);
  assert.deepEqual(back.relays, relays);
});

test("Prism saves round-trip and hostile levels/routes are sanitized", () => {
  const s = prismLive();
  s.prisms[2] = 3;
  s.prismRoute = 2;
  const back = deserialize(serialize(s));
  assert.equal(E.prismLevel(back, 2), 3);
  assert.equal(E.prismRoute(back), 2);
  s.prisms[2] = 1e12;
  s.prismRoute = 9999;
  const clamped = deserialize(serialize(s));
  assert.equal(E.prismLevel(clamped, 2), C.PRISM_MAX_LEVELS);
  assert.equal(E.prismRoute(clamped), C.GEN_COUNT - 1);
  const unearned = fresh();
  unearned.prisms[1] = 4;
  unearned.prismRoute = 2;
  const pruned = deserialize(serialize(unearned));
  assert.equal(E.prismTotal(pruned), 0);
  assert.equal(E.prismRoute(pruned), 1);
  assert.equal(pruned.unlocks.prisms, 0);
});
