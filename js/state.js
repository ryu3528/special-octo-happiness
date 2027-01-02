/**
 * Persistence. Saves are validated field-by-field on load so a corrupted or
 * hand-edited localStorage entry can never inject NaN, negative counts or
 * absurd values into a running game.
 *
 * Versioning
 *  - v2 added Resonance (resonators, Harmony Upgrades, Echoes, Transcendence).
 *  - v3 adds lifetime Echoes (`echoTotal`, which drives the passive Echo
 *    multiplier), the Echo Attunement shop, permanent Conduits, Relays and the
 *    Convergence ladder (`axioms`, `conv`).
 *  - v4 adds the Horizon generator tier. Per-generator arrays (gens, upg,
 *    conduits) grow from 8 to 10 entries; `safeArr` pads them with zeros.
 *  - v5 adds `condenses`, the number of Condenses this run, which escalates the
 *    flux cost of each further Condense (see CONDENSE_COST_MULT).
 *  - v6 adds lifetime Axioms, Essence/Unbinding and the Aether Law shop.
 *  - v7 adds Novae/Realization (the sixth reset layer) and the permanent Vow
 *    shop. Existing players start the Nova ladder at zero, which is its correct
 *    initial value; Essence and everything else carry over untouched.
 *  - v8 adds Confluence/Aeons and the permanent Edict shop. The Confluence Relay
 *    is inserted immediately before Realization in the configured relay list;
 *    v7 payloads have thirteen relay entries, so the migration inserts a zero
 *    slot at that boundary instead of assigning an old Realization flag to the
 *    new relay.
 *  - v9 adds Apotheosis/Luminaries (the eighth reset layer) and the permanent
 *    Luminary Accord shop. The Apotheosis Relay is inserted immediately before
 *    Confluence; v8 payloads have one fewer relay entry, so the migration inserts
 *    a zero slot at that boundary without reassigning any existing relay flag.
 *  - v10 adds Zeniths (the ninth reset layer) and the permanent Zenith Decree
 *    shop. The Zenith Relay is inserted immediately before Apotheosis; v9 payloads
 *    have fifteen relay entries, so the migration uses that historical count
 *    instead of the current list length and preserves every old relay flag.
 *  - v11 adds Eternities (the tenth reset layer) and the permanent Eternity
 *    Doctrine shop. The Eternity Relay is inserted immediately before Zenith;
 *    v10 payloads have sixteen relay entries, so the migration again uses the
 *    historical source count and preserves every old relay flag. The two new
 *    generator tiers need no explicit padding: `safeArr` pads gens, upgrades and
 *    conduits to the configured lengths.
 *  - v12 adds Infinitudes (the eleventh reset layer) and the permanent
 *    Infinitude Tenet shop. The Infinitude Relay is inserted immediately before
 *    Eternity; v11 payloads have seventeen relay entries, so the migration uses
 *    that historical count and preserves every old relay flag. The two new
 *    generator tiers again need no explicit padding.
 *  - v13 adds Paragons (the twelfth reset layer) and the permanent Paragon
 *    Sigil shop. The Paragon Relay is inserted immediately before Infinitude,
 *    using the historical eighteen-entry layout.
 *  - v14 adds Apexes (the thirteenth reset layer) and the permanent Apex
 *    Seal shop. The Apex Relay is inserted immediately before Paragon,
 *    using the historical nineteen-entry layout. The two new generator
 *    tiers again need no explicit padding: `safeArr` pads them.
 *  - v15 adds Ultimates (the fourteenth reset layer) and the permanent
 *    Ultima Mandate shop. The Ultima Relay is inserted immediately before
 *    Apex, using the historical twenty-entry layout. The two new generator
 *    tiers again need no explicit padding: `safeArr` pads them.
 *  - v16 adds Pinnacles (the fifteenth reset layer) and the permanent Pinnacle
 *    Crest shop. The Pinnacle Relay is inserted immediately before Ultima,
 *    using the historical twenty-one-entry layout. The two new Resonator tiers
 *    need no explicit padding either: `safeArr` pads `resGens` to the
 *    configured length, so older saves start them at zero, which is correct.
 *  - v17 adds Summits (the sixteenth reset layer) and the permanent Summit
 *    Crown shop. The Summit Relay is inserted immediately before Pinnacle,
 *    using the historical twenty-two-entry layout. The two new generator
 *    tiers and two new Resonator tiers need no explicit padding: `safeArr`
 *    pads `gens`/`upg`/`conduits`/`resGens` to the configured lengths.
 *  - v18 adds Horizons (the seventeenth reset layer) and the permanent
 *    Horizon Mirror shop. The Horizon Relay is inserted immediately before
 *    Summit, using the historical twenty-three-entry layout. The two new
 *    generator tiers and two new Resonator tiers need no explicit padding:
 *    `safeArr` pads `gens`/`upg`/`conduits`/`resGens` to the configured
 *    lengths.
 *  - v19 adds Eschatons (the eighteenth reset layer) and the permanent
 *    Eschaton Verdict shop. The Eschaton Relay is inserted immediately before
 *    Horizon, using the historical twenty-four-entry layout. The two new
 *    generator tiers and two new Resonator tiers need no explicit padding:
 *    `safeArr` pads `gens`/`upg`/`conduits`/`resGens` to the configured
 *    lengths.
 *  - v20 adds Firmaments (the nineteenth reset layer), permanent Firmament
 *    Edicts, two generator/resonator tiers and a Firmament Relay. The new relay
 *    precedes Eschaton and is inserted before the last thirteen legacy flags.
 *  - v21 adds the Aetheric Lattice (`weaves`, permanent milestone power) and the
 *    persisted `unlocks` map that progressive disclosure reads. The Lattice
 *    Relay is spliced in after the Condense slot of the historical
 *    twenty-six-entry layout. Older saves therefore keep every relay flag at
 *    the index it had, and `weaves` starts at zero, which is its correct
 *    initial value.
 *  - v22 adds Lattice Keystones (`keystones`, a second Lattice rule that moves
 *    the deep-stack surcharge threshold). Older saves start at zero keystones.
 *    Keystone levels are only accepted when the Lattice has earned them.
 *  - v23 adds Lattice Cadence (`cadences`, a third Lattice rule that compresses
 *    the generator count-milestone spacing) and its persisted `cadenceCycle`
 *    purchase marker. Older saves start at zero cadence levels and marker;
 *    claimed levels are only accepted once the first Keystone is set.
 *  - v24 adds Lattice Anchor (`anchors`, a fourth Lattice rule that lowers
 *    the first generator count-milestone threshold) and its persisted
 *    `anchorCycle` purchase marker. Older saves start at zero anchor levels
 *    and marker; claimed levels are only accepted once the first Cadence
 *    level is set. Dead unlock keys are pruned by `safeUnlocks` on every load.
 *  - v25 adds Aetheric Tethers (`tethers`, a per-tier cross-coupling of
 *    predecessor count milestones into the tier above). Older saves start with
 *    zero tether levels; claimed levels are only accepted once two Anchors are
 *    set. Tether automation is shared with the Lattice Relay, so no relay slot
 *    or migration index changes.
 *  - v26 adds Aetheric Loom, Loomshards and their lifetime record, the Loom
 *    Edict tracks, and an appended Loom Relay. The v25 relay layout is mapped
 *    by identity before the new final slot is added.
 *  - v27 adds Aetheric Capacitance (per-tier `capacitors`).
 *  - v28 adds Aetheric Harmonics (`harmonics` levels and the Harmonics Relay,
 *    inserted at the head of the Resonance purchase group; v27 relay flags are
 *    remapped by identity so Loom stays final and Realization the final legacy
 *    slot).
 *  - v29 adds Aetheric Convection (`convection`, one permanent level track per
 *    generator tier) and the Convection Relay, inserted ahead of Realization in
 *    the Nova purchase group. The v28 layout is frozen by identity, so every
 *    historical relay flag keeps its meaning and the new slot starts off.
 *  - v30 adds Growing Breach (`breaches`, a permanent cross-tier field) and the
 *    Breach Relay, inserted immediately before Realization in the Nova purchase
 *    group. The v29 layout is frozen by identity, so every historical relay flag
 *    keeps its meaning and the new slot starts off.
 *  - v31 adds Aetheric Prisms (`prisms`, permanent per-link levels) and the
 *    single persisted `prismRoute`. The relay layout is unchanged; older saves
 *    start with no prism levels and the shallowest route selected.
 *  - v32 adds Aetheric Seeds (`seeds`, permanent starting generator units
 *    granted on every reset) and the Seeding Relay, inserted after the Lattice
 *    Relay in the Resonance purchase group. The frozen v31 relay layout is
 *    remapped by identity, so Loom stays final and Realization stays the final
 *    legacy slot. Older saves start with no seeds.
 *  - v33 adds Aetheric Tides (`tides`, permanent per-tier levels, and
 *    `tideCharge`, run-scoped basin charge) and the Tidal Relay, inserted after
 *    the Seeding Relay in the Resonance purchase group. The frozen v32 relay
 *    layout is remapped by identity, so Loom stays final and Realization stays
 *    the final legacy slot. Older saves start with empty basins.
 *  - v34 adds Aetheric Overdrive (`heat`, run-scoped per-tier purchase heat)
 *    and converts Tide basin charge from an absolute Decimal (`tideCharge`)
 *    to a scale-free fill fraction (`tideFill`, 0..1): a v33 basin's fraction
 *    is derived against its tier's capacity at load, so accumulated progress
 *    carries over exactly and thereafter survives shallow resets. No relay
 *    layout changes. Older saves start cold with empty basins.
 *  - v35 adds the Imprint Vault's permanent `vault` event counter and its
 *    once-per-reset `imprintReady` slot. Both default to zero; lifetime
 *    Imprints and their Aether multiplier are derived, never persisted.
 *  - v36 adds the Aetheric Vigil's run-scoped `watch` (clamped to the cap), its
 *    `vigilLit` 0/1 flag and the permanent `umbral` record. Older saves start
 *    bright with an empty record.
 *  - v37 adds the Aetheric Constellation's permanent `lenses` counter. The
 *    constellation itself is never stored: its stars are derived from live unit
 *    counts, so older saves simply build the pattern from whatever ladder they
 *    still hold. A payload without Confluence, an Aeon record or the disclosure
 *    flag has its Lens ladder cleared on load.
 *  - v38 adds the Aetheric Meridian's permanent `meridian` counter. The crown
 *    itself is never stored: the crowned tier is derived from live unit
 *    counts, so older saves simply crown whatever peak they still hold. A
 *    payload without Apotheosis, a Luminary record or the disclosure flag has
 *    its Meridian ladder cleared on load.
 *  - v39 adds the Aetheric Reservoir's permanent `reservoir` counter. The
 *    impounded depth itself is never stored: it is derived from the live Flux
 *    bank, so older saves simply impound whatever Flux they still hold. A
 *    payload without Transcendence, an Echo record or the disclosure flag has
 *    its Reservoir ladder cleared on load.
 *  - v40 retires the fixed-price `lenses`, `meridian` and `reservoir` ladders
 *    and folds their levels into the shared four-voice `synthesis` array.
 *  - v41 adds Aetheric Continuance's permanent `continuance` ward counter and
 *    `epochs` ledger at zero.
 *  - v42 adds the one-shot Ephemeris `continuanceFocus` instruction at zero;
 *    old saves resume in uniform broadcast and retain every ward and epoch.
 *  - v43 adds the Aetheric Palimpsest's permanent `palimpsest` inscription
 *    counter at zero; wards, epochs, focus and every other field carry over.
 *  - v44 adds the Aetheric Residue's permanent `residue` counter at zero;
 *    inscriptions, wards, epochs, focus and every other field carry over.
 *  - v45 adds the Aetheric Reliquary's permanent `reliquary` counter and the
 *    elected `relicTier` at zero/one; every other field carries over.
 *  - v46 adds the Aetheric Chronicle's permanent `chronicle` counter at zero;
 *    every other field carries over.
 *  - v47 adds the Aetheric Recurrence's permanent `recurrence` counter and the
 *    `turns` ledger at zero; every other field carries over.
 *  - v48 adds the Aetheric Liturgy's offered-production state.
 *  - v49 adds the Aetheric Spindle's permanent per-tier `spindles` threads.
 *  - v50 adds the Aetheric Weft's permanent adjacent-route `wefts` ladder.
 *
 * Older payloads are migrated forward one version at a time; every existing
 * field is carried over and only genuinely new fields start at zero, which is
 * their correct initial value. A v2 player's Echoes become their lifetime Echo
 * total, since nothing could spend Echoes before v3.
 */

