import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);

// ---- Horizon tier ----------------------------------------------------------

test("the Horizon tier adds two generators with stagnating costs", () => {
  assert.ok(C.GEN_COUNT >= 14);
  assert.equal(C.GENERATORS[8].id, "horizon");
  assert.equal(C.GENERATORS[9].id, "paradox");
  // Every generator's unit cost still grows 1.15x per unit, against linear output.
  assert.ok(C.GEN_COST_MULT > 1);
  // Output per unit of cost falls with each tier, so deeper tiers never pay back faster.
  for (let i = 1; i < C.GEN_COUNT; i++) {
    const prev = C.GENERATORS[i - 1].aether / C.GENERATORS[i - 1].baseCost;
    const cur = C.GENERATORS[i].aether / C.GENERATORS[i].baseCost;
    assert.ok(cur < prev, `${C.GENERATORS[i].id} must be worse value than ${C.GENERATORS[i - 1].id}`);
  }
});

test("Horizon generators produce aether and flux, and are upgradeable and conduitable", () => {
  const s = fresh();
  s.gens[8] = 2;
  s.gens[9] = 1;
  assert.ok(E.baseAetherPS(s).gt(0));
  assert.ok(E.fluxPS(s).gt(0));
  s.aether = D(1e30);
  assert.ok(E.buyUpg(s, 9).ok);
  s.aether = D(1e60);
  assert.ok(E.buyConduit(s, 8).ok);
  assert.equal(s.conduits[8], 1);
});

test("the Horizon generators are bought with aether like every other tier", () => {
  const s = fresh();
  s.aether = D(1e15);
  assert.ok(E.buyGen(s, 8, 1).ok);
  assert.equal(s.gens[8], 1);
  assert.ok(s.aether.lt(D(1e15)));
});

// ---- save v4 ---------------------------------------------------------------

test("v3 saves migrate to v4 with the Horizon tier at zero", () => {
  const v3 = {
    v: 3,
    aether: "1000",
    flux: "0",
    runAether: "1000",
    lifeAether: "1000",
    gens: [5, 4, 3, 2, 1, 0, 0, 0],
    upg: [1, 0, 0, 0, 0, 0, 0, 0],
    conduits: [2, 0, 0, 0, 0, 0, 0, 0],
    amp: 0,
    asc: 0,
    sing: 0,
    trans: 0,
    conv: 0,
    resGens: [0, 0, 0, 0, 0, 0],
    resUpg: [0, 0, 0, 0, 0, 0, 0],
    attunements: [0, 0, 0, 0, 0, 0, 0],
    relays: new Array(C.RELAYS.length).fill(0),
    echoes: "0",
    echoTotal: "0",
    axioms: "0",
    resonance: "0",
    stardust: "0",
    cores: "0",
    surgeEnd: 0,
    surgeReadyAt: 0,
    runSeconds: 0,
    last: 1000,
    started: 1000,
    clicks: 0,
    playSeconds: 0,
  };
  const back = deserialize(JSON.stringify(v3));
  assert.ok(back, "v3 payload must load");
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.aether.toString(), "1000");
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.equal(back.gens[0], 5);
  assert.equal(back.gens[8], 0);
  assert.equal(back.gens[9], 0);
  assert.equal(back.upg.length, C.GEN_COUNT);
  assert.equal(back.conduits.length, C.GEN_COUNT);
  assert.equal(back.conduits[0], 2);
});

test("v4 saves round-trip the Horizon tier", () => {
  const s = fresh();
  s.gens[8] = 7;
  s.gens[9] = 3;
  s.upg[9] = 2;
  s.conduits[8] = 4;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.gens[8], 7);
  assert.equal(back.gens[9], 3);
  assert.equal(back.upg[9], 2);
  assert.equal(back.conduits[8], 4);
});

test("a save with too few generator tiers is padded, never left undefined", () => {
  const s = fresh();
  const o = JSON.parse(serialize(s));
  o.gens = [1];
  o.upg = [];
  o.conduits = [];
  const back = deserialize(JSON.stringify(o));
  assert.equal(back.gens.length, C.GEN_COUNT);
  assert.ok(back.gens.every((x) => Number.isInteger(x)));
  assert.ok(back.conduits.every((x) => Number.isInteger(x)));
});

// ---- offline automation ----------------------------------------------------

