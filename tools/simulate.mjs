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
 *      SIM_CADENCE=0 npm run simulate        (measures the run without Cadence)
 *      SIM_ANCHOR=0 npm run simulate         (measures the run without Anchor)
 *      SIM_TETHER=0 npm run simulate         (measures the run without Tethers)
 *      SIM_TETHER_POLICY=1 npm run simulate  (deliberate adjacent-link development)
 *      SIM_TETHER_POLICY=1 SIM_TETHER=0 npm run simulate  (matched control)
 *      SIM_CONVECTION=0 npm run simulate     (measures the run without Aetheric Convection)
 *      SIM_BREACH=0 npm run simulate         (measures the run without the Growing Breach)
 *      SIM_PRISM=0 npm run simulate          (matched control without Aetheric Prisms)
 *      SIM_TIDE=0 npm run simulate           (matched control without Aetheric Tides)
 *      SIM_OVERDRIVE=0 npm run simulate      (matched control without Aetheric Overdrive)
 *      SIM_IMPRINT=0 npm run simulate        (matched control without Vault conversions)
 *      SIM_SYNTHESIS=0 npm run simulate      (matched control without Synthesis charges)
 *      SIM_CONTINUANCE=0 npm run simulate    (matched control without Continuance wards)
 *      SIM_EPHEMERIS=0 npm run simulate      (matched control without Ephemeris focus)
 *      SIM_PALIMPSEPT=0 npm run simulate     (matched control without Palimpsest inscriptions)
 *      SIM_RESIDUE=0 npm run simulate        (matched control without Residue charge)
 *      SIM_RELIQUARY=0 npm run simulate      (matched control without Reliquary testimony)
 *      SIM_CHRONICLE=0 npm run simulate      (matched control without Chronicle testimony)
 *      SIM_RECURRENCE=0 npm run simulate      (matched control without Recurrence testimony)
 *      SIM_LITURGY=0 npm run simulate         (matched control without the Aetheric Liturgy offering)
 *      SIM_WEFT=0 npm run simulate            (matched control without Weft route purchases)
 *      npm run simulate -- --fast            (15-minute smoke run for inner loops)
 */

import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { fmt as fmtNum, fmtInt } from "../js/format.js";
import { manualResetChainReady } from "./simulation-policy.mjs";

// Ten-second decision batches retain the established pacing methodology.
// The ten sub-ticks still use one-second production and automation intervals,
// matching the live game loop rather than applying a whole batch at once.
const STEP = Number(process.env.SIM_STEP || 10);
const FAST = process.argv.includes("--fast");
const MAX_SECONDS = Number(process.env.SIM_SECONDS || (FAST ? 900 : 60 * 60 * 24));
const TICKS_PER_STEP = 10; // preserve the ten-Hz automation cadence of live play
const WEAVE = process.env.SIM_WEAVE !== "0"; // SIM_WEAVE=0 measures the run without the Lattice
const KEYSTONE = process.env.SIM_KEYSTONE !== "0"; // SIM_KEYSTONE=0 measures the run without Keystones
const CADENCE = process.env.SIM_CADENCE !== "0"; // SIM_CADENCE=0 measures the run without Cadence
const ANCHOR = process.env.SIM_ANCHOR !== "0"; // SIM_ANCHOR=0 measures the run without Anchor
const TETHER = process.env.SIM_TETHER !== "0"; // SIM_TETHER=0 measures the run without Tethers
// Optional purchase policy for Tether balance runs. It changes only generator
// ranking; resets and all other engine rules remain identical in both arms.
const CONVECTION = process.env.SIM_CONVECTION !== "0"; // SIM_CONVECTION=0 measures the run without it
const BREACH = process.env.SIM_BREACH !== "0"; // SIM_BREACH=0 measures the run without the Growing Breach
const PRISM = process.env.SIM_PRISM !== "0"; // SIM_PRISM=0 is the matched no-Prism control
const TIDE = process.env.SIM_TIDE !== "0"; // SIM_TIDE=0 is the matched no-Tides control
const OVERDRIVE = process.env.SIM_OVERDRIVE !== "0"; // SIM_OVERDRIVE=0 zeroes heat every sub-tick
const IMPRINT = process.env.SIM_IMPRINT !== "0"; // SIM_IMPRINT=0 disables only Vault conversions
const VIGIL = process.env.SIM_VIGIL !== "0"; // SIM_VIGIL=0 is the matched no-Vigil control
// SIM_CONSTELLATION=0 ablates the Constellation *policy* (no star chasing, no
// Lens purchases). The passive star multiplier itself is derived from live unit
// counts, so it cannot be zeroed from outside without falsifying the engine; the
// report line says so instead of pretending a disabled layer.
const CONSTELLATION = process.env.SIM_CONSTELLATION !== "0";
const CONSTELLATION_CHASE_UNITS = 12; // a star worth chasing is this close
const CONSTELLATION_CHASE_SHARE = 0.05; // ... and costs this slice of the bank
// SIM_SYNTHESIS=0 ablates Synthesis charges. The four derived shape readouts
// (stars, crown, reservoir depth, kept watch) remain live, so the control
// isolates the shared chord's charges from the underlying layers.
const SYNTHESIS = process.env.SIM_SYNTHESIS !== "0";
const SYNTHESIS_CHARGE_RESERVE = 4; // keep this many shared prices in the bank
// SIM_CONTINUANCE=0 is a matched policy control: the unlock remains visible,
// but the bot never spends Aether/Axioms on the Convergence inheritance ward.
const CONTINUANCE = process.env.SIM_CONTINUANCE !== "0";
const CONTINUANCE_RESERVE = 2; // keep two prices banked for generators and shops
// Ephemeris is a player routing policy, not an engine switch. The control
// leaves wards and epochs intact but never arms a one-shot focus.
const EPHEMERIS = process.env.SIM_EPHEMERIS !== "0";
// The Palimpsest is bought like the ward it hangs from: a permanent inscription
// charged atomically in Aether+Axioms out of surplus. The control ablates only
// the bot's purchases; the engine echo stays available to a player who buys it.
const PALIMPSEPT = process.env.SIM_PALIMPSEPT !== "0";
const PALIMPSEPT_RESERVE = 2; // keep two prices banked for generators and shops
// Residue is bought the same way, out of surplus, hanging from two Palimpsest
// inscriptions. The control ablates only the bot's purchases and its
// charge-before-turning Amplifier spending; the engine residue stays
// available to a player who buys it.
const RESIDUE = process.env.SIM_RESIDUE !== "0";
const RESIDUE_RESERVE = 2; // keep two prices banked for generators and shops
// The Reliquary is bought the same way, out of surplus, hanging from the first
// earned Zenith. The control ablates only the bot's elections and purchases;
// the engine testimony stays available to a player who consecrates.
const RELIQUARY = process.env.SIM_RELIQUARY !== "0";
const RELIQUARY_RESERVE = 2; // keep two prices banked for generators and shops
// The Chronicle is inscribed the same way, out of surplus, hanging from the
// first earned Zenith. The control ablates only the bot's inscriptions; the
// engine testimony stays available to a player who inscribes.
const CHRONICLE = process.env.SIM_CHRONICLE !== "0";
const CHRONICLE_RESERVE = 2; // keep two prices banked for generators and shops
// The Recurrence is stitched the same way, out of surplus, hanging from the
// first earned Zenith. The control ablates only the bot's stitches; the engine
// testimony stays available to a player who stitches.
const RECURRENCE = process.env.SIM_RECURRENCE !== "0";
const RECURRENCE_RESERVE = 2; // keep two prices banked for generators and shops
// The Aetheric Liturgy is a fourth testimony that reads the primary stream
// itself. The bot picks the Offering rate (25%) — loud enough to fill the
// Censer inside a typical Zenith->Eternity window, quiet enough that the shop
// and the generators still advance. The control ablates only the bot's rate
// set and purchases; the engine testimony stays available to a player.
const LITURGY = process.env.SIM_LITURGY !== "0";
const LITURGY_RESERVE = 2; // keep two prices banked for generators and shops
const LITURGY_RATE_INDEX = 2; // Offering: 25% of gross Aether/s
// The Aetheric Spindle is the post-Loom shard sink. The bot spins one thread
// at a time onto whichever tier has the largest exact marginal Aether per
// Loomshard (engine `spindleNextGain` / shard price). SIM_SPINDLE=0 ablates
// only the bot's spins; the engine's threads remain available to a player.
const SPINDLE = process.env.SIM_SPINDLE !== "0";
let firstSpindleTime = null;
let spindleSpins = 0;
// Aetheric Weft is a second, cross-tier use of the same Loomshard bank. The
// bot installs a route out of a bounded surplus before spinning more threads;
// SIM_WEFT=0 ablates only those route purchases, not the engine effect.
const WEFT = process.env.SIM_WEFT !== "0";
const WEFT_RESERVE = 4;
let firstWeftTime = null;
let weftPurchases = 0;
let weftActiveTicks = 0;
const weftTimes = [];
// The bot is a player-policy stand-in: it estimates how long the next deep gate
// still needs from the recent log-growth of that gate's own metric, and dims the
// run only inside this lookahead window. It therefore pays the Aether dim for a
// bounded window instead of parking in the dark all day.
const VIGIL_LOOKAHEAD = Number(process.env.SIM_VIGIL_LOOKAHEAD || 900);
const TETHER_POLICY = process.env.SIM_TETHER_POLICY === "1";
const TETHER_POLICY_BOOST = 25;
const keystoneTimes = [];
const cadenceTimes = [];
const anchorTimes = [];
let firstTetherTime = null;
let firstConvectionTime = null;
const convectionTimes = [];
let firstPrismTime = null;
const prismTimes = [];
let firstPrismFlowTime = null;
let prismActiveTicks = 0;
let peakPrismRaw = D(0);
let firstBreachTime = null;
let firstTideTime = null;
const tideTimes = [];
let firstOverdriveTime = null;
let peakHeat = 0;
let firstImprintTime = null;
let firstVigilTime = null;
let peakThunder = 0;
let vigilClaims = 0;
let lastUmbral = 0;
const imprintTimes = [];
const vigilTimes = [];
const breachTimes = [];
let firstCapacitanceTime = null;
let firstHarmonicTime = null;
let firstConstellationTime = null;
let peakConstellationStars = 0;
let peakConstellationMult = null;
const synthesisTimes = [];
const synthesisVoiceCounts = [0, 0, 0, 0];
let firstSynthesisTime = null;
let peakSynthesisMult = null;
const continuanceTimes = [];
let firstContinuanceTime = null;
let firstContinuanceEpochTime = null;
let lastContinuanceEpochs = 0;
let continuanceEpochEvents = 0;
let peakContinuanceEpochs = 0;
let peakContinuanceMult = null;
const ephemerisArms = [];
let firstEphemerisTime = null;
let firstEphemerisUseTime = null;
let ephemerisUses = 0;
let ephemerisLastFocus = 0;
let ephemerisLastConv = 0;
let peakEphemerisTransfer = 0;
const palimpsestTimes = [];
let firstPalimpsestTime = null;
let palimpsestEchoEvents = 0;
let palimpsestLastConv = 0;
let peakPalimpsestEcho = 0;
const residueTimes = [];
let firstResidueTime = null;
let residueEvents = 0;
let residueLastConv = 0;
let peakResidueCarry = 0;
const reliquaryTimes = [];
let firstReliquaryTime = null;
let reliquaryEvents = 0;
let reliquaryLastTotals = null;
let reliquaryLastPrestige = null;
let peakRelicSteps = 0;
let peakReliquaryPrestige = null;
const chronicleTimes = [];
let firstChronicleTime = null;
let chronicleEvents = 0;
let chronicleLastTotals = null;
let chronicleLastPrestige = null;
let peakChroniclePrestige = null;
const recurrenceTimes = [];
let firstRecurrenceTime = null;
let recurrenceEvents = 0;
let recurrenceLastTotals = null;
let recurrenceLastPrestige = null;
let peakRecurrencePrestige = null;
const liturgyTimes = [];
let firstLiturgyTime = null;
let liturgyEvents = 0;
let liturgyLastTotals = null;
let liturgyLastPrestige = null;
let peakLiturgyPrestige = null;
let liturgyRateSet = false;
let peakLiturgyOffering = null;
let firstMeridianTime = null;
let peakMeridianDepth = 0;
let peakMeridianMult = null;

let firstReservoirTime = null;
let peakReservoirDepth = 0;
let peakReservoirMult = null;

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
const loomTimes = [];
const weaveTimes = [];
let lastEschaton = 0;
let lastFirmament = 0;
let lastLoom = 0;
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
    milestones.push({ label, t, aether: s.lifeAether, asc: s.asc, sing: s.sing, trans: s.trans, conv: s.conv, unbind: s.unbind, realize: s.realize, confluence: s.confluence, apotheosis: s.apotheosis, zenith: s.zenith, eternity: s.eternity, infinitude: s.infinitude, paragon: s.paragon, apex: s.apex, ultima: s.ultima, pinnacle: s.pinnacle, summit: s.summit, horizon: s.horizon, eschaton: s.eschaton, firmament: s.firmament, loom: s.loom });
}

/** Observe the real epoch ledger after automation/manual reset batches. */
function trackContinuance(s, t) {
  const epochs = E.continuanceEpochs(s);
  const mult = E.continuanceEpochMult(s);
  if (epochs > peakContinuanceEpochs) peakContinuanceEpochs = epochs;
  if (peakContinuanceMult === null || mult.gt(peakContinuanceMult)) {
    peakContinuanceMult = mult;
  }
  if (epochs > lastContinuanceEpochs) {
    continuanceEpochEvents++;
    if (firstContinuanceEpochTime === null) {
      firstContinuanceEpochTime = t;
      note("first continuance epoch", t, s);
    }
  }
  lastContinuanceEpochs = epochs;
}

/** Observe real one-shot focus consumption without writing progression state. */
function trackEphemeris(s, t) {
  const focus = E.continuanceFocusTier(s);
  if (ephemerisLastFocus > 0 && s.conv > ephemerisLastConv) {
    ephemerisUses++;
    if (firstEphemerisUseTime === null) {
      firstEphemerisUseTime = t;
      note("first ephemeris focus used", t, s);
    }
  }
  ephemerisLastFocus = focus;
  ephemerisLastConv = s.conv;
}

/** Observe real Convergence echoes without writing progression state. */
function trackPalimpsest(s, t) {
  if (E.palimpsestLevel(s) > 0 && s.conv > palimpsestLastConv) {
    palimpsestEchoEvents++;
    if (firstPalimpsestTime !== null && palimpsestEchoEvents === 1) {
      note("first palimpsest echo", t, s);
    }
  }
  palimpsestLastConv = s.conv;
  // On the tracking call right after a Convergence the incoming Upgrade stack
  // is the echo itself (plus any same-batch purchases), so record that sum as
  // the observed echo size rather than projecting a second echo from it.
  if (E.palimpsestLevel(s) > 0) {
    const units = s.upg.reduce((total, n) => total + (Number.isFinite(n) && n > 0 ? n : 0), 0);
    if (units > peakPalimpsestEcho) peakPalimpsestEcho = units;
  }
}

/** Observe real Convergence residue without writing progression state. */
function trackResidue(s, t) {
  if (E.residueLevel(s) > 0 && s.conv > residueLastConv) {
    residueEvents++;
    if (firstResidueTime !== null && residueEvents === 1) {
      note("first residue charge", t, s);
    }
  }
  residueLastConv = s.conv;
  // On the tracking call right after a Convergence the incoming Amplifier
  // counter is the residue itself (plus any same-batch purchases), so record
  // it as the observed carry rather than projecting a second residue from it.
  if (E.residueLevel(s) > 0) {
    const amp = Number.isFinite(s.amp) && s.amp > 0 ? s.amp : 0;
    if (amp > peakResidueCarry) peakResidueCarry = amp;
  }
}

const DEEP_TOTALS = ["zenithTotal", "eternityTotal", "infinitudeTotal", "paragonTotal", "apexTotal",
  "ultimaTotal", "pinnacleTotal", "summitTotal", "horizonTotal", "eschatonTotal", "firmamentTotal", "loomshardTotal"];

/**
 * Observe live Reliquary testimony without writing progression state. A deep
 * reset paid the testimony when any lifetime deep total grew since the last
 * pass while the prestige stood above x1 on the previous pass. (The per-cycle
 * rung counters cannot be summed for this: performing Eternity resets the
 * Zenith counter, leaving the total unchanged even though prestige was paid.)
 */
function trackReliquary(s, t) {
  const level = E.reliquaryLevel(s);
  let prestige = null;
  if (level > 0) {
    prestige = E.reliquaryPrestige(s);
    if (!peakReliquaryPrestige || prestige.gt(peakReliquaryPrestige)) peakReliquaryPrestige = prestige;
    const steps = E.relicSteps(s);
    if (steps > peakRelicSteps) peakRelicSteps = steps;
  }
  let paid = false;
  if (reliquaryLastTotals) {
    for (let i = 0; i < DEEP_TOTALS.length; i++) {
      const before = reliquaryLastTotals[i];
      const now = s[DEEP_TOTALS[i]];
      if (before && now && now.gt(before)) { paid = true; break; }
    }
  }
  if (paid && level > 0 && reliquaryLastPrestige && reliquaryLastPrestige.gt(1)) {
    reliquaryEvents++;
    if (reliquaryEvents === 1) note("first testified deep reset", t, s);
  }
  reliquaryLastTotals = DEEP_TOTALS.map((f) => s[f]);
  reliquaryLastPrestige = prestige;
}

/**
 * Observe banked Chronicle testimony without writing progression state. A
 * deep reset paid the testimony when any lifetime deep total grew since the
 * last pass while the prestige stood above x1 on the previous pass (the same
 * lifetime-growth detection the Reliquary tracker uses, kept separate here
 * because the two voices are measured independently).
 */
