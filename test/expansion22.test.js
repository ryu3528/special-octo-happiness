import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A state with `n` weaves already bought, Convergence done and both currencies generous. */
const lattice = (n) => {
  const s = fresh();
  s.conv = C.LATTICE_UNLOCK_CONVERGENCE;
  s.weaves = n;
  s.aether = D("1e1000");
  s.runAether = D("1e1000");
  s.lifeAether = D("1e1000");
  s.resonance = D("1e1000");
  return s;
};

// ---- gating and price -----------------------------------------------------

test("keystones stay locked until the Lattice has been woven 25 times", () => {
  assert.equal(C.KEYSTONE_UNLOCK_WEAVES, 25);
  assert.equal(E.keystonesUnlocked(lattice(24)), false);
  assert.equal(E.keystonesUnlocked(lattice(25)), true);
  assert.equal(E.isUnlocked(lattice(24), "keystones"), false);
  assert.equal(E.isUnlocked(lattice(25), "keystones"), true);
  assert.equal(E.unlockNeed("keystones"), "weave the Lattice 25 times");
  assert.equal(E.unlockLabel("keystones"), "Lattice Keystones");
});

test("a locked keystone refuses and charges nothing", () => {
  const s = lattice(24);
  const before = s.aether.toString();
  assert.equal(E.canKeystone(s), false);
  assert.deepEqual(E.buyKeystone(s), { ok: false, reason: "locked" });
  assert.equal(s.keystones, 0);
  assert.equal(s.aether.toString(), before);
});

test("the first keystone costs ten of the next weave, in both currencies", () => {
  const s = lattice(25);
  const weave = E.weaveCost(s);
  const cost = E.keystoneCost(s);
  assert.equal(cost.aether.toString(), weave.aether.mul(10).toString());
  assert.equal(cost.resonance.toString(), weave.resonance.mul(10).toString());
});

test("each keystone level steps the price up by the same factor, and never falls", () => {
  const s = lattice(25);
  let prev = null;
  for (let k = 0; k < C.KEYSTONE_MAX_LEVELS; k++) {
    s.keystones = k;
    const cost = E.keystoneCost(s);
    if (prev) assert.ok(cost.aether.gt(prev.aether), `level ${k} aether price rises`);
    if (prev) assert.ok(cost.resonance.gt(prev.resonance), `level ${k} resonance price rises`);
    prev = cost;
  }
});

test("keystone prices stay finite and monotone past the googology wall", () => {
  const s = lattice(C.LATTICE_MAX_WEAVES);
  s.keystones = C.KEYSTONE_MAX_LEVELS - 1;
  const cost = E.keystoneCost(s);
  assert.ok(Number.isFinite(cost.aether.e), "the aether price keeps a finite exponent");
  assert.ok(Number.isFinite(cost.resonance.e), "the resonance price keeps a finite exponent");
  assert.ok(cost.aether.gt(E.weaveCost(s).aether), "a keystone still prices above the next weave");
});

// ---- purchases ------------------------------------------------------------

test("a keystone purchase charges both currencies and raises the level by one", () => {
  const s = lattice(25);
  const cost = E.keystoneCost(s);
  const result = E.buyKeystone(s);
  assert.equal(result.ok, true);
  assert.equal(s.keystones, 1);
  assert.equal(s.aether.toString(), D("1e1000").sub(cost.aether).toString());
  assert.equal(s.resonance.toString(), D("1e1000").sub(cost.resonance).toString());
});

test("a keystone purchase is atomic: a short second currency charges neither", () => {
  const s = lattice(25);
  s.resonance = D(1);
  const aether = s.aether.toString();
  assert.deepEqual(E.buyKeystone(s).ok, false);
  assert.equal(s.keystones, 0);
  assert.equal(s.aether.toString(), aether);
  assert.equal(s.resonance.toString(), "1");
});

