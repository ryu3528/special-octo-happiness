import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- Ultima layer ------------------------------------------------------------

test("Ultima keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 15);
  assert.ok(C.ULTIMA_REQ_MULT > C.APEX_REQ_MULT, "the new layer must scale more sharply");
  assert.ok(Math.abs(C.ULTIMA_GAIN_EXP * C.ULTIMA_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("ultima") < E.relayIndex("apex"), "Ultima is the deepest relay");
  assert.equal(C.RELAYS[E.relayIndex("ultima")].currency, "ultimates");
});

test("Ultima uses the lifetime Apex record, not banked Apexes", () => {
  const s = fresh();
  const first = E.ultimaReq(s);
  assert.equal(first.toString(), D(C.ULTIMA_REQ_APEX_BASE).toString());
  s.apexes = D("1e1000");
  assert.equal(E.canUltima(s), false, "banked Apexes cannot bypass the gate");
  s.apexTotal = first;
  assert.equal(E.canUltima(s), true);
  s.ultima = 1;
  assert.ok(E.ultimaReq(s).div(first).sub(D(C.ULTIMA_REQ_MULT)).abs().lt(EPS));
});

test("Ultima gain ignores overshoot", () => {
  const s = fresh();
  const exact = E.ultimaGain(s);
  s.apexTotal = E.ultimaReq(s).mul("1e10000");
  assert.equal(E.ultimaGain(s).toString(), exact.toString());
  s.ultima = 1;
  assert.ok(E.ultimaGain(s).gt(D(1)));
  // The altitude of the first Ultima: threshold-derived gain of exactly 1.
  assert.equal(exact.toString(), "1");
});

test("Ultima wipes every lower layer, keeps its investments and the relay ladder", () => {
  const s = fresh();
  s.ultima = 3;
  s.apexTotal = E.ultimaReq(s);
  s.apexes = D(21);
  s.ultimates = D(11);
  s.ultimaTotal = D(13);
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
  s.paragons = D(2);
  s.paragonTotal = D(3);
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
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.ultimaGain(s);

  const result = E.ultima(s);
  assert.ok(result.ok);
  assert.equal(s.ultima, 4);
  assert.equal(s.ultimates.toString(), D(11).add(gain).toString());
  assert.equal(s.ultimaTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal", "infinitudes", "infinitudeTotal",
    "paragons", "paragonTotal", "apexes", "apexTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  for (const f of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex"]) {
    assert.equal(s[f], 0, `${f} counter must reset`);
  }
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
  assert.equal(s.mandates[0], 14);
  assert.equal(s.seals[0], 12);
  assert.equal(s.sigils[0], 4);
  assert.equal(s.tenets[0], 2);
  assert.equal(s.doctrines[0], 3);
  assert.equal(s.decrees[0] = 4, 4);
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

test("an Apex reset below Ultima does not wipe Ultimates or Mandates", () => {
  const s = fresh();
  s.paragonTotal = E.apexReq(s);
  s.ultimates = D(7);
  s.ultimaTotal = D(9);
  s.ultima = 2;
  s.mandates[0] = 3;
  assert.ok(E.apex(s).ok);
  assert.equal(s.ultimates.toString(), "7");
  assert.equal(s.ultimaTotal.toString(), "9");
  assert.equal(s.ultima, 2);
  assert.equal(s.mandates[0], 3);
});

test("a failed Ultima leaves the state untouched", () => {
  const s = fresh();
  s.apexTotal = E.ultimaReq(s).div(10);
  s.ultimates = D(12);
  const before = serialize(s);
  assert.equal(E.ultima(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Ultimates multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.ultimaTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.ULTIMA_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  s.ultimates = D(1000);
  const cost = E.mandateCost(s, 0);
  s.aether = cost.aether;
  s.ultimates = cost.ultimates;
  assert.ok(E.buyMandate(s, 0).ok);
  assert.equal(s.ultimaTotal.toString(), "1000");
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Mandates and lifetime Ultimates never weaken production");
});

test("Ultima automation is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("ultima")] = 1;
  s.apexTotal = E.ultimaReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.ultima, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.ultima, 1);
});

test("a missing Ultima Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("ultima")] = 0;
  s.apexTotal = E.ultimaReq(s);
  s.paragonTotal = E.apexReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.ultima, 0);
  assert.equal(s.apex, 0, "no shallower relay may fire under a ready Ultima");
  assert.equal(s.asc, 0);
});

