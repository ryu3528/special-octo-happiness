/**
 * Economy engine. Pure logic over a plain state object; no DOM, no storage.
 * Every function either mutates `state` in a well-defined way or returns a
 * derived value, which keeps the whole game unit-testable in Node.
 */

import { Decimal, D } from "./decimal.js";
import * as C from "./config.js";

// ---- bulk-buy helper ------------------------------------------------------

export const MAX_GEN_COUNT = 1e12; // keeps counts inside safe-integer range
const MAX_SAFE_INT = Number.MAX_SAFE_INTEGER;

/** Keep long-lived JS counters finite and safe even when a state is tampered. */
function safeCounter(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function safeDuration(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.min(MAX_SAFE_INT, n) : 0;
}

function addCounter(state, field, amount = 1) {
  const current = safeCounter(state[field]);
  state[field] = Math.min(MAX_SAFE_INT, current + amount);
}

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

function assertGenerator(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.GEN_COUNT) {
    throw new RangeError(`generator index ${i}`);
  }
}

/** The multiplier a tier has earned from its own Upgrades and Conduits. */
export function genStackMult(state, i) {
  assertGenerator(i);
  return D(C.UPG_POWER)
    .pow(state.upg[i])
    .mul(D(C.CONDUITS[i].power).pow(state.conduits[i]));
}

/**
 * Deep-stack surcharge on future units. The first GEN_STACK_FREE_MULT of a
 * tier's stack keeps the quick early-game acceleration. Above that threshold,
 * output and future unit price rise together, capping marginal unit value. This
 * fixes permanent one-tier dominance without the early-game stall caused by
 * pricing every upgrade into every unit from level one (AUDIT finding 36).
 */
export function genStackCostMult(state, i) {
  return Decimal.max(D(1), genStackMult(state, i).div(C.GEN_STACK_FREE_MULT));
}

export function genUnitCost(state, i) {
  assertGenerator(i);
  const g = C.GENERATORS[i];
  return D(g.baseCost)
    .mul(D(C.GEN_COST_MULT).pow(state.gens[i]))
    .mul(genStackCostMult(state, i));
}

// ---- generator count milestones -------------------------------------------

/**
 * Count thresholds passed by `count` units of one tier: 25, 50, 100, 200, ...
 *
 * Output grows with these milestones only as a power law, while the unit price
 * grows exponentially in the count, so the cost curve always wins (see the
 * GEN_MILESTONE_* block in config.js). The result is clamped to
 * GEN_MILESTONE_MAX_STEPS because a tampered count of 1e12 would otherwise
 * still be fine, but the clamp keeps any future count cap safely bounded.
 */
export function genMilestoneSteps(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n < C.GEN_MILESTONE_FIRST) return 0;
  const steps =
    Math.floor(Math.log(n / C.GEN_MILESTONE_FIRST) / Math.log(C.GEN_MILESTONE_STEP) + 1e-9) + 1;
  return Math.max(0, Math.min(C.GEN_MILESTONE_MAX_STEPS, steps));
}

/**
 * Cached milestone multipliers, indexed by step count. Decimals are immutable,
 * so one instance per step can be shared by every tier and every call site:
 * this keeps the production hot path free of a `pow` per tier per frame.
 */
const MILESTONE_MULT = [];

/** Multiplier contributed by the milestones reached at `count` units. */
export function genMilestoneMultFor(count) {
  const steps = genMilestoneSteps(count);
  if (steps === 0) return Decimal.ONE;
  let mult = MILESTONE_MULT[steps];
  if (!mult) {
    mult = D(C.GEN_MILESTONE_POWER).pow(steps);
    MILESTONE_MULT[steps] = mult;
  }
  return mult;
}

/** Multiplier contributed by tier `i`'s current unit count. */
export function genMilestoneMult(state, i) {
  assertGenerator(i);
  return genMilestoneMultFor(state.gens[i]);
}

/** Next count at which tier `i` gains another milestone (null once capped). */
export function genNextMilestone(state, i) {
  assertGenerator(i);
  const steps = genMilestoneSteps(state.gens[i]);
  if (steps >= C.GEN_MILESTONE_MAX_STEPS) return null;
  const next = Math.ceil(C.GEN_MILESTONE_FIRST * Math.pow(C.GEN_MILESTONE_STEP, steps));
  return next <= MAX_GEN_COUNT ? next : null;
}

/**
 * Aether per second produced by tier `i` on its own: unit count x upgrade
 * stack x Conduit stack x count milestones. This is the single source of truth
 * for a tier's output, so the UI, the relays, the simulator and the economy can
 * never disagree about what a tier produces.
 */
export function genAetherOutput(state, i) {
  assertGenerator(i);
  return D(C.GENERATORS[i].aether)
    .mul(state.gens[i])
    .mul(D(C.UPG_POWER).pow(state.upg[i]))
    .mul(conduitAetherMult(state, i))
    .mul(genMilestoneMult(state, i));
}

/** Flux per second produced by tier `i` on its own (upgrades do not lift flux). */
export function genFluxOutput(state, i) {
  assertGenerator(i);
  return D(C.GENERATORS[i].flux).mul(state.gens[i]).mul(conduitFluxMult(state, i));
}

/**
 * Aether per second that one more unit of tier `i` would add right now. Uses
 * the milestone multiplier the *next* count would reach, so a purchase that
 * crosses a threshold is valued at its true marginal worth.
 */
export function genMarginalAether(state, i) {
  assertGenerator(i);
  return D(C.GENERATORS[i].aether)
    .mul(D(C.UPG_POWER).pow(state.upg[i]))
    .mul(conduitAetherMult(state, i))
    .mul(genMilestoneMultFor(state.gens[i] + 1));
}

export function genBulkCost(state, i, k) {
  assertGenerator(i);
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`generator count ${k}`);
  const g = C.GENERATORS[i];
  const n = state.gens[i];
  const r = C.GEN_COST_MULT;
  // base * surcharge * r^n * (r^k - 1) / (r - 1); the surcharge is constant
  // across a bulk buy (Upgrades and Conduits do not change while buying).
  return D(g.baseCost)
    .mul(genStackCostMult(state, i))
    .mul(D(r).pow(n))
    .mul(D(r).pow(k).sub(1))
    .div(r - 1);
}

export function maxAffordableGen(state, i) {
  assertGenerator(i);
  const room = MAX_GEN_COUNT - state.gens[i];
  const money = state.aether;
  return maxAffordableBulk(
    (k) => genBulkCost(state, i, k),
    (cost) => cost.lte(money),
    room
  );
}

export function upgCost(state, i) {
  assertGenerator(i);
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
  const out = genAetherOutput(state, i);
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

// ---- Aether Laws (Aether + Axiom shop) ------------------------------------

function assertLaw(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.AETHER_LAWS.length) {
    throw new RangeError(`aether law index ${i}`);
  }
}

export function lawCost(state, i) {
  assertLaw(i);
  const law = C.AETHER_LAWS[i];
  const level = state.laws[i];
  return {
    aether: D(law.baseAether).mul(D(C.LAW_AETHER_COST_MULT).pow(level)),
    axioms: D(law.baseAxioms).mul(D(C.LAW_AXIOM_COST_MULT).pow(level)),
  };
}

/** Permanent Aether Law multipliers, keyed by Law id. */
export function lawMods(state) {
  const out = {};
  for (let i = 0; i < C.AETHER_LAWS.length; i++) {
    const law = C.AETHER_LAWS[i];
    out[law.id] = D(law.power).pow(state.laws[i]);
  }
  return out;
}

// ---- Vows (permanent Essence shop) -----------------------------------------

function assertVow(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.VOWS.length) {
    throw new RangeError(`vow index ${i}`);
  }
}

/** Essence price of the next level of Vow `i`. */
export function vowCost(state, i) {
  assertVow(i);
  const v = C.VOWS[i];
  return D(v.baseCost).mul(D(C.VOW_COST_MULT).pow(state.vows[i]));
}

/** Permanent Vow multipliers, keyed by Vow id. */
export function vowMods(state) {
  const out = {};
  for (let i = 0; i < C.VOWS.length; i++) {
    const v = C.VOWS[i];
    out[v.id] = D(v.power).pow(state.vows[i]);
  }
  return out;
}

export function buyVow(state, i) {
  assertVow(i);
  const cost = vowCost(state, i);
  if (state.essence.lt(cost)) return { ok: false, reason: "essence" };
  charge(state, "essence", cost);
  state.vows[i] += 1;
  return { ok: true, cost };
}

// ---- Aeon Edicts (Aether + Aeon shop) --------------------------------------

function assertEdict(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.AEON_EDICTS.length) {
    throw new RangeError(`aeon edict index ${i}`);
  }
}

/** Aether and banked-Aeon price of the next level of Edict `i`. */
export function edictCost(state, i) {
  assertEdict(i);
  const edict = C.AEON_EDICTS[i];
  const level = state.edicts[i];
  return {
    aether: D(edict.baseAether).mul(D(C.EDICT_AETHER_COST_MULT).pow(level)),
    aeons: D(edict.baseAeons).mul(D(C.EDICT_AEON_COST_MULT).pow(level)),
  };
}

