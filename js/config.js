/**
 * Balance configuration. Every tunable number lives here so the economy can be
 * audited and re-balanced without touching engine logic.
 *
 * Design rules enforced by these numbers (see AUDIT.md):
 *  - Generator cost grows 1.15x per unit while output is linear; deep tier
 *    stacks surcharge future units so no enhanced tier dominates forever.
 *  - Generator upgrades cost 10x per level but multiply output 3x -> stagnate.
 *  - Amplifiers cost 10x (aether) / 6x (flux) per level but give 2x -> stagnate.
 *  - Conduits cost 12x aether per level and give 2x (aether) / 1.15x (flux) -> stagnate.
 *  - Attunements cost 8x banked Echoes per level and give at most 2x -> stagnate.
 *  - Aether Laws cost 1e30x Aether / 1e4x Axioms and give at most 3x -> stagnate.
 *  - Vows cost 100x banked Essence per level and give at most 2x -> stagnate.
 *  - Luminary Accords cost 1e30x Aether / 1e12x Luminaries and give at most 2x
 *    -> stagnate.
 *  - Zenith Decrees cost 1e36x Aether / 1e18x Zeniths and give at most 2x
 *    -> stagnate.
 *  - Eternity Doctrines cost 1e42x Aether / 1e24x Eternities and give at most
 *    2x -> stagnate.
 *  - Infinitude Tenets cost 1e48x Aether / 1e30x Infinitudes and give at most
 *    2x -> stagnate.
 *  - Paragon Sigils cost 1e54x Aether / 1e36x Paragons and give at most 2x
 *    -> stagnate.
 *  - Apex Seals cost 1e60x Aether / 1e42x Apexes and give at most 2x
 *    -> stagnate.
 *  - Ultima Mandates cost 1e66x Aether / 1e48x Ultimates and give at most 2x
 *    -> stagnate.
 *  - Pinnacle Crests cost 1e72x Aether / 1e54x Pinnacles and give at most 2x
 *    -> stagnate.
 *  - Summit Crowns cost 1e78x Aether / 1e60x Summits and give at most 2x
 *    -> stagnate.
 *  - Horizon Mirrors cost 1e84x Aether / 1e66x Horizons and give at most 2x
 *    -> stagnate.
 *  - Eschaton Verdicts cost 1e90x Aether / 1e72x Eschatons and give at most 2x
 *    -> stagnate.
 *  - Firmament Edicts cost 1e96x Aether / 1e78x Firmaments and give at most 2x
 *    -> stagnate.
 *  - Loom Edicts cost 1e102x Aether / 1e84x Loomshards and give at most 2x
 *    -> stagnate.
 *  - Aetheric Seeds grant starting generator units on every reset. Their price
 *    is anchored to the tier's live unit cost and grows 1e6x (Aether) / 1e4x
 *    (Resonance) per level, while the payoff is only one linear unit subject to
 *    the same 1.15^n unit-price curve -> stagnate.
 *  - Aetheric Tides divert a share of each tier's live Flux into a run-scoped
 *    basin; damming a full basin costs Aether, banked Flux and Resonance whose
 *    geometric curves (1e5x / 1e4x / 1e3x) outrun the linear 1 + 0.25 x level
 *    Aether-and-Flux multiplier, while the 1.15^n unit price still wins -> stagnate.
 *  - Aetheric Capacitance lets generator count milestones lift Flux as well as
 *    Aether, and per-tier Capacitor levels multiply that tier's Aether by
 *    1 + CAP_POWER x level x (1 + milestones). Aether cost grows 1e12x and Flux
 *    cost grows 1e6x per level while the effect grows linearly -> stagnate.
 *  - Aetheric Harmonics gathers the installed Capacitor levels into a global
 *    Harmonic Order shared by every tier and multiplies all Aether production by
 *    1 + HARMONIC_POWER x Harmonic Order x sum of Harmonic levels. Resonance
 *    Harmonics cost 1e15x Aether and 1e5x Resonance per level, so their
 *    geometric price outruns the linear field forever.
 *  - The Aetheric Lattice raises the count-milestone base by 0.15 per weave for
 *    1e10x Aether and 4x Resonance per weave. Power grows linearly, the price
 *    grows geometrically, and the exponential unit cost still outruns every
 *    milestone power law, so the layer stagnates without ever snapping.
 *  - Lattice Keystones move the deep-stack unit-price surcharge threshold by
 *    1e12x per level for three levels, paid in Aether and Resonance.
 *  - Lattice Cadence compresses the count-milestone threshold step through a
 *    bounded sequence (2x -> 1.6x -> 1.44x -> 1.3248x). Milestones arrive more
 *    often, but the unit price still grows exponentially while milestone output
 *    is only a power law, and the price rises geometrically per level, so the
 *    layer stagnates honestly.
 *  - Lattice Anchor lowers the first count-milestone threshold (25 -> 18 ->
 *    12 -> 8 units) for three levels. The whole milestone ladder shifts down
 *    by a bounded factor, so at any count the tier gains at most a few extra
 *    milestones; the power-law exponent and the exponential unit price are
 *    unchanged, and the price rises geometrically per level.
 *  - Generator count milestones give x1.25 per doubling from 25 units, a power
 *    law that the x1.15 exponential unit price still outruns at every scale.
 *  - Relays are one-off purchases: they change *when* automation acts, never
 *    how much a mechanic produces.
 *  - Prestige requirements grow steeply (8x / 1000x / 1e8x / 1e6x / 1e60x /
 *    1e36x / 1e36x / 1e36x / 1e48x / 1e60x / 1e72x / 1e96x / 1e120x / 1e144x /
 *    1e168x / 1e192x / 1e216x / 1e240x / 1e264x / 1e288x), and gains derive from the
 *    threshold rather than overshoot. Every reset layer except Convergence has
 *    gain exponent * multiplier exponent = 1; Convergence uses 2.5 to traverse
 *    its long ladder, bounded by its threshold jumps and the Relay's minimum
 *    run age.
 *  - Deep reset shops spend both Aether and their banked currency. The deepest
 *    Doctrines remain infinite without becoming a runaway production loop.
 */

export const GEN_COST_MULT = 1.15;

/**
 * Upgrades and Conduits may amplify a tier freely up to this stack. Beyond it,
 * the excess stack also raises that tier's future unit price. Early progression
 * keeps its familiar acceleration; at deep scale, enhancing one cheap tier can
 * no longer make it the best generator forever.
 */
export const GEN_STACK_FREE_MULT = 1e12;

/**
 * Generator count milestones: depth-within-a-run rewards.
 *
 * A tier's aether and flux output is multiplied by GEN_MILESTONE_POWER once for
 * every count threshold it passes (25, 50, 100, 200, ...). Output therefore
 * grows as a mild power of the unit count (n^0.32) instead of purely linearly.
 *
 * Anti-runaway: the unit price still grows GEN_COST_MULT^n, i.e. exponentially
 * in the count, while the milestone factor is only a power law. The cost curve
 * outruns the milestone curve for every tier at every scale, so milestones
 * reward breadth and deep runs without ever letting one tier become the whole
 * economy (see `genUnitCost` and the stack surcharge above). Milestones are
 * run-scoped because the counts they measure are wiped by every reset.
 */
export const GEN_MILESTONE_FIRST = 25;
export const GEN_MILESTONE_STEP = 2;
export const GEN_MILESTONE_POWER = 1.25;
/**
 * Defensive cap on milestone steps. 25 * 2^39 is already past MAX_GEN_COUNT,
 * and even the tightest Lattice Cadence step (1.3248) needs fewer than 90 steps
 * to pass MAX_GEN_COUNT, so 96 is unreachable in normal play and only guards a
 * tampered count.
 */
export const GEN_MILESTONE_MAX_STEPS = 96;

export const GENERATORS = [
  { id: "spark",     name: "Spark Collector",  baseCost: 10,       aether: 0.5,     flux: 0.02, desc: "A tiny spark of aether, harvested by hand. Traces of flux cling to it." },
  { id: "coil",      name: "Flux Coil",        baseCost: 120,      aether: 4,       flux: 0.08, desc: "Coils that hum with latent aether, and leak a little flux." },
  { id: "siphon",    name: "Aether Siphon",    baseCost: 1400,     aether: 32,      flux: 0.25, desc: "Draws aether straight from the ambient field, flux with it." },
  { id: "condenser", name: "Flux Condenser",   baseCost: 16000,    aether: 220,     flux: 0.5, desc: "Condenses stray flux into usable aether." },
  { id: "reactor",   name: "Aether Reactor",   baseCost: 190000,   aether: 1600,    flux: 3,   desc: "A contained reaction that never cools." },
  { id: "well",      name: "Singularity Well", baseCost: 2.4e6,    aether: 12000,   flux: 18,  desc: "Taps the pressure of a collapsed star." },
  { id: "tap",       name: "Void Tap",         baseCost: 3.2e7,    aether: 95000,   flux: 110, desc: "Opens a seam into the void and drinks." },
  { id: "engine",    name: "Eternity Engine",  baseCost: 4.5e8,    aether: 800000,  flux: 700, desc: "The last engine; it runs on forever." },
  // ---- Horizon tier (Expansion 4) -------------------------------------------
  // Value per aether of each tier (aether/baseCost) sits just below the one
  // before it. Eternity Engine is preferred for its first two units, then the
  // Horizon takes over, so the new tiers are bought during normal play.
  { id: "horizon",   name: "Event Horizon",    baseCost: 6e10,     aether: 8.5e7,   flux: 6000, desc: "A surface where aether falls in and never returns; it is harvested as it crosses." },
  { id: "paradox",   name: "Paradox Engine",   baseCost: 9e12,     aether: 1e10,    flux: 4.2e4, desc: "Runs a loop that pays out more than it consumes, and keeps paying." },
  // ---- Expansion 6: the Equilibrium tiers ------------------------------------
  // Same pattern as the Horizon pair: each tier's value per aether sits just
  // below the one before it (1.11e-3 -> 8.7e-4 -> 6.8e-4), so the new tiers are
  // bought during normal play instead of being ignored or dominating.
  { id: "recursion", name: "Recursion Spire",  baseCost: 1.3e15,   aether: 1.13e12, flux: 2.9e5, desc: "A tower that contains itself; every floor runs the floor below and pays it in aether." },
  { id: "omega",     name: "Omega Bloom",      baseCost: 1.7e17,   aether: 1.15e14, flux: 2.1e6, desc: "The last number, flowering. Each petal counts everything that came before it." },
  // ---- Ascension tier (Expansion 8) ----------------------------------------
  // Same pattern as the Equilibrium pair: each tier's value per aether sits just
  // below the one before it (6.8e-4 -> 5.5e-4 -> 4.7e-4), so the new tiers are
  // bought during the Transcendence-cycle climb rather than ignored or dominating.
  { id: "forge",  name: "Ascendant Forge",  baseCost: 2.2e22,  aether: 1.2e19,  flux: 2.2e11, desc: "Forges aether from the memory of every aether that ever was. The forge never cools." },
  // Keep the historical id stable for saves; the display name distinguishes
  // this generator from the Aetheric Loom reset added in save v26.
  { id: "loom",   name: "Infinite Loom Engine", baseCost: 3e27, aether: 1.4e24, flux: 2.6e16, desc: "Weaves aether into a thread that has no end; each weave pays out the whole spool." },
  // ---- Transfinite tier (Expansion 10) --------------------------------------
  // Same pattern as the Ascension pair: each tier's value per aether sits just
  // below the one before it (4.7e-4 -> 4.0e-4 -> 3.4e-4), so the new tiers are
  // bought during the deep Convergence/Unbinding climb rather than ignored or
  // dominating. The Loom's marginal unit value drops 1.15x per unit owned, so
  // the Aleph Cascade overtakes it after roughly a dozen Infinite Loom Engine purchases.
  { id: "aleph",    name: "Aleph Cascade",       baseCost: 4e32,   aether: 1.6e29,  flux: 3e21,   desc: "A waterfall of every countable thing, pouring through the smallest eternity." },
  { id: "absolute", name: "Absolute Monolith",   baseCost: 5.6e37, aether: 1.9e34,  flux: 4e26,   desc: "A monolith beyond every cardinal; it pays aether as if counting toward the uncountable." },
  // ---- Boundless tier (Expansion 11) ---------------------------------------
  // Same pattern as the Ascension and Transfinite pairs: each tier's value per
  // aether sits just below the one before it (3.4e-4 -> 2.9e-4 -> 2.4e-4), so
  // the new tiers are bought during the deepest Infinity-cycle climb rather
  // than ignored or dominating. The Absolute Monolith's marginal unit value
  // drops 1.15x per unit owned, so the Ouroboros Reactor overtakes it after
  // roughly a dozen Monolith purchases.
  { id: "ouroboros", name: "Ouroboros Reactor",  baseCost: 8e39,   aether: 2.3e36, flux: 5e31,   desc: "An engine that consumes its own exhaust and grows hotter; every cycle pays the last one's aether forward." },
  { id: "boundless", name: "Boundless Spire",    baseCost: 1.2e42, aether: 2.9e38, flux: 6.7e36, desc: "A spire with no top and no bottom; it counts the rung it stands on and pays out every rung below." },
  // ---- Apex tier -------------------------------------------------------------
  // Same pattern as the Boundless pair: each tier's value per aether sits just
  // below the one before it (2.4e-4 -> 2.0e-4 -> 1.7e-4), so the new tiers are
  // bought during the deepest Paragon-cycle climb rather than ignored or
  // dominating. The Boundless Spire's marginal unit value drops 1.15x per unit
  // owned, so the Diagonal Engine overtakes it after a few Spire purchases.
  // Flux scales with aether output (unlike the Boundless pair's outsized flux
  // jump), keeping each tier's aether-to-flux output ratio near the Spire's.
  { id: "diagonal",  name: "Diagonal Engine",    baseCost: 1.8e44, aether: 3.6e40, flux: 8e38,   desc: "Lists every cardinal it can count, then steps off the diagonal and pays out the missing one." },
  { id: "ackermann", name: "Ackermann Reactor",  baseCost: 2.7e46, aether: 4.5e42, flux: 1e41,   desc: "Runs the Ackermann recursion one level deeper than the last; each level pays out everything below it." },
  // ---- Ultima tier -------------------------------------------------------------
  // Same pattern as the Apex pair: each tier's value per aether sits just below
  // the one before it (1.7e-4 -> 1.4e-4 -> 1.2e-4), so the new tiers are bought
  // during the deepest Apex-cycle climb rather than ignored or dominating. The
  // Ackermann Reactor's marginal unit value drops 1.15x per unit owned, so the
  // Busy Beaver Engine overtakes it after a few Reactor purchases. Flux scales
  // with aether output, keeping each tier's aether-to-flux ratio near the
  // Ackermann Reactor's.
  { id: "busybeaver", name: "Busy Beaver Engine", baseCost: 4.1e48, aether: 5.7e44, flux: 1.3e43, desc: "Runs the busiest machine on every tape there is; the longest silence it survives pays out more aether than everything shorter combined." },
  { id: "goodstein",  name: "Goodstein Reactor",  baseCost: 6.2e50, aether: 7.4e46, flux: 1.6e45, desc: "Counts a sequence that always reaches zero yet outgrows every tower of exponentials on the way down, and pays at every step." },
  // ---- Summit tier -----------------------------------------------------------
  // Same pattern as the Ultima pair: each tier's value per aether sits just
  // below the one before it (1.2e-4 -> 9.8e-5 -> 8.2e-5), so the new tiers are
  // bought during the deepest Pinnacle-cycle climb rather than ignored or
  // dominating. The Goodstein Reactor's marginal unit value drops 1.15x per
  // unit owned, so the Hydra Reactor overtakes it after a few Reactor
  // purchases. Flux scales with aether output, keeping each tier's
  // aether-to-flux ratio near the Goodstein Reactor's.
  { id: "hydra", name: "Hydra Reactor", baseCost: 9.4e52, aether: 9.2e48, flux: 2.1e47, desc: "Grows a new head for every head cut and pays out the whole writhing tangle; the battle only ends because the sequence is finite." },
  { id: "graham", name: "Graham Engine", baseCost: 1.4e55, aether: 1.15e51, flux: 2.6e49, desc: "Runs a tower of arrows so tall it has no name; every level of the tower pays what all the levels below it could not count." },
  // ---- Horizon tier -------------------------------------------------------
  // Same pattern as the Summit pair: each tier's value per aether sits just
  // below the one before it (8.2e-5 -> 6.7e-5 -> 5.4e-5), so the new tiers are
  // bought during the deepest Summit-cycle climb rather than ignored or
  // dominating. The Graham Engine's marginal unit value drops 1.15x per unit
  // owned, so the Tree Engine overtakes it after a few Engine purchases.
  // Flux scales with aether output, keeping each tier's aether-to-flux ratio
  // near the Graham Engine's.
  { id: "tree", name: "TREE Function Engine", baseCost: 2e57, aether: 1.35e53, flux: 3e51, desc: "Counts the gap between layers of a finite-but-unreachable tree; every level of the tree pays the aether that the level below could not name." },
  { id: "rayo", name: "Rayo Generator", baseCost: 3.2e59, aether: 1.7e55, flux: 3.6e53, desc: "Names the smallest number that a first-order formula can define in a googol symbols; the definition itself pays aether as it is spoken." },
  // ---- Eschaton tier -------------------------------------------------------
  // Same pattern as the Summit pair: each tier's value per aether sits just
  // below the one before it (5.3e-5 -> 4.3e-5 -> 3.5e-5), so the new tiers are
  // bought during the deepest Horizon-cycle climb rather than ignored or
  // dominating. The Rayo Generator's marginal unit value drops 1.15x per unit
  // owned, so the Strong Critical Graph overtakes it after a few purchases.
  // Flux scales with aether output, keeping each tier's aether-to-flux ratio
  // near the Rayo Generator's.
  { id: "scg", name: "Strong Critical Graph", baseCost: 5e61, aether: 2.15e57, flux: 4.5e55, desc: "Draws the strongest critical graph of its size; the graph outgrows the TREE count of its own shape and pays aether for every node it contains." },
  { id: "loader", name: "Loader Number Engine", baseCost: 8e63, aether: 2.8e59, flux: 5.9e57, desc: "Loads its own definition one level deeper each run; every level pays out a number the previous level could not name." },
  // ---- Firmament tier ------------------------------------------------------
  // Each unit's initial value per aether sits below the Loader Engine's
  // (3.5e-5 -> 2.8e-5 -> 2.2e-5). Exponential unit prices and the deep-stack
  // surcharge still outpace linear output and count milestones. These tiers
  // are bought during the Eschaton-cycle climb, not with reset currency.
  { id: "fish", name: "Fish Number Engine", baseCost: 1.2e66, aether: 3.4e61, flux: 7.2e59, desc: "Feeds its output through a mapping that keeps mapping the map; every iteration pays more aether than its inputs could hold." },
  { id: "xi", name: "Xi Function Reactor", baseCost: 1.8e68, aether: 4e63, flux: 8.7e61, desc: "Climbs a hierarchy beyond ordinary recursion and converts the unspent magnitude into aether at every step." },
];

