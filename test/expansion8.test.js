import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D, Decimal } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- configuration invariants --------------------------------------------

test("Apotheosis keeps the threshold and multiplier invariants", () => {
  assert.ok(C.SAVE_VERSION >= 9);
  assert.ok(C.APOTHEOSIS_REQ_MULT >= 1e20);
  assert.ok(Math.abs(C.APOTHEOSIS_GAIN_EXP * C.APOTHEOSIS_MULT_EXP - 1) < EPS);
  // The Apotheosis Relay sits above Confluence and below Realization in the
  // configured list, and Realization stays the final slot for legacy saves.
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize", "historical Realization Relay remains the final legacy slot");
  assert.equal(C.RELAYS[E.relayIndex("apotheosis")].currency, "luminaries");
  assert.ok(E.relayIndex("apotheosis") < E.relayIndex("confluence"));
});

test("the Ascension tiers extend the generator ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 14);
  assert.equal(C.GENERATORS[12].id, "forge");
  assert.equal(C.GENERATORS[13].id, "loom");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `tier ${i} must have worse value per aether`);
  }
});

// ---- Apotheosis layer ----------------------------------------------------

test("Apotheosis requirements scale sharply and use lifetime Aeons", () => {
  const s = fresh();
  const first = E.apotheosisReq(s);
  assert.equal(first.toString(), D(C.APOTHEOSIS_REQ_AEON_BASE).toString());
  s.aeons = D("1e1000");
  s.aeonTotal = D(0);
  assert.equal(E.canApotheosis(s), false, "banked Aeons alone must not satisfy the lifetime gate");
  s.aeonTotal = first;
  assert.equal(E.canApotheosis(s), true);
  s.apotheosis = 1;
  assert.equal(E.apotheosisReq(s).div(first).sub(C.APOTHEOSIS_REQ_MULT).abs().lt(EPS), true);
});

test("Apotheosis gains ignore overshoot and remain threshold-derived", () => {
  const s = fresh();
  const exact = E.apotheosisGain(s);
  s.aeonTotal = E.apotheosisReq(s).mul("1e10000");
  assert.equal(E.apotheosisGain(s).toString(), exact.toString());
  s.apotheosis = 1;
  assert.ok(E.apotheosisGain(s).gt(D(1)));
});

test("Apotheosis wipes every lower ladder and the Aeon cycle but preserves Luminaries", () => {
  const s = fresh();
  s.aether = D(1e6);
  s.flux = D(1e4);
  s.gens[0] = 10;
  s.upg[0] = 2;
  s.resGens[0] = 4;
  s.stardust = D(500);
  s.cores = D(20);
  s.echoes = D(300);
  s.echoTotal = D(900);
  s.axioms = D(123);
  s.axiomTotal = D(456);
  s.essence = D(789);
  s.essenceTotal = D(1e30);
  s.novae = D(50);
  s.novaTotal = D(1e28);
  s.aeons = D(7);
  s.aeonTotal = E.apotheosisReq(s);
  s.asc = 4;
  s.sing = 3;
  s.trans = 7;
  s.conv = 9;
  s.unbind = 3;
  s.realize = 4;
  s.confluence = 2;
  s.luminaries = D(12345);
  s.luminaryTotal = D(99999);
  s.resonance = D(4321);
  s.resUpg[0] = 5;
  s.conduits[1] = 6;
  s.attunements[2] = 7;
  s.laws[1] = 8;
  s.vows[0] = 9;
  s.edicts[0] = 4;
  s.accords[0] = 3;
  s.relays = new Array(C.RELAYS.length).fill(0);
  s.relays[E.relayIndex("prime")] = 1;
  const expectedGain = E.apotheosisGain(s);
  const expectedLum = s.luminaries.add(expectedGain);
  const expectedLumTotal = s.luminaryTotal.add(expectedGain);

  assert.ok(E.apotheosis(s).ok);
  assert.equal(s.apotheosis, 1);
  assert.equal(s.luminaries.toString(), expectedLum.toString());
  assert.equal(s.luminaryTotal.toString(), expectedLumTotal.toString());
  for (const field of [
    "aether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal",
    "novae", "novaTotal", "aeons", "aeonTotal",
  ]) {
    assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  }
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.asc + s.sing + s.trans + s.conv + s.unbind + s.realize + s.confluence, 0);
  // Permanent investment and the Luminary currency survive.
  assert.equal(s.resonance.toString(), "4321");
  assert.equal(s.resUpg[0], 5);
  assert.equal(s.conduits[1], 6);
  assert.equal(s.attunements[2], 7);
  assert.equal(s.laws[1], 8);
  assert.equal(s.vows[0], 9);
  assert.equal(s.edicts[0], 4);
  assert.equal(s.accords[0], 3);
  assert.equal(s.relays[E.relayIndex("prime")], 1);
});