/** Permanent Edict multipliers, keyed by Edict id. */
export function edictMods(state) {
  const out = {};
  for (let i = 0; i < C.AEON_EDICTS.length; i++) {
    const edict = C.AEON_EDICTS[i];
    out[edict.id] = D(edict.power).pow(state.edicts[i]);
  }
  return out;
}

/**
 * Edicts are atomic dual-currency purchases. Check both balances before
 * charging either one, just like Aether Laws, so a failed purchase cannot
 * leave a player with a partially paid level.
 */
export function buyEdict(state, i) {
  assertEdict(i);
  const cost = edictCost(state, i);
  if (state.aether.lt(cost.aether) || state.aeons.lt(cost.aeons)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "aeons", cost.aeons);
  state.edicts[i] += 1;
  return { ok: true, cost };
}

// ---- Luminary Accords (Aether + Luminary shop) ----------------------------

function assertAccord(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.LUMINARY_ACCORDS.length) {
    throw new RangeError(`luminary accord index ${i}`);
  }
}

/** Aether and banked-Luminary price of the next level of Accord `i`. */
export function accordCost(state, i) {
  assertAccord(i);
  const accord = C.LUMINARY_ACCORDS[i];
  const level = state.accords[i];
  return {
    aether: D(accord.baseAether).mul(D(C.ACCORD_AETHER_COST_MULT).pow(level)),
    luminaries: D(accord.baseLuminaries).mul(D(C.ACCORD_LUMINARY_COST_MULT).pow(level)),
  };
}

/** Permanent Accord multipliers, keyed by Accord id. */
export function accordMods(state) {
  const out = {};
  for (let i = 0; i < C.LUMINARY_ACCORDS.length; i++) {
    const accord = C.LUMINARY_ACCORDS[i];
    out[accord.id] = D(accord.power).pow(state.accords[i]);
  }
  return out;
}

/**
 * Accords are atomic dual-currency purchases. Check both balances before
 * charging either one, just like Aether Laws and Aeon Edicts, so a failed
 * purchase cannot leave a player with a partially paid level.
 */
export function buyAccord(state, i) {
  assertAccord(i);
  const cost = accordCost(state, i);
  if (state.aether.lt(cost.aether) || state.luminaries.lt(cost.luminaries)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "luminaries", cost.luminaries);
  state.accords[i] += 1;
  return { ok: true, cost };
}

// ---- Zenith Decrees (Aether + Zenith shop) -------------------------------

function assertDecree(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.ZENITH_DECREES.length) {
    throw new RangeError(`zenith decree index ${i}`);
  }
}

/** Aether and banked-Zenith price of the next Decree level. */
export function decreeCost(state, i) {
  assertDecree(i);
  const decree = C.ZENITH_DECREES[i];
  const level = state.decrees[i];
  return {
    aether: D(decree.baseAether).mul(D(C.DECREE_AETHER_COST_MULT).pow(level)),
    zeniths: D(decree.baseZeniths).mul(D(C.DECREE_ZENITH_COST_MULT).pow(level)),
  };
}

/** Permanent Decree multipliers, keyed by Decree id. */
export function decreeMods(state) {
  const out = {};
  for (let i = 0; i < C.ZENITH_DECREES.length; i++) {
    const decree = C.ZENITH_DECREES[i];
    out[decree.id] = D(decree.power).pow(state.decrees[i]);
  }
  return out;
}

/** Decrees are atomic dual-currency purchases. */
export function buyDecree(state, i) {
  assertDecree(i);
  const cost = decreeCost(state, i);
  if (state.aether.lt(cost.aether) || state.zeniths.lt(cost.zeniths)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "zeniths", cost.zeniths);
  state.decrees[i] += 1;
  return { ok: true, cost };
}

// ---- Eternity Doctrines (Aether + Eternity shop) ---------------------------

function assertDoctrine(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.ETERNITY_DOCTRINES.length) {
    throw new RangeError(`eternity doctrine index ${i}`);
  }
}

/** Aether and banked-Eternity price of the next Doctrine level. */
export function doctrineCost(state, i) {
  assertDoctrine(i);
  const doctrine = C.ETERNITY_DOCTRINES[i];
  const level = state.doctrines[i];
  return {
    aether: D(doctrine.baseAether).mul(D(C.DOCTRINE_AETHER_COST_MULT).pow(level)),
    eternities: D(doctrine.baseEternities).mul(D(C.DOCTRINE_ETERNITY_COST_MULT).pow(level)),
  };
}

/** Permanent Doctrine multipliers, keyed by Doctrine id. */
export function doctrineMods(state) {
  const out = {};
  for (let i = 0; i < C.ETERNITY_DOCTRINES.length; i++) {
    const doctrine = C.ETERNITY_DOCTRINES[i];
    out[doctrine.id] = D(doctrine.power).pow(state.doctrines[i]);
  }
  return out;
}

/** Doctrines are atomic dual-currency purchases, like every deep shop. */
export function buyDoctrine(state, i) {
  assertDoctrine(i);
  const cost = doctrineCost(state, i);
  if (state.aether.lt(cost.aether) || state.eternities.lt(cost.eternities)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "eternities", cost.eternities);
  state.doctrines[i] += 1;
  return { ok: true, cost };
}

// ---- Infinitude Tenets (Aether + Infinitude shop) -------------------------

function assertTenet(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.INFINITUDE_TENETS.length) {
    throw new RangeError(`infinitude tenet index ${i}`);
  }
}

/** Aether and banked-Infinitude price of the next Tenet level. */
export function tenetCost(state, i) {
  assertTenet(i);
  const tenet = C.INFINITUDE_TENETS[i];
  const level = state.tenets[i];
  return {
    aether: D(tenet.baseAether).mul(D(C.TENET_AETHER_COST_MULT).pow(level)),
    infinitudes: D(tenet.baseInfinitudes).mul(D(C.TENET_INFINITUDE_COST_MULT).pow(level)),
  };
}

/** Permanent Tenet multipliers, keyed by Tenet id. */
export function tenetMods(state) {
  const out = {};
  for (let i = 0; i < C.INFINITUDE_TENETS.length; i++) {
    const tenet = C.INFINITUDE_TENETS[i];
    out[tenet.id] = D(tenet.power).pow(state.tenets[i]);
  }
  return out;
}

/** Tenets are atomic dual-currency purchases, like every deep shop. */
export function buyTenet(state, i) {
  assertTenet(i);
  const cost = tenetCost(state, i);
  if (state.aether.lt(cost.aether) || state.infinitudes.lt(cost.infinitudes)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "infinitudes", cost.infinitudes);
  state.tenets[i] += 1;
  return { ok: true, cost };
}

// ---- Paragon Sigils (Aether + Paragon shop) -------------------------------

function assertSigil(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.PARAGON_SIGILS.length) {
    throw new RangeError(`paragon sigil index ${i}`);
  }
}

/** Aether and banked-Paragon price of the next Sigil level. */
export function sigilCost(state, i) {
  assertSigil(i);
  const sigil = C.PARAGON_SIGILS[i];
  const level = state.sigils[i];
  return {
    aether: D(sigil.baseAether).mul(D(C.SIGIL_AETHER_COST_MULT).pow(level)),
    paragons: D(sigil.baseParagons).mul(D(C.SIGIL_PARAGON_COST_MULT).pow(level)),
  };
}

/** Permanent Sigil multipliers, keyed by Sigil id. */
export function sigilMods(state) {
  const out = {};
  for (let i = 0; i < C.PARAGON_SIGILS.length; i++) {
    const sigil = C.PARAGON_SIGILS[i];
    out[sigil.id] = D(sigil.power).pow(state.sigils[i]);
  }
  return out;
}

/** Sigils are atomic dual-currency purchases, like every deep shop. */
export function buySigil(state, i) {
  assertSigil(i);
  const cost = sigilCost(state, i);
  if (state.aether.lt(cost.aether) || state.paragons.lt(cost.paragons)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "paragons", cost.paragons);
  state.sigils[i] += 1;
  return { ok: true, cost };
}

// ---- Apex Seals (Aether + Apex shop) --------------------------------------

function assertSeal(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.APEX_SEALS.length) {
    throw new RangeError(`apex seal index ${i}`);
  }
}

/** Aether and banked-Apex price of the next Seal level. */
export function sealCost(state, i) {
  assertSeal(i);
  const seal = C.APEX_SEALS[i];
  const level = state.seals[i];
  return {
    aether: D(seal.baseAether).mul(D(C.SEAL_AETHER_COST_MULT).pow(level)),
    apexes: D(seal.baseApexes).mul(D(C.SEAL_APEX_COST_MULT).pow(level)),
  };
}

/** Permanent Seal multipliers, keyed by Seal id. */
export function sealMods(state) {
  const out = {};
  for (let i = 0; i < C.APEX_SEALS.length; i++) {
    const seal = C.APEX_SEALS[i];
    out[seal.id] = D(seal.power).pow(state.seals[i]);
  }
  return out;
}

/** Seals are atomic dual-currency purchases, like every deep shop. */
export function buySeal(state, i) {
  assertSeal(i);
  const cost = sealCost(state, i);
  if (state.aether.lt(cost.aether) || state.apexes.lt(cost.apexes)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "apexes", cost.apexes);
  state.seals[i] += 1;
  return { ok: true, cost };
}

// ---- Ultima Mandates (Aether + Ultima shop) --------------------------------

