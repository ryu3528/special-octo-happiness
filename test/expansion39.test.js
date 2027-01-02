import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D, Decimal } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A run that has earned the Reservoir (first Transcendence) and holds Flux. */
const impounded = (flux = "1e100", levels = 0) => {
  const s = fresh();
  s.trans = C.RESERVOIR_UNLOCK_TRANSCEND;
  s.unlocks.reservoir = 1;
  s.unlocks.synthesis = 1;
  s.flux = D(flux);
  s.synthesis[2] = levels;
  return s;
};

// ---- schema ---------------------------------------------------------------

test("the Reservoir disclosure flag survives a deeper reset", () => {
  assert.ok(C.SAVE_VERSION >= 40);
  const s = fresh();
  assert.equal(E.UNLOCK_IDS.includes("reservoir"), true);
  assert.equal(E.unlockLabel("reservoir"), "Aetheric Reservoir");
  assert.equal(E.unlockNeed("reservoir"), "Transcend once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
  s.unlocks.reservoir = 1;
  s.unlocks.synthesis = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.reservoirUnlocked(back), true);
});

// ---- gating ---------------------------------------------------------------

test("the Reservoir is locked until the first Transcendence", () => {
  const s = fresh();
  s.flux = D("1e400");
  s.aether = D("1e400");
  assert.equal(E.reservoirUnlocked(s), false);
  assert.equal(E.reservoirDepth(s), 0);
  assert.equal(E.reservoirMult(s).toString(), "1");
  assert.equal(E.synthesisVoiceUnlocked(s, 2), false);
  // A hand-set voice cannot leak a multiplier out of a locked layer.
  s.synthesis[2] = 3;
  assert.equal(E.reservoirMult(s).toString(), "1");
});

test("a Transcendence, an Echo record, a persisted flag or the rule each unlock it", () => {
  const transcended = fresh();
  transcended.trans = 1;
  assert.equal(E.reservoirUnlocked(transcended), true);

  const echoTotal = fresh();
  echoTotal.echoTotal = D(2);
  assert.equal(E.reservoirUnlocked(echoTotal), true);

  const echoes = fresh();
  echoes.echoes = D(2);
  assert.equal(E.reservoirUnlocked(echoes), true);

  const flagged = fresh();
  flagged.unlocks.reservoir = 1;
  assert.equal(E.reservoirUnlocked(flagged), true);

  E.syncUnlocks(transcended);
  assert.equal(transcended.unlocks.reservoir, 1);
});

test("the first Transcendence discloses the Reservoir before a deeper reset wipes its counters", () => {
  const s = fresh();
  s.runAether = E.transcendenceReq(s);
  s.cores = D(C.TRANSCEND_MIN_CORES);
  assert.equal(E.canTranscend(s), true);
  assert.equal(E.transcend(s).ok, true);
  assert.equal(s.unlocks.reservoir, 1);
  assert.equal(E.reservoirUnlocked(s), true);
  // A deeper reset wipes the counter and every Echo record, leaving the
  // disclosure flag as the only surviving evidence of the layer.
  s.trans = 0;
  s.echoes = D(0);
  s.echoTotal = D(0);
  assert.equal(E.reservoirUnlocked(s), true);
  s.synthesis[2] = 2;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.reservoirUnlocked(back), true);
  assert.equal(E.synthesisLevel(back, 2), 2);
});

// ---- depth derivation -----------------------------------------------------

test("depth is the Flux bank's log-depth and the multiplier is linear in level x depth", () => {
  const s = impounded("1e100", 2);
  assert.ok(Math.abs(E.reservoirDepth(s) - 100) < 1e-9);
  const mult = E.reservoirMult(s);
  const voice = 1 + C.SYNTHESIS_POWER * 2 * Math.log10(1 + 100);
  assert.ok(Math.abs(mult.toNumber() - voice) < 1e-9);
  assert.ok(mult.gt(1));
  // One more decade of bank adds exactly one depth — never a power of bank.
  s.flux = D("1e101");
  assert.ok(Math.abs(E.reservoirDepth(s) - 101) < 1e-9);
});

test("depth is derived from the live bank, so spending Flux shallows the reservoir", () => {
  const s = impounded("1e100", 3);
  const deep = E.reservoirMult(s);
  assert.ok(deep.gt(1));
  s.flux = s.flux.div(10);
  assert.ok(Math.abs(E.reservoirDepth(s) - 99) < 1e-9);
  assert.ok(E.reservoirMult(s).lt(deep));
  s.flux = D(0);
  assert.equal(E.reservoirDepth(s), 0);
  assert.equal(E.reservoirMult(s).toString(), "1");
  // The permanent ladder survives an empty bank; depth is what comes and goes.
  assert.equal(E.synthesisLevel(s, 2), 3);
});

