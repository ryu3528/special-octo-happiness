import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// A Liturgy-eligible state with live production but a small Aether balance so
// that a single tick's delta is still visible in the Decimal mantissa.
function offeredState() {
  const state = E.createState();
  state.zenith = 1;
  state.zeniths = D("1e10");
  state.zenithTotal = D("1e10");
  state.aether = D(0);
  state.gens[0] = 1;
  E.syncUnlocks(state);
  return state;
}

// A Liturgy-eligible state with a huge Aether bank so buyLiturgy tests can
// actually charge the geometric price. Not suitable for tick-level assertions
// at this scale: the Decimal mantissa swallows the delta.
function richState() {
  const state = E.createState();
  state.zenith = 1;
  state.zeniths = D("1e10");
  state.zenithTotal = D("1e10");
  state.aether = D("1e500");
  state.gens[0] = 1;
  E.syncUnlocks(state);
  return state;
}

// ---- schema, migration and validation ------------------------------------

test("the Liturgy is a real mechanic, not a cosmetic label", () => {
  const state = E.createState();
  assert.equal(E.liturgyUnlocked(state), false, "locked before Zenith");
  assert.equal(E.liturgyLevel(state), 0);
  assert.equal(E.liturgyRate(state), 0);
  assert.equal(E.liturgyTitheOf(state).toNumber(), 0);
  assert.equal(E.liturgyDepth(state).toNumber(), 0);
  assert.equal(E.liturgyPrestige(state).toNumber(), 1);
  const rateSet = E.setLiturgyRate(state, 2);
  assert.equal(rateSet.ok, false, "cannot pick a rate without an earned crown");
  assert.equal(rateSet.reason, "locked");
  const buy = E.buyLiturgy(state);
  assert.equal(buy.ok, false, "cannot consecrate without an earned crown");
  assert.equal(buy.reason, "locked");
});

test("the Liturgy unlocks at the first earned Zenith and a Silent rate keeps production exact", () => {
  const state = offeredState();
  assert.ok(E.liturgyUnlocked(state), "unlocked after the first Zenith");
  // Silent rate keeps the primary stream exact: every tick's Aether lands in
  // the bank, runAether and lifeAether with no diversion.
  const aetherPS = E.aetherPS(state);
  assert.ok(aetherPS.gt(0), "state has live production");
  const before = state.aether;
  E.tick(state, 1);
  const silentDelta = state.aether.sub(before);
  assert.ok(silentDelta.gt(0), "Silent rate keeps the whole stream");
  assert.equal(E.liturgyTitheOf(state).toNumber(), 0, "Silent rate burns nothing");
});

test("the offering rate diverts production onto the Censer every tick", () => {
  const state = offeredState();
  const r = E.setLiturgyRate(state, 2);
  assert.equal(r.ok, true);
  assert.equal(r.index, 2);
  assert.equal(r.rate, 0.25);
  const before = state.aether;
  E.tick(state, 1);
  const kept = state.aether.sub(before);
  const offered = E.liturgyTitheOf(state);
  assert.ok(kept.gt(0), "a share lands in the bank");
  assert.ok(offered.gt(0), "a share burns on the Censer");
  const rate = E.liturgyRate(state);
  const ratio = offered.div(kept.add(offered));
  assert.ok(Math.abs(ratio.toNumber() - rate) < 1e-6,
    `offered fraction matches rate (got ${ratio.toNumber()}, rate ${rate})`);
});

test("the prestige voice is linear in level and log-depth, bounded at every scale", () => {
  const state = offeredState();
  E.setLiturgyRate(state, 2);
  E.tick(state, 1);
  assert.ok(E.liturgyDepth(state).gt(0));
  // Level zero voices nothing even with a live offering.
  assert.equal(E.liturgyPrestige(state).toNumber(), 1, "no level means no voice");
  // Buy one level out of a topped-up bank and confirm the voice climbs.
  state.aether = D("1e500");
  const r = E.buyLiturgy(state);
  assert.equal(r.ok, true);
  assert.ok(E.liturgyPrestige(state).gt(1), "one level + live offering voices above ×1");
  // The log-depth is bounded by the tamper guard no matter how big the offering.
  state.liturgyTithe = D("1e1000000");
  assert.ok(E.liturgyDepth(state).lte(C.LITURGY_DEPTH_MAX));
});

