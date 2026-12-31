import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- Apex layer ------------------------------------------------------------

test("Apex keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 14);
  assert.ok(C.APEX_REQ_MULT > C.PARAGON_REQ_MULT, "the new layer must scale more sharply");
  assert.ok(Math.abs(C.APEX_GAIN_EXP * C.APEX_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("apex") < E.relayIndex("paragon"), "Apex is the deepest relay");
  assert.equal(C.RELAYS[E.relayIndex("apex")].currency, "apexes");
});

test("Apex uses the lifetime Paragon record, not banked Paragons", () => {
  const s = fresh();
  const first = E.apexReq(s);
  assert.equal(first.toString(), D(C.APEX_REQ_PARAGON_BASE).toString());
  s.paragons = D("1e1000");
  assert.equal(E.canApex(s), false, "banked Paragons cannot bypass the gate");
  s.paragonTotal = first;
  assert.equal(E.canApex(s), true);
  s.apex = 1;
  assert.ok(E.apexReq(s).div(first).sub(D(C.APEX_REQ_MULT)).abs().lt(EPS));
});

test("Apex gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.apexGain(s);
  s.paragonTotal = E.apexReq(s).mul("1e10000");
  assert.equal(E.apexGain(s).toString(), exact.toString());
  s.apex = 1;
  assert.ok(E.apexGain(s).gt(D(1)));
});

test("Apex wipes every lower layer, keeps its investments and the relay ladder", () => {
  const s = fresh();
  s.apex = 3;
  s.paragonTotal = E.apexReq(s);
  s.paragons = D(21);
  s.apexes = D(11);
  s.apexTotal = D(13);
  s.aether = D(1e200);
  s.runAether = D(1e200);
  s.lifeAether = D(1e300);
  s.flux = D(1e100);
  s.gens[0] = 5;
  s.upg[0] = 2;
  s.resGens[0] = 3;
  s.condenses = 4;
  s.runSeconds = 90;
  s.surgeEnd = 2000;
  s.surgeReadyAt = 3000;
  s.stardust = D(20);
  s.cores = D(8);
  s.echoes = D(7);
  s.echoTotal = D(9);
  s.axioms = D(5);
  s.axiomTotal = D(6);
  s.essence = D(4);
  s.essenceTotal = D(5);
  s.novae = D(3);
  s.novaTotal = D(4);
  s.aeons = D(2);
  s.aeonTotal = D(3);
  s.luminaries = D(2);
  s.luminaryTotal = D(3);
  s.zeniths = D(2);
  s.zenithTotal = D(3);
  s.eternities = D(2);
  s.eternityTotal = D(3);
  s.infinitudes = D(2);
  s.infinitudeTotal = D(3);
  s.asc = 1;
  s.sing = 2;
  s.trans = 3;
  s.conv = 4;
  s.unbind = 5;
  s.realize = 6;
  s.confluence = 7;
  s.apotheosis = 8;
  s.zenith = 9;
  s.eternity = 10;
  s.infinitude = 11;
  s.paragon = 12;
  s.tenets[0] = 2;
  s.doctrines[0] = 3;
  s.decrees[0] = 4;
  s.accords[0] = 5;
  s.edicts[0] = 6;
  s.vows[0] = 7;
  s.laws[0] = 8;
  s.attunements[0] = 9;
  s.conduits[0] = 10;
  s.resUpg[0] = 11;
  s.sigils[0] = 4;
  s.seals[0] = 12;
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.apexGain(s);

  const result = E.apex(s);
  assert.ok(result.ok);
  assert.equal(s.apex, 4);
  assert.equal(s.apexes.toString(), D(11).add(gain).toString());
  assert.equal(s.apexTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal", "infinitudes", "infinitudeTotal",
    "paragons", "paragonTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  for (const f of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude", "paragon"]) {
    assert.equal(s[f], 0, `${f} counter must reset`);
  }
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
  assert.equal(s.seals[0], 12);
  assert.equal(s.sigils[0], 4);
  assert.equal(s.tenets[0], 2);
  assert.equal(s.doctrines[0], 3);
  assert.equal(s.decrees[0], 4);
  assert.equal(s.accords[0], 5);
  assert.equal(s.edicts[0], 6);
  assert.equal(s.vows[0], 7);
  assert.equal(s.laws[0], 8);
  assert.equal(s.attunements[0], 9);
  assert.equal(s.conduits[0], 10);
  assert.equal(s.resUpg[0], 11);
  assert.equal(s.resonance.toString(), "88");
  assert.ok(s.relays.every((x) => x === 1));
});

test("a Paragon reset below Apex does not wipe Apexes or Seals", () => {
  const s = fresh();
  s.infinitudeTotal = E.paragonReq(s);
  s.apexes = D(7);
  s.apexTotal = D(9);
  s.apex = 2;
  s.seals[0] = 3;
  assert.ok(E.paragon(s).ok);
  assert.equal(s.apexes.toString(), "7");
  assert.equal(s.apexTotal.toString(), "9");
  assert.equal(s.apex, 2);
  assert.equal(s.seals[0], 3);
});