export const GEN_COUNT = GENERATORS.length;

// Per-generator upgrade: cost = baseCost * UPG_COST_BASE * UPG_COST_MULT^level
export const UPG_COST_BASE = 60;
export const UPG_COST_MULT = 10;
export const UPG_POWER = 3; // output multiplier per level

// Global amplifier: costs aether AND flux, multiplies all aether production.
export const AMP_AETHER_BASE = 1e4;
export const AMP_AETHER_MULT = 10;
export const AMP_FLUX_BASE = 4;
export const AMP_FLUX_MULT = 6;
export const AMP_POWER = 2;

// Condense flux into an instant lump of aether.
// Each condense in a run costs CONDENSE_COST_MULT times more flux than the last.
// Without this, every condense bought a flat 30 s of production for 10 flux, so a
// stockpile of flux could be converted into an unbounded amount of aether, and
// the generator cost curves never applied to that income. The count resets with
// the run, so the cost is logarithmic in the flux spent (the same shape as Conduits).
export const CONDENSE_FLUX_COST = 10;
export const CONDENSE_COST_MULT = 1.5;
export const CONDENSE_SECONDS = 30;
export const CONDENSE_MIN = 100;

// Active play.
export const CLICK_FRACTION = 0.6; // click yields this fraction of a second of production
export const CLICK_MIN = 1;
export const SURGE_MULT = 3;
export const SURGE_SECONDS = 20;
export const SURGE_COOLDOWN = 120; // seconds after surge ends

// Ascension (first reset layer).
export const ASC_REQ_BASE = 1e10;
export const ASC_REQ_MULT = 8;
export const ASC_GAIN_EXP = 0.5;   // stardust = (requirement / ASC_REQ_BASE)^ASC_GAIN_EXP
export const ASC_MULT_EXP = 2;     // global mult = (1 + stardust)^ASC_MULT_EXP

// Singularity (second reset layer).
export const SING_REQ_BASE = 1e22;
export const SING_REQ_MULT = 1000;
export const SING_GAIN_EXP = 1 / 3; // cores = (requirement / SING_REQ_BASE)^SING_GAIN_EXP
export const SING_MULT_EXP = 3;     // global mult = (1 + cores)^SING_MULT_EXP
export const SING_MIN_STARDUST = 100;

// Offline progress.
export const OFFLINE_CAP_SECONDS = 8 * 3600;
/** Offline time is simulated in steps this long, with automation between them. */
export const OFFLINE_STEP_SECONDS = 30;

// ---- Resonance (permanent secondary currency) ------------------------------
// Resonators produce Resonance per second. They are bought with Aether and
// reset together with the run, but the Resonance currency and the Harmony
// Upgrades bought with it are permanent. Every Resonance sink exists only to
// grow Aether (or the currencies that grow Aether).
export const RESONATORS = [
  { id: "crystal",  name: "Resonance Crystal", baseCost: 1e3,   res: 0.2 },
  { id: "lens",     name: "Harmonic Lens",     baseCost: 1.2e4, res: 2 },
  { id: "chamber",  name: "Echo Chamber",      baseCost: 1.5e5, res: 16 },
  { id: "void",     name: "Void Resonator",    baseCost: 1.8e6, res: 120 },
  { id: "chime",    name: "Aetheric Chime",    baseCost: 2.2e7, res: 950 },
  { id: "bell",     name: "Singularity Bell",  baseCost: 2.8e8, res: 8000 },
  // ---- deep resonance tiers ---------------------------------------------------
  // Resonance production is bought with Aether inside a run and wiped by every
  // reset, so its ladder has to keep pace with deep runs or the permanent
  // Harmony shop stops receiving new Resonance. Each new tier's value per
  // aether sits just below the one before it (2.86e-5 -> 2.39e-5 -> 1.92e-5),
  // so the tiers are bought during normal play instead of one dominating.
  { id: "choir",    name: "Fractal Choir",      baseCost: 9.2e9,  res: 2.2e5 },
  { id: "tuning",   name: "Absolute Tuning Fork", baseCost: 2.4e11, res: 4.6e6 },
  { id: "omegafork", name: "Omega Tuning Fork", baseCost: 5.8e12, res: 9.3e7 },
  { id: "eternalchoir", name: "Eternal Choir", baseCost: 1.5e14, res: 2.0e9 },
  // ---- deep resonance tiers (Horizon) ----------------------------------------
  // Value per aether continues the descent (1.92e-5 -> 1.54e-5 -> 1.2e-5),
  // so the new tiers are bought during normal deep runs instead of one
  // dominating. The Eternal Choir's marginal unit value drops 1.15x per unit
  // owned, so the Horizon tiers overtake it naturally.
  { id: "horizonfork", name: "Horizon Tuning Fork", baseCost: 3.8e15, res: 4.2e10 },
  { id: "rayochime", name: "Rayo Chime", baseCost: 1e17, res: 8.8e11 },
  // ---- deep resonator tiers (Eschaton) --------------------------------------
  // Value per aether continues the descent (8.8e-6 -> 6.9e-6 -> 5.7e-6), so the
  // new tiers are bought during normal deepest runs instead of one dominating.
  // The Rayo Chime's marginal unit value drops 1.15x per unit owned, so the
  // Graham Tuning Fork overtakes it naturally.
  { id: "grahamfork", name: "Graham Tuning Fork", baseCost: 2.6e18, res: 1.8e13 },
  { id: "loaderchime", name: "Loader Chime", baseCost: 6.8e19, res: 3.9e14 },
  // Aether buys these run-scoped resonators; their Resonance funds permanent
  // Aether multipliers. Their initial resonance per aether stays below the
  // previous tier, and each extra unit costs 1.15 times the last.
  { id: "fishfork", name: "Fish Tuning Fork", baseCost: 1.8e21, res: 8.7e15 },
  { id: "xichime", name: "Xi Chime", baseCost: 4.8e22, res: 1.9e17 },
];
export const RES_COUNT = RESONATORS.length;
export const RES_COST_MULT = 1.15; // same stagnation profile as generators

// Harmony Upgrades: permanent multipliers, bought with Resonance.
// Cost grows 10x/level; every effect grows strictly slower (<=1.25x) so the
// currency always stagnates against its cost.
export const RES_UPGRADES = [
  { id: "aether",    name: "Aether Harmony",     baseCost: 100,  power: 1.15, desc: "All aether production x1.15 per level." },
  { id: "flux",      name: "Flux Harmony",       baseCost: 500,  power: 1.2,  desc: "All flux production x1.2 per level." },
  { id: "condense",  name: "Condense Harmony",   baseCost: 1000, power: 1.15, desc: "Condense gain x1.15 per level." },
  { id: "resonator", name: "Resonator Harmony",  baseCost: 100,  power: 1.25, desc: "Resonance production x1.25 per level." },
  { id: "stardust",  name: "Ascension Harmony",  baseCost: 2000, power: 1.2,  desc: "Stardust gain x1.2 per level." },
  { id: "cores",     name: "Singularity Harmony", baseCost: 5000, power: 1.2, desc: "Cores gain x1.2 per level." },
  { id: "echoes",    name: "Transcendence Harmony", baseCost: 2e4, power: 1.15, desc: "Echo gain x1.15 per level." },
];
export const RES_UPG_COST_MULT = 10;

// Transcendence (third reset layer).
// Requirements scale 1e8x per level and the gain is derived from the
// requirement threshold (not the overshoot), so this layer cannot hyperinflate
// or be swept. p*q = (1/4)*4 = 1 keeps per-reset multiplier growth matched to
// requirement growth, exactly like the lower layers, giving stable infinite
// scaling.
export const TRANSCEND_REQ_BASE = 1e60;
export const TRANSCEND_REQ_MULT = 1e8;
export const TRANSCEND_GAIN_EXP = 1 / 4;
export const TRANSCEND_MULT_EXP = 4;     // global aether mult = (1 + echoTotal)^4
export const TRANSCEND_MIN_CORES = 1;    // must have collapsed at least one Singularity

// ---- Conduits (permanent per-generator amplifiers) --------------------------
// A Conduit is bought with the run's own Aether, but its levels are permanent:
// they survive Ascension, Singularity, Transcendence and Convergence. Because
// the currency that buys it is wiped by every reset, each run has to earn its
// way back to the next level — the permanent half of the run economy.
//
// Cost grows 12x per level against a 2x (aether) / 1.15x (flux) payoff. The
// aether curve outruns its payoff so a run converges to a soft plateau instead
// of a feedback explosion; the flux curve is slower still, so a Conduit can
// never bootstrap its own price.
export const CONDUITS = GENERATORS.map((g, i) => ({
  id: `${g.id}-conduit`,
  name: `${g.name} Conduit`,
  baseCost: g.baseCost * 2000,
  power: 2,
  fluxPower: 1.15,
  desc: `Every level multiplies ${g.name} aether output x2 and its flux output x1.15, permanently.`,
}));
export const CONDUIT_COST_MULT = 12;

// ---- Attunements (Echo shop) ----------------------------------------------
// Echoes are the Transcendence currency. Their *lifetime* total (echoTotal)
// drives the passive global multiplier, so spending banked Echoes can never
// weaken the player — the shop is pure upside, not a trap. Costs grow 8x per
// level while effects grow at most 2x per level, so the shop always stagnates.
export const ATTUNEMENTS = [
  { id: "aether",   name: "Aether Attunement",   baseCost: 4,   power: 2,    desc: "All aether production x2 per level." },
  { id: "flux",     name: "Flux Attunement",     baseCost: 6,   power: 1.7,  desc: "All flux production x1.7 per level." },
  { id: "condense", name: "Condense Attunement", baseCost: 6,   power: 1.6,  desc: "Condense gain x1.6 per level." },
  { id: "resonance", name: "Resonance Attunement", baseCost: 8, power: 1.5,  desc: "Resonance production x1.5 per level." },
  { id: "stardust", name: "Stardust Attunement", baseCost: 10,  power: 1.4,  desc: "Stardust gain x1.4 per level." },
  { id: "cores",    name: "Cores Attunement",    baseCost: 10,  power: 1.4,  desc: "Cores gain x1.4 per level." },
  { id: "echo",     name: "Echo Attunement",     baseCost: 20,  power: 1.25, desc: "Echo gain x1.25 per level." },
];
export const ATTUNEMENT_COST_MULT = 8;

// ---- Relays (permanent automation) -----------------------------------------
// One-time unlocks, bought with permanent currencies only. Relays never grant
// production; they automate purchases and resets that the player could perform
// by hand, so idle and active play follow the same economy.
export const RELAYS = [
  { id: "prime",    name: "Priming Relay",      currency: "resonance", cost: 800,   desc: "Harvests automatically while a run has no generators, so a reset can never leave the automation stuck at zero income." },
  // Sits at the head of the Resonance purchase group. It is *not* appended:
  // Loom must stay the final slot and Realization the final legacy slot, so
  // this relay is inserted and v27 remaps every flag by identity.
  { id: "harmonic", name: "Harmonics Relay",    currency: "resonance", cost: 1.5e6, desc: "Charges the cheapest affordable Capacitor and tunes one affordable Resonance Harmonic per pass, out of reserve." },
  { id: "gen",      name: "Fabrication Relay",  currency: "resonance", cost: 2.5e3, desc: "Buys the best-value generator automatically." },
  { id: "resonator", name: "Resonator Relay",   currency: "resonance", cost: 1.2e4, desc: "Buys the best-value resonator automatically." },
  { id: "upgrade",  name: "Upgrade Relay",      currency: "resonance", cost: 2e4,  desc: "Buys the cheapest affordable generator upgrade." },
  { id: "amplifier", name: "Amplifier Relay",   currency: "resonance", cost: 1.5e5, desc: "Buys amplifiers whenever both currencies allow." },
  { id: "conduit",  name: "Conduit Relay",      currency: "resonance", cost: 3e5,  desc: "Buys Conduit levels in measured batches while reserving room for generator growth." },
  { id: "condense", name: "Condense Relay",     currency: "resonance", cost: 8e5,  desc: "Condenses surplus flux into aether." },
  { id: "lattice",  name: "Lattice Relay",      currency: "resonance", cost: 4e5,   desc: "Weaves the Aetheric Lattice and links one Tether per pass, out of reserve, while both Aether and Resonance allow." },
  // Sits in the Resonance purchase group right after the Lattice Relay, so the
  // v31 -> v32 migration remaps every historical flag by identity and Loom
  // stays final with Realization the final legacy slot.
  { id: "seed",    name: "Seeding Relay",       currency: "resonance", cost: 2e6,   desc: "Plants one affordable Aetheric Seed level per pass, out of reserve, so every reset begins with the ladder breadth you built." },
  // Sits beside the Seeding Relay in the Resonance group; the v32 -> v33
  // migration remaps every historical relay flag by identity so Loom stays
  // final and Realization the final legacy slot.
  { id: "tide",    name: "Tidal Relay",         currency: "resonance", cost: 5e6,   desc: "Dams one full, affordable Aetheric Tide basin per pass, out of reserve, so a reset never wastes the Flux you impounded." },
  { id: "ascend",   name: "Ascension Relay",    currency: "echoes",    cost: 5,     desc: "Ascends automatically when the requirement is met." },
  { id: "singularity", name: "Singularity Relay", currency: "echoes",  cost: 50,    desc: "Collapses automatically when the requirement is met." },
  { id: "transcend", name: "Transcendence Relay", currency: "echoes",  cost: 2000,  desc: "Transcends automatically when the requirement is met." },
  { id: "converge", name: "Convergence Relay",  currency: "echoes",    cost: 1e6,   desc: "Converges automatically when the requirement is met." },
  { id: "unbind",   name: "Unbinding Relay",    currency: "essence",   cost: 1,     desc: "Unbinds automatically when the Axiom requirement is met." },
  { id: "firmament", name: "Firmament Relay", currency: "firmaments", cost: 1, desc: "Reaches Firmament when the lifetime Eschaton requirement is met, restarting every lower ladder." },
  // Deep relays stay in deepest-first order. Realization remains the final
  // legacy slot; the v10 -> v11 migration inserted Eternity before this block,
  // the v11 -> v12 migration inserted Infinitude at its head, the v12 -> v13
  // migration inserted the Paragon Relay ahead of Infinitude, the
  // v13 -> v14 migration inserted the Apex Relay ahead of Paragon, the
  // v14 -> v15 migration inserted the Ultima Relay ahead of Apex, the
  // v15 -> v16 migration inserted the Pinnacle Relay ahead of Ultima, the
  // v16 -> v17 migration inserted the Summit Relay ahead of Pinnacle, the
  // v17 -> v18 migration inserted the Horizon Relay ahead of Summit, and the
  // v18 -> v19 migration inserts the Eschaton Relay ahead of Horizon.
  { id: "eschaton", name: "Eschaton Relay", currency: "eschatons", cost: 1, desc: "Reaches Eschaton automatically when the Horizon requirement is met, restarting every lower ladder." },
  { id: "horizon", name: "Horizon Relay", currency: "horizons", cost: 1, desc: "Reaches Horizon automatically when the Summit requirement is met, restarting every lower ladder." },
  { id: "summit", name: "Summit Relay", currency: "summits", cost: 1, desc: "Reaches Summit automatically when the Pinnacle requirement is met, restarting every lower ladder." },
  { id: "pinnacle", name: "Pinnacle Relay", currency: "pinnacles", cost: 1, desc: "Reaches Pinnacle automatically when the Ultima requirement is met, restarting every lower ladder." },
  { id: "ultima", name: "Ultima Relay", currency: "ultimates", cost: 1, desc: "Reaches Ultima automatically when the Apex requirement is met, restarting every lower ladder." },
  { id: "apex", name: "Apex Relay", currency: "apexes", cost: 1, desc: "Reaches Apex automatically when the Paragon requirement is met, restarting every lower ladder." },
  { id: "paragon", name: "Paragon Relay", currency: "paragons", cost: 1, desc: "Reaches Paragon automatically when the Infinitude requirement is met, restarting every lower ladder." },
  { id: "infinitude", name: "Infinitude Relay", currency: "infinitudes", cost: 1,   desc: "Reaches Infinitude automatically when the Eternity requirement is met, restarting every lower ladder." },
  { id: "eternity", name: "Eternity Relay",     currency: "eternities", cost: 1,   desc: "Reaches Eternity automatically when the Zenith requirement is met, restarting every lower ladder." },
  { id: "zenith",   name: "Zenith Relay",       currency: "zeniths",   cost: 1,     desc: "Reaches Zenith automatically when the Luminary requirement is met, restarting every lower ladder." },
  { id: "apotheosis", name: "Apotheosis Relay", currency: "luminaries", cost: 1,   desc: "Apotheoses automatically when the Aeon requirement is met, restarting every lower ladder." },
  { id: "confluence", name: "Confluence Relay", currency: "aeons",   cost: 1,     desc: "Confluences automatically when the Nova requirement is met, restarting every lower ladder." },
  // Sits in the Nova purchase group, ahead of Realization. Like the Harmonics
  // Relay it is inserted rather than appended, so the v28 -> v29 migration
  // remaps every historical flag by identity: Loom stays final and Realization
  // stays the final legacy slot.
  { id: "convection", name: "Convection Relay", currency: "novae", cost: 1, desc: "Cools the cheapest affordable tier's Convection level per pass, out of reserve, so depth pays out without draining the run." },
  // Sits immediately before Realization in the Nova purchase group. Unlike
  // older relays it is bought with banked Essence and Aether and is held in
  // reserve for a Growing Breach; the v29 -> v30 migration remaps every flag by
  // identity so Loom stays final and Realization stays the final legacy slot.
  { id: "breach", name: "Breach Relay", currency: "essence", cost: 1e6, desc: "Keeps one Essence in reserve and charges a Growing Breach whenever its dual price is within reach." },
  { id: "realize",  name: "Realization Relay",  currency: "novae",     cost: 1,     desc: "Realizes automatically when the Essence requirement is met, restarting every ladder below." },
  // Appended deliberately: all pre-Loom save payloads use the historical
  // twenty-seven-slot layout, and v26 maps flags by identity before adding this.
  { id: "loom", name: "Loom Relay", currency: "loomshards", cost: 1, desc: "Reaches Aetheric Loom when the lifetime Firmament requirement is met, restarting every lower ladder." },
];

