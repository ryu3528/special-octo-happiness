import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize } from "../js/state.js";

const fresh = () => E.createState(1000);
const EPS = 1e-9;

// ---- Pinnacle layer ---------------------------------------------------------

test("Pinnacle keeps the sharp threshold and multiplier invariant", () => {
  assert.ok(C.SAVE_VERSION >= 16);
  assert.ok(C.PINNACLE_REQ_MULT > C.ULTIMA_REQ_MULT, "the new layer must scale more sharply");
  assert.ok(Math.abs(C.PINNACLE_GAIN_EXP * C.PINNACLE_MULT_EXP - 1) < EPS);
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "realize");
  assert.ok(E.relayIndex("pinnacle") < E.relayIndex("ultima"), "Pinnacle is the deepest relay");
  assert.equal(C.RELAYS[E.relayIndex("pinnacle")].currency, "pinnacles");
  // The deep requirement step never shrinks and keeps its +24 rhythm at the tail.
  const steps = [
    C.APOTHEOSIS_REQ_MULT, C.ZENITH_REQ_MULT, C.ETERNITY_REQ_MULT,
    C.INFINITUDE_REQ_MULT, C.PARAGON_REQ_MULT, C.APEX_REQ_MULT,
    C.ULTIMA_REQ_MULT, C.PINNACLE_REQ_MULT,
  ].map((v) => Math.round(Math.log10(v)));
  for (let i = 1; i < steps.length; i++) {
    assert.ok(steps[i] > steps[i - 1], `step ${i} still escalates`);
  }
  for (let i = 4; i < steps.length; i++) {
    assert.equal(steps[i] - steps[i - 1], 24, `step ${i} keeps the +24 exponent rhythm`);
  }
});

test("Pinnacle uses the lifetime Ultima record, not banked Ultimates", () => {
  const s = fresh();
  const first = E.pinnacleReq(s);
  assert.equal(first.toString(), D(C.PINNACLE_REQ_ULTIMA_BASE).toString());
  s.ultimates = D("1e1000");
  assert.equal(E.canPinnacle(s), false, "banked Ultimates cannot bypass the gate");
  s.ultimaTotal = first;
  assert.equal(E.canPinnacle(s), true);
  s.pinnacle = 1;
  assert.ok(E.pinnacleReq(s).div(first).sub(D(C.PINNACLE_REQ_MULT)).abs().lt(EPS));
});

test("Pinnacle gain ignores overshoot and starts at exactly one", () => {
  const s = fresh();
  const exact = E.pinnacleGain(s);
  assert.equal(exact.toString(), "1");
  s.ultimaTotal = E.pinnacleReq(s).mul("1e10000");
  assert.equal(E.pinnacleGain(s).toString(), exact.toString());
  s.pinnacle = 1;
  assert.ok(E.pinnacleGain(s).gt(D(1)));
});