test("buying a level is dual-priced in Aether and banked Zeniths", () => {
  const state = richState();
  const cost = E.liturgyCost(state);
  assert.ok(cost.aether.gt(0) && cost.zeniths.gt(0), "both prices are charged");
  state.aether = D("1e400");
  const brokeAether = E.buyLiturgy(state);
  assert.equal(brokeAether.ok, false);
  assert.equal(brokeAether.reason, "cost");
  state.aether = D("1e500");
  state.zeniths = D(0);
  const brokeZeniths = E.buyLiturgy(state);
  assert.equal(brokeZeniths.ok, false);
  assert.equal(brokeZeniths.reason, "cost");
  state.zeniths = D("1e20");
  const ok = E.buyLiturgy(state);
  assert.equal(ok.ok, true);
  assert.equal(E.liturgyLevel(state), 1);
});

test("Eternity burns the offering into prestige and returns the ledger to zero", () => {
  const state = offeredState();
  E.setLiturgyRate(state, 2);
  // Fill the Censer with a big offering via ticks.
  for (let i = 0; i < 5; i++) E.tick(state, 10);
  const offered = E.liturgyTitheOf(state);
  assert.ok(offered.gt(0), "the Censer has an offering");
  // Force an Eternity-qualifying Zenith total to cross the gate.
  state.zenithTotal = D("1e40");
  state.zeniths = D("1e30");
  const can = E.canEternity(state);
  assert.ok(can, "Eternity must be reachable once the gate is cleared");
  const r = E.eternity(state);
  assert.equal(r.ok, true);
  assert.equal(E.liturgyTitheOf(state).toNumber(), 0, "the offering is burnt by the reset");
  assert.equal(E.liturgyLevel(state), 0, "levels reset to zero without a purchase");
  assert.equal(E.liturgyRate(state), 0.25, "the rate is persisted");
});

test("Zenith neither reads nor burns the offering", () => {
  const state = offeredState();
  E.setLiturgyRate(state, 2);
  // Fill the Censer with an offering and record the Zenith gain.
  for (let i = 0; i < 3; i++) E.tick(state, 10);
  const offered = E.liturgyTitheOf(state);
  assert.ok(offered.gt(0), "Censer has an offering");
  state.luminaries = D(0);
  state.luminaryTotal = D("1e80");
  const baseGain = E.zenithGain(state);
  // Now light the Censer even harder and compare the same Zenith gain.
  for (let i = 0; i < 30; i++) E.tick(state, 10);
  assert.ok(E.liturgyTitheOf(state).gt(offered), "the offering grew");
  state.luminaries = D(0);
  state.luminaryTotal = D("1e80");
  const withMoreOffering = E.zenithGain(state);
  assert.equal(baseGain.toString(), withMoreOffering.toString(),
    "the offering must not bootstrap the Zenith reward");
  // The reset itself also does not burn the offering: it is preserved for the
  // next crown in the chain.
  const beforeOffering = E.liturgyTitheOf(state);
  assert.ok(E.canZenith(state), "Zenith is reachable");
  const r = E.zenith(state);
  assert.equal(r.ok, true);
  const kept = E.liturgyTitheOf(state);
  assert.equal(beforeOffering.toString(), kept.toString(),
    "Zenith leaves the offering on the altar for the next crown");
});

test("the save migration from v47 to v48 adds the Liturgy fields and keeps every other field", () => {
  const migrated = migrateForTest({
    v: 47,
    aether: { m: 1, e: 100 },
    flux: { m: 1, e: 0 },
    resonance: { m: 1, e: 0 },
    runAether: { m: 1, e: 0 },
    lifeAether: { m: 1, e: 0 },
    zeniths: { m: 1, e: 0 },
    zenithTotal: { m: 1, e: 0 },
    zenith: 1,
    reliquary: 0,
    chronicle: 0,
    recurrence: 0,
    turns: 0,
  });
  assert.equal(migrated.v, 48);
  assert.equal(migrated.liturgy, 0);
  assert.equal(migrated.liturgyRate, 0);
  assert.deepEqual(migrated.liturgyTithe, { m: 0, e: 0 });
  assert.equal(migrated.zenith, 1, "the existing Zenith record is preserved");
  assert.equal(migrated.recurrence, 0, "the existing Recurrence ledger is preserved");
});