test("keystones refuse cleanly at the level cap", () => {
  const s = lattice(25);
  s.keystones = C.KEYSTONE_MAX_LEVELS;
  assert.equal(E.canKeystone(s), false);
  const aether = s.aether.toString();
  assert.deepEqual(E.buyKeystone(s), { ok: false, reason: "cap" });
  assert.equal(s.keystones, C.KEYSTONE_MAX_LEVELS);
  assert.equal(s.aether.toString(), aether);
});

test("buying keystones one at a time never overspends or goes negative", () => {
  const s = lattice(25);
  s.aether = D("1e400");
  s.resonance = D("1e400");
  let bought = 0;
  for (let guard = 0; guard < 50; guard++) {
    const r = E.buyKeystone(s);
    if (!r.ok) break;
    bought++;
    assert.ok(!s.aether.isNegative() && !s.resonance.isNegative());
  }
  assert.equal(bought, C.KEYSTONE_MAX_LEVELS);
  assert.ok(s.aether.gte(0));
});

test("hostile keystone counts are clamped, never trusted", () => {
  const s = lattice(25);
  s.keystones = 1e9;
  assert.equal(E.keystonesOf(s), C.KEYSTONE_MAX_LEVELS);
  s.keystones = -4;
  assert.equal(E.keystonesOf(s), 0);
  s.keystones = Number.NaN;
  assert.equal(E.keystonesOf(s), 0);
  s.keystones = "3";
  assert.equal(E.keystonesOf(s), 0);
});

// ---- the rule it rewrites --------------------------------------------------

test("the surcharge threshold starts at the free stack and multiplies per level", () => {
  const s = lattice(25);
  assert.equal(E.keystoneThreshold(s).toString(), D(C.GEN_STACK_FREE_MULT).toString());
  for (let k = 1; k <= C.KEYSTONE_MAX_LEVELS; k++) {
    s.keystones = k;
    const expected = D(C.GEN_STACK_FREE_MULT).mul(D(C.KEYSTONE_THRESHOLD_MULT).pow(k));
    assert.equal(E.keystoneThreshold(s).toString(), expected.toString(), `level ${k}`);
  }
});

test("a keystone relieves the surcharge on deep stacks and leaves shallow ones alone", () => {
  const s = lattice(25);
  s.upg[0] = 3;
  s.conduits[0] = 4;
  const shallow = E.genUnitCost(s, 0).toString();
  s.upg[0] = 60;
  s.conduits[0] = 60;
  const deepBefore = E.genUnitCost(s, 0);
  E.buyKeystone(s);
  const deepAfter = E.genUnitCost(s, 0);
  assert.ok(deepAfter.lt(deepBefore), "a deep unit gets cheaper");
  // Both prices sit above the threshold, so the surcharge is stack / threshold and
  // one level divides it by exactly the threshold step.
  const ratio = deepBefore.div(deepAfter);
  assert.ok(ratio.sub(D(C.KEYSTONE_THRESHOLD_MULT)).abs().lt(D(C.KEYSTONE_THRESHOLD_MULT).mul(1e-9)), `ratio ${ratio}`);
  s.upg[0] = 3;
  s.conduits[0] = 4;
  assert.equal(E.genUnitCost(s, 0).toString(), shallow, "shallow stacks are unchanged");
});

test("keystones never change output, milestone power or the Upgrade step", () => {
  const s = lattice(25);
  s.gens[0] = 40;
  s.upg[0] = 20;
  const outputBefore = E.genAetherOutput(s, 0).toString();
  const powerBefore = E.milestonePower(s).toString();
  const upgradeBefore = E.upgradePower(s).toString();
  s.keystones = C.KEYSTONE_MAX_LEVELS;
  assert.equal(E.genAetherOutput(s, 0).toString(), outputBefore);
  assert.equal(E.milestonePower(s).toString(), powerBefore);
  assert.equal(E.upgradePower(s).toString(), upgradeBefore);
});