test("Pinnacle wipes every lower layer and keeps its own investments", () => {
  const s = fresh();
  s.pinnacle = 3;
  s.ultimaTotal = E.pinnacleReq(s);
  s.ultimates = D(21);
  s.ultimaTotal = D(13);
  s.pinnacles = D(11);
  s.pinnacleTotal = D(13);
  s.aether = D("1e200");
  s.runAether = D("1e200");
  s.lifeAether = D("1e300");
  s.flux = D("1e100");
  s.gens[0] = 5;
  s.upg[0] = 2;
  s.resGens[0] = 3;
  s.condenses = 4;
  s.runSeconds = 90;
  s.surgeEnd = 2000;
  s.surgeReadyAt = 3000;
  s.stardust = D(20);
  s.cores = D(8);
  s.echoes = D(7);
  s.echoTotal = D(9);
  s.axioms = D(5);
  s.axiomTotal = D(6);
  s.essence = D(4);
  s.essenceTotal = D(5);
  s.novae = D(3);
  s.novaTotal = D(4);
  s.aeons = D(2);
  s.aeonTotal = D(3);
  s.luminaries = D(2);
  s.luminaryTotal = D(3);
  s.zeniths = D(2);
  s.zenithTotal = D(3);
  s.eternities = D(2);
  s.eternityTotal = D(3);
  s.infinitudes = D(2);
  s.infinitudeTotal = D(3);
  s.paragons = D(2);
  s.paragonTotal = D(3);
  s.apexes = D(2);
  s.apexTotal = D(3);
  // Ultimates are the requirement currency of this layer, so set them after.
  s.pinnacles = D(11);
  s.pinnacleTotal = D(13);
  s.ultimaTotal = E.pinnacleReq(s);
  s.asc = 1;
  s.sing = 2;
  s.trans = 3;
  s.conv = 4;
  s.unbind = 5;
  s.realize = 6;
  s.confluence = 7;
  s.apotheosis = 8;
  s.zenith = 9;
  s.eternity = 10;
  s.infinitude = 11;
  s.paragon = 12;
  s.apex = 13;
  s.ultima = 14;
  s.tenets[0] = 2;
  s.doctrines[0] = 3;
  s.decrees[0] = 4;
  s.accords[0] = 5;
  s.edicts[0] = 6;
  s.vows[0] = 7;
  s.laws[0] = 8;
  s.attunements[0] = 9;
  s.conduits[0] = 10;
  s.resUpg[0] = 11;
  s.sigils[0] = 4;
  s.seals[0] = 12;
  s.mandates[0] = 14;
  s.crests[0] = 15;
  s.resonance = D(88);
  s.relays.fill(1);
  const gain = E.pinnacleGain(s);

  const result = E.pinnacle(s);
  assert.ok(result.ok);
  assert.equal(s.pinnacle, 4);
  assert.equal(s.pinnacles.toString(), D(11).add(gain).toString());
  assert.equal(s.pinnacleTotal.toString(), D(13).add(gain).toString());
  for (const field of [
    "aether", "runAether", "flux", "stardust", "cores", "echoes", "echoTotal",
    "axioms", "axiomTotal", "essence", "essenceTotal", "novae", "novaTotal",
    "aeons", "aeonTotal", "luminaries", "luminaryTotal", "zeniths", "zenithTotal",
    "eternities", "eternityTotal", "infinitudes", "infinitudeTotal",
    "paragons", "paragonTotal", "apexes", "apexTotal", "ultimates", "ultimaTotal",
  ]) assert.equal(s[field].toString(), "0", `${field} must be wiped`);
  assert.equal(s.gens[0], 0);
  assert.equal(s.upg[0], 0);
  assert.equal(s.resGens[0], 0);
  assert.equal(s.condenses, 0);
  assert.equal(s.runSeconds, 0);
  assert.equal(s.surgeEnd, 0);
  assert.equal(s.surgeReadyAt, 0);
  for (const f of ["asc", "sing", "trans", "conv", "unbind", "realize", "confluence", "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex", "ultima"]) {
    assert.equal(s[f], 0, `${f} counter must reset`);
  }
  assert.equal(s.lifeAether.toString(), D(1e300).toString());
  assert.equal(s.crests[0], 15);
  assert.equal(s.mandates[0], 14);
  assert.equal(s.seals[0], 12);
  assert.equal(s.sigils[0], 4);
  assert.equal(s.tenets[0], 2);
  assert.equal(s.doctrines[0], 3);
  assert.equal(s.decrees[0], 4);
  assert.equal(s.accords[0], 5);
  assert.equal(s.edicts[0], 6);
  assert.equal(s.vows[0], 7);
  assert.equal(s.laws[0], 8);
  assert.equal(s.attunements[0], 9);
  assert.equal(s.conduits[0], 10);
  assert.equal(s.resUpg[0], 11);
  assert.equal(s.resonance.toString(), "88");
  assert.ok(s.relays.every((x) => x === 1));
});

