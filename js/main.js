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
  confluence: () => {
    const r = E.confluence(state);
    if (r.ok) ui.toast(`Confluence: +${fmt(r.gain)} Aeons`);
    else ui.toast("Requirement not met");
  },
  apotheosis: () => {
    const r = E.apotheosis(state);
    if (r.ok) ui.toast(`Apotheosis: +${fmt(r.gain)} Luminaries`);
    else ui.toast("Requirement not met");
  },
  zenith: () => {
    const r = E.zenith(state);
    if (r.ok) ui.toast(`Zenith: +${fmt(r.gain)} Zeniths`);
    else ui.toast("Requirement not met");
  },
  eternity: () => {
    const r = E.eternity(state);
    if (r.ok) ui.toast(`Eternity: +${fmt(r.gain)} Eternities`);
    else ui.toast("Requirement not met");
  },
  infinitude: () => {
    const r = E.infinitude(state);
    if (r.ok) ui.toast(`Infinitude: +${fmt(r.gain)} Infinitudes`);
    else ui.toast("Requirement not met");
  },
  paragon: () => {
    const r = E.paragon(state);
    if (r.ok) ui.toast(`Paragon: +${fmt(r.gain)} Paragons`);
    else ui.toast("Requirement not met");
  },
  apex: () => {
    const r = E.apex(state);
    if (r.ok) ui.toast(`Apex: +${fmt(r.gain)} Apexes`);
    else ui.toast("Requirement not met");
  },
  ultima: () => {
    const r = E.ultima(state);
    if (r.ok) ui.toast(`Ultima: +${fmt(r.gain)} Ultimates`);
    else ui.toast("Requirement not met");
  },
  pinnacle: () => {
    const r = E.pinnacle(state);
    if (r.ok) ui.toast(`Pinnacle: +${fmt(r.gain)} Pinnacles`);
    else ui.toast("Requirement not met");
  },
  summit: () => {
    const r = E.summit(state);
    if (r.ok) ui.toast(`Summit: +${fmt(r.gain)} Summits`);
    else ui.toast("Requirement not met");
  },
  horizon: () => {
    const r = E.horizon(state);
    if (r.ok) ui.toast(`Horizon: +${fmt(r.gain)} Horizons`);
    else ui.toast("Requirement not met");
  },
  eschaton: () => {
    const r = E.eschaton(state);
    if (r.ok) ui.toast(`Eschaton: +${fmt(r.gain)} Eschatons`);
    else ui.toast("Requirement not met");
  },
  firmament: () => {
    const r = E.firmament(state);
    if (r.ok) ui.toast(`Firmament: +${fmt(r.gain)} Firmaments`);
    else ui.toast("Requirement not met");
  },
  loom: () => {
    const r = E.loom(state);
    if (r.ok) ui.toast(`Aetheric Loom: +${fmt(r.gain)} Loomshards`);
    else ui.toast("Requirement not met");
  },
  "buy-sigil": (d) => {
    const r = E.buySigil(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Paragons");
  },
  "buy-vow": (d) => {
    const r = E.buyVow(state, Number(d.i));
    if (!r.ok) ui.toast("Not enough Essence");
  },
  "buy-edict": (d) => {
    const r = E.buyEdict(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Aeons");
  },
  "buy-accord": (d) => {
    const r = E.buyAccord(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Luminaries");
  },
  "buy-decree": (d) => {
    const r = E.buyDecree(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Zeniths");
  },
  "buy-doctrine": (d) => {
    const r = E.buyDoctrine(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Eternities");
  },
  "buy-tenet": (d) => {
    const r = E.buyTenet(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Infinitudes");
  },
  "buy-seal": (d) => {
    const r = E.buySeal(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Apexes");
  },
  "buy-mandate": (d) => {
    const r = E.buyMandate(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Ultimates");
  },
  "buy-crest": (d) => {
    const r = E.buyCrest(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Pinnacles");
  },
  "buy-crown": (d) => {
    const r = E.buyCrown(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Summits");
  },
  "buy-mirror": (d) => {
    const r = E.buyMirror(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Horizons");
  },
  "buy-verdict": (d) => {
    const r = E.buyVerdict(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Eschatons");
  },
  "buy-firmament-edict": (d) => {
    const r = E.buyFirmamentEdict(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Firmaments");
  },
  "buy-loom-edict": (d) => {
    const r = E.buyLoomEdict(state, Number(d.i));
    if (!r.ok) ui.toast("Need both aether and Loomshards");
  },
  "buy-convection": (d) => {
    const i = Number(d.i);
    const r = E.buyConvection(state, i);
    if (r.ok) ui.toast(`Stoked: ${C.GENERATORS[i].name} ×${fmt(E.convectionMult(state, i))} from depth ${fmt(E.convectionDepth(state, i))}`);
    else if (r.reason === "locked") ui.toast("Convection opens after your first Realization");
    else if (r.reason === "cap") ui.toast("This tier is fully stoked");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-breach": () => {
    const cost = E.breachCost(state);
    let link = 0;
    for (let i = 1; i < C.BREACH_COUNT; i++) {
      if (E.breachLevel(state, i) < E.breachLevel(state, link)) link = i;
    }
    const r = E.buyBreach(state, link);
    if (r.ok) ui.toast(`Breach charged: all Aether ×${fmt(E.breachMult(state))}`);
    else if (r.reason === "locked") ui.toast("Growing Breach opens after two Lattice Anchors");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-harmonic": (d) => {
    const i = Number(d.i);
    const r = E.buyHarmonic(state, i);
    if (!r.ok) {
      if (r.reason === "locked") ui.toast("Harmonics open after your first Capacitor level");
      else ui.toast("Need both aether and Resonance");
    } else {
      ui.toast(`Tuned: ${C.HARMONICS[i].name} → all Aether ×${fmt(E.harmonicMult(state))}`);
    }
  },
  "buy-capacitor": (d) => {
    const i = Number(d.i);
    const r = E.buyCapacitor(state, i);
    if (!r.ok) {
      if (r.reason === "locked") ui.toast("Capacitance opens after 25 Lattice weaves");
      else ui.toast("Need both aether and Flux");
    } else {
      ui.toast(`Charged: ${C.GENERATORS[i].name} ×${fmt(E.capacitorMult(state, i))}`);
    }
  },
  "buy-weave": () => {
    const r = E.buyWeave(state);
    if (r.ok) ui.toast(`Woven: milestone power x${fmt(E.milestonePower(state))}`);
    else if (r.reason === "locked") ui.toast("The Lattice opens after the first Convergence");
    else if (r.reason === "cap") ui.toast("The Lattice is fully woven");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-keystone": () => {
    const r = E.buyKeystone(state);
    if (r.ok) ui.toast(`Keystone set: surcharge threshold now ${fmt(E.keystoneThreshold(state))}`);
    else if (r.reason === "locked") ui.toast("Keystones open after 25 weaves");
    else if (r.reason === "cap") ui.toast("Every keystone is set");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-cadence": () => {
    const r = E.buyCadence(state);
    if (r.ok) ui.toast(`Cadence tightened: milestone step ×${fmt(E.milestoneStep(state))}`);
    else if (r.reason === "locked") ui.toast("Cadence opens after the first Keystone");
    else if (r.reason === "cap") ui.toast("Every cadence is set");
    else if (r.reason === "cycle") ui.toast("Earn the next Convergence before tightening again");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-anchor": () => {
    const r = E.buyAnchor(state);
    if (r.ok) ui.toast(`Anchor lowered: first milestone at ${E.milestoneFirst(state)} units`);
    else if (r.reason === "locked") ui.toast("Anchor opens after the first Cadence");
    else if (r.reason === "cap") ui.toast("Every anchor is set");
    else if (r.reason === "cycle") ui.toast("Earn the next Convergence before lowering again");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-imprint": () => {
    const r = E.buyImprint(state);
    if (r.ok) {
      ui.toast(`Imprinted: +${fmt(r.gain)} Imprints · all Aether ×${fmt(E.imprintMult(state))}`);
    } else if (r.reason === "locked") {
      ui.toast("Imprint Vault opens after your first Convergence");
    } else if (r.reason === "reset") {
      ui.toast("Reset once to arm an Imprint slot");
    } else if (r.reason === "limit") {
      ui.toast("The Imprint Vault is at its counter limit");
    } else {
      ui.toast("Need the Resonance threshold");
    }
  },
  "buy-seed": (d) => {
    const i = Number(d.i);
    const r = E.buySeed(state, i);
    if (r.ok) ui.toast(`Seeded: ${C.GENERATORS[i].name} starts with ${E.seedLevel(state, i)} units after the next reset`);
    else if (r.reason === "locked") ui.toast("Aetheric Seeds open after your first Convergence");
    else if (r.reason === "cap") ui.toast("This tier is fully seeded");
    else ui.toast("Need both aether and Resonance");
  },
  "buy-tide": (d) => {
    const i = Number(d.i);
    const r = E.buyTide(state, i);
    if (r.ok) ui.toast(`Dammed: ${C.GENERATORS[i].name} gains a permanent tide`);
    else if (r.reason === "locked") ui.toast("Aetheric Tides open after your first Unbinding");
    else if (r.reason === "cap") ui.toast("This basin is fully dammed");
    else if (r.reason === "charge") ui.toast("The basin is not full yet");
    else ui.toast("Need Aether, Flux and Resonance to dam");
  },
  "buy-tether": (d) => {
    const r = E.buyTether(state, Number(d.i));
    if (r.ok) ui.toast(`Tether linked: ${C.GENERATORS[Number(d.i)].name} ×${fmt(E.tetherMult(state, Number(d.i)))} from ${C.GENERATORS[Number(d.i) - 1].name}`);
    else if (r.reason === "locked") ui.toast("Tethers open after two Lattice Anchors");
    else if (r.reason === "eligible") ui.toast("Reach both tiers and a predecessor milestone before linking it");
    else if (r.reason === "cap") ui.toast("This tether is fully linked");
    else ui.toast("Need both aether and Resonance");
  },
  "light-vigil": () => {
    const r = E.lightVigil(state);
    if (r.ok) ui.toast("Vigil kept — Aether dims, Thunder gathers");
    else if (r.reason === "locked") ui.toast("The vigil opens at your first Realization");
  },
  "break-vigil": () => {
    const r = E.breakVigil(state);
    if (r.ok) ui.toast("Vigil broken — the watch is fading");
  },
  "buy-synthesis": (d) => {
    const voice = Number(d.voice);
    const r = E.buySynthesis(state, voice);
    if (r.ok) {
      const label = ["Breadth", "Crown", "Depth", "Watch"][voice] || "Voice";
      ui.toast(`Synthesis ${label} charged: chord ×${fmt(E.synthesisMult(state))} on all Aether`);
    } else if (r.reason === "voiceLocked") ui.toast("That voice opens with its own layer");
    else if (r.reason === "max") ui.toast("The Synthesis chord is complete");
    else if (r.reason === "locked") ui.toast("Synthesis opens at your first Transcendence");
    else ui.toast("Need more aether");
  },
  "buy-continuance": () => {
    const r = E.buyContinuance(state);
    if (r.ok) {
      ui.toast(`Continuance ward ${E.continuanceLevel(state)}: ${(E.continuanceCarry(state) * 100).toFixed(0)}% carry · ×${fmt(E.continuanceEpochMult(state))} on all Aether`);
    } else if (r.reason === "locked") ui.toast("Continuance opens at your first Convergence");
    else if (r.reason === "max") ui.toast("The Continuance ward is complete");
    else ui.toast("Need more Aether and Axioms");
  },
  "buy-palimpsest": () => {
    const r = E.buyPalimpsest(state);
    if (r.ok) {
      ui.toast(`Palimpsest inscription ${E.palimpsestLevel(state)}: ${(E.palimpsestEchoFraction(state) * 100).toFixed(0)}% Upgrade echo · ${E.palimpsestEchoUnits(state)} levels would echo`);
    } else if (r.reason === "locked") ui.toast("Palimpsest opens with two Continuance wards");
    else if (r.reason === "max") ui.toast("The Palimpsest is complete");
    else ui.toast("Need more Aether and Axioms");
  },
  "buy-residue": () => {
    const r = E.buyResidue(state);
    if (r.ok) {
      ui.toast(`Residue charge ${E.residueLevel(state)}: ${(E.residueFraction(state) * 100).toFixed(0)}% Amplifier residue · ${E.residueCarry(state)} levels would remain`);
    } else if (r.reason === "locked") ui.toast("Residue opens with two Palimpsest inscriptions");
    else if (r.reason === "max") ui.toast("The Residue is complete");
    else ui.toast("Need more Aether and Axioms");
  },
  "buy-reliquary": () => {
    const r = E.buyReliquary(state);
    if (r.ok) {
      ui.toast(`Reliquary consecrated ${E.reliquaryLevel(state)}: Tier ${E.relicTierOf(state)} testimony ×${fmt(E.reliquaryPrestige(state))} on deep prestige`);
    } else if (r.reason === "locked") ui.toast("The Reliquary opens at your first Zenith");
    else if (r.reason === "max") ui.toast("The Reliquary is complete");
    else ui.toast("Need more Aether and banked Zeniths");
  },
  "buy-chronicle": () => {
    const r = E.buyChronicle(state);
    if (r.ok) {
      ui.toast(`Chronicle inscribed ${E.chronicleLevel(state)}: ${E.continuanceEpochs(state)} banked epochs testify ×${fmt(E.chroniclePrestige(state))} on deep prestige`);
    } else if (r.reason === "locked") ui.toast("The Chronicle opens at your first Zenith");
    else if (r.reason === "max") ui.toast("The Chronicle is complete");
    else ui.toast("Need more Aether and banked Zeniths");
  },
  "buy-recurrence": () => {
    const r = E.buyRecurrence(state);
    if (r.ok) {
      ui.toast(`Recurrence stitched ${E.recurrenceLevel(state)}: ${E.recurrenceTurns(state)} counted turns testify ×${fmt(E.recurrencePrestige(state))} on deep prestige`);
    } else if (r.reason === "locked") ui.toast("The Recurrence opens at your first Zenith");
    else if (r.reason === "max") ui.toast("The Recurrence is complete");
    else ui.toast("Need more Aether and banked Zeniths");
  },
  "buy-spindle": (d) => {
    const i = Number(d.i);
    const r = E.buySpindle(state, i);
    if (r.ok) ui.toast(`Spun: ${C.GENERATORS[i].name} ×${fmt(E.spindleMult(state, i))} on its thread`);
    else if (r.reason === "locked") ui.toast("The Spindle opens at your first Aetheric Loom");
    else if (r.reason === "max") ui.toast("That spindle is fully spun");
    else ui.toast("Need more Loomshards");
  },
  "buy-weft": (d) => {
    const i = Number(d.i);
    const r = E.buyWeft(state, i);
    if (r.ok) ui.toast(`Woven: ${C.GENERATORS[i - 1].name} → ${C.GENERATORS[i].name} ×${fmt(E.weftMult(state, i))}`);
    else if (r.reason === "locked") ui.toast("The Weft opens with the first Spindle thread");
    else if (r.reason === "eligible") ui.toast("Spin a thread on the predecessor tier first");
    else if (r.reason === "max") ui.toast("That Weft route is fully woven");
    else ui.toast("Need more Aether and Loomshards");
  },
  "buy-liturgy": () => {
    const r = E.buyLiturgy(state);
    if (r.ok) {
      ui.toast(`Liturgy consecrated ${E.liturgyLevel(state)}: ×${fmt(E.liturgyPrestige(state))} on Eternity and every deeper crown while the Censer holds ${fmt(E.liturgyTitheOf(state))}`);
    } else if (r.reason === "locked") ui.toast("The Liturgy opens at your first Zenith");
    else if (r.reason === "max") ui.toast("The Liturgy is complete");
    else ui.toast("Need more Aether and banked Zeniths");
  },
  "set-liturgy-rate": (d) => {
    const rate = Number(d.rate);
    const r = E.setLiturgyRate(state, rate);
    if (r.ok) {
      ui.toast(`Offering rate · ${C.LITURGY_RATE_NAMES[r.index]}: ${Math.round(r.rate * 100)}% of gross Aether/s burns at the Censer`);
    } else if (r.reason === "locked") ui.toast("The Liturgy opens at your first Zenith");
    else ui.toast("Choose a valid offering rate");
  },
  "elect-relic": (d) => {
    const tier = Number(d.tier);
    const r = E.setRelicTier(state, tier);
    if (r.ok) ui.toast(`Relic elected: ${C.GENERATORS[tier - 1].name} testifies · ${E.relicSteps(state)} live steps`);
    else if (r.reason === "locked") ui.toast("The Reliquary opens at your first Zenith");
    else ui.toast("Choose a running generator tier");
  },
  "focus-continuance": (d) => {
    const tier = Number(d.tier);
    const r = E.setContinuanceFocus(state, tier);
    if (r.ok && tier > 0) ui.toast(`Ephemeris armed: ${C.GENERATORS[tier - 1].name} receives the next focused inheritance`);
    else if (r.ok) ui.toast("Ephemeris broadcast: uniform Continuance inheritance");
    else if (r.reason === "locked") ui.toast("Ephemeris opens with a Continuance ward");
    else if (r.reason === "eligible") ui.toast("Choose a running generator tier");
    else ui.toast("That generator tier is not available");
  },
  "broadcast-continuance": () => {
    const r = E.broadcastContinuance(state);
    if (r.ok) ui.toast("Ephemeris broadcast: uniform Continuance inheritance");
    else ui.toast("Ephemeris opens with a Continuance ward");
  },
  "route-prism": (d) => {
    const i = Number(d.i);
    const r = E.routePrism(state, i);
    if (r.ok) ui.toast(`Prism routed: ${C.GENERATORS[i - 1].name} → ${C.GENERATORS[i].name}`);
    else if (r.reason === "locked") ui.toast("Prisms open after your first Realization");
    else ui.toast("Reach both adjacent tiers before routing this prism");
  },
  "buy-prism": (d) => {
    const i = Number(d.i);
    const r = E.buyPrism(state, i);
    if (r.ok) ui.toast(`Prism charged: ${C.GENERATORS[i - 1].name} → ${C.GENERATORS[i].name} ×${fmt(E.prismConversionRate(state, i))}`);
    else if (r.reason === "locked") ui.toast("Prisms open after your first Realization");
    else if (r.reason === "eligible") ui.toast("Reach both adjacent tiers before charging this prism");
    else if (r.reason === "cap") ui.toast("This prism is fully charged");
    else ui.toast("Need both aether and Novae");
  },
  surge: () => E.surge(state),
  "hard-reset": () => {
    if (!confirm("Hard reset? All progress will be lost.")) return;
    wipe();
    state = E.createState();
    ui.restart(state);
    ui.renderView();
    ui.renderHeader(Date.now());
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

// Frame deltas must be monotonic. Date.now() can move backwards during a
// system-clock adjustment, and a rollback followed by a jump forward would
// otherwise grant the same capped production interval more than once.
const monotonicNow = () => {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    const value = performance.now();
    if (Number.isFinite(value)) return value;
  }
  return Date.now();
};
let lastFrame = monotonicNow();
setInterval(() => {
  const now = Date.now();
  const frameNow = monotonicNow();
  const dt = Math.max(0, (frameNow - lastFrame) / 1000);
  lastFrame = frameNow;
  // `advance` charges one tick per frame for normal frames and replays a long
  // (backgrounded-tab) frame in chunks with the automation pass between them,
  // so a resumed tab cannot bank hours of production that no relay could spend.
  E.advance(state, dt, now);
  // Never move the persistence timestamp backwards if the system clock is
  // adjusted; applyOffline relies on it to prevent repeated catch-up farming.
  state.last = Math.max(state.last, now);
  ui.renderHeader(now);
}, 100);

// Refresh costs/affordability a few times a second without thrashing the DOM.
setInterval(() => ui.renderView(), 400);

setInterval(() => save(state), C.AUTOSAVE_SECONDS * 1000);
window.addEventListener("beforeunload", () => save(state));