// ---- feeder audit regressions --------------------------------------------------

test("a feeder track feeds only its own layer's reward, never the layer above", () => {
  // Decree of Radiance is the Luminary-gain track: it strengthens Luminaries
  // (the Apotheosis reward) and nothing else. It used to also inflate the
  // Zenith reward directly, double-dipping one layer up.
  const s = fresh();
  s.apotheosis = 1;
  s.zenith = 1;
  s.aeonTotal = E.apotheosisReq(s);
  const lumBefore = E.apotheosisGain(s);
  const zenBefore = E.zenithGain(s);
  s.decrees[C.ZENITH_DECREES.findIndex((x) => x.id === "luminary")] = 4;
  assert.ok(E.apotheosisGain(s).gt(lumBefore), "feeds the Luminary reward it names");
  assert.equal(E.zenithGain(s).toString(), zenBefore.toString(), "must not inflate the Zenith reward");

  // Seal of Supremacy is the Paragon-gain track: it strengthens Paragons (the
  // Paragon reward) and nothing else. It used to also inflate the Apex reward
  // directly, double-dipping one layer up.
  const t = fresh();
  t.paragon = 1;
  t.apex = 1;
  t.infinitudeTotal = E.paragonReq(t);
  const parBefore = E.paragonGain(t);
  const apexBefore = E.apexGain(t);
  t.seals[C.APEX_SEALS.findIndex((x) => x.id === "paragon")] = 4;
  assert.ok(E.paragonGain(t).gt(parBefore), "feeds the Paragon reward it names");
  assert.equal(E.apexGain(t).toString(), apexBefore.toString(), "must not inflate the Apex reward");
});

// ---- Mandate shop ---------------------------------------------------------------

test("Mandate prices are decimal-safe and rise above every earlier shop", () => {
  for (const [i, row] of C.ULTIMA_MANDATES.entries()) {
    const actual = E.mandateCost(fresh(), i).aether.toString();
    assert.equal(actual, D(row.baseAether).toString(), `${row.id} keeps its intended exponent`);
    assert.notEqual(actual, "9.999e1000000000000000");
    assert.ok(D(row.baseAether).gt(D(C.APEX_SEALS[C.APEX_SEALS.length - 1].baseAether)));
  }
});

test("Mandates spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.mandateCost(s, 0);
  s.aether = cost.aether;
  s.ultimates = cost.ultimates.sub(1);
  const before = serialize(s);
  assert.equal(E.buyMandate(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.ultimates = cost.ultimates;
  assert.ok(E.buyMandate(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.ultimates.toString(), "0");
  assert.equal(s.mandates[0], 1);
  const next = E.mandateCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.MANDATE_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.ultimates.div(cost.ultimates).sub(D(C.MANDATE_ULTIMA_COST_MULT)).abs().lt(EPS));
});

test("every Mandate returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.apex = 1;
  s.apexTotal = E.ultimaReq(s);
  for (let i = 0; i < C.ULTIMA_MANDATES.length; i++) {
    const mandate = C.ULTIMA_MANDATES[i];
    const read = () => ({
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      apex: E.apexGain(s).toString(),
      ultima: E.ultimaGain(s).toString(),
    });
    const before = read();
    s.mandates[i] += 1;
    const after = read();
    s.mandates[i] -= 1;
    const pairs = {
      aether: ["aether"],
      flux: ["flux"],
      resonance: ["res"],
      condense: ["cond"],
      prestige: ["asc", "ultima"],
      apex: ["apex"],
    };
    const keys = pairs[mandate.id];
    assert.ok(keys, `unknown mandate ${mandate.id}`);
    assert.ok(
      keys.some((k) => D(after[k]).gt(D(before[k]))),
      `${mandate.id} must raise at least one of ${keys.join(", ")}`,
    );
  }
});