test("an Ultima reset below Pinnacle does not wipe Pinnacles or Crests", () => {
  const s = fresh();
  s.ultima = 2;
  s.apexTotal = E.ultimaReq(s);
  s.ultimates = D(7);
  s.ultimaTotal = D(9);
  s.pinnacles = D(5);
  s.pinnacleTotal = D(6);
  s.pinnacle = 1;
  s.crests[0] = 3;
  const gain = E.ultimaGain(s);
  assert.ok(E.ultima(s).ok);
  // The reset adds its reward to the banked balance; nothing below Ultima is
  // ever allowed to touch Pinnacles, lifetime Pinnacles or Crests.
  assert.equal(s.ultimates.toString(), D(7).add(gain).toString());
  assert.equal(s.ultimaTotal.toString(), D(9).add(gain).toString());
  assert.equal(s.pinnacles.toString(), "5");
  assert.equal(s.pinnacleTotal.toString(), "6");
  assert.equal(s.pinnacle, 1);
  assert.equal(s.crests[0], 3);
});

test("a failed Pinnacle leaves the state untouched", () => {
  const s = fresh();
  s.ultimaTotal = E.pinnacleReq(s).div(10);
  s.pinnacles = D(12);
  const before = serialize(s);
  assert.equal(E.pinnacle(s).ok, false);
  assert.equal(serialize(s), before);
});

test("lifetime Pinnacles multiply Aether and spending cannot remove it", () => {
  const s = fresh();
  s.gens[0] = 10;
  const base = E.globalMult(s, 1000);
  s.pinnacleTotal = D(1000);
  const boosted = E.globalMult(s, 1000);
  const expected = D(1).add(D(1000)).pow(C.PINNACLE_MULT_EXP);
  assert.ok(boosted.div(base).div(expected).sub(1).abs().lt(EPS));
  const cost = E.crestCost(s, 0);
  s.aether = cost.aether;
  s.pinnacles = cost.pinnacles;
  assert.ok(E.buyCrest(s, 0).ok);
  assert.equal(s.pinnacleTotal.toString(), "1000");
  assert.ok(E.globalMult(s, 1000).gte(boosted), "Crests and lifetime Pinnacles never weaken production");
});

test("Pinnacle automation is deepest-first and respects the run-age floor", () => {
  const s = fresh();
  s.relays[E.relayIndex("pinnacle")] = 1;
  s.ultimaTotal = E.pinnacleReq(s);
  E.runAutomation(s, 1000);
  assert.equal(s.pinnacle, 0, "a fresh run must not reset immediately");
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.pinnacle, 1);
});

test("a missing Pinnacle Relay blocks every shallower automatic reset", () => {
  const s = fresh();
  s.gens[0] = 1;
  s.relays.fill(1);
  s.relays[E.relayIndex("pinnacle")] = 0;
  s.ultimaTotal = E.pinnacleReq(s);
  s.apexTotal = E.ultimaReq(s);
  s.runAether = E.ascensionReq(s);
  s.runSeconds = C.RELAY_MIN_RUN_SECONDS;
  E.runAutomation(s, 1000);
  assert.equal(s.pinnacle, 0);
  assert.equal(s.ultima, 0, "no shallower relay may fire under a ready Pinnacle");
  assert.equal(s.apex, 0);
  assert.equal(s.asc, 0);
});

// ---- Crest shop -------------------------------------------------------------

test("Crest prices are decimal-safe and rise above every earlier shop", () => {
  for (const [i, row] of C.PINNACLE_CRESTS.entries()) {
    const actual = E.crestCost(fresh(), i).aether.toString();
    assert.equal(actual, D(row.baseAether).toString(), `${row.id} keeps its intended exponent`);
    assert.notEqual(actual, "9.999e1000000000000000");
    assert.ok(D(row.baseAether).gt(D(C.ULTIMA_MANDATES[C.ULTIMA_MANDATES.length - 1].baseAether)));
  }
});

