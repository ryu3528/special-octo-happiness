import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A run that has earned the Constellation (first Confluence) and holds counts. */
const constellated = (counts = []) => {
  const s = fresh();
  s.confluence = C.CONSTELLATION_UNLOCK_CONFLUENCE;
  counts.forEach((n, i) => { s.gens[i] = n; });
  E.syncUnlocks(s);
  return s;
};

// ---- schema ---------------------------------------------------------------

test("v37 adds the permanent Lens ladder and reveals the layer", () => {
  assert.ok(C.SAVE_VERSION >= 37);
  const s = fresh();
  assert.equal(s.lenses, 0);
  assert.equal(E.UNLOCK_IDS.includes("constellation"), true);
  assert.equal(E.unlockLabel("constellation"), "Aetheric Constellation");
  assert.equal(E.unlockNeed("constellation"), "reach Confluence once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
});

test("a v36 payload migrates to v37 with the Lens ladder inert", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 36;
  delete old.lenses;
  const step = migrateForTest(old);
  assert.equal(step.v, 37);
  assert.equal(step.lenses, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.lenses, 0);
  assert.equal(E.lensLevels(back), 0);
});

test("an earned save round-trips its Lens ladder", () => {
  const s = constellated([100, 40, 12, 10]);
  s.aether = E.lensCost(s);
  assert.equal(E.buyLens(s).ok, true);
  assert.equal(E.buyLens(s).ok, false); // one charge per price, no bank left
  s.aether = D("1e300");
  assert.equal(E.buyLens(s).ok, true);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.lensLevels(back), 2);
  assert.equal(E.constellationBand(back), C.CONSTELLATION_BAND + 2 * C.CONSTELLATION_BAND_STEP);
});

test("a payload with no Confluence, Aeon record or flag cannot claim lenses", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.lenses = 4;
  raw.unlocks.constellation = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.lenses, 0);
  assert.equal(back.unlocks.constellation, 0);
  assert.equal(E.constellationUnlocked(back), false);
});

test("the Lens ladder is clamped to its bounded maximum", () => {
  const s = constellated([10, 10]);
  s.lenses = 9999;
  assert.equal(E.lensLevels(s), C.CONSTELLATION_MAX_LENSES);
  const raw = JSON.parse(serialize(s));
  raw.lenses = 1e6;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.lenses, C.CONSTELLATION_MAX_LENSES);
});

// ---- gating ---------------------------------------------------------------

test("the Constellation is locked until the first Confluence", () => {
  const s = fresh();
  s.gens[0] = 50;
  s.gens[1] = 50;
  assert.equal(E.constellationUnlocked(s), false);
  assert.equal(E.constellationStars(s), 0);
  assert.equal(E.starWeight(s), 0);
  assert.equal(E.constellationMult(s).toString(), "1");
  assert.equal(E.constellationMarginal(s, 0).toString(), "1");
  assert.deepEqual(E.buyLens(s), { ok: false, reason: "locked" });
  // A hand-set band widening cannot leak a multiplier out of a locked layer.
  s.lenses = 3;
  assert.equal(E.constellationMult(s).toString(), "1");
});

test("a Confluence, a lifetime Aeon record or a persisted flag each unlock it", () => {
  const converged = fresh();
  converged.confluence = 1;
  assert.equal(E.constellationUnlocked(converged), true);

  const aeonRecord = fresh();
  aeonRecord.aeonTotal = D(2);
  assert.equal(E.constellationUnlocked(aeonRecord), true);

  const flagged = fresh();
  flagged.unlocks.constellation = 1;
  assert.equal(E.constellationUnlocked(flagged), true);

  E.syncUnlocks(converged);
  assert.equal(converged.unlocks.constellation, 1);
});

// ---- the banding rule -----------------------------------------------------

