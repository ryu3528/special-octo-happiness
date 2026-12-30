import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

test("Infinitude keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 12);
  assert.ok(C.INFINITUDE_REQ_MULT >= 1e30);
  assert.ok(C.INFINITUDE_REQ_MULT > C.ETERNITY_REQ_MULT);
  assert.ok(Math.abs(C.INFINITUDE_GAIN_EXP * C.INFINITUDE_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("infinitude") < E.relayIndex("eternity"));
  assert.equal(C.RELAYS[E.relayIndex("infinitude")].currency, "infinitudes");
});

test("Infinitude uses lifetime Eternities, not banked Eternities", () => {
  const s = fresh();
  const first = E.infinitudeReq(s);
  assert.equal(first.toString(), D(C.INFINITUDE_REQ_ETERNITY_BASE).toString());
  s.infinitudes = D("1e1000");
  assert.equal(E.canInfinitude(s), false);
  s.eternities = D("1e1000");
  assert.equal(E.canInfinitude(s), false, "banked Eternities cannot bypass the lifetime gate");
  s.eternityTotal = first;
  assert.equal(E.canInfinitude(s), true);
  s.infinitude = 1;
  assert.ok(E.infinitudeReq(s).div(first).sub(D(C.INFINITUDE_REQ_MULT)).abs().lt(EPS));
});

test("Infinitude gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.infinitudeGain(s);
  s.eternityTotal = E.infinitudeReq(s).mul("1e10000");
  assert.equal(E.infinitudeGain(s).toString(), exact.toString());
  s.infinitude = 1;
  assert.ok(E.infinitudeGain(s).gt(D(1)));
});

