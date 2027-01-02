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

/**
 * Bounded memoisation for repeated Decimal powers. The production and
 * automation hot paths evaluate the same 1.15^n depth and conduit stacks for
 * every tier on every frame; caching the immutable results by their integer
 * inputs keeps a 30-tier tick free of hundreds of redundant `pow` calls.
 */
function cachedPow(cache, limit, key, base, exponent) {
  let value = cache.get(key);
  if (value === undefined) {
    if (cache.size >= limit) cache.clear();
    value = D(base).pow(exponent);
    cache.set(key, value);
  }
  return value;
}

const GEN_DEPTH_POW = new Map();
/** Per-state shop multiplier snapshots (see `shopMods`). */
const SHOP_MOD_CACHE = new WeakMap();
const CONDUIT_STACK_CACHE = new Map();
const GENERATOR_STACK_CACHE = new Map();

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

/**
 * Harmonic Order: the sum over tiers of `Capacitor level × (1 + that tier's
 * count-milestone steps)`. This is the shared field that Resonance Harmonics
 * turn into a global Aether multiplier.
 */
export function harmonicOrder(state) {
  if (!harmonicsUnlocked(state)) return 0;
  const step = milestoneStep(state);
  const first = milestoneFirst(state);
  let order = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const level = safeCounter(state.capacitors[i]);
    if (level === 0) continue;
    order += level * (1 + genMilestoneSteps(state.gens[i], step, first));
  }
  return order;
}

/** Total installed Resonance Harmonic levels across the three tracks. */
export function harmonicLevels(state) {
  const levels = state.harmonics;
  if (!Array.isArray(levels)) return 0;
  let total = 0;
  for (let i = 0; i < C.HARMONICS.length; i++) total += safeCounter(levels[i]);
  return total;
}

/** Global Aether multiplier from the shared Capacitor field. */
export function harmonicMult(state) {
  const order = harmonicOrder(state);
  const levels = harmonicLevels(state);
  if (order === 0 || levels === 0) return D(1);
  return D(1).add(D(C.HARMONIC_POWER * order * levels));
}

/**
 * The per-level Upgrade multiplier right now. The Aetheric Lattice sharpens it
 * from C.UPG_POWER towards C.UPG_POWER + step x cap, which stays strictly below
 * C.UPG_COST_MULT so an Upgrade level always costs more than it multiplies.
 */
export function upgradePower(state) {
  const woven = Math.min(weavesOf(state), C.LATTICE_UPGRADE_CAP);
  return D(C.UPG_POWER).add(D(C.LATTICE_UPGRADE_STEP).mul(woven));
}

/**
 * Deep-stack surcharge on future units. The first GEN_STACK_FREE_MULT of a
 * tier's stack keeps the quick early-game acceleration. Above that threshold,
 * output and future unit price rise together, capping marginal unit value. This
 * fixes permanent one-tier dominance without the early-game stall caused by
 * pricing every upgrade into every unit from level one (AUDIT finding 36).
 */
export function genStackCostMult(state, i) {
  assertGenerator(i);
  const upg = safeCounter(state.upg[i]);
  const con = safeCounter(state.conduits[i]);
  // Deliberately built from the *base* Upgrade step, not from the woven one: the
  // Aetheric Lattice is a global rule, so it sharpens a tier's output without
  // also inflating the price of the units the player has not bought yet.
  const stack = cachedPow(GENERATOR_STACK_CACHE, 2048, `b|${upg}|${con}`,
    C.UPG_POWER, upg)
    .mul(cachedPow(CONDUIT_STACK_CACHE, 1024, `${C.CONDUITS[i].power}|${con}`,
      C.CONDUITS[i].power, con));
  return Decimal.max(D(1), stack.div(keystoneThreshold(state)));
}

/** Cached count-price depth `GEN_COST_MULT^n`, shared by every tier. */
function genDepthMult(n) {
  return cachedPow(GEN_DEPTH_POW, 2048, String(n), C.GEN_COST_MULT, n);
}

export function genUnitCost(state, i) {
  assertGenerator(i);
  const g = C.GENERATORS[i];
  return D(g.baseCost)
    .mul(genDepthMult(safeCounter(state.gens[i])))
    .mul(genStackCostMult(state, i));
}

// ---- generator count milestones -------------------------------------------

/**
 * Count thresholds passed by `count` units of one tier: 25, 50, 100, 200, ...
 * at step 2, tightened by Lattice Cadence towards 1.3248x.
 *
 * Output grows with these milestones only as a power law, while the unit price
 * grows exponentially in the count, so the cost curve always wins (see the
 * GEN_MILESTONE_* block in config.js). The result is clamped to
 * GEN_MILESTONE_MAX_STEPS so a tampered count cannot produce an unbounded step.
 */
export function genMilestoneSteps(
  count,
  step = C.GEN_MILESTONE_STEP,
  first = C.GEN_MILESTONE_FIRST
) {
  const n = Number(count);
  if (!Number.isFinite(n)) return 0;
  if (!(step > 1) || !Number.isFinite(step)) step = C.GEN_MILESTONE_STEP;
  // The Anchor lowers the ladder's origin. A tampered or fractional origin
  // falls back to the base first threshold rather than probing a ladder that
  // starts below one unit.
  let base = Number(first);
  if (!Number.isFinite(base) || base < 1) base = C.GEN_MILESTONE_FIRST;
  base = Math.max(1, Math.floor(base));
  if (n < base) return 0;
  const estimated =
    Math.floor(Math.log(n / base) / Math.log(step) + 1e-9) + 1;
  let steps = Math.max(0, Math.min(C.GEN_MILESTONE_MAX_STEPS, estimated));
  // Logarithms are only an estimate: at a fractional Cadence step an exact
  // threshold can land on either side of a floating-point boundary. Correct the
  // estimate against the actual geometric thresholds, with at most the defensive
  // cap iterations and no unbounded walk on a tampered input.
  while (steps < C.GEN_MILESTONE_MAX_STEPS &&
         n >= base * Math.pow(step, steps)) steps++;
  while (steps > 0 && n < base * Math.pow(step, steps - 1)) steps--;
  return steps;
}

/**
 * Cached milestone multipliers, keyed by `first|step|power|steps`. Decimals are
 * immutable, so one instance per triple can be shared by every tier and every
 * call site: this keeps the production hot path free of a `pow` per tier per
 * frame. The key includes the power, step and first threshold because the
 * Aetheric Lattice raises the power, Cadence compresses the spacing, and
 * Anchor lowers the origin permanently.
 */
const MILESTONE_MULT = new Map();
const MILESTONE_CACHE_LIMIT = 1024;

/**
 * Multiplier contributed by the milestones reached at `count` units, at
 * milestone power `power`, threshold ratio `step`, and first threshold `first`.
 */
export function genMilestoneMultFor(
  count,
  power = C.GEN_MILESTONE_POWER,
  step = C.GEN_MILESTONE_STEP,
  first = C.GEN_MILESTONE_FIRST
) {
  const steps = genMilestoneSteps(count, step, first);
  if (steps === 0) return Decimal.ONE;
  const key = `${first}|${step}|${power}|${steps}`;
  let mult = MILESTONE_MULT.get(key);
  if (!mult) {
    // A tampered save can ask for an unbounded number of distinct powers; the
    // cache is cleared rather than allowed to grow without bound.
    if (MILESTONE_MULT.size >= MILESTONE_CACHE_LIMIT) MILESTONE_MULT.clear();
    mult = D(power).pow(steps);
    MILESTONE_MULT.set(key, mult);
  }
  return mult;
}

/** Multiplier contributed by tier `i`'s current unit count. */
export function genMilestoneMult(state, i) {
  assertGenerator(i);
  return genMilestoneMultFor(
    state.gens[i], milestonePower(state), milestoneStep(state), milestoneFirst(state)
  );
}

/** Next count at which tier `i` gains another milestone (null once capped). */
export function genNextMilestone(state, i) {
  assertGenerator(i);
  const step = milestoneStep(state);
  const first = milestoneFirst(state);
  const steps = genMilestoneSteps(state.gens[i], step, first);
  if (steps >= C.GEN_MILESTONE_MAX_STEPS) return null;
  const next = Math.ceil(first * Math.pow(step, steps));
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
    .mul(upgradePower(state).pow(state.upg[i]))
    .mul(conduitAetherMult(state, i))
    .mul(genMilestoneMult(state, i))
    .mul(tetherMult(state, i))
    .mul(capacitorMult(state, i))
    .mul(convectionMult(state, i))
    .mul(spindleMult(state, i))
    .mul(weftMult(state, i))
    .mul(overdriveMult(state, i))
    .mul(tideMult(state, i));
}

/**
 * Flux per second produced by tier `i` on its own (upgrades do not lift flux).
 * Capacitance Rule 1: generator count milestones also lift Flux, so the Lattice's
 * weave/keystone/cadence/anchor/tether investments compound into the Flux stream
 * that funds Capacitor purchases. Tide levels lift both Aether and Flux, so a
 * dammed basin also fills its own successor faster.
 */
export function genFluxOutput(state, i) {
  assertGenerator(i);
  return D(C.GENERATORS[i].flux)
    .mul(state.gens[i])
    .mul(conduitFluxMult(state, i))
    .mul(genMilestoneMult(state, i))
    .mul(tideMult(state, i));
}

/**
 * Aether per second that one more unit of tier `i` would add right now. Uses
 * the milestone multiplier the *next* count would reach, so a purchase that
 * crosses a threshold is valued at its true marginal worth. It also includes
 * the induced next-tier Tether gain when that unit crosses a predecessor
 * milestone; purchases within one milestone interval add no phantom coupling.
 * The tier's Capacitor multiplier is included so a charged tier is ranked at
 * its true worth, matching `genAetherOutput`.
 */
export function genMarginalAether(state, i) {
  assertGenerator(i);
  const own = D(C.GENERATORS[i].aether)
    .mul(upgradePower(state).pow(state.upg[i]))
    .mul(conduitAetherMult(state, i))
    .mul(genMilestoneMultFor(
      state.gens[i] + 1, milestonePower(state), milestoneStep(state), milestoneFirst(state)
    ))
    .mul(tetherMult(state, i));
  // One more unit also inherits this tier's Capacitor multiplier, so the
  // marginal must include it: a charged tier is worth far more per unit than
  // an uncharged one, and ranking generators without it mis-routes both the
  // relays and the simulator's purchases.
  return own.mul(capacitorMult(state, i))
    .mul(convectionMult(state, i))
    .mul(spindleMult(state, i))
    .mul(weftMult(state, i))
    .mul(overdriveMult(state, i))
    .mul(tideMult(state, i))
    .add(tetherCrossMarginalAether(state, i))
    // The Constellation prices the *shape* of the ladder, so one more unit of a
    // tier can raise or dim the whole firmament. Applying the relative pattern
    // delta here keeps relays, the UI ranking and the simulator honest.
    .mul(constellationMarginal(state, i))
    // The Meridian prices the *peak* of the ladder: one more unit only pays
    // when it takes the crown from the current tier, so the same honesty rule
    // applies — a unit that crowns a deeper tier is worth more than its own
    // output, and a unit that leaves the crown where it is is neutral.
    .mul(meridianMarginal(state, i));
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
    .mul(genDepthMult(safeCounter(n)))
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
  const amp = safeCounter(state.amp);
  return {
    aether: D(C.AMP_AETHER_BASE).mul(D(C.AMP_AETHER_MULT).pow(amp)),
    flux: D(C.AMP_FLUX_BASE).mul(D(C.AMP_FLUX_MULT).pow(amp)),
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
  const level = safeCounter(state.conduits[i]);
  return cachedPow(CONDUIT_STACK_CACHE, 1024, `${C.CONDUITS[i].power}|${level}`,
    C.CONDUITS[i].power, level);
}

export function conduitFluxMult(state, i) {
  assertConduit(i);
  const level = safeCounter(state.conduits[i]);
  return cachedPow(CONDUIT_STACK_CACHE, 1024, `f|${C.CONDUITS[i].fluxPower}|${level}`,
    C.CONDUITS[i].fluxPower, level);
}

export function conduitUnitCost(state, i) {
  assertConduit(i);
  const c = C.CONDUITS[i];
  return D(c.baseCost).mul(D(C.CONDUIT_COST_MULT).pow(safeCounter(state.conduits[i])));
}

export function conduitBulkCost(state, i, k) {
  assertConduit(i);
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`conduit count ${k}`);
  const c = C.CONDUITS[i];
  const lvl = safeCounter(state.conduits[i]);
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
// Echoes are the Transcendence currency. Their *lifetime* total (echoTotal)
// drives the passive global multiplier, so spending banked Echoes can never
// weaken the player — the shop is pure upside, not a trap. Costs grow 8x per
// level while effects grow at most 2x per level, so the shop always stagnates.
//
// Every permanent shop below (Attunements, Aether Laws, Vows, Edicts, Accords,
// Decrees, Doctrines, Tenets, Sigils, Seals, Mandates, Crests, Crowns, Mirrors,
// Verdicts, Firmament Edicts) has exactly the same shape: a list of tracks, an
// optional Aether price, and one banked-currency price, both growing
// geometrically per level. That shape used to be written out seventeen times,
// which is how the price curves drifted apart between expansions. It is now one
// table plus one formula, so a new shop is a data row — and every shop is
// automatically atomic (both balances are checked before either is charged).

const SHOP_DEFS = [
  {
    id: "attunement", tracks: C.ATTUNEMENTS, levels: "attunements",
    currency: "echoes", baseField: "baseCost", currencyMult: C.ATTUNEMENT_COST_MULT,
  },
  {
    id: "law", tracks: C.AETHER_LAWS, levels: "laws",
    currency: "axioms", baseField: "baseAxioms", aetherField: "baseAether",
    aetherMult: C.LAW_AETHER_COST_MULT, currencyMult: C.LAW_AXIOM_COST_MULT,
  },
  {
    id: "vow", tracks: C.VOWS, levels: "vows",
    currency: "essence", baseField: "baseCost", currencyMult: C.VOW_COST_MULT,
  },
  {
    id: "edict", tracks: C.AEON_EDICTS, levels: "edicts",
    currency: "aeons", baseField: "baseAeons", aetherField: "baseAether",
    aetherMult: C.EDICT_AETHER_COST_MULT, currencyMult: C.EDICT_AEON_COST_MULT,
  },
  {
    id: "accord", tracks: C.LUMINARY_ACCORDS, levels: "accords",
    currency: "luminaries", baseField: "baseLuminaries", aetherField: "baseAether",
    aetherMult: C.ACCORD_AETHER_COST_MULT, currencyMult: C.ACCORD_LUMINARY_COST_MULT,
  },
  {
    id: "decree", tracks: C.ZENITH_DECREES, levels: "decrees",
    currency: "zeniths", baseField: "baseZeniths", aetherField: "baseAether",
    aetherMult: C.DECREE_AETHER_COST_MULT, currencyMult: C.DECREE_ZENITH_COST_MULT,
  },
  {
    id: "doctrine", tracks: C.ETERNITY_DOCTRINES, levels: "doctrines",
    currency: "eternities", baseField: "baseEternities", aetherField: "baseAether",
    aetherMult: C.DOCTRINE_AETHER_COST_MULT, currencyMult: C.DOCTRINE_ETERNITY_COST_MULT,
  },
  {
    id: "tenet", tracks: C.INFINITUDE_TENETS, levels: "tenets",
    currency: "infinitudes", baseField: "baseInfinitudes", aetherField: "baseAether",
    aetherMult: C.TENET_AETHER_COST_MULT, currencyMult: C.TENET_INFINITUDE_COST_MULT,
  },
  {
    id: "sigil", tracks: C.PARAGON_SIGILS, levels: "sigils",
    currency: "paragons", baseField: "baseParagons", aetherField: "baseAether",
    aetherMult: C.SIGIL_AETHER_COST_MULT, currencyMult: C.SIGIL_PARAGON_COST_MULT,
  },
  {
    id: "seal", tracks: C.APEX_SEALS, levels: "seals",
    currency: "apexes", baseField: "baseApexes", aetherField: "baseAether",
    aetherMult: C.SEAL_AETHER_COST_MULT, currencyMult: C.SEAL_APEX_COST_MULT,
  },
  {
    id: "mandate", tracks: C.ULTIMA_MANDATES, levels: "mandates",
    currency: "ultimates", baseField: "baseUltimates", aetherField: "baseAether",
    aetherMult: C.MANDATE_AETHER_COST_MULT, currencyMult: C.MANDATE_ULTIMA_COST_MULT,
  },
  {
    id: "crest", tracks: C.PINNACLE_CRESTS, levels: "crests",
    currency: "pinnacles", baseField: "basePinnacles", aetherField: "baseAether",
    aetherMult: C.CREST_AETHER_COST_MULT, currencyMult: C.CREST_PINNACLE_COST_MULT,
  },
  {
    id: "crown", tracks: C.SUMMIT_CROWNS, levels: "crowns",
    currency: "summits", baseField: "baseSummits", aetherField: "baseAether",
    aetherMult: C.CROWN_AETHER_COST_MULT, currencyMult: C.CROWN_SUMMIT_COST_MULT,
  },
  {
    id: "mirror", tracks: C.HORIZON_MIRRORS, levels: "mirrors",
    currency: "horizons", baseField: "baseHorizons", aetherField: "baseAether",
    aetherMult: C.MIRROR_AETHER_COST_MULT, currencyMult: C.MIRROR_HORIZON_COST_MULT,
  },
  {
    id: "verdict", tracks: C.ESCHATON_VERDICTS, levels: "verdicts",
    currency: "eschatons", baseField: "baseEschatons", aetherField: "baseAether",
    aetherMult: C.VERDICT_AETHER_COST_MULT, currencyMult: C.VERDICT_ESCHATON_COST_MULT,
  },
  {
    id: "firmamentEdict", tracks: C.FIRMAMENT_EDICTS, levels: "firmamentEdicts",
    currency: "firmaments", baseField: "baseFirmaments", aetherField: "baseAether",
    aetherMult: C.FIRMAMENT_AETHER_COST_MULT, currencyMult: C.FIRMAMENT_COST_MULT,
  },
  {
    id: "loomEdict", tracks: C.LOOM_EDICTS, levels: "loomEdicts",
    currency: "loomshards", baseField: "baseLoomshards", aetherField: "baseAether",
    aetherMult: C.LOOM_AETHER_COST_MULT, currencyMult: C.LOOM_SHARD_COST_MULT,
  },
];

const SHOP_BY_ID = Object.fromEntries(SHOP_DEFS.map((d) => [d.id, d]));

/**
 * Public shop metadata (id, banked currency, level field, track list) for the
 * simulator and data-driven tests, derived directly from SHOP_DEFS so tooling
 * cannot drift from the economy.
 */
export const SHOP_CATALOG = Object.freeze(
  SHOP_DEFS.map((d) =>
    Object.freeze({ id: d.id, currency: d.currency, levels: d.levels, tracks: d.tracks })
  )
);

function shopDef(id) {
  const def = SHOP_BY_ID[id];
  if (!def) throw new RangeError(`shop ${id}`);
  return def;
}

function assertShopTrack(def, i) {
  if (!Number.isInteger(i) || i < 0 || i >= def.tracks.length) {
    throw new RangeError(`${def.id} index ${i}`);
  }
}

/** Levels of one shop track, tolerant of a short or tampered save array. */
function shopLevel(state, def, i) {
  return safeCounter(state[def.levels] && state[def.levels][i]);
}

/**
 * Price of the next level of one shop track: `{ aether?, [currency]: price }`.
 * Aether is part of every deep shop so the primary currency never drops out of
 * the deepest progression; the banked-currency half is what keeps the shop
 * finite against each layer's income.
 */
export function shopCost(id, state, i) {
  const def = shopDef(id);
  assertShopTrack(def, i);
  const track = def.tracks[i];
  const level = shopLevel(state, def, i);
  const cost = {};
  if (def.aetherField) {
    cost.aether = D(track[def.aetherField]).mul(D(def.aetherMult).pow(level));
  }
  cost[def.currency] = D(track[def.baseField]).mul(D(def.currencyMult).pow(level));
  return cost;
}

/** Permanent multipliers of one shop, keyed by track id. */
function shopMods(id, state) {
  const def = shopDef(id);
  const levels = state[def.levels];
  // Every production helper asks for these multipliers several times per frame
  // (Aether, Flux, Resonance and Condense each walk every shop), and each level
  // is an integer that changes only when the player buys. Recompute only when a
  // level actually moves: the check is one integer comparison per track, which
  // is orders of magnitude cheaper than the `pow` calls it replaces.
  let perState = SHOP_MOD_CACHE.get(state);
  if (perState === undefined) {
    perState = new Map();
    SHOP_MOD_CACHE.set(state, perState);
  }
  const cached = perState.get(id);
  if (cached !== undefined) {
    let same = true;
    for (let i = 0; i < def.tracks.length; i++) {
      if (cached.levels[i] !== safeCounter(levels && levels[i])) {
        same = false;
        break;
      }
    }
    if (same) return cached.mods;
  }
  const snapshot = new Array(def.tracks.length);
  const out = {};
  for (let i = 0; i < def.tracks.length; i++) {
    snapshot[i] = safeCounter(levels && levels[i]);
    out[def.tracks[i].id] = D(def.tracks[i].power).pow(snapshot[i]);
  }
  perState.set(id, { levels: snapshot, mods: out });
  return out;
}

/** One atomic shop purchase: check both balances, then charge both. */
function buyShopLevel(id, state, i) {
  const def = shopDef(id);
  const cost = shopCost(id, state, i);
  const banked = state[def.currency];
  const aetherOk = !cost.aether || state.aether.gte(cost.aether);
  if (!banked || !aetherOk || banked.lt(cost[def.currency])) {
    return { ok: false, reason: cost.aether && !aetherOk ? "resources" : def.currency };
  }
  if (cost.aether) charge(state, "aether", cost.aether);
  charge(state, def.currency, cost[def.currency]);
  state[def.levels][i] = shopLevel(state, def, i) + 1;
  return { ok: true, cost };
}

export const attuCost = (state, i) => shopCost("attunement", state, i).echoes;
export const attunementMods = (state) => shopMods("attunement", state);
export const buyAttunement = (state, i) => buyShopLevel("attunement", state, i);

export const lawCost = (state, i) => shopCost("law", state, i);
const lawMods = (state) => shopMods("law", state);
export const buyLaw = (state, i) => buyShopLevel("law", state, i);

export const vowCost = (state, i) => shopCost("vow", state, i).essence;
const vowMods = (state) => shopMods("vow", state);
export const buyVow = (state, i) => buyShopLevel("vow", state, i);

export const edictCost = (state, i) => shopCost("edict", state, i);
const edictMods = (state) => shopMods("edict", state);
export const buyEdict = (state, i) => buyShopLevel("edict", state, i);

export const accordCost = (state, i) => shopCost("accord", state, i);
const accordMods = (state) => shopMods("accord", state);
export const buyAccord = (state, i) => buyShopLevel("accord", state, i);

export const decreeCost = (state, i) => shopCost("decree", state, i);
const decreeMods = (state) => shopMods("decree", state);
export const buyDecree = (state, i) => buyShopLevel("decree", state, i);

export const doctrineCost = (state, i) => shopCost("doctrine", state, i);
const doctrineMods = (state) => shopMods("doctrine", state);
export const buyDoctrine = (state, i) => buyShopLevel("doctrine", state, i);

export const tenetCost = (state, i) => shopCost("tenet", state, i);
const tenetMods = (state) => shopMods("tenet", state);
export const buyTenet = (state, i) => buyShopLevel("tenet", state, i);

export const sigilCost = (state, i) => shopCost("sigil", state, i);
const sigilMods = (state) => shopMods("sigil", state);
export const buySigil = (state, i) => buyShopLevel("sigil", state, i);

export const sealCost = (state, i) => shopCost("seal", state, i);
const sealMods = (state) => shopMods("seal", state);
export const buySeal = (state, i) => buyShopLevel("seal", state, i);

export const mandateCost = (state, i) => shopCost("mandate", state, i);
const mandateMods = (state) => shopMods("mandate", state);
export const buyMandate = (state, i) => buyShopLevel("mandate", state, i);

export const crestCost = (state, i) => shopCost("crest", state, i);
const crestMods = (state) => shopMods("crest", state);
export const buyCrest = (state, i) => buyShopLevel("crest", state, i);

export const crownCost = (state, i) => shopCost("crown", state, i);
const crownMods = (state) => shopMods("crown", state);
export const buyCrown = (state, i) => buyShopLevel("crown", state, i);

export const mirrorCost = (state, i) => shopCost("mirror", state, i);
export const mirrorMods = (state) => shopMods("mirror", state);
export const buyMirror = (state, i) => buyShopLevel("mirror", state, i);

export const verdictCost = (state, i) => shopCost("verdict", state, i);
const verdictMods = (state) => shopMods("verdict", state);
export const buyVerdict = (state, i) => buyShopLevel("verdict", state, i);

export const firmamentEdictCost = (state, i) => shopCost("firmamentEdict", state, i);
const firmamentEdictMods = (state) => shopMods("firmamentEdict", state);
export const buyFirmamentEdict = (state, i) => buyShopLevel("firmamentEdict", state, i);

export const loomEdictCost = (state, i) => shopCost("loomEdict", state, i);
const loomEdictMods = (state) => shopMods("loomEdict", state);
export const buyLoomEdict = (state, i) => buyShopLevel("loomEdict", state, i);

// ---- Aetheric Capacitance (permanent, per-tier Flux-to-Aether coupling) ----
//
// Each tier has a Capacitor level that multiplies that tier's Aether output.
// The cost is dual: Aether grows 1e12x and Flux grows 1e6x per level, while
// the effect grows linearly in both level and real milestone steps. Stagnation
// is guaranteed because milestones are logarithmic in unit count and capped at
// GEN_MILESTONE_MAX_STEPS.
//
// The unlock is 25 weaves of the Aetheric Lattice (same milestone as Keystones).
// A save without the weave prerequisite cannot claim levels (enforced in state.js).

/** True when the Lattice weave prerequisite is met. */
export function capacitanceUnlocked(state) {
  return state.weaves >= C.CAPACITANCE_UNLOCK_WEAVES;
}

/** Number of generator count milestones reached on tier `i`. */
function capacitorSteps(state, i) {
  return genMilestoneSteps(state.gens[i], milestoneStep(state), milestoneFirst(state));
}

/** Current per-tier multiplier from Capacitance on tier i. */
export function capacitorMult(state, i) {
  assertGenerator(i);
  if (!capacitanceUnlocked(state)) return D(1);
  const level = safeCounter(state.capacitors[i]);
  return D(1).add(D(C.CAP_POWER * level * (1 + capacitorSteps(state, i))));
}

/** Dual cost: Aether and Flux, both growing geometrically per level. */
export function capacitorCost(state, i) {
  assertGenerator(i);
  if (!capacitanceUnlocked(state)) {
    return { aether: D(0), flux: D(0) };
  }
  const level = safeCounter(state.capacitors[i]);
  const aether = D(C.CAP_AETHER_BASE).mul(D(C.CAP_AETHER_MULT).pow(level));
  const flux = D(C.CAP_FLUX_BASE).mul(D(C.CAP_FLUX_MULT).pow(level));
  return { aether, flux };
}

/** Buy one Capacitor level on tier i, paying both Aether and Flux atomically. */
export function buyCapacitor(state, i) {
  assertGenerator(i);
  if (!capacitanceUnlocked(state)) return { ok: false, reason: "locked" };
  const cost = capacitorCost(state, i);
  if (state.aether.lt(cost.aether) || state.flux.lt(cost.flux)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "flux", cost.flux);
  state.capacitors[i] = safeCounter(state.capacitors[i]) + 1;
  return { ok: true };
}

// ---- Aetheric Spindle (post-Loom per-tier thread layer) --------------------
// The second Loomshard sink. Banked shards are spun into a permanent thread
// level on one tier at a time: tier i's Aether is multiplied by
// 1 + SPINDLE_POWER x level x (1 + that tier's milestone steps). The route is
// the player's choice of tier, so the same bank widens or deepens the ladder.
// Each thread costs SPINDLE_SHARD_MULT x more shards than the last, so the
// linear payoff is always outrun. Opens at the first Aetheric Loom and stays
// open; threads survive every reset, including Loom.

const SPINDLE_SHARD_PRICE = new Map();

/** Spindle opens at the first Aetheric Loom and stays open. */
export function spindleUnlocked(state) {
  return isUnlocked(state, "spindle");
}

/** Thread level on tier `i`, tolerant of a short or tampered save. */
export function spindleLevel(state, i) {
  assertGenerator(i);
  return Math.min(C.SPINDLE_MAX_LEVELS, safeCounter(state.spindles && state.spindles[i]));
}

/** Aether multiplier for a supplied thread level (used for exact previews). */
function spindleMultAtLevel(state, i, level) {
  if (level === 0 || !spindleUnlocked(state)) return D(1);
  return D(1).add(D(C.SPINDLE_POWER * level * (1 + capacitorSteps(state, i))));
}

/** Aether multiplier the thread on tier `i` contributes right now. */
export function spindleMult(state, i) {
  assertGenerator(i);
  return spindleMultAtLevel(state, i, spindleLevel(state, i));
}

/** Shard price of the next thread on tier `i`. */
export function spindleCost(state, i) {
  assertGenerator(i);
  const level = spindleLevel(state, i);
  return {
    shards: D(C.SPINDLE_SHARD_BASE)
      .mul(cachedPow(SPINDLE_SHARD_PRICE, 1024, level, C.SPINDLE_SHARD_MULT, level)),
  };
}

export function canSpindle(state, i) {
  assertGenerator(i);
  if (!spindleUnlocked(state)) return false;
  if (spindleLevel(state, i) >= C.SPINDLE_MAX_LEVELS) return false;
  return state.loomshards.gte(spindleCost(state, i).shards);
}

/** Spin one thread onto tier `i`, charging Loomshards from the banked pool. */
export function buySpindle(state, i) {
  assertGenerator(i);
  if (!spindleUnlocked(state)) return { ok: false, reason: "locked" };
  if (spindleLevel(state, i) >= C.SPINDLE_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = spindleCost(state, i);
  if (state.loomshards.lt(cost.shards)) return { ok: false, reason: "cost" };
  charge(state, "loomshards", cost.shards);
  state.spindles[i] = spindleLevel(state, i) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.spindle = 1;
  state.unlocks.weft = 1;
  return { ok: true, cost };
}

/** Total installed thread levels across all tiers. */
export function spindleLevels(state) {
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) total += spindleLevel(state, i);
  return total;
}

/** The strongest single-tier thread multiplier on the board. */
export function spindleBestMult(state) {
  let best = D(1);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const mult = spindleMult(state, i);
    if (mult.gt(best)) best = mult;
  }
  return best;
}

