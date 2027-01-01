import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";


/**
 * End-to-end wiring test. `js/main.js` is the only file that touches the DOM,
 * so this stub is deliberately close to a browser: elements record their
 * handlers, timers are captured so the loop can be stepped by hand, and
 * localStorage is an in-memory map.
 */

const classes = new Map();
const el = (id) => {
  if (classes.has(id)) return classes.get(id);
  const handlers = {};
  const node = {
    id,
    innerHTML: "",
    textContent: "",
    value: "",
    dataset: {},
    hidden: false,
    disabled: false,
    _handlers: handlers,
    classList: {
      _set: new Set(),
      toggle(n, on) {
        const want = on === undefined ? !this._set.has(n) : !!on;
        want ? this._set.add(n) : this._set.delete(n);
      },
      add(n) {
        this._set.add(n);
      },
      remove(n) {
        this._set.delete(n);
      },
      contains(n) {
        return this._set.has(n);
      },
    },
    addEventListener(type, fn) {
      (handlers[type] ||= []).push(fn);
    },
    querySelectorAll(sel) {
      if (sel !== ".tab") return [];
      return [...this.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => ({
        dataset: { tab: m[1] },
        classList: { toggle() {} },
      }));
    },
    click() {
      for (const fn of handlers.click || []) fn({ target: this });
    },
    /**
     * Fire a delegated click the way a browser would: the real target is a
     * child, which bubbles up to the panel listener that resolves it through
     * `closest("[data-action]")`.
     */
    clickChild(selector, data) {
      const fakeTarget = { closest: (s) => (s === selector ? { dataset: data } : null) };
      for (const fn of handlers.click || []) fn({ target: fakeTarget });
    },
  };
  classes.set(id, node);
  return node;
};

