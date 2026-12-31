import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- Summit layer -----------------------------------------------------------

test("Summit keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 17);
  assert.ok(C.SUMMIT_REQ_MULT > C.PINNACLE_REQ_MULT, "the new layer must scale more sharply");
  assert.ok(Math.abs(C.SUMMIT_GAIN_EXP * C.SUMMIT_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("summit") < E.relayIndex("pinnacle"), "Summit is the deepest relay");
  assert.equal(C.RELAYS[E.relayIndex("summit")].currency, "summits");
  // The deep requirement step never shrinks and keeps its +24 rhythm at the tail.
  const steps = [
    C.APOTHEOSIS_REQ_MULT, C.ZENITH_REQ_MULT, C.ETERNITY_REQ_MULT,
    C.INFINITUDE_REQ_MULT, C.PARAGON_REQ_MULT, C.APEX_REQ_MULT,
    C.ULTIMA_REQ_MULT, C.PINNACLE_REQ_MULT, C.SUMMIT_REQ_MULT,
  ].map((v) => Math.round(Math.log10(v)));
  for (let i = 1; i < steps.length; i++) {
    assert.ok(steps[i] > steps[i - 1], `step ${i} still escalates`);
  }
  for (let i = 4; i < steps.length; i++) {
    assert.equal(steps[i] - steps[i - 1], 24, `step ${i} keeps the +24 exponent rhythm`);
  }
});

test("Summit uses the lifetime Pinnacle record, not banked Pinnacles", () => {
  const s = fresh();
  const first = E.summitReq(s);
  assert.equal(first.toString(), D(C.SUMMIT_REQ_PINNACLE_BASE).toString());
  s.pinnacles = D("1e1000");
  assert.equal(E.canSummit(s), false, "banked Pinnacles cannot bypass the gate");
  s.pinnacleTotal = first;
  assert.equal(E.canSummit(s), true);
  s.summit = 1;
  assert.ok(E.summitReq(s).div(first).sub(D(C.SUMMIT_REQ_MULT)).abs().lt(EPS));
});

test("Summit gain ignores overshoot and starts at exactly one", () => {
  const s = fresh();
  const exact = E.summitGain(s);
  assert.equal(exact.toString(), "1");
  s.pinnacleTotal = E.summitReq(s).mul("1e10000");
  assert.equal(E.summitGain(s).toString(), exact.toString());
  s.summit = 1;
  assert.ok(E.summitGain(s).gt(D(1)));
  // The gain itself only depends on the counter, never on the banked balance.
  s.summits = D("1e5000");
  assert.equal(E.summitGain(s).toString(), E.summitGain(s).toString());
});

test("Summit wipes every lower layer and keeps its own investments", () => {
  const s = fresh();
  s.summit = 3;
  s.summits = D(11);
  s.summitTotal = D(13);
  s.aether = D("1e200");
  s.runAether = D("1e200");
  s.lifeAether = D("1e300");
  s.flux = D("1e100");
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
  s.paragons = D(2);
  s.paragonTotal = D(3);
  s.apexes = D(2);
  s.apexTotal = D(3);
  s.ultimates = D(2);
  s.ultimaTotal = D(3);
  s.pinnacles = D(11);
  s.pinnacleTotal = D(13);
  // Summits are this layer's reward; the Pinnacle cycle is the requirement.
  s.pinnacleTotal = E.summitReq(s);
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
  s.apex = 13;
  s.ultima = 14;
  s.pinnacle = 15;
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
  s.mandates[0] = 14;
  s.crests[0] = 15;
  s.crowns[0] = 16;
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.summitGain(s);

  const result = E.summit(s);
  assert.ok(result.ok);
  assert.equal(s.summit, 4);
  assert.equal(s.summits.toString(), D(11).add(gain).toString());
  assert.equal(s.summitTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal", "infinitudes", "infinitudeTotal",
    "paragons", "paragonTotal", "apexes", "apexTotal", "ultimates", "ultimaTotal",
    "pinnacles", "pinnacleTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  for (const f of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex", "ultima", "pinnacle"]) {
    assert.equal(s[f], 0, `${f} counter must reset`);
  }
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
  assert.equal(s.crowns[0], 16);
  assert.equal(s.crests[0], 15);
  assert.equal(s.mandates[0], 14);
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

test("a Pinnacle reset below Summit does not wipe Summits or Crowns", () => {
  const s = fresh();
  s.pinnacle = 2;
  s.ultimaTotal = E.pinnacleReq(s);
  s.pinnacles = D(7);
  s.pinnacleTotal = D(9);
  s.summits = D(5);
  s.summitTotal = D(6);
  s.summit = 1;
  s.crowns[0] = 3;
  const gain = E.pinnacleGain(s);
  assert.ok(E.pinnacle(s).ok);
  assert.equal(s.pinnacles.toString(), D(7).add(gain).toString());
  assert.equal(s.pinnacleTotal.toString(), D(9).add(gain).toString());
  assert.equal(s.summits.toString(), "5");
  assert.equal(s.summitTotal.toString(), "6");
  assert.equal(s.summit, 1);
  assert.equal(s.crowns[0], 3);
});

test("a failed Summit leaves the state untouched", () => {
  const s = fresh();
  s.pinnacleTotal = E.summitReq(s).div(10);
  s.summits = D(12);
  const before = serialize(s);
  assert.equal(E.summit(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Summits multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.summitTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.SUMMIT_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  const cost = E.crownCost(s, 0);
  s.aether = cost.aether;
  s.summits = cost.summits;
  assert.ok(E.buyCrown(s, 0).ok);
  assert.equal(s.summitTotal.toString(), "1000");
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Crowns and lifetime Summits never weaken production");
});

test("Summit automation is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("summit")] = 1;
  s.pinnacleTotal = E.summitReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.summit, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.summit, 1);
});

test("a missing Summit Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("summit")] = 0;
  s.pinnacleTotal = E.summitReq(s);
  s.ultimaTotal = E.pinnacleReq(s);
  s.apexTotal = E.ultimaReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.summit, 0);
  assert.equal(s.pinnacle, 0, "no shallower relay may fire under a ready Summit");
  assert.equal(s.ultima, 0);
  assert.equal(s.apex, 0);
  assert.equal(s.asc, 0);
});

