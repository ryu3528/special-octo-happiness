import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";
import { fmt } from "../js/format.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---------------------------------------------------------------------------
// Continuum: threshold, gain, and the anti-runaway invariants
// ---------------------------------------------------------------------------

test("Continuum keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 13);
  assert.ok(C.CONTINUUM_REQ_MULT >= 1e30);
  assert.ok(C.CONTINUUM_REQ_MULT > C.INFINITUDE_REQ_MULT);
  assert.ok(Math.abs(C.CONTINUUM_GAIN_EXP * C.CONTINUUM_MULT_EXP - 1) < EPS);
  // Realization keeps the final legacy slot; Continuum is the deepest *new*
  // reset slot and sits above every other reset relay.
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  const continuum = E.relayIndex("continuum");
  for (const id of ["infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize"]) {
    assert.ok(continuum < E.relayIndex(id), `continuum must precede ${id}`);
  }
  assert.equal(C.RELAYS[continuum].currency, "continuums");
  assert.equal(E.relayIndex("steward") > E.relayIndex("converge"), true);
  assert.equal(C.RELAYS[E.relayIndex("steward")].currency, "echoes");
});

test("Continuum uses lifetime Infinitudes, never banked Infinitudes", () => {
  const s = fresh();
  const first = E.continuumReq(s);
  assert.equal(first.toString(), D(C.CONTINUUM_REQ_INFINITUDE_BASE).toString());
  s.continuums = D("1e1000");
  assert.equal(E.canContinuum(s), false);
  s.infinitudes = D("1e1000");
  assert.equal(E.canContinuum(s), false, "banked Infinitudes cannot bypass the lifetime gate");
  s.infinitudeTotal = first;
  assert.equal(E.canContinuum(s), true);
  s.continuum = 1;
  assert.ok(E.continuumReq(s).div(first).sub(D(C.CONTINUUM_REQ_MULT)).abs().lt(EPS));
});

test("Continuum gain ignores overshoot and follows the threshold", () => {
  const s = fresh();
  const exact = E.continuumGain(s);
  assert.ok(exact.gte(1));
  s.infinitudeTotal = E.continuumReq(s).mul("1e10000");
  assert.equal(E.continuumGain(s).toString(), exact.toString());
  s.continuum = 2;
  assert.ok(E.continuumGain(s).gt(exact), "a deeper threshold must be worth more");
});

