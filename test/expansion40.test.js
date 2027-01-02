import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D, Decimal } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A run that has earned Synthesis and holds enough Aether to charge it. */
const chorded = (aether = "1e400") => {
  const s = fresh();
  s.trans = C.SYNTHESIS_UNLOCK_TRANSCEND;
  s.unlocks.synthesis = 1;
  s.aether = D(aether);
  return s;
};

// ---- schema and migration --------------------------------------------------

test("v40 replaces the three fixed shape ladders with one four-voice array", () => {
  assert.equal(C.SAVE_VERSION, 40);
  const s = fresh();
  assert.deepEqual(s.synthesis, new Array(C.SYNTHESIS_VOICE_COUNT).fill(0));
  assert.equal(E.UNLOCK_IDS.includes("synthesis"), true);
  assert.equal(E.unlockLabel("synthesis"), "Aetheric Synthesis");
  assert.equal(E.unlockNeed("synthesis"), "Transcend once");
  assert.equal(C.SYNTHESIS_VOICE_COUNT, 4);
  assert.equal(C.SYNTHESIS_VOICE_MAX_LEVELS, 5);
  assert.equal(C.SYNTHESIS_MAX_CHARGES, 20);
  // The chapter is a structural retirement: no new reset rung, shop or relay.
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v39 payload migrates to v40, folding Lens, Meridian and Reservoir levels", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 39;
  old.trans = 1;
  old.lenses = 3;
  old.meridian = 2;
  old.reservoir = 5;
  old.unlocks.constellation = 1;
  old.unlocks.meridian = 1;
  old.unlocks.reservoir = 1;
  const step = migrateForTest(old);
  assert.equal(step.v, 40);
  assert.deepEqual(step.synthesis, [3, 2, 5, 0]);
  assert.equal("lenses" in step, false);
  assert.equal("meridian" in step, false);
  assert.equal("reservoir" in step, false);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.deepEqual(back.synthesis, [3, 2, 5, 0]);
  assert.equal(E.synthesisCharges(back), 10);
  // The disclosure flags survive so the retired layers' shapes stay visible.
  assert.equal(E.constellationUnlocked(back), true);
  assert.equal(E.meridianUnlocked(back), true);
  assert.equal(E.reservoirUnlocked(back), true);
});

test("a payload with no Transcendence, Echo record or flag cannot claim charges", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.synthesis = [5, 5, 5, 5];
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.deepEqual(back.synthesis, [0, 0, 0, 0]);
  assert.equal(back.unlocks.synthesis, 0);
  assert.equal(E.synthesisUnlocked(back), false);
});

test("the disclosure flag alone preserves voice levels across a deeper reset", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.unlocks.synthesis = 1;
  raw.synthesis = [1, 2, 3, 4];
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.synthesisUnlocked(back), true);
  assert.deepEqual(back.synthesis, [1, 2, 3, 4]);
});

test("voice levels and total charges are clamped on load and purchase", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.trans = 1;
  raw.synthesis = [999, 999, 999, 999];
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.deepEqual(back.synthesis, [5, 5, 5, 5]);
  assert.equal(E.synthesisCharges(back), C.SYNTHESIS_MAX_CHARGES);
  assert.equal(E.synthesisLevel(back, 0), C.SYNTHESIS_VOICE_MAX_LEVELS);
  assert.equal(E.canSynthesis(back, 0), false);
  assert.deepEqual(E.buySynthesis(back, 2), { ok: false, reason: "max" });
});

// ---- gating and live shape -------------------------------------------------

test("Synthesis is locked until the first Transcendence and never re-locks", () => {
  const s = fresh();
  s.aether = D("1e400");
  s.trans = 0;
  assert.equal(E.synthesisUnlocked(s), false);
  assert.equal(E.synthesisMult(s).toString(), "1");
  assert.deepEqual(E.buySynthesis(s, 2), { ok: false, reason: "locked" });
  s.synthesis[2] = 5;
  assert.equal(E.synthesisMult(s).toString(), "1");
  const transcended = fresh();
  transcended.runAether = E.transcendenceReq(transcended);
  transcended.cores = D(C.TRANSCEND_MIN_CORES);
  assert.equal(E.canTranscend(transcended), true);
  assert.equal(E.transcend(transcended).ok, true);
  assert.equal(transcended.unlocks.synthesis, 1);
  transcended.trans = 0;
  transcended.echoes = D(0);
  transcended.echoTotal = D(0);
  assert.equal(E.synthesisUnlocked(transcended), true);
});