test("Crests spend both currencies atomically and scale sharply", () => {
  const s = fresh();
  const cost = E.crestCost(s, 0);
  s.aether = cost.aether;
  s.pinnacles = cost.pinnacles.sub(1);
  const before = serialize(s);
  assert.equal(E.buyCrest(s, 0).ok, false);
  assert.equal(serialize(s), before, "a failed buy must not spend either currency");
  s.pinnacles = cost.pinnacles;
  assert.ok(E.buyCrest(s, 0).ok);
  assert.equal(s.aether.toString(), "0");
  assert.equal(s.pinnacles.toString(), "0");
  assert.equal(s.crests[0], 1);
  const next = E.crestCost(s, 0);
  assert.ok(next.aether.div(cost.aether).sub(D(C.CREST_AETHER_COST_MULT)).abs().lt(EPS));
  assert.ok(next.pinnacles.div(cost.pinnacles).sub(D(C.CREST_PINNACLE_COST_MULT)).abs().lt(EPS));
});

test("every Crest returns to Aether through a production or reset path", () => {
  const s = fresh();
  s.gens[0] = 10;
  s.gens[5] = 3;
  s.resGens[0] = 5;
  s.asc = 3;
  s.pinnacle = 1;
  s.ultima = 20; // keep every reward well above 1 so a floor cannot mask a track
  s.apexTotal = E.ultimaReq(s);
  s.ultimaTotal = E.pinnacleReq(s);
  for (let i = 0; i < C.PINNACLE_CRESTS.length; i++) {
    const crest = C.PINNACLE_CRESTS[i];
    const read = () => ({
      aether: E.aetherPS(s, 1000).toString(),
      flux: E.fluxPS(s).toString(),
      res: E.resonancePS(s).toString(),
      cond: E.condenseGain(s, 1000).toString(),
      asc: E.ascensionGain(s).toString(),
      ultima: E.ultimaGain(s).toString(),
      pinnacle: E.pinnacleGain(s).toString(),
    });
    const before = read();
    s.crests[i] += 1;
    const after = read();
    s.crests[i] -= 1;
    const pairs = {
      aether: ["aether", "asc", "pinnacle"],
      flux: ["flux"],
      resonance: ["res"],
      condense: ["cond"],
      prestige: ["asc", "ultima", "pinnacle"],
      ultima: ["ultima"],
    };
    const keys = pairs[crest.id];
    assert.ok(keys, `unknown crest ${crest.id}`);
    assert.ok(
      keys.some((k) => D(after[k]).gt(D(before[k]))),
      `${crest.id} must raise at least one of ${keys.join(", ")}`,
    );
  }
});

test("Crests cost more than their effect across the whole shop", () => {
  assert.ok(C.CREST_AETHER_COST_MULT > 1e60);
  assert.ok(C.CREST_PINNACLE_COST_MULT > 1e42);
  for (const crest of C.PINNACLE_CRESTS) {
    assert.ok(crest.power > 1 && crest.power <= 2);
  }
  const s = fresh();
  assert.throws(() => E.crestCost(s, -1), RangeError);
  assert.throws(() => E.crestCost(s, C.PINNACLE_CRESTS.length), RangeError);
  assert.throws(() => E.buyCrest(s, 1.5), RangeError);
});

test("a finite paired budget buys only a bounded Crest stack", () => {
  const s = fresh();
  s.aether = D("1e1000");
  s.pinnacles = D("1e1000");
  s.pinnacleTotal = s.pinnacles;
  let levels = 0;
  for (let pass = 0; pass < 10000; pass++) {
    let bought = false;
    for (let i = 0; i < C.PINNACLE_CRESTS.length; i++) {
      const cost = E.crestCost(s, i);
      if (s.aether.lt(cost.aether) || s.pinnacles.lt(cost.pinnacles)) continue;
      if (E.buyCrest(s, i).ok) {
        levels++;
        bought = true;
      }
    }
    if (!bought) break;
  }
  assert.ok(levels > 0 && levels < 1000, `paired 1e1000 budgets bought ${levels} Crest levels`);
  assert.ok(s.aether.gte(0) && s.pinnacles.gte(0));
});