test("the band is one decade of the brightest tier and the Lens widens it", () => {
  const s = constellated([100, 10, 9, 1, 0]);
  assert.equal(E.constellationBand(s), C.CONSTELLATION_BAND);
  assert.equal(E.constellationStars(s), 2); // 100 and 10 are inside x10 of 100
  assert.equal(E.constellationUnitsNeeded(s, 2), 1); // 9 -> 10 lights it
  assert.equal(E.constellationUnitsNeeded(s, 3), 9); // 1 -> 10
  assert.equal(E.constellationUnitsNeeded(s, 1), 0); // already lit
  s.lenses = 1;
  assert.equal(E.constellationBand(s), C.CONSTELLATION_BAND + C.CONSTELLATION_BAND_STEP);
  // The widest star now only needs ceil(100 / 15) = 7 units.
  assert.equal(E.constellationUnitsNeeded(s, 3), 6);
});

test("the star weight is tier-weighted stack depth and the multiplier is linear", () => {
  const s = constellated([100, 100, 100]);
  s.upg[1] = 4;
  s.conduits[1] = 3;
  const expected =
    1 * (1 + E.convectionDepth(s, 0)) +
    2 * (1 + E.convectionDepth(s, 1)) +
    3 * (1 + E.convectionDepth(s, 2));
  assert.ok(Math.abs(E.starWeight(s) - expected) < 1e-9);
  const mult = E.constellationMult(s);
  assert.ok(Math.abs(mult.toNumber() - (1 + C.CONSTELLATION_POWER * expected)) < 1e-9);
  assert.ok(mult.gt(1));
  // Stack depth deepens a star's worth without changing its unit count.
  const deeper = constellated([100, 100, 100]);
  deeper.upg[1] = 40;
  assert.ok(E.starWeight(deeper) > E.starWeight(s));
  assert.equal(deeper.gens[1], s.gens[1]);
});

test("the pattern is derived from live counts, so a reset darkens the sky", () => {
  const s = constellated([100, 50, 12]);
  assert.ok(E.constellationStars(s) > 0);
  // Every reset that empties the ladder takes the same data path: the pattern is
  // recomputed from counts, so it cannot outlive the units that lit it.
  s.gens.fill(0);
  assert.equal(E.constellationStars(s), 0);
  assert.equal(E.starWeight(s), 0);
  assert.equal(E.constellationMult(s).toString(), "1");
  // Unit counts are gone, but the permanent Lens survives.
  s.lenses = 2;
  assert.equal(E.lensLevels(s), 2);
});

// ---- the two-sided marginal ----------------------------------------------

test("lighting a dim star is worth more than a neutral unit", () => {
  const s = constellated([100, 9]);
  const neutral = constellated([100, 50]);
  assert.ok(E.constellationMarginal(s, 1).gt(1));
  assert.equal(E.constellationMarginal(neutral, 1).toString(), "1");
  assert.ok(E.constellationMarginal(s, 1).gt(E.constellationMarginal(neutral, 1)));
});

test("raising the band bar over a star is priced as the loss it is", () => {
  // Band x10: counts 10 and 1 are both lit. One more unit of the head tier makes
  // the bar 11, which needs 2 units, so the tail star goes dark.
  const s = constellated([10, 1]);
  assert.equal(E.constellationStars(s), 2);
  assert.ok(E.constellationMarginal(s, 0).lt(1));
  assert.equal(E.constellationStars(s), 2); // the probe never mutates state
});

test("an empty ladder never produces a weight, a NaN or a negative multiplier", () => {
  const s = constellated([0, 0, 0]);
  assert.equal(E.starWeight(s), 0);
  assert.equal(E.constellationStars(s), 0);
  assert.equal(E.constellationMult(s).toString(), "1");
  // Lighting the very first star out of an empty sky is the strongest marginal
  // the layer ever offers, because every later star shares the same weight base.
  assert.ok(E.constellationMarginal(s, 0).gt(1));
  s.gens[2] = 1;
  assert.equal(E.constellationStars(s), 1);
  assert.ok(E.constellationMarginal(s, 0).gte(1)); // lighting another star helps
  s.gens[1] = -5; // tampered counts are quarantined, not folded in
  assert.equal(E.constellationStars(s), 1);
  assert.ok(Number.isFinite(E.starWeight(s)));
});