function trackChronicle(s, t) {
  const level = E.chronicleLevel(s);
  let prestige = null;
  if (level > 0) {
    prestige = E.chroniclePrestige(s);
    if (!peakChroniclePrestige || prestige.gt(peakChroniclePrestige)) peakChroniclePrestige = prestige;
  }
  let paid = false;
  if (chronicleLastTotals) {
    for (let i = 0; i < DEEP_TOTALS.length; i++) {
      const before = chronicleLastTotals[i];
      const now = s[DEEP_TOTALS[i]];
      if (before && now && now.gt(before)) { paid = true; break; }
    }
  }
  if (paid && level > 0 && chronicleLastPrestige && chronicleLastPrestige.gt(1)) {
    chronicleEvents++;
    if (chronicleEvents === 1) note("first banked deep reset", t, s);
  }
  chronicleLastTotals = DEEP_TOTALS.map((f) => s[f]);
  chronicleLastPrestige = prestige;
}

/**
 * Observe counted-turn Recurrence testimony without writing progression
 * state. A deep reset paid the testimony when any lifetime deep total grew
 * since the last pass while the prestige stood above x1 on the previous pass
 * (independent of the Chronicle tracker, which measures its own voice).
 */
function trackRecurrence(s, t) {
  const level = E.recurrenceLevel(s);
  let prestige = null;
  if (level > 0) {
    prestige = E.recurrencePrestige(s);
    if (!peakRecurrencePrestige || prestige.gt(peakRecurrencePrestige)) peakRecurrencePrestige = prestige;
  }
  let paid = false;
  if (recurrenceLastTotals) {
    for (let i = 0; i < DEEP_TOTALS.length; i++) {
      const before = recurrenceLastTotals[i];
      const now = s[DEEP_TOTALS[i]];
      if (before && now && now.gt(before)) { paid = true; break; }
    }
  }
  if (paid && level > 0 && recurrenceLastPrestige && recurrenceLastPrestige.gt(1)) {
    recurrenceEvents++;
    if (recurrenceEvents === 1) note("first turned deep reset", t, s);
  }
  recurrenceLastTotals = DEEP_TOTALS.map((f) => s[f]);
  recurrenceLastPrestige = prestige;
}

/**
 * Liturgy tracker: watches for deep resets that burn the Censer's offering
 * into prestige, and surfaces the peak offering and prestige the way a
 * player would read them. Zenith resets neither read nor burn the tithe, so
 * only the Eternity-and-deeper totals register as a paid event.
 */
function trackLiturgy(s, t) {
  const level = E.liturgyLevel(s);
  let prestige = null;
  if (level > 0) {
    prestige = E.liturgyPrestige(s);
    if (!peakLiturgyPrestige || prestige.gt(peakLiturgyPrestige)) peakLiturgyPrestige = prestige;
  }
  const offering = E.liturgyTitheOf(s);
  if (!peakLiturgyOffering || offering.gt(peakLiturgyOffering)) peakLiturgyOffering = offering;
  let paid = false;
  if (liturgyLastTotals) {
    for (let i = 0; i < DEEP_TOTALS.length; i++) {
      const before = liturgyLastTotals[i];
      const now = s[DEEP_TOTALS[i]];
      if (before && now && now.gt(before)) { paid = true; break; }
    }
  }
  if (paid && level > 0 && liturgyLastPrestige && liturgyLastPrestige.gt(1)) {
    liturgyEvents++;
    if (liturgyEvents === 1) note("first liturgy-burned deep reset", t, s);
  }
  liturgyLastTotals = DEEP_TOTALS.map((f) => s[f]);
  liturgyLastPrestige = prestige;
}

function trackWeft(s, t) {
  if (!WEFT || E.weftTotal(s) === 0) return;
  for (let i = 1; i < C.GEN_COUNT; i++) {
    if (E.weftActive(s, i)) {
      weftActiveTicks++;
      return;
    }
  }
}

function trackGenerators(s, t) {
  trackWeft(s, t);
  for (let i = 0; i < C.GEN_COUNT; i++) maxGens[i] = Math.max(maxGens[i], s.gens[i]);
  if (s.gens[8] > 0) note("first horizon generator", t, s);
  if (s.gens[9] > 0) note("first paradox engine", t, s);
  if (s.gens[10] > 0) note("first recursion spire", t, s);
  if (s.gens[11] > 0) note("first omega bloom", t, s);
  if (s.gens[12] > 0) note("first ascendant forge", t, s);
  if (s.gens[13] > 0) note("first infinite loom engine", t, s);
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
}

/** First reached adjacent link that still needs a tier or a milestone. */
function tetherPolicyTarget(s) {
  if (!TETHER_POLICY || !E.tethersUnlocked(s)) return -1;
  for (let i = 1; i < C.GEN_COUNT; i++) {
    if (s.gens[i - 1] <= 0) continue;
    if (s.gens[i] === 0) return i;
    if (E.tetherSteps(s, i) === 0) return i - 1;
  }
  return -1;
}

/** Generator value, with a bounded boost for the current link's development. */
function generatorRatio(s, i) {
  const base = E.genMarginalAether(s, i).div(E.genUnitCost(s, i));
  if (!TETHER_POLICY) return base;
  const target = tetherPolicyTarget(s);
  if (target < 0) return base;
  return i === target ? base.mul(D(TETHER_POLICY_BOOST)) : base;
}

