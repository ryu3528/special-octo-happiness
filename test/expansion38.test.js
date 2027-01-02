import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A run that has earned the Meridian (first Apotheosis) and holds counts. */
const crowned = (counts = []) => {
  const s = fresh();
  s.apotheosis = C.MERIDIAN_UNLOCK_APOTHEOSIS;
  s.unlocks.meridian = 1;
  s.trans = 1;
  s.echoTotal = D(1);
  counts.forEach((n, i) => { s.gens[i] = n; });
  return s;
};

// ---- schema ---------------------------------------------------------------

test("the Meridian disclosure flag survives a deeper reset", () => {
  assert.ok(C.SAVE_VERSION >= 40);
  const s = fresh();
  assert.equal(E.UNLOCK_IDS.includes("meridian"), true);
  assert.equal(E.unlockLabel("meridian"), "Aetheric Meridian");
  assert.equal(E.unlockNeed("meridian"), "reach Apotheosis once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
  s.unlocks.meridian = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.meridianUnlocked(back), true);
});

// ---- gating ---------------------------------------------------------------

test("the Meridian is locked until the first Apotheosis", () => {
  const s = fresh();
  s.gens[0] = 50;
  s.gens[1] = 50;
  s.aether = D("1e400");
  assert.equal(E.meridianUnlocked(s), false);
  assert.equal(E.meridianTier(s), -1);
  assert.equal(E.meridianDepth(s), 0);
  assert.equal(E.meridianMult(s).toString(), "1");
  assert.equal(E.meridianMarginal(s, 0).toString(), "1");
  assert.equal(E.synthesisVoiceUnlocked(s, 1), false);
  // A hand-set voice cannot leak a multiplier out of a locked layer.
  s.synthesis[1] = 3;
  assert.equal(E.meridianMult(s).toString(), "1");
});

test("an Apotheosis, a lifetime Luminary record, a persisted flag or the rule each unlock it", () => {
  const apotheosized = fresh();
  apotheosized.apotheosis = 1;
  assert.equal(E.meridianUnlocked(apotheosized), true);

  const luminaryRecord = fresh();
  luminaryRecord.luminaryTotal = D(2);
  assert.equal(E.meridianUnlocked(luminaryRecord), true);

  const flagged = fresh();
  flagged.unlocks.meridian = 1;
  assert.equal(E.meridianUnlocked(flagged), true);

  E.syncUnlocks(apotheosized);
  assert.equal(apotheosized.unlocks.meridian, 1);
});

test("the first Apotheosis discloses the Meridian before a deeper reset wipes its counters", () => {
  const s = fresh();
  s.aeonTotal = E.apotheosisReq(s);
  assert.equal(E.canApotheosis(s), true);
  assert.equal(E.apotheosis(s).ok, true);
  assert.equal(s.unlocks.meridian, 1);
  assert.equal(E.meridianUnlocked(s), true);
  // A deeper reset wipes the Apotheosis counter and every Luminary record,
  // leaving the disclosure flag as the only surviving evidence of the layer.
  s.apotheosis = 0;
  s.luminaries = D(0);
  s.luminaryTotal = D(0);
  assert.equal(E.meridianUnlocked(s), true);
  s.unlocks.synthesis = 1; // Synthesis was earned at the earlier Transcendence
  s.synthesis[1] = 2;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.meridianUnlocked(back), true);
  assert.equal(E.synthesisLevel(back, 1), 2);
});

// ---- crown derivation -----------------------------------------------------

test("the crown is the single brightest running tier and ties keep the earlier one", () => {
  const s = crowned([10, 100, 100, 4]);
  assert.equal(E.meridianTier(s), 1);
  // A deeper stack on a tied tier does not break a count tie; the first
  // maximum holds the crown until another tier overtakes it outright.
  s.upg[2] = 2;
  assert.equal(E.meridianTier(s), 1);
  s.gens[2] = 101;
  assert.equal(E.meridianTier(s), 2);
  assert.equal(E.meridianDepth(s), 1 + E.convectionDepth(s, 2));
});

