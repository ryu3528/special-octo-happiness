import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";

/**
 * Minimal DOM stub. The UI is a plain module with no framework, so a handful of
 * element shims is enough to render every tab in node and assert that nothing
 * leaks `undefined` / `NaN` / `Infinity` into the page.
 */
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
      // only `.tab` is queried; return the tab buttons the UI just wrote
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

const never = () => {
  throw new Error("unexpected global event listener");
};

globalThis.document = {
  getElementById: getEl,
  addEventListener() {},
  querySelectorAll: () => [],
};
globalThis.window = {
  addEventListener() {},
  setTimeout,
  clearTimeout,
};

const { UI } = await import("../js/ui.js");

const anyAction = new Proxy(
  {},
  {
    get: () => () => {},
  }
);

function render(state, tab) {
  const ui = new UI(state, anyAction);
  ui.tab = tab;
  ui.renderView();
  ui.renderHeader(1_000_000);
  return ui.el.view.innerHTML;
}

const BAD = [/\bundefined\b/, /\bNaN\b/, /Infinity/];

function assertClean(html, where) {
  for (const re of BAD) {
    const m = html.match(re);
    assert.equal(m, null, `${where} rendered "${m && m[0]}"`);
  }
  assert.ok(html.length > 0, `${where} rendered an empty panel`);
}

const TABS = ["produce", "permanent", "automation", "resets", "records", "gens", "upgs", "conduits", "amps", "flux", "res", "attune", "laws", "vows", "edicts", "accords", "decrees", "doctrines", "tenets", "canons"];
const MAIN_TABS = ["produce", "permanent", "automation", "resets", "records"];

test("every tab renders cleanly at the start of the game", () => {
  const s = E.createState(1000);
  for (const tab of TABS) assertClean(render(s, tab), `fresh/${tab}`);
});

test("every tab renders cleanly mid-run", () => {
  const s = E.createState(1000);
  s.aether = D("1.5e12");
  s.runAether = D("1.5e12");
  s.gens = [40, 25, 12, 6, 3, 1, ...new Array(C.GEN_COUNT - 6).fill(0)];
  s.upg = [3, 2, 1, 1, ...new Array(C.GEN_COUNT - 4).fill(0)];
  s.amp = 2;
  s.flux = D("1.2e6");
  s.resonance = D("3.4e4");
  s.resGens = [8, 3, 1, 0, 0, 0];
  s.resUpg = [2, 1, 0, 0, 0, 0, 0];
  s.conduits = [4, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)];
  for (const tab of TABS) assertClean(render(s, tab), `mid/${tab}`);
});

test("every tab renders cleanly at googology scale", () => {
  const s = E.createState(1000);
  s.aether = D("1.2e203434");
  s.lifeAether = D("2.4e203434");
  s.runAether = D("1.2e203434");
  s.gens = [5000, 4000, 3000, 2000, 1000, 500, 200, 100, ...new Array(C.GEN_COUNT - 8).fill(0)];
  s.upg = new Array(C.GEN_COUNT).fill(150);
  s.amp = 900;
  s.flux = D("1e5000");
  s.stardust = D("1e9000");
  s.cores = D("1e7000");
  s.echoes = D("1.9e19278");
  s.echoTotal = D("1.2e19278");
  s.axioms = D("1.001e9588");
  s.axiomTotal = D("1.001e10000");
  s.essence = D("1e1200");
  s.essenceTotal = D("1e1500");
  s.novae = D("1e900");
  s.novaTotal = D("1e940");
  s.aeons = D("1e800");
  s.aeonTotal = D("1e900");
  s.confluence = 7;
  s.edicts = new Array(C.AEON_EDICTS.length).fill(1234);
  s.asc = 400;
  s.sing = 300;
  s.trans = 15579;
  s.conv = 5887;
  s.unbind = 120;
  s.realize = 42;
  s.vows = new Array(C.VOWS.length).fill(61);
  s.resonance = D("1e12000");
  s.resGens = [300, 200, 100, 50, 20, 10];
  s.resUpg = new Array(7).fill(400);
  s.conduits = [188500, 10, 6, 5, 1, ...new Array(C.GEN_COUNT - 5).fill(0)];
  s.attunements = new Array(C.ATTUNEMENTS.length).fill(21347);
  s.laws = new Array(C.AETHER_LAWS.length).fill(5432);
  s.accords = new Array(C.LUMINARY_ACCORDS.length).fill(900);
  s.luminaries = D("1e700");
  s.luminaryTotal = D("1e900");
  s.apotheosis = 3;
  s.decrees = new Array(C.ZENITH_DECREES.length).fill(900);
  s.zeniths = D("1e500");
  s.zenithTotal = D("1e700");
  s.zenith = 4;
  s.eternities = D("1e300");
  s.eternityTotal = D("1e500");
  s.eternity = 2;
  s.doctrines = new Array(C.ETERNITY_DOCTRINES.length).fill(900);
  s.infinitudes = D("1e300");
  s.infinitudeTotal = D("1e500");
  s.infinitude = 2;
  s.tenets = new Array(C.INFINITUDE_TENETS.length).fill(900);
  s.continuums = D("1e200");
  s.continuumTotal = D("1e400");
  s.continuum = 2;
  s.canons = new Array(C.CONTINUUM_CANONS.length).fill(900);
  s.relays = new Array(C.RELAYS.length).fill(1);
  s.runSeconds = 90;
  s.playSeconds = 259200;
  s.clicks = 12345;
  for (const tab of TABS) assertClean(render(s, tab), `late/${tab}`);
});

