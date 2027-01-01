import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(0);

test("Firmament defaults, production tiers and migration are complete", () => {
  const s = fresh();
  assert.ok(C.SAVE_VERSION >= 20);
  assert.equal(s.firmaments.toString(), "0");
  assert.equal(s.firmamentTotal.toString(), "0");
  assert.equal(s.firmament, 0);
  assert.deepEqual(s.firmamentEdicts, new Array(C.FIRMAMENT_EDICTS.length).fill(0));
  assert.equal(s.gens.length, 30);
  assert.equal(s.conduits.length, 30);
  assert.equal(s.resGens.length, 16);
  assert.equal(s.relays.length, C.RELAYS.length);
  const raw = serialize(s);
  const loaded = deserialize(raw);
  assert.ok(loaded);
  assert.equal(loaded.firmamentEdicts.length, C.FIRMAMENT_EDICTS.length);
  assert.equal(E.relayOwned(loaded, "firmament"), false);
});

test("new tiers preserve output/cost ordering and use existing production routes", () => {
  for (let i = 28; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1];
    const cur = C.GENERATORS[i];
    assert.ok(cur.aether / cur.baseCost < prev.aether / prev.baseCost);
    assert.ok(cur.flux > 0);
    const s = fresh();
    s.aether = D("1e200");
    assert.ok(E.buyGen(s, i, 1).ok);
    assert.ok(E.buyUpg(s, i).ok);
    assert.ok(E.buyConduit(s, i, 1).ok);
    assert.ok(E.genAetherOutput(s, i).gt(0));
    assert.ok(E.genFluxOutput(s, i).gt(0));
  }
  for (let i = 14; i < C.RES_COUNT; i++) {
    assert.ok(C.RESONATORS[i].res / C.RESONATORS[i].baseCost < C.RESONATORS[i - 1].res / C.RESONATORS[i - 1].baseCost);
    const s = fresh();
    s.aether = D("1e100");
    assert.ok(E.buyResGen(s, i, 1).ok);
    assert.ok(E.resonancePS(s).gt(0));
  }
});

test("Firmament uses the lifetime Eschaton record and ignores overshoot", () => {
  const s = fresh();
  s.eschatons = D(C.FIRMAMENT_REQ_ESCHATON_BASE);
  assert.equal(E.canFirmament(s), false);
  s.eschatonTotal = s.eschatons;
  assert.equal(E.canFirmament(s), true);
  const gain = E.firmamentGain(s);
  s.eschatonTotal = s.eschatonTotal.mul("1e1000");
  assert.equal(E.firmamentGain(s).toString(), gain.toString());
  assert.equal(C.FIRMAMENT_GAIN_EXP * C.FIRMAMENT_MULT_EXP, 1);
  assert.equal(Math.round(Math.log10(C.FIRMAMENT_REQ_MULT) - Math.log10(C.ESCHATON_REQ_MULT)), 24);
});

test("Firmament wipes every lower cycle but preserves permanent investments", () => {
  const s = fresh();
  s.eschatonTotal = D(C.FIRMAMENT_REQ_ESCHATON_BASE);
  s.eschatons = D(3);
  s.eschaton = 4;
  s.horizonTotal = D(7);
  s.horizons = D(9);
  s.horizon = 2;
  s.aether = D(1000);
  s.gens[0] = 10;
  s.verdicts[0] = 2;
  s.firmamentEdicts[0] = 5;
  s.relays[E.relayIndex("prime")] = 1;
  const result = E.firmament(s);
  assert.ok(result.ok);
  assert.equal(s.eschatonTotal.toString(), "0");
  assert.equal(s.eschatons.toString(), "0");
  assert.equal(s.eschaton, 0);
  assert.equal(s.horizonTotal.toString(), "0");
  assert.equal(s.horizons.toString(), "0");
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.gens[0], 0);
  assert.equal(s.verdicts[0], 2);
  assert.equal(s.firmamentEdicts[0], 5);
  assert.equal(E.relayOwned(s, "prime"), true);
  assert.ok(s.firmaments.gt(0));
  assert.ok(s.firmamentTotal.gt(0));
  assert.equal(s.firmament, 1);
});

