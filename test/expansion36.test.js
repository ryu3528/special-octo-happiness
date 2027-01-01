import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/config.js";
import * as E from "../js/engine.js";
import { D } from "../js/decimal.js";
import { serialize, deserialize, migrateForTest } from "../js/state.js";

const fresh = () => E.createState(0);

/** A run that has earned the vigil (first Realization) and is dimmed to the cap. */
const vigilLive = (watch = C.VIGIL_WATCH_CAP) => {
  const s = fresh();
  s.realize = C.VIGIL_UNLOCK_REALIZE;
  s.vigilLit = 1;
  s.watch = watch;
  E.syncUnlocks(s);
  return s;
};

// ---- schema ---------------------------------------------------------------

test("v36 adds a run-scoped watch, a lit flag and a permanent umbral record", () => {
  assert.ok(C.SAVE_VERSION >= 36);
  const s = fresh();
  assert.equal(s.watch, 0);
  assert.equal(s.vigilLit, 0);
  assert.equal(s.umbral, 0);
  assert.ok(E.UNLOCK_IDS.includes("vigil"));
  assert.equal(E.unlockLabel("vigil"), "Aetheric Vigil");
  assert.equal(E.unlockNeed("vigil"), "Realize once");
  assert.equal(C.RELAYS[C.RELAYS.length - 1].id, "loom");
});

test("a v35 payload migrates to v36 with the vigil inert", () => {
  const old = JSON.parse(serialize(fresh()));
  old.v = 35;
  delete old.watch;
  delete old.vigilLit;
  delete old.umbral;
  const step = migrateForTest(old);
  assert.equal(step.v, 36);
  assert.equal(step.watch, 0);
  assert.equal(step.vigilLit, 0);
  assert.equal(step.umbral, 0);
  const back = deserialize(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.v, C.SAVE_VERSION);
  assert.equal(back.watch, 0);
  assert.equal(back.vigilLit, 0);
  assert.equal(back.umbral, 0);
  assert.equal(E.vigilLit(back), false);
});

// ---- gating ---------------------------------------------------------------

test("the vigil cannot be lit before the first Realization", () => {
  const s = fresh();
  assert.equal(E.vigilUnlocked(s), false);
  assert.deepEqual(E.lightVigil(s), { ok: false, reason: "locked" });
  assert.equal(E.vigilLit(s), false);
  assert.equal(E.vigilThunder(s).toString(), "1");
  assert.equal(E.vigilAetherMult(s).toString(), "1");
  // Even a hand-set watch cannot pay out before the layer is earned.
  s.watch = C.VIGIL_WATCH_CAP;
  assert.equal(E.watchOf(s), 0);
  assert.equal(E.vigilThunder(s).toString(), "1");
});

test("the first Realization, a Nova record, or a persisted flag each unlock it", () => {
  const realized = fresh();
  realized.realize = C.VIGIL_UNLOCK_REALIZE;
  assert.equal(E.vigilUnlocked(realized), true);

  const novas = fresh();
  novas.novaTotal = D(3);
  assert.equal(E.vigilUnlocked(novas), true);

  const flagged = fresh();
  flagged.unlocks.vigil = 1;
  assert.equal(E.vigilUnlocked(flagged), true);

  const s = fresh();
  s.realize = 1;
  E.syncUnlocks(s);
  assert.equal(s.unlocks.vigil, 1);
  // The disclosure flag survives the reset that wipes the Realization counter.
  s.realize = 0;
  s.novaTotal = D(0);
  s.novae = D(0);
  assert.equal(E.vigilUnlocked(s), true);
});

// ---- thunder --------------------------------------------------------------

test("thunder is the exact linear watch share of the Nightfall ceiling", () => {
  const s = vigilLive(0);
  assert.equal(E.vigilThunder(s).toString(), "1");
  s.watch = C.VIGIL_WATCH_CAP / 2;
  assert.equal(E.vigilThunder(s).toString(), String(1 + (C.VIGIL_THUNDER_BASE - 1) / 2));
  s.watch = C.VIGIL_WATCH_CAP;
  assert.equal(E.vigilThunder(s).toString(), String(C.VIGIL_THUNDER_BASE));
  // Past the cap the Thunder is clamped, never extrapolated.
  s.watch = C.VIGIL_WATCH_CAP * 4;
  assert.equal(E.watchOf(s), C.VIGIL_WATCH_CAP);
  assert.equal(E.vigilThunder(s).toString(), String(C.VIGIL_THUNDER_BASE));
  assert.ok(E.vigilThunder(s).lte(E.vigilThunderMax(s)));
});

