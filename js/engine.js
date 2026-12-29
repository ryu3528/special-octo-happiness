/**
 * Economy engine. Pure logic over a plain state object; no DOM, no storage.
 * Every function either mutates `state` in a well-defined way or returns a
 * derived value, which keeps the whole game unit-testable in Node.
 */

import { Decimal, D } from "./decimal.js";
import * as C from "./config.js";

// ---- bulk-buy helper ------------------------------------------------------

export const MAX_GEN_COUNT = 1e12; // keeps counts inside safe-integer range

/**
 * Largest integer k in [1, room] with bulkCost(k) <= money, or 0.
 *
 * A bounded binary search is used on purpose. The previous closed-form
 * logarithm + "walk back one at a time" fixup could degrade into a loop of up
 * to MAX_GEN_COUNT iterations whenever the log estimate was clamped by the
 * count cap (a hang in the UI thread), and it silently mis-bought near the
 * cap. The logarithm is not needed at all: 40 comparisons cover 1e12 exactly
 * and the cost function is monotone, so the answer is always the true maximum.
 */
function maxAffordableBulk(bulkCost, affordable, room) {
  if (!(room >= 1)) return 0;
  if (!affordable(bulkCost(1))) return 0;
  let lo = 1;
  let hi = Math.floor(room);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (affordable(bulkCost(mid))) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

// ---- derived values -------------------------------------------------------

export function genUnitCost(state, i) {
  const g = C.GENERATORS[i];
  return D(g.baseCost).mul(D(C.GEN_COST_MULT).pow(state.gens[i]));
}

export function genBulkCost(state, i, k) {
  const g = C.GENERATORS[i];
  const n = state.gens[i];
  const r = C.GEN_COST_MULT;
  // base * r^n * (r^k - 1) / (r - 1)
  return D(g.baseCost)
    .mul(D(r).pow(n))
    .mul(D(r).pow(k).sub(1))
    .div(r - 1);
}

export function maxAffordableGen(state, i) {
  const room = MAX_GEN_COUNT - state.gens[i];
  const money = state.aether;
  return maxAffordableBulk(
    (k) => genBulkCost(state, i, k),
    (cost) => cost.lte(money),
    room
  );
}

export function upgCost(state, i) {
  const g = C.GENERATORS[i];
  return D(g.baseCost * C.UPG_COST_BASE).mul(D(C.UPG_COST_MULT).pow(state.upg[i]));
}

export function ampCost(state) {
  return {
    aether: D(C.AMP_AETHER_BASE).mul(D(C.AMP_AETHER_MULT).pow(state.amp)),
    flux: D(C.AMP_FLUX_BASE).mul(D(C.AMP_FLUX_MULT).pow(state.amp)),
  };
}

// ---- Conduits (permanent, per-generator) ----------------------------------

function assertConduit(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.GEN_COUNT) {
    throw new RangeError(`conduit index ${i}`);
  }
}

export function conduitAetherMult(state, i) {
  assertConduit(i);
  return D(C.CONDUITS[i].power).pow(state.conduits[i]);
}

export function conduitFluxMult(state, i) {
  assertConduit(i);
  return D(C.CONDUITS[i].fluxPower).pow(state.conduits[i]);
}

export function conduitUnitCost(state, i) {
  assertConduit(i);
  const c = C.CONDUITS[i];
  return D(c.baseCost).mul(D(C.CONDUIT_COST_MULT).pow(state.conduits[i]));
}

export function conduitBulkCost(state, i, k) {
  assertConduit(i);
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`conduit count ${k}`);
  const c = C.CONDUITS[i];
  const lvl = state.conduits[i];
  const m = C.CONDUIT_COST_MULT;
  // base * m^lvl * (m^k - 1) / (m - 1)
  return D(c.baseCost)
    .mul(D(m).pow(lvl))
    .mul(D(m).pow(k).sub(1))
    .div(m - 1);
}

export function maxAffordableConduit(state, i) {
  assertConduit(i);
  const room = MAX_GEN_COUNT - state.conduits[i];
  const money = state.aether;
  return maxAffordableBulk(
    (k) => conduitBulkCost(state, i, k),
    (cost) => cost.lte(money),
    room
  );
}

/**
 * Marginal aether per second bought by the next level of conduit `i`, divided
 * by its price. Relays and the simulator use it to spread levels across the
 * generators that actually produce something instead of over-levelling an idle
 * tier.
 */