test("Mandates cost more than their effect across the whole shop", () => {
  assert.ok(C.MANDATE_AETHER_COST_MULT > 1e50);
  assert.ok(C.MANDATE_ULTIMA_COST_MULT > 1e36);
  for (const mandate of C.ULTIMA_MANDATES) {
    assert.ok(mandate.power > 1 && mandate.power <= 2);
  }
  const s = fresh();
  assert.throws(() => E.mandateCost(s, -1), RangeError);
  assert.throws(() => E.mandateCost(s, C.ULTIMA_MANDATES.length), RangeError);
  assert.throws(() => E.buyMandate(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Mandate stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.ultimates = D("1e1000");
  s.ultimaTotal = s.ultimates;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.ULTIMA_MANDATES.length; i++) {
      const cost = E.mandateCost(s, i);
      if (s.aether.lt(cost.aether) || s.ultimates.lt(cost.ultimates)) continue;
      if (E.buyMandate(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Mandate levels`);
  assert.ok(s.aether.gte(0) && s.ultimates.gte(0));
});

test("Mandate of the Apex feeds the Apex reward and Recurrence feeds every reset", () => {
  const s = fresh();
  s.apex = 1;
  s.paragonTotal = E.apexReq(s);
  const base = E.apexGain(s);
  s.mandates[C.ULTIMA_MANDATES.findIndex((x) => x.id === "apex")] = 3;
  assert.ok(E.apexGain(s).gt(base));
  const asc = E.ascensionGain(s);
  s.mandates[C.ULTIMA_MANDATES.findIndex((x) => x.id === "prestige")] = 3;
  assert.ok(E.ascensionGain(s).gt(asc));
  // Mandate Recurrence must lift the new deepest reward too.
  const ult = E.ultimaGain(s);
  s.mandates[C.ULTIMA_MANDATES.findIndex((x) => x.id === "prestige")] = 4;
  assert.ok(E.ultimaGain(s).gt(ult));
});

// ---- Ultima generator tiers ------------------------------------------------------

test("the Ultima generator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 28);
  assert.equal(C.GENERATORS[20].id, "busybeaver");
  assert.equal(C.GENERATORS[21].id, "goodstein");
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

test("the Ultima tiers produce, upgrade and conduit like every tier", () => {
  const s = fresh();
  s.aether = D("1e200");
  s.lifeAether = D("1e200");
  assert.ok(E.buyGen(s, 20).ok);
  assert.ok(E.buyGen(s, 21).ok);
  assert.ok(E.aetherPS(s, 1000).gt(0));
  assert.ok(E.fluxPS(s).gt(0));
  const before = E.aetherPS(s, 1000);
  const upg = E.upgCost(s, 20);
  s.aether = upg;
  assert.ok(E.buyUpg(s, 20).ok);
  assert.ok(E.aetherPS(s, 1000).gt(before));
  s.conduits[21] = 2;
  assert.equal(E.conduitAetherMult(s, 21).toString(), "4");
});

// ---- Save integrity --------------------------------------------------------------

test("v14 saves migrate forward, insert the Ultima slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 14;
  delete old.ultimates;
  delete old.ultimaTotal;
  delete old.ultima;
  delete old.mandates;
  old.gens = old.gens.slice(0, 20);
  old.upg = old.upg.slice(0, 20);
  old.conduits = old.conduits.slice(0, 20);
  old.apexes = "7";
  old.apexTotal = "9";
  old.apex = 2;
  old.seals[0] = 3;
  const legacyOrder = C.RELAYS.filter((r) => !["ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(legacyOrder.length, 20, "v14 payloads carry twenty relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "apex", "infinitude", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "ultima"), false, "the new slot starts empty");
  for (const id of ["prime", "apex", "infinitude", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.apexes.toString(), "7");
  assert.equal(back.apexTotal.toString(), "9");
  assert.equal(back.apex, 2);
  assert.equal(back.seals[0], 3);
  assert.equal(back.ultimates.toString(), "0");
  assert.equal(back.ultimaTotal.toString(), "0");
  assert.equal(back.ultima, 0);
  assert.deepEqual(back.mandates, new Array(C.ULTIMA_MANDATES.length).fill(0));
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[20], 0, "new tiers pad to zero");
  assert.equal(back.gens[21], 0);
  assert.equal(back.conduits.length, C.GEN_COUNT);
});

test("a v15 save with the new relay slot is not remapped again", () => {
  const s = fresh();
  s.relays[E.relayIndex("ultima")] = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.relayOwned(back, "ultima"), true);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("older saves still migrate cleanly through the new version", () => {
  const s = fresh();
  s.apex = 2;
  const old = JSON.parse(serialize(s));
  old.v = 13;
  delete old.apexes;
  delete old.apexTotal;
  delete old.apex;
  delete old.seals;
  delete old.ultimates;
  delete old.ultimaTotal;
  delete old.ultima;
  delete old.mandates;
  const v13Order = C.RELAYS.filter((r) => !["apex", "ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  old.relays = v13Order.map(() => 0);
  old.relays[v13Order.findIndex((r) => r.id === "infinitude")] = 1;
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.relayOwned(back, "infinitude"), true);
  assert.equal(E.relayOwned(back, "apex"), false);
  assert.equal(E.relayOwned(back, "ultima"), false);
});

test("Ultima fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.ultimates = D("1.5e4000");
  s.ultimaTotal = D("2.5e4000");
  s.ultima = 3;
  s.mandates = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.ultimates.toString(), D("1.5e4000").toString());
  assert.equal(back.ultimaTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.ultima, 3);
  assert.deepEqual(back.mandates, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.ultimates = { m: NaN, e: 0 };
  o.ultimaTotal = { m: -5, e: 3 };
  o.ultima = -9;
  o.mandates = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.ultimates.toString(), "0");
  assert.equal(fixed.ultimaTotal.toString(), "0");
  assert.equal(fixed.ultima, 0);
  assert.deepEqual(fixed.mandates, [0, 0, 0, 1e9, 4, 5]);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.ultimates.toString(), "0");
  assert.equal(s.ultimaTotal.toString(), "0");
  assert.equal(s.ultima, 0);
  assert.deepEqual(s.mandates, new Array(C.ULTIMA_MANDATES.length).fill(0));
  assert.equal(s.relays.length, C.RELAYS.length);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
});

// ---- UI wiring -------------------------------------------------------------------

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

test("the Ultima panels expose the deepest growth controls without iteration labels", () => {
  const s = fresh();
  s.ultimates = D("1e800");
  s.ultimaTotal = s.ultimates;
  s.aether = D("1e800");
  s.mandates.fill(25);
  const mandates = render(s, "mandates");
  assert.ok(mandates.includes("Ultima Mandates"));
  assert.ok(mandates.includes("1e66x"));
  assert.ok(mandates.includes("1e48x"));
  assert.ok(mandates.includes('data-action="buy-mandate"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Ultima"));
  assert.ok(resets.includes("Reach Ultima"));
  assert.ok(resets.includes("Mandates"));
  assert.ok(render(s, "automation").includes("Ultima Relay"));
  assert.ok(render(s, "permanent").includes("Ultima Mandates"));
  const records = render(s, "records");
  assert.ok(records.includes("Ultimates (banked / lifetime)"));
  assert.ok(records.includes("Ultima Mandate levels"));
  assert.equal(/expansion/i.test(mandates + resets), false);
  assert.equal(/\[\s*15\s*\]/.test(mandates + resets), false);
  for (const html of [mandates, resets]) {
    assert.equal(/\bundefined\b/.test(html), false);
    assert.equal(/\bNaN\b/.test(html), false);
    assert.equal(/Infinity/.test(html), false);
  }
});