test("the five-workspace navigation replaces the old ten-tab row", () => {
  const ui = new UI(E.createState(1000), anyAction);
  const ids = [...ui.el.tabs.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, MAIN_TABS);
  assert.ok(render(E.createState(1000), "produce").includes("data-section"));
  assert.ok(render(E.createState(1000), "permanent").includes("Aether Laws"));
});

test("the path strip never mentions the internal iteration codename", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  const html = ui.el.expansions.innerHTML + ui.el.tabs.innerHTML;
  assert.equal(/expansion/i.test(html), false, "iteration wording belongs in the docs, not the UI");
  assert.equal(/\[\s*5\s*\]/.test(html), false, "internal iteration number leaked into the UI");
  assert.equal(/\[\s*6\s*\]/.test(html), false, "internal iteration number leaked into the UI");
  assert.equal(/\[\s*7\s*\]/.test(html), false, "internal iteration number leaked into the UI");
});

test("the relay panel explains the minimum run length", () => {
  const s = E.createState(1000);
  const html = render(s, "relays");
  assert.ok(html.includes(String(C.RELAY_MIN_RUN_SECONDS)), "relay hint should state the wait");
});

test("locked tabs still explain what unlocks them", () => {
  const s = E.createState(1000);
  for (const tab of ["attune", "relays", "asc"]) {
    const html = render(s, tab);
    assertClean(html, `locked/${tab}`);
    assert.ok(html.length > 40);
  }
});

test("the header hides currencies that do not exist yet", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-stardust").classList.contains("hidden"), true);
  assert.equal(getEl("res-echoes").classList.contains("hidden"), true);
  assert.equal(getEl("res-axioms").classList.contains("hidden"), true);
  assert.equal(getEl("res-essence").classList.contains("hidden"), true);
  assert.equal(getEl("res-aeons").classList.contains("hidden"), true);
  assert.equal(getEl("res-zeniths").classList.contains("hidden"), true);
  s.conv = 1;
  s.axioms = D(1);
  s.axiomTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-axioms").classList.contains("hidden"), false);
  s.unbind = 1;
  s.essence = D(1);
  s.essenceTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-essence").classList.contains("hidden"), false);
  assert.equal(getEl("res-novae").classList.contains("hidden"), true);
  s.realize = 1;
  s.novae = D(1);
  s.novaTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-novae").classList.contains("hidden"), false);
  s.confluence = 1;
  s.aeons = D(1);
  s.aeonTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-aeons").classList.contains("hidden"), false);
  s.zenith = 1;
  s.zeniths = D(1);
  s.zenithTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-zeniths").classList.contains("hidden"), false);
  assert.equal(getEl("res-eternities").classList.contains("hidden"), true);
  s.eternity = 1;
  s.eternities = D(1);
  s.eternityTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-eternities").classList.contains("hidden"), false);
  assert.equal(getEl("res-infinitudes").classList.contains("hidden"), true);
  s.infinitude = 1;
  s.infinitudes = D(1);
  s.infinitudeTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-infinitudes").classList.contains("hidden"), false);
  assert.equal(getEl("res-continuums").classList.contains("hidden"), true, "Continuums appear only at the new depth");
  s.continuum = 1;
  s.continuums = D(1);
  s.continuumTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-continuums").classList.contains("hidden"), false);
  assert.ok(getEl("continuums").textContent.length > 0);
  assert.ok(getEl("continuumSub").textContent.startsWith("total"));
});

