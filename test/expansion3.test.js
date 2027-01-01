import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);

// ---- Conduits --------------------------------------------------------------

test("conduit unit cost grows by the configured multiplier per level", () => {
  const s = fresh();
  const a = E.conduitUnitCost(s, 0);
  s.conduits[0] = 3;
  const b = E.conduitUnitCost(s, 0);
  assert.ok(Math.abs(b.div(a).toNumber() / Math.pow(C.CONDUIT_COST_MULT, 3) - 1) < 1e-9);
  assert.ok(E.conduitBulkCost(s, 0, 1).div(b).sub(1).abs().lt(1e-9));
});

test("conduits multiply their own generator and nothing else", () => {
  const s = fresh();
  s.gens = [100, ...new Array(C.GEN_COUNT - 1).fill(0)];
  const before = E.aetherPS(s, 1000);
  s.conduits[0] = 2;
  assert.equal(E.aetherPS(s, 1000).div(before).toString(), D(C.CONDUITS[0].power ** 2).toString());
  // a conduit on another (empty) generator changes nothing
  s.conduits[1] = 5;
  s.conduits[0] = 2;
  assert.equal(E.aetherPS(s, 1000).div(before).toString(), D(C.CONDUITS[0].power ** 2).toString());
});

test("conduits boost the flux of their own generator", () => {
  const s = fresh();
  s.gens[3] = 10;
  const before = E.fluxPS(s);
  s.conduits[3] = 4;
  const after = E.fluxPS(s);
  assert.equal(after.div(before).toString(), D(C.CONDUITS[3].fluxPower ** 4).toString());
});

test("buying a conduit spends aether and fails cleanly without funds", () => {
  const s = fresh();
  s.aether = D(0);
  assert.equal(E.buyConduit(s, 0).ok, false);
  assert.equal(s.conduits[0], 0);
  s.aether = E.conduitUnitCost(s, 0);
  assert.ok(E.buyConduit(s, 0).ok);
  assert.equal(s.conduits[0], 1);
  assert.equal(s.aether.toString(), "0", "an exact purchase must leave exactly zero, never dust");
});

test("conduit max-buy never overspends and is exact", () => {
  const s = fresh();
  s.aether = D(1e40);
  const k = E.maxAffordableConduit(s, 2);
  assert.ok(k > 0);
  assert.ok(E.conduitBulkCost(s, 2, k).lte(s.aether));
  assert.ok(E.conduitBulkCost(s, 2, k + 1).gt(s.aether));
  assert.ok(E.buyConduitMax(s, 2).ok);
  assert.equal(s.conduits[2], k);
  assert.ok(s.aether.gte(0));
});

test("conduit cost growth outruns its payoff (anti-runaway)", () => {
  const c = C.CONDUITS[0];
  assert.ok(C.CONDUIT_COST_MULT > c.power, "aether cost must outgrow aether power");
  assert.ok(C.CONDUIT_COST_MULT > c.fluxPower, "aether cost must outgrow flux power");
  // Conduits are a *permanent* multiplier: with fixed resources you can only
  // buy a finite, logarithmically growing number of levels.
  const s = fresh();
  s.gens[0] = 1000;
  const base = E.aetherPS(s, 0);
  s.aether = D(1e60);
  E.buyConduitMax(s, 0);
  const grown = E.aetherPS(s, 0);
  assert.ok(grown.gt(base));
  // ...and 1e60 more aether buys only log12(1e60) more levels.
  const level1 = s.conduits[0];
  s.aether = D(1e120);
  E.buyConduitMax(s, 0);
  const level2 = s.conduits[0];
  assert.ok(level2 > level1);
  assert.ok(level2 - level1 <= 60, `expected a sub-linear level gain, got ${level2 - level1}`);
});

