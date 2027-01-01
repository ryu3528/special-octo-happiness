import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { deserialize, serialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- configuration invariants ----------------------------------------------

test("the Equilibrium tiers extend the generator ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 14);
  assert.equal(C.GENERATORS[10].id, "recursion");
  assert.equal(C.GENERATORS[11].id, "omega");
  assert.equal(C.GENERATORS[12].id, "forge");
  assert.equal(C.GENERATORS[13].id, "loom");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `${C.GENERATORS[i].id} must be worse value than ${C.GENERATORS[i - 1].id}`);
  }
  assert.ok(C.GENERATORS[10].flux > 0 && C.GENERATORS[11].flux > 0, "deep tiers still produce flux");
});

test("Vows are an infinite Essence shop whose costs far outgrow their effects", () => {
  assert.ok(C.VOWS.length >= 6);
  const ids = C.VOWS.map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length, "vow ids must be unique");
  for (const v of C.VOWS) {
    assert.ok(v.power >= 1 && v.power <= 2, `${v.id} effect must stay <= 2x`);
    assert.ok(v.baseCost > 0);
  }
  assert.equal(C.VOW_COST_MULT, 100);
  // Cost grows 100x per level against effects of at most 2x: after a handful of
  // levels the next level's price dwarfs what its multiplier can ever repay.
  const s = fresh();
  s.essence = D("1e40");
  for (let i = 0; i < C.VOWS.length; i++) {
    const c0 = E.vowCost(s, i);
    assert.ok(E.buyVow(s, i).ok);
    assert.ok(E.vowCost(s, i).div(c0).sub(C.VOW_COST_MULT).abs().lt(EPS));
  }
});

test("the Realization layer keeps the threshold-derived p*q = 1 invariant", () => {
  assert.equal(C.REALIZE_REQ_ESSENCE_BASE, 1e30);
  assert.equal(C.REALIZE_REQ_MULT, 1e36);
  assert.ok(Math.abs(C.REALIZE_GAIN_EXP * C.REALIZE_MULT_EXP - 1) < EPS);
});

test("the Realization Relay remains in the historical automation registry", () => {
  const r = C.RELAYS.find((relay) => relay.id === "realize");
  assert.ok(r);
  assert.equal(C.RELAYS[C.RELAYS.length - 2], r, "Realization remains the final legacy slot");
  assert.equal(r.currency, "novae");
  assert.equal(r.cost, 1);
});

// ---- realization: requirements and gains ------------------------------------

test("Realization requires lifetime Essence and grows 1e36x per level", () => {
  const s = fresh();
  assert.equal(E.realizationReq(s).toString(), D(1e30).toString());
  const deep = fresh();
  deep.realize = 1;
  assert.equal(E.realizationReq(deep).toString(), D(1e30).mul(D(1e36)).toString());

  // The requirement counts the lifetime total, not the spendable bank.
  s.essence = D(1e30);
  s.essenceTotal = D(0);
  assert.equal(E.canRealize(s), false);
  s.essenceTotal = D(1e30);
  assert.equal(E.canRealize(s), true);
});

test("the first Realization grants a threshold gain of one, scaled by Law/Vow multipliers", () => {
  const s = fresh();
  s.essenceTotal = E.realizationReq(s);
  assert.equal(E.realizationGain(s).toString(), "1");

  s.laws[C.AETHER_LAWS.findIndex((l) => l.id === "prestige")] = 2;
  s.vows[C.VOWS.findIndex((v) => v.id === "prestige")] = 1;
  s.vows[C.VOWS.findIndex((v) => v.id === "nova")] = 1;
  // Gains floor to whole currencies.
  const expected = D(1.5).pow(2).mul(1.5).mul(1.25).floor();
  assert.equal(E.realizationGain(s).toString(), expected.toString());
});

test("later Realizations derive their gain from the requirement jump", () => {
  const s = fresh();
  s.realize = 1;
  s.essenceTotal = E.realizationReq(s);
  // (1e36)^(1/6) = 1e6
  assert.ok(E.realizationGain(s).div(D(1e6)).sub(1).abs().lt(1e-6));
});