test("every Nightfall tier doubles the kept-watch price of the next ceiling step", () => {
  for (let tier = 0; tier <= 6; tier++) {
    const s = vigilLive(0);
    s.umbral = C.VIGIL_TIER_SECONDS * (Math.pow(2, tier + 1) - 1);
    assert.equal(E.vigilTier(s), tier + 1);
    assert.equal(
      E.vigilThunderMax(s).toString(),
      String(C.VIGIL_THUNDER_BASE + (tier + 1) * C.VIGIL_THUNDER_PER_TIER)
    );
  }
  const capped = vigilLive(0);
  capped.umbral = Number.MAX_SAFE_INTEGER;
  assert.equal(E.vigilTier(capped), C.VIGIL_MAX_TIER);
  assert.equal(
    E.vigilThunderMax(capped).toString(),
    String(C.VIGIL_THUNDER_BASE + C.VIGIL_MAX_TIER * C.VIGIL_THUNDER_PER_TIER)
  );
});

// ---- dim ------------------------------------------------------------------

test("the dim is paid in Aether only, and only while the vigil is lit", () => {
  const bright = fresh();
  bright.realize = 1;
  bright.gens[0] = 50;
  const lit = fresh();
  lit.realize = 1;
  lit.gens[0] = 50;
  lit.watch = C.VIGIL_WATCH_CAP;
  lit.vigilLit = 1;
  lit.genStart = bright.genStart;

  const ratio = E.aetherPS(lit, 0).div(E.aetherPS(bright, 0)).toNumber();
  assert.ok(Math.abs(ratio - (1 - C.VIGIL_DIM_MAX)) < 1e-6, `dim ratio ${ratio}`);
  assert.equal(E.fluxPS(lit).toString(), E.fluxPS(bright).toString());
  assert.equal(E.resonancePS(lit).toString(), E.resonancePS(bright).toString());
  // A banked watch that is not burning costs nothing.
  const banked = fresh();
  banked.realize = 1;
  banked.gens[0] = 50;
  banked.watch = C.VIGIL_WATCH_CAP;
  assert.equal(E.aetherPS(banked, 0).toString(), E.aetherPS(bright, 0).toString());
  assert.equal(E.vigilAetherMult(banked).toString(), "1");
  assert.equal(E.vigilThunder(banked).toString(), String(C.VIGIL_THUNDER_BASE));
});

// ---- watch clock ----------------------------------------------------------

test("the watch grows while lit, caps, and fades at the documented rate when broken", () => {
  const s = vigilLive(0);
  E.tick(s, 100, 0);
  assert.equal(Math.round(s.watch), 100);
  E.tick(s, 1000, 0);
  assert.equal(s.watch, C.VIGIL_WATCH_CAP);
  assert.equal(E.breakVigil(s).ok, true);
  // Breaking does not refund: only real time fades it.
  assert.equal(s.watch, C.VIGIL_WATCH_CAP);
  E.tick(s, 200, 0);
  assert.ok(Math.abs(s.watch - (C.VIGIL_WATCH_CAP - C.VIGIL_FADE_PER_SECOND * 200)) < 1e-9);
  E.tick(s, 5000, 0);
  assert.equal(s.watch, 0);
  const refused = E.breakVigil(s);
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, "bright");
});

// ---- claim ----------------------------------------------------------------

test("Apotheosis is paid at Thunder and spends the whole watch", () => {
  const lit = vigilLive(C.VIGIL_WATCH_CAP);
  const bright = vigilLive(0);
  lit.vigilLit = 1;
  bright.vigilLit = 0;
  lit.aeonTotal = E.apotheosisReq(lit);
  bright.aeonTotal = E.apotheosisReq(bright);
  const litGain = E.apotheosisGain(lit);
  const brightGain = E.apotheosisGain(bright);
  assert.equal(litGain.div(brightGain).toString(), String(C.VIGIL_THUNDER_BASE));
  assert.equal(E.canApotheosis(lit), true);
  const before = lit.luminaryTotal;
  assert.equal(E.apotheosis(lit).ok, true);
  assert.equal(lit.luminaryTotal.sub(before).toString(), litGain.toString());
  assert.equal(lit.watch, 0);
  assert.equal(lit.vigilLit, 0);
  assert.equal(lit.umbral, Math.floor(C.VIGIL_WATCH_CAP));
  // The Luminary record survives the reset, so the Zenith gate can be met by the
  // very payout the Thunder paid for.
  assert.equal(lit.luminaries.toString(), litGain.toString());
  // A second Apotheosis without another dark watch pays the bright baseline.
  lit.aeonTotal = E.apotheosisReq(lit);
  assert.equal(E.vigilThunder(lit).toString(), "1");
});

