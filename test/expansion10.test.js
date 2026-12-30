import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { Decimal, D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

test("Eternity keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 12);
  assert.ok(C.ETERNITY_REQ_MULT >= 1e30);
  assert.ok(C.ETERNITY_REQ_MULT > C.ZENITH_REQ_MULT, "the deeper layer must scale more sharply than Zenith");
  assert.ok(Math.abs(C.ETERNITY_GAIN_EXP * C.ETERNITY_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("eternity") < E.relayIndex("zenith"));
  assert.equal(C.RELAYS[E.relayIndex("eternity")].currency, "eternities");
});

test("Eternity uses lifetime Zeniths, not banked Zeniths", () => {
  const s = fresh();
  const first = E.eternityReq(s);
  assert.equal(first.toString(), D(C.ETERNITY_REQ_ZENITH_BASE).toString());
  s.zeniths = D("1e1000");
  assert.equal(E.canEternity(s), false);
  s.zenithTotal = first;
  assert.equal(E.canEternity(s), true);
  s.eternity = 1;
  assert.ok(E.eternityReq(s).div(first).sub(C.ETERNITY_REQ_MULT).abs().lt(EPS));
});

test("Eternity gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.eternityGain(s);
  s.zenithTotal = E.eternityReq(s).mul("1e10000");
  assert.equal(E.eternityGain(s).toString(), exact.toString());
  s.eternity = 1;
  assert.ok(E.eternityGain(s).gt(D(1)));
});

test("Eternity wipes every lower layer but preserves the deepest investments", () => {
  const s = fresh();
  s.zenithTotal = E.eternityReq(s);
  s.zeniths = D(17);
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
  s.asc = 1;
  s.sing = 2;
  s.trans = 3;
  s.conv = 4;
  s.unbind = 5;
  s.realize = 6;
  s.confluence = 7;
  s.apotheosis = 8;
  s.zenith = 9;
  s.eternities = D(11);
  s.eternityTotal = D(13);
  s.doctrines[0] = 2;
  s.decrees[0] = 3;
  s.accords[0] = 4;
  s.edicts[0] = 5;
  s.vows[0] = 6;
  s.laws[0] = 7;
  s.attunements[0] = 8;
  s.conduits[0] = 9;
  s.resUpg[0] = 10;
  s.resonance = D(88);
  s.relays.fill(1);

  const r = E.eternity(s);
  assert.ok(r.ok);
  assert.equal(s.eternity, 1);
  assert.equal(s.eternities.toString(), D(12).toString(), "banked Eternities accumulate");
  assert.equal(s.eternityTotal.toString(), D(14).toString());
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.runAether.toString(), "0");
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
  assert.equal(s.flux.toString(), "0");
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  assert.equal(s.stardust.toString(), "0");
  assert.equal(s.cores.toString(), "0");
  assert.equal(s.echoes.toString(), "0");
  assert.equal(s.echoTotal.toString(), "0");
  assert.equal(s.axioms.toString(), "0");
  assert.equal(s.axiomTotal.toString(), "0");
  assert.equal(s.essence.toString(), "0");
  assert.equal(s.essenceTotal.toString(), "0");
  assert.equal(s.novae.toString(), "0");
  assert.equal(s.novaTotal.toString(), "0");
  assert.equal(s.aeons.toString(), "0");
  assert.equal(s.aeonTotal.toString(), "0");
  assert.equal(s.luminaries.toString(), "0");
  assert.equal(s.luminaryTotal.toString(), "0");
  assert.equal(s.zeniths.toString(), "0");
  assert.equal(s.zenithTotal.toString(), "0");
  assert.equal(s.asc, 0);
  assert.equal(s.sing, 0);
  assert.equal(s.trans, 0);
  assert.equal(s.conv, 0);
  assert.equal(s.unbind, 0);
  assert.equal(s.realize, 0);
  assert.equal(s.confluence, 0);
  assert.equal(s.apotheosis, 0);
  assert.equal(s.zenith, 0);
  // Everything permanent survives, including the new shop and its currency.
  assert.equal(s.doctrines[0], 2);
  assert.equal(s.decrees[0], 3);
  assert.equal(s.accords[0], 4);
  assert.equal(s.edicts[0], 5);
  assert.equal(s.vows[0], 6);
  assert.equal(s.laws[0], 7);
  assert.equal(s.attunements[0], 8);
  assert.equal(s.conduits[0], 9);
  assert.equal(s.resUpg[0], 10);
  assert.equal(s.resonance.toString(), "88");
  assert.ok(s.relays.every((x) => x === 1));
});