import { Decimal, D } from "./decimal.js";
import * as C from "./config.js";
import { anchorsUnlocked, cadencesUnlocked, constellationUnlocked, continuanceUnlocked, createState, imprintsUnlocked, keystonesUnlocked, reliquaryEarned, syncUnlocks, tethersUnlocked, UNLOCK_IDS, capacitorLevels, tideCapacity } from "./engine.js";

function safeDec(v, fallback = D(0)) {
  try {
    const d = Decimal.from(v);
    if (!Number.isFinite(d.m)) return fallback;
    if (d.isNegative()) return fallback;
    return d;
  } catch {
    return fallback;
  }
}

function safeInt(v, max = 1e9) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.floor(n), max);
}

function safeArr(v, len, max = 1e9) {
  const a = Array.isArray(v) ? v : [];
  const out = new Array(len);
  for (let i = 0; i < len; i++) out[i] = safeInt(a[i], max);
  return out;
}

/** Sanitize a fill-fraction array (Tide basins), clamping each entry to 0..1. */
function safeFracArr(v, len) {
  const a = Array.isArray(v) ? v : [];
  const out = new Array(len);
  for (let i = 0; i < len; i++) {
    const n = Number(a[i]);
    out[i] = Number.isFinite(n) && n > 0 ? Math.min(1, n) : 0;
  }
  return out;
}

/** v1 -> v2: carry every existing field forward; new fields default to zero. */
function migrateV1(o) {
  return {
    ...o,
    v: 2,
    resonance: "0",
    echoes: "0",
    resGens: new Array(C.RES_COUNT).fill(0),
    resUpg: [],
    trans: 0,
  };
}

/** v4 -> v5: no condenses have been made in the current run yet. */
function migrateV4(o) {
  return { ...o, v: 5, condenses: 0 };
}

/** v5 -> v6: existing Axioms become their lifetime total; new tracks start empty. */
function migrateV5(o) {
  return {
    ...o,
    v: 6,
    axiomTotal: o.axiomTotal !== undefined ? o.axiomTotal : o.axioms,
    essence: "0",
    essenceTotal: "0",
    unbind: 0,
    laws: [],
  };
}

/** v6 -> v7: the Nova ladder and the Vow shop start empty; nothing else moves. */
function migrateV6(o) {
  return {
    ...o,
    v: 7,
    novae: "0",
    novaTotal: "0",
    realize: 0,
    vows: [],
  };
}

/**
 * v7 -> v8: add the Aeon fields and insert the new relay without changing the
 * meaning of existing relay flags. A real v7 save has thirteen relay entries
 * with Realization in the final slot and no Confluence. The insertion index is
 * derived from the *source* layout (splice before the last slot), not from the
 * current configured length, so the migration stays correct no matter how many
 * relays later expansions add. A payload already using the new layout is not
 * remapped a second time.
 */
const V7_RELAY_COUNT = 13;
function migrateV7(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V7_RELAY_COUNT) {
    relays.splice(relays.length - 1, 0, 0); // Confluence before Realization
  }
  return {
    ...o,
    v: 8,
    aeons: "0",
    aeonTotal: "0",
    confluence: 0,
    edicts: [],
    relays,
  };
}

/**
 * v8 -> v9: add the Luminary fields and insert the new relay without changing the
 * meaning of existing relay flags. A real v8 save has fourteen relay entries
 * with Confluence second-to-last and Realization last. The Apotheosis relay is
 * spliced before Confluence using the source layout, so the migration remains
 * correct regardless of later relay additions. A payload already using the new
 * layout is not remapped a second time.
 */
const V8_RELAY_COUNT = 14;
function migrateV8(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V8_RELAY_COUNT) {
    relays.splice(relays.length - 2, 0, 0); // Apotheosis before Confluence
  }
  return {
    ...o,
    v: 9,
    luminaries: "0",
    luminaryTotal: "0",
    apotheosis: 0,
    accords: [],
    relays,
  };
}

/**
 * v9 -> v10: add Zeniths and insert the deepest relay before the historical
 * Apotheosis slot. A v9 payload has fifteen entries in the order
 * ... Unbinding, Apotheosis, Confluence, Realization. The explicit source count
 * keeps this migration stable if future relay types are added later.
 */
const V9_RELAY_COUNT = 15;
function migrateV9(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V9_RELAY_COUNT) {
    relays.splice(relays.length - 3, 0, 0); // Zenith before Apotheosis
  }
  return {
    ...o,
    v: 10,
    zeniths: "0",
    zenithTotal: "0",
    zenith: 0,
    decrees: [],
    relays,
  };
}

/**
 * v10 -> v11: add Eternities and insert the deepest relay before the historical
 * Zenith slot. A v10 payload has sixteen entries in the order
 * ... Unbinding, Zenith, Apotheosis, Confluence, Realization. The explicit
 * source count keeps this migration stable if future relay types are added.
 */
const V10_RELAY_COUNT = 16;
function migrateV10(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V10_RELAY_COUNT) {
    relays.splice(relays.length - 4, 0, 0); // Eternity before Zenith
  }
  return {
    ...o,
    v: 11,
    eternities: "0",
    eternityTotal: "0",
    eternity: 0,
    doctrines: [],
    relays,
  };
}

/**
 * v11 -> v12: add Infinitudes and insert the deepest relay before the historical
 * Eternity slot. A v11 payload has seventeen entries in the order
 * ... Unbinding, Eternity, Zenith, Apotheosis, Confluence, Realization. The
 * explicit source count keeps this migration stable if future relay types are
 * added.
 */
const V11_RELAY_COUNT = 17;
function migrateV11(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V11_RELAY_COUNT) {
    relays.splice(relays.length - 5, 0, 0); // Infinitude before Eternity
  }
  return {
    ...o,
    v: 12,
    infinitudes: "0",
    infinitudeTotal: "0",
    infinitude: 0,
    tenets: [],
    relays,
  };
}

/**
 * v12 -> v13: add Paragons (the twelfth reset layer) and the permanent Paragon
 * Sigil shop. The Paragon Relay is inserted immediately before Infinitude; v12
 * payloads have eighteen relay entries, so the migration uses that historical
 * count and preserves every old relay flag.
 */
const V12_RELAY_COUNT = 18;
function migrateV12(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V12_RELAY_COUNT) {
    relays.splice(relays.length - 6, 0, 0); // Paragon before Infinitude
  }
  return {
    ...o,
    v: 13,
    paragons: "0",
    paragonTotal: "0",
    paragon: 0,
    sigils: [],
    relays,
  };
}

/**
 * v13 -> v14: add Apexes (the thirteenth reset layer) and the permanent Apex
 * Seal shop. The Apex Relay is inserted immediately before Paragon; v13
 * payloads have nineteen relay entries, so the migration uses that historical
 * count and preserves every old relay flag.
 */