test("a failed Apex leaves the state untouched", () => {
  const s = fresh();
  s.paragonTotal = E.apexReq(s).div(10);
  s.apexes = D(12);
  const before = serialize(s);
  assert.equal(E.apex(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Apexes multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.apexTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.APEX_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  s.apexes = D(1000);
  const cost = E.sealCost(s, 0);
  s.aether = cost.aether;
  s.apexes = cost.apexes;
  assert.ok(E.buySeal(s, 0).ok);
  assert.equal(s.apexTotal.toString(), "1000");
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Seals and lifetime Apexes never weaken production");
});

test("Apex automation is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("apex")] = 1;
  s.paragonTotal = E.apexReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.apex, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.apex, 1);
});

test("a missing Apex Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("apex")] = 0;
  s.paragonTotal = E.apexReq(s);
  s.infinitudeTotal = E.paragonReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.apex, 0);
  assert.equal(s.paragon, 0, "no shallower relay may fire under a ready Apex");
  assert.equal(s.asc, 0);
});

// ---- Seal shop -------------------------------------------------------------

test("Seal prices are decimal-safe and rise above every earlier shop", () => {
  for (const [i, row] of C.APEX_SEALS.entries()) {
    const actual = E.sealCost(fresh(), i).aether.toString();
    assert.equal(actual, D(row.baseAether).toString(), `${row.id} keeps its intended exponent`);
    assert.notEqual(actual, "9.999e1000000000000000");
    assert.ok(D(row.baseAether).gt(D(C.PARAGON_SIGILS[C.PARAGON_SIGILS.length - 1].baseAether)));
  }
});

test("Seals spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.sealCost(s, 0);
  s.aether = cost.aether;
  s.apexes = cost.apexes.sub(1);
  const before = serialize(s);
  assert.equal(E.buySeal(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.apexes = cost.apexes;
  assert.ok(E.buySeal(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.apexes.toString(), "0");
  assert.equal(s.seals[0], 1);
  const next = E.sealCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.SEAL_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.apexes.div(cost.apexes).sub(D(C.SEAL_APEX_COST_MULT)).abs().lt(EPS));
});

test("every Seal returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.infinitude = 1;
  s.paragon = 1;
  s.paragonTotal = E.apexReq(s);
  for (let i = 0; i < C.APEX_SEALS.length; i++) {
    const seal = C.APEX_SEALS[i];
    const read = () => ({
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      paragon: E.paragonGain(s).toString(),
      apex: E.apexGain(s).toString(),
    });
    const before = read();
    s.seals[i] += 1;
    const after = read();
    s.seals[i] -= 1;
    const pairs = {
      aether: ["aether"],
      flux: ["flux"],
      resonance: ["res"],
      condense: ["cond"],
      prestige: ["asc", "apex"],
      paragon: ["paragon"],
    };
    const keys = pairs[seal.id];
    assert.ok(keys, `unknown seal ${seal.id}`);
    assert.ok(
      keys.some((k) => D(after[k]).gt(D(before[k]))),
      `${seal.id} must raise at least one of ${keys.join(", ")}`,
    );
  }
});

