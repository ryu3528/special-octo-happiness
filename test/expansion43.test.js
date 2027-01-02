import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earned(level = 6, ward = 2) {
  const s = fresh();
  s.conv = 1;
  s.unlocks.continuance = 1;
  s.unlocks.ephemeris = 1;
  if (ward >= C.PALIMPSEPT_UNLOCK_WARD) s.unlocks.palimpsest = 1;
  s.continuance = ward;
  s.palimpsest = level;
  return s;
}

function inscribedUpg(level = 6) {
  const s = earned(level);
  s.upg[0] = 100;
  s.upg[1] = 10;
  s.upg[2] = 3;
  return s;
}

// ---- schema, migration and validation ------------------------------------

test("v43 adds the Palimpsest without adding a reset rung, shop or relay", () => {
  assert.equal(C.SAVE_VERSION, 43);
  const s = fresh();
  assert.equal(s.palimpsest, 0);
  assert.equal(E.UNLOCK_IDS.includes("palimpsest"), true);
  assert.equal(E.unlockLabel("palimpsest"), "Aetheric Palimpsest");
  assert.equal(E.unlockNeed("palimpsest"), "set 2 Continuance wards");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v42 payload migrates to v43 with zero inscription and preserved wards", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 42;
  old.conv = 1;
  old.continuance = 2;
  old.epochs = 7;
  old.unlocks.continuance = 1;
  delete old.palimpsest;
  const step = migrateForTest(old);
  assert.equal(step.v, 43);
  assert.equal(step.palimpsest, 0);
  assert.equal(step.continuance, 2);
  assert.equal(step.epochs, 7);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.continuanceLevel(back), 2);
  assert.equal(E.palimpsestLevel(back), 0);
  assert.equal(E.palimpsestUnlocked(back), true);
});

test("the Palimpsest round-trips and clamps a tampered level", () => {
  const s = earned(3);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.palimpsestLevel(back), 3);
  assert.equal(E.palimpsestUnlocked(back), true);

  const raw = JSON.parse(serialize(s));
  raw.palimpsest = 999;
  const clamped = deserialize(JSON.stringify(raw));
  assert.ok(clamped);
  assert.equal(E.palimpsestLevel(clamped), C.PALIMPSEPT_MAX_LEVELS);
  raw.palimpsest = -20;
  const negative = deserialize(JSON.stringify(raw));
  assert.ok(negative);
  assert.equal(E.palimpsestLevel(negative), 0);
});

test("a lone forged flag or inscription claim cannot mint Palimpsest progress", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.palimpsest = 6;
  raw.unlocks.palimpsest = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.palimpsestLevel(back), 0);
  assert.equal(back.unlocks.palimpsest, 0);
  assert.equal(E.palimpsestUnlocked(back), false);

  // One ward is not enough, even with the disclosure flag set.
  const oneWard = JSON.parse(serialize(earned(6, 1)));
  const backOne = deserialize(JSON.stringify(oneWard));
  assert.ok(backOne);
  assert.equal(E.continuanceLevel(backOne), 1);
  assert.equal(E.palimpsestLevel(backOne), 0);
});

test("legitimate inscriptions survive a deeper reset wiping cycle evidence", () => {
  const raw = JSON.parse(serialize(earned(4, 2)));
  raw.conv = 0;
  raw.axioms = D(0).toJSON();
  raw.axiomTotal = D(0).toJSON();
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.continuanceLevel(back), 2);
  assert.equal(E.palimpsestLevel(back), 4);
  assert.equal(E.palimpsestUnlocked(back), true);
});

// ---- gating, pricing and atomic purchase ----------------------------------

test("the Palimpsest stays locked until two Continuance wards are installed", () => {
  const locked = fresh();
  assert.equal(E.palimpsestUnlocked(locked), false);
  assert.deepEqual(E.buyPalimpsest(locked), { ok: false, reason: "locked" });

  const oneWard = earned(0, 1);
  oneWard.aether = D("1e9999");
  oneWard.axioms = D("1e9999");
  assert.equal(E.palimpsestUnlocked(oneWard), false);
  assert.equal(E.canPalimpsest(oneWard), false);
  assert.deepEqual(E.buyPalimpsest(oneWard), { ok: false, reason: "locked" });

  // A forged disclosure flag reveals the panel but cannot spend without the ward.
  oneWard.unlocks.palimpsest = 1;
  assert.equal(E.palimpsestUnlocked(oneWard), true);
  assert.equal(E.canPalimpsest(oneWard), false);
  assert.deepEqual(E.buyPalimpsest(oneWard), { ok: false, reason: "locked" });
  assert.equal(E.palimpsestEchoFraction(oneWard), 0);
});

test("inscription prices are geometric in both currencies and value per level falls", () => {
  const prices = [];
  for (let level = 0; level < C.PALIMPSEPT_MAX_LEVELS; level++) {
    const s = earned(level);
    prices.push(E.palimpsestCost(s));
  }
  for (let level = 0; level < prices.length - 1; level++) {
    assert.ok(prices[level].aether.mul(D(C.PALIMPSEPT_AETHER_MULT)).eq(prices[level + 1].aether));
    assert.ok(prices[level].axioms.mul(D(C.PALIMPSEPT_AXIOM_MULT)).eq(prices[level + 1].axioms));
  }
  let previous = Infinity;
  for (let level = 0; level < prices.length; level++) {
    const value = D(level + 1).mul(D(C.PALIMPSEPT_ECHO_PER_LEVEL))
      .div(prices[level].aether).log10().toNumber();
    assert.ok(value < previous, `value falls at level ${level}`);
    previous = value;
  }
  const capped = earned(C.PALIMPSEPT_MAX_LEVELS);
  assert.ok(E.palimpsestCost(capped).aether.isZero());
  assert.equal(E.canPalimpsest(capped), false);
});