const V13_RELAY_COUNT = 19;
function migrateV13(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V13_RELAY_COUNT) {
    relays.splice(relays.length - 7, 0, 0); // Apex before Paragon
  }
  return {
    ...o,
    v: 14,
    apexes: "0",
    apexTotal: "0",
    apex: 0,
    seals: [],
    relays,
  };
}

/**
 * v14 -> v15: add Ultimates (the fourteenth reset layer) and the permanent
 * Ultima Mandate shop. The Ultima Relay is inserted immediately before Apex;
 * v14 payloads have twenty relay entries, so the migration uses that historical
 * count and preserves every old relay flag.
 */
const V14_RELAY_COUNT = 20;
function migrateV14(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V14_RELAY_COUNT) {
    relays.splice(relays.length - 8, 0, 0); // Ultima before Apex
  }
  return {
    ...o,
    v: 15,
    ultimates: "0",
    ultimaTotal: "0",
    ultima: 0,
    mandates: [],
    relays,
  };
}

/**
 * v15 -> v16: add Pinnacles (the fifteenth reset layer) and the permanent
 * Pinnacle Crest shop. The Pinnacle Relay is inserted immediately before
 * Ultima; v15 payloads have twenty-one relay entries, so the migration uses
 * that historical count and preserves every old relay flag. The two new
 * Resonator tiers pad to zero through `safeArr`.
 */
const V15_RELAY_COUNT = 21;
/**
 * v16 -> v17: add Summits (the sixteenth reset layer) and the permanent Summit
 * Crown shop. The Summit Relay is inserted immediately before Pinnacle; v16
 * payloads have twenty-two relay entries, so the migration uses that
 * historical count and preserves every old relay flag. The two new generator
 * tiers and two new Resonator tiers pad to zero through `safeArr`.
 */
const V16_RELAY_COUNT = 22;
/**
 * v18 -> v19: add Eschatons (the eighteenth reset layer) and the permanent
 * Eschaton Verdict shop. The Eschaton Relay is inserted immediately before
 * Horizon; v18 payloads have twenty-four relay entries, so the migration uses
 * that historical count and preserves every old relay flag. The two new
 * generator tiers and two new Resonator tiers pad to zero through `safeArr`.
 */
const V18_RELAY_COUNT = 24;
function migrateV18(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V18_RELAY_COUNT) {
    relays.splice(relays.length - 12, 0, 0); // Eschaton before Horizon
  }
  return {
    ...o,
    v: 19,
    eschatons: "0",
    eschatonTotal: "0",
    eschaton: 0,
    verdicts: [],
    relays,
  };
}
/**
 * v17 -> v18: add Horizons (the seventeenth reset layer) and the permanent
 * Horizon Mirror shop. The Horizon Relay is inserted immediately before
 * Summit; v17 payloads have twenty-three relay entries, so the migration uses
 * that historical count and preserves every old relay flag. The two new
 * generator tiers and two new Resonator tiers pad to zero through `safeArr`.
 */
const V17_RELAY_COUNT = 23;
function migrateV17(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V17_RELAY_COUNT) {
    relays.splice(relays.length - 11, 0, 0); // Horizon before Summit
  }
  return {
    ...o,
    v: 18,
    horizons: "0",
    horizonTotal: "0",
    horizon: 0,
    mirrors: [],
    relays,
  };
}
function migrateV16(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V16_RELAY_COUNT) {
    relays.splice(relays.length - 10, 0, 0); // Summit before Pinnacle
  }
  return {
    ...o,
    v: 17,
    summits: "0",
    summitTotal: "0",
    summit: 0,
    crowns: [],
    relays,
  };
}
function migrateV15(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V15_RELAY_COUNT) {
    relays.splice(relays.length - 9, 0, 0); // Pinnacle before Ultima
  }
  return {
    ...o,
    v: 16,
    pinnacles: "0",
    pinnacleTotal: "0",
    pinnacle: 0,
    crests: [],
    relays,
  };
}

/** v3 -> v4: new generator tiers start at zero (padded by safeArr). */
function migrateV3(o) {
  return { ...o, v: 4 };
}

/** v2 -> v3: lifetime Echoes start at the player's current Echoes. */
function migrateV2(o) {
  return {
    ...o,
    v: 3,
    echoTotal: o.echoTotal !== undefined ? o.echoTotal : o.echoes,
    axioms: "0",
    conv: 0,
    conduits: [],
    attunements: [],
    relays: [],
  };
}

/** v19 -> v20: insert Firmament before the deep Eschaton Relay, not by current length. */
const V19_RELAY_COUNT = 25;
function migrateV19(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V19_RELAY_COUNT) relays.splice(relays.length - 13, 0, 0);
  return {
    ...o,
    v: 20,
    firmaments: "0",
    firmamentTotal: "0",
    firmament: 0,
    firmamentEdicts: [],
    relays,
  };
}

/**
 * v20 -> v21: add the Aetheric Lattice and the persisted unlock map. A real v20
 * payload has twenty-six relay entries; the Lattice Relay belongs to the
 * Resonance group, so it is spliced in after the Condense slot (index 8) using
 * the historical layout, never the current configured length. Every legacy flag
 * keeps its meaning, and `weaves`/`unlocks` start empty because nothing could
 * have woven or discovered anything before this version.
 */
const V20_RELAY_COUNT = 26;
// Freeze both historical layouts by identity. Deriving either one from the
// current C.RELAYS array would let a future insertion silently move old flags.
const V20_RELAY_IDS = [
  "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
  "ascend", "singularity", "transcend", "converge", "unbind", "firmament",
  "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex", "paragon",
  "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
];
const V21_RELAY_IDS = [
  ...V20_RELAY_IDS.slice(0, 7), "lattice", ...V20_RELAY_IDS.slice(7),
];
function migrateV20(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V20_RELAY_COUNT) {
    const byIdentity = new Map(V20_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = V21_RELAY_IDS.map((id) => (byIdentity.has(id) ? byIdentity.get(id) : 0));
  }
  return { ...o, v: 21, weaves: 0, unlocks: {}, relays };
}

/** v21 -> v22: add Lattice Keystones. Existing saves start with none. */
function migrateV21(o) {
  return { ...o, v: 22, keystones: 0 };
}

/** v22 -> v23: add Lattice Cadence. Existing saves start with none. */
function migrateV22(o) {
  return { ...o, v: 23, cadences: 0, cadenceCycle: 0 };
}

/** v23 -> v24: add Lattice Anchor. Existing saves start with none. */
function migrateV23(o) {
  return { ...o, v: 24, anchors: 0, anchorCycle: 0 };
}

/** v24 -> v25: add Aetheric Tethers. Existing saves start with none. */
function migrateV24(o) {
  return { ...o, v: 25, tethers: new Array(C.GEN_COUNT).fill(0) };
}

// The v25 layout is frozen by identity. Loom is a new final slot, so remap all
// legacy flags by ID rather than relying on the current configured length.
const V25_RELAY_IDS = [
  "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
  "lattice", "ascend", "singularity", "transcend", "converge", "unbind",
  "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex",
  "paragon", "infinitude", "eternity", "zenith", "apotheosis", "confluence",
  "realize",
];

/** v25 -> v26: add Loomshards, their shop, counter, and relay by identity. */
function migrateV25(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V25_RELAY_IDS.length) {
    const byIdentity = new Map(V25_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 26,
    loomshards: o.loomshards !== undefined ? o.loomshards : "0",
    loomshardTotal: o.loomshardTotal !== undefined ? o.loomshardTotal : "0",
    loom: o.loom !== undefined ? o.loom : 0,
    loomEdicts: o.loomEdicts !== undefined ? o.loomEdicts : [],
    relays,
  };
}

/** v26 -> v27: add the Aetheric Capacitance per-tier level track. */
function migrateV26(o) {
  return {
    ...o,
    v: 27,
    capacitors: Array.isArray(o.capacitors) && o.capacitors.length === C.GENERATORS.length
      ? o.capacitors.slice()
      : new Array(C.GENERATORS.length).fill(0),
  };
}

// The v27 relay layout is frozen by identity. The Harmonics Relay sits at the
// head of the Resonance purchase group, so v27 flags are remapped by ID into
// the current layout; Loom and Realization keep their final-slot positions.
const V27_RELAY_IDS = [
  "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
  "lattice", "ascend", "singularity", "transcend", "converge", "unbind",
  "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex",
  "paragon", "infinitude", "eternity", "zenith", "apotheosis", "confluence",
  "realize", "loom",
];

/**
 * v27 -> v28: add Aetheric Harmonics. The Harmonics Relay is inserted at the
 * head of the Resonance purchase group (Loom stays final, Realization stays
 * the final legacy slot), so v27 flags are remapped by identity.
 */
function migrateV27(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V27_RELAY_IDS.length) {
    const byIdentity = new Map(V27_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 28,
    harmonics: Array.isArray(o.harmonics) && o.harmonics.length === C.HARMONICS.length
      ? o.harmonics.slice()
      : new Array(C.HARMONICS.length).fill(0),
    relays,
  };
}

// The v28 relay layout is frozen by identity. The Convection Relay is inserted
// ahead of Realization, so v28 flags are remapped by ID into the current
// layout; Loom stays final and Realization stays the final legacy slot.
const V28_RELAY_IDS = [
  "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
  "condense", "lattice", "ascend", "singularity", "transcend", "converge",
  "unbind", "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima",
  "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
  "confluence", "realize", "loom",
];

/** v28 -> v29: add the Aetheric Convection per-tier track and its Relay. */
function migrateV28(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V28_RELAY_IDS.length) {
    const byIdentity = new Map(V28_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 29,
    convection: Array.isArray(o.convection) && o.convection.length === C.GEN_COUNT
      ? o.convection.slice()
      : new Array(C.GEN_COUNT).fill(0),
    relays,
  };
}

