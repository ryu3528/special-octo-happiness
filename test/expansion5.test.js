import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { deserialize, serialize } from "../js/state.js";

const fresh = () => E.createState(1000);

// ---- generator diversity / one-tier dominance fix -------------------------

test("deep upgrade and Conduit stacks surcharge future unit prices", () => {
  const s = fresh();
  const baseCost = E.genUnitCost(s, 0);
  s.upg[0] = 3;
  s.conduits[0] = 4;
  assert.equal(E.genUnitCost(s, 0).toString(), baseCost.toString(), "early acceleration should remain free");

  s.upg[0] = 30;
  const stack = D(C.UPG_POWER).pow(30).mul(D(C.CONDUITS[0].power).pow(4));
  assert.equal(E.upgradePower(s).pow(30).toString(), D(C.UPG_POWER).pow(30).toString());
  const surcharge = stack.div(C.GEN_STACK_FREE_MULT);
  assert.ok(E.genUnitCost(s, 0).div(baseCost).div(surcharge).sub(1).abs().lt(1e-9));

  s.gens[0] = 1;
  const output = E.baseAetherPS(s);
  const expected = D(C.GENERATORS[0].aether).mul(stack);
  assert.ok(output.div(expected).sub(1).abs().lt(1e-9));
});

test("past the free threshold, deeper stacks cannot improve marginal unit value", () => {
  const s = fresh();
  s.gens[0] = 25;
  const value = () =>
    D(C.GENERATORS[0].aether)
      .mul(D(C.UPG_POWER).pow(s.upg[0]))
      .mul(E.conduitAetherMult(s, 0))
      .div(E.genUnitCost(s, 0));
  s.upg[0] = 30;
  s.conduits[0] = 4;
  const before = value();
  s.upg[0] = 50;
  s.conduits[0] = 70;
  assert.ok(value().div(before).sub(1).abs().lt(1e-9));
});

test("the fabrication relay rotates through the generator ladder", () => {
  const s = fresh();
  s.aether = D("1e100");
  s.resonance = D(C.RELAYS.find((r) => r.id === "gen").cost);
  assert.ok(E.buyRelay(s, "gen").ok);
  for (let i = 0; i < 1200; i++) E.runAutomation(s, 1000 + i);
  const used = s.gens.filter((n) => n > 0).length;
  assert.ok(used >= 8, `only ${used} generator tiers were used: ${s.gens.join(",")}`);
  assert.ok(s.gens.slice(1).some((n) => n > 0), "Spark must not dominate forever");
});

test("deep permanent stacks cannot deadlock a fresh run at zero income", () => {
  const s = fresh();
  s.conduits = new Array(C.GEN_COUNT).fill(1000);
  const firstCost = C.GENERATORS.map((_, i) => E.genUnitCost(s, i)).reduce((a, b) => (a.lt(b) ? a : b));
  assert.ok(firstCost.gt(C.CLICK_MIN));
  for (let i = 0; i < C.PRIME_CLICKS; i++) E.click(s, 1000);
  assert.ok(s.aether.gte(firstCost), `${s.aether} should seed ${firstCost}`);
  const before = s.aether;
  E.click(s, 1000);
  assert.ok(s.aether.sub(before).lte(C.CLICK_MIN), "scaled seeding must stop once a unit is affordable");
});

test("bulk purchase entry points reject fractional, invalid and over-cap counts", () => {
  const s = fresh();
  s.aether = D("1e1000");
  assert.throws(() => E.genBulkCost(s, 0, 1.5), RangeError);
  assert.throws(() => E.resBulkCost(s, 0, 1.5), RangeError);
  assert.throws(() => E.genUnitCost(s, 99), RangeError);
  assert.throws(() => E.resUnitCost(s, -1), RangeError);
  s.gens[0] = E.MAX_GEN_COUNT;
  assert.equal(E.buyGen(s, 0, 1).ok, false);
  s.resGens[0] = E.MAX_GEN_COUNT;
  assert.equal(E.buyResGen(s, 0, 1).ok, false);
});

// ---- Aether Laws -----------------------------------------------------------