test("Continuum wipes every lower layer but preserves its own investments", () => {
  const s = fresh();
  s.continuum = 3;
  s.infinitudeTotal = E.continuumReq(s);
  s.continuums = D(11);
  s.continuumTotal = D(13);
  s.canons = [2, 1, 1, 1, 1, 1];
  s.infinitudes = D(17);
  s.aether = D("1e900");
  s.runAether = D("1e900");
  s.lifeAether = D("1e1000");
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
  s.resonance = D(500);
  s.conduits[0] = 4;
  s.attunements[0] = 2;
  s.laws[0] = 2;
  s.vows[0] = 2;
  s.edicts[0] = 2;
  s.accords[0] = 2;
  s.decrees[0] = 2;
  s.doctrines[0] = 2;
  s.tenets[0] = 2;
  s.relays = s.relays.map((_, i) => (C.RELAYS[i].id === "gen" ? 1 : 0));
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

  const gain = E.continuumGain(s);
  const before = s.continuums;
  const r = E.continuum(s);
  assert.equal(r.ok, true);
  assert.equal(s.continuums.toString(), before.add(gain).toString());
  assert.equal(s.continuumTotal.toString(), before.add(gain).toString());
  assert.equal(s.continuum, 4);

  // Everything below the new layer is wiped.
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.flux.toString(), "0");
  assert.equal(s.runAether.toString(), "0");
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
  assert.equal(s.eternities.toString(), "0");
  assert.equal(s.eternityTotal.toString(), "0");
  assert.equal(s.infinitudes.toString(), "0");
  assert.equal(s.infinitudeTotal.toString(), "0");
  assert.deepEqual(s.gens, new Array(C.GEN_COUNT).fill(0));
  assert.deepEqual(s.upg, new Array(C.GEN_COUNT).fill(0));
  assert.deepEqual(s.resGens, new Array(C.RES_COUNT).fill(0));
  assert.equal(s.amp, 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  assert.deepEqual(
    [s.asc, s.sing, s.trans, s.conv, s.unbind, s.realize, s.confluence, s.apotheosis, s.zenith, s.eternity, s.infinitude],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  );

  // Permanent investment tracks survive, including the new shop.
  assert.equal(s.resonance.toString(), "500");
  assert.equal(s.conduits[0], 4);
  assert.deepEqual(s.attunements, [2, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.laws, [2, 0, 0, 0, 0]);
  assert.deepEqual(s.vows, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.edicts, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.accords, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.decrees, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.doctrines, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.tenets, [2, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.canons, [2, 1, 1, 1, 1, 1]);
  assert.equal(s.relays[E.relayIndex("gen")], 1);
});

test("a failed Continuum leaves the state untouched", () => {
  const s = fresh();
  s.infinitudeTotal = E.continuumReq(s).div(2);
  const raw = serialize(s);
  assert.deepEqual(E.continuum(s), { ok: false, reason: "requirement" });
  assert.equal(serialize(s), raw);
});

// ---------------------------------------------------------------------------
// Continuum Canons
// ---------------------------------------------------------------------------

test("Canons spend both aether and Continuums, and only charge when both suffice", () => {
  const s = fresh();
  const cost = E.canonCost(s, 0);
  assert.equal(cost.aether.toString(), D(C.CONTINUUM_CANONS[0].baseAether).toString());
  assert.equal(cost.continuums.toString(), D(C.CONTINUUM_CANONS[0].baseContinuums).toString());

  // Enough aether, no Continuums: nothing happens and no aether is spent.
  s.aether = cost.aether.mul(10);
  const aetherBefore = s.aether;
  assert.equal(E.buyCanon(s, 0).ok, false);
  assert.equal(s.aether.toString(), aetherBefore.toString());
  assert.equal(s.canons[0], 0);

  // Enough Continuums, no aether: same.
  s.aether = D(0);
  s.continuums = cost.continuums.mul(10);
  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  const continuumsBefore = s.continuums;
  assert.equal(E.buyCanon(s, 0).ok, false);
  assert.equal(s.continuums.toString(), continuumsBefore.toString());
  assert.equal(s.canons[0], 0);

  // Both: the level is bought exactly once.
  s.aether = cost.aether;
  s.continuums = cost.continuums;
  const r = E.buyCanon(s, 0);
  assert.equal(r.ok, true);
  assert.equal(s.canons[0], 1);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.continuums.toString(), "0");
});

test("every Canon price grows faster than its effect", () => {
  const s = fresh();
  s.continuums = D("1e4000");
  s.aether = D("1e4000");
  for (let i = 0; i < C.CONTINUUM_CANONS.length; i++) {
    const c = C.CONTINUUM_CANONS[i];
    let prev = E.canonCost(s, i);
    for (let level = 0; level < 25; level++) {
      s.canons[i] += 1;
      const next = E.canonCost(s, i);
      assert.ok(next.aether.gt(prev.aether), `${c.id} aether price must rise`);
      assert.ok(next.continuums.gt(prev.continuums), `${c.id} Continuum price must rise`);
      prev = next;
    }
    s.canons[i] = 0;
    assert.ok(C.CANON_AETHER_COST_MULT > c.power, `${c.id} aether curve outruns the effect`);
    assert.ok(C.CANON_CONTINUUM_COST_MULT > c.power, `${c.id} Continuum curve outruns the effect`);
  }
});

test("Canon effects reach production, condense and every reset reward", () => {
  const base = fresh();
  base.gens = new Array(C.GEN_COUNT).fill(5);
  base.flux = D(1e10);
  base.resGens[0] = 3;
  base.infinitudeTotal = D(1);
  const before = {
    aetherPS: E.aetherPS(base, 0),
    fluxPS: E.fluxPS(base),
    resPS: E.resonancePS(base),
    condense: E.condenseGain(base, 0),
    asc: E.ascensionGain(base),
    sing: E.singularityGain(base),
    trans: E.transcendenceGain(base),
    conv: E.convergenceGain(base),
    unbind: E.unbindingGain(base),
    realize: E.realizationGain(base),
    confluence: E.confluenceGain(base),
    apotheosis: E.apotheosisGain(base),
    zenith: E.zenithGain(base),
    eternity: E.eternityGain(base),
    infinitude: E.infinitudeGain(base),
    continuum: E.continuumGain(base),
  };

  const s = fresh();
  Object.assign(s, { gens: base.gens.slice(), flux: base.flux, resGens: base.resGens.slice() });
  s.infinitudeTotal = D(1);
  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "aether")] = 2;
  assert.ok(E.aetherPS(s, 0).div(before.aetherPS).div(4).sub(1).abs().lt(1e-9));

  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "flux")] = 2;
  assert.ok(E.fluxPS(s).div(before.fluxPS).gt(1.5));

  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "resonance")] = 2;
  assert.ok(E.resonancePS(s).div(before.resPS).gt(1.5));

  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "condense")] = 2;
  assert.ok(E.condenseGain(s, 0).div(before.condense).gt(1.5));

  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "prestige")] = 2;
  const gains = {
    asc: E.ascensionGain,
    sing: E.singularityGain,
    trans: E.transcendenceGain,
    conv: E.convergenceGain,
    unbind: E.unbindingGain,
    realize: E.realizationGain,
    confluence: E.confluenceGain,
    apotheosis: E.apotheosisGain,
    zenith: E.zenithGain,
    eternity: E.eternityGain,
    infinitude: E.infinitudeGain,
    continuum: E.continuumGain,
  };
  for (const [key, fn] of Object.entries(gains)) {
    assert.ok(fn(s).gte(before[key]), `${key} gain must not fall`);
  }
  assert.ok(E.continuumGain(s).div(before.continuum).gte(2), "every reset reward, including Continuum, is multiplied");

  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(0);
  s.canons[C.CONTINUUM_CANONS.findIndex((c) => c.id === "continuum")] = 2;
  assert.ok(E.continuumGain(s).div(before.continuum).gt(1.5), "Canon of Continuance lifts Continuum gain");
});

