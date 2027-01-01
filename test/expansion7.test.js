import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

test("Confluence keeps the threshold and multiplier invariants", () => {
  assert.ok(C.SAVE_VERSION >= 9);
  assert.ok(C.CONFLUENCE_REQ_MULT >= 1e20);
  assert.ok(Math.abs(C.CONFLUENCE_GAIN_EXP * C.CONFLUENCE_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize", "historical Realization Relay remains the final legacy slot");
  assert.equal(C.RELAYS[E.relayIndex("confluence")].currency, "aeons");
});

test("Confluence requirements scale sharply and use lifetime Novae", () => {
  const s = fresh();
  const first = E.confluenceReq(s);
  assert.equal(first.toString(), D(C.CONFLUENCE_REQ_NOVA_BASE).toString());
  s.novae = D("1e1000");
  s.novaTotal = D(0);
  assert.equal(E.canConfluence(s), false, "banked Novae alone must not satisfy the lifetime gate");
  s.novaTotal = first;
  assert.equal(E.canConfluence(s), true);
  s.confluence = 1;
  assert.equal(E.confluenceReq(s).div(first).sub(C.CONFLUENCE_REQ_MULT).abs().lt(EPS), true);
});

test("Confluence gains ignore overshoot and remain threshold-derived", () => {
  const s = fresh();
  const exact = E.confluenceGain(s);
  s.novaTotal = E.confluenceReq(s).mul("1e10000");
  assert.equal(E.confluenceGain(s).toString(), exact.toString());
  s.confluence = 1;
  assert.ok(E.confluenceGain(s).gt(D(1)));
});

test("Confluence wipes every lower ladder but preserves Aeons and permanent investment", () => {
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
  s.novae = D(0);
  s.novaTotal = E.confluenceReq(s);
  s.asc = 4;
  s.sing = 3;
  s.trans = 7;
  s.conv = 9;
  s.unbind = 3;
  s.realize = 4;
  s.confluence = 2;
  s.novaTotal = E.confluenceReq(s);
  s.aeons = D(7);
  s.aeonTotal = D(7);
  s.resonance = D(4321);
  s.resUpg[0] = 5;
  s.conduits[1] = 6;
  s.attunements[2] = 7;
  s.laws[1] = 8;
  s.vows[0] = 9;
  s.edicts[0] = 4;
  s.relays = new Array(C.RELAYS.length).fill(0);
  s.relays[E.relayIndex("prime")] = 1;
  s.relays[E.relayIndex("realize")] = 1;
  const expectedGain = E.confluenceGain(s);
  const expectedAeons = s.aeons.add(expectedGain);

  assert.ok(E.confluence(s).ok);
  assert.equal(s.confluence, 3);
  assert.equal(s.aeons.toString(), expectedAeons.toString());
  assert.equal(s.aeonTotal.toString(), expectedAeons.toString());
  for (const field of ["aether", "flux", "stardust", "cores", "echoes", "echoTotal", "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal"]) {
    assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  }
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.asc + s.sing + s.trans + s.conv + s.unbind + s.realize, 0);
  assert.equal(s.resonance.toString(), "4321");
  assert.equal(s.resUpg[0], 5);
  assert.equal(s.conduits[1], 6);
  assert.equal(s.attunements[2], 7);
  assert.equal(s.laws[1], 8);
  assert.equal(s.vows[0], 9);
  assert.equal(s.edicts[0], 4);
  assert.equal(s.relays[E.relayIndex("prime")], 1);
  assert.equal(s.relays[E.relayIndex("realize")], 1);
});

test("a failed Confluence leaves every balance untouched", () => {
  const s = fresh();
  s.novaTotal = E.confluenceReq(s).div(10);
  s.novae = D(123);
  s.essenceTotal = D(456);
  assert.equal(E.confluence(s).ok, false);
  assert.equal(s.novaTotal.toString(), E.confluenceReq(s).div(10).toString());
  assert.equal(s.novae.toString(), "123");
  assert.equal(s.essenceTotal.toString(), "456");
  assert.equal(s.confluence, 0);
});

test("lifetime Aeons multiply Aether and spending never weakens that multiplier", () => {
  const s = fresh();
  s.gens[0] = 10;
  // The Aetheric Constellation multiplies all Aether from live unit counts, so
  // it is already active on both arms of this comparison; the assertion stays
  // about the Aeon factor alone instead of folding two layers into one ratio.
  s.confluence = 1;
  const base = E.aetherPS(s, 1000);
  s.aeons = D(1);
  s.aeonTotal = D(1);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(2).pow(C.CONFLUENCE_MULT_EXP).toString());

  const cost = E.edictCost(s, 0);
  s.aether = cost.aether;
  s.aeons = cost.aeons;
  const before = E.globalMult(s, 1000);
  assert.ok(E.buyEdict(s, 0).ok);
  assert.equal(s.aeons.toString(), "0");
  assert.equal(s.aeonTotal.toString(), "1");
  assert.ok(E.globalMult(s, 1000).gte(before.mul(2)));
});