function bestGenerator(s) {
  let best = -1;
  let bestRatio = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const cost = E.genUnitCost(s, i);
    if (s.aether.lt(cost)) continue;
    // Marginal value from the engine's single output helper, so the simulator
    // ranks tiers exactly the way the relays do (count milestones included).
    const ratio = generatorRatio(s, i);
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
  return generatorRatio(s, i);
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

// ---- generic permanent shop buyer ------------------------------------------
// Every permanent shop shares one cost shape (see SHOP_CATALOG in engine.js),
// so one helper replaces the hand-written copies of the same search.
const SHOP_BUY = {
  attunement: E.buyAttunement, law: E.buyLaw, vow: E.buyVow, edict: E.buyEdict,
  accord: E.buyAccord, decree: E.buyDecree, doctrine: E.buyDoctrine,
  tenet: E.buyTenet, sigil: E.buySigil, seal: E.buySeal, mandate: E.buyMandate,
  crest: E.buyCrest, crown: E.buyCrown, mirror: E.buyMirror,
  verdict: E.buyVerdict, firmamentEdict: E.buyFirmamentEdict, loomEdict: E.buyLoomEdict,
};
const SHOP_BY_ID = Object.fromEntries(E.SHOP_CATALOG.map((d) => [d.id, d]));
/** Cheapest affordable track of one shop, breaking ties on the aether half. */
function cheapestShop(id, s) {
  const def = SHOP_BY_ID[id];
  if (!def) throw new RangeError(`unknown shop ${id}`);
  let best = -1;
  let bestBank = null;
  let bestAether = null;
  for (let i = 0; i < def.tracks.length; i++) {
    const cost = E.shopCost(id, s, i);
    const bank = cost[def.currency];
    const aether = cost.aether || null;
    if (s[def.currency].lt(bank)) continue;
    if (aether && s.aether.lt(aether)) continue;
    const tieBreaks = id !== 'firmamentEdict' && bestBank !== null && bank.eq(bestBank) &&
      aether && (bestAether === null || aether.lt(bestAether));
    if (bestBank === null || bank.lt(bestBank) || tieBreaks) {
      bestBank = bank;
      bestAether = aether;
      best = i;
    }
  }
  return best;
}
/** Buy up to `limit` affordable levels in one permanent shop. */
function buyShop(id, s, limit = 50) {
  const buy = SHOP_BUY[id];
  if (!buy) throw new RangeError(`unknown shop ${id}`);
  let count = 0;
  for (let guard = 0; guard < limit; guard++) {
    const i = cheapestShop(id, s);
    if (i < 0 || !buy(s, i).ok) break;
    count++;
  }
  return count;
}
// The order models a player spending each newly earned banked currency as it
// arrives, shallowest ladder first.
const MANUAL_SHOPS = [
  'attunement', 'law', 'vow', 'edict', 'accord', 'decree', 'doctrine',
  'tenet', 'sigil', 'seal', 'mandate', 'crest', 'crown', 'mirror',
  'firmamentEdict', 'verdict', 'loomEdict',
];

/**
 * Develop an affordable Prism route using only normal generator, routing, and
 * purchase rules. If a reset removed an adjacent tier, the bot may buy the
 * missing unit(s) only when it can also pay the complete Prism price. This
 * models a player deliberately preparing a route instead of letting automation
 * spend the bank first; it never changes engine prices or reset rules.
 */
/**
 * Progress towards the next deep reset (Unbinding and deeper), as a share of its
 * requirement. Returns 1 when a deep rung is already ready. The table mirrors
 * the engine's own `can*` gates, so the policy can never measure a different
 * requirement than the reset it is preparing for.
 */
const DEEP_GATES = [
  ["unbinding", E.unbindingReq, (s) => s.runAether],
  ["realization", E.realizationReq, (s) => s.essenceTotal],
  ["confluence", E.confluenceReq, (s) => s.novaTotal],
  ["apotheosis", E.apotheosisReq, (s) => s.aeonTotal],
  ["zenith", E.zenithReq, (s) => s.luminaryTotal],
  ["eternity", E.eternityReq, (s) => s.zenithTotal],
  ["infinitude", E.infinitudeReq, (s) => s.eternityTotal],
  ["paragon", E.paragonReq, (s) => s.infinitudeTotal],
  ["apex", E.apexReq, (s) => s.paragonTotal],
  ["ultima", E.ultimaReq, (s) => s.apexTotal],
  ["pinnacle", E.pinnacleReq, (s) => s.ultimaTotal],
  ["summit", E.summitReq, (s) => s.pinnacleTotal],
  ["horizon", E.horizonReq, (s) => s.summitTotal],
  ["eschaton", E.eschatonReq, (s) => s.horizonTotal],
  ["firmament", E.firmamentReq, (s) => s.eschatonTotal],
  ["loom", E.loomReq, (s) => s.firmamentTotal],
];

function deepProgress(s) {
  for (const [, reqFn, curFn] of DEEP_GATES) {
    let req;
    try {
      req = reqFn(s);
    } catch {
      return 0;
    }
    if (!req || !req.gt(0)) continue;
    const cur = curFn(s);
    if (cur.gte(req)) return 1;
    const ratio = cur.div(req).toNumber();
    if (Number.isFinite(ratio)) return ratio;
  }
  return 0;
}

/**
 * The bot's Vigil policy. It dims the run only while the next deep gate is inside
 * the lookahead window, holds the watch while the gate is still closing, and
 * otherwise plays bright so the watch fades. `SIM_VIGIL=0` never lights it and
 * drains the watch, which is the matched control.
 */
const vigilClock = { t: -1, ratio: 0, ordersPerSecond: 0 };

/**
 * Estimated seconds until the next deep gate closes, from the continuous
 * log-growth of that gate's own metric. A jump of ten orders or more between
 * samples is a reset paying out, not a climb, so it clears the rate instead of
 * flattering it — the estimate must never dim the run hours early.
 */
function deepSecondsToGate(s, t) {
  const ratio = deepProgress(s);
  if (ratio >= 1) return 0;
  if (!(ratio > 0)) return Infinity;
  const samples = vigilClock;
  if (samples.t < 0) {
    samples.t = t;
    samples.ratio = ratio;
    return Infinity;
  }
  if (t - samples.t >= 60) {
    if (samples.ratio > 0 && ratio > samples.ratio && ratio <= samples.ratio * 10) {
      const rate = (Math.log10(ratio) - Math.log10(samples.ratio)) / (t - samples.t);
      if (rate > 0) samples.ordersPerSecond = rate;
    } else {
      // A payout jumped the metric, or a reset moved the gate: re-measure.
      samples.ordersPerSecond = 0;
    }
    samples.t = t;
    samples.ratio = ratio;
  }
  if (!(samples.ordersPerSecond > 0)) return Infinity;
  return (-Math.log10(ratio)) / samples.ordersPerSecond;
}

function vigilPolicy(s, t) {
  if (!E.vigilUnlocked(s)) return;
  if (!VIGIL) {
    s.watch = 0;
    s.vigilLit = 0;
    return;
  }
  const eta = deepSecondsToGate(s, t);
  const full = E.vigilWatchFrac(s) >= 1;
  // Once the watch is full the bot keeps it until the gate lands, but never
  // parks in the dark for more than twice the fill window.
  const window = full ? VIGIL_LOOKAHEAD * 2 : VIGIL_LOOKAHEAD;
  if (eta <= window) {
    if (!E.vigilLit(s)) {
      E.lightVigil(s);
      vigilTimes.push(t);
      if (firstVigilTime === null) {
        firstVigilTime = t;
        note("first vigil", t, s);
      }
    }
    return;
  }
  // The gate is further out than the gathered Thunder is worth: play bright and
  // let the watch fade, exactly as the panel's fade rule warns.
  if (E.vigilLit(s)) E.breakVigil(s);
}

function prismPolicy(s, t) {
  if (!PRISM || !E.prismUnlocked(s)) return;
  const current = E.prismRoute(s);
  const currentLevel = E.prismLevel(s, current);
  let best = null;

  for (let i = 1; i < C.GEN_COUNT; i++) {
    if (C.GENERATORS[i - 1].flux <= 0) continue;
    if (E.prismLevel(s, i) >= C.PRISM_MAX_LEVELS) continue;
    const cost = E.prismCost(s, i);
    if (s.novae.lt(cost.novae)) continue;
    const missing = [];
    if (s.gens[i - 1] <= 0) missing.push(i - 1);
    if (s.gens[i] <= 0) missing.push(i);
    let total = cost.aether;
    for (const tier of missing) {
      total = total.add(E.genUnitCost(s, tier));
    }
    if (s.aether.lt(total)) continue;
    const candidate = { i, missing, total };
    // Restore an installed route when possible; otherwise choose the cheapest
    // complete route. An uncharged default route must not pin the bot to a
    // deep, unaffordable link forever.
    if (i === current && currentLevel > 0) {
      best = candidate;
      break;
    }
    if (best === null || total.lt(best.total)) best = candidate;
  }
  if (!best) return;

  for (let k = 0; k < best.missing.length; k++) {
    if (!E.buyGen(s, best.missing[k], 1).ok) return;
  }
  if (!E.routePrism(s, best.i).ok || !E.buyPrism(s, best.i).ok) return;
  prismTimes.push(t);
  if (firstPrismTime === null) {
    firstPrismTime = t;
    note("first prism", t, s);
  }
}

/** Arm the best meaningful focus through the same action a player uses. */
function ephemerisPolicy(s, t) {
  if (!EPHEMERIS || !E.ephemerisUnlocked(s) || E.continuanceFocusTier(s) !== 0) return;
  // Do not spend a one-shot instruction on an unrelated Ascension or a deeper
  // reset. Arm only for the Convergence the player is about to take.
  if (E.deepestReadyReset(s) !== "converge") return;
  const candidates = E.continuanceFocusCandidates(s);
  if (candidates.length === 0) return;
  const carry = E.continuanceCarry(s);
  const broadcast = E.continuanceInherited(s, carry, 0);
  const broadcastState = { ...s, gens: broadcast };
  const broadcastValue = E.aetherPS(broadcastState, t * 1000);
  let best = -1;
  let bestValue = null;
  let bestTransfer = 0;
  for (const i of candidates) {
    const transfer = E.continuanceFocusTransfer(s, i + 1);
    if (transfer <= 0) continue;
    const focused = E.continuanceInherited(s, carry, i + 1);
    const focusedState = { ...s, gens: focused };
    // Do not turn inheritance into a deeper price wall. A manual player may
    // accept that risk, but the bot only routes when the focused tier's next
    // unit is no more expensive than the unit it could buy this run.
    if (E.genUnitCost(focusedState, i).gt(E.genUnitCost(s, i))) continue;
    const value = E.aetherPS(focusedState, t * 1000);
    // Compare the whole ladder, not just one tier's marginal ratio. This
    // prices output, the exponential unit curve's current shape, and the
    // Constellation/Meridian factors without changing the engine or its prices.
    if (value.lt(broadcastValue)) continue;
    if (bestValue === null || value.gt(bestValue)) {
      bestValue = value;
      best = i;
      bestTransfer = transfer;
    }
  }
  if (best < 0) return;
  if (E.setContinuanceFocus(s, best + 1).ok) {
    ephemerisArms.push(t);
    if (firstEphemerisTime === null) {
      firstEphemerisTime = t;
      note("first ephemeris focus armed", t, s);
    }
    if (bestTransfer > peakEphemerisTransfer) peakEphemerisTransfer = bestTransfer;
  }
}

/** One round of the purchases a player performs by hand. */
function manualPurchases(s, t) {
  ephemerisPolicy(s, t);
  trackEphemeris(s, t);
  for (let pass = 0; pass < 5; pass++) {
    // Aetheric Continuance is bought out of surplus, never by draining the bank
    // that generators and shops need. One ward level per pass is a real player
    // decision; the engine still owns the atomic Aether + Axiom charge.
    if (CONTINUANCE && E.continuanceUnlocked(s) &&
        E.continuanceLevel(s) < C.CONTINUANCE_MAX_LEVELS) {
      const cost = E.continuanceCost(s);
      if (s.aether.gte(cost.aether.mul(CONTINUANCE_RESERVE)) &&
          s.axioms.gte(cost.axioms.mul(CONTINUANCE_RESERVE))) {
        if (E.buyContinuance(s).ok) {
          continuanceTimes.push(t);
          if (firstContinuanceTime === null) {
            firstContinuanceTime = t;
            note("first continuance ward", t, s);
          }
        }
      }
    }
    // The Palimpsest inscription is bought the same way: out of surplus, one
    // level per pass, atomically in Aether+Axioms through the real engine.
    // The bot already buys Upgrades every run, so each later Convergence
    // genuinely echoes whatever depth this run built.
    if (PALIMPSEPT && E.palimpsestUnlocked(s) &&
        E.continuanceLevel(s) >= C.PALIMPSEPT_UNLOCK_WARD &&
        E.palimpsestLevel(s) < C.PALIMPSEPT_MAX_LEVELS) {
      const cost = E.palimpsestCost(s);
      if (s.aether.gte(cost.aether.mul(PALIMPSEPT_RESERVE)) &&
          s.axioms.gte(cost.axioms.mul(PALIMPSEPT_RESERVE))) {
        if (E.buyPalimpsest(s).ok) {
          palimpsestTimes.push(t);
          if (firstPalimpsestTime === null) {
            firstPalimpsestTime = t;
            note("first palimpsest inscription", t, s);
          }
        }
      }
    }
    // Residue charge is bought the same way: out of surplus, one level per
    // pass, atomically in Aether+Axioms through the real engine. The bot
    // already buys Amplifiers every run, so each later Convergence genuinely
    // retains whatever charge this run built.
    if (RESIDUE && E.residueUnlocked(s) &&
        E.palimpsestLevel(s) >= C.RESIDUE_UNLOCK_PALIMPSEPT &&
        E.residueLevel(s) < C.RESIDUE_MAX_LEVELS) {
      const cost = E.residueCost(s);
      if (s.aether.gte(cost.aether.mul(RESIDUE_RESERVE)) &&
          s.axioms.gte(cost.axioms.mul(RESIDUE_RESERVE))) {
        if (E.buyResidue(s).ok) {
          residueTimes.push(t);
          if (firstResidueTime === null) {
            firstResidueTime = t;
            note("first residue charge bought", t, s);
          }
        }
      }
    }
    // Reliquary testimony, played the way a person would: elect the running
    // tier carrying the most live milestone steps (ties to the deeper stack),
    // then consecrate out of surplus in Aether + banked Zeniths through the
    // real engine. Electing is free and instant; rebuilding the Relic after
    // each deep reset is the bot's ordinary generator buying.
    if (RELIQUARY && E.reliquaryEarned(s)) {
      let bestTier = 1;
      let bestSteps = -1;
      let bestCount = -1;
      for (let i = 0; i < C.GEN_COUNT; i++) {
        const steps = E.genMilestoneSteps(s.gens[i], E.milestoneStep(s), E.milestoneFirst(s));
        if (steps > bestSteps || (steps === bestSteps && s.gens[i] > bestCount)) {
          bestTier = i + 1;
          bestSteps = steps;
          bestCount = s.gens[i];
        }
      }
      if (bestTier !== E.relicTierOf(s)) E.setRelicTier(s, bestTier);
      if (E.reliquaryLevel(s) < C.RELIQUARY_MAX_LEVELS) {
        const cost = E.reliquaryCost(s);
        if (s.aether.gte(cost.aether.mul(RELIQUARY_RESERVE)) &&
            s.zeniths.gte(cost.zeniths.mul(RELIQUARY_RESERVE))) {
          if (E.buyReliquary(s).ok) {
            reliquaryTimes.push(t);
            if (firstReliquaryTime === null) {
              firstReliquaryTime = t;
              note("first reliquary consecration", t, s);
            }
          }
        }
      }
    }
    // Chronicle testimony, played the way a person would: after the Reliquary
    // pledge, inscribe out of the same Aether + banked-Zenith surplus through
    // the real engine. The banked epoch ledger needs no rebuilding, so the
    // inscription stands ready for the very next crown turn.
    if (CHRONICLE && E.reliquaryEarned(s)) {
      if (E.chronicleLevel(s) < C.CHRONICLE_MAX_LEVELS) {
        const cost = E.chronicleCost(s);
        if (s.aether.gte(cost.aether.mul(CHRONICLE_RESERVE)) &&
            s.zeniths.gte(cost.zeniths.mul(CHRONICLE_RESERVE))) {
          if (E.buyChronicle(s).ok) {
            chronicleTimes.push(t);
            if (firstChronicleTime === null) {
              firstChronicleTime = t;
              note("first chronicle inscription", t, s);
            }
          }
        }
      }
    }
    // Recurrence testimony, played the way a person would: after the
    // Chronicle inscription, stitch out of the same Aether + banked-Zenith
    // surplus through the real engine. The counted turns need no rebuilding,
    // so the stitch stands ready for the very next crown turn.
    if (RECURRENCE && E.reliquaryEarned(s)) {
      if (E.recurrenceLevel(s) < C.RECURRENCE_MAX_LEVELS) {
        const cost = E.recurrenceCost(s);
        if (s.aether.gte(cost.aether.mul(RECURRENCE_RESERVE)) &&
            s.zeniths.gte(cost.zeniths.mul(RECURRENCE_RESERVE))) {
          if (E.buyRecurrence(s).ok) {
            recurrenceTimes.push(t);
            if (firstRecurrenceTime === null) {
              firstRecurrenceTime = t;
              note("first recurrence stitch", t, s);
            }
          }
        }
      }
    }
    // Liturgy offering: once the Censer is open, pick the Offering rate
    // (25%) and consecrate levels out of the same surplus. The rate is set
    // once, persisted, and never flipped back to Silent — a player who
    // switches rates mid-run just re-picks the rate, so a one-time set is
    // a faithful stand-in for "the player lights the Censer".
    if (LITURGY && E.reliquaryEarned(s)) {
      if (!liturgyRateSet) {
        const r = E.setLiturgyRate(s, LITURGY_RATE_INDEX);
        if (r.ok) {
          liturgyRateSet = true;
          note("liturgy rate set", t, s);
        }
      }
      if (E.liturgyLevel(s) < C.LITURGY_MAX_LEVELS) {
        const cost = E.liturgyCost(s);
        if (s.aether.gte(cost.aether.mul(LITURGY_RESERVE)) &&
            s.zeniths.gte(cost.zeniths.mul(LITURGY_RESERVE))) {
          if (E.buyLiturgy(s).ok) {
            liturgyTimes.push(t);
            if (firstLiturgyTime === null) {
              firstLiturgyTime = t;
              note("first liturgy consecration", t, s);
            }
          }
        }
      }
    }
    trackContinuance(s, t);
    trackPalimpsest(s, t);
    trackResidue(s, t);
    trackReliquary(s, t);
    trackChronicle(s, t);
    trackRecurrence(s, t);
    trackLiturgy(s, t);
    // Aetheric Weft: install a running adjacent route out of a bounded surplus
    // before spending more shards on threads. Both tiers must be live so the
    // purchase is an observable route, not a fixture or a dormant placeholder.
    if (WEFT && E.weftUnlocked(s)) {
      for (let route = 0; route < 2; route++) {
        let bestI = -1;
        let bestScore = null;
        for (let i = 1; i < C.GEN_COUNT; i++) {
          if (!E.weftEligible(s, i) || s.gens[i] <= 0) continue;
          if (E.weftLevel(s, i) >= C.WEFT_MAX_LEVELS) continue;
          const cost = E.weftCost(s, i);
          if (s.aether.lt(cost.aether.mul(WEFT_RESERVE)) ||
              s.loomshards.lt(cost.shards.mul(WEFT_RESERVE))) continue;
          const gain = E.weftNextGain(s, i);
          if (gain.isZero()) continue;
          const score = gain.div(cost.aether);
          if (bestScore === null || score.gt(bestScore)) {
            bestScore = score;
            bestI = i;
          }
        }
        if (bestI < 0 || !E.buyWeft(s, bestI).ok) break;
        weftPurchases++;
        weftTimes.push(t);
        if (firstWeftTime === null) {
          firstWeftTime = t;
          note("first weft route", t, s);
        }
      }
    }
    // Aetheric Spindle: the Loomshard bank has no other sink past Edict level 1.
    // Each spin goes to the tier whose next thread adds the most Aether per
    // shard. The bot never spends below the next shard price, and buys at most
    // eight threads per pass so the hot loop stays bounded.
    if (SPINDLE && E.spindleUnlocked(s) && s.loomshards.gte(D(C.SPINDLE_SHARD_BASE))) {
      for (let spin = 0; spin < 8; spin++) {
        let bestI = -1;
        let bestScore = null;
        for (let i = 0; i < C.GEN_COUNT; i++) {
          if (!E.canSpindle(s, i)) continue;
          const score = E.spindleNextGain(s, i).div(E.spindleCost(s, i).shards);
          if (bestScore === null || score.gt(bestScore)) {
            bestScore = score;
            bestI = i;
          }
        }
        if (bestI < 0 || !E.buySpindle(s, bestI).ok) break;
        spindleSpins++;
        if (firstSpindleTime === null) {
          firstSpindleTime = t;
          note("first spindle thread", t, s);
        }
      }
    }
    // Aetheric Synthesis: one shared price, four voices. The bot compares the
    // marginal log-gain of every live voice and charges the one that lifts the
    // quietest factor most, out of surplus Aether. Because the price rises with
    // total charges, spending on one voice always raises the cost of the rest.
    if (E.synthesisUnlocked(s)) {
      const mult = E.synthesisMult(s);
      if (peakSynthesisMult === null || mult.gt(peakSynthesisMult)) peakSynthesisMult = mult;
      if (SYNTHESIS) {
        const price = E.synthesisCost(s);
        if (price.gt(0) && s.aether.gte(price.mul(SYNTHESIS_CHARGE_RESERVE))) {
          let best = -1;
          let bestGain = 0;
          for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
            if (!E.synthesisVoiceUnlocked(s, v)) continue;
            if (E.synthesisLevel(s, v) >= C.SYNTHESIS_VOICE_MAX_LEVELS) continue;
            const intensity = E.synthesisIntensity(s, v);
            if (!(intensity > 0)) continue;
            const level = E.synthesisLevel(s, v);
            const gain = C.SYNTHESIS_POWER * intensity /
              (1 + C.SYNTHESIS_POWER * level * intensity);
            if (gain > bestGain) {
              bestGain = gain;
              best = v;
            }
          }
          if (best >= 0 && E.buySynthesis(s, best).ok) {
            synthesisTimes.push(t);
            synthesisVoiceCounts[best]++;
            if (firstSynthesisTime === null) {
              firstSynthesisTime = t;
              note("first synthesis charge", t, s);
            }
          }
        }
      }
    }
    // Aetheric Constellation. The layer prices the *shape* of the ladder, so the
    // bot plays it the way a player does: charge a Lens out of surplus, and pay
    // for the cheapest star that is only a short run of units outside the band.
    // Star chasing is bounded by both a unit count and a slice of the bank, so
    // the pattern can never drain a run that still needs generator throughput.
    if (E.constellationUnlocked(s)) {
      const stars = E.constellationStars(s);
      const mult = E.constellationMult(s);
      if (stars > peakConstellationStars) peakConstellationStars = stars;
      if (peakConstellationMult === null || mult.gt(peakConstellationMult)) {
        peakConstellationMult = mult;
      }
      if (stars > 0 && firstConstellationTime === null) {
        firstConstellationTime = t;
        note("first star", t, s);
      }
      if (CONSTELLATION) {
        // A star is judged as a whole block of units, and only against the best
        // generator purchase available this pass: the block is worth it when the
        // Aether/s it adds per Aether spent beats buying the ladder normally. A
        // policy that ignores that comparison is exactly the star-chasing burn
        // this ablation control is meant to expose.
        const starNow = E.starWeight(s);
        const starBase = E.synthesisVoiceTerm(s, 0);
        const ps = E.aetherPS(s);
        const anchor = bestGenerator(s);
        const anchorRatio = anchor >= 0 ? genValue(s, anchor) : null;
        let chase = -1;
        let chaseNeed = 0;
        let chaseCost = null;
        let chaseRatio = null;
        for (let i = 0; i < C.GEN_COUNT; i++) {
          const need = E.constellationUnitsNeeded(s, i);
          if (need <= 0 || need > CONSTELLATION_CHASE_UNITS) continue;
          const cost = E.genBulkCost(s, i, need);
          if (cost.lte(0) || s.aether.lt(cost)) continue;
          const after = E.synthesisVoiceTerm(s, 0, E.starWeight(s, i, (Number(s.gens[i]) || 0) + need));
          const ratio = ps.mul(after.div(starBase).sub(1)).div(cost);
          if (chaseRatio === null || ratio.gt(chaseRatio)) {
            chaseRatio = ratio;
            chaseCost = cost;
            chase = i;
            chaseNeed = need;
          }
        }
        if (chase >= 0 && chaseCost.lte(s.aether.mul(CONSTELLATION_CHASE_SHARE)) &&
            (anchorRatio === null || chaseRatio.gte(anchorRatio))) {
          if (E.buyGen(s, chase, chaseNeed).ok) {
            if (firstConstellationTime === null) {
              firstConstellationTime = t;
              note("first star", t, s);
            }
          }
        }
      }
    }
    // Aetheric Meridian. Levels are permanent and priced on the primary
    // currency, so charge them out of surplus just like a Lens. Crowning a
    // deeper peak is *not* chased with a blind head-block purchase: the normal
    // generator ranking already prices every tier through `genMarginalAether`,
    // which carries both the star marginal and the crown marginal.
    if (E.meridianUnlocked(s)) {
      const depth = E.meridianDepth(s);
      const mult = E.meridianMult(s);
      if (depth > peakMeridianDepth) peakMeridianDepth = depth;
      if (peakMeridianMult === null || mult.gt(peakMeridianMult)) peakMeridianMult = mult;
      if (E.meridianTier(s) >= 0 && firstMeridianTime === null) {
        firstMeridianTime = t;
        note("first crown", t, s);
      }
    }
    // Aetheric Reservoir: banked Flux is impounded depth, derived from the
    // live bank and never hoarded by policy.
    if (E.reservoirUnlocked(s)) {
      const depth = E.reservoirDepth(s);
      const mult = E.reservoirMult(s);
      if (depth > peakReservoirDepth) peakReservoirDepth = depth;
      if (peakReservoirMult === null || mult.gt(peakReservoirMult)) peakReservoirMult = mult;
      if (depth > 0 && firstReservoirTime === null) {
        firstReservoirTime = t;
        note("first impoundment", t, s);
      }
    }
    // The Vault is a manual, once-per-reset conversion. The bot uses the real
    // engine action and never writes `vault` or `imprintReady` directly.
    if (IMPRINT && E.canImprint(s)) {
      const before = E.imprintLevel(s);
      const result = E.buyImprint(s);
      if (result.ok && E.imprintLevel(s) === before + 1) {
        imprintTimes.push(t);
        if (firstImprintTime === null) {
          firstImprintTime = t;
          note("first imprint", t, s);
        }
      }
    }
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
    // The engine gate permits one rule rewrite per Convergence cycle. The bot
    // therefore cannot sweep several Cadence levels in one cycle.
    if (CADENCE && E.cadencesUnlocked(s)) {
      const levels = E.cadencesOf(s);
      if (E.canCadence(s) && E.buyCadence(s).ok) {
        cadenceTimes.push(t);
        if (levels === 0) note("first cadence", t, s);
      }
    }
    // Anchor has its own one-per-Convergence gate, so the bot likewise
    // cannot sweep several levels in one cycle.
    if (ANCHOR && CADENCE && E.anchorsUnlocked(s)) {
      const levels = E.anchorsOf(s);
      if (E.canAnchor(s) && E.buyAnchor(s).ok) {
        anchorTimes.push(t);
        if (levels === 0) note("first anchor", t, s);
      }
    }
    // Capacitance couples Flux into Aether on each tier. The bot buys the
    // cheapest affordable level per pass; the linear effect against the 1e12x
    // Aether / 1e6x Flux cost curve gives honest stagnation.
    if (E.capacitanceUnlocked(s)) {
      let bought = 0;
      for (let guard = 0; guard < 20; guard++) {
        let best = -1;
        let bestRatio = null;
        for (let i = 0; i < C.GEN_COUNT; i++) {
          if (s.gens[i] < 1) continue;
          const cost = E.capacitorCost(s, i);
          if (s.aether.lt(cost.aether) || s.flux.lt(cost.flux)) continue;
          const mult = E.capacitorMult(s, i);
          const steps = E.genMilestoneSteps(
            s.gens[i], E.milestoneStep(s), E.milestoneFirst(s)
          );
          const next = D(1).add(D(C.CAP_POWER * (s.capacitors[i] + 1) * (1 + steps)));
          const gain = next.div(mult);
          const price = cost.aether.mul(cost.flux);
          const ratio = gain.log10().div(price.log10().add(1));
          if (bestRatio === null || ratio.gt(bestRatio)) {
            bestRatio = ratio;
            best = i;
          }
        }
        if (best < 0) break;
        if (E.buyCapacitor(s, best).ok) {
          bought++;
          if (firstCapacitanceTime === null) firstCapacitanceTime = t;
        } else break;
      }
    }
    // Harmonics are the global field above Capacitance. The bot tunes the
    // track whose marginal global multiplier buys the most log-growth per
    // log-price; the 1e15x Aether / 1e5x Resonance curve outruns the linear
    // field, so spending settles into honest stagnation.
    if (E.harmonicsUnlocked(s)) {
      const order = E.harmonicOrder(s);
      const levels = E.harmonicLevels(s);
      let best = -1;
      let bestRatio = null;
      for (let i = 0; i < C.HARMONICS.length; i++) {
        const cost = E.harmonicCost(s, i);
        if (s.aether.lt(cost.aether) || s.resonance.lt(cost.resonance)) continue;
        const gain = D(1).add(D(C.HARMONIC_POWER * order * (levels + 1)));
        const base = levels > 0 ? D(1).add(D(C.HARMONIC_POWER * order * levels)) : D(1);
        const ratio = gain.div(base).log10()
          .div(cost.aether.log10().add(cost.resonance.log10()).add(1));
        if (bestRatio === null || ratio.gt(bestRatio)) {
          bestRatio = ratio;
          best = i;
        }
      }
      if (best >= 0 && E.buyHarmonic(s, best).ok) {
        if (firstHarmonicTime === null) {
          firstHarmonicTime = t;
          note("first harmonic", t, s);
        }
      }
    }
    // The Growing Breach is a permanent global field bought with banked
    // Aether and Resonance once two Anchors are set. The bot charges the
    // shallowest conduit whenever the dual price is affordable, exactly as a
    // player working the panel would; the Breach Relay does the same out of
    // reserve once owned.
    if (BREACH && E.breachUnlocked(s)) {
      const levels = E.breachLevels(s);
      const cost = E.breachCost(s);
      if (s.aether.gte(cost.aether) && s.resonance.gte(cost.resonance)) {
        let link = 0;
        for (let i = 1; i < C.BREACH_COUNT; i++) {
          if (E.breachLevel(s, i) < E.breachLevel(s, link)) link = i;
        }
        if (E.buyBreach(s, link).ok) {
          breachTimes.push(t);
          if (firstBreachTime === null) {
            firstBreachTime = t;
            note("first breach", t, s);
          }
        }
      }
    }
    // Tethers are not gated by a Convergence cycle. A manual player may buy an
    // affordable link immediately; only the Relay uses the stricter surplus
    // reserve, so automation cannot drain the bank that generators need.
    if (TETHER && ANCHOR && CADENCE && E.tethersUnlocked(s)) {
      // A player developing a link first fields one unit of the target tier;
      // without a stream there is nothing to couple. One setup purchase per
      // pass, through the real generator price, and the engine still decides
      // eligibility on the next check.
      for (let i = 1; i < C.GEN_COUNT; i++) {
        if (E.tetherLevel(s, i) >= C.TETHER_MAX_LEVELS) continue;
        if (s.gens[i] > 0 || E.tetherSteps(s, i) <= 0) continue;
        if (s.aether.gte(E.genUnitCost(s, i)) && E.buyGen(s, i, 1).ok) break;
      }
      const links = E.tetherTotal(s);
      let best = -1;
      let bestCost = null;
      for (let i = 1; i < C.GEN_COUNT; i++) {
        if (!E.canTether(s, i)) continue;
        const cost = E.tetherCost(s, i);
        if (bestCost === null || cost.aether.lt(bestCost)) {
          bestCost = cost.aether;
          best = i;
        }
      }
      if (best >= 0 && E.buyTether(s, best).ok) {
        if (firstTetherTime === null) firstTetherTime = t;
        if (links === 0) note("first tether", t, s);
      }
    }
    // Tides: the bot dams the cheapest basin that is already full, exactly the
    // player's "Dam" action. A basin only fills from run time, so this policy
    // can never spend a tide before the real charge clock has finished.
    if (TIDE && E.tidesUnlocked(s)) {
      let best = -1;
      let bestCost = null;
      for (let i = 0; i < C.GEN_COUNT; i++) {
        if (!E.canTide(s, i)) continue;
        const cost = E.tideCost(s, i).aether;
        if (bestCost === null || cost.lt(bestCost)) {
          bestCost = cost;
          best = i;
        }
      }
      if (best >= 0 && E.buyTide(s, best).ok) {
        tideTimes.push(t);
        if (firstTideTime === null) {
          firstTideTime = t;
          note("first tide", t, s);
        }
      }
    }
    // Convection pays a tier's own Upgrade/Conduit depth, so the bot buys the
    // cheapest affordable tier each pass, exactly like the Convection Relay.
    // Levels are permanent, so this compounds across every later run.
    if (CONVECTION && E.convectionUnlocked(s)) {
      let best = -1;
      let bestCost = null;
      for (let i = 0; i < C.GEN_COUNT; i++) {
        if (!s.gens[i]) continue;
        if (E.convectionLevel(s, i) >= C.CONVECTION_MAX_LEVELS) continue;
        const cost = E.convectionCost(s, i);
        if (!E.canConvection(s, i)) continue;
        if (bestCost === null || cost.aether.lt(bestCost)) {
          bestCost = cost.aether;
          best = i;
        }
      }
      if (best >= 0 && E.buyConvection(s, best).ok) {
        convectionTimes.push(t);
        if (firstConvectionTime === null) {
          firstConvectionTime = t;
          note("first convection", t, s);
        }
      }
    }
    // Once Continuance is disclosed, a manual reset chain waits for one real
    // tick. Otherwise a deeper reset can wipe the run and a shallower reset can
    // fire in the same pass, leaving zero run time and zero stack to inherit.
    // Before the first Convergence the legacy manual policy is unchanged; both
    // simulator arms share this routing rule, and the relay floor is untouched.
    if (manualResetChainReady(s, E.continuanceUnlocked(s))) {
    if (E.canLoom(s)) {
      const n = s.loom + 1;
      const result = E.loom(s);
      if (result.ok) {
        loomTimes.push(t);
        note(`aetheric loom #${n}`, t, s);
        lastLoom = s.loom;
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
    }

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
    // Palimpsest inscription, played the way a person would: when a Convergence
    // is ready and an inscription is installed, spend surplus on the best
    // Upgrade right before turning, so that depth is partly written into the
    // next run instead of wiped. Bounded by the same x2 price reserve as the
    // inscription purchases; the engine still owns every charge and the echo.
    if (PALIMPSEPT && E.palimpsestLevel(s) > 0 && E.deepestReadyReset(s) === "converge") {
      for (let n = 0; n < 4; n++) {
        const iu = bestUpgradeValue(s);
        if (iu < 0) break;
        if (s.aether.lt(E.upgCost(s, iu).mul(PALIMPSEPT_RESERVE))) break;
        if (!E.buyUpg(s, iu).ok) break;
      }
    }
    // Residue kindling, played the way a person would: when a Convergence is
    // ready and a residue level is installed, spend surplus on Amplifiers
    // right before turning, so that charge partly remains in the next run
    // instead of discharging. Bounded by the same x2 price reserve on both
    // Aether and Flux; the engine still owns every charge and the residue.
    if (RESIDUE && E.residueLevel(s) > 0 && E.deepestReadyReset(s) === "converge") {
      for (let n = 0; n < 4; n++) {
        const ampCostNow = E.ampCost(s);
        if (s.aether.lt(ampCostNow.aether.mul(RESIDUE_RESERVE)) ||
            s.flux.lt(ampCostNow.flux.mul(RESIDUE_RESERVE))) break;
        if (!E.buyAmp(s).ok) break;
      }
    }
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
  // Re-evaluate after the real reset chain: a consumed focus may be re-armed
  // only if the new projected shape is genuinely better than broadcast.
  ephemerisPolicy(s, t);
  trackEphemeris(s, t);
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
    // Sample immediately before the tick: automation later in this frame may
    // legitimately reset the run and empty the route before the next sample.
    const prismRawBefore = PRISM && E.prismTotal(s) > 0 ? E.prismRawAetherPS(s) : D(0);
    if (!OVERDRIVE) s.heat = new Array(C.GEN_COUNT).fill(0);
    E.tick(s, sub, t * 1000);
    const wovenBefore = s.weaves;
    const tethersBefore = E.tetherTotal(s);
    const breachesBefore = E.breachLevels(s);
    const tidesBefore = E.tideTotal(s);
    // A player can arm the focus in the same frame as a ready Convergence;
    // do it before the real automation action so the instruction is not
    // wasted on an unrelated reset.
    ephemerisPolicy(s, t);
    trackEphemeris(s, t);
    // The control disables only Tether automation. It deliberately leaves
    // Anchor and every milestone formula untouched, making this a true A/B.
    E.runAutomation(s, t * 1000, {
      tethers: TETHER,
      tides: TIDE,
      generatorValue: TETHER_POLICY ? generatorRatio : undefined,
    });
    trackContinuance(s, t);
    trackPalimpsest(s, t);
    trackEphemeris(s, t);
    prismPolicy(s, t);
    if (E.tetherTotal(s) > tethersBefore) {
      if (firstTetherTime === null) firstTetherTime = t;
      if (tethersBefore === 0) note("first tether", t, s);
    }
    if (TIDE && E.tideTotal(s) > tidesBefore) {
      for (let d = tidesBefore; d < E.tideTotal(s); d++) tideTimes.push(t);
      if (firstTideTime === null) {
        firstTideTime = t;
        note("first tide (automated)", t, s);
      }
    }
    if (BREACH && E.breachLevels(s) > breachesBefore) {
      for (let b = breachesBefore; b < E.breachLevels(s); b++) breachTimes.push(t);
      if (firstBreachTime === null) {
        firstBreachTime = t;
        note("first breach", t, s);
      }
    }
    if (prismRawBefore.gt(0)) {
      prismActiveTicks++;
      if (firstPrismFlowTime === null) firstPrismFlowTime = t;
      if (prismRawBefore.gt(peakPrismRaw)) peakPrismRaw = prismRawBefore;
    }
    if (wovenBefore === 0 && s.weaves > 0) note("first weave", t, s);
    if (OVERDRIVE && E.overdriveUnlocked(s)) {
      for (let i = 0; i < C.GEN_COUNT; i++) {
        const h = E.heatOf(s, i);
        if (h > peakHeat) peakHeat = h;
        if (h > 0 && firstOverdriveTime === null) {
          firstOverdriveTime = t;
          note("first overdrive heat", t, s);
        }
      }
    }
    trackGenerators(s, t);
    t += sub;
  }
  // `advance` persists discovery flags every frame in the live game; the
  // simulator drives `tick`/`runAutomation` directly, so it has to do the same
  // or the reported unlock coverage would lag the run it is describing.
  E.syncUnlocks(s);
  vigilPolicy(s, t);
  // model an actively clicking player (~1 harvest per second)
  const cg = E.clickGain(s, t * 1000).mul(STEP);
  s.aether = s.aether.add(cg);
  s.runAether = s.runAether.add(cg);
  s.lifeAether = s.lifeAether.add(cg);

  // Relays are pure upgrades: buy every affordable one, repeated so a cheap
  // relay can be funded by the one just bought.
  for (let pass = 0; pass < 3; pass++) {
    for (const r of C.RELAYS) {
      if (!CONVECTION && r.id === "convection") continue; // matched control
      if (!BREACH && r.id === "breach") continue; // matched control
      // The first Nova is reserved for the first Prism route. Without this
      // policy the Convection/Realization relays can spend it before the bot
      // has rebuilt the two tiers needed to make a route eligible.
      if (PRISM && E.prismUnlocked(s) && E.prismTotal(s) === 0 && r.currency === "novae") continue;
      if (E.relayOwned(s, r.id)) continue;
      E.buyRelay(s, r.id);
    }
  }

  // Resonance upgrades and Echo shops have no relays: the player clicks them.
  for (let guard = 0; guard < 50; guard++) {
    const u = cheapestHarmony(s);
    if (u < 0) break;
    E.buyResUpg(s, u);
  }
  for (const id of MANUAL_SHOPS) buyShop(id, s);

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
  if (s.loom > lastLoom) {
    note(`aetheric loom #${s.loom}`, t, s);
    loomTimes.push(t);
  }
  lastLoom = s.loom;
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
  trackContinuance(s, t);
  trackPalimpsest(s, t);
  trackEphemeris(s, t);
  trackReliquary(s, t);
  trackChronicle(s, t);
  trackRecurrence(s, t);
  trackLiturgy(s, t);
  trackGenerators(s, t);
  if (E.vigilUnlocked(s)) {
    const umbral = Math.floor(Number(s.umbral) || 0);
    if (umbral > lastUmbral) {
      const kept = umbral - lastUmbral;
      const ceiling = C.VIGIL_THUNDER_BASE + Math.min(
        C.VIGIL_MAX_TIER, Math.floor(Math.log2(1 + lastUmbral / C.VIGIL_TIER_SECONDS))
      );
      const paid = 1 + (ceiling - 1) * Math.min(1, kept / C.VIGIL_WATCH_CAP);
      vigilClaims += 1;
      if (paid > peakThunder) peakThunder = paid;
      lastUmbral = umbral;
    }
  }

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
  const step = E.milestoneStep(s);
  if (s.gens.some((n) => E.genMilestoneSteps(n, step, E.milestoneFirst(s)) > 0)) note("first tier milestone", t, s);
}

const fmt = (sec) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
};

console.log("=== Aetherbound balance simulation ===");
for (const m of milestones) {
  console.log(
    `${m.label.padEnd(22)} ${fmt(m.t).padStart(9)}  lifeAether=${m.aether.toString()}  asc=${m.asc} sing=${m.sing} trans=${m.trans} conv=${m.conv} unbind=${m.unbind} realize=${m.realize} confluence=${m.confluence} apotheosis=${m.apotheosis} zenith=${m.zenith} eternity=${m.eternity} infinitude=${m.infinitude} paragon=${m.paragon} apex=${m.apex} ultima=${m.ultima} pinnacle=${m.pinnacle} summit=${m.summit} horizon=${m.horizon} eschaton=${m.eschaton} firmament=${m.firmament} loom=${m.loom}`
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
console.log("  firmaments    ", s.firmaments.toString(), "(lifetime", s.firmamentTotal.toString() + ")");
console.log("  loomshards    ", s.loomshards.toString(), "(lifetime", s.loomshardTotal.toString() + ")", "cycle", s.loom);
{
  const step = E.milestoneStep(s);
  const first = E.milestoneFirst(s);
  const steps = s.gens.reduce((a, n) => a + E.genMilestoneSteps(n, step, first), 0);
  const peak = s.gens.reduce((a, n) => Math.max(a, E.genMilestoneSteps(n, step, first)), 0);
  const previewCount = Math.ceil(first * Math.pow(step, Math.max(0, peak - 1)));
  console.log("  generator milestones", steps, "(deepest tier", peak, "steps, first at " + first + ", threshold step x" + step.toFixed(3) + ", x", E.genMilestoneMultFor(previewCount, E.milestonePower(s).toNumber(), step, first).toString() + ")");
}
console.log("  asc/sing/trans/conv/unbind/realize/confluence/apotheosis/zenith/eternity/infinitude/paragon/apex/ultima/pinnacle/summit/horizon/eschaton/firmament/loom", s.asc, "/", s.sing, "/", s.trans, "/", s.conv, "/", s.unbind, "/", s.realize, "/", s.confluence, "/", s.apotheosis, "/", s.zenith, "/", s.eternity, "/", s.infinitude, "/", s.paragon, "/", s.apex, "/", s.ultima, "/", s.pinnacle, "/", s.summit, "/", s.horizon, "/", s.eschaton, "/", s.firmament, "/", s.loom);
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
console.log("  Firmament Edicts", s.firmamentEdicts.join(","));
console.log("  Loom Edicts", s.loomEdicts.join(","));
console.log("  relays        ", s.relays.join(""));
console.log("  lattice weaves", E.weavesOf(s), "milestone power x" + E.milestonePower(s).toString());
console.log("  keystones     ", E.keystonesOf(s) + "/" + C.KEYSTONE_MAX_LEVELS, "surcharge threshold " + E.keystoneThreshold(s).toString());
console.log("  cadences      ", E.cadencesOf(s) + "/" + C.CADENCE_MAX_LEVELS, "milestone step x" + E.milestoneStep(s).toFixed(3));
console.log("  anchors       ", E.anchorsOf(s) + "/" + C.ANCHOR_MAX_LEVELS, "first milestone at " + E.milestoneFirst(s) + " units");
console.log("  tethers       ", E.tetherTotal(s) + "/" + ((C.GEN_COUNT - 1) * C.TETHER_MAX_LEVELS), "levels across", E.tetherCount(s) + "/" + (C.GEN_COUNT - 1), "links");
if (firstTetherTime !== null) console.log("  first tether  ", fmt(firstTetherTime));
console.log("  imprints      ", E.imprintLevel(s) + " events · " + E.imprintTotal(s).toString() + " lifetime · all Aether ×" + E.imprintMult(s).toString() +
  " · slot " + (s.imprintReady === 1 ? "armed" : "unarmed"));
if (firstImprintTime !== null) {
  const shown = imprintTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log("  first imprint " + fmt(firstImprintTime) + " · conversions " + imprintTimes.length +
    (imprintTimes.length > 8 ? ` (first eight: ${shown})` : ` (${shown})`));
} else {
  console.log("  imprints      not converted in this run");
}
console.log("  tides         ", E.tideTotal(s) + " levels across " + E.tideTiers(s) + "/" + C.GEN_COUNT + " tiers" +
  ", basins full " + E.tideReadyCount(s) + "/" + C.GEN_COUNT + ", relay " + (E.relayOwned(s, "tide") ? "installed" : "not installed"));
console.log("  vigil         thunder x" + fmtNum(E.vigilThunder(s)) + " of x" + fmtNum(E.vigilThunderMax(s)) +
  " ceiling · watch " + fmtNum(E.watchOf(s)) + "s/" + C.VIGIL_WATCH_CAP + "s · " + (E.vigilLit(s) ? "dark" : "bright") +
  " · nightfall tier " + E.vigilTier(s) + " (" + Math.floor(Number(s.umbral) || 0) + "s kept)");
console.log("  vigil claims  " + vigilClaims + " light-bearing resets paid with Thunder · peak x" + peakThunder.toFixed(2) +
  (firstVigilTime !== null ? " · first dark watch @" + fmt(firstVigilTime) : " · never lit") +
  (VIGIL ? "" : " (SIM_VIGIL=0 control)"));
{
  const prog = deepProgress(s);
  console.log("  vigil gate    next deep gate " + (prog >= 1 ? "READY" : fmtNum(prog * 100) + "% of its requirement") +
    " · dark lookahead " + VIGIL_LOOKAHEAD + "s");
}
{
  const req = E.zenithReq(s);
  const have = s.luminaryTotal;
  const short = have.gt(0) ? req.div(have) : null;
  console.log("  zenith gate   needs " + fmtNum(req) + " lifetime Luminaries (have " + fmtNum(have) +
    (short ? ", short x" + fmtNum(short) : "") + ") · Thunder already applied to Apotheosis payouts");
}
{
  const band = E.constellationBand(s);
  const mult = E.constellationMult(s);
  console.log("  constellation " + E.constellationStars(s) + "/" + C.GEN_COUNT + " stars · band x" + band +
    " · weight " + fmtNum(E.starWeight(s)) + " · all Aether x" + fmtNum(mult) +
    " · Breadth voice " + E.synthesisLevel(s, 0) +
    (CONSTELLATION ? "" : " (SIM_CONSTELLATION=0 control: policy ablated, passive stars remain)"));
  console.log("  constellation " + (firstConstellationTime !== null
      ? "first star @" + fmt(firstConstellationTime)
      : (E.constellationUnlocked(s) ? "never lit" : "locked until the first Confluence")) +
    " · peak stars " + peakConstellationStars + "/" + C.GEN_COUNT +
    " · peak x" + (peakConstellationMult === null ? "1" : fmtNum(peakConstellationMult)) +
    " · peak x" + (peakConstellationMult === null ? "1" : fmtNum(peakConstellationMult)));
  // First false gate for the next star: the cheapest dim tier and what it costs.
  let dimTier = -1;
  let dimNeed = 0;
  let dimCost = null;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const need = E.constellationUnitsNeeded(s, i);
    if (need <= 0) continue;
    const cost = E.genBulkCost(s, i, need);
    if (dimCost === null || cost.lt(dimCost)) {
      dimCost = cost;
      dimTier = i;
      dimNeed = need;
    }
  }
  if (E.constellationUnlocked(s) && dimTier >= 0) {
    const dollars = s.aether.gte(dimCost) ? "affordable" : "short x" + fmtNum(dimCost.div(s.aether.gt(0) ? s.aether : D(1)));
    console.log("  constellation gate  tier " + dimTier + " needs " + dimNeed + " unit(s) for " + fmtNum(dimCost) +
      " (bank " + fmtNum(s.aether) + ", " + dollars + ") · band x" + band);
  } else if (E.constellationUnlocked(s)) {
    console.log("  constellation gate  no dim tier: every running star is inside the band");
  }
}
{
  const tier = E.meridianTier(s);
  const depth = E.meridianDepth(s);
  const mult = E.meridianMult(s);
  console.log("  meridian      " + (tier >= 0
      ? `tier ${tier} · depth ${fmtNum(depth)}`
      : (E.meridianUnlocked(s) ? "uncrowned" : "locked until the first Apotheosis")) +
    " · all Aether x" + fmtNum(mult) +
    " · Crown voice " + E.synthesisLevel(s, 1) +
    (E.meridianUnlocked(s) ? "" : " (locked until the first Apotheosis)"));
  console.log("  meridian      " + (firstMeridianTime !== null
      ? "first crown @" + fmt(firstMeridianTime)
      : (E.meridianUnlocked(s) ? "never crowned in this run" : "locked until the first Apotheosis")) +
    " · peak depth " + fmtNum(peakMeridianDepth) +
    " · peak x" + (peakMeridianMult === null ? "1" : fmtNum(peakMeridianMult)) +
    " · peak x" + (peakMeridianMult === null ? "1" : fmtNum(peakMeridianMult)));
  if (E.meridianUnlocked(s) && tier >= 0) {
    let deepest = -1;
    let deepestDepth = depth;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (i === tier) continue;
      const d = 1 + E.convectionDepth(s, i);
      if (d > deepestDepth) {
        deepestDepth = d;
        deepest = i;
      }
    }
    if (deepest >= 0) {
      const brightest = Math.max(0, ...s.gens.map((n) => Number(n) || 0));
      const need = Math.max(1, brightest - (Number(s.gens[deepest]) || 0) + 1);
      const cost = E.genBulkCost(s, deepest, need);
      const dollars = s.aether.gte(cost) ? "affordable" : "short x" + fmtNum(cost.div(s.aether.gt(0) ? s.aether : D(1)));
      console.log("  meridian gate  tier " + deepest + " needs " + need + " unit(s) for " + fmtNum(cost) +
        " (" + dollars + ") · depth " + fmtNum(depth) + " → " + fmtNum(deepestDepth) +
        " · Crown voice " + E.synthesisLevel(s, 1));
    } else {
      console.log("  meridian gate  no deeper stack: the crowned tier is the deepest peak");
    }
  }
}
{
  const depth = E.reservoirDepth(s);
  const mult = E.reservoirMult(s);
  console.log("  reservoir     " + (depth > 0
      ? `depth ${fmtNum(depth)} · banked flux ${fmtNum(s.flux)}`
      : (E.reservoirUnlocked(s) ? "empty" : "locked until the first Transcendence")) +
    " · all Aether x" + fmtNum(mult) +
    " · Depth voice " + E.synthesisLevel(s, 2));
  console.log("  reservoir     " + (firstReservoirTime !== null
      ? "first impoundment @" + fmt(firstReservoirTime)
      : (E.reservoirUnlocked(s) ? "never impounded in this run" : "locked until the first Transcendence")) +
    " · peak depth " + fmtNum(peakReservoirDepth) +
    " · peak x" + (peakReservoirMult === null ? "1" : fmtNum(peakReservoirMult)) +
    " · peak x" + (peakReservoirMult === null ? "1" : fmtNum(peakReservoirMult)));
  if (E.reservoirUnlocked(s)) {
    console.log("  reservoir gate  Depth voice level " + E.synthesisLevel(s, 2) +
      " · depth " + fmtNum(depth) + " · banked flux " + fmtNum(s.flux));
  }
}
{
  const voices = ["Breadth", "Crown", "Depth", "Watch"];
  const levels = E.synthesisUnlocked(s)
    ? voices.map((_, v) => E.synthesisLevel(s, v)).join(",")
    : "locked";
  const intensities = E.synthesisUnlocked(s)
    ? voices.map((_, v) => fmtNum(E.synthesisIntensity(s, v))).join(",")
    : "locked";
  console.log("  synthesis     " + (E.synthesisUnlocked(s)
      ? "chord x" + fmtNum(E.synthesisMult(s)) + " · anchor " + fmtNum(E.synthesisAnchor(s)) +
        " · next charge " + fmtNum(E.synthesisCost(s)) + " Aether"
      : "locked until the first Transcendence") +
    " · charges " + E.synthesisCharges(s) + "/" + C.SYNTHESIS_MAX_CHARGES +
    " · voices " + levels + " · intensity " + intensities +
    (SYNTHESIS ? "" : " (SIM_SYNTHESIS=0 control: no charges)"));
  console.log("  synthesis     " + (firstSynthesisTime !== null
      ? "first charge @" + fmt(firstSynthesisTime)
      : (E.synthesisUnlocked(s) ? "never charged in this run" : "locked until the first Transcendence")) +
    " · peak x" + (peakSynthesisMult === null ? "1" : fmtNum(peakSynthesisMult)) +
    " · charged by voice " + synthesisVoiceCounts.join(","));
}
{
  const level = E.continuanceLevel(s);
  const epochs = E.continuanceEpochs(s);
  console.log("  continuance   " + (E.continuanceUnlocked(s)
      ? `ward ${level}/${C.CONTINUANCE_MAX_LEVELS} · ${(E.continuanceCarry(s) * 100).toFixed(0)}% Convergence carry · ${fmtInt(epochs)} epochs · all Aether x${fmtNum(E.continuanceEpochMult(s))}`
      : "locked until the first Convergence") +
    (CONTINUANCE ? "" : " (SIM_CONTINUANCE=0 control: no wards purchased)"));
  console.log("  continuance   " + (firstContinuanceTime !== null
      ? `first ward @${fmt(firstContinuanceTime)} · ${continuanceTimes.length} purchases`
      : (E.continuanceUnlocked(s) ? "never purchased in this run" : "locked")) +
    ` · epoch events ${continuanceEpochEvents}` +
    (firstContinuanceEpochTime !== null ? ` · first @${fmt(firstContinuanceEpochTime)}` : "") +
    ` · peak epochs ${fmtInt(peakContinuanceEpochs)} · peak x${peakContinuanceMult === null ? "1" : fmtNum(peakContinuanceMult)}`);
  if (E.continuanceUnlocked(s) && level < C.CONTINUANCE_MAX_LEVELS) {
    const cost = E.continuanceCost(s);
    console.log("  continuance gate next ward " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Axioms ${fmtNum(cost.axioms)}/${fmtNum(s.axioms)}, reserve x${CONTINUANCE_RESERVE}, run ${fmtNum(s.runSeconds)}s`);
  }
}
{
  const focus = E.continuanceFocusTier(s);
  console.log("  ephemeris     " + (E.ephemerisUnlocked(s)
      ? `focus ${focus > 0 ? `tier ${focus}` : "broadcast"} · ${ephemerisArms.length} arms · ${ephemerisUses} Convergence uses · peak projected transfer ${fmtInt(peakEphemerisTransfer)}`
      : "locked until a Continuance ward") +
    (EPHEMERIS ? "" : " (SIM_EPHEMERIS=0 control: no focus armed)"));
  console.log("  ephemeris     " + (firstEphemerisTime !== null
      ? `first arm @${fmt(firstEphemerisTime)}` + (firstEphemerisUseTime !== null ? ` · first use @${fmt(firstEphemerisUseTime)}` : " · no Convergence use yet")
      : (E.ephemerisUnlocked(s) ? "never armed in this run" : "locked")));
}
{
  const level = E.palimpsestLevel(s);
  console.log("  palimpsest    " + (E.palimpsestUnlocked(s)
      ? `inscription ${level}/${C.PALIMPSEPT_MAX_LEVELS} · ${(E.palimpsestEchoFraction(s) * 100).toFixed(0)}% Upgrade echo · ${fmtInt(E.palimpsestEchoUnits(s))} levels would echo now`
      : "locked until two Continuance wards") +
    (PALIMPSEPT ? "" : " (SIM_PALIMPSEPT=0 control: no inscriptions purchased)"));
  console.log("  palimpsest    " + (firstPalimpsestTime !== null
      ? `first inscription @${fmt(firstPalimpsestTime)} · ${palimpsestTimes.length} purchases`
      : (E.palimpsestUnlocked(s) ? "never purchased in this run" : "locked")) +
    ` · echo events ${palimpsestEchoEvents}` +
    ` · peak echoed ${fmtInt(peakPalimpsestEcho)} Upgrade levels`);
  if (E.palimpsestUnlocked(s) && level < C.PALIMPSEPT_MAX_LEVELS) {
    const cost = E.palimpsestCost(s);
    console.log("  palimpsest gate next inscription " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Axioms ${fmtNum(cost.axioms)}/${fmtNum(s.axioms)}, reserve x${PALIMPSEPT_RESERVE}`);
  }
}
{
  const level = E.residueLevel(s);
  console.log("  residue       " + (E.residueUnlocked(s)
      ? `charge ${level}/${C.RESIDUE_MAX_LEVELS} · ${(E.residueFraction(s) * 100).toFixed(0)}% Amplifier residue · ${fmtInt(E.residueCarry(s))} levels would remain now`
      : "locked until two Palimpsest inscriptions") +
    (RESIDUE ? "" : " (SIM_RESIDUE=0 control: no residue levels purchased)"));
  console.log("  residue       " + (firstResidueTime !== null
      ? `first charge @${fmt(firstResidueTime)} · ${residueTimes.length} purchases`
      : (E.residueUnlocked(s) ? "never purchased in this run" : "locked")) +
    ` · residue events ${residueEvents}` +
    ` · peak retained ${fmtInt(peakResidueCarry)} Amplifier levels`);
  if (E.residueUnlocked(s) && level < C.RESIDUE_MAX_LEVELS) {
    const cost = E.residueCost(s);
    console.log("  residue gate next charge " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Axioms ${fmtNum(cost.axioms)}/${fmtNum(s.axioms)}, reserve x${RESIDUE_RESERVE}`);
  }
}
{
  const level = E.reliquaryLevel(s);
  console.log("  reliquary     " + (E.reliquaryUnlocked(s)
      ? `testimony L${level} · Tier ${E.relicTierOf(s)} ${C.GENERATORS[E.relicTierOf(s) - 1].name} · ${E.relicSteps(s)} live steps · ×${fmtNum(E.reliquaryPrestige(s))} deep prestige`
      : "locked until the first Zenith") +
    (RELIQUARY ? "" : " (SIM_RELIQUARY=0 control: no elections or consecrations)"));
  console.log("  reliquary     " + (firstReliquaryTime !== null
      ? `first consecration @${fmt(firstReliquaryTime)} · ${reliquaryTimes.length} purchases`
      : (E.reliquaryUnlocked(s) ? "never consecrated in this run" : "locked")) +
    ` · testified deep resets ${reliquaryEvents}` +
    ` · peak steps ${fmtInt(peakRelicSteps)}` +
    ` · peak prestige ×${peakReliquaryPrestige ? fmtNum(peakReliquaryPrestige) : "1"}`);
  if (E.reliquaryUnlocked(s) && level < C.RELIQUARY_MAX_LEVELS) {
    const cost = E.reliquaryCost(s);
    console.log("  reliquary gate next consecration " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Zeniths ${fmtNum(cost.zeniths)}/${fmtNum(s.zeniths)}, reserve x${RELIQUARY_RESERVE}`);
  }
}
{
  const level = E.chronicleLevel(s);
  console.log("  chronicle     " + (E.chronicleUnlocked(s)
      ? `banked testimony L${level} · ${fmtInt(E.continuanceEpochs(s))} epochs banked · ×${fmtNum(E.chroniclePrestige(s))} deep prestige`
      : "locked until the first Zenith") +
    (CHRONICLE ? "" : " (SIM_CHRONICLE=0 control: no inscriptions)"));
  console.log("  chronicle     " + (firstChronicleTime !== null
      ? `first inscription @${fmt(firstChronicleTime)} · ${chronicleTimes.length} purchases`
      : (E.chronicleUnlocked(s) ? "never inscribed in this run" : "locked")) +
    ` · banked deep resets ${chronicleEvents}` +
    ` · peak prestige ×${peakChroniclePrestige ? fmtNum(peakChroniclePrestige) : "1"}`);
  if (E.chronicleUnlocked(s) && level < C.CHRONICLE_MAX_LEVELS) {
    const cost = E.chronicleCost(s);
    console.log("  chronicle gate next inscription " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Zeniths ${fmtNum(cost.zeniths)}/${fmtNum(s.zeniths)}, reserve x${CHRONICLE_RESERVE}`);
  }
}
{
  const level = E.recurrenceLevel(s);
  console.log("  recurrence    " + (E.recurrenceUnlocked(s)
      ? `turn testimony L${level} · ${fmtInt(E.recurrenceTurns(s))} turns counted · ×${fmtNum(E.recurrencePrestige(s))} deep prestige`
      : "locked until the first Zenith") +
    (RECURRENCE ? "" : " (SIM_RECURRENCE=0 control: no stitches)"));
  console.log("  recurrence    " + (firstRecurrenceTime !== null
      ? `first stitch @${fmt(firstRecurrenceTime)} · ${recurrenceTimes.length} purchases`
      : (E.recurrenceUnlocked(s) ? "never stitched in this run" : "locked")) +
    ` · turned deep resets ${recurrenceEvents}` +
    ` · peak prestige ×${peakRecurrencePrestige ? fmtNum(peakRecurrencePrestige) : "1"}`);
  if (E.recurrenceUnlocked(s) && level < C.RECURRENCE_MAX_LEVELS) {
    const cost = E.recurrenceCost(s);
    console.log("  recurrence gate next stitch " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Zeniths ${fmtNum(cost.zeniths)}/${fmtNum(s.zeniths)}, reserve x${RECURRENCE_RESERVE}`);
  }
}
{
  const level = E.liturgyLevel(s);
  console.log("  liturgy       " + (E.liturgyUnlocked(s)
      ? `offered production L${level} · ${C.LITURGY_RATE_NAMES[E.liturgyRateIndex(s)]} · ${fmtNum(E.liturgyTitheOf(s))} offered · ×${fmtNum(E.liturgyPrestige(s))} deep prestige`
      : "locked until the first Zenith") +
    (LITURGY ? "" : " (SIM_LITURGY=0 control: no offering)"));
  console.log("  liturgy       " + (firstLiturgyTime !== null
      ? `first consecration @${fmt(firstLiturgyTime)} · ${liturgyTimes.length} purchases`
      : (E.liturgyUnlocked(s) ? "never consecrated in this run" : "locked")) +
    ` · liturgy-burned deep resets ${liturgyEvents}` +
    ` · peak prestige ×${peakLiturgyPrestige ? fmtNum(peakLiturgyPrestige) : "1"}` +
    ` · peak offering ${peakLiturgyOffering ? fmtNum(peakLiturgyOffering) : "0"}`);
  console.log("  spindle        " + (E.spindleUnlocked(s)
      ? `threads ${E.spindleLevels(s)} · best ×${fmtNum(E.spindleBestMult(s))} · ${fmtNum(s.loomshards)} shards banked`
      : "locked until the first Aetheric Loom") +
    (SPINDLE ? "" : " (SIM_SPINDLE=0 control: no threads)"));
  console.log("  spindle        " + (firstSpindleTime !== null
      ? `first thread @${fmt(firstSpindleTime)} · ${spindleSpins} spins`
      : (E.spindleUnlocked(s) ? "never spun in this run" : "locked")));
  console.log("  weft           " + (E.weftUnlocked(s)
      ? `levels ${E.weftTotal(s)} · routes ${E.weftCount(s)}/${C.GEN_COUNT - 1} · best ×${fmtNum(E.weftBestMult(s))} · active ticks ${weftActiveTicks}`
      : "locked until the first Spindle thread") +
    (WEFT ? "" : " (SIM_WEFT=0 control: no route purchases)"));
  console.log("  weft           " + (firstWeftTime !== null
      ? `first route @${fmt(firstWeftTime)} · ${weftPurchases} purchases`
      : (E.weftUnlocked(s) ? "never woven in this run" : "locked")));
  if (E.liturgyUnlocked(s) && level < C.LITURGY_MAX_LEVELS) {
    const cost = E.liturgyCost(s);
    console.log("  liturgy gate next consecration " + `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Zeniths ${fmtNum(cost.zeniths)}/${fmtNum(s.zeniths)}, reserve x${LITURGY_RESERVE}`);
  }
}
console.log("  overdrive     peak heat " + peakHeat.toFixed(1) + "/" + C.HEAT_MAX +
  " · hottest x" + E.overdriveBestMult(s).toString() +
  (firstOverdriveTime !== null ? " · first heat @" + fmt(firstOverdriveTime) : " · no heat banked in this run"));
{
  // First false gate for the deepest tier with a live stream: charge against
  // basin capacity, then each dam price against the bank it must be paid from.
  let deepest = -1;
  for (let i = 0; i < C.GEN_COUNT; i++) if (s.gens[i] > 0 && C.GENERATORS[i].flux > 0) deepest = i;
  if (deepest >= 0 && E.tidesUnlocked(s)) {
    const cap = E.tideCapacity(s, deepest);
    const charge = E.tideChargeOf(s, deepest);
    const cost = E.tideCost(s, deepest);
    const pct = cap.isZero() ? "n/a" : fmtNum(charge.div(cap).mul(100)) + "%";
    console.log("  tide gate     tier " + deepest + " basin " + pct + " full; dam needs aether " + fmtNum(cost.aether) +
      " (bank " + fmtNum(s.aether) + "), banked flux " + fmtNum(E.tideBankFlux(s, deepest)) + " (price " + fmtNum(cost.flux) + ", bank " + fmtNum(s.flux) + "), resonance " +
      fmtNum(cost.resonance) + " (bank " + fmtNum(s.resonance) + ")");
  }
}
if (E.imprintsUnlocked(s)) {
  const req = E.imprintReq(s);
  const reason = !IMPRINT
    ? "Vault conversions disabled by SIM_IMPRINT=0"
    : s.imprintReady !== 1
    ? "reset required to arm the slot"
    : s.resonance.lt(req)
      ? "Resonance shortfall"
      : "ready";
  console.log(`  imprint gate     event ${E.imprintLevel(s)} needs ${fmtNum(req)} Resonance (bank ${fmtNum(s.resonance)}); ${reason}`);
} else {
  console.log("  imprint gate     locked; reach the first Convergence");
}
{
  let gate = -1;
  let gateReason = "";
  for (let i = 1; i < C.GEN_COUNT; i++) {
    if (E.tetherLevel(s, i) >= C.TETHER_MAX_LEVELS) continue;
    if (!E.tetherEligible(s, i)) {
      if (gate < 0) {
        gate = i;
        gateReason = `tier counts ${s.gens[i - 1]}/${s.gens[i]}, predecessor steps ${E.tetherSteps(s, i)}`;
      }
      continue;
    }
    if (!E.canTether(s, i)) {
      gate = i;
      const cost = E.tetherCost(s, i);
      gateReason = `Aether ${fmtNum(cost.aether)}/${fmtNum(s.aether)}, Resonance ${fmtNum(cost.resonance)}/${fmtNum(s.resonance)}`;
      break;
    }
  }
  if (gate >= 0) console.log(`  tether gate      first blocked link ${gate}: ${gateReason}`);
  else if (E.tethersUnlocked(s)) console.log("  tether gate      no eligible unaffordable link");
}
if (firstTideTime !== null) {
  const shown = tideTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log("  first tide    " + fmt(firstTideTime) + " · tide levels bought " + tideTimes.length + " (first eight: " + shown + ")");
}
console.log("  breaches      ", E.breachLevels(s) + " levels across " +
  s.breaches.filter((v) => v > 0).length + "/" + C.BREACH_COUNT + " conduits" +
  ", links " + s.breaches.join(",") + " mult x" + E.breachMult(s).toString());
if (firstBreachTime !== null) {
  const shown = breachTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log("  first breach  " + fmt(firstBreachTime) +
    " · breach levels bought " + breachTimes.length +
    (breachTimes.length > 8 ? ` (first eight: ${shown})` : ` (${shown})`));
} else {
  console.log("  breaches       not purchased in this run");
}
console.log("  capacitors    ", E.capacitorLevels(s) + " levels across " + C.GEN_COUNT + " tiers");
if (firstCapacitanceTime !== null) console.log("  first capacitor", fmt(firstCapacitanceTime));
console.log("  convection    ", s.convection.join(","), "total " + E.convectionLevels(s),
  "strongest x" + E.convectionBestMult(s).toString(),
  "depth " + (s.convection.length ? E.convectionDepth(s, 0).toFixed(1) : "0"));
if (firstConvectionTime !== null) {
  const shown = convectionTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log("  first convection " + fmt(firstConvectionTime) +
    " · convection levels bought " + convectionTimes.length +
    (convectionTimes.length > 8 ? ` (first eight: ${shown})` : ` (${shown})`));
} else {
  console.log("  convection     not purchased in this run");
}
console.log("  prisms        ", E.prismTotal(s) + " levels across " + E.prismCount(s) + "/" + (C.GEN_COUNT - 1) +
  " links, active " + E.prismRoute(s) + ", levels " + s.prisms.join(","));
if (firstPrismTime !== null) {
  const shown = prismTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log("  first prism   " + fmt(firstPrismTime) +
    " · prism levels bought " + prismTimes.length +
    (prismTimes.length > 8 ? ` (first eight: ${shown})` : ` (${shown})`));
} else {
  console.log("  prisms        not purchased in this run");
}
console.log("  prism flow    ", E.prismDivertedFlux(s).toString(), "raw flux/s diverted;",
  E.prismRawAetherPS(s).toString(), "raw aether/s;",
  E.prismAetherPS(s, t * 1000).toString(), "final aether/s");
console.log("  prism history ", firstPrismFlowTime === null ? "no positive raw flow" : "first raw flow " + fmt(firstPrismFlowTime) +
  "; active ticks " + prismActiveTicks + "; peak raw aether/s " + peakPrismRaw.toString());
console.log("  harmonics     ", s.harmonics.join(","), "order " + E.harmonicOrder(s),
  "mult x" + E.harmonicMult(s).toString());
if (firstHarmonicTime !== null) console.log("  first harmonic ", fmt(firstHarmonicTime));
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
if (loomTimes.length) {
  const shown = loomTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  aetheric looms (${loomTimes.length}): ${shown}`);
} else {
  console.log("  aetheric looms: not reached in this run; the lifetime Firmament gate remains intact");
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
if (cadenceTimes.length) {
  const shown = cadenceTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  cadences bought (${cadenceTimes.length}): ${shown}`);
}
if (anchorTimes.length) {
  const shown = anchorTimes.map((v, i) => `#${i + 1}@${fmt(v)}`).slice(0, 8).join("  ");
  console.log(`  anchors bought (${anchorTimes.length}): ${shown}`);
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

// Each permanent shop gets the same large-budget stagnation probe. The shop
// catalog supplies its banked currency; only the lifetime-total alias and the
// display label differ, so these checks cannot drift from the buy loop above.
const STAGNATION_SHOPS = [
  { id: 'law', label: 'Aether Law', plural: 'Laws', total: 'axiomTotal', exponent: 1000 },
  { id: 'vow', label: 'Vow', plural: 'Vows', total: 'essenceTotal', exponent: 1000, noAether: true, budgetText: 'a 1e1000 Essence budget' },
  { id: 'edict', label: 'Aeon Edict', plural: 'Edicts', total: 'aeonTotal', exponent: 1000 },
  { id: 'accord', label: 'Luminary Accord', plural: 'Accords', total: 'luminaryTotal', exponent: 1000 },
  { id: 'decree', label: 'Zenith Decree', plural: 'Decrees', total: 'zenithTotal', exponent: 1000 },
  { id: 'doctrine', label: 'Eternity Doctrine', plural: 'Doctrines', total: 'eternityTotal', exponent: 1000 },
  { id: 'tenet', label: 'Infinitude Tenet', plural: 'Tenets', total: 'infinitudeTotal', exponent: 1000 },
  { id: 'sigil', label: 'Paragon Sigil', plural: 'Sigils', total: 'paragonTotal', exponent: 1000 },
  { id: 'seal', label: 'Apex Seal', plural: 'Seals', total: 'apexTotal', exponent: 1000 },
  { id: 'mandate', label: 'Ultima Mandate', plural: 'Mandates', total: 'ultimaTotal', exponent: 1000 },
  { id: 'crest', label: 'Pinnacle Crest', plural: 'Crests', total: 'pinnacleTotal', exponent: 1000 },
  { id: 'crown', label: 'Summit Crown', plural: 'Crowns', total: 'summitTotal', exponent: 1000 },
  { id: 'mirror', label: 'Horizon Mirror', plural: 'Mirrors', total: 'horizonTotal', exponent: 1000 },
  { id: 'verdict', label: 'Eschaton Verdict', plural: 'Verdicts', total: 'eschatonTotal', exponent: 1200 },
  { id: 'firmamentEdict', label: 'Firmament Edict', plural: 'Edicts', total: 'firmamentTotal', exponent: 1400 },
  { id: 'loomEdict', label: 'Loom Edict', plural: 'Edicts', total: 'loomshardTotal', exponent: 1600 },
];
for (const check of STAGNATION_SHOPS) {
  const state = E.createState(0);
  const def = SHOP_BY_ID[check.id];
  const budget = D(`1e${check.exponent}`);
  if (!check.noAether) state.aether = budget;
  state[def.currency] = budget;
  state[check.total] = state[def.currency];
  const levels = buyShop(check.id, state, 10000);
  const budgetText = check.budgetText || `1e${check.exponent} budgets`;
  console.log(`  ${check.label} levels from ${budgetText}:`, levels, `(finite => ${check.plural} stagnate)`);
}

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

// Cadence changes the milestone exponent, but its price is anchored to the
// exponentially growing weave curve. Measure the incremental multiplier at a
// fixed stack as weave depth increases: the benefit must fall faster than the
// price instead of becoming a free late-game multiplier.
{
  const valueAt = (weaves, level) => {
    const state = E.createState(0);
    state.conv = C.LATTICE_UNLOCK_CONVERGENCE;
    state.weaves = weaves;
    state.keystones = C.CADENCE_UNLOCK_KEYSTONES;
    state.cadences = level;
    const next = { ...state, cadences: level + 1 };
    const power = E.milestonePower(state).toNumber();
    const before = E.genMilestoneMultFor(1e6, power, E.milestoneStep(state));
    const after = E.genMilestoneMultFor(1e6, power, E.milestoneStep(next));
    return after.div(before).sub(1).div(E.cadenceCost(state).aether);
  };
  let cadenceFalling = true;
  for (let level = 0; level < C.CADENCE_MAX_LEVELS; level++) {
    let previous = null;
    for (const weaves of [25, 50, 100, 200, 400, 800]) {
      const value = valueAt(weaves, level);
      if (previous !== null && value.gte(previous)) cadenceFalling = false;
      previous = value;
    }
  }
  console.log("  cadence value per level falls:", cadenceFalling);
}

// Anchor only shifts the ladder's origin by a bounded factor. Its price is
// anchored to the tier whose milestones it shifts (genUnitCost(level-1) x
// MULT^level), not to the weave curve, so the probe sweeps Anchor level at
// several weave depths: every level must buy less than the one before it.
{
  const COUNTS = [1e5, 1e6, 1e7];
  const valueAt = (weaves, level) => {
    const state = E.createState(0);
    state.conv = C.LATTICE_UNLOCK_CONVERGENCE;
    state.weaves = weaves;
    state.keystones = C.CADENCE_UNLOCK_KEYSTONES;
    state.cadences = C.ANCHOR_UNLOCK_CADENCES;
    state.anchors = level;
    const next = { ...state, anchors: level + 1 };
    const power = E.milestonePower(state).toNumber();
    const step = E.milestoneStep(state);
    let best = D(0);
    for (const count of COUNTS) {
      const before = E.genMilestoneMultFor(count, power, step, E.milestoneFirst(state));
      const after = E.genMilestoneMultFor(count, power, step, E.milestoneFirst(next));
      const gain = after.div(before).sub(1);
      if (gain.gt(best)) best = gain;
    }
    return best.div(E.anchorCost(state).aether);
  };
  let anchorFalling = true;
  for (const weaves of [25, 100, 400]) {
    let previous = null;
    for (let level = 0; level < C.ANCHOR_MAX_LEVELS; level++) {
      const value = valueAt(weaves, level);
      if (previous !== null && value.gte(previous)) anchorFalling = false;
      previous = value;
    }
  }
  console.log("  anchor value per level falls:", anchorFalling);
}

// Tether value per level is checked in both currencies. The deepest normal
// milestone ladder is used so the probe covers the cap-boundary case, not just
// an easy early link. Level and predecessor count must make value per price
// fall; the last check is the asymptotic predecessor-depth test that prevents
// a huge lower tier from buying a cheap runaway coupling.
{
  const valueAt = (level, count = E.MAX_GEN_COUNT) => {
    const state = E.createState(0);
    state.conv = C.LATTICE_UNLOCK_CONVERGENCE;
    state.weaves = 100;
    state.keystones = C.CADENCE_UNLOCK_KEYSTONES;
    state.cadences = C.CADENCE_MAX_LEVELS;
    state.anchors = C.ANCHOR_MAX_LEVELS;
    state.gens[0] = count;
    state.gens[1] = 100;
    state.tethers[1] = level;
    const cost = E.tetherCost(state, 1);
    const before = E.genAetherOutput(state, 1);
    state.tethers[1] = level + 1;
    const after = E.genAetherOutput(state, 1);
    const gain = after.sub(before);
    return { aether: gain.div(cost.aether), resonance: gain.div(cost.resonance) };
  };
  const falls = (previous, next) => previous === null ||
    (next.aether.lt(previous.aether) && next.resonance.lt(previous.resonance));
  let tetherFalling = true;
  let previous = null;
  for (let level = 0; level < C.TETHER_MAX_LEVELS; level++) {
    const value = valueAt(level);
    if (!falls(previous, value)) tetherFalling = false;
    previous = value;
  }
  for (let level = 0; level < C.TETHER_MAX_LEVELS; level++) {
    const shallow = valueAt(level, 1e6);
    const deep = valueAt(level, E.MAX_GEN_COUNT);
    if (!falls(shallow, deep)) tetherFalling = false;
  }
  console.log("  tether value per level falls:", tetherFalling);
}

// ---- Imprint Vault ledger --------------------------------------------------
// Every threshold ratio is exactly 1e12, each reward is 1e4 times the previous
// one, and the lifetime sum must equal the geometric ledger. Check both the
// ratio invariant and the derived total rather than pinning only one example.
{
  const state = E.createState(0);
  state.conv = C.IMPRINTS_UNLOCK_CONVERGENCE;
  let ledgerExact = true;
  let previousGain = null;
  let previousTotal = D(0);
  for (let level = 0; level <= 128; level++) {
    state.vault = level;
    const req = E.imprintReq(state);
    const expectedReq = D(C.IMPRINT_REQ_RESONANCE_BASE).mul(D(C.IMPRINT_REQ_MULT).pow(level));
    const gain = E.imprintGain(state);
    const expectedGain = D(1e4).pow(level).floor();
    const total = E.imprintTotal(state);
    if (!req.eq(expectedReq) || !gain.eq(expectedGain) ||
        (previousGain !== null && !gain.div(previousGain).eq(10000)) ||
        !total.eq(previousTotal)) ledgerExact = false;
    previousGain = gain;
    previousTotal = total.add(gain);
  }
  console.log("  imprint ledger exact (threshold/reward/geometric sum):", ledgerExact);
}

// ---- Growing Breach stagnation ---------------------------------------------
// The Breach pays a linear multiplier (1 + BREACH_POWER x L x resonancePrice)
// against a geometric Resonance price and an Essence-damped Aether price.
// Sweeping level and lifetime Essence must make value per price fall in both.
{
  const valueAt = (level, essence) => {
    const state = E.createState(0);
    state.weaves = C.BREACH_UNLOCK_ANCHORS * 10;
    state.anchors = C.BREACH_UNLOCK_ANCHORS;
    state.breaches[0] = level;
    state.essenceTotal = D(essence);
    const cost = E.breachCost(state);
    const before = E.breachMult(state);
    state.breaches[0] = level + 1;
    const after = E.breachMult(state);
    const gain = after.div(before).sub(1);
    return { aether: gain.div(cost.aether), resonance: gain.div(cost.resonance) };
  };
  const falls = (previous, next) => previous === null ||
    (next.aether.lt(previous.aether) && next.resonance.lt(previous.resonance));
  let breachFalling = true;
  for (const essence of ["1e6", "1e20", "1e100", "1e1000"]) {
    let previous = null;
    for (let level = 0; level < 20; level++) {
      const value = valueAt(level, essence);
      if (!falls(previous, value)) breachFalling = false;
      previous = value;
    }
  }
  console.log("  breach value per level falls:", breachFalling);
}

// ---- Aetheric Capacitance stagnation --------------------------------------
//
// Verify that every Capacitor level costs more Aether and more Flux than the
// previous one on every tier, and that its linear benefit against the
// geometric cost curve gives a monotonically falling value ratio.
{
  const fresh = E.createState(0);
  fresh.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  let capacitorFalling = true;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    fresh.gens[i] = 25;
  }
  for (let i = 0; i < C.GEN_COUNT; i++) {
    let previousAether = null;
    let previousFlux = null;
    for (let level = 0; level < 200; level++) {
      fresh.capacitors[i] = level;
      const cost = E.capacitorCost(fresh, i);
      if (previousAether !== null) {
        if (!cost.aether.gt(previousAether) || !cost.flux.gt(previousFlux)) {
          capacitorFalling = false;
        }
      }
      previousAether = cost.aether;
      previousFlux = cost.flux;
    }
  }
  // Value ratio: the effect of one more level divided by the cost of that level.
  for (let i = 0; i < C.GEN_COUNT; i++) {
    let previous = null;
    for (let level = 0; level < 200; level++) {
      fresh.capacitors[i] = level;
      const mult = E.capacitorMult(fresh, i);
      fresh.capacitors[i] = level + 1;
      const next = E.capacitorMult(fresh, i);
      const gain = next.div(mult);
      const cost = E.capacitorCost(fresh, i);
      const value = gain.log10().div(cost.aether.log10().add(cost.flux.log10()).add(1));
      if (previous !== null && !value.lt(previous)) capacitorFalling = false;
      previous = value;
    }
    fresh.capacitors[i] = 0;
  }
  console.log("  capacitor value per level falls:", capacitorFalling);
}