/**
 * Aether/s the next thread on tier `i` would add, before the global multiplier.
 * Exact: the tier's live output scales by (next multiplier / current multiplier),
 * so the marginal gain is output x (next - now) / now. This is the routing
 * observable: the player and the bot both read it before spinning.
 */
export function spindleNextGain(state, i) {
  assertGenerator(i);
  const level = spindleLevel(state, i);
  const next = spindleMultAtLevel(state, i, level + 1);
  const now = spindleMult(state, i);
  const own = genAetherOutput(state, i).mul(next.sub(now)).div(now);
  const link = i + 1;
  if (link >= C.GEN_COUNT || weftLevel(state, link) === 0) return own;
  // A thread also deepens the next tier's Weft route. Include that induced
  // output so the routing preview is exact rather than merely the source's
  // own tier gain.
  return own.add(weftThreadGain(state, link, next.sub(D(1))));
}

// ---- Aetheric Weft (post-Loom cross-tier thread routing) -------------------
// A Weft link `i` routes the permanent thread on tier `i-1` into tier `i`.
// Its driver is the source thread multiplied by the source's *log-space*
// Upgrade/Conduit depth. No exponent tower is materialised into this formula,
// and the route price is anchored to the target's ladder origin rather than its
// live surcharged unit cost. The result is a routing rule, not another flat
// global multiplier: a quiet predecessor can be prepared for a quiet target,
// while a deep predecessor makes the next tier more valuable.

const WEFT_AETHER_PRICE = new Map();
const WEFT_SHARD_PRICE = new Map();

function assertWeftLink(i) {
  assertGenerator(i);
  if (i < 1) throw new RangeError(`weft link ${i}`);
}

/** Weft is disclosed by the first real Spindle thread and stays disclosed. */
export function weftUnlocked(state) {
  return isUnlocked(state, "weft");
}

/** Permanent Weft level on target tier `i`; index zero links nothing. */
export function weftLevel(state, i) {
  assertGenerator(i);
  if (i === 0) return 0;
  return Math.min(C.WEFT_MAX_LEVELS, safeCounter(state.wefts && state.wefts[i]));
}

function weftDepth(state, target) {
  // Weft measures the source's live woven stack in log space. This deliberately
  // does not change Convection or the established base-root unit surcharge.
  const source = target - 1;
  const upg = safeCounter(state.upg[source]);
  const con = safeCounter(state.conduits[source]);
  const log = upg * Math.log10(upgradePower(state).toNumber()) +
    con * Math.log10(C.CONDUITS[source].power);
  const depth = log > 15 ? log : Math.log10(1 + Math.pow(10, log));
  return Number.isFinite(depth) && depth >= 0 ? D(1).add(D(depth)) : D(1);
}

function weftMultFromThread(state, target, thread, level = weftLevel(state, target)) {
  if (target < 1 || level === 0 || !weftUnlocked(state) || thread.isZero()) return D(1);
  return D(1).add(D(C.WEFT_POWER * level).mul(thread).mul(weftDepth(state, target)));
}

/** Aether multiplier the installed Weft route contributes to target tier `i`. */
export function weftMult(state, i) {
  assertGenerator(i);
  if (i === 0) return D(1);
  const thread = spindleUnlocked(state) ? spindleMult(state, i - 1).sub(D(1)) : D(0);
  return weftMultFromThread(state, i, thread);
}

/** Dual price of the next Weft level on link `i`, without live-stack leakage. */
export function weftCost(state, i) {
  assertWeftLink(i);
  const level = weftLevel(state, i);
  const origin = D(C.GENERATORS[i].baseCost)
    .mul(D(C.GEN_COST_MULT).pow(C.GEN_MILESTONE_FIRST));
  return {
    aether: origin.mul(D(C.WEFT_AETHER_BASE))
      .mul(cachedPow(WEFT_AETHER_PRICE, 1024, `a|${level}`, C.WEFT_AETHER_MULT, level)),
    shards: D(C.WEFT_SHARD_BASE)
      .mul(cachedPow(WEFT_SHARD_PRICE, 1024, `s|${level}`, C.WEFT_SHARD_MULT, level)),
  };
}

/** A route needs a real predecessor thread; an empty source cannot be routed. */
export function weftEligible(state, i) {
  if (i === 0) return false;
  assertWeftLink(i);
  return spindleUnlocked(state) && spindleLevel(state, i - 1) > 0;
}

export function canWeft(state, i) {
  if (!weftUnlocked(state) || !weftEligible(state, i)) return false;
  if (weftLevel(state, i) >= C.WEFT_MAX_LEVELS) return false;
  const cost = weftCost(state, i);
  return state.aether.gte(cost.aether) && state.loomshards.gte(cost.shards);
}

/** Buy one Weft level atomically in Aether and Loomshards. */
export function buyWeft(state, i) {
  if (!weftUnlocked(state)) return { ok: false, reason: "locked" };
  if (i === 0) return { ok: false, reason: "eligible" };
  assertWeftLink(i);
  if (!weftEligible(state, i)) return { ok: false, reason: "eligible" };
  if (weftLevel(state, i) >= C.WEFT_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = weftCost(state, i);
  if (state.aether.lt(cost.aether) || state.loomshards.lt(cost.shards)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "loomshards", cost.shards);
  if (!Array.isArray(state.wefts)) state.wefts = new Array(C.GEN_COUNT).fill(0);
  state.wefts[i] = weftLevel(state, i) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.weft = 1;
  return { ok: true, cost };
}

/** Exact Aether/s added by buying the next level on target link `i`. */
export function weftNextGain(state, i) {
  if (i === 0) return D(0);
  assertWeftLink(i);
  if (!weftUnlocked(state) || !weftEligible(state, i) ||
      weftLevel(state, i) >= C.WEFT_MAX_LEVELS) return D(0);
  const thread = spindleMult(state, i - 1).sub(D(1));
  const current = weftMult(state, i);
  const next = weftMultFromThread(state, i, thread, weftLevel(state, i) + 1);
  const own = genAetherOutput(state, i).div(current);
  return own.mul(next.sub(current));
}

/** Induced target gain when a predecessor thread advances one level. */
function weftThreadGain(state, target, nextThread) {
  if (!weftUnlocked(state) || weftLevel(state, target) === 0) return D(0);
  const currentThread = spindleMult(state, target - 1).sub(D(1));
  const current = weftMultFromThread(state, target, currentThread);
  const next = weftMultFromThread(state, target, nextThread);
  const own = genAetherOutput(state, target).div(current);
  return own.mul(next.sub(current));
}

/** Whether a route is installed, running and currently paying out. */
export function weftActive(state, i) {
  if (i === 0) return false;
  assertWeftLink(i);
  return weftLevel(state, i) > 0 && safeCounter(state.gens[i]) > 0 &&
    spindleLevel(state, i - 1) > 0 && weftMult(state, i).gt(1);
}

/** Total installed Weft levels and active links, for the header and report. */
export function weftTotal(state) {
  let total = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) total += weftLevel(state, i);
  return total;
}

export function weftCount(state) {
  let count = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) if (weftLevel(state, i) > 0) count++;
  return count;
}

export function weftBestMult(state) {
  let best = D(1);
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const mult = weftMult(state, i);
    if (mult.gt(best)) best = mult;
  }
  return best;
}

/** Total installed Capacitor levels across all tiers. */
export function capacitorLevels(state) {
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    total += safeCounter(state.capacitors[i]);
  }
  return total;
}

// ---- Aetheric Harmonics (global field from installed Capacitors) -----------
//
// Harmonics turns the per-tier Capacitor levels into one permanent, global
// Aether multiplier. Every Capacitor level weighted by (1 + milestone steps)
// adds to the Harmonic Order; three Resonance Harmonic tracks tune how much
// Aether each point of Order produces. Both currencies are paid atomically, and
// the 1e15x Aether / 1e5x Resonance price per level outruns the linear field.

/** Harmonics opens once the first Capacitor level has been charged. */
export function harmonicsUnlocked(state) {
  return capacitorLevels(state) >= C.HARMONICS_UNLOCK_CAPACITORS;
}

/** Dual price of one Harmonic track level. */
export function harmonicCost(state, i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.HARMONICS.length) {
    throw new RangeError(`harmonic index ${i}`);
  }
  const level = safeCounter(state.harmonics && state.harmonics[i]);
  return {
    aether: D(C.HARMONIC_AETHER_BASE).mul(D(C.HARMONIC_AETHER_MULT).pow(level)),
    resonance: D(C.HARMONIC_RESONANCE_BASE).mul(D(C.HARMONIC_RESONANCE_MULT).pow(level)),
  };
}

/** Buy one level of a Harmonic track, paying both currencies atomically. */
export function buyHarmonic(state, i) {
  if (!harmonicsUnlocked(state)) return { ok: false, reason: "locked" };
  const cost = harmonicCost(state, i);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.harmonics[i] = safeCounter(state.harmonics[i]) + 1;
  return { ok: true };
}

// ---- Aetheric Convection (per-tier stack-depth amplification) --------------
//
// Convection is the one permanent layer whose payoff is read off the run's own
// deep-stack structure instead of being another flat multiplier. Each tier's
// Upgrade stack and permanent Conduit stack already exist — they are what the
// unit-price surcharge measures — and Convection turns that depth into output:
//
//   depth  = log10(1 + UPG_POWER^upgrades x conduitPower^conduits)
//   output = tier Aether x (1 + CONVECTION_POWER x level x depth)
//
// Depth is a plain number computed in log space, so a 4000-level Conduit stack
// (1e1200 of stack) costs one multiplication instead of a Decimal power. The
// layer is gated behind the first Realization, is paid in Aether and Resonance,
// and its value per level falls geometrically because both prices grow by a
// fixed factor per level while the effect grows linearly (see config.js).

const LOG10_UPG_POWER = Math.log10(C.UPG_POWER);
const CONVECTION_AETHER_PRICE = new Map();
const CONVECTION_RESONANCE_PRICE = new Map();

/** log10(1 + this tier's Upgrade/Conduit stack). Cheap and overflow-proof. */
export function convectionDepth(state, i) {
  assertGenerator(i);
  const upg = safeCounter(state.upg[i]);
  const con = safeCounter(state.conduits[i]);
  const log = upg * LOG10_UPG_POWER + con * Math.log10(C.CONDUITS[i].power);
  // Shallow stacks are evaluated exactly; deep ones stay in log space so a
  // tampered or thousand-level stack can never reach Infinity.
  return log > 15 ? log : Math.log10(1 + Math.pow(10, log));
}

/** Convection opens on the first Realization and stays open forever. */
export function convectionUnlocked(state) {
  return isUnlocked(state, "convection");
}

/** Convection levels on tier `i`, tolerant of a short or tampered save. */
export function convectionLevel(state, i) {
  assertGenerator(i);
  return Math.min(C.CONVECTION_MAX_LEVELS, safeCounter(state.convection && state.convection[i]));
}

/** Aether multiplier Convection contributes to tier `i` right now. */
export function convectionMult(state, i) {
  assertGenerator(i);
  const level = convectionLevel(state, i);
  if (level === 0 || !convectionUnlocked(state)) return D(1);
  return D(1).add(D(C.CONVECTION_POWER * level * convectionDepth(state, i)));
}

/** Total installed Convection levels, for the header, Records and the relay. */
export function convectionLevels(state) {
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) total += convectionLevel(state, i);
  return total;
}

/** The strongest single-tier Convection multiplier on the board. */
export function convectionBestMult(state) {
  let best = D(1);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const level = convectionLevel(state, i);
    if (level === 0) continue;
    const mult = convectionMult(state, i);
    if (mult.gt(best)) best = mult;
  }
  return best;
}

/**
 * Dual price of the next Convection level on tier `i`.
 *
 * The Aether half is anchored to that tier's own unit price, so a level is
 * always priced against the depth it amplifies and the deep ladder stays
 * affordable forever; both halves then grow CONVECTION_*_MULT per level, which
 * is what makes the value per level fall at every depth.
 */
export function convectionCost(state, i) {
  assertGenerator(i);
  if (!convectionUnlocked(state)) return { aether: D(0), resonance: D(0) };
  const level = convectionLevel(state, i);
  const aether = genUnitCost(state, i)
    .mul(C.CONVECTION_AETHER_BASE)
    .mul(cachedPow(CONVECTION_AETHER_PRICE, 1024, level,
      C.CONVECTION_AETHER_MULT, level));
  const resonance = D(C.CONVECTION_RESONANCE_BASE)
    .mul(cachedPow(CONVECTION_RESONANCE_PRICE, 1024, level,
      C.CONVECTION_RESONANCE_MULT, level));
  return { aether, resonance };
}

