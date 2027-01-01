import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";
import { historicalRelays } from "./relay-fixtures.js";

const fresh = () => E.createState(0);
const finite = (value) => Number.isFinite(value.m) && !value.isNegative() && !/NaN|Infinity/.test(value.toString());

function readyLoom() {
  const s = fresh();
  s.firmamentTotal = E.loomReq(s);
  s.firmaments = s.firmamentTotal;
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  return s;
}

test("Loom is the twentieth deepest-first reset with a sharp threshold", () => {
  assert.equal(C.SAVE_VERSION, 26);
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.RESET_IDS[0], "loom");
  assert.equal(E.RESET_IDS[1], "firmament");
  assert.equal(new Set(E.RESET_IDS).size, 20);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
  assert.equal(C.RELAYS[C.RELAYS.length - 2].id, "realize");
  const generator = C.GENERATORS.find((g) => g.id === "loom");
  assert.equal(generator.name, "Infinite Loom Engine");
  assert.notEqual(generator.name, "Aetheric Loom");
  assert.equal(C.LOOM_REQ_MULT, 1e288);
  assert.ok(Math.abs(C.LOOM_GAIN_EXP * C.LOOM_MULT_EXP - 1) < 1e-12);
  const s = fresh();
  assert.equal(E.loomReq(s).toString(), D(C.LOOM_REQ_FIRMAMENT_BASE).toString());
  s.loom = 1;
  assert.equal(E.loomReq(s).div(E.loomReq(fresh())).toString(), D(C.LOOM_REQ_MULT).toString());
});

test("Loom reads lifetime Firmaments, never the spendable bank or overshoot", () => {
  const s = fresh();
  s.firmaments = E.loomReq(s).mul("1e1000");
  assert.equal(E.canLoom(s), false);
  s.firmamentTotal = E.loomReq(s);
  assert.equal(E.canLoom(s), true);
  const atThreshold = E.loomGain(s);
  s.firmamentTotal = s.firmamentTotal.mul("1e1000");
  assert.equal(E.loomGain(s).toString(), atThreshold.toString());
  assert.equal(atThreshold.toString(), "1");
});

test("lifetime Loomshards multiply Aether and spending cannot weaken it", () => {
  const s = fresh();
  const before = E.globalMult(s);
  s.loomshards = D(10);
  s.loomshardTotal = D(10);
  const earned = E.globalMult(s);
  assert.equal(earned.div(before).toString(), D(11).pow(C.LOOM_MULT_EXP).toString());
  s.loomshards = D(0);
  assert.equal(E.globalMult(s).toString(), earned.toString());
});

test("Loom Edicts charge both currencies atomically and reject bad indices", () => {
  const s = fresh();
  const cost = E.loomEdictCost(s, 0);
  s.loomshards = cost.loomshards;
  s.aether = D(0);
  const before = serialize(s);
  assert.equal(E.buyLoomEdict(s, 0).ok, false);
  assert.equal(serialize(s), before);
  s.aether = cost.aether;
  assert.equal(E.buyLoomEdict(s, 0).ok, true);
  assert.equal(s.loomEdicts[0], 1);
  assert.equal(s.aether.isZero(), true);
  assert.equal(s.loomshards.isZero(), true);
  assert.throws(() => E.loomEdictCost(s, -1), RangeError);
  assert.throws(() => E.loomEdictCost(s, C.LOOM_EDICTS.length), RangeError);
  assert.ok(finite(E.loomEdictCost(s, C.LOOM_EDICTS.length - 1).aether));
});