export function conduitValue(state, i) {
  assertConduit(i);
  const c = C.CONDUITS[i];
  const out = D(C.GENERATORS[i].aether)
    .mul(state.gens[i])
    .mul(D(C.UPG_POWER).pow(state.upg[i]))
    .mul(conduitAetherMult(state, i));
  if (out.isZero()) return D(0);
  return out.mul(c.power - 1).div(conduitUnitCost(state, i));
}

// ---- Attunements (Echo shop) ----------------------------------------------

function assertAttunement(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.ATTUNEMENTS.length) {
    throw new RangeError(`attunement index ${i}`);
  }
}

export function attuCost(state, i) {
  assertAttunement(i);
  return D(C.ATTUNEMENTS[i].baseCost).mul(D(C.ATTUNEMENT_COST_MULT).pow(state.attunements[i]));
}

/** Permanent multipliers bought with banked Echoes. */
export function attunementMods(state) {
  const out = {};
  for (let i = 0; i < C.ATTUNEMENTS.length; i++) {
    const a = C.ATTUNEMENTS[i];
    out[a.id] = D(a.power).pow(state.attunements[i]);
  }
  return out;
}

// ---- Relays (permanent automation) ---------------------------------------

const RELAY_INDEX = Object.fromEntries(C.RELAYS.map((r, i) => [r.id, i]));

export function relayIndex(id) {
  const i = RELAY_INDEX[id];
  if (i === undefined) throw new RangeError(`relay ${id}`);
  return i;
}

export function relayOwned(state, id) {
  return state.relays[relayIndex(id)] > 0;
}

export function relayCost(id) {
  const r = C.RELAYS[relayIndex(id)];
  return { currency: r.currency, amount: D(r.cost) };
}

// ---- global multipliers ---------------------------------------------------

/** Permanent Resonance Harmony multipliers, keyed by upgrade id. */
export function resonanceMods(state) {
  const out = {};
  for (let i = 0; i < C.RES_UPGRADES.length; i++) {
    const u = C.RES_UPGRADES[i];
    out[u.id] = D(u.power).pow(state.resUpg[i]);
  }
  return out;
}

export function globalMult(state, now = Date.now()) {
  const stardustMult = D(1).add(state.stardust).pow(C.ASC_MULT_EXP);
  const coresMult = D(1).add(state.cores).pow(C.SING_MULT_EXP);
  const echoMult = D(1).add(state.echoTotal).pow(C.TRANSCEND_MULT_EXP);
  const axiomMult = D(1).add(state.axioms).pow(C.CONVERGE_MULT_EXP);
  const ampMult = D(C.AMP_POWER).pow(state.amp);
  const surge = state.surgeEnd > now ? D(C.SURGE_MULT) : D(1);
  const res = resonanceMods(state);
  const attu = attunementMods(state);
  return stardustMult
    .mul(coresMult)
    .mul(echoMult)
    .mul(axiomMult)
    .mul(ampMult)
    .mul(surge)
    .mul(res.aether)
    .mul(attu.aether);
}

/** Aether per second from generators (before global multipliers). */
export function baseAetherPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (state.gens[i] === 0) continue;
    const g = C.GENERATORS[i];
    total = total.add(
      D(g.aether).mul(state.gens[i]).mul(D(C.UPG_POWER).pow(state.upg[i])).mul(conduitAetherMult(state, i))
    );
  }
  return total;
}

export function aetherPS(state, now = Date.now()) {
  return baseAetherPS(state).mul(globalMult(state, now));
}

/** Flux per second. Scales with generators, conduits and a mild amplifier bonus. */
export function fluxPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (state.gens[i] === 0 || C.GENERATORS[i].flux === 0) continue;
    total = total.add(D(C.GENERATORS[i].flux).mul(state.gens[i]).mul(conduitFluxMult(state, i)));
  }
  return total
    .mul(D(1).add(D(0.25).mul(state.amp)))
    .mul(resonanceMods(state).flux)
    .mul(attunementMods(state).flux);
}

export function clickGain(state, now = Date.now()) {
  const ps = aetherPS(state, now);
  const frac = ps.mul(C.CLICK_FRACTION);
  return Decimal.max(frac, D(C.CLICK_MIN));
}

