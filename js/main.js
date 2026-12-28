/**
 * Bootstrap: load or create state, wire actions, run the game loop.
 */

import * as C from "./config.js";
import * as E from "./engine.js";
import { load, save, wipe } from "./state.js";
import { UI } from "./ui.js";
import { fmt } from "./format.js";

let state = load();
let offline = null;
if (!state) {
  state = E.createState();
} else {
  offline = E.applyOffline(state);
}

const ui = new UI(state, {
  "buy-gen": (d) => {
    const r = E.buyGen(state, Number(d.i), 1);
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-gen-max": (d) => {
    const r = E.buyGenMax(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-upg": (d) => {
    const r = E.buyUpg(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-amp": () => {
    const r = E.buyAmp(state);
    if (!r.ok) ui.toast("Need aether and flux");
  },
  condense: () => {
    const r = E.condense(state);
    if (!r.ok) ui.toast("Not enough flux");
  },
  "buy-res-gen": (d) => {
    const r = E.buyResGen(state, Number(d.i), 1);
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-res-gen-max": (d) => {
    const r = E.buyResGenMax(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-res-upg": (d) => {
    const r = E.buyResUpg(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough resonance");
  },
  ascend: () => {
    const r = E.ascend(state);
    if (r.ok) ui.toast(`Ascended: +${fmt(r.gain)} Stardust`);
    else ui.toast("Requirement not met");
  },
  singularity: () => {
    const r = E.singularity(state);
    if (r.ok) ui.toast(`Collapsed: +${fmt(r.gain)} Cores`);
    else ui.toast("Requirement not met");
  },
  transcend: () => {
    const r = E.transcend(state);
    if (r.ok) ui.toast(`Transcended: +${fmt(r.gain)} Echoes`);
    else ui.toast("Requirement not met");
  },
  surge: () => E.surge(state),
  "hard-reset": () => {
    if (!confirm("Hard reset? All progress will be lost.")) return;
    wipe();
    state = E.createState();
    ui.state = state;
    ui.renderView();
    ui.toast("Progress reset");
  },
  "save-now": () => {
    save(state);
    ui.toast("Saved");
  },
});

document.getElementById("harvest").addEventListener("click", () => {
  E.click(state);
  ui.renderHeader(Date.now());
});

ui.renderView();

if (offline && offline.seconds > 5) {
  ui.toast(
    `Away ${Math.floor(offline.seconds)}s: +${fmt(offline.aether)} aether, +${fmt(offline.flux)} flux, +${fmt(offline.resonance ?? 0)} resonance`
  );
}

let lastFrame = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;
  E.tick(state, dt, now);
  state.last = now;
  ui.renderHeader(now);
}, 100);

// Refresh costs/affordability a few times a second without thrashing the DOM.
setInterval(() => ui.renderView(), 400);

setInterval(() => save(state), C.AUTOSAVE_SECONDS * 1000);
window.addEventListener("beforeunload", () => save(state));