// ---- realization: the reset itself ------------------------------------------

test("Realization wipes every ladder below it, including the Essence cycle", () => {
  const s = fresh();
  s.aether = D(1e6);
  s.flux = D(1e4);
  s.gens[0] = 10;
  s.upg[0] = 2;
  s.amp = 3;
  s.resGens[0] = 4;
  s.condenses = 5;
  s.stardust = D(500);
  s.asc = 4;
  s.cores = D(20);
  s.sing = 2;
  s.echoes = D(300);
  s.echoTotal = D(900);
  s.trans = 7;
  s.axioms = D(123);
  s.axiomTotal = D(456);
  s.conv = 9;
  s.essence = D(789);
  s.essenceTotal = D(1e30);
  s.unbind = 3;
  s.realize = 0;

  // Permanent tracks that must survive.
  s.resonance = D(4321);
  s.resUpg[0] = 5;
  s.conduits[1] = 6;
  s.attunements[2] = 7;
  s.laws[1] = 8;
  s.vows[0] = 9;
  s.relays[E.relayIndex("prime")] = 1;

  assert.ok(E.realize(s).ok);
  assert.equal(s.realize, 1);
  assert.equal(s.novae.toString(), "1");
  assert.equal(s.novaTotal.toString(), "1");

  assert.equal(s.aether.toString(), "0");
  assert.equal(s.runAether.toString(), "0");
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.amp, 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.stardust.toString(), "0");
  assert.equal(s.asc, 0);
  assert.equal(s.cores.toString(), "0");
  assert.equal(s.sing, 0);
  assert.equal(s.echoes.toString(), "0");
  assert.equal(s.echoTotal.toString(), "0");
  assert.equal(s.trans, 0);
  assert.equal(s.axioms.toString(), "0");
  assert.equal(s.axiomTotal.toString(), "0");
  assert.equal(s.conv, 0);
  assert.equal(s.essence.toString(), "0");
  assert.equal(s.essenceTotal.toString(), "0");
  assert.equal(s.unbind, 0);

  assert.equal(s.resonance.toString(), "4321");
  assert.equal(s.resUpg[0], 5);
  assert.equal(s.conduits[1], 6);
  assert.equal(s.attunements[2], 7);
  assert.equal(s.laws[1], 8);
  assert.equal(s.vows[0], 9);
  assert.equal(s.relays[E.relayIndex("prime")], 1);
});

test("a failed Realization leaves every balance untouched", () => {
  const s = fresh();
  s.essenceTotal = D(1e29); // just short
  s.essence = D(123);
  s.axiomTotal = D(456);
  assert.equal(E.realize(s).ok, false);
  assert.equal(s.essenceTotal.toString(), D(1e29).toString());
  assert.equal(s.essence.toString(), "123");
  assert.equal(s.axiomTotal.toString(), "456");
});

test("the Nova multiplier grows exactly as fast as the next requirement", () => {
  const s = fresh();
  s.laws.fill(0);
  s.vows.fill(0);
  const multAfter = () => D(1).add(s.novaTotal).pow(C.REALIZE_MULT_EXP);
  const reqAfter = () => E.realizationReq(s);

  // The first step grants only 1 Nova, so the asymptotic p*q = 1 comparison
  // starts from the second realization, where gains are already 1e6-scale.
  s.essenceTotal = reqAfter();
  assert.ok(E.realize(s).ok);
  s.essenceTotal = reqAfter();
  assert.ok(E.realize(s).ok);
  const m0 = multAfter();
  const r0 = reqAfter();

  s.essenceTotal = reqAfter();
  assert.ok(E.realize(s).ok);
  // Both the requirement and the multiplier grew by the same factor: the
  // (1+novaTotal) headroom terms are 1e-6 scale at this depth, so compare the
  // two growth ratios against each other within 1e-4.
  const multGrowth = multAfter().div(m0);
  const reqGrowth = reqAfter().div(r0);
  assert.ok(multGrowth.div(reqGrowth).sub(1).abs().lt(1e-4));
  assert.ok(reqGrowth.div(D(C.REALIZE_REQ_MULT)).sub(1).abs().lt(EPS));
});

