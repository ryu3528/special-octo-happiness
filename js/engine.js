/**
 * Economy engine. Pure logic over a plain state object; no DOM, no storage.
 * Every function either mutates `state` in a well-defined way or returns a
 * derived value, which keeps the whole game unit-testable in Node.
 */

import { Decimal, D } from "./decimal.js";
import * as C from "./config.js";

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

export const MAX_GEN_COUNT = 1e12; // keeps counts inside safe-integer range

export function maxAffordableGen(state, i) {
  const g = C.GENERATORS[i];
  const r = C.GEN_COST_MULT;
  const n = state.gens[i];
  const next = D(g.baseCost).mul(D(r).pow(n));
  if (state.aether.lt(next)) return 0;
  // k = floor( log_r( 1 + money*(r-1)/(base*r^n) ) )
  const ratio = state.aether.mul(r - 1).div(next).add(1);
  const kDec = ratio.log10().div(Math.log10(r)).floor();
  // The logarithm can be astronomically large late-game; clamp to a safe cap
  // so the verification loops below can never run away.
  const room = Math.max(0, Math.floor(MAX_GEN_COUNT - n));
  let kk = kDec.toNumber();
  if (!Number.isFinite(kk)) kk = room;
  kk = Math.min(Math.max(0, Math.floor(kk)), room);
  while (kk > 0 && genBulkCost(state, i, kk).gt(state.aether)) kk--;
  while (kk < room && genBulkCost(state, i, kk + 1).lte(state.aether)) kk++;
  return kk;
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

export function globalMult(state, now = Date.now()) {
  const stardustMult = D(1).add(state.stardust).pow(C.ASC_MULT_EXP);
  const coresMult = D(1).add(state.cores).pow(C.SING_MULT_EXP);
  const ampMult = D(C.AMP_POWER).pow(state.amp);
  const surge = state.surgeEnd > now ? D(C.SURGE_MULT) : D(1);
  return stardustMult.mul(coresMult).mul(ampMult).mul(surge);
}

/** Aether per second from generators (before global multipliers). */
export function baseAetherPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (state.gens[i] === 0) continue;
    const g = C.GENERATORS[i];
    total = total.add(
      D(g.aether).mul(state.gens[i]).mul(D(C.UPG_POWER).pow(state.upg[i]))
    );
  }
  return total;
}

export function aetherPS(state, now = Date.now()) {
  return baseAetherPS(state).mul(globalMult(state, now));
}

/** Flux per second. Scales with generators and a mild amplifier bonus. */
export function fluxPS(state) {
  let total = D(0);
  for (let i = 0; i < C.GEN_COUNT; i++) {
    if (state.gens[i] === 0 || g_flux(i) === 0) continue;
    total = total.add(D(g_flux(i)).mul(state.gens[i]));
  }
  return total.mul(D(1).add(D(0.25).mul(state.amp)));
}

function g_flux(i) {
  return C.GENERATORS[i].flux;
}

export function clickGain(state, now = Date.now()) {
  const ps = aetherPS(state, now);
  const frac = ps.mul(C.CLICK_FRACTION);
  return Decimal.max(frac, D(C.CLICK_MIN));
}

export function condenseGain(state, now = Date.now()) {
  return Decimal.max(aetherPS(state, now).mul(C.CONDENSE_SECONDS), D(C.CONDENSE_MIN));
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
  return ratio.pow(C.ASC_GAIN_EXP).floor();
}

export function canAscend(state) {
  return state.runAether.gte(ascensionReq(state));
}

export function singularityReq(state) {
  return D(C.SING_REQ_BASE).mul(D(C.SING_REQ_MULT).pow(state.sing));
}

export function singularityGain(state) {
  const ratio = singularityReq(state).div(C.SING_REQ_BASE);
  return ratio.pow(C.SING_GAIN_EXP).floor();
}

export function canSingularity(state) {
  return (
    state.runAether.gte(singularityReq(state)) &&
    state.stardust.gte(C.SING_MIN_STARDUST)
  );
}

// ---- state lifecycle ------------------------------------------------------

export function createState(now = Date.now()) {
  return {
    v: C.SAVE_VERSION,
    aether: D(0),
    flux: D(0),
    runAether: D(0),
    lifeAether: D(0),
    gens: new Array(C.GEN_COUNT).fill(0),
    upg: new Array(C.GEN_COUNT).fill(0),
    amp: 0,
    stardust: D(0),
    cores: D(0),
    asc: 0,
    sing: 0,
    surgeEnd: 0,
    surgeReadyAt: 0,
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
  state.surgeEnd = 0;
  state.surgeReadyAt = 0;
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

// ---- purchases ------------------------------------------------------------

export function buyGen(state, i, k = 1) {
  if (k <= 0) return { ok: false, reason: "amount" };
  const cost = genBulkCost(state, i, k);
  if (state.aether.lt(cost)) return { ok: false, reason: "aether" };
  state.aether = state.aether.sub(cost);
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
  state.aether = state.aether.sub(cost);
  state.upg[i] += 1;
  return { ok: true, cost };
}

export function buyAmp(state) {
  const cost = ampCost(state);
  if (state.aether.lt(cost.aether) || state.flux.lt(cost.flux)) {
    return { ok: false, reason: "resources" };
  }
  state.aether = state.aether.sub(cost.aether);
  state.flux = state.flux.sub(cost.flux);
  state.amp += 1;
  return { ok: true, cost };
}

export function condense(state, now = Date.now()) {
  const cost = D(C.CONDENSE_FLUX_COST);
  if (state.flux.lt(cost)) return { ok: false, reason: "flux" };
  state.flux = state.flux.sub(cost);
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

// ---- tick -----------------------------------------------------------------

/** Advance the simulation by `dt` seconds. Returns resources gained. */
export function tick(state, dt, now = Date.now()) {
  if (!(dt > 0) || !Number.isFinite(dt)) return { aether: D(0), flux: D(0) };
  const capped = Math.min(dt, C.OFFLINE_CAP_SECONDS);
  const a = aetherPS(state, now).mul(capped);
  const f = fluxPS(state).mul(capped);
  state.aether = state.aether.add(a);
  state.flux = state.flux.add(f);
  state.runAether = state.runAether.add(a);
  state.lifeAether = state.lifeAether.add(a);
  state.playSeconds += capped;
  return { aether: a, flux: f };
}

/** Apply offline progress based on the stored timestamp. */
export function applyOffline(state, now = Date.now()) {
  const dt = Math.min((now - state.last) / 1000, C.OFFLINE_CAP_SECONDS);
  if (!(dt > 0)) return { aether: D(0), flux: D(0), seconds: 0 };
  const gained = tick(state, dt, now);
  return { ...gained, seconds: dt };
}
