import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(0);

/** A state where Overdrive is earned and tier `i` can be bought freely. */
const hotLive = (i = 5) => {
  const s = fresh();
  s.trans = C.OVERDRIVE_UNLOCK_TRANSCEND;
  s.echoTotal = D(1);
  s.aether = D("1e300");
  s.flux = D("1e300");
  s.resonance = D("1e300");
  s.gens[i] = 10;
  return s;
};

test("the save format is v35 and a v33 payload migrates tide charge to a fill fraction", () => {
  assert.ok(C.SAVE_VERSION >= 35);
  const s = hotLive(5);
  s.unbind = 1;
  s.tideFill[5] = 0.5;
  const v34 = JSON.parse(serialize(s));
  // Rebuild the v33 shape: absolute charge at half capacity, no heat/tideFill.
  const cap = E.tideCapacity(s, 5);
  const v33 = { ...v34, v: 33 };
  delete v33.tideFill;
  delete v33.heat;
  v33.tideCharge = new Array(C.GEN_COUNT).fill(0);
  v33.tideCharge[5] = cap.div(2).toJSON();
  const back = deserialize(JSON.stringify(v33));
  assert.ok(back, "v33 payload must load");
  assert.equal(back.v, C.SAVE_VERSION);
  assert.ok(back.heat.every((h) => h === 0), "migrated saves start cold");
  assert.ok(Math.abs(back.tideFill[5] - 0.5) < 1e-9, "half-full v33 basin keeps its fraction");
});

test("Overdrive unlocks at the first Transcendence and the flag persists", () => {
  const s = fresh();
  assert.equal(E.overdriveUnlocked(s), false);
  assert.equal(E.UNLOCK_IDS.includes("overdrive"), true);
  s.trans = 1;
  assert.equal(E.overdriveUnlocked(s), true);
  s.trans = 0;
  s.echoTotal = D("1e10");
  s.unlocks.overdrive = 1;
  const back = deserialize(serialize(s));
  assert.equal(back.unlocks.overdrive, 1, "persisted unlock flag survives save");
  assert.equal(E.overdriveUnlocked(back), true);
});

test("purchases bank heat: units, upgrades and conduits, capped", () => {
  const s = hotLive(5);
  assert.equal(E.buyGen(s, 5, 3).ok, true);
  assert.equal(E.heatOf(s, 5), 3 * C.HEAT_PER_UNIT);
  assert.equal(E.buyUpg(s, 5).ok, true);
  assert.equal(E.heatOf(s, 5), 3 + C.HEAT_PER_UPGRADE);
  assert.equal(E.buyConduit(s, 5, 1).ok, true);
  assert.equal(E.heatOf(s, 5), 3 + C.HEAT_PER_UPGRADE + C.HEAT_PER_CONDUIT);
  for (let k = 0; k < 30; k++) assert.equal(E.buyUpg(s, 5).ok, true);
  assert.equal(E.heatOf(s, 5), C.HEAT_MAX, "heat caps instead of overflowing");
});

test("heat is inert before the unlock and never feeds prices", () => {
  const s = fresh();
  s.aether = D("1e300");
  s.gens[5] = 10;
  E.buyGen(s, 5, 5);
  assert.equal(E.heatOf(s, 5), 0, "no heat banked before Transcendence");
  assert.equal(E.overdriveMult(s, 5).toString(), "1");
  const hot = hotLive(5);
  hot.heat[5] = C.HEAT_MAX;
  assert.equal(
    E.genUnitCost(hot, 5).toString(),
    E.genUnitCost({ ...hot, heat: new Array(C.GEN_COUNT).fill(0) }, 5).toString(),
    "heat does not raise unit prices"
  );
});

test("the multiplier is the bounded square-root curve", () => {
  const s = hotLive(5);
  s.heat[5] = 0;
  assert.equal(E.overdriveMult(s, 5).toString(), "1");
  s.heat[5] = 25;
  assert.equal(E.overdriveMult(s, 5).toString(), D(1).add(D(C.HEAT_POWER * 5)).toString());
  s.heat[5] = C.HEAT_MAX;
  assert.equal(E.overdriveBestMult(s).toString(), "5", "full heat is exactly x5");
});