test("Seals cost more than their effect across the whole shop", () => {
  assert.ok(C.SEAL_AETHER_COST_MULT > 1e50);
  assert.ok(C.SEAL_APEX_COST_MULT > 1e36);
  for (const seal of C.APEX_SEALS) {
    assert.ok(seal.power > 1 && seal.power <= 2);
  }
  const s = fresh();
  assert.throws(() => E.sealCost(s, -1), RangeError);
  assert.throws(() => E.sealCost(s, C.APEX_SEALS.length), RangeError);
  assert.throws(() => E.buySeal(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Seal stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.apexes = D("1e1000");
  s.apexTotal = s.apexes;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.APEX_SEALS.length; i++) {
      const cost = E.sealCost(s, i);
      if (s.aether.lt(cost.aether) || s.apexes.lt(cost.apexes)) continue;
      if (E.buySeal(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Seal levels`);
  assert.ok(s.aether.gte(0) && s.apexes.gte(0));
});

test("Seal of Supremacy feeds the Paragon reward and Recurrence feeds every reset", () => {
  const s = fresh();
  s.paragon = 1;
  s.infinitudeTotal = E.paragonReq(s);
  const base = E.paragonGain(s);
  s.seals[C.APEX_SEALS.findIndex((x) => x.id === "paragon")] = 3;
  assert.ok(E.paragonGain(s).gt(base));
  const asc = E.ascensionGain(s);
  s.seals[C.APEX_SEALS.findIndex((x) => x.id === "prestige")] = 3;
  assert.ok(E.ascensionGain(s).gt(asc));
});

// ---- Apex generator tiers --------------------------------------------------

test("the Apex generator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 28);
  assert.equal(C.GENERATORS[18].id, "diagonal");
  assert.equal(C.GENERATORS[19].id, "ackermann");
  assert.equal(C.CONDUITS.length, C.GEN_COUNT);
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1];
    const cur = C.GENERATORS[i];
    assert.ok(cur.baseCost > prev.baseCost, `${cur.id} base cost rises`);
    assert.ok(cur.aether > prev.aether, `${cur.id} aether output rises`);
    assert.ok(cur.flux > prev.flux, `${cur.id} flux output rises`);
    assert.ok(
      cur.aether / cur.baseCost < prev.aether / prev.baseCost,
      `${cur.id} value per aether sits below ${prev.id}`,
    );
  }
});

test("the Apex tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  s.aether = D("1e200");
  s.lifeAether = D("1e200");
  assert.ok(E.buyGen(s, 18).ok);
  assert.ok(E.buyGen(s, 19).ok);
  assert.ok(E.aetherPS(s, 1000).gt(0));
  assert.ok(E.fluxPS(s).gt(0));
  const before = E.aetherPS(s, 1000);
  const upg = E.upgCost(s, 18);
  s.aether = upg;
  assert.ok(E.buyUpg(s, 18).ok);
  assert.ok(E.aetherPS(s, 1000).gt(before));
  s.conduits[19] = 2;
  assert.equal(E.conduitAetherMult(s, 19).toString(), "4");
});

// ---- Save integrity --------------------------------------------------------

test("v13 saves migrate forward, insert the Apex slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 13;
  delete old.apexes;
  delete old.apexTotal;
  delete old.apex;
  delete old.seals;
  old.gens = old.gens.slice(0, 18);
  old.upg = old.upg.slice(0, 18);
  old.conduits = old.conduits.slice(0, 18);
  old.paragons = "7";
  old.paragonTotal = "9";
  old.paragon = 2;
  old.sigils[0] = 3;
  const legacyOrder = C.RELAYS.filter((r) => !["apex", "ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(legacyOrder.length, 19, "v13 payloads carry nineteen relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "paragon", "infinitude", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "apex"), false, "the new slot starts empty");
  for (const id of ["prime", "paragon", "infinitude", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.paragons.toString(), "7");
  assert.equal(back.paragonTotal.toString(), "9");
  assert.equal(back.paragon, 2);
  assert.equal(back.sigils[0], 3);
  assert.equal(back.apexes.toString(), "0");
  assert.equal(back.apexTotal.toString(), "0");
  assert.equal(back.apex, 0);
  assert.deepEqual(back.seals, new Array(C.APEX_SEALS.length).fill(0));
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[18], 0, "new tiers pad to zero");
  assert.equal(back.gens[19], 0);
  assert.equal(back.conduits.length, C.GEN_COUNT);
});

test("a v14 save with the new relay slot is not remapped again", () => {
  const s = fresh();
  s.relays[E.relayIndex("apex")] = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.relayOwned(back, "apex"), true);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("older saves still migrate cleanly through the new version", () => {
  const s = fresh();
  s.paragon = 2;
  const old = JSON.parse(serialize(s));
  old.v = 12;
  delete old.paragons;
  delete old.paragonTotal;
  delete old.paragon;
  delete old.sigils;
  delete old.apexes;
  delete old.apexTotal;
  delete old.apex;
  delete old.seals;
  const v12Order = C.RELAYS.filter((r) => !["paragon", "apex", "ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  old.relays = v12Order.map(() => 0);
  old.relays[v12Order.findIndex((r) => r.id === "infinitude")] = 1;
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.relayOwned(back, "infinitude"), true);
  assert.equal(E.relayOwned(back, "paragon"), false);
  assert.equal(E.relayOwned(back, "apex"), false);
});

test("Apex fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.apexes = D("1.5e4000");
  s.apexTotal = D("2.5e4000");
  s.apex = 3;
  s.seals = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.apexes.toString(), D("1.5e4000").toString());
  assert.equal(back.apexTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.apex, 3);
  assert.deepEqual(back.seals, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.apexes = { m: NaN, e: 0 };
  o.apexTotal = { m: -5, e: 3 };
  o.apex = -9;
  o.seals = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.apexes.toString(), "0");
  assert.equal(fixed.apexTotal.toString(), "0");
  assert.equal(fixed.apex, 0);
  assert.deepEqual(fixed.seals, [0, 0, 0, 1e9, 4, 5]);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.apexes.toString(), "0");
  assert.equal(s.apexTotal.toString(), "0");
  assert.equal(s.apex, 0);
  assert.deepEqual(s.seals, new Array(C.APEX_SEALS.length).fill(0));
  assert.equal(s.relays.length, C.RELAYS.length);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
});