test("conduits survive every reset layer", () => {
  const s = fresh();
  s.conduits = [3, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)];
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascend(s).ok);
  assert.deepEqual(s.conduits, [3, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)]);

  s.stardust = D(C.SING_MIN_STARDUST);
  s.cores = D(1);
  s.runAether = E.singularityReq(s);
  assert.ok(E.singularity(s).ok);
  assert.deepEqual(s.conduits, [3, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)]);

  s.cores = D(C.TRANSCEND_MIN_CORES);
  s.runAether = E.transcendenceReq(s);
  assert.ok(E.transcend(s).ok);
  assert.deepEqual(s.conduits, [3, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)]);

  s.echoTotal = E.convergenceReq(s);
  assert.ok(E.converge(s).ok);
  assert.deepEqual(s.conduits, [3, 2, 1, ...new Array(C.GEN_COUNT - 3).fill(0)]);
});

test("conduitValue ranks productive generators above idle ones", () => {
  const s = fresh();
  s.gens = [10, ...new Array(C.GEN_COUNT - 1).fill(0)];
  assert.ok(E.conduitValue(s, 0).gt(0));
  assert.equal(E.conduitValue(s, 1).toString(), "0");
});

test("conduit indices are validated", () => {
  const s = fresh();
  assert.throws(() => E.conduitUnitCost(s, -1), RangeError);
  assert.throws(() => E.conduitValue(s, 99), RangeError);
  assert.throws(() => E.buyConduit(s, 1.5), RangeError);
});

// ---- Attunements -----------------------------------------------------------

test("attunement costs grow 8x per level and are paid from banked Echoes", () => {
  const s = fresh();
  const c0 = E.attuCost(s, 0);
  s.attunements[0] = 2;
  assert.equal(E.attuCost(s, 0).div(c0).toString(), D(C.ATTUNEMENT_COST_MULT ** 2).toString());

  s.attunements[0] = 0;
  s.echoes = D(3);
  assert.equal(E.buyAttunement(s, 0).ok, false);
  s.echoes = D(4);
  assert.ok(E.buyAttunement(s, 0).ok);
  assert.equal(s.echoes.toString(), "0");
  assert.equal(s.attunements[0], 1);
});

test("spending Echoes never weakens the permanent Echo multiplier", () => {
  const s = fresh();
  s.gens[0] = 100;
  s.echoes = D(1e6);
  s.echoTotal = D(1e6);
  const before = E.globalMult(s, 1000);
  assert.ok(E.buyAttunement(s, 0).ok);
  // the aether attunement only adds, and lifetime Echoes are untouched
  assert.equal(s.echoTotal.toString(), D(1e6).toString());
  assert.ok(E.globalMult(s, 1000).gte(before));
});

test("each attunement feeds a real production path", () => {
  const s = fresh();
  s.gens = [100, 100, 100, 100, 100, 100, 100, 100, ...new Array(C.GEN_COUNT - 8).fill(0)];
  s.resGens[0] = 10;
  const base = {
    aether: E.aetherPS(s, 0),
    flux: E.fluxPS(s),
    resonance: E.resonancePS(s),
    condense: E.condenseGain(s, 0),
  };
  for (let i = 0; i < C.ATTUNEMENTS.length; i++) s.attunements[i] = 1;
  assert.ok(E.aetherPS(s, 0).gt(base.aether));
  assert.ok(E.fluxPS(s).gt(base.flux));
  assert.ok(E.resonancePS(s).gt(base.resonance));
  assert.ok(E.condenseGain(s, 0).gt(base.condense));
});

test("attunement powers always stagnate against their cost", () => {
  for (const a of C.ATTUNEMENTS) {
    assert.ok(C.ATTUNEMENT_COST_MULT > a.power, `${a.id} must stagnate`);
    assert.ok(a.power > 1);
  }
});

test("stardust/cores/echo attunements raise prestige gains without overshoot feedback", () => {
  const s = fresh();
  s.asc = 8; // keep the threshold-derived gain above 1 so `floor` is not the limit
  s.trans = 5;
  const baseStardust = E.ascensionGain(s);
  s.attunements = new Array(C.ATTUNEMENTS.length).fill(0);
  s.attunements[4] = 2; // stardust attunement
  const toward = E.ascensionGain(s).div(baseStardust).toNumber();
  assert.ok(Math.abs(toward / C.ATTUNEMENTS[4].power ** 2 - 1) < 1e-3, `got ${toward}`);
  s.attunements[4] = 0;

  s.cores = D(1);
  const baseEcho = E.transcendenceGain(s);
  s.attunements[6] = 1;
  const echoMult = E.transcendenceGain(s).div(baseEcho).toNumber();
  assert.ok(Math.abs(echoMult / C.ATTUNEMENTS[6].power - 1) < 1e-3, `got ${echoMult}`);
});

