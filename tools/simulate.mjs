/**
 * Headless balance simulator. Plays the game the way it is actually played —
 * manual purchases and manual resets until Relays take over, then the real
 * `runAutomation` at the real 10 Hz tick rate — and reports pacing.
 *
 * Run: npm run simulate              (one simulated day)
 *      SIM_SECONDS=259200 npm run simulate   (a simulated week; runtime grows
 *        roughly with the number of automation steps and thirty generator tiers)
 *      TRACE=1 npm run simulate              (per-Convergence trace)
 *      SIM_WEAVE=0 npm run simulate          (measures the run without the
 *                                             Aetheric Lattice weaving)
 *      SIM_KEYSTONE=0 npm run simulate       (measures the run without the
 *                                             Lattice Keystones)
 */

import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";

// Ten-second decision batches retain the established pacing methodology.
// The ten sub-ticks still use one-second production and automation intervals,
// matching the live game loop rather than applying a whole batch at once.
const STEP = Number(process.env.SIM_STEP || 10);
const MAX_SECONDS = Number(process.env.SIM_SECONDS || 60 * 60 * 24);
const TICKS_PER_STEP = 10; // preserve the ten-Hz automation cadence of live play
const WEAVE = process.env.SIM_WEAVE !== "0"; // SIM_WEAVE=0 measures the run without the Lattice
const KEYSTONE = process.env.SIM_KEYSTONE !== "0"; // SIM_KEYSTONE=0 measures the run without Keystones
const keystoneTimes = [];
const milestones = [];
const seen = new Set();
const convTimes = [];
const confluenceTimes = [];
const zenithTimes = [];
const eternityTimes = [];
const infinitudeTimes = [];
const paragonTimes = [];
const apexTimes = [];
const ultimaTimes = [];
const pinnacleTimes = [];
const summitTimes = [];
const horizonTimes = [];
const eschatonTimes = [];
const firmamentTimes = [];
const weaveTimes = [];
let lastEschaton = 0;
let lastFirmament = 0;
let lastSummit = 0;
let lastHorizon = 0;
let lastApex = 0;
let lastUltima = 0;
let lastPinnacle = 0;
let lastParagon = 0;
let lastConv = 0;
let lastUnbind = 0;
let lastRealize = 0;
let lastConfluence = 0;
let lastZenith = 0;
let lastEternity = 0;
let lastInfinitude = 0;
const maxGens = new Array(C.GEN_COUNT).fill(0);

function note(label, t, s) {
  if (seen.has(label)) return;
  seen.add(label);
    milestones.push({ label, t, aether: s.lifeAether, asc: s.asc, sing: s.sing, trans: s.trans, conv: s.conv, unbind: s.unbind, realize: s.realize, confluence: s.confluence, apotheosis: s.apotheosis, zenith: s.zenith, eternity: s.eternity, infinitude: s.infinitude, paragon: s.paragon, apex: s.apex, ultima: s.ultima, pinnacle: s.pinnacle, summit: s.summit, horizon: s.horizon, eschaton: s.eschaton, firmament: s.firmament });
}

function trackGenerators(s, t) {
  for (let i = 0; i < C.GEN_COUNT; i++) maxGens[i] = Math.max(maxGens[i], s.gens[i]);
  if (s.gens[8] > 0) note("first horizon generator", t, s);
  if (s.gens[9] > 0) note("first paradox engine", t, s);
  if (s.gens[10] > 0) note("first recursion spire", t, s);
  if (s.gens[11] > 0) note("first omega bloom", t, s);
  if (s.gens[12] > 0) note("first ascendant forge", t, s);
  if (s.gens[13] > 0) note("first infinite loom", t, s);
  if (s.gens[14] > 0) note("first aleph cascade", t, s);
  if (s.gens[15] > 0) note("first absolute monolith", t, s);
  if (s.gens[16] > 0) note("first ouroboros reactor", t, s);
  if (s.gens[17] > 0) note("first boundless spire", t, s);
  if (s.gens[18] > 0) note("first diagonal engine", t, s);
  if (s.gens[19] > 0) note("first ackermann reactor", t, s);
  if (s.gens[20] > 0) note("first busy beaver engine", t, s);
  if (s.gens[21] > 0) note("first goodstein reactor", t, s);
  if (s.gens[22] > 0) note("first hydra reactor", t, s);
  if (s.gens[23] > 0) note("first graham engine", t, s);
  if (s.gens[24] > 0) note("first TREE function engine", t, s);
  if (s.gens[25] > 0) note("first rayo generator", t, s);
  if (s.gens[26] > 0) note("first strong critical graph", t, s);
  if (s.gens[27] > 0) note("first loader number engine", t, s);
  if (s.gens[28] > 0) note("first fish number engine", t, s);
  if (s.gens[29] > 0) note("first xi function reactor", t, s);
  if (s.gens[27] > 0) note("first loader number engine", t, s);
}

function bestGenerator(s) {
  let best = -1;
  let bestRatio = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const cost = E.genUnitCost(s, i);
    if (s.aether.lt(cost)) continue;
    // Marginal value from the engine's single output helper, so the simulator
    // ranks tiers exactly the way the relays do (count milestones included).
    const ratio = E.genMarginalAether(s, i).div(cost);
    if (ratio.gt(bestRatio)) {
      bestRatio = ratio;
      best = i;
    }
  }
  return best;
}

function bestResonator(s) {
  let best = -1;
  let bestRatio = D(0);
  for (let i = 0; i < C.RES_COUNT; i++) {
    const cost = E.resUnitCost(s, i);
    if (s.aether.lt(cost)) continue;
    const ratio = D(C.RESONATORS[i].res).div(cost);
    if (ratio.gt(bestRatio)) {
      bestRatio = ratio;
      best = i;
    }
  }
  return best;
}

/** Aether per second added by one more unit of generator i, per aether spent. */
function genValue(s, i) {
  return E.genMarginalAether(s, i).div(E.genUnitCost(s, i));
}

/** Aether per second added by the next upgrade of tier i, per aether spent. */
function upgradeValue(s, i) {
  // The gain of one more level is (power - 1) x the tier's current output, and
  // the Aetheric Lattice can raise that power above the base x3.
  return E.genAetherOutput(s, i).mul(E.upgradePower(s).sub(1)).div(E.upgCost(s, i));
}

