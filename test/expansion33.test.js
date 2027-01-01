import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(0);

/** A state where the Tides layer is open and tier `i` is running on a live stream. */
const tidesLive = (i = 5) => {
  const s = fresh();
  s.unbind = C.TIDES_UNLOCK_UNBIND;
  s.gens[i] = 10;
  s.aether = D("1e300");
  s.flux = D("1e300");
  s.resonance = D("1e300");
  return s;
};

/** Run the real tick for `seconds` in 1 s steps so the basin fills as in play. */
const runFor = (s, seconds) => {
  let t = 0;
  for (let k = 0; k < seconds; k++) {
    E.tick(s, 1, t * 1000);
    t += 1;
  }
};

test("the save format is v34 and a v32 payload migrates with empty basins", () => {
  assert.equal(C.SAVE_VERSION, 34);
  const s = fresh();
  const v32 = JSON.parse(serialize(s));
  v32.v = 32;
  delete v32.tides;
  delete v32.tideCharge;
  delete v32.tideFill;
  delete v32.heat;
  const back = deserialize(JSON.stringify(v32));
  assert.ok(back, "v32 payload must load");
  assert.equal(back.tides.length, C.GEN_COUNT);
  assert.ok(back.tides.every((level) => level === 0));
  assert.ok(back.tideFill.every((f) => f === 0));
  assert.ok(back.heat.every((h) => h === 0));
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom", "Loom stays the final relay");
  assert.ok(C.RELAYS.findIndex((r) => r.id === "tide") > C.RELAYS.findIndex((r) => r.id === "seed"));
});

test("Tides unlock at the first Unbinding and the disclosure flag survives a reset", () => {
  const s = fresh();
  assert.equal(E.tidesUnlocked(s), false);
  assert.equal(E.UNLOCK_IDS.includes("tides"), true);
  s.unbind = 1;
  assert.equal(E.tidesUnlocked(s), true);
  s.unbind = 0;
  s.unlocks.tides = 1;
  const back = deserialize(serialize(s));
  assert.equal(back.unlocks.tides, 1, "persisted unlock flag survives save");
});

test("a basin holds 30 s of its tier's live Flux and fills at 25% of that output", () => {
  const s = tidesLive(5);
  const out = E.genFluxOutput(s, 5);
  assert.equal(E.tideCapacity(s, 5).toString(), out.mul(C.TIDE_CHARGE_SECONDS).toString());
  assert.equal(E.tideChargeOf(s, 5).toString(), "0");
  E.tick(s, 1, 0);
  const charged = E.tideChargeOf(s, 5);
  assert.ok(charged.gt(0), "one tick of run time fills the basin");
  assert.ok(charged.lte(out.mul(C.TIDE_FLUX_FRACTION).mul(1.01)), "fill is no faster than the divert rate");
});

test("a full basin is clamped, diverts nothing, and can be dammed", () => {
  const s = tidesLive(5);
  runFor(s, 600);
  assert.equal(E.tideChargeOf(s, 5).toString(), E.tideCapacity(s, 5).toString(), "charge clamps at capacity");
  assert.equal(E.tideDivertedFlux(s, 5).toString(), "0", "a full basin stops diverting");
  assert.equal(E.canTide(s, 5), true);
  const before = E.tideLevel(s, 5);
  const r = E.buyTide(s, 5);
  assert.equal(r.ok, true);
  assert.equal(E.tideLevel(s, 5), before + 1);
  assert.equal(E.tideChargeOf(s, 5).toString(), "0", "damming empties the basin");
});

test("at level 0 the full basin pays the Flux price with no banked Flux", () => {
  const s = tidesLive(5);
  s.flux = D(0);
  runFor(s, 600);
  assert.equal(E.tideBankFlux(s, 5).toString(), "0");
  assert.equal(E.canTide(s, 5), true, "a full basin is dammable with an empty Flux bank at level 0");
});

test("deeper dams still need banked Flux beyond the basin", () => {
  const s = tidesLive(5);
  s.tides[5] = 3;
  runFor(s, 600);
  assert.ok(E.tideBankFlux(s, 5).gt(0), "level 3 price exceeds the basin capacity");
});

test("combined Prism and Tide diversion never drives Flux negative", () => {
  const s = tidesLive(5);
  s.tides = new Array(C.GEN_COUNT).fill(1000);
  runFor(s, 600);
  assert.ok(!E.fluxPS(s).isNegative(), "fluxPS stays non-negative under heavy tides");
});

test("basin fill survives shallow resets and is wiped at Unbinding", () => {
  const s = tidesLive(5);
  runFor(s, 60);
  const filled = E.tideFillOf(s, 5);
  assert.ok(filled > 0 && filled < 1, "basin partially fills over a run");
  // A shallow reset (Ascension) rebuilds the run but keeps the fraction.
  s.runAether = D("1e20");
  const r = E.ascend(s);
  assert.equal(r.ok, true);
  assert.equal(E.tideFillOf(s, 5), filled, "shallow reset preserves basin fill");
  // Unbinding and deeper wipe it.
  s.gens[5] = 10;
  s.tideFill[5] = filled;
  s.axiomTotal = D("1e500");
  assert.equal(E.canUnbind(s), true);
  assert.equal(E.unbind(s).ok, true);
  assert.equal(E.tideFillOf(s, 5), 0, "Unbinding empties every basin");
  assert.equal(E.tideHoldsReset, undefined, "the reset-hold workaround is excised");
});

test("tampered basin fill is sanitized on load", () => {
  const s = tidesLive(5);
  const raw = JSON.parse(serialize(s));
  raw.tideFill[5] = "NaN";
  raw.tideFill[6] = -12345;
  raw.tideFill[7] = 42;
  raw.tides[5] = -3;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back, "tampered save must still load");
  assert.equal(back.tideFill[5], 0, "NaN fill is quarantined");
  assert.equal(back.tideFill[6], 0, "negative fill is quarantined");
  assert.equal(back.tideFill[7], 1, "oversize fill clamps to full");
  assert.ok(back.tides[5] >= 0, "negative level is quarantined");
});

test("the Tides codename never appears in player-facing text", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ui = fs.readFileSync(new URL("../js/ui.js", import.meta.url), "utf8");
  assert.equal(/Expansion\s*\[?\s*33/i.test(html), false);
  assert.equal(/Expansion\s*\[?\s*33/i.test(ui), false);
});