test("the Zenith entry gate sits inside the Thunder's reach and outside a bright payout", () => {
  // Audited 24-hour measurement: one Apotheosis at this depth pays a lifetime
  // Luminary record of 1.78e20. The gate must be out of reach without the vigil
  // and inside reach with it, or the retune has drifted from its root cause.
  const brightPayout = D("1.78e20");
  const gate = D(C.ZENITH_REQ_LUMINARY_BASE);
  assert.ok(gate.gt(brightPayout), "the gate must not be sweepable without the vigil");
  assert.ok(gate.lte(brightPayout.mul(C.VIGIL_THUNDER_BASE)),
    "a full-watch Thunder must be able to carry the record over the gate");
  assert.equal(C.ZENITH_GAIN_EXP * C.ZENITH_MULT_EXP, 1);
});

test("the Thunder honours the light-bearing rungs only", () => {
  const lit = vigilLive(C.VIGIL_WATCH_CAP);
  lit.vigilLit = 1;
  lit.axiomTotal = E.unbindingReq(lit);
  lit.essenceTotal = E.realizationReq(lit);
  lit.novaTotal = E.confluenceReq(lit);
  assert.equal(E.vigilThunder(lit).toString(), String(C.VIGIL_THUNDER_BASE));
  assert.equal(E.unbind(lit).ok, true);
  assert.equal(lit.watch, C.VIGIL_WATCH_CAP); // Unbinding never spends the watch
  lit.essenceTotal = E.realizationReq(lit);
  assert.equal(E.realize(lit).ok, true);
  assert.equal(lit.watch, C.VIGIL_WATCH_CAP);
  lit.novaTotal = E.confluenceReq(lit);
  assert.equal(E.confluence(lit).ok, true);
  assert.equal(lit.watch, C.VIGIL_WATCH_CAP);
  assert.equal(lit.vigilLit, 1);
  assert.equal(lit.umbral, 0);
});

test("shallow resets neither spend nor clear the watch", () => {
  const lit = vigilLive(240);
  lit.vigilLit = 1;
  lit.runAether = E.ascensionReq(lit);
  const gain = E.ascensionGain(lit);
  assert.equal(E.ascend(lit).ok, true);
  assert.equal(lit.watch, 240);
  assert.equal(lit.vigilLit, 1);
  assert.equal(lit.umbral, 0);
  // Ascension's own payout is untouched by the Thunder.
  const bright = vigilLive(0);
  bright.runAether = E.ascensionReq(bright);
  assert.equal(gain.toString(), E.ascensionGain(bright).toString());
});

test("thunder multiplies Apotheosis and deeper, and no rung below it", () => {
  const lit = vigilLive(C.VIGIL_WATCH_CAP);
  const bright = vigilLive(0);
  const deep = [
    E.apotheosisGain, E.zenithGain, E.eternityGain, E.infinitudeGain,
    E.paragonGain, E.apexGain, E.ultimaGain, E.pinnacleGain, E.summitGain,
    E.horizonGain, E.eschatonGain, E.firmamentGain, E.loomGain,
  ];
  for (const gain of deep) {
    assert.equal(gain(lit).div(gain(bright)).toString(), String(C.VIGIL_THUNDER_BASE));
  }
  for (const gain of [
    E.ascensionGain, E.singularityGain, E.transcendenceGain, E.convergenceGain,
    E.unbindingGain, E.realizationGain, E.confluenceGain,
  ]) {
    assert.equal(gain(lit).toString(), gain(bright).toString());
  }
});

// ---- persistence ----------------------------------------------------------

test("the watch, the lit flag and the umbral record round-trip and are clamped", () => {
  const s = vigilLive(180);
  s.umbral = 700;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(Math.round(back.watch), 180);
  assert.equal(back.vigilLit, 1);
  assert.equal(back.umbral, 700);

  const tampered = JSON.parse(serialize(s));
  tampered.watch = 1e9;
  tampered.vigilLit = 7;
  const clamped = deserialize(JSON.stringify(tampered));
  assert.equal(clamped.watch, C.VIGIL_WATCH_CAP);
  assert.equal(clamped.vigilLit, 0);
});