test("heat lifts tier Aether output and its marginal value", () => {
  const s = hotLive(5);
  const cold = E.genAetherOutput(s, 5);
  s.heat[5] = C.HEAT_MAX;
  assert.equal(E.genAetherOutput(s, 5).toString(), cold.mul(5).toString());
  const hotMarginal = E.genMarginalAether(s, 5);
  s.heat[5] = 0;
  assert.equal(hotMarginal.toString(), E.genMarginalAether(s, 5).mul(5).toString());
});

test("heat decays in the tick and is wiped by every reset", () => {
  const s = hotLive(5);
  s.heat[5] = 50;
  E.tick(s, 10, 0);
  assert.equal(E.heatOf(s, 5), 50 - C.HEAT_DECAY_PER_SECOND * 10, "linear cooling");
  E.tick(s, 10000, 0);
  assert.equal(E.heatOf(s, 5), 0, "heat never goes negative");
  s.heat[5] = 80;
  s.runAether = D("1e20");
  assert.equal(E.ascend(s).ok, true);
  assert.equal(E.heatOf(s, 5), 0, "even a shallow reset lets the fire die");
});

test("a full basin dammed after shallow resets keeps its permanent level", () => {
  const s = hotLive(5);
  s.unbind = 1;
  s.essenceTotal = D(1);
  s.gens[5] = 10;
  // Fill across two short runs separated by an Ascension.
  for (let k = 0; k < 60; k++) E.tick(s, 1, k * 1000);
  s.runAether = D("1e20");
  assert.equal(E.ascend(s).ok, true);
  s.gens[5] = 10;
  s.aether = D("1e300");
  for (let k = 0; k < 600; k++) E.tick(s, 1, k * 1000);
  assert.equal(E.tideFillOf(s, 5), 1, "fill accumulated across runs completes");
  assert.equal(E.canTide(s, 5), true);
  assert.equal(E.buyTide(s, 5).ok, true);
  assert.equal(E.tideLevel(s, 5), 1);
  assert.equal(E.tideFillOf(s, 5), 0, "damming empties the basin");
});

test("tampered heat is sanitized on load", () => {
  const s = hotLive(5);
  const raw = JSON.parse(serialize(s));
  raw.heat[5] = "NaN";
  raw.heat[6] = -50;
  raw.heat[7] = 1e9;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back, "tampered save must still load");
  assert.equal(back.heat[5], 0, "NaN heat is quarantined");
  assert.equal(back.heat[6], 0, "negative heat is quarantined");
  assert.equal(back.heat[7], C.HEAT_MAX, "oversize heat clamps to the cap");
  // And an unearned save cannot claim heat at all.
  const cold = fresh();
  const rawCold = JSON.parse(serialize(cold));
  rawCold.heat[5] = 90;
  assert.equal(deserialize(JSON.stringify(rawCold)).heat[5], 0);
});

test("heat value per price falls as the tier grows", () => {
  const valueAt = (count) => {
    const s = hotLive(0);
    s.gens[0] = count;
    s.heat[0] = C.HEAT_MAX;
    return E.genMarginalAether(s, 0).div(E.genUnitCost(s, 0));
  };
  let previous = null;
  for (const count of [0, 10, 100, 1000, 100000]) {
    const value = valueAt(count);
    if (previous !== null) assert.ok(value.lt(previous), `falls at count ${count}`);
    previous = value;
  }
});

test("the Overdrive codename never appears in player-facing text", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ui = fs.readFileSync(new URL("../js/ui.js", import.meta.url), "utf8");
  assert.equal(/Expansion\s*\[?\s*34/i.test(html), false);
  assert.equal(/Expansion\s*\[?\s*34/i.test(ui), false);
});