function assertMandate(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.ULTIMA_MANDATES.length) {
    throw new RangeError(`ultima mandate index ${i}`);
  }
}

/** Aether and banked-Ultima price of the next Mandate level. */
export function mandateCost(state, i) {
  assertMandate(i);
  const mandate = C.ULTIMA_MANDATES[i];
  const level = state.mandates[i];
  return {
    aether: D(mandate.baseAether).mul(D(C.MANDATE_AETHER_COST_MULT).pow(level)),
    ultimates: D(mandate.baseUltimates).mul(D(C.MANDATE_ULTIMA_COST_MULT).pow(level)),
  };
}

/** Permanent Mandate multipliers, keyed by Mandate id. */
export function mandateMods(state) {
  const out = {};
  for (let i = 0; i < C.ULTIMA_MANDATES.length; i++) {
    const mandate = C.ULTIMA_MANDATES[i];
    out[mandate.id] = D(mandate.power).pow(state.mandates[i]);
  }
  return out;
}

/** Mandates are atomic dual-currency purchases, like every deep shop. */
export function buyMandate(state, i) {
  assertMandate(i);
  const cost = mandateCost(state, i);
  if (state.aether.lt(cost.aether) || state.ultimates.lt(cost.ultimates)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "ultimates", cost.ultimates);
  state.mandates[i] += 1;
  return { ok: true, cost };
}

// ---- Pinnacle Crests (Aether + Pinnacle shop) ------------------------------

function assertCrest(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.PINNACLE_CRESTS.length) {
    throw new RangeError(`pinnacle crest index ${i}`);
  }
}

/** Aether and banked-Pinnacle price of the next Crest level. */
export function crestCost(state, i) {
  assertCrest(i);
  const crest = C.PINNACLE_CRESTS[i];
  const level = state.crests[i];
  return {
    aether: D(crest.baseAether).mul(D(C.CREST_AETHER_COST_MULT).pow(level)),
    pinnacles: D(crest.basePinnacles).mul(D(C.CREST_PINNACLE_COST_MULT).pow(level)),
  };
}

/** Permanent Crest multipliers, keyed by Crest id. */
export function crestMods(state) {
  const out = {};
  for (let i = 0; i < C.PINNACLE_CRESTS.length; i++) {
    const crest = C.PINNACLE_CRESTS[i];
    out[crest.id] = D(crest.power).pow(state.crests[i]);
  }
  return out;
}

/** Crests are atomic dual-currency purchases, like every deep shop. */
export function buyCrest(state, i) {
  assertCrest(i);
  const cost = crestCost(state, i);
  if (state.aether.lt(cost.aether) || state.pinnacles.lt(cost.pinnacles)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "pinnacles", cost.pinnacles);
  state.crests[i] += 1;
  return { ok: true, cost };
}

// ---- Summit Crowns (Aether + Summit shop) ----------------------------------

function assertCrown(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.SUMMIT_CROWNS.length) {
    throw new RangeError(`summit crown index ${i}`);
  }
}

/** Aether and banked-Summit price of the next Crown level. */
export function crownCost(state, i) {
  assertCrown(i);
  const crown = C.SUMMIT_CROWNS[i];
  const level = state.crowns[i];
  return {
    aether: D(crown.baseAether).mul(D(C.CROWN_AETHER_COST_MULT).pow(level)),
    summits: D(crown.baseSummits).mul(D(C.CROWN_SUMMIT_COST_MULT).pow(level)),
  };
}

/** Permanent Crown multipliers, keyed by Crown id. */
export function crownMods(state) {
  const out = {};
  for (let i = 0; i < C.SUMMIT_CROWNS.length; i++) {
    const crown = C.SUMMIT_CROWNS[i];
    out[crown.id] = D(crown.power).pow(state.crowns[i]);
  }
  return out;
}

/** Crowns are atomic dual-currency purchases, like every deep shop. */
export function buyCrown(state, i) {
  assertCrown(i);
  const cost = crownCost(state, i);
  if (state.aether.lt(cost.aether) || state.summits.lt(cost.summits)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "summits", cost.summits);
  state.crowns[i] += 1;
  return { ok: true, cost };
}

// ---- Horizon Mirrors (Aether + Horizon shop) ------------------------------

function assertMirror(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.HORIZON_MIRRORS.length) {
    throw new RangeError(`horizon mirror index ${i}`);
  }
}

/** Aether and banked-Horizon price of the next Mirror level. */
export function mirrorCost(state, i) {
  assertMirror(i);
  const mirror = C.HORIZON_MIRRORS[i];
  const level = state.mirrors[i];
  return {
    aether: D(mirror.baseAether).mul(D(C.MIRROR_AETHER_COST_MULT).pow(level)),
    horizons: D(mirror.baseHorizons).mul(D(C.MIRROR_HORIZON_COST_MULT).pow(level)),
  };
}

/** Permanent Mirror multipliers, keyed by Mirror id. */
export function mirrorMods(state) {
  const out = {};
  for (let i = 0; i < C.HORIZON_MIRRORS.length; i++) {
    const mirror = C.HORIZON_MIRRORS[i];
    out[mirror.id] = D(mirror.power).pow(state.mirrors[i]);
  }
  return out;
}

/** Mirrors are atomic dual-currency purchases, like every deep shop. */
export function buyMirror(state, i) {
  assertMirror(i);
  const cost = mirrorCost(state, i);
  if (state.aether.lt(cost.aether) || state.horizons.lt(cost.horizons)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "horizons", cost.horizons);
  state.mirrors[i] += 1;
  return { ok: true, cost };
}

// ---- Eschaton Verdicts (Aether + Eschaton shop) -----------------------------

function assertVerdict(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.ESCHATON_VERDICTS.length) {
    throw new RangeError(`eschaton verdict index ${i}`);
  }
}

/** Aether and banked-Eschaton price of the next Verdict level. */
export function verdictCost(state, i) {
  assertVerdict(i);
  const verdict = C.ESCHATON_VERDICTS[i];
  const level = state.verdicts[i];
  return {
    aether: D(verdict.baseAether).mul(D(C.VERDICT_AETHER_COST_MULT).pow(level)),
    eschatons: D(verdict.baseEschatons).mul(D(C.VERDICT_ESCHATON_COST_MULT).pow(level)),
  };
}

/** Permanent Verdict multipliers, keyed by Verdict id. */
export function verdictMods(state) {
  const out = {};
  for (let i = 0; i < C.ESCHATON_VERDICTS.length; i++) {
    const verdict = C.ESCHATON_VERDICTS[i];
    out[verdict.id] = D(verdict.power).pow(state.verdicts[i]);
  }
  return out;
}

/** Verdicts are atomic dual-currency purchases, like every deep shop. */
export function buyVerdict(state, i) {
  assertVerdict(i);
  const cost = verdictCost(state, i);
  if (state.aether.lt(cost.aether) || state.eschatons.lt(cost.eschatons)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "eschatons", cost.eschatons);
  state.verdicts[i] += 1;
  return { ok: true, cost };
}

// ---- Firmament Edicts (infinite Aether + Firmament shop) -------------------
function assertFirmamentEdict(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.FIRMAMENT_EDICTS.length) {
    throw new RangeError(`firmament edict index ${i}`);
  }
}

export function firmamentEdictCost(state, i) {
  assertFirmamentEdict(i);
  const edict = C.FIRMAMENT_EDICTS[i];
  return {
    aether: D(edict.baseAether).mul(D(C.FIRMAMENT_AETHER_COST_MULT).pow(state.firmamentEdicts[i])),
    firmaments: D(edict.baseFirmaments).mul(D(C.FIRMAMENT_COST_MULT).pow(state.firmamentEdicts[i])),
  };
}

export function firmamentEdictMods(state) {
  const out = {};
  for (let i = 0; i < C.FIRMAMENT_EDICTS.length; i++) {
    const edict = C.FIRMAMENT_EDICTS[i];
    out[edict.id] = D(edict.power).pow(state.firmamentEdicts[i]);
  }
  return out;
}