test("every Loom Edict effect reaches its existing production or reset route", () => {
  const base = fresh();
  base.gens[0] = 2;
  base.resGens[0] = 2;
  const aether = fresh();
  aether.gens[0] = 2;
  aether.loomEdicts[0] = 1;
  assert.equal(E.aetherPS(aether, 0).div(E.aetherPS(base, 0)).toString(), "2");

  const flux = fresh();
  flux.gens[0] = 2;
  flux.loomEdicts[1] = 1;
  assert.equal(E.fluxPS(flux).div(E.fluxPS(base)).toString(), "1.8");

  const resonance = fresh();
  resonance.resGens[0] = 2;
  resonance.loomEdicts[2] = 1;
  assert.equal(E.resonancePS(resonance).div(E.resonancePS(base)).toString(), "1.7");

  const condense = fresh();
  condense.gens[0] = 2;
  condense.loomEdicts[3] = 1;
  assert.equal(E.condenseGain(condense, 0).div(E.condenseGain(base, 0)).toString(), "1.7");

  const prestige = fresh();
  prestige.asc = 2;
  const prestigeBefore = E.ascensionGain(prestige);
  prestige.loomEdicts[4] = 1;
  assert.ok(E.ascensionGain(prestige).gt(prestigeBefore));

  const firmament = fresh();
  firmament.firmament = 1;
  const firmamentBefore = E.firmamentGain(firmament);
  firmament.loomEdicts[5] = 1;
  assert.ok(E.firmamentGain(firmament).gt(firmamentBefore));
});

test("Loom Recurrence reaches every reset reward exactly once", () => {
  const gains = [
    E.ascensionGain, E.singularityGain, E.transcendenceGain, E.convergenceGain,
    E.unbindingGain, E.realizationGain, E.confluenceGain, E.apotheosisGain,
    E.zenithGain, E.eternityGain, E.infinitudeGain, E.paragonGain, E.apexGain,
    E.ultimaGain, E.pinnacleGain, E.summitGain, E.horizonGain, E.eschatonGain,
    E.firmamentGain, E.loomGain,
  ];
  const prestige = C.LOOM_EDICTS.findIndex((track) => track.id === "prestige");
  for (const gain of gains) {
    const s = fresh();
    const before = gain(s);
    s.loomEdicts[prestige] = 2;
    assert.ok(gain(s).gt(before), `${gain.name} must respond to Loom Recurrence`);
    assert.equal(gain(s).div(before).toString(), "2", gain.name);
  }
});

test("Loom reset wipes lower cycles but preserves permanent investments", () => {
  const s = readyLoom();
  s.resonance = D(50);
  s.resUpg[0] = 2;
  s.conduits[0] = 3;
  s.laws[0] = 4;
  s.firmamentEdicts[0] = 5;
  s.loomEdicts[0] = 6;
  s.weaves = 7;
  s.tethers[1] = 2;
  s.relays[E.relayIndex("loom")] = 1;
  s.stardust = D(9);
  s.eschatonTotal = D(10);
  s.firmament = 4;
  const result = E.loom(s);
  assert.equal(result.ok, true);
  assert.equal(s.loom, 1);
  assert.equal(s.loomshards.toString(), "1");
  assert.equal(s.loomshardTotal.toString(), "1");
  assert.equal(s.firmaments.isZero(), true);
  assert.equal(s.firmamentTotal.isZero(), true);
  assert.equal(s.firmament, 0);
  assert.equal(s.eschatonTotal.isZero(), true);
  assert.equal(s.stardust.isZero(), true);
  assert.equal(s.resonance.toString(), "50");
  assert.equal(s.resUpg[0], 2);
  assert.equal(s.conduits[0], 3);
  assert.equal(s.laws[0], 4);
  assert.equal(s.firmamentEdicts[0], 5);
  assert.equal(s.loomEdicts[0], 6);
  assert.equal(s.weaves, 7);
  assert.equal(s.tethers[1], 2);
  assert.equal(s.relays[E.relayIndex("loom")], 1);
});

test("a failed Loom reset is atomic", () => {
  const s = fresh();
  s.firmamentTotal = E.loomReq(s).div(2);
  const before = serialize(s);
  assert.deepEqual(E.loom(s), { ok: false, reason: "requirement" });
  assert.equal(serialize(s), before);
});

test("the Loom Relay fires deepest-first and a missing relay blocks Firmament", () => {
  const s = readyLoom();
  s.relays[E.relayIndex("loom")] = 1;
  s.relays[E.relayIndex("firmament")] = 1;
  assert.equal(E.deepestReadyReset(s), "loom");
  assert.equal(E.runAutomation(s, 1000), 1);
  assert.equal(s.loom, 1);
  assert.equal(s.firmamentTotal.isZero(), true);

  const blocked = readyLoom();
  blocked.eschatonTotal = E.firmamentReq(blocked);
  blocked.relays[E.relayIndex("firmament")] = 1;
  E.runAutomation(blocked, 1000);
  assert.equal(blocked.loom, 0);
  assert.equal(blocked.firmament, 0);
  assert.equal(blocked.firmamentTotal.gt(0), true);
});