test("the Horizon tier is listed in the expansion strip, with no version number", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  const html = ui.el.expansions.innerHTML;
  assert.ok(html.includes("Horizon"));
  assert.ok(html.includes("Equilibrium"));
  assert.ok(html.includes("Confluence"));
  assert.ok(html.includes("Eternity"));
  assert.equal(/expansion/i.test(html), false);
  assert.equal(/\b4\b/.test(html), false, "no version numbers in the strip");
  assert.equal(/\b6\b/.test(html), false, "no version numbers in the strip");
});

test("the Convergence requirement multiplier reads as a power of ten", () => {
  const html = render(E.createState(1000), "asc");
  assert.ok(html.includes("1e6x"), "should read 1e6x");
  assert.equal(html.includes("1Mx"), false);
});

test("the Aeon Edict and Confluence panels expose their growth controls", () => {
  const s = E.createState(1000);
  const edicts = render(s, "edicts");
  assert.ok(edicts.includes("Aeon Edicts"));
  assert.ok(edicts.includes("1e30x"));
  assert.ok(edicts.includes("1e12x"));
  assert.ok(edicts.includes('data-action="buy-edict"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Confluence"));
  assert.ok(resets.includes('data-action="confluence"'));
  assert.ok(resets.includes("lifetime Novae"));
});

test("the Eternity panels expose the deepest growth controls without iteration labels", () => {
  const s = E.createState(1000);
  const doctrines = render(s, "doctrines");
  assert.ok(doctrines.includes("Eternity Doctrines"));
  assert.ok(doctrines.includes("1e42x"));
  assert.ok(doctrines.includes("1e24x"));
  assert.ok(doctrines.includes('data-action="buy-doctrine"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Eternity"));
  assert.ok(resets.includes('data-action="eternity"'));
  assert.ok(resets.includes("lifetime Zeniths"));
  assert.equal(/expansion/i.test(doctrines + resets), false);
});

test("the Zenith panels expose the final growth controls without iteration labels", () => {
  const s = E.createState(1000);
  const decrees = render(s, "decrees");
  assert.ok(decrees.includes("Zenith Decrees"));
  assert.ok(decrees.includes("1e36x"));
  assert.ok(decrees.includes("1e18x"));
  assert.ok(decrees.includes('data-action="buy-decree"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Zenith"));
  assert.ok(resets.includes('data-action="zenith"'));
  assert.ok(resets.includes("lifetime Luminaries"));
  assert.equal(/expansion/i.test(decrees + resets), false);
});

test("the Infinitude panels expose growth controls without iteration labels", () => {
  const s = E.createState(1000);
  const tenets = render(s, "tenets");
  assert.ok(tenets.includes("Infinitude Tenets"));
  assert.ok(tenets.includes("1e48x"));
  assert.ok(tenets.includes("1e30x"));
  assert.ok(tenets.includes('data-action="buy-tenet"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Infinitude"));
  assert.ok(resets.includes('data-action="infinitude"'));
  assert.ok(resets.includes("lifetime Eternities"));
  assert.equal(/expansion/i.test(tenets + resets), false);
  assert.equal(/\[\s*11\s*\]/.test(tenets + resets), false);
});

test("the Continuum panels expose growth controls without iteration labels", () => {
  const s = E.createState(1000);
  const canons = render(s, "canons");
  assert.ok(canons.includes("Continuum Canons"));
  assert.ok(canons.includes("1e54x"));
  assert.ok(canons.includes("1e36x"));
  assert.ok(canons.includes('data-action="buy-canon"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Continuum"));
  assert.ok(resets.includes('data-action="continuum"'));
  assert.ok(resets.includes("lifetime Infinitudes"));
  assert.equal(/expansion/i.test(canons + resets), false);
  assert.equal(/\[\s*12\s*\]/.test(canons + resets), false);
});

test("the automation panel lists the Steward Relay", () => {
  const html = render(E.createState(1000), "relays");
  assert.ok(html.includes("Steward Relay"));
  assert.ok(html.includes('data-action="buy-relay"'));
  assert.equal(/expansion/i.test(html), false);
});

test("the panel is only rebuilt when its markup actually changes", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.tab = "gens";
  ui.renderView();
  const first = ui.el.view.innerHTML;
  assert.ok(first.includes("Generators"));
  // Same state, same markup: the DOM string must be left untouched.
  ui.el.view.innerHTML = "SENTINEL";
  ui.renderView();
  assert.equal(ui.el.view.innerHTML, "SENTINEL", "an unchanged panel is not rebuilt");
  // A purchase changes the markup, so the panel is rebuilt.
  s.gens[0] = 1;
  ui.renderView();
  assert.ok(ui.el.view.innerHTML.includes('class="count">x1<'));
});