export function canConvection(state, i) {
  assertGenerator(i);
  if (!convectionUnlocked(state)) return false;
  if (convectionLevel(state, i) >= C.CONVECTION_MAX_LEVELS) return false;
  const cost = convectionCost(state, i);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/** Buy one Convection level on tier `i`, paying both currencies atomically. */
export function buyConvection(state, i) {
  assertGenerator(i);
  if (!convectionUnlocked(state)) return { ok: false, reason: "locked" };
  if (convectionLevel(state, i) >= C.CONVECTION_MAX_LEVELS) {
    return { ok: false, reason: "cap" };
  }
  const cost = convectionCost(state, i);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.convection[i] = convectionLevel(state, i) + 1;
  return { ok: true, cost };
}

// ---- Aetheric Lattice (permanent, rule-changing) --------------------------
//
// The Lattice is the one permanent layer that changes a rule instead of adding
// another multiplier: it raises the base a generator count milestone pays. A
// tier with `n` units has passed `s = floor(log_step(n / 25)) + 1` milestones,
// so its output carries `power^s`; weaving lifts `power` above the base 1.25 and
// Cadence can tighten `step` without changing the exponential unit-price curve.
//
// It therefore rewards breadth and long runs at *every* stage instead of
// nudging a single number, and it cannot run away: the unit price still grows
// GEN_COST_MULT^n (exponential in the count) against a milestone factor that is
// only a power of the count. Power grows linearly while the price grows
// geometrically, so each weave is worth strictly less than the last.

/** Weave levels, tolerant of a short or tampered save. */
export function weavesOf(state) {
  return Math.min(C.LATTICE_MAX_WEAVES, safeCounter(state.weaves));
}

/** Base multiplier one generator count milestone pays right now. */
export function milestonePower(state) {
  return D(C.GEN_MILESTONE_POWER).add(D(C.LATTICE_POWER_STEP).mul(weavesOf(state)));
}

/** Aether and Resonance price of weave number `level + 1` (the curve, not the save). */
function weaveCostAt(level) {
  return {
    aether: D(C.LATTICE_AETHER_BASE).mul(D(C.LATTICE_AETHER_MULT).pow(level)),
    resonance: D(C.LATTICE_RESONANCE_BASE).mul(D(C.LATTICE_RESONANCE_MULT).pow(level)),
  };
}

/** Aether and Resonance price of the next weave. */
export function weaveCost(state) {
  return weaveCostAt(weavesOf(state));
}

export function canWeave(state) {
  if (safeCounter(state.conv) < C.LATTICE_UNLOCK_CONVERGENCE) return false;
  const cost = weaveCost(state);
  return weavesOf(state) < C.LATTICE_MAX_WEAVES &&
    state.aether.gte(cost.aether) &&
    state.resonance.gte(cost.resonance);
}

/** Weave one Lattice level. Atomic: both balances are checked first. */
export function buyWeave(state) {
  // The Lattice is earned, not merely expensive: it is part of the Axiom cycle
  // and stays unreachable — for the player and for the Lattice Relay alike —
  // until the first Convergence has happened.
  if (safeCounter(state.conv) < C.LATTICE_UNLOCK_CONVERGENCE) {
    return { ok: false, reason: "locked" };
  }
  if (weavesOf(state) >= C.LATTICE_MAX_WEAVES) return { ok: false, reason: "cap" };
  const cost = weaveCost(state);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.weaves = weavesOf(state) + 1;
  return { ok: true, cost };
}

// ---- Lattice Keystones ----------------------------------------------------
//
// A Keystone is the Lattice's second rule rewrite: it moves the deep-stack
// surcharge threshold (see genStackCostMult) up by KEYSTONE_THRESHOLD_MULT per
// level. It is earned by weaving the Lattice KEYSTONE_UNLOCK_WEAVES times and
// is paid in Aether and Resonance, like a weave. Levels survive every reset.

/** Keystone levels, tolerant of a short or tampered save. */
export function keystonesOf(state) {
  return Math.min(C.KEYSTONE_MAX_LEVELS, safeCounter(state.keystones));
}

/** Keystones are earned: they open once the Lattice has been woven far enough. */
export function keystonesUnlocked(state) {
  return weavesOf(state) >= C.KEYSTONE_UNLOCK_WEAVES;
}

// Thresholds are fixed by the level, so they are computed once: the unit-cost
// path reads them for every tier on every frame.
const KEYSTONE_THRESHOLDS = Array.from({ length: C.KEYSTONE_MAX_LEVELS + 1 }, (_, k) =>
  D(C.GEN_STACK_FREE_MULT).mul(D(C.KEYSTONE_THRESHOLD_MULT).pow(k)),
);

/** Stack size at which the deep-stack surcharge begins, at the current level. */
export function keystoneThreshold(state) {
  return KEYSTONE_THRESHOLDS[keystonesOf(state)];
}

/**
 * Aether and Resonance price of the next Keystone level: the next weave's price
 * scaled by KEYSTONE_PRICE_MULT^(level + 1), so every level sits a fixed step
 * above the Lattice's own curve and never drifts away from it.
 */
export function keystoneCost(state) {
  const level = keystonesOf(state);
  const weave = weaveCost(state);
  const scale = D(C.KEYSTONE_PRICE_MULT).pow(level + 1);
  return { aether: weave.aether.mul(scale), resonance: weave.resonance.mul(scale) };
}

export function canKeystone(state) {
  if (!keystonesUnlocked(state) || keystonesOf(state) >= C.KEYSTONE_MAX_LEVELS) return false;
  const cost = keystoneCost(state);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/** Buy one Keystone level. Atomic: both balances are checked before either is charged. */
export function buyKeystone(state) {
  if (!keystonesUnlocked(state)) return { ok: false, reason: "locked" };
  if (keystonesOf(state) >= C.KEYSTONE_MAX_LEVELS) return { ok: false, reason: "cap" };
  const cost = keystoneCost(state);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.keystones = keystonesOf(state) + 1;
  return { ok: true, cost };
}

// ---- Lattice Cadence (third rule-rewriting Lattice tier) -----------------
//
// Cadence is the Lattice's third rule rewrite: it compresses the threshold step
// of the generator count-milestone ladder (see genMilestoneSteps). Weaves raise
// the power each milestone pays, Keystones move the unit-price surcharge
// threshold, and Cadence changes how often milestones arrive. It is earned by
// setting the first Keystone and is paid in Aether and Resonance, like a weave.

/** Cadence levels, tolerant of a short or tampered save. */
export function cadencesOf(state) {
  return Math.min(C.CADENCE_MAX_LEVELS, safeCounter(state.cadences));
}

/** Cadence opens once the first Keystone has been set. */
export function cadencesUnlocked(state) {
  return keystonesOf(state) >= C.CADENCE_UNLOCK_KEYSTONES;
}

// Precompute the bounded ladder once. Each Cadence level has its own factor so
// the first upgrade changes early thresholds without making the final step too
// close to 1 (which would exhaust the defensive milestone cap in normal play).
const MILESTONE_STEPS = [C.GEN_MILESTONE_STEP];
for (const mult of C.CADENCE_STEP_MULTS) {
  MILESTONE_STEPS.push(MILESTONE_STEPS[MILESTONE_STEPS.length - 1] * mult);
}

/** Threshold ratio between successive generator count milestones. */
export function milestoneStep(state) {
  return MILESTONE_STEPS[cadencesOf(state)];
}

/**
 * Aether and Resonance price of the next Cadence level, anchored to the next
 * weave's price so it stays meaningful at any depth. Aether climbs geometrically
 * much faster than Resonance, so both currencies are honest inputs and the
 * primary currency stays sovereign.
 */
export function cadenceCost(state) {
  const level = cadencesOf(state) + 1;
  const weave = weaveCost(state);
  return {
    aether: weave.aether.mul(D(C.CADENCE_AETHER_PRICE_MULT).pow(level)),
    resonance: weave.resonance.mul(D(C.CADENCE_RESONANCE_PRICE_MULT).pow(level)),
  };
}

/** Convergences required in the current Axiom cycle for the next Cadence. */
export function cadenceCycleReq(state) {
  const last = safeCounter(state.cadenceCycle);
  return last >= MAX_SAFE_INT ? MAX_SAFE_INT : last + 1;
}

/** Current Convergence progress toward that requirement, capped for display. */
export function cadenceCycleProgress(state) {
  return Math.min(safeCounter(state.conv), cadenceCycleReq(state));
}

/**
 * One Cadence per Convergence. The persisted marker records the Convergence
 * counter at the last purchase; unlike a level-based `>=` check, this prevents
 * an already-ahead counter from sweeping every level in one cycle.
 */
export function cadenceCycleReady(state) {
  return safeCounter(state.conv) > safeCounter(state.cadenceCycle);
}

export function canCadence(state) {
  if (!cadencesUnlocked(state) || cadencesOf(state) >= C.CADENCE_MAX_LEVELS) return false;
  if (!cadenceCycleReady(state)) return false;
  const cost = cadenceCost(state);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/** Buy one Cadence level. Atomic: both balances are checked before either is charged. */
export function buyCadence(state) {
  if (!cadencesUnlocked(state)) return { ok: false, reason: "locked" };
  if (cadencesOf(state) >= C.CADENCE_MAX_LEVELS) return { ok: false, reason: "cap" };
  if (!cadenceCycleReady(state)) return { ok: false, reason: "cycle" };
  const cost = cadenceCost(state);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.cadences = cadencesOf(state) + 1;
  state.cadenceCycle = safeCounter(state.conv);
  return { ok: true, cost };
}

// ---- Lattice Anchor (fourth rule-rewriting Lattice tier) -----------------
//
// Anchor is the Lattice's fourth rule rewrite: it moves the *origin* of the
// generator count-milestone ladder (see genMilestoneSteps). Weaves raise the
// power each milestone pays, Keystones move the unit-price surcharge
// threshold, Cadence compresses the threshold spacing, and Anchor lowers
// the first threshold itself. It is earned by setting the first Cadence
// level and is paid in Aether and Resonance, like a weave.

/** Anchor levels, tolerant of a short or tampered save. */
export function anchorsOf(state) {
  return Math.min(C.ANCHOR_MAX_LEVELS, safeCounter(state.anchors));
}

/** Anchor opens once the first Cadence level has been set. */
export function anchorsUnlocked(state) {
  return cadencesOf(state) >= C.ANCHOR_UNLOCK_CADENCES;
}

/** First count threshold of the milestone ladder at the current Anchor level. */
export function milestoneFirst(state) {
  return C.ANCHOR_FIRSTS[anchorsOf(state)];
}

/**
 * Aether and Resonance price of the next Anchor level, anchored to the next
 * weave's price so it stays meaningful at any depth. Aether climbs much
 * faster than Resonance, so both currencies are honest inputs and the
 * primary currency stays sovereign.
 */
export function anchorCost(state) {
  const level = anchorsOf(state) + 1;
  // Priced at the unit price of the tier this level shifts, evaluated at the
  // ladder's origin (the first-milestone count), not at the tier's current
  // deep count. The old `next weave x 1000^level` formula inherited the
  // Lattice's 1e10^weaves price and priced Anchor #2 ~1e3500 ahead of a fresh
  // run's income, while pricing from the *current* unit cost would import the
  // `12^count` depth of a stack thousands deep. The milestone benefit is a
  // bounded shift of the ladder origin, so the ladder origin is the honest
  // anchor for its price; the 1000^level / 10^level multipliers keep each
  // successive level worth less than the last.
  const tier = level - 1;
  const origin = D(C.GENERATORS[tier].baseCost)
    .mul(D(C.GEN_COST_MULT).pow(C.GEN_MILESTONE_FIRST));
  return {
    aether: origin.mul(D(C.ANCHOR_AETHER_PRICE_MULT).pow(level)),
    resonance: origin.mul(D(C.ANCHOR_RESONANCE_PRICE_MULT).pow(level)),
  };
}

/** Convergences required in the current Axiom cycle for the next Anchor. */
export function anchorCycleReq(state) {
  const last = safeCounter(state.anchorCycle);
  return last >= MAX_SAFE_INT ? MAX_SAFE_INT : last + 1;
}

/** Current Convergence progress toward that requirement, capped for display. */
export function anchorCycleProgress(state) {
  return Math.min(safeCounter(state.conv), anchorCycleReq(state));
}

/**
 * One Anchor per Convergence, with its own persisted marker (separate from
 * Cadence's, so the two tiers cannot be swept together in one cycle). Deep
 * resets rebuild the cycle exactly as they do for Cadence.
 */
export function anchorCycleReady(state) {
  return safeCounter(state.conv) > safeCounter(state.anchorCycle);
}

export function canAnchor(state) {
  if (!anchorsUnlocked(state) || anchorsOf(state) >= C.ANCHOR_MAX_LEVELS) return false;
  if (!anchorCycleReady(state)) return false;
  const cost = anchorCost(state);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/** Buy one Anchor level. Atomic: both balances are checked before either is charged. */
export function buyAnchor(state) {
  if (!anchorsUnlocked(state)) return { ok: false, reason: "locked" };
  if (anchorsOf(state) >= C.ANCHOR_MAX_LEVELS) return { ok: false, reason: "cap" };
  if (!anchorCycleReady(state)) return { ok: false, reason: "cycle" };
  const cost = anchorCost(state);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  state.anchors = anchorsOf(state) + 1;
  state.anchorCycle = safeCounter(state.conv);
  return { ok: true, cost };
}

// ---- Aetheric Seeds (permanent starting-breadth vault) -------------------
//
// A Seed is a permanent planting on one generator tier. Level L grants L
// starting units of that tier at the start of every run (including the one
// started by the purchase's next reset), so the count milestones, Tether
// predecessor steps, Capacitor weighting and Prism eligibility that a deep
// ladder has earned are no longer wiped to zero on every reset. The units
// themselves are ordinary run-scoped generator counts: they pay the same
// 1.15^n unit price on further units and earn the same milestone power.
//
// The Aether half is anchored to the tier's *live* unit price, so a Seed never
// bypasses the deep-stack surcharge (unlike a fixed ladder-origin price). Both
// prices grow geometrically per level while the payoff is one linear unit, so
// value per price falls at every level and every stack depth.

/** Seeds open at the first Convergence and stay disclosed thereafter. */
export function seedsUnlocked(state) {
  return state.conv >= C.SEEDS_UNLOCK_CONVERGENCE || !!(state.unlocks && state.unlocks.seeds);
}

/** Permanent Seed level on tier `i`, tolerant of a short or tampered save. */
export function seedLevel(state, i) {
  assertGenerator(i);
  return Math.min(C.SEED_MAX_LEVELS, safeCounter(state.seeds && state.seeds[i]));
}

const SEED_TIER_RESONANCE = Array.from(
  { length: C.GEN_COUNT },
  (_, i) => D(C.SEED_TIER_RESONANCE_MULT).pow(i)
);
const SEED_AETHER_PRICE = new Map();
const SEED_RESONANCE_PRICE = new Map();

/**
 * Dual price of the next Seed on tier `i`. Aether is anchored to the tier's
 * current unit cost so the surcharge that bounds ordinary units also bounds
 * Seeds; the geometric level factors keep marginal value falling forever.
 */
export function seedCost(state, i) {
  assertGenerator(i);
  if (!seedsUnlocked(state)) return { aether: D(0), resonance: D(0) };
  const level = seedLevel(state, i);
  return {
    aether: genUnitCost(state, i)
      .mul(C.SEED_AETHER_BASE)
      .mul(cachedPow(SEED_AETHER_PRICE, 1024, `a|${level}`, C.SEED_AETHER_MULT, level)),
    resonance: D(C.SEED_RESONANCE_BASE)
      .mul(cachedPow(SEED_RESONANCE_PRICE, 1024, `r|${level}`, C.SEED_RESONANCE_MULT, level))
      .mul(SEED_TIER_RESONANCE[i]),
  };
}

export function canSeed(state, i) {
  assertGenerator(i);
  if (!seedsUnlocked(state) || seedLevel(state, i) >= C.SEED_MAX_LEVELS) return false;
  const cost = seedCost(state, i);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/** Plant one Seed level on tier `i`, paying both currencies atomically. */
export function buySeed(state, i) {
  assertGenerator(i);
  if (!seedsUnlocked(state)) return { ok: false, reason: "locked" };
  if (seedLevel(state, i) >= C.SEED_MAX_LEVELS) return { ok: false, reason: "cap" };
  const cost = seedCost(state, i);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  if (!Array.isArray(state.seeds)) state.seeds = new Array(C.GEN_COUNT).fill(0);
  state.seeds[i] = seedLevel(state, i) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.seeds = 1;
  return { ok: true, cost };
}

/** Total planted levels and the number of tiers with at least one Seed. */
export function seedTotal(state) {
  const track = state.seeds;
  if (!Array.isArray(track)) return 0;
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) total += seedLevel(state, i);
  return total;
}

export function seedTiers(state) {
  const track = state.seeds;
  if (!Array.isArray(track)) return 0;
  let n = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) if (safeCounter(track[i]) > 0) n++;
  return n;
}

/**
 * Return the price only when the Seeding Relay may plant out of reserve, so
 * automation can never spend a run's capital on a future-run payoff.
 */
function seedReserveCost(state, i) {
  if (!canSeed(state, i)) return null;
  const cost = seedCost(state, i);
  if (cost.aether.mul(C.SEED_RELAY_AETHER_RESERVE).gt(state.aether)) return null;
  if (cost.resonance.mul(C.SEED_RELAY_RESONANCE_RESERVE).gt(state.resonance)) return null;
  return cost;
}

// ---- Aetheric Tides (timed, per-tier Flux basins) ------------------------
//
// A Tide is a permanent channel that damns a *full* basin of a tier's
// diverted Flux. While a basin is filling it diverts TIDE_FLUX_FRACTION of
// that tier's raw Flux. Progress is stored as a scale-free fraction
// (`tideFill[i]`, 0..1) rather than an absolute Flux amount: shallow resets
// rebuild the tier at a different scale, so an absolute charge would be
// stranded against a new capacity, while a fraction simply resumes filling.
// Fill therefore survives Ascension/Singularity/Transcendence/Convergence and
// is wiped only at Unbinding and deeper — banking a shallow reset never
// destroys basin progress, and no reset ever has to wait for a basin.
// Damming is atomic across Aether, banked Flux and Resonance; the permanent
// level multiplies both that tier's Aether and its Flux by 1 + TIDE_POWER x L,
// which feeds the next fill and the whole Flux-driven economy.

/** Tides open at the first Unbinding and stay disclosed thereafter. */
export function tidesUnlocked(state) {
  return state.unbind >= C.TIDES_UNLOCK_UNBIND ||
    !!(state.unlocks && state.unlocks.tides) ||
    !!(state.essenceTotal && state.essenceTotal.gt(0)) ||
    !!(state.essence && state.essence.gt(0));
}

/** Permanent Tide level on tier `i`, tolerant of a short or tampered save. */
export function tideLevel(state, i) {
  assertGenerator(i);
  return Math.min(C.TIDE_MAX_LEVELS, safeCounter(state.tides && state.tides[i]));
}

/** Global multiplier from tier `i`'s permanent Tide channels. */
function tideMult(state, i) {
  const level = tideLevel(state, i);
  return level === 0 ? Decimal.ONE : D(1).add(D(C.TIDE_POWER * level));
}

/** Basin capacity: baseFlux-seconds scaled linearly by installed levels. */
export function tideCapacity(state, i) {
  assertGenerator(i);
  // A basin holds TIDE_CHARGE_SECONDS of the tier's own live Flux. Charge and
  // capacity share one unit, so the fill time is a fixed scale-free clock; a
  // base-Flux capacity would empty every basin within a tick at late scale.
  if (!state.gens || !state.gens[i] || C.GENERATORS[i].flux <= 0) return D(0);
  return genFluxOutput(state, i).mul(C.TIDE_CHARGE_SECONDS);
}

/**
 * Scale-free basin fill fraction (0..1) for tier `i`. The persisted field is
 * `tideFill`; a legacy absolute `tideCharge` Decimal (pre-v34 in-memory or
 * hand-built states) is converted against the tier's current capacity so no
 * caller can strand progress at the wrong scale.
 */
export function tideFillOf(state, i) {
  assertGenerator(i);
  const fill = state.tideFill && state.tideFill[i];
  if (typeof fill === "number" && Number.isFinite(fill) && fill > 0) {
    return Math.min(1, fill);
  }
  const legacy = state.tideCharge && state.tideCharge[i];
  if (legacy instanceof Decimal && !legacy.isNegative() && !legacy.isZero()) {
    const cap = tideCapacity(state, i);
    if (cap.gt(0)) return Math.min(1, legacy.div(cap).toNumber() || 0);
  }
  return 0;
}

/** Flux impounded in tier `i`'s basin right now: fill fraction x capacity. */
export function tideChargeOf(state, i) {
  const cap = tideCapacity(state, i);
  if (cap.isZero()) return D(0);
  const frac = tideFillOf(state, i);
  return frac >= 1 ? cap : cap.mul(D(frac));
}

/** Raw Flux diverted by tier `i`'s filling basin this tick. */
export function tideDivertedFlux(state, i) {
  if (!tidesUnlocked(state)) return D(0);
  if (!state.gens[i] || C.GENERATORS[i].flux <= 0) return D(0);
  if (tideFillOf(state, i) >= 1) return D(0);
  return genFluxOutput(state, i).mul(C.TIDE_FLUX_FRACTION);
}

/** Total raw Flux diverted by every filling basin. */
function tideTotalDivertedFlux(state) {
  if (!tidesUnlocked(state)) return D(0);
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (!state.gens[i]) continue;
    total = total.add(tideDivertedFlux(state, i));
  }
  return total;
}

const TIDE_TIER_MULT = Array.from(
  { length: C.GEN_COUNT },
  (_, i) => D(C.TIDE_TIER_MULT).pow(i)
);
const TIDE_AETHER_PRICE = new Map();
const TIDE_FLUX_PRICE = new Map();
const TIDE_RESONANCE_PRICE = new Map();

/** Triple price of damming tier `i`'s next Tide level. */
export function tideCost(state, i) {
  assertGenerator(i);
  if (!tidesUnlocked(state)) return { aether: D(0), flux: D(0), resonance: D(0) };
  const level = tideLevel(state, i);
  return {
    aether: D(C.TIDE_AETHER_BASE)
      .mul(cachedPow(TIDE_AETHER_PRICE, 1024, `a|${level}`, C.TIDE_AETHER_MULT, level))
      .mul(TIDE_TIER_MULT[i]),
    flux: tideCapacity(state, i)
      .mul(cachedPow(TIDE_FLUX_PRICE, 1024, `f|${level}`, C.TIDE_FLUX_BASE_MULT, level)),
    resonance: D(C.TIDE_RESONANCE_BASE)
      .mul(cachedPow(TIDE_RESONANCE_PRICE, 1024, `r|${level}`, C.TIDE_RESONANCE_MULT, level))
      .mul(TIDE_TIER_MULT[i]),
  };
}

/**
 * Banked Flux a dam must draw. The full basin has already impounded its own
 * Flux, so the basin pays the first `charge` of the Flux price and the bank
 * covers only the excess. Level 0 is therefore paid by the basin alone, while
 * the geometric Flux price still has to be earned from banked Flux at depth.
 */
export function tideBankFlux(state, i) {
  const cost = tideCost(state, i).flux;
  const fromBasin = Decimal.min(cost, tideChargeOf(state, i));
  return cost.sub(fromBasin);
}

// Basin fill never holds a reset: it survives shallow resets by construction
// (see `tideFillOf`), so reset tempo is the player's free choice again.

/** Full basin and all three balances, checked atomically before any charge. */
export function canTide(state, i) {
  assertGenerator(i);
  if (!tidesUnlocked(state) || tideLevel(state, i) >= C.TIDE_MAX_LEVELS) return false;
  if (!state.gens[i] || C.GENERATORS[i].flux <= 0) return false;
  if (tideChargeOf(state, i).lt(tideCapacity(state, i))) return false;
  const cost = tideCost(state, i);
  return state.aether.gte(cost.aether) &&
    state.flux.gte(tideBankFlux(state, i)) &&
    state.resonance.gte(cost.resonance);
}

/** Dam one full basin on tier `i`, paying Aether, Flux and Resonance atomically. */
export function buyTide(state, i) {
  assertGenerator(i);
  if (!tidesUnlocked(state)) return { ok: false, reason: "locked" };
  if (tideLevel(state, i) >= C.TIDE_MAX_LEVELS) return { ok: false, reason: "cap" };
  if (!state.gens[i] || C.GENERATORS[i].flux <= 0) return { ok: false, reason: "empty" };
  if (tideChargeOf(state, i).lt(tideCapacity(state, i))) return { ok: false, reason: "charge" };
  const cost = tideCost(state, i);
  const bankFlux = tideBankFlux(state, i);
  if (state.aether.lt(cost.aether) || state.flux.lt(bankFlux) ||
      state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "flux", bankFlux);
  charge(state, "resonance", cost.resonance);
  if (!Array.isArray(state.tides)) state.tides = new Array(C.GEN_COUNT).fill(0);
  state.tides[i] = tideLevel(state, i) + 1;
  if (!Array.isArray(state.tideFill)) state.tideFill = new Array(C.GEN_COUNT).fill(0);
  state.tideFill[i] = 0;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.tides = 1;
  return { ok: true, cost };
}

/** Total installed Tide levels and number of tiers with at least one level. */
export function tideTotal(state) {
  const track = state.tides;
  if (!Array.isArray(track)) return 0;
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) total += tideLevel(state, i);
  return total;
}

export function tideTiers(state) {
  const track = state.tides;
  if (!Array.isArray(track)) return 0;
  let n = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) if (safeCounter(track[i]) > 0) n++;
  return n;
}

/** Number of live basins that are full and ready to dam. */
export function tideReadyCount(state) {
  if (!tidesUnlocked(state)) return 0;
  let n = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (!state.gens[i] || C.GENERATORS[i].flux <= 0) continue;
    if (tideFillOf(state, i) >= 1) n++;
  }
  return n;
}

/**
 * Return the price only when the Tidal Relay may dam out of reserve, so an
 * idle basin never drains the Flux and Aether banks that generators need.
 */
function tideReserveCost(state, i) {
  if (!canTide(state, i)) return null;
  const cost = tideCost(state, i);
  if (cost.aether.mul(C.TIDE_RELAY_AETHER_RESERVE).gt(state.aether)) return null;
  const bankFlux = tideBankFlux(state, i);
  if (bankFlux.mul(C.TIDE_RELAY_FLUX_RESERVE).gt(state.flux)) return null;
  if (cost.resonance.mul(C.TIDE_RELAY_RESONANCE_RESERVE).gt(state.resonance)) return null;
  return cost;
}

// ---- Aetheric Overdrive (run-scoped purchase heat) -------------------------
//
// Spending Aether on a tier heats it. Heat is the run-scoped opposite of Tide
// fill: it decays every tick and is wiped by every reset, so a hot tier is a
// fire the player keeps feeding *this* run by concentrating purchases there,
// while spreading purchases lets every tier cool. The multiplier
// `1 + HEAT_POWER * sqrt(heat)` is bounded at x5 (heat cap 100), so the
// exponential unit price and deep-stack surcharge always outrun it — heat
// changes *where* the next aether goes, never whether the wall exists.

/** Overdrive opens at the first Transcendence and stays disclosed thereafter. */
export function overdriveUnlocked(state) {
  return state.trans >= C.OVERDRIVE_UNLOCK_TRANSCEND ||
    !!(state.unlocks && state.unlocks.overdrive) ||
    !!(state.echoTotal && state.echoTotal.gt(0)) ||
    !!(state.echoes && state.echoes.gt(0));
}

/** Heat points banked on tier `i` (0 before Overdrive is earned). */
export function heatOf(state, i) {
  assertGenerator(i);
  if (!overdriveUnlocked(state)) return 0;
  const v = state.heat && state.heat[i];
  return typeof v === "number" && Number.isFinite(v) && v > 0
    ? Math.min(C.HEAT_MAX, v)
    : 0;
}

/** Aether multiplier from tier `i`'s heat; x1 cold or not yet earned. */
export function overdriveMult(state, i) {
  const heat = heatOf(state, i);
  return heat === 0 ? Decimal.ONE : D(1).add(D(C.HEAT_POWER * Math.sqrt(heat)));
}

/** Total heat across tiers and the strongest multiplier on the ladder. */
export function heatTotal(state) {
  let total = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) total += heatOf(state, i);
  return total;
}

export function overdriveBestMult(state) {
  let best = Decimal.ONE;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const m = overdriveMult(state, i);
    if (m.gt(best)) best = m;
  }
  return best;
}

/** Bank heat from an Aether purchase on tier `i`; inert before the unlock. */
function addHeat(state, i, amount) {
  if (!overdriveUnlocked(state) || !(amount > 0)) return;
  if (!Array.isArray(state.heat)) state.heat = new Array(C.GEN_COUNT).fill(0);
  state.heat[i] = Math.min(C.HEAT_MAX, heatOf(state, i) + amount);
}

// ---- Aetheric Vigil (deep-cycle timing layer) -----------------------------
// The vigil is a *dark watch*: while it is lit, Aether output is dimmed, but the
// watch it keeps raises the Thunder that every deep reset (Unbinding and
// deeper) pays. Watch grows one second per second while lit, caps at
// VIGIL_WATCH_CAP and fades at VIGIL_FADE_PER_SECOND once broken, so the bonus
// only exists while the darkness is kept. The reset that spends the Thunder
// consumes the watch and banks the kept seconds into the permanent `umbral`
// record, which raises the Thunder ceiling by one step per doubling. Nothing is
// banked twice: two deep resets can never split one watch.

/** The vigil opens at the first Realization and stays disclosed thereafter. */
export function vigilUnlocked(state) {
  return state.realize >= C.VIGIL_UNLOCK_REALIZE ||
    !!(state.unlocks && state.unlocks.vigil) ||
    !!(state.novaTotal && state.novaTotal.gt(0)) ||
    !!(state.novae && state.novae.gt(0));
}