test("unit prices still climb with every unit at full keystone strength", () => {
  const s = lattice(25);
  s.upg[0] = 80;
  s.keystones = C.KEYSTONE_MAX_LEVELS;
  let prev = E.genUnitCost(s, 0);
  for (let n = 1; n <= 40; n++) {
    s.gens[0] = n;
    const next = E.genUnitCost(s, 0);
    assert.ok(next.gt(prev), `unit ${n} costs more than unit ${n - 1}`);
    prev = next;
  }
});

test("keystone levels are permanent across resets", () => {
  const s = lattice(30);
  s.keystones = 2;
  s.gens[0] = 10;
  s.runAether = D("1e200");
  s.lifeAether = D("1e200");
  s.aether = D("1e200");
  assert.equal(E.canAscend(s), true, "the reset really fires");
  assert.equal(E.ascend(s, 0).ok, true);
  assert.equal(s.gens[0], 0, "the run is wiped");
  assert.equal(s.keystones, 2, "keystones survive");
  assert.equal(s.weaves, 30, "weaves survive");
});

test("keystones are not a relay: the player buys them, the relays never do", () => {
  assert.equal(C.RELAYS.some((r) => /keystone/i.test(r.id) || /keystone/i.test(r.name)), false);
});

// ---- saves and migration --------------------------------------------------

test("keystone levels round-trip through a save", () => {
  const s = lattice(30);
  s.keystones = 2;
  const raw = serialize(s);
  const payload = JSON.parse(raw);
  assert.equal(payload.v, C.SAVE_VERSION);
  assert.equal(payload.keystones, 2);
  const back = deserialize(raw);
  assert.ok(back);
  assert.equal(back.keystones, 2);
  assert.equal(back.weaves, 30);
});

test("a save that claims keystones without the weaves to earn them loses them", () => {
  const s = lattice(10);
  const payload = JSON.parse(serialize(s));
  payload.keystones = 3;
  const back = deserialize(JSON.stringify(payload));
  assert.ok(back);
  assert.equal(back.keystones, 0);
});

test("a v21 save migrates to v22 with zero keystones and every other field intact", () => {
  const s = lattice(40);
  s.gens[0] = 12;
  s.relays[0] = 1;
  const v22 = JSON.parse(serialize(s));
  const v21 = { ...v22, v: 21 };
  delete v21.keystones;
  const step = migrateForTest(v21);
  assert.equal(step.v, 22);
  assert.equal(step.keystones, 0);
  assert.equal(step.weaves, 40);
  assert.equal(step.gens[0], 12);
  assert.equal(step.relays[0], 1);
  const back = deserialize(JSON.stringify(v21));
  assert.ok(back, "a real v21 payload loads");
  assert.equal(back.keystones, 0);
  assert.equal(back.weaves, 40);
  assert.equal(back.gens[0], 12);
  assert.equal(back.relays[0], 1);
  assert.equal(E.isUnlocked(back, "keystones"), true, "unlock is re-inferred from the weaves");
});

