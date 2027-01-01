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

const TABS = ["produce", "permanent", "automation", "resets", "records", "gens", "upgs", "conduits", "amps", "flux", "res", "attune", "laws", "vows", "edicts", "accords", "decrees", "doctrines", "tenets", "sigils", "seals", "mandates", "crests", "crowns", "mirrors", "verdicts", "firmamentEdicts", "loomEdicts", "lattice", "tethers", "imprints", "capacitance", "harmonics", "convection", "prisms", "breach"];
const MAIN_TABS = ["produce", "permanent", "automation", "resets", "records"];

test("every tab renders cleanly at the start of the game", () => {
  const s = E.createState(1000);
  for (const tab of TABS) assertClean(render(s, tab), `fresh/${tab}`);
});

test("an uncharged active Prism route reports zero instead of phantom flow", () => {
  const s = E.createState(1000);
  s.realize = 1;
  s.unlocks.prisms = 1;
  s.gens[0] = 100;
  s.gens[1] = 40;
  s.prismRoute = 1;
  const html = render(s, "prisms");
  assertClean(html, "uncharged prism");
  assert.match(html, /Current output: 0 Aether\/s; Charge to activate this route/);
  assert.doesNotMatch(html, /raw Flux\/s becomes/);
});

test("installed Prism routes remain visible and dormant after a reset", () => {
  const s = E.createState(1000);
  s.realize = 1;
  s.unlocks.prisms = 1;
  s.prisms[5] = 3;
  s.prismRoute = 5;
  const html = render(s, "prisms");
  assertClean(html, "dormant prism");
  assert.match(html, /Lv 3 · ACTIVE · DORMANT/);
  assert.match(html, /permanent Lv 3 is preserved/);
  assert.match(html, /Current output: 0 Aether\/s; rebuild both adjacent tiers/);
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
  s.resGens = [8, 3, 1, ...new Array(C.RES_COUNT - 3).fill(0)];
  s.resUpg = [2, 1, ...new Array(C.RES_UPGRADES.length - 2).fill(0)];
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
  s.resGens = [300, 200, 100, 50, 20, 10, ...new Array(C.RES_COUNT - 6).fill(0)];
  s.resUpg = new Array(C.RES_UPGRADES.length).fill(400);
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
  s.paragons = D("1e800");
  s.paragonTotal = D("1e900");
  s.paragon = 2;
  s.sigils = new Array(C.PARAGON_SIGILS.length).fill(900);
  s.apexes = D("1e800");
  s.apexTotal = D("1e900");
  s.apex = 2;
  s.seals = new Array(C.APEX_SEALS.length).fill(900);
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
  const permanent = render(E.createState(1000), "permanent");
  assert.ok(permanent.includes("Resonance Crystal"), "the first section is always on show");
  assert.ok(permanent.includes("Locked · Conduits"), "the next layer is teased, never dumped");
  assert.equal(permanent.includes("Firmament Edicts"), false, "deep shops stay behind their unlock");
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
  assert.equal(getEl("res-apexes").classList.contains("hidden"), true);
  s.apex = 1;
  s.apexes = D(1);
  s.apexTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-apexes").classList.contains("hidden"), false);
});

test("the progression strip discloses earned eras and only the next locked one", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  let html = ui.el.expansions.innerHTML;
  assert.ok(html.includes("Event Horizon"));
  assert.ok(html.includes("Next · Resonance"), "exactly the next era is teased");
  assert.equal(html.includes("Equilibrium"), false, "deep eras stay hidden from new players");
  assert.equal(html.includes("Eternity"), false);
  assert.equal(/expansion/i.test(html), false);
  assert.equal(/\b4\b/.test(html), false, "no version numbers in the strip");
  assert.equal(/\b6\b/.test(html), false, "no version numbers in the strip");
  s.resonance = D(1);
  E.syncUnlocks(s);
  ui.renderView();
  html = ui.el.expansions.innerHTML;
  assert.ok(html.includes("Resonance"), "earned eras persist on screen");
  assert.ok(html.includes("Next · Aetheric Overdrive"), "Transcendence precedes Convergence in the ladder");
  assert.equal(html.includes("Equilibrium"), false);
});

test("the Convergence requirement multiplier reads as a power of ten", () => {
  const s = E.createState(1000);
  s.trans = 1;
  s.echoTotal = D(10);
  const html = render(s, "asc");
  assert.ok(html.includes("1e6x"), "should read 1e6x");
  assert.equal(html.includes("1Mx"), false);
});

