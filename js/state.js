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
 *
 * Older payloads are migrated forward one version at a time; every existing
 * field is carried over and only genuinely new fields start at zero, which is
 * their correct initial value. A v2 player's Echoes become their lifetime Echo
 * total, since nothing could spend Echoes before v3.
 */

import { Decimal, D } from "./decimal.js";
import * as C from "./config.js";
import { createState } from "./engine.js";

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
 * meaning of existing relay flags. Real v7 saves have one fewer relay entry
 * (the old Realization was last). A payload already using the new layout is not
 * remapped a second time; this also keeps test/hand-edited forward payloads
 * safe.
 */
function migrateV7(o) {
  const relays = Array.isArray(o.relays) ? o.relays.slice() : [];
  const confluenceSlot = C.RELAYS.findIndex((relay) => relay.id === "confluence");
  const legacyRelayCount = C.RELAYS.length - 1;
  if (confluenceSlot >= 0 && relays.length === legacyRelayCount) {
    relays.splice(confluenceSlot, 0, 0);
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
    asc: state.asc,
    sing: state.sing,
    trans: state.trans,
    conv: state.conv,
    unbind: state.unbind,
    realize: state.realize,
    confluence: state.confluence,
    resGens: state.resGens.slice(),
    resUpg: state.resUpg.slice(),
    conduits: state.conduits.slice(),
    attunements: state.attunements.slice(),
    laws: state.laws.slice(),
    vows: state.vows.slice(),
    edicts: state.edicts.slice(),
    relays: state.relays.slice(),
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

/** Returns a validated state, or null when the payload is unusable. */
export function deserialize(raw) {
  let o;
  try {
    o = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object") return null;

  // Migrate older payloads forward one version at a time.
  if (o.v === 1) o = migrateV1(o);
  if (o.v === 2) o = migrateV2(o);
  if (o.v === 3) o = migrateV3(o);
  if (o.v === 4) o = migrateV4(o);
  if (o.v === 5) o = migrateV5(o);
  if (o.v === 6) o = migrateV6(o);
  if (o.v === 7) o = migrateV7(o);
  if (o.v !== C.SAVE_VERSION) return null;

  const s = createState(Number.isFinite(o.last) ? o.last : Date.now());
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

  s.gens = safeArr(o.gens, C.GEN_COUNT, 1e12);
  s.upg = safeArr(o.upg, C.GEN_COUNT, 1e9);
  s.resGens = safeArr(o.resGens, C.RES_COUNT, 1e12);
  s.resUpg = safeArr(o.resUpg, C.RES_UPGRADES.length, 1e9);
  s.conduits = safeArr(o.conduits, C.GEN_COUNT, 1e12);
  s.attunements = safeArr(o.attunements, C.ATTUNEMENTS.length, 1e9);
  s.laws = safeArr(o.laws, C.AETHER_LAWS.length, 1e9);
  s.vows = safeArr(o.vows, C.VOWS.length, 1e9);
  s.edicts = safeArr(o.edicts, C.AEON_EDICTS.length, 1e9);
  s.relays = safeArr(o.relays, C.RELAYS.length, 1);
  s.condenses = safeInt(o.condenses, Number.MAX_SAFE_INTEGER);

  s.amp = safeInt(o.amp);
  s.asc = safeInt(o.asc);
  s.sing = safeInt(o.sing);
  s.trans = safeInt(o.trans);
  s.conv = safeInt(o.conv);
  s.unbind = safeInt(o.unbind);
  s.realize = safeInt(o.realize);
  s.confluence = safeInt(o.confluence);
  s.surgeEnd = safeInt(o.surgeEnd, Number.MAX_SAFE_INTEGER);
  s.runSeconds = safeInt(o.runSeconds, Number.MAX_SAFE_INTEGER);
  s.surgeReadyAt = safeInt(o.surgeReadyAt, Number.MAX_SAFE_INTEGER);
  s.started = safeInt(o.started, Number.MAX_SAFE_INTEGER) || s.started;
  s.clicks = safeInt(o.clicks, Number.MAX_SAFE_INTEGER);
  s.playSeconds = safeInt(o.playSeconds, Number.MAX_SAFE_INTEGER);
  s.last = safeInt(o.last, Number.MAX_SAFE_INTEGER) || s.last;

  // A run can never hold more aether than it has ever earned.
  if (s.runAether.gt(s.lifeAether)) s.runAether = s.lifeAether;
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