test("spending banked Continuums never weakens production", () => {
  const s = fresh();
  s.gens = new Array(C.GEN_COUNT).fill(3);
  const before = E.aetherPS(s, 0);
  s.aether = D("1e1000");
  s.continuums = D("1e40");
  s.continuumTotal = D("1e40");
  // Buy every affordable Canon level (the shop is a strict upgrade).
  let bought = 0;
  for (let pass = 0; pass < 400; pass++) {
    let any = false;
    for (let i = 0; i < C.CONTINUUM_CANONS.length; i++) {
      if (E.buyCanon(s, i).ok) {
        any = true;
        bought++;
      }
    }
    if (!any) break;
  }
  assert.ok(bought > 0);
  assert.ok(E.aetherPS(s, 0).gt(before));
  assert.ok(s.continuums.lt(s.continuumTotal), "banked balance is spent while the lifetime total is not");
  assert.ok(s.continuums.gte(0));
});

test("a finite budget buys only finitely many Canon levels", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.continuums = D("1e1000");
  s.continuumTotal = s.continuums;
  let levels = 0;
  for (let pass = 0; pass < 5000; pass++) {
    let best = -1;
    let bestCost = null;
    for (let i = 0; i < C.CONTINUUM_CANONS.length; i++) {
      const c = E.canonCost(s, i);
      if (s.aether.lt(c.aether) || s.continuums.lt(c.continuums)) continue;
      if (bestCost === null || c.continuums.lt(bestCost.continuums)) {
        bestCost = c;
        best = i;
      }
    }
    if (best < 0) break;
    if (!E.buyCanon(s, best).ok) break;
    levels++;
  }
  assert.ok(levels > 0, "the shop is reachable");
  assert.ok(levels < 5000, `the shop must stagnate, bought ${levels}`);
  for (const level of s.canons) assert.ok(Number.isSafeInteger(level) && level >= 0);
});

// ---------------------------------------------------------------------------
// Generator ladder
// ---------------------------------------------------------------------------

test("the Continuum generator tiers extend the ladder with strictly worse value", () => {
  assert.ok(C.GEN_COUNT >= 20);
  assert.equal(C.GENERATORS[C.GEN_COUNT - 2].id, "anchor");
  assert.equal(C.GENERATORS[C.GEN_COUNT - 1].id, "nexus");
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `${C.GENERATORS[i].id} must be worse value than ${C.GENERATORS[i - 1].id}`);
  }
  for (const t of C.GENERATORS.slice(-2)) {
    assert.ok(t.flux > 0, `${t.id} still produces flux`);
    assert.ok(Number.isFinite(t.baseCost) && Number.isFinite(t.aether));
  }
});