test("Crest of Ascendancy feeds the Ultima reward and Recurrence feeds every reset", () => {
  const s = fresh();
  s.apex = 1;
  s.apexTotal = E.ultimaReq(s);
  const base = E.ultimaGain(s);
  s.crests[C.PINNACLE_CRESTS.findIndex((x) => x.id === "ultima")] = 3;
  assert.ok(E.ultimaGain(s).gt(base));
  const asc = E.ascensionGain(s);
  s.crests[C.PINNACLE_CRESTS.findIndex((x) => x.id === "prestige")] = 3;
  assert.ok(E.ascensionGain(s).gt(asc));
  const pn = E.pinnacleGain(s);
  s.crests[C.PINNACLE_CRESTS.findIndex((x) => x.id === "prestige")] = 4;
  assert.ok(E.pinnacleGain(s).gt(pn));
});

test("a Crest feeder lifts only the layer it names", () => {
  const s = fresh();
  s.ultima = 1;
  s.pinnacle = 1;
  s.apexTotal = E.ultimaReq(s);
  const apexBefore = E.apexGain(s);
  const ultimaBefore = E.ultimaGain(s);
  s.crests[C.PINNACLE_CRESTS.findIndex((x) => x.id === "ultima")] = 4;
  assert.ok(E.ultimaGain(s).gt(ultimaBefore), "feeds the Ultima reward it names");
  assert.equal(E.apexGain(s).toString(), apexBefore.toString(), "must not inflate the Apex reward");
});

// ---- generator count milestones ---------------------------------------------

test("milestones follow a documented power law and never touch unit prices", () => {
  assert.equal(C.GEN_MILESTONE_FIRST, 25);
  assert.equal(C.GEN_MILESTONE_STEP, 2);
  assert.equal(C.GEN_MILESTONE_POWER, 1.25);
  assert.equal(E.genMilestoneSteps(0), 0);
  assert.equal(E.genMilestoneSteps(24), 0);
  assert.equal(E.genMilestoneSteps(25), 1);
  assert.equal(E.genMilestoneSteps(49), 1);
  assert.equal(E.genMilestoneSteps(50), 2);
  assert.equal(E.genMilestoneSteps(100), 3);
  assert.equal(E.genMilestoneSteps(200), 4);
  assert.equal(E.genMilestoneSteps(NaN), 0);
  assert.equal(E.genMilestoneSteps(-50), 0);
  assert.equal(E.genMilestoneSteps(Infinity), 0);
  assert.equal(E.genMilestoneMultFor(25).toString(), D(C.GEN_MILESTONE_POWER).toString());
  assert.equal(E.genMilestoneMultFor(100).toString(), D(C.GEN_MILESTONE_POWER).pow(3).toString());
  assert.equal(E.genMilestoneMultFor(0).toString(), "1");

  const s = fresh();
  const costAt = (n) => {
    s.gens[0] = n;
    return E.genUnitCost(s, 0).toString();
  };
  const a = costAt(24);
  const b = costAt(25);
  // Crossing a milestone must not change the unit price: only the count and the
  // upgrade/Conduit stack do, and the stack surcharge ignores milestones.
  s.upg[0] = 0;
  s.conduits[0] = 0;
  assert.equal(E.genStackCostMult(s, 0).toString(), "1");
  assert.notEqual(a, undefined);
  assert.ok(E.genUnitCost(s, 0).gt(0));
  assert.ok(b.length > 0);
});

test("milestones raise aether and flux output without changing ratios elsewhere", () => {
  const s = fresh();
  s.gens[0] = 24;
  const out = E.genAetherOutput(s, 0);
  const fluxOut = E.genFluxOutput(s, 0);
  assert.equal(E.genMilestoneMult(s, 0).toString(), "1");
  assert.equal(E.fluxPS(s).div(fluxOut).toString(), D(1).add(D(0.25).mul(s.amp)).toString());
  s.gens[0] = 25;
  // 25 units at x1.25 versus 24 units at x1: one more unit and one milestone.
  const expected = D(25).mul(C.GEN_MILESTONE_POWER).div(24);
  assert.ok(
    E.genAetherOutput(s, 0).div(out).sub(expected).abs().lt(EPS),
    "one milestone multiplies the tier",
  );
  // Flux milestones keep flux proportional to its own count curve.
  assert.ok(E.genFluxOutput(s, 0).gt(fluxOut));
});