test("Novae multiply all aether production at the sixth power", () => {
  const s = fresh();
  s.gens[0] = 10;
  const before = E.aetherPS(s, 1000);
  s.novaTotal = D(9);
  assert.equal(E.aetherPS(s, 1000).div(before).toString(), D(10).pow(6).toString());
  // Banked and lifetime agree in the multiplier; the max() guard is for tampered saves.
  s.novae = D(3);
  s.novaTotal = D(9);
  assert.equal(E.aetherPS(s, 1000).div(before).toString(), D(10).pow(6).toString());
});

// ---- Vows: effects on every production path ---------------------------------

test("the Vow of Abundance multiplies global aether production", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.essence = D("1e12");
  const before = E.aetherPS(s, 1000);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "aether")).ok);
  assert.ok(E.aetherPS(s, 1000).div(before).sub(2).abs().lt(EPS));
});

test("the Vow of Current multiplies flux production", () => {
  const s = fresh();
  s.gens[5] = 3; // produces flux
  s.essence = D("1e12");
  const before = E.fluxPS(s);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "flux")).ok);
  assert.ok(E.fluxPS(s).div(before).sub(C.VOWS[1].power).abs().lt(EPS));
});

test("the Vow of Harmony multiplies resonance production", () => {
  const s = fresh();
  s.resGens[0] = 5;
  s.essence = D("1e12");
  const before = E.resonancePS(s);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "resonance")).ok);
  assert.ok(E.resonancePS(s).div(before).sub(C.VOWS[2].power).abs().lt(EPS));
});

test("the Vow of Return multiplies condensed aether", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.essence = D("1e12");
  const before = E.condenseGain(s, 1000);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "condense")).ok);
  assert.ok(E.condenseGain(s, 1000).div(before).sub(C.VOWS[3].power).abs().lt(EPS));
});

test("the Vow of Recurrence multiplies every reset reward", () => {
  const s = fresh();
  s.essence = D("1e12");
  // Deep enough into each ladder that the integer floor does not mask the ratio.
  s.asc = 10;
  s.trans = 3;
  s.runAether = E.ascensionReq(s);
  const ascGain = E.ascensionGain(s);
  s.runAether = E.transcendenceReq(s);
  const transGain = E.transcendenceGain(s);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "prestige")).ok);
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascensionGain(s).div(ascGain).sub(C.VOWS[4].power).abs().lt(EPS));
  s.runAether = E.transcendenceReq(s);
  assert.ok(E.transcendenceGain(s).div(transGain).sub(C.VOWS[4].power).abs().lt(EPS));
});

test("the Vow of Equilibrium multiplies Nova gain but no other reward", () => {
  const s = fresh();
  s.essence = D("1e12");
  s.realize = 2; // deep enough that the floor does not mask the ratio
  s.essenceTotal = E.realizationReq(s);
  const novaGain = E.realizationGain(s);
  s.asc = 10;
  s.runAether = E.ascensionReq(s);
  const ascGain = E.ascensionGain(s);
  assert.ok(E.buyVow(s, C.VOWS.findIndex((v) => v.id === "nova")).ok);
  s.essenceTotal = E.realizationReq(s);
  assert.ok(E.realizationGain(s).div(novaGain).sub(C.VOWS[5].power).abs().lt(EPS));
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascensionGain(s).toString(), ascGain.toString());
});

test("Vow purchases charge Essence and refuse unaffordable levels", () => {
  const s = fresh();
  s.essence = D(9); // below the 10 Essence base price
  assert.equal(E.buyVow(s, 0).ok, false);
  assert.equal(s.essence.toString(), "9");
  assert.equal(s.vows[0], 0);
  s.essence = D(10);
  assert.ok(E.buyVow(s, 0).ok);
  assert.equal(s.essence.toString(), "0");
  assert.equal(s.vows[0], 1);
});