test("Aether Laws require and atomically spend both aether and Axioms", () => {
  const s = fresh();
  const cost = E.lawCost(s, 0);
  s.aether = cost.aether;
  s.axioms = cost.axioms.sub(1);
  assert.equal(E.buyLaw(s, 0).ok, false);
  assert.equal(s.aether.toString(), cost.aether.toString(), "failed buy spent aether");

  s.axioms = cost.axioms;
  s.axiomTotal = cost.axioms;
  assert.ok(E.buyLaw(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.axioms.toString(), "0");
  assert.equal(s.laws[0], 1);
});

test("spending Axioms on a Law never lowers the lifetime Axiom multiplier", () => {
  const s = fresh();
  s.gens[0] = 1;
  const cost = E.lawCost(s, 0);
  s.aether = cost.aether;
  s.axioms = D(1000);
  s.axiomTotal = D(1000);
  const before = E.globalMult(s, 1000);
  assert.ok(E.buyLaw(s, 0).ok);
  const after = E.globalMult(s, 1000);
  assert.ok(after.gte(before.mul(C.AETHER_LAWS[0].power)));
  assert.equal(s.axiomTotal.toString(), "1000");
});

test("every Aether Law has a real route back to primary production", () => {
  const index = Object.fromEntries(C.AETHER_LAWS.map((law, i) => [law.id, i]));

  const a = fresh();
  a.gens[0] = 10;
  const aps = E.aetherPS(a, 1000);
  a.laws[index.aether] = 1;
  assert.ok(E.aetherPS(a, 1000).gt(aps));

  const f = fresh();
  f.gens[0] = 10;
  const fps = E.fluxPS(f);
  f.laws[index.flux] = 1;
  assert.ok(E.fluxPS(f).gt(fps));

  const r = fresh();
  r.resGens[0] = 10;
  const rps = E.resonancePS(r);
  r.laws[index.resonance] = 1;
  assert.ok(E.resonancePS(r).gt(rps));

  const c = fresh();
  c.gens[0] = 10;
  const cg = E.condenseGain(c, 1000);
  c.laws[index.condense] = 1;
  assert.ok(E.condenseGain(c, 1000).gt(cg));

  const p = fresh();
  p.runAether = E.ascensionReq(p);
  const pg = E.ascensionGain(p);
  p.laws[index.prestige] = 2; // one 1.5x level can floor back to 1
  assert.ok(E.ascensionGain(p).gt(pg));
});

test("every Law cost curve outgrows its effect", () => {
  assert.ok(C.LAW_AETHER_COST_MULT > 1);
  assert.ok(C.LAW_AXIOM_COST_MULT > 1);
  for (const law of C.AETHER_LAWS) {
    assert.ok(C.LAW_AETHER_COST_MULT > law.power);
    assert.ok(C.LAW_AXIOM_COST_MULT > law.power);
  }
});

// ---- Unbinding / Essence ---------------------------------------------------

test("Unbinding requirement scales sharply and reward ignores overshoot", () => {
  const s = fresh();
  const req0 = E.unbindingReq(s);
  assert.equal(req0.toString(), D(C.UNBIND_REQ_AXIOM_BASE).toString());
  s.axiomTotal = req0;
  const exact = E.unbindingGain(s);
  s.axiomTotal = req0.mul("1e10000");
  assert.equal(E.unbindingGain(s).toString(), exact.toString());

  s.unbind = 1;
  assert.ok(E.unbindingReq(s).div(req0).sub(C.UNBIND_REQ_MULT).abs().lt(1e-9));
  assert.ok(C.UNBIND_REQ_MULT > 1e20, "deep reset requirement must jump sharply");
});

test("Unbinding restarts lower ladders but preserves permanent investment", () => {
  const s = fresh();
  s.axiomTotal = E.unbindingReq(s);
  s.axioms = D(500);
  s.aether = D("1e500");
  s.runAether = s.aether;
  s.stardust = D(100);
  s.cores = D(50);
  s.echoes = D(25);
  s.echoTotal = D(30);
  s.asc = 4;
  s.sing = 3;
  s.trans = 2;
  s.conv = 1;
  s.resonance = D(1234);
  s.resUpg[0] = 2;
  s.conduits[0] = 3;
  s.attunements[0] = 4;
  s.laws[0] = 5;
  s.relays[0] = 1;

  assert.ok(E.unbind(s).ok);
  assert.equal(s.unbind, 1);
  assert.equal(s.essence.toString(), "1");
  assert.equal(s.essenceTotal.toString(), "1");
  for (const d of [s.aether, s.stardust, s.cores, s.echoes, s.echoTotal, s.axioms, s.axiomTotal]) {
    assert.equal(d.toString(), "0");
  }
  assert.equal(s.asc + s.sing + s.trans + s.conv, 0);
  assert.equal(s.resonance.toString(), "1234");
  assert.equal(s.resUpg[0], 2);
  assert.equal(s.conduits[0], 3);
  assert.equal(s.attunements[0], 4);
  assert.equal(s.laws[0], 5);
  assert.equal(s.relays[0], 1);
});

test("lifetime Essence directly multiplies Aether and survives spending", () => {
  const s = fresh();
  s.gens[0] = 1;
  const base = E.aetherPS(s, 1000);
  s.essence = D(1);
  s.essenceTotal = D(1);
  assert.equal(
    E.aetherPS(s, 1000).div(base).toString(),
    D(2).pow(C.UNBIND_MULT_EXP).toString()
  );
  s.essence = D(0);
  assert.equal(
    E.aetherPS(s, 1000).div(base).toString(),
    D(2).pow(C.UNBIND_MULT_EXP).toString()
  );
});

test("Unbinding Relay is deepest-first and cannot sweep before the run floor", () => {
  const s = fresh();
  s.essence = D(1);
  s.essenceTotal = D(1);
  assert.ok(E.buyRelay(s, "unbind").ok);
  s.axiomTotal = E.unbindingReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  assert.equal(E.runAutomation(s, 1000), 0);
  assert.equal(s.unbind, 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  assert.equal(E.runAutomation(s, 1000), 1);
  assert.equal(s.unbind, 1);
});

// ---- persistence / time hardening -----------------------------------------

test("v5 saves migrate current Axioms into the lifetime total", () => {
  const o = JSON.parse(serialize(fresh()));
  o.v = 5;
  o.axioms = "12345";
  delete o.axiomTotal;
  delete o.essence;
  delete o.essenceTotal;
  delete o.unbind;
  delete o.laws;
  const back = deserialize(JSON.stringify(o));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.axiomTotal.toString(), back.axioms.toString());
  assert.ok(back.axioms.sub(12345).abs().lt(1e-9));
  assert.equal(back.essence.toString(), "0");
  assert.equal(back.unbind, 0);
  assert.deepEqual(back.laws, new Array(C.AETHER_LAWS.length).fill(0));
});

test("new permanent fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.axioms = D("1e300");
  s.axiomTotal = D("1e400");
  s.essence = D("1e20");
  s.essenceTotal = D("1e30");
  s.unbind = 7;
  s.laws = [1, 2, 3, 4, 5];
  const back = deserialize(serialize(s));
  assert.equal(back.axiomTotal.toString(), s.axiomTotal.toString());
  assert.equal(back.essenceTotal.toString(), s.essenceTotal.toString());
  assert.equal(back.unbind, 7);
  assert.deepEqual(back.laws, s.laws);

  const o = JSON.parse(serialize(s));
  o.axiomTotal = "NaN";
  o.essence = "-1e99";
  o.essenceTotal = "Infinity";
  o.unbind = -50;
  o.laws = [-1, 1.5, "bad", Infinity, 9e99];
  const clean = deserialize(JSON.stringify(o));
  assert.ok(clean.axiomTotal.gte(clean.axioms));
  assert.equal(clean.essence.toString(), "0");
  assert.equal(clean.essenceTotal.toString(), "0");
  assert.equal(clean.unbind, 0);
  assert.deepEqual(clean.laws, [0, 1, 0, 0, 1e9]);
});

test("non-finite timestamps cannot poison live or offline state", () => {
  const s = fresh();
  const last = s.last;
  assert.equal(E.surge(s, NaN).ok, false);
  assert.equal(s.surgeEnd, 0);
  const out = E.applyOffline(s, Infinity);
  assert.equal(out.seconds, 0);
  assert.equal(s.last, last);
  const created = E.createState(NaN);
  assert.ok(Number.isFinite(created.last));
  assert.ok(Number.isFinite(created.started));
});