/** Clicks the Priming Relay performs per tick while a run has no generators. */
export const PRIME_CLICKS = 30;

/**
 * Conduit levels the Conduit Relay buys per automation pass. A Conduit level
 * can also raise the price of future units past the free-stack threshold,
 * so buying "as many as affordable" would drain the run's aether and starve
 * the generator relay that runs after it. A bounded drip keeps both tracks
 * fed; over many ticks the relay still buys plenty of levels.
 */
export const CONDUIT_RELAY_LEVELS = 3;

/** Seconds a run must live before a relay will reset it again. */
export const RELAY_MIN_RUN_SECONDS = 60;

// ---- Convergence (fourth reset layer) --------------------------------------
// Requires a lifetime Echo total, wipes Aether/Flux/Stardust/Cores/Echoes and
// grants spendable Axioms plus a cycle-total Axiom record that multiplies every
// aether gain.
//
// Balance: the Transcendence ladder charges 1e8x more run-aether per level and
// pays exactly 1e8x more lifetime-Echo multiplier per level, so what a
// Convergence actually costs the player is *ladder levels*:
//   CONVERGE_REQ_MULT = 1e6  ->  3 extra ladder levels per cycle
// That requirement, plus RELAY_MIN_RUN_SECONDS, is what sets the cadence. The
// gain/multiplier product p*q only decides how fast the numbers inflate on top
// of it: (1e6)^2.5 = 1e15x of Axiom multiplier per cycle at p*q = 2.5.
// Measured with the interleaved simulator (npm run simulate): p*q of 1, 2.5 and
// 3 all settle at the same median 2 minute cadence, differing only in the size
// of the numbers (1e6 vs 1e15 per cycle). 2.5 keeps the reset productive
// without turning it into a pure number printer, and keeps Axioms growing
// ~1e15x per cycle all the way into googology scale.
export const CONVERGE_REQ_ECHO_BASE = 1e100;
export const CONVERGE_REQ_MULT = 1e6;
export const CONVERGE_GAIN_EXP = 1 / 2;
export const CONVERGE_MULT_EXP = 5;

