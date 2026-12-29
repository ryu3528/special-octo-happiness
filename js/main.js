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
  "buy-conduit": (d) => {
    const r = E.buyConduit(state, Number(d.i), 1);
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-conduit-max": (d) => {
    const r = E.buyConduitMax(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough aether");
  },
  "buy-attunement": (d) => {
    const r = E.buyAttunement(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough Echoes");
  },
  "buy-law": (d) => {
    const r = E.buyLaw(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Axioms");
  },
  "buy-relay": (d) => {
    const r = E.buyRelay(state, d.id);
    if (r.ok) ui.toast("Relay online");
    else if (r.reason === "owned") ui.toast("Already installed");
    else ui.toast("Not enough currency");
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
  converge: () => {
    const r = E.converge(state);
    if (r.ok) ui.toast(`Converged: +${fmt(r.gain)} Axioms`);
    else ui.toast("Requirement not met");
  },
  unbind: () => {
    const r = E.unbind(state);
    if (r.ok) ui.toast(`Unbound: +${fmt(r.gain)} Essence`);
    else ui.toast("Requirement not met");
  },
  realize: () => {
    const r = E.realize(state);
    if (r.ok) ui.toast(`Realized: +${fmt(r.gain)} Novae`);
    else ui.toast("Requirement not met");
  },
  "buy-vow": (d) => {
    const r = E.buyVow(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough Essence");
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
ui.renderHeader(Date.now());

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
  E.runAutomation(state, now);
  state.last = now;
  ui.renderHeader(now);
}, 100);

// Refresh costs/affordability a few times a second without thrashing the DOM.
setInterval(() => ui.renderView(), 400);

setInterval(() => save(state), C.AUTOSAVE_SECONDS * 1000);
window.addEventListener("beforeunload", () => save(state));
