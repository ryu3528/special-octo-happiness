import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { Decimal, D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

test("Zenith keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 10);
  assert.ok(C.ZENITH_REQ_MULT >= 1e30);
  assert.ok(Math.abs(C.ZENITH_GAIN_EXP * C.ZENITH_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize", "historical Realization Relay remains the final legacy slot");
  assert.ok(E.relayIndex("zenith") < E.relayIndex("apotheosis"));
  assert.equal(C.RELAYS[E.relayIndex("zenith")].currency, "zeniths");
});

test("Zenith uses lifetime Luminaries, not banked Luminaries", () => {
  const s = fresh();
  const first = E.zenithReq(s);
  assert.equal(first.toString(), D(C.ZENITH_REQ_LUMINARY_BASE).toString());
  s.luminaries = D("1e1000");
  assert.equal(E.canZenith(s), false);
  s.luminaryTotal = first;
  assert.equal(E.canZenith(s), true);
  s.zenith = 1;
  assert.equal(E.zenithReq(s).div(first).sub(C.ZENITH_REQ_MULT).abs().lt(EPS), true);
});

test("Zenith gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.zenithGain(s);
  s.luminaryTotal = E.zenithReq(s).mul("1e10000");
  assert.equal(E.zenithGain(s).toString(), exact.toString());
  s.zenith = 1;
  assert.ok(E.zenithGain(s).gt(D(1)));
});

test("Zenith wipes every lower layer but preserves the deepest investments", () => {
  const s = fresh();
  s.luminaryTotal = E.zenithReq(s);
  s.luminaries = D(17);
  s.aether = D(1e80);
  s.runAether = D(1e80);
  s.lifeAether = D(1e90);
  s.flux = D(1e40);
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
  s.asc = 1;
  s.sing = 2;
  s.trans = 3;
  s.conv = 4;
  s.unbind = 5;
  s.realize = 6;
  s.confluence = 7;
  s.apotheosis = 8;
  s.zeniths = D(11);
  s.zenithTotal = D(13);
  s.decrees[0] = 2;
  s.accords[0] = 3;
  s.edicts[0] = 4;
  s.vows[0] = 5;
  s.laws[0] = 6;
  s.conduits[0] = 7;
  s.attunements[0] = 8;
  s.resonance = D(99);
  s.relays[E.relayIndex("zenith")] = 1;
  const gain = E.zenithGain(s);

  assert.ok(E.zenith(s).ok);
  assert.equal(s.zenith, 1);
  assert.equal(s.zeniths.toString(), D(11).add(gain).toString());
  assert.equal(s.zenithTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae",
    "novaTotal", "aeons", "aeonTotal", "luminaries", "luminaryTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  assert.equal(s.asc + s.sing + s.trans + s.conv + s.unbind + s.realize + s.confluence + s.apotheosis, 0);
  assert.equal(s.lifeAether.toString(), "1.000e90");
  assert.equal(s.zeniths.gt(0), true);
  assert.equal(s.decrees[0], 2);
  assert.equal(s.accords[0], 3);
  assert.equal(s.edicts[0], 4);
  assert.equal(s.vows[0], 5);
  assert.equal(s.laws[0], 6);
  assert.equal(s.conduits[0], 7);
  assert.equal(s.attunements[0], 8);
  assert.equal(s.resonance.toString(), "99");
  assert.equal(s.relays[E.relayIndex("zenith")], 1);
});

test("a failed Zenith leaves the state untouched", () => {
  const s = fresh();
  s.luminaryTotal = E.zenithReq(s).div(10);
  s.luminaries = D(12);
  assert.equal(E.zenith(s).ok, false);
  assert.equal(s.luminaries.toString(), "12");
  assert.equal(s.zeniths.toString(), "0");
  assert.equal(s.zenith, 0);
});

test("lifetime Zeniths multiply Aether and banked spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.zeniths = D(1);
  s.zenithTotal = D(1);
  assert.equal(E.aetherPS(s, 1000).div(base).toString(), D(2).pow(C.ZENITH_MULT_EXP).toString());

  const cost = E.decreeCost(s, 0);
  s.aether = cost.aether;
  s.zeniths = cost.zeniths;
  const before = E.globalMult(s, 1000);
  assert.ok(E.buyDecree(s, 0).ok);
  assert.equal(s.zeniths.toString(), "0");
  assert.equal(s.zenithTotal.toString(), "1");
  assert.ok(E.globalMult(s, 1000).gte(before.mul(2)));
});

test("Decrees spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const base = E.decreeCost(s, 0);
  s.decrees[0] = 2;
  const later = E.decreeCost(s, 0);
  assert.ok(later.aether.div(base.aether).sub(D(C.DECREE_AETHER_COST_MULT).pow(2)).abs().lt(EPS));
  assert.ok(later.zeniths.div(base.zeniths).sub(D(C.DECREE_ZENITH_COST_MULT).pow(2)).abs().lt(EPS));

  s.decrees[0] = 0;
  s.aether = base.aether;
  s.zeniths = base.zeniths.sub(1);
  assert.equal(E.buyDecree(s, 0).ok, false);
  assert.equal(s.aether.toString(), base.aether.toString());
  s.zeniths = base.zeniths;
  assert.ok(E.buyDecree(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.zeniths.toString(), "0");
  assert.equal(s.decrees[0], 1);
});

test("every Decree returns to Aether through a production or reset path", () => {
  const index = Object.fromEntries(C.ZENITH_DECREES.map((d, i) => [d.id, i]));

  const a = fresh();
  a.gens[0] = 10;
  const aps = E.aetherPS(a, 1000);
  a.decrees[index.aether] = 1;
  assert.ok(E.aetherPS(a, 1000).gt(aps));

  const f = fresh();
  f.gens[5] = 3;
  const fps = E.fluxPS(f);
  f.decrees[index.flux] = 1;
  assert.ok(E.fluxPS(f).gt(fps));

  const r = fresh();
  r.resGens[0] = 5;
  const rps = E.resonancePS(r);
  r.decrees[index.resonance] = 1;
  assert.ok(E.resonancePS(r).gt(rps));

  const c = fresh();
  c.gens[0] = 10;
  const cg = E.condenseGain(c, 1000);
  c.decrees[index.condense] = 1;
  assert.ok(E.condenseGain(c, 1000).gt(cg));

  const p = fresh();
  p.asc = 3;
  p.runAether = E.ascensionReq(p);
  const pg = E.ascensionGain(p);
  p.decrees[index.prestige] = 1;
  assert.ok(E.ascensionGain(p).gt(pg));

  const l = fresh();
  l.apotheosis = 1;
  l.aeonTotal = E.apotheosisReq(l);
  const lg = E.apotheosisGain(l);
  l.decrees[index.luminary] = 1;
  assert.ok(E.apotheosisGain(l).gt(lg));
});

test("Decree costs outgrow effects and invalid indices fail safely", () => {
  for (const decree of C.ZENITH_DECREES) {
    assert.ok(C.DECREE_AETHER_COST_MULT > decree.power);
    assert.ok(C.DECREE_ZENITH_COST_MULT > decree.power);
    assert.ok(decree.power > 1);
  }
  const s = fresh();
  assert.throws(() => E.decreeCost(s, -1), RangeError);
  assert.throws(() => E.decreeCost(s, C.ZENITH_DECREES.length), RangeError);
  assert.throws(() => E.buyDecree(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Decree stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.zeniths = D("1e1000");
  s.zenithTotal = s.zeniths;
  let levels = 0;
  for (let pass = 0; pass < 1000; pass++) {
    let bought = false;
    for (let i = 0; i < C.ZENITH_DECREES.length; i++) {
      if (E.buyDecree(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0);
  assert.ok(levels < 1000, `expected stagnation, bought ${levels} levels`);
  assert.ok(s.aether.gte(0) && s.zeniths.gte(0));
});

test("the Zenith Relay is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.luminaryTotal = E.zenithReq(s);
  s.aeonTotal = E.apotheosisReq(s);
  s.novaTotal = E.confluenceReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  s.relays[E.relayIndex("zenith")] = 1;
  s.relays[E.relayIndex("apotheosis")] = 1;
  s.relays[E.relayIndex("confluence")] = 1;
  assert.equal(E.runAutomation(s, 5000), 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  assert.equal(E.runAutomation(s, 5000), 1);
  assert.equal(s.zenith, 1);
  assert.equal(s.apotheosis, 0);
  assert.equal(s.confluence, 0);
  assert.equal(s.luminaryTotal.toString(), "0");
});

test("a missing Zenith Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.luminaryTotal = E.zenithReq(s);
  s.aeonTotal = E.apotheosisReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS + 1;
  s.relays[E.relayIndex("apotheosis")] = 1;
  assert.equal(E.runAutomation(s, 5000), 0);
  assert.equal(s.zenith, 0);
  assert.equal(s.apotheosis, 0);
});

test("v9 saves insert Zenith without shifting legacy relay ownership", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 9;
  delete old.zeniths;
  delete old.zenithTotal;
  delete old.zenith;
  delete old.decrees;
  old.relays = new Array(15).fill(0);
  old.relays[0] = 1;
  old.relays[12] = 1; // Apotheosis
  old.relays[13] = 1; // Confluence
  old.relays[14] = 1; // Realization
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(back.relays[E.relayIndex("zenith")], 0);
  assert.equal(back.relays[E.relayIndex("apotheosis")], 1);
  assert.equal(back.relays[E.relayIndex("confluence")], 1);
  assert.equal(back.relays[E.relayIndex("realize")], 1);
  assert.deepEqual(back.decrees, new Array(C.ZENITH_DECREES.length).fill(0));
});

test("Zenith fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.zeniths = D(42);
  s.zenithTotal = D(9000);
  s.zenith = 3;
  s.decrees = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.zeniths.toString(), "42");
  assert.equal(back.zenithTotal.toString(), "9000");
  assert.equal(back.zenith, 3);
  assert.deepEqual(back.decrees, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.zeniths = "-5";
  o.zenithTotal = "3";
  o.zenith = -2;
  o.decrees = [-1, 1.5, "bad", Infinity, 9e99, 0];
  const clean = deserialize(JSON.stringify(o));
  assert.ok(clean);
  assert.equal(clean.zeniths.toString(), "0");
  assert.equal(clean.zenithTotal.toString(), "3");
  assert.equal(clean.zenith, 0);
  assert.deepEqual(clean.decrees, [0, 1, 0, 0, 1e9, 0]);
});

test("counter and nested-number hardening prevents wraparound and NaN", () => {
  const s = fresh();
  s.condenses = Number.MAX_SAFE_INTEGER;
  s.flux = D("1e100");
  assert.equal(E.condense(s, 1000).ok, false);
  s.clicks = Number.MAX_SAFE_INTEGER;
  E.click(s, 1000);
  assert.equal(s.clicks, Number.MAX_SAFE_INTEGER);
  s.playSeconds = Number.MAX_SAFE_INTEGER;
  s.runSeconds = Number.MAX_SAFE_INTEGER;
  E.tick(s, 30, 1000);
  assert.equal(s.playSeconds, Number.MAX_SAFE_INTEGER);
  assert.equal(s.runSeconds, Number.MAX_SAFE_INTEGER);
  assert.equal(new Decimal(NaN, D(1)).toString(), "0");

  let nested = { m: 1, e: 0 };
  for (let i = 0; i < 140; i++) nested = { m: 1, e: nested };
  assert.equal(Decimal.fromJSON(nested).toString(), "0");
});

test("a corrupt save cannot hold spendable aether above its lifetime record", () => {
  const o = JSON.parse(serialize(fresh()));
  o.aether = D("1e100").toJSON();
  o.runAether = D("1e90").toJSON();
  o.lifeAether = D("1e80").toJSON();
  const clean = deserialize(JSON.stringify(o));
  assert.equal(clean.aether.toString(), "1.000e80");
  assert.equal(clean.runAether.toString(), "1.000e80");
});

test("fractional ticks preserve run age and play time", () => {
  const s = fresh();
  E.tick(s, 0.25, 1000);
  E.tick(s, 0.25, 1250);
  assert.equal(s.runSeconds, 0.5);
  assert.equal(s.playSeconds, 0.5);
  E.tick(s, 1, 1500);
  assert.equal(s.runSeconds, 1.5);
  assert.equal(s.playSeconds, 1.5);
});