/** Flux price of the next condense in this run. */
export function condenseCost(state) {
  return D(C.CONDENSE_FLUX_COST).mul(D(C.CONDENSE_COST_MULT).pow(state.condenses));
}

export function condenseGain(state, now = Date.now()) {
  const attu = attunementMods(state);
  return Decimal.max(aetherPS(state, now).mul(C.CONDENSE_SECONDS), D(C.CONDENSE_MIN))
    .mul(resonanceMods(state).condense)
    .mul(attu.condense);
}

// ---- resonance ------------------------------------------------------------

export function resUnitCost(state, i) {
  if (!(i >= 0) || i >= C.RES_COUNT) throw new RangeError(`resonator index ${i}`);
  const r = C.RESONATORS[i];
  return D(r.baseCost).mul(D(C.RES_COST_MULT).pow(state.resGens[i]));
}

export function resBulkCost(state, i, k) {
  if (!(i >= 0) || i >= C.RES_COUNT) throw new RangeError(`resonator index ${i}`);
  if (!Number.isFinite(k) || k < 0) throw new RangeError(`resonator count ${k}`);
  const r = C.RESONATORS[i];
  const n = state.resGens[i];
  const m = C.RES_COST_MULT;
  // base * m^n * (m^k - 1) / (m - 1)
  return D(r.baseCost)
    .mul(D(m).pow(n))
    .mul(D(m).pow(k).sub(1))
    .div(m - 1);
}

export function maxAffordableRes(state, i) {
  if (!(i >= 0) || i >= C.RES_COUNT) throw new RangeError(`resonator index ${i}`);
  const room = MAX_GEN_COUNT - state.resGens[i];
  const money = state.aether;
  return maxAffordableBulk(
    (k) => resBulkCost(state, i, k),
    (cost) => cost.lte(money),
    room
  );
}

/** Resonance per second from resonators (before the resonator Harmony mult). */
export function resonancePS(state) {
  let total = D(0);
  for (let i = 0; i < C.RES_COUNT; i++) {
    if (state.resGens[i] === 0) continue;
    const r = C.RESONATORS[i];
    total = total.add(D(r.res).mul(state.resGens[i]));
  }
  return total
    .mul(resonanceMods(state).resonator)
    .mul(attunementMods(state).resonance);
}

export function resUpgCost(state, i) {
  if (!(i >= 0) || i >= C.RES_UPGRADES.length) throw new RangeError(`harmony upgrade index ${i}`);
  const u = C.RES_UPGRADES[i];
  return D(u.baseCost).mul(D(C.RES_UPG_COST_MULT).pow(state.resUpg[i]));
}

// ---- prestige -------------------------------------------------------------

export function ascensionReq(state) {
  return D(C.ASC_REQ_BASE).mul(D(C.ASC_REQ_MULT).pow(state.asc));
}

/**
 * Gain is derived from the requirement threshold, not from how far the run
 * overshot it. That deliberately removes the overshoot -> bigger gain -> bigger
 * multiplier -> bigger overshoot feedback loop, which otherwise causes the
 * reset layer to hyperinflate (see AUDIT.md).
 */
export function ascensionGain(state) {
  const ratio = ascensionReq(state).div(C.ASC_REQ_BASE);
  // Permanent multipliers (bought with permanently-held currencies) scale the
  // threshold-derived gain without reintroducing overshoot feedback.
  return ratio
    .pow(C.ASC_GAIN_EXP)
    .mul(resonanceMods(state).stardust)
    .mul(attunementMods(state).stardust)
    .floor();
}

export function canAscend(state) {
  return state.runAether.gte(ascensionReq(state));
}

export function singularityReq(state) {
  return D(C.SING_REQ_BASE).mul(D(C.SING_REQ_MULT).pow(state.sing));
}

export function singularityGain(state) {
  const ratio = singularityReq(state).div(C.SING_REQ_BASE);
  return ratio
    .pow(C.SING_GAIN_EXP)
    .mul(resonanceMods(state).cores)
    .mul(attunementMods(state).cores)
    .floor();
}

export function canSingularity(state) {
  return (
    state.runAether.gte(singularityReq(state)) &&
    state.stardust.gte(C.SING_MIN_STARDUST)
  );
}

// ---- transcendence (third reset layer) -------------------------------------

export function transcendenceReq(state) {
  return D(C.TRANSCEND_REQ_BASE).mul(D(C.TRANSCEND_REQ_MULT).pow(state.trans));
}