// The v29 relay layout is frozen by identity. The Breach Relay is inserted
// immediately before Realization, so v29 flags are remapped by ID into the
// current layout; Loom stays final and Realization stays the final legacy slot.
const V29_RELAY_IDS = [
  "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
  "condense", "lattice", "ascend", "singularity", "transcend", "converge",
  "unbind", "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima",
  "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
  "confluence", "convection", "realize", "loom",
];

/** v29 -> v30: add the permanent cross-tier Breach field and its Relay. */
function migrateV29(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V29_RELAY_IDS.length) {
    const byIdentity = new Map(V29_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 30,
    breaches: Array.isArray(o.breaches) && o.breaches.length === C.BREACH_COUNT
      ? o.breaches.slice()
      : new Array(C.BREACH_COUNT).fill(0),
    relays,
  };
}

/** v30 -> v31: add permanent prism levels and the single active route. */
function migrateV30(o) {
  return {
    ...o,
    v: 31,
    prisms: Array.isArray(o.prisms) && o.prisms.length === C.GEN_COUNT
      ? o.prisms.slice()
      : new Array(C.GEN_COUNT).fill(0),
    prismRoute: o.prismRoute !== undefined ? o.prismRoute : 1,
  };
}

// The v31 relay layout is frozen by identity. The Seeding Relay is inserted
// after the Lattice Relay, so v31 flags are remapped by ID into the current
// layout; Loom stays final and Realization stays the final legacy slot.
const V31_RELAY_IDS = [
  "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
  "condense", "lattice", "ascend", "singularity", "transcend", "converge",
  "unbind", "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima",
  "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
  "confluence", "convection", "breach", "realize", "loom",
];

/** The v32 relay layout is frozen by identity for the v32 -> v33 remap. */
const V32_RELAY_IDS = [
  "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
  "condense", "lattice", "seed", "ascend", "singularity", "transcend",
  "converge", "unbind", "firmament", "eschaton", "horizon", "summit",
  "pinnacle", "ultima", "apex", "paragon", "infinitude", "eternity",
  "zenith", "apotheosis", "confluence", "convection", "breach", "realize",
  "loom",
];

/** v31 -> v32: add permanent starting-breadth Seeds and the Seeding Relay. */
function migrateV31(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V31_RELAY_IDS.length) {
    const byIdentity = new Map(V31_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 32,
    seeds: Array.isArray(o.seeds) && o.seeds.length === C.GEN_COUNT
      ? o.seeds.slice()
      : new Array(C.GEN_COUNT).fill(0),
    relays,
  };
}

/** v32 -> v33: add timed Aetheric Tides and the Tidal Relay. */
function migrateV32(o) {
  let relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  if (relays.length === V32_RELAY_IDS.length) {
    const byIdentity = new Map(V32_RELAY_IDS.map((id, i) => [id, relays[i]]));
    relays = C.RELAYS.map((r) => (byIdentity.has(r.id) ? byIdentity.get(r.id) : 0));
  }
  return {
    ...o,
    v: 33,
    tides: Array.isArray(o.tides) && o.tides.length === C.GEN_COUNT
      ? o.tides.slice()
      : new Array(C.GEN_COUNT).fill(0),
    tideCharge: Array.isArray(o.tideCharge) && o.tideCharge.length === C.GEN_COUNT
      ? o.tideCharge.slice()
      : new Array(C.GEN_COUNT).fill(0),
    relays,
  };
}

/** v33 -> v34: add Overdrive heat; Tide fill fractions are derived on load. */
function migrateV33(o) {
  return {
    ...o,
    v: 34,
    heat: new Array(C.GEN_COUNT).fill(0),
  };
}

/** v34 -> v35: add the Imprint Vault counter and an unarmed reset slot. */
function migrateV34(o) {
  return {
    ...o,
    v: 35,
    vault: 0,
    imprintReady: 0,
  };
}

/** v36 -> v37: add the Aetheric Constellation's permanent Lens ladder. */
function migrateV36(o) {
  return {
    ...o,
    v: 37,
    lenses: 0,
  };
}

/** v37 -> v38: add the Aetheric Meridian's permanent level ladder. */
function migrateV37(o) {
  return {
    ...o,
    v: 38,
    meridian: 0,
  };
}

/** v38 -> v39: add the Aetheric Reservoir's permanent level ladder. */
function migrateV38(o) {
  return {
    ...o,
    v: 39,
    reservoir: 0,
  };
}

/**
 * v39 -> v40: retire the three fixed-price five-rung shape ladders (lenses,
 * meridian, reservoir) into the shared four-voice Aetheric Synthesis array.
 * Legacy levels map to Breadth, Crown and Depth; Watch starts at zero.
 */
function migrateV39(o) {
  const { lenses, meridian, reservoir, ...rest } = o;
  return {
    ...rest,
    v: 40,
    synthesis: [
      Number.isFinite(lenses) && lenses > 0 ? Math.floor(lenses) : 0,
      Number.isFinite(meridian) && meridian > 0 ? Math.floor(meridian) : 0,
      Number.isFinite(reservoir) && reservoir > 0 ? Math.floor(reservoir) : 0,
      0,
    ],
  };
}

/**
 * v40 -> v41: add the Aetheric Continuance ward level and permanent epoch
 * ledger. Neither changes relay ownership or any other field.
 */
function migrateV40(o) {
  return {
    ...o,
    v: 41,
    continuance: 0,
    epochs: 0,
  };
}

/**
 * v41 -> v42: add the one-shot Ephemeris focus instruction. Existing wards,
 * epochs, relays and every other field are preserved; no focus is armed by a
 * migration, so an old save always resumes in the legacy broadcast mode.
 */
function migrateV41(o) {
  return {
    ...o,
    v: 42,
    continuanceFocus: 0,
  };
}

/**
 * v42 -> v43: add the Palimpsest inscription counter. Existing wards, epochs,
 * relays and every other field are preserved; no inscription is granted by a
 * migration, so an old save resumes exactly as it was until it pays.
 */
function migrateV42(o) {
  return {
    ...o,
    v: 43,
    palimpsest: 0,
  };
}

/**
 * v43 -> v44: add the Residue charge counter. Existing inscriptions, wards,
 * epochs, relays and every other field are preserved; no residue level is
 * granted by a migration, so an old save resumes exactly as it was until it
 * pays.
 */
function migrateV43(o) {
  return {
    ...o,
    v: 44,
    residue: 0,
  };
}

/**
 * v44 -> v45: add the Reliquary counter and elected Relic tier. Existing
 * inscriptions, residue, wards, epochs, relays and every other field are
 * preserved; no level is granted by a migration.
 */
function migrateV44(o) {
  return {
    ...o,
    v: 45,
    reliquary: 0,
    relicTier: 1,
  };
}

/**
 * v45 -> v46: add the Chronicle counter. Existing reliquary levels, epochs,
 * wards, relays and every other field are preserved; no level is granted by
 * a migration.
 */
function migrateV45(o) {
  return {
    ...o,
    v: 46,
    chronicle: 0,
  };
}

/**
 * v46 -> v47: add the Recurrence counter and the permanent turn ledger.
 * Existing chronicle levels, epochs, wards, relays and every other field are
 * preserved; no stitch or turn is granted by a migration (turns accrue from
 * Convergences completed after the upgrade, exactly as epochs began at zero
 * in v41).
 */
function migrateV46(o) {
  return {
    ...o,
    v: 47,
    recurrence: 0,
    turns: 0,
  };
}

/**
 * v47 -> v48: add the Aetheric Liturgy (offered production). Existing fields
 * — Reliquary, Chronicle, Recurrence, the turn ledger, anchors, relays,
 * edicts, every deep counter — are preserved exactly. The new offering begins
 * empty: no levels, silent rate, zero tithe. A hand-edited save cannot claim
 * levels or a tithe without a real Zenith; the earned-crown guard in
 * `deserialize` drops any forged levels the same way as Reliquary/Chronicle/
 * Recurrence.
 */
function migrateV47(o) {
  return {
    ...o,
    v: 48,
    liturgy: 0,
    liturgyRate: 0,
    liturgyTithe: { m: 0, e: 0 },
  };
}

/**
 * v48 -> v49: add the Aetheric Spindle's per-tier thread levels. Existing
 * fields are preserved exactly. The array starts at zero on every tier, so a
 * pre-Spindle save begins with no threads; the Loom evidence guard in
 * `deserialize` clears any threads a hand-edited payload claims without one.
 */
function migrateV48(o) {
  return {
    ...o,
    v: 49,
    spindles: new Array(C.GEN_COUNT).fill(0),
  };
}

/**
 * v49 -> v50: add permanent cross-tier Weft routes. Existing Spindle threads,
 * Loomshards and every other field are preserved; old saves start with no
 * routes. A route is retained only when a real predecessor thread exists.
 */
function migrateV49(o) {
  return {
    ...o,
    v: 50,
    wefts: new Array(C.GEN_COUNT).fill(0),
  };
}

/** v35 -> v36: add the Aetheric Vigil's watch, lit flag and umbral record. */
function migrateV35(o) {
  return {
    ...o,
    v: 36,
    watch: 0,
    vigilLit: 0,
    umbral: 0,
  };
}

/**
 * Every save migration, keyed by the version it upgrades *from*. Each step
 * returns the next version, so a payload is walked forward until it reaches
 * C.SAVE_VERSION. A single table replaces hand-written version checks that
 * used to be repeated in both the loader and the test helper.
 */