test("each voice stays inert until its own layer is discovered", () => {
  const s = chorded();
  assert.equal(E.synthesisVoiceUnlocked(s, 2), true);
  for (const v of [0, 1, 3]) assert.equal(E.synthesisVoiceUnlocked(s, v), false);
  s.confluence = 1;
  assert.equal(E.synthesisVoiceUnlocked(s, 0), true);
  s.apotheosis = C.MERIDIAN_UNLOCK_APOTHEOSIS;
  assert.equal(E.synthesisVoiceUnlocked(s, 1), true);
  s.unlocks.vigil = 1;
  assert.equal(E.synthesisVoiceUnlocked(s, 3), true);
});

test("voice terms multiply into the chord and the chord feeds all Aether", () => {
  const s = chorded();
  s.synthesis = [2, 1, 3, 1];
  s.confluence = 1;
  s.apotheosis = C.MERIDIAN_UNLOCK_APOTHEOSIS;
  s.unlocks.vigil = 1;
  s.umbral = 1e6;
  s.flux = D("1e100");
  s.gens[0] = 1e3;
  let product = D(1);
  for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
    product = product.mul(E.synthesisVoiceTerm(s, v));
  }
  assert.ok(product.eq(E.synthesisMult(s)));
  assert.ok(E.synthesisMult(s).gt(1));
  const plain = chorded();
  plain.gens[0] = 1e3;
  const ratio = E.aetherPS(s, 1000).div(E.aetherPS(plain, 1000));
  assert.ok(ratio.div(E.synthesisMult(s)).sub(1).abs().lt("1e-9"));
  // Flux itself is not multiplied by the chord: the Amber stream cannot bootstrap.
  assert.equal(E.fluxPS(s).toString(), E.fluxPS(plain).toString());
});

test("intensities stay finite and bounded at googology scale", () => {
  const s = chorded("1e9000");
  s.unlocks = { synthesis: 1, constellation: 1, meridian: 1, reservoir: 1, vigil: 1 };
  s.umbral = 1e300;
  s.flux = Decimal.pow10(D("1e400"));
  for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
    const intensity = E.synthesisIntensity(s, v);
    assert.ok(Number.isFinite(intensity) && intensity >= 0 && intensity <= C.SYNTHESIS_INTENSITY_MAX);
  }
  assert.ok(Number.isFinite(E.synthesisMult(s).toNumber()));
});

// ---- shared live-anchored price and routing --------------------------------

test("charges share one geometric live-anchored price with falling value", () => {
  const s = chorded();
  const anchor = E.synthesisAnchor(s);
  assert.ok(anchor.gte(D(C.SYNTHESIS_AETHER_BASE)));
  let prev = anchor;
  let prevValue = Infinity;
  for (let c = 0; c < C.SYNTHESIS_MAX_CHARGES; c++) {
    s.synthesis = [0, 0, 0, 0].map((_, v) =>
      Math.max(0, Math.min(C.SYNTHESIS_VOICE_MAX_LEVELS, c - v * C.SYNTHESIS_VOICE_MAX_LEVELS)));
    const price = E.synthesisCost(s);
    if (c > 0) assert.equal(price.div(prev).toString(), D(C.SYNTHESIS_CHARGE_MULT).toString());
    const value = C.SYNTHESIS_POWER * 5 / (1 + price.log10().toNumber());
    assert.ok(value < prevValue);
    prevValue = value;
    prev = price;
  }
});