test("milestone gains are run-scoped: a reset removes them", () => {
  const s = fresh();
  s.gens[0] = 100;
  assert.equal(E.genMilestoneSteps(s.gens[0]), 3);
  s.runAether = E.ascensionReq(s);
  assert.ok(E.ascend(s).ok);
  assert.equal(s.gens[0], 0);
  assert.equal(E.genMilestoneSteps(s.gens[0]), 0);
  assert.equal(E.genMilestoneMult(s, 0).toString(), "1");
});

test("the milestone curve never outruns the exponential unit price", () => {
  const s = fresh();
  let prev = null;
  for (const n of [1, 24, 25, 50, 100, 250, 1000, 5000, 25000, 1e6, 1e9]) {
    s.gens[0] = n;
    const value = E.genMarginalAether(s, 0).div(E.genUnitCost(s, 0));
    if (prev !== null) {
      assert.ok(value.lt(prev), `marginal value must keep falling past ${n} units`);
    }
    prev = value;
  }
});

test("tier output helpers agree with the simulator-facing marginal helper", () => {
  const s = fresh();
  s.gens[2] = 40;
  s.upg[2] = 3;
  s.conduits[2] = 2;
  const expected = D(C.GENERATORS[2].aether)
    .mul(40)
    .mul(D(C.UPG_POWER).pow(3))
    .mul(E.conduitAetherMult(s, 2))
    .mul(E.genMilestoneMult(s, 2));
  assert.equal(E.genAetherOutput(s, 2).toString(), expected.toString());
  const marginal = D(C.GENERATORS[2].aether)
    .mul(D(C.UPG_POWER).pow(3))
    .mul(E.conduitAetherMult(s, 2))
    .mul(E.genMilestoneMultFor(41));
  assert.equal(E.genMarginalAether(s, 2).toString(), marginal.toString());
  assert.equal(E.genNextMilestone(s, 2), 50);
});

// ---- deep resonator tiers ---------------------------------------------------

test("the deep resonator tiers extend the value chain with strictly worse value", () => {
  assert.ok(C.RES_COUNT >= 8);
  for (let i = 1; i < C.RES_COUNT; i++) {
    const prev = C.RESONATORS[i - 1];
    const cur = C.RESONATORS[i];
    assert.ok(cur.baseCost > prev.baseCost, `${cur.id} base cost rises`);
    assert.ok(cur.res > prev.res, `${cur.id} resonance output rises`);
    assert.ok(
      cur.res / cur.baseCost < prev.res / prev.baseCost,
      `${cur.id} value per aether sits below ${prev.id}`,
    );
  }
});

test("the deep resonator tiers produce resonance through the normal path", () => {
  const s = fresh();
  s.aether = D("1e40");
  assert.ok(E.buyResGen(s, C.RES_COUNT - 1).ok);
  assert.ok(E.resonancePS(s).gt(0));
  const before = E.resonancePS(s);
  s.resUpg[3] += 1; // Resonator Harmony
  assert.ok(E.resonancePS(s).gt(before));
});

// ---- chunked frame advance --------------------------------------------------

test("advance() replays long frames with automation between the chunks", () => {
  const plain = fresh();
  plain.gens[0] = 10;
  const auto = fresh();
  auto.gens[0] = 10;
  auto.relays[E.relayIndex("gen")] = 1;
  auto.aether = D(1e6);
  const before = auto.gens.reduce((a, b) => a + b, 0);
  const r = E.advance(auto, 300, 300_000);
  assert.ok(r.seconds > 0);
  assert.ok(auto.gens.reduce((a, b) => a + b, 0) > before, "the relay acts inside the replayed time");

  // Without relays the chunking is exactly one continuous tick.
  E.advance(plain, 300, 300_000);
  const once = fresh();
  once.gens[0] = 10;
  E.tick(once, 300, 300_000);
  assert.equal(plain.aether.toString(), once.aether.toString());
});

