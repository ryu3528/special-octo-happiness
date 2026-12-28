/**
 * Balance configuration. Every tunable number lives here so the economy can be
 * audited and re-balanced without touching engine logic.
 *
 * Design rules enforced by these numbers (see AUDIT.md):
 *  - Generator cost grows 1.15x per unit while output is linear  -> income stagnates.
 *  - Generator upgrades cost 10x per level but multiply output 3x  -> upgrades stagnate.
 *  - Amplifiers cost 10x (aether) / 6x (flux) per level but give 2x -> stagnate.
 *  - Prestige requirements grow steeply (8x / 1000x) so resets are never swept,
 *    and prestige gains are derived from the threshold (not the overshoot) so
 *    the reset layers cannot hyperinflate.
 */

export const GEN_COST_MULT = 1.15;

export const GENERATORS = [
  { id: "spark",     name: "Spark Collector",  baseCost: 10,       aether: 0.5,     flux: 0,   desc: "A tiny spark of aether, harvested by hand." },
  { id: "coil",      name: "Flux Coil",        baseCost: 120,      aether: 4,       flux: 0,   desc: "Coils that hum with latent aether." },
  { id: "siphon",    name: "Aether Siphon",    baseCost: 1400,     aether: 32,      flux: 0,   desc: "Draws aether straight from the ambient field." },
  { id: "condenser", name: "Flux Condenser",   baseCost: 16000,    aether: 220,     flux: 0.5, desc: "Condenses stray flux into usable aether." },
  { id: "reactor",   name: "Aether Reactor",   baseCost: 190000,   aether: 1600,    flux: 3,   desc: "A contained reaction that never cools." },
  { id: "well",      name: "Singularity Well", baseCost: 2.4e6,    aether: 12000,   flux: 18,  desc: "Taps the pressure of a collapsed star." },
  { id: "tap",       name: "Void Tap",         baseCost: 3.2e7,    aether: 95000,   flux: 110, desc: "Opens a seam into the void and drinks." },
  { id: "engine",    name: "Eternity Engine",  baseCost: 4.5e8,    aether: 800000,  flux: 700, desc: "The last engine; it runs on forever." },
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
export const CONDENSE_FLUX_COST = 10;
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

// ---- Resonance (permanent secondary currency, Expansion content) ----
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
];
export const RES_COUNT = RESONATORS.length;
export const RES_COST_MULT = 1.15; // same stagnation profile as generators

// Harmony Upgrades: permanent multipliers, bought with Resonance.
// Cost grows 10x/level; every effect grows strictly slower (<=1.25x) so the
// currency always stagnates against its cost.
export const RES_UPGRADES = [
  { id: "aether",    name: "Aether Harmony",    baseCost: 100,   power: 1.15, desc: "All aether production x1.15 per level." },
  { id: "flux",      name: "Flux Harmony",      baseCost: 500,   power: 1.2,  desc: "All flux production x1.2 per level." },
  { id: "condense",  name: "Condense Harmony",  baseCost: 1000,  power: 1.15, desc: "Condense gain x1.15 per level." },
  { id: "resonator", name: "Resonator Harmony", baseCost: 100,   power: 1.25, desc: "Resonance production x1.25 per level." },
  { id: "stardust",  name: "Ascension Harmony", baseCost: 2000,  power: 1.2,  desc: "Stardust gain x1.2 per level." },
  { id: "cores",     name: "Singularity Harmony",baseCost: 5000, power: 1.2,  desc: "Cores gain x1.2 per level." },
];
export const RES_UPG_COST_MULT = 10;

// Transcendence (third, deepest reset layer).
// Requirements scale 1e8x per level and the gain is derived from the
// requirement threshold (not the overshoot), so this layer cannot hyperinflate
// or be swept. p*q = (1/4)*4 = 1 keeps per-reset multiplier growth matched to
// requirement growth, exactly like the lower layers, giving stable infinite
// scaling.
export const TRANSCEND_REQ_BASE = 1e60;
export const TRANSCEND_REQ_MULT = 1e8;
export const TRANSCEND_GAIN_EXP = 1 / 4;
export const TRANSCEND_MULT_EXP = 4;     // global aether mult = (1 + echoes)^4
export const TRANSCEND_MIN_CORES = 1;    // must have collapsed at least one Singularity

// Save. The storage key intentionally keeps its original name so existing
// players' saves are found; the payload's `v` field carries the version.
export const SAVE_KEY = "aetherbound.save.v1";
export const SAVE_VERSION = 2;
export const AUTOSAVE_SECONDS = 10;