const MIGRATIONS = Object.freeze({
  1: migrateV1, 2: migrateV2, 3: migrateV3, 4: migrateV4, 5: migrateV5,
  6: migrateV6, 7: migrateV7, 8: migrateV8, 9: migrateV9, 10: migrateV10,
  11: migrateV11, 12: migrateV12, 13: migrateV13, 14: migrateV14, 15: migrateV15,
  16: migrateV16, 17: migrateV17, 18: migrateV18, 19: migrateV19, 20: migrateV20,
  21: migrateV21, 22: migrateV22, 23: migrateV23, 24: migrateV24, 25: migrateV25,
  26: migrateV26,
  27: migrateV27,
  28: migrateV28,
  29: migrateV29,
  30: migrateV30,
  31: migrateV31,
  32: migrateV32,
  33: migrateV33,
  34: migrateV34,
  35: migrateV35,
  36: migrateV36,
  37: migrateV37,
  38: migrateV38,
  39: migrateV39,
  40: migrateV40,
  41: migrateV41,
  42: migrateV42,
  43: migrateV43,
  44: migrateV44, 45: migrateV45, 46: migrateV46, 47: migrateV47,
  48: migrateV48, 49: migrateV49,
});

/**
 * The migration that upgrades a payload at version `v`, or null. Only own
 * integer keys qualify: a hostile `"v": "constructor"` must not reach
 * Object.prototype, which would return the payload unchanged and never end.
 */
function migrationFor(v) {
  return Number.isInteger(v) && Object.hasOwn(MIGRATIONS, v) ? MIGRATIONS[v] : null;
}

/** Repair an unlock map: known ids only, booleans only, no orphan keys. */
function safeUnlocks(v, ids) {
  const out = {};
  const src = v && typeof v === "object" ? v : {};
  for (const id of ids) out[id] = src[id] ? 1 : 0;
  return out;
}

export function serialize(state) {
  return JSON.stringify({
    v: C.SAVE_VERSION,
    aether: state.aether.toJSON(),
    flux: state.flux.toJSON(),
    resonance: state.resonance.toJSON(),
    runAether: state.runAether.toJSON(),
    lifeAether: state.lifeAether.toJSON(),
    gens: state.gens.slice(),
    upg: state.upg.slice(),
    amp: state.amp,
    stardust: state.stardust.toJSON(),
    cores: state.cores.toJSON(),
    echoes: state.echoes.toJSON(),
    echoTotal: state.echoTotal.toJSON(),
    axioms: state.axioms.toJSON(),
    axiomTotal: state.axiomTotal.toJSON(),
    essence: state.essence.toJSON(),
    essenceTotal: state.essenceTotal.toJSON(),
    novae: state.novae.toJSON(),
    novaTotal: state.novaTotal.toJSON(),
    aeons: state.aeons.toJSON(),
    aeonTotal: state.aeonTotal.toJSON(),
    luminaries: state.luminaries.toJSON(),
    luminaryTotal: state.luminaryTotal.toJSON(),
    zeniths: state.zeniths.toJSON(),
    zenithTotal: state.zenithTotal.toJSON(),
    eternities: state.eternities.toJSON(),
    eternityTotal: state.eternityTotal.toJSON(),
    infinitudes: state.infinitudes.toJSON(),
    infinitudeTotal: state.infinitudeTotal.toJSON(),
    paragons: state.paragons.toJSON(),
    paragonTotal: state.paragonTotal.toJSON(),
    apexes: state.apexes.toJSON(),
    apexTotal: state.apexTotal.toJSON(),
    ultimates: state.ultimates.toJSON(),
    ultimaTotal: state.ultimaTotal.toJSON(),
    pinnacles: state.pinnacles.toJSON(),
    pinnacleTotal: state.pinnacleTotal.toJSON(),
    summits: state.summits.toJSON(),
    summitTotal: state.summitTotal.toJSON(),
    horizons: state.horizons.toJSON(),
    horizonTotal: state.horizonTotal.toJSON(),
    eschatons: state.eschatons.toJSON(),
    eschatonTotal: state.eschatonTotal.toJSON(),
    firmaments: state.firmaments.toJSON(),
    firmamentTotal: state.firmamentTotal.toJSON(),
    loomshards: state.loomshards.toJSON(),
    loomshardTotal: state.loomshardTotal.toJSON(),
    loom: state.loom,
    firmament: state.firmament,
    paragon: state.paragon,
    apex: state.apex,
    ultima: state.ultima,
    pinnacle: state.pinnacle,
    summit: state.summit,
    horizon: state.horizon,
    eschaton: state.eschaton,
    asc: state.asc,
    sing: state.sing,
    trans: state.trans,
    conv: state.conv,
    vault: state.vault,
    imprintReady: state.imprintReady,
    watch: state.watch,
    vigilLit: state.vigilLit,
    umbral: state.umbral,
    synthesis: Array.isArray(state.synthesis)
      ? state.synthesis.slice()
      : new Array(C.SYNTHESIS_VOICE_COUNT).fill(0),
    unbind: state.unbind,
    realize: state.realize,
    confluence: state.confluence,
    apotheosis: state.apotheosis,
    zenith: state.zenith,
    eternity: state.eternity,
    infinitude: state.infinitude,
    resGens: state.resGens.slice(),
    resUpg: state.resUpg.slice(),
    conduits: state.conduits.slice(),
    attunements: state.attunements.slice(),
    laws: state.laws.slice(),
    vows: state.vows.slice(),
    edicts: state.edicts.slice(),
    accords: state.accords.slice(),
    decrees: state.decrees.slice(),
    doctrines: state.doctrines.slice(),
    tenets: state.tenets.slice(),
    sigils: state.sigils.slice(),
    seals: state.seals.slice(),
    mandates: state.mandates.slice(),
    crests: state.crests.slice(),
    crowns: state.crowns.slice(),
    mirrors: state.mirrors.slice(),
    verdicts: state.verdicts.slice(),
    firmamentEdicts: state.firmamentEdicts.slice(),
    loomEdicts: state.loomEdicts.slice(),
    capacitors: state.capacitors.slice(),
    harmonics: state.harmonics.slice(),
    convection: Array.isArray(state.convection)
      ? state.convection.slice()
      : new Array(C.GEN_COUNT).fill(0),
    spindles: Array.isArray(state.spindles)
      ? state.spindles.slice()
      : new Array(C.GEN_COUNT).fill(0),
    wefts: Array.isArray(state.wefts)
      ? state.wefts.slice()
      : new Array(C.GEN_COUNT).fill(0),
    relays: state.relays.slice(),
    weaves: state.weaves,
    keystones: state.keystones,
    cadences: state.cadences,
    cadenceCycle: state.cadenceCycle,
    anchors: state.anchors,
    anchorCycle: state.anchorCycle,
    seeds: Array.isArray(state.seeds)
      ? state.seeds.slice()
      : new Array(C.GEN_COUNT).fill(0),
    tides: Array.isArray(state.tides)
      ? state.tides.slice()
      : new Array(C.GEN_COUNT).fill(0),
    tideFill: Array.isArray(state.tideFill) && state.tideFill.length === C.GEN_COUNT
      ? state.tideFill.map((n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(1, n) : 0))
      : new Array(C.GEN_COUNT).fill(0),
    heat: Array.isArray(state.heat)
      ? state.heat.slice()
      : new Array(C.GEN_COUNT).fill(0),
    tethers: Array.isArray(state.tethers)
      ? state.tethers.slice()
      : new Array(C.GEN_COUNT).fill(0),
    breaches: Array.isArray(state.breaches)
      ? state.breaches.slice()
      : new Array(C.BREACH_COUNT).fill(0),
    prisms: Array.isArray(state.prisms)
      ? state.prisms.slice()
      : new Array(C.GEN_COUNT).fill(0),
    prismRoute: state.prismRoute,
    continuance: state.continuance,
    epochs: state.epochs,
    continuanceFocus: state.continuanceFocus,
    palimpsest: state.palimpsest,
    residue: state.residue,
    reliquary: state.reliquary,
    relicTier: state.relicTier,
    chronicle: state.chronicle,
    recurrence: state.recurrence,
    turns: state.turns,
    liturgy: state.liturgy,
    liturgyRate: state.liturgyRate,
    liturgyTithe: state.liturgyTithe.toJSON(),
    unlocks: state.unlocks,
    condenses: state.condenses,
    surgeEnd: state.surgeEnd,
    surgeReadyAt: state.surgeReadyAt,
    runSeconds: state.runSeconds,
    last: state.last,
    started: state.started,
    clicks: state.clicks,
    playSeconds: state.playSeconds,
  });
}

/** Apply exactly one migration step to a payload (test hook); null when there is none. */
export function migrateForTest(o) {
  const step = migrationFor(o && o.v);
  return step ? step({ ...o }) : null;
}