test("one early voice cannot consume the whole ladder", () => {
  const s = chorded("1e9000");
  s.flux = D("1e100");
  for (let n = 0; n < C.SYNTHESIS_VOICE_MAX_LEVELS; n++) {
    assert.equal(E.buySynthesis(s, 2).ok, true);
  }
  assert.equal(E.synthesisLevel(s, 2), C.SYNTHESIS_VOICE_MAX_LEVELS);
  assert.deepEqual(E.buySynthesis(s, 2), { ok: false, reason: "max" });
  assert.equal(E.canSynthesis(s, 2), false);
  assert.equal(E.synthesisCharges(s), C.SYNTHESIS_VOICE_MAX_LEVELS);
  assert.ok(E.synthesisCharges(s) < C.SYNTHESIS_MAX_CHARGES);
  // The remaining charges are still available once the other voices open.
  s.confluence = 1;
  assert.equal(E.buySynthesis(s, 0).ok, true);
  assert.equal(E.synthesisCharges(s), C.SYNTHESIS_VOICE_MAX_LEVELS + 1);
});

test("a purchase is atomic, spends only Aether, and preserves the live shape", () => {
  const s = chorded();
  s.flux = D("1e100");
  const cost = E.synthesisCost(s);
  const flux = s.flux;
  s.aether = cost.div(2);
  assert.deepEqual(E.buySynthesis(s, 2), { ok: false, reason: "aether" });
  assert.equal(s.aether.toString(), cost.div(2).toString());
  assert.equal(E.synthesisLevel(s, 2), 0);
  s.aether = cost;
  assert.equal(E.buySynthesis(s, 2).ok, true);
  assert.equal(s.aether.toString(), "0");
  assert.equal(E.synthesisLevel(s, 2), 1);
  assert.equal(s.flux.toString(), flux.toString());
});

// ---- Eternity gate retirement ---------------------------------------------

test("the first Eternity gate is reachable in a 24-hour run; the deeper jump is intact", () => {
  assert.equal(eternityReqFresh().toString(), D("1e20").toString());
  const s = fresh();
  s.zenithTotal = D("1.7803e20");
  assert.ok(s.zenithTotal.gte(E.eternityReq(s)));
  s.eternity = 1;
  assert.equal(E.eternityReq(s).div(D(C.ETERNITY_REQ_ZENITH_BASE)).toString(),
    D(C.ETERNITY_REQ_MULT).toString());
  assert.ok(Math.abs(C.ETERNITY_GAIN_EXP - 1 / 11) < 1e-12);
});

function eternityReqFresh() {
  return E.eternityReq(fresh());
}

// ---- UI --------------------------------------------------------------------

function stubEl(id = "") {
  const classes = new Set();
  return {
    id, innerHTML: "", textContent: "", dataset: {},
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
        dataset: { tab: m[1] }, classList: { toggle() {} },
      }));
    },
  };
}

const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) els.set(id, stubEl(id));
  return els.get(id);
};
globalThis.document = { getElementById: getEl, addEventListener() {}, querySelectorAll: () => [] };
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

test("Synthesis is a locked teaser until the first Transcendence", () => {
  const html = render(fresh(), "synthesis");
  assert.match(html, /Aetheric Synthesis/);
  assert.match(html, /0\/1 Transcendence/);
  assert.doesNotMatch(html, /data-action="buy-synthesis"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="synthesis"/);
});

test("the earned panel shows four voices, one shared price and one real control", () => {
  const s = chorded("1e400");
  s.flux = D("1e100");
  const html = render(s, "synthesis");
  for (const name of ["Breadth", "Crown", "Depth", "Watch"]) assert.match(html, new RegExp(name));
  assert.match(html, /data-action="buy-synthesis"/);
  assert.match(html, /voices sounding/);
  assert.match(render(s, "permanent"), /data-section="synthesis"/);
});

test("the full voice closes its control and the panel renders at googology scale", () => {
  const s = chorded("1e9000");
  s.synthesis = [5, 5, 5, 5];
  const html = render(s, "synthesis");
  assert.doesNotMatch(html, /data-action="buy-synthesis"/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test("the internal codename and retired ladder controls never reach the game", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*40/i, file);
    assert.doesNotMatch(text, /buy-lens|buy-meridian|buy-reservoir/, file);
  }
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="res-synthesis"/);
  for (const tab of ["synthesis", "permanent", "resets", "records"]) {
    assert.doesNotMatch(render(chorded(), tab), /Expansion\s*40/i, tab);
  }
});