test("vowCost validates its index", () => {
  const s = fresh();
  assert.throws(() => E.vowCost(s, -1), RangeError);
  assert.throws(() => E.vowCost(s, C.VOWS.length), RangeError);
  assert.throws(() => E.buyVow(s, 1.5), RangeError);
});

// ---- persistence ------------------------------------------------------------

function v6Payload() {
  return JSON.stringify({
    v: 6,
    aether: "500",
    flux: "10",
    resonance: "1234",
    runAether: "500",
    lifeAether: "9000",
    gens: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    upg: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    amp: 2,
    stardust: "7",
    cores: "3",
    echoes: "4242",
    echoTotal: "4242",
    axioms: "88",
    axiomTotal: "88",
    essence: "16",
    essenceTotal: "16",
    asc: 2,
    sing: 1,
    trans: 4,
    conv: 6,
    unbind: 1,
    resGens: [4, 1, 0, 0, 0, 0],
    resUpg: [2, 1, 0, 0, 0, 0, 0],
    conduits: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    attunements: [1, 0, 0, 0, 0, 0, 0],
    laws: [1, 0, 0, 0, 0],
    relays: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    condenses: 3,
    surgeEnd: 0,
    surgeReadyAt: 0,
    last: 1000,
    started: 1000,
    clicks: 5,
    playSeconds: 77,
  });
}

test("v6 saves migrate into the Nova schema with the ladder starting at zero", () => {
  const back = deserialize(v6Payload());
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.novae.toString(), "0");
  assert.equal(back.novaTotal.toString(), "0");
  assert.equal(back.realize, 0);
  assert.deepEqual(back.vows, new Array(C.VOWS.length).fill(0));
  // Everything from v6 carried over untouched.
  assert.equal(back.essence.toString(), "16");
  assert.equal(back.essenceTotal.toString(), "16");
  assert.equal(back.axiomTotal.toString(), "88");
  assert.equal(back.unbind, 1);
  assert.equal(back.vows.length, C.VOWS.length);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("the whole v1..v7 migration chain still resolves", () => {
  const raw = JSON.parse(v6Payload());
  raw.v = 1;
  raw.resonance = undefined;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back, "a v1 payload must still load");
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.novaTotal.toString(), "0");
  assert.deepEqual(back.vows, new Array(C.VOWS.length).fill(0));
});

test("Nova and Vow fields round-trip through serialize/deserialize", () => {
  const s = fresh();
  s.novae = D(42);
  s.novaTotal = D(9000);
  s.realize = 3;
  s.vows = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.novae.toString(), "42");
  assert.equal(back.novaTotal.toString(), "9000");
  assert.equal(back.realize, 3);
  assert.deepEqual(back.vows, [1, 2, 3, 4, 5, 6]);
});

test("tampered Nova fields are clamped on load", () => {
  const o = JSON.parse(serialize(fresh()));
  o.novae = "-5";
  o.novaTotal = "3";
  const back = deserialize(JSON.stringify(o));
  assert.ok(back);
  assert.equal(back.novae.toString(), "0", "negative balances are discarded");
  assert.equal(back.novaTotal.toString(), "3");
  // lifetime can never sit below banked
  const o2 = JSON.parse(serialize(fresh()));
  o2.novae = "10";
  o2.novaTotal = "2";
  const back2 = deserialize(JSON.stringify(o2));
  assert.equal(back2.novaTotal.toString(), "10");
});

// ---- automation -------------------------------------------------------------

function readyForRealization(s) {
  s.essenceTotal = E.realizationReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS + 1;
}

test("the Realization Relay fires deepest-first, ahead of Unbinding", () => {
  const s = fresh();
  readyForRealization(s);
  s.axiomTotal = E.unbindingReq(s); // Unbinding is ready too
  s.relays[E.relayIndex("realize")] = 1;
  s.relays[E.relayIndex("unbind")] = 1;
  E.runAutomation(s, 5000);
  assert.equal(s.realize, 1, "Realization must win over the shallower reset");
  assert.equal(s.unbind, 0);
  assert.equal(s.axiomTotal.toString(), "0", "Unbinding's progress was wiped with the ladder");
});