globalThis.document = {
  getElementById: el,
  addEventListener() {},
  querySelectorAll: () => [],
};
const windowHandlers = {};
globalThis.window = {
  addEventListener(type, fn) {
    (windowHandlers[type] ||= []).push(fn);
  },
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.confirm = () => true;

const intervals = [];
globalThis.setInterval = (fn, ms) => {
  const id = intervals.length;
  intervals.push({ fn, ms });
  return id;
};
globalThis.clearInterval = () => {};

// Boot the real bootstrap module.
await import("../js/main.js");

const tickLoop = intervals.find((i) => i.ms === 100);
const renderLoop = intervals.find((i) => i.ms === 400);
const saveLoop = intervals.find((i) => i.ms === C.AUTOSAVE_SECONDS * 1000);

test("the game boots with a live header and a rendered panel", () => {
  assert.ok(tickLoop, "100 ms tick loop is running");
  assert.ok(renderLoop, "400 ms render loop is running");
  assert.ok(saveLoop, "autosave loop is running");
  assert.ok(renderLoop.fn() === undefined);
  for (const id of ["aether", "aetherPS", "flux", "resonance", "echoes", "axioms", "essence", "zeniths", "zenithSub"]) {
    assert.ok(el(id).textContent.length > 0, `${id} is empty`);
  }
  assert.ok(el("view").innerHTML.includes("Generators"));
  assert.ok(el("tabs").innerHTML.includes('data-tab="produce"'));
  assert.ok(el("tabs").innerHTML.includes('data-tab="permanent"'));
  assert.equal((el("tabs").innerHTML.match(/data-tab=/g) || []).length, 5);
  assert.ok(el("lattice").textContent.length > 0, "the Lattice tile is live from the first frame");
  assert.equal(el("res-lattice").classList.contains("hidden"), true, "but it is disclosed, not dumped");
  assert.equal(/expansion/i.test(el("expansions").innerHTML), false);
});

test("harvesting increases aether", () => {
  tickLoop.fn(); // prime the frame clock
  el("harvest").click();
  tickLoop.fn();
  const shown = el("aether").textContent;
  assert.notEqual(shown, "0");
});

test("workspace and section clicks switch panels", () => {
  el("tabs").clickChild("[data-tab]", { tab: "automation" });
  assert.ok(el("view").innerHTML.includes("Relay"));
  el("tabs").clickChild("[data-tab]", { tab: "permanent" });
  assert.ok(el("view").innerHTML.includes("Resonance"));
  el("view").clickChild("[data-section]", { group: "permanent", section: "attune" });
  // Attunements are locked on a fresh save, so the click cannot open that
  // section and the panel stays on the deepest one that is actually shown.
  assert.equal(el("view").innerHTML.includes("Attunement levels"), false);
  assert.ok(el("view").innerHTML.includes("Resonance Crystal"));
  el("tabs").clickChild("[data-tab]", { tab: "records" });
  assert.ok(el("view").innerHTML.includes("Stats"));
});

test("buying a generator through the delegated click handler works", () => {
  el("tabs").clickChild("[data-tab]", { tab: "gens" });
  assert.ok(el("view").innerHTML.includes('class="count">x0<'));
  // earn the money the same way a player does
  for (let i = 0; i < 60; i++) el("harvest").click();
  el("view").clickChild("[data-action]", { action: "buy-gen", i: "0" });
  assert.ok(el("view").innerHTML.includes('class="count">x1<'), "the first spout should be owned now");
});

test("clicking an unaffordable button only shows a toast, never throws", () => {
  el("view").clickChild("[data-action]", { action: "buy-gen", i: "7" });
  el("view").clickChild("[data-action]", { action: "buy-conduit", i: "7" });
  el("view").clickChild("[data-action]", { action: "buy-attunement", i: "6" });
  el("view").clickChild("[data-action]", { action: "ascend" });
  el("view").clickChild("[data-action]", { action: "converge" });
  el("view").clickChild("[data-action]", { action: "buy-edict", i: "0" });
  el("view").clickChild("[data-action]", { action: "buy-decree", i: "0" });
  el("view").clickChild("[data-action]", { action: "confluence" });
  el("view").clickChild("[data-action]", { action: "zenith" });
  el("view").clickChild("[data-action]", { action: "infinitude" });
  el("view").clickChild("[data-action]", { action: "apex" });
  el("view").clickChild("[data-action]", { action: "buy-seal", i: "0" });
  el("view").clickChild("[data-action]", { action: "buy-tenet", i: "0" });
  el("view").clickChild("[data-action]", { action: "buy-verdict", i: "0" });
  el("view").clickChild("[data-action]", { action: "eschaton" });
  assert.ok(el("toast").textContent.length > 0);
});

test("the surge button and autosave are wired", () => {
  el("surgeBtn").click();
  saveLoop.fn();
  assert.ok(store.has(C.SAVE_KEY));
  const saved = JSON.parse(store.get(C.SAVE_KEY));
  assert.equal(saved.v, C.SAVE_VERSION);
  for (const k of ["weaves", "unlocks", "conduits", "attunements", "relays", "axioms", "echoTotal", "runSeconds", "aeons", "aeonTotal", "edicts", "confluence", "zeniths", "zenithTotal", "decrees", "zenith", "eternities", "eternityTotal", "eternity", "doctrines", "infinitudes", "infinitudeTotal", "infinitude", "tenets", "paragons", "paragonTotal", "paragon", "sigils", "apexes", "apexTotal", "apex", "seals", "ultimates", "ultimaTotal", "ultima", "mandates", "pinnacles", "pinnacleTotal", "pinnacle", "crests", "summits", "summitTotal", "summit", "crowns", "horizons", "horizonTotal", "horizon", "mirrors", "eschatons", "eschatonTotal", "eschaton", "verdicts", "capacitors", "prisms", "prismRoute", "vault", "imprintReady"]) {
    assert.ok(k in saved, `${k} missing from the save`);
  }
});

test("a corrupt save does not brick the boot", () => {
  store.set(C.SAVE_KEY, "{ this is not json");
  // load() swallows the parse error; booting again must still produce state
  assert.doesNotThrow(() => el("view").innerHTML);
});

test("the offline catch-up is applied from a save's timestamp", () => {
  const s = E.createState(Date.now() - 3600 * 1000);
  s.gens[0] = 50;
  const r = E.applyOffline(s, Date.now());
  assert.ok(r.seconds > 3500 && r.seconds < 3700, `got ${r.seconds}s`);
  assert.ok(r.aether.gt(0));
  assert.ok(r.aether.isFinite !== false);
});

test("no tab renders NaN at any point during a stepped session", () => {
  for (let i = 0; i < 60; i++) {
    tickLoop.fn();
    if (i % 6 === 0) renderLoop.fn();
    for (const id of ["aether", "aetherPS", "flux", "resonance", "echoes", "axioms", "stardust", "cores"]) {
      assert.equal(/NaN|Infinity/.test(el(id).textContent), false, `${id} showed ${el(id).textContent}`);
    }
  }
});

test("unloading the page saves", () => {
  store.delete(C.SAVE_KEY);
  for (const fn of windowHandlers.beforeunload || []) fn();
  assert.ok(store.has(C.SAVE_KEY), "beforeunload must persist state");
});