test("the crown depth is stack depth and the multiplier is linear in level x depth", () => {
  const s = crowned([100, 50, 12]);
  s.upg[0] = 4;
  s.conduits[0] = 3;
  const depth = 1 + E.convectionDepth(s, 0);
  assert.ok(Math.abs(E.meridianDepth(s) - depth) < 1e-9);
  s.synthesis[1] = 2;
  const mult = E.meridianMult(s);
  const voice = 1 + C.SYNTHESIS_POWER * 2 * Math.log10(1 + depth);
  assert.ok(Math.abs(mult.toNumber() - voice) < 1e-9);
  assert.ok(mult.gt(1));
  // Stack depth deepens a star's worth without changing its unit count.
  const deeper = crowned([100, 50, 12]);
  deeper.upg[0] = 40;
  assert.ok(E.meridianDepth(deeper) > E.meridianDepth(s));
  assert.equal(deeper.gens[0], s.gens[0]);
});

test("the crown is derived from live counts, so a reset uncrowns the peak", () => {
  const s = crowned([100, 50, 12]);
  assert.equal(E.meridianTier(s), 0);
  assert.ok(E.meridianMult(s).gt(1) === false); // no level charged yet
  s.synthesis[1] = 2;
  assert.ok(E.meridianMult(s).gt(1));
  s.gens.fill(0);
  assert.equal(E.meridianTier(s), -1);
  assert.equal(E.meridianDepth(s), 0);
  assert.equal(E.meridianMult(s).toString(), "1");
  // Unit counts are gone, but the permanent Meridian survives.
  assert.equal(E.synthesisLevel(s, 1), 2);
  s.gens[3] = 7;
  assert.equal(E.meridianTier(s), 3);
  assert.ok(E.meridianMult(s).gt(1));
});

test("an empty ladder never produces a depth, a NaN or a negative multiplier", () => {
  const s = crowned([0, 0, 0]);
  s.synthesis[1] = 3;
  assert.equal(E.meridianDepth(s), 0);
  assert.equal(E.meridianMult(s).toString(), "1");
  // The very first unit out of an empty ladder crowns tier 0, so its marginal
  // is the strongest the layer offers: 1 + power x levels x (1 + log10(2)).
  assert.ok(E.meridianMarginal(s, 0).gt(1));
  s.gens[2] = 1;
  assert.equal(E.meridianTier(s), 2);
  assert.equal(E.meridianMarginal(s, 0).toString(), "1"); // a tied count is neutral
  s.upg[0] = 6; // a deeper stack wins the tie and takes the crown
  assert.ok(E.meridianMarginal(s, 0).gt(1));
  s.gens[1] = -5; // tampered counts are quarantined, not folded in
  assert.equal(E.meridianTier(s), 2);
  assert.ok(Number.isFinite(E.meridianDepth(s)));
});

test("a googology-scale stack never turns the crown into Infinity", () => {
  const s = crowned([1, 1, 1, 1]);
  s.upg.fill(1e6);
  s.conduits.fill(1e6);
  s.synthesis[1] = 5;
  const depth = E.meridianDepth(s);
  const mult = E.meridianMult(s);
  assert.ok(Number.isFinite(depth) && depth > 0);
  assert.ok(mult.isFinite ? mult.isFinite() : Number.isFinite(mult.toNumber()));
  assert.equal(E.meridianTier(s), 0);
});

// ---- the two-sided marginal -----------------------------------------------

test("a unit inside the crowned tier is neutral; a unit that takes the crown pays", () => {
  const s = crowned([6, 6]);
  s.upg[1] = 6; // tier 1 has the deeper stack, but tier 0 wins the count tie
  s.synthesis[1] = 2;
  assert.equal(E.meridianTier(s), 0);
  assert.equal(E.meridianMarginal(s, 0).toString(), "1"); // buying into the crown is neutral
  assert.ok(E.meridianMarginal(s, 1).gt(1)); // one unit takes the crown from tier 0
  assert.equal(E.meridianTier(s), 0); // the probe never mutates state
  s.aether = E.genBulkCost(s, 1, 1);
  assert.equal(E.buyGen(s, 1, 1).ok, true);
  assert.equal(E.meridianTier(s), 1);
  assert.equal(E.meridianMarginal(s, 1).toString(), "1");
});

test("a unit that fails to take the crown is neutral", () => {
  const s = crowned([10, 4]);
  s.upg[1] = 6;
  s.synthesis[1] = 2;
  assert.equal(E.meridianMarginal(s, 1).toString(), "1");
});

// ---- integration ----------------------------------------------------------

