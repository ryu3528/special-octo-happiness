import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);
const finiteDecimal = (value) => Number.isFinite(value.m) && !value.isNegative();

/** A Convergence-earned Vault with a large Resonance bank. */
const vaultLive = () => {
  const s = fresh();
  s.conv = C.IMPRINTS_UNLOCK_CONVERGENCE;
  s.resonance = D("1e300");
  E.syncUnlocks(s);
  return s;
};

test("v35 adds an empty Vault ledger and migrates v34 without moving relays", () => {
  assert.ok(C.SAVE_VERSION >= 35);
  const s = fresh();
  assert.equal(s.vault, 0);
  assert.equal(s.imprintReady, 0);
  assert.equal(E.imprintLevel(s), 0);
  assert.equal(E.imprintMult(s).toString(), "1");
  assert.ok(E.UNLOCK_IDS.includes("imprints"));
  assert.equal(E.unlockLabel("imprints"), "Imprint Vault");
  assert.equal(E.unlockNeed("imprints"), "Converge once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");

  const old = JSON.parse(serialize(s));
  old.v = 34;
  delete old.vault;
  delete old.imprintReady;
  const step = migrateForTest(old);
  assert.equal(step.v, 35);
  assert.equal(step.vault, 0);
  assert.equal(step.imprintReady, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.vault, 0);
  assert.equal(back.imprintReady, 0);
});

test("the first Convergence reveals the Vault and its flag survives a reset", () => {
  const s = fresh();
  assert.equal(E.imprintsUnlocked(s), false);
  assert.equal(E.isUnlocked(s, "imprints"), false);
  s.conv = 1;
  E.syncUnlocks(s);
  assert.equal(E.imprintsUnlocked(s), true);
  assert.equal(s.unlocks.imprints, 1);
  s.conv = 0;
  assert.equal(E.isUnlocked(s, "imprints"), true);
  const back = deserialize(serialize(s));
  assert.equal(back.unlocks.imprints, 1);
  assert.equal(E.isUnlocked(back, "imprints"), true);
});

test("older deep saves keep Vault discovery after cycle-local Axioms are gone", () => {
  const s = fresh();
  s.unbind = 1;
  const old = JSON.parse(serialize(s));
  old.v = 20;
  old.unlocks = {};
  delete old.vault;
  delete old.imprintReady;
  const back = deserialize(JSON.stringify(old));
  assert.equal(back.unbind, 1);
  assert.equal(back.conv, 0);
  assert.equal(back.axiomTotal.toString(), "0");
  assert.equal(E.imprintsUnlocked(back), true);
  assert.equal(back.unlocks.imprints, 1);
  assert.equal(back.vault, 0);
  assert.equal(back.imprintReady, 0);
});

test("Convergence persists the Vault record before an immediate Unbinding", () => {
  const s = fresh();
  s.echoTotal = E.convergenceReq(s);
  s.trans = 1;
  assert.equal(E.converge(s).ok, true);
  assert.equal(s.unlocks.axioms, 1);
  assert.equal(s.unlocks.imprints, 1);
  s.axiomTotal = E.unbindingReq(s);
  assert.equal(E.unbind(s).ok, true);
  assert.equal(s.conv, 0);
  assert.equal(s.axiomTotal.gt(0), false);
  assert.equal(s.imprintReady, 1);
  const back = deserialize(serialize(s));
  assert.equal(back.conv, 0);
  assert.equal(back.unlocks.axioms, 1);
  assert.equal(back.unlocks.imprints, 1);
  assert.equal(E.imprintsUnlocked(back), true);
  assert.equal(back.imprintReady, 1);
});

test("threshold, reward, and lifetime ledger use the 1/3 × 3 invariant", () => {
  assert.equal(C.IMPRINT_GAIN_EXP * C.IMPRINT_MULT_EXP, 1);
  const s = vaultLive();
  assert.ok(E.imprintReq(s).eq(D(C.IMPRINT_REQ_RESONANCE_BASE)));
  assert.ok(E.imprintGain(s).eq(D(1)));
  assert.ok(E.imprintTotal(s).eq(D(0)));
  assert.ok(E.imprintMult(s).eq(D(1)));

  s.vault = 1;
  assert.ok(E.imprintReq(s).eq(D("1e18")));
  assert.ok(E.imprintGain(s).eq(D("1e4")));
  assert.ok(E.imprintTotal(s).eq(D(1)));
  assert.ok(E.imprintMult(s).eq(D(8)));

  s.vault = 2;
  assert.ok(E.imprintReq(s).eq(D("1e30")));
  assert.ok(E.imprintGain(s).eq(D("1e8")));
  assert.ok(E.imprintTotal(s).eq(D(10001)));
  assert.ok(E.imprintMult(s).eq(D(10002).pow(3)));
});

test("a reset arms one slot and an Imprint spends exactly one threshold", () => {
  const s = vaultLive();
  assert.deepEqual(E.buyImprint(s), { ok: false, reason: "reset" });
  s.resonance = E.imprintReq(s).mul(2);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  assert.equal(s.imprintReady, 1);
  const before = s.resonance;
  const cost = E.imprintReq(s);
  const result = E.buyImprint(s);
  assert.equal(result.ok, true);
  assert.ok(result.gain.eq(D(1)));
  assert.equal(s.vault, 1);
  assert.equal(s.imprintReady, 0);
  assert.ok(s.resonance.lt(before));
  assert.ok(s.resonance.gte(D(0)));
  assert.deepEqual(E.buyImprint(s), { ok: false, reason: "reset" });

  s.resonance = E.imprintReq(s).mul(2);
  s.runAether = E.ascensionReq(s);
  assert.equal(E.ascend(s).ok, true);
  assert.equal(s.imprintReady, 1);
  assert.equal(E.buyImprint(s).ok, true);
  assert.equal(s.vault, 2);
  assert.equal(s.imprintReady, 0);
});

