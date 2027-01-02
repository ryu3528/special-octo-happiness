import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

function earned(level = 6, inscribed = 2) {
  const s = fresh();
  s.conv = 1;
  s.unlocks.continuance = 1;
  s.unlocks.ephemeris = 1;
  s.unlocks.palimpsest = 1;
  if (inscribed >= C.RESIDUE_UNLOCK_PALIMPSEPT) s.unlocks.residue = 1;
  s.continuance = 2;
  s.palimpsest = inscribed;
  s.residue = level;
  return s;
}

function charged(amp = 100, level = 6) {
  const s = earned(level);
  s.amp = amp;
  return s;
}

// ---- schema, migration and validation ------------------------------------

test("v44 adds Residue without adding a reset rung, shop or relay", () => {
  assert.equal(C.SAVE_VERSION, 44);
  const s = fresh();
  assert.equal(s.residue, 0);
  assert.equal(E.UNLOCK_IDS.includes("residue"), true);
  assert.equal(E.unlockLabel("residue"), "Aetheric Residue");
  assert.equal(E.unlockNeed("residue"), "inscribe 2 Palimpsest levels");
  assert.equal(E.RESET_IDS.length, 20);
  assert.equal(E.SHOP_CATALOG.length, 17);
  assert.equal(C.RELAYS.length, 33);
});

test("a v43 payload migrates to v44 with zero residue and preserved inscriptions", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 43;
  old.conv = 1;
  old.continuance = 2;
  old.palimpsest = 3;
  old.unlocks.continuance = 1;
  old.unlocks.palimpsest = 1;
  delete old.residue;
  const step = migrateForTest(old);
  assert.equal(step.v, 44);
  assert.equal(step.residue, 0);
  assert.equal(step.palimpsest, 3);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(E.palimpsestLevel(back), 3);
  assert.equal(E.residueLevel(back), 0);
  assert.equal(E.residueUnlocked(back), true);
});

test("Residue round-trips and clamps a tampered level", () => {
  const s = earned(3);
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(E.residueLevel(back), 3);
  assert.equal(E.residueUnlocked(back), true);

  const raw = JSON.parse(serialize(s));
  raw.residue = 999;
  const clamped = deserialize(JSON.stringify(raw));
  assert.ok(clamped);
  assert.equal(E.residueLevel(clamped), C.RESIDUE_MAX_LEVELS);
  raw.residue = -20;
  const negative = deserialize(JSON.stringify(raw));
  assert.ok(negative);
  assert.equal(E.residueLevel(negative), 0);
});

test("a lone forged flag or residue claim cannot mint Residue progress", () => {
  const raw = JSON.parse(serialize(fresh()));
  raw.residue = 6;
  raw.unlocks.residue = 1;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.residueLevel(back), 0);
  assert.equal(back.unlocks.residue, 0);
  assert.equal(E.residueUnlocked(back), false);

  // One inscription is not enough, even with the disclosure flag set.
  const oneInscription = JSON.parse(serialize(earned(6, 1)));
  const backOne = deserialize(JSON.stringify(oneInscription));
  assert.ok(backOne);
  assert.equal(E.palimpsestLevel(backOne), 1);
  assert.equal(E.residueLevel(backOne), 0);
});

test("legitimate residue survives a deeper reset wiping cycle evidence", () => {
  const raw = JSON.parse(serialize(earned(4, 2)));
  raw.conv = 0;
  raw.axioms = D(0).toJSON();
  raw.axiomTotal = D(0).toJSON();
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(E.palimpsestLevel(back), 2);
  assert.equal(E.residueLevel(back), 4);
  assert.equal(E.residueUnlocked(back), true);
});

// ---- gating, pricing and atomic purchase ----------------------------------

test("Residue stays locked until two Palimpsest inscriptions are installed", () => {
  const locked = fresh();
  assert.equal(E.residueUnlocked(locked), false);
  assert.deepEqual(E.buyResidue(locked), { ok: false, reason: "locked" });

  const oneInscription = earned(0, 1);
  oneInscription.aether = D("1e9999");
  oneInscription.axioms = D("1e9999");
  assert.equal(E.residueUnlocked(oneInscription), false);
  assert.equal(E.canResidue(oneInscription), false);
  assert.deepEqual(E.buyResidue(oneInscription), { ok: false, reason: "locked" });

  // A forged disclosure flag reveals the panel but cannot spend without the
  // inscriptions.
  oneInscription.unlocks.residue = 1;
  assert.equal(E.residueUnlocked(oneInscription), true);
  assert.equal(E.canResidue(oneInscription), false);
  assert.deepEqual(E.buyResidue(oneInscription), { ok: false, reason: "locked" });
  assert.equal(E.residueFraction(oneInscription), 0);
});

test("residue prices are geometric in both currencies and value per level falls", () => {
  const prices = [];
  for (let level = 0; level < C.RESIDUE_MAX_LEVELS; level++) {
    const s = earned(level);
    prices.push(E.residueCost(s));
  }
  for (let level = 0; level < prices.length - 1; level++) {
    assert.ok(prices[level].aether.mul(D(C.RESIDUE_AETHER_MULT)).eq(prices[level + 1].aether));
    assert.ok(prices[level].axioms.mul(D(C.RESIDUE_AXIOM_MULT)).eq(prices[level + 1].axioms));
  }
  let previous = Infinity;
  for (let level = 0; level < prices.length; level++) {
    const value = D(level + 1).mul(D(C.RESIDUE_PER_LEVEL))
      .div(prices[level].aether).log10().toNumber();
    assert.ok(value < previous, `value falls at level ${level}`);
    previous = value;
  }
  const capped = earned(C.RESIDUE_MAX_LEVELS);
  assert.ok(E.residueCost(capped).aether.isZero());
  assert.equal(E.canResidue(capped), false);
});