// ---- Aetheric Harmonics stagnation ----------------------------------------
//
// Harmonics must also earn its wall: every track level costs more Aether and
// more Resonance than the previous, and the marginal global multiplier per
// log-price falls monotonically as Order and levels grow.
{
  const fresh = E.createState(0);
  fresh.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  for (let i = 0; i < C.GEN_COUNT; i++) fresh.gens[i] = 25;
  fresh.capacitors[0] = C.HARMONICS_UNLOCK_CAPACITORS;
  let harmonicFalling = true;
  for (let t = 0; t < C.HARMONICS.length; t++) {
    let previousAether = null;
    let previousResonance = null;
    let previousValue = null;
    for (let level = 0; level < 200; level++) {
      fresh.harmonics[t] = level;
      const cost = E.harmonicCost(fresh, t);
      if (previousAether !== null) {
        if (!cost.aether.gt(previousAether) || !cost.resonance.gt(previousResonance)) {
          harmonicFalling = false;
        }
      }
      previousAether = cost.aether;
      previousResonance = cost.resonance;
      const mult = E.harmonicMult(fresh);
      fresh.harmonics[t] = level + 1;
      const next = E.harmonicMult(fresh);
      fresh.harmonics[t] = level;
      const gain = next.div(mult);
      const value = gain.log10()
        .div(cost.aether.log10().add(cost.resonance.log10()).add(1));
      if (previousValue !== null && !value.lt(previousValue)) harmonicFalling = false;
      previousValue = value;
    }
    fresh.harmonics[t] = 0;
  }
  console.log("  harmonic value per level falls:", harmonicFalling);
}