// ---- Convergence -----------------------------------------------------------

test("convergence requires the lifetime Echo threshold, not the banked balance", () => {
  const s = fresh();
  s.echoTotal = E.convergenceReq(s);
  s.echoes = D(0); // everything spent in the Attunement shop
  assert.equal(E.canConverge(s), true);
});

test("convergence gain ignores overshoot and scales 1e6x per level", () => {
  const s = fresh();
  const g0 = E.convergenceGain(s);
  assert.equal(g0.toString(), "1");
  s.echoTotal = E.convergenceReq(s).mul(1e40); // massive overshoot
  assert.equal(E.convergenceGain(s).toString(), "1");
  s.conv = 1;
  s.echoTotal = D(0);
  assert.equal(E.convergenceReq(s).div(C.CONVERGE_REQ_ECHO_BASE).toString(), D(C.CONVERGE_REQ_MULT).toString());
});

test("convergence wipes the lower currencies but keeps permanents", () => {
  const s = fresh();
  s.echoTotal = E.convergenceReq(s);
  s.echoes = D(50);
  s.stardust = D(1e9);
  s.cores = D(1e6);
  s.asc = 4;
  s.sing = 3;
  s.trans = 7;
  s.aether = D(1e30);
  s.gens[0] = 9;
  s.resGens[0] = 2;
  s.resonance = D(1234);
  s.resUpg[0] = 3;
  s.conduits[0] = 5;
  s.attunements[0] = 2;
  s.relays[0] = 1;
  const r = E.converge(s);
  assert.ok(r.ok);
  assert.equal(r.gain.toString(), "1");
  assert.equal(s.axioms.toString(), "1");
  assert.equal(s.conv, 1);
  // wiped
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.flux.toString(), "0");
  assert.equal(s.runAether.toString(), "0");
  assert.equal(s.stardust.toString(), "0");
  assert.equal(s.cores.toString(), "0");
  assert.equal(s.echoes.toString(), "0");
  assert.equal(s.echoTotal.toString(), "0");
  assert.equal(s.gens[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.asc, 0);
  assert.equal(s.sing, 0);
  // permanent. The Transcendence counter is kept on purpose: the layer is tuned
  // so each Convergence is paid for by a fixed number of extra ladder levels.
  assert.equal(s.resonance.toString(), "1234");
  assert.equal(s.resUpg[0], 3);
  assert.equal(s.conduits[0], 5);
  assert.equal(s.attunements[0], 2);
  assert.equal(s.relays[0], 1);
  assert.equal(s.trans, 7);
});

test("axioms multiply all aether production", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.aetherPS(s, 1000);
  s.axioms = D(1);
  assert.equal(
    E.aetherPS(s, 1000).div(base).toString(),
    D(Math.pow(2, C.CONVERGE_MULT_EXP)).toString()
  );
});

test("convergence cannot be triggered below its requirement", () => {
  const s = fresh();
  s.echoTotal = E.convergenceReq(s).div(10);
  assert.equal(E.canConverge(s), false);
  assert.equal(E.converge(s).ok, false);
  assert.equal(s.conv, 0);
});

// ---- Relays / automation ---------------------------------------------------

test("relays are bought with their currency and only once", () => {
  const s = fresh();
  const r = C.RELAYS.find((x) => x.currency === "resonance");
  s.resonance = D(r.cost - 1);
  assert.equal(E.buyRelay(s, r.id).ok, false);
  s.resonance = D(r.cost);
  assert.ok(E.buyRelay(s, r.id).ok);
  assert.equal(s.resonance.toString(), "0");
  assert.equal(E.relayOwned(s, r.id), true);
  s.resonance = D(r.cost * 10);
  assert.equal(E.buyRelay(s, r.id).ok, false); // already owned
  assert.equal(s.resonance.toString(), D(r.cost * 10).toString());
});