test("the crown multiplies Aether and nothing else", () => {
  // Identical ladders, different Meridian levels: the only difference between
  // the arms is the crown's depth spill into all Aether.
  const plain = crowned([100, 4]);
  const levelled = crowned([100, 4]);
  levelled.synthesis[1] = 3;
  assert.equal(E.meridianTier(plain), 0);
  assert.equal(E.meridianTier(levelled), 0);
  const ratio = E.aetherPS(levelled, 1000).div(E.aetherPS(plain, 1000));
  const expected = E.meridianMult(levelled).div(E.meridianMult(plain));
  assert.ok(ratio.div(expected).sub(1).abs().lt("1e-9"));
  // Flux ignores the crown entirely: same counts, same stream.
  assert.equal(E.fluxPS(levelled).toString(), E.fluxPS(plain).toString());
});

test("the marginal helper carries the crown into generator ranking", () => {
  // Same counts and tier-1 stacks in both arms; only tier 0's depth differs,
  // so the ratio is the crown marginal and nothing else.
  const taking = crowned([6, 6]);
  const neutral = crowned([6, 6]);
  taking.synthesis[1] = 2;
  neutral.synthesis[1] = 2;
  taking.upg[1] = 6;
  neutral.upg[0] = 40; // tier 0's stack keeps the crown even after tier 1 takes the lead
  neutral.upg[1] = 6;
  assert.equal(E.meridianTier(taking), 0);
  assert.equal(E.meridianTier(neutral), 0);
  assert.ok(E.meridianMarginal(taking, 1).gt(1));
  // Dethroning a deeper crown with a shallower peak is priced as the loss it is.
  assert.ok(E.meridianMarginal(neutral, 1).lt(1));
  const ratio = E.genMarginalAether(taking, 1).div(E.genMarginalAether(neutral, 1));
  assert.ok(ratio.gt(1));
});

test("the crown and the stars pull in opposite directions", () => {
  // Pouring into the head deepens the crown but raises the band bar, dimming
  // the tail star; spreading keeps the star lit but leaves the crown shallow.
  // Band x15: counts 30 and 2 are both lit; one more unit on the head lifts
  // the bar to 31, which needs 3 units, so the tail star goes dark.
  const spread = crowned([30, 2]);
  spread.confluence = 1;
  spread.synthesis[0] = 1;
  spread.synthesis[1] = 1;
  const head = crowned([31, 2]);
  head.confluence = 1;
  head.synthesis[0] = 1;
  head.synthesis[1] = 1;
  assert.equal(E.constellationStars(spread), 2);
  assert.equal(E.constellationStars(head), 1);
  assert.ok(E.meridianDepth(head) >= E.meridianDepth(spread));
  assert.ok(E.constellationMarginal(spread, 0).lt(1));
  assert.ok(E.meridianMarginal(head, 0).gte(1));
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

test("the Meridian is a locked teaser until the first Apotheosis", () => {
  const html = render(fresh(), "meridian");
  assert.match(html, /Aetheric Meridian/);
  assert.match(html, /0\/1 Apotheosis/);
  assert.doesNotMatch(html, /data-action="buy-synthesis"/);
  assert.doesNotMatch(html, /crowned peak/);
  const nav = render(fresh(), "permanent");
  assert.doesNotMatch(nav, /data-section="meridian"/);
});

test("the earned panel shows the crown, the multiplier and one real control", () => {
  const s = crowned([100, 60, 12, 10, 1]);
  s.upg[0] = 8;
  s.upg[1] = 20; // deeper stack on tier 1 gives the panel a peak-chase row
  s.aether = D("1e400");
  const html = render(s, "meridian");
  assert.match(html, /crowned peak/);
  assert.match(html, /Crown voice/);
  assert.match(html, /Deeper peak/);
  assert.match(html, /data-action="buy-gen"/);
  const nav = render(s, "permanent");
  assert.match(nav, /data-section="meridian"/);
  const gens = render(s, "generators");
  assert.match(gens, /crowned peak/);
});

test("the panel renders at googology scale without NaN or Infinity", () => {
  const s = crowned([1, 1, 1, 1, 1]);
  s.upg.fill(500000);
  s.conduits.fill(500000);
  s.aether = D("1e9000");
  s.gens[0] = 1e12;
  const html = render(s, "meridian");
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test("the internal iteration codename never reaches the game", () => {
  const files = ["../js/ui.js", "../index.html", "../css/style.css"];
  for (const file of files) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*38/i, file);
  }
  const s = crowned([100, 50, 12]);
  for (const tab of ["meridian", "permanent", "resets", "records"]) {
    assert.doesNotMatch(render(s, tab), /Expansion\s*38/i, tab);
  }
});