/** Seconds of watch kept right now, clamped to the cap (0 before the unlock). */
export function watchOf(state) {
  if (!vigilUnlocked(state)) return 0;
  const v = state.watch;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return 0;
  return Math.min(C.VIGIL_WATCH_CAP, v);
}

/** Nightfall tier: one per doubling of the lifetime `umbral` record. */
export function vigilTier(state) {
  const umbral = safeCounter(state.umbral);
  if (umbral <= 0) return 0;
  const tier = Math.floor(Math.log2(1 + umbral / C.VIGIL_TIER_SECONDS));
  return Math.max(0, Math.min(C.VIGIL_MAX_TIER, tier));
}

/** Ceiling of the Thunder multiplier at this Nightfall tier. */
export function vigilThunderMax(state) {
  return D(C.VIGIL_THUNDER_BASE).add(vigilTier(state) * C.VIGIL_THUNDER_PER_TIER);
}

/** 0..1 share of the watch cap currently kept. */
export function vigilWatchFrac(state) {
  return watchOf(state) / C.VIGIL_WATCH_CAP;
}

/** Deep-reset reward multiplier: x1 bright, up to `vigilThunderMax` at the cap. */
export function vigilThunder(state) {
  if (!vigilUnlocked(state)) return Decimal.ONE;
  const max = vigilThunderMax(state);
  return Decimal.ONE.add(max.sub(1).mul(vigilWatchFrac(state)));
}

export function vigilLit(state) {
  return vigilUnlocked(state) && state.vigilLit === 1;
}

/** Aether multiplier paid for the darkness: x1 bright, down to x0.4 at the cap. */
export function vigilAetherMult(state) {
  if (!vigilLit(state)) return Decimal.ONE;
  return D(1 - C.VIGIL_DIM_MAX * vigilWatchFrac(state));
}

/** Light the vigil. Idempotent; refused before the layer is earned. */
export function lightVigil(state) {
  if (!vigilUnlocked(state)) return { ok: false, reason: "locked" };
  if (vigilLit(state)) return { ok: false, reason: "lit" };
  state.vigilLit = 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.vigil = 1;
  return { ok: true };
}

/** Break the vigil: the watch starts fading instead of growing. */
export function breakVigil(state) {
  if (!vigilLit(state)) return { ok: false, reason: "bright" };
  state.vigilLit = 0;
  return { ok: true };
}

/** Tick hook: grow the watch while lit, fade it while broken. */
function advanceVigil(state, dt) {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  if (!vigilUnlocked(state)) {
    state.watch = 0;
    state.vigilLit = 0;
    return;
  }
  const cur = watchOf(state);
  state.watch = vigilLit(state)
    ? Math.min(C.VIGIL_WATCH_CAP, cur + dt)
    : Math.max(0, cur - C.VIGIL_FADE_PER_SECOND * dt);
}

/**
 * Deep resets call this the instant their reward is fixed: bank the kept watch
 * into the permanent record, extinguish the vigil and return the Thunder that
 * the payout was multiplied by. Shallow resets never call it — a player keeps
 * farming Ascensions under the same dark watch.
 */
export function claimVigil(state) {
  if (!vigilUnlocked(state)) {
    state.watch = 0;
    state.vigilLit = 0;
    return Decimal.ONE;
  }
  const thunder = vigilThunder(state);
  const kept = Math.floor(watchOf(state));
  if (kept > 0) {
    state.umbral = Math.min(Number.MAX_SAFE_INTEGER, safeCounter(state.umbral) + kept);
  }
  state.watch = 0;
  state.vigilLit = 0;
  return thunder;
}

// ---- Aetheric Constellation (permanent breadth-pattern layer) --------------
//
// The first permanent layer that prices the *shape* of the generator ladder
// instead of one more row of it. Each tier is a star; a star burns only while
// its count sits inside `constellationBand` decades-of-units of the brightest
// running tier, and the lit stars add `(i + 1) x (1 + depth_i)` to the star
// weight, which multiplies all Aether. Nothing about the shape is stored: the
// pattern is derived from live counts, so any reset that empties the ladder
// returns the sky to darkness and the player rebuilds it — with Aetheric Seeds
// already inside the band and Convection already deepening the stars.

/** The Constellation is revealed by the first Confluence and never re-locks. */
export function constellationUnlocked(state) {
  return state.confluence >= C.CONSTELLATION_UNLOCK_CONFLUENCE ||
    !!(state.unlocks && state.unlocks.constellation) ||
    !!(state.aeonTotal && state.aeonTotal.gt(0)) || !!(state.aeons && state.aeons.gt(0));
}

/** Width of the band, in "brightest tier count" units, widened by the Breadth voice. */
export function constellationBand(state) {
  return C.CONSTELLATION_BAND + C.CONSTELLATION_BAND_STEP * synthesisLevel(state, 0);
}

/** A tier's unit count, tolerant of a short, fractional or tampered save. */
function constellationCount(state, i) {
  const n = Number(state.gens && state.gens[i]);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Count of the brightest running tier; an override prices a marginal unit. */
function brightestCount(state, overrideIndex = -1, overrideCount = 0) {
  let max = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const n = i === overrideIndex ? overrideCount : constellationCount(state, i);
    if (n > max) max = n;
  }
  return max;
}

/**
 * Star weight: `sum (i + 1) x (1 + depth_i)` over every tier inside the band,
 * or 0 while the layer is locked. The override pair lets the marginal helpers
 * value "one more unit of tier i" — including a unit that raises the band bar
 * and dims the tail — without mutating state.
 */
export function starWeight(state, overrideIndex = -1, overrideCount = 0) {
  if (!constellationUnlocked(state)) return 0;
  const band = constellationBand(state);
  if (!(band > 0) || !Number.isFinite(band)) return 0;
  const brightest = brightestCount(state, overrideIndex, overrideCount);
  if (brightest <= 0) return 0;
  let weight = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const count = i === overrideIndex ? overrideCount : constellationCount(state, i);
    if (count <= 0 || count * band < brightest) continue;
    weight += (i + 1) * (1 + convectionDepth(state, i));
  }
  return weight;
}

/** Number of lit stars right now (0 while the layer is locked). */
export function constellationStars(state) {
  if (!constellationUnlocked(state)) return 0;
  const band = constellationBand(state);
  const brightest = brightestCount(state);
  if (!(band > 0) || brightest <= 0) return 0;
  let stars = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const count = constellationCount(state, i);
    if (count > 0 && count * band >= brightest) stars++;
  }
  return stars;
}

/** Breadth voice term of the Synthesis chord (x1 while locked, empty or uncharged). */
export function constellationMult(state) {
  return synthesisVoiceTerm(state, 0);
}

/**
 * Relative Aether value of one more unit of tier `i`. The star weight only
 * moves when that unit lights a star or raises the band bar, so a purchase
 * inside a band is exactly neutral and a purchase that dims the tail is priced
 * as the loss it is. Used by `genMarginalAether`, so relays, the UI ranking and
 * the simulator route for the pattern instead of blindly stacking one tier.
 */
export function constellationMarginal(state, i) {
  if (!constellationUnlocked(state) || !(synthesisLevel(state, 0) > 0)) return Decimal.ONE;
  // Frame-budget guard: a unit that lands inside an already-lit band on a tier
  // that is not the brightest cannot move the weight at all, so the common case
  // in the relay loop is one bounded scan instead of two log-space sums.
  const band = constellationBand(state);
  const count = constellationCount(state, i);
  const brightest = brightestCount(state);
  const lit = count > 0 && count * band >= brightest;
  if (lit && count < brightest) return Decimal.ONE;
  const before = synthesisVoiceTerm(state, 0);
  const after = synthesisVoiceTerm(state, 0, starWeight(state, i, count + 1));
  if (before.eq(after)) return Decimal.ONE;
  return after.div(before);
}

/** Units tier `i` still needs to light inside the current band (0 = lit). */
export function constellationUnitsNeeded(state, i) {
  assertGenerator(i);
  if (!constellationUnlocked(state)) return 0;
  const band = constellationBand(state);
  const brightest = brightestCount(state);
  if (!(band > 0) || brightest <= 0) return 0;
  const need = Math.max(1, Math.ceil(brightest / band));
  const count = constellationCount(state, i);
  return count >= need ? 0 : need - count;
}

// ---- Aetheric Meridian (permanent crowned-peak layer) ----------------------
//
// The Constellation pays for breadth: every tier inside one band of the
// brightest is a star. The Meridian pays for the opposite shape — the single
// brightest running tier is crowned, and its stack depth spills into all
// Aether. The two layers pull purchase routing in opposite directions: pouring
// units into the head raises the band bar and dims the tail stars, while
// spreading units to keep the sky lit leaves the crown on a shallow tier.
// Nothing about the crown is stored: it is derived from live counts, so any
// reset that empties the ladder uncrowns the peak and the run crowns it again.
// The only persisted field is the permanent Meridian level ladder, which
// scales the crown's depth into the multiplier.

/** The Meridian is revealed by the first Apotheosis and never re-locks. */
export function meridianUnlocked(state) {
  return state.apotheosis >= C.MERIDIAN_UNLOCK_APOTHEOSIS ||
    !!(state.unlocks && state.unlocks.meridian) ||
    !!(state.luminaryTotal && state.luminaryTotal.gt(0)) || !!(state.luminaries && state.luminaries.gt(0));
}

/** Installed Crown voice levels (the former Meridian ladder). */
export function meridianLevels(state) {
  return synthesisLevel(state, 1);
}

/**
 * Index of the crowned tier: the brightest running tier (first maximum wins
 * ties), or -1 while the layer is locked or the ladder is empty. An override
 * pair lets the marginal helper price "one more unit of tier i" — including a
 * unit that takes the crown from the current peak — without mutating state.
 */
export function meridianTier(state, overrideIndex = -1, overrideCount = 0) {
  if (!meridianUnlocked(state)) return -1;
  let best = -1;
  let bestCount = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const n = i === overrideIndex ? overrideCount : constellationCount(state, i);
    if (n > bestCount) {
      bestCount = n;
      best = i;
    }
  }
  return best;
}

/**
 * Crown depth: `1 + Convection depth` of the crowned tier, or 0 while the
 * layer is locked or the ladder is empty. Depth is stack depth, not unit
 * count, so the crown rewards a deep peak rather than a merely large one.
 */
export function meridianDepth(state, overrideIndex = -1, overrideCount = 0) {
  const tier = meridianTier(state, overrideIndex, overrideCount);
  if (tier < 0) return 0;
  return 1 + convectionDepth(state, tier);
}

/** Crown voice term of the Synthesis chord (x1 while locked, level-less or empty). */
export function meridianMult(state) {
  return synthesisVoiceTerm(state, 1);
}

/**
 * Relative Aether value of one more unit of tier `i`. The crown only moves
 * when that unit takes the peak from the current tier, so a purchase inside
 * the crowned tier is exactly neutral and a purchase that crowns a deeper
 * tier is priced as the gain it is. Used by `genMarginalAether`, so relays,
 * the UI ranking and the simulator route for the peak instead of blindly
 * stacking the head.
 */
export function meridianMarginal(state, i) {
  if (!meridianUnlocked(state) || !(synthesisLevel(state, 1) > 0)) return Decimal.ONE;
  const count = constellationCount(state, i);
  const tier = meridianTier(state);
  // Frame-budget guard: a unit that neither is the crowned tier nor overtakes
  // its count cannot move the depth at all, so the common case is one bounded
  // scan. A count tie is NOT skipped: a deeper stack can take the crown on a
  // tie, because the first maximum wins ties.
  if (tier >= 0 && i !== tier && count + 1 < constellationCount(state, tier)) return Decimal.ONE;
  const before = synthesisVoiceTerm(state, 1);
  const after = synthesisVoiceTerm(state, 1, null, meridianDepth(state, i, count + 1));
  if (before.eq(after)) return Decimal.ONE;
  return after.div(before);
}

// ---- Aetheric Reservoir (impounded Flux) ----------------------------------
// Banked Flux is a reservoir: its log-depth spills into all Aether, scaled by
// the permanent Reservoir level ladder. Depth is `log10(1 + banked Flux)`, so
// a googology-scale stockpile costs one logarithm and can never overflow.
// Spending Flux (Amplifiers, Capacitors, Tide dams, Condense) shallows the
// reservoir; holding deepens it. The reward is linear in depth and levels,
// never in Flux count, so value per price falls as the stockpile deepens.
// Flux itself is never multiplied, so the reservoir cannot bootstrap its own
// input. The depth is derived from the live bank and never serialized: every
// reset that wipes Flux empties the reservoir, and the next run refills it.

export function reservoirUnlocked(state) {
  return state.trans >= C.RESERVOIR_UNLOCK_TRANSCEND ||
    !!(state.unlocks && state.unlocks.reservoir) ||
    !!(state.echoTotal && state.echoTotal.gt(0)) ||
    !!(state.echoes && state.echoes.gt(0));
}

/** Installed Depth voice levels (the former Reservoir ladder). */
export function reservoirLevels(state) {
  return synthesisLevel(state, 2);
}

/**
 * Impounded depth: `log10(1 + banked Flux)`, or 0 while locked or empty.
 * Computed in log space from the Decimal exponent, so a googology-scale
 * stockpile costs one logarithm and can never reach Infinity. A tampered
 * nested-exponent bank is clamped to RESERVOIR_DEPTH_MAX.
 */
export function reservoirDepth(state) {
  if (!reservoirUnlocked(state)) return 0;
  const flux = state.flux;
  if (!flux || flux.isZero() || flux.isNegative()) return 0;
  const depth = flux.log10().toNumber();
  if (!Number.isFinite(depth)) return C.RESERVOIR_DEPTH_MAX;
  if (depth <= 0) return 0;
  return Math.min(C.RESERVOIR_DEPTH_MAX, depth);
}

/** Depth voice term of the Synthesis chord (x1 while locked, level-less or empty). */
export function reservoirMult(state) {
  return synthesisVoiceTerm(state, 2);
}

// ---- Aetheric Synthesis (shared four-voice shape ladder) -------------------
// Late-game shape used to be priced by three fixed five-rung Aether ladders
// (Lens, Meridian levels, Reservoir levels) that fit the same mathematical
// role and were all bought in a single pass at the unlock depth. They are now
// four voices of one chord with a shared, live-anchored price:
//   0 Breadth — log10(1 + starWeight), widens the Constellation band
//   1 Crown   — log10(1 + crownDepth)
//   2 Depth   — log10(1 + reservoirDepth)
//   3 Watch   — log10(1 + umbral), the permanent kept-watch record
// Charging any voice raises the price of every voice, so each charge is a real
// routing choice; the multiplicative chord rewards balancing the voices.

/** Synthesis opens at the first Transcendence and never re-locks. */
export function synthesisUnlocked(state) {
  return state.trans >= C.SYNTHESIS_UNLOCK_TRANSCEND ||
    !!(state.unlocks && state.unlocks.synthesis) ||
    !!(state.echoTotal && state.echoTotal.gt(0)) ||
    !!(state.echoes && state.echoes.gt(0));
}

/** Voice levels, tolerant of short, fractional or tampered arrays. */
export function synthesisLevel(state, voice) {
  if (!Number.isInteger(voice) || voice < 0 || voice >= C.SYNTHESIS_VOICE_COUNT) {
    throw new RangeError(`synthesis voice ${voice}`);
  }
  const arr = state.synthesis;
  if (!Array.isArray(arr)) return 0;
  const level = safeCounter(arr[voice]);
  return Math.min(C.SYNTHESIS_VOICE_MAX_LEVELS, level);
}

/** Total charges across all voices, capped for tamper safety. */
export function synthesisCharges(state) {
  const arr = state.synthesis;
  if (!Array.isArray(arr)) return 0;
  let total = 0;
  for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) total += synthesisLevel(state, v);
  return Math.min(C.SYNTHESIS_MAX_CHARGES, total);
}

/** A voice stays inert until its own discovery flag is earned. */
export function synthesisVoiceUnlocked(state, voice) {
  if (voice === 0) return constellationUnlocked(state);
  if (voice === 1) return meridianUnlocked(state);
  if (voice === 2) return reservoirUnlocked(state);
  if (voice === 3) return vigilUnlocked(state);
  return false;
}

/** Bounded log10(1 + q) of a derived shape quantity; never NaN or Infinity. */
function shapeIntensity(q) {
  const n = Number(q);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(C.SYNTHESIS_INTENSITY_MAX, Math.log10(1 + n));
}

/**
 * Log-intensity of one voice, derived from live shape and never serialized.
 * Overrides let the marginal helpers price how a generator purchase moves the
 * Breadth or Crown voice without mutating state.
 */
export function synthesisIntensity(state, voice, starOverride = null, depthOverride = null) {
  if (!synthesisVoiceUnlocked(state, voice)) return 0;
  if (voice === 0) return shapeIntensity(starOverride === null ? starWeight(state) : starOverride);
  if (voice === 1) return shapeIntensity(depthOverride === null ? meridianDepth(state) : depthOverride);
  if (voice === 2) return shapeIntensity(reservoirDepth(state));
  return shapeIntensity(safeCounter(state.umbral));
}

/** Multiplier contributed by one voice of the chord. */
export function synthesisVoiceTerm(state, voice, starOverride = null, depthOverride = null) {
  if (!synthesisUnlocked(state)) return Decimal.ONE;
  const level = synthesisLevel(state, voice);
  const intensity = synthesisIntensity(state, voice, starOverride, depthOverride);
  if (!(level > 0) || !(intensity > 0)) return Decimal.ONE;
  return Decimal.ONE.add(D(C.SYNTHESIS_POWER * level * intensity));
}

/** The full chord: one factor per voice, the sole shape multiplier in globalMult. */
export function synthesisMult(state) {
  if (!synthesisUnlocked(state)) return Decimal.ONE;
  let total = Decimal.ONE;
  for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
    total = total.mul(synthesisVoiceTerm(state, v));
  }
  return total;
}

/**
 * Live price anchor: one millionth of the deepest tier's live unit price with
 * a fixed floor. Unlike the retired fixed-price ladders, this paces each charge
 * against the stack the player actually built, and never collapses to zero.
 */
export function synthesisAnchor(state) {
  const deep = genUnitCost(state, C.GEN_COUNT - 1);
  return Decimal.max(D(C.SYNTHESIS_AETHER_BASE), deep.div(C.SYNTHESIS_ANCHOR_DIVISOR));
}

/** Aether price of the next Synthesis charge (0 once the charge cap is reached). */
export function synthesisCost(state) {
  const charges = synthesisCharges(state);
  if (charges >= C.SYNTHESIS_MAX_CHARGES) return D(0);
  return synthesisAnchor(state).mul(D(C.SYNTHESIS_CHARGE_MULT).pow(charges));
}

export function canSynthesis(state, voice) {
  if (!synthesisUnlocked(state)) return false;
  if (!Number.isInteger(voice) || voice < 0 || voice >= C.SYNTHESIS_VOICE_COUNT) return false;
  if (!synthesisVoiceUnlocked(state, voice)) return false;
  if (synthesisLevel(state, voice) >= C.SYNTHESIS_VOICE_MAX_LEVELS) return false;
  if (synthesisCharges(state) >= C.SYNTHESIS_MAX_CHARGES) return false;
  return state.aether.gte(synthesisCost(state));
}

/**
 * Charge one Synthesis voice from the primary currency. The level only scales
 * its derived shape into the chord; it never writes a count, a star, a crown,
 * a bank or a multiplier, so every shape it amplifies still has to be earned.
 */
export function buySynthesis(state, voice) {
  if (!synthesisUnlocked(state)) return { ok: false, reason: "locked" };
  if (!Number.isInteger(voice) || voice < 0 || voice >= C.SYNTHESIS_VOICE_COUNT) {
    return { ok: false, reason: "voice" };
  }
  if (!synthesisVoiceUnlocked(state, voice)) return { ok: false, reason: "voiceLocked" };
  if (synthesisLevel(state, voice) >= C.SYNTHESIS_VOICE_MAX_LEVELS) return { ok: false, reason: "max" };
  if (synthesisCharges(state) >= C.SYNTHESIS_MAX_CHARGES) return { ok: false, reason: "max" };
  const cost = synthesisCost(state);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  state.aether = state.aether.sub(cost);
  if (!Array.isArray(state.synthesis)) {
    state.synthesis = new Array(C.SYNTHESIS_VOICE_COUNT).fill(0);
  }
  state.synthesis[voice] = synthesisLevel(state, voice) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.synthesis = 1;
  return { ok: true, cost };
}

// ---- Aetheric Continuance (unbroken-run inheritance) ----------------------
// Convergence turns the run every couple of minutes. Continuance is the
// permanent ward that turns that churn into inheritance: each level carries a
// fraction of the run's actual generator counts into the next run (merged with
// Aetheric Seeds' flat plantings by keeping the greater count) and banks one
// epoch ledger per completed run.
// The carry is derived from live counts, so pushing a tier high this run gives
// it a lasting foothold next run; the epoch ledger is a permanent Aether factor.

/** Continuance opens at the first Convergence and never re-locks. */
export function continuanceUnlocked(state) {
  return state.conv >= C.CONTINUANCE_UNLOCK_CONVERGENCE ||
    !!(state.unlocks && state.unlocks.continuance) ||
    !!(state.axiomTotal && state.axiomTotal.gt(0)) ||
    !!(state.axioms && state.axioms.gt(0));
}

/** Installed ward levels, tolerant of short or tampered saves. */
export function continuanceLevel(state) {
  return Math.min(C.CONTINUANCE_MAX_LEVELS, safeCounter(state.continuance));
}

/** Permanent banked epoch ledger, clamped against tampering. */
export function continuanceEpochs(state) {
  return Math.min(C.CONTINUANCE_EPOCH_MAX, safeCounter(state.epochs));
}

/** Fraction of each tier's run-end units carried across the reset. */
export function continuanceCarry(state) {
  if (!continuanceUnlocked(state)) return 0;
  return Math.min(1, C.CONTINUANCE_CARRY_PER_LEVEL * continuanceLevel(state));
}

/**
 * Ephemeris is the focus sub-layer of Continuance. A ward is required for the
 * actual transfer; a persisted disclosure flag may reveal the panel after a
 * deeper reset, but cannot mint focus without an installed ward.
 */
export function ephemerisUnlocked(state) {
  return continuanceLevel(state) >= C.EPHEMERIS_UNLOCK_WARD ||
    !!(state.unlocks && state.unlocks.ephemeris && continuanceUnlocked(state));
}

/** Zero means broadcast; 1…GEN_COUNT names the one-based focused tier. */
export function continuanceFocusTier(state) {
  return Math.min(C.GEN_COUNT, safeCounter(state.continuanceFocus));
}

/** Running tiers that can receive a meaningful focus transfer right now. */
export function continuanceFocusCandidates(state) {
  const out = [];
  if (continuanceLevel(state) < C.EPHEMERIS_UNLOCK_WARD || continuanceCarry(state) <= 0) return out;
  if (!Array.isArray(state.gens)) return out;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    const count = Number(state.gens[i]);
    if (Number.isFinite(count) && count > 0) out.push(i);
  }
  return out;
}

/**
 * Project the counts that Continuance will carry into the next run.
 *
 * The optional `focus` argument is a preview override; normal reset and UI
 * calls use the armed one-shot instruction. With focus zero this is exactly
 * the old uniform carry. With a focus, each other tier gives up 25% of its
 * carried units (rounded down) and the focused tier receives the sum. The
 * operation conserves the carried total exactly: integer floors leave the
 * fractional portion behind, and the existing count cap limits movement rather
 * than deleting any excess.
 */
export function continuanceInherited(state, carry = continuanceCarry(state), focus = continuanceFocusTier(state)) {
  const fraction = Number.isFinite(carry) ? Math.max(0, Math.min(1, carry)) : 0;
  const base = Array.from({ length: C.GEN_COUNT }, (_, i) => {
    const count = Array.isArray(state.gens) ? Number(state.gens[i]) : 0;
    if (!Number.isFinite(count) || count <= 0 || fraction <= 0) return 0;
    return Math.min(MAX_GEN_COUNT, Math.floor(count * fraction));
  });
  const tier = Math.min(C.GEN_COUNT, Math.max(0, Math.floor(Number(focus) || 0)));
  if (tier === 0 || fraction <= 0 || continuanceLevel(state) < C.EPHEMERIS_UNLOCK_WARD) return base;
  const target = tier - 1;
  if (!continuanceFocusCandidates(state).includes(target)) return base;
  const next = base.slice();
  let requested = 0;
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (i !== target) requested += Math.floor(base[i] * C.EPHEMERIS_TRANSFER_FRACTION);
  }
  // The existing count cap limits the transfer, not the source stacks. Take
  // only what fits (in tier order); any unaccepted portion remains behind so
  // focusing can never delete carried units at the cap.
  let remaining = Math.min(requested, Math.max(0, MAX_GEN_COUNT - next[target]));
  let moved = 0;
  for (let i = 0; i < C.GEN_COUNT && remaining > 0; i++) {
    if (i === target) continue;
    const portion = Math.min(Math.floor(base[i] * C.EPHEMERIS_TRANSFER_FRACTION), remaining);
    next[i] -= portion;
    moved += portion;
    remaining -= portion;
  }
  next[target] += moved;
  return next;
}