test("a failed Apotheosis leaves every balance untouched", () => {
  const s = fresh();
  s.aeonTotal = E.apotheosisReq(s).div(10);
  s.aeons = D(123);
  s.luminaries = D(456);
  assert.equal(E.apotheosis(s).ok, false);
  assert.equal(s.aeonTotal.toString(), E.apotheosisReq(s).div(10).toString());
  assert.equal(s.aeons.toString(), "123");
  assert.equal(s.luminaries.toString(), "456");
  assert.equal(s.apotheosis, 0);
});

test("lifetime Luminaries multiply Aether and spending never weakens that multiplier", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.luminaries = D(1);
  s.luminaryTotal = D(1);
  assert.equal(
    E.aetherPS(s, 1000).div(base).toString(),
    D(2).pow(C.APOTHEOSIS_MULT_EXP).toString()
  );

  const cost = E.accordCost(s, 0);
  s.aether = cost.aether;
  s.luminaries = cost.luminaries;
  const before = E.globalMult(s, 1000);
  assert.ok(E.buyAccord(s, 0).ok);
  assert.equal(s.luminaries.toString(), "0");
  assert.equal(s.luminaryTotal.toString(), "1");
  assert.ok(E.globalMult(s, 1000).gte(before.mul(2)));
});

// ---- Luminary Accords ----------------------------------------------------