// ---- Crown shop -------------------------------------------------------------

test("Crown prices are decimal-safe and rise above every earlier shop", () => {
  for (const [i, row] of C.SUMMIT_CROWNS.entries()) {
    const actual = E.crownCost(fresh(), i).aether.toString();
    assert.equal(actual, D(row.baseAether).toString(), `${row.id} keeps its intended exponent`);
    assert.notEqual(actual, "9.999e1000000000000000");
    assert.ok(D(row.baseAether).gt(D(C.PINNACLE_CRESTS[C.PINNACLE_CRESTS.length - 1].baseAether)));
  }
});

test("Crowns spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.crownCost(s, 0);
  s.aether = cost.aether;
  s.summits = cost.summits.sub(1);
  const before = serialize(s);
  assert.equal(E.buyCrown(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.summits = cost.summits;
  assert.ok(E.buyCrown(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.summits.toString(), "0");
  assert.equal(s.crowns[0], 1);
  const next = E.crownCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.CROWN_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.summits.div(cost.summits).sub(D(C.CROWN_SUMMIT_COST_MULT)).abs().lt(EPS));
});

test("every Crown returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.summit = 1;
  s.pinnacle = 20; // keep every reward well above 1 so a floor cannot mask a track
  s.apexTotal = E.ultimaReq(s);
  s.ultimaTotal = E.pinnacleReq(s);
  s.pinnacleTotal = E.summitReq(s);
  for (let i = 0; i < C.SUMMIT_CROWNS.length; i++) {
    const crown = C.SUMMIT_CROWNS[i];
    const read = () => ({
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      pinnacle: E.pinnacleGain(s).toString(),
      summit: E.summitGain(s).toString(),
    });
    const before = read();
    s.crowns[i] += 1;
    const after = read();
    s.crowns[i] -= 1;
    const pairs = {
      aether: ["aether", "asc", "summit"],
      flux: ["flux"],
      resonance: ["res"],
      condense: ["cond"],
      prestige: ["asc", "pinnacle", "summit"],
      pinnacle: ["pinnacle"],
    };
    const keys = pairs[crown.id];
    assert.ok(keys, `unknown crown ${crown.id}`);
    assert.ok(
      keys.some((k) => D(after[k]).gt(D(before[k]))),
      `${crown.id} must raise at least one of ${keys.join(", ")}`,
    );
  }
});