test("a forged Liturgy level in a save is dropped without an earned crown", () => {
  const fake = {
    v: C.SAVE_VERSION,
    aether: { m: 1, e: 100 },
    flux: { m: 0, e: 0 },
    resonance: { m: 0, e: 0 },
    runAether: { m: 0, e: 0 },
    lifeAether: { m: 0, e: 0 },
    zeniths: { m: 0, e: 0 },
    zenithTotal: { m: 0, e: 0 },
    zenith: 0,
    reliquary: 0,
    chronicle: 0,
    recurrence: 0,
    turns: 0,
    liturgy: 99,
    liturgyRate: 3,
    liturgyTithe: { m: 1, e: 100 },
  };
  const loaded = deserialize(JSON.stringify(fake));
  assert.ok(loaded);
  assert.equal(loaded.liturgy, 0, "forged level dropped without the crown");
  assert.equal(loaded.liturgyRate, C.LITURGY_DEFAULT_RATE);
  assert.equal(loaded.liturgyTithe.toNumber(), 0, "forged tithe dropped without the crown");
  assert.equal(loaded.unlocks.liturgy, 0);
});

test("a legitimate Liturgy level survives a round-trip through serialize/deserialize", () => {
  const state = offeredState();
  E.setLiturgyRate(state, 2);
  for (let i = 0; i < 5; i++) E.tick(state, 10);
  assert.ok(E.liturgyTitheOf(state).gt(0));
  // Now give it enough Aether to actually buy a level.
  state.aether = D("1e500");
  const r = E.buyLiturgy(state);
  assert.equal(r.ok, true);
  const json = serialize(state);
  const loaded = deserialize(json);
  assert.ok(loaded);
  assert.equal(loaded.liturgy, 1);
  assert.equal(loaded.liturgyRate, 2);
  assert.ok(loaded.liturgyTithe.gt(0));
  assert.equal(E.liturgyLevel(loaded), 1);
  assert.equal(E.liturgyRate(loaded), 0.25);
});

// ---- UI surface and narrative hygiene -----------------------------------

test("the Liturgy does not mention its internal expansion number anywhere in the UI", () => {
  for (const file of ["js/ui.js", "js/main.js", "index.html", "css/style.css"]) {
    const content = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(!/Expansion 48/i.test(content),
      `${file} must not surface the internal expansion number in the game UI`);
  }
});

test("the Liturgy header tile and tab are wired through the real registries", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(/id="res-liturgy"/.test(html), "header tile id exists");
  const ui = fs.readFileSync(path.join(root, "js/ui.js"), "utf8");
  assert.ok(/liturgyTile/.test(ui), "UI resolves the liturgy tile");
  assert.ok(/res-liturgy/.test(ui), "UI references the header tile id");
  assert.ok(/"liturgy"/.test(ui), "liturgy is a registered section id");
  assert.ok(/_liturgy\(\)/.test(ui), "liturgy has a render method");
  assert.ok(/buy-liturgy/.test(ui) || /buy-liturgy/.test(fs.readFileSync(path.join(root, "js/main.js"), "utf8")),
    "buy-liturgy action handler exists");
  assert.ok(/set-liturgy-rate/.test(ui) || /set-liturgy-rate/.test(fs.readFileSync(path.join(root, "js/main.js"), "utf8")),
    "set-liturgy-rate action handler exists");
});

test("the Liturgy is included in the UNLOCK_IDS and exposes label/need helpers", () => {
  assert.ok(E.UNLOCK_IDS.includes("liturgy"));
  assert.equal(E.unlockLabel("liturgy"), "Aetheric Liturgy");
  assert.equal(typeof E.unlockNeed("liturgy"), "string");
});

test("the Liturgy does not leak into the Zenith reward chain", () => {
  // With the same unlock state and luminaries, comparing Zenith gain across
  // two different offering levels must be identical: the Liturgy multiplies
  // only Eternity and deeper, never the Zenith payout.
  const state = E.createState();
  state.aether = D("1e500");
  state.gens[0] = 1;
  state.zenith = 1;
  state.zeniths = D("1e10");
  state.luminaries = D(0);
  state.luminaryTotal = D("1e30");
  E.syncUnlocks(state);
  E.setLiturgyRate(state, 2);
  const base = E.zenithGain(state);
  // Fill the Censer hard and re-check.
  for (let i = 0; i < 100; i++) E.tick(state, 10);
  assert.ok(E.liturgyTitheOf(state).gt(0), "the Censer has an offering");
  state.luminaries = D(0);
  state.luminaryTotal = D("1e30");
  const withOffering = E.zenithGain(state);
  assert.equal(base.toString(), withOffering.toString(),
    "the offering must not bootstrap the Zenith reward");
});