test("the Aeon Edict and Confluence panels expose their growth controls", () => {
  const s = E.createState(1000);
  s.confluence = 1;
  s.aeons = D(1);
  s.aeonTotal = D(1);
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
  s.eternity = 1;
  s.eternities = D(1);
  s.eternityTotal = D(1);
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
  s.zenith = 1;
  s.zeniths = D(1);
  s.zenithTotal = D(1);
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

test("the Apex panels expose the deepest growth controls without iteration labels", () => {
  const s = E.createState(1000);
  s.apex = 1;
  s.apexes = D(1);
  s.apexTotal = D(1);
  const seals = render(s, "seals");
  assert.ok(seals.includes("Apex Seals"));
  assert.ok(seals.includes("1e60x"));
  assert.ok(seals.includes("1e42x"));
  assert.ok(seals.includes('data-action="buy-seal"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Apex"));
  assert.ok(resets.includes('data-action="apex"'));
  assert.ok(resets.includes("lifetime Paragons"));
  assert.ok(render(s, "automation").includes("Apex Relay"));
  assert.equal(/expansion/i.test(seals + resets), false);
  assert.equal(/\[\s*14\s*\]/.test(seals + resets), false);
});

test("the Infinitude panels expose growth controls without iteration labels", () => {
  const s = E.createState(1000);
  s.infinitude = 1;
  s.infinitudes = D(1);
  s.infinitudeTotal = D(1);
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

test("the Eschaton panels expose the deepest growth controls without iteration labels", () => {
  const s = E.createState(1000);
  s.eschaton = 1;
  s.eschatons = D(1);
  s.eschatonTotal = D(1);
  const verdicts = render(s, "verdicts");
  assert.ok(verdicts.includes("Eschaton Verdicts"));
  assert.ok(verdicts.includes("1e90x"));
  assert.ok(verdicts.includes("1e72x"));
  assert.ok(verdicts.includes('data-action="buy-verdict"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Eschaton"));
  assert.ok(resets.includes('data-action="eschaton"'));
  assert.ok(resets.includes("lifetime Horizons"));
  assert.ok(render(s, "automation").includes("Eschaton Relay"));
  assert.equal(/expansion/i.test(verdicts + resets), false);
  assert.equal(/\[\s*19\s*\]/.test(verdicts + resets), false);
  // Only the Eschaton section may call itself the deepest reset.
  assert.equal((resets.match(/The deepest reset\./g) || []).length, 1);
});

test("the header discloses Eschatons only after they exist", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-eschatons").classList.contains("hidden"), true);
  s.eschaton = 1;
  s.eschatons = D(1);
  s.eschatonTotal = D(1);
  ui.renderHeader(1000);
  assert.equal(getEl("res-eschatons").classList.contains("hidden"), false);
  assert.equal(getEl("eschatons").textContent, "1.00");
});

test("a locked workspace section cannot be opened and only the next step is teased", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.tab = "permanent";
  ui.renderView();
  const fresh = ui.el.view.innerHTML;
  assert.ok(fresh.includes("Locked · Conduits"), "exactly the next locked layer is named");
  assert.ok(fresh.includes("Next unlocked · <strong>Conduits</strong>"), "and its unlock is named once");
  assert.equal(/Firmament Edicts|Aether Laws|Attunements/.test(fresh), false, "deeper shops stay off screen");

  // Asking for a section the player has not earned falls back to the deepest
  // section that is actually shown instead of leaking locked content.
  ui.sections.permanent = "firmamentEdicts";
  ui.renderView();
  const after = ui.el.view.innerHTML;
  assert.equal(after.includes("Firmament of Abundance"), false);
  assert.equal(ui.sections.permanent, "res");
  assert.ok(after.includes("Resonance Crystal"));
});

test("the reset-readiness chip appears only when a reset is actually ready", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.renderView();
  assert.equal(getEl("readiness").classList.contains("hidden"), true);
  assert.equal(getEl("readiness").textContent, "");

  s.runAether = E.ascensionReq(s);
  ui.renderView();
  assert.equal(getEl("readiness").classList.contains("hidden"), false);
  assert.equal(getEl("readiness").textContent, "Ascension ready");
});

const tetherFixture = () => {
  const s = E.createState(1000);
  s.conv = 1;
  s.weaves = 25;
  s.keystones = 1;
  s.cadences = 1;
  s.anchors = 2;
  s.gens[0] = 100;
  s.gens[1] = 10;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  return s;
};

test("the Tether panel is a locked teaser until earned and hides deeper links", () => {
  const locked = E.createState(1000);
  const lockedUI = new UI(locked, anyAction);
  lockedUI.tab = "tethers";
  lockedUI.renderView();
  assert.match(lockedUI.el.view.innerHTML, /Aetheric Tethers/);
  assert.match(lockedUI.el.view.innerHTML, /0\/2 anchors/);
  assert.doesNotMatch(lockedUI.el.view.innerHTML, /buy-tether/);

  const s = tetherFixture();
  const ui = new UI(s, anyAction);
  ui.tab = "tethers";
  ui.renderView();
  const html = ui.el.view.innerHTML;
  assert.match(html, /Installed links/);
  assert.match(html, /data-action="buy-tether" data-i="1"/);
  assert.equal((html.match(/Next link/g) || []).length, 1, "only the next locked link is teased");
  assert.doesNotMatch(html, /data-action="buy-tether" data-i="2"/);
  assert.doesNotMatch(html, /Expansion\s*\[?25\]?/i);
  assertClean(html, "tethers");
});

test("the Tether panel shows reached links but only teases the first locked link", () => {
  const s = tetherFixture();
  s.gens[0] = 1; // link 1 has no predecessor milestone
  s.gens[1] = 100;
  s.gens[2] = 100; // link 2 is independently eligible and therefore reached
  assert.equal(E.tetherEligible(s, 1), false);
  assert.equal(E.tetherEligible(s, 2), true);
  const ui = new UI(s, anyAction);
  ui.tab = "tethers";
  ui.renderView();
  const html = ui.el.view.innerHTML;
  assert.equal((html.match(/Next link/g) || []).length, 1);
  assert.match(html, /data-action="buy-tether" data-i="2"/);
  assert.doesNotMatch(html, /data-action="buy-tether" data-i="3"/);
});

test("the Tether header tile and progression chip persist after discovery", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-tethers").classList.contains("hidden"), true);
  const earned = tetherFixture();
  earned.tethers[1] = 1;
  ui.state = earned;
  ui.renderHeader(1000);
  assert.equal(getEl("res-tethers").classList.contains("hidden"), false);
  assert.equal(getEl("tethers").textContent, "1 link");
  assert.equal(getEl("tetherSub").textContent, "1/87 levels");
  ui.renderView();
  assert.match(ui.el.expansions.innerHTML, /Aetheric Tethers/);
  assert.doesNotMatch(ui.el.expansions.innerHTML, /Expansion\s*\[?25\]?/i);
});

test("the Harmonics panel is a locked teaser until a Capacitor is charged", () => {
  const fresh = E.createState(1000);
  const lockedUI = new UI(fresh, anyAction);
  lockedUI.tab = "harmonics";
  lockedUI.renderView();
  const locked = lockedUI.el.view.innerHTML;
  assert.match(locked, /Aetheric Harmonics/);
  assert.match(locked, /charge 1 Capacitor/i);
  assert.doesNotMatch(locked, /buy-harmonic/);
  assert.doesNotMatch(freshUI_strip(fresh), /Aetheric Harmonics/);

  const s = E.createState(1000);
  s.weaves = C.CAPACITANCE_UNLOCK_WEAVES;
  s.gens[0] = 25;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.flux = D("1e1000");
  s.resonance = D("1e1000");
  assert.equal(E.buyCapacitor(s, 0).ok, true);
  E.syncUnlocks(s);
  const ui = new UI(s, anyAction);
  ui.tab = "harmonics";
  ui.renderView();
  const html = ui.el.view.innerHTML;
  assert.match(html, /Harmonic Order/);
  assert.match(html, /data-action="buy-harmonic" data-i="0"/);
  assert.match(html, /data-action="buy-harmonic" data-i="1"/);
  assert.match(html, /data-action="buy-harmonic" data-i="2"/);
  assert.doesNotMatch(html, /Expansion\s*\[?28\]?/i);
  assertClean(html, "harmonics");
  assert.match(ui.el.expansions.innerHTML, /Aetheric Harmonics/);
});

test("the Convection panel is a locked teaser until the first Realization", () => {
  const fresh = E.createState(1000);
  const lockedUI = new UI(fresh, anyAction);
  lockedUI.tab = "convection";
  lockedUI.renderView();
  const locked = lockedUI.el.view.innerHTML;
  assert.match(locked, /Aetheric Convection/);
  assert.match(locked, /first time you Realize/i);
  assert.doesNotMatch(locked, /buy-convection/);
  assert.doesNotMatch(freshUI_strip(fresh), /Aetheric Convection/);

  // The header tile and the chip appear together the moment the layer is earned.
  const s = E.createState(1000);
  s.realize = 1;
  s.gens = [60, 0, ...new Array(C.GEN_COUNT - 2).fill(0)];
  s.upg = [12, 0, ...new Array(C.GEN_COUNT - 2).fill(0)];
  s.conduits = [9, 0, ...new Array(C.GEN_COUNT - 2).fill(0)];
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  E.syncUnlocks(s);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-convection").classList.contains("hidden"), false);
  assert.match(getEl("convection").textContent, /^×1\.00$/);
  assert.equal(getEl("convectionSub").textContent, "0 levels");

  ui.tab = "convection";
  ui.renderView();
  const html = ui.el.view.innerHTML;
  assert.match(html, /Stack depth/);
  assert.match(html, /data-action="buy-convection" data-i="0"\s*>Stoke</);
  // Only the next dormant tier is teased, never the whole locked ladder.
  assert.equal((html.match(/Next tier/g) || []).length, 1);
  assert.doesNotMatch(html, /data-action="buy-convection" data-i="5"/);
  assert.doesNotMatch(html, /Expansion\s*\[?29\]?/i);
  assertClean(html, "convection");
  assert.match(ui.el.expansions.innerHTML, /Aetheric Convection/);

  // One purchase moves the header and the row in the same render.
  s.convection[0] = 3;
  ui.state = s;
  ui.renderHeader(1000);
  assert.equal(getEl("convectionSub").textContent, "3 levels");
  ui.renderView();
  const after = ui.el.view.innerHTML;
  assert.match(after, /Lv 3/);
  assert.match(after, /3 levels/);
  assertClean(after, "convection-live");
});

test("the Breach panel is a locked teaser until two Anchors are set", () => {
  const fresh = E.createState(1000);
  const lockedUI = new UI(fresh, anyAction);
  lockedUI.tab = "breach";
  lockedUI.renderView();
  const locked = lockedUI.el.view.innerHTML;
  assert.match(locked, /Growing Breach/);
  assert.match(locked, /two Lattice Anchors/i);
  assert.doesNotMatch(locked, /buy-breach/);
  assert.doesNotMatch(freshUI_strip(fresh), /Growing Breach/);

  // The header tile appears the moment the second Anchor is set.
  const s = E.createState(1000);
  s.anchors = 2;
  s.aether = D("1e1000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.resonance = D("1e1000");
  s.essence = D("1e9");
  s.essenceTotal = D("1e12");
  E.syncUnlocks(s);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-breach").classList.contains("hidden"), false);
  assert.match(getEl("breach").textContent, /^×1\.00$/);
  assert.equal(getEl("breachSub").textContent, "0 conduits");

  ui.tab = "breach";
  ui.renderView();
  const html = ui.el.view.innerHTML;
  assert.match(html, /data-action="buy-breach"/);
  assert.match(html, /Charge/);
  // Only the next dormant conduit is teased, never the whole locked ladder.
  assert.equal((html.match(/Dormant/g) || []).length, 1);
  assert.doesNotMatch(html, /Expansion\s*\[?30\]?/i);
  assertClean(html, "breach");
  assert.match(ui.el.expansions.innerHTML, /Growing Breach/);

  // Installed levels move the header and the rows in the same render.
  s.breaches[0] = 2;
  ui.state = s;
  ui.renderHeader(1000);
  assert.equal(getEl("breachSub").textContent, "2 conduits");
  ui.renderView();
  const after = ui.el.view.innerHTML;
  assert.match(after, /Lv 2/);
  assert.match(after, /2 conduits/);
  assertClean(after, "breach-live");
});

function freshUI_strip(s) {
  const ui = new UI(s, anyAction);
  ui.renderView();
  return ui.el.expansions.innerHTML;
}

test("panel refreshes patch changed rows instead of replacing the whole view", () => {
  const s = E.createState(1000);
  const ui = new UI(s, anyAction);
  const html = ui._gens(0);
  const chunks = html.split(/(?=<div class="row(?:\s|>))/g).filter(Boolean);
  const kids = chunks.map(() => ({ innerHTML: "" }));
  ui.el.view = { innerHTML: "sentinel", children: kids };
  ui._chunks = chunks;
  ui._lastPanel = html;
  const changed = html.replace("x0", "x1");
  ui._patchView(changed);
  assert.equal(ui.el.view.innerHTML, "sentinel", "the full panel was not reassigned");
  assert.equal(kids.filter((kid) => kid.innerHTML).length, 1, "only the changed row was patched");
});


test("Loom content stays hidden until Firmaments are earned, then exposes real controls", () => {
  const fresh = E.createState(1000);
  const freshUI = new UI(fresh, anyAction);
  freshUI.renderHeader(1000);
  assert.equal(getEl("res-loomshards").classList.contains("hidden"), true);
  assert.doesNotMatch(freshUI.el.expansions.innerHTML, /Aetheric Loom/);
  assert.doesNotMatch(render(fresh, "permanent"), /Loom Edicts/);
  assert.doesNotMatch(render(fresh, "automation"), /Loom Relays/);

  const s = E.createState(1000);
  s.firmaments = E.loomReq(s);
  s.firmamentTotal = s.firmaments;
  s.loomshards = D(1);
  s.loomshardTotal = D(1);
  s.loom = 1;
  s.aether = D("1e2000");
  E.syncUnlocks(s);
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  assert.equal(getEl("res-loomshards").classList.contains("hidden"), false);
  assert.equal(getEl("loomshards").textContent, "1.00");
  ui.tab = "permanent";
  ui.sections.permanent = "loomEdicts";
  ui.renderView();
  assert.match(ui.el.view.innerHTML, /Loom Edicts/);
  assert.match(ui.el.view.innerHTML, /data-action="buy-loom-edict"/);
  assert.match(ui.el.view.innerHTML, /row afford/);
  assert.match(render(s, "automation"), /Loom Relays/);
  assert.match(render(s, "automation"), /data-id="loom"/);
  assert.match(render(s, "resets"), /Aetheric Loom/);
  assert.match(render(s, "resets"), /data-action="loom"/);
});

test("Loom disclosure survives the reset and never leaks iteration labels", () => {
  const s = E.createState(1000);
  s.firmamentTotal = E.loomReq(s);
  s.firmaments = s.firmamentTotal;
  assert.equal(E.loom(s).ok, true);
  E.syncUnlocks(s);
  s.loomshards = D(0); // the lifetime record, not the bank, keeps discovery alive
  const ui = new UI(s, anyAction);
  ui.renderHeader(1000);
  ui.renderView();
  assert.equal(getEl("res-loomshards").classList.contains("hidden"), false);
  assert.match(ui.el.expansions.innerHTML, /Aetheric Loom/);
  assert.doesNotMatch(ui.el.expansions.innerHTML + ui.el.tabs.innerHTML + ui.el.view.innerHTML, /expansion/i);
  assert.doesNotMatch(ui.el.expansions.innerHTML + ui.el.tabs.innerHTML + ui.el.view.innerHTML, /Expansion\s*\[?26\]?/i);
});

test("Loom panels render cleanly at googology scale", () => {
  const s = E.createState(1000);
  s.loom = 1000;
  s.loomshards = D("1e100000");
  s.loomshardTotal = D("1e100000");
  s.aether = D("1e100000");
  s.runAether = s.aether;
  s.lifeAether = s.aether;
  s.firmamentTotal = D("1e100000");
  s.firmaments = D("1e100000");
  s.loomEdicts = new Array(C.LOOM_EDICTS.length).fill(20);
  E.syncUnlocks(s);
  for (const tab of TABS) assertClean(render(s, tab), `loom/${tab}`);
});

test("the Imprint Vault is a locked teaser, then exposes one armed conversion", () => {
  const locked = E.createState(1000);
  const lockedHtml = render(locked, "imprints");
  assert.match(lockedHtml, /Imprint Vault/);
  assert.match(lockedHtml, /first Convergence/);
  assert.doesNotMatch(lockedHtml, /data-action="buy-imprint"/);

  const s = E.createState(1000);
  s.conv = 1;
  s.resonance = D("1e300");
  E.syncUnlocks(s);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  const ui = new UI(s, anyAction);
  ui.tab = "imprints";
  ui.renderView();
  ui.renderHeader(1000);
  const html = ui.el.view.innerHTML;
  assert.match(html, /Next Imprint/);
  assert.match(html, /data-action="buy-imprint"/);
  assert.match(html, /row afford/);
  assert.match(html, /role="progressbar"/);
  assert.equal(getEl("res-imprints").classList.contains("hidden"), false);
  assert.match(getEl("imprintSub").textContent, /slot armed/);
  assertClean(html, "imprint-vault");

  assert.equal(E.buyImprint(s).ok, true);
  ui.renderView();
  ui.renderHeader(1000);
  assert.match(ui.el.view.innerHTML, /Reset once to arm the next slot/);
  assert.match(getEl("imprintSub").textContent, /reset to arm/);
  assertClean(ui.el.view.innerHTML, "imprint-vault-after-buy");
});
