import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- Paragon layer ---------------------------------------------------------

test("Paragon keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 13);
  assert.ok(C.PARAGON_REQ_MULT > C.INFINITUDE_REQ_MULT, "the new layer must scale more sharply");
  assert.ok(Math.abs(C.PARAGON_GAIN_EXP * C.PARAGON_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize", "historical Realization Relay remains the final legacy slot");
  assert.ok(E.relayIndex("paragon") < E.relayIndex("infinitude"), "Paragon is the deepest relay");
  assert.equal(C.RELAYS[E.relayIndex("paragon")].currency, "paragons");
});

test("Paragon uses the lifetime Infinitude record, not banked Infinitudes", () => {
  const s = fresh();
  const first = E.paragonReq(s);
  assert.equal(first.toString(), D(C.PARAGON_REQ_INFINITUDE_BASE).toString());
  s.infinitudes = D("1e1000");
  assert.equal(E.canParagon(s), false, "banked Infinitudes cannot bypass the gate");
  s.infinitudeTotal = first;
  assert.equal(E.canParagon(s), true);
  s.paragon = 1;
  assert.ok(E.paragonReq(s).div(first).sub(D(C.PARAGON_REQ_MULT)).abs().lt(EPS));
});

test("Paragon gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.paragonGain(s);
  s.infinitudeTotal = E.paragonReq(s).mul("1e10000");
  assert.equal(E.paragonGain(s).toString(), exact.toString());
  s.paragon = 1;
  assert.ok(E.paragonGain(s).gt(D(1)));
});