test("Edict prices grow on both currencies and purchases are atomic", () => {
  const s = fresh();
  const cost = E.edictCost(s, 0);
  s.edicts[0] = 2;
  const later = E.edictCost(s, 0);
  assert.equal(later.aether.div(cost.aether).sub(D(C.EDICT_AETHER_COST_MULT).pow(2)).abs().lt(EPS), true);
  assert.equal(later.aeons.div(cost.aeons).sub(D(C.EDICT_AEON_COST_MULT).pow(2)).abs().lt(EPS), true);

  s.edicts[0] = 0;
  s.aether = cost.aether;
  s.aeons = cost.aeons.sub(1);
  assert.equal(E.buyEdict(s, 0).ok, false);
  assert.equal(s.aether.toString(), cost.aether.toString(), "failed buy must not spend Aether");
  s.aeons = cost.aeons;
  assert.ok(E.buyEdict(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.aeons.toString(), "0");
  assert.equal(s.edicts[0], 1);
});

test("every Edict feeds a real route back to Aether", () => {
  const index = Object.fromEntries(C.AEON_EDICTS.map((edict, i) => [edict.id, i]));

  const a = fresh();
  a.gens[0] = 10;
  const aps = E.aetherPS(a, 1000);
  a.edicts[index.aether] = 1;
  assert.ok(E.aetherPS(a, 1000).gt(aps));

  const f = fresh();
  f.gens[5] = 3;
  const fps = E.fluxPS(f);
  f.edicts[index.flux] = 1;
  assert.ok(E.fluxPS(f).gt(fps));

  const r = fresh();
  r.resGens[0] = 5;
  const rps = E.resonancePS(r);
  r.edicts[index.resonance] = 1;
  assert.ok(E.resonancePS(r).gt(rps));

  const c = fresh();
  c.gens[0] = 10;
  const cg = E.condenseGain(c, 1000);
  c.edicts[index.condense] = 1;
  assert.ok(E.condenseGain(c, 1000).gt(cg));

  const st = fresh();
  st.asc = 10;
  st.runAether = E.ascensionReq(st);
  const sg = E.ascensionGain(st);
  st.edicts[index.stardust] = 1;
  assert.ok(E.ascensionGain(st).gt(sg));

  const ec = fresh();
  ec.trans = 5;
  ec.cores = D(1);
  ec.runAether = E.transcendenceReq(ec);
  const eg = E.transcendenceGain(ec);
  ec.edicts[index.echo] = 1;
  assert.ok(E.transcendenceGain(ec).gt(eg));
});

test("Edict cost curves outgrow every effect and indices are validated", () => {
  for (const edict of C.AEON_EDICTS) {
    assert.ok(C.EDICT_AETHER_COST_MULT > edict.power);
    assert.ok(C.EDICT_AEON_COST_MULT > edict.power);
    assert.ok(edict.power > 1);
  }
  const s = fresh();
  assert.throws(() => E.edictCost(s, -1), RangeError);
  assert.throws(() => E.edictCost(s, C.AEON_EDICTS.length), RangeError);
  assert.throws(() => E.buyEdict(s, 1.5), RangeError);
});

test("a finite Edict budget buys only a bounded number of levels", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.aeons = D("1e1000");
  s.aeonTotal = s.aeons;
  let levels = 0;
  for (let pass = 0; pass < 1000; pass++) {
    let bought = false;
    for (let i = 0; i < C.AEON_EDICTS.length; i++) {
      if (E.buyEdict(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0);
  assert.ok(levels < 1000, `expected stagnation, bought ${levels} levels`);
  assert.ok(s.aether.gte(0) && s.aeons.gte(0));
});

test("Aeon and Edict fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.aeons = D(42);
  s.aeonTotal = D(9000);
  s.confluence = 3;
  s.edicts = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.aeons.toString(), "42");
  assert.equal(back.aeonTotal.toString(), "9000");
  assert.equal(back.confluence, 3);
  assert.deepEqual(back.edicts, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.aeons = "-5";
  o.aeonTotal = "3";
  o.confluence = -2;
  o.edicts = [-1, 1.5, "bad", Infinity, 9e99];
  const clean = deserialize(JSON.stringify(o));
  assert.ok(clean);
  assert.equal(clean.aeons.toString(), "0");
  assert.equal(clean.aeonTotal.toString(), "3");
  assert.equal(clean.confluence, 0);
  assert.deepEqual(clean.edicts, [0, 1, 0, 0, 1e9, 0]);

  const o2 = JSON.parse(serialize(fresh()));
  o2.aeons = "10";
  o2.aeonTotal = "2";
  assert.equal(deserialize(JSON.stringify(o2)).aeonTotal.toString(), "10");
});

test("v7 saves migrate without assigning the old Realization relay to Confluence", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 7;
  delete old.aeons;
  delete old.aeonTotal;
  delete old.confluence;
  delete old.edicts;
  old.novae = "42";
  old.novaTotal = "42";
  old.relays = new Array(13).fill(0);
  old.relays[0] = 1;
  old.relays[12] = 1; // old final slot: Realization
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.novae.toString(), "42");
  assert.equal(back.aeons.toString(), "0");
  assert.equal(back.aeonTotal.toString(), "0");
  assert.equal(back.confluence, 0);
  assert.deepEqual(back.edicts, new Array(C.AEON_EDICTS.length).fill(0));
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(back.relays[E.relayIndex("prime")], 1);
  assert.equal(back.relays[E.relayIndex("realize")], 1);
  assert.equal(back.relays[E.relayIndex("confluence")], 0);
});