test("Accord prices grow on both currencies and purchases are atomic", () => {
  const s = fresh();
  const cost = E.accordCost(s, 0);
  s.accords[0] = 2;
  const later = E.accordCost(s, 0);
  assert.equal(later.aether.div(cost.aether).sub(D(C.ACCORD_AETHER_COST_MULT).pow(2)).abs().lt(EPS), true);
  assert.equal(
    later.luminaries.div(cost.luminaries).sub(D(C.ACCORD_LUMINARY_COST_MULT).pow(2)).abs().lt(EPS),
    true
  );

  s.accords[0] = 0;
  s.aether = cost.aether;
  s.luminaries = cost.luminaries.sub(1);
  assert.equal(E.buyAccord(s, 0).ok, false);
  assert.equal(s.aether.toString(), cost.aether.toString(), "failed buy must not spend Aether");
  s.luminaries = cost.luminaries;
  assert.ok(E.buyAccord(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.luminaries.toString(), "0");
  assert.equal(s.accords[0], 1);
});

test("every Accord feeds a real route back to Aether", () => {
  const index = Object.fromEntries(C.LUMINARY_ACCORDS.map((a, i) => [a.id, i]));

  const a = fresh();
  a.gens[0] = 10;
  const aps = E.aetherPS(a, 1000);
  a.accords[index.aether] = 1;
  assert.ok(E.aetherPS(a, 1000).gt(aps));

  const f = fresh();
  f.gens[5] = 3;
  const fps = E.fluxPS(f);
  f.accords[index.flux] = 1;
  assert.ok(E.fluxPS(f).gt(fps));

  const r = fresh();
  r.resGens[0] = 5;
  const rps = E.resonancePS(r);
  r.accords[index.resonance] = 1;
  assert.ok(E.resonancePS(r).gt(rps));

  const c = fresh();
  c.gens[0] = 10;
  const cg = E.condenseGain(c, 1000);
  c.accords[index.condense] = 1;
  assert.ok(E.condenseGain(c, 1000).gt(cg));

  const st = fresh();
  st.asc = 10;
  st.runAether = E.ascensionReq(st);
  const sg = E.ascensionGain(st);
  st.accords[index.prestige] = 1;
  assert.ok(E.ascensionGain(st).gt(sg));

  const ec = fresh();
  ec.trans = 5;
  ec.cores = D(1);
  ec.runAether = E.transcendenceReq(ec);
  ec.confluence = 10;
  ec.novaTotal = E.confluenceReq(ec);
  const eg = E.confluenceGain(ec);
  ec.accords[index.aeon] = 1;
  assert.ok(E.confluenceGain(ec).gt(eg));
});

test("Accord of Abundance is applied once to the global Aether multiplier", () => {
  const s = fresh();
  const before = E.globalMult(s);
  const index = C.LUMINARY_ACCORDS.findIndex((accord) => accord.id === "aether");
  s.accords[index] = 2;
  assert.equal(
    E.globalMult(s).div(before).toString(),
    D(C.LUMINARY_ACCORDS[index].power).pow(2).toString()
  );
});

test("Accord of Recurrence multiplies every reset reward", () => {
  const s = fresh();
  s.asc = 10;
  s.runAether = E.ascensionReq(s);
  const before = E.ascensionGain(s);
  s.accords = new Array(C.LUMINARY_ACCORDS.length).fill(0);
  const prestige = C.LUMINARY_ACCORDS.findIndex((a) => a.id === "prestige");
  s.accords[prestige] = 4;
  assert.equal(
    E.ascensionGain(s).div(before).toString(),
    D(C.LUMINARY_ACCORDS[prestige].power).pow(4).toString()
  );
});

test("Accord cost curves outgrow every effect and indices are validated", () => {
  for (const accord of C.LUMINARY_ACCORDS) {
    assert.ok(C.ACCORD_AETHER_COST_MULT > accord.power);
    assert.ok(C.ACCORD_LUMINARY_COST_MULT > accord.power);
    assert.ok(accord.power > 1);
  }
  const s = fresh();
  assert.throws(() => E.accordCost(s, -1), RangeError);
  assert.throws(() => E.accordCost(s, C.LUMINARY_ACCORDS.length), RangeError);
  assert.throws(() => E.buyAccord(s, 1.5), RangeError);
});

test("a finite Accord budget buys only a bounded number of levels", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.luminaries = D("1e1000");
  s.luminaryTotal = s.luminaries;
  let levels = 0;
  for (let pass = 0; pass < 1000; pass++) {
    let bought = false;
    for (let i = 0; i < C.LUMINARY_ACCORDS.length; i++) {
      if (E.buyAccord(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0);
  assert.ok(levels < 1000, `expected stagnation, bought ${levels} levels`);
  assert.ok(s.aether.gte(0) && s.luminaries.gte(0));
});

// ---- persistence ---------------------------------------------------------

test("Luminary and Accord fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.luminaries = D(42);
  s.luminaryTotal = D(9000);
  s.apotheosis = 3;
  s.accords = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.luminaries.toString(), "42");
  assert.equal(back.luminaryTotal.toString(), "9000");
  assert.equal(back.apotheosis, 3);
  assert.deepEqual(back.accords, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.luminaries = "-5";
  o.luminaryTotal = "3";
  o.apotheosis = -2;
  o.accords = [-1, 1.5, "bad", Infinity, 9e99, 0];
  const clean = deserialize(JSON.stringify(o));
  assert.ok(clean);
  assert.equal(clean.luminaries.toString(), "0");
  assert.equal(clean.luminaryTotal.toString(), "3");
  assert.equal(clean.apotheosis, 0);
  assert.deepEqual(clean.accords, [0, 1, 0, 0, 1e9, 0]);

  const o2 = JSON.parse(serialize(fresh()));
  o2.luminaries = "10";
  o2.luminaryTotal = "2";
  assert.equal(deserialize(JSON.stringify(o2)).luminaryTotal.toString(), "10");
});

test("v8 saves migrate with the Apotheosis relay inserted and Luminaries at zero", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 8;
  delete old.luminaries;
  delete old.luminaryTotal;
  delete old.apotheosis;
  delete old.accords;
  old.aeons = "42";
  old.aeonTotal = "42";
  old.relays = new Array(14).fill(0);
  old.relays[0] = 1;        // prime
  old.relays[12] = 1;       // old Confluence slot
  old.relays[13] = 1;       // old final slot: Realization
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.aeons.toString(), "42");
  assert.equal(back.luminaries.toString(), "0");
  assert.equal(back.luminaryTotal.toString(), "0");
  assert.equal(back.apotheosis, 0);
  assert.deepEqual(back.accords, new Array(C.LUMINARY_ACCORDS.length).fill(0));
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(back.relays[E.relayIndex("prime")], 1);
  assert.equal(back.relays[E.relayIndex("confluence")], 1, "old Confluence flag stays on Confluence");
  assert.equal(back.relays[E.relayIndex("realize")], 1, "old final flag stays on Realization");
  assert.equal(back.relays[E.relayIndex("apotheosis")], 0);
});

