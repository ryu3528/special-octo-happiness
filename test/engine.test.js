import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);

test("bulk cost equals unit cost for k=1", () => {
  const s = fresh();
  assert.equal(E.genBulkCost(s, 0, 1).toString(), E.genUnitCost(s, 0).toString());
});

test("max affordable is exact and never overspends", () => {
  const s = fresh();
  s.aether = D(1000);
  const k = E.maxAffordableGen(s, 0);
  assert.ok(k > 0);
  assert.ok(E.genBulkCost(s, 0, k).lte(s.aether));
  assert.ok(E.genBulkCost(s, 0, k + 1).gt(s.aether));
  const r = E.buyGenMax(s, 0);
  assert.ok(r.ok);
  assert.equal(s.gens[0], k);
  assert.ok(s.aether.gte(0));
  assert.ok(E.genBulkCost(s, 0, 1).gt(s.aether));
});

test("buying without funds fails and changes nothing", () => {
  const s = fresh();
  const before = s.aether.toString();
  const r = E.buyGen(s, 0, 1);
  assert.equal(r.ok, false);
  assert.equal(s.aether.toString(), before);
  assert.equal(s.gens[0], 0);
});

test("upgrades multiply output and cost more than they return", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.upg[0] = 1;
  const boosted = E.aetherPS(s, 1000);
  assert.equal(boosted.div(base).toString(), D(C.UPG_POWER).toString());
  // structural stagnation guarantee
  assert.ok(C.UPG_COST_MULT > C.UPG_POWER);
  assert.ok(C.AMP_AETHER_MULT > C.AMP_POWER);
  assert.ok(C.GEN_COST_MULT > 1);
});

test("amplifier requires both currencies and doubles output", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.aether = D(1e9);
  s.flux = D(1e9);
  const r = E.buyAmp(s);
  assert.ok(r.ok);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(C.AMP_POWER).toString());
});

test("condense converts flux into aether", () => {
  const s = fresh();
  s.gens[3] = 100; // condenser produces flux
  s.flux = D(100);
  const r = E.condense(s, 1000);
  assert.ok(r.ok);
  assert.ok(s.aether.gt(0));
  assert.ok(s.flux.lt(D(100)));
});

test("ascension gate, gain and reset", () => {
  const s = fresh();
  assert.equal(E.canAscend(s), false);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.canAscend(s), true);
  s.gens[0] = 5;
  s.upg[0] = 2;
  s.aether = D(1e13);
  s.flux = D(50);
  const r = E.ascend(s);
  assert.ok(r.ok);
  assert.ok(s.stardust.gt(0));
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.flux.toString(), "0");
  assert.equal(s.asc, 1);
  // requirement escalates steeply
  assert.ok(E.ascensionReq(s).gt(D(C.ASC_REQ_BASE)));
});

test("stardust permanently multiplies aether production", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.stardust = D(1);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(4).toString()); // (1+1)^2
});

test("singularity needs stardust and aether, resets stardust", () => {
  const s = fresh();
  s.runAether = E.singularityReq(s);
  assert.equal(E.canSingularity(s), false); // no stardust yet
  s.stardust = D(C.SING_MIN_STARDUST);
  assert.equal(E.canSingularity(s), true);
  const r = E.singularity(s);
  assert.ok(r.ok);
  assert.ok(s.cores.gt(0));
  assert.equal(s.stardust.toString(), "0");
  assert.equal(s.asc, 0);
  assert.equal(s.sing, 1);
});

test("surge multiplies production only while active", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  E.surge(s, 1000);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(C.SURGE_MULT).toString());
  assert.equal(E.aetherPS(s, 1000 + (C.SURGE_SECONDS + 1) * 1000).div(base).toString(), "1");
});

test("tick respects offline cap", () => {
  const s = fresh();
  s.gens[0] = 10;
  const r = E.tick(s, 1e9, 1000);
  const expected = D(C.GENERATORS[0].aether * 10).mul(C.OFFLINE_CAP_SECONDS);
  assert.equal(r.aether.toString(), expected.toString());
});

test("save round-trips and rejects corruption", () => {
  const s = fresh();
  s.gens[0] = 3;
  s.stardust = D(2);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.gens[0], 3);
  assert.equal(back.stardust.toString(), "2");

  assert.equal(deserialize("not json"), null);
  assert.equal(deserialize(JSON.stringify({ v: 999 })), null);

  const tampered = JSON.parse(serialize(s));
  tampered.gens[0] = -5;
  tampered.aether = { m: NaN, e: 0 };
  const fixed = deserialize(JSON.stringify(tampered));
  assert.equal(fixed.gens[0], 0);
  assert.equal(fixed.aether.toString(), "0");
});

test("max affordable handles astronomically large income without hanging", () => {
  const s = fresh();
  s.aether = D(10).pow(1000000);
  const start = Date.now();
  const k = E.maxAffordableGen(s, 0);
  assert.ok(k > 0 && k <= E.MAX_GEN_COUNT);
  assert.ok(Date.now() - start < 1000);
});

test("primary currency is spent by every purchasable mechanic", () => {
  const s = fresh();
  s.aether = D(1e12);
  s.flux = D(1e6);
  const before = s.aether.toString();
  E.buyGen(s, 0, 1);
  assert.ok(s.aether.lt(D(before)));
  s.aether = D(1e12);
  E.buyUpg(s, 0);
  assert.ok(s.aether.lt(D(1e12)));
  s.aether = D(1e12);
  E.buyAmp(s);
  assert.ok(s.aether.lt(D(1e12)));
});