function bestUpgradeValue(s) {
  let best = -1;
  let bestV = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (s.gens[i] === 0) continue;
    if (s.aether.lt(E.upgCost(s, i))) continue;
    const v = upgradeValue(s, i);
    if (v.gt(bestV)) {
      bestV = v;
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

function bestConduit(s) {
  let best = -1;
  let bestValue = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (s.gens[i] === 0) continue;
    if (s.aether.lt(E.conduitUnitCost(s, i))) continue;
    const v = E.conduitValue(s, i);
    if (v.gt(bestValue)) {
      bestValue = v;
      best = i;
    }
  }
  return best;
}

function cheapestHarmony(s) {
  let best = -1;
  let bestCost = null;
  for (let i = 0; i < C.RES_UPGRADES.length; i++) {
    const cost = E.resUpgCost(s, i);
    if (s.resonance.lt(cost)) continue;
    if (bestCost === null || cost.lt(bestCost)) {
      bestCost = cost;
      best = i;
    }
  }
  return best;
}

function cheapestAttunement(s) {
  let best = -1;
  let bestCost = null;
  for (let i = 0; i < C.ATTUNEMENTS.length; i++) {
    const cost = E.attuCost(s, i);
    if (s.echoes.lt(cost)) continue;
    if (bestCost === null || cost.lt(bestCost)) {
      bestCost = cost;
      best = i;
    }
  }
  return best;
}

function cheapestLaw(s) {
  let best = -1;
  let bestAxioms = null;
  let bestAether = null;
  for (let i = 0; i < C.AETHER_LAWS.length; i++) {
    const cost = E.lawCost(s, i);
    if (s.aether.lt(cost.aether) || s.axioms.lt(cost.axioms)) continue;
    if (
      bestAxioms === null ||
      cost.axioms.lt(bestAxioms) ||
      (cost.axioms.eq(bestAxioms) && cost.aether.lt(bestAether))
    ) {
      bestAxioms = cost.axioms;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestVow(s) {
  let best = -1;
  let bestCost = null;
  for (let i = 0; i < C.VOWS.length; i++) {
    const cost = E.vowCost(s, i);
    if (s.essence.lt(cost)) continue;
    if (bestCost === null || cost.lt(bestCost)) {
      bestCost = cost;
      best = i;
    }
  }
  return best;
}

function cheapestEdict(s) {
  let best = -1;
  let bestAeons = null;
  let bestAether = null;
  for (let i = 0; i < C.AEON_EDICTS.length; i++) {
    const cost = E.edictCost(s, i);
    if (s.aether.lt(cost.aether) || s.aeons.lt(cost.aeons)) continue;
    if (
      bestAeons === null ||
      cost.aeons.lt(bestAeons) ||
      (cost.aeons.eq(bestAeons) && cost.aether.lt(bestAether))
    ) {
      bestAeons = cost.aeons;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestAccord(s) {
  let best = -1;
  let bestLum = null;
  let bestAether = null;
  for (let i = 0; i < C.LUMINARY_ACCORDS.length; i++) {
    const cost = E.accordCost(s, i);
    if (s.aether.lt(cost.aether) || s.luminaries.lt(cost.luminaries)) continue;
    if (
      bestLum === null ||
      cost.luminaries.lt(bestLum) ||
      (cost.luminaries.eq(bestLum) && cost.aether.lt(bestAether))
    ) {
      bestLum = cost.luminaries;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestDecree(s) {
  let best = -1;
  let bestZenith = null;
  let bestAether = null;
  for (let i = 0; i < C.ZENITH_DECREES.length; i++) {
    const cost = E.decreeCost(s, i);
    if (s.aether.lt(cost.aether) || s.zeniths.lt(cost.zeniths)) continue;
    if (
      bestZenith === null ||
      cost.zeniths.lt(bestZenith) ||
      (cost.zeniths.eq(bestZenith) && cost.aether.lt(bestAether))
    ) {
      bestZenith = cost.zeniths;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestDoctrine(s) {
  let best = -1;
  let bestInf = null;
  let bestAether = null;
  for (let i = 0; i < C.ETERNITY_DOCTRINES.length; i++) {
    const cost = E.doctrineCost(s, i);
    if (s.aether.lt(cost.aether) || s.eternities.lt(cost.eternities)) continue;
    if (
      bestInf === null ||
      cost.eternities.lt(bestInf) ||
      (cost.eternities.eq(bestInf) && cost.aether.lt(bestAether))
    ) {
      bestInf = cost.eternities;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestSigil(s) {
  let best = -1;
  let bestParagons = null;
  let bestAether = null;
  for (let i = 0; i < C.PARAGON_SIGILS.length; i++) {
    const cost = E.sigilCost(s, i);
    if (s.aether.lt(cost.aether) || s.paragons.lt(cost.paragons)) continue;
    if (
      bestParagons === null ||
      cost.paragons.lt(bestParagons) ||
      (cost.paragons.eq(bestParagons) && cost.aether.lt(bestAether))
    ) {
      bestParagons = cost.paragons;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestSeal(s) {
  let best = -1;
  let bestApexes = null;
  let bestAether = null;
  for (let i = 0; i < C.APEX_SEALS.length; i++) {
    const cost = E.sealCost(s, i);
    if (s.aether.lt(cost.aether) || s.apexes.lt(cost.apexes)) continue;
    if (
      bestApexes === null ||
      cost.apexes.lt(bestApexes) ||
      (cost.apexes.eq(bestApexes) && cost.aether.lt(bestAether))
    ) {
      bestApexes = cost.apexes;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestMandate(s) {
  let best = -1;
  let bestUltimates = null;
  let bestAether = null;
  for (let i = 0; i < C.ULTIMA_MANDATES.length; i++) {
    const cost = E.mandateCost(s, i);
    if (s.aether.lt(cost.aether) || s.ultimates.lt(cost.ultimates)) continue;
    if (
      bestUltimates === null ||
      cost.ultimates.lt(bestUltimates) ||
      (cost.ultimates.eq(bestUltimates) && cost.aether.lt(bestAether))
    ) {
      bestUltimates = cost.ultimates;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestCrest(s) {
  let best = -1;
  let bestPinnacles = null;
  let bestAether = null;
  for (let i = 0; i < C.PINNACLE_CRESTS.length; i++) {
    const cost = E.crestCost(s, i);
    if (s.aether.lt(cost.aether) || s.pinnacles.lt(cost.pinnacles)) continue;
    if (
      bestPinnacles === null ||
      cost.pinnacles.lt(bestPinnacles) ||
      (cost.pinnacles.eq(bestPinnacles) && cost.aether.lt(bestAether))
    ) {
      bestPinnacles = cost.pinnacles;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestCrown(s) {
  let best = -1;
  let bestSummits = null;
  let bestAether = null;
  for (let i = 0; i < C.SUMMIT_CROWNS.length; i++) {
    const cost = E.crownCost(s, i);
    if (s.aether.lt(cost.aether) || s.summits.lt(cost.summits)) continue;
    if (
      bestSummits === null ||
      cost.summits.lt(bestSummits) ||
      (cost.summits.eq(bestSummits) && cost.aether.lt(bestAether))
    ) {
      bestSummits = cost.summits;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestMirror(s) {
  let best = -1;
  let bestHorizons = null;
  let bestAether = null;
  for (let i = 0; i < C.HORIZON_MIRRORS.length; i++) {
    const cost = E.mirrorCost(s, i);
    if (s.aether.lt(cost.aether) || s.horizons.lt(cost.horizons)) continue;
    if (
      bestHorizons === null ||
      cost.horizons.lt(bestHorizons) ||
      (cost.horizons.eq(bestHorizons) && cost.aether.lt(bestAether))
    ) {
      bestHorizons = cost.horizons;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestFirmamentEdict(s) {
  let best = -1;
  let bestCost = null;
  for (let i = 0; i < C.FIRMAMENT_EDICTS.length; i++) {
    const cost = E.firmamentEdictCost(s, i);
    if (s.aether.lt(cost.aether) || s.firmaments.lt(cost.firmaments)) continue;
    if (bestCost === null || cost.firmaments.lt(bestCost)) {
      bestCost = cost.firmaments;
      best = i;
    }
  }
  return best;
}

function cheapestVerdict(s) {
  let best = -1;
  let bestEschatons = null;
  let bestAether = null;
  for (let i = 0; i < C.ESCHATON_VERDICTS.length; i++) {
    const cost = E.verdictCost(s, i);
    if (s.aether.lt(cost.aether) || s.eschatons.lt(cost.eschatons)) continue;
    if (
      bestEschatons === null ||
      cost.eschatons.lt(bestEschatons) ||
      (cost.eschatons.eq(bestEschatons) && cost.aether.lt(bestAether))
    ) {
      bestEschatons = cost.eschatons;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

function cheapestTenet(s) {
  let best = -1;
  let bestInfinitudes = null;
  let bestAether = null;
  for (let i = 0; i < C.INFINITUDE_TENETS.length; i++) {
    const cost = E.tenetCost(s, i);
    if (s.aether.lt(cost.aether) || s.infinitudes.lt(cost.infinitudes)) continue;
    if (
      bestInfinitudes === null ||
      cost.infinitudes.lt(bestInfinitudes) ||
      (cost.infinitudes.eq(bestInfinitudes) && cost.aether.lt(bestAether))
    ) {
      bestInfinitudes = cost.infinitudes;
      bestAether = cost.aether;
      best = i;
    }
  }
  return best;
}

/** One round of the purchases a player performs by hand. */
function manualPurchases(s, t) {
  for (let pass = 0; pass < 5; pass++) {
    // Keystones are priced above the Lattice Relay's reserve, so the bot buys
    // one as soon as the bank can pay for it. They are checked before generators
    // and upgrades spend the bank, otherwise the run is drained by the time a
    // Keystone could be afforded.
    if (KEYSTONE) {
      const levels = E.keystonesOf(s);
      if (E.keystonesUnlocked(s) && E.canKeystone(s) && E.buyKeystone(s).ok) {
        keystoneTimes.push(t);
        if (levels === 0) note("first keystone", t, s);
      }
    }
    if (E.canFirmament(s)) {
      firmamentTimes.push(t);
      E.firmament(s);
    }
    if (E.canEschaton(s)) {
      const n = s.eschaton + 1;
      const result = E.eschaton(s);
      if (result.ok) note(`eschaton #${n}`, t, s);
    }
    if (E.canHorizon(s)) {
      const n = s.horizon + 1;
      const result = E.horizon(s);
      if (result.ok) {
        note(`horizon #${n}`, t, s);
        horizonTimes.push(t);
        lastHorizon = s.horizon;
      }
    }
    if (E.canSummit(s)) {
      const n = s.summit + 1;
      const result = E.summit(s);
      if (result.ok) {
        note(`summit #${n}`, t, s);
        summitTimes.push(t);
        lastSummit = s.summit;
      }
    }
    if (E.canPinnacle(s)) {
      const n = s.pinnacle + 1;
      const result = E.pinnacle(s);
      if (result.ok) {
        note(`pinnacle #${n}`, t, s);
        pinnacleTimes.push(t);
        lastPinnacle = s.pinnacle;
      }
    }
    if (E.canUltima(s)) {
      const n = s.ultima + 1;
      const result = E.ultima(s);
      if (result.ok) note(`ultima #${n}`, t, s);
    }
    if (E.canApex(s)) {
      const n = s.apex + 1;
      const result = E.apex(s);
      if (result.ok) note(`apex #${n}`, t, s);
    }
    if (E.canParagon(s)) {
      const n = s.paragon + 1;
      const result = E.paragon(s);
      if (result.ok) note(`paragon #${n}`, t, s);
    }
    if (E.canInfinitude(s)) {
      const n = s.infinitude + 1;
      const result = E.infinitude(s);
      if (result.ok) note(`infinitude #${n}`, t, s);
    }
    if (E.canEternity(s)) {
      const n = s.eternity + 1;
      const result = E.eternity(s);
      if (result.ok) note(`eternity #${n}`, t, s);
    }
    if (E.canZenith(s)) {
      const n = s.zenith + 1;
      const result = E.zenith(s);
      if (result.ok) note(`zenith #${n}`, t, s);
    }
    if (E.canApotheosis(s)) {
      const n = s.apotheosis + 1;
      const result = E.apotheosis(s);
      if (result.ok) {
        note(`apotheosis #${n}`, t, s);
      }
    }
    if (E.canConfluence(s)) {
      const n = s.confluence + 1;
      const result = E.confluence(s);
      if (result.ok) {
        note(`confluence #${n}`, t, s);
        confluenceTimes.push(t);
        lastConfluence = s.confluence;
      }
    }
    if (E.canRealize(s)) {
      const n = s.realize + 1;
      E.realize(s);
      note(`realization #${n}`, t, s);
    }
    if (E.canUnbind(s)) {
      const n = s.unbind + 1;
      E.unbind(s);
      note(`unbinding #${n}`, t, s);
    }
    if (E.canConverge(s)) {
      const n = s.conv + 1;
      E.converge(s);
      if (n <= 10 || n % 25 === 0) note(`convergence #${n}`, t, s);
    }
    if (E.canTranscend(s)) E.transcend(s);
    if (E.canSingularity(s)) E.singularity(s);
    if (E.canAscend(s)) E.ascend(s);

    const c = bestConduit(s);
    if (c >= 0) E.buyConduitMax(s, c);

    for (let guard = 0; guard < 50 && E.buyAmp(s).ok; guard++) {
      /* spend */
    }
    // Upgrades and new generators compete on value per aether: an upgrade adds
    // (UPG_POWER - 1) x the tier's current output, a generator adds one unit of
    // output. Buying the cheaper-to-grow option by value keeps every tier in use.
    const u = bestUpgradeValue(s);
    const g = bestGenerator(s);
    const gv = g >= 0 ? genValue(s, g) : null;
    if (u >= 0 && (gv === null || upgradeValue(s, u).gte(gv))) E.buyUpg(s, u);
    else if (g >= 0) E.buyGen(s, g, 1);
    const r = bestResonator(s);
    if (r >= 0) E.buyResGenMax(s, r);
    // The Aetheric Lattice competes for aether and resonance in the same pass as
    // everything else, so the simulator cannot quietly starve it the way a
    // hand-written report would. Weaves are bought out of *surplus* — the same
    // rule the Lattice Relay follows — because a weave costs 1e10x the previous
    // one and would otherwise swallow whole runs for a +5% milestone step.
    if (WEAVE) {
      for (let guard = 0; guard < C.LATTICE_RELAY_WEAVES; guard++) {
        const cost = E.weaveCost(s);
        // Same reserve rule the Lattice Relay follows: a weave never takes more
        // than 1% of the aether bank or 5% of the resonance bank, so the layer is
        // paid for out of surplus instead of swallowing whole runs.
        if (cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE).gt(s.aether)) break;
        if (cost.resonance.mul(C.LATTICE_RELAY_RESONANCE_RESERVE).gt(s.resonance)) break;
        const weaves = s.weaves;
        if (!E.buyWeave(s).ok) break;
        if (weaves === 0) note("first weave", t, s);
        weaveTimes.push(t);
      }
    }
    if (s.flux.gte(E.condenseCost(s).mul(1000))) E.condense(s, t * 1000);
  }
}

const s = E.createState(0);
let t = 0;
note("start", 0, s);

while (t < MAX_SECONDS) {
  // The real game interleaves a tick with one automation pass; the simulator
  // does the same sub-tick by sub-tick. Running the automation many times
  // back-to-back without income in between would make every auto-buyer starve
  // after its first purchase and would mis-measure the game.
  const sub = STEP / TICKS_PER_STEP;
  for (let k = 0; k < TICKS_PER_STEP; k++) {
    E.tick(s, sub, t * 1000);
    const wovenBefore = s.weaves;
    E.runAutomation(s, t * 1000);
    if (wovenBefore === 0 && s.weaves > 0) note("first weave", t, s);
    trackGenerators(s, t);
    t += sub;
  }
  // `advance` persists discovery flags every frame in the live game; the
  // simulator drives `tick`/`runAutomation` directly, so it has to do the same
  // or the reported unlock coverage would lag the run it is describing.
  E.syncUnlocks(s);
  // model an actively clicking player (~1 harvest per second)
  const cg = E.clickGain(s, t * 1000).mul(STEP);
  s.aether = s.aether.add(cg);
  s.runAether = s.runAether.add(cg);
  s.lifeAether = s.lifeAether.add(cg);

  // Relays are pure upgrades: buy every affordable one, repeated so a cheap
  // relay can be funded by the one just bought.
  for (let pass = 0; pass < 3; pass++) {
    for (const r of C.RELAYS) {
      if (E.relayOwned(s, r.id)) continue;
      E.buyRelay(s, r.id);
    }
  }

  // Resonance and Echo shops have no relays: the player clicks them.
  for (let guard = 0; guard < 50; guard++) {
    const u = cheapestHarmony(s);
    if (u < 0) break;
    E.buyResUpg(s, u);
  }
  for (let guard = 0; guard < 50; guard++) {
    const a = cheapestAttunement(s);
    if (a < 0) break;
    E.buyAttunement(s, a);
  }
  for (let guard = 0; guard < 50; guard++) {
    const law = cheapestLaw(s);
    if (law < 0) break;
    E.buyLaw(s, law);
  }
  for (let guard = 0; guard < 50; guard++) {
    const vow = cheapestVow(s);
    if (vow < 0) break;
    E.buyVow(s, vow);
  }
  for (let guard = 0; guard < 50; guard++) {
    const edict = cheapestEdict(s);
    if (edict < 0) break;
    E.buyEdict(s, edict);
  }
  for (let guard = 0; guard < 50; guard++) {
    const accord = cheapestAccord(s);
    if (accord < 0) break;
    E.buyAccord(s, accord);
  }
  for (let guard = 0; guard < 50; guard++) {
    const decree = cheapestDecree(s);
    if (decree < 0) break;
    E.buyDecree(s, decree);
  }
  for (let guard = 0; guard < 50; guard++) {
    const doctrine = cheapestDoctrine(s);
    if (doctrine < 0) break;
    E.buyDoctrine(s, doctrine);
  }
  for (let guard = 0; guard < 50; guard++) {
    const tenet = cheapestTenet(s);
    if (tenet < 0) break;
    E.buyTenet(s, tenet);
  }
  for (let guard = 0; guard < 50; guard++) {
    const sigil = cheapestSigil(s);
    if (sigil < 0) break;
    E.buySigil(s, sigil);
  }
  for (let guard = 0; guard < 50; guard++) {
    const seal = cheapestSeal(s);
    if (seal < 0) break;
    E.buySeal(s, seal);
  }
  for (let guard = 0; guard < 50; guard++) {
    const mandate = cheapestMandate(s);
    if (mandate < 0) break;
    E.buyMandate(s, mandate);
  }
  for (let guard = 0; guard < 50; guard++) {
    const crest = cheapestCrest(s);
    if (crest < 0) break;
    E.buyCrest(s, crest);
  }
  for (let guard = 0; guard < 50; guard++) {
    const crown = cheapestCrown(s);
    if (crown < 0) break;
    E.buyCrown(s, crown);
  }
  for (let guard = 0; guard < 50; guard++) {
    const mirror = cheapestMirror(s);
    if (mirror < 0) break;
    E.buyMirror(s, mirror);
  }
  for (let guard = 0; guard < 50; guard++) {
    const edict = cheapestFirmamentEdict(s);
    if (edict < 0) break;
    E.buyFirmamentEdict(s, edict);
  }
  for (let guard = 0; guard < 50; guard++) {
    const verdict = cheapestVerdict(s);
    if (verdict < 0) break;
    E.buyVerdict(s, verdict);
  }

  if (s.unbind !== lastUnbind) {
    // A Realization wipes the Unbinding counter; only ever note forward progress.
    if (s.unbind > lastUnbind) note(`unbinding #${s.unbind}`, t, s);
    lastUnbind = s.unbind;
    lastConv = s.conv;
  }
  if (s.realize > lastRealize) {
    note(`realization #${s.realize}`, t, s);
  }
  lastRealize = s.realize;
  if (s.confluence > lastConfluence) {
    note(`confluence #${s.confluence}`, t, s);
    confluenceTimes.push(t);
  }
  lastConfluence = s.confluence;
  if (s.zenith > lastZenith) {
    note(`zenith #${s.zenith}`, t, s);
    zenithTimes.push(t);
  }
  lastZenith = s.zenith;
  if (s.eternity > lastEternity) {
    note(`eternity #${s.eternity}`, t, s);
    eternityTimes.push(t);
  }
  lastEternity = s.eternity;
  if (s.infinitude > lastInfinitude) {
    note(`infinitude #${s.infinitude}`, t, s);
    infinitudeTimes.push(t);
  }
  lastInfinitude = s.infinitude;
  if (s.paragon > lastParagon) {
    note(`paragon #${s.paragon}`, t, s);
    paragonTimes.push(t);
  }
  lastParagon = s.paragon;
  if (s.apex > lastApex) {
    note(`apex #${s.apex}`, t, s);
    apexTimes.push(t);
  }
  lastApex = s.apex;
  if (s.ultima > lastUltima) {
    note(`ultima #${s.ultima}`, t, s);
    ultimaTimes.push(t);
  }
  lastUltima = s.ultima;
  if (s.pinnacle > lastPinnacle) {
    note(`pinnacle #${s.pinnacle}`, t, s);
    pinnacleTimes.push(t);
  }
  lastPinnacle = s.pinnacle;
  if (s.summit > lastSummit) {
    note(`summit #${s.summit}`, t, s);
    summitTimes.push(t);
  }
  lastSummit = s.summit;
  if (s.horizon > lastHorizon) {
    note(`horizon #${s.horizon}`, t, s);
    horizonTimes.push(t);
  }
  lastHorizon = s.horizon;
  if (s.eschaton > lastEschaton) {
    note(`eschaton #${s.eschaton}`, t, s);
    eschatonTimes.push(t);
  }
  lastEschaton = s.eschaton;
  if (s.firmament > lastFirmament) {
    note(`firmament #${s.firmament}`, t, s);
    firmamentTimes.push(t);
  }
  lastFirmament = s.firmament;
  if (s.conv > lastConv) {
    convTimes.push(t);
    if (process.env.TRACE && (s.conv <= 8 || s.conv % 10 === 0)) {
      console.log(
        `CONV #${s.conv} t=${Math.round(t / 60)}m gap=${Math.round((t - (convTimes[convTimes.length - 2] ?? 0)) / 60)}m ` +
          `trans=${s.trans} axioms=${s.axioms.toString()} aetherPS=${E.aetherPS(s, t * 1000).toString()} ` +
          `gens=${s.gens.join(",")} conduit=${s.conduits.reduce((a, b) => a + b, 0)} attu0=${s.attunements[0]} life=${s.lifeAether.toString()}`
      );
    }
    lastConv = s.conv;
  }

  // ...and the player still buys conduits/upgrades/generators by hand.
  manualPurchases(s, t);
  trackGenerators(s, t);

  if (s.gens[0] > 0) note("first generator", t, s);
  if (s.upg.some((x) => x > 0)) note("first upgrade", t, s);
  if (s.amp > 0) note("first amplifier", t, s);
  if (s.resGens.some((x) => x > 0)) note("first resonator", t, s);
  if (s.resUpg.some((x) => x > 0)) note("first harmony upgrade", t, s);
  if (s.conduits.some((x) => x > 0)) note("first conduit", t, s);
  if (s.relays.some((x) => x > 0)) note("first relay", t, s);
  if (s.relays.every((x) => x > 0)) note("all relays", t, s);
  if (s.gens[8] > 0) note("first horizon generator", t, s);
  if (s.gens[9] > 0) note("first paradox engine", t, s);
  if (s.stardust.gt(0)) note("first stardust", t, s);
  if (s.cores.gt(0)) note("first cores", t, s);
  if (s.echoes.gt(0)) note("first echoes", t, s);
  if (s.attunements.some((x) => x > 0)) note("first attunement", t, s);
  if (s.axioms.gt(0)) note("first axioms", t, s);
  if (s.laws.some((x) => x > 0)) note("first Aether Law", t, s);
  if (s.essenceTotal.gt(0)) note("first Essence", t, s);
  if (s.novaTotal.gt(0)) note("first Novae", t, s);
  if (s.vows.some((x) => x > 0)) note("first Vow", t, s);
  if (s.aeonTotal.gt(0)) note("first Aeons", t, s);
  if (s.confluence > 0) note("first Confluence", t, s);
  if (s.edicts.some((x) => x > 0)) note("first Aeon Edict", t, s);
  if (s.zenithTotal.gt(0)) note("first Zeniths", t, s);
  if (s.decrees.some((x) => x > 0)) note("first Zenith Decree", t, s);
  if (s.eternityTotal.gt(0)) note("first Eternities", t, s);
  if (s.doctrines.some((x) => x > 0)) note("first Eternity Doctrine", t, s);
  if (s.infinitudeTotal.gt(0)) note("first Infinitudes", t, s);
  if (s.tenets.some((x) => x > 0)) note("first Infinitude Tenet", t, s);
  if (s.paragonTotal.gt(0)) note("first Paragons", t, s);
  if (s.sigils.some((x) => x > 0)) note("first Paragon Sigil", t, s);
  if (s.apexTotal.gt(0)) note("first Apexes", t, s);
  if (s.seals.some((x) => x > 0)) note("first Apex Seal", t, s);
  if (s.ultimaTotal.gt(0)) note("first Ultimates", t, s);
  if (s.mandates.some((x) => x > 0)) note("first Ultima Mandate", t, s);
  if (s.pinnacleTotal.gt(0)) note("first Pinnacles", t, s);
  if (s.crests.some((x) => x > 0)) note("first Pinnacle Crest", t, s);
  if (s.summitTotal.gt(0)) note("first Summits", t, s);
  if (s.crowns.some((x) => x > 0)) note("first Summit Crown", t, s);
  if (s.horizonTotal.gt(0)) note("first Horizons", t, s);
  if (s.mirrors.some((x) => x > 0)) note("first Horizon Mirror", t, s);
  if (s.eschatonTotal.gt(0)) note("first Eschatons", t, s);
  if (s.verdicts.some((x) => x > 0)) note("first Eschaton Verdict", t, s);
  if (s.gens.some((n) => E.genMilestoneSteps(n) > 0)) note("first tier milestone", t, s);
}

const fmt = (sec) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
};

console.log("=== Aetherbound balance simulation ===");
for (const m of milestones) {
  console.log(
    `${m.label.padEnd(22)} ${fmt(m.t).padStart(9)}  lifeAether=${m.aether.toString()}  asc=${m.asc} sing=${m.sing} trans=${m.trans} conv=${m.conv} unbind=${m.unbind} realize=${m.realize} confluence=${m.confluence} apotheosis=${m.apotheosis} zenith=${m.zenith} eternity=${m.eternity} infinitude=${m.infinitude} paragon=${m.paragon} apex=${m.apex} ultima=${m.ultima} pinnacle=${m.pinnacle} summit=${m.summit} horizon=${m.horizon} eschaton=${m.eschaton}`
  );
}
console.log("\nFinal state:");
console.log("  aether/s      ", E.aetherPS(s, t * 1000).toString());
console.log("  flux/s        ", E.fluxPS(s).toString());
console.log("  resonance/s   ", E.resonancePS(s).toString());
console.log("  stardust      ", s.stardust.toString());
console.log("  cores         ", s.cores.toString());
console.log("  echoes        ", s.echoes.toString(), "(lifetime", s.echoTotal.toString() + ")");
console.log("  axioms        ", s.axioms.toString(), "(cycle", s.axiomTotal.toString() + ")");
console.log("  essence       ", s.essence.toString(), "(lifetime", s.essenceTotal.toString() + ")");
console.log("  novae         ", s.novae.toString(), "(lifetime", s.novaTotal.toString() + ")");
console.log("  aeons          ", s.aeons.toString(), "(lifetime", s.aeonTotal.toString() + ")");
console.log("  luminaries     ", s.luminaries.toString(), "(lifetime", s.luminaryTotal.toString() + ")");
console.log("  zeniths        ", s.zeniths.toString(), "(lifetime", s.zenithTotal.toString() + ")");
console.log("  eternities     ", s.eternities.toString(), "(lifetime", s.eternityTotal.toString() + ")");
console.log("  infinitudes    ", s.infinitudes.toString(), "(lifetime", s.infinitudeTotal.toString() + ")");
console.log("  paragons      ", s.paragons.toString(), "(lifetime", s.paragonTotal.toString() + ")");
console.log("  apexes        ", s.apexes.toString(), "(lifetime", s.apexTotal.toString() + ")");
console.log("  ultimates     ", s.ultimates.toString(), "(lifetime", s.ultimaTotal.toString() + ")");
console.log("  pinnacles     ", s.pinnacles.toString(), "(lifetime", s.pinnacleTotal.toString() + ")");
console.log("  summits       ", s.summits.toString(), "(lifetime", s.summitTotal.toString() + ")");
console.log("  horizons      ", s.horizons.toString(), "(lifetime", s.horizonTotal.toString() + ")");
console.log("  eschatons     ", s.eschatons.toString(), "(lifetime", s.eschatonTotal.toString() + ")");
{
  const steps = s.gens.reduce((a, n) => a + E.genMilestoneSteps(n), 0);
  const peak = s.gens.reduce((a, n) => Math.max(a, E.genMilestoneSteps(n)), 0);
  console.log("  generator milestones", steps, "(deepest tier", peak, "steps, x", E.genMilestoneMultFor(25 * 2 ** Math.max(0, peak - 1)).toString() + ")");
}
console.log("  asc/sing/trans/conv/unbind/realize/confluence/apotheosis/zenith/eternity/infinitude/paragon/apex/ultima/pinnacle/summit/horizon/eschaton", s.asc, "/", s.sing, "/", s.trans, "/", s.conv, "/", s.unbind, "/", s.realize, "/", s.confluence, "/", s.apotheosis, "/", s.zenith, "/", s.eternity, "/", s.infinitude, "/", s.paragon, "/", s.apex, "/", s.ultima, "/", s.pinnacle, "/", s.summit, "/", s.horizon, "/", s.eschaton);
console.log("  conduit levels", s.conduits.join(","), "=", s.conduits.reduce((a, b) => a + b, 0));
console.log("  generators    ", s.gens.join(","));
console.log("  attunements   ", s.attunements.join(","));
console.log("  Aether Laws   ", s.laws.join(","));
console.log("  Vows          ", s.vows.join(","));
console.log("  Aeon Edicts   ", s.edicts.join(","));
console.log("  Luminary Accords", s.accords.join(","));
console.log("  Zenith Decrees", s.decrees.join(","));
console.log("  Eternity Doctrines", s.doctrines.join(","));
console.log("  Infinitude Tenets ", s.tenets.join(","));
console.log("  Paragon Sigils", s.sigils.join(","));
console.log("  Apex Seals    ", s.seals.join(","));
console.log("  Ultima Mandates", s.mandates.join(","));
console.log("  Pinnacle Crests", s.crests.join(","));
console.log("  Summit Crowns", s.crowns.join(","));
console.log("  Horizon Mirrors", s.mirrors.join(","));
console.log("  Eschaton Verdicts", s.verdicts.join(","));
console.log("  relays        ", s.relays.join(""));
console.log("  lattice weaves", E.weavesOf(s), "milestone power x" + E.milestonePower(s).toString());
console.log("  keystones     ", E.keystonesOf(s) + "/" + C.KEYSTONE_MAX_LEVELS, "surcharge threshold " + E.keystoneThreshold(s).toString());
console.log("  unlock flags  ", E.UNLOCK_IDS.filter((id) => E.isUnlocked(s, id)).length, "/", E.UNLOCK_IDS.length);
console.log("  lifetime      ", s.lifeAether.toString());
if (convTimes.length) {
  const gaps = convTimes.slice(1).map((v, i) => (v - convTimes[i]) / 60);
  const shown = convTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  const tail = convTimes.length > 8 ? `  … #${convTimes.length}@${fmt(convTimes[convTimes.length - 1])}` : "";
  console.log(`  convergences (${convTimes.length}): ${shown}${tail}`);
  if (gaps.length) {
    console.log(`  convergence gap: first ${gaps[0].toFixed(0)}m, median ${gaps.slice().sort((a, b) => a - b)[Math.floor(gaps.length / 2)].toFixed(0)}m, last ${gaps[gaps.length - 1].toFixed(0)}m`);
  }
}
if (confluenceTimes.length) {
  const shown = confluenceTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  const tail = confluenceTimes.length > 8 ? `  … #${confluenceTimes.length}@${fmt(confluenceTimes[confluenceTimes.length - 1])}` : "";
  console.log(`  confluences (${confluenceTimes.length}): ${shown}${tail}`);
}
if (zenithTimes.length) {
  const shown = zenithTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  const tail = zenithTimes.length > 8 ? `  … #${zenithTimes.length}@${fmt(zenithTimes[zenithTimes.length - 1])}` : "";
  console.log(`  zeniths (${zenithTimes.length}): ${shown}${tail}`);
}
if (eternityTimes.length) {
  const shown = eternityTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  const tail = eternityTimes.length > 8 ? `  … #${eternityTimes.length}@${fmt(eternityTimes[eternityTimes.length - 1])}` : "";
  console.log(`  eternities (${eternityTimes.length}): ${shown}${tail}`);
}
if (infinitudeTimes.length) {
  const shown = infinitudeTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  const tail = infinitudeTimes.length > 8 ? `  … #${infinitudeTimes.length}@${fmt(infinitudeTimes[infinitudeTimes.length - 1])}` : "";
  console.log(`  infinitudes (${infinitudeTimes.length}): ${shown}${tail}`);
}

if (paragonTimes.length) {
  const shown = paragonTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  paragons (${paragonTimes.length}): ${shown}`);
}

if (ultimaTimes.length) {
  const shown = ultimaTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  ultimates (${ultimaTimes.length}): ${shown}`);
}

if (pinnacleTimes.length) {
  const shown = pinnacleTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  pinnacles (${pinnacleTimes.length}): ${shown}`);
}

if (summitTimes.length) {
  const shown = summitTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  summits (${summitTimes.length}): ${shown}`);
}

if (horizonTimes.length) {
  const shown = horizonTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  horizons (${horizonTimes.length}): ${shown}`);
}

if (firmamentTimes.length) {
  const shown = firmamentTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  firmaments (${firmamentTimes.length}): ${shown}`);
}

if (eschatonTimes.length) {
  const shown = eschatonTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  eschatons (${eschatonTimes.length}): ${shown}`);
}

if (apexTimes.length) {
  const shown = apexTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  apexes (${apexTimes.length}): ${shown}`);
}

if (keystoneTimes.length) {
  const shown = keystoneTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  keystones bought (${keystoneTimes.length}): ${shown}`);
}
if (weaveTimes.length) {
  const shown = weaveTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  manual weaves (${weaveTimes.length}): ${shown}`);
}

// Stagnation checks: each cost curve must outrun its own payoff.
console.log("\nStagnation checks:");
const check = E.createState(0);
check.gens = new Array(C.GEN_COUNT).fill(50);
check.aether = D(1e14);
const before = E.aetherPS(check, 0);
let bought = 0;
for (let i = 0; i < C.GEN_COUNT; i++) while (E.buyUpg(check, i).ok) bought++;
console.log("  upgrades bought with 1e14 aether:", bought);
console.log("  production before/after:", before.toString(), "->", E.aetherPS(check, 0).toString());
console.log("  ratio:", E.aetherPS(check, 0).div(before).toString(), "(finite => income stagnates)");

const cc = E.createState(0);
cc.gens = new Array(C.GEN_COUNT).fill(50);
cc.aether = D(1e30);
const beforeC = E.aetherPS(cc, 0);
let levels = 0;
for (let i = 0; i < C.GEN_COUNT; i++) levels += E.maxAffordableConduit(cc, i);
for (let i = 0; i < C.GEN_COUNT; i++) E.buyConduitMax(cc, i);
console.log("  conduit levels from 1e30 aether:", levels);
console.log("  production before/after:", beforeC.toString(), "->", E.aetherPS(cc, 0).toString());
console.log("  ratio:", E.aetherPS(cc, 0).div(beforeC).toString(), "(finite => conduits stagnate)");

const lc = E.createState(0);
lc.aether = D("1e1000");
lc.axioms = D("1e1000");
lc.axiomTotal = lc.axioms;
let lawLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const law = cheapestLaw(lc);
  if (law < 0) break;
  E.buyLaw(lc, law);
  lawLevels++;
}
console.log("  Aether Law levels from 1e1000 budgets:", lawLevels, "(finite => Laws stagnate)");

const vc = E.createState(0);
vc.essence = D("1e1000");
vc.essenceTotal = vc.essence;
let vowLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const vow = cheapestVow(vc);
  if (vow < 0) break;
  E.buyVow(vc, vow);
  vowLevels++;
}
console.log("  Vow levels from a 1e1000 Essence budget:", vowLevels, "(finite => Vows stagnate)");

const ec = E.createState(0);
ec.aether = D("1e1000");
ec.aeons = D("1e1000");
ec.aeonTotal = ec.aeons;
let edictLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const edict = cheapestEdict(ec);
  if (edict < 0) break;
  E.buyEdict(ec, edict);
  edictLevels++;
}
console.log("  Aeon Edict levels from 1e1000 budgets:", edictLevels, "(finite => Edicts stagnate)");

const ac = E.createState(0);
ac.aether = D("1e1000");
ac.luminaries = D("1e1000");
ac.luminaryTotal = ac.luminaries;
let accordLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const accord = cheapestAccord(ac);
  if (accord < 0) break;
  E.buyAccord(ac, accord);
  accordLevels++;
}
console.log("  Luminary Accord levels from 1e1000 budgets:", accordLevels, "(finite => Accords stagnate)");

const dc = E.createState(0);
dc.aether = D("1e1000");
dc.zeniths = D("1e1000");
dc.zenithTotal = dc.zeniths;
let decreeLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const decree = cheapestDecree(dc);
  if (decree < 0) break;
  E.buyDecree(dc, decree);
  decreeLevels++;
}
console.log("  Zenith Decree levels from 1e1000 budgets:", decreeLevels, "(finite => Decrees stagnate)");

const ic = E.createState(0);
ic.aether = D("1e1000");
ic.eternities = D("1e1000");
ic.eternityTotal = ic.eternities;
let doctrineLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const doctrine = cheapestDoctrine(ic);
  if (doctrine < 0) break;
  E.buyDoctrine(ic, doctrine);
  doctrineLevels++;
}
console.log("  Eternity Doctrine levels from 1e1000 budgets:", doctrineLevels, "(finite => Doctrines stagnate)");

const tc = E.createState(0);
tc.aether = D("1e1000");
tc.infinitudes = D("1e1000");
tc.infinitudeTotal = tc.infinitudes;
let tenetLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const tenet = cheapestTenet(tc);
  if (tenet < 0) break;
  E.buyTenet(tc, tenet);
  tenetLevels++;
}
console.log("  Infinitude Tenet levels from 1e1000 budgets:", tenetLevels, "(finite => Tenets stagnate)");

const pc = E.createState(0);
pc.aether = D("1e1000");
pc.paragons = D("1e1000");
pc.paragonTotal = pc.paragons;
let sigilLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const sigil = cheapestSigil(pc);
  if (sigil < 0) break;
  E.buySigil(pc, sigil);
  sigilLevels++;
}
console.log("  Paragon Sigil levels from 1e1000 budgets:", sigilLevels, "(finite => Sigils stagnate)");

const xc = E.createState(0);
xc.aether = D("1e1000");
xc.apexes = D("1e1000");
xc.apexTotal = xc.apexes;
let sealLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const seal = cheapestSeal(xc);
  if (seal < 0) break;
  E.buySeal(xc, seal);
  sealLevels++;
}
console.log("  Apex Seal levels from 1e1000 budgets:", sealLevels, "(finite => Seals stagnate)");

const uc = E.createState(0);
uc.aether = D("1e1000");
uc.ultimates = D("1e1000");
uc.ultimaTotal = uc.ultimates;
let mandateLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const mandate = cheapestMandate(uc);
  if (mandate < 0) break;
  E.buyMandate(uc, mandate);
  mandateLevels++;
}
console.log("  Ultima Mandate levels from 1e1000 budgets:", mandateLevels, "(finite => Mandates stagnate)");

const pc2 = E.createState(0);
pc2.aether = D("1e1000");
pc2.pinnacles = D("1e1000");
pc2.pinnacleTotal = pc2.pinnacles;
let crestLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const crest = cheapestCrest(pc2);
  if (crest < 0) break;
  E.buyCrest(pc2, crest);
  crestLevels++;
}
console.log("  Pinnacle Crest levels from 1e1000 budgets:", crestLevels, "(finite => Crests stagnate)");

const sc2 = E.createState(0);
sc2.aether = D("1e1000");
sc2.summits = D("1e1000");
sc2.summitTotal = sc2.summits;
let crownLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const crown = cheapestCrown(sc2);
  if (crown < 0) break;
  E.buyCrown(sc2, crown);
  crownLevels++;
}
console.log("  Summit Crown levels from 1e1000 budgets:", crownLevels, "(finite => Crowns stagnate)");

const hc = E.createState(0);
hc.aether = D("1e1000");
hc.horizons = D("1e1000");
hc.horizonTotal = hc.horizons;
let mirrorLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const mirror = cheapestMirror(hc);
  if (mirror < 0) break;
  E.buyMirror(hc, mirror);
  mirrorLevels++;
}
console.log("  Horizon Mirror levels from 1e1000 budgets:", mirrorLevels, "(finite => Mirrors stagnate)");

const xc2 = E.createState(0);
xc2.aether = D("1e1200");
xc2.eschatons = D("1e1200");
xc2.eschatonTotal = xc2.eschatons;
let verdictLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const verdict = cheapestVerdict(xc2);
  if (verdict < 0) break;
  E.buyVerdict(xc2, verdict);
  verdictLevels++;
}
console.log("  Eschaton Verdict levels from 1e1200 budgets:", verdictLevels, "(finite => Verdicts stagnate)");

const fc = E.createState(0);
fc.aether = D("1e1400");
fc.firmaments = D("1e1400");
fc.firmamentTotal = fc.firmaments;
let firmamentLevels = 0;
for (let pass = 0; pass < 10000; pass++) {
  const edict = cheapestFirmamentEdict(fc);
  if (edict < 0) break;
  E.buyFirmamentEdict(fc, edict);
  firmamentLevels++;
}
console.log("  Firmament Edict levels from 1e1400 budgets:", firmamentLevels, "(finite => Edicts stagnate)");

// Milestone curve: a power law that the exponential unit price outruns, so the
// marginal value of a unit must still fall as the count grows.
{
  const ms = E.createState(0);
  const valueAt = (n) => {
    ms.gens[0] = n;
    return E.genMarginalAether(ms, 0).div(E.genUnitCost(ms, 0));
  };
  let falling = true;
  let prev = null;
  for (const n of [1, 24, 25, 50, 100, 250, 1000, 5000, 25000, 1e6]) {
    const v = valueAt(n);
    if (prev !== null && v.gte(prev)) falling = false;
    prev = v;
  }
  console.log("  milestone curve keeps marginal value falling:", falling);
}

// The Lattice is a pure aether feedback loop, so its price must outrun the
// milestone multiplier it buys. Weave costs grow 1e10x in aether per level while
// the multiplier per level grows like ((p + 0.05) / p)^steps — bounded — so the
// marginal value of a weave has to fall.
{
  const lat = E.createState(0);
  const valueAt = (w) => {
    lat.weaves = w;
    const cost = E.weaveCost(lat);
    const gain = E.genMilestoneMultFor(1e6, E.milestonePower(lat).toNumber());
    return gain.div(cost.aether);
  };
  let falling = true;
  let prev = null;
  for (const w of [0, 1, 2, 4, 8, 16, 32, 64]) {
    const v = valueAt(w);
    if (prev !== null && v.gte(prev)) falling = false;
    prev = v;
  }
  const cap = E.createState(0);
  cap.weaves = C.LATTICE_MAX_WEAVES;
  const capCost = E.weaveCost(cap);
  console.log("  lattice value per weave falls:", falling, "| cost at cap:", capCost.aether.toString(), "/", capCost.resonance.toString());
}

const usedTiers = maxGens.filter((n) => n > 0).length;
console.log("  generator tiers used:", usedTiers, "/", C.GEN_COUNT, "peak counts", maxGens.join(","));