test("offline time runs the automation, so relays keep working while away", () => {
  const s = E.createState(0);
  s.aether = D(1e6);
  s.gens[0] = 1; // a run with income, but no purchases yet
  s.relays[E.relayIndex("gen")] = 1;
  s.relays[E.relayIndex("upgrade")] = 1;
  s.last = 0;
  const before = s.gens[0];
  const out = E.applyOffline(s, 3600 * 1000); // one hour away
  assert.ok(s.gens[0] > before, "the Fabrication relay must buy generators offline");
  assert.ok(out.aether.gt(0));
  assert.equal(s.last, 3600 * 1000);
});

test("offline progress without relays matches a plain production tick", () => {
  const a = E.createState(0);
  a.gens[0] = 10;
  const b = E.createState(0);
  b.gens[0] = 10;
  const stepped = E.applyOffline(a, 600 * 1000);
  const once = E.tick(b, 600, 600 * 1000);
  // Stepping sums 20 chunks, so allow float dust in the last digits.
  assert.ok(stepped.aether.div(once.aether).sub(1).abs().lt(1e-9));
});

test("offline catch-up is bounded by the offline cap", () => {
  const s = E.createState(0);
  s.gens[0] = 1;
  const start = Date.now();
  const out = E.applyOffline(s, 1e13); // absurdly far in the future
  assert.equal(out.seconds, C.OFFLINE_CAP_SECONDS);
  assert.ok(Date.now() - start < 2000, "catch-up must stay fast");
});


// ---- Condense escalation (flux loophole) -----------------------------------

test("each condense in a run costs more flux than the last", () => {
  const s = fresh();
  s.flux = D(1e6);
  const c0 = E.condenseCost(s);
  assert.equal(c0.toString(), String(C.CONDENSE_FLUX_COST));
  assert.ok(E.condense(s, 1000).ok);
  const c1 = E.condenseCost(s);
  assert.ok(c1.gt(c0));
  assert.equal(c1.div(c0).toNumber().toFixed(6), C.CONDENSE_COST_MULT.toFixed(6));
});

test("a flux stockpile buys only a logarithmic number of condenses", () => {
  const s = fresh();
  s.gens = [100, 50, 20, 10, ...new Array(C.GEN_COUNT - 4).fill(0)];
  s.flux = D(1e6);
  let n = 0;
  while (n < 1e6 && E.condense(s, 1000).ok) n++;
  // 10 * (1.5^n - 1) / 0.5 <= 1e6  =>  n <= ~27
  assert.ok(n > 0 && n < 40, `condensed ${n} times from 1e6 flux`);
  assert.ok(s.flux.gte(0));
});

test("the condense count resets with the run, and the price with it", () => {
  const s = fresh();
  s.flux = D(1e6);
  for (let i = 0; i < 5; i++) E.condense(s, 1000);
  assert.equal(s.condenses, 5);
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascend(s).ok);
  assert.equal(s.condenses, 0);
  assert.equal(E.condenseCost(s).toString(), String(C.CONDENSE_FLUX_COST));
});

test("a condense relay cannot burst through a flux stockpile", () => {
  const s = fresh();
  s.gens = [100, 50, 20, 10, ...new Array(C.GEN_COUNT - 4).fill(0)];
  s.flux = D(1e9);
  s.relays[E.relayIndex("condense")] = 1;
  for (let t = 0; t < 2000; t++) E.runAutomation(s, t * 100);
  assert.ok(s.condenses < 200, `relay made ${s.condenses} condenses`);
  assert.ok(s.flux.gt(0), "stockpile is not drained to zero");
});

test("the condense relay keeps the flux reserve for amplifiers", () => {
  const s = fresh();
  s.relays[E.relayIndex("condense")] = 1;
  s.flux = E.condenseCost(s).mul(50); // below the 100x reserve
  const before = s.condenses;
  E.runAutomation(s, 0);
  assert.equal(s.condenses, before, "relay must not spend below its reserve");
});

test("v4 saves migrate forward with zero condenses", () => {
  const v4 = JSON.parse(serialize(fresh()));
  v4.v = 4;
  delete v4.condenses;
  const back = deserialize(JSON.stringify(v4));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.condenses, 0);
});

test("the condense count survives a save round-trip and tampering is sanitised", () => {
  const s = fresh();
  s.condenses = 12;
  assert.equal(deserialize(serialize(s)).condenses, 12);
  const o = JSON.parse(serialize(s));
  o.condenses = -4;
  assert.equal(deserialize(JSON.stringify(o)).condenses, 0);
});