test("a v20 save walks the whole migration chain to the current version", () => {
  const s = fresh();
  s.resGens[0] = 3;
  const v20 = { ...JSON.parse(serialize(s)), v: 20 };
  delete v20.weaves;
  delete v20.unlocks;
  delete v20.keystones;
  const back = deserialize(JSON.stringify(v20));
  assert.ok(back);
  assert.equal(back.weaves, 0);
  assert.equal(back.keystones, 0);
  assert.equal(back.resGens[0], 3);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("migrateForTest applies one step and refuses versions it does not know", () => {
  assert.equal(migrateForTest({ v: 99 }), null);
  assert.equal(migrateForTest({ v: C.SAVE_VERSION }), null);
  assert.equal(migrateForTest(null), null);
  assert.equal(migrateForTest({ v: 21, weaves: 1 }).v, 22);
});

test("a future or garbage version is rejected rather than migrated", () => {
  const s = fresh();
  const future = { ...JSON.parse(serialize(s)), v: C.SAVE_VERSION + 1 };
  assert.equal(deserialize(JSON.stringify(future)), null);
  const junk = { ...JSON.parse(serialize(s)), v: "twenty-two" };
  assert.equal(deserialize(JSON.stringify(junk)), null);
});

// ---- rot removal ----------------------------------------------------------

test("dead helpers stay removed from the engine surface", () => {
  for (const name of ["genStackMult", "accordMods", "shopMods", "buyShopLevel", "relayCost", "resonanceMods"]) {
    assert.equal(E[name], undefined, `${name} is no longer exported`);
  }
  // The shops still expose their public, used names.
  assert.equal(typeof E.buyLaw, "function");
  assert.equal(typeof E.lawMods, "undefined");
});

test("every DOM id in index.html is read by the UI or the wiring", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const js = ["../js/ui.js", "../js/main.js"]
    .map((p) => readFileSync(new URL(p, import.meta.url), "utf8"))
    .join("\n");
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 20);
  const orphans = ids.filter((id) => !js.includes(id));
  assert.deepEqual(orphans, [], `unreferenced ids: ${orphans.join(", ")}`);
});

// ---- Lattice panel gating (DOM-free render of the engine-facing copy) -----

test("the Lattice panel teases keystones with progress until the 25th weave", async () => {
  const { UI } = await loadUI();
  const locked = render(new UI(lattice(12), noop()));
  assert.match(locked, /Lattice Keystone/);
  assert.match(locked, /Locked/);
  assert.match(locked, /12\/25 weaves/);
  assert.doesNotMatch(locked, /buy-keystone/);
});

test("the Lattice panel opens keystones after the 25th weave and badges an affordable one", async () => {
  const { UI } = await loadUI();
  const s = lattice(25);
  const html = render(new UI(s, noop()));
  assert.match(html, /buy-keystone/);
  assert.match(html, /Lv 0\/3/);
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Infinity/);
  assert.equal(E.canKeystone(s), true);
  // Badge: the Lattice section tab shows an affordability dot.
  const ui = new UI(s, noop());
  assert.equal(ui._sectionBadge("permanent", "lattice"), "1");
});

test("the Lattice panel stops offering keystones at the cap", async () => {
  const { UI } = await loadUI();
  const s = lattice(25);
  s.keystones = C.KEYSTONE_MAX_LEVELS;
  const html = render(new UI(s, noop()));
  assert.doesNotMatch(html, /buy-keystone/);
  assert.match(html, /Every keystone is set/);
});

// ---- UI harness -----------------------------------------------------------

let uiModule = null;
async function loadUI() {
  if (uiModule) return uiModule;
  const els = new Map();
  const stub = (id = "") => ({
    id,
    innerHTML: "",
    textContent: "",
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    addEventListener() {},
    querySelectorAll: () => [],
  });
  globalThis.document = {
    getElementById: (id) => {
      if (!els.has(id)) els.set(id, stub(id));
      return els.get(id);
    },
    addEventListener() {},
    querySelectorAll: () => [],
  };
  globalThis.window = { addEventListener() {}, setTimeout, clearTimeout };
  uiModule = await import("../js/ui.js");
  return uiModule;
}

function noop() {
  return new Proxy({}, { get: () => () => {} });
}

/** The Lattice panel's HTML, which is what the player sees in the Permanent tab. */
function render(ui) {
  return ui._lattice(0);
}

test("a payload whose version names an object prototype key is rejected, not looped on", () => {
  // Regression: MIGRATIONS["constructor"] resolved to Object, which returned the
  // payload unchanged and made deserialize spin forever on a hand-edited save.
  for (const v of ["constructor", "__proto__", "toString", "1", 1.5, -1, null, [], {}]) {
    assert.equal(deserialize(JSON.stringify({ v })), null, `version ${JSON.stringify(v)}`);
    assert.equal(migrateForTest({ v }), null, `migrateForTest ${JSON.stringify(v)}`);
  }
});