test("a lower reset preserves Firmaments and Firmament Edicts", () => {
  const s = fresh();
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  s.firmaments = D(7);
  s.firmamentTotal = D(11);
  s.firmament = 2;
  s.firmamentEdicts[0] = 4;
  assert.ok(E.horizon(s).ok);
  assert.equal(s.firmaments.toString(), "7");
  assert.equal(s.firmamentTotal.toString(), "11");
  assert.equal(s.firmament, 2);
  assert.equal(s.firmamentEdicts[0], 4);
});

test("Firmament lifetime total amplifies Aether and spending cannot weaken it", () => {
  const s = fresh();
  s.gens[0] = 1;
  const before = E.aetherPS(s, 0);
  s.firmaments = D(100);
  s.firmamentTotal = D(100);
  const boosted = E.aetherPS(s, 0);
  assert.ok(boosted.gt(before));
  s.aether = D("1e1400");
  assert.ok(E.buyFirmamentEdict(s, 0).ok);
  assert.ok(s.firmaments.lt(D(100)));
  assert.equal(s.firmamentTotal.toString(), "100");
  assert.ok(E.aetherPS(s, 0).gt(before));
});

test("Firmament Edicts are atomic, indexed and feed every production route", () => {
  const s = fresh();
  s.aether = D("1e1400");
  s.firmaments = D("1e1400");
  s.firmamentTotal = s.firmaments;
  const first = E.firmamentEdictCost(s, 0);
  assert.ok(E.buyFirmamentEdict(s, 0).ok);
  const second = E.firmamentEdictCost(s, 0);
  assert.ok(second.aether.gt(first.aether));
  assert.ok(second.firmaments.gt(first.firmaments));
  s.aether = D(0);
  const before = s.firmaments.toString();
  assert.equal(E.buyFirmamentEdict(s, 1).ok, false);
  assert.equal(s.firmaments.toString(), before);
  assert.throws(() => E.firmamentEdictCost(fresh(), -1));
  assert.throws(() => E.firmamentEdictCost(fresh(), C.FIRMAMENT_EDICTS.length));
  assert.throws(() => E.buyFirmamentEdict(fresh(), -1));
  assert.equal(C.FIRMAMENT_EDICTS.length, 6);
  assert.ok(C.FIRMAMENT_AETHER_COST_MULT > 2);
  assert.ok(C.FIRMAMENT_COST_MULT > 2);
  for (const edict of C.FIRMAMENT_EDICTS) assert.ok(edict.power <= 2);
});

test("Firmament Edict effects reach flux, resonance, condense and reset rewards", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.resGens[0] = 10;
  const flux = E.fluxPS(s);
  const resonance = E.resonancePS(s);
  const condense = E.condenseGain(s, 0);
  const ascension = E.ascensionGain(s);
  const eschaton = E.eschatonGain(s);
  s.firmamentEdicts[1] = 3;
  s.firmamentEdicts[2] = 3;
  s.firmamentEdicts[3] = 3;
  s.firmamentEdicts[4] = 3;
  s.firmamentEdicts[5] = 3;
  assert.ok(E.fluxPS(s).gt(flux));
  assert.ok(E.resonancePS(s).gt(resonance));
  assert.ok(E.condenseGain(s, 0).gt(condense));
  assert.ok(E.ascensionGain(s).gt(ascension));
  assert.ok(E.eschatonGain(s).gt(eschaton));
});

test("a finite Firmament Edict budget is bounded", () => {
  const s = fresh();
  s.aether = D("1e1400");
  s.firmaments = D("1e1400");
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.FIRMAMENT_EDICTS.length; i++) {
      const cost = E.firmamentEdictCost(s, i);
      if (s.aether.gte(cost.aether) && s.firmaments.gte(cost.firmaments)) {
        assert.ok(E.buyFirmamentEdict(s, i).ok);
        levels++;
        bought = true;
        break;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 10000);
});