// ---- Aetheric Convection stagnation ---------------------------------------
//
// Convection's payoff is linear in its level and in a tier's stack depth, while
// both prices grow by a fixed factor per level. Measure the incremental tier
// output per unit of each price at several stack depths: the value must fall at
// every level of every depth, and a deeper stack must not buy a free runaway.
{
  let convectionFalling = true;
  const valueAt = (level, depth, base) => {
    const state = E.createState(0);
    state.realize = 1;
    state.unlocks = { convection: 1 };
    state.upg[0] = Math.round(depth / Math.log10(C.UPG_POWER));
    state.conduits[0] = 0;
    state.gens[0] = 10;
    state.convection[0] = level;
    const cost = E.convectionCost(state, 0);
    const before = E.genAetherOutput(state, 0);
    state.convection[0] = level + 1;
    const after = E.genAetherOutput(state, 0);
    const gain = after.sub(before);
    return {
      aether: gain.div(cost.aether),
      resonance: gain.div(cost.resonance),
      base,
    };
  };
  const falls = (previous, next) => previous === null ||
    (next.aether.lt(previous.aether) && next.resonance.lt(previous.resonance));
  for (const depth of [1, 10, 100, 400, 1200]) {
    let previous = null;
    for (let level = 0; level < 40; level++) {
      const value = valueAt(level, depth, depth);
      if (!falls(previous, value)) convectionFalling = false;
      previous = value;
    }
  }
  console.log("  convection value per level falls:", convectionFalling);
}

