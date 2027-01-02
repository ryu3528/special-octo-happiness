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

// A post-Loom state: the Spindle is open, the bank is large enough for exact
// price checks, and tier 0 has a live output so gains are observable.
function loomState() {
  const state = E.createState();
  state.loom = 1;
  state.loomshardTotal = D("1e30");
  state.loomshards = D("1e30");
  state.aether = D("1e60");
  state.gens[0] = 40;
  E.syncUnlocks(state);
  return state;
}

test("the Spindle stays locked until the first Loom and is exposed in the unlock registry", () => {
  const state = E.createState();
  state.gens[0] = 40;
  E.syncUnlocks(state);
  assert.equal(E.spindleUnlocked(state), false);
  assert.equal(E.buySpindle(state, 0).reason, "locked");
  assert.ok(E.UNLOCK_IDS.includes("spindle"));
  assert.match(E.unlockNeed("spindle"), /Aetheric Loom/);
  const loomed = loomState();
  assert.equal(E.spindleUnlocked(loomed), true);
});

test("a thread multiplies its tier linearly in level and by the tier's milestone steps", () => {
  const state = loomState();
  state.spindles[0] = 1;
  const one = E.spindleMult(state, 0).sub(1);
  assert.ok(one.gt(0), "first thread must pay out");
  state.spindles[0] = 4;
  const four = E.spindleMult(state, 0).sub(1);
  assert.ok(four.sub(one.mul(4)).abs().lt(one.mul(1e-9)), "payoff is exactly linear in level");
  // Zero threads and a locked layer both multiply by exactly one.
  state.spindles[0] = 0;
  assert.equal(E.spindleMult(state, 0).toString(), D(1).toString());
  const bare = E.createState();
  bare.spindles[0] = 9;
  E.syncUnlocks(bare);
  assert.equal(E.spindleMult(bare, 0).toString(), D(1).toString());
});

test("buying a thread charges exactly its Loomshard price and touches no Aether", () => {
  const state = loomState();
  // A bank the price can be subtracted from within the Decimal mantissa.
  state.loomshards = D("1e20");
  const before = state.loomshards;
  const aether = state.aether;
  const cost = E.spindleCost(state, 0).shards;
  const result = E.buySpindle(state, 0);
  assert.equal(result.ok, true);
  assert.equal(E.spindleLevel(state, 0), 1);
  assert.ok(before.sub(state.loomshards).sub(cost).abs().lt(cost.mul(1e-9)));
  assert.equal(state.aether.toString(), aether.toString());
  // An empty bank refuses the purchase and leaves the level unchanged.
  state.loomshards = D(0);
  assert.equal(E.buySpindle(state, 0).reason, "cost");
  assert.equal(E.spindleLevel(state, 0), 1);
});

test("the shard price is geometric and the gain per shard falls at every level", () => {
  const state = loomState();
  let previousValue = null;
  for (let level = 0; level < 6; level++) {
    state.spindles[0] = level;
    const cost = E.spindleCost(state, 0).shards;
    const value = E.spindleNextGain(state, 0).div(cost);
    state.spindles[0] = level + 1;
    const ratio = E.spindleCost(state, 0).shards.div(cost);
    assert.ok(Math.abs(ratio.toNumber() - C.SPINDLE_SHARD_MULT) < 1e-6, `price ratio at level ${level}`);
    if (previousValue !== null) assert.ok(value.lt(previousValue), `value falls at level ${level}`);
    previousValue = value;
    state.spindles[0] = level;
  }
});

test("spindleNextGain is the exact Aether/s added by buying the next thread", () => {
  const state = loomState();
  state.spindles[0] = 2;
  const before = E.genAetherOutput(state, 0);
  const gain = E.spindleNextGain(state, 0);
  assert.equal(E.buySpindle(state, 0).ok, true);
  const after = E.genAetherOutput(state, 0);
  const realised = after.sub(before);
  assert.ok(gain.gt(0));
  assert.ok(realised.sub(gain).abs().div(gain).lt(1e-9), "predicted gain matches the live output");
});

test("threads survive a Loom reset and the Loomshard bank is the only thing they spend", () => {
  const state = loomState();
  state.spindles[0] = 3;
  state.firmaments = D("1e40");
  state.firmamentTotal = D("1e40");
  const result = E.loom(state);
  assert.ok(result !== undefined);
  assert.equal(E.spindleLevel(state, 0), 3, "threads are permanent across Loom");
  assert.equal(E.spindleUnlocked(state), true);
});

test("a save round-trips its threads and a forged payload without a Loom cannot claim them", () => {
  const state = loomState();
  state.spindles[2] = 5;
  const loaded = deserialize(serialize(state));
  assert.equal(loaded.spindles[2], 5);
  assert.equal(loaded.spindles.length, C.GEN_COUNT);

  const forged = JSON.parse(serialize(E.createState()));
  forged.spindles = new Array(C.GEN_COUNT).fill(7);
  forged.unlocks = { ...(forged.unlocks || {}), spindle: 1 };
  const clean = deserialize(JSON.stringify(forged));
  assert.equal(clean.spindles.every((n) => n === 0), true, "no threads without Loom evidence");
  assert.equal(clean.unlocks.spindle, 0);
});

test("loaded thread levels are clamped: negatives and oversized counts are quarantined", () => {
  const state = loomState();
  const raw = JSON.parse(serialize(state));
  raw.spindles = new Array(C.GEN_COUNT).fill(0);
  raw.spindles[0] = -5;
  raw.spindles[1] = 1e12;
  const loaded = deserialize(JSON.stringify(raw));
  assert.equal(loaded.spindles[0], 0);
  assert.equal(loaded.spindles[1], C.SPINDLE_MAX_LEVELS);
});

test("v48 -> v49 migration adds a zeroed thread ladder without touching older fields", () => {
  const legacy = JSON.parse(serialize(E.createState()));
  legacy.v = 48;
  delete legacy.spindles;
  legacy.aether = { m: 3, e: 7 };
  const migrated = migrateForTest(legacy);
  assert.equal(migrated.v, 49);
  assert.equal(migrated.spindles.length, C.GEN_COUNT);
  assert.ok(migrated.spindles.every((n) => n === 0));
  assert.deepEqual(migrated.aether, { m: 3, e: 7 });
});

test("the Spindle is wired into the header, the Permanent registry and the delegated actions", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const ui = fs.readFileSync(path.join(root, "js/ui.js"), "utf8");
  const main = fs.readFileSync(path.join(root, "js/main.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /id="res-spindle"/);
  assert.match(html, /id="spindleSub"/);
  assert.match(ui, /"spindle"/);
  assert.match(ui, /buy-spindle/);
  assert.match(main, /"buy-spindle"/);
  assert.match(css, /--spindle:/);
  assert.match(css, /prefers-reduced-motion/);
});

test("no internal expansion label reaches the game UI", () => {
  for (const file of ["index.html", "js/ui.js", "js/main.js", "css/style.css"]) {
    const content = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(!/Expansion 49/i.test(content), `${file} must not render the codename`);
  }
});