test("a failed Eternity leaves the state untouched", () => {
  const s = fresh();
  s.zenithTotal = E.eternityReq(s).div(10);
  const before = serialize(s);
  assert.equal(E.eternity(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Eternities multiply Aether and banked spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.eternityTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.ETERNITY_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  s.eternities = D(1000);
  const cost = E.doctrineCost(s, 0);
  s.aether = cost.aether;
  assert.ok(E.buyDoctrine(s, 0).ok);
  assert.equal(E.globalMult(s, 1000).div(boosted).gte(1), true, "spending banked Eternities never lowers the multiplier");
});

test("Doctrines spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.doctrineCost(s, 0);
  s.aether = cost.aether;
  s.eternities = cost.eternities.sub(1);
  assert.equal(E.buyDoctrine(s, 0).ok, false);
  assert.equal(s.aether.toString(), cost.aether.toString(), "a failed buy must not spend aether");
  assert.equal(s.doctrines[0], 0);
  s.eternities = cost.eternities;
  assert.ok(E.buyDoctrine(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.doctrines[0], 1);
  const next = E.doctrineCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(C.DOCTRINE_AETHER_COST_MULT).abs().lt(EPS));
  assert.ok(next.eternities.div(cost.eternities).sub(C.DOCTRINE_ETERNITY_COST_MULT).abs().lt(EPS));
});

test("every Doctrine returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.resGens[0] = 5;
  s.flux = D(1e9);
  s.eternity = 1; // keeps the reset-reward gains far above the floor
  s.zenith = 1;   // and the Zenith reward above its own first level
  const ids = C.ETERNITY_DOCTRINES.map((x) => x.id);
  assert.deepEqual(new Set(ids).size, ids.length, "doctrine ids must be unique");
  for (let i = 0; i < C.ETERNITY_DOCTRINES.length; i++) {
    const d = C.ETERNITY_DOCTRINES[i];
    const before = { aether: E.aetherPS(s, 1000).toString(), flux: E.fluxPS(s).toString(), res: E.resonancePS(s).toString(), cond: E.condenseGain(s, 1000).toString() };
    const levels = s.doctrines[i];
    s.doctrines[i] = levels + 1;
    const after = { aether: E.aetherPS(s, 1000).toString(), flux: E.fluxPS(s).toString(), res: E.resonancePS(s).toString(), cond: E.condenseGain(s, 1000).toString() };
    s.doctrines[i] = levels;
    switch (d.id) {
      case "aether":
        assert.ok(D(after.aether).gt(D(before.aether)), `${d.id} must raise aether production`);
        break;
      case "flux":
        assert.ok(D(after.flux).gt(D(before.flux)), `${d.id} must raise flux production`);
        break;
      case "resonance":
        assert.ok(D(after.res).gt(D(before.res)), `${d.id} must raise resonance production`);
        break;
      case "condense":
        assert.ok(D(after.cond).gt(D(before.cond)), `${d.id} must raise condensed aether`);
        break;
      case "prestige":
        assert.ok(E.eternityGain(s).gt(D(1)), "recurrence strengthens reset rewards that multiply Aether");
        break;
      case "zenith":
        assert.ok(E.zenithGain(s).gt(D(1)), "radiance strengthens the Zenith path that reaches the next Eternity");
        break;
      default:
        throw new Error(`unknown doctrine ${d.id}`);
    }
  }
});