test("v7 saves still migrate correctly through the chained v8 and v9 relays", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 7;
  delete old.aeons;
  delete old.aeonTotal;
  delete old.confluence;
  delete old.edicts;
  delete old.luminaries;
  delete old.luminaryTotal;
  delete old.apotheosis;
  delete old.accords;
  old.relays = new Array(13).fill(0);
  old.relays[0] = 1;   // prime
  old.relays[12] = 1;  // old final slot: Realization
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(back.relays[E.relayIndex("prime")], 1);
  assert.equal(back.relays[E.relayIndex("realize")], 1, "Realization keeps its legacy final slot");
  assert.equal(back.relays[E.relayIndex("confluence")], 0);
  assert.equal(back.relays[E.relayIndex("apotheosis")], 0);
});

// ---- automation ----------------------------------------------------------

test("Apotheosis Relay resolves deepest-first and respects the run age", () => {
  const s = fresh();
  s.aeonTotal = E.apotheosisReq(s);
  s.novaTotal = E.confluenceReq(s);
  s.essenceTotal = E.realizationReq(s);
  s.axiomTotal = E.unbindingReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  s.relays[E.relayIndex("apotheosis")] = 1;
  s.relays[E.relayIndex("confluence")] = 1;
  s.relays[E.relayIndex("realize")] = 1;
  s.relays[E.relayIndex("unbind")] = 1;
  assert.equal(E.runAutomation(s, 5000), 0);
  assert.equal(s.apotheosis, 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  assert.equal(E.runAutomation(s, 5000), 1);
  assert.equal(s.apotheosis, 1);
  assert.equal(s.confluence, 0);
  assert.equal(s.realize, 0);
  assert.equal(s.unbind, 0);
  assert.equal(s.aeonTotal.toString(), "0");
});

test("a missing Apotheosis Relay blocks shallower automatic resets", () => {
  const s = fresh();
  s.aeonTotal = E.apotheosisReq(s);
  s.novaTotal = E.confluenceReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS + 1;
  s.relays[E.relayIndex("confluence")] = 1;
  E.runAutomation(s, 5000);
  assert.equal(s.apotheosis, 0);
  assert.equal(s.confluence, 0);
});

// ---- Decimal comparison regression ---------------------------------------

test("cmpAbs orders fractional nested exponents by value, not by exponent", () => {
  // 10^3.5 = 3162.28 must be LESS than 9.9e3 = 9900, even though 3.5 > 3.
  const a = new Decimal(1, Decimal.from(3.5));
  const b = D(9.9).mul(D(10).pow(3));
  assert.equal(a.cmp(b), -1);
  assert.equal(a.lt(b), true);
  assert.equal(a.gt(b), false);
  // The integer fast path still compares exactly.
  assert.equal(D(456).cmp(D(456)), 0);
  assert.equal(D(1e30).toString(), "1.000e30");
});