test("Paragon wipes every lower layer, keeps its investments and the relay ladder", () => {
  const s = fresh();
  s.paragon = 3;
  s.infinitudeTotal = E.paragonReq(s);
  s.infinitudes = D(21);
  s.paragons = D(11);
  s.paragonTotal = D(13);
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
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.paragonGain(s);

  const result = E.paragon(s);
  assert.ok(result.ok);
  assert.equal(s.paragon, 4);
  assert.equal(s.paragons.toString(), D(11).add(gain).toString());
  assert.equal(s.paragonTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal", "infinitudes", "infinitudeTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  for (const f of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude"]) {
    assert.equal(s[f], 0, `${f} counter must reset`);
  }
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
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

test("a failed Paragon leaves the state untouched", () => {
  const s = fresh();
  s.infinitudeTotal = E.paragonReq(s).div(10);
  s.paragons = D(12);
  const before = serialize(s);
  assert.equal(E.paragon(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Paragons multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.paragonTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.PARAGON_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  s.paragons = D(1000);
  const cost = E.sigilCost(s, 0);
  s.aether = cost.aether;
  s.paragons = cost.paragons;
  assert.ok(E.buySigil(s, 0).ok);
  assert.equal(s.paragonTotal.toString(), "1000");
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Sigils and lifetime Paragons never weaken production");
});

test("Paragon automation is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("paragon")] = 1;
  s.infinitudeTotal = E.paragonReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.paragon, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.paragon, 1);
});

test("a missing Paragon Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("paragon")] = 0;
  s.infinitudeTotal = E.paragonReq(s);
  s.eternityTotal = E.infinitudeReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.paragon, 0);
  assert.equal(s.infinitude, 0, "no shallower relay may fire under a ready Paragon");
  assert.equal(s.asc, 0);
});

// ---- Sigil shop ------------------------------------------------------------

test("Sigil prices are decimal-safe and rise above every earlier shop", () => {
  for (const [i, row] of C.PARAGON_SIGILS.entries()) {
    const actual = E.sigilCost(fresh(), i).aether.toString();
    assert.equal(actual, D(row.baseAether).toString(), `${row.id} keeps its intended exponent`);
    assert.notEqual(actual, "9.999e1000000000000000");
    assert.ok(D(row.baseAether).gt(D(C.INFINITUDE_TENETS[C.INFINITUDE_TENETS.length - 1].baseAether)));
  }
});

test("Sigils spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.sigilCost(s, 0);
  s.aether = cost.aether;
  s.paragons = cost.paragons.sub(1);
  const before = serialize(s);
  assert.equal(E.buySigil(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.paragons = cost.paragons;
  assert.ok(E.buySigil(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.paragons.toString(), "0");
  assert.equal(s.sigils[0], 1);
  const next = E.sigilCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.SIGIL_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.paragons.div(cost.paragons).sub(D(C.SIGIL_PARAGON_COST_MULT)).abs().lt(EPS));
});

test("every Sigil returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.infinitude = 1;
  for (let i = 0; i < C.PARAGON_SIGILS.length; i++) {
    const sigil = C.PARAGON_SIGILS[i];
    const read = () => ({
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      inf: E.infinitudeGain(s).toString(),
      paragon: E.paragonGain(s).toString(),
    });
    const before = read();
    s.sigils[i] += 1;
    const after = read();
    s.sigils[i] -= 1;
    const pairs = {
      aether: ["aether"],
      flux: ["flux"],
      resonance: ["res"],
      condense: ["cond"],
      prestige: ["asc", "paragon"],
      infinitude: ["inf"],
    };
    const keys = pairs[sigil.id];
    assert.ok(keys, `unknown sigil ${sigil.id}`);
    assert.ok(
      keys.some((k) => D(after[k]).gt(D(before[k]))),
      `${sigil.id} must raise at least one of ${keys.join(", ")}`,
    );
  }
});

test("Sigils cost more than their effect across the whole shop", () => {
  assert.ok(C.SIGIL_AETHER_COST_MULT > 1e40);
  assert.ok(C.SIGIL_PARAGON_COST_MULT > 1e30);
  for (const sigil of C.PARAGON_SIGILS) {
    assert.ok(sigil.power > 1 && sigil.power <= 2);
  }
  const s = fresh();
  assert.throws(() => E.sigilCost(s, -1), RangeError);
  assert.throws(() => E.sigilCost(s, C.PARAGON_SIGILS.length), RangeError);
  assert.throws(() => E.buySigil(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Sigil stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.paragons = D("1e1000");
  s.paragonTotal = s.paragons;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.PARAGON_SIGILS.length; i++) {
      const cost = E.sigilCost(s, i);
      if (s.aether.lt(cost.aether) || s.paragons.lt(cost.paragons)) continue;
      if (E.buySigil(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Sigil levels`);
  assert.ok(s.aether.gte(0) && s.paragons.gte(0));
});

test("Sigil of Infinity feeds the Infinitude reward and Recurrence feeds every reset", () => {
  const s = fresh();
  s.infinitude = 1;
  s.eternityTotal = E.infinitudeReq(s);
  const base = E.infinitudeGain(s);
  s.sigils[C.PARAGON_SIGILS.findIndex((x) => x.id === "infinitude")] = 3;
  assert.ok(E.infinitudeGain(s).gt(base));
  const asc = E.ascensionGain(s);
  s.sigils[C.PARAGON_SIGILS.findIndex((x) => x.id === "prestige")] = 3;
  assert.ok(E.ascensionGain(s).gt(asc));
});

// ---- Save integrity --------------------------------------------------------

test("v12 saves migrate forward, insert the Paragon slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 12;
  delete old.paragons;
  delete old.paragonTotal;
  delete old.paragon;
  delete old.sigils;
  old.infinitudes = "7";
  old.infinitudeTotal = "9";
  old.infinitude = 2;
  old.tenets[0] = 3;
  const legacyOrder = historicalRelays(12);
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "infinitude", "eternity", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "paragon"), false, "the new slot starts empty");
  for (const id of ["prime", "infinitude", "eternity", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.infinitudes.toString(), "7");
  assert.equal(back.infinitudeTotal.toString(), "9");
  assert.equal(back.infinitude, 2);
  assert.equal(back.tenets[0], 3);
  assert.equal(back.paragons.toString(), "0");
  assert.equal(back.paragonTotal.toString(), "0");
  assert.equal(back.paragon, 0);
  assert.deepEqual(back.sigils, new Array(C.PARAGON_SIGILS.length).fill(0));
});

test("a v13 save with the new relay slot is not remapped again", () => {
  const s = fresh();
  s.relays[E.relayIndex("paragon")] = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.relayOwned(back, "paragon"), true);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("Paragon fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.paragons = D("1.5e4000");
  s.paragonTotal = D("2.5e4000");
  s.paragon = 3;
  s.sigils = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.paragons.toString(), D("1.5e4000").toString());
  assert.equal(back.paragonTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.paragon, 3);
  assert.deepEqual(back.sigils, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.paragons = { m: NaN, e: 0 };
  o.paragonTotal = { m: -5, e: 3 };
  o.paragon = -9;
  o.sigils = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.paragons.toString(), "0");
  assert.equal(fixed.paragonTotal.toString(), "0");
  assert.equal(fixed.paragon, 0);
  assert.deepEqual(fixed.sigils, [0, 0, 0, 1e9, 4, 5]);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.paragons.toString(), "0");
  assert.equal(s.paragonTotal.toString(), "0");
  assert.equal(s.paragon, 0);
  assert.deepEqual(s.sigils, new Array(C.PARAGON_SIGILS.length).fill(0));
  assert.equal(s.relays.length, C.RELAYS.length);
});