test("automation does nothing without relays", () => {
  const s = fresh();
  s.gens[0] = 5;
  s.aether = D(1e12);
  const before = s.aether.toString();
  assert.equal(E.runAutomation(s, 1000), 0);
  assert.equal(s.aether.toString(), before);
});

test("the priming relay escapes the post-reset zero-income deadlock", () => {
  const s = fresh();
  const prime = C.RELAYS.find((x) => x.id === "prime");
  s.resonance = D(prime.cost);
  assert.ok(E.buyRelay(s, "prime").ok);
  // A fresh run: no generators, no production, no aether.
  assert.equal(s.gens.every((g) => g === 0), true);
  assert.equal(E.aetherPS(s, 1000).toString(), "0");
  E.runAutomation(s, 1000);
  assert.ok(s.aether.gte(D(C.GENERATORS[0].baseCost)), "must be able to afford the first generator");
});

test("the fabrication relay buys generators once it can", () => {
  const s = fresh();
  s.resonance = D(C.RELAYS.find((x) => x.id === "gen").cost);
  E.buyRelay(s, "gen");
  s.aether = D(1000);
  E.runAutomation(s, 1000);
  assert.ok(s.gens.some((g) => g > 0));
  assert.ok(s.aether.lt(D(1000)));
});

test("reset relays respect the minimum run age", () => {
  const s = fresh();
  s.resonance = D(C.RELAYS.find((x) => x.id === "ascend").cost);
  s.echoes = D(C.RELAYS.find((x) => x.id === "ascend").cost);
  assert.ok(E.buyRelay(s, "ascend").ok);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS - 1;
  assert.equal(E.runAutomation(s, 1000), 0);
  assert.equal(s.asc, 0);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  assert.equal(E.runAutomation(s, 1000), 1);
  assert.equal(s.asc, 1);
});

test("a shallower relay never resets while a deeper reset is available", () => {
  const s = fresh();
  s.resonance = D(C.RELAYS.find((x) => x.id === "ascend").cost);
  E.buyRelay(s, "ascend");
  // A Transcendence is ready, but its relay is not installed: the automation
  // must leave the run alone instead of ascending and wiping the run.
  s.cores = D(1);
  s.runAether = E.transcendenceReq(s);
  s.runSeconds = 1e6;
  E.runAutomation(s, 1000);
  assert.equal(s.trans, 0, "transcendence relay is missing: must not auto-transcend");
  assert.equal(s.asc, 0, "must not ascend underneath a ready Transcendence");
});

test("automation is stable over many ticks (no NaN, no negative balances)", () => {
  const s = fresh();
  s.resonance = D(1e9);
  s.echoes = D(1e9);
  for (const r of C.RELAYS) E.buyRelay(s, r.id);
  let now = 1000;
  for (let i = 0; i < 5000; i++) {
    now += 100;
    E.tick(s, 0.1, now);
    E.runAutomation(s, now);
    assert.ok(!s.aether.isNegative(), `aether went negative at tick ${i}`);
    assert.ok(!s.flux.isNegative(), `flux went negative at tick ${i}`);
    assert.ok(!s.resonance.isNegative(), `resonance went negative at tick ${i}`);
    assert.ok(Number.isFinite(s.aether.m) && Number.isFinite(s.aether.e ?? 0));
  }
  assert.ok(s.lifeAether.gt(0));
});

// ---- persistence -----------------------------------------------------------