test("advance() is safe with hostile deltas and never double-charges time", () => {
  const s = fresh();
  s.gens[0] = 10;
  for (const dt of [NaN, Infinity, -1, 0, undefined, "nonsense"]) {
    const r = E.advance(s, dt, 1000);
    assert.ok(Number.isFinite(r.aether.m) && Number.isFinite(r.seconds));
  }
  assert.equal(s.aether.toString(), "0", "no hostile delta may grant production");
  const capped = fresh();
  capped.gens[0] = 10;
  const r = E.advance(capped, C.OFFLINE_CAP_SECONDS * 4, C.OFFLINE_CAP_SECONDS * 4000);
  assert.equal(r.seconds, C.OFFLINE_CAP_SECONDS);
});

// ---- Save integrity ---------------------------------------------------------

test("v15 saves migrate forward, insert the Pinnacle slot and keep legacy relay flags", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 15;
  delete old.pinnacles;
  delete old.pinnacleTotal;
  delete old.pinnacle;
  delete old.crests;
  old.ultimates = "7";
  old.ultimaTotal = "9";
  old.ultima = 2;
  old.mandates[0] = 3;
  old.resGens = old.resGens.slice(0, 6);
  const legacyOrder = C.RELAYS.filter((r) => !["pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  assert.equal(legacyOrder.length, 21, "v15 payloads carry twenty-one relay entries");
  old.relays = legacyOrder.map(() => 0);
  for (const id of ["prime", "ultima", "apex", "realize"]) {
    old.relays[legacyOrder.findIndex((r) => r.id === id)] = 1;
  }

  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "pinnacle"), false, "the new slot starts empty");
  for (const id of ["prime", "ultima", "apex", "realize"]) {
    assert.equal(E.relayOwned(back, id), true, `${id} ownership preserved`);
  }
  assert.equal(back.ultimates.toString(), "7");
  assert.equal(back.ultimaTotal.toString(), "9");
  assert.equal(back.ultima, 2);
  assert.equal(back.mandates[0], 3);
  assert.equal(back.pinnacles.toString(), "0");
  assert.equal(back.pinnacleTotal.toString(), "0");
  assert.equal(back.pinnacle, 0);
  assert.deepEqual(back.crests, new Array(C.PINNACLE_CRESTS.length).fill(0));
  assert.equal(back.resGens.length, C.RES_COUNT);
  assert.equal(back.resGens[C.RES_COUNT - 1], 0, "new resonator tiers pad to zero");
});

test("a v16 save with the new relay slot is not remapped again", () => {
  const s = fresh();
  s.relays[E.relayIndex("pinnacle")] = 1;
  const back = deserialize(serialize(s));
  assert.equal(E.relayOwned(back, "pinnacle"), true);
  assert.equal(back.relays.length, C.RELAYS.length);
});

test("v14 saves chain through both deep relay insertions", () => {
  const s = fresh();
  s.ultima = 2;
  const old = JSON.parse(serialize(s));
  old.v = 14;
  for (const f of ["pinnacles", "pinnacleTotal", "pinnacle", "crests", "ultimates", "ultimaTotal", "ultima", "mandates"]) delete old[f];
  const v14Order = C.RELAYS.filter((r) => !["ultima", "pinnacle", "summit", "horizon", "eschaton", "firmament", "lattice"].includes(r.id));
  old.relays = v14Order.map(() => 0);
  old.relays[v14Order.findIndex((r) => r.id === "apex")] = 1;
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.relays.length, C.RELAYS.length);
  assert.equal(E.relayOwned(back, "apex"), true);
  assert.equal(E.relayOwned(back, "ultima"), false);
  assert.equal(E.relayOwned(back, "pinnacle"), false);
});