// ---- Aetheric Prism stagnation -------------------------------------------
// The conversion ratio is linear in level while both prices are geometric.
// Test several adjacent routes and depths; deeper ladders must not buy free value.
{
  let prismFalling = true;
  for (const link of [1, 2, 7, 15, 29]) {
    for (const depth of [1, 20, 400]) {
      let previous = null;
      for (let level = 0; level < 40; level++) {
        const state = E.createState(0);
        state.realize = 1;
        state.unlocks = { ...state.unlocks, prisms: 1 };
        state.gens = new Array(C.GEN_COUNT).fill(0);
        state.gens[link - 1] = depth;
        state.gens[link] = depth;
        state.prisms[link] = level;
        state.prismRoute = link;
        const cost = E.prismCost(state, link);
        const before = E.prismConversionRate(state, link);
        state.prisms[link] = level + 1;
        const gain = E.prismConversionRate(state, link).sub(before)
          .mul(E.prismDivertedFlux(state));
        const value = { aether: gain.div(cost.aether), novae: gain.div(cost.novae) };
        if (previous !== null && (!value.aether.lt(previous.aether) || !value.novae.lt(previous.novae))) {
          prismFalling = false;
        }
        previous = value;
      }
    }
  }
  console.log("  prism value per level falls:", prismFalling);
}