export function buyFirmamentEdict(state, i) {
  assertFirmamentEdict(i);
  const cost = firmamentEdictCost(state, i);
  if (state.aether.lt(cost.aether) || state.firmaments.lt(cost.firmaments)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "firmaments", cost.firmaments);
  state.firmamentEdicts[i] += 1;
  return { ok: true, cost };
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
  // Lifetime totals drive spendable-currency multipliers. Buying an Aether Law
  // or Relay must never reduce production and become a hidden progression trap.
  const axiomTotal = Decimal.max(state.axioms, state.axiomTotal);
  const essenceTotal = Decimal.max(state.essence, state.essenceTotal);
  const novaTotal = Decimal.max(state.novae, state.novaTotal);
  const aeonTotal = Decimal.max(state.aeons, state.aeonTotal);
  const luminaryTotal = Decimal.max(state.luminaries, state.luminaryTotal);
  const zenithTotal = Decimal.max(state.zeniths, state.zenithTotal);
  const eternityTotal = Decimal.max(state.eternities, state.eternityTotal);
  const infinitudeTotal = Decimal.max(state.infinitudes, state.infinitudeTotal);
  const paragonTotal = Decimal.max(state.paragons, state.paragonTotal);
  const apexTotal = Decimal.max(state.apexes, state.apexTotal);
  const ultimaTotal = Decimal.max(state.ultimates, state.ultimaTotal);
  const pinnacleTotal = Decimal.max(state.pinnacles, state.pinnacleTotal);
  const summitTotal = Decimal.max(state.summits, state.summitTotal);
  const horizonTotal = Decimal.max(state.horizons, state.horizonTotal);
  const eschatonTotal = Decimal.max(state.eschatons, state.eschatonTotal);
  const firmamentTotal = Decimal.max(state.firmaments, state.firmamentTotal);
  const axiomMult = D(1).add(axiomTotal).pow(C.CONVERGE_MULT_EXP);
  const essenceMult = D(1).add(essenceTotal).pow(C.UNBIND_MULT_EXP);
  const novaMult = D(1).add(novaTotal).pow(C.REALIZE_MULT_EXP);
  const aeonMult = D(1).add(aeonTotal).pow(C.CONFLUENCE_MULT_EXP);
  const luminaryMult = D(1).add(luminaryTotal).pow(C.APOTHEOSIS_MULT_EXP);
  const zenithMult = D(1).add(zenithTotal).pow(C.ZENITH_MULT_EXP);
  const eternityMult = D(1).add(eternityTotal).pow(C.ETERNITY_MULT_EXP);
  const infinitudeMult = D(1).add(infinitudeTotal).pow(C.INFINITUDE_MULT_EXP);
  const paragonMult = D(1).add(paragonTotal).pow(C.PARAGON_MULT_EXP);
  const apexMult = D(1).add(apexTotal).pow(C.APEX_MULT_EXP);
  const ultimaMult = D(1).add(ultimaTotal).pow(C.ULTIMA_MULT_EXP);
  const pinnacleMult = D(1).add(pinnacleTotal).pow(C.PINNACLE_MULT_EXP);
  const summitMult = D(1).add(summitTotal).pow(C.SUMMIT_MULT_EXP);
  const horizonMult = D(1).add(horizonTotal).pow(C.HORIZON_MULT_EXP);
  const eschatonMult = D(1).add(eschatonTotal).pow(C.ESCHATON_MULT_EXP);
  const firmamentMult = D(1).add(firmamentTotal).pow(C.FIRMAMENT_MULT_EXP);
  const ampMult = D(C.AMP_POWER).pow(state.amp);
  const surge = state.surgeEnd > now ? D(C.SURGE_MULT) : D(1);
  const res = resonanceMods(state);
  const attu = attunementMods(state);
  const laws = lawMods(state);
  const vows = vowMods(state);
  const edicts = edictMods(state);
  const accords = accordMods(state);
  const decrees = decreeMods(state);
  const doctrines = doctrineMods(state);
  const tenets = tenetMods(state);
  const sigils = sigilMods(state);
  const seals = sealMods(state);
  const mandates = mandateMods(state);
  const crests = crestMods(state);
  const crowns = crownMods(state);
  const mirrors = mirrorMods(state);
  const verdicts = verdictMods(state);
  const firmamentEdicts = firmamentEdictMods(state);
  return stardustMult
    .mul(coresMult)
    .mul(echoMult)
    .mul(axiomMult)
    .mul(essenceMult)
    .mul(novaMult)
    .mul(aeonMult)
    .mul(luminaryMult)
    .mul(zenithMult)
    .mul(eternityMult)
    .mul(infinitudeMult)
    .mul(paragonMult)
    .mul(apexMult)
    .mul(ultimaMult)
    .mul(pinnacleMult)
    .mul(summitMult)
    .mul(horizonMult)
    .mul(eschatonMult)
    .mul(firmamentMult)
    .mul(ampMult)
    .mul(surge)
    .mul(res.aether)
    .mul(attu.aether)
    .mul(laws.aether)
    .mul(vows.aether)
    .mul(edicts.aether)
    .mul(accords.aether)
    .mul(decrees.aether)
    .mul(doctrines.aether)
    .mul(tenets.aether)
    .mul(sigils.aether)
    .mul(seals.aether)
    .mul(mandates.aether)
    .mul(crests.aether)
    .mul(crowns.aether)
    .mul(mirrors.aether)
    .mul(verdicts.aether)
    .mul(firmamentEdicts.aether);
}

/** Aether per second from generators (before global multipliers). */
export function baseAetherPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    // `!count` skips both an empty tier and a state array that is shorter than
    // the configured ladder, so a partial or hand-built state can never feed
    // `undefined` into a Decimal (a throw in the render path).
    if (!state.gens[i]) continue;
    total = total.add(genAetherOutput(state, i));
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
    if (!state.gens[i] || C.GENERATORS[i].flux === 0) continue;
    total = total.add(genFluxOutput(state, i));
  }
  return total
    .mul(D(1).add(D(0.25).mul(state.amp)))
    .mul(resonanceMods(state).flux)
    .mul(attunementMods(state).flux)
    .mul(lawMods(state).flux)
    .mul(vowMods(state).flux)
    .mul(edictMods(state).flux)
    .mul(accordMods(state).flux)
    .mul(decreeMods(state).flux)
    .mul(doctrineMods(state).flux)
    .mul(tenetMods(state).flux)
    .mul(sigilMods(state).flux)
    .mul(sealMods(state).flux)
    .mul(mandateMods(state).flux)
    .mul(crestMods(state).flux)
    .mul(crownMods(state).flux)
    .mul(mirrorMods(state).flux)
    .mul(verdictMods(state).flux)
    .mul(firmamentEdictMods(state).flux);
}
export function clickGain(state, now = Date.now()) {
  const ps = aetherPS(state, now);
  if (ps.isZero()) {
    // A permanent deep stack can make every first generator cost far more than
    // CLICK_MIN after a reset. Close only the gap to the cheapest first unit in
    // at most PRIME_CLICKS Harvests; once it is affordable, Harvest falls back
    // to CLICK_MIN. The gap cap prevents players from farming the scaled seed
    // forever instead of buying a generator.
    let target = null;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const cost = genUnitCost(state, i);
      if (target === null || cost.lt(target)) target = cost;
    }
    if (target !== null && state.aether.lt(target)) {
      const gap = target.sub(state.aether);
      const step = Decimal.max(target.div(C.PRIME_CLICKS), D(C.CLICK_MIN));
      // A one-part-per-trillion cushion on the closing click prevents Decimal
      // mantissa dust from leaving the balance infinitesimally below the unit.
      if (gap.lte(step.mul(1.000000000001))) return gap.mul(1.000000000001);
      return step;
    }
  }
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
    .mul(attu.condense)
    .mul(lawMods(state).condense)
    .mul(vowMods(state).condense)
    .mul(edictMods(state).condense)
    .mul(accordMods(state).condense)
    .mul(decreeMods(state).condense)
    .mul(doctrineMods(state).condense)
    .mul(tenetMods(state).condense)
    .mul(sigilMods(state).condense)
    .mul(sealMods(state).condense)
    .mul(mandateMods(state).condense)
    .mul(crestMods(state).condense)
    .mul(crownMods(state).condense)
    .mul(mirrorMods(state).condense)
    .mul(verdictMods(state).condense)
    .mul(firmamentEdictMods(state).condense);
}

// ---- resonance ------------------------------------------------------------

function assertResonator(i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.RES_COUNT) {
    throw new RangeError(`resonator index ${i}`);
  }
}

export function resUnitCost(state, i) {
  assertResonator(i);
  const r = C.RESONATORS[i];
  return D(r.baseCost).mul(D(C.RES_COST_MULT).pow(state.resGens[i]));
}

export function resBulkCost(state, i, k) {
  assertResonator(i);
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`resonator count ${k}`);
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
  assertResonator(i);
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
    if (!state.resGens[i]) continue;
    const r = C.RESONATORS[i];
    total = total.add(D(r.res).mul(state.resGens[i]));
  }
  return total
    .mul(resonanceMods(state).resonator)
    .mul(attunementMods(state).resonance)
    .mul(lawMods(state).resonance)
    .mul(vowMods(state).resonance)
    .mul(edictMods(state).resonance)
    .mul(accordMods(state).resonance)
    .mul(decreeMods(state).resonance)
    .mul(doctrineMods(state).resonance)
    .mul(tenetMods(state).resonance)
    .mul(sigilMods(state).resonance)
    .mul(sealMods(state).resonance)
    .mul(mandateMods(state).resonance)
    .mul(crestMods(state).resonance)
    .mul(crownMods(state).resonance)
    .mul(mirrorMods(state).resonance)
    .mul(verdictMods(state).resonance)
    .mul(firmamentEdictMods(state).resonance);
}

export function resUpgCost(state, i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.RES_UPGRADES.length) {
    throw new RangeError(`harmony upgrade index ${i}`);
  }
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
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(edictMods(state).stardust)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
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
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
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
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(edictMods(state).echo)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .floor();
}

export function canTranscend(state) {
  return (
    state.runAether.gte(transcendenceReq(state)) &&
    state.cores.gte(C.TRANSCEND_MIN_CORES)
  );
}

// ---- convergence (fourth reset layer) --------------------------------------

export function convergenceReq(state) {
  return D(C.CONVERGE_REQ_ECHO_BASE).mul(D(C.CONVERGE_REQ_MULT).pow(state.conv));
}