test("Firmament relay is deepest-first and preserves the old relay flags", () => {
  const s = fresh();
  s.eschatonTotal = D(C.FIRMAMENT_REQ_ESCHATON_BASE);
  s.horizonTotal = D(C.ESCHATON_REQ_HORIZON_BASE);
  s.summitTotal = D(C.HORIZON_REQ_SUMMIT_BASE);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  s.relays[E.relayIndex("horizon")] = 1;
  E.runAutomation(s, 0);
  assert.equal(s.firmament, 0, "missing Firmament relay blocks shallower resets");
  assert.equal(s.horizon, 0);
  assert.equal(s.eschaton, 0);
  s.relays[E.relayIndex("firmament")] = 1;
  E.runAutomation(s, 0);
  assert.equal(s.firmament, 1);
  assert.equal(s.eschatonTotal.toString(), "0");
  assert.equal(s.horizonTotal.toString(), "0");
});

test("v19 migration inserts Firmament before Eschaton and preserves relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 19;
  delete old.firmaments;
  delete old.firmamentTotal;
  delete old.firmament;
  delete old.firmamentEdicts;
  const legacyOrder = historicalRelays(19);
  assert.equal(legacyOrder.length, 25);
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "eschaton", "horizon", "summit", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }
  old.horizons = "7";
  old.horizonTotal = "9";
  old.horizon = 2;
  old.gens = old.gens.slice(0, 28);
  old.resGens = old.resGens.slice(0, 14);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.firmaments.toString(), "0");
  assert.equal(back.firmamentTotal.toString(), "0");
  assert.equal(back.firmament, 0);
  assert.ok(back.firmamentEdicts.every((x) => x === 0));
  assert.equal(back.horizons.toString(), "7");
  assert.equal(back.horizonTotal.toString(), "9");
  assert.equal(back.horizon, 2);
  for (const id of ["prime", "eschaton", "horizon", "summit", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(E.relayOwned(back, "firmament"), false);
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[28], 0);
  assert.equal(back.gens[29], 0);
  assert.equal(back.resGens.length, C.RES_COUNT);
  assert.equal(back.resGens[14], 0);
  assert.equal(back.resGens[15], 0);
});

test("new Firmament fields round-trip and invalid fields are sanitized", () => {
  const s = fresh();
  s.firmaments = D(42);
  s.firmamentTotal = D(100);
  s.firmament = 3;
  s.firmamentEdicts[0] = 5;
  const raw = JSON.parse(serialize(s));
  raw.firmaments = "not a number";
  raw.firmamentTotal = { m: -5, e: 3 };
  raw.firmament = -5;
  raw.firmamentEdicts = [-1, "x", null, 999, 4, 5];
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.firmaments.toString(), "0");
  assert.equal(back.firmamentTotal.toString(), "0");
  assert.equal(back.firmament, 0);
  assert.deepEqual(back.firmamentEdicts, [0, 0, 0, 999, 4, 5]);
});

test("the v19 migration preserves a complete legacy save byte-for-byte except new defaults", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 19;
  delete old.firmaments;
  delete old.firmamentTotal;
  delete old.firmament;
  delete old.firmamentEdicts;
  const before = JSON.stringify(old);
  const migrated = migrateForTest(JSON.parse(before));
  assert.equal(migrated.v, 20);
  assert.equal(migrated.firmaments, "0");
  assert.equal(migrated.firmamentTotal, "0");
  assert.equal(migrated.firmament, 0);
  assert.deepEqual(migrated.firmamentEdicts, []);
  for (const key of Object.keys(old)) {
    if (!["v", "firmaments", "firmamentTotal", "firmament", "firmamentEdicts"].includes(key)) {
      assert.deepEqual(migrated[key], old[key], key);
    }
  }
});
