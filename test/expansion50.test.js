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

function close(actual, expected, tolerance = 1e-8) {
  const scale = expected.abs().mul(tolerance).add(D("1e-30"));
  assert.ok(actual.sub(expected).abs().lte(scale), `${actual.toString()} != ${expected.toString()}`);
}

// A real post-Loom state with a source thread and two running adjacent tiers.
function routed() {
  const state = E.createState(0);
  state.loom = 1;
  state.loomshardTotal = D("1e30");
  state.loomshards = D("1e30");
  state.aether = D("1e60");
  state.spindles[0] = 2;
  state.gens[0] = 40;
  state.gens[1] = 40;
  E.syncUnlocks(state);
  return state;
}

test("save v50 adds Weft routes without changing the existing thread ladder", () => {
  assert.equal(C.SAVE_VERSION, 50);
  const state = E.createState(0);
  assert.deepEqual(state.wefts, new Array(C.GEN_COUNT).fill(0));
  assert.equal(E.UNLOCK_IDS.includes("weft"), true);
  assert.equal(E.unlockNeed("weft"), "spin a thread on the Aetheric Spindle");

  const legacy = JSON.parse(serialize(state));
  legacy.v = 49;
  delete legacy.wefts;
  legacy.loomshardTotal = { m: 3, e: 7 };
  const step = migrateForTest(legacy);
  assert.equal(step.v, 50);
  assert.deepEqual(step.wefts, new Array(C.GEN_COUNT).fill(0));
  assert.deepEqual(step.loomshardTotal, { m: 3, e: 7 });
  const loaded = deserialize(JSON.stringify(legacy));
  assert.equal(loaded.v, C.SAVE_VERSION);
  assert.deepEqual(loaded.wefts, new Array(C.GEN_COUNT).fill(0));
});

test("Weft stays locked without a real source thread and a forged flag mints nothing", () => {
  const state = E.createState(0);
  assert.equal(E.weftUnlocked(state), false);
  assert.equal(E.buyWeft(state, 1).reason, "locked");
  assert.equal(E.weftMult(state, 1).toString(), "1");

  const valid = routed();
  assert.equal(E.weftEligible(valid, 0), false);
  assert.deepEqual(E.buyWeft(valid, 0), { ok: false, reason: "eligible" });
  assert.equal(E.weftNextGain(valid, 0).toString(), "0");
  assert.equal(E.weftActive(valid, 0), false);

  const raw = JSON.parse(serialize(routed()));
  raw.spindles = new Array(C.GEN_COUNT).fill(0);
  raw.wefts = new Array(C.GEN_COUNT).fill(0);
  raw.wefts[1] = 7;
  raw.unlocks.weft = 1;
  const clean = deserialize(JSON.stringify(raw));
  assert.equal(E.weftLevel(clean, 1), 0);
  assert.equal(clean.unlocks.weft, 0);
  assert.equal(E.weftMult(clean, 1).toString(), "1");
});

test("the route formula uses source thread and finite log-depth, not a raw tower", () => {
  const state = routed();
  state.wefts[1] = 3;
  const thread = E.spindleMult(state, 0).sub(D(1));
  const depth = D(1).add(D(E.convectionDepth(state, 0)));
  const expected = D(1).add(D(C.WEFT_POWER * 3).mul(thread).mul(depth));
  close(E.weftMult(state, 1), expected);
  const before = E.genAetherOutput(state, 1);
  state.wefts[1] = 0;
  assert.ok(E.genAetherOutput(state, 1).lt(before), "the route changes target output");

  state.upg[0] = 1e9;
  state.conduits[0] = 1e9;
  state.spindles[0] = C.SPINDLE_MAX_LEVELS;
  state.wefts[1] = 1;
  assert.ok(Number.isFinite(E.convectionDepth(state, 0)));
  assert.ok(Number.isFinite(E.weftMult(state, 1).toNumber()), "deep depth stays finite");
});

test("buying a route charges Aether and Loomshards atomically and predicts its exact gain", () => {
  const state = routed();
  state.aether = D("1e15");
  state.loomshards = D("1e15");
  const cost = E.weftCost(state, 1);
  const aether = state.aether;
  const shards = state.loomshards;
  const before = E.genAetherOutput(state, 1);
  const predicted = E.weftNextGain(state, 1);
  const result = E.buyWeft(state, 1);
  assert.equal(result.ok, true);
  assert.equal(E.weftLevel(state, 1), 1);
  close(aether.sub(state.aether), cost.aether);
  close(shards.sub(state.loomshards), cost.shards);
  close(E.genAetherOutput(state, 1).sub(before), predicted);

  const noAether = routed();
  noAether.aether = D(0);
  const noAetherShards = noAether.loomshards;
  assert.equal(E.buyWeft(noAether, 1).reason, "cost");
  assert.equal(E.weftLevel(noAether, 1), 0);
  assert.equal(noAether.loomshards.toString(), noAetherShards.toString());
  const noShards = routed();
  noShards.loomshards = D(0);
  assert.equal(E.buyWeft(noShards, 1).reason, "cost");
  assert.equal(E.weftLevel(noShards, 1), 0);
});

