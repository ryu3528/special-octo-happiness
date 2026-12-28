/**
 * Persistence. Saves are validated field-by-field on load so a corrupted or
 * hand-edited localStorage entry can never inject NaN, negative counts or
 * absurd values into a running game.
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

export function serialize(state) {
  return JSON.stringify({
    v: C.SAVE_VERSION,
    aether: state.aether.toJSON(),
    flux: state.flux.toJSON(),
    runAether: state.runAether.toJSON(),
    lifeAether: state.lifeAether.toJSON(),
    gens: state.gens.slice(),
    upg: state.upg.slice(),
    amp: state.amp,
    stardust: state.stardust.toJSON(),
    cores: state.cores.toJSON(),
    asc: state.asc,
    sing: state.sing,
    surgeEnd: state.surgeEnd,
    surgeReadyAt: state.surgeReadyAt,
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
  if (o.v !== C.SAVE_VERSION) return null;

  const s = createState(Number.isFinite(o.last) ? o.last : Date.now());
  s.aether = safeDec(o.aether);
  s.flux = safeDec(o.flux);
  s.runAether = safeDec(o.runAether);
  s.lifeAether = safeDec(o.lifeAether);
  s.stardust = safeDec(o.stardust);
  s.cores = safeDec(o.cores);

  const gens = Array.isArray(o.gens) ? o.gens : [];
  const upg = Array.isArray(o.upg) ? o.upg : [];
  for (let i = 0; i < C.GEN_COUNT; i++) {
    s.gens[i] = safeInt(gens[i]);
    s.upg[i] = safeInt(upg[i]);
  }
  s.amp = safeInt(o.amp);
  s.asc = safeInt(o.asc);
  s.sing = safeInt(o.sing);
  s.surgeEnd = safeInt(o.surgeEnd, Number.MAX_SAFE_INTEGER);
  s.surgeReadyAt = safeInt(o.surgeReadyAt, Number.MAX_SAFE_INTEGER);
  s.started = safeInt(o.started, Number.MAX_SAFE_INTEGER) || s.started;
  s.clicks = safeInt(o.clicks, Number.MAX_SAFE_INTEGER);
  s.playSeconds = safeInt(o.playSeconds, Number.MAX_SAFE_INTEGER);
  s.last = safeInt(o.last, Number.MAX_SAFE_INTEGER) || s.last;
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