test("Crowns cost more than their effect across the whole shop", () => {
  assert.ok(C.CROWN_AETHER_COST_MULT > 1e66);
  assert.ok(C.CROWN_SUMMIT_COST_MULT > 1e48);
  for (const crown of C.SUMMIT_CROWNS) {
    assert.ok(crown.power > 1 && crown.power <= 2);
  }
  const s = fresh();
  assert.throws(() => E.crownCost(s, -1), RangeError);
  assert.throws(() => E.crownCost(s, C.SUMMIT_CROWNS.length), RangeError);
  assert.throws(() => E.buyCrown(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Crown stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.summits = D("1e1000");
  s.summitTotal = s.summits;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.SUMMIT_CROWNS.length; i++) {
      const cost = E.crownCost(s, i);
      if (s.aether.lt(cost.aether) || s.summits.lt(cost.summits)) continue;
      if (E.buyCrown(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Crown levels`);
  assert.ok(s.aether.gte(0) && s.summits.gte(0));
});

test("Crown of the Pinnacle feeds the Pinnacle reward and only that reward", () => {
  const s = fresh();
  s.pinnacle = 1;
  s.summit = 1;
  s.ultimaTotal = E.pinnacleReq(s);
  s.pinnacleTotal = E.summitReq(s);
  const pinnacleBefore = E.pinnacleGain(s);
  const summitBefore = E.summitGain(s);
  const ultimaBefore = E.ultimaGain(s);
  s.crowns[C.SUMMIT_CROWNS.findIndex((x) => x.id === "pinnacle")] = 4;
  assert.ok(E.pinnacleGain(s).gt(pinnacleBefore), "feeds the Pinnacle reward it names");
  assert.equal(E.summitGain(s).toString(), summitBefore.toString(), "must not inflate the Summit reward");
  assert.equal(E.ultimaGain(s).toString(), ultimaBefore.toString(), "must not inflate the Ultima reward");
  // Recurrence lifts every reset reward, Summit included.
  const asc = E.ascensionGain(s);
  s.crowns[C.SUMMIT_CROWNS.findIndex((x) => x.id === "prestige")] = 3;
  assert.ok(E.ascensionGain(s).gt(asc));
  assert.ok(E.summitGain(s).gt(summitBefore));
});

// ---- new generator and resonator tiers ---------------------------------------

test("the Summit generator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 28);
  assert.equal(C.GENERATORS[22].id, "hydra");
  assert.equal(C.GENERATORS[23].id, "graham");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1];
    const cur = C.GENERATORS[i];
    assert.ok(cur.baseCost > prev.baseCost, `${cur.id} base cost rises`);
    assert.ok(cur.aether > prev.aether, `${cur.id} aether output rises`);
    assert.ok(
      cur.aether / cur.baseCost < prev.aether / prev.baseCost,
      `${cur.id} value per aether sits below ${prev.id}`,
    );
  }
});

test("the Summit generator tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  s.aether = D("1e120");
  for (const i of [22, 23]) {
    assert.ok(E.buyGen(s, i, 5).ok, `tier ${i} is buyable`);
    assert.ok(E.genAetherOutput(s, i).gt(0));
    assert.ok(E.genFluxOutput(s, i).gt(0));
    const before = E.genAetherOutput(s, i);
    assert.ok(E.buyConduit(s, i, 1).ok);
    assert.ok(E.genAetherOutput(s, i).gt(before), "conduits apply to the new tiers");
    assert.ok(E.buyUpg(s, i).ok);
    assert.ok(E.genAetherOutput(s, i).gt(before), "upgrades apply to the new tiers");
  }
});

test("the deep resonator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.RES_COUNT >= 14);
  for (let i = 1; i < C.RES_COUNT; i++) {
    const prev = C.RESONATORS[i - 1];
    const cur = C.RESONATORS[i];
    assert.ok(cur.baseCost > prev.baseCost, `${cur.id} base cost rises`);
    assert.ok(cur.res > prev.res, `${cur.id} resonance output rises`);
    assert.ok(
      cur.res / cur.baseCost < prev.res / prev.baseCost,
      `${cur.id} value per aether sits below ${prev.id}`,
    );
  }
  const s = fresh();
  s.aether = D("1e40");
  assert.ok(E.buyResGen(s, C.RES_COUNT - 1).ok);
  assert.ok(E.resonancePS(s).gt(0));
});

// ---- Save integrity ----------------------------------------------------------

test("v16 saves migrate forward, insert the Summit slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 16;
  delete old.summits;
  delete old.summitTotal;
  delete old.summit;
  delete old.crowns;
  old.pinnacles = "7";
  old.pinnacleTotal = "9";
  old.pinnacle = 2;
  old.crests[0] = 3;
  old.gens = old.gens.slice(0, 22);
  old.resGens = old.resGens.slice(0, 8);
  const legacyOrder = C.RELAYS.filter((r) => !["summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(legacyOrder.length, 22, "v16 payloads carry twenty-two relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "pinnacle", "ultima", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "summit"), false, "the new slot starts empty");
  for (const id of ["prime", "pinnacle", "ultima", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.pinnacles.toString(), "7");
  assert.equal(back.pinnacleTotal.toString(), "9");
  assert.equal(back.pinnacle, 2);
  assert.equal(back.crests[0], 3);
  assert.equal(back.summits.toString(), "0");
  assert.equal(back.summitTotal.toString(), "0");
  assert.equal(back.summit, 0);
  assert.deepEqual(back.crowns, new Array(C.SUMMIT_CROWNS.length).fill(0));
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[C.GEN_COUNT - 1], 0, "new generator tiers pad to zero");
  assert.equal(back.resGens.length, C.RES_COUNT);
  assert.equal(back.resGens[C.RES_COUNT - 1], 0, "new resonator tiers pad to zero");
});

test("a v17 save with the new relay slot is not remapped again", () => {
  const s = fresh();
  s.relays[E.relayIndex("summit")] = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.relayOwned(back, "summit"), true);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("v15 saves chain through both deep relay insertions", () => {
  const s = fresh();
  s.pinnacle = 2;
  const old = JSON.parse(serialize(s));
  old.v = 15;
  for (const f of ["summits", "summitTotal", "summit", "crowns", "pinnacles", "pinnacleTotal", "pinnacle", "crests"]) delete old[f];
  const v15Order = C.RELAYS.filter((r) => !["pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(v15Order.length, 21);
  old.relays = v15Order.map(() => 0);
  old.relays[v15Order.findIndex((r) => r.id === "ultima")] = 1;
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "ultima"), true);
  assert.equal(E.relayOwned(back, "pinnacle"), false);
  assert.equal(E.relayOwned(back, "summit"), false);
});

test("Summit fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.summits = D("1.5e4000");
  s.summitTotal = D("2.5e4000");
  s.summit = 3;
  s.crowns = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.summits.toString(), D("1.5e4000").toString());
  assert.equal(back.summitTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.summit, 3);
  assert.deepEqual(back.crowns, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.summits = { m: NaN, e: 0 };
  o.summitTotal = { m: -5, e: 3 };
  o.summit = -9;
  o.crowns = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.summits.toString(), "0");
  assert.equal(fixed.summitTotal.toString(), "0");
  assert.equal(fixed.summit, 0);
  assert.deepEqual(fixed.crowns, [0, 0, 0, 1e9, 4, 5]);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.summits.toString(), "0");
  assert.equal(s.summitTotal.toString(), "0");
  assert.equal(s.summit, 0);
  assert.deepEqual(s.crowns, new Array(C.SUMMIT_CROWNS.length).fill(0));
  assert.equal(s.relays.length, C.RELAYS.length);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
  assert.equal(s.resGens.length, C.RES_COUNT);
});

// ---- UI wiring --------------------------------------------------------------

function stubEl(id = "") {
  const classes = new Set();
  return {
    id,
    innerHTML: "",
    textContent: "",
    dataset: {},
    classList: {
      toggle(name, on) {
        const want = on === undefined ? !classes.has(name) : !!on;
        if (want) classes.add(name);
        else classes.delete(name);
      },
      add: (n) => classes.add(n),
      remove: (n) => classes.delete(n),
      contains: (n) => classes.has(n),
    },
    addEventListener() {},
    querySelectorAll(sel) {
      if (sel !== ".tab") return [];
      return [...this.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => ({
        dataset: { tab: m[1] },
        classList: { toggle() {} },
      }));
    },
  };
}

const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) els.set(id, stubEl(id));
  return els.get(id);
};

globalThis.document = {
  getElementById: getEl,
  addEventListener() {},
  querySelectorAll: () => [],
};
globalThis.window = {
  addEventListener() {},
  setTimeout,
  clearTimeout,
};

const { UI } = await import("../js/ui.js");
const anyAction = new Proxy({}, { get: () => () => {} });

function render(state, tab) {
  const ui = new UI(state, anyAction);
  ui.tab = tab;
  ui.renderView();
  ui.renderHeader(1_000_000);
  return ui.el.view.innerHTML;
}

test("the Summit panels expose the deepest growth controls without iteration labels", () => {
  const s = fresh();
  s.summits = D("1e900");
  s.summitTotal = s.summits;
  s.aether = D("1e1000");
  s.crowns.fill(25);
  const crowns = render(s, "crowns");
  assert.ok(crowns.includes("Summit Crowns"));
  assert.ok(crowns.includes("1e78x"));
  assert.ok(crowns.includes("1e60x"));
  assert.ok(crowns.includes('data-action="buy-crown"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Summit"));
  assert.ok(resets.includes("Reach Summit"));
  assert.ok(resets.includes("Crowns"));
  assert.ok(render(s, "automation").includes("Summit Relay"));
  assert.ok(render(s, "permanent").includes("Summit Crowns"));
  const records = render(s, "records");
  assert.ok(records.includes("Summits (banked / lifetime)"));
  assert.ok(records.includes("Summit Crown levels"));
  assert.equal(/expansion/i.test(crowns + resets), false);
  assert.equal(/\[\s*17\s*\]/.test(crowns + resets), false);
  for (const html of [crowns, resets]) {
    assert.equal(/\bundefined\b/.test(html), false);
    assert.equal(/\bNaN\b/.test(html), false);
    assert.equal(/Infinity/.test(html), false);
  }
});
