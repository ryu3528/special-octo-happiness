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

// ---- Resonance / Harmony Upgrades / Transcendence --------------------------

test("resonators are bought with aether and produce resonance", () => {
  const s = fresh();
  s.aether = D(1e12);
  const cost = E.resUnitCost(s, 0);
  const r = E.buyResGen(s, 0);
  assert.ok(r.ok);
  assert.equal(s.resGens[0], 1);
  assert.equal(s.aether.toString(), D(1e12).sub(cost).toString());
  const gained = E.tick(s, 10, 1000);
  assert.ok(gained.resonance.gt(0));
  assert.ok(s.resonance.gt(0));
});

test("resonators reset with the run, resonance is permanent", () => {
  const s = fresh();
  s.aether = D(1e12);
  E.buyResGen(s, 0);
  s.resonance = D(50);
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascend(s).ok);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.resonance.toString(), "50");
});

test("harmony upgrades multiply production and persist through ascend", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.resonance = D(1e9);
  assert.ok(E.buyResUpg(s, 0).ok); // aether harmony x1.15
  const boosted = E.aetherPS(s, 1000);
  assert.equal(boosted.div(base).toString(), D(C.RES_UPGRADES[0].power).toString());
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascend(s).ok);
  assert.equal(s.resUpg[0], 1); // harmony levels persist
});

test("harmony costs escalate faster than their effect (anti-runaway)", () => {
  for (const u of C.RES_UPGRADES) {
    assert.ok(C.RES_UPG_COST_MULT > u.power, `${u.id} must stagnate`);
  }
});

test("harmony resonance boosts resonance production itself", () => {
  const s = fresh();
  s.resGens[0] = 10;
  const base = E.resonancePS(s);
  s.resonance = D(1e9);
  // buy ~10 levels of the resonator harmony (index 3)
  for (let i = 0; i < 10; i++) E.buyResUpg(s, 3);
  assert.ok(E.resonancePS(s).gt(base));
});

test("transcendence gate requires cores and a huge run", () => {
  const s = fresh();
  s.runAether = E.transcendenceReq(s);
  assert.equal(E.canTranscend(s), false); // no cores yet
  s.cores = D(1);
  assert.equal(E.canTranscend(s), true);
});

test("transcendence wipes everything below it but keeps permanents", () => {
  const s = fresh();
  const t0 = E.transcendenceReq(s);
  s.runAether = t0;
  s.cores = D(5);
  s.stardust = D(1000);
  s.asc = 2;
  s.sing = 3;
  s.aether = D(1e12);
  s.gens[0] = 5;
  s.upg[0] = 1;
  s.amp = 2;
  s.resGens[0] = 4;
  s.resonance = D(77);
  s.resUpg[0] = 2;
  s.echoes = D(0);
  const r = E.transcend(s);
  assert.ok(r.ok);
  assert.equal(r.gain.toString(), "1"); // threshold-derived, ratio = 1
  assert.equal(s.echoes.toString(), "1");
  assert.equal(s.trans, 1);
  assert.equal(s.stardust.toString(), "0");
  assert.equal(s.cores.toString(), "0");
  assert.equal(s.asc, 0);
  assert.equal(s.sing, 0);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.amp, 0);
  assert.equal(s.resGens[0], 0);
  // echoes, resonance and harmony upgrades are permanent
  assert.equal(s.resonance.toString(), "77");
  assert.equal(s.resUpg[0], 2);
});

test("transcendence gain ignores overshoot (no feedback loop)", () => {
  const s = fresh();
  s.cores = D(1);
  s.runAether = E.transcendenceReq(s).mul(1e50); // huge overshoot
  const gain = E.transcendenceGain(s);
  assert.equal(gain.toString(), "1"); // identical to exactly-at-threshold
});

test("transcendence requirements escalate 1e8x each level", () => {
  const s = fresh();
  const a = E.transcendenceReq(s);
  s.trans = 1;
  const b = E.transcendenceReq(s);
  assert.equal(b.div(a).toString(), D(1e8).toString());
});

test("echoes permanently multiply aether production", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.echoTotal = D(1);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(16).toString()); // (1+1)^4
});

test("save round-trips the resonance/transcendence fields", () => {
  const s = fresh();
  s.resonance = D(1234);
  s.echoes = D(7);
  s.echoTotal = D(9);
  s.trans = 3;
  s.resGens = [4, 0, 1, ...new Array(C.RES_COUNT - 3).fill(0)];
  s.resUpg = [2, 1, ...new Array(C.RES_UPGRADES.length - 2).fill(0)];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.resonance.toString(), "1234");
  assert.equal(back.echoes.toString(), "7");
  assert.equal(back.echoTotal.toString(), "9");
  assert.equal(back.trans, 3);
  assert.deepEqual(back.resGens, [4, 0, 1, ...new Array(C.RES_COUNT - 3).fill(0)]);
  assert.deepEqual(back.resUpg, [2, 1, ...new Array(C.RES_UPGRADES.length - 2).fill(0)]);
});

test("v1 saves migrate forward with zeroed new fields", () => {
  const v1 = {
    v: 1,
    aether: "123",
    flux: "4",
    runAether: "123",
    lifeAether: "999",
    gens: [2, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    upg: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    amp: 1,
    stardust: "5",
    cores: "2",
    asc: 2,
    sing: 1,
    surgeEnd: 0,
    surgeReadyAt: 0,
    last: 1000,
    started: 1000,
    clicks: 42,
    playSeconds: 123,
  };
  const back = deserialize(JSON.stringify(v1));
  assert.ok(back);
  assert.equal(back.aether.toString(), "123");
  assert.equal(back.stardust.toString(), "5");
  assert.equal(back.gens[0], 2);
  assert.equal(back.amp, 1);
  assert.equal(back.clicks, 42);
  // new fields default to zero
  assert.equal(back.resonance.toString(), "0");
  assert.equal(back.echoes.toString(), "0");
  assert.equal(back.trans, 0);
  assert.deepEqual(back.resGens, new Array(C.RES_COUNT).fill(0));
  assert.deepEqual(back.resUpg, new Array(C.RES_UPGRADES.length).fill(0));
});

test("resonator bulk cost matches unit cost for k=1", () => {
  const s = fresh();
  assert.equal(E.resBulkCost(s, 0, 1).toString(), E.resUnitCost(s, 0).toString());
});

test("resonator max affordable never overspends", () => {
  const s = fresh();
  s.aether = D(1e9);
  const k = E.maxAffordableRes(s, 0);
  assert.ok(k > 0);
  assert.ok(E.resBulkCost(s, 0, k).lte(s.aether));
  assert.ok(E.resBulkCost(s, 0, k + 1).gt(s.aether));
});