test("the new tiers participate in production, upgrades, conduits and automation", () => {
  const s = fresh();
  const idx = C.GEN_COUNT - 1;
  s.aether = D("1e60");
  assert.equal(E.buyGen(s, idx, 1).ok, true);
  assert.equal(s.gens[idx], 1);
  assert.ok(E.baseAetherPS(s).gt(0));
  s.aether = D("1e60");
  assert.equal(E.buyUpg(s, idx).ok, true);
  assert.equal(s.upg[idx], 1);
  s.aether = D("1e80");
  assert.equal(E.buyConduit(s, idx, 1).ok, true);
  assert.equal(s.conduits[idx], 1);
  assert.equal(C.CONDUITS.length, C.GEN_COUNT);
  assert.equal(C.CONDUITS[idx].power, 2);

  // The Fabrication Relay will consider the new tiers like any other.
  s.relays[E.relayIndex("gen")] = 1;
  const actions = E.runAutomation(s, 0);
  assert.ok(actions >= 0);
  assert.ok(E.aetherPS(s, 1000).isFinite !== false);
});

// ---------------------------------------------------------------------------
// Automation
// ---------------------------------------------------------------------------

test("the Continuum Relay resets deepest-first and respects the run-age gate", () => {
  const s = fresh();
  s.relays[E.relayIndex("infinitude")] = 1;
  s.relays[E.relayIndex("continuum")] = 1;
  s.infinitudeTotal = E.continuumReq(s);
  s.runSeconds = 0;
  assert.equal(E.runAutomation(s, 0), 0, "a fresh run is never reset");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  const before = s.continums === undefined ? s.continuum : s.continuum;
  E.runAutomation(s, 0);
  assert.equal(s.continuum, before + 1, "Continuum wins over every shallower reset");
  assert.equal(s.infinitude, 0);
});

test("a missing Continuum Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.relays[E.relayIndex("infinitude")] = 1;
  s.infinitudeTotal = E.continuumReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  s.gens[0] = 5;
  E.runAutomation(s, 0);
  assert.equal(s.infinitude, 0, "the ready but unowned deepest reset wins");
  assert.equal(s.gens[0], 5, "the run keeps producing instead of being thrown away");
});

test("the Steward Relay levels the permanent shops without draining a run", () => {
  const s = fresh();
  // Not owned: nothing is bought.
  s.resonance = D("1e400");
  s.echoes = D("1e400");
  s.essence = D("1e400");
  s.aether = D("1e400");
  s.axioms = D("1e6");
  s.continuums = D("1e400");
  assert.equal(E.stewardPass(s), 0);
  assert.deepEqual(s.resUpg, new Array(C.RES_UPGRADES.length).fill(0));

  // Owned: one level of each currency-only shop per pass.
  s.relays[E.relayIndex("steward")] = 1;
  const actions = E.stewardPass(s);
  assert.ok(actions >= 3, `bought ${actions} levels`);
  assert.equal(s.resUpg.reduce((a, b) => a + b, 0), 1);
  assert.equal(s.attunements.reduce((a, b) => a + b, 0), 1);
  assert.equal(s.vows.reduce((a, b) => a + b, 0), 1);

  // Dual-currency shops: at most one level, and only while 95% of aether stays.
  const dualTotal = () =>
    s.laws.reduce((a, b) => a + b, 0) +
    s.edicts.reduce((a, b) => a + b, 0) +
    s.accords.reduce((a, b) => a + b, 0) +
    s.decrees.reduce((a, b) => a + b, 0) +
    s.doctrines.reduce((a, b) => a + b, 0) +
    s.tenets.reduce((a, b) => a + b, 0) +
    s.canons.reduce((a, b) => a + b, 0);
  const firstDual = dualTotal();
  E.stewardPass(s);
  assert.equal(dualTotal() - firstDual, 1, "exactly one aether-priced level per pass");

  // A balance below the cheapest level's price is left alone.
  const poor = fresh();
  poor.relays[E.relayIndex("steward")] = 1;
  poor.aether = D(10);
  poor.continuums = D(1);
  const aetherBefore = poor.aether;
  E.stewardPass(poor);
  assert.equal(poor.aether.gte(aetherBefore.mul(0.94)), true, "the reserve protects the run");
  for (const currency of ["aether", "flux", "resonance", "echoes", "essence", "continuums"]) {
    assert.equal(poor[currency].isNegative(), false);
  }
  for (const arr of [poor.resUpg, poor.attunements, poor.vows, poor.laws, poor.canonz || poor.canons]) {
    for (const v of arr) assert.ok(Number.isSafeInteger(v) && v >= 0);
  }
});