test("an empty or level-less reservoir never produces a NaN or negative multiplier", () => {
  const empty = impounded("0", 3);
  assert.equal(E.reservoirDepth(empty), 0);
  assert.equal(E.reservoirMult(empty).toString(), "1");
  const levelLess = impounded("1e500", 0);
  assert.equal(E.reservoirDepth(levelLess), 500);
  assert.equal(E.reservoirMult(levelLess).toString(), "1");
  const negative = impounded("1e100", 3);
  negative.flux = D("-5");
  assert.equal(E.reservoirDepth(negative), 0);
  assert.equal(E.reservoirMult(negative).toString(), "1");
});

test("a googology-scale bank never turns the reservoir into Infinity", () => {
  const s = impounded("1e9000", 8);
  const depth = E.reservoirDepth(s);
  const mult = E.reservoirMult(s);
  assert.ok(Number.isFinite(depth) && depth > 0);
  assert.ok(Number.isFinite(mult.toNumber()));
  // A tampered nested-exponent bank is clamped to the documented depth cap.
  const tampered = impounded("1e100", 8);
  tampered.flux = Decimal.pow10(D("1e400"));
  assert.equal(E.reservoirDepth(tampered), C.RESERVOIR_DEPTH_MAX);
  assert.ok(Number.isFinite(E.reservoirMult(tampered).toNumber()));
});

// ---- integration ----------------------------------------------------------

test("the reservoir multiplies Aether and nothing else", () => {
  // Identical ladders, different Reservoir levels: the only difference
  // between the arms is the banked Flux's impounded depth.
  const plain = impounded("1e100", 0);
  const levelled = impounded("1e100", 3);
  plain.gens[0] = 100;
  levelled.gens[0] = 100;
  const ratio = E.aetherPS(levelled, 1000).div(E.aetherPS(plain, 1000));
  const expected = E.reservoirMult(levelled).div(E.reservoirMult(plain));
  assert.ok(ratio.div(expected).sub(1).abs().lt("1e-9"));
  // Flux ignores the reservoir entirely: it cannot bootstrap its own input.
  assert.equal(E.fluxPS(levelled).toString(), E.fluxPS(plain).toString());
});

test("the depth is bank shape, not bank spend: a shallower bank is worth less at the same ladder", () => {
  const deep = impounded("1e200", 3);
  const shallow = impounded("1e100", 3);
  assert.ok(E.reservoirMult(deep).gt(E.reservoirMult(shallow)));
  // Spending Flux through a real purchase can only shallow it, never deepen it.
  const s = impounded("1e100", 3);
  s.gens[0] = 10;
  const before = E.reservoirDepth(s);
  s.flux = D("1e99");
  assert.ok(E.reservoirDepth(s) < before);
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

test("the Reservoir is a locked teaser until the first Transcendence", () => {
  const html = render(fresh(), "reservoir");
  assert.match(html, /Aetheric Reservoir/);
  assert.match(html, /0\/1 Transcendence/);
  assert.doesNotMatch(html, /data-action="buy-synthesis"/);
  const nav = render(fresh(), "permanent");
  assert.doesNotMatch(nav, /data-section="reservoir"/);
});

test("the earned panel shows the impounded depth, the multiplier and one real control", () => {
  const s = impounded("1e100");
  s.aether = D("1e400");
  s.gens[0] = 100;
  const html = render(s, "reservoir");
  assert.match(html, /Flux impounded/);
  assert.match(html, /Depth voice/);
  assert.match(html, /Depth 100/);
  const nav = render(s, "permanent");
  assert.match(nav, /data-section="reservoir"/);
});

test("the panel renders at googology scale without NaN or Infinity", () => {
  const s = impounded("1e9000", 8);
  s.aether = D("1e9000");
  s.gens[0] = 1e12;
  const html = render(s, "reservoir");
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test("the internal iteration codename never reaches the game", () => {
  const files = ["../js/ui.js", "../index.html", "../css/style.css"];
  for (const file of files) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*39/i, file);
  }
  const s = impounded("1e100", 2);
  for (const tab of ["reservoir", "permanent", "resets", "records"]) {
    assert.doesNotMatch(render(s, tab), /Expansion\s*39/i, tab);
  }
});