test("locked, unarmed, and short-bank purchases are atomic", () => {
  const locked = fresh();
  locked.resonance = D("1e300");
  assert.deepEqual(E.buyImprint(locked), { ok: false, reason: "locked" });
  assert.equal(locked.vault, 0);
  assert.ok(locked.resonance.eq(D("1e300")));

  const s = vaultLive();
  s.imprintReady = 1;
  s.resonance = E.imprintReq(s).div(2);
  const before = s.resonance;
  assert.deepEqual(E.buyImprint(s), { ok: false, reason: "resonance" });
  assert.equal(s.vault, 0);
  assert.equal(s.imprintReady, 1);
  assert.ok(s.resonance.eq(before));
});

test("lifetime Imprints feed global Aether without a second saved currency", () => {
  const bare = fresh();
  const imprinted = fresh();
  imprinted.vault = 1;
  imprinted.conv = 1;
  const ratio = E.globalMult(imprinted, 0).div(E.globalMult(bare, 0));
  assert.ok(ratio.eq(D(8)));
  const raw = JSON.parse(serialize(imprinted));
  assert.equal(raw.vault, 1);
  assert.equal("imprintTotal" in raw, false);
  assert.equal("imprintMult" in raw, false);
});

test("save round-trip preserves the ledger and quarantines tampering", () => {
  const s = vaultLive();
  s.vault = 2;
  s.imprintReady = 1;
  const back = deserialize(serialize(s));
  assert.equal(back.vault, 2);
  assert.equal(back.imprintReady, 1);
  assert.ok(back.resonance.eq(s.resonance));

  const raw = JSON.parse(serialize(s));
  raw.vault = -4;
  raw.imprintReady = 99;
  const fixed = deserialize(JSON.stringify(raw));
  assert.equal(fixed.vault, 0);
  assert.equal(fixed.imprintReady, 0);

  const cold = fresh();
  const coldRaw = JSON.parse(serialize(cold));
  coldRaw.imprintReady = 1;
  coldRaw.unlocks.imprints = 0;
  const coldBack = deserialize(JSON.stringify(coldRaw));
  assert.equal(coldBack.imprintReady, 0);
  assert.equal(coldBack.unlocks.imprints, 0);

  // A Vault-only flag or ledger is not proof of a Convergence. The permanent
  // Axioms record is independent evidence and survives a legitimate deep reset.
  const forged = JSON.parse(serialize(cold));
  forged.unlocks.imprints = 1;
  forged.vault = 3;
  forged.imprintReady = 1;
  const repaired = deserialize(JSON.stringify(forged));
  assert.equal(repaired.vault, 0);
  assert.equal(repaired.imprintReady, 0);
  assert.equal(repaired.unlocks.imprints, 0);
  assert.equal(E.imprintMult(repaired).toString(), "1");
});

test("googology-scale Vault values stay finite and non-negative", () => {
  const s = vaultLive();
  for (const vault of [1000, Number.MAX_SAFE_INTEGER]) {
    s.vault = vault;
    for (const value of [
      E.imprintReq(s), E.imprintGain(s), E.imprintTotal(s), E.imprintMult(s),
      E.globalMult(s, 0),
    ]) {
      assert.ok(finiteDecimal(value), value.toString());
    }
    assert.ok(E.imprintReq(s).gt(E.imprintGain(s)));
  }
  s.imprintReady = 1;
  assert.deepEqual(E.buyImprint(s), { ok: false, reason: "limit" });
});

test("Tether prices ignore target stack depth but steep at predecessor milestones", () => {
  const make = () => {
    const s = fresh();
    s.conv = 1;
    s.weaves = 25;
    s.keystones = 1;
    s.cadences = 1;
    s.anchors = 2;
    s.gens[0] = 100;
    s.gens[1] = 10;
    s.aether = D("1e1000");
    s.resonance = D("1e1000");
    return s;
  };
  const a = make();
  const b = make();
  b.gens[1] = 1e6;
  b.upg[1] = 500;
  b.conduits[1] = 500;
  assert.equal(E.tetherCost(a, 1).aether.toString(), E.tetherCost(b, 1).aether.toString());
  assert.equal(E.tetherCost(a, 1).resonance.toString(), E.tetherCost(b, 1).resonance.toString());
  const shallow = make();
  const deep = make();
  deep.gens[0] = E.MAX_GEN_COUNT;
  assert.ok(E.tetherCost(deep, 1).aether.gt(E.tetherCost(shallow, 1).aether));
  assert.ok(E.tetherCost(deep, 1).resonance.gt(E.tetherCost(shallow, 1).resonance));
});

test("the internal iteration codename never appears in the game UI", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ui = fs.readFileSync(new URL("../js/ui.js", import.meta.url), "utf8");
  assert.equal(/Expansion\s*\[?\s*35/i.test(html), false);
  assert.equal(/Expansion\s*\[?\s*35/i.test(ui), false);
});