test("the Steward Relay never spends the balance saved for an unowned relay", () => {
  // Resonance covers the Priming Relay (800). A Harmony level costs 100, so
  // spending it would leave 700 and make the relay unreachable forever.
  const s = fresh();
  s.relays[E.relayIndex("steward")] = 1;
  s.resonance = D(800);
  assert.equal(E.stewardPass(s), 0);
  assert.equal(s.resUpg.reduce((a, b) => a + b, 0), 0);
  s.resonance = D(900);
  E.stewardPass(s);
  assert.equal(s.resUpg.reduce((a, b) => a + b, 0), 1);
  assert.ok(s.resonance.gte(800), "the Priming Relay stays affordable");

  // Echoes behave the same way, and the reserve disappears once every relay
  // priced in that currency is owned.
  const e = fresh();
  e.relays[E.relayIndex("steward")] = 1;
  e.echoes = D(5); // exactly the Ascension Relay price
  E.stewardPass(e);
  assert.equal(e.attunements.reduce((a, b) => a + b, 0), 0);
  for (let i = 0; i < C.RELAYS.length; i++) if (C.RELAYS[i].currency === "echoes") e.relays[i] = 1;
  e.echoes = D(5);
  E.stewardPass(e);
  assert.equal(e.attunements.reduce((a, b) => a + b, 0), 1);
});

test("the Steward Relay is reachable and never spends more than its share", () => {
  const relay = C.RELAYS[E.relayIndex("steward")];
  assert.equal(relay.currency, "echoes");
  assert.ok(relay.cost <= 10e6, "the QoL relay arrives in the mid game");
  const s = fresh();
  s.aether = D("1e420");
  s.continuums = D("1e60");
  s.relays[E.relayIndex("steward")] = 1;
  const before = s.aether;
  E.stewardPass(s);
  const spent = before.sub(s.aether);
  assert.ok(spent.lte(before.mul(C.STEWARD_AETHER_SHARE)), `spent ${spent.toString()}`);
});

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

test("Continuum fields round-trip", () => {
  const s = fresh();
  s.continuums = D("1.5e4000");
  s.continuumTotal = D("2.5e4000");
  s.continuum = 4;
  s.canons = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.continuums.toString(), s.continuums.toString());
  assert.equal(back.continuumTotal.toString(), s.continuumTotal.toString());
  assert.equal(back.continuum, 4);
  assert.deepEqual(back.canons, [1, 2, 3, 4, 5, 6]);
  assert.equal(back.canons.length, C.CONTINUUM_CANONS.length);
});

test("tampered Continuum fields are sanitized", () => {
  const s = fresh();
  const o = JSON.parse(serialize(s));
  o.continuums = { m: NaN, e: 0 };
  o.continuumTotal = { m: -5, e: 3 };
  o.continuum = -7;
  o.canons = [-1, "x", null, 1e12, 3, 4, 9];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.continuums.toString(), "0");
  assert.equal(fixed.continuumTotal.toString(), "0");
  assert.equal(fixed.continuum, 0);
  assert.equal(fixed.canons.length, C.CONTINUUM_CANONS.length);
  assert.deepEqual(fixed.canons, [0, 0, 0, 1e9, 3, 4]);
});

test("a banked total below the lifetime record is repaired upward, never downward", () => {
  const s = fresh();
  s.continuums = D(5);
  s.continuumTotal = D(9);
  const back = deserialize(serialize(s));
  assert.equal(back.continuums.toString(), "5");
  assert.equal(back.continuumTotal.toString(), "9");
  const o = JSON.parse(serialize(s));
  o.continuums = "8";
  o.continuumTotal = "2";
  const repaired = deserialize(JSON.stringify(o));
  assert.equal(repaired.continuumTotal.toString(), "8", "lifetime can never lag the bank");
});