/**
 * Echoes are derived from the requirement threshold, not the overshoot, exactly
 * like Stardust and Cores (see AUDIT.md). With p*q = 1 the per-reset multiplier
 * growth matches the requirement growth, so the layer scales forever without a
 * stall or a runaway.
 */
export function transcendenceGain(state) {
  const ratio = transcendenceReq(state).div(C.TRANSCEND_REQ_BASE);
  return ratio
    .pow(C.TRANSCEND_GAIN_EXP)
    .mul(resonanceMods(state).echoes)
    .mul(attunementMods(state).echo)
    .floor();
}

export function canTranscend(state) {
  return (
    state.runAether.gte(transcendenceReq(state)) &&
    state.cores.gte(C.TRANSCEND_MIN_CORES)
  );
}

// ---- convergence (fourth, deepest reset layer) -----------------------------

export function convergenceReq(state) {
  return D(C.CONVERGE_REQ_ECHO_BASE).mul(D(C.CONVERGE_REQ_MULT).pow(state.conv));
}

/**
 * Axioms are derived from the lifetime Echo threshold, never from the
 * overshoot: p*q = (1/5)*5 = 1, the same anti-runaway invariant as every other
 * layer. Convergence is gated on `echoTotal` (lifetime Echoes) so a run has to
 * actually climb the whole Transcendence ladder to reach it.
 */
export function convergenceGain(state) {
  const ratio = convergenceReq(state).div(C.CONVERGE_REQ_ECHO_BASE);
  return ratio.pow(C.CONVERGE_GAIN_EXP).floor();
}

export function canConverge(state) {
  return state.echoTotal.gte(convergenceReq(state));
}

// ---- state lifecycle ------------------------------------------------------

export function createState(now = Date.now()) {
  return {
    v: C.SAVE_VERSION,
    aether: D(0),
    flux: D(0),
    resonance: D(0),
    runAether: D(0),
    lifeAether: D(0),
    gens: new Array(C.GEN_COUNT).fill(0),
    upg: new Array(C.GEN_COUNT).fill(0),
    amp: 0,
    stardust: D(0),
    cores: D(0),
    echoes: D(0),
    echoTotal: D(0),
    axioms: D(0),
    asc: 0,
    sing: 0,
    trans: 0,
    conv: 0,
    resGens: new Array(C.RES_COUNT).fill(0),
    resUpg: new Array(C.RES_UPGRADES.length).fill(0),
    conduits: new Array(C.GEN_COUNT).fill(0),
    attunements: new Array(C.ATTUNEMENTS.length).fill(0),
    relays: new Array(C.RELAYS.length).fill(0),
    condenses: 0,
    surgeEnd: 0,
    surgeReadyAt: 0,
    runSeconds: 0,
    last: now,
    started: now,
    clicks: 0,
    playSeconds: 0,
  };
}

function resetRun(state) {
  state.aether = D(0);
  state.flux = D(0);
  state.runAether = D(0);
  state.gens = new Array(C.GEN_COUNT).fill(0);
  state.upg = new Array(C.GEN_COUNT).fill(0);
  state.amp = 0;
  // Resonators are part of the run (bought with aether, wiped with it); the
  // Resonance currency and Harmony Upgrades are permanent.
  state.resGens = new Array(C.RES_COUNT).fill(0);
  state.condenses = 0;
  state.surgeEnd = 0;
  state.surgeReadyAt = 0;
  state.runSeconds = 0;
}

export function ascend(state) {
  if (!canAscend(state)) return { ok: false, reason: "requirement" };
  const gain = ascensionGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.stardust = state.stardust.add(gain);
  state.asc += 1;
  resetRun(state);
  return { ok: true, gain };
}

export function singularity(state) {
  if (!canSingularity(state)) return { ok: false, reason: "requirement" };
  const gain = singularityGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.cores = state.cores.add(gain);
  state.sing += 1;
  state.stardust = D(0);
  state.asc = 0;
  resetRun(state);
  return { ok: true, gain };
}

export function transcend(state) {
  if (!canTranscend(state)) return { ok: false, reason: "requirement" };
  const gain = transcendenceGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.echoes = state.echoes.add(gain);
  state.echoTotal = state.echoTotal.add(gain);
  state.trans += 1;
  // The deepest reset wipes everything below it: the run, Stardust, Ascension,
  // Cores, Singularity. Echoes, Resonance and Harmony Upgrades are permanent.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.asc = 0;
  state.sing = 0;
  return { ok: true, gain };
}