test("inscription purchase is atomic in Aether and Axioms", () => {
  const s = earned(0);
  const cost = E.palimpsestCost(s);
  s.aether = cost.aether.mul(2);
  s.axioms = D(0);
  assert.deepEqual(E.buyPalimpsest(s), { ok: false, reason: "cost" });
  assert.ok(s.aether.eq(cost.aether.mul(2)), "aether is not charged alone");
  assert.equal(E.palimpsestLevel(s), 0);

  s.axioms = cost.axioms;
  const bought = E.buyPalimpsest(s);
  assert.equal(bought.ok, true);
  assert.equal(E.palimpsestLevel(s), 1);
  assert.ok(s.aether.eq(cost.aether));
  assert.ok(s.axioms.isZero());
  assert.equal(s.unlocks.palimpsest, 1);
});

// ---- exact echo, caps, decay and reset scope ------------------------------

test("the echo is an exact floored slice of live Upgrade depth, tier by tier", () => {
  const s = inscribedUpg(6);
  const echo = E.palimpsestEcho(s);
  assert.equal(echo.length, C.GEN_COUNT);
  assert.deepEqual(echo.slice(0, 3), [30, 3, 0]);
  assert.ok(Math.abs(E.palimpsestEchoFraction(s) - 0.3) < 1e-12);
  assert.equal(E.palimpsestEchoUnits(s), 33);
  assert.ok(echo.every((n, i) => n >= 0 && n <= (s.upg[i] || 0)));

  const first = inscribedUpg(1);
  assert.equal(E.palimpsestEchoFraction(first), 0.05);
  assert.deepEqual(E.palimpsestEcho(first).slice(0, 3), [5, 0, 0]);

  // A preview fraction is clamped instead of trusting the caller.
  assert.deepEqual(E.palimpsestEcho(first, 7).slice(0, 3), [100, 10, 3]);
  assert.deepEqual(E.palimpsestEcho(first, -1).slice(0, 3), [0, 0, 0]);
});

test("the per-tier echo cap bounds a single inflated stack", () => {
  const s = earned(6);
  s.upg[0] = 100000;
  assert.equal(E.palimpsestEcho(s)[0], C.PALIMPSEPT_ECHO_MAX);
});

test("Convergence applies the echo exactly once and an unbought echo decays", () => {
  const s = inscribedUpg(6);
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.converge(s).ok, true);
  assert.deepEqual(s.upg.slice(0, 3), [30, 3, 0]);

  // Turn again with no new Upgrade purchases: 30 echoes to 9, never holding.
  s.echoTotal = E.convergenceReq(s);
  s.runSeconds = 0;
  assert.equal(E.converge(s).ok, true);
  assert.deepEqual(s.upg.slice(0, 3), [9, 0, 0]);
});

test("only Convergence pays the echo; shallower resets keep the total wipe", () => {
  const s = inscribedUpg(6);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  assert.ok(s.upg.every((n) => n === 0));
});

test("invalid Upgrade stacks never produce negative, NaN or infinite echoes", () => {
  const s = inscribedUpg(6);
  s.upg[0] = Number.NaN;
  s.upg[1] = -4;
  s.upg[2] = Number.POSITIVE_INFINITY;
  const echo = E.palimpsestEcho(s);
  assert.equal(echo.length, C.GEN_COUNT);
  assert.ok(echo.every((n) => Number.isFinite(n) && n >= 0));
  assert.deepEqual(echo.slice(0, 3), [0, 0, 0]);
});

test("echoed levels are real Upgrade depth in the incoming run", () => {
  const echoedState = inscribedUpg(6);
  echoedState.gens[0] = 10;
  const wiped = E.genAetherOutput(
    { ...echoedState, upg: new Array(C.GEN_COUNT).fill(0) }, 0);
  echoedState.upg = E.palimpsestEcho(echoedState);
  const after = E.genAetherOutput(echoedState, 0);
  assert.ok(after.gt(wiped));
  // Re-buying from the echoed floor costs the next level's price, not level zero's.
  assert.ok(E.upgCost(echoedState, 0).gt(
    E.upgCost({ ...echoedState, upg: new Array(C.GEN_COUNT).fill(0) }, 0)));
});

// ---- UI disclosure and source hygiene -------------------------------------

function stubEl(id = "") {
  const classes = new Set();
  return {
    id, innerHTML: "", textContent: "", dataset: {},
    classList: {
      toggle(name, on) {
        const want = on === undefined ? !classes.has(name) : !!on;
        if (want) classes.add(name); else classes.delete(name);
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

test("Palimpsest is progressively disclosed with a real inscription control", () => {
  const locked = render(fresh(), "palimpsest");
  assert.match(locked, /Aetheric Palimpsest/);
  assert.match(locked, /Continuance wards/);
  assert.doesNotMatch(locked, /data-action="buy-palimpsest"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="palimpsest"/);

  const s = inscribedUpg(1);
  const html = render(s, "palimpsest");
  assert.match(html, /data-action="buy-palimpsest"/);
  assert.match(html, /Upgrade levels would echo|would echo/);
  assert.match(render(s, "permanent"), /data-section="palimpsest"/);
  assert.equal(getEl("res-palimpsest").classList.contains("hidden"), false);
  assert.match(getEl("palimpsestSub").textContent, /would echo/);
  assert.equal(getEl("res-palimpsest").classList.contains("is-echoed"), true);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*43/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /palimpsest-inscribe/);
  assert.match(css, /\.row\[data-layer="palimpsest"\]\.afford\s*\{[^}]*animation: none/s);
});