test("without the Realization Relay, no shallower relay fires while it is ready", () => {
  const s = fresh();
  readyForRealization(s);
  s.axiomTotal = E.unbindingReq(s);
  s.relays[E.relayIndex("unbind")] = 1;
  const actions = E.runAutomation(s, 5000);
  assert.equal(s.realize, 0);
  assert.equal(s.unbind, 0, "the Unbinding Relay must not destroy a ready Realization");
  assert.ok(actions >= 0);
});

test("the Realization Relay respects the minimum run age", () => {
  const s = fresh();
  s.essenceTotal = E.realizationReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  s.relays[E.relayIndex("realize")] = 1;
  E.runAutomation(s, 5000);
  assert.equal(s.realize, 0, "a run younger than the floor must not be reset");
});

test("the manual realize action map matches the engine entry point", () => {
  const s = fresh();
  assert.equal(typeof E.realize, "function");
  assert.equal(typeof E.buyVow, "function");
  assert.equal(E.realize(s).ok, false);
});

test("offline replay carries the Realization Relay through", () => {
  const s = fresh();
  s.relays[E.relayIndex("realize")] = 1;
  s.relays[E.relayIndex("prime")] = 1;
  s.essenceTotal = E.realizationReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS + 1;
  const before = s.realize;
  const r = E.applyOffline(s, 1000 + 120 * 1000);
  assert.ok(r.seconds > 0);
  assert.equal(s.realize, before + 1, "the relay must realize during away time");
  assert.equal(s.essenceTotal.toString(), "0");
});

test("a post-Realization run bootstraps from zero income with deep permanent stacks", () => {
  const s = fresh();
  s.conduits = new Array(C.GEN_COUNT).fill(1000);
  s.upg = new Array(C.GEN_COUNT).fill(60);
  s.novae = D(5);
  s.novaTotal = D(5);
  s.relays[E.relayIndex("prime")] = 1;
  s.relays[E.relayIndex("gen")] = 1;
  assert.equal(E.baseAetherPS(s).toString(), "0");
  const firstCost = C.GENERATORS.map((_, i) => E.genUnitCost(s, i)).reduce((a, b) => (a.lt(b) ? a : b));
  E.runAutomation(s, 1000);
  assert.ok(s.aether.gte(firstCost) || s.gens.some((g) => g > 0), "the priming relay must seed a purchase");
  assert.ok(E.aetherPS(s, 1000).gt(0), "buying the cheapest unit restores income");
});

// ---- new generator tiers ------------------------------------------------------

test("the Equilibrium tiers are buyable, upgradeable and conduit-wired", () => {
  const s = fresh();
  s.aether = D("1e40");
  assert.ok(E.buyGen(s, 10, 2).ok);
  assert.ok(E.buyGen(s, 11, 1).ok);
  assert.ok(E.buyUpg(s, 10).ok);
  assert.ok(E.buyConduit(s, 11, 1).ok);
  const out = E.baseAetherPS(s);
  const expected = D(C.GENERATORS[10].aether)
    .mul(2)
    .mul(D(C.UPG_POWER).pow(s.upg[10]))
    .mul(E.conduitAetherMult(s, 10))
    .add(D(C.GENERATORS[11].aether).mul(E.conduitAetherMult(s, 11)));
  assert.ok(out.div(expected).sub(1).abs().lt(EPS));
  assert.ok(E.fluxPS(s).gt(0));
});

test("the Conduit Relay and value ranking see the new tiers", () => {
  const s = fresh();
  s.gens[10] = 1;
  s.gens[11] = 1;
  assert.ok(E.conduitValue(s, 10).gt(0));
  assert.ok(E.conduitValue(s, 11).gt(0));
});