export function converge(state) {
  if (!canConverge(state)) return { ok: false, reason: "requirement" };
  const gain = convergenceGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.axioms = state.axioms.add(gain);
  state.conv += 1;
  // Convergence wipes the run, Stardust, Cores and the whole Echo balance, and
  // replaces them with permanent Axioms. The Transcendence counter is *kept*:
  // it is the record of how far up the ladder the player has climbed, and the
  // layer is tuned so that every Convergence is paid for by exactly two more
  // ladder levels (see CONVERGE_REQ_MULT in config.js). Restarting the ladder
  // from zero would make every cycle cost one extra level's worth of resets
  // forever, which is the one thing that made the layer grind instead of hum.
  // Conduits, Attunements, Relays, Resonance and Harmony Upgrades persist.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  return { ok: true, gain };
}

// ---- purchases ------------------------------------------------------------

/**
 * Deduct a cost from a balance. A verified purchase can only differ from its
 * price by float dust, but two things must never escape: a negative balance
 * (it poisons the next `log10` with NaN) and a phantom remainder that makes an
 * exact purchase read as `4.4e-12` aether. Both are snapped to zero.
 */
function charge(state, field, cost) {
  const left = state[field].sub(cost);
  if (left.lt(0) || left.lt(cost.mul(1e-12))) {
    state[field] = D(0);
    return;
  }
  state[field] = left;
}

export function buyGen(state, i, k = 1) {
  if (!Number.isInteger(k) || k <= 0) return { ok: false, reason: "amount" };
  const cost = genBulkCost(state, i, k);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  charge(state, "aether", cost);
  state.gens[i] += k;
  return { ok: true, cost };
}

export function buyGenMax(state, i) {
  const k = maxAffordableGen(state, i);
  if (k <= 0) return { ok: false, reason: "aether" };
  return buyGen(state, i, k);
}

export function buyUpg(state, i) {
  const cost = upgCost(state, i);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  charge(state, "aether", cost);
  state.upg[i] += 1;
  return { ok: true, cost };
}

export function buyAmp(state) {
  const cost = ampCost(state);
  if (state.aether.lt(cost.aether) || state.flux.lt(cost.flux)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "flux", cost.flux);
  state.amp += 1;
  return { ok: true, cost };
}

export function condense(state, now = Date.now()) {
  const cost = condenseCost(state);
  if (state.flux.lt(cost)) return { ok: false, reason: "flux" };
  charge(state, "flux", cost);
  state.condenses += 1;
  const gain = condenseGain(state, now);
  state.aether = state.aether.add(gain);
  state.runAether = state.runAether.add(gain);
  state.lifeAether = state.lifeAether.add(gain);
  return { ok: true, gain };
}

export function click(state, now = Date.now()) {
  const gain = clickGain(state, now);
  state.aether = state.aether.add(gain);
  state.runAether = state.runAether.add(gain);
  state.lifeAether = state.lifeAether.add(gain);
  state.clicks += 1;
  return gain;
}

export function surge(state, now = Date.now()) {
  if (now < state.surgeReadyAt) return { ok: false, reason: "cooldown" };
  state.surgeEnd = now + C.SURGE_SECONDS * 1000;
  state.surgeReadyAt = state.surgeEnd + C.SURGE_COOLDOWN * 1000;
  return { ok: true };
}

// ---- resonance / conduit / attunement / relay purchases -------------------

export function buyResGen(state, i, k = 1) {
  if (!Number.isInteger(k) || k <= 0) return { ok: false, reason: "amount" };
  const cost = resBulkCost(state, i, k);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  charge(state, "aether", cost);
  state.resGens[i] += k;
  return { ok: true, cost };
}

export function buyResGenMax(state, i) {
  const k = maxAffordableRes(state, i);
  if (k <= 0) return { ok: false, reason: "aether" };
  return buyResGen(state, i, k);
}

export function buyResUpg(state, i) {
  const cost = resUpgCost(state, i);
  if (state.resonance.lt(cost)) return { ok: false, reason: "resonance" };
  charge(state, "resonance", cost);
  state.resUpg[i] += 1;
  return { ok: true, cost };
}