// ---- Aether Laws (infinite Axiom shop) ------------------------------------
// Each Law spends BOTH the primary currency and banked Axioms. Lifetime Axioms
// power the passive Axiom multiplier, so spending the banked balance can never
// make production fall. Every Law feeds Aether directly or strengthens a
// secondary currency/reset reward that feeds Aether.
//
// The two prices grow by 1e30 and 1e4 per level while effects grow by at most
// 3x. Either price curve eventually overwhelms the payoff, giving the shop an
// infinite but firmly stagnating progression curve at googology scale.
export const AETHER_LAWS = [
  { id: "aether", name: "Law of Origin", baseAether: 1e100, baseAxioms: 1,   power: 3,   desc: "All aether production x3 per level." },
  { id: "flux", name: "Law of Motion", baseAether: 1e120, baseAxioms: 3,    power: 2,   desc: "All flux production x2 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Law of Harmony", baseAether: 1e140, baseAxioms: 10, power: 2, desc: "All resonance production x2 per level, feeding permanent Aether bonuses." },
  { id: "condense", name: "Law of Return", baseAether: 1e160, baseAxioms: 30, power: 2, desc: "All condensed aether x2 per level." },
  { id: "prestige", name: "Law of Recurrence", baseAether: 1e200, baseAxioms: 100, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
];
export const LAW_AETHER_COST_MULT = 1e30;
export const LAW_AXIOM_COST_MULT = 1e4;

// ---- Unbinding (fifth reset layer) -----------------------------------------
// Unbinding turns lifetime Axioms into permanent Essence and restarts the
// Convergence ladder. Its requirement jumps by 1e60 each time. Reward growth is
// tied to that threshold, never to overshoot, and (1/5 gain) * (power 5) = 1:
// the Essence multiplier grows at the same exponent as the next requirement,
// preventing both a hard wall and reset-reward runaway.
export const UNBIND_REQ_AXIOM_BASE = 1e120;
export const UNBIND_REQ_MULT = 1e60;
export const UNBIND_GAIN_EXP = 1 / 5;
export const UNBIND_MULT_EXP = 5;

// ---- Vows (permanent Essence shop) -----------------------------------------
// Essence was earned by Unbinding but had exactly one sink (a one-Essence
// relay), so the currency sat idle between cycles. Vows are its shop: permanent
// infinite upgrades bought with banked Essence. Lifetime Essence keeps powering
// the passive multiplier, so spending can never weaken the player — the shop is
// pure upside, exactly like Attunements.
//
// Costs grow 100x per level while every effect grows at most 2x per level, so
// the shop always stagnates: essence income per Unbinding cycle grows roughly
// 1e12x while the next Vow level costs 100x the last, and the effect of a
// further level is worth far less than what a deeper cycle buys instead.
export const VOWS = [
  { id: "aether",    name: "Vow of Abundance",   baseCost: 10,   power: 2,    desc: "All aether production x2 per level." },
  { id: "flux",      name: "Vow of Current",     baseCost: 30,   power: 1.8,  desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Vow of Harmony",     baseCost: 60,   power: 1.7,  desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Vow of Return",      baseCost: 100,  power: 1.7,  desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Vow of Recurrence",  baseCost: 500,  power: 1.5,  desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "nova",      name: "Vow of Equilibrium", baseCost: 2000, power: 1.25, desc: "Nova gain x1.25 per level. Novae multiply Aether, so the vow closes its own loop." },
];
export const VOW_COST_MULT = 100;

// ---- Realization (sixth reset layer) ---------------------------------------
// A deep reset below Confluence. It requires a lifetime Essence total (the
// currency the Unbinding ladder accumulates), wipes every lower reset currency
// AND the whole Essence cycle, and grants permanent Novae.
//
// Balance: the requirement jumps 1e36x per level and the gain is derived from
// that threshold, never from overshoot. (1/6 gain) * (power 6) = 1, so the Nova
// multiplier grows at exactly the same exponent as the next requirement — the
// same invariant that keeps Ascension, Singularity, Transcendence and Unbinding
// from hyperinflating or stalling. Each Realization therefore permanently
// multiplies Aether by 1e36x while the rebuilt ladders below must be re-earned.
export const REALIZE_REQ_ESSENCE_BASE = 1e30;
export const REALIZE_REQ_MULT = 1e36;
export const REALIZE_GAIN_EXP = 1 / 6;
export const REALIZE_MULT_EXP = 6;

// ---- Confluence (seventh reset layer) --------------------------------------
// Confluence is the deepest reset. It requires a lifetime Nova total, wipes
// every lower reset currency and counter (including the Nova cycle), and grants
// permanent Aeons. The lifetime Aeon total multiplies Aether; banked Aeons buy
// the Edict shop below. As with the other threshold-based layers, overshoot
// never increases the reward.
//
// (1/8 gain) * (power 8) = 1: each Confluence requirement jump is matched by
// the same exponent of Aeon multiplier growth. The 1e36 requirement jump is
// deliberately sharp, so a ready reset cannot be swept accidentally.
export const CONFLUENCE_REQ_NOVA_BASE = 1e28;
export const CONFLUENCE_REQ_MULT = 1e36;
export const CONFLUENCE_GAIN_EXP = 1 / 8;
export const CONFLUENCE_MULT_EXP = 8;

// ---- Apotheosis (eighth reset layer) -------------------------------------
// The deepest reset. It requires a lifetime Aeon total, wipes the Aeon cycle
// and every lower ladder, and grants permanent Luminaries. The lifetime
// Luminary total multiplies Aether to the ninth power. As with every other
// threshold-based layer, the reward is derived from the requirement threshold,
// never from overshoot, and (1/9 gain) * (power 9) = 1: each Apotheosis
// requirement jump is matched by the same exponent of Luminary multiplier
// growth, so the layer scales forever without a runaway or a stall.
export const APOTHEOSIS_REQ_AEON_BASE = 1e6;
export const APOTHEOSIS_REQ_MULT = 1e36;
export const APOTHEOSIS_GAIN_EXP = 1 / 9;
export const APOTHEOSIS_MULT_EXP = 9;

// ---- Luminary Accords (infinite Aether + Luminary shop) -------------------
// Every Accord spends both the primary currency and banked Luminaries.
// Lifetime Luminaries keep powering the passive multiplier, so spending banked
// Luminaries can never weaken the player. These tracks feed Aether directly or
// through Flux, Resonance, Condense, reset rewards, or the Aeon cycle that
// feeds the Aether multiplier. Neither price grows anywhere near as slowly as
// the payoff, so the shop stays infinite but firmly stagnating.
export const LUMINARY_ACCORDS = [
  { id: "aether",    name: "Accord of Abundance", baseAether: 1e90,   baseLuminaries: 1,   power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Accord of Current",   baseAether: 1e100,  baseLuminaries: 2,   power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Accord of Harmony",   baseAether: 1e110,  baseLuminaries: 4,   power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Accord of Return",    baseAether: 1e120,  baseLuminaries: 8,   power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Accord of Recurrence", baseAether: 1e140, baseLuminaries: 16,  power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "aeon",      name: "Accord of Ascent",    baseAether: 1e150,  baseLuminaries: 32,  power: 1.6, desc: "Aeon gain x1.6 per level; lifetime Aeons multiply all aether production." },
];
export const ACCORD_AETHER_COST_MULT = 1e30;
export const ACCORD_LUMINARY_COST_MULT = 1e12;

// ---- Aeon Edicts (infinite Aether + Aeon shop) ------------------------------
// Every Edict spends both the primary currency and banked Aeons. Lifetime Aeons
// keep powering the passive multiplier, so spending banked Aeons can never
// weaken the player. These tracks feed Aether directly or through Flux,
// Resonance, Condense, Stardust or Echoes. Neither price grows anywhere near
// as slowly as the payoff, which keeps the shop infinite but stagnating.
export const AEON_EDICTS = [
  { id: "aether",    name: "Edict of Abundance", baseAether: 1e80,  baseAeons: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Edict of Current",   baseAether: 1e90,  baseAeons: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Edict of Harmony",   baseAether: 1e100, baseAeons: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Edict of Return",    baseAether: 1e110, baseAeons: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "stardust",  name: "Edict of Ascent",    baseAether: 1e120, baseAeons: 16, power: 1.6, desc: "Stardust gain x1.6 per level; Stardust multiplies all aether production." },
  { id: "echo",      name: "Edict of Echo",      baseAether: 1e130, baseAeons: 32, power: 1.5, desc: "Echo gain x1.5 per level; lifetime Echoes multiply all aether production." },
];
export const EDICT_AETHER_COST_MULT = 1e30;
export const EDICT_AEON_COST_MULT = 1e12;

// ---- Zenith (ninth reset layer) -------------------------------------------
// Zenith is the first layer above Luminaries. It requires the lifetime
// Luminary record, grants a permanent Zenith balance, and restarts every lower
// ladder including the Luminary cycle. The requirement jump is deliberately
// sharper than the preceding layers; threshold-derived gains and the matching
// 1/10 x 10 invariant keep the new layer infinite without making it a reset
// printer. Zeniths power Aether directly through the lifetime multiplier and
// are also spent in the Decree shop below.
//
// Balance (root retune, audited against the real 24-hour run): the first
// Apotheosis pays a lifetime Luminary total of about 1.78e20 once the shop
// mods of that depth are in place, and the next one sits a full 36 orders of
// Aeons deeper. The shipped 1e24 entry gate was therefore not "one short
// Apotheosis" but several multi-day cycles, and the documented 5.6x shortfall
// was measured against a 1e23 figure the engine never produced. 1e21 restores
// the intended one-rung-of-earning gap: an unboosted Apotheosis is 5.6x short,
// and a kept Aetheric Vigil (Thunder x8 on the light-bearing payout) is what
// carries the record over it. The ladder's shape is untouched — every reward
// stays threshold-derived, so this only moves where Zenith #1 begins.
export const ZENITH_REQ_LUMINARY_BASE = 1e21;
export const ZENITH_REQ_MULT = 1e48;
export const ZENITH_GAIN_EXP = 1 / 10;
export const ZENITH_MULT_EXP = 10;

// ---- Zenith Decrees (infinite Aether + Zenith shop) ------------------------
// Every Decree consumes Aether as well as banked Zeniths. The final track feeds
// the Luminary cycle, so the deepest shop still returns to the primary currency
// even when its direct effect is not Aether production. Both price curves
// eventually dominate their effect, preserving a soft stagnation point.
export const ZENITH_DECREES = [
  { id: "aether",    name: "Decree of Origin",     baseAether: 1e180, baseZeniths: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Decree of Current",   baseAether: 1e190, baseZeniths: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Decree of Harmony",   baseAether: 1e200, baseZeniths: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Decree of Return",    baseAether: 1e210, baseZeniths: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Decree of Recurrence", baseAether: 1e230, baseZeniths: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "luminary",  name: "Decree of Radiance",  baseAether: 1e240, baseZeniths: 32, power: 1.6, desc: "Luminary gain x1.6 per level; Luminaries feed the Zenith requirement." },
];
export const DECREE_AETHER_COST_MULT = 1e36;
export const DECREE_ZENITH_COST_MULT = 1e18;

// ---- Eternity (tenth reset layer) ------------------------------------------
// Eternity sits above Zenith. It requires the lifetime Zenith record, grants a
// permanent Eternity balance, and restarts every lower ladder including the
// Zenith cycle. The requirement jump is sharper than Zenith's own (1e60 vs
// 1e48), and threshold-derived gains with the matching 1/11 x 11 invariant keep
// the new layer an infinite long-term objective instead of a reset printer.
// The base gate sits above the prestige-modified gain of the very first Zenith,
// so the first Eternity needs a second Zenith rather than chaining two deep
// resets back to back. Eternities power Aether directly through the lifetime
// multiplier (eleventh power) and are also spent in the Doctrine shop below;
// lifetime Eternities keep that multiplier active after banked Eternities are
// spent.
// Expansion 40 structural debt retirement: the old 1e24 entry gate sat x5.62e3
// beyond the single 1.78e20 Zenith payout a 24-hour run produces, leaving the
// whole Eternity-and-above ladder unreachable without inflating Thunder (which
// would break Earned Stagnation). A compressed one-rung entry threshold puts
// Eternity #1 one Zenith payout past Zenith #1; the 1e60 jump to Eternity #2
// and the 1/11 gain / ^11 lifetime multiplier are untouched.
export const ETERNITY_REQ_ZENITH_BASE = 1e20;
export const ETERNITY_REQ_MULT = 1e60;
export const ETERNITY_GAIN_EXP = 1 / 11;
export const ETERNITY_MULT_EXP = 11;

// ---- Eternity Doctrines (infinite Aether + Eternity shop) -------------------
// Every Doctrine consumes Aether as well as banked Eternities. Lifetime
// Eternities keep powering the passive multiplier, so spending banked
// Eternities can never weaken the player. The final track feeds the Zenith
// cycle, so the deepest shop still returns to the primary currency even when
// its direct effect is not Aether production. Both price curves (1e42 Aether
// and 1e24 Eternities per level) eventually dominate their at-most-2x effects,
// preserving a soft stagnation point.
export const ETERNITY_DOCTRINES = [
  { id: "aether",    name: "Doctrine of Abundance",  baseAether: 1e260, baseEternities: 1,  power: 2,    desc: "All aether production x2 per level." },
  { id: "flux",      name: "Doctrine of Current",    baseAether: 1e270, baseEternities: 2,  power: 1.8,  desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Doctrine of Harmony",    baseAether: 1e280, baseEternities: 4,  power: 1.7,  desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Doctrine of Return",     baseAether: 1e290, baseEternities: 8,  power: 1.7,  desc: "All condensed aether x1.7 per level." },
  // Values above Number.MAX_VALUE must remain strings until Decimal parses them.
  { id: "prestige",  name: "Doctrine of Recurrence", baseAether: "1e310", baseEternities: 16, power: 1.5,  desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "zenith",    name: "Doctrine of Radiance",   baseAether: "1e320", baseEternities: 32, power: 1.6,  desc: "Zenith gain x1.6 per level; Zeniths feed the Eternity requirement." },
];
export const DOCTRINE_AETHER_COST_MULT = 1e42;
export const DOCTRINE_ETERNITY_COST_MULT = 1e24;

// ---- Infinitude (eleventh reset layer) -------------------------------------
// Infinitude sits above Eternity. It requires the lifetime Eternity record,
// grants a permanent Infinitude balance, and restarts every lower ladder
// including the Eternity cycle. The requirement jump is sharper than
// Eternity's own (1e72 vs 1e60), and threshold-derived gains with the matching
// 1/12 x 12 invariant keep the new layer an infinite long-term objective
// instead of a reset printer. The base gate sits above the
// prestige-modified gain of the very first Eternity, so the first Infinitude
// needs a second Eternity rather than chaining two deepest-layer resets back
// to back. Infinitudes power Aether directly through the lifetime multiplier
// (twelfth power) and are also spent in the Tenet shop below; lifetime
// Infinitudes keep that multiplier active after banked Infinitudes are spent.
export const INFINITUDE_REQ_ETERNITY_BASE = 1e24;
export const INFINITUDE_REQ_MULT = 1e72;
export const INFINITUDE_GAIN_EXP = 1 / 12;
export const INFINITUDE_MULT_EXP = 12;

// ---- Infinitude Tenets (infinite Aether + Infinitude shop) ------------------
// Every Tenet consumes Aether as well as banked Infinitudes. Lifetime
// Infinitudes keep powering the passive multiplier, so spending banked
// Infinitudes can never weaken the player. The final track feeds the Eternity
// cycle, so the deepest shop still returns to the primary currency even when
// its direct effect is not Aether production. Both price curves (1e48 Aether
// and 1e30 Infinitudes per level) eventually dominate their at-most-2x effects,
// preserving a soft stagnation point.
export const INFINITUDE_TENETS = [
  // String prices are intentional: numeric 1e380+ literals overflow to Infinity
  // before Decimal can represent them.
  { id: "aether",    name: "Tenet of Abundance",  baseAether: "1e380", baseInfinitudes: 1,  power: 2,    desc: "All aether production x2 per level." },
  { id: "flux",      name: "Tenet of Current",    baseAether: "1e390", baseInfinitudes: 2,  power: 1.8,  desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Tenet of Harmony",    baseAether: "1e400", baseInfinitudes: 4,  power: 1.7,  desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Tenet of Return",     baseAether: "1e410", baseInfinitudes: 8,  power: 1.7,  desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Tenet of Recurrence", baseAether: "1e420", baseInfinitudes: 16, power: 1.5,  desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "eternity",  name: "Tenet of Radiance",   baseAether: "1e430", baseInfinitudes: 32, power: 1.6,  desc: "Eternity gain x1.6 per level; Eternities feed the Infinitude requirement." },
];
export const TENET_AETHER_COST_MULT = 1e48;
export const TENET_INFINITUDE_COST_MULT = 1e30;

// ---- Paragon (twelfth reset layer) -----------------------------------------
// Paragon sits above Infinitude. It requires the lifetime Infinitude record of
// the current cycle, grants a permanent Paragon balance, and restarts every
// lower ladder including the Infinitude cycle. The jump (1e96 per level) is
// sharper than Infinitude's 1e72, and the threshold-derived gain keeps the
// 1/13 x 13 invariant. The base gate (1e8 Infinitudes) sits above the first
// Infinitude's gain of 1, so the first Paragon needs a few Infinitude resets
// rather than chaining two deepest-layer resets back to back. Paragons power
// Aether through the lifetime multiplier (thirteenth power) and are spent in
// the Sigil shop below.
export const PARAGON_REQ_INFINITUDE_BASE = 1e8;
export const PARAGON_REQ_MULT = 1e96;
export const PARAGON_GAIN_EXP = 1 / 13;
export const PARAGON_MULT_EXP = 13;

// ---- Paragon Sigils (infinite Aether + Paragon shop) -----------------------
// Every Sigil consumes Aether and banked Paragons. Lifetime Paragons keep the
// passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e54 Aether and 1e36 Paragons per level) outgrow the at-most-2x
// effects, so the shop stagnates. String prices stay above Number.MAX_VALUE.
export const PARAGON_SIGILS = [
  { id: "aether",    name: "Sigil of Abundance",  baseAether: "1e520", baseParagons: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Sigil of Current",    baseAether: "1e530", baseParagons: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Sigil of Harmony",    baseAether: "1e540", baseParagons: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Sigil of Return",     baseAether: "1e550", baseParagons: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Sigil of Recurrence", baseAether: "1e560", baseParagons: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "infinitude", name: "Sigil of Perpetuity",  baseAether: "1e570", baseParagons: 32, power: 1.6, desc: "Infinitude gain x1.6 per level; Infinitudes feed the Paragon requirement." },
];
export const SIGIL_AETHER_COST_MULT = 1e54;
export const SIGIL_PARAGON_COST_MULT = 1e36;

// ---- Apex (thirteenth reset layer) ------------------------------------------
// Apex sits above Paragon. It requires the lifetime Paragon record of the
// current cycle, grants a permanent Apex balance, and restarts every lower
// ladder including the Paragon cycle. The jump (1e120 per level) continues
// Paragon's sharper +24 exponent step (48 / 60 / 72 / 96 / 120 across the deep
// layers), and the threshold-derived gain keeps the 1/14 x 14 invariant. The
// base gate (1e24 Paragons, like the Zenith/Eternity/Infinitude gates) sits
// above the bare first Paragon gain of 1, so the first Apex needs a second
// Paragon rather than chaining two deepest-layer resets back to back.
// Apexes power Aether through the lifetime multiplier (fourteenth power) and
// are spent in the Seal shop below.
export const APEX_REQ_PARAGON_BASE = 1e24;
export const APEX_REQ_MULT = 1e120;
export const APEX_GAIN_EXP = 1 / 14;
export const APEX_MULT_EXP = 14;

// ---- Apex Seals (infinite Aether + Apex shop) -------------------------------
// Every Seal consumes Aether and banked Apexes. Lifetime Apexes keep the
// passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e60 Aether and 1e42 Apexes per level, each continuing the +6
// exponent step of the previous deep shops) outgrow the at-most-2x effects,
// so the shop stagnates. String prices stay above Number.MAX_VALUE.
export const APEX_SEALS = [
  { id: "aether",    name: "Seal of Abundance",  baseAether: "1e620", baseApexes: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Seal of Current",    baseAether: "1e630", baseApexes: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Seal of Harmony",    baseAether: "1e640", baseApexes: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Seal of Return",     baseAether: "1e650", baseApexes: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Seal of Recurrence", baseAether: "1e660", baseApexes: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "paragon",   name: "Seal of Supremacy",  baseAether: "1e670", baseApexes: 32, power: 1.6, desc: "Paragon gain x1.6 per level; Paragons feed the Apex requirement." },
];
export const SEAL_AETHER_COST_MULT = 1e60;
export const SEAL_APEX_COST_MULT = 1e42;

// ---- Ultima (fourteenth reset layer) -----------------------------------------
// Ultima sits above Apex. It requires the lifetime Apex record of the current
// cycle, grants a permanent Ultima balance, and restarts every lower ladder
// including the Apex cycle. The jump (1e144 per level) continues Apex's +24
// exponent step (48 / 60 / 72 / 96 / 120 / 144 across the deep layers), and the
// threshold-derived gain keeps the 1/15 x 15 invariant. The base gate (1e24
// Apexes, like the Zenith/Eternity/Infinitude/Apex gates) sits above the bare
// first Apex gain of 1, so the first Ultima needs a second Apex rather than
// chaining two deepest-layer resets back to back. Ultimates power Aether
// through the lifetime multiplier (fifteenth power) and are spent in the
// Mandate shop below.
export const ULTIMA_REQ_APEX_BASE = 1e24;
export const ULTIMA_REQ_MULT = 1e144;
export const ULTIMA_GAIN_EXP = 1 / 15;
export const ULTIMA_MULT_EXP = 15;

// ---- Ultima Mandates (infinite Aether + Ultima shop) --------------------------
// Every Mandate consumes Aether and banked Ultimates. Lifetime Ultimates keep
// the passive multiplier active, so spending cannot weaken production. Each
// track feeds Aether directly or through a production or reset path, and both
// price curves (1e66 Aether and 1e48 Ultimates per level, each continuing the
// +6 exponent step of the previous deep shops) outgrow the at-most-2x effects,
// so the shop stagnates. String prices stay above Number.MAX_VALUE.
export const ULTIMA_MANDATES = [
  { id: "aether",    name: "Mandate of Abundance", baseAether: "1e720", baseUltimates: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Mandate of Current",   baseAether: "1e730", baseUltimates: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Mandate of Harmony",   baseAether: "1e740", baseUltimates: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Mandate of Return",    baseAether: "1e750", baseUltimates: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Mandate of Recurrence", baseAether: "1e760", baseUltimates: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "apex",      name: "Mandate of the Apex",  baseAether: "1e770", baseUltimates: 32, power: 1.6, desc: "Apex gain x1.6 per level; Apexes feed the Ultima requirement." },
];
export const MANDATE_AETHER_COST_MULT = 1e66;
export const MANDATE_ULTIMA_COST_MULT = 1e48;

// ---- Pinnacle (fifteenth reset layer) ---------------------------------------
// Pinnacle sits above Ultima. It requires the lifetime Ultima record of the
// current cycle, grants a permanent Pinnacle balance, and restarts every lower
// ladder including the Ultima cycle. The jump (1e168 per level) continues the
// deep layers' +24 exponent step (48 / 60 / 72 / 96 / 120 / 144 / 168), and the
// threshold-derived gain keeps the 1/16 x 16 invariant that every other layer
// obeys. The base gate (1e24 Ultimates, like the Zenith/Eternity/Infinitude/
// Apex/Ultima gates) sits above the bare first Ultima gain of 1, so the first
// Pinnacle needs a second Ultima rather than chaining two deepest-layer resets
// back to back. Pinnacles power Aether through the lifetime multiplier
// (sixteenth power) and are spent in the Crest shop below.
export const PINNACLE_REQ_ULTIMA_BASE = 1e24;
export const PINNACLE_REQ_MULT = 1e168;
export const PINNACLE_GAIN_EXP = 1 / 16;
export const PINNACLE_MULT_EXP = 16;

// ---- Pinnacle Crests (infinite Aether + Pinnacle shop) -----------------------
// Every Crest consumes Aether and banked Pinnacles. Lifetime Pinnacles keep the
// passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e72 Aether and 1e54 Pinnacles per level, each continuing the +6
// exponent step of the previous deep shops) outgrow the at-most-2x effects, so
// the shop stagnates. String prices stay above Number.MAX_VALUE.
export const PINNACLE_CRESTS = [
  { id: "aether",    name: "Crest of Abundance",  baseAether: "1e820", basePinnacles: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Crest of Current",    baseAether: "1e830", basePinnacles: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Crest of Harmony",    baseAether: "1e840", basePinnacles: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Crest of Return",     baseAether: "1e850", basePinnacles: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Crest of Recurrence", baseAether: "1e860", basePinnacles: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "ultima",    name: "Crest of Ascendancy", baseAether: "1e870", basePinnacles: 32, power: 1.6, desc: "Ultima gain x1.6 per level; Ultimates feed the Pinnacle requirement." },
];
export const CREST_AETHER_COST_MULT = 1e72;
export const CREST_PINNACLE_COST_MULT = 1e54;

// ---- Summit (sixteenth reset layer) ------------------------------------------
// Summit sits above Pinnacle. It requires the lifetime Pinnacle record of the
// current cycle, grants a permanent Summit balance, and restarts every lower
// ladder including the Pinnacle cycle. The jump (1e192 per level) continues
// the deep layers' +24 exponent step (48 / 60 / 72 / 96 / 120 / 144 / 168 /
// 192), and the threshold-derived gain keeps the 1/17 x 17 invariant that
// every other layer obeys. The base gate (1e24 Pinnacles, like the
// Zenith/Eternity/Infinitude/Apex/Ultima/Pinnacle gates) sits above the bare
// first Pinnacle gain of 1, so the first Summit needs a second Pinnacle rather
// than chaining two deepest-layer resets back to back. Summits power Aether
// through the lifetime multiplier (seventeenth power) and are spent in the
// Crown shop below.
export const SUMMIT_REQ_PINNACLE_BASE = 1e24;
export const SUMMIT_REQ_MULT = 1e192;
export const SUMMIT_GAIN_EXP = 1 / 17;
export const SUMMIT_MULT_EXP = 17;

// ---- Summit Crowns (infinite Aether + Summit shop) ---------------------------
// Every Crown consumes Aether and banked Summits. Lifetime Summits keep the
// passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e78 Aether and 1e60 Summits per level, each continuing the +6
// exponent step of the previous deep shops) outgrow the at-most-2x effects, so
// the shop stagnates. String prices stay above Number.MAX_VALUE.
export const SUMMIT_CROWNS = [
  { id: "aether",    name: "Crown of Abundance",  baseAether: "1e880", baseSummits: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Crown of Current",    baseAether: "1e890", baseSummits: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Crown of Harmony",    baseAether: "1e900", baseSummits: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Crown of Return",     baseAether: "1e910", baseSummits: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Crown of Recurrence", baseAether: "1e920", baseSummits: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "pinnacle",  name: "Crown of the Pinnacle", baseAether: "1e930", baseSummits: 32, power: 1.6, desc: "Pinnacle gain x1.6 per level; Pinnacles feed the Summit requirement." },
];
export const CROWN_AETHER_COST_MULT = 1e78;
export const CROWN_SUMMIT_COST_MULT = 1e60;

// ---- Horizon (seventeenth reset layer) ----------------------------------------
// Horizon sits above Summit. It requires the lifetime Summit record of the
// current cycle, grants a permanent Horizon balance, and restarts every lower
// ladder including the Summit cycle. The jump (1e216 per level) continues the
// deep layers' +24 exponent step (48 / 60 / 72 / 96 / 120 / 144 / 168 / 192 /
// 216), and the threshold-derived gain keeps the 1/18 x 18 invariant that
// every other layer obeys. The base gate (1e24 Summits, like the
// Zenith/Eternity/Infinitude/Apex/Ultima/Pinnacle/Summit gates) sits above the
// bare first Summit gain of 1, so the first Horizon needs a second Summit
// rather than chaining two deepest-layer resets back to back. Horizons power
// Aether through the lifetime multiplier (eighteenth power) and are spent in
// the Mirror shop below.
export const HORIZON_REQ_SUMMIT_BASE = 1e24;
export const HORIZON_REQ_MULT = 1e216;
export const HORIZON_GAIN_EXP = 1 / 18;
export const HORIZON_MULT_EXP = 18;

// ---- Horizon Mirrors (infinite Aether + Horizon shop) -------------------------
// Every Mirror consumes Aether and banked Horizons. Lifetime Horizons keep the
// passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e84 Aether and 1e66 Horizons per level, each continuing the +6
// exponent step of the previous deep shops) outgrow the at-most-2x effects, so
// the shop stagnates. String prices stay above Number.MAX_VALUE.
export const HORIZON_MIRRORS = [
  { id: "aether",   name: "Mirror of Origin",      baseAether: "1e940", baseHorizons: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",     name: "Mirror of Current",     baseAether: "1e950", baseHorizons: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Mirror of Harmony",    baseAether: "1e960", baseHorizons: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense", name: "Mirror of Return",      baseAether: "1e970", baseHorizons: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige", name: "Mirror of Recurrence",  baseAether: "1e980", baseHorizons: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "summit",   name: "Mirror of the Summit",  baseAether: "1e990", baseHorizons: 32, power: 1.6, desc: "Summit gain x1.6 per level; Summits feed the Horizon requirement." },
];
export const MIRROR_AETHER_COST_MULT = 1e84;
export const MIRROR_HORIZON_COST_MULT = 1e66;

// ---- Eschaton (eighteenth reset layer) --------------------------------------
// Eschaton sits above Horizon. It requires the lifetime Horizon record of the
// current cycle, grants a permanent Eschaton balance, and restarts every lower
// ladder including the Horizon cycle. The jump (1e240 per level) continues the
// deep layers' +24 exponent step (48 / 60 / 72 / 96 / 120 / 144 / 168 / 192 /
// 216 / 240), and the threshold-derived gain keeps the 1/19 x 19 invariant that
// every other layer obeys. The base gate (1e24 Horizons, like the
// Zenith/Eternity/Infinitude/Apex/Ultima/Pinnacle/Summit/Horizon gates) sits
// above the bare first Horizon gain of 1, so the first Eschaton needs a second
// Horizon rather than chaining two deepest-layer resets back to back. Eschatons
// power Aether through the lifetime multiplier (nineteenth power) and are spent
// in the Verdict shop below.
export const ESCHATON_REQ_HORIZON_BASE = 1e24;
export const ESCHATON_REQ_MULT = 1e240;
export const ESCHATON_GAIN_EXP = 1 / 19;
export const ESCHATON_MULT_EXP = 19;

// ---- Eschaton Verdicts (infinite Aether + Eschaton shop) ---------------------
// Every Verdict consumes Aether and banked Eschatons. Lifetime Eschatons keep
// the passive multiplier active, so spending cannot weaken production. Each track
// feeds Aether directly or through a production or reset path, and both price
// curves (1e90 Aether and 1e72 Eschatons per level, each continuing the +6
// exponent step of the previous deep shops) outgrow the at-most-2x effects, so
// the shop stagnates. String prices stay above Number.MAX_VALUE.
export const ESCHATON_VERDICTS = [
  { id: "aether",    name: "Verdict of Abundance", baseAether: "1e1000", baseEschatons: 1,  power: 2,   desc: "All aether production x2 per level." },
  { id: "flux",      name: "Verdict of Current",   baseAether: "1e1010", baseEschatons: 2,  power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Verdict of Harmony",   baseAether: "1e1020", baseEschatons: 4,  power: 1.7, desc: "All resonance production x1.7 per level, feeding permanent Aether bonuses." },
  { id: "condense",  name: "Verdict of Return",    baseAether: "1e1030", baseEschatons: 8,  power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige",  name: "Verdict of Recurrence", baseAether: "1e1040", baseEschatons: 16, power: 1.5, desc: "Every reset reward x1.5 per level, and every reward multiplies Aether." },
  { id: "horizon",   name: "Verdict of the Horizon", baseAether: "1e1050", baseEschatons: 32, power: 1.6, desc: "Horizon gain x1.6 per level; Horizons feed the Eschaton requirement." },
];
export const VERDICT_AETHER_COST_MULT = 1e90;
export const VERDICT_ESCHATON_COST_MULT = 1e72;

// ---- Firmament (nineteenth reset layer) ------------------------------------
// The source is the current cycle's lifetime Eschaton record, not banked
// Eschatons. The initial gate requires rebuilding the Eschaton cycle after a
// first reset; subsequent thresholds rise 1e264x. Gain = r^(1/20), while the
// lifetime Aether multiplier grows as (1 + total)^20. Thus threshold gains
// track the multiplier without overshoot feedback. Spending banked Firmaments
// never reduces that passive multiplier.
export const FIRMAMENT_REQ_ESCHATON_BASE = 1e24;
export const FIRMAMENT_REQ_MULT = 1e264;
export const FIRMAMENT_GAIN_EXP = 1 / 20;
export const FIRMAMENT_MULT_EXP = 20;

// Six infinite Aether/Firmament upgrade tracks. Every effect multiplies either
// Aether directly or a production/reset path that feeds Aether. Both price
// curves outgrow the maximum 2x payoff; string base prices use arbitrary-scale
// Decimals, not Number literals. No effect depends on itself.
export const FIRMAMENT_EDICTS = [
  { id: "aether", name: "Firmament of Abundance", baseAether: "1e1100", baseFirmaments: 1, power: 2, desc: "All aether production x2 per level." },
  { id: "flux", name: "Firmament of Current", baseAether: "1e1110", baseFirmaments: 2, power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Firmament of Harmony", baseAether: "1e1120", baseFirmaments: 4, power: 1.7, desc: "All resonance production x1.7 per level, funding permanent Aether bonuses." },
  { id: "condense", name: "Firmament of Return", baseAether: "1e1130", baseFirmaments: 8, power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige", name: "Firmament of Recurrence", baseAether: "1e1140", baseFirmaments: 16, power: 1.5, desc: "Every reset reward x1.5 per level; those currencies multiply Aether." },
  { id: "eschaton", name: "Firmament of the End", baseAether: "1e1150", baseFirmaments: 32, power: 1.6, desc: "Eschaton gain x1.6 per level; Eschatons feed the Firmament requirement." },
];
export const FIRMAMENT_AETHER_COST_MULT = 1e96;
export const FIRMAMENT_COST_MULT = 1e78;

// ---- Aetheric Loom (twentieth reset layer) ---------------------------------
// Loom sits above Firmament. Its source is the current cycle's lifetime
// Firmament record, never the banked balance. The threshold rises 1e288x per
// level (the deep ladder's continuing +24 exponent step), while gain is
// threshold^(1/21) and lifetime Loomshards multiply Aether to the 21st power.
// Overshoot therefore cannot feed a reward loop, and spending banked Loomshards
// cannot weaken the passive multiplier.
export const LOOM_REQ_FIRMAMENT_BASE = 1e24;
export const LOOM_REQ_MULT = 1e288;
export const LOOM_GAIN_EXP = 1 / 21;
export const LOOM_MULT_EXP = 21;

// Six infinite Aether/Loomshard tracks. Every effect feeds Aether directly or
// through an existing production/reset path. String base prices keep the
// deepest curves outside Number.MAX_VALUE; both price curves outgrow the
// at-most-2x payoff, so the shop remains infinite but honestly stagnating.
export const LOOM_EDICTS = [
  { id: "aether", name: "Loom of Abundance", baseAether: "1e1200", baseLoomshards: 1, power: 2, desc: "All aether production x2 per level." },
  { id: "flux", name: "Loom of Current", baseAether: "1e1210", baseLoomshards: 2, power: 1.8, desc: "All flux production x1.8 per level, feeding Amplifiers and Condense." },
  { id: "resonance", name: "Loom of Harmony", baseAether: "1e1220", baseLoomshards: 4, power: 1.7, desc: "All resonance production x1.7 per level, funding permanent Aether bonuses." },
  { id: "condense", name: "Loom of Return", baseAether: "1e1230", baseLoomshards: 8, power: 1.7, desc: "All condensed aether x1.7 per level." },
  { id: "prestige", name: "Loom of Recurrence", baseAether: "1e1240", baseLoomshards: 16, power: 1.5, desc: "Every reset reward x1.5 per level; those currencies multiply Aether." },
  { id: "firmament", name: "Loom of the Firmament", baseAether: "1e1250", baseLoomshards: 32, power: 1.6, desc: "Firmament gain x1.6 per level; Firmaments feed the Aetheric Loom requirement." },
];
export const LOOM_AETHER_COST_MULT = 1e102;
export const LOOM_SHARD_COST_MULT = 1e84;

// ---- Aetheric Spindle (post-Loom per-tier thread layer, save v49) ----------
// Loom Edict level 2 costs roughly 1e84x the Loomshard bank one Loom pays out,
// so banked shards had no sink past level 1. The Spindle is the second shard
// sink: each tier carries a permanent thread level, and a thread multiplies
// that tier's Aether by 1 + POWER x level x (1 + milestone steps). Shard cost
// grows SHARD_MULT x per thread, so value per shard falls at every level and
// every milestone depth. Threads survive every reset, like Capacitors.
export const SPINDLE_POWER = 1;
export const SPINDLE_SHARD_BASE = "1e18";
export const SPINDLE_SHARD_MULT = 100;
export const SPINDLE_MAX_LEVELS = 500;

// ---- Aetheric Weft (post-Loom cross-tier thread routing) --------------------
// A Weft link routes a predecessor's permanent Spindle thread into the next
// generator tier. The target multiplier is linear in the installed link level,
// while its driver is the predecessor's thread and *log-space* Upgrade/Conduit
// depth. That last choice is deliberate: Weft measures its own live woven depth
// in log space, never materialising an exponent tower into a price or a second
// output multiplier. The Aether half of the price is
// anchored to the target's ladder origin, not its live surcharged unit cost, so
// deep-stack height cannot leak back into the price of the route itself.
export const WEFT_POWER = 0.05;
export const WEFT_AETHER_BASE = "1e6";
export const WEFT_AETHER_MULT = 1e6;
export const WEFT_SHARD_BASE = "1e12";
export const WEFT_SHARD_MULT = 100;
export const WEFT_MAX_LEVELS = 1e6;

// ---- Aetheric Lattice (permanent milestone-power layer) ---------------------
// The Lattice is the one permanent layer that changes a *rule* instead of
// adding another multiplier. Every generator count milestone (25, 50, 100, ...
// units) multiplies that tier's output by GEN_MILESTONE_POWER; each weave of
// the Lattice raises that base by LATTICE_POWER_STEP. A tier with `n` units and
// `s` milestones then pays `power^s`, so the same unit count is worth more the
// deeper the Lattice is woven.
//
// Balance:
//  - The unit price still grows GEN_COST_MULT^n (exponential in the count) while
//    a milestone factor only grows as a power of the count, so the cost curve
//    outruns the Lattice at every power level. Weaving cannot make one cheap
//    tier dominate, and it cannot bootstrap its own price.
//  - Power grows *linearly* (1.25 + 0.15 per weave) while the Aether price grows
//    1e10x and the Resonance price grows 4x per weave. The marginal value of a
//    weave therefore falls monotonically: the layer stagnates honestly.
//  - Weaves cost Aether *and* Resonance. Aether keeps the primary currency
//    sovereign, and Resonance (permanent, continuously produced, but otherwise
//    spent out by the finite Harmony shop) becomes a live late-game input again.
//  - The layer is revealed by the first Convergence, is bought in the run, and —
//    like Conduits — its levels survive every reset including Firmament.
export const LATTICE_UNLOCK_CONVERGENCE = 1;
export const LATTICE_POWER_STEP = 0.15;
export const LATTICE_AETHER_BASE = "1e6";
export const LATTICE_AETHER_MULT = 1e10;
export const LATTICE_RESONANCE_BASE = 10;
export const LATTICE_RESONANCE_MULT = 4;
/** Weaves the Lattice Relay buys per automation pass (a bounded drip). */
export const LATTICE_RELAY_WEAVES = 2;
// The Lattice Relay weaves out of *reserve*, never out of capital: a weave is
// only bought when it costs at most 1/LATTICE_RELAY_AETHER_RESERVE of the aether
// bank (and 1/LATTICE_RELAY_RESONANCE_RESERVE of the resonance bank). Without the
// floor the relay would spend a run's entire aether on one weave the instant it
// could afford one (weave prices grow 1e10x), stalling every generator it exists
// to support. Two integer comparisons keep the check free on the frame path.
export const LATTICE_RELAY_AETHER_RESERVE = 100;
export const LATTICE_RELAY_RESONANCE_RESERVE = 20;
// Each weave also sharpens the per-tier Upgrade ladder: the x3 step rises by
// LATTICE_UPGRADE_STEP per weave, up to LATTICE_UPGRADE_CAP weaves. The cap is
// what keeps the increment law intact — the base can never reach UPG_COST_MULT
// (10), so an Upgrade level always costs more than it multiplies, at every
// weave count, forever. Without this term the Lattice would only reach tiers
// that hold many units, and deep tiers (bought one at a time) would ignore it.
export const LATTICE_UPGRADE_STEP = 0.05;
export const LATTICE_UPGRADE_CAP = 100;
/** Tamper guard: 1e6 weaves would already be far past any reachable price. */
export const LATTICE_MAX_WEAVES = 1e6;

// ---- Lattice Keystones (second rule-rewriting Lattice tier) -----------------
// A Keystone rewrites the one *pricing* rule the Lattice has never touched: the
// deep-stack surcharge. Every tier's future units are priced up by
// stack / threshold once a tier's upgrade-and-conduit stack passes that
// threshold, which stops one deeply upgraded tier from dominating the economy.
// Level k moves the threshold to GEN_STACK_FREE_MULT * KEYSTONE_THRESHOLD_MULT^k,
// i.e. each Keystone adds one more "free stack" of headroom (1e12). It never
// changes output, milestone power, or the Upgrade step.
//
// Why the step is 1e12: conduit stacks reach ~1e1200 in a deep run, so a
// smaller step is invisible against the surcharge it is meant to relieve.
//
// Balance:
//  - Effect is bounded: at most KEYSTONE_MAX_LEVELS levels, so the threshold
//    tops out at GEN_STACK_FREE_MULT * KEYSTONE_THRESHOLD_MULT^MAX.
//  - Price is read off the Lattice's own weave curve: level k costs
//    KEYSTONE_PRICE_MULT^(k+1) times the next weave, in both currencies. The
//    Lattice Relay only weaves out of a 1% reserve (100 weaves' worth of bank),
//    which leaves a window in which the first Keystones are affordable. A deeper
//    level sits above that window and is reached only when the relay is late.
//  - Unit prices still grow GEN_COST_MULT^n per unit, so the unit price curve
//    keeps its exponential wall; Keystones only lower the surcharge multiplier.
//  - Price is paid in Aether and Resonance, both ever-growing and both spent by
//    the same pass that buys Weaves, so the primary currency stays central.
export const KEYSTONE_UNLOCK_WEAVES = 25;
export const KEYSTONE_THRESHOLD_MULT = 1e12;
/**
 * Three levels. The price of level k is 10^(k+1) weaves' worth, so a fourth
 * level would sit at 10^4x the next weave, far beyond the relay's window, and
 * could not be reached in practice. Measured: two or three levels are bought
 * in a six-hour run, depending on when the relay weaves.
 */
export const KEYSTONE_MAX_LEVELS = 3;
/** Each Keystone level costs this many times the level below it (see the note above). */
export const KEYSTONE_PRICE_MULT = 10;

// ---- Lattice Cadence (third rule-rewriting Lattice tier) -------------------
// Where weaves raise the *power* of every generator count milestone and
// Keystones move the unit-price surcharge threshold, Cadence rewrites the
// *spacing* of the milestone ladder itself. Each level applies its own bounded
// factor: 2x -> 1.6x -> 1.44x -> 1.3248x. At level 1 the first thresholds are
// 25, 40, 64, ...; at level 3 they are 25, 34, 44, 59, ... instead of 25, 50,
// 100, 200, ... . The sequence stays above 1 and below the defensive step cap.
//
// Why this keeps the increment law:
//  - Milestone output is still a power law in the unit count, while unit price
//    still grows GEN_COST_MULT^n (exponential). Tightening the step raises the
//    power-law exponent from ln(power)/ln(2) to ln(power)/ln(1.3248), but the
//    exponential price still wins at every scale.
//  - Effect is bounded: three levels, each step strictly above 1 (no runaway
//    infinite milestones at any count).
//  - Price rises geometrically per level in Aether and Resonance, both of which
//    are spent by the same pass that buys weaves, so the primary currency stays
//    sovereign and one level is available per Convergence cycle. Aether rises
//    much faster than Resonance so Resonance remains the honest throttle.
//  - Earned in sequence: setting the first Keystone opens Cadence.
export const CADENCE_UNLOCK_KEYSTONES = 1;
export const CADENCE_STEP_MULTS = Object.freeze([0.8, 0.9, 0.92]);
export const CADENCE_MAX_LEVELS = CADENCE_STEP_MULTS.length;
/** Aether price of level k is (next weave) * CADENCE_AETHER_PRICE_MULT^(k+1). */
export const CADENCE_AETHER_PRICE_MULT = 1e2;
/** Resonance price of level k is (next weave) * CADENCE_RESONANCE_PRICE_MULT^(k+1). */
export const CADENCE_RESONANCE_PRICE_MULT = 4;

// ---- Lattice Anchor (fourth rule-rewriting Lattice tier) ------------------
// Where weaves raise the *power* each milestone pays, Keystones move the
// unit-price surcharge threshold, and Cadence compresses the *spacing*
// between milestones, Anchor moves the *origin* of the milestone ladder:
// the count at which the first milestone lands. Level k lowers that first
// threshold through ANCHOR_FIRSTS (25 -> 18 -> 12 -> 8 units), so every
// threshold of the geometric ladder sits proportionally earlier — at Cadence
// level 0 the Ladder runs 8, 16, 32, ... instead of 25, 50, 100, ... .
//
// Why this keeps the increment law:
//  - Effect is bounded: at most three levels, and a constant-factor shift of
//    the ladder. At any unit count the tier gains at most
//    ceil(log_step(25/8)) extra milestones — a fixed multiplier, never a
//    change to the power-law exponent. Milestone output is still only a
//    power law in the count while the unit price grows GEN_COST_MULT^n
//    (exponential), so the price curve still wins at every scale.
//  - Price rises steeply per level in Aether and Resonance, both anchored to
//    the next weave's price so the layer stays meaningful at any depth, and
//    one level is available per Convergence cycle (the persisted anchorCycle
//    marker), so levels cannot be swept in one cycle.
//  - Aether stays sovereign: every Anchor level is paid mostly in Aether,
//    and its only output is more Aether production from units already owned.
//  - Earned in sequence: setting the first Cadence level opens Anchor.
export const ANCHOR_UNLOCK_CADENCES = 1;
/** First milestone threshold at each Anchor level (index = levels owned). */
export const ANCHOR_FIRSTS = Object.freeze([25, 18, 12, 8]);
export const ANCHOR_MAX_LEVELS = ANCHOR_FIRSTS.length - 1;
/**
 * Anchor's price is anchored to the tier that actually experiences its
 * milestone shift, evaluated at the ladder origin (the first-milestone count),
 * not to the exponential weave curve and not to a tier's current deep unit
 * price. Level k costs baseCost(k-1) x GEN_COST_MULT^GEN_MILESTONE_FIRST x
 * ANCHOR_AETHER_PRICE_MULT^k Aether (and the 10^k analogue in Resonance).
 * Because the effect is a bounded constant-factor shift of the milestone
 * ladder on every tier, the price is paid once per level from the ladder
 * origin that bounds the benefit — no `1000^anchors` throttle inherited from
 * the Lattice's `1e10^weaves` weave price, and no `12^count` depth imported
 * from a stack thousands deep.
 */
export const ANCHOR_AETHER_PRICE_MULT = 1e3;
export const ANCHOR_RESONANCE_PRICE_MULT = 10;

// ---- Aetheric Tethers (cross-tier milestone coupling) ---------------------
// Tethers are the Lattice's first *relational* rule. Where weaves, Keystones,
// Cadence and Anchor each rewrite one scalar rule of the count-milestone
// ladder, a Tether links one generator tier to the tier above it: at level L,
// n predecessor milestones give the target Aether output a multiplier of
// (1 + TETHER_POWER x L x n). Link i connects tier i-1 to tier i, so
// buying breadth across the generator ladder compounds across all thirty tiers
// instead of deepening one tier in isolation. Both adjacent tiers and one
// predecessor milestone must be reached; otherwise there is no stream to couple.
//
// Why this is load-bearing and still obeys the increment law:
//  - Effect is linear in the predecessor's bounded milestone steps, which are
//    themselves bounded by GEN_MILESTONE_MAX_STEPS (96) and a count cap of
//    1e12. At level 3 a link is at most 1 + 0.1 * 3 * 96 = 29.8, finite at every
//    scale and never an unbounded feedback loop (the coupling is strictly
//    feed-forward, lower tier -> higher tier).
//  - Both prices grow exponentially in the predecessor's bounded milestone
//    steps and geometrically in link level, while the tether's benefit grows
//    only linearly in those same steps and level. No live target stack or
//    exponential predecessor count leaks into either price. (The old
//    `4^weaves` / `2^weaves` Lattice throttles are removed at the root.)
//  - Each tether level is paid in Aether and Resonance, anchored to predecessor
//    steps, link depth and level. Level prices grow by 100 in both currencies:
//    each level adds the same milestone-scaled bonus for 100x the price, so
//    every link stagnates honestly and the 29 links cannot be swept in one sitting.
//  - Earned in sequence: setting two Lattice Anchors reveals Tethers.
export const TETHER_UNLOCK_ANCHORS = 2;
export const TETHER_POWER = 0.1;
export const TETHER_MAX_LEVELS = 3;
/**
 * Both Tether prices use the predecessor's bounded milestone steps, not the
 * target's live unit cost or the predecessor's exponential unit-count depth.
 * The benefit is linear in steps and level; exponential-in-steps and x100
 * level prices therefore outrun it without importing cross-tier stack drag.
 */
export const TETHER_AETHER_BASE = 1e6;
export const TETHER_AETHER_MULT = 100;
/** Aether and Resonance both price the bounded milestone benefit, never the
 * target's live stack or the predecessor's exponential unit-count depth. */
export const TETHER_AETHER_STEP_MULT = 1e3;
export const TETHER_RESONANCE_BASE = 1e4;
/**
 * Resonance price grows by this factor per predecessor milestone step. The
 * benefit is linear in steps, so an exponential-in-steps Resonance price is
 * the throttle that actually bounds it — unlike pricing Resonance from the
 * target's Aether unit cost, which imports deep-stack surcharges (1e80+) that
 * no Resonance bank can ever reach and gates every Tether forever.
 */
export const TETHER_RESONANCE_STEP_MULT = 1e4;
export const TETHER_RESONANCE_TIER_MULT = 2;
export const TETHER_RESONANCE_LEVEL_MULT = 100;
/** Maximum Aether price fraction the Tether Relay may spend per pass. */
export const TETHER_RELAY_AETHER_RESERVE = 100;
export const TETHER_RELAY_RESONANCE_RESERVE = 20;

// ---- Aetheric Capacitance (permanent, per-tier Flux-to-Aether coupling) ----
// Where the Lattice changes the power, spacing, origin and coupling of count
// milestones, Capacitance changes *which* streams those milestones reach and
// gives Flux its first permanent, productive sink.
//
// Rule 1: generator count milestones multiply Flux output as well as Aether
// output (see genFluxOutput), so every Lattice weave, Cadence, Anchor and Tether
// investment lifts the Flux stream that funds Capacitor purchases.
//
// Rule 2: each Capacitor level on tier i multiplies that tier's Aether output
// by (1 + CAP_POWER x level x (1 + milestoneSteps_i)). A level therefore pays
// more on tiers with deeper milestone ladders, but the bonus is only linear in
// both level and steps while milestone steps are logarithmic in unit count and
// capped at GEN_MILESTONE_MAX_STEPS.
//
// Balance:
//  - Aether price is CAP_AETHER_BASE x CAP_AETHER_MULT^level and Flux price is
//    CAP_FLUX_BASE x CAP_FLUX_MULT^level, identical on every tier. The flat
//    price keeps the layer readable and lets the *effect* (which is weighted by
//    each tier's own milestone depth) decide where a level is worth the most.
//    Both are paid atomically, so the primary currency stays sovereign.
//  - At fixed generator state, the effect is linear in level while both prices
//    grow geometrically (1e12x Aether, 1e6x Flux), so value per price falls
//    monotonically at every level and every weave depth. Levels are unbounded.
//  - Earned in sequence: the 25th Lattice weave (same milestone as Keystones)
//    opens Capacitance. Persistent discovery keeps the section visible through
//    resets; a save without the weave prerequisite cannot claim levels.
export const CAPACITANCE_UNLOCK_WEAVES = KEYSTONE_UNLOCK_WEAVES;
export const CAP_POWER = 0.1;
export const CAP_AETHER_BASE = 1e6;
export const CAP_AETHER_MULT = 1e12;
export const CAP_FLUX_BASE = 30;
export const CAP_FLUX_MULT = 1e6;

// ---- Aetheric Harmonics (global field from installed Capacitors) -----------
// Capacitance gave every tier its own Flux-fed Aether multiplier; Harmonics is
// the layer above it. Every installed Capacitor level contributes to a global
// Harmonic Order across all thirty tiers, and Resonance Harmonics tune how much
// Aether each point of Order produces. Flux -> Capacitors -> Harmonic Order ->
// Aether is therefore a real, auditable progression chain: neither Flux nor
// Resonance produces Aether on its own, and every Harmonic price is dual with
// Aether as the sovereign half.
//
//  - Harmonic Order = sum of Capacitor levels across tiers, each weighted by
//    (1 + that tier's count milestone steps), so Lattice depth and Capacitance
//    compound into the shared field.
//  - Global Aether multiplier = 1 + HARMONIC_POWER x Order x sum(Harmonic lvls).
//    The effect is linear in both Order and Harmonic levels, so its value per
//    price falls at every level and every weave depth.
//  - Resonance Harmonics cost HARMONIC_AETHER_BASE x HARMONIC_AETHER_MULT^level
//    Aether and HARMONIC_RESONANCE_BASE x HARMONIC_RESONANCE_MULT^level
//    Resonance; three independent tracks (Chord, Overtone, Cadenza) each raise
//    the same shared field, and each track's own price outruns its contribution.
//  - Earned in sequence: the first Capacitor charge reveals Harmonics. A save
//    with no Capacitor levels cannot claim Harmonic levels (enforced in state.js).
export const HARMONICS_UNLOCK_CAPACITORS = 1;
export const HARMONIC_POWER = 0.1;
export const HARMONIC_AETHER_BASE = "1e12";
export const HARMONIC_AETHER_MULT = 1e15;
export const HARMONIC_RESONANCE_BASE = "1e4";
export const HARMONIC_RESONANCE_MULT = 1e5;
export const HARMONIC_RELAY_AETHER_RESERVE = 10;
export const HARMONIC_RELAY_FLUX_RESERVE = 10;
export const HARMONIC_RELAY_RESONANCE_RESERVE = 10;
export const HARMONICS = [
  { id: "chord", name: "Harmonic Chord", desc: "Tunes the shared field of installed Capacitors into all Aether production." },
  { id: "overtone", name: "Harmonic Overtone", desc: "Raises the field's reach across every charged tier." },
  { id: "cadenza", name: "Harmonic Cadenza", desc: "Resonates the whole Capacitor ladder into global Aether." },
];

// ---- Aetheric Convection (per-tier stack-depth amplifer) -------------------
// Every other permanent layer multiplies Aether by a number that ignores what
// the player has actually built inside a run. Convection is different: it reads
// the *deep-stack* structure that already exists (each tier's Upgrade stack and
// its permanent Conduit stack) and turns that depth into output.
//
//   stack   = UPG_POWER^upgradeLevel x CONDUIT.power^conduitLevel
//   depth   = log10(1 + stack)                      (a plain number, cheap)
//   output  = tier Aether x (1 + CONVECTION_POWER x level x depth)
//
// This is the one lever that pays more the deeper a tier is stacked, and it is
// deliberately coupled to the surcharge that prices future units: the same deep
// stack that makes a tier expensive now also makes it productive. It therefore
// rewards running a tier deep instead of only spreading breadth, without
// touching the price curve itself.
//
// Balance (the increment law):
//  - The effect is linear in the level and linear in `depth`, which is only
//    logarithmic in the stack. The Aether price is anchored to that tier's own
//    unit price and grows CONVECTION_AETHER_MULT per level, and the Resonance
//    price grows CONVECTION_RESONANCE_MULT per level, so value per level falls
//    monotonically at every depth. Levels are unbounded, so the layer never
//    snaps but always stagnates.
//  - The tier's unit price still grows GEN_COST_MULT^n with its count, so the
//    output this buys can never bootstrap the price of the units that buy it.
//  - Aether is the sovereign half of every price; Resonance is the second half,
//    so the permanent currency stays a live input instead of a museum piece.
//  - Earned in sequence: the first Realization (Novae) reveals it. The unlock is
//    persisted, so a deeper reset that wipes the Realization counter cannot hide
//    or re-lock a layer the player has already earned.
export const CONVECTION_POWER = 0.01;
export const CONVECTION_AETHER_BASE = 1e6;
export const CONVECTION_AETHER_MULT = 1e6;
export const CONVECTION_RESONANCE_BASE = 1e8;
export const CONVECTION_RESONANCE_MULT = 1e6;
/** Tamper guard: 1e6 levels is already thousands of orders past any real price. */
export const CONVECTION_MAX_LEVELS = 1e6;
/** The Convection Relay spends at most 1/N of each bank per level it buys. */
export const CONVECTION_RELAY_RESERVE = 100;
/** Convection levels the Convection Relay buys per automation pass. */
export const CONVECTION_RELAY_LEVELS = 1;

// ---- Growing Breach (permanent, self-funded cross-tier progression) -------
// A Breach is a permanent field that turns *banked* Essence — the currency of
// Unbinding — into an ever-growing global Aether multiplier, while spending
// both Aether and Resonance so the primary currency stays sovereign:
//
//   level L                = sum(breaches[i]) across 29 cross-tier conduits
//   resonancePrice(L)      = BREACH_RESONANCE_BASE x BREACH_RESONANCE_MULT^L
//   aetherPrice(L)         = resonancePrice(L) x BREACH_AETHER_PER_RESONANCE x lifetimeEssence^(1 - BREACH_ESSENCE_DECAY^L)
//   aetherMult             = 1 + BREACH_POWER x L x resonancePrice(L)
//
// Why this replaces inherited exponent throttles instead of stacking another
// softcap on them:
//  - Anchor and Tether used to multiply their own price by 1000^anchors /
//    4^weaves on top of the Lattice's 1e10^weaves weave curve. That let the
//    price leap ~1e3500 ahead of a fresh run's income, hard-gating Anchor #2
//    and all Tethers for the entire 24-hour simulation. Those cross-tier
//    throttles are removed at the root; Anchor and Tether now scale from the
//    tier / predecessor depth that actually bounds their benefit.
//  - The Breach's own throttle is *its own* exponentially growing Resonance
//    price, raised to a saturating lifetime-Essence exponent. At level 0 the
//    exponent is 0; it rises toward 1 (0.1, 0.19, 0.271, ...), so lifetime
//    Essence becomes a stronger throttle the deeper the field grows, but never
//    more than proportional. Because the exponent never falls, the Aether
//    price still grows at least 100x per level and outruns the
//    linear-in-level, linear-in-price effect at every level and every Essence
//    total, so the curve has no runaway and no cap.
//  - Every Breach level is priced in both Aether and Resonance, and its
//    multiplier feeds `globalMult`, not a single tier: it is a load-bearing
//    permanent progression layer, not a flat number nudge.
export const BREACH_UNLOCK_ANCHORS = 2;
export const BREACH_COUNT = 29;
export const BREACH_POWER = 0.05;
export const BREACH_RESONANCE_BASE = "1e12";
export const BREACH_RESONANCE_MULT = 100;
export const BREACH_AETHER_PER_RESONANCE = "1e3";
export const BREACH_ESSENCE_DECAY = 0.9;
export const BREACH_RELAY_ESSENCE_RESERVE = 1e6;
export const BREACH_RELAY_AETHER_RESERVE = 100;
export const BREACH_RELAY_RESONANCE_RESERVE = 20;
export const BREACH_MAX_LEVELS = 1e6;

// ---- Aetheric Prisms (permanent cross-tier Flux routing) -------------------
// A Prism is a permanent link from generator i-1 to generator i. Only the
// selected link is active: it diverts a fixed share of the source tier's Flux
// production and converts that Flux into Aether at the target tier's base
// Aether/Flux exchange ratio. The level raises conversion linearly, while the
// Aether and Nova prices grow geometrically. Routing therefore changes both
// sides of the economy — Flux available to Amplifiers/Condense and Aether
// produced by the target — instead of adding another flat multiplier row.
//
// Prices deliberately use the target tier's fixed ladder origin, not its
// current unit price or Upgrade/Conduit stack. A deep stack must not import an
// unrelated exponential surcharge into the Nova-priced route. Nova's own
// geometric price and the per-link tier price are the honest throttle; no
// additional softcap is needed. Levels persist through every reset, while the
// active route only produces while both adjacent tiers are running again.
export const PRISM_FLUX_FRACTION = 0.2;
export const PRISM_POWER = 0.25;
export const PRISM_AETHER_BASE = 1e3;
export const PRISM_AETHER_MULT = 1e6;
export const PRISM_NOVA_BASE = 1;
export const PRISM_NOVA_MULT = 10;
export const PRISM_NOVA_TIER_MULT = 2;
export const PRISM_FALLBACK_RATE = 1;
/** Tamper guard; normal progression reaches this only after an enormous price. */
export const PRISM_MAX_LEVELS = 1e6;

// ---- Aetheric Seeds (permanent starting-breadth vault) ---------------------
// Every reset wipes generator counts, and with them the count milestones,
// Tether predecessor depth, Capacitor weighting and Prism eligibility that the
// whole mid/late game is built on. Seeds are permanent plantings on each tier:
// level L grants L starting units of that tier at the start of *every* run,
// paid for up front in Aether and Resonance. The units themselves are still
// run-scoped, so they cost 1.15^L more to extend and cannot outrun their own
// price curve.
//
// Balance:
//  - Aether price is anchored to the tier's live `genUnitCost` (so a seed can
//    never bypass the deep-stack surcharge) times SEED_AETHER_BASE ×
//    SEED_AETHER_MULT^L. Resonance grows SEED_RESONANCE_MULT^L × a mild tier
//    factor. Both grow geometrically while the effect adds one linear unit per
//    level, so value per price falls at every level and every stack depth.
//  - Buying a Seed does nothing until the next reset: the player chooses
//    between current-run growth and post-reset breadth, and chooses which tiers
//    to plant (shallow milestones vs deep base output).
//  - Earned in sequence: the first Convergence reveals the Seed Vault. Levels
//    persist through every reset, including Firmament and Loom.
export const SEEDS_UNLOCK_CONVERGENCE = 1;
export const SEED_AETHER_BASE = 1e3;
export const SEED_AETHER_MULT = 1e6;
export const SEED_RESONANCE_BASE = 10;
export const SEED_RESONANCE_MULT = 1e4;
export const SEED_TIER_RESONANCE_MULT = 1.5;
/** Tamper guard; geometric prices make this unreachable in normal play. */
export const SEED_MAX_LEVELS = 1e6;
/** The Seeding Relay buys out of the same reserve discipline as the Lattice. */
export const SEED_RELAY_AETHER_RESERVE = 100;
export const SEED_RELAY_RESONANCE_RESERVE = 20;
export const SEED_RELAY_LEVELS = 1;

// ---- Aetheric Tides (timed, per-tier Flux basins) -------------------------
// Every other permanent layer is bought purely with banked currency. Tides add
// the missing *timing* lever: while a tier's basin is not full it diverts
// TIDE_FLUX_FRACTION of that tier's raw Flux, filling a charge gauge
// at capacity TIDE_CHARGE_SECONDS x live tier Flux (a fixed 2 minute fill at
// the default divert rate). Fill is stored as a scale-free fraction that
// survives shallow resets and is wiped at Unbinding and deeper, so banking a
// reset never destroys accumulated basin progress. A full basin can be
// dammed with Aether, banked Flux and Resonance for one permanent Tide level,
// which multiplies that tier's Aether AND Flux by 1 + TIDE_POWER x level.
//
// Effects on the whole economy:
//  - Diverted Flux competes with Amplifiers, Condense, Capacitors and Prisms,
//    so filling a basin has a real routing cost while it charges.
//  - Fill is wiped only at Unbinding and deeper; shallow resets keep it, so
//    damming turns run time accumulated across many short runs into permanent
//    tier strength without holding resets hostage. The Tidal Relay dams full
//    basins out of reserve for idle play.
//  - A basin holds TIDE_CHARGE_SECONDS of its tier's live Flux, so it fills on
//    a fixed scale-free clock. Higher Tide levels raise the tier's Flux output
//    (and so its divert rate) but not the clock, so later basins are paid for
//    by Aether, Flux and Resonance prices rather than by a shorter wait.
//
// Balance (the increment law):
//  - The effect is linear in level while Aether (1e5x), Flux (1e4x) and
//    Resonance (1e3x) prices are geometric, so value per price falls at every
//    level and every tier. The Flux half is scaled by the basin's capacity,
//    which ties the price to the very stream that fills it.
//  - Aether remains sovereign in every price, and all three currencies feed
//    back into primary Aether growth through the tier's output.
//  - Earned at the first Unbinding (Essence). The unlock is persisted so a
//    deeper reset never re-locks a discovered basin.
export const TIDES_UNLOCK_UNBIND = 1;
export const TIDE_POWER = 0.25;
export const TIDE_FLUX_FRACTION = 0.1;
export const TIDE_CHARGE_SECONDS = 12;
/**
 * Scale-free fill clock: a basin holding TIDE_CHARGE_SECONDS of live Flux and
 * diverting TIDE_FLUX_FRACTION of it per second fills in exactly this many
 * seconds of that tier running (120 s at the shipped values). Basin progress
 * is stored as a fraction of capacity (`tideFill`, 0..1), never as an absolute
 * Flux amount, so shallow resets — which rebuild the tier at a wildly
 * different scale — cannot strand a half-filled basin at a meaningless size.
 * Fill survives Ascension, Singularity, Transcendence and Convergence, and is
 * wiped only by Unbinding and deeper resets.
 */
export const TIDE_FILL_SECONDS = TIDE_CHARGE_SECONDS / TIDE_FLUX_FRACTION;
export const TIDE_AETHER_BASE = "1e8";
export const TIDE_AETHER_MULT = 1e5;
export const TIDE_FLUX_BASE_MULT = 1e4;
export const TIDE_RESONANCE_BASE = 10;
export const TIDE_RESONANCE_MULT = 1e3;
export const TIDE_TIER_MULT = 1.5;
/** Tamper guard; geometric triple prices make this unreachable in normal play. */
export const TIDE_MAX_LEVELS = 1e6;
/** The Tidal Relay spends at most 1/N of each bank per dammed basin. */
export const TIDE_RELAY_AETHER_RESERVE = 100;
export const TIDE_RELAY_FLUX_RESERVE = 100;
export const TIDE_RELAY_RESONANCE_RESERVE = 20;
export const TIDE_RELAY_LEVELS = 1;

// ---- Aetheric Overdrive (run-scoped purchase heat) --------------------------
// Spending Aether heats the tier it was spent on. Units add HEAT_PER_UNIT
// points, Upgrade levels HEAT_PER_UPGRADE and Conduit levels
// HEAT_PER_CONDUIT, capped at HEAT_MAX. Heat decays HEAT_DECAY_PER_SECOND
// points per second in the tick and is wiped by *every* reset (including
// shallow ones — the exact opposite of Tide fill, deliberately: a basin is a
// patient accumulation, heat is a fire you must keep feeding this run).
//
// The multiplier is 1 + HEAT_POWER * sqrt(heat): at most x5 at the cap, with
// the first points the most valuable. Keeping a tier hot means repeatedly
// paying its exponentially growing prices (1.15^count units, deep-stack
// surcharge) for a bounded payoff, so value per price falls at every heat
// level and no tier can stay dominant for free. Heat never feeds any price,
// so it cannot bootstrap its own cost curve away. Earned at the first
// Transcendence; the disclosure flag persists through resets.
export const OVERDRIVE_UNLOCK_TRANSCEND = 1;
export const HEAT_MAX = 100;
export const HEAT_PER_UNIT = 1;
export const HEAT_PER_UPGRADE = 10;
export const HEAT_PER_CONDUIT = 25;
export const HEAT_DECAY_PER_SECOND = 0.5;
export const HEAT_POWER = 0.4;

// ---- Aetheric Imprint Vault (reset-synchronised Resonance routing) ---------
// The first Convergence reveals the Vault. Every reset arms one slot; spending
// the current Resonance threshold converts that slot into one Imprint event.
// Event n costs base × 1e12^n Resonance and pays 1e4^n Imprints, with no reward
// for overshoot. The lifetime total is the geometric sum of prior rewards and
// is derived from `vault`, not duplicated in the save. Its ×3 Aether multiplier
// therefore grows at the same 1e12 asymptotic rate as the next requirement.
export const IMPRINTS_UNLOCK_CONVERGENCE = 1;
export const IMPRINT_REQ_RESONANCE_BASE = "1e6";
export const IMPRINT_REQ_MULT = "1e12";
export const IMPRINT_GAIN_EXP = 1 / 3;
export const IMPRINT_MULT_EXP = 3;

// ---- Aetheric Vigil (deep-cycle timing layer) ------------------------------
// The Vigil is a dark watch: while it is lit, Aether itself is dimmed, but the
// **Thunder** gathered by the watch makes every deep reset (Unbinding and
// deeper) pay more. Watch grows one second per second *while lit*, is capped at
// VIGIL_WATCH_CAP, and fades at VIGIL_FADE_PER_SECOND once the vigil is broken —
// the bonus only exists while the darkness is kept.
//
//   frac        = watch / VIGIL_WATCH_CAP                    (0..1)
//   thunderMax  = VIGIL_THUNDER_BASE + tier                  (tier = nightfall)
//   thunder     = 1 + (thunderMax - 1) * frac                 (deep rewards x1 .. xMax)
//   aetherMult  = lit ? 1 - VIGIL_DIM_MAX * frac : 1           (Aether x1 .. x0.4)
//   tier        = floor(log2(1 + umbral / VIGIL_TIER_SECONDS))
//
// Balance (the increment law):
//  - The payoff is bounded by the cap and consumed by the reset it pays for:
//    `claimVigil` zeroes the watch and banks the kept seconds into `umbral`, so
//    Thunder can never be banked across two deep resets at once.
//  - The cost is paid in the primary currency *while* it is earned. Dimming to
//    full Thunder costs a 60% Aether cut for the whole approach, so a player who
//    leaves the vigil burning all day loses more production than the Thunder
//    returns: the mechanic rewards timing the dark window, not parking in it.
//  - `umbral` only deepens the ceiling (one extra multiplier step per doubling),
//    so value per kept second falls monotonically and the layer cannot run away.
//  - Deep reward multipliers compose with the existing threshold-derived,
//    overshoot-free gains; no requirement curve, price or exponent is softened.
//  - Earned at the first Realization (Novae). The disclosure flag persists, so a
//    deeper reset never re-locks the vigil.
export const VIGIL_UNLOCK_REALIZE = 1;
export const VIGIL_WATCH_CAP = 300;
export const VIGIL_THUNDER_BASE = 8;
export const VIGIL_THUNDER_PER_TIER = 1;
export const VIGIL_DIM_MAX = 0.6;
export const VIGIL_FADE_PER_SECOND = 0.5;
export const VIGIL_TIER_SECONDS = 600;
/** Tamper guard: the ladder is logarithmic, so this is unreachable in play. */
export const VIGIL_MAX_TIER = 32;

// ---- Aetheric Constellation (permanent breadth-pattern layer) --------------
// The firmament is a pattern, not a ladder. Every generator tier is a star, and
// a star burns only while its unit count stays inside one decade band of the
// brightest running tier: `count_i x band >= brightest`. Each lit star adds
// `(i + 1) x (1 + depth_i)` to the star weight, where `depth_i` is the same
// log-space Upgrade/Conduit stack depth that already prices Aetheric
// Convection, and all Aether is multiplied by `1 + POWER x weight`.
//
// Balance (the increment law):
//  - Only the Lens is bought directly. A star's real price is the generator
//    curve it sits on: crossing a band threshold costs a geometric run of units
//    at that tier's base cost x GEN_COST_MULT^count.
//  - The reward is linear in membership and stack depth, never in unit count, so
//    a star pays once and its marginal value per price falls at every tier. The
//    weight is bounded by GEN_COUNT x depth and depth itself grows in log space,
//    so the layer climbs forever without printing a reset.
//  - The pattern has teeth in both directions: raising the brightest tier raises
//    the band bar and dims the tail, while lifting the tail spends the bank the
//    head wanted. The engine's marginal helpers price both moves.
//  - Aetheric Seeds come back inside the band after a reset and Convection
//    deepens a star without touching its count, so older layers change what a
//    good purchase is. No older price curve, requirement or exponent is softened.
export const CONSTELLATION_UNLOCK_CONFLUENCE = 1;
export const CONSTELLATION_BAND = 10;
export const CONSTELLATION_BAND_STEP = 5;

// Aetheric Meridian: the crowned peak. The brightest running tier is crowned,
// and its stack depth (1 + Convection depth) is one of the four Synthesis
// voices. The crown is derived from live counts exactly like the stars, so a
// reset uncrowns the peak and every run crowns it again. Concentrating to crown
// a deep tier dims the tail stars; spreading to keep the sky lit dilutes the
// crown. No older price curve, requirement or exponent is softened.
export const MERIDIAN_UNLOCK_APOTHEOSIS = 1;

// Aetheric Reservoir: impounded Flux. Banked Flux is a reservoir, not a river:
// its log-depth log10(1 + banked Flux) is another Synthesis voice, so a
// googology-scale stockpile costs one logarithm and can never overflow.
// Spending Flux (Amplifiers, Capacitors, Tide dams, Condense) shallows the
// reservoir, holding deepens it. Flux itself is never multiplied, so the
// reservoir cannot bootstrap its own input. Earned at the first Transcendence
// (the Flux era); the disclosure flag persists, so a deeper reset never
// re-locks it.
export const RESERVOIR_UNLOCK_TRANSCEND = 1;
/** Tamper guard: log-depth beyond this is unreachable in play. */
export const RESERVOIR_DEPTH_MAX = 1e6;

// ---- Aetheric Synthesis (shared four-voice shape ladder) --------------------
// The Expansion 40 structural retirement: Lens, Meridian levels and Reservoir
// levels were three fixed-price five-rung ladders that served the identical
// mathematical purpose (scale one derived shape into all Aether) and were swept
// in a single automation pass ~6900 orders below the bank. They are replaced by
// one shared live-anchored ladder with four choosable voices:
//   0 Breadth — log10(1 + starWeight); its level widens the Constellation band
//   1 Crown   — log10(1 + crownDepth)
//   2 Depth   — log10(1 + reservoirDepth)
//   3 Watch   — log10(1 + umbral), the permanent kept-dark-watch record
// Every voice contributes a factor `1 + SYNTHESIS_POWER x level x intensity`
// to one global chord. Because the four factors multiply and share one price,
// the highest marginal log-gain goes to the weakest voice — balancing breadth,
// peak, stockpile and watch beats specializing in any one of them.
//
// Balance (the increment law):
//  - Effect is linear in level and in log-intensity while the shared price
//    grows SYNTHESIS_CHARGE_MULT^charges, so value per charge falls at every
//    charge count and every economy scale, with no softcap.
//  - The price is anchored to the deepest tier's live unit price divided by
//    SYNTHESIS_ANCHOR_DIVISOR, with a fixed floor. Fixed prices went stale as
//    the economy inflated; a live anchor paces each charge to the stack the
//    player actually built, mirroring Aetheric Seeds.
//  - Earned at the first Transcendence and persisted, so deeper resets never
//    re-lock it. Breadth/Crown/Depth/Watch intensities stay inert until their
//    own layers are discovered, preserving progressive disclosure.
export const SYNTHESIS_UNLOCK_TRANSCEND = 1;
export const SYNTHESIS_VOICE_COUNT = 4;
export const SYNTHESIS_POWER = 1.5;
export const SYNTHESIS_AETHER_BASE = "1e20";
export const SYNTHESIS_ANCHOR_DIVISOR = 1e6;
export const SYNTHESIS_CHARGE_MULT = 1e12;
export const SYNTHESIS_INTENSITY_MAX = 1e6;
/** Per-voice cap: no single early voice may consume the whole shared ladder. */
export const SYNTHESIS_VOICE_MAX_LEVELS = 5;
/** Tamper guard: four voices x the per-voice cap, with one shared price. */
export const SYNTHESIS_MAX_CHARGES = SYNTHESIS_VOICE_MAX_LEVELS * SYNTHESIS_VOICE_COUNT;

// ---- Aetheric Continuance (unbroken-run inheritance) -----------------------
// The Convergence relay turns the run every ~two minutes, which used to wipe
// every generator count, milestone, Tether and prism eligibility back to the
// flat Seed floor. Continuance is the player-facing answer to that treadmill:
// a permanent ward that carries a fraction of what this run actually built
// into the next one, and banks the unbroken run's depth as permanent epochs.
//
// Balance (the increment law):
//  - Carry is linear in level (3% x level, at most 18% at the six-level cap), so a run
//    never returns all of its stack and each tier's 1.15^count unit price still
//    outruns what is inherited. Unaffected at level 0, so older runs are exact.
//  - Epochs are paid once per completed Convergence and grow logarithmically
//    with unbroken run time, while their Aether multiplier is linear in banked
//    epochs. Levels cost geometric Aether and Axioms, so value per price falls
//    at every level; buying early compounds across later cycles, late wastes them.
//  - Only Convergence pays or carries. Other resets keep their old wipe rules,
//    preventing cheap Ascension spam from farming the permanent ledger.
//  - No reset cadence is slowed or softcapped: the Imprint Vault and every other
//    reset layer keep their exact curves, and Continuance turns their churn into
//    cross-cycle inheritance instead of fighting it.
export const CONTINUANCE_UNLOCK_CONVERGENCE = 1;
export const CONTINUANCE_MAX_LEVELS = 6;
export const CONTINUANCE_CARRY_PER_LEVEL = 0.03;
export const CONTINUANCE_EPOCH_POWER = 0.01;
export const CONTINUANCE_EPOCH_TIME_SCALE = 60;
/** Tamper guard: log run depth x six levels x playable cycles stays far below. */
export const CONTINUANCE_EPOCH_MAX = 1e9;
export const CONTINUANCE_AETHER_BASE = "1e610";
export const CONTINUANCE_AETHER_MULT = 1e250;
export const CONTINUANCE_AXIOM_BASE = "1e3";
export const CONTINUANCE_AXIOM_MULT = 1e40;

// ---- Aetheric Ephemeris (one-Convergence inheritance focus) ----------------
// Continuance already carries a fraction of every tier. Ephemeris adds a
// player-routed alternative to that uniform broadcast: arm one running tier
// and move a bounded slice of the *other* tiers' carried units into it. The
// transfer never creates units; floors and the existing Seed floor can only
// reduce or restore the result. Any reset consumes the armed instruction, so
// the player must choose the shape of each incoming run rather than locking a
// permanent tier into a runaway concentration.
export const EPHEMERIS_UNLOCK_WARD = 1;
export const EPHEMERIS_TRANSFER_FRACTION = 0.25;

// ---- Aetheric Palimpsest (Upgrade-depth echo across Convergence) ----------
// Continuance carries generator *counts* and Ephemeris aims them, yet every
// Convergence still wiped every Upgrade level to zero — while Permanent
// Conduits and Harmony Upgrades survived. Upgrade depth is what feeds the
// log-space stacks behind Convection, the Constellation star weight and the
// Meridian crown, so rebuilding it from scratch every couple of minutes was
// pure neutral friction: the player paid the same geometric replay cost for
// the same shape, with no routing choice attached. The Palimpsest is the
// second inscription on that wiped page. Each installed level echoes a
// bounded slice of the outgoing run's Upgrade levels into the next run:
//
//   echo[i] = min(PALIMPSEPT_ECHO_MAX, floor(upg[i] x 0.05 x level))
//
// Only Convergence pays the echo (the same gate as Continuance carry), the
// fraction peaks at 30% at the six-level cap, and an echo left unbought decays
// geometrically (30 -> 9 -> 2 -> 0), so it can never bootstrap itself. Buying
// Upgrades late in a run therefore becomes a timing choice — inscribe now for
// a head start next run, or bank the Aether — instead of a guaranteed loss at
// the turn. Prices are dual geometric Aether+Axioms while the echoed fraction
// is linear in level, so value per level falls at every level; no softcap.
export const PALIMPSEPT_UNLOCK_WARD = 2;
export const PALIMPSEPT_MAX_LEVELS = 6;
export const PALIMPSEPT_ECHO_PER_LEVEL = 0.05;
/** Tamper guard: no single tier echoes more than this many Upgrade levels. */
export const PALIMPSEPT_ECHO_MAX = 250;
export const PALIMPSEPT_AETHER_BASE = "1e560";
export const PALIMPSEPT_AETHER_MULT = 1e170;
export const PALIMPSEPT_AXIOM_BASE = "1e2";
export const PALIMPSEPT_AXIOM_MULT = 1e25;

// ---- Aetheric Residue (Amplifier-charge residue across Convergence) -------
// Continuance carries generator counts, Ephemeris aims them and the
// Palimpsest echoes Upgrade depth -- yet every Convergence still discharged
// the Amplifier stack to zero. Amplifiers are the one remaining run-scoped
// stack with a global multiplier (Aether x2 per level, Flux +25% per level),
// so replaying the same Aether+Flux price ladder from level zero roughly
// eight hundred times a day was pure neutral friction: the same geometric
// replay cost for the same stack, with no routing choice attached. Residue
// is the charge left in the vessel after the turn:
//
//   residue = min(RESIDUE_CARRY_MAX, floor(amp x 0.02 x level))
//
// Only Convergence pays it (the same gate as Continuance carry and the
// Palimpsest echo), the fraction peaks at 12% at the six-level cap, and an
// unbought residue decays geometrically (12 -> 1 -> 0 at a stack of 100), so
// it can never bootstrap itself. Unlike the Palimpsest, whose echo is paid
// for in Aether alone, buying Amplifier levels before turning spends Flux:
// that shallows the Reservoir's Depth voice in the outgoing run while
// deepening the Amplifiers of the incoming one -- a genuine routing trade
// instead of a guaranteed loss. Prices are dual geometric Aether+Axioms
// while the retained fraction is linear in level, so value per level falls
// at every level; no softcap, no new currency.
export const RESIDUE_UNLOCK_PALIMPSEPT = 2;
export const RESIDUE_MAX_LEVELS = 6;
export const RESIDUE_PER_LEVEL = 0.02;
/** Tamper guard: no single Convergence leaves more than this many levels. */
export const RESIDUE_CARRY_MAX = 20;
export const RESIDUE_AETHER_BASE = "1e500";
export const RESIDUE_AETHER_MULT = 1e150;
export const RESIDUE_AXIOM_BASE = "1e2";
export const RESIDUE_AXIOM_MULT = 1e22;

// ---- Aetheric Reliquary (live-stack testimony for the deep crowns) --------
// Every reset at or above Zenith wipes the entire generator ladder back to its
// Seed floor. The Lattice spent hours shaping count-milestone steps, yet that
// engineering had no say in the deep reset currencies that gate Infinitude and
// the Loom. The Reliquary is the missing bridge: after the first Zenith the
// player elects ONE generator tier as the Relic, and the milestone steps that
// tier carries *right now* multiply the prestige gain of Zenith and every rung
// above it.
//
//   steps   = genMilestoneSteps(gens[relicTier], milestoneStep, milestoneFirst)
//   prestigeMult = 1 + RELIQUARY_POWER x level x steps
//
// Why this is a routing/timing mechanic rather than another flat multiplier:
//  - The driver is *live and run-scoped*. Each deep reset empties the ladder,
//    so the bonus falls back to x1 until the player rebuilds the Relic tier.
//    Choosing which tier to rebuild first is a real decision: cheap shallow
//    tiers reach milestone steps quickly, deep tiers cost more per unit but
//    gain from the same Lattice curve that already shapes them.
//  - Banked Zeniths are wiped by Eternity, and Reliquary levels are priced in
//    Aether plus banked Zeniths. Pledging before the Eternity turn competes
//    directly with Zenith Decrees, so the player must time and size the pledge.
//  - The driver is bounded by GEN_MILESTONE_MAX_STEPS (96), while both prices
//    grow geometrically. The effect is linear in level and bounded steps, so
//    value per price falls at every level with no cap and no softcap.
//  - It feeds primary Aether growth through the threshold-derived deep reset
//    currencies only; no reward exponent, requirement or reset rhythm changes.
export const RELIQUARY_UNLOCK_ZENITH = 1;
export const RELIQUARY_POWER = 0.12;
export const RELIQUARY_AETHER_BASE = "1e520";
export const RELIQUARY_AETHER_MULT = 1e150;
export const RELIQUARY_ZENITH_BASE = "1e4";
export const RELIQUARY_ZENITH_MULT = 1e10;
/** Tamper guard: unbounded in play, far beyond any reachable price. */
export const RELIQUARY_MAX_LEVELS = 1e6;

// ---- Aetheric Chronicle (banked-epoch testimony for the deep crowns) ------
// The Reliquary testifies from what is *live*: one tier's milestone steps,
// silenced the moment a deep reset empties the ladder. The Chronicle is the
// second testimony, from what is *banked*: Continuance's permanent epoch
// ledger counts every unbroken Convergence run, survives every reset, and
// was previously only a voice in Aether production. After the first Zenith
// the player inscribes the Chronicle, and the banked ledger multiplies the
// prestige gained from Zenith and every rung above it.
//
//   epochs      = continuanceEpochs(state)  (already clamped to the ledger max)
//   prestigeMult = 1 + CHRONICLE_POWER x level x epochs
//
// Why this is a routing/timing mechanic rather than another flat row:
//  - The driver is the *permanent* ledger, so unlike Reliquary steps it is
//    not silenced by the Zenith wipe that precedes Eternity #1: farming
//    Continuance wards and unbroken runs before a crown turn enlarges that
//    crown directly, a choice that did not exist while epochs only fed the
//    Aether multiplier.
//  - Banked Zeniths are wiped by Eternity, and Chronicle levels are priced
//    in Aether plus banked Zeniths. Pledging before the Eternity turn
//    competes directly with Zenith Decrees and Reliquary consecration.
//  - The ledger grows only linearly with completed unbroken runs (wards x
//    run-depth term per Convergence), while both prices grow geometrically,
//    so value per level falls at every level with no cap and no softcap.
//  - It feeds primary Aether growth through the threshold-derived deep
//    reset currencies only; no reward exponent, requirement or reset
//    rhythm changes, and Apotheosis is untouched exactly as with Reliquary.
export const CHRONICLE_POWER = 0.001;
export const CHRONICLE_AETHER_BASE = "1e500";
export const CHRONICLE_AETHER_MULT = 1e150;
export const CHRONICLE_ZENITH_BASE = "1e3";
export const CHRONICLE_ZENITH_MULT = 1e10;
/** Tamper guard: unbounded in play, far beyond any reachable price. */
export const CHRONICLE_MAX_LEVELS = 1e6;

// ---- Aetheric Recurrence (turn testimony for the deep crowns) --------------
// The Reliquary testifies from what is *live* (one tier's milestone steps,
// silenced by every deep reset); the Chronicle testifies from what is
// *banked in duration* (Continuance's epoch ledger of unbroken runs). The
// Recurrence completes the triad with what is *banked in frequency*: every
// completed Convergence is one turn of the cathedral, counted permanently in
// `turns`, and after the first Zenith the player stitches Recurrence levels
// that let those counted turns multiply the prestige of Zenith and every
// rung above it.
//
//   turns       = count of completed Convergences (permanent, clamped)
//   prestigeMult = 1 + RECURRENCE_POWER x level x turns
//
// Why this is a routing/timing mechanic rather than another flat row:
//  - The driver rewards the opposite tempo to the Chronicle: epochs grow by
//    holding runs longer, turns grow by cycling sooner. Before a crown turn
//    the player chooses between lingering runs (deeper epochs and live
//    steps) and frequent turns (more of them), and the 60-second relay floor
//    bounds how fast frequency can be farmed without breaking reset cadence.
//  - Frequency is the one driver already maximal at the payout instant: the
//    Zenith wipe silences live steps and the banked-Zenith price of the next
//    level is spent in the same window, while counted turns survive every
//    reset unspent, so the testimony pays undiluted into Eternity #1.
//  - Levels are dual-priced in Aether plus banked Zeniths (which Eternity
//    wipes), so stitching before the turn competes directly with Zenith
//    Decrees, Reliquary consecration and Chronicle inscription.
//  - The counter grows only linearly with completed Convergences while both
//    prices grow geometrically, so value per level falls at every level with
//    no cap and no softcap; Apotheosis and shallower gains are untouched.
export const RECURRENCE_POWER = 0.004;
export const RECURRENCE_AETHER_BASE = "1e480";
export const RECURRENCE_AETHER_MULT = 1e150;
export const RECURRENCE_ZENITH_BASE = "1e2";
export const RECURRENCE_ZENITH_MULT = 1e10;
/** Tamper guard: unbounded in play, far beyond any reachable price. */
export const RECURRENCE_MAX_LEVELS = 1e6;
/** Tamper guard on the permanent turn ledger (one count per Convergence). */
export const RECURRENCE_TURNS_MAX = 1e9;

// ---- Aetheric Liturgy (offered production, burned at the deep crowns) ------
// The Reliquary, Chronicle and Recurrence testify from live steps, banked
// duration and counted frequency. All three are decoupled from the primary
// Aether stream: the thirty generator tiers, Lattice, Capacitance, Breach and
// Synthesis compound Aether that only ever *buys* things, while the deep
// threshold-derived crowns read nothing produced by that engine. The Liturgy
// makes the primary stream itself the offering.
//
//   depth        = log10(1 + liturgyTithe)   (Aether actually burnt this run)
//   prestigeMult = 1 + LITURGY_POWER x level x depth
//
// After the first Zenith the player selects one of four offering rates:
// Silent (0%), Vespers (10%), Offering (25%) or Holocaust (50%). Each tick
// removes that share of gross Aether production from the bank, `runAether`
// and `lifeAether` and records it in the run-scoped `liturgyTithe` ledger.
// Eternity and every deeper reset burn that ledger into their prestige and
// return it to zero; Zenith deliberately neither reads nor burns it, so the
// Zenith->Eternity window can accumulate a full offering instead of having it
// spent by the precursor turn (the same anti-chain-burn rule as the Vigil).
//
// Balance (the increment law):
//  - Burning Aether has an immediate, measurable cost: fewer generators,
//    shops, testimony levels and run-Aether resets. The log-depth driver grows
//    only logarithmically with the Aether surrendered, so doubling output adds
//    a fixed ~0.30 depth, never a runaway.
//  - Level prices grow geometrically in Aether (1e150x) and banked Zeniths
//    (1e10x) while the voice is linear in level and log-depth, so value per
//    level falls at every level and every economy scale; no softcap.
//  - Zeniths are wiped by Eternity, so pledging competes with Zenith Decrees
//    and the testimony triad in the same window.
//  - It feeds primary Aether growth through the threshold-derived deep reset
//    currencies only: no reward exponent, requirement or reset rhythm changes.
export const LITURGY_UNLOCK_ZENITH = 1;
/** Offering rate index -> share of gross Aether production burnt per tick. */
export const LITURGY_RATES = Object.freeze([0, 0.1, 0.25, 0.5]);
export const LITURGY_RATE_NAMES = Object.freeze(["Silent", "Vespers", "Offering", "Holocaust"]);
export const LITURGY_DEFAULT_RATE = 0;
export const LITURGY_POWER = 0.0001;
export const LITURGY_AETHER_BASE = "1e460";
export const LITURGY_AETHER_MULT = 1e150;
export const LITURGY_ZENITH_BASE = "1e1";
export const LITURGY_ZENITH_MULT = 1e10;
/** Tamper guard: unbounded in play, far beyond any reachable price. */
export const LITURGY_MAX_LEVELS = 1e6;
/** Tamper guard on the log-depth of the burnt-Aether ledger. */
export const LITURGY_DEPTH_MAX = 1e6;

// Save. The storage key intentionally keeps its original name so existing
// players' saves are found; the payload's `v` field carries the version.
export const SAVE_KEY = "aetherbound.save.v1";
export const SAVE_VERSION = 50;
export const AUTOSAVE_SECONDS = 10;