/** Units moved into the focused tier by the current projection. */
export function continuanceFocusTransfer(state, focus = continuanceFocusTier(state)) {
  const tier = Math.min(C.GEN_COUNT, Math.max(0, Math.floor(Number(focus) || 0)));
  if (tier === 0) return 0;
  const carry = continuanceCarry(state);
  const broadcast = continuanceInherited(state, carry, 0);
  const focused = continuanceInherited(state, carry, tier);
  return Math.max(0, (focused[tier - 1] || 0) - (broadcast[tier - 1] || 0));
}

/** Arm one running tier for the next reset; zero restores uniform broadcast. */
export function setContinuanceFocus(state, tier) {
  if (!ephemerisUnlocked(state) || continuanceLevel(state) < C.EPHEMERIS_UNLOCK_WARD) {
    return { ok: false, reason: "locked" };
  }
  const value = Number(tier);
  if (!Number.isInteger(value) || value < 0 || value > C.GEN_COUNT) {
    return { ok: false, reason: "tier" };
  }
  if (value > 0 && !continuanceFocusCandidates(state).includes(value - 1)) {
    return { ok: false, reason: "eligible" };
  }
  state.continuanceFocus = value;
  return { ok: true, tier: value };
}

export function broadcastContinuance(state) {
  return setContinuanceFocus(state, 0);
}

/** Permanent Aether multiplier from banked epochs, linear in the ledger. */
export function continuanceEpochMult(state) {
  if (!continuanceUnlocked(state)) return Decimal.ONE;
  const epochs = continuanceEpochs(state);
  return epochs > 0 ? D(1).add(D(C.CONTINUANCE_EPOCH_POWER * epochs)) : Decimal.ONE;
}

/** Epochs one completed run will bank, from its unbroken duration and ward. */
export function continuanceEpochGain(state) {
  const level = continuanceLevel(state);
  if (!continuanceUnlocked(state) || !(level > 0)) return 0;
  const seconds = safeDuration(state.runSeconds);
  // A zero-length reset is not an unbroken run and must not mint free epochs.
  if (!(seconds > 0)) return 0;
  const depth = 1 + Math.floor(Math.log10(1 + seconds / C.CONTINUANCE_EPOCH_TIME_SCALE));
  return level * depth;
}

/** Geometric dual price of the next ward level; zero once at the cap. */
export function continuanceCost(state) {
  const level = continuanceLevel(state);
  if (level >= C.CONTINUANCE_MAX_LEVELS) return { aether: D(0), axioms: D(0) };
  return {
    aether: D(C.CONTINUANCE_AETHER_BASE).mul(D(C.CONTINUANCE_AETHER_MULT).pow(level)),
    axioms: D(C.CONTINUANCE_AXIOM_BASE).mul(D(C.CONTINUANCE_AXIOM_MULT).pow(level)),
  };
}

export function canContinuance(state) {
  const level = continuanceLevel(state);
  if (!continuanceUnlocked(state) || level >= C.CONTINUANCE_MAX_LEVELS) return false;
  const cost = continuanceCost(state);
  return state.aether.gte(cost.aether) && state.axioms.gte(cost.axioms);
}

/** Charge one ward level atomically in Aether and Axioms. */
export function buyContinuance(state) {
  if (!continuanceUnlocked(state)) return { ok: false, reason: "locked" };
  if (continuanceLevel(state) >= C.CONTINUANCE_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = continuanceCost(state);
  if (state.aether.lt(cost.aether) || state.axioms.lt(cost.axioms)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "axioms", cost.axioms);
  state.continuance = continuanceLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.continuance = 1;
  state.unlocks.ephemeris = 1;
  return { ok: true, cost };
}

// ---- Aetheric Palimpsest (Upgrade-depth echo across Convergence) ----------
// The second inscription: counts are Continuance's, depth is the Palimpsest's.
// Installing levels lets a Convergence echo a bounded, floored slice of the
// outgoing run's Upgrade levels into the incoming run (see config.js). The
// echo is read from live `upg` before the wipe, is always strictly smaller
// than the stack it came from, and re-echoing an untouched echo decays, so
// inscription can never compound itself for free.

/**
 * Palimpsest disclosure. A deeper ward (two installed Continuance levels)
 * reveals it; a persisted flag may keep the panel visible after cycle evidence
 * is wiped, exactly like Ephemeris, but cannot spend without the ward.
 */
export function palimpsestUnlocked(state) {
  return continuanceLevel(state) >= C.PALIMPSEPT_UNLOCK_WARD ||
    !!(state.unlocks && state.unlocks.palimpsest && continuanceUnlocked(state));
}

/** Installed inscription levels, tolerant of short or tampered saves. */
export function palimpsestLevel(state) {
  return Math.min(C.PALIMPSEPT_MAX_LEVELS, safeCounter(state.palimpsest));
}

/** Fraction of each tier's Upgrade stack echoed across a Convergence. */
export function palimpsestEchoFraction(state) {
  if (!palimpsestUnlocked(state)) return 0;
  if (continuanceLevel(state) < C.PALIMPSEPT_UNLOCK_WARD) return 0;
  return Math.min(1, C.PALIMPSEPT_ECHO_PER_LEVEL * palimpsestLevel(state));
}

/**
 * Project the Upgrade levels the next Convergence will echo into the incoming
 * run. The optional `fraction` argument is a preview override (clamped to
 * 0..1); normal reset and UI calls use the installed inscription. Invalid,
 * negative or non-finite stacks contribute zero, every tier is capped, and
 * integer floors leave small stacks with no echo at all.
 */
export function palimpsestEcho(state, fraction = palimpsestEchoFraction(state)) {
  const frac = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
  return Array.from({ length: C.GEN_COUNT }, (_, i) => {
    const level = Array.isArray(state.upg) ? Number(state.upg[i]) : 0;
    if (!Number.isFinite(level) || level <= 0 || frac <= 0) return 0;
    return Math.min(C.PALIMPSEPT_ECHO_MAX, Math.floor(level * frac));
  });
}

/** Total Upgrade levels the next Convergence would echo, across all tiers. */
export function palimpsestEchoUnits(state) {
  return palimpsestEcho(state).reduce((total, n) => total + n, 0);
}

/** Geometric dual price of the next inscription level; zero once at the cap. */
export function palimpsestCost(state) {
  const level = palimpsestLevel(state);
  if (level >= C.PALIMPSEPT_MAX_LEVELS) return { aether: D(0), axioms: D(0) };
  return {
    aether: D(C.PALIMPSEPT_AETHER_BASE).mul(D(C.PALIMPSEPT_AETHER_MULT).pow(level)),
    axioms: D(C.PALIMPSEPT_AXIOM_BASE).mul(D(C.PALIMPSEPT_AXIOM_MULT).pow(level)),
  };
}

export function canPalimpsest(state) {
  const level = palimpsestLevel(state);
  if (!palimpsestUnlocked(state)) return false;
  if (continuanceLevel(state) < C.PALIMPSEPT_UNLOCK_WARD) return false;
  if (level >= C.PALIMPSEPT_MAX_LEVELS) return false;
  const cost = palimpsestCost(state);
  return state.aether.gte(cost.aether) && state.axioms.gte(cost.axioms);
}

/** Charge one inscription level atomically in Aether and Axioms. */
export function buyPalimpsest(state) {
  if (!palimpsestUnlocked(state) ||
      continuanceLevel(state) < C.PALIMPSEPT_UNLOCK_WARD) {
    return { ok: false, reason: "locked" };
  }
  if (palimpsestLevel(state) >= C.PALIMPSEPT_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = palimpsestCost(state);
  if (state.aether.lt(cost.aether) || state.axioms.lt(cost.axioms)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "axioms", cost.axioms);
  state.palimpsest = palimpsestLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.palimpsest = 1;
  return { ok: true, cost };
}

// ---- Aetheric Residue (Amplifier-charge residue across Convergence) --------
// The third inscription: counts are Continuance's, aim is Ephemeris's, depth
// is the Palimpsest's, and charge is Residue's. Installing levels lets a
// Convergence leave a bounded, floored slice of the outgoing run's Amplifier
// stack as the incoming run's starting charge (see config.js). The residue
// is read from the live `amp` counter before the discharge, is always
// strictly smaller than the stack it came from, and re-residuing an
// untouched residue decays, so charge can never compound itself for free.
// Residue is also the only carry that feeds the secondary stream: retained
// Amplifier levels raise both Aether (x2 per level) and Flux (+25% per
// level) from the first frame of the incoming run.

/**
 * Residue disclosure. Two installed Palimpsest inscriptions reveal it; a
 * persisted flag may keep the panel visible after cycle evidence is wiped,
 * exactly like the Palimpsest, but cannot spend without the inscriptions.
 */
export function residueUnlocked(state) {
  return palimpsestLevel(state) >= C.RESIDUE_UNLOCK_PALIMPSEPT ||
    !!(state.unlocks && state.unlocks.residue && palimpsestUnlocked(state));
}

/** Installed residue levels, tolerant of short or tampered saves. */
export function residueLevel(state) {
  return Math.min(C.RESIDUE_MAX_LEVELS, safeCounter(state.residue));
}

/** Fraction of the Amplifier stack retained across a Convergence. */
export function residueFraction(state) {
  if (!residueUnlocked(state)) return 0;
  if (palimpsestLevel(state) < C.RESIDUE_UNLOCK_PALIMPSEPT) return 0;
  return Math.min(1, C.RESIDUE_PER_LEVEL * residueLevel(state));
}

/**
 * Project the Amplifier levels the next Convergence will leave in the
 * incoming run. The optional `fraction` argument is a preview override
 * (clamped to 0..1); normal reset and UI calls use the installed residue.
 * Invalid, negative or non-finite stacks retain zero, the retained charge
 * is capped, and integer floors leave small stacks with no residue at all.
 */
export function residueCarry(state, fraction = residueFraction(state)) {
  const frac = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
  const amp = safeCounter(state.amp);
  if (amp <= 0 || frac <= 0) return 0;
  return Math.min(C.RESIDUE_CARRY_MAX, Math.floor(amp * frac));
}

/** Geometric dual price of the next residue level; zero once at the cap. */
export function residueCost(state) {
  const level = residueLevel(state);
  if (level >= C.RESIDUE_MAX_LEVELS) return { aether: D(0), axioms: D(0) };
  return {
    aether: D(C.RESIDUE_AETHER_BASE).mul(D(C.RESIDUE_AETHER_MULT).pow(level)),
    axioms: D(C.RESIDUE_AXIOM_BASE).mul(D(C.RESIDUE_AXIOM_MULT).pow(level)),
  };
}

export function canResidue(state) {
  const level = residueLevel(state);
  if (!residueUnlocked(state)) return false;
  if (palimpsestLevel(state) < C.RESIDUE_UNLOCK_PALIMPSEPT) return false;
  if (level >= C.RESIDUE_MAX_LEVELS) return false;
  const cost = residueCost(state);
  return state.aether.gte(cost.aether) && state.axioms.gte(cost.axioms);
}

/** Charge one residue level atomically in Aether and Axioms. */
export function buyResidue(state) {
  if (!residueUnlocked(state) ||
      palimpsestLevel(state) < C.RESIDUE_UNLOCK_PALIMPSEPT) {
    return { ok: false, reason: "locked" };
  }
  if (residueLevel(state) >= C.RESIDUE_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = residueCost(state);
  if (state.aether.lt(cost.aether) || state.axioms.lt(cost.axioms)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "axioms", cost.axioms);
  state.residue = residueLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.residue = 1;
  return { ok: true, cost };
}

// ---- Aetheric Reliquary (live-stack testimony for the deep crowns) ---------
//
// The deep reset ladders (Zenith and above) wipe the whole generator stack,
// leaving the Lattice's count-milestone engineering with no voice in the
// prestige gained from those resets. The Reliquary elects one generator tier
// as a permanent Relic: its *live* milestone steps multiply the prestige gain
// of Zenith and every rung above it. Because the driver is run-scoped, each
// deep reset returns the leverage to x1 until the player rebuilds the Relic
// tier. Levels are dual-priced in Aether and banked Zeniths (which Eternity
// wipes), so pledging before the turn competes with Zenith Decrees.

/**
 * Permanent evidence of a Zenith or any deeper crown; forged flags do not
 * count. Every rung counter and lifetime total at or above Zenith is checked:
 * a deeper reset zeroes the shallower counters and totals, so the evidence
 * for a very deep player lives on the deepest rung they have reached.
 */
const RELIQUARY_EVIDENCE_COUNTERS = [
  "zenith", "eternity", "infinitude", "paragon", "apex", "ultima",
  "pinnacle", "summit", "horizon", "eschaton", "firmament", "loom",
];
const RELIQUARY_EVIDENCE_TOTALS = [
  "zenithTotal", "eternityTotal", "infinitudeTotal", "paragonTotal", "apexTotal",
  "ultimaTotal", "pinnacleTotal", "summitTotal", "horizonTotal", "eschatonTotal",
  "firmamentTotal", "loomshardTotal",
];

export function reliquaryEarned(state) {
  if (!state) return false;
  if (safeCounter(state.zenith) >= C.RELIQUARY_UNLOCK_ZENITH) return true;
  for (const field of RELIQUARY_EVIDENCE_COUNTERS) {
    if (safeCounter(state[field]) > 0) return true;
  }
  for (const field of RELIQUARY_EVIDENCE_TOTALS) {
    const total = state[field];
    if (total && total.gt(0)) return true;
  }
  return false;
}

/** Persisted disclosure plus the real earned prerequisite for spending. */
export function reliquaryUnlocked(state) {
  return reliquaryEarned(state) || !!(state.unlocks && state.unlocks.reliquary);
}

/** Installed Reliquary levels, tolerant of short or tampered saves. */
export function reliquaryLevel(state) {
  return Math.min(C.RELIQUARY_MAX_LEVELS, safeCounter(state.reliquary));
}

/** One-based Relic tier (1..GEN_COUNT), defaulting to the shallowest tier. */
export function relicTierOf(state) {
  const n = Number(state && state.relicTier);
  return Number.isInteger(n) && n >= 1 && n <= C.GEN_COUNT ? n : 1;
}

/** Elect which running tier's count-milestone steps testify for the deep crowns. */
export function setRelicTier(state, tier) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  const n = Number(tier);
  if (!Number.isInteger(n) || n < 1 || n > C.GEN_COUNT) {
    return { ok: false, reason: "tier" };
  }
  state.relicTier = n;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.reliquary = 1;
  return { ok: true, tier: n };
}

/** Live count-milestone steps carried by the elected Relic tier. */
export function relicSteps(state) {
  const gens = state && Array.isArray(state.gens) ? state.gens : [];
  return genMilestoneSteps(
    safeCounter(gens[relicTierOf(state) - 1]),
    milestoneStep(state),
    milestoneFirst(state)
  );
}

/**
 * Prestige multiplier applied to Zenith and every deeper reset reward.
 * Linear in installed levels and bounded milestone steps, so it can never
 * bootstrap itself or break the threshold-derived reward invariant.
 */
export function reliquaryPrestige(state) {
  if (!reliquaryEarned(state)) return Decimal.ONE;
  const level = reliquaryLevel(state);
  if (level === 0) return Decimal.ONE;
  return D(1).add(D(C.RELIQUARY_POWER * level * relicSteps(state)));
}

/** Geometric dual price of the next Reliquary level. */
export function reliquaryCost(state) {
  const level = reliquaryLevel(state);
  return {
    aether: D(C.RELIQUARY_AETHER_BASE).mul(D(C.RELIQUARY_AETHER_MULT).pow(level)),
    zeniths: D(C.RELIQUARY_ZENITH_BASE).mul(D(C.RELIQUARY_ZENITH_MULT).pow(level)),
  };
}

export function canReliquary(state) {
  if (!reliquaryEarned(state)) return false;
  if (reliquaryLevel(state) >= C.RELIQUARY_MAX_LEVELS) return false;
  const cost = reliquaryCost(state);
  return state.aether.gte(cost.aether) && state.zeniths.gte(cost.zeniths);
}

/** Charge one level atomically in Aether and banked Zeniths. */
export function buyReliquary(state) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  if (reliquaryLevel(state) >= C.RELIQUARY_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = reliquaryCost(state);
  if (state.aether.lt(cost.aether) || state.zeniths.lt(cost.zeniths)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "zeniths", cost.zeniths);
  state.reliquary = reliquaryLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.reliquary = 1;
  return { ok: true, cost };
}

// ---- Aetheric Chronicle (banked-epoch testimony for the deep crowns) -------
//
// The Reliquary reads a live, run-scoped driver (the elected tier's milestone
// steps) and is silenced by every deep reset until the tier is rebuilt. The
// Chronicle reads the opposite kind of driver: Continuance's permanent epoch
// ledger, which banks one entry per unbroken Convergence run and survives
// every reset. Inscribing levels lets that banked ledger multiply the
// prestige gained from Zenith and every rung above it, so banking epochs
// before a crown turn enlarges the crown itself. Levels are dual-priced in
// Aether and banked Zeniths (which Eternity wipes), so pledging before the
// turn competes with Zenith Decrees and Reliquary consecration.

/** Persisted disclosure plus the real earned prerequisite for spending. */
export function chronicleUnlocked(state) {
  return reliquaryEarned(state) || !!(state.unlocks && state.unlocks.chronicle);
}

/** Installed Chronicle levels, tolerant of short or tampered saves. */
export function chronicleLevel(state) {
  return Math.min(C.CHRONICLE_MAX_LEVELS, safeCounter(state.chronicle));
}

/**
 * Prestige multiplier applied to Zenith and every deeper reset reward.
 * Linear in installed levels and the already-clamped epoch ledger, so it
 * can never bootstrap itself or break the threshold-derived reward
 * invariant. Mirrors `continuanceEpochMult`: a forged ledger without the
 * Continuance disclosure behind it testifies nothing.
 */
export function chroniclePrestige(state) {
  if (!reliquaryEarned(state) || !continuanceUnlocked(state)) return Decimal.ONE;
  const level = chronicleLevel(state);
  if (level === 0) return Decimal.ONE;
  const epochs = continuanceEpochs(state);
  if (epochs <= 0) return Decimal.ONE;
  return D(1).add(D(C.CHRONICLE_POWER * level * epochs));
}

/** Geometric dual price of the next Chronicle level. */
export function chronicleCost(state) {
  const level = chronicleLevel(state);
  return {
    aether: D(C.CHRONICLE_AETHER_BASE).mul(D(C.CHRONICLE_AETHER_MULT).pow(level)),
    zeniths: D(C.CHRONICLE_ZENITH_BASE).mul(D(C.CHRONICLE_ZENITH_MULT).pow(level)),
  };
}

export function canChronicle(state) {
  if (!reliquaryEarned(state)) return false;
  if (chronicleLevel(state) >= C.CHRONICLE_MAX_LEVELS) return false;
  const cost = chronicleCost(state);
  return state.aether.gte(cost.aether) && state.zeniths.gte(cost.zeniths);
}

/** Charge one level atomically in Aether and banked Zeniths. */
export function buyChronicle(state) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  if (chronicleLevel(state) >= C.CHRONICLE_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = chronicleCost(state);
  if (state.aether.lt(cost.aether) || state.zeniths.lt(cost.zeniths)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "zeniths", cost.zeniths);
  state.chronicle = chronicleLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.chronicle = 1;
  return { ok: true, cost };
}

// ---- Aetheric Recurrence (turn testimony for the deep crowns) --------------
//
// The Reliquary reads live milestone steps and is silenced by every deep
// reset; the Chronicle reads the banked epoch ledger, which grows by holding
// Convergence runs longer. The Recurrence reads the third tempo: how many
// times the cathedral has turned at all. `turns` is incremented by converge()
// alone (one count per completed Convergence, clamped to the ledger max) and
// survives every reset, including the deep resets it enlarges. Stitching
// levels lets that counted frequency multiply the prestige gained from
// Zenith and every rung above it. Levels are dual-priced in Aether and
// banked Zeniths (which Eternity wipes), so stitching before the turn
// competes with Zenith Decrees, Reliquary consecration and Chronicle
// inscription in the same window.

/** Persisted disclosure plus the real earned prerequisite for spending. */
export function recurrenceUnlocked(state) {
  return reliquaryEarned(state) || !!(state.unlocks && state.unlocks.recurrence);
}

/** Installed Recurrence levels, tolerant of short or tampered saves. */
export function recurrenceLevel(state) {
  return Math.min(C.RECURRENCE_MAX_LEVELS, safeCounter(state && state.recurrence));
}

/** Permanent counted turns, clamped against tampering. */
export function recurrenceTurns(state) {
  return Math.min(C.RECURRENCE_TURNS_MAX, safeCounter(state && state.turns));
}

/**
 * Prestige multiplier applied to Zenith and every deeper reset reward.
 * Linear in installed levels and the already-clamped turn ledger, so it can
 * never bootstrap itself or break the threshold-derived reward invariant.
 * Mirrors `chroniclePrestige`: a forged turn ledger without the Continuance
 * disclosure behind it testifies nothing.
 */
export function recurrencePrestige(state) {
  if (!reliquaryEarned(state) || !continuanceUnlocked(state)) return Decimal.ONE;
  const level = recurrenceLevel(state);
  if (level === 0) return Decimal.ONE;
  const turns = recurrenceTurns(state);
  if (turns <= 0) return Decimal.ONE;
  return D(1).add(D(C.RECURRENCE_POWER * level * turns));
}

/** Geometric dual price of the next Recurrence level. */
export function recurrenceCost(state) {
  const level = recurrenceLevel(state);
  return {
    aether: D(C.RECURRENCE_AETHER_BASE).mul(D(C.RECURRENCE_AETHER_MULT).pow(level)),
    zeniths: D(C.RECURRENCE_ZENITH_BASE).mul(D(C.RECURRENCE_ZENITH_MULT).pow(level)),
  };
}

export function canRecurrence(state) {
  if (!reliquaryEarned(state)) return false;
  if (recurrenceLevel(state) >= C.RECURRENCE_MAX_LEVELS) return false;
  const cost = recurrenceCost(state);
  return state.aether.gte(cost.aether) && state.zeniths.gte(cost.zeniths);
}

/** Stitch one level atomically in Aether and banked Zeniths. */
export function buyRecurrence(state) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  if (recurrenceLevel(state) >= C.RECURRENCE_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = recurrenceCost(state);
  if (state.aether.lt(cost.aether) || state.zeniths.lt(cost.zeniths)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "zeniths", cost.zeniths);
  state.recurrence = recurrenceLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.recurrence = 1;
  return { ok: true, cost };
}

// ---- Aetheric Liturgy (offered production for the deep crowns) -------------
//
// The testimony triad reads live steps, banked epochs and counted turns, none
// of which is the primary Aether stream the whole ladder builds. The Liturgy
// is the routing answer: after the first Zenith, the player diverts a chosen
// share of gross Aether production into a run-scoped offering ledger. Eternity
// and every deeper reset burn that ledger into prestige and return it to zero.
// Zenith neither reads nor burns it, so the Zenith->Eternity window can fill
// the Censer before the reset that actually spends it.

/** Persisted disclosure plus the real earned prerequisite for spending. */
export function liturgyUnlocked(state) {
  return reliquaryEarned(state) || !!(state.unlocks && state.unlocks.liturgy);
}

/** Installed Liturgy levels, tolerant of short or tampered saves. */
export function liturgyLevel(state) {
  return Math.min(C.LITURGY_MAX_LEVELS, safeCounter(state && state.liturgy));
}

/** Index into C.LITURGY_RATES; silent by default so old runs are untouched. */
export function liturgyRateIndex(state) {
  const n = Number(state && state.liturgyRate);
  return Number.isInteger(n) && n >= 0 && n < C.LITURGY_RATES.length ? n : C.LITURGY_DEFAULT_RATE;
}

/** Fraction of gross Aether production currently diverted to the Censer. */
export function liturgyRate(state) {
  return liturgyUnlocked(state) ? C.LITURGY_RATES[liturgyRateIndex(state)] : 0;
}

/** Set the offering rate; only an earned Zenith may light the Censer. */
export function setLiturgyRate(state, index) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  const n = Number(index);
  if (!Number.isInteger(n) || n < 0 || n >= C.LITURGY_RATES.length) {
    return { ok: false, reason: "rate" };
  }
  state.liturgyRate = n;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.liturgy = 1;
  return { ok: true, rate: C.LITURGY_RATES[n], index: n };
}

/** Burnt Aether offered in this run, tolerant of short or tampered saves. */
export function liturgyTitheOf(state) {
  const raw = state && state.liturgyTithe;
  if (!raw) return D(0);
  let d;
  try {
    d = Decimal.from(raw);
  } catch {
    return D(0);
  }
  return Number.isFinite(d.m) && !d.isNegative() ? d : D(0);
}

/** Log-depth of the offering; the log is what survives googology-scale Aether. */
export function liturgyDepth(state) {
  const tithe = liturgyTitheOf(state);
  if (tithe.lte(0)) return D(0);
  return Decimal.min(tithe.add(1).log10(), D(C.LITURGY_DEPTH_MAX));
}

/**
 * Prestige multiplier applied to Eternity and every deeper reset reward.
 * Linear in installed levels and bounded log-depth, so it can never bootstrap
 * itself or break the threshold-derived reward invariant.
 */
export function liturgyPrestige(state) {
  if (!reliquaryEarned(state)) return Decimal.ONE;
  const level = liturgyLevel(state);
  if (level === 0) return Decimal.ONE;
  const depth = liturgyDepth(state);
  if (depth.lte(0)) return Decimal.ONE;
  return D(1).add(D(C.LITURGY_POWER * level).mul(depth));
}

/** Geometric dual price of the next Liturgy level. */
export function liturgyCost(state) {
  const level = liturgyLevel(state);
  return {
    aether: D(C.LITURGY_AETHER_BASE).mul(D(C.LITURGY_AETHER_MULT).pow(level)),
    zeniths: D(C.LITURGY_ZENITH_BASE).mul(D(C.LITURGY_ZENITH_MULT).pow(level)),
  };
}

export function canLiturgy(state) {
  if (!reliquaryEarned(state)) return false;
  if (liturgyLevel(state) >= C.LITURGY_MAX_LEVELS) return false;
  const cost = liturgyCost(state);
  return state.aether.gte(cost.aether) && state.zeniths.gte(cost.zeniths);
}

/** Charge one level atomically in Aether and banked Zeniths. */
export function buyLiturgy(state) {
  if (!reliquaryEarned(state)) return { ok: false, reason: "locked" };
  if (liturgyLevel(state) >= C.LITURGY_MAX_LEVELS) return { ok: false, reason: "max" };
  const cost = liturgyCost(state);
  if (state.aether.lt(cost.aether) || state.zeniths.lt(cost.zeniths)) {
    return { ok: false, reason: "cost" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "zeniths", cost.zeniths);
  state.liturgy = liturgyLevel(state) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.liturgy = 1;
  return { ok: true, cost };
}

/**
 * Burn the run's offering after a deep payout has been fixed. Called by
 * Eternity and every rung above it, never by Zenith, so a chain of resets
 * cannot consume the offering one rung below the crown it was gathered for.
 */
function burnLiturgy(state) {
  if (state && state.liturgyTithe) state.liturgyTithe = D(0);
}

// ---- Aetheric Imprint Vault (reset-synchronised Resonance routing) ---------
// A reset arms exactly one slot. `buyImprint` spends the current threshold and
// consumes that slot, so a rich bank cannot sweep several events without resets.
// Event n costs base × 1e12^n Resonance and pays 1e4^n Imprints. The lifetime
// total after n events is the geometric sum 1 + 1e4 + … + 1e4^(n−1), derived
// from `vault` rather than stored as a second, drifting accounting ledger.

/** Number of completed Imprint events, tolerant of tampered state. */
export function imprintLevel(state) {
  return safeCounter(state.vault);
}

// Any reset at Unbinding or deeper proves that the player previously passed
// Convergence, even when an older save has already cleared the Axiom cycle and
// predates the persisted unlock map. These are counters, not requirement math.
const DEEP_RESET_EVIDENCE_FIELDS = [
  "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity",
  "infinitude", "paragon", "apex", "ultima", "pinnacle", "summit", "horizon",
  "eschaton", "firmament", "loom",
];
function hasDeepResetEvidence(state) {
  for (const field of DEEP_RESET_EVIDENCE_FIELDS) {
    if (safeCounter(state[field]) > 0) return true;
  }
  return false;
}

/**
 * The vault opens at the first Convergence and remains disclosed thereafter.
 * Axioms are the independent, persistent Convergence record: their flag survives
 * Unbinding after `conv` and the cycle-local Axiom balances are cleared. Deeper
 * reset counters also preserve evidence in older saves without an unlock map.
 * Do not use the Vault's own flag or ledger as its sole evidence, or a hand-edited
 * save can forge discovery and a permanent multiplier without ever converging.
 */
export function imprintsUnlocked(state) {
  return safeCounter(state.conv) >= C.IMPRINTS_UNLOCK_CONVERGENCE ||
    !!(state.unlocks && state.unlocks.axioms) ||
    !!(state.axiomTotal && state.axiomTotal.gt(0)) ||
    !!(state.axioms && state.axioms.gt(0)) || hasDeepResetEvidence(state);
}

/** Resonance required for the next reset-synchronised Imprint event. */
export function imprintReq(state) {
  return D(C.IMPRINT_REQ_RESONANCE_BASE)
    .mul(D(C.IMPRINT_REQ_MULT).pow(safeCounter(state.vault)));
}

const IMPRINT_LEDGER_CACHE = new Map();
const IMPRINT_LEDGER_CACHE_LIMIT = 128;
const IMPRINT_GAIN_RATIO = D(C.IMPRINT_REQ_MULT).pow(C.IMPRINT_GAIN_EXP);

/** One immutable ledger snapshot per vault count, shared by all hot-path reads. */
function imprintLedger(state) {
  const events = safeCounter(state.vault);
  const cached = IMPRINT_LEDGER_CACHE.get(events);
  if (cached) return cached;
  const thresholdRatio = imprintReq(state).div(D(C.IMPRINT_REQ_RESONANCE_BASE));
  const nextGain = thresholdRatio.pow(C.IMPRINT_GAIN_EXP).floor();
  const total = events === 0
    ? D(0)
    : nextGain.sub(1).div(IMPRINT_GAIN_RATIO.sub(1));
  const entry = {
    gain: nextGain,
    total,
    mult: D(1).add(total).pow(C.IMPRINT_MULT_EXP),
  };
  if (IMPRINT_LEDGER_CACHE.size >= IMPRINT_LEDGER_CACHE_LIMIT) {
    IMPRINT_LEDGER_CACHE.clear();
  }
  IMPRINT_LEDGER_CACHE.set(events, entry);
  return entry;
}

/** Threshold-derived reward; overshoot never increases the gain. */
export function imprintGain(state) {
  return imprintLedger(state).gain;
}

/** Lifetime Imprint total after the current number of vault events. */
export function imprintTotal(state) {
  return imprintLedger(state).total;
}

/** Global Aether multiplier from lifetime Imprints. */
export function imprintMult(state) {
  return imprintLedger(state).mult;
}

/** Scale-free bank/requirement progress for the vault gauge. */
export function imprintProgress(state) {
  if (!imprintsUnlocked(state)) return 0;
  const req = imprintReq(state);
  if (state.resonance.gte(req)) return 1;
  const progress = state.resonance.div(req).toNumber();
  return Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
}

export function canImprint(state) {
  return imprintsUnlocked(state) && state.imprintReady === 1 &&
    safeCounter(state.vault) < Number.MAX_SAFE_INTEGER &&
    state.resonance.gte(imprintReq(state)) && imprintGain(state).gt(0);
}

/** Spend one armed slot atomically; no reset or resource is created implicitly. */
export function buyImprint(state) {
  if (!imprintsUnlocked(state)) return { ok: false, reason: "locked" };
  if (state.imprintReady !== 1) return { ok: false, reason: "reset" };
  if (safeCounter(state.vault) >= Number.MAX_SAFE_INTEGER) {
    return { ok: false, reason: "limit" };
  }
  const cost = imprintReq(state);
  if (state.resonance.lt(cost)) return { ok: false, reason: "resonance" };
  const gain = imprintGain(state);
  if (!gain.gt(0)) return { ok: false, reason: "gain" };
  charge(state, "resonance", cost);
  addCounter(state, "vault");
  state.imprintReady = 0;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.imprints = 1;
  return { ok: true, gain, cost };
}

// ---- Aetheric Tethers (relational, cross-tier milestone coupling) ---------
//
// A Tether is the Lattice's first rule that connects *two* generator tiers:
// link i feeds tier i-1's count milestones into tier i's Aether output. At
// level L, a predecessor with n milestones gives the target a multiplier of
// 1 + TETHER_POWER x L x n. Tethers therefore inherit Weave power, Cadence
// spacing and Anchor origin while rewarding breadth across the ladder. Coupling
// is strictly feed-forward (lower tier -> higher tier), bounded by the milestone
// step cap, and exponential predecessor/target price curves outrun its linear
// milestone benefit. Both adjacent tiers must be reached before a link can be bought.

/** Tether level on link `i` (linking tier i-1 to tier i), tolerant of tampering. */
export function tetherLevel(state, i) {
  assertGenerator(i);
  const track = state.tethers;
  return Math.min(C.TETHER_MAX_LEVELS, safeCounter(track && track[i]));
}

/**
 * Tethers open once two Lattice Anchors have been set. Anchor levels are
 * permanent through every reset, so this earned prerequisite also keeps the
 * mechanic available after a reset. The persisted unlock flag is used only for
 * disclosure by `isUnlocked`; it must never activate output or purchases on its
 * own in a hand-edited save.
 */
export function tethersUnlocked(state) {
  return anchorsOf(state) >= C.TETHER_UNLOCK_ANCHORS;
}

/** Count milestones of the predecessor feeding link `i` (0 for the first tier). */
export function tetherSteps(state, i) {
  assertGenerator(i);
  if (i === 0) return 0;
  return genMilestoneSteps(state.gens[i - 1], milestoneStep(state), milestoneFirst(state));
}

// Memoised on `level|steps`: the bounded level/step domain gives at most
// (MAX_LEVELS + 1) x (GEN_MILESTONE_MAX_STEPS + 1) distinct Decimal values, so
// the 30-tier production hot path reuses immutable multipliers on steady frames.
const TETHER_MULT = new Map();
const TETHER_CACHE_LIMIT = 512;
const TETHER_AETHER_LEVEL_MULT = Array.from(
  { length: C.TETHER_MAX_LEVELS + 1 },
  (_, level) => D(C.TETHER_AETHER_MULT).pow(level)
);
const TETHER_RESONANCE_LEVEL_MULT = Array.from(
  { length: C.TETHER_MAX_LEVELS + 1 },
  (_, level) => D(C.TETHER_RESONANCE_LEVEL_MULT).pow(level)
);
const TETHER_TIER_MULT = Array.from(
  { length: C.GEN_COUNT },
  (_, i) => D(C.TETHER_RESONANCE_TIER_MULT).pow(Math.max(0, i - 1))
);
// Both prices read the same bounded benefit driver: predecessor milestone
// steps. Precomputing the small step domain keeps cost checks O(1) and makes
// it structurally impossible for target stacks or raw unit counts to leak back
// into cross-tier pricing.
const TETHER_AETHER_STEPS = Array.from(
  { length: C.GEN_MILESTONE_MAX_STEPS + 1 },
  (_, steps) => D(C.TETHER_AETHER_STEP_MULT).pow(steps)
);
const TETHER_RESONANCE_STEPS = Array.from(
  { length: C.GEN_MILESTONE_MAX_STEPS + 1 },
  (_, steps) => D(C.TETHER_RESONANCE_STEP_MULT).pow(steps)
);

/** Output multiplier link `i` contributes to tier `i` right now. */
export function tetherMult(state, i) {
  assertGenerator(i);
  // A hand-edited state must not be able to activate a link before its Anchor
  // prerequisite is earned. Normal saves are sanitized on load as well.
  if (!tethersUnlocked(state)) return Decimal.ONE;
  const level = tetherLevel(state, i);
  const steps = tetherSteps(state, i);
  if (level === 0 || steps === 0) return Decimal.ONE;
  const key = `${level}|${steps}`;
  let mult = TETHER_MULT.get(key);
  if (!mult) {
    if (TETHER_MULT.size >= TETHER_CACHE_LIMIT) TETHER_MULT.clear();
    mult = D(1).add(D(steps).mul(D(C.TETHER_POWER).mul(level)));
    TETHER_MULT.set(key, mult);
  }
  return mult;
}

/**
 * Aether and Resonance price of the next level of link `i`.
 *
 * Both halves price the bounded milestone benefit rather than the target's
 * live stack or the predecessor's exponential unit-count depth. Steps drive
 * the benefit, so exponential-in-steps prices and the x100 level curve provide
 * the honest wall without leaking cross-tier exponent drag into adjacent
 * Lattice, Anchor and Tether investments.
 */
export function tetherCost(state, i) {
  assertGenerator(i);
  const level = tetherLevel(state, i);
  const steps = tetherSteps(state, i);
  return {
    aether: D(C.TETHER_AETHER_BASE)
      .mul(TETHER_AETHER_STEPS[steps])
      .mul(TETHER_TIER_MULT[i])
      .mul(TETHER_AETHER_LEVEL_MULT[level]),
    resonance: D(C.TETHER_RESONANCE_BASE)
      .mul(TETHER_RESONANCE_STEPS[steps])
      .mul(TETHER_TIER_MULT[i])
      .mul(TETHER_RESONANCE_LEVEL_MULT[level]),
  };
}

/**
 * A link needs both adjacent tiers and at least one predecessor milestone.
 * Otherwise a purchase would spend both currencies for a permanent ×1 link.
 */
export function tetherEligible(state, i) {
  assertGenerator(i);
  return i >= 1 && safeCounter(state.gens[i - 1]) > 0 &&
    safeCounter(state.gens[i]) > 0 && tetherSteps(state, i) > 0;
}

export function canTether(state, i) {
  if (!tethersUnlocked(state) || !tetherEligible(state, i)) return false;
  if (tetherLevel(state, i) >= C.TETHER_MAX_LEVELS) return false;
  const cost = tetherCost(state, i);
  return state.aether.gte(cost.aether) && state.resonance.gte(cost.resonance);
}

/**
 * Return the price only when an automation purchase would leave the same
 * reserve as the Lattice Relay. Keeping this beside the purchase rules gives
 * the simulator and the relay one shared definition of a safe surplus buy.
 */
function tetherReserveCost(state, i) {
  if (!tethersUnlocked(state) || !tetherEligible(state, i)) return null;
  if (tetherLevel(state, i) >= C.TETHER_MAX_LEVELS) return null;
  const cost = tetherCost(state, i);
  if (!state.aether.gte(cost.aether) || !state.resonance.gte(cost.resonance)) return null;
  if (cost.aether.mul(C.TETHER_RELAY_AETHER_RESERVE).gt(state.aether)) return null;
  if (cost.resonance.mul(C.TETHER_RELAY_RESONANCE_RESERVE).gt(state.resonance)) return null;
  return cost;
}

/** Buy one level of link `i`. Atomic: both balances are checked first. */
export function buyTether(state, i) {
  if (!tethersUnlocked(state)) return { ok: false, reason: "locked" };
  if (!tetherEligible(state, i)) return { ok: false, reason: "eligible" };
  if (tetherLevel(state, i) >= C.TETHER_MAX_LEVELS) return { ok: false, reason: "cap" };
  const cost = tetherCost(state, i);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  if (!Array.isArray(state.tethers)) state.tethers = new Array(C.GEN_COUNT).fill(0);
  state.tethers[i] = tetherLevel(state, i) + 1;
  // Persist discovery with the purchase itself, not only on the next frame;
  // an immediate save must not lose the earned mechanic.
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.tethers = 1;
  return { ok: true, cost };
}

/** Active links and total levels, for the header, Records and the relay panel. */
export function tetherCount(state) {
  const track = state.tethers;
  if (!Array.isArray(track)) return 0;
  let n = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) if (safeCounter(track[i]) > 0) n++;
  return n;
}

export function tetherTotal(state) {
  const track = state.tethers;
  if (!Array.isArray(track)) return 0;
  let n = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) n += tetherLevel(state, i);
  return n;
}