export function buyConduit(state, i, k = 1) {
  assertConduit(i);
  if (!Number.isInteger(k) || k <= 0) return { ok: false, reason: "amount" };
  const cost = conduitBulkCost(state, i, k);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  charge(state, "aether", cost);
  state.conduits[i] += k;
  return { ok: true, cost };
}

export function buyConduitMax(state, i) {
  const k = maxAffordableConduit(state, i);
  if (k <= 0) return { ok: false, reason: "aether" };
  return buyConduit(state, i, k);
}

export function buyAttunement(state, i) {
  const cost = attuCost(state, i);
  if (state.echoes.lt(cost)) return { ok: false, reason: "echoes" };
  charge(state, "echoes", cost);
  state.attunements[i] += 1;
  return { ok: true, cost };
}

export function buyRelay(state, id) {
  const idx = relayIndex(id);
  if (state.relays[idx] > 0) return { ok: false, reason: "owned" };
  const { currency, amount } = relayCost(id);
  if (state[currency].lt(amount)) return { ok: false, reason: currency };
  charge(state, currency, amount);
  state.relays[idx] = 1;
  return { ok: true, cost: amount };
}

// ---- automation -----------------------------------------------------------

/**
 * Runs every owned Relay. Resets are resolved deepest-first so a shallow relay
 * can never wipe progress a deeper one is waiting on. Purchases are capped per
 * call because `runAutomation` is invoked from the frame loop, not from a user
 * gesture: without the caps a single catch-up tick could buy thousands of
 * levels and stall the frame.
 */
export function runAutomation(state, now = Date.now()) {
  const relays = state.relays;
  if (!relays || relays.length === 0) return 0;
  let actions = 0;
  const owned = (id) => relays[relayIndex(id)] > 0;

  // Deepest *available* reset wins, even when that relay is not owned yet.
  // A shallower relay must never fire while a deeper reset is ready: doing so
  // throws away the run the player is about to convert (with only the
  // Singularity relay installed, auto-collapse would otherwise reset the run
  // every tick and permanently starve the Transcendence requirement).
  const pending = canConverge(state)
    ? "converge"
    : canTranscend(state)
      ? "transcend"
      : canSingularity(state)
        ? "singularity"
        : canAscend(state)
          ? "ascend"
          : null;
  // Relays only reset a run once it has had time to be productive. Without
  // this floor a fully automated game resets every fraction of a second, and
  // the run-scoped halves of the economy (flux for amplifiers, resonators for
  // Resonance) never accumulate — the tracks silently die out late-game.
  if (pending && owned(pending) && state.runSeconds >= C.RELAY_MIN_RUN_SECONDS) {
    if (pending === "converge") converge(state);
    else if (pending === "transcend") transcend(state);
    else if (pending === "singularity") singularity(state);
    else ascend(state);
    return 1;
  }
  // A reset is ready but its relay is missing: leave that reset to the player
  // and keep spending, without ever firing a shallower reset beneath it.

  // A fresh run has no generators and therefore no income at all. Without this
  // the entire automation deadlocks at zero aether after every reset, waiting
  // for a human click that idle play never provides.
  if (owned("prime") && !state.gens.some((g) => g > 0)) {
    for (let i = 0; i < C.PRIME_CLICKS; i++) click(state, now);
    actions++;
  }

  // One conduit level per call: its cost climbs 12x per level, so a steady drip
  // is worth far more than a burst that would starve generators.
  if (owned("conduit")) {
    let best = -1;
    let bestValue = D(0);
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (state.gens[i] === 0) continue;
      if (state.aether.lt(conduitUnitCost(state, i))) continue;
      const v = conduitValue(state, i);
      if (v.gt(bestValue)) {
        bestValue = v;
        best = i;
      }
    }
    if (best >= 0) {
      // Buy as many levels as the run can afford: Conduit cost climbs 12x per
      // level, so this stays cost-limited (level ~ log12(aether)) instead of
      // turning into a fixed purchase-per-tick clock.
      if (!buyConduitMax(state, best).ok) buyConduit(state, best, 1);
      actions++;
    }
  }

  if (owned("amplifier")) {
    let guard = 0;
    while (guard++ < 10 && buyAmp(state).ok) actions++;
  }

  if (owned("upgrade")) {
    let best = -1;
    let bestCost = null;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (state.gens[i] === 0) continue;
      const cost = upgCost(state, i);
      if (state.aether.lt(cost)) continue;
      if (bestCost === null || cost.lt(bestCost)) {
        bestCost = cost;
        best = i;
      }
    }
    if (best >= 0 && buyUpg(state, best).ok) actions++;
  }

  if (owned("gen")) {
    // Best aether-per-aether generator, bought in bounded batches so the
    // automation cannot swallow the whole balance and starve the relays that
    // are evaluated earlier in the next tick (upgrades, conduits).
    let best = -1;
    let bestRatio = D(0);
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const cost = genUnitCost(state, i);
      if (state.aether.lt(cost)) continue;
      const out = D(C.GENERATORS[i].aether)
        .mul(D(C.UPG_POWER).pow(state.upg[i]))
        .mul(conduitAetherMult(state, i));
      const ratio = out.div(cost);
      if (ratio.gt(bestRatio)) {
        bestRatio = ratio;
        best = i;
      }
    }
    if (best >= 0) {
      // Bounded batch: try ten units, fall back to one. Deliberately avoids
      // `maxAffordableGen`'s search, which is the most expensive call in the
      // engine and would run on every automation tick.
      if (!buyGen(state, best, 10).ok) buyGen(state, best, 1);
      actions++;
    }
  }

  if (owned("resonator")) {
    let best = -1;
    let bestRatio = D(0);
    for (let i = 0; i < C.RES_COUNT; i++) {
      const cost = resUnitCost(state, i);
      if (state.aether.lt(cost)) continue;
      const ratio = D(C.RESONATORS[i].res).div(cost);
      if (ratio.gt(bestRatio)) {
        bestRatio = ratio;
        best = i;
      }
    }
    if (best >= 0) {
      if (!buyResGen(state, best, 10).ok) buyResGen(state, best, 1);
      actions++;
    }
  }

  // Condense only surplus flux: keep enough for the next few amplifiers.
  if (owned("condense")) {
    const amp = ampCost(state);
    const reserve = Decimal.max(amp.flux.mul(2), condenseCost(state).mul(100));
    let guard = 0;
    while (guard++ < 10 && state.flux.gte(reserve) && condense(state, now).ok) actions++;
  }

  return actions;
}

