/**
 * Headless balance simulator. Plays the game with a simple greedy strategy and
 * reports pacing. Run: npm run simulate
 *
 * Strategy each decision step:
 *   1. buy the cheapest affordable generator upgrade,
 *   2. else buy the generator with the best aether-per-cost,
 *   3. buy an amplifier whenever affordable,
 *   4. ascend / collapse whenever possible.
 */

import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";

const STEP = 5; // simulated seconds per decision
const MAX_SECONDS = 60 * 60 * 24 * 7; // one simulated week
const milestones = [];
const seen = new Set();

function note(label, t, s) {
  if (seen.has(label)) return;
  seen.add(label);
  milestones.push({ label, t, aether: s.lifeAether, asc: s.asc, sing: s.sing });
}

function bestGenerator(s) {
  let best = -1;
  let bestRatio = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const cost = E.genUnitCost(s, i);
    if (s.aether.lt(cost)) continue;
    const out = D(C.GENERATORS[i].aether).mul(D(C.UPG_POWER).pow(s.upg[i]));
    const ratio = out.div(cost);
    if (ratio.gt(bestRatio)) {
      bestRatio = ratio;
      best = i;
    }
  }
  return best;
}

function cheapestUpgrade(s) {
  let best = -1;
  let bestCost = null;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (s.gens[i] === 0) continue;
    const cost = E.upgCost(s, i);
    if (s.aether.lt(cost)) continue;
    if (bestCost === null || cost.lt(bestCost)) {
      bestCost = cost;
      best = i;
    }
  }
  return best;
}

const s = E.createState(0);
let t = 0;
note("start", 0, s);

while (t < MAX_SECONDS) {
  E.tick(s, STEP, t * 1000);
  // model an actively clicking player (~1 harvest per second)
  const cg = E.clickGain(s, t * 1000).mul(STEP);
  s.aether = s.aether.add(cg);
  s.runAether = s.runAether.add(cg);
  s.lifeAether = s.lifeAether.add(cg);
  t += STEP;

  if (E.canSingularity(s)) {
    E.singularity(s);
    note(`singularity #${s.sing}`, t, s);
  }
  if (E.canAscend(s)) {
    E.ascend(s);
    note(`ascension #${s.asc}`, t, s);
  }

  // buy amplifier whenever possible
  let guard = 0;
  while (E.buyAmp(s).ok && guard++ < 1000) {
    /* spend */
  }

  const u = cheapestUpgrade(s);
  if (u >= 0) E.buyUpg(s, u);
  else {
    const g = bestGenerator(s);
    if (g >= 0) E.buyGen(s, g, 1);
  }

  if (s.gens[0] > 0) note("first generator", t, s);
  if (s.upg.some((x) => x > 0)) note("first upgrade", t, s);
  if (s.amp > 0) note("first amplifier", t, s);
  if (s.stardust.gt(0)) note("first stardust", t, s);
  if (s.cores.gt(0)) note("first cores", t, s);
}

const fmt = (sec) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
};

console.log("=== Aetherbound balance simulation ===");
for (const m of milestones) {
  console.log(
    `${m.label.padEnd(22)} ${fmt(m.t).padStart(9)}  lifeAether=${m.aether.toString()}  asc=${m.asc} sing=${m.sing}`
  );
}
console.log("\nFinal state:");
console.log("  aether/s      ", E.aetherPS(s, t * 1000).toString());
console.log("  flux/s        ", E.fluxPS(s).toString());
console.log("  stardust      ", s.stardust.toString());
console.log("  cores         ", s.cores.toString());
console.log("  asc / sing    ", s.asc, "/", s.sing);
console.log("  lifetime      ", s.lifeAether.toString());

// Stagnation check: with no prestige available, income growth must slow.
const check = E.createState(0);
check.gens = new Array(C.GEN_COUNT).fill(50);
check.aether = D(1e12);
const before = E.aetherPS(check, 0);
let bought = 0;
for (let i = 0; i < C.GEN_COUNT; i++) while (E.buyUpg(check, i).ok) bought++;
const after = E.aetherPS(check, 0);
console.log("\nStagnation check:");
console.log("  upgrades bought with 1e12 aether:", bought);
console.log("  production before/after:", before.toString(), "->", after.toString());
console.log("  ratio:", after.div(before).toString(), "(finite => income stagnates)");