test("a googology-scale stack never turns the pattern into Infinity", () => {
  const s = constellated([1, 1, 1, 1]);
  s.upg.fill(1e6);
  s.conduits.fill(1e6);
  const weight = E.starWeight(s);
  const mult = E.constellationMult(s);
  assert.ok(Number.isFinite(weight) && weight > 0);
  assert.ok(mult.isFinite ? mult.isFinite() : Number.isFinite(mult.toNumber()));
  assert.equal(E.constellationStars(s), 4);
});

// ---- the Lens -------------------------------------------------------------

test("Lens prices grow geometrically on the primary currency only", () => {
  const s = constellated([10, 10]);
  const first = E.lensCost(s);
  assert.equal(first.toString(), D(C.LENS_AETHER_BASE).toString());
  s.lenses = 1;
  const second = E.lensCost(s);
  assert.equal(second.div(first).toString(), D(C.LENS_AETHER_MULT).toString());
  s.lenses = C.CONSTELLATION_MAX_LENSES;
  assert.equal(E.lensCost(s).toString(), "0");
  assert.equal(E.canLens(s), false);
  assert.deepEqual(E.buyLens(s), { ok: false, reason: "max" });
});

test("a Lens purchase is atomic and cannot be bought without the price", () => {
  const s = constellated([10, 10]);
  const cost = E.lensCost(s);
  // Decimal keeps 15 significant digits, so the shortfall is a real fraction of
  // the price rather than a unit that would round away at 1e24.
  s.aether = cost.div(2);
  assert.deepEqual(E.buyLens(s), { ok: false, reason: "aether" });
  assert.equal(s.lenses, 0);
  assert.equal(s.aether.toString(), cost.div(2).toString());
  s.aether = cost;
  assert.equal(E.buyLens(s).ok, true);
  assert.equal(s.lenses, 1);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.unlocks.constellation, 1);
});

test("widening the band lights stars without writing a single count", () => {
  const s = constellated([100, 4]);
  assert.equal(E.constellationStars(s), 1);
  s.aether = E.lensCost(s);
  assert.equal(E.buyLens(s).ok, true); // band 15: 4 still short of 7
  assert.equal(E.constellationStars(s), 1);
  s.aether = E.lensCost(s);
  assert.equal(E.buyLens(s).ok, true); // band 20: 4 still short of 5
  assert.equal(E.constellationStars(s), 1);
  s.aether = E.lensCost(s);
  assert.equal(E.buyLens(s).ok, true); // band 25: ceil(100/25) = 4 -> lit
  assert.equal(E.constellationStars(s), 2);
  assert.equal(s.gens[1], 4);
});

// ---- integration ----------------------------------------------------------

test("the pattern multiplies Aether and nothing else", () => {
  // Identical ladders, different bands: the only difference between the arms is
  // how many stars the wider Lens puts inside the firmament.
  const narrow = constellated([100, 4]);
  const wide = constellated([100, 4]);
  wide.lenses = 3; // band 25 -> ceil(100 / 25) = 4, so the tail star lights
  assert.equal(E.constellationStars(narrow), 1);
  assert.equal(E.constellationStars(wide), 2);
  const ratio = E.aetherPS(wide, 1000).div(E.aetherPS(narrow, 1000));
  const expected = E.constellationMult(wide).div(E.constellationMult(narrow));
  assert.ok(ratio.div(expected).sub(1).abs().lt("1e-9"));
  // Flux ignores the pattern entirely: same counts, same stream.
  assert.equal(E.fluxPS(wide).toString(), E.fluxPS(narrow).toString());
});