test("Infinitude wipes every lower layer but preserves its investments", () => {
  const s = fresh();
  s.infinitude = 4;
  s.eternityTotal = E.infinitudeReq(s);
  s.eternities = D(17);
  s.infinitudes = D(11);
  s.infinitudeTotal = D(13);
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
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.infinitudeGain(s);

  const result = E.infinitude(s);
  assert.ok(result.ok);
  assert.equal(s.infinitude, 5);
  assert.equal(s.infinitudes.toString(), D(11).add(gain).toString());
  assert.equal(s.infinitudeTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  assert.equal(s.asc + s.sing + s.trans + s.conv + s.unbind + s.realize + s.confluence + s.apotheosis + s.zenith + s.eternity, 0);
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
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

test("a failed Infinitude leaves the state untouched", () => {
  const s = fresh();
  s.eternityTotal = E.infinitudeReq(s).div(10);
  s.infinitudes = D(12);
  const before = serialize(s);
  assert.equal(E.infinitude(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Infinitudes multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.infinitudeTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.INFINITUDE_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  s.infinitudes = D(1000);
  const cost = E.tenetCost(s, 0);
  s.aether = cost.aether;
  s.infinitudes = cost.infinitudes;
  assert.ok(E.buyTenet(s, 0).ok);
  assert.equal(s.infinitudeTotal.toString(), D(1000).toString());
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Tenets and lifetime Infinitudes never weaken production");
});

test("Tenets spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.tenetCost(s, 0);
  s.aether = cost.aether;
  s.infinitudes = cost.infinitudes.sub(1);
  const before = serialize(s);
  assert.equal(E.buyTenet(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.infinitudes = cost.infinitudes;
  assert.ok(E.buyTenet(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.infinitudes.toString(), "0");
  assert.equal(s.tenets[0], 1);
  const next = E.tenetCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.TENET_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.infinitudes.div(cost.infinitudes).sub(D(C.TENET_INFINITUDE_COST_MULT)).abs().lt(EPS));
});

test("every Tenet returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.eternity = 1;
  const ids = C.INFINITUDE_TENETS.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (let i = 0; i < C.INFINITUDE_TENETS.length; i++) {
    const tenet = C.INFINITUDE_TENETS[i];
    const before = {
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      eternity: E.eternityGain(s).toString(),
    };
    s.tenets[i] += 1;
    const after = {
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      eternity: E.eternityGain(s).toString(),
    };
    s.tenets[i] -= 1;
    switch (tenet.id) {
      case "aether":
        assert.ok(D(after.aether).gt(D(before.aether)));
        break;
      case "flux":
        assert.ok(D(after.flux).gt(D(before.flux)));
        break;
      case "resonance":
        assert.ok(D(after.res).gt(D(before.res)));
        break;
      case "condense":
        assert.ok(D(after.cond).gt(D(before.cond)));
        break;
      case "prestige":
        assert.ok(D(after.asc).gt(D(before.asc)));
        break;
      case "eternity":
        assert.ok(D(after.eternity).gt(D(before.eternity)));
        break;
      default:
        throw new Error(`unknown Tenet ${tenet.id}`);
    }
  }
});

test("Tenet recurrence strengthens every reset reward", () => {
  const s = fresh();
  for (const field of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude"]) {
    s[field] = 1;
  }
  const gains = [
    E.ascensionGain, E.singularityGain, E.transcendenceGain, E.convergenceGain,
    E.unbindingGain, E.realizationGain, E.confluenceGain, E.apotheosisGain,
    E.zenithGain, E.eternityGain, E.infinitudeGain,
  ];
  const before = gains.map((gain) => gain(s));
  const index = C.INFINITUDE_TENETS.findIndex((t) => t.id === "prestige");
  s.tenets[index] = 3;
  gains.forEach((gain, i) => assert.ok(gain(s).gt(before[i]), `reset reward ${i} must increase`));
});

test("Tenet costs outgrow effects and invalid indices fail safely", () => {
  assert.ok(C.TENET_AETHER_COST_MULT > 1e30);
  assert.ok(C.TENET_INFINITUDE_COST_MULT > 1e12);
  for (const tenet of C.INFINITUDE_TENETS) {
    assert.ok(tenet.power > 1 && tenet.power <= 2);
    assert.ok(tenet.baseAether > 0 && tenet.baseInfinitudes > 0);
  }
  const s = fresh();
  assert.throws(() => E.tenetCost(s, -1), RangeError);
  assert.throws(() => E.tenetCost(s, C.INFINITUDE_TENETS.length), RangeError);
  assert.throws(() => E.buyTenet(s, 1.5), RangeError);
});

test("deep shop prices never overflow before Decimal parsing", () => {
  for (const [rows, cost] of [
    [C.ETERNITY_DOCTRINES, E.doctrineCost],
    [C.INFINITUDE_TENETS, E.tenetCost],
  ]) {
    rows.forEach((row, i) => {
      const expected = D(row.baseAether).toString();
      const actual = cost(fresh(), i).aether.toString();
      assert.equal(actual, expected, `${row.id} price must retain its intended exponent`);
      assert.notEqual(actual, "9.999e1000000000000000", "Infinity must not become the Decimal sentinel");
    });
  }
});

test("a finite paired budget buys only a bounded Tenet stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.infinitudes = D("1e1000");
  s.infinitudeTotal = s.infinitudes;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.INFINITUDE_TENETS.length; i++) {
      const cost = E.tenetCost(s, i);
      if (s.aether.lt(cost.aether) || s.infinitudes.lt(cost.infinitudes)) continue;
      if (E.buyTenet(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Tenet levels`);
  assert.ok(s.aether.gte(0) && s.infinitudes.gte(0));
});

test("the Infinitude Relay is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("infinitude")] = 1;
  s.eternityTotal = E.infinitudeReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.infinitude, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.infinitude, 1, "the relay fires once the run has lived long enough");
});

test("a missing Infinitude Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("infinitude")] = 0;
  s.eternityTotal = E.infinitudeReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.infinitude, 0);
  assert.equal(s.eternity, 0);
  assert.equal(s.asc, 0, "no shallower relay may fire under a ready Infinitude");
  assert.equal(s.sing, 0);
  assert.equal(s.trans, 0);
  assert.equal(s.conv, 0);
});

test("Infinitude automation preserves the run-age floor after deep resets", () => {
  const s = fresh();
  s.relays.fill(1);
  s.eternityTotal = E.infinitudeReq(s);
  s.runSeconds = 30;
  E.runAutomation(s, 1000);
  assert.equal(s.infinitude, 0);
});

/** The relay layout a v11 save actually shipped with (seventeen slots). */
const V11_ORDER = [
  "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
  "ascend", "singularity", "transcend", "converge", "unbind",
  "eternity", "zenith", "apotheosis", "confluence", "realize",
];

test("v11 saves insert Infinitude without shifting legacy relay ownership", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 11;
  delete old.infinitudes;
  delete old.infinitudeTotal;
  delete old.infinitude;
  delete old.tenets;
  old.eternities = "7";
  old.eternityTotal = "9";
  old.doctrines[0] = 2;
  old.relays = V11_ORDER.map(() => 0);
  for (const id of ["prime", "eternity", "zenith", "realize"]) {
    old.relays[V11_ORDER.indexOf(id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "infinitude"), false, "the new slot starts empty");
  for (const id of ["prime", "eternity", "zenith", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.infinitudes.toString(), "0");
  assert.equal(back.infinitudeTotal.toString(), "0");
  assert.equal(back.infinitude, 0);
  assert.deepEqual(back.tenets, new Array(C.INFINITUDE_TENETS.length).fill(0));
  assert.equal(back.eternities.toString(), "7");
  assert.equal(back.eternityTotal.toString(), "9");
  assert.equal(back.doctrines[0], 2);
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.conduits.length, C.GEN_COUNT);
});

test("Infinitude fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.infinitudes = D("1.5e4000");
  s.infinitudeTotal = D("2.5e4000");
  s.infinitude = 3;
  s.tenets = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.infinitudes.toString(), D("1.5e4000").toString());
  assert.equal(back.infinitudeTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.infinitude, 3);
  assert.deepEqual(back.tenets, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.infinitudes = { m: NaN, e: 0 };
  o.infinitudeTotal = { m: -5, e: 3 };
  o.infinitude = -9;
  o.tenets = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.infinitudes.toString(), "0");
  assert.equal(fixed.infinitudeTotal.toString(), "0");
  assert.equal(fixed.infinitude, 0);
  assert.deepEqual(fixed.tenets, [0, 0, 0, 1e9, 4, 5]);
});

test("the deepest generator tiers extend the ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 18);
  assert.equal(C.GENERATORS[16].id, "ouroboros");
  assert.equal(C.GENERATORS[17].id, "boundless");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `${C.GENERATORS[i].id} must be worse value than ${C.GENERATORS[i - 1].id}`);
  }
  assert.ok(C.GENERATORS[16].flux > 0 && C.GENERATORS[17].flux > 0);
});

test("the deepest tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  s.gens[16] = 2;
  s.gens[17] = 1;
  assert.ok(E.baseAetherPS(s).gt(0));
  assert.ok(E.fluxPS(s).gt(0));
  s.aether = D("1e60");
  assert.ok(E.buyUpg(s, 17).ok);
  assert.ok(E.buyConduit(s, 16).ok);
  assert.equal(s.conduits[16], 1);
  assert.ok(E.buyGen(s, 17, 1).ok);
  assert.equal(s.gens[17], 2);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.infinitudes.toString(), "0");
  assert.equal(s.infinitudeTotal.toString(), "0");
  assert.equal(s.infinitude, 0);
  assert.deepEqual(s.tenets, new Array(C.INFINITUDE_TENETS.length).fill(0));
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
  assert.equal(s.relays.length, C.RELAYS.length);
});
