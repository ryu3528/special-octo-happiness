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
  s.flux = D(flux);
  s.reservoir = levels;
  return s;
};

// ---- schema ---------------------------------------------------------------

test("v39 adds the permanent Reservoir ladder and reveals the layer", () => {
  assert.ok(C.SAVE_VERSION >= 39);
  const s = fresh();
  assert.equal(s.reservoir, 0);
  assert.equal(E.UNLOCK_IDS.includes("reservoir"), true);
  assert.equal(E.unlockLabel("reservoir"), "Aetheric Reservoir");
  assert.equal(E.unlockNeed("reservoir"), "Transcend once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
});

test("a v38 payload migrates to v39 with the Reservoir ladder inert", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 38;
  delete old.reservoir;
  const step = migrateForTest(old);
  assert.equal(step.v, 39);
  assert.equal(step.reservoir, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.reservoir, 0);
  assert.equal(E.reservoirLevels(back), 0);
});

test("an earned save round-trips its Reservoir ladder", () => {
  const s = impounded("1e120");
  s.aether = E.reservoirCost(s);
  assert.equal(E.buyReservoir(s).ok, true);
  assert.equal(E.buyReservoir(s).ok, false); // one charge per price, no bank left
  s.aether = D("1e300");
  assert.equal(E.buyReservoir(s).ok, true);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.reservoirLevels(back), 2);
  assert.equal(E.reservoirUnlocked(back), true);
});

test("a payload with no Transcendence, Echo record or flag cannot claim levels", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.reservoir = 4;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.reservoir, 0);
  assert.equal(back.unlocks.reservoir, 0);
  assert.equal(E.reservoirUnlocked(back), false);
});

test("the disclosure flag alone preserves levels once a deeper reset wipes the counters", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.unlocks.reservoir = 1;
  raw.reservoir = 3;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.reservoirUnlocked(back), true);
  assert.equal(E.reservoirLevels(back), 3);
});

test("the Reservoir ladder is clamped to its bounded maximum", () => {
  const s = impounded("1e100");
  s.reservoir = 9999;
  assert.equal(E.reservoirLevels(s), C.RESERVOIR_MAX_LEVELS);
  const raw = JSON.parse(serialize(s));
  raw.reservoir = 1e6;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.reservoir, C.RESERVOIR_MAX_LEVELS);
});

// ---- gating ---------------------------------------------------------------

test("the Reservoir is locked until the first Transcendence", () => {
  const s = fresh();
  s.flux = D("1e400");
  s.aether = D("1e400");
  assert.equal(E.reservoirUnlocked(s), false);
  assert.equal(E.reservoirDepth(s), 0);
  assert.equal(E.reservoirMult(s).toString(), "1");
  assert.deepEqual(E.buyReservoir(s), { ok: false, reason: "locked" });
  // A hand-set ladder cannot leak a multiplier out of a locked layer.
  s.reservoir = 3;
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
  s.reservoir = 2;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.reservoirUnlocked(back), true);
  assert.equal(E.reservoirLevels(back), 2);
});

// ---- depth derivation -----------------------------------------------------

test("depth is the Flux bank's log-depth and the multiplier is linear in level x depth", () => {
  const s = impounded("1e100", 2);
  assert.ok(Math.abs(E.reservoirDepth(s) - 100) < 1e-9);
  const mult = E.reservoirMult(s);
  assert.ok(Math.abs(mult.toNumber() - (1 + C.RESERVOIR_POWER * 2 * 100)) < 1e-9);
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
  assert.equal(E.reservoirLevels(s), 3);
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
  const s = impounded("1e9000", C.RESERVOIR_MAX_LEVELS);
  const depth = E.reservoirDepth(s);
  const mult = E.reservoirMult(s);
  assert.ok(Number.isFinite(depth) && depth > 0);
  assert.ok(Number.isFinite(mult.toNumber()));
  // A tampered nested-exponent bank is clamped to the documented depth cap.
  const tampered = impounded("1e100", C.RESERVOIR_MAX_LEVELS);
  tampered.flux = Decimal.pow10(D("1e400"));
  assert.equal(E.reservoirDepth(tampered), C.RESERVOIR_DEPTH_MAX);
  assert.ok(Number.isFinite(E.reservoirMult(tampered).toNumber()));
});

// ---- the Reservoir level ladder -------------------------------------------

test("Reservoir prices grow geometrically on the primary currency only", () => {
  const s = impounded("1e100");
  const first = E.reservoirCost(s);
  assert.equal(first.toString(), D(C.RESERVOIR_AETHER_BASE).toString());
  s.reservoir = 1;
  const second = E.reservoirCost(s);
  assert.equal(second.div(first).toString(), D(C.RESERVOIR_AETHER_MULT).toString());
  s.reservoir = C.RESERVOIR_MAX_LEVELS;
  assert.equal(E.reservoirCost(s).toString(), "0");
  assert.equal(E.canReservoir(s), false);
  assert.deepEqual(E.buyReservoir(s), { ok: false, reason: "max" });
});

test("a Reservoir purchase is atomic and cannot be bought without the price", () => {
  const s = impounded("1e100");
  const cost = E.reservoirCost(s);
  s.aether = cost.div(2);
  assert.deepEqual(E.buyReservoir(s), { ok: false, reason: "aether" });
  assert.equal(s.reservoir, 0);
  assert.equal(s.aether.toString(), cost.div(2).toString());
  s.aether = cost;
  assert.equal(E.buyReservoir(s).ok, true);
  assert.equal(s.reservoir, 1);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.unlocks.reservoir, 1);
  // The level charge never writes Flux: the stockpile is untouched by the price.
  assert.equal(s.flux.toString(), D("1e100").toString());
});

test("level value per price falls as the ladder climbs", () => {
  const s = impounded("1e100");
  const gainPerLevel = C.RESERVOIR_POWER * E.reservoirDepth(s);
  let prev = Infinity;
  for (let lvl = 0; lvl < C.RESERVOIR_MAX_LEVELS; lvl++) {
    const price = E.reservoirCost(s);
    // Each level adds the same depth x power, while the price grows 1e20x,
    // so the multiplier gained per decade of Aether price strictly falls.
    const value = gainPerLevel / (1 + price.log10().toNumber());
    assert.ok(value < prev);
    prev = value;
    s.aether = price;
    assert.equal(E.buyReservoir(s).ok, true);
  }
  assert.equal(s.reservoir, C.RESERVOIR_MAX_LEVELS);
  assert.equal(E.canReservoir(s), false);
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
  assert.doesNotMatch(html, /data-action="buy-reservoir"/);
  const nav = render(fresh(), "permanent");
  assert.doesNotMatch(nav, /data-section="reservoir"/);
});

test("the earned panel shows the impounded depth, the multiplier and one real control", () => {
  const s = impounded("1e100");
  s.aether = D("1e400");
  s.gens[0] = 100;
  const html = render(s, "reservoir");
  assert.match(html, /Flux impounded/);
  assert.match(html, /data-action="buy-reservoir"/);
  assert.match(html, /Depth 100/);
  const nav = render(s, "permanent");
  assert.match(nav, /data-section="reservoir"/);
});

test("the Reservoir control closes at the ladder's cap", () => {
  const s = impounded("1e100", C.RESERVOIR_MAX_LEVELS);
  s.aether = D("1e4000");
  const html = render(s, "reservoir");
  assert.doesNotMatch(html, /data-action="buy-reservoir"/);
  assert.match(html, /ladder is complete/i);
});

test("the panel renders at googology scale without NaN or Infinity", () => {
  const s = impounded("1e9000", C.RESERVOIR_MAX_LEVELS);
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