/**
 * The induced output of link `i+1` when tier `i` gains one unit. This is kept
 * separate from the tier's own marginal output: a predecessor purchase can
 * cross a milestone and strengthen the next tier even when that next tier's
 * own count did not change. No cache is needed because most purchases do not
 * cross a milestone and return before constructing any Decimal products.
 */
function tetherCrossMarginalAether(state, i) {
  const link = i + 1;
  if (link >= C.GEN_COUNT || !tethersUnlocked(state)) return D(0);
  const level = tetherLevel(state, link);
  if (level === 0) return D(0);
  const steps = tetherSteps(state, link);
  const nextSteps = genMilestoneSteps(
    Math.min(MAX_GEN_COUNT, safeCounter(state.gens[i]) + 1),
    milestoneStep(state),
    milestoneFirst(state)
  );
  if (nextSteps === steps) return D(0);
  const current = D(1).add(D(steps).mul(D(C.TETHER_POWER).mul(level)));
  const next = D(1).add(D(nextSteps).mul(D(C.TETHER_POWER).mul(level)));
  return genAetherOutput(state, link).mul(next.div(current).sub(1));
}

// ---- progressive disclosure ----------------------------------------------
//
// Advanced mechanics are hidden until they are earned, so a new player is not
// handed nineteen reset layers and sixteen shops on the first frame. The
// predicates are deliberately cheap (counters and currency existence, never
// requirement math) because `syncUnlocks` runs from the game loop, and the
// resulting flags are saved: once a shop, currency or rung has been discovered,
// a deep reset can never take it off the screen again.

const UNLOCK_RULES = [
  { id: "resonance", label: "Resonance", need: "buy a resonator",
    when: (s) => s.resonance.gt(0) || s.resGens.some((n) => n > 0) },
  { id: "conduits", label: "Conduits", need: "produce Resonance",
    sameAs: "resonance" },
  { id: "stardust", label: "Stardust", need: "Ascend once",
    when: (s) => s.asc > 0 || s.stardust.gt(0) },
  { id: "cores", label: "Cores", need: "collapse a Singularity",
    when: (s) => s.sing > 0 || s.cores.gt(0) },
  { id: "echoes", label: "Echoes", need: "Transcend once",
    when: (s) => s.trans > 0 || s.echoes.gt(0) || s.echoTotal.gt(0) },
  { id: "attunements", label: "Attunements", need: "earn Echoes",
    sameAs: "echoes" },
  { id: "overdrive", label: "Aetheric Overdrive", need: "Transcend once",
    when: (s) => s.trans >= C.OVERDRIVE_UNLOCK_TRANSCEND ||
      !!(s.echoTotal && s.echoTotal.gt(0)) || !!(s.echoes && s.echoes.gt(0)) },
  { id: "axioms", label: "Axioms", need: "Converge once",
    when: (s) => s.conv > 0 || s.axiomTotal.gt(0) || s.axioms.gt(0) },
  { id: "laws", label: "Aether Laws", need: "earn Axioms", sameAs: "axioms" },
  { id: "lattice", label: "Aetheric Lattice", need: "Converge once",
    when: (s) => s.conv >= C.LATTICE_UNLOCK_CONVERGENCE || s.axiomTotal.gt(0) || s.axioms.gt(0) },
  { id: "seeds", label: "Aetheric Seeds", need: "Converge once",
    when: (s) => s.conv >= C.SEEDS_UNLOCK_CONVERGENCE || !!(s.seeds && s.seeds.some((n) => n > 0)) },
  { id: "imprints", label: "Imprint Vault", need: "Converge once",
    when: (s) => imprintsUnlocked(s) },
  { id: "continuance", label: "Aetheric Continuance", need: "Converge once",
    when: (s) => continuanceUnlocked(s) },
  { id: "ephemeris", label: "Aetheric Ephemeris", need: "install a Continuance ward",
    when: (s) => ephemerisUnlocked(s) },
  { id: "palimpsest", label: "Aetheric Palimpsest", need: `set ${C.PALIMPSEPT_UNLOCK_WARD} Continuance wards`,
    when: (s) => palimpsestUnlocked(s) },
  { id: "residue", label: "Aetheric Residue", need: `inscribe ${C.RESIDUE_UNLOCK_PALIMPSEPT} Palimpsest levels`,
    when: (s) => residueUnlocked(s) },
  { id: "reliquary", label: "Aetheric Reliquary", need: "reach Zenith once",
    when: (s) => reliquaryEarned(s) },
  { id: "chronicle", label: "Aetheric Chronicle", need: "reach Zenith once",
    when: (s) => reliquaryEarned(s) },
  { id: "recurrence", label: "Aetheric Recurrence", need: "reach Zenith once",
    when: (s) => reliquaryEarned(s) },
  { id: "liturgy", label: "Aetheric Liturgy", need: "reach Zenith once",
    when: (s) => reliquaryEarned(s) },
  { id: "tides", label: "Aetheric Tides", need: "Unbind once",
    when: (s) => s.unbind >= C.TIDES_UNLOCK_UNBIND ||
      !!(s.essenceTotal && s.essenceTotal.gt(0)) || !!(s.essence && s.essence.gt(0)) },
  { id: "keystones", label: "Lattice Keystones", need: `weave the Lattice ${C.KEYSTONE_UNLOCK_WEAVES} times`,
    when: (s) => keystonesUnlocked(s) || safeCounter(s.keystones) > 0 },
  { id: "cadence", label: "Lattice Cadence", need: `set ${C.CADENCE_UNLOCK_KEYSTONES} Lattice Keystone`,
    when: (s) => cadencesUnlocked(s) || safeCounter(s.cadences) > 0 },
  { id: "anchor", label: "Lattice Anchor", need: `set ${C.ANCHOR_UNLOCK_CADENCES} Lattice Cadence`,
    when: (s) => anchorsUnlocked(s) || safeCounter(s.anchors) > 0 },
  { id: "tethers", label: "Aetheric Tethers", need: `set ${C.TETHER_UNLOCK_ANCHORS} Lattice Anchors`,
    when: (s) => tethersUnlocked(s) },
  { id: "essence", label: "Essence", need: "Unbind once",
    when: (s) => s.unbind > 0 || s.essenceTotal.gt(0) || s.essence.gt(0) },
  { id: "vows", label: "Vows", need: "earn Essence", sameAs: "essence" },
  { id: "novae", label: "Novae", need: "Realize once",
    when: (s) => s.realize > 0 || s.novaTotal.gt(0) || s.novae.gt(0) },
  { id: "aeons", label: "Aeons", need: "Confluence once",
    when: (s) => s.confluence > 0 || s.aeonTotal.gt(0) || s.aeons.gt(0) },
  { id: "edicts", label: "Aeon Edicts", need: "earn Aeons", sameAs: "aeons" },
  { id: "luminaries", label: "Luminaries", need: "reach Apotheosis",
    when: (s) => s.apotheosis > 0 || s.luminaryTotal.gt(0) || s.luminaries.gt(0) },
  { id: "constellation", label: "Aetheric Constellation", need: "reach Confluence once",
    when: (s) => s.confluence >= C.CONSTELLATION_UNLOCK_CONFLUENCE ||
      s.aeonTotal.gt(0) || s.aeons.gt(0) },
  { id: "meridian", label: "Aetheric Meridian", need: "reach Apotheosis once",
    when: (s) => s.apotheosis >= C.MERIDIAN_UNLOCK_APOTHEOSIS ||
      s.luminaryTotal.gt(0) || s.luminaries.gt(0) },
  { id: "accords", label: "Luminary Accords", need: "earn Luminaries", sameAs: "luminaries" },
  { id: "zeniths", label: "Zeniths", need: "reach Zenith",
    when: (s) => s.zenith > 0 || s.zenithTotal.gt(0) || s.zeniths.gt(0) },
  { id: "decrees", label: "Zenith Decrees", need: "earn Zeniths", sameAs: "zeniths" },
  { id: "eternities", label: "Eternities", need: "reach Eternity",
    when: (s) => s.eternity > 0 || s.eternityTotal.gt(0) || s.eternities.gt(0) },
  { id: "doctrines", label: "Eternity Doctrines", need: "earn Eternities", sameAs: "eternities" },
  { id: "infinitudes", label: "Infinitudes", need: "reach Infinitude",
    when: (s) => s.infinitude > 0 || s.infinitudeTotal.gt(0) || s.infinitudes.gt(0) },
  { id: "tenets", label: "Infinitude Tenets", need: "earn Infinitudes", sameAs: "infinitudes" },
  { id: "paragons", label: "Paragons", need: "reach Paragon",
    when: (s) => s.paragon > 0 || s.paragonTotal.gt(0) || s.paragons.gt(0) },
  { id: "sigils", label: "Paragon Sigils", need: "earn Paragons", sameAs: "paragons" },
  { id: "apexes", label: "Apexes", need: "reach Apex",
    when: (s) => s.apex > 0 || s.apexTotal.gt(0) || s.apexes.gt(0) },
  { id: "seals", label: "Apex Seals", need: "earn Apexes", sameAs: "apexes" },
  { id: "ultimates", label: "Ultimates", need: "reach Ultima",
    when: (s) => s.ultima > 0 || s.ultimaTotal.gt(0) || s.ultimates.gt(0) },
  { id: "mandates", label: "Ultima Mandates", need: "earn Ultimates", sameAs: "ultimates" },
  { id: "pinnacles", label: "Pinnacles", need: "reach Pinnacle",
    when: (s) => s.pinnacle > 0 || s.pinnacleTotal.gt(0) || s.pinnacles.gt(0) },
  { id: "crests", label: "Pinnacle Crests", need: "earn Pinnacles", sameAs: "pinnacles" },
  { id: "summits", label: "Summits", need: "reach Summit",
    when: (s) => s.summit > 0 || s.summitTotal.gt(0) || s.summits.gt(0) },
  { id: "crowns", label: "Summit Crowns", need: "earn Summits", sameAs: "summits" },
  { id: "horizons", label: "Horizons", need: "reach Horizon",
    when: (s) => s.horizon > 0 || s.horizonTotal.gt(0) || s.horizons.gt(0) },
  { id: "mirrors", label: "Horizon Mirrors", need: "earn Horizons", sameAs: "horizons" },
  { id: "eschatons", label: "Eschatons", need: "reach Eschaton",
    when: (s) => s.eschaton > 0 || s.eschatonTotal.gt(0) || s.eschatons.gt(0) },
  { id: "verdicts", label: "Eschaton Verdicts", need: "earn Eschatons", sameAs: "eschatons" },
  { id: "firmaments", label: "Firmaments", need: "reach Firmament",
    when: (s) => s.firmament > 0 || s.firmamentTotal.gt(0) || s.firmaments.gt(0) },
  { id: "firmamentEdicts", label: "Firmament Edicts", need: "earn Firmaments", sameAs: "firmaments" },
  { id: "loomshards", label: "Loomshards", need: "reach Aetheric Loom",
    when: (s) => s.loom > 0 || s.loomshardTotal.gt(0) || s.loomshards.gt(0) },
  { id: "loomEdicts", label: "Loom Edicts", need: "earn Loomshards", sameAs: "loomshards" },
  { id: "spindle", label: "Aetheric Spindle", need: "reach Aetheric Loom",
    when: (s) => s.loom > 0 || s.loomshardTotal.gt(0) || s.loomshards.gt(0) },
  { id: "weft", label: "Aetheric Weft", need: "spin a thread on the Aetheric Spindle",
    when: (s) => spindleLevels(s) > 0 },
  { id: "capacitance", label: "Aetheric Capacitance", need: "weave 25 rules",
    when: (s) => s.weaves >= C.CAPACITANCE_UNLOCK_WEAVES },
  { id: "harmonics", label: "Aetheric Harmonics", need: "charge your first Capacitor",
    when: (s) => capacitorLevels(s) >= C.HARMONICS_UNLOCK_CAPACITORS },
  // Convection is earned by the first Realization. The flag is persisted, so a
  // deeper reset that wipes the Realization counter leaves the layer unlocked.
  { id: "convection", label: "Aetheric Convection", need: "Realize once",
    when: (s) => s.realize > 0 || s.novaTotal.gt(0) || s.novae.gt(0) },
  { id: "prisms", label: "Aetheric Prisms", need: "Realize once",
    when: (s) => s.realize > 0 || s.novaTotal.gt(0) || s.novae.gt(0) },
  { id: "breach", label: "Growing Breach", need: `set ${C.BREACH_UNLOCK_ANCHORS} Lattice Anchors`,
    when: (s) => anchorsOf(s) >= C.BREACH_UNLOCK_ANCHORS },
  { id: "vigil", label: "Aetheric Vigil", need: "Realize once",
    when: (s) => vigilUnlocked(s) },
  { id: "reservoir", label: "Aetheric Reservoir", need: "Transcend once",
    when: (s) => reservoirUnlocked(s) },
  { id: "synthesis", label: "Aetheric Synthesis", need: "Transcend once",
    when: (s) => synthesisUnlocked(s) },
];