test("both Weft prices are geometric and value per price falls at every level", () => {
  const state = routed();
  let previousAether = null;
  let previousShards = null;
  for (let level = 0; level < 6; level++) {
    state.wefts[1] = level;
    const cost = E.weftCost(state, 1);
    state.wefts[1] = level + 1;
    const next = E.weftCost(state, 1);
    close(cost.aether.mul(C.WEFT_AETHER_MULT), next.aether);
    close(cost.shards.mul(C.WEFT_SHARD_MULT), next.shards);
    state.wefts[1] = level;
    const gain = E.weftNextGain(state, 1);
    const aetherValue = gain.div(cost.aether);
    const shardValue = gain.div(cost.shards);
    if (previousAether !== null) {
      assert.ok(aetherValue.lt(previousAether), `Aether value rises at level ${level}`);
      assert.ok(shardValue.lt(previousShards), `shard value rises at level ${level}`);
    }
    previousAether = aetherValue;
    previousShards = shardValue;
  }
});

test("a predecessor thread preview includes the induced next-tier Weft gain", () => {
  const state = routed();
  state.wefts[1] = 1;
  state.loomshards = D("1e30");
  const sourceBefore = E.genAetherOutput(state, 0);
  const targetBefore = E.genAetherOutput(state, 1);
  const predicted = E.spindleNextGain(state, 0);
  assert.equal(E.buySpindle(state, 0).ok, true);
  const realised = E.genAetherOutput(state, 0).sub(sourceBefore)
    .add(E.genAetherOutput(state, 1).sub(targetBefore));
  close(realised, predicted);
});

test("threads and routes survive shallow and Loom resets", () => {
  const state = routed();
  state.wefts[1] = 2;
  state.runAether = E.ascensionReq(state);
  assert.equal(E.ascend(state).ok, true, "a shallow reset uses the real engine");
  assert.equal(E.weftLevel(state, 1), 2, "a shallow reset preserves routes");
  assert.equal(E.spindleLevel(state, 0), 2, "a shallow reset preserves threads");
  assert.equal(state.gens[0], 0, "run-scoped generator counts still reset");
  assert.equal(state.upg[0], 0, "run-scoped Upgrade depth still resets");
  state.aether = D("1e60");
  const requirement = E.loomReq(state);
  state.firmaments = requirement;
  state.firmamentTotal = requirement;
  assert.equal(E.buyWeft(state, 1).ok, true);
  const result = E.loom(state);
  assert.equal(result.ok, true);
  assert.equal(E.spindleLevel(state, 0), 2);
  assert.equal(E.weftLevel(state, 1), 3);
  assert.equal(E.weftUnlocked(state), true);
});

test("save round-trip clamps routes and removes claims without Loom evidence", () => {
  const state = routed();
  state.wefts[1] = 4;
  const loaded = deserialize(serialize(state));
  assert.equal(E.weftLevel(loaded, 1), 4);
  assert.equal(loaded.wefts.length, C.GEN_COUNT);

  const raw = JSON.parse(serialize(state));
  raw.wefts[1] = -5;
  raw.spindles[1] = 1;
  raw.wefts[2] = 1e12;
  const clamped = deserialize(JSON.stringify(raw));
  assert.equal(E.weftLevel(clamped, 1), 0);
  assert.equal(E.weftLevel(clamped, 2), C.WEFT_MAX_LEVELS);
  assert.equal(E.spindleLevel(clamped, 0), 2);

  const orphaned = JSON.parse(serialize(state));
  orphaned.wefts[2] = 4;
  const cleaned = deserialize(JSON.stringify(orphaned));
  assert.equal(E.weftLevel(cleaned, 2), 0, "an unrelated thread cannot validate a route");

  raw.loom = 0;
  raw.loomshards = { m: 0, e: 0 };
  raw.loomshardTotal = { m: 0, e: 0 };
  raw.spindles[0] = 4;
  raw.wefts[1] = 4;
  const unearned = deserialize(JSON.stringify(raw));
  assert.equal(E.spindleLevel(unearned, 0), 0);
  assert.equal(E.weftLevel(unearned, 1), 0);
});

test("Weft reads live depth without changing the established unit surcharge", () => {
  const base = routed();
  const woven = routed();
  base.wefts[1] = 1;
  woven.wefts[1] = 1;
  base.upg[0] = 10;
  woven.upg[0] = 10;
  woven.weaves = C.LATTICE_UPGRADE_CAP;
  assert.ok(E.weftMult(woven, 1).gt(E.weftMult(base, 1)));
  assert.equal(E.genUnitCost(woven, 0).toString(), E.genUnitCost(base, 0).toString());
});

test("Weft is wired into navigation, actions, tokens and reduced-motion-safe styles", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const ui = fs.readFileSync(path.join(root, "js/ui.js"), "utf8");
  const main = fs.readFileSync(path.join(root, "js/main.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /id="res-weft"/);
  assert.match(html, /id="weftSub"/);
  assert.match(ui, /"weft"/);
  assert.match(ui, /buy-weft/);
  assert.match(main, /"buy-weft"/);
  assert.match(css, /--weft:/);
  assert.match(css, /prefers-reduced-motion/);
  for (const file of ["index.html", "js/ui.js", "js/main.js", "css/style.css"]) {
    const content = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(!/Expansion\s+50/i.test(content), `${file} must not render the codename`);
  }
});