test("Confluence Relay resolves deepest-first and respects the run age", () => {
  const s = fresh();
  s.novaTotal = E.confluenceReq(s);
  s.essenceTotal = E.realizationReq(s);
  s.axiomTotal = E.unbindingReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  s.relays[E.relayIndex("confluence")] = 1;
  s.relays[E.relayIndex("realize")] = 1;
  s.relays[E.relayIndex("unbind")] = 1;
  assert.equal(E.runAutomation(s, 5000), 0);
  assert.equal(s.confluence, 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  assert.equal(E.runAutomation(s, 5000), 1);
  assert.equal(s.confluence, 1);
  assert.equal(s.realize, 0);
  assert.equal(s.unbind, 0);
  assert.equal(s.novaTotal.toString(), "0");
});

test("a missing Confluence Relay blocks shallower automatic resets", () => {
  const s = fresh();
  s.novaTotal = E.confluenceReq(s);
  s.essenceTotal = E.realizationReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS + 1;
  s.relays[E.relayIndex("realize")] = 1;
  E.runAutomation(s, 5000);
  assert.equal(s.confluence, 0);
  assert.equal(s.realize, 0);
});

test("overflowing save strings cannot inject a sentinel balance", () => {
  const huge = "9".repeat(400);
  const o = JSON.parse(serialize(fresh()));
  o.aether = `1e-${huge}`;
  o.flux = `0e${huge}`;
  const back = deserialize(JSON.stringify(o));
  assert.ok(back);
  assert.equal(back.aether.toString(), "0");
  assert.equal(back.flux.toString(), "0");
});

test("offline catch-up cannot be farmed by rolling the wall clock backwards", () => {
  const s = fresh();
  s.last = 2000;
  const rollback = E.applyOffline(s, 500);
  assert.equal(rollback.seconds, 0);
  assert.equal(s.last, 2000);
  assert.equal(E.applyOffline(s, 2000).seconds, 0, "the rolled-back interval must not be granted twice");
  assert.equal(E.applyOffline(s, 3000).seconds, 1);
  assert.equal(s.last, 3000);
});