/** Returns a validated state, or null when the payload is unusable. */
export function deserialize(raw) {
  let o;
  try {
    o = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object") return null;

  // Migrate older payloads forward one version at a time until they reach the
  // current format. Unknown or future versions fall through and are rejected.
  // Each step must strictly advance the version, so no table entry can loop.
  for (let step = migrationFor(o.v); step && o.v !== C.SAVE_VERSION; step = migrationFor(o.v)) {
    const next = step(o);
    if (!next || !(next.v > o.v)) return null;
    o = next;
  }
  if (o.v !== C.SAVE_VERSION) return null;

  const s = createState(Number.isFinite(o.last) ? o.last : Date.now());
  // Sanitize the persisted unlock map first: every earned-prerequisite check
  // below reads it as evidence that a deeper reset wiped the underlying counter
  // ( Convection, Prisms, Seeds ). Deferring this until after those checks made
  // those flags read as always false on load.
  s.unlocks = safeUnlocks(o.unlocks, UNLOCK_IDS);
  s.aether = safeDec(o.aether);
  s.flux = safeDec(o.flux);
  s.resonance = safeDec(o.resonance);
  s.runAether = safeDec(o.runAether);
  s.lifeAether = safeDec(o.lifeAether);
  s.stardust = safeDec(o.stardust);
  s.cores = safeDec(o.cores);
  s.echoes = safeDec(o.echoes);
  s.echoTotal = Decimal.max(s.echoes, safeDec(o.echoTotal));
  s.axioms = safeDec(o.axioms);
  s.axiomTotal = Decimal.max(s.axioms, safeDec(o.axiomTotal));
  s.essence = safeDec(o.essence);
  s.essenceTotal = Decimal.max(s.essence, safeDec(o.essenceTotal));
  s.novae = safeDec(o.novae);
  s.novaTotal = Decimal.max(s.novae, safeDec(o.novaTotal));
  s.aeons = safeDec(o.aeons);
  s.aeonTotal = Decimal.max(s.aeons, safeDec(o.aeonTotal));
  s.luminaries = safeDec(o.luminaries);
  s.luminaryTotal = Decimal.max(s.luminaries, safeDec(o.luminaryTotal));
  s.zeniths = safeDec(o.zeniths);
  s.zenithTotal = Decimal.max(s.zeniths, safeDec(o.zenithTotal));
  s.eternities = safeDec(o.eternities);
  s.eternityTotal = Decimal.max(s.eternities, safeDec(o.eternityTotal));
  s.infinitudes = safeDec(o.infinitudes);
  s.infinitudeTotal = Decimal.max(s.infinitudes, safeDec(o.infinitudeTotal));
  s.paragons = safeDec(o.paragons);
  s.paragonTotal = Decimal.max(s.paragons, safeDec(o.paragonTotal));
  s.apexes = safeDec(o.apexes);
  s.apexTotal = Decimal.max(s.apexes, safeDec(o.apexTotal));
  s.ultimates = safeDec(o.ultimates);
  s.ultimaTotal = Decimal.max(s.ultimates, safeDec(o.ultimaTotal));
  s.pinnacles = safeDec(o.pinnacles);
  s.pinnacleTotal = Decimal.max(s.pinnacles, safeDec(o.pinnacleTotal));
  s.summits = safeDec(o.summits);
  s.summitTotal = Decimal.max(s.summits, safeDec(o.summitTotal));
  s.horizons = safeDec(o.horizons);
  s.horizonTotal = Decimal.max(s.horizons, safeDec(o.horizonTotal));
  s.eschatons = safeDec(o.eschatons);
  s.eschatonTotal = Decimal.max(s.eschatons, safeDec(o.eschatonTotal));

  s.gens = safeArr(o.gens, C.GEN_COUNT, 1e12);
  s.upg = safeArr(o.upg, C.GEN_COUNT, 1e9);
  s.resGens = safeArr(o.resGens, C.RES_COUNT, 1e12);
  s.resUpg = safeArr(o.resUpg, C.RES_UPGRADES.length, 1e9);
  s.conduits = safeArr(o.conduits, C.GEN_COUNT, 1e12);
  s.attunements = safeArr(o.attunements, C.ATTUNEMENTS.length, 1e9);
  s.laws = safeArr(o.laws, C.AETHER_LAWS.length, 1e9);
  s.vows = safeArr(o.vows, C.VOWS.length, 1e9);
  s.edicts = safeArr(o.edicts, C.AEON_EDICTS.length, 1e9);
  s.accords = safeArr(o.accords, C.LUMINARY_ACCORDS.length, 1e9);
  s.decrees = safeArr(o.decrees, C.ZENITH_DECREES.length, 1e9);
  s.doctrines = safeArr(o.doctrines, C.ETERNITY_DOCTRINES.length, 1e9);
  s.tenets = safeArr(o.tenets, C.INFINITUDE_TENETS.length, 1e9);
  s.sigils = safeArr(o.sigils, C.PARAGON_SIGILS.length, 1e9);
  s.seals = safeArr(o.seals, C.APEX_SEALS.length, 1e9);
  s.mandates = safeArr(o.mandates, C.ULTIMA_MANDATES.length, 1e9);
  s.crests = safeArr(o.crests, C.PINNACLE_CRESTS.length, 1e9);
  s.crowns = safeArr(o.crowns, C.SUMMIT_CROWNS.length, 1e9);
  s.mirrors = safeArr(o.mirrors, C.HORIZON_MIRRORS.length, 1e9);
  s.verdicts = safeArr(o.verdicts, C.ESCHATON_VERDICTS.length, 1e9);
  s.relays = safeArr(o.relays, C.RELAYS.length, 1);
  s.condenses = safeInt(o.condenses, Number.MAX_SAFE_INTEGER);

  s.amp = safeInt(o.amp);
  s.asc = safeInt(o.asc);
  s.sing = safeInt(o.sing);
  s.trans = safeInt(o.trans);
  s.conv = safeInt(o.conv);
  s.vault = safeInt(o.vault, Number.MAX_SAFE_INTEGER);
  s.imprintReady = o.imprintReady === 1 ? 1 : 0;
  s.unbind = safeInt(o.unbind);
  s.realize = safeInt(o.realize);
  s.confluence = safeInt(o.confluence);
  s.apotheosis = safeInt(o.apotheosis);
  s.zenith = safeInt(o.zenith);
  s.eternity = safeInt(o.eternity);
  s.infinitude = safeInt(o.infinitude);
  s.paragon = safeInt(o.paragon);
  s.apex = safeInt(o.apex);
  s.ultima = safeInt(o.ultima);
  s.pinnacle = safeInt(o.pinnacle);
  s.summit = safeInt(o.summit);
  s.horizon = safeInt(o.horizon);
  s.eschaton = safeInt(o.eschaton);
  s.firmaments = safeDec(o.firmaments);
  s.firmamentTotal = Decimal.max(s.firmaments, safeDec(o.firmamentTotal));
  s.loomshards = safeDec(o.loomshards);
  s.loomshardTotal = Decimal.max(s.loomshards, safeDec(o.loomshardTotal));
  s.loom = safeInt(o.loom);
  s.firmament = safeInt(o.firmament);
  s.firmamentEdicts = safeArr(o.firmamentEdicts, C.FIRMAMENT_EDICTS.length);
  s.loomEdicts = safeArr(o.loomEdicts, C.LOOM_EDICTS.length);
  s.weaves = safeInt(o.weaves, C.LATTICE_MAX_WEAVES);
  // Capacitors are bounded by tier count; a payload claiming levels without the
  // Lattice weave prerequisite is tampered, so its levels are dropped.
  const capEarned = s.weaves >= C.CAPACITANCE_UNLOCK_WEAVES;
  s.capacitors = capEarned
    ? safeArr(o.capacitors, C.GEN_COUNT)
    : new Array(C.GEN_COUNT).fill(0);
  // Harmonics are earned by charging a Capacitor. A payload claiming Harmonic
  // levels without any Capacitor levels is tampered, so its levels are dropped.
  const harmEarned = capacitorLevels(s) >= C.HARMONICS_UNLOCK_CAPACITORS;
  s.harmonics = harmEarned
    ? safeArr(o.harmonics, C.HARMONICS.length)
    : new Array(C.HARMONICS.length).fill(0);
  // Convection is earned by the first Realization. The persisted unlock flag is
  // evidence (a deeper reset wipes the Realization counter but never the flag),
  // and so is any Nova record; without one of them the levels are tampered.
  const convEarned = !!s.unlocks.convection || s.realize > 0 ||
    s.novaTotal.gt(0) || s.novae.gt(0);
  s.convection = convEarned
    ? safeArr(o.convection, C.GEN_COUNT, C.CONVECTION_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  // Keystone levels are earned from the Lattice: a payload claiming them without
  // the weaves to justify them is tampered, so its levels are dropped.
  s.keystones = keystonesUnlocked(s) ? safeInt(o.keystones, C.KEYSTONE_MAX_LEVELS) : 0;
  // Cadence levels are earned by setting a Keystone: a payload claiming them
  // without one is tampered, so its levels are dropped.
  s.cadences = cadencesUnlocked(s) ? safeInt(o.cadences, C.CADENCE_MAX_LEVELS) : 0;
  // The purchase marker is bounded by the current Convergence counter. A deep
  // reset normally clears it; clamping also handles older or hand-edited v23
  // payloads without allowing a fabricated marker to lock purchases forever.
  s.cadenceCycle = cadencesUnlocked(s)
    ? Math.min(safeInt(o.cadenceCycle, Number.MAX_SAFE_INTEGER), s.conv)
    : 0;
  // Anchor levels are earned by setting Cadence: a payload claiming them
  // without a Cadence level is tampered, so its levels are dropped. The cycle
  // marker is bounded by the current Convergence counter, exactly like
  // Cadence's, so a fabricated marker cannot lock purchases forever.
  s.anchors = anchorsUnlocked(s) ? safeInt(o.anchors, C.ANCHOR_MAX_LEVELS) : 0;
  s.anchorCycle = anchorsUnlocked(s)
    ? Math.min(safeInt(o.anchorCycle, Number.MAX_SAFE_INTEGER), s.conv)
    : 0;
  // Seeds are permanent plantings earned by the first Convergence. A persisted
  // disclosure flag is evidence (a deeper reset wipes conv), but a hand-edited
  // save with neither conv nor a legitimate unlock cannot claim planted levels.
  const seedsEarned = s.conv >= C.SEEDS_UNLOCK_CONVERGENCE || !!s.unlocks.seeds;
  s.seeds = seedsEarned
    ? safeArr(o.seeds, C.GEN_COUNT, C.SEED_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  if (!seedsEarned) s.unlocks.seeds = 0;
  // Tides are permanent levels plus scale-free basin fill, earned by the
  // first Unbinding. A persisted disclosure flag is evidence (a deeper reset
  // wipes the Unbinding counter); fill is clamped to 0..1 and cleared
  // entirely on a save that has not earned the layer. A v33 payload's
  // absolute `tideCharge` is converted against each tier's current capacity,
  // so its accumulated fraction carries over exactly.
  const tidesEarned = s.unbind >= C.TIDES_UNLOCK_UNBIND ||
    !!s.unlocks.tides || s.essenceTotal.gt(0) || s.essence.gt(0);
  s.tides = tidesEarned
    ? safeArr(o.tides, C.GEN_COUNT, C.TIDE_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  if (!tidesEarned) {
    s.tideFill = new Array(C.GEN_COUNT).fill(0);
  } else if (Array.isArray(o.tideFill)) {
    s.tideFill = safeFracArr(o.tideFill, C.GEN_COUNT);
  } else {
    const legacy = Array.isArray(o.tideCharge) ? o.tideCharge : [];
    s.tideFill = Array.from({ length: C.GEN_COUNT }, (_, i) => {
      const cap = tideCapacity(s, i);
      if (cap.isZero()) return 0;
      const frac = safeDec(legacy[i]).div(cap).toNumber();
      return Number.isFinite(frac) && frac > 0 ? Math.min(1, frac) : 0;
    });
  }
  if (!tidesEarned) s.unlocks.tides = 0;
  // Overdrive heat is run-scoped, earned at the first Transcendence. A save
  // that has not earned it cannot claim banked heat; earned heat is clamped
  // to the cap and quarantined if non-finite or negative.
  const heatEarned = s.trans >= C.OVERDRIVE_UNLOCK_TRANSCEND ||
    !!s.unlocks.overdrive || s.echoTotal.gt(0) || s.echoes.gt(0);
  s.heat = heatEarned
    ? safeArr(o.heat, C.GEN_COUNT, C.HEAT_MAX)
    : new Array(C.GEN_COUNT).fill(0);
  if (!heatEarned) s.unlocks.overdrive = 0;
  // The Aetheric Vigil is earned by the first Realization. A persisted
  // disclosure flag is evidence (a deeper reset wipes the Realization counter
  // but never the flag), and so is any Nova record; without either, the watch,
  // the lit flag and the permanent umbral record are tampered claims and are
  // cleared. An earned watch is clamped to the cap, the lit flag accepts only
  // 0/1 and cannot outlive the layer, and the umbral record stays a finite
  // non-negative counter.
  const vigilEarned = s.realize >= C.VIGIL_UNLOCK_REALIZE || !!s.unlocks.vigil ||
    s.novaTotal.gt(0) || s.novae.gt(0);
  const watchClaim = Number(o.watch);
  s.watch = vigilEarned && Number.isFinite(watchClaim) && watchClaim > 0
    ? Math.min(C.VIGIL_WATCH_CAP, watchClaim)
    : 0;
  s.vigilLit = vigilEarned ? (o.vigilLit === 1 ? 1 : 0) : 0;
  s.umbral = vigilEarned ? safeInt(o.umbral, Number.MAX_SAFE_INTEGER) : 0;
  if (!vigilEarned) {
    s.unlocks.vigil = 0;
    s.watch = 0;
    s.vigilLit = 0;
    s.umbral = 0;
  }
  // The Constellation is earned by the first Confluence. Nothing about the
  // pattern is persisted (stars are derived from live unit counts, and the old
  // Lens ladder now lives in `synthesis`), so the persisted disclosure flag is
  // the evidence that a deeper reset did not re-lock the readout.
  const constellationEarned = s.confluence >= C.CONSTELLATION_UNLOCK_CONFLUENCE ||
    s.aeonTotal.gt(0) || s.aeons.gt(0) || !!(s.unlocks && s.unlocks.constellation);
  if (!constellationEarned) s.unlocks.constellation = 0;
  // The Meridian's crown is derived from live unit counts and its old level
  // ladder lives in `synthesis`, so only its disclosure flag survives. A
  // persisted flag or any Luminary record is evidence after a deeper reset,
  // which wipes both the Apotheosis counter and the Luminary records.
  const meridianEarned = s.apotheosis >= C.MERIDIAN_UNLOCK_APOTHEOSIS ||
    s.luminaryTotal.gt(0) || s.luminaries.gt(0) || !!(s.unlocks && s.unlocks.meridian);
  if (!meridianEarned) s.unlocks.meridian = 0;
  // The Reservoir's depth is derived from the live Flux bank and never stored;
  // its disclosure flag is earned at the first Transcendence.
  const reservoirEarned = s.trans >= C.RESERVOIR_UNLOCK_TRANSCEND ||
    s.echoTotal.gt(0) || s.echoes.gt(0) || !!(s.unlocks && s.unlocks.reservoir);
  if (!reservoirEarned) s.unlocks.reservoir = 0;
  // Aetheric Synthesis replaces the retired Lens/Meridian/Reservoir ladders.
  // Its four voice levels are earned by the first Transcendence, clamped to the
  // total charge cap, and dropped on a payload with no independent evidence.
  const synthesisEarned = s.trans >= C.SYNTHESIS_UNLOCK_TRANSCEND ||
    s.echoTotal.gt(0) || s.echoes.gt(0) || !!(s.unlocks && s.unlocks.synthesis);
  s.synthesis = synthesisEarned
    ? safeArr(o.synthesis, C.SYNTHESIS_VOICE_COUNT, C.SYNTHESIS_VOICE_MAX_LEVELS)
    : new Array(C.SYNTHESIS_VOICE_COUNT).fill(0);
  if (s.synthesis.reduce((a, b) => a + b, 0) > C.SYNTHESIS_MAX_CHARGES) {
    let left = C.SYNTHESIS_MAX_CHARGES;
    s.synthesis = s.synthesis.map((n) => {
      const take = Math.min(n, left);
      left -= take;
      return take;
    });
  }
  if (!synthesisEarned) s.unlocks.synthesis = 0;
  // Aetheric Continuance is earned by the first Convergence. Deeper resets wipe
  // the Convergence counter and sometimes the Axiom records, so the persisted
  // disclosure flag is accepted as evidence too; a payload with none of those
  // cannot claim ward levels or a banked epoch ledger.
  const continuanceEarned = continuanceUnlocked(s);
  s.continuance = continuanceEarned
    ? Math.min(C.CONTINUANCE_MAX_LEVELS, safeInt(o.continuance, Number.MAX_SAFE_INTEGER))
    : 0;
  s.epochs = continuanceEarned
    ? safeInt(o.epochs, C.CONTINUANCE_EPOCH_MAX)
    : 0;
  if (!continuanceEarned) s.unlocks.continuance = 0;
  // Ephemeris is a one-shot instruction, not a permanent upgrade. A migrated
  // or hand-edited payload can carry a bounded tier number only when an
  // installed ward independently proves the prerequisite; a lone disclosure
  // flag cannot mint focus. The final syncUnlocks call restores the flag for
  // legitimate wards without trusting a forged one.
  const ephemerisEarned = s.continuance >= C.EPHEMERIS_UNLOCK_WARD;
  s.continuanceFocus = ephemerisEarned
    ? Math.min(C.GEN_COUNT, safeInt(o.continuanceFocus, Number.MAX_SAFE_INTEGER))
    : 0;
  if (!ephemerisEarned) s.unlocks.ephemeris = 0;
  // The Palimpsest inscription is permanent like the ward it hangs from: two
  // installed ward levels are direct evidence, and ward levels survive every
  // reset, so a legitimate inscription is retained after deeper resets wipe
  // cycle evidence. A lone disclosure flag or a one-ward claim cannot mint
  // levels; the final syncUnlocks restores the flag for earned inscriptions.
  const palimpsestEarned = s.continuance >= C.PALIMPSEPT_UNLOCK_WARD;
  s.palimpsest = palimpsestEarned
    ? Math.min(C.PALIMPSEPT_MAX_LEVELS, safeInt(o.palimpsest, Number.MAX_SAFE_INTEGER))
    : 0;
  if (!palimpsestEarned) s.unlocks.palimpsest = 0;
  // Residue hangs from the Palimpsest inscription the same way: two installed
  // inscription levels are direct evidence and survive every reset, so a
  // legitimate residue counter is retained after deeper resets wipe cycle
  // evidence. A lone disclosure flag or a one-inscription claim cannot mint
  // levels; the final syncUnlocks restores the flag for earned residue.
  const residueEarned = s.palimpsest >= C.RESIDUE_UNLOCK_PALIMPSEPT;
  s.residue = residueEarned
    ? Math.min(C.RESIDUE_MAX_LEVELS, safeInt(o.residue, Number.MAX_SAFE_INTEGER))
    : 0;
  if (!residueEarned) s.unlocks.residue = 0;
  // Reliquary levels hang from an earned deep crown: the Zenith counter and
  // the lifetime deep totals survive every reset, so they are direct evidence
  // after any reset. A lone disclosure flag cannot mint levels or a tier;
  // claims without a crown are dropped and the tier choice returns to one.
  const reliquaryEarnedNow = reliquaryEarned(s);
  s.reliquary = reliquaryEarnedNow
    ? Math.min(C.RELIQUARY_MAX_LEVELS, safeInt(o.reliquary, Number.MAX_SAFE_INTEGER))
    : 0;
  const relicChoice = safeInt(o.relicTier, Number.MAX_SAFE_INTEGER);
  s.relicTier = reliquaryEarnedNow && relicChoice >= 1 && relicChoice <= C.GEN_COUNT
    ? relicChoice
    : 1;
  if (!reliquaryEarnedNow) s.unlocks.reliquary = 0;
  // Chronicle levels hang from the same earned deep crown as the Reliquary:
  // the relic evidence above is direct proof, while a lone disclosure flag
  // cannot mint levels. Claims without a crown are dropped.
  s.chronicle = reliquaryEarnedNow
    ? Math.min(C.CHRONICLE_MAX_LEVELS, safeInt(o.chronicle, Number.MAX_SAFE_INTEGER))
    : 0;
  if (!reliquaryEarnedNow) s.unlocks.chronicle = 0;
  // Recurrence stitches hang from the same earned deep crown. The turn ledger
  // itself is retained with the Continuance evidence above (`continuanceEarned`)
  // so a pre-Zenith player keeps turns already counted, and after any crown a
  // deeper reset cannot strand the ledger; prestige additionally requires both
  // the crown and the Continuance disclosure, so forged turns alone testify
  // nothing. Claims without either evidence are dropped.
  s.recurrence = reliquaryEarnedNow
    ? Math.min(C.RECURRENCE_MAX_LEVELS, safeInt(o.recurrence, Number.MAX_SAFE_INTEGER))
    : 0;
  if (!reliquaryEarnedNow) s.unlocks.recurrence = 0;
  s.turns = reliquaryEarnedNow || continuanceEarned
    ? safeInt(o.turns, C.RECURRENCE_TURNS_MAX)
    : 0;
  // The Liturgy hangs from the same earned deep crown as the testimony triad:
  // a hand-edited payload cannot claim levels, an offering rate or a tithe
  // without a real Zenith. The rate is clamped to the bounded table and a
  // forged tithe is dropped to zero; prestige reads the tithe through the
  // engine, so a negative or non-finite ledger cannot bootstrap the payout.
  if (reliquaryEarnedNow) {
    s.liturgy = Math.min(C.LITURGY_MAX_LEVELS, safeInt(o.liturgy, Number.MAX_SAFE_INTEGER));
    const requested = safeInt(o.liturgyRate, Number.MAX_SAFE_INTEGER);
    s.liturgyRate = (Number.isInteger(requested) && requested >= 0 && requested < C.LITURGY_RATES.length)
      ? requested : C.LITURGY_DEFAULT_RATE;
    const rawTithe = safeDec(o.liturgyTithe, D(0));
    s.liturgyTithe = (!rawTithe.isNegative() && Number.isFinite(rawTithe.m)) ? rawTithe : D(0);
    if (rawTithe.gt(0)) s.unlocks.liturgy = 1;
  } else {
    s.liturgy = 0;
    s.liturgyRate = C.LITURGY_DEFAULT_RATE;
    s.liturgyTithe = D(0);
    s.unlocks.liturgy = 0;
  }
  // Tether levels are earned by setting two Anchors. As with Anchor itself,
  // Anchor levels are permanent through resets, so the current prerequisite is
  // sufficient evidence after a normal reset. A persisted disclosure flag must
  // not be treated as proof of ownership in a hand-edited save: claims without
  // the Anchor prerequisite are dropped. Index 0 links nothing and is always
  // zero, and every level is clamped to the bounded ladder.
  s.tethers = tethersUnlocked(s)
    ? safeArr(o.tethers, C.GEN_COUNT, C.TETHER_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  s.tethers[0] = 0;
  // Breaches are earned by the same two Anchors as Tethers: Anchor levels are
  // permanent, so the current prerequisite is sufficient after any reset, and a
  // hand-edited save cannot claim Breach levels without it.
  s.breaches = tethersUnlocked(s)
    ? safeArr(o.breaches, C.BREACH_COUNT, C.BREACH_MAX_LEVELS)
    : new Array(C.BREACH_COUNT).fill(0);
  // Prisms are permanent route levels, but their disclosure flag is evidence
  // just like Convection's: a deeper reset may wipe Novae while the player must
  // keep the earned panel. Without any such evidence, drop fabricated levels
  // and restore the shallowest route. Index zero is never a usable link.
  const prismEarned = !!s.unlocks.prisms || s.realize > 0 ||
    s.novaTotal.gt(0) || s.novae.gt(0);
  s.prisms = prismEarned
    ? safeArr(o.prisms, C.GEN_COUNT, C.PRISM_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  s.prisms[0] = 0;
  const requestedRoute = safeInt(o.prismRoute, Number.MAX_SAFE_INTEGER);
  s.prismRoute = prismEarned
    ? Math.min(Math.max(1, requestedRoute), C.GEN_COUNT - 1)
    : 1;
  if (!prismEarned) s.unlocks.prisms = 0;
  // Loom is a reset/shop/relay layer, not just a disclosure label. A hand-edited
  // payload cannot earn it by writing flags or a counter; a real first reset
  // always leaves a positive lifetime Loomshard total.
  const loomEarned = s.loomshardTotal.gt(0) || s.loomshards.gt(0);
  if (!loomEarned) {
    s.loom = 0;
    s.loomEdicts.fill(0);
    s.unlocks.loomshards = 0;
    s.unlocks.loomEdicts = 0;
    s.relays[C.RELAYS.findIndex((r) => r.id === "loom")] = 0;
  }
  // The Spindle is the post-Loom shard sink and spends only Loomshards, so it
  // hangs from the same positive lifetime Loomshard evidence as Loom itself: a
  // hand-edited payload cannot claim threads or the unlock flag without a real
  // first Loom. Threads are clamped to the ladder length and the level cap.
  s.spindles = loomEarned
    ? safeArr(o.spindles, C.GEN_COUNT, C.SPINDLE_MAX_LEVELS)
    : new Array(C.GEN_COUNT).fill(0);
  if (!loomEarned) s.unlocks.spindle = 0;
  // Weft routes are permanent, but their source thread is the independent
  // evidence. A hand-edited payload cannot mint the disclosure from a lone
  // flag without real Spindle evidence; each route also needs its own predecessor.
  const weftEarned = s.spindles.some((n) => n > 0);
  const weftCandidates = safeArr(o.wefts, C.GEN_COUNT, C.WEFT_MAX_LEVELS);
  s.wefts = weftCandidates.map((level, i) =>
    i > 0 && s.spindles[i - 1] > 0 ? level : 0);
  if (!weftEarned) s.unlocks.weft = 0;
  // Harmonics are earned by a Capacitor level, independently of Loom: a payload
  // with no Capacitor levels cannot own the Harmonics Relay.
  if (!harmEarned) s.relays[C.RELAYS.findIndex((r) => r.id === "harmonic")] = 0;
  // The Convection Relay is bought with a Nova, so a payload with no Nova record
  // and no Convection unlock cannot own it.
  if (!convEarned) s.relays[C.RELAYS.findIndex((r) => r.id === "convection")] = 0;
  // The Breach Relay is bought with Essence, so a payload with no Essence record
  // and no earned Tether prerequisite cannot own it.
  if (!tethersUnlocked(s)) s.relays[C.RELAYS.findIndex((r) => r.id === "breach")] = 0;
  // The Seeding Relay is bought with Resonance, but a payload with no Convergence
  // record and no earned Seed disclosure cannot own it.
  if (!seedsEarned) s.relays[C.RELAYS.findIndex((r) => r.id === "seed")] = 0;
  // The Tidal Relay is bought with Resonance, but a payload with no Unbinding
  // record and no earned Tide disclosure cannot own it.
  if (!tidesEarned) s.relays[C.RELAYS.findIndex((r) => r.id === "tide")] = 0;
  // The Vault has no separate currency to forge: its counter is the complete
  // lifetime ledger. The persistent Axioms/Convergence record or a deeper-reset
  // counter in older saves is independent evidence of discovery, including after
  // Unbinding clears the cycle counters. A save with none of that evidence cannot claim an
  // armed slot or a positive Vault ledger; earned saves retain only a 0/1 slot.
  if (!imprintsUnlocked(s)) {
    s.vault = 0;
    s.imprintReady = 0;
    s.unlocks.imprints = 0;
  } else {
    s.imprintReady = s.imprintReady === 1 ? 1 : 0;
  }
  s.surgeEnd = safeInt(o.surgeEnd, Number.MAX_SAFE_INTEGER);
  s.runSeconds = safeInt(o.runSeconds, Number.MAX_SAFE_INTEGER);
  s.surgeReadyAt = safeInt(o.surgeReadyAt, Number.MAX_SAFE_INTEGER);
  s.started = safeInt(o.started, Number.MAX_SAFE_INTEGER) || s.started;
  s.clicks = safeInt(o.clicks, Number.MAX_SAFE_INTEGER);
  s.playSeconds = safeInt(o.playSeconds, Number.MAX_SAFE_INTEGER);
  s.last = safeInt(o.last, Number.MAX_SAFE_INTEGER) || s.last;

  // A run can never hold more aether than it has ever earned, and the current
  // spendable balance is a subset of that same lifetime total. Enforcing both
  // relationships prevents a hand-edited save from bypassing a reset gate with
  // aether that was never generated in the run.
  if (s.lifeAether.isZero()) {
    s.aether = D(0);
    s.runAether = D(0);
  } else {
    if (s.runAether.gt(s.lifeAether)) s.runAether = s.lifeAether;
    if (s.aether.gt(s.lifeAether)) s.aether = s.lifeAether;
  }
  // Unlocks are earned, never trusted: a migrated save infers every flag its
  // own progress already justifies, so a v20 payload does not have to replay
  // the early game to see the shops it has clearly earned.
  syncUnlocks(s);
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(C.SAVE_KEY);
    if (!raw) return null;
    return deserialize(raw);
  } catch {
    return null;
  }
}

export function save(state) {
  try {
    localStorage.setItem(C.SAVE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function wipe() {
  try {
    localStorage.removeItem(C.SAVE_KEY);
  } catch {
    /* ignore */
  }
}