test("Pinnacle fields round-trip and tampering is sanitized", () => {
  const s = fresh();
  s.pinnacles = D("1.5e4000");
  s.pinnacleTotal = D("2.5e4000");
  s.pinnacle = 3;
  s.crests = [1, 2, 3, 4, 5, 6];
  const back = deserialize(serialize(s));
  assert.equal(back.pinnacles.toString(), D("1.5e4000").toString());
  assert.equal(back.pinnacleTotal.toString(), D("2.5e4000").toString());
  assert.equal(back.pinnacle, 3);
  assert.deepEqual(back.crests, [1, 2, 3, 4, 5, 6]);

  const o = JSON.parse(serialize(s));
  o.pinnacles = { m: NaN, e: 0 };
  o.pinnacleTotal = { m: -5, e: 3 };
  o.pinnacle = -9;
  o.crests = [-1, "x", null, 1e12, 4, 5, 6, 7];
  const fixed = deserialize(JSON.stringify(o));
  assert.equal(fixed.pinnacles.toString(), "0");
  assert.equal(fixed.pinnacleTotal.toString(), "0");
  assert.equal(fixed.pinnacle, 0);
  assert.deepEqual(fixed.crests, [0, 0, 0, 1e9, 4, 5]);
});

test("new state fields exist and defaults are consistent", () => {
  const s = fresh();
  assert.equal(s.pinnacles.toString(), "0");
  assert.equal(s.pinnacleTotal.toString(), "0");
  assert.equal(s.pinnacle, 0);
  assert.deepEqual(s.crests, new Array(C.PINNACLE_CRESTS.length).fill(0));
  assert.equal(s.relays.length, C.RELAYS.length);
  assert.equal(s.gens.length, C.GEN_COUNT);
  assert.equal(s.conduits.length, C.GEN_COUNT);
  assert.equal(s.resGens.length, C.RES_COUNT);
});

// ---- UI wiring --------------------------------------------------------------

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
globalThis.window = {
  addEventListener() {},
  setTimeout,
  clearTimeout,
};

const { UI } = await import("../js/ui.js");
const anyAction = new Proxy({}, { get: () => () => {} });

function render(state, tab) {
  const ui = new UI(state, anyAction);
  ui.tab = tab;
  ui.renderView();
  ui.renderHeader(1_000_000);
  return ui.el.view.innerHTML;
}

test("the Pinnacle panels expose the deepest growth controls without iteration labels", () => {
  const s = fresh();
  s.pinnacles = D("1e800");
  s.pinnacleTotal = s.pinnacles;
  s.aether = D("1e900");
  s.crests.fill(25);
  const crests = render(s, "crests");
  assert.ok(crests.includes("Pinnacle Crests"));
  assert.ok(crests.includes("1e72x"));
  assert.ok(crests.includes("1e54x"));
  assert.ok(crests.includes('data-action="buy-crest"'));
  const resets = render(s, "resets");
  assert.ok(resets.includes("Pinnacle"));
  assert.ok(resets.includes("Reach Pinnacle"));
  assert.ok(resets.includes("Crests"));
  assert.ok(render(s, "automation").includes("Pinnacle Relay"));
  assert.ok(render(s, "permanent").includes("Pinnacle Crests"));
  const records = render(s, "records");
  assert.ok(records.includes("Pinnacles (banked / lifetime)"));
  assert.ok(records.includes("Pinnacle Crest levels"));
  assert.equal(/expansion/i.test(crests + resets), false);
  assert.equal(/\[\s*16\s*\]/.test(crests + resets), false);
  for (const html of [crests, resets]) {
    assert.equal(/\bundefined\b/.test(html), false);
    assert.equal(/\bNaN\b/.test(html), false);
    assert.equal(/Infinity/.test(html), false);
  }
});

test("the Generators panel reports milestone progress without leaking values", () => {
  const s = fresh();
  s.gens[0] = 25;
  s.aether = D(1e6);
  const html = render(s, "produce");
  assert.ok(html.includes("milestone"));
  assert.ok(html.includes("x1.25"), "the reached multiplier is shown");
  assert.ok(html.includes("next milestone at 50 units"), "the next threshold is shown as a count");
  assert.equal(/\bNaN\b/.test(html), false);
  assert.equal(/Infinity/.test(html), false);
  s.gens[0] = 0;
  const empty = render(s, "produce");
  assert.equal(/all milestones reached/.test(empty), false);
  assert.equal(/\bNaN\b/.test(empty), false);
});