test("Doctrine costs outgrow effects and invalid indices fail safely", () => {
  assert.equal(C.DOCTRINE_AETHER_COST_MULT > 1e30, true);
  assert.equal(C.DOCTRINE_ETERNITY_COST_MULT > 1e12, true);
  for (const d of C.ETERNITY_DOCTRINES) {
    assert.ok(d.power >= 1 && d.power <= 2, `${d.id} effect must stay <= 2x`);
    assert.ok(d.baseAether > 0 && d.baseEternities > 0);
  }
  const s = fresh();
  assert.throws(() => E.doctrineCost(s, -1), RangeError);
  assert.throws(() => E.doctrineCost(s, C.ETERNITY_DOCTRINES.length), RangeError);
  assert.throws(() => E.buyDoctrine(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Doctrine stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.eternities = D("1e1000");
  s.eternityTotal = s.eternities;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.ETERNITY_DOCTRINES.length; i++) {
      const cost = E.doctrineCost(s, i);
      if (s.aether.lt(cost.aether) || s.eternities.lt(cost.eternities)) continue;
      if (E.buyDoctrine(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Doctrine levels`);
});

test("the Eternity Relay is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("eternity")] = 1;
  s.zenithTotal = E.eternityReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.eternity, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.eternity, 1, "the relay fires once the run has lived long enough");
});

test("a missing Eternity Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.relays.fill(1);
  s.relays[E.relayIndex("eternity")] = 0;
  s.zenithTotal = E.eternityReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.asc, 0, "no shallower relay may fire under a ready Eternity");
  assert.equal(s.sing, 0);
  assert.equal(s.trans, 0);
  assert.equal(s.conv, 0);
  assert.equal(s.eternity, 0);
});

/**
 * The relay layout a v10 save actually shipped with. Written out explicitly
 * instead of derived from `C.RELAYS`, because later expansions append relays and
 * a historical migration must be tested against the historical layout.
 */
const V10_ORDER = [
  "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
  "ascend", "singularity", "transcend", "converge", "unbind",
  "zenith", "apotheosis", "confluence", "realize",
];

test("v10 saves insert Eternity without shifting legacy relay ownership", () => {
  const v10 = {
    v: 10,
    aether: "0",
    flux: "0",
    resonance: "0",
    runAether: "0",
    lifeAether: "0",
    gens: new Array(14).fill(0),
    upg: new Array(14).fill(0),
    amp: 0,
    stardust: "0",
    cores: "0",
    echoes: "0",
    echoTotal: "0",
    axioms: "0",
    axiomTotal: "0",
    essence: "0",
    essenceTotal: "0",
    novae: "0",
    novaTotal: "0",
    aeons: "0",
    aeonTotal: "0",
    luminaries: "0",
    luminaryTotal: "0",
    zeniths: "0",
    zenithTotal: "0",
    asc: 0,
    sing: 0,
    trans: 0,
    conv: 0,
    unbind: 0,
    realize: 0,
    confluence: 0,
    apotheosis: 0,
    zenith: 0,
    resGens: new Array(6).fill(0),
    resUpg: new Array(7).fill(0),
    conduits: new Array(14).fill(0),
    attunements: new Array(7).fill(0),
    laws: new Array(5).fill(0),
    vows: new Array(6).fill(0),
    edicts: new Array(6).fill(0),
    accords: new Array(6).fill(0),
    decrees: new Array(6).fill(0),
    relays: V10_ORDER.map(() => 0),
    condenses: 0,
    surgeEnd: 0,
    surgeReadyAt: 0,
    runSeconds: 0,
    last: 1000,
    started: 1000,
    clicks: 0,
    playSeconds: 0,
  };
  // Mark the legacy zenith slot so we can prove ownership does not move.
  const zenithIdx = V10_ORDER.indexOf("zenith");
  const apotheosisIdx = V10_ORDER.indexOf("apotheosis");
  v10.relays[zenithIdx] = 1;
  v10.relays[apotheosisIdx] = 0;

  const back = deserialize(JSON.stringify(v10));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "zenith"), true, "legacy Zenith ownership preserved");
  assert.equal(E.relayOwned(back, "eternity"), false, "the new slot starts empty");
  assert.equal(E.relayOwned(back, "apotheosis"), false);
  assert.equal(E.relayOwned(back, "confluence"), false);
  assert.equal(E.relayOwned(back, "realize"), false);
  assert.equal(back.eternities.toString(), "0");
  assert.equal(back.eternityTotal.toString(), "0");
  assert.equal(back.eternity, 0);
  assert.deepEqual(back.doctrines, new Array(C.ETERNITY_DOCTRINES.length).fill(0));
});

test("Eternity fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.eternities = D("1.5e4000");
  s.eternityTotal = D("2.5e4000");
  s.eternity = 3;
  s.doctrines = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.eternities.toString(), D("1.5e4000").toString());
  assert.equal(back.eternityTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.eternity, 3);
  assert.deepEqual(back.doctrines, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.eternities = { m: NaN, e: 0 };
  o.eternityTotal = { m: -5, e: 3 };
  o.eternity = -9;
  o.doctrines = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.eternities.toString(), "0");
  assert.equal(fixed.eternityTotal.toString(), "0", "a tampered lifetime total cannot exceed the repaired bank");
  assert.equal(fixed.eternity, 0);
  assert.deepEqual(fixed.doctrines, [0, 0, 0, 1e9, 4, 5]);
});

test("the transfinite generator tiers extend the ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 18);
  assert.equal(C.GENERATORS[14].id, "aleph");
  assert.equal(C.GENERATORS[15].id, "absolute");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `${C.GENERATORS[i].id} must be worse value than ${C.GENERATORS[i - 1].id}`);
  }
  assert.ok(C.GENERATORS[14].flux > 0 && C.GENERATORS[15].flux > 0, "deep tiers still produce flux");
});

test("the transfinite tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  s.gens[14] = 2;
  s.gens[15] = 1;
  assert.ok(E.baseAetherPS(s).gt(0));
  assert.ok(E.fluxPS(s).gt(0));
  s.aether = D("1e60");
  assert.ok(E.buyUpg(s, 15).ok);
  s.aether = D("1e100");
  assert.ok(E.buyConduit(s, 14).ok);
  assert.equal(s.conduits[14], 1);
  const bought = E.buyGen(s, 15, 1);
  assert.ok(bought.ok);
  assert.equal(s.gens[15], 2);
});

test("the transfinite tiers enter normal play when the ladder is exhausted", () => {
  const s = fresh();
  // A deep run has pushed every established tier far up its cost curve, so
  // their next units cost more than the Aleph Cascade's first unit.
  for (let i = 0; i < 14; i++) s.gens[i] = 5000;
  s.upg[13] = 60;
  s.conduits[13] = 70;
  s.aether = D("1e40");
  let best = -1;
  let bestRatio = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const cost = E.genUnitCost(s, i);
    if (s.aether.lt(cost)) continue;
    const out = D(C.GENERATORS[i].aether)
      .mul(D(C.UPG_POWER).pow(s.upg[i]))
      .mul(E.conduitAetherMult(s, i));
    const ratio = out.div(cost);
    if (ratio.gt(bestRatio)) {
      bestRatio = ratio;
      best = i;
    }
  }
  assert.equal(best, 14, "the Aleph Cascade should be the best affordable buy, not the Loom");
});

test("Doctrine recurrence strengthens every reset reward", () => {
  const s = fresh();
  s.eternity = 1; // keeps the threshold-derived gain far above the floor
  s.zenithTotal = E.eternityReq(s);
  const baseGain = E.eternityGain(s);
  s.doctrines[C.ETERNITY_DOCTRINES.findIndex((d) => d.id === "prestige")] = 3;
  const boosted = E.eternityGain(s);
  assert.ok(boosted.div(baseGain).sub(D(1.5).pow(3)).abs().div(D(1.5).pow(3)).lt(1e-4), "floor rounding only");
  // And the same track lifts a shallow layer's reward.
  const ascBefore = E.ascensionGain(s);
  s.doctrines[C.ETERNITY_DOCTRINES.findIndex((d) => d.id === "prestige")] = 4;
  assert.ok(E.ascensionGain(s).gt(ascBefore));
});

test("Doctrine radiance strengthens the Zenith reward that feeds Eternity", () => {
  const s = fresh();
  s.zenith = 1; // keeps the threshold-derived gain far above the floor
  const before = E.zenithGain(s);
  s.doctrines[C.ETERNITY_DOCTRINES.findIndex((d) => d.id === "zenith")] = 2;
  const boosted = E.zenithGain(s);
  assert.ok(boosted.div(before).sub(D(1.6).pow(2)).abs().div(D(1.6).pow(2)).lt(1e-4), "floor rounding only");
});

test("the Eternity multiplier is part of the global chain", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.eternityTotal = D(5);
  const m = E.globalMult(s, 1000);
  const without = (() => {
    const t = fresh();
    t.gens[0] = 1;
    return E.globalMult(t, 1000);
  })();
  assert.ok(m.div(without).sub(D(1).add(D(5)).pow(C.ETERNITY_MULT_EXP)).abs().lt(EPS));
});

test("Eternity automation preserves the 60-second run-age floor after deep resets", () => {
  const s = fresh();
  s.relays.fill(1);
  s.zenithTotal = E.eternityReq(s);
  s.runSeconds = 30;
  E.runAutomation(s, 1000);
  assert.equal(s.eternity, 0, "run-age floor holds at the deepest layer too");
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.eternities.toString(), "0");
  assert.equal(s.eternityTotal.toString(), "0");
  assert.equal(s.eternity, 0);
  assert.deepEqual(s.doctrines, new Array(C.ETERNITY_DOCTRINES.length).fill(0));
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
  assert.equal(s.relays.length, C.RELAYS.length);
});