const UNLOCK_BY_ID = Object.fromEntries(UNLOCK_RULES.map((r) => [r.id, r]));

/** Every unlock id, in reveal order (used to sanitize saves and render hints). */
export const UNLOCK_IDS = UNLOCK_RULES.map((r) => r.id);

function unlockEarned(rule, state, depth = 0) {
  if (depth > 4) return false;
  if (rule.when) return !!rule.when(state);
  if (rule.sameAs) {
    const dep = UNLOCK_BY_ID[rule.sameAs];
    return dep ? unlockEarned(dep, state, depth + 1) : false;
  }
  return false;
}

/** True when a mechanic has been discovered now or in an earlier cycle. */
export function isUnlocked(state, id) {
  const flags = state.unlocks;
  if (flags && flags[id]) return true;
  const rule = UNLOCK_BY_ID[id];
  return rule ? unlockEarned(rule, state) : true;
}

/** The copy shown next to a locked teaser ("reach Zenith", "earn Essence"). */
export function unlockNeed(id) {
  const rule = UNLOCK_BY_ID[id];
  return rule ? rule.need : "";
}

export function unlockLabel(id) {
  const rule = UNLOCK_BY_ID[id];
  return rule ? rule.label : id;
}

/**
 * Persist every unlock whose condition has been met. Called once per advance
 * step and on load, so the flags always reflect the deepest cycle a save has
 * ever reached — including cycles a later reset has since wiped.
 */
export function syncUnlocks(state) {
  const flags = state.unlocks && typeof state.unlocks === "object" ? state.unlocks : {};
  let changed = flags !== state.unlocks;
  for (const rule of UNLOCK_RULES) {
    if (flags[rule.id]) continue;
    if (unlockEarned(rule, state)) {
      flags[rule.id] = 1;
      changed = true;
    }
  }
  if (changed) state.unlocks = flags;
  return flags;
}

// ---- Growing Breach (permanent, self-funded cross-tier field) -------------
//
// The Breach is the 5-expansion structural answer to inherited exponent
// throttles. Anchor and Tether used to multiply their own price by 1000^anchors
// and 4^weaves on top of the Lattice's 1e10^weaves weave curve, hard-gating
// the player for hours. Those cross-tier throttles are gone; the Breach prices
// itself from its own exponential Resonance ladder raised to a saturating
// lifetime-Essence exponent, and pays out a global Aether multiplier.

/** Breach levels on link `i` (tier i -> tier i+1), tolerant of tampering. */
export function breachLevel(state, i) {
  if (!Number.isInteger(i) || i < 0 || i >= C.BREACH_COUNT) {
    throw new RangeError(`breach link ${i}`);
  }
  const track = state.breaches;
  return Math.min(C.BREACH_MAX_LEVELS, safeCounter(track && track[i]));
}

/** Total installed Breach levels across all cross-tier links. */
export function breachLevels(state) {
  const track = state.breaches;
  if (!Array.isArray(track)) return 0;
  let total = 0;
  for (let i = 0; i < C.BREACH_COUNT; i++) total += breachLevel(state, i);
  return total;
}

/** Breach opens once two Lattice Anchors are set (same prerequisite as Tethers). */
export function breachUnlocked(state) {
  return isUnlocked(state, "breach");
}

/** Resonance half of the next Breach level, independent of which link is charged. */
function breachResonanceCost(state) {
  const L = breachLevels(state);
  return D(C.BREACH_RESONANCE_BASE).mul(D(C.BREACH_RESONANCE_MULT).pow(L));
}

/**
 * Dual price of the next Breach level. The lifetime-Essence exponent rises
 * toward 1 as levels accumulate (0 -> 0.1 -> 0.19 ...), so Essence becomes a
 * stronger, saturating throttle the deeper the field grows; because the
 * exponent never falls, the Aether price ratio per level is always at least
 * the Resonance ratio (100x). Aether is the sovereign half (1e3x the Resonance
 * half before Essence scale).
 */
export function breachCost(state) {
  const resonance = breachResonanceCost(state);
  const exponent = 1 - Math.pow(C.BREACH_ESSENCE_DECAY, breachLevels(state));
  const lifetime = Decimal.max(state.essenceTotal, state.essence);
  const aether = resonance
    .mul(D(C.BREACH_AETHER_PER_RESONANCE))
    .mul(Decimal.max(D(1), lifetime).pow(exponent));
  return { aether, resonance };
}

/** Global Aether multiplier contributed by the installed Breach field. */
export function breachMult(state) {
  const L = breachLevels(state);
  if (L === 0) return D(1);
  return D(1).add(D(C.BREACH_POWER * L).mul(breachResonanceCost(state)));
}

/** Buy one Breach level on link `i`, paying both currencies atomically. */
export function buyBreach(state, i) {
  if (!breachUnlocked(state)) return { ok: false, reason: "locked" };
  if (i < 0 || i >= C.BREACH_COUNT) return { ok: false, reason: "eligible" };
  const cost = breachCost(state);
  if (state.aether.lt(cost.aether) || state.resonance.lt(cost.resonance)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "resonance", cost.resonance);
  if (!Array.isArray(state.breaches)) state.breaches = new Array(C.BREACH_COUNT).fill(0);
  state.breaches[i] = breachLevel(state, i) + 1;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.breach = 1;
  return { ok: true, cost };
}

/**
 * Return the price only when the Breach Relay may buy out of reserve: it must
 * leave BREACH_RELAY_ESSENCE_RESERVE banked Essence, plus the usual Aether and
 * Resonance reserves, so neither Unbinding nor the run economy is starved.
 */
function breachReserveCost(state) {
  if (!breachUnlocked(state)) return null;
  if (state.essence.lt(D(C.BREACH_RELAY_ESSENCE_RESERVE))) return null;
  const cost = breachCost(state);
  if (!state.aether.gte(cost.aether) || !state.resonance.gte(cost.resonance)) return null;
  if (cost.aether.mul(C.BREACH_RELAY_AETHER_RESERVE).gt(state.aether)) return null;
  if (cost.resonance.mul(C.BREACH_RELAY_RESONANCE_RESERVE).gt(state.resonance)) return null;
  return cost;
}

// ---- Aetheric Prisms (permanent cross-tier Flux routing) -----------------
//
// A prism link i connects tier i-1 (source) to tier i (target). Only the
// persisted active route produces. Its level L diverts PRISM_FLUX_FRACTION of
// the source tier's raw Flux and converts it at the target's base Aether/Flux
// ratio, multiplied by (1 + PRISM_POWER * L). The tap is deliberately taken
// before the existing global Flux modifiers: the remaining Flux is multiplied
// by those modifiers in fluxPS, and the converted Aether is multiplied by the
// global Aether modifiers in aetherPS. Thus no production stream is counted
// twice, and the hot path does not recompute every secondary-currency shop.

function assertPrism(i) {
  if (!Number.isInteger(i) || i < 1 || i >= C.GEN_COUNT) {
    throw new RangeError(`prism link ${i}`);
  }
}

/** Permanent level on link `i`; index zero is inert and is never a link. */
export function prismLevel(state, i) {
  if (i === 0) return 0; // index zero is inert, like the Tether track
  assertPrism(i);
  return Math.min(C.PRISM_MAX_LEVELS, safeCounter(state.prisms && state.prisms[i]));
}

/** The single active link, sanitized against a missing or hostile save value. */
export function prismRoute(state) {
  const route = safeCounter(state.prismRoute);
  return route >= 1 && route < C.GEN_COUNT ? route : 1;
}

/** Prisms are earned by the first Realization and remain disclosed afterward. */
export function prismUnlocked(state) {
  return isUnlocked(state, "prisms");
}

/** Both adjacent tiers must be running, and the source must make Flux. */
export function prismEligible(state, i) {
  if (i === 0) return false;
  assertPrism(i);
  return safeCounter(state.gens[i - 1]) > 0 && safeCounter(state.gens[i]) > 0 &&
    C.GENERATORS[i - 1].flux > 0;
}

const PRISM_AETHER_PRICE = new Map();
const PRISM_NOVA_PRICE = new Map();

/**
 * Dual price of the next level on link `i`. The Aether half is anchored to the
 * target tier's fixed ladder origin, not its current deep unit price. The Nova
 * half grows geometrically per level and per link, so a route cannot be swept
 * while its conversion benefit grows only linearly.
 */
export function prismCost(state, i) {
  assertPrism(i);
  const level = prismLevel(state, i);
  const origin = D(C.GENERATORS[i].baseCost)
    .mul(D(C.GEN_COST_MULT).pow(C.GEN_MILESTONE_FIRST));
  return {
    aether: origin
      .mul(D(C.PRISM_AETHER_BASE))
      .mul(cachedPow(PRISM_AETHER_PRICE, 1024, `a|${level}`,
        C.PRISM_AETHER_MULT, level)),
    novae: D(C.PRISM_NOVA_BASE)
      .mul(cachedPow(PRISM_NOVA_PRICE, 1024, `n|${level}`,
        C.PRISM_NOVA_MULT, level))
      .mul(cachedPow(PRISM_NOVA_PRICE, 1024, `t|${i - 1}`,
        C.PRISM_NOVA_TIER_MULT, i - 1)),
  };
}

export function canPrism(state, i) {
  if (!prismUnlocked(state) || !prismEligible(state, i)) return false;
  assertPrism(i);
  if (prismLevel(state, i) >= C.PRISM_MAX_LEVELS) return false;
  const cost = prismCost(state, i);
  return state.aether.gte(cost.aether) && state.novae.gte(cost.novae);
}

/** Select an eligible route. A level-zero route may be prepared before charging. */
export function routePrism(state, i) {
  if (!prismUnlocked(state)) return { ok: false, reason: "locked" };
  if (i === 0) return { ok: false, reason: "eligible" };
  assertPrism(i);
  if (!prismEligible(state, i)) return { ok: false, reason: "eligible" };
  state.prismRoute = i;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.prisms = 1;
  return { ok: true };
}

/** Charge both currencies atomically and make the purchased link active. */
export function buyPrism(state, i) {
  if (!prismUnlocked(state)) return { ok: false, reason: "locked" };
  if (i === 0) return { ok: false, reason: "eligible" };
  assertPrism(i);
  if (!prismEligible(state, i)) return { ok: false, reason: "eligible" };
  const level = prismLevel(state, i);
  if (level >= C.PRISM_MAX_LEVELS) return { ok: false, reason: "cap" };
  const cost = prismCost(state, i);
  if (state.aether.lt(cost.aether) || state.novae.lt(cost.novae)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "novae", cost.novae);
  if (!Array.isArray(state.prisms)) state.prisms = new Array(C.GEN_COUNT).fill(0);
  state.prisms[i] = level + 1;
  state.prismRoute = i;
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.prisms = 1;
  return { ok: true, cost };
}

/** Total installed levels and the number of links with at least one level. */
export function prismTotal(state) {
  if (!Array.isArray(state.prisms)) return 0;
  let total = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) total += prismLevel(state, i);
  return total;
}

export function prismCount(state) {
  if (!Array.isArray(state.prisms)) return 0;
  let count = 0;
  for (let i = 1; i < C.GEN_COUNT; i++) if (prismLevel(state, i) > 0) count++;
  return count;
}

/** Aether gained per unit of diverted Flux on link `i`, before global Aether. */
export function prismConversionRate(state, i) {
  assertPrism(i);
  const target = C.GENERATORS[i];
  const base = target.flux > 0
    ? D(target.aether).div(D(target.flux))
    : D(C.PRISM_FALLBACK_RATE);
  return base.mul(D(1).add(D(C.PRISM_POWER).mul(prismLevel(state, i))));
}

/** Raw Flux diverted by the active route, or zero when it is not running. */
export function prismDivertedFlux(state) {
  if (!prismUnlocked(state)) return D(0);
  const i = prismRoute(state);
  if (prismLevel(state, i) === 0 || !prismEligible(state, i)) return D(0);
  return genFluxOutput(state, i - 1).mul(D(C.PRISM_FLUX_FRACTION));
}

/** Raw Aether produced by the active prism, before global Aether multipliers. */
export function prismRawAetherPS(state) {
  const diverted = prismDivertedFlux(state);
  if (diverted.isZero()) return D(0);
  return diverted.mul(prismConversionRate(state, prismRoute(state)));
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

function relayCost(id) {
  const r = C.RELAYS[relayIndex(id)];
  return { currency: r.currency, amount: D(r.cost) };
}

// ---- global multipliers ---------------------------------------------------

/** Permanent Resonance Harmony multipliers, keyed by upgrade id. */
function resonanceMods(state) {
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
  const loomshardTotal = Decimal.max(state.loomshards, state.loomshardTotal);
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
  const loomshardMult = D(1).add(loomshardTotal).pow(C.LOOM_MULT_EXP);
  const ampMult = D(C.AMP_POWER).pow(safeCounter(state.amp));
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
  const loomEdicts = loomEdictMods(state);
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
    .mul(loomshardMult)
    .mul(ampMult)
    .mul(surge)
    .mul(imprintMult(state))
    .mul(harmonicMult(state))
    .mul(breachMult(state))
    .mul(synthesisMult(state))
    .mul(continuanceEpochMult(state))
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
    .mul(firmamentEdicts.aether)
    .mul(loomEdicts.aether);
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
  const global = globalMult(state, now);
  // The vigil dims the primary stream only: Flux and Resonance keep flowing, so
  // a dark watch slows the deep gates without silencing the secondary economy.
  return baseAetherPS(state).add(prismRawAetherPS(state)).mul(global)
    .mul(vigilAetherMult(state));
}

/** Final Aether contribution of the active prism, for the panel and telemetry. */
export function prismAetherPS(state, now = Date.now()) {
  return prismRawAetherPS(state).mul(globalMult(state, now)).mul(vigilAetherMult(state));
}

/** Flux per second. Scales with generators, conduits and a mild amplifier bonus. */
export function fluxPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (!state.gens[i] || C.GENERATORS[i].flux === 0) continue;
    total = total.add(genFluxOutput(state, i));
  }
  // Prisms and filling Tide basins tap raw Flux before the global Flux
  // modifiers. Their combined diversion is bounded by the raw stream, so the
  // remaining Flux can never become negative.
  const diverted = prismDivertedFlux(state).add(tideTotalDivertedFlux(state));
  return total.sub(diverted)
    .mul(D(1).add(D(0.25).mul(safeCounter(state.amp))))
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
    .mul(firmamentEdictMods(state).flux)
    .mul(loomEdictMods(state).flux);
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
    .mul(firmamentEdictMods(state).condense)
    .mul(loomEdictMods(state).condense);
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
    .mul(firmamentEdictMods(state).resonance)
    .mul(loomEdictMods(state).resonance);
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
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
    .mul(loomEdictMods(state).prestige)
    .mul(decreeMods(state).luminary)
    .mul(vigilThunder(state))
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
    .mul(loomEdictMods(state).prestige)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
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
    .mul(loomEdictMods(state).prestige)
    .mul(tenetMods(state).eternity)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
    .mul(loomEdictMods(state).prestige)
    .mul(sigilMods(state).infinitude)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
    loomshards: D(0),
    loomshardTotal: D(0),
    loom: 0,
    asc: 0,
    sing: 0,
    trans: 0,
    conv: 0,
    vault: 0,
    imprintReady: 0,
    watch: 0,
    vigilLit: 0,
    umbral: 0,
    synthesis: new Array(C.SYNTHESIS_VOICE_COUNT).fill(0),
    continuance: 0,
    epochs: 0,
    continuanceFocus: 0,
    palimpsest: 0,
    residue: 0,
    reliquary: 0,
    relicTier: 1,
    chronicle: 0,
    recurrence: 0,
    turns: 0,
    liturgy: 0,
    liturgyRate: C.LITURGY_DEFAULT_RATE,
    liturgyTithe: D(0),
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
    loomEdicts: new Array(C.LOOM_EDICTS.length).fill(0),
    spindles: new Array(C.GEN_COUNT).fill(0),
    wefts: new Array(C.GEN_COUNT).fill(0),
    capacitors: new Array(C.GEN_COUNT).fill(0),
    harmonics: new Array(C.HARMONICS.length).fill(0),
    convection: new Array(C.GEN_COUNT).fill(0),
    relays: new Array(C.RELAYS.length).fill(0),
    weaves: 0,
    keystones: 0,
    cadences: 0,
    cadenceCycle: 0,
    anchors: 0,
    anchorCycle: 0,
    seeds: new Array(C.GEN_COUNT).fill(0),
    tides: new Array(C.GEN_COUNT).fill(0),
    tideFill: new Array(C.GEN_COUNT).fill(0),
    heat: new Array(C.GEN_COUNT).fill(0),
    tethers: new Array(C.GEN_COUNT).fill(0),
    breaches: new Array(C.BREACH_COUNT).fill(0),
    prisms: new Array(C.GEN_COUNT).fill(0),
    prismRoute: 1,
    unlocks: {},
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

/** A deep reset starts a fresh Convergence cycle for Cadence purchases too. */
function resetConvergenceCycle(state) {
  state.conv = 0;
  state.cadenceCycle = 0;
  state.anchorCycle = 0;
}

function resetRun(state, wipeBasins = false, continuance = false) {
  // Every reset re-arms one Vault slot. Discovery is persisted here as well as
  // by syncUnlocks so a burst of consecutive resets cannot lose the layer
  // between the first Convergence and a deeper reset in the same action batch.
  if (imprintsUnlocked(state)) {
    state.imprintReady = 1;
    if (!state.unlocks) state.unlocks = {};
    state.unlocks.imprints = 1;
  } else {
    state.imprintReady = 0;
    if (state.unlocks) state.unlocks.imprints = 0;
  }
  // Aetheric Continuance is specifically the Convergence ward: it banks this
  // run's unbroken depth as permanent epochs and carries a fraction of each
  // tier's actual units into the next run. Shallow and deeper resets keep their
  // established wipe rules, so a player cannot farm epochs by spamming cheap
  // Ascensions. The carry is read BEFORE `gens` is replaced and merged with
  // Seeds below, so a Convergence turns into inheritance rather than a total
  // loss of stack.
  const gain = continuance ? continuanceEpochGain(state) : 0;
  if (gain > 0) {
    state.epochs = Math.min(C.CONTINUANCE_EPOCH_MAX, continuanceEpochs(state) + gain);
  }
  const carry = continuance ? continuanceCarry(state) : 0;
  const inherited = carry > 0 ? continuanceInherited(state, carry) : null;
  // The Palimpsest echoes Upgrade *depth* the same way: only Convergence pays
  // it, it is read from the outgoing run's live stacks before they are wiped,
  // and every other reset keeps the established total-loss wipe. An echo is a
  // starting floor for the incoming run, never a permanent Upgrade level.
  const echoed = continuance ? palimpsestEcho(state) : null;
  // Residue leaves the third slice behind: a bounded fraction of the
  // outgoing Amplifier charge becomes the incoming run's starting charge.
  // Read with the other carries before `amp` is discharged; only Convergence
  // pays it, and every other reset keeps the established total discharge.
  const residueCharge = continuance ? residueCarry(state) : 0;
  state.aether = D(0);
  state.flux = D(0);
  state.runAether = D(0);
  state.gens = inherited || new Array(C.GEN_COUNT).fill(0);
  // Ephemeris is an instruction for one reset, not a permanent tier lock.
  // Capture it above, then consume it even when a deeper reset makes the
  // focused tier ineligible; the next run starts in broadcast mode again.
  state.continuanceFocus = 0;
  state.upg = echoed || new Array(C.GEN_COUNT).fill(0);
  state.amp = residueCharge;
  // Resonators are part of the run (bought with aether, wiped with it); the
  // Resonance currency and Harmony Upgrades are permanent.
  state.resGens = new Array(C.RES_COUNT).fill(0);
  state.condenses = 0;
  state.surgeEnd = 0;
  state.surgeReadyAt = 0;
  state.runSeconds = 0;
  // Overdrive heat is this-run fire: every reset (shallow included) lets it
  // die. Tide basins are the opposite: their scale-free fill fraction
  // survives shallow resets and is wiped only at Unbinding and deeper
  // (`wipeBasins`), so banking a reset never strands basin progress.
  state.heat = new Array(C.GEN_COUNT).fill(0);
  if (wipeBasins) state.tideFill = new Array(C.GEN_COUNT).fill(0);
  // Aetheric Seeds are permanent plantings rather than permanent production:
  // every fresh run starts with the seeded unit counts, so their milestones,
  // Tether coupling and Prism eligibility rebuild immediately while Aether,
  // Flux, upgrades, amplifiers and resonators still start from zero.
  if (seedsUnlocked(state)) {
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const level = seedLevel(state, i);
      if (level > (state.gens[i] || 0)) state.gens[i] = level;
    }
  }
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
  // Persist the independent Transcendence record before the reset below, so
  // no immediate deeper reset can leave the Reservoir undisclosed.
  syncUnlocks(state);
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
  // The Recurrence counts every completed turn permanently: Convergence is
  // the only reset that turns the cathedral, so the stitch ledger grows here
  // alone and survives the deeper resets that wipe the cycle-local `conv`.
  state.turns = Math.min(C.RECURRENCE_TURNS_MAX, recurrenceTurns(state) + 1);
  // Persist the independent Convergence record before any immediate deeper
  // reset can clear the cycle-local counters. The Vault uses this record as
  // evidence after Unbinding, so it must not wait for the next animation frame.
  syncUnlocks(state);
  // Convergence wipes the run, Stardust, Cores and the whole Echo balance, and
  // replaces them with permanent Axioms. The Transcendence counter is *kept*:
  // it is the record of how far up the ladder the player has climbed, and the
  // layer is tuned so that each Convergence is paid for by a few more ladder
  // levels. Conduits, Attunements, Laws, Relays, Resonance and Harmony persist.
  resetRun(state, false, true);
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
  resetRun(state, true);
  state.stardust = D(0);
  state.cores = D(0);
  state.echoes = D(0);
  state.echoTotal = D(0);
  state.axioms = D(0);
  state.axiomTotal = D(0);
  state.asc = 0;
  state.sing = 0;
  state.trans = 0;
  resetConvergenceCycle(state);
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
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  return { ok: true, gain };
}