test("purchase-only automation never fires a ready Loom", () => {
  const empty = readyLoom();
  const before = serialize(empty);
  assert.equal(E.runAutomation(empty, 1000), 0);
  assert.equal(serialize(empty), before);

  const s = readyLoom();
  s.relays[E.relayIndex("gen")] = 1;
  s.aether = D("1e1000");
  s.lifeAether = s.aether;
  const requirement = s.firmamentTotal;
  assert.equal(E.runAutomation(s, 1000), 1);
  assert.equal(s.gens[0], 10, "the purchase relay still runs");
  assert.equal(s.loom, 0);
  assert.equal(s.firmamentTotal.toString(), requirement.toString());
});

test("the Loom Relay is bought with banked Loomshards only once", () => {
  const s = fresh();
  s.loomshards = D(1);
  assert.equal(E.buyRelay(s, "loom").ok, true);
  assert.equal(s.loomshards.isZero(), true);
  assert.equal(E.relayOwned(s, "loom"), true);
  assert.deepEqual(E.buyRelay(s, "loom"), { ok: false, reason: "owned" });
});

test("save round-trip preserves Loom fields and the v25 relay flags by identity", () => {
  const s = readyLoom();
  assert.equal(E.loom(s).ok, true);
  // Buying the relay and shop can empty the bank; the lifetime record must
  // still prove that Loom was earned and keep its investments/disclosure alive.
  s.loomshards = D(0);
  s.loomEdicts[2] = 3;
  s.relays[E.relayIndex("loom")] = 1;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.loom, 1);
  assert.equal(back.loomshards.toString(), "0");
  assert.equal(back.loomshardTotal.toString(), "1");
  assert.equal(back.loomEdicts[2], 3);
  assert.equal(E.relayOwned(back, "loom"), true);

  const old = JSON.parse(serialize(fresh()));
  old.v = 25;
  delete old.loomshards;
  delete old.loomshardTotal;
  delete old.loom;
  delete old.loomEdicts;
  const historical = historicalRelays(25);
  old.relays = historical.map((r, i) => (i % 3 === 0 ? 1 : 0));
  const migrated = migrateForTest(old);
  assert.equal(migrated.v, 26);
  assert.equal(migrated.relays.length, C.RELAYS.length);
  const loaded = deserialize(JSON.stringify(old));
  assert.ok(loaded);
  for (const [i, relay] of historical.entries()) {
    assert.equal(E.relayOwned(loaded, relay.id), i % 3 === 0, relay.id);
  }
  assert.equal(E.relayOwned(loaded, "loom"), false);
});

test("v20 migration preserves every relay by its frozen historical identity", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 20;
  const historical = [
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "firmament",
    "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex", "paragon",
    "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ];
  old.relays = historical.map((_, i) => i % 2);
  const migrated = migrateForTest(old);
  const expected = [...historical.slice(0, 7), "lattice", ...historical.slice(7)];
  assert.equal(migrated.relays.length, 27);
  for (const [i, id] of expected.entries()) {
    const source = historical.indexOf(id);
    assert.equal(migrated.relays[i], id === "lattice" ? 0 : old.relays[source], id);
  }
});

test("forged Loom claims are pruned instead of revealing or automating the layer", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.loom = 9;
  raw.loomEdicts = new Array(C.LOOM_EDICTS.length).fill(4);
  raw.unlocks.loomshards = 1;
  raw.unlocks.loomEdicts = 1;
  raw.relays[E.relayIndex("loom")] = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.loom, 0);
  assert.ok(back.loomEdicts.every((level) => level === 0));
  assert.equal(back.unlocks.loomshards, 0);
  assert.equal(back.unlocks.loomEdicts, 0);
  assert.equal(E.relayOwned(back, "loom"), false);
});

test("googology-scale Loom requirements and multipliers stay finite", () => {
  const s = fresh();
  s.loom = 1000;
  assert.ok(finite(E.loomReq(s)));
  assert.ok(finite(E.loomGain(s)));
  s.loomshardTotal = D("1e100000");
  s.loomshards = D("1e100000");
  assert.ok(finite(E.globalMult(s)));
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.ok(finite(back.loomshardTotal));
});