// ---- tick -----------------------------------------------------------------

/** Advance the simulation by `dt` seconds. Returns resources gained. */
export function tick(state, dt, now = Date.now()) {
  if (!(dt > 0) || !Number.isFinite(dt)) {
    return { aether: D(0), flux: D(0), resonance: D(0) };
  }
  const capped = Math.min(dt, C.OFFLINE_CAP_SECONDS);
  const a = aetherPS(state, now).mul(capped);
  const f = fluxPS(state).mul(capped);
  const res = resonancePS(state).mul(capped);
  state.aether = state.aether.add(a);
  state.flux = state.flux.add(f);
  state.resonance = state.resonance.add(res);
  state.runAether = state.runAether.add(a);
  state.lifeAether = state.lifeAether.add(a);
  state.playSeconds += capped;
  state.runSeconds += capped;
  return { aether: a, flux: f, resonance: res };
}

/**
 * Apply offline progress based on the stored timestamp.
 *
 * Away time is replayed in OFFLINE_STEP_SECONDS chunks with the automation pass
 * run between them, exactly like live play. Before this, a player with relays
 * installed earned production while away but no purchases or resets, so
 * automation silently stopped the moment the tab closed.
 */
export function applyOffline(state, now = Date.now()) {
  const dt = Math.min((now - state.last) / 1000, C.OFFLINE_CAP_SECONDS);
  if (!(dt > 0)) {
    state.last = now;
    return { aether: D(0), flux: D(0), resonance: D(0), seconds: 0 };
  }
  const start = now - dt * 1000;
  let left = dt;
  let elapsed = 0;
  let aether = D(0);
  let flux = D(0);
  let resonance = D(0);
  while (left > 0) {
    const step = Math.min(left, C.OFFLINE_STEP_SECONDS);
    elapsed += step;
    const t = start + elapsed * 1000;
    const gained = tick(state, step, t);
    aether = aether.add(gained.aether);
    flux = flux.add(gained.flux);
    resonance = resonance.add(gained.resonance);
    runAutomation(state, t);
    left -= step;
  }
  state.last = now;
  return { aether, flux, resonance, seconds: dt };
}