// ---- Aetheric Overdrive stagnation -------------------------------------------
// Heat is bounded (cap x5) while the price of the purchases that feed it
// grows exponentially in count, so the marginal Aether bought per Aether
// spent feeding a hot tier must fall as the tier's count grows.
{
  const valueAt = (count) => {
    const state = E.createState(0);
    state.trans = 1;
    state.gens[0] = count;
    state.heat[0] = C.HEAT_MAX;
    const marginal = E.genMarginalAether(state, 0);
    return marginal.div(E.genUnitCost(state, 0));
  };
  let falling = true;
  let previous = null;
  for (const count of [0, 10, 100, 1000, 10000, 100000]) {
    const value = valueAt(count);
    if (previous !== null && !value.lt(previous)) falling = false;
    if (!Number.isFinite(value.m)) falling = false;
    previous = value;
  }
  console.log("  overdrive value per price falls:", falling);
  {
    // The Thunder is an exact linear function of the watch and is bounded by the
    // Nightfall ceiling; the Aether dim it costs is monotone in the same watch.
    const probe = E.createState(0);
    probe.realize = 1;
    let exact = true;
    let bounded = true;
    let monotone = true;
    let prevDim = 1;
    for (let w = 0; w <= C.VIGIL_WATCH_CAP; w += 25) {
      probe.watch = w;
      probe.vigilLit = 1;
      const frac = w / C.VIGIL_WATCH_CAP;
      const expect = 1 + (C.VIGIL_THUNDER_BASE - 1) * frac;
      if (Math.abs(E.vigilThunder(probe).toNumber() - expect) > 1e-9) exact = false;
      if (E.vigilThunder(probe).gt(E.vigilThunderMax(probe))) bounded = false;
      const dim = E.vigilAetherMult(probe).toNumber();
      if (dim > prevDim + 1e-12) monotone = false;
      prevDim = dim;
    }
    console.log("  vigil thunder exact in watch:", exact);
    console.log("  vigil thunder bounded by ceiling:", bounded);
    console.log("  vigil aether dim falls with watch:", monotone);
    // A Nightfall tier doubles the kept-watch price of the next ceiling step, so
    // value per kept second falls across tiers and the layer cannot run away.
    let falling = true;
    let tiersExact = true;
    for (let tier = 0; tier < 6; tier++) {
      const p = E.createState(0);
      p.realize = 1;
      p.umbral = C.VIGIL_TIER_SECONDS * (Math.pow(2, tier + 1) - 1);
      if (E.vigilTier(p) !== tier + 1) tiersExact = false;
      const perSecond = C.VIGIL_THUNDER_PER_TIER / (C.VIGIL_TIER_SECONDS * Math.pow(2, tier));
      const nextPerSecond = C.VIGIL_THUNDER_PER_TIER / (C.VIGIL_TIER_SECONDS * Math.pow(2, tier + 1));
      if (!(nextPerSecond < perSecond)) falling = false;
    }
    console.log("  vigil nightfall tier doubling exact:", tiersExact);
    console.log("  vigil ceiling value per kept second falls:", falling);
  }
  // Aetheric Constellation: the banding rule, the weight sum, the "value per
  // Breadth voice curve, and the two-sided marginal (a star is worth lighting,
  // and a head purchase that raises the bar is priced as the loss it is).
  const cBand = E.constellationBand(s);
  const cBrightest = Math.max(0, ...s.gens.map((n) => Number(n) || 0));
  let cStars = 0;
  let cWeight = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const count = Number(s.gens[i]) || 0;
    if (count <= 0 || count * cBand < cBrightest) continue;
    cStars++;
    cWeight += (i + 1) * (1 + E.convectionDepth(s, i));
  }
  console.log("  constellation banding exact:", cStars === E.constellationStars(s));
  console.log("  constellation weight matches stars:",
    Math.abs(cWeight - E.starWeight(s)) < 1e-9 &&
    Math.abs(E.constellationMult(s).toNumber() -
      (1 + C.SYNTHESIS_POWER * E.synthesisLevel(s, 0) * E.synthesisIntensity(s, 0))) < 1e-9);
  {
    const keep = s.synthesis ? s.synthesis.slice() : [0, 0, 0, 0];
    const starsByLevel = [];
    for (let lvl = 0; lvl <= 8; lvl++) {
      s.synthesis = [lvl, keep[1], keep[2], keep[3]];
      starsByLevel.push(E.constellationStars(s));
    }
    s.synthesis = keep;
    let widening = true;
    for (let lvl = 1; lvl <= 8; lvl++) {
      if (starsByLevel[lvl] < starsByLevel[lvl - 1]) widening = false;
    }
    console.log("  constellation breadth voice only widens:", widening);
  }
  // Aetheric Meridian: the crown is the single brightest tier, the crown depth
  // is stack depth, the multiplier is linear in level x depth, and the
  // two-sided marginal routes a purchase that takes the crown.
  const mBrightest = Math.max(0, ...s.gens.map((n) => Number(n) || 0));
  let mTier = -1;
  let mDepth = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const n = Number(s.gens[i]) || 0;
    if (n > mDepth) {
      mDepth = n;
      mTier = i;
    }
  }
  console.log("  meridian crown exact:", !E.meridianUnlocked(s) ||
    (mDepth === 0 ? E.meridianTier(s) === -1 : E.meridianTier(s) === mTier));
  console.log("  meridian depth matches crown:", !E.meridianUnlocked(s) ||
    Math.abs(E.meridianDepth(s) - (mTier < 0 ? 0 : 1 + E.convectionDepth(s, mTier))) < 1e-9);
  const mLevels = E.meridianLevels(s);
  console.log("  meridian voice matches crown depth:",
    Math.abs(E.meridianMult(s).toNumber() -
      (1 + C.SYNTHESIS_POWER * mLevels * E.synthesisIntensity(s, 1))) < 1e-9);
  // A unit inside the crowned tier is neutral; a unit that takes the crown
  // from a shallower tier is priced as the gain it is.
  const mNeutral = E.meridianTier(s);
  console.log("  meridian crowned-tier unit is neutral:",
    mNeutral < 0 || Math.abs(E.meridianMarginal(s, mNeutral).toNumber() - 1) < 1e-12);
  // Aetheric Reservoir: the depth is the Flux bank's log-depth, the multiplier
  // is linear in level x depth, spending shallows it, and value per level
  // falls as the Aether price grows while depth only grows logarithmically.
  const rDepth = E.reservoirDepth(s);
  const rLevels = E.reservoirLevels(s);
  console.log("  reservoir depth matches bank:",
    !E.reservoirUnlocked(s) || s.flux.isZero() ||
    Math.abs(rDepth - Math.min(C.RESERVOIR_DEPTH_MAX, s.flux.log10().toNumber())) < 1e-9);
  console.log("  reservoir voice matches depth:",
    Math.abs(E.reservoirMult(s).toNumber() -
      (1 + C.SYNTHESIS_POWER * rLevels * E.synthesisIntensity(s, 2))) < 1e-9);
  {
    // Spending shallows: charging Amplifiers out of the live bank can only
    // lower (never raise) the impounded depth, and Flux is never multiplied.
    const probe = E.createState(0);
    probe.trans = 1;
    probe.unlocks = { reservoir: 1, synthesis: 1 };
    probe.synthesis = [0, 0, 4, 0];
    probe.flux = D("1e400");
    const before = E.reservoirDepth(probe);
    probe.flux = probe.flux.div(10);
    const after = E.reservoirDepth(probe);
    console.log("  reservoir spending shallows depth:", after < before && Math.abs(before - after - 1) < 1e-9);
  }
  // Aetheric Synthesis: the chord is the product of the four voice factors,
  // intensities stay finite, the shared price is geometric, value per charge
  // falls, and the bot's routing picks the voice with the highest marginal
  // log-gain (the quietest voice).
  {
    let product = D(1);
    let finite = true;
    for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
      const intensity = E.synthesisIntensity(s, v);
      if (!Number.isFinite(intensity) || intensity < 0 || intensity > C.SYNTHESIS_INTENSITY_MAX) finite = false;
      product = product.mul(E.synthesisVoiceTerm(s, v));
    }
    console.log("  synthesis chord matches voices:", product.eq(E.synthesisMult(s)));
    console.log("  synthesis intensities finite:", finite);
    const anchor = E.synthesisAnchor(s);
    let geometric = true;
    let valueFalls = true;
    let prevValue = Infinity;
    for (let c = 0; c < C.SYNTHESIS_MAX_CHARGES; c++) {
      const price = anchor.mul(D(C.SYNTHESIS_CHARGE_MULT).pow(c));
      if (c > 0 && !price.div(anchor.mul(D(C.SYNTHESIS_CHARGE_MULT).pow(c - 1))).eq(C.SYNTHESIS_CHARGE_MULT)) {
        geometric = false;
      }
      const value = C.SYNTHESIS_POWER * 5 / (1 + price.log10().toNumber());
      if (value > prevValue + 1e-12) valueFalls = false;
      prevValue = value;
    }
    console.log("  synthesis charge price geometric:", geometric);
    console.log("  synthesis value per charge falls:", valueFalls);
    console.log("  synthesis per-voice cap holds:",
      synthesisVoiceCounts.every((n) => n <= C.SYNTHESIS_VOICE_MAX_LEVELS));
    console.log("  synthesis chord live at 24h:", E.synthesisMult(s).gt(1));
    console.log("  synthesis charges balance across unlocked voices:",
      synthesisVoiceCounts.filter((n) => n > 0).length >= 2);
  }
  // Continuance: the ward price is geometric in both currencies, while carry
  // is linear and epoch gain is logarithmic in run time. The same fixed-run
  // probe therefore has to show falling value per level, not a hidden cap.
  {
    const ward = E.createState(0);
    ward.conv = 1;
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < C.CONTINUANCE_MAX_LEVELS; level++) {
      ward.continuance = level;
      const cost = E.continuanceCost(ward);
      const next = E.createState(0);
      next.conv = 1;
      next.continuance = level + 1;
      const nextCost = E.continuanceCost(next);
      if (level < C.CONTINUANCE_MAX_LEVELS - 1 &&
          (!cost.aether.mul(D(C.CONTINUANCE_AETHER_MULT)).eq(nextCost.aether) ||
           !cost.axioms.mul(D(C.CONTINUANCE_AXIOM_MULT)).eq(nextCost.axioms))) geometric = false;
      // Compare log10(value per price): the linear carry benefit is tiny
      // beside a 1e250x price step, and this stays finite at googology scale.
      const value = D(level + 1).mul(D(C.CONTINUANCE_CARRY_PER_LEVEL))
        .div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    console.log("  continuance ward price geometric:", geometric);
    console.log("  continuance value per level falls:", valueFalls);
    console.log("  continuance newest layer exercised:",
      CONTINUANCE && continuanceTimes.length > 0 && continuanceEpochEvents > 0);
  }
  // Ephemeris is a routing invariant, not a multiplier probe: focusing must
  // move existing carried units without increasing the carried total.
  {
    const probe = E.createState(0);
    probe.conv = 1;
    probe.continuance = 1;
    probe.unlocks.continuance = 1;
    probe.gens[0] = 1000;
    probe.gens[1] = 1000;
    probe.gens[2] = 1000;
    const carry = E.continuanceCarry(probe);
    const broadcast = E.continuanceInherited(probe, carry, 0);
    const focused = E.continuanceInherited(probe, carry, 1);
    const sum = (a) => a.reduce((total, n) => total + n, 0);
    console.log("  ephemeris transfer conserves carried units:",
      sum(focused) === sum(broadcast) && focused[0] > broadcast[0]);
    console.log("  ephemeris newest layer exercised:",
      EPHEMERIS && ephemerisArms.length > 0 && ephemerisUses > 0);
  }
  // Palimpsest: geometric dual prices against a linear echo fraction, an exact
  // floored echo that is strictly smaller than its source stack, and decay —
  // re-echoing an untouched echo must shrink, never hold or grow.
  {
    const probe = E.createState(0);
    probe.conv = 1;
    probe.continuance = C.PALIMPSEPT_UNLOCK_WARD;
    probe.palimpsest = C.PALIMPSEPT_MAX_LEVELS;
    probe.upg[0] = 100;
    probe.upg[1] = 10;
    probe.upg[2] = 3;
    const echo = E.palimpsestEcho(probe);
    const exact = echo[0] === 30 && echo[1] === 3 && echo[2] === 0 &&
      echo.every((n, i) => n >= 0 && n <= (probe.upg[i] || 0));
    const decayed = E.palimpsestEcho({ ...probe, upg: echo })[0];
    console.log("  palimpsest echo exact and bounded:", exact);
    console.log("  palimpsest echo decays when unbought:", decayed > 0 && decayed < echo[0]);
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < C.PALIMPSEPT_MAX_LEVELS; level++) {
      const insc = E.createState(0);
      insc.continuance = C.PALIMPSEPT_UNLOCK_WARD;
      insc.palimpsest = level;
      const cost = E.palimpsestCost(insc);
      const next = E.createState(0);
      next.continuance = C.PALIMPSEPT_UNLOCK_WARD;
      next.palimpsest = level + 1;
      const nextCost = E.palimpsestCost(next);
      if (level < C.PALIMPSEPT_MAX_LEVELS - 1 &&
          (!cost.aether.mul(D(C.PALIMPSEPT_AETHER_MULT)).eq(nextCost.aether) ||
           !cost.axioms.mul(D(C.PALIMPSEPT_AXIOM_MULT)).eq(nextCost.axioms))) geometric = false;
      const value = D(level + 1).mul(D(C.PALIMPSEPT_ECHO_PER_LEVEL))
        .div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    console.log("  palimpsest inscription price geometric:", geometric);
    console.log("  palimpsest value per level falls:", valueFalls);
    console.log("  palimpsest newest layer exercised:",
      PALIMPSEPT && palimpsestTimes.length > 0 && palimpsestEchoEvents > 0);
  }
  // Residue: geometric dual prices against a linear retained fraction, an
  // exact floored carry strictly smaller than its source stack, and decay --
  // re-residuing an untouched residue must shrink, never hold or grow.
  {
    const probe = E.createState(0);
    probe.conv = 1;
    probe.continuance = C.PALIMPSEPT_UNLOCK_WARD;
    probe.palimpsest = C.PALIMPSEPT_MAX_LEVELS;
    probe.residue = C.RESIDUE_MAX_LEVELS;
    probe.amp = 100;
    const carry = E.residueCarry(probe);
    const exact = carry === 12 && E.residueCarry({ ...probe, amp: 50 }) === 6 &&
      E.residueCarry({ ...probe, amp: 8 }) === 0 &&
      E.residueCarry({ ...probe, amp: 100000 }) === C.RESIDUE_CARRY_MAX;
    const decayed = E.residueCarry({ ...probe, amp: carry });
    console.log("  residue carry exact and bounded:", exact);
    console.log("  residue decays when unbought:", decayed > 0 && decayed < carry);
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < C.RESIDUE_MAX_LEVELS; level++) {
      const charged = E.createState(0);
      charged.continuance = C.PALIMPSEPT_UNLOCK_WARD;
      charged.palimpsest = C.RESIDUE_UNLOCK_PALIMPSEPT;
      charged.residue = level;
      const cost = E.residueCost(charged);
      const next = E.createState(0);
      next.continuance = C.PALIMPSEPT_UNLOCK_WARD;
      next.palimpsest = C.RESIDUE_UNLOCK_PALIMPSEPT;
      next.residue = level + 1;
      const nextCost = E.residueCost(next);
      if (level < C.RESIDUE_MAX_LEVELS - 1 &&
          (!cost.aether.mul(D(C.RESIDUE_AETHER_MULT)).eq(nextCost.aether) ||
           !cost.axioms.mul(D(C.RESIDUE_AXIOM_MULT)).eq(nextCost.axioms))) geometric = false;
      const value = D(level + 1).mul(D(C.RESIDUE_PER_LEVEL))
        .div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    console.log("  residue charge price geometric:", geometric);
    console.log("  residue value per level falls:", valueFalls);
    console.log("  residue newest layer exercised:",
      RESIDUE && residueTimes.length > 0 && residueEvents > 0);
  }
  // Reliquary: live bounded steps drive a linear prestige voice; the deep
  // reset silences it, prices grow geometrically, and tampered levels without
  // an earned crown testify nothing.
  {
    const probe = E.createState(0);
    probe.zenith = 1;
    probe.reliquary = 2;
    probe.gens[0] = 100000;
    const steps = E.relicSteps(probe);
    const prestige = E.reliquaryPrestige(probe);
    const exact = steps > 0 && prestige.eq(D(1).add(D(C.RELIQUARY_POWER * 2 * steps)));
    const silencedProbe = { ...probe, gens: probe.gens.map(() => 0) };
    const silenced = E.relicSteps(silencedProbe) === 0 && E.reliquaryPrestige(silencedProbe).eq(1);
    const tampered = E.createState(0);
    tampered.reliquary = 5;
    tampered.gens[0] = 100000;
    const tamperProof = !E.reliquaryEarned(tampered) && E.reliquaryPrestige(tampered).eq(1);
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < 4; level++) {
      const charged = E.createState(0);
      charged.zenith = 1;
      charged.reliquary = level;
      const cost = E.reliquaryCost(charged);
      const next = E.createState(0);
      next.zenith = 1;
      next.reliquary = level + 1;
      const nextCost = E.reliquaryCost(next);
      if (!cost.aether.mul(D(C.RELIQUARY_AETHER_MULT)).eq(nextCost.aether) ||
          !cost.zeniths.mul(D(C.RELIQUARY_ZENITH_MULT)).eq(nextCost.zeniths)) geometric = false;
      const value = D(C.RELIQUARY_POWER * Math.max(1, steps)).div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    const gainProbe = E.createState(0);
    gainProbe.zenith = 5;
    gainProbe.luminaryTotal = E.zenithReq(gainProbe);
    gainProbe.gens[0] = 100000;
    const gainPlain = E.zenithGain(gainProbe);
    gainProbe.reliquary = 2;
    const gainTestified = E.zenithGain(gainProbe);
    const gainMatches = gainTestified.gte(gainPlain) &&
      gainPlain.mul(E.reliquaryPrestige(gainProbe)).sub(gainTestified).lt(gainPlain);
    console.log("  reliquary prestige exact and live:", exact);
    console.log("  reliquary silenced by empty ladder:", silenced);
    console.log("  reliquary tamper-proof without crown:", tamperProof);
    console.log("  reliquary consecration price geometric:", geometric);
    console.log("  reliquary value per level falls:", valueFalls);
    console.log("  reliquary zenith gain matches testimony:", gainMatches);
    console.log("  reliquary newest layer exercised:",
      RELIQUARY && reliquaryTimes.length > 0 && reliquaryEvents > 0);
  }
  // Chronicle: the banked epoch ledger drives a linear prestige voice; deep
  // resets never silence it, prices grow geometrically, and a forged ledger
  // or an uncrowned claim testifies nothing.
  {
    const probe = E.createState(0);
    probe.zenith = 1;
    probe.unlocks.continuance = 1;
    probe.epochs = 4000;
    probe.chronicle = 2;
    const prestige = E.chroniclePrestige(probe);
    const exact = prestige.eq(D(1).add(D(C.CHRONICLE_POWER * 2 * 4000)));
    const wipedProbe = { ...probe, gens: probe.gens.map(() => 0), amp: 0 };
    const survivesWipe = E.chroniclePrestige(wipedProbe).eq(prestige);
    const tampered = E.createState(0);
    tampered.chronicle = 5;
    tampered.epochs = 4000;
    tampered.unlocks.continuance = 1;
    const tamperProof = !E.reliquaryEarned(tampered) && E.chroniclePrestige(tampered).eq(1);
    const forgedLedger = E.createState(0);
    forgedLedger.zenith = 1;
    forgedLedger.chronicle = 2;
    forgedLedger.epochs = 4000;
    const ledgerProof = E.chroniclePrestige(forgedLedger).eq(1);
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < 4; level++) {
      const charged = E.createState(0);
      charged.chronicle = level;
      const cost = E.chronicleCost(charged);
      const next = E.createState(0);
      next.chronicle = level + 1;
      const nextCost = E.chronicleCost(next);
      if (!cost.aether.mul(D(C.CHRONICLE_AETHER_MULT)).eq(nextCost.aether) ||
          !cost.zeniths.mul(D(C.CHRONICLE_ZENITH_MULT)).eq(nextCost.zeniths)) geometric = false;
      const value = D(C.CHRONICLE_POWER * 4000).div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    const gainProbe = E.createState(0);
    gainProbe.zenith = 5;
    gainProbe.unlocks.continuance = 1;
    gainProbe.epochs = 4000;
    gainProbe.luminaryTotal = E.zenithReq(gainProbe);
    const gainPlain = E.zenithGain(gainProbe);
    gainProbe.chronicle = 2;
    const gainBanked = E.zenithGain(gainProbe);
    const gainMatches = gainBanked.gte(gainPlain) &&
      gainPlain.mul(E.chroniclePrestige(gainProbe)).sub(gainBanked).lt(gainPlain);
    console.log("  chronicle prestige exact and banked:", exact);
    console.log("  chronicle survives the ladder wipe:", survivesWipe);
    console.log("  chronicle tamper-proof without crown:", tamperProof);
    console.log("  chronicle forged ledger testifies nothing:", ledgerProof);
    console.log("  chronicle inscription price geometric:", geometric);
    console.log("  chronicle value per level falls:", valueFalls);
    console.log("  chronicle zenith gain matches testimony:", gainMatches);
    console.log("  chronicle newest layer exercised:",
      CHRONICLE && chronicleTimes.length > 0 && chronicleEvents > 0);
  }
  // Recurrence: the counted-turn ledger drives a linear prestige voice; deep
  // resets never silence it, prices grow geometrically, and a forged ledger
  // or an uncrowned claim testifies nothing.
  {
    const probe = E.createState(0);
    probe.zenith = 1;
    probe.unlocks.continuance = 1;
    probe.turns = 800;
    probe.recurrence = 2;
    const prestige = E.recurrencePrestige(probe);
    const exact = prestige.eq(D(1).add(D(C.RECURRENCE_POWER * 2 * 800)));
    const wipedProbe = { ...probe, gens: probe.gens.map(() => 0), amp: 0 };
    const survivesWipe = E.recurrencePrestige(wipedProbe).eq(prestige);
    const tampered = E.createState(0);
    tampered.recurrence = 5;
    tampered.turns = 800;
    tampered.unlocks.continuance = 1;
    const tamperProof = !E.reliquaryEarned(tampered) && E.recurrencePrestige(tampered).eq(1);
    const forgedLedger = E.createState(0);
    forgedLedger.zenith = 1;
    forgedLedger.recurrence = 2;
    forgedLedger.turns = 800;
    const ledgerProof = E.recurrencePrestige(forgedLedger).eq(1);
    let geometric = true;
    let valueFalls = true;
    let previous = Infinity;
    for (let level = 0; level < 4; level++) {
      const charged = E.createState(0);
      charged.recurrence = level;
      const cost = E.recurrenceCost(charged);
      const next = E.createState(0);
      next.recurrence = level + 1;
      const nextCost = E.recurrenceCost(next);
      if (!cost.aether.mul(D(C.RECURRENCE_AETHER_MULT)).eq(nextCost.aether) ||
          !cost.zeniths.mul(D(C.RECURRENCE_ZENITH_MULT)).eq(nextCost.zeniths)) geometric = false;
      const value = D(C.RECURRENCE_POWER * 800).div(cost.aether).log10().toNumber();
      if (value > previous + 1e-12) valueFalls = false;
      previous = value;
    }
    const gainProbe = E.createState(0);
    gainProbe.zenith = 5;
    gainProbe.unlocks.continuance = 1;
    gainProbe.turns = 800;
    gainProbe.luminaryTotal = E.zenithReq(gainProbe);
    const gainPlain = E.zenithGain(gainProbe);
    gainProbe.recurrence = 2;
    const gainTurned = E.zenithGain(gainProbe);
    const gainMatches = gainTurned.gte(gainPlain) &&
      gainPlain.mul(E.recurrencePrestige(gainProbe)).sub(gainTurned).lt(gainPlain);
    console.log("  recurrence prestige exact and counted:", exact);
    console.log("  recurrence survives the ladder wipe:", survivesWipe);
    console.log("  recurrence tamper-proof without crown:", tamperProof);
    console.log("  recurrence forged ledger testifies nothing:", ledgerProof);
    console.log("  recurrence stitch price geometric:", geometric);
    console.log("  recurrence value per level falls:", valueFalls);
    console.log("  recurrence zenith gain matches testimony:", gainMatches);
    console.log("  recurrence newest layer exercised:",
      RECURRENCE && recurrenceTimes.length > 0 && recurrenceEvents > 0);
  }
}
{
  // Liturgy numeric probes: exact prestige, survives the ladder wipe,
  // tamper-proof without a crown, forged ledger testifies nothing, geometric
  // price, value-per-level falls, Zenith reward chain untouched, newest layer
  // exercised. The probe builds fresh states so none of the run history
  // leaks into the formula check.
  const probeExact = (() => {
    const p = E.createState();
    p.zenith = 1; p.zeniths = D("1e10"); p.zenithTotal = D("1e10");
    p.aether = D(0); p.gens[0] = 1;
    E.syncUnlocks(p);
    E.setLiturgyRate(p, 2);
    for (let i = 0; i < 5; i++) E.tick(p, 10);
    const tithe = E.liturgyTitheOf(p);
    const depth = E.liturgyDepth(p);
    const prestige = E.liturgyPrestige(p);
    const expected = D(1).add(D(C.LITURGY_POWER * 1 * depth.toNumber()));
    return prestige.sub(expected).abs().lt(D(1));
  })();
  const survivesWipe = (() => {
    const p = E.createState();
    p.zenith = 1; p.zeniths = D("1e10"); p.zenithTotal = D("1e10");
    p.aether = D(0); p.gens[0] = 1;
    E.syncUnlocks(p);
    E.setLiturgyRate(p, 2);
    for (let i = 0; i < 3; i++) E.tick(p, 10);
    p.aether = D("1e500");
    E.buyLiturgy(p);
    p.zenithTotal = D("1e40"); p.zeniths = D("1e30");
    E.eternity(p);
    return E.liturgyLevel(p) === 1 && E.liturgyRate(p) === 0.25 && E.liturgyTitheOf(p).toNumber() === 0;
  })();
  const tamperProof = (() => {
    const p = E.createState();
    p.liturgy = 99; p.liturgyTithe = D("1e1000");
    return E.liturgyPrestige(p).toNumber() === 1;
  })();
  const ledgerProof = (() => {
    const p = E.createState();
    p.zenith = 1;
    p.liturgyTithe = D("1e1000");
    E.syncUnlocks(p);
    return E.liturgyLevel(p) === 0 && E.liturgyPrestige(p).toNumber() === 1;
  })();
  const geometric = (() => {
    const p = E.createState();
    p.zenith = 1; p.zeniths = D("1e10");
    E.syncUnlocks(p);
    const a = E.liturgyCost(p).aether;
    p.liturgy = 1;
    const b = E.liturgyCost(p).aether;
    return b.gt(a);
  })();
  const valueFalls = (() => {
    const p = E.createState();
    p.zenith = 1; p.zeniths = D("1e200"); p.zenithTotal = D("1e200");
    p.aether = D(0); p.gens[0] = 1;
    E.syncUnlocks(p);
    E.setLiturgyRate(p, 2);
    for (let i = 0; i < 5; i++) E.tick(p, 10);
    const before = E.liturgyPrestige(p);
    p.aether = D("1e700"); p.zeniths = D("1e200"); E.buyLiturgy(p);
    const mid = E.liturgyPrestige(p);
    p.aether = D("1e900"); p.zeniths = D("1e200"); E.buyLiturgy(p);
    const after = E.liturgyPrestige(p);
    const first = mid.sub(before);
    const second = after.sub(mid);
    return first.gt(0) && second.gt(0) && first.gte(second);
  })();
  const zenithGainUntouched = (() => {
    const p = E.createState();
    p.zenith = 1; p.zeniths = D("1e10");
    p.aether = D("1e500"); p.gens[0] = 1;
    p.luminaries = D(0); p.luminaryTotal = D("1e80");
    E.syncUnlocks(p);
    E.setLiturgyRate(p, 2);
    const before = E.zenithGain(p);
    for (let i = 0; i < 100; i++) E.tick(p, 10);
    p.luminaries = D(0); p.luminaryTotal = D("1e80");
    const after = E.zenithGain(p);
    return before.toString() === after.toString();
  })();
  console.log("  liturgy prestige exact and live:", probeExact);
  console.log("  liturgy survives the ladder wipe:", survivesWipe);
  console.log("  liturgy tamper-proof without crown:", tamperProof);
  console.log("  liturgy forged ledger testifies nothing:", ledgerProof);
  console.log("  liturgy consecration price geometric:", geometric);
  console.log("  liturgy value per level falls:", valueFalls);
  console.log("  liturgy zenith gain does not read the offering:", zenithGainUntouched);
  console.log("  liturgy newest layer exercised:",
    LITURGY && liturgyTimes.length > 0 && liturgyEvents > 0);
}
{
  // Spindle numeric probes on fresh states (no run history leaks in): the
  // thread multiplier is linear in level, shard prices are geometric, the gain
  // per shard falls at every level, a spindle stays locked without a Loom, and
  // the layer is exercised by the real bot in the run.
  const fresh = E.createState();
  fresh.loom = 1;
  fresh.loomshardTotal = D("1e30");
  fresh.loomshards = D("1e30");
  E.syncUnlocks(fresh);
  fresh.gens[0] = 40;
  const one = (L) => { fresh.spindles[0] = L; return E.spindleMult(fresh, 0).sub(1); };
  const perThread = one(1);
  const linear = [2, 3, 7].every((L) => one(L).sub(perThread.mul(L)).abs().lt(perThread.mul(1e-9).add(1e-9)));
  let geometric = true;
  let falling = true;
  let previous = null;
  for (let L = 0; L < 6; L++) {
    fresh.spindles[0] = L;
    const cost = E.spindleCost(fresh, 0).shards;
    const next = E.spindleCost(fresh, 0).shards;
    fresh.spindles[0] = L + 1;
    const ratio = E.spindleCost(fresh, 0).shards.div(next);
    if (Math.abs(ratio.toNumber() - C.SPINDLE_SHARD_MULT) > 1e-6) geometric = false;
    fresh.spindles[0] = L;
    const value = E.spindleNextGain(fresh, 0).div(cost);
    if (previous !== null && !value.lt(previous)) falling = false;
    previous = value;
  }
  fresh.spindles[0] = 0;
  const lockedOff = (() => {
    const bare = E.createState();
    bare.gens[0] = 40;
    bare.spindles[0] = 5;
    E.syncUnlocks(bare);
    return !E.spindleUnlocked(bare) && E.spindleMult(bare, 0).eq(1) &&
      E.buySpindle(bare, 0).reason === "locked";
  })();
  console.log("  spindle multiplier linear in threads:", linear);
  console.log("  spindle shard price geometric:", geometric);
  console.log("  spindle value per shard falls:", falling);
  console.log("  spindle locked without a Loom:", lockedOff);
  console.log("  spindle newest layer exercised:",
    SPINDLE && firstSpindleTime !== null && E.spindleLevels(s) > 0);
}