test("a save with no Realization evidence cannot claim the vigil", () => {
  const plain = JSON.parse(serialize(fresh()));
  plain.watch = C.VIGIL_WATCH_CAP;
  plain.vigilLit = 1;
  plain.umbral = 5000;
  plain.umbral = 5000;
  const back = deserialize(JSON.stringify(plain));
  assert.ok(back);
  assert.equal(back.watch, 0);
  assert.equal(back.vigilLit, 0);
  assert.equal(back.umbral, 0);
  assert.equal(back.unlocks.vigil, 0);
  assert.equal(E.vigilUnlocked(back), false);
});

test("cleared cycle counters keep the vigil earned through a deeper reset", () => {
  const s = vigilLive(C.VIGIL_WATCH_CAP);
  s.umbral = 4000;
  E.syncUnlocks(s);
  // A Firmament reset wipes every lower counter, but never a discovery flag.
  s.realize = 0;
  s.novae = D(0);
  s.novaTotal = D(0);
  s.watch = 0;
  s.vigilLit = 0;
  const back = deserialize(serialize(s));
  assert.ok(back);
  assert.equal(back.umbral, 4000);
  assert.equal(E.vigilUnlocked(back), true);
  assert.equal(E.vigilTier(back), E.vigilTier(s));
});

// ---- UI -------------------------------------------------------------------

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

test("the vigil is a locked teaser until the first Realization", () => {
  const html = render(fresh(), "vigil");
  assert.match(html, /Aetheric Vigil/);
  assert.match(html, /first Realization reveals the dark watch/);
  assert.doesNotMatch(html, /data-action="light-vigil"/);
  assert.doesNotMatch(html, /data-action="break-vigil"/);
});

test("the unlocked panel shows the gauge, the price and one real control", () => {
  const brightState = vigilLive(150);
  brightState.vigilLit = 0;
  const bright = render(brightState, "vigil");
  assert.match(bright, /data-action="light-vigil"/);
  assert.match(bright, /Dark watch/);
  assert.match(bright, /role="progressbar"/);
  assert.match(bright, /Nightfall record/);
  assert.doesNotMatch(bright, /data-action="break-vigil"/);

  const darkState = vigilLive(C.VIGIL_WATCH_CAP);
  const dark = render(darkState, "vigil");
  assert.match(dark, /data-action="break-vigil"/);
  assert.match(dark, /data-lit="1"/);
  assert.match(dark, /Thunder ready to spend/);
  assert.doesNotMatch(dark, /undefined|NaN|Infinity/);
});

test("the header rail and records expose the same thunder", () => {
  const s = vigilLive(C.VIGIL_WATCH_CAP);
  s.umbral = 700;
  const ui = new UI(s, anyAction);
  ui.tab = "records";
  ui.renderView();
  ui.renderHeader(1000);
  const viewHtml = ui.el.view.innerHTML;
  assert.match(viewHtml, /Aetheric Vigil/);
  assert.match(viewHtml, /Nightfall tier 1/);
  assert.match(getEl("vigil").textContent, /^×/);
  assert.match(getEl("vigilSub").textContent, /300s\/300s · dark/);
  assert.equal(ui.el.vigilTile.classList.contains("is-dark"), true);
  s.vigilLit = 0;
  ui.renderHeader(1000);
  assert.equal(ui.el.vigilTile.classList.contains("is-dark"), false);
});

test("deep reset rows state the Thunder that the displayed payout already includes", () => {
  const s = vigilLive(C.VIGIL_WATCH_CAP);
  s.luminaries = D("1e30");
  s.luminaryTotal = D("1e30");
  E.syncUnlocks(s);
  const html = render(s, "resets");
  assert.match(html, /Vigil Thunder ×8/);
  assert.match(html, /dark watch 300s/);
});

test("googology-scale vigil state renders without leaking numbers", () => {
  const s = vigilLive(C.VIGIL_WATCH_CAP);
  s.aether = D("1e3000");
  s.runAether = D("1e3000");
  s.umbral = Number.MAX_SAFE_INTEGER;
  s.realize = 12;
  const html = render(s, "vigil");
  assert.doesNotMatch(html, /undefined|NaN|Infinity/);
  assert.match(html, /Thunder/);
});

test("the internal iteration codename never reaches the game", () => {
  const files = ["../js/ui.js", "../index.html", "../css/style.css"];
  for (const file of files) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Expansion\s*36/i, file);
  }
  const s = vigilLive(C.VIGIL_WATCH_CAP);
  for (const tab of ["vigil", "resets", "records", "permanent"]) {
    assert.doesNotMatch(render(s, tab), /Expansion\s*36/i, tab);
  }
});