test("v12 saves insert both new relays without shifting legacy ownership", () => {
  // The relay layout a v12 save actually shipped with (eighteen slots).
  const V12_ORDER = [
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind",
    "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ];
  const old = JSON.parse(serialize(fresh()));
  old.v = 12;
  delete old.continuums;
  delete old.continuumTotal;
  delete old.continuum;
  delete old.canons;
  old.infinitudes = "6";
  old.infinitudeTotal = "8";
  old.tenets = [1, 0, 0, 0, 0, 0];
  old.relays = V12_ORDER.map(() => 0);
  const owned = ["prime", "transcend", "infinitude", "eternity", "zenith", "realize"];
  for (const id of owned) old.relays[V12_ORDER.indexOf(id)] = 1;

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  for (const id of owned) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  for (const id of ["continuum", "steward", "converge", "apotheosis", "confluence"]) {
    assert.equal(E.relayOwned(back, id), false, `${id} must start unowned`);
  }
  assert.equal(back.continuums.toString(), "0");
  assert.equal(back.continuumTotal.toString(), "0");
  assert.equal(back.continuum, 0);
  assert.deepEqual(back.canons, new Array(C.CONTINUUM_CANONS.length).fill(0));
  // Existing deep records are untouched by the migration.
  assert.equal(back.infinitudes.toString(), "6");
  assert.equal(back.infinitudeTotal.toString(), "8");
  assert.deepEqual(back.tenets, [1, 0, 0, 0, 0, 0]);
});

test("every save version migrates forward to the current schema", () => {
  for (let v = 1; v <= C.SAVE_VERSION; v++) {
    const o = JSON.parse(serialize(fresh()));
    o.v = v;
    const back = deserialize(JSON.stringify(o));
    assert.ok(back, `v${v} must migrate`);
    assert.equal(back.v, C.SAVE_VERSION);
    assert.equal(back.gens.length, C.GEN_COUNT);
    assert.equal(back.conduits.length, C.GEN_COUNT);
    assert.equal(back.relays.length, C.RELAYS.length);
    assert.equal(back.canons.length, C.CONTINUUM_CANONS.length);
    assert.equal(back.continuum, 0);
  }
});

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

test("the formatter promotes a rounded mantissa instead of printing 1000K", () => {
  assert.equal(fmt(D("999999.5")), "1.00M");
  assert.equal(fmt(D(999999)), "1.00M");
  assert.equal(fmt(D(999.5e3)), "1.00M");
  assert.equal(fmt(D("456000")), "456K");
  assert.equal(fmt(D("1e33")), "1.00Dc");
  assert.equal(fmt(D("1.2e34")), "1.200e34");
  assert.equal(fmt(D("1e480")), "1.000e480");
});

// ---------------------------------------------------------------------------
// Idle / offline behaviour at the new depth
// ---------------------------------------------------------------------------

test("an offline catch-up with the new relays stays finite and bounded", () => {
  const s = fresh();
  s.relays[E.relayIndex("steward")] = 1;
  s.relays[E.relayIndex("gen")] = 1;
  s.relays[E.relayIndex("continuum")] = 1;
  s.relays[E.relayIndex("infinitude")] = 1;
  s.aether = D("1e500");
  s.resonance = D("1e60");
  s.echoes = D("1e60");
  s.axioms = D("1e9");
  s.continuums = D("1e9");
  s.infinitudes = D("1e9");
  s.continuumTotal = D("1e9");
  s.infinitudeTotal = E.continuumReq(s);
  s.gens[0] = 25;
  const before = Date.now() - 6 * 3600 * 1000;
  s.last = before;
  const gained = E.applyOffline(s, before + 6 * 3600 * 1000);
  assert.ok(gained.seconds > 0);
  assert.ok(gained.aether.isFinite !== false);
  for (const f of ["aether", "flux", "resonance", "continuums", "continuumTotal", "infinitudes", "infinitudeTotal"]) {
    assert.equal(s[f].isNegative(), false, `${f} went negative`);
    assert.ok(Number.isFinite(s[f].m), `${f} became non-finite`);
  }
  for (const k of ["continuum", "infinitude", "asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity"]) {
    assert.ok(Number.isSafeInteger(s[k]) && s[k] >= 0, `${k} is not a safe counter`);
  }
  assert.ok(E.aetherPS(s, before + 6 * 3600 * 1000).isFinite !== false);
});

test("a maxed Continuum counter cannot wrap or produce a negative reward", () => {
  const s = fresh();
  s.continuum = Number.MAX_SAFE_INTEGER;
  s.infinitudeTotal = E.continuumReq(s);
  const gain = E.continuumGain(s);
  assert.ok(gain.gte(1));
  const r = E.continuum(s);
  assert.equal(r.ok, true);
  assert.equal(s.continuum, Number.MAX_SAFE_INTEGER, "the counter saturates instead of wrapping");
  assert.ok(s.continuums.gte(gain));
});