/**
 * Axioms are derived from the lifetime Echo threshold, never from overshoot.
 * Convergence deliberately has a stronger p*q than the lower layers to carry
 * the player through the long Axiom ladder, while its 1e6 threshold jumps and
 * relay run floor still bound its cadence. The Law multiplier is finite and
 * paid for by cost curves that outgrow it.
 */
export function convergenceGain(state) {
  const ratio = convergenceReq(state).div(C.CONVERGE_REQ_ECHO_BASE);
  return ratio
    .pow(C.CONVERGE_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .floor();
}

export function canConverge(state) {
  return state.echoTotal.gte(convergenceReq(state));
}

// ---- unbinding (fifth reset layer) ----------------------------------------

export function unbindingReq(state) {
  return D(C.UNBIND_REQ_AXIOM_BASE).mul(D(C.UNBIND_REQ_MULT).pow(state.unbind));
}

export function unbindingGain(state) {
  const ratio = unbindingReq(state).div(C.UNBIND_REQ_AXIOM_BASE);
  return ratio
    .pow(C.UNBIND_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .floor();
}

export function canUnbind(state) {
  return state.axiomTotal.gte(unbindingReq(state));
}

// ---- realization (sixth reset layer) ---------------------------------------

export function realizationReq(state) {
  return D(C.REALIZE_REQ_ESSENCE_BASE).mul(D(C.REALIZE_REQ_MULT).pow(state.realize));
}

/**
 * Novae are derived from the requirement threshold, never from overshoot, like
 * every other layer. With (1/6) * 6 = 1 the Nova multiplier grows exactly as
 * fast as the next requirement, so the layer scales forever without a runaway.
 */
export function realizationGain(state) {
  const ratio = realizationReq(state).div(C.REALIZE_REQ_ESSENCE_BASE);
  return ratio
    .pow(C.REALIZE_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(vowMods(state).nova)
    .floor();
}

export function canRealize(state) {
  return state.essenceTotal.gte(realizationReq(state));
}

// ---- confluence (seventh reset layer) -------------------------------------

export function confluenceReq(state) {
  return D(C.CONFLUENCE_REQ_NOVA_BASE).mul(D(C.CONFLUENCE_REQ_MULT).pow(state.confluence));
}

/**
 * Aeons are derived from the lifetime Nova threshold, never from overshoot.
 * Law and Vow Recurrence bonuses apply just as they do to the lower layers;
 * the threshold-derived base keeps the overshoot feedback loop removed.
 */
export function confluenceGain(state) {
  const ratio = confluenceReq(state).div(C.CONFLUENCE_REQ_NOVA_BASE);
  return ratio
    .pow(C.CONFLUENCE_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(accordMods(state).aeon)
    .floor();
}

export function canConfluence(state) {
  return state.novaTotal.gte(confluenceReq(state));
}

// ---- apotheosis (eighth reset layer) --------------------------------------

export function apotheosisReq(state) {
  return D(C.APOTHEOSIS_REQ_AEON_BASE).mul(D(C.APOTHEOSIS_REQ_MULT).pow(state.apotheosis));
}

/**
 * Luminaries are derived from the lifetime Aeon threshold, never from
 * overshoot, exactly like every other layer. With (1/9) * 9 = 1 the Luminary
 * multiplier grows exactly as fast as the next requirement, so the deepest
 * layer scales forever without a runaway or a stall.
 */
export function apotheosisGain(state) {
  const ratio = apotheosisReq(state).div(C.APOTHEOSIS_REQ_AEON_BASE);
  return ratio
    .pow(C.APOTHEOSIS_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(decreeMods(state).luminary)
    .floor();
}

export function canApotheosis(state) {
  return state.aeonTotal.gte(apotheosisReq(state));
}

// ---- zenith (ninth reset layer) -------------------------------------------

export function zenithReq(state) {
  return D(C.ZENITH_REQ_LUMINARY_BASE).mul(D(C.ZENITH_REQ_MULT).pow(state.zenith));
}

/**
 * Zeniths are based only on the current threshold. Overshoot is never fed back
 * into the reward, and the 1/10 gain exponent matches the tenth-power lifetime
 * multiplier. This keeps the deepest layer an infinite long-term goal instead
 * of a runaway reset loop.
 */
export function zenithGain(state) {
  const ratio = zenithReq(state).div(C.ZENITH_REQ_LUMINARY_BASE);
  return ratio
    .pow(C.ZENITH_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(doctrineMods(state).zenith)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .floor();
}

export function canZenith(state) {
  return state.luminaryTotal.gte(zenithReq(state));
}

// ---- eternity (tenth reset layer) -------------------------------------------

export function eternityReq(state) {
  return D(C.ETERNITY_REQ_ZENITH_BASE).mul(D(C.ETERNITY_REQ_MULT).pow(state.eternity));
}

/**
 * Eternities are based only on the current threshold. Overshoot is never fed
 * back into the reward, and the 1/11 gain exponent matches the eleventh-power
 * lifetime multiplier, preserving the (1/11) * 11 = 1 invariant shared by every
 * threshold-derived layer. This keeps the deepest layer an infinite long-term
 * goal instead of a runaway reset loop.
 */
export function eternityGain(state) {
  const ratio = eternityReq(state).div(C.ETERNITY_REQ_ZENITH_BASE);
  return ratio
    .pow(C.ETERNITY_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(tenetMods(state).eternity)
    .floor();
}

export function canEternity(state) {
  return state.zenithTotal.gte(eternityReq(state));
}

// ---- infinitude (eleventh reset layer) -------------------------------------

export function infinitudeReq(state) {
  return D(C.INFINITUDE_REQ_ETERNITY_BASE).mul(D(C.INFINITUDE_REQ_MULT).pow(state.infinitude));
}

/**
 * Infinitudes are based only on the current threshold. Overshoot is never fed
 * back into the reward, and the 1/12 gain exponent matches the twelfth-power
 * lifetime multiplier, preserving the (1/12) * 12 = 1 invariant shared by every
 * threshold-derived layer. This keeps the deepest layer an infinite long-term
 * goal instead of a runaway reset loop.
 */
export function infinitudeGain(state) {
  const ratio = infinitudeReq(state).div(C.INFINITUDE_REQ_ETERNITY_BASE);
  return ratio
    .pow(C.INFINITUDE_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(sigilMods(state).infinitude)
    .floor();
}

export function canInfinitude(state) {
  return state.eternityTotal.gte(infinitudeReq(state));
}

// ---- state lifecycle ------------------------------------------------------

export function createState(now = Date.now()) {
  const stamp = Number.isFinite(now) && now >= 0 ? Math.floor(now) : Date.now();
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
    axiomTotal: D(0),
    essence: D(0),
    essenceTotal: D(0),
    novae: D(0),
    novaTotal: D(0),
    aeons: D(0),
    aeonTotal: D(0),
    luminaries: D(0),
    luminaryTotal: D(0),
    zeniths: D(0),
    zenithTotal: D(0),
    eternities: D(0),
    eternityTotal: D(0),
    infinitudes: D(0),
    infinitudeTotal: D(0),
    paragons: D(0),
    paragonTotal: D(0),
    apexes: D(0),
    apexTotal: D(0),
    ultimates: D(0),
    ultimaTotal: D(0),
    pinnacles: D(0),
    pinnacleTotal: D(0),
    summits: D(0),
    summitTotal: D(0),
    horizons: D(0),
    horizonTotal: D(0),
    eschatons: D(0),
    eschatonTotal: D(0),
    firmaments: D(0),
    firmamentTotal: D(0),
    asc: 0,
    sing: 0,
    trans: 0,
    conv: 0,
    unbind: 0,
    realize: 0,
    confluence: 0,
    apotheosis: 0,
    zenith: 0,
    eternity: 0,
    infinitude: 0,
    paragon: 0,
    apex: 0,
    ultima: 0,
    pinnacle: 0,
    summit: 0,
    horizon: 0,
    eschaton: 0,
    firmament: 0,
    resGens: new Array(C.RES_COUNT).fill(0),
    resUpg: new Array(C.RES_UPGRADES.length).fill(0),
    conduits: new Array(C.GEN_COUNT).fill(0),
    attunements: new Array(C.ATTUNEMENTS.length).fill(0),
    laws: new Array(C.AETHER_LAWS.length).fill(0),
    vows: new Array(C.VOWS.length).fill(0),
    edicts: new Array(C.AEON_EDICTS.length).fill(0),
    accords: new Array(C.LUMINARY_ACCORDS.length).fill(0),
    decrees: new Array(C.ZENITH_DECREES.length).fill(0),
    doctrines: new Array(C.ETERNITY_DOCTRINES.length).fill(0),
    tenets: new Array(C.INFINITUDE_TENETS.length).fill(0),
    sigils: new Array(C.PARAGON_SIGILS.length).fill(0),
    seals: new Array(C.APEX_SEALS.length).fill(0),
    mandates: new Array(C.ULTIMA_MANDATES.length).fill(0),
    crests: new Array(C.PINNACLE_CRESTS.length).fill(0),
    crowns: new Array(C.SUMMIT_CROWNS.length).fill(0),
    mirrors: new Array(C.HORIZON_MIRRORS.length).fill(0),
    verdicts: new Array(C.ESCHATON_VERDICTS.length).fill(0),
    firmamentEdicts: new Array(C.FIRMAMENT_EDICTS.length).fill(0),
    relays: new Array(C.RELAYS.length).fill(0),
    condenses: 0,
    surgeEnd: 0,
    surgeReadyAt: 0,
    runSeconds: 0,
    last: stamp,
    started: stamp,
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
  addCounter(state, "asc");
  resetRun(state);
  return { ok: true, gain };
}

export function singularity(state) {
  if (!canSingularity(state)) return { ok: false, reason: "requirement" };
  const gain = singularityGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.cores = state.cores.add(gain);
  addCounter(state, "sing");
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
  addCounter(state, "trans");
  // This reset wipes the layers below it: the run, Stardust, Ascension, Cores
  // and Singularity. Echoes, Resonance and Harmony Upgrades are permanent.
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
  state.axiomTotal = state.axiomTotal.add(gain);
  addCounter(state, "conv");
  // Convergence wipes the run, Stardust, Cores and the whole Echo balance, and
  // replaces them with permanent Axioms. The Transcendence counter is *kept*:
  // it is the record of how far up the ladder the player has climbed, and the
  // layer is tuned so that each Convergence is paid for by a few more ladder
  // levels. Conduits, Attunements, Laws, Relays, Resonance and Harmony persist.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  return { ok: true, gain };
}

export function unbind(state) {
  if (!canUnbind(state)) return { ok: false, reason: "requirement" };
  const gain = unbindingGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.essence = state.essence.add(gain);
  state.essenceTotal = state.essenceTotal.add(gain);
  addCounter(state, "unbind");

  // Unbinding restarts every reset ladder below Essence. Permanent investment
  // tracks survive: Resonance/Harmony, Conduits, Attunements, Aether Laws and
  // Relays. Lifetime Axioms are cycle-local so a new Unbinding must rebuild the
  // Convergence ladder rather than reusing the previous threshold forever.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  return { ok: true, gain };
}

export function realize(state) {
  if (!canRealize(state)) return { ok: false, reason: "requirement" };
  const gain = realizationGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.novae = state.novae.add(gain);
  state.novaTotal = state.novaTotal.add(gain);
  addCounter(state, "realize");

  // Realization restarts every ladder below it, including the Essence cycle:
  // lifetime Essence is cycle-local so a new Realization must rebuild Unbinding
  // rather than reusing the previous threshold forever. Permanent investment
  // tracks survive: Resonance/Harmony, Conduits, Attunements, Aether Laws,
  // Vows and Relays. Realization itself never wipes banked Novae, and the
  // Realization Relay is paid from them; Confluence above it is what restarts
  // the Nova cycle.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  return { ok: true, gain };
}

export function confluence(state) {
  if (!canConfluence(state)) return { ok: false, reason: "requirement" };
  const gain = confluenceGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.aeons = state.aeons.add(gain);
  state.aeonTotal = state.aeonTotal.add(gain);
  addCounter(state, "confluence");

  // Confluence is above every existing ladder. It wipes the run, all reset
  // currencies and counters, and the entire Nova/Essence cycle. Permanent
  // investment tracks survive, as do banked and lifetime Aeons: there is no
  // layer above them, and the Confluence Relay is paid from banked Aeons.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  return { ok: true, gain };
}

export function apotheosis(state) {
  if (!canApotheosis(state)) return { ok: false, reason: "requirement" };
  const gain = apotheosisGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.luminaries = state.luminaries.add(gain);
  state.luminaryTotal = state.luminaryTotal.add(gain);
  addCounter(state, "apotheosis");

  // Apotheosis is above every existing ladder. It wipes the run, all reset
  // currencies and counters, and the entire Aeon cycle. Permanent investment
  // tracks survive, as do banked and lifetime Luminaries: there is no layer
  // above them, and the Apotheosis Relay is paid from banked Luminaries.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  return { ok: true, gain };
}

export function zenith(state) {
  if (!canZenith(state)) return { ok: false, reason: "requirement" };
  const gain = zenithGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.zeniths = state.zeniths.add(gain);
  state.zenithTotal = state.zenithTotal.add(gain);
  addCounter(state, "zenith");

  // Zenith restarts the complete Luminary-and-below cycle. The Zenith balance,
  // its lifetime total, Decrees, and every older permanent investment survive;
  // banked Zeniths can therefore buy the new shop immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  return { ok: true, gain };
}

export function eternity(state) {
  if (!canEternity(state)) return { ok: false, reason: "requirement" };
  const gain = eternityGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.eternities = state.eternities.add(gain);
  state.eternityTotal = state.eternityTotal.add(gain);
  addCounter(state, "eternity");

  // Eternity restarts the complete Zenith-and-below cycle. The Eternity
  // balance, its lifetime total, Doctrines, and every older permanent
  // investment survive; banked Eternities can therefore buy the new shop and
  // the Eternity Relay immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  return { ok: true, gain };
}

export function infinitude(state) {
  if (!canInfinitude(state)) return { ok: false, reason: "requirement" };
  const gain = infinitudeGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.infinitudes = state.infinitudes.add(gain);
  state.infinitudeTotal = state.infinitudeTotal.add(gain);
  addCounter(state, "infinitude");

  // Infinitude restarts the complete Eternity-and-below cycle. The Infinitude
  // balance, its lifetime total, Tenets, and every older permanent investment
  // survive; banked Infinitudes can therefore buy the new shop and the
  // Infinitude Relay immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  return { ok: true, gain };
}

// ---- paragon (twelfth reset layer) ----------------------------------------

export function paragonReq(state) {
  return D(C.PARAGON_REQ_INFINITUDE_BASE).mul(D(C.PARAGON_REQ_MULT).pow(state.paragon));
}

/**
 * Paragons are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/13 exponent matches the thirteenth-power
 * lifetime multiplier.
 */
export function paragonGain(state) {
  const ratio = paragonReq(state).div(C.PARAGON_REQ_INFINITUDE_BASE);
  return ratio
    .pow(C.PARAGON_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(sealMods(state).paragon)
    .floor();
}

/** Requirement is the lifetime Infinitude record of the current cycle. */
export function canParagon(state) {
  return state.infinitudeTotal.gte(paragonReq(state));
}

export function paragon(state) {
  if (!canParagon(state)) return { ok: false, reason: "requirement" };
  const gain = paragonGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.paragons = state.paragons.add(gain);
  state.paragonTotal = state.paragonTotal.add(gain);
  addCounter(state, "paragon");

  // Paragon restarts the complete Infinitude-and-below cycle. The Paragon
  // balance, its lifetime total, Sigils, and every older permanent investment
  // survive; banked Paragons can buy the Sigil shop and the Paragon Relay
  // immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  return { ok: true, gain };
}

// ---- apex (thirteenth reset layer) -----------------------------------------

export function apexReq(state) {
  return D(C.APEX_REQ_PARAGON_BASE).mul(D(C.APEX_REQ_MULT).pow(state.apex));
}

/**
 * Apexes are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/14 exponent matches the fourteenth-power
 * lifetime multiplier. The Mandate of the Apex track feeds this reward
 * directly; the Seal of Supremacy track only feeds the Paragon reward beneath
 * it, through the Paragon requirement this reset is gated on.
 */
export function apexGain(state) {
  const ratio = apexReq(state).div(C.APEX_REQ_PARAGON_BASE);
  return ratio
    .pow(C.APEX_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(mandateMods(state).apex)
    .floor();
}

/** Requirement is the lifetime Paragon record of the current cycle. */
export function canApex(state) {
  return state.paragonTotal.gte(apexReq(state));
}

export function apex(state) {
  if (!canApex(state)) return { ok: false, reason: "requirement" };
  const gain = apexGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.apexes = state.apexes.add(gain);
  state.apexTotal = state.apexTotal.add(gain);
  addCounter(state, "apex");

  // Apex restarts the complete Paragon-and-below cycle. The Apex balance, its
  // lifetime total, Seals, and every older permanent investment survive;
  // banked Apexes can buy the Seal shop and the Apex Relay immediately after
  // the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  return { ok: true, gain };
}

// ---- ultima (fourteenth reset layer) ----------------------------------------

export function ultimaReq(state) {
  return D(C.ULTIMA_REQ_APEX_BASE).mul(D(C.ULTIMA_REQ_MULT).pow(state.ultima));
}

/**
 * Ultimates are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/15 exponent matches the fifteenth-power
 * lifetime multiplier. The Mandate of the Apex track feeds this reward (and
 * the Apex reward beneath it) directly.
 */
export function ultimaGain(state) {
  const ratio = ultimaReq(state).div(C.ULTIMA_REQ_APEX_BASE);
  return ratio
    .pow(C.ULTIMA_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(crestMods(state).ultima)
    .floor();
}

/** Requirement is the lifetime Apex record of the current cycle. */
export function canUltima(state) {
  return state.apexTotal.gte(ultimaReq(state));
}

export function ultima(state) {
  if (!canUltima(state)) return { ok: false, reason: "requirement" };
  const gain = ultimaGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.ultimates = state.ultimates.add(gain);
  state.ultimaTotal = state.ultimaTotal.add(gain);
  addCounter(state, "ultima");

  // Ultima restarts the complete Apex-and-below cycle. The Ultima balance, its
  // lifetime total, Mandates, and every older permanent investment survive;
  // banked Ultimates can buy the Mandate shop and the Ultima Relay immediately
  // after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.apexes = D(0);
  state.apexTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  return { ok: true, gain };
}

// ---- pinnacle (fifteenth reset layer) ---------------------------------------

export function pinnacleReq(state) {
  return D(C.PINNACLE_REQ_ULTIMA_BASE).mul(D(C.PINNACLE_REQ_MULT).pow(state.pinnacle));
}

/**
 * Pinnacles are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/16 exponent matches the sixteenth-power
 * lifetime multiplier. Crest of Ascendancy feeds the Ultima reward this reset
 * is gated on (and, through it, the Pinnacle requirement).
 */
export function pinnacleGain(state) {
  const ratio = pinnacleReq(state).div(C.PINNACLE_REQ_ULTIMA_BASE);
  return ratio
    .pow(C.PINNACLE_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(crownMods(state).pinnacle)
    .floor();
}

/** Requirement is the lifetime Ultima record of the current cycle. */
export function canPinnacle(state) {
  return state.ultimaTotal.gte(pinnacleReq(state));
}

export function pinnacle(state) {
  if (!canPinnacle(state)) return { ok: false, reason: "requirement" };
  const gain = pinnacleGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.pinnacles = state.pinnacles.add(gain);
  state.pinnacleTotal = state.pinnacleTotal.add(gain);
  addCounter(state, "pinnacle");

  // Pinnacle restarts the complete Ultima-and-below cycle. The Pinnacle
  // balance, its lifetime total, Crests, and every older permanent investment
  // survive; banked Pinnacles can buy the Crest shop and the Pinnacle Relay
  // immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.apexes = D(0);
  state.apexTotal = D(0);
  state.ultimates = D(0);
  state.ultimaTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  state.ultima = 0;
  return { ok: true, gain };
}

// ---- summit (sixteenth reset layer) ----------------------------------------

export function summitReq(state) {
  return D(C.SUMMIT_REQ_PINNACLE_BASE).mul(D(C.SUMMIT_REQ_MULT).pow(state.summit));
}

/**
 * Summits are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/17 exponent matches the seventeenth-power
 * lifetime multiplier. Crown of the Pinnacle feeds the Pinnacle reward this
 * reset is gated on (and, through it, the Summit requirement).
 */
export function summitGain(state) {
  const ratio = summitReq(state).div(C.SUMMIT_REQ_PINNACLE_BASE);
  return ratio
    .pow(C.SUMMIT_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(mirrorMods(state).summit)
    .floor();
}

/** Requirement is the lifetime Pinnacle record of the current cycle. */
export function canSummit(state) {
  return state.pinnacleTotal.gte(summitReq(state));
}

export function summit(state) {
  if (!canSummit(state)) return { ok: false, reason: "requirement" };
  const gain = summitGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.summits = state.summits.add(gain);
  state.summitTotal = state.summitTotal.add(gain);
  addCounter(state, "summit");

  // Summit restarts the complete Pinnacle-and-below cycle. The Summit balance,
  // its lifetime total, Crowns, and every older permanent investment survive;
  // banked Summits can buy the Crown shop and the Summit Relay immediately
  // after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.apexes = D(0);
  state.apexTotal = D(0);
  state.ultimates = D(0);
  state.ultimaTotal = D(0);
  state.pinnacles = D(0);
  state.pinnacleTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  state.ultima = 0;
  state.pinnacle = 0;
  return { ok: true, gain };
}

// ---- horizon (seventeenth reset layer) ----------------------------------------

export function horizonReq(state) {
  return D(C.HORIZON_REQ_SUMMIT_BASE).mul(D(C.HORIZON_REQ_MULT).pow(state.horizon));
}

/**
 * Horizons are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/18 exponent matches the eighteenth-power
 * lifetime multiplier, preserving the (1/18) * 18 = 1 invariant shared by every
 * threshold-derived layer. The Mirror of the Summit feeds the Summit reward
 * this reset is gated on (and, through it, the Horizon requirement).
 */
export function horizonGain(state) {
  const ratio = horizonReq(state).div(C.HORIZON_REQ_SUMMIT_BASE);
  return ratio
    .pow(C.HORIZON_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(verdictMods(state).horizon)
    .floor();
}

/** Requirement is the lifetime Summit record of the current cycle. */
export function canHorizon(state) {
  return state.summitTotal.gte(horizonReq(state));
}

export function horizon(state) {
  if (!canHorizon(state)) return { ok: false, reason: "requirement" };
  const gain = horizonGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.horizons = state.horizons.add(gain);
  state.horizonTotal = state.horizonTotal.add(gain);
  addCounter(state, "horizon");

  // Horizon restarts the complete Summit-and-below cycle. The Horizon balance,
  // its lifetime total, Mirrors, and every older permanent investment survive;
  // banked Horizons can buy the Mirror shop and the Horizon Relay immediately
  // after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.apexes = D(0);
  state.apexTotal = D(0);
  state.ultimates = D(0);
  state.ultimaTotal = D(0);
  state.pinnacles = D(0);
  state.pinnacleTotal = D(0);
  state.summits = D(0);
  state.summitTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  state.ultima = 0;
  state.pinnacle = 0;
  state.summit = 0;
  return { ok: true, gain };
}

// ---- eschaton (eighteenth reset layer) ---------------------------------------

export function eschatonReq(state) {
  return D(C.ESCHATON_REQ_HORIZON_BASE).mul(D(C.ESCHATON_REQ_MULT).pow(state.eschaton));
}

/**
 * Eschatons are threshold-derived, like every deep layer: overshoot never feeds
 * back into the reward, and the 1/19 exponent matches the nineteenth-power
 * lifetime multiplier, preserving the (1/19) * 19 = 1 invariant shared by every
 * threshold-derived layer. The Verdict of the Horizon feeds the Horizon reward
 * this reset is gated on (and, through it, the Eschaton requirement).
 */
export function eschatonGain(state) {
  const ratio = eschatonReq(state).div(C.ESCHATON_REQ_HORIZON_BASE);
  return ratio
    .pow(C.ESCHATON_GAIN_EXP)
    .mul(lawMods(state).prestige)
    .mul(vowMods(state).prestige)
    .mul(accordMods(state).prestige)
    .mul(decreeMods(state).prestige)
    .mul(doctrineMods(state).prestige)
    .mul(tenetMods(state).prestige)
    .mul(sigilMods(state).prestige)
    .mul(sealMods(state).prestige)
    .mul(mandateMods(state).prestige)
    .mul(crestMods(state).prestige)
    .mul(crownMods(state).prestige)
    .mul(mirrorMods(state).prestige)
    .mul(verdictMods(state).prestige)
    .mul(firmamentEdictMods(state).prestige)
    .mul(firmamentEdictMods(state).eschaton)
    .floor();
}

/** Requirement is the lifetime Horizon record of the current cycle. */
export function canEschaton(state) {
  return state.horizonTotal.gte(eschatonReq(state));
}

export function eschaton(state) {
  if (!canEschaton(state)) return { ok: false, reason: "requirement" };
  const gain = eschatonGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.eschatons = state.eschatons.add(gain);
  state.eschatonTotal = state.eschatonTotal.add(gain);
  addCounter(state, "eschaton");

  // Eschaton restarts the complete Horizon-and-below cycle. The Eschaton
  // balance, its lifetime total, Verdicts, and every older permanent investment
  // survive; banked Eschatons can buy the Verdict shop and the Eschaton Relay
  // immediately after the reset.
  resetRun(state);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.essence = D(0);
  state.essenceTotal = D(0);
  state.novae = D(0);
  state.novaTotal = D(0);
  state.aeons = D(0);
  state.aeonTotal = D(0);
  state.luminaries = D(0);
  state.luminaryTotal = D(0);
  state.zeniths = D(0);
  state.zenithTotal = D(0);
  state.eternities = D(0);
  state.eternityTotal = D(0);
  state.infinitudes = D(0);
  state.infinitudeTotal = D(0);
  state.paragons = D(0);
  state.paragonTotal = D(0);
  state.apexes = D(0);
  state.apexTotal = D(0);
  state.ultimates = D(0);
  state.ultimaTotal = D(0);
  state.pinnacles = D(0);
  state.pinnacleTotal = D(0);
  state.summits = D(0);
  state.summitTotal = D(0);
  state.horizons = D(0);
  state.horizonTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  state.conv = 0;
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  state.ultima = 0;
  state.pinnacle = 0;
  state.summit = 0;
  state.horizon = 0;
  return { ok: true, gain };
}

// ---- firmament (nineteenth reset layer) -----------------------------------
export function firmamentReq(state) {
  return D(C.FIRMAMENT_REQ_ESCHATON_BASE).mul(D(C.FIRMAMENT_REQ_MULT).pow(state.firmament));
}

// Compute the gain before resetting, but include only upgrades purchased with
// currencies that survive a Firmament. This prevents a reset from changing its
// own reward. Recurrence lifts all reset layers; the dedicated End track lifts
// only the source layer above Eschaton.
export function firmamentGain(state) {
  const mods = firmamentEdictMods(state);
  let recurrence = D(1);
  for (const layerMods of [
    lawMods, vowMods, accordMods, decreeMods, doctrineMods, tenetMods,
    sigilMods, sealMods, mandateMods, crestMods, crownMods, mirrorMods,
    verdictMods,
  ]) recurrence = recurrence.mul(layerMods(state).prestige);
  return firmamentReq(state).div(C.FIRMAMENT_REQ_ESCHATON_BASE)
    .pow(C.FIRMAMENT_GAIN_EXP)
    .mul(recurrence)
    .mul(mods.prestige)
    .floor();
}

export function canFirmament(state) {
  return state.eschatonTotal.gte(firmamentReq(state));
}

export function firmament(state) {
  if (!canFirmament(state)) return { ok: false, reason: "requirement" };
  const gain = firmamentGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  state.firmaments = state.firmaments.add(gain);
  state.firmamentTotal = state.firmamentTotal.add(gain);
  addCounter(state, "firmament");
  resetRun(state);
  // Preserve all permanent shop tracks, Relays, Resonance, and Firmaments.
  // Reset every lower balance, cycle-local record, and ladder counter.
  for (const field of [
    "stardust", "cores", "echoes", "echoTotal", "axioms", "axiomTotal",
    "essence", "essenceTotal", "novae", "novaTotal", "aeons", "aeonTotal",
    "luminaries", "luminaryTotal", "zeniths", "zenithTotal", "eternities",
    "eternityTotal", "infinitudes", "infinitudeTotal", "paragons",
    "paragonTotal", "apexes", "apexTotal", "ultimates", "ultimaTotal",
    "pinnacles", "pinnacleTotal", "summits", "summitTotal", "horizons",
    "horizonTotal", "eschatons", "eschatonTotal",
  ]) state[field] = D(0);
  for (const field of [
    "asc", "sing", "trans", "conv", "unbind", "realize", "confluence",
    "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex",
    "ultima", "pinnacle", "summit", "horizon", "eschaton",
  ]) state[field] = 0;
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
  assertGenerator(i);
  if (!Number.isInteger(k) || k <= 0 || k > MAX_GEN_COUNT - state.gens[i]) {
    return { ok: false, reason: "amount" };
  }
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
  assertGenerator(i);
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
  // Do not let a maxed/tampered run counter wrap past MAX_SAFE_INTEGER. A
  // rounded exponent would make later condenses cheaper than the previous one.
  state.condenses = safeCounter(state.condenses);
  if (state.condenses >= MAX_SAFE_INT) {
    return { ok: false, reason: "limit" };
  }
  const cost = condenseCost(state);
  if (state.flux.lt(cost)) return { ok: false, reason: "flux" };
  charge(state, "flux", cost);
  addCounter(state, "condenses");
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
  addCounter(state, "clicks");
  return gain;
}

export function surge(state, now = Date.now()) {
  if (!Number.isFinite(now) || now < 0) return { ok: false, reason: "time" };
  state.surgeReadyAt = safeDuration(state.surgeReadyAt);
  if (now < state.surgeReadyAt) return { ok: false, reason: "cooldown" };
  const end = Math.min(MAX_SAFE_INT, now + C.SURGE_SECONDS * 1000);
  state.surgeEnd = end;
  state.surgeReadyAt = Math.min(MAX_SAFE_INT, end + C.SURGE_COOLDOWN * 1000);
  return { ok: true };
}

// ---- resonance / conduit / attunement / relay purchases -------------------

export function buyResGen(state, i, k = 1) {
  assertResonator(i);
  if (!Number.isInteger(k) || k <= 0 || k > MAX_GEN_COUNT - state.resGens[i]) {
    return { ok: false, reason: "amount" };
  }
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
  // resUpgCost performs the integer/range assertion.
  const cost = resUpgCost(state, i);
  if (state.resonance.lt(cost)) return { ok: false, reason: "resonance" };
  charge(state, "resonance", cost);
  state.resUpg[i] += 1;
  return { ok: true, cost };
}

export function buyConduit(state, i, k = 1) {
  assertConduit(i);
  if (!Number.isInteger(k) || k <= 0 || k > MAX_GEN_COUNT - state.conduits[i]) {
    return { ok: false, reason: "amount" };
  }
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

export function buyLaw(state, i) {
  assertLaw(i);
  const cost = lawCost(state, i);
  if (state.aether.lt(cost.aether) || state.axioms.lt(cost.axioms)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "axioms", cost.axioms);
  state.laws[i] += 1;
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
  const pending = canFirmament(state)
    ? "firmament"
    : canEschaton(state)
    ? "eschaton"
    : canHorizon(state)
    ? "horizon"
    : canSummit(state)
    ? "summit"
    : canPinnacle(state)
    ? "pinnacle"
    : canUltima(state)
    ? "ultima"
    : canApex(state)
    ? "apex"
    : canParagon(state)
    ? "paragon"
    : canInfinitude(state)
    ? "infinitude"
    : canEternity(state)
    ? "eternity"
    : canZenith(state)
    ? "zenith"
    : canApotheosis(state)
      ? "apotheosis"
      : canConfluence(state)
      ? "confluence"
      : canRealize(state)
        ? "realize"
        : canUnbind(state)
          ? "unbind"
          : canConverge(state)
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
    if (pending === "firmament") firmament(state);
    else if (pending === "eschaton") eschaton(state);
    else if (pending === "horizon") horizon(state);
    else if (pending === "summit") summit(state);
    else if (pending === "pinnacle") pinnacle(state);
    else if (pending === "ultima") ultima(state);
    else if (pending === "apex") apex(state);
    else if (pending === "paragon") paragon(state);
    else if (pending === "infinitude") infinitude(state);
    else if (pending === "eternity") eternity(state);
    else if (pending === "zenith") zenith(state);
    else if (pending === "apotheosis") apotheosis(state);
    else if (pending === "confluence") confluence(state);
    else if (pending === "realize") realize(state);
    else if (pending === "unbind") unbind(state);
    else if (pending === "converge") converge(state);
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
      if (!state.gens[i]) continue;
      if (state.aether.lt(conduitUnitCost(state, i))) continue;
      const v = conduitValue(state, i);
      if (v.gt(bestValue)) {
        bestValue = v;
        best = i;
      }
    }
    if (best >= 0) {
      // A small bounded drip prevents this relay from draining the run before
      // the Generator Relay can buy the now-more-expensive matching units.
      if (buyConduit(state, best, C.CONDUIT_RELAY_LEVELS).ok ||
          buyConduit(state, best, 1).ok) actions++;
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
      if (!state.gens[i]) continue;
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
      // Marginal value, so a purchase that crosses a count milestone is
      // ranked at what it is actually worth.
      const ratio = genMarginalAether(state, i).div(cost);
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
  const play = safeDuration(state.playSeconds);
  const run = safeDuration(state.runSeconds);
  state.playSeconds = Math.min(MAX_SAFE_INT, play + capped);
  state.runSeconds = Math.min(MAX_SAFE_INT, run + capped);
  return { aether: a, flux: f, resonance: res };
}

/**
 * Advance the game by `dt` seconds of real time with the automation pass
 * interleaved, exactly like live play.
 *
 * Short frames (the normal 100 ms game loop) are a single tick plus one
 * automation pass. A long frame — a backgrounded tab, a sleeping laptop, a
 * resumed debugger — is replayed in OFFLINE_STEP_SECONDS chunks with
 * `runAutomation` between them, so a single catch-up frame cannot hand the
 * player hours of production that no purchase or reset was allowed to spend.
 * Without the chunking, idle play silently stopped acting for the length of the
 * stall and then dumped the whole interval at once.
 */
export function advance(state, dt, now = Date.now()) {
  if (!(dt > 0) || !Number.isFinite(dt)) {
    return { aether: D(0), flux: D(0), resonance: D(0), seconds: 0 };
  }
  const capped = Math.min(dt, C.OFFLINE_CAP_SECONDS);
  const stamp = Number.isFinite(now) && now >= 0 ? now : Date.now();
  if (capped <= C.OFFLINE_STEP_SECONDS) {
    const gained = tick(state, capped, stamp);
    runAutomation(state, stamp);
    return { aether: gained.aether, flux: gained.flux, resonance: gained.resonance, seconds: capped };
  }
  const start = stamp - capped * 1000;
  let left = capped;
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
  return { aether, flux, resonance, seconds: capped };
}

/**
 * Apply offline progress based on the stored timestamp.
 *
 * Away time is replayed through `advance`, so it is simulated in
 * OFFLINE_STEP_SECONDS chunks with the automation pass run between them.
 * Before this, a player with relays installed earned production while away but
 * no purchases or resets, so automation silently stopped the moment the tab
 * closed.
 */
export function applyOffline(state, now = Date.now()) {
  if (!Number.isFinite(now) || now < 0) {
    return { aether: D(0), flux: D(0), resonance: D(0), seconds: 0 };
  }
  // A backwards wall-clock change must not move the saved timestamp backwards.
  // Otherwise a player could roll the clock back and then forwards again to
  // farm the same offline interval repeatedly. Keep the last valid timestamp.
  if (now < state.last) {
    return { aether: D(0), flux: D(0), resonance: D(0), seconds: 0 };
  }
  const dt = Math.min((now - state.last) / 1000, C.OFFLINE_CAP_SECONDS);
  if (!(dt > 0)) {
    state.last = now;
    return { aether: D(0), flux: D(0), resonance: D(0), seconds: 0 };
  }
  const gained = advance(state, dt, now);
  state.last = now;
  return { aether: gained.aether, flux: gained.flux, resonance: gained.resonance, seconds: dt };
}