test("residue purchase is atomic in Aether and Axioms", () => {
  const s = earned(0);
  const cost = E.residueCost(s);
  s.aether = cost.aether.mul(2);
  s.axioms = D(0);
  assert.deepEqual(E.buyResidue(s), { ok: false, reason: "cost" });
  assert.ok(s.aether.eq(cost.aether.mul(2)), "aether is not charged alone");
  assert.equal(E.residueLevel(s), 0);

  s.axioms = cost.axioms;
  const bought = E.buyResidue(s);
  assert.equal(bought.ok, true);
  assert.equal(E.residueLevel(s), 1);
  assert.ok(s.aether.eq(cost.aether));
  assert.ok(s.axioms.isZero());
  assert.equal(s.unlocks.residue, 1);
});

// ---- exact carry, caps, decay and reset scope ------------------------------

test("the residue is an exact floored slice of live Amplifier charge", () => {
  const s = charged(100, 6);
  assert.equal(E.residueCarry(s), 12);
  assert.ok(Math.abs(E.residueFraction(s) - 0.12) < 1e-12);
  assert.ok(E.residueCarry(s) < s.amp);

  const first = charged(100, 1);
  assert.equal(E.residueFraction(first), 0.02);
  assert.equal(E.residueCarry(first), 2);

  assert.equal(E.residueCarry(charged(50, 6)), 6);
  assert.equal(E.residueCarry(charged(8, 6)), 0, "floors leave small stacks with no residue");

  // A preview fraction is clamped instead of trusting the caller.
  assert.equal(E.residueCarry(first, 7), C.RESIDUE_CARRY_MAX);
  assert.equal(E.residueCarry(first, -1), 0);
});

test("the residue cap bounds a single inflated Amplifier stack", () => {
  const s = charged(100000, 6);
  assert.equal(E.residueCarry(s), C.RESIDUE_CARRY_MAX);
});

test("Convergence applies the residue exactly once and an unbought residue decays", () => {
  const s = charged(100, 6);
  s.echoTotal = E.convergenceReq(s);
  assert.equal(E.converge(s).ok, true);
  assert.equal(s.amp, 12);

  // Turn again with no new Amplifier purchases: 12 residues to 1, never holding.
  s.echoTotal = E.convergenceReq(s);
  s.runSeconds = 0;
  assert.equal(E.converge(s).ok, true);
  assert.equal(s.amp, 1);
});

test("only Convergence pays the residue; shallower resets keep the total discharge", () => {
  const s = charged(100, 6);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  assert.equal(s.amp, 0);
});

test("invalid Amplifier stacks never produce negative, NaN or infinite residue", () => {
  for (const bad of [Number.NaN, -4, Number.POSITIVE_INFINITY, 2.5]) {
    const s = charged(bad, 6);
    const carry = E.residueCarry(s);
    assert.ok(Number.isFinite(carry) && carry >= 0, `amp ${bad}`);
    assert.equal(carry, 0);
  }
});

test("residue charge is real Amplifier charge in the incoming run", () => {
  const s = charged(100, 6);
  s.gens[0] = 10;
  const uncharged = { ...s, amp: 0 };
  s.amp = E.residueCarry(s);
  assert.equal(s.amp, 12);
  assert.ok(E.aetherPS(s, 0).gt(E.aetherPS(uncharged, 0)));
  assert.ok(E.fluxPS(s).gt(E.fluxPS(uncharged)));
  // Re-buying from the residue floor costs the next level's price, not level zero's.
  assert.ok(E.ampCost(s).aether.gt(E.ampCost(uncharged).aether));
});

test("tampered Amplifier counters are quarantined by the shared counter guard", () => {
  const s = charged(Number.NaN, 0);
  const clean = charged(0, 0);
  assert.ok(E.ampCost(s).aether.eq(E.ampCost(clean).aether));
  assert.ok(E.ampCost(s).flux.eq(E.ampCost(clean).flux));
  assert.ok(E.globalMult(s, 0).eq(E.globalMult(clean, 0)));
  assert.ok(E.fluxPS(s).eq(E.fluxPS(clean)));

  s.aether = D("1e9999");
  s.flux = D("1e9999");
  assert.equal(E.buyAmp(s).ok, true);
  assert.equal(s.amp, 1);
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

test("Residue is progressively disclosed with a real kindle control", () => {
  const locked = render(fresh(), "residue");
  assert.match(locked, /Aetheric Residue/);
  assert.match(locked, /Palimpsest inscriptions/);
  assert.doesNotMatch(locked, /data-action="buy-residue"/);
  assert.doesNotMatch(render(fresh(), "permanent"), /data-section="residue"/);

  const s = charged(100, 1);
  const html = render(s, "residue");
  assert.match(html, /data-action="buy-residue"/);
  assert.match(html, /Amplifier levels would remain|would remain/);
  assert.match(render(s, "permanent"), /data-section="residue"/);
  assert.equal(getEl("res-residue").classList.contains("hidden"), false);
  assert.match(getEl("residueSub").textContent, /would remain/);
  assert.equal(getEl("res-residue").classList.contains("is-charged"), true);
});

test("the internal codename stays out of game files and reduced motion is honored", () => {
  for (const file of ["../js/ui.js", "../js/main.js", "../index.html", "../css/style.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*44/i, file);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /residue-kindles/);
  assert.match(css, /\.row\[data-layer="residue"\]\.afford\s*\{[^}]*animation: none/s);
});