export function apotheosis(state) {
  if (!canApotheosis(state)) return { ok: false, reason: "requirement" };
  const gain = apotheosisGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  claimVigil(state);
  state.luminaries = state.luminaries.add(gain);
  state.luminaryTotal = state.luminaryTotal.add(gain);
  addCounter(state, "apotheosis");
  // Deeper resets wipe the Apotheosis counter and Luminaries, so disclose the
  // Meridian at the moment it is earned — the same way resetRun preserves the
  // Vault's discovery across a burst of consecutive resets.
  if (!state.unlocks) state.unlocks = {};
  state.unlocks.meridian = 1;

  // Apotheosis is above every existing ladder. It wipes the run, all reset
  // currencies and counters, and the entire Aeon cycle. Permanent investment
  // tracks survive, as do banked and lifetime Luminaries: there is no layer
  // above them, and the Apotheosis Relay is paid from banked Luminaries.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  return { ok: true, gain };
}

export function zenith(state) {
  if (!canZenith(state)) return { ok: false, reason: "requirement" };
  const gain = zenithGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  claimVigil(state);
  state.zeniths = state.zeniths.add(gain);
  state.zenithTotal = state.zenithTotal.add(gain);
  addCounter(state, "zenith");

  // Zenith restarts the complete Luminary-and-below cycle. The Zenith balance,
  // its lifetime total, Decrees, and every older permanent investment survive;
  // banked Zeniths can therefore buy the new shop immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  claimVigil(state);
  state.eternities = state.eternities.add(gain);
  state.eternityTotal = state.eternityTotal.add(gain);
  addCounter(state, "eternity");

  // Eternity restarts the complete Zenith-and-below cycle. The Eternity
  // balance, its lifetime total, Doctrines, and every older permanent
  // investment survive; banked Eternities can therefore buy the new shop and
  // the Eternity Relay immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  burnLiturgy(state);
  return { ok: true, gain };
}

export function infinitude(state) {
  if (!canInfinitude(state)) return { ok: false, reason: "requirement" };
  const gain = infinitudeGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  claimVigil(state);
  state.infinitudes = state.infinitudes.add(gain);
  state.infinitudeTotal = state.infinitudeTotal.add(gain);
  addCounter(state, "infinitude");

  // Infinitude restarts the complete Eternity-and-below cycle. The Infinitude
  // balance, its lifetime total, Tenets, and every older permanent investment
  // survive; banked Infinitudes can therefore buy the new shop and the
  // Infinitude Relay immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(sealMods(state).paragon)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.paragons = state.paragons.add(gain);
  state.paragonTotal = state.paragonTotal.add(gain);
  addCounter(state, "paragon");

  // Paragon restarts the complete Infinitude-and-below cycle. The Paragon
  // balance, its lifetime total, Sigils, and every older permanent investment
  // survive; banked Paragons can buy the Sigil shop and the Paragon Relay
  // immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(mandateMods(state).apex)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.apexes = state.apexes.add(gain);
  state.apexTotal = state.apexTotal.add(gain);
  addCounter(state, "apex");

  // Apex restarts the complete Paragon-and-below cycle. The Apex balance, its
  // lifetime total, Seals, and every older permanent investment survive;
  // banked Apexes can buy the Seal shop and the Apex Relay immediately after
  // the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(crestMods(state).ultima)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.ultimates = state.ultimates.add(gain);
  state.ultimaTotal = state.ultimaTotal.add(gain);
  addCounter(state, "ultima");

  // Ultima restarts the complete Apex-and-below cycle. The Ultima balance, its
  // lifetime total, Mandates, and every older permanent investment survive;
  // banked Ultimates can buy the Mandate shop and the Ultima Relay immediately
  // after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
  state.unbind = 0;
  state.realize = 0;
  state.confluence = 0;
  state.apotheosis = 0;
  state.zenith = 0;
  state.eternity = 0;
  state.infinitude = 0;
  state.paragon = 0;
  state.apex = 0;
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(crownMods(state).pinnacle)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.pinnacles = state.pinnacles.add(gain);
  state.pinnacleTotal = state.pinnacleTotal.add(gain);
  addCounter(state, "pinnacle");

  // Pinnacle restarts the complete Ultima-and-below cycle. The Pinnacle
  // balance, its lifetime total, Crests, and every older permanent investment
  // survive; banked Pinnacles can buy the Crest shop and the Pinnacle Relay
  // immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(mirrorMods(state).summit)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.summits = state.summits.add(gain);
  state.summitTotal = state.summitTotal.add(gain);
  addCounter(state, "summit");

  // Summit restarts the complete Pinnacle-and-below cycle. The Summit balance,
  // its lifetime total, Crowns, and every older permanent investment survive;
  // banked Summits can buy the Crown shop and the Summit Relay immediately
  // after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(verdictMods(state).horizon)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.horizons = state.horizons.add(gain);
  state.horizonTotal = state.horizonTotal.add(gain);
  addCounter(state, "horizon");

  // Horizon restarts the complete Summit-and-below cycle. The Horizon balance,
  // its lifetime total, Mirrors, and every older permanent investment survive;
  // banked Horizons can buy the Mirror shop and the Horizon Relay immediately
  // after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(firmamentEdictMods(state).eschaton)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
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
  claimVigil(state);
  state.eschatons = state.eschatons.add(gain);
  state.eschatonTotal = state.eschatonTotal.add(gain);
  addCounter(state, "eschaton");

  // Eschaton restarts the complete Horizon-and-below cycle. The Eschaton
  // balance, its lifetime total, Verdicts, and every older permanent investment
  // survive; banked Eschatons can buy the Verdict shop and the Eschaton Relay
  // immediately after the reset.
  resetRun(state, true);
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
  resetConvergenceCycle(state);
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
  burnLiturgy(state);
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
    .mul(loomEdictMods(state).prestige)
    .mul(loomEdictMods(state).firmament)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
    .floor();
}

export function canFirmament(state) {
  return state.eschatonTotal.gte(firmamentReq(state));
}

export function firmament(state) {
  if (!canFirmament(state)) return { ok: false, reason: "requirement" };
  const gain = firmamentGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  claimVigil(state);
  state.firmaments = state.firmaments.add(gain);
  state.firmamentTotal = state.firmamentTotal.add(gain);
  addCounter(state, "firmament");
  resetRun(state, true);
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
    "asc", "sing", "trans", "unbind", "realize", "confluence",
    "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex",
    "ultima", "pinnacle", "summit", "horizon", "eschaton",
  ]) state[field] = 0;
  resetConvergenceCycle(state);
  burnLiturgy(state);
  return { ok: true, gain };
}

// ---- loom (twentieth reset layer) -----------------------------------------
export function loomReq(state) {
  return D(C.LOOM_REQ_FIRMAMENT_BASE).mul(D(C.LOOM_REQ_MULT).pow(state.loom));
}

/** Reward is a pure function of the current threshold, so overshoot is inert. */
export function loomGain(state) {
  const mods = loomEdictMods(state);
  let recurrence = D(1);
  for (const layerMods of [
    lawMods, vowMods, accordMods, decreeMods, doctrineMods, tenetMods,
    sigilMods, sealMods, mandateMods, crestMods, crownMods, mirrorMods,
    verdictMods, firmamentEdictMods,
  ]) recurrence = recurrence.mul(layerMods(state).prestige);
  return loomReq(state).div(C.LOOM_REQ_FIRMAMENT_BASE)
    .pow(C.LOOM_GAIN_EXP)
    .mul(recurrence)
    .mul(mods.prestige)
    .mul(vigilThunder(state))
    .mul(reliquaryPrestige(state))
    .mul(chroniclePrestige(state))
    .mul(recurrencePrestige(state))
    .mul(liturgyPrestige(state))
    .floor();
}

export function canLoom(state) {
  return state.firmamentTotal.gte(loomReq(state));
}

export function loom(state) {
  if (!canLoom(state)) return { ok: false, reason: "requirement" };
  const gain = loomGain(state);
  if (gain.lte(0)) return { ok: false, reason: "gain" };
  claimVigil(state);
  state.loomshards = state.loomshards.add(gain);
  state.loomshardTotal = state.loomshardTotal.add(gain);
  addCounter(state, "loom");
  resetRun(state, true);
  // Loomshards and every permanent track survive; Firmaments and all
  // cycle-local balances/records/counters below the new deepest layer do not.
  for (const field of [
    "stardust", "cores", "echoes", "echoTotal", "axioms", "axiomTotal",
    "essence", "essenceTotal", "novae", "novaTotal", "aeons", "aeonTotal",
    "luminaries", "luminaryTotal", "zeniths", "zenithTotal", "eternities",
    "eternityTotal", "infinitudes", "infinitudeTotal", "paragons",
    "paragonTotal", "apexes", "apexTotal", "ultimates", "ultimaTotal",
    "pinnacles", "pinnacleTotal", "summits", "summitTotal", "horizons",
    "horizonTotal", "eschatons", "eschatonTotal", "firmaments",
    "firmamentTotal",
  ]) state[field] = D(0);
  for (const field of [
    "asc", "sing", "trans", "unbind", "realize", "confluence",
    "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex",
    "ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament",
  ]) state[field] = 0;
  resetConvergenceCycle(state);
  burnLiturgy(state);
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
  addHeat(state, i, k * C.HEAT_PER_UNIT);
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
  addHeat(state, i, C.HEAT_PER_UPGRADE);
  return { ok: true, cost };
}

export function buyAmp(state) {
  const cost = ampCost(state);
  if (state.aether.lt(cost.aether) || state.flux.lt(cost.flux)) {
    return { ok: false, reason: "resources" };
  }
  charge(state, "aether", cost.aether);
  charge(state, "flux", cost.flux);
  state.amp = safeCounter(state.amp) + 1;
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
  addHeat(state, i, k * C.HEAT_PER_CONDUIT);
  return { ok: true, cost };
}

export function buyConduitMax(state, i) {
  const k = maxAffordableConduit(state, i);
  if (k <= 0) return { ok: false, reason: "aether" };
  return buyConduit(state, i, k);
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

// ---- reset ladder order ---------------------------------------------------

/**
 * The reset ladder, deepest first. One ordered list drives the "deepest ready
 * reset wins" automation rule, the header readiness badge and the Resets panel,
 * so those three can never disagree about which rung is primed.
 */
const RESET_LADDER = [
  { id: "loom", can: canLoom },
  { id: "firmament", can: canFirmament },
  { id: "eschaton", can: canEschaton },
  { id: "horizon", can: canHorizon },
  { id: "summit", can: canSummit },
  { id: "pinnacle", can: canPinnacle },
  { id: "ultima", can: canUltima },
  { id: "apex", can: canApex },
  { id: "paragon", can: canParagon },
  { id: "infinitude", can: canInfinitude },
  { id: "eternity", can: canEternity },
  { id: "zenith", can: canZenith },
  { id: "apotheosis", can: canApotheosis },
  { id: "confluence", can: canConfluence },
  { id: "realize", can: canRealize },
  { id: "unbind", can: canUnbind },
  { id: "converge", can: canConverge },
  { id: "transcend", can: canTranscend },
  { id: "singularity", can: canSingularity },
  { id: "ascend", can: canAscend },
];

/** Reset ids, deepest first. */
export const RESET_IDS = RESET_LADDER.map((layer) => layer.id);
const RESET_RELAY_INDICES = RESET_LADDER.map((layer) => relayIndex(layer.id));

/** Deepest reset whose requirement is met right now, or null. */
export function deepestReadyReset(state) {
  for (const layer of RESET_LADDER) {
    try {
      if (layer.can(state)) return layer.id;
    } catch {
      // A tampered save must never break the loop that guards every reset.
    }
  }
  return null;
}

// ---- automation -----------------------------------------------------------

/**
 * Runs every owned Relay. Resets are resolved deepest-first so a shallow relay
 * can never wipe progress a deeper one is waiting on. Purchases are capped per
 * call because `runAutomation` is invoked from the frame loop, not from a user
 * gesture: without the caps a single catch-up tick could buy thousands of
 * levels and stall the frame. The optional `{ tethers: false }` control is used
 * only by the balance simulator; it disables Tether purchases without changing
 * Anchor, milestone production, or any other relay. The optional
 * `generatorValue(state, i)` hook lets that simulator rank generator purchases
 * without changing their prices or atomic charging.
 */
export function runAutomation(state, now = Date.now(), options = {}) {
  const relays = state.relays;
  // With no owned relay there is no automatic action to perform. Besides being
  // the common early-game case, this avoids evaluating every deep requirement
  // on every 100 ms tick.
  if (!relays || relays.length === 0 || !relays.some((flag) => flag > 0)) return 0;
  const tethersEnabled = !options || options.tethers !== false;
  // The matched no-Tides control disables the Tidal Relay and its reset hold together.
  const tidesEnabled = !options || options.tides !== false;
  const generatorValue = options && options.generatorValue;
  let actions = 0;
  const owned = (id) => relays[relayIndex(id)] > 0;

  // Deepest *available* reset wins, even when that relay is not owned yet.
  // A shallower relay must never fire while a deeper reset is ready: doing so
  // throws away the run the player is about to convert (with only the
  // Singularity relay installed, auto-collapse would otherwise reset the run
  // every tick and permanently starve the Transcendence requirement).
  // If only purchase relays are owned, no automatic reset can fire and the
  // deepest-ready scan is unnecessary. If any reset relay is owned, retain the
  // full scan so a missing deeper relay still blocks every shallower reset.
  const hasResetRelay = RESET_RELAY_INDICES.some((index) => relays[index] > 0);
  const pending = hasResetRelay ? deepestReadyReset(state) : null;
  // Relays only reset a run once it has had time to be productive. Without
  // this floor a fully automated game resets every fraction of a second, and
  // the run-scoped halves of the economy (flux for amplifiers, resonators for
  // Resonance) never accumulate — the tracks silently die out late-game.
  if (pending && owned(pending) && state.runSeconds >= C.RELAY_MIN_RUN_SECONDS) {
    if (pending === "loom") loom(state);
    else if (pending === "firmament") firmament(state);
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

  // The Lattice Relay weaves a bounded number of levels per pass. A weave
  // spends Resonance as well as Aether, so an unbounded drip would drain the
  // permanent currency the Harmony shop also draws on.
  if (owned("lattice")) {
    // Weave out of reserve only. Weave prices climb 1e10x per level, so a relay
    // that simply bought whatever it could afford would drain the whole run into
    // one weave and starve every generator on the very next frame.
    for (let i = 0; i < C.LATTICE_RELAY_WEAVES; i++) {
      const cost = weaveCost(state);
      if (cost.aether.mul(C.LATTICE_RELAY_AETHER_RESERVE).gt(state.aether)) break;
      if (cost.resonance.mul(C.LATTICE_RELAY_RESONANCE_RESERVE).gt(state.resonance)) break;
      if (!buyWeave(state).ok) break;
      actions++;
    }
  }

  // The Seeding Relay plants out of the same reserve discipline as the Lattice
  // Relay. A Seed only pays off on the next reset, so an unbounded drip would
  // starve the current run's generators for a future benefit.
  if (owned("seed") && seedsUnlocked(state)) {
    for (let step = 0; step < C.SEED_RELAY_LEVELS; step++) {
      let best = -1;
      let bestCost = null;
      for (let i = 0; i < C.GEN_COUNT; i++) {
        const cost = seedReserveCost(state, i);
        if (!cost) continue;
        if (bestCost === null || cost.aether.lt(bestCost.aether)) {
          bestCost = cost;
          best = i;
        }
      }
      if (best < 0 || !buySeed(state, best).ok) break;
      actions++;
    }
  }

  // The Tidal Relay dams one full, affordable basin per pass out of the same
  // triple reserve discipline, so an automatic reset cannot wipe impounded Flux
  // while the run's Aether and Flux banks stay funded.
  if (tidesEnabled && owned("tide") && tidesUnlocked(state)) {
    let best = -1;
    let bestCost = null;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const cost = tideReserveCost(state, i);
      if (!cost) continue;
      if (bestCost === null || cost.flux.lt(bestCost.flux)) {
        bestCost = cost;
        best = i;
      }
    }
    if (best >= 0) {
      for (let n = 0; n < C.TIDE_RELAY_LEVELS; n++) {
        if (!buyTide(state, best).ok) break;
        actions++;
      }
    }
  }

  // The Harmonics Relay charges one affordable Capacitor and tunes one
  // affordable Resonance Harmonic per pass, out of reserve, so neither purchase
  // can drain the Aether and Resonance banks that generators and weaves need.
  if (owned("harmonic") && capacitanceUnlocked(state)) {
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (!state.gens[i]) continue;
      const cost = capacitorCost(state, i);
      if (cost.aether.mul(C.HARMONIC_RELAY_AETHER_RESERVE).gt(state.aether)) continue;
      if (cost.flux.mul(C.HARMONIC_RELAY_FLUX_RESERVE).gt(state.flux)) continue;
      if (buyCapacitor(state, i).ok) {
        actions++;
        break;
      }
    }
    if (harmonicsUnlocked(state)) {
      for (let i = 0; i < C.HARMONICS.length; i++) {
        const cost = harmonicCost(state, i);
        if (cost.aether.mul(C.HARMONIC_RELAY_AETHER_RESERVE).gt(state.aether)) continue;
        if (cost.resonance.mul(C.HARMONIC_RELAY_RESONANCE_RESERVE).gt(state.resonance)) continue;
        if (buyHarmonic(state, i).ok) {
          actions++;
          break;
        }
      }
    }
  }

  // The Convection Relay buys one level on the cheapest eligible tier per pass,
  // out of reserve. Convection prices are anchored to a tier's unit price, which
  // the Conduit Relay is also driving up, so an unbounded drip would otherwise
  // drain the run into a single level and starve the generators it amplifies.
  if (owned("convection") && convectionUnlocked(state)) {
    let best = -1;
    let bestCost = null;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (!state.gens[i]) continue;
      if (convectionLevel(state, i) >= C.CONVECTION_MAX_LEVELS) continue;
      const cost = convectionCost(state, i);
      if (cost.aether.mul(C.CONVECTION_RELAY_RESERVE).gt(state.aether)) continue;
      if (cost.resonance.mul(C.CONVECTION_RELAY_RESERVE).gt(state.resonance)) continue;
      if (bestCost === null || cost.aether.lt(bestCost)) {
        bestCost = cost.aether;
        best = i;
      }
    }
    if (best >= 0) {
      for (let i = 0; i < C.CONVECTION_RELAY_LEVELS; i++) {
        if (!buyConvection(state, best).ok) break;
        actions++;
      }
    }
  }

  // The Breach Relay rotates through the cross-tier links, keeping a banked
  // Essence reserve so Unbinding is never starved and charging one level per
  // pass out of Aether and Resonance reserves.
  if (owned("breach") && breachUnlocked(state) && breachReserveCost(state)) {
    let link = 0;
    for (let i = 0; i < C.BREACH_COUNT; i++) {
      if (breachLevel(state, i) < breachLevel(state, link)) link = i;
    }
    if (buyBreach(state, link).ok) actions++;
  }

  // The same Lattice Relay also links one eligible Tether per pass, out of the
  // same reserve, so linking cannot drain the Aether bank or Resonance reserve
  // that weaves and generators need. Cheapest eligible link first keeps the
  // ladder shallow-to-deep instead of jumping to an unaffordable high tier.
  if (owned("lattice") && tethersEnabled && tethersUnlocked(state)) {
    let best = -1;
    let bestCost = null;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      const cost = tetherReserveCost(state, i);
      if (!cost) continue;
      if (bestCost === null || cost.aether.lt(bestCost)) {
        bestCost = cost.aether;
        best = i;
      }
    }
    if (best >= 0 && buyTether(state, best).ok) actions++;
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
      const ratio = generatorValue
        ? generatorValue(state, i)
        : genMarginalAether(state, i).div(cost);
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
  // Liturgy diverts part of gross Aether production onto the altar each tick:
  // what is burnt is gone from the bank and from run/lifetime Aether, and
  // recorded in the run-scoped offering that Eternity+ burns for prestige.
  // Rate 0 (the default, and any save before the first Zenith) is exact.
  const litRate = liturgyRate(state);
  let offered = D(0);
  let kept = a;
  if (litRate > 0 && a.gt(0)) {
    offered = a.mul(litRate);
    kept = a.sub(offered);
  }
  state.aether = state.aether.add(kept);
  state.flux = state.flux.add(f);
  state.resonance = state.resonance.add(res);
  state.runAether = state.runAether.add(kept);
  state.lifeAether = state.lifeAether.add(kept);
  if (offered.gt(0)) state.liturgyTithe = liturgyTitheOf(state).add(offered);
  const play = safeDuration(state.playSeconds);
  const run = safeDuration(state.runSeconds);
  state.playSeconds = Math.min(MAX_SAFE_INT, play + capped);
  state.runSeconds = Math.min(MAX_SAFE_INT, run + capped);
  // Fill each Tide basin as a scale-free fraction of this tier's live Flux:
  // diverting TIDE_FLUX_FRACTION per second against a capacity of
  // TIDE_CHARGE_SECONDS of output fills in TIDE_FILL_SECONDS of tier-running
  // time, at any scale, and the fraction survives shallow resets.
  if (tidesUnlocked(state)) {
    if (!Array.isArray(state.tideFill)) state.tideFill = new Array(C.GEN_COUNT).fill(0);
    const step = capped / C.TIDE_FILL_SECONDS;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (!state.gens[i] || C.GENERATORS[i].flux <= 0) continue;
      const cur = tideFillOf(state, i);
      if (cur >= 1) continue;
      state.tideFill[i] = Math.min(1, cur + step);
    }
  }
  // The vigil keeps (or fades) its watch in real run time, like tide basins,
  // so a backgrounded tab cannot bank free darkness.
  advanceVigil(state, capped);
  // Overdrive heat cools linearly every tick, on every tier, earned or not.
  if (Array.isArray(state.heat)) {
    const loss = C.HEAT_DECAY_PER_SECOND * capped;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (state.heat[i] > 0) state.heat[i] = Math.max(0, state.heat[i] - loss);
    }
  }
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
    syncUnlocks(state);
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
  syncUnlocks(state);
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