test("v3 saves round-trip every new field", () => {
  const s = fresh();
  s.echoes = D(55);
  s.echoTotal = D(77);
  s.axioms = D(12);
  s.conv = 3;
  s.conduits = [1, 2, 3, 4, 5, 6, 7, 8, ...new Array(C.GEN_COUNT - 8).fill(0)];
  s.attunements = [1, 2, 3, 4, 5, 6, 7];
  // Relays gated by disclosure are zeroed on load when their prerequisites are
  // unmet. Key the sanitized set by relay id so later inserted relays (Seeding,
  // Tidal) cannot silently shift which slots the fixture expects to survive.
  const sanitizedIds = new Set(["harmonic", "seed", "tide", "convection", "breach", "loom"]);
  const relayPattern = C.RELAYS.map((r, i) => (sanitizedIds.has(r.id) ? 0 : i % 2 === 0 ? 1 : 0));
  s.relays = relayPattern;
  s.runSeconds = 42;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.echoes.toString(), "55");
  assert.equal(back.echoTotal.toString(), "77");
  assert.equal(back.axioms.toString(), "12");
  assert.equal(back.conv, 3);
  assert.deepEqual(back.conduits, [1, 2, 3, 4, 5, 6, 7, 8, ...new Array(C.GEN_COUNT - 8).fill(0)]);
  assert.deepEqual(back.attunements, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(back.relays, relayPattern);
  assert.equal(back.runSeconds, 42);
});

test("v2 saves migrate forward with Echoes becoming lifetime Echoes", () => {
  const v2 = {
    v: 2,
    aether: "500",
    flux: "10",
    resonance: "1234",
    runAether: "500",
    lifeAether: "9000",
    gens: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0],
    upg: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    amp: 2,
    stardust: "7",
    cores: "3",
    echoes: "4242",
    asc: 2,
    sing: 1,
    trans: 4,
    resGens: [4, 1, 0, 0, 0, 0],
    resUpg: [2, 1, 0, 0, 0, 0],
    surgeEnd: 0,
    surgeReadyAt: 0,
    last: 1000,
    started: 1000,
    clicks: 5,
    playSeconds: 77,
  };
  const back = deserialize(JSON.stringify(v2));
  assert.ok(back);
  assert.equal(back.resonance.toString(), "1234");
  assert.equal(back.echoes.toString(), "4242");
  assert.equal(back.echoTotal.toString(), "4242", "old Echoes become the lifetime total");
  assert.equal(back.axioms.toString(), "0");
  assert.equal(back.conv, 0);
  assert.deepEqual(back.conduits, new Array(C.GEN_COUNT).fill(0));
  assert.deepEqual(back.attunements, [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(back.relays.every((x) => x === 0), true);
  // the 6-entry Harmony array is extended, existing levels kept
  assert.deepEqual(back.resUpg, [2, 1, 0, 0, 0, 0, 0]);
});

test("tampered v3 saves are sanitised", () => {
  const s = fresh();
  const raw = JSON.parse(serialize(s));
  raw.echoes = { m: 5, e: 3 };
  raw.echoTotal = { m: 1, e: 0 }; // lower than banked Echoes
  raw.relays = [5, -1, "x"];
  raw.conduits = "nope";
  raw.attunements = [1.5, -2];
  raw.axioms = { m: NaN, e: 0 };
  raw.conv = -3;
  const back = deserialize(JSON.stringify(raw));
  assert.ok(back);
  assert.equal(back.echoTotal.gte(back.echoes), true, "lifetime Echoes clamp up to the bank");
  assert.deepEqual(back.relays.slice(0, 3), [1, 0, 0], "relay flags are 0/1");
  assert.equal(back.conduits.length, C.GEN_COUNT);
  assert.equal(back.conduits.every((x) => x === 0), true);
  assert.equal(back.attunements[0], 1);
  assert.equal(back.attunements[1], 0);
  assert.equal(back.axioms.toString(), "0");
  assert.equal(back.conv, 0);
});

test("an exact bulk purchase never leaves dust or a negative balance", () => {
  const s = fresh();
  const k = 40;
  s.aether = E.genBulkCost(s, 3, k);
  assert.ok(E.buyGen(s, 3, k).ok);
  assert.equal(s.aether.toString(), "0", "exact price -> exactly zero");

  s.aether = E.conduitBulkCost(s, 5, 7);
  assert.ok(E.buyConduit(s, 5, 7).ok);
  assert.equal(s.aether.toString(), "0");

  s.echoes = E.attuCost(s, 2);
  s.echoTotal = s.echoes;
  assert.ok(E.buyAttunement(s, 2).ok);
  assert.equal(s.echoes.toString(), "0");
});