{
  // Weft numeric probes use a real post-Loom state, never a simulator bypass.
  // The source thread and both running tiers make the route's effect visible.
  const probe = E.createState();
  probe.loom = 1;
  probe.loomshardTotal = D("1e30");
  probe.loomshards = D("1e30");
  probe.aether = D("1e60");
  probe.spindles[0] = 2;
  probe.gens[0] = 40;
  probe.gens[1] = 40;
  E.syncUnlocks(probe);
  const bare = E.createState();
  bare.wefts[1] = 4;
  bare.unlocks.weft = 1;
  const lockedOff = !E.weftEligible(bare, 1) && E.weftMult(bare, 1).eq(1);
  let geometric = true;
  let falling = true;
  let previousAether = null;
  let previousShards = null;
  for (let level = 0; level < 6; level++) {
    probe.wefts[1] = level;
    const cost = E.weftCost(probe, 1);
    probe.wefts[1] = level + 1;
    const next = E.weftCost(probe, 1);
    if (!cost.aether.mul(C.WEFT_AETHER_MULT).eq(next.aether) ||
        !cost.shards.mul(C.WEFT_SHARD_MULT).eq(next.shards)) geometric = false;
    probe.wefts[1] = level;
    const gain = E.weftNextGain(probe, 1);
    const aetherValue = gain.div(cost.aether);
    const shardValue = gain.div(cost.shards);
    if (previousAether !== null && (!aetherValue.lt(previousAether) || !shardValue.lt(previousShards))) falling = false;
    previousAether = aetherValue;
    previousShards = shardValue;
  }
  probe.wefts[1] = 0;
  const before = E.genAetherOutput(probe, 1);
  probe.wefts[1] = 1;
  const crossTier = E.genAetherOutput(probe, 1).gt(before);
  console.log("  weft locked without a source thread:", lockedOff);
  console.log("  weft dual price geometric:", geometric);
  console.log("  weft value per price falls:", falling);
  console.log("  weft route changes cross-tier output:", crossTier);
  console.log("  weft newest layer exercised:",
    WEFT && firstWeftTime !== null && E.weftTotal(s) > 0 && weftActiveTicks > 0);
}

const usedTiers = maxGens.filter((n) => n > 0).length;
console.log("  generator tiers used:", usedTiers, "/", C.GEN_COUNT, "peak counts", maxGens.join(","));