test("the marginal helper carries the pattern into generator ranking", () => {
  // Same counts in both arms; only the band differs, so the ratio is the star
  // marginal and nothing else (own output, milestones and prices are equal).
  const lighting = constellated([100, 9]); // 9 -> 10 lights the tail star
  const neutral = constellated([100, 9]);
  neutral.lenses = 2; // band 20 -> the tail tier is already lit
  assert.ok(E.constellationMarginal(lighting, 1).gt(1));
  assert.equal(E.constellationMarginal(neutral, 1).toString(), "1");
  const ratio = E.genMarginalAether(lighting, 1).div(E.genMarginalAether(neutral, 1));
  assert.ok(ratio.gt(1));
});

// ---- UI -------------------------------------------------------------------

function stubEl(id = "") {
  const classes = new Set();
  return {
    id,
    innerHTML: "",
    textContent: "",
    dataset: {},
    classList: {
      toggle(name, on) {
        const want = on === undefined ? !classes.has(name) : !!on;
        if (want) classes.add(name);
        else classes.delete(name);
      },
      add: (n) => classes.add(n),
      remove: (n) => classes.delete(n),
      contains: (n) => classes.has(n),
    },
    addEventListener() {},
    querySelectorAll(sel) {
      if (sel !== ".tab") return [];
      return [...this.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => ({
        dataset: { tab: m[1] },
        classList: { toggle() {} },
      }));
    },
  };
}

const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) els.set(id, stubEl(id));
  return els.get(id);
};
globalThis.document = {
  getElementById: getEl,
  addEventListener() {},
  querySelectorAll: () => [],
};
globalThis.window = { addEventListener() {}, setTimeout, clearTimeout };

const { UI } = await import("../js/ui.js");

const anyAction = new Proxy({}, { get: () => () => {} });

const render = (state, tab) => {
  const ui = new UI(state, anyAction);
  ui.tab = tab;
  ui.renderView();
  ui.renderHeader(1000);
  return ui.el.view.innerHTML;
};

test("the Constellation is a locked teaser until the first Confluence", () => {
  const html = render(fresh(), "constellation");
  assert.match(html, /Aetheric Constellation/);
  assert.match(html, /0\/1 Confluence/);
  assert.doesNotMatch(html, /data-action="buy-lens"/);
  assert.doesNotMatch(html, /star-rail/);
  // The panel is reachable from navigation only after it is earned.
  const nav = render(fresh(), "permanent");
  assert.doesNotMatch(nav, /data-section="constellation"/);
});

test("the earned panel shows the rail, the multiplier and one real control", () => {
  const s = constellated([100, 60, 12, 10, 1]);
  s.aether = D("1e30");
  const html = render(s, "constellation");
  assert.match(html, /star-rail/);
  assert.match(html, /data-action="buy-lens"/);
  assert.match(html, /Deep-field lens/);
  assert.match(html, /is-lit/);
  assert.match(html, /is-dim/);
  assert.match(html, /is-dark/);
  assert.match(html, /data-action="buy-gen"/);
  const nav = render(s, "permanent");
  assert.match(nav, /data-section="constellation"/);
});

test("the Lens control closes at the ladder's cap", () => {
  const s = constellated([10, 10]);
  s.lenses = C.CONSTELLATION_MAX_LENSES;
  s.aether = D("1e4000");
  const html = render(s, "constellation");
  assert.doesNotMatch(html, /data-action="buy-lens"/);
  assert.match(html, /lens ladder is complete/i);
});

test("the panel renders at googology scale without NaN or Infinity", () => {
  const s = constellated([1, 1, 1, 1, 1]);
  s.upg.fill(500000);
  s.conduits.fill(500000);
  s.aether = D("1e9000");
  s.gens[0] = 1e12;
  const html = render(s, "constellation");
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test("the internal iteration codename never reaches the game", () => {
  const files = ["../js/ui.js", "../index.html", "../css/style.css"];
  for (const file of files) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*37/i, file);
  }
  const s = constellated([100, 50, 12]);
  for (const tab of ["constellation", "permanent", "resets", "records"]) {
    assert.doesNotMatch(render(s, tab), /Expansion\s*37/i, tab);
  }
});
