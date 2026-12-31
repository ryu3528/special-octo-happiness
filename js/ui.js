/**
 * Rendering. The UI is intentionally plain: a resource header, a scrollable tab
 * bar, a scrollable expansion strip and one panel at a time. All buttons are
 * wired through a single delegated click handler so re-rendering never loses
 * listeners.
 */

import * as C from "./config.js";
import * as E from "./engine.js";
import { D } from "./decimal.js";
import { fmt, fmtTime, fmtInt } from "./format.js";

// Five broad workspaces replace the old ten-tab row. Related mechanics live in
// a second, scrollable section bar inside Produce and Permanent, so the player
// never has to remember which of ten peer tabs contains a related purchase.
const TABS = [
  { id: "produce", label: "Produce" },
  { id: "permanent", label: "Permanent" },
  { id: "automation", label: "Automation" },
  { id: "resets", label: "Resets" },
  { id: "records", label: "Records" },
];

const EXPANSIONS = [
  { name: "Core", tag: "Aether cycle", desc: "Generators, upgrades, flux, amplifiers and Ascension." },
  { name: "Event Horizon", tag: "Deep production", desc: "Event Horizon and Paradox Engine extend every run." },
  { name: "Resonance", tag: "Permanent growth", desc: "Harmony, Conduits and Attunements turn every secondary currency back into aether." },
  { name: "Convergence", tag: "Axiom cycle", desc: "Convergence grants Axioms; Aether Laws spend Axioms and aether together." },
  { name: "Unbinding", tag: "Essence cycle", desc: "Restart the full Axiom ladder for permanent Essence." },
  { name: "Equilibrium", tag: "Nova cycle", desc: "Vows spend banked Essence; Realization restarts every ladder for Novae." },
  { name: "Confluence", tag: "Aeon cycle", desc: "This reset grants Aeons; Edicts spend Aether and Aeons for permanent growth." },
  { name: "Apotheosis", tag: "Luminary cycle", desc: "This reset grants Luminaries; Accords spend Aether and Luminaries for permanent growth." },
  { name: "Zenith", tag: "Crown cycle", desc: "The crown reset grants Zeniths; Decrees spend Aether and Zeniths for permanent growth." },
  { name: "Eternity", tag: "Endless cycle", desc: "Aleph-tier generators extend every deep run; the reset beyond Zeniths grants Eternities, and Doctrines spend them with Aether." },
  { name: "Infinitude", tag: "Infinite cycle", desc: "The reset beyond Eternity grants Infinitudes; Tenets spend them with Aether for permanent growth." },
  { name: "Paragon", tag: "Sigil cycle", desc: "The reset beyond Infinitude grants Paragons; Sigils spend Aether and Paragons for permanent growth." },
  { name: "Apex", tag: "Seal cycle", desc: "The reset beyond Paragon grants Apexes; Seals spend Aether and Apexes for permanent growth." },
  { name: "Ultima", tag: "Mandate cycle", desc: "The reset above Apex grants Ultimates; Mandates spend Aether and Ultimates for permanent growth." },
  { name: "Pinnacle", tag: "Crest cycle", desc: "The reset above Ultima grants Pinnacles; Crests spend Aether and Pinnacles for permanent growth." },
  { name: "Summit", tag: "Crown cycle", desc: "The reset above Pinnacle grants Summits; Crowns spend Aether and Summits for permanent growth." },
  { name: "Horizon", tag: "Mirror cycle", desc: "The reset above Summit grants Horizons; Mirrors spend Aether and Horizons for permanent growth." },
  { name: "Eschaton", tag: "Verdict cycle", desc: "The reset above Horizon grants Eschatons; Verdicts spend Aether and Eschatons for permanent growth." },
  { name: "Firmament", tag: "Edict cycle", desc: "The deepest reset grants Firmaments; Edicts spend Aether and Firmaments for permanent growth. Fish and Xi extend each run." },
];

export class UI {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;
    this.tab = "produce";
    this.sections = { produce: "gens", permanent: "res" };
    this.toastTimer = null;
    this._bind();
  }

  _bind() {
    const byId = (id) => document.getElementById(id);
    this.el = {
      aether: byId("aether"),
      aetherPS: byId("aetherPS"),
      flux: byId("flux"),
      fluxPS: byId("fluxPS"),
      stardust: byId("stardust"),
      cores: byId("cores"),
      resonance: byId("resonance"),
      resonancePS: byId("resonancePS"),
      echoes: byId("echoes"),
      echoSub: byId("echoSub"),
      axioms: byId("axioms"),
      axiomSub: byId("axiomSub"),
      essence: byId("essence"),
      essenceSub: byId("essenceSub"),
      novae: byId("novae"),
      novaSub: byId("novaSub"),
      aeons: byId("aeons"),
      aeonSub: byId("aeonSub"),
      luminaries: byId("luminaries"),
      luminarySub: byId("luminarySub"),
      zeniths: byId("zeniths"),
      zenithSub: byId("zenithSub"),
      eternities: byId("eternities"),
      eternitySub: byId("eternitySub"),
      infinitudes: byId("infinitudes"),
      infinitudeSub: byId("infinitudeSub"),
      paragons: byId("paragons"),
      paragonSub: byId("paragonSub"),
      apexes: byId("apexes"),
      apexSub: byId("apexSub"),
      ultimates: byId("ultimates"),
      ultimaSub: byId("ultimaSub"),
      pinnacles: byId("pinnacles"),
      pinnacleSub: byId("pinnacleSub"),
      summits: byId("summits"),
      summitSub: byId("summitSub"),
      horizons: byId("horizons"),
      horizonSub: byId("horizonSub"),
      eschatons: byId("eschatons"),
      eschatonSub: byId("eschatonSub"),
      firmaments: byId("firmaments"),
      firmamentSub: byId("firmamentSub"),
      tabs: byId("tabs"),
      expansions: byId("expansions"),
      view: byId("view"),
      toast: byId("toast"),
      surge: byId("surgeBtn"),
      surgeLabel: byId("surgeLabel"),
    };
    this.el.tabs.innerHTML = TABS.map(
      (t) => `<button class="tab" data-tab="${t.id}">${t.label}</button>`
    ).join("");
    this.el.expansions.innerHTML = EXPANSIONS.map(
      (e) => `<div class="chip"><strong>${e.name}</strong><span>${e.tag}</span><em>${e.desc}</em></div>`
    ).join("");
    this.el.tabs.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-tab]");
      if (!b) return;
      this.tab = b.dataset.tab;
      this.renderView();
      this._syncTabs();
    });
    this.el.view.addEventListener("click", (ev) => {
      const section = ev.target.closest("[data-section]");
      if (section) {
        this.sections[section.dataset.group] = section.dataset.section;
        this._pointerDown = false;
        this.renderView();
        return;
      }
      const b = ev.target.closest("[data-action]");
      if (!b) return;
      this.actions[b.dataset.action](b.dataset);
      this._pointerDown = false; // our own activation, never defer it
      this.renderView();
    });
    this.el.surge.addEventListener("click", () => {
      this.actions.surge();
      this.renderView();
    });
    // Never rebuild the panel while a press is in flight: rebuilding #view
    // replaces the buttons under the user's finger and silently drops
    // activations (a real UI-side race in the render loop).
    this._pointerDown = false;
    document.addEventListener("pointerdown", () => {
      this._pointerDown = true;
      clearTimeout(this._pointerRelease);
      this._pointerRelease = setTimeout(() => (this._pointerDown = false), 1000);
    });
    window.addEventListener("pointerup", () => {
      this._pointerDown = false;
      clearTimeout(this._pointerRelease);
    });
    window.addEventListener("pointercancel", () => {
      this._pointerDown = false;
      clearTimeout(this._pointerRelease);
    });
  }

  _syncTabs() {
    for (const b of this.el.tabs.querySelectorAll(".tab")) {
      b.classList.toggle("active", b.dataset.tab === this.tab);
    }
  }

  toast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove("show"), 2200);
  }

  _show(id, on) {
    const node = document.getElementById(id);
    if (node) node.classList.toggle("hidden", !on);
  }

  /** Cheap per-frame update of the resource header. */
  renderHeader(now) {
    const s = this.state;
    this.el.aether.textContent = fmt(s.aether);
    this.el.aetherPS.textContent = `+${fmt(E.aetherPS(s, now))}/s`;
    this.el.flux.textContent = fmt(s.flux);
    this.el.fluxPS.textContent = `+${fmt(E.fluxPS(s))}/s`;
    this.el.stardust.textContent = fmt(s.stardust);
    this.el.cores.textContent = fmt(s.cores);
    this.el.resonance.textContent = fmt(s.resonance);
    this.el.resonancePS.textContent = `+${fmt(E.resonancePS(s))}/s`;
    this.el.echoes.textContent = fmt(s.echoes);
    this.el.echoSub.textContent = `total ${fmt(s.echoTotal)}`;
    this.el.axioms.textContent = fmt(s.axioms);
    this.el.axiomSub.textContent = `total ${fmt(s.axiomTotal)}`;
    this.el.essence.textContent = fmt(s.essence);
    this.el.essenceSub.textContent = `total ${fmt(s.essenceTotal)}`;
    this.el.novae.textContent = fmt(s.novae);
    this.el.novaSub.textContent = `total ${fmt(s.novaTotal)}`;
    this.el.aeons.textContent = fmt(s.aeons);
    this.el.aeonSub.textContent = `total ${fmt(s.aeonTotal)}`;
    this.el.luminaries.textContent = fmt(s.luminaries);
    this.el.luminarySub.textContent = `total ${fmt(s.luminaryTotal)}`;
    this.el.zeniths.textContent = fmt(s.zeniths);
    this.el.zenithSub.textContent = `total ${fmt(s.zenithTotal)}`;
    this.el.eternities.textContent = fmt(s.eternities);
    this.el.eternitySub.textContent = `total ${fmt(s.eternityTotal)}`;
    this.el.infinitudes.textContent = fmt(s.infinitudes);
    this.el.infinitudeSub.textContent = `total ${fmt(s.infinitudeTotal)}`;
    this.el.paragons.textContent = fmt(s.paragons);
    this.el.paragonSub.textContent = `total ${fmt(s.paragonTotal)}`;
    this.el.apexes.textContent = fmt(s.apexes);
    this.el.apexSub.textContent = `total ${fmt(s.apexTotal)}`;
    this.el.ultimates.textContent = fmt(s.ultimates);
    this.el.ultimaSub.textContent = `total ${fmt(s.ultimaTotal)}`;
    this.el.pinnacles.textContent = fmt(s.pinnacles);
    this.el.pinnacleSub.textContent = `total ${fmt(s.pinnacleTotal)}`;
    this.el.summits.textContent = fmt(s.summits);
    this.el.summitSub.textContent = `total ${fmt(s.summitTotal)}`;
    this.el.horizons.textContent = fmt(s.horizons);
    this.el.horizonSub.textContent = `total ${fmt(s.horizonTotal)}`;
    this.el.eschatons.textContent = fmt(s.eschatons);
    this.el.eschatonSub.textContent = `total ${fmt(s.eschatonTotal)}`;
    this.el.firmaments.textContent = fmt(s.firmaments);
    this.el.firmamentSub.textContent = `total ${fmt(s.firmamentTotal)}`;

    // Progressive disclosure keeps the header clean in the early game.
    this._show("res-flux", true);
    this._show("res-stardust", s.asc > 0 || s.stardust.gt(0));
    this._show("res-cores", s.sing > 0 || s.cores.gt(0));
    this._show("res-resonance", s.resonance.gt(0) || s.resGens.some((x) => x > 0));
    this._show("res-echoes", s.trans > 0 || s.echoes.gt(0));
    this._show("res-axioms", s.conv > 0 || s.axiomTotal.gt(0));
    this._show("res-essence", s.unbind > 0 || s.essenceTotal.gt(0));
    this._show("res-novae", s.realize > 0 || s.novaTotal.gt(0));
    this._show("res-aeons", s.confluence > 0 || s.aeonTotal.gt(0));
    this._show("res-luminaries", s.apotheosis > 0 || s.luminaryTotal.gt(0));
    this._show("res-zeniths", s.zenith > 0 || s.zenithTotal.gt(0));
    this._show("res-eternities", s.eternity > 0 || s.eternityTotal.gt(0));
    this._show("res-infinitudes", s.infinitude > 0 || s.infinitudes.gt(0) || s.infinitudeTotal.gt(0));
    this._show("res-paragons", s.paragon > 0 || s.paragons.gt(0) || s.paragonTotal.gt(0));
    this._show("res-apexes", s.apex > 0 || s.apexes.gt(0) || s.apexTotal.gt(0));
    this._show("res-ultimates", s.ultima > 0 || s.ultimates.gt(0) || s.ultimaTotal.gt(0));
    this._show("res-pinnacles", s.pinnacle > 0 || s.pinnacles.gt(0) || s.pinnacleTotal.gt(0));
    this._show("res-summits", s.summit > 0 || s.summits.gt(0) || s.summitTotal.gt(0));
    this._show("res-horizons", s.horizon > 0 || s.horizons.gt(0) || s.horizonTotal.gt(0));
    this._show("res-eschatons", s.eschaton > 0 || s.eschatons.gt(0) || s.eschatonTotal.gt(0));
    this._show("res-firmaments", s.firmament > 0 || s.firmaments.gt(0) || s.firmamentTotal.gt(0) || E.canFirmament(s));

    const ready = now >= s.surgeReadyAt;
    const active = s.surgeEnd > now;
    this.el.surge.classList.toggle("active", active);
    this.el.surge.disabled = !ready;
    this.el.surgeLabel.textContent = active
      ? `Surge ${Math.ceil((s.surgeEnd - now) / 1000)}s`
      : ready
        ? "Surge"
        : `Surge ${Math.ceil((s.surgeReadyAt - now) / 1000)}s`;
  }

  renderView() {
    if (this._pointerDown) return; // defer while a press is in flight
    const s = this.state;
    const now = Date.now();
    const views = {
      produce: () => this._produce(now),
      permanent: () => this._permanent(now),
      automation: () => this._relays(now),
      resets: () => this._asc(now),
      records: () => this._stats(now),
      // Internal aliases keep direct links/tests from older saves or wrappers
      // useful without putting the old ten-tab layout back on screen.
      gens: () => this._gens(now),
      upgs: () => this._upgs(now),
      conduits: () => this._conduits(now),
      amps: () => this._amps(now),
      flux: () => this._flux(now),
      res: () => this._res(now),
      attune: () => this._attune(now),
      laws: () => this._laws(now),
      vows: () => this._vows(now),
      edicts: () => this._edicts(now),
      accords: () => this._accords(now),
      decrees: () => this._decrees(now),
      doctrines: () => this._doctrines(now),
      tenets: () => this._tenets(now),
      sigils: () => this._sigils(now),
      seals: () => this._seals(now),
      mandates: () => this._mandates(now),
      crests: () => this._crests(now),
      crowns: () => this._crowns(now),
      mirrors: () => this._mirrors(now),
      verdicts: () => this._verdicts(now),
      firmamentEdicts: () => this._firmamentEdicts(now),
      relays: () => this._relays(now),
      asc: () => this._asc(now),
      stats: () => this._stats(now),
    };
    const render = views[this.tab] || views.produce;
    this.el.view.innerHTML = render();
    this._syncTabs();
  }

  _sectionNav(group, items) {
    const active = this.sections[group];
    return `<nav class="section-tabs" aria-label="${group} sections">${items
      .map(
        ([id, label]) =>
          `<button class="section-tab ${id === active ? "active" : ""}" data-group="${group}" data-section="${id}">${label}</button>`
      )
      .join("")}</nav>`;
  }

  _produce(now) {
    const nav = this._sectionNav("produce", [
      ["gens", "Generators"],
      ["upgs", "Upgrades"],
      ["boosts", "Amplifier & Flux"],
    ]);
    const section = this.sections.produce;
    if (section === "upgs") return nav + this._upgs(now);
    if (section === "boosts") return nav + this._amps(now) + this._flux(now);
    return nav + this._gens(now);
  }

  _permanent(now) {
    const nav = this._sectionNav("permanent", [
      ["res", "Resonance"],
      ["conduits", "Conduits"],
      ["attune", "Attunements"],
      ["laws", "Aether Laws"],
      ["vows", "Vows"],
      ["edicts", "Aeon Edicts"],
      ["accords", "Luminary Accords"],
      ["decrees", "Zenith Decrees"],
      ["doctrines", "Eternity Doctrines"],
      ["tenets", "Infinitude Tenets"],
      ["sigils", "Paragon Sigils"],
      ["seals", "Apex Seals"],
      ["mandates", "Ultima Mandates"],
      ["crests", "Pinnacle Crests"],
      ["crowns", "Summit Crowns"],
      ["mirrors", "Horizon Mirrors"],
      ["verdicts", "Eschaton Verdicts"],
      ["firmamentEdicts", "Firmament Edicts"],
    ]);
    const section = this.sections.permanent;
    if (section === "conduits") return nav + this._conduits(now);
    if (section === "attune") return nav + this._attune(now);
    if (section === "laws") return nav + this._laws(now);
    if (section === "vows") return nav + this._vows(now);
    if (section === "edicts") return nav + this._edicts(now);
    if (section === "accords") return nav + this._accords(now);
    if (section === "decrees") return nav + this._decrees(now);
    if (section === "doctrines") return nav + this._doctrines(now);
    if (section === "tenets") return nav + this._tenets(now);
    if (section === "sigils") return nav + this._sigils(now);
    if (section === "seals") return nav + this._seals(now);
    if (section === "mandates") return nav + this._mandates(now);
    if (section === "crests") return nav + this._crests(now);
    if (section === "crowns") return nav + this._crowns(now);
    if (section === "mirrors") return nav + this._mirrors(now);
    if (section === "verdicts") return nav + this._verdicts(now);
    if (section === "firmamentEdicts") return nav + this._firmamentEdicts(now);
    return nav + this._res(now);
  }

  _gens(now) {
    const s = this.state;
    let h = `<h2>Generators</h2><p class="hint">Buy generators with aether. They produce aether and a little flux every second. Every ${C.GEN_MILESTONE_FIRST} units doubles the count threshold: each milestone reached multiplies that tier's output x${C.GEN_MILESTONE_POWER}, and the price of the next unit still grows ${C.GEN_COST_MULT}x.</p>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      const cost = E.genUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const out = E.genAetherOutput(s, i);
      const fluxOut = E.genFluxOutput(s, i);
      const steps = E.genMilestoneSteps(s.gens[i]);
      const next = E.genNextMilestone(s, i);
      const milestone = steps > 0 ? ` · ${steps} milestone${steps === 1 ? "" : "s"} x${fmt(E.genMilestoneMult(s, i))}` : "";
      const nextLine = next === null ? "all milestones reached" : `next milestone at ${fmtInt(next)} units`;
      const conduit = s.conduits[i] > 0 ? ` · conduit x${fmt(E.conduitAetherMult(s, i))}` : "";
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${g.name} <span class="count">x${fmtInt(s.gens[i])}</span></div>
          <div class="row-desc">${g.desc}</div>
          <div class="row-sub">+${fmt(out)} aether/s${g.flux ? ` · +${fmt(fluxOut)} flux/s` : ""}${conduit}${milestone}</div>
          <div class="row-sub">${nextLine}</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-gen" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
          <button data-action="buy-gen-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>
        </div>
      </div>`;
    }
    return h;
  }

  _upgs(now) {
    const s = this.state;
    let h = `<h2>Upgrades</h2><p class="hint">Each upgrade triples one generator's output. Very deep upgrade/Conduit stacks also raise that tier's future unit prices, so stacking one tier eventually yields to broad growth. Upgrade cost itself grows ${C.UPG_COST_MULT}x per level.</p>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      const cost = E.upgCost(s, i);
      const afford = s.aether.gte(cost);
      const owned = s.upg[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${g.name} Upgrade <span class="count">Lv ${fmtInt(owned)}</span></div>
          <div class="row-desc">Triples ${g.name} output. Next: x${C.UPG_POWER} (total x${fmt(D(C.UPG_POWER).pow(owned + 1))}).</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-upg" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
        </div>
      </div>`;
    }
    return h;
  }

  _conduits(now) {
    const s = this.state;
    let h = `<h2>Conduits</h2>
      <p class="hint">Conduits are bought with aether but their levels are <strong>permanent</strong> — they survive every reset. A level multiplies its tier; beyond a generous free-stack threshold it also raises future unit prices. Its own cost grows ${C.CONDUIT_COST_MULT}x, preventing one enhanced tier from replacing the whole ladder.</p>
      <div class="row"><div class="row-main"><div class="row-title">Total conduit levels</div>
      <div class="row-sub">${fmtInt(s.conduits.reduce((a, b) => a + b, 0))} · attunement multiplier x${fmt(E.attunementMods(s).aether)}</div></div></div>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const c = C.CONDUITS[i];
      const cost = E.conduitUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const lvl = s.conduits[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${c.name} <span class="count">Lv ${fmtInt(lvl)}</span></div>
          <div class="row-desc">${c.desc} Now: aether x${fmt(E.conduitAetherMult(s, i))}, flux x${fmt(E.conduitFluxMult(s, i))}.</div>
          <div class="row-sub">Cost: ${fmt(cost)} aether</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-conduit" data-i="${i}" ${afford ? "" : "disabled"}>Buy</button>
          <button data-action="buy-conduit-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>
        </div>
      </div>`;
    }
    return h;
  }

  _amps(now) {
    const s = this.state;
    const cost = E.ampCost(s);
    const afford = s.aether.gte(cost.aether) && s.flux.gte(cost.flux);
    return `<h2>Amplifiers</h2>
      <p class="hint">Amplifiers spend aether and flux to double all aether production. Flux only matters because it feeds this.</p>
      <div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Global Amplifier <span class="count">Lv ${fmtInt(s.amp)}</span></div>
          <div class="row-desc">Doubles all aether production. Total multiplier x${fmt(D(C.AMP_POWER).pow(s.amp))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.flux)} flux</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-amp" ${afford ? "" : "disabled"}>Buy</button>
        </div>
      </div>`;
  }

  _flux(now) {
    const s = this.state;
    const cost = E.condenseCost(s);
    const gain = E.condenseGain(s, now);
    const afford = s.flux.gte(cost);
    return `<h2>Flux</h2>
      <p class="hint">Flux is a secondary currency. It never stands alone: it buys Amplifiers, and can be condensed straight into aether.</p>
      <div class="row">
        <div class="row-main">
          <div class="row-title">Stored flux</div>
          <div class="row-sub">${fmt(s.flux)} (+${fmt(E.fluxPS(s))}/s)</div>
        </div>
      </div>
      <div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Condense Flux</div>
          <div class="row-desc">Spend ${fmt(cost)} flux for ${fmt(gain)} aether (${C.CONDENSE_SECONDS}s of production). Each condense this run costs ${C.CONDENSE_COST_MULT}x more flux than the last; it resets with the run. Condensed ${fmtInt(s.condenses)} this run.</div>
        </div>
        <div class="row-actions">
          <button data-action="condense" ${afford ? "" : "disabled"}>Condense</button>
        </div>
      </div>`;
  }

  _res(now) {
    const s = this.state;
    let h = `<h2>Resonance</h2>
      <p class="hint">Resonators are bought with aether and wiped with the run, but the resonance they generate is <strong>permanent</strong> and is never lost to resets. Spend it on Harmony Upgrades — every one of them multiplies aether production or a currency that feeds it.</p>
      <div class="row">
        <div class="row-main">
          <div class="row-title">Stored resonance</div>
          <div class="row-sub">${fmt(s.resonance)} (+${fmt(E.resonancePS(s))}/s)</div>
        </div>
      </div>`;
    for (let i = 0; i < C.RES_COUNT; i++) {
      const r = C.RESONATORS[i];
      const cost = E.resUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const out = D(r.res).mul(s.resGens[i]);
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${r.name} <span class="count">x${fmtInt(s.resGens[i])}</span></div>
          <div class="row-desc">Resonator. Cost scales ${C.RES_COST_MULT}x per unit, so resonance production stagnates — reset to push further.</div>
          <div class="row-sub">+${fmt(out)} resonance/s</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-res-gen" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
          <button data-action="buy-res-gen-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>
        </div>
      </div>`;
    }
    h += `<h2>Harmony Upgrades</h2>
      <p class="hint">Permanent multipliers bought with resonance. Costs grow ${C.RES_UPG_COST_MULT}x per level, so they always outrun the effect — budget resonance wisely.</p>`;
    for (let i = 0; i < C.RES_UPGRADES.length; i++) {
      const u = C.RES_UPGRADES[i];
      const cost = E.resUpgCost(s, i);
      const afford = s.resonance.gte(cost);
      const owned = s.resUpg[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${u.name} <span class="count">Lv ${fmtInt(owned)}</span></div>
          <div class="row-desc">${u.desc} Total x${fmt(D(u.power).pow(owned))}.</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-res-upg" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
        </div>
      </div>`;
    }
    return h;
  }

  _attune(now) {
    const s = this.state;
    let h = `<h2>Attunements</h2>
      <p class="hint">Echoes are earned by Transcending. Their <strong>lifetime total</strong> powers the global Echo multiplier, so spending banked Echoes here is pure gain — you can never weaken yourself. Costs grow ${C.ATTUNEMENT_COST_MULT}x per level against at most ${C.ATTUNEMENTS[0].power}x of effect, so the shop always stagnates.</p>
      <div class="row">
        <div class="row-main">
          <div class="row-title">Banked Echoes <span class="count">${fmt(s.echoes)}</span></div>
          <div class="row-sub">Lifetime ${fmt(s.echoTotal)} → global aether x${fmt(D(1).add(s.echoTotal).pow(C.TRANSCEND_MULT_EXP))}</div>
        </div>
      </div>`;
    for (let i = 0; i < C.ATTUNEMENTS.length; i++) {
      const a = C.ATTUNEMENTS[i];
      const cost = E.attuCost(s, i);
      const afford = s.echoes.gte(cost);
      const owned = s.attunements[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${a.name} <span class="count">Lv ${fmtInt(owned)}</span></div>
          <div class="row-desc">${a.desc} Total x${fmt(D(a.power).pow(owned))}.</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-attunement" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
        </div>
      </div>`;
    }
    return h;
  }

  _laws(now) {
    const s = this.state;
    let h = `<h2>Aether Laws</h2>
      <p class="hint">Laws are permanent and infinite. Every level spends <strong>both aether and banked Axioms</strong>; lifetime Axioms keep powering your global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.LAW_AETHER_COST_MULT))}x and Axiom cost grows ${fmt(C.LAW_AXIOM_COST_MULT)}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Axiom record</div>
        <div class="row-sub">${fmt(s.axioms)} banked · ${fmt(s.axiomTotal)} this cycle → aether x${fmt(D(1).add(s.axiomTotal).pow(C.CONVERGE_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.AETHER_LAWS.length; i++) {
      const law = C.AETHER_LAWS[i];
      const cost = E.lawCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.axioms.gte(cost.axioms);
      const level = s.laws[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${law.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${law.desc} Total x${fmt(D(law.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.axioms)} Axioms</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-law" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _vows(now) {
    const s = this.state;
    let h = `<h2>Vows</h2>
      <p class="hint">Vows are permanent and infinite, bought with banked Essence after the first Unbinding. Lifetime Essence keeps powering your global multiplier, so spending cannot weaken you — the shop is pure upside. Cost grows ${fmt(C.VOW_COST_MULT)}x Essence per level, far faster than every effect, so the shop always stagnates.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Essence record</div>
        <div class="row-sub">${fmt(s.essence)} banked · ${fmt(s.essenceTotal)} lifetime → aether x${fmt(D(1).add(s.essenceTotal).pow(C.UNBIND_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.VOWS.length; i++) {
      const v = C.VOWS[i];
      const cost = E.vowCost(s, i);
      const afford = s.essence.gte(cost);
      const level = s.vows[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${v.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${v.desc} Total x${fmt(D(v.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost)} Essence</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-vow" data-i="${i}" ${afford ? "" : "disabled"}>Swear</button>
        </div>
      </div>`;
    }
    return h;
  }

  _edicts(now) {
    const s = this.state;
    let h = `<h2>Aeon Edicts</h2>
      <p class="hint">Edicts are permanent and infinite after the first Confluence. Every level spends <strong>both aether and banked Aeons</strong>; lifetime Aeons keep powering your global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.EDICT_AETHER_COST_MULT))}x and Aeon cost grows 1e${Math.round(Math.log10(C.EDICT_AEON_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Aeon record</div>
        <div class="row-sub">${fmt(s.aeons)} banked · ${fmt(s.aeonTotal)} lifetime → aether x${fmt(D(1).add(s.aeonTotal).pow(C.CONFLUENCE_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.AEON_EDICTS.length; i++) {
      const edict = C.AEON_EDICTS[i];
      const cost = E.edictCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.aeons.gte(cost.aeons);
      const level = s.edicts[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${edict.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${edict.desc} Total x${fmt(D(edict.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.aeons)} Aeons</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-edict" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _accords(now) {
    const s = this.state;
    let h = `<h2>Luminary Accords</h2>
      <p class="hint">Accords are permanent and infinite after the first Apotheosis. Every level spends <strong>both aether and banked Luminaries</strong>; lifetime Luminaries keep powering your global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.ACCORD_AETHER_COST_MULT))}x and Luminary cost grows 1e${Math.round(Math.log10(C.ACCORD_LUMINARY_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Luminary record</div>
        <div class="row-sub">${fmt(s.luminaries)} banked · ${fmt(s.luminaryTotal)} lifetime → aether x${fmt(D(1).add(s.luminaryTotal).pow(C.APOTHEOSIS_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.LUMINARY_ACCORDS.length; i++) {
      const accord = C.LUMINARY_ACCORDS[i];
      const cost = E.accordCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.luminaries.gte(cost.luminaries);
      const level = s.accords[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${accord.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${accord.desc} Total x${fmt(D(accord.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.luminaries)} Luminaries</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-accord" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _decrees(now) {
    const s = this.state;
    let h = `<h2>Zenith Decrees</h2>
      <p class="hint">Decrees are permanent and infinite after the first Zenith. Every level spends <strong>both aether and banked Zeniths</strong>; lifetime Zeniths keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.DECREE_AETHER_COST_MULT))}x and Zenith cost grows 1e${Math.round(Math.log10(C.DECREE_ZENITH_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Zenith record</div>
        <div class="row-sub">${fmt(s.zeniths)} banked · ${fmt(s.zenithTotal)} lifetime → aether x${fmt(D(1).add(s.zenithTotal).pow(C.ZENITH_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.ZENITH_DECREES.length; i++) {
      const decree = C.ZENITH_DECREES[i];
      const cost = E.decreeCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.zeniths.gte(cost.zeniths);
      const level = s.decrees[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${decree.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${decree.desc} Total x${fmt(D(decree.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.zeniths)} Zeniths</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-decree" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _doctrines(now) {
    const s = this.state;
    let h = `<h2>Eternity Doctrines</h2>
      <p class="hint">Doctrines are permanent and infinite after the first Eternity. Every level spends <strong>both aether and banked Eternities</strong>; lifetime Eternities keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.DOCTRINE_AETHER_COST_MULT))}x and Eternity cost grows 1e${Math.round(Math.log10(C.DOCTRINE_ETERNITY_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Eternity record</div>
        <div class="row-sub">${fmt(s.eternities)} banked · ${fmt(s.eternityTotal)} lifetime → aether x${fmt(D(1).add(s.eternityTotal).pow(C.ETERNITY_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.ETERNITY_DOCTRINES.length; i++) {
      const doctrine = C.ETERNITY_DOCTRINES[i];
      const cost = E.doctrineCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.eternities.gte(cost.eternities);
      const level = s.doctrines[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${doctrine.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${doctrine.desc} Total x${fmt(D(doctrine.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.eternities)} Eternities</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-doctrine" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _tenets(now) {
    const s = this.state;
    let h = `<h2>Infinitude Tenets</h2>
      <p class="hint">Tenets are permanent and infinite after the first Infinitude. Every level spends <strong>both aether and banked Infinitudes</strong>; lifetime Infinitudes keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.TENET_AETHER_COST_MULT))}x and Infinitude cost grows 1e${Math.round(Math.log10(C.TENET_INFINITUDE_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Infinitude record</div>
        <div class="row-sub">${fmt(s.infinitudes)} banked · ${fmt(s.infinitudeTotal)} lifetime → aether x${fmt(D(1).add(s.infinitudeTotal).pow(C.INFINITUDE_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.INFINITUDE_TENETS.length; i++) {
      const tenet = C.INFINITUDE_TENETS[i];
      const cost = E.tenetCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.infinitudes.gte(cost.infinitudes);
      const level = s.tenets[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${tenet.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${tenet.desc} Total x${fmt(D(tenet.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.infinitudes)} Infinitudes</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-tenet" data-i="${i}" ${afford ? "" : "disabled"}>Enact</button>
        </div>
      </div>`;
    }
    return h;
  }

  _sigils(now) {
    const s = this.state;
    let h = `<h2>Paragon Sigils</h2>
      <p class="hint">Sigils are permanent and infinite after the first Paragon. Every level spends <strong>both aether and banked Paragons</strong>; lifetime Paragons keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.SIGIL_AETHER_COST_MULT))}x and Paragon cost grows 1e${Math.round(Math.log10(C.SIGIL_PARAGON_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Paragon record</div>
        <div class="row-sub">${fmt(s.paragons)} banked · ${fmt(s.paragonTotal)} lifetime → aether x${fmt(D(1).add(s.paragonTotal).pow(C.PARAGON_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.PARAGON_SIGILS.length; i++) {
      const sigil = C.PARAGON_SIGILS[i];
      const cost = E.sigilCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.paragons.gte(cost.paragons);
      const level = s.sigils[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${sigil.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${sigil.desc} Total x${fmt(D(sigil.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.paragons)} Paragons</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-sigil" data-i="${i}" ${afford ? "" : "disabled"}>Inscribe</button>
        </div>
      </div>`;
    }
    return h;
  }

  _seals(now) {
    const s = this.state;
    let h = `<h2>Apex Seals</h2>
      <p class="hint">Seals are permanent and infinite after the first Apex. Every level spends <strong>both aether and banked Apexes</strong>; lifetime Apexes keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.SEAL_AETHER_COST_MULT))}x and Apex cost grows 1e${Math.round(Math.log10(C.SEAL_APEX_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Apex record</div>
        <div class="row-sub">${fmt(s.apexes)} banked · ${fmt(s.apexTotal)} lifetime → aether x${fmt(D(1).add(s.apexTotal).pow(C.APEX_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.APEX_SEALS.length; i++) {
      const seal = C.APEX_SEALS[i];
      const cost = E.sealCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.apexes.gte(cost.apexes);
      const level = s.seals[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${seal.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${seal.desc} Total x${fmt(D(seal.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.apexes)} Apexes</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-seal" data-i="${i}" ${afford ? "" : "disabled"}>Press</button>
        </div>
      </div>`;
    }
    return h;
  }

  _mandates(now) {
    const s = this.state;
    let h = `<h2>Ultima Mandates</h2>
      <p class="hint">Mandates are permanent and infinite after the first Ultima. Every level spends <strong>both aether and banked Ultimates</strong>; lifetime Ultimates keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.MANDATE_AETHER_COST_MULT))}x and Ultima cost grows 1e${Math.round(Math.log10(C.MANDATE_ULTIMA_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Ultima record</div>
        <div class="row-sub">${fmt(s.ultimates)} banked · ${fmt(s.ultimaTotal)} lifetime → aether x${fmt(D(1).add(s.ultimaTotal).pow(C.ULTIMA_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.ULTIMA_MANDATES.length; i++) {
      const mandate = C.ULTIMA_MANDATES[i];
      const cost = E.mandateCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.ultimates.gte(cost.ultimates);
      const level = s.mandates[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${mandate.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${mandate.desc} Total x${fmt(D(mandate.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.ultimates)} Ultimates</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-mandate" data-i="${i}" ${afford ? "" : "disabled"}>Decree</button>
        </div>
      </div>`;
    }
    return h;
  }

  _crests(now) {
    const s = this.state;
    let h = `<h2>Pinnacle Crests</h2>
      <p class="hint">Crests are permanent and infinite after the first Pinnacle. Every level spends <strong>both aether and banked Pinnacles</strong>; lifetime Pinnacles keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.CREST_AETHER_COST_MULT))}x and Pinnacle cost grows 1e${Math.round(Math.log10(C.CREST_PINNACLE_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Pinnacle record</div>
        <div class="row-sub">${fmt(s.pinnacles)} banked · ${fmt(s.pinnacleTotal)} lifetime → aether x${fmt(D(1).add(s.pinnacleTotal).pow(C.PINNACLE_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.PINNACLE_CRESTS.length; i++) {
      const crest = C.PINNACLE_CRESTS[i];
      const cost = E.crestCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.pinnacles.gte(cost.pinnacles);
      const level = s.crests[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${crest.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${crest.desc} Total x${fmt(D(crest.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.pinnacles)} Pinnacles</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-crest" data-i="${i}" ${afford ? "" : "disabled"}>Raise</button>
        </div>
      </div>`;
    }
    return h;
  }

  _crowns(now) {
    const s = this.state;
    let h = `<h2>Summit Crowns</h2>
      <p class="hint">Crowns are permanent and infinite after the first Summit. Every level spends <strong>both aether and banked Summits</strong>; lifetime Summits keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.CROWN_AETHER_COST_MULT))}x and Summit cost grows 1e${Math.round(Math.log10(C.CROWN_SUMMIT_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Summit record</div>
        <div class="row-sub">${fmt(s.summits)} banked · ${fmt(s.summitTotal)} lifetime → aether x${fmt(D(1).add(s.summitTotal).pow(C.SUMMIT_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.SUMMIT_CROWNS.length; i++) {
      const crown = C.SUMMIT_CROWNS[i];
      const cost = E.crownCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.summits.gte(cost.summits);
      const level = s.crowns[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${crown.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${crown.desc} Total x${fmt(D(crown.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.summits)} Summits</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-crown" data-i="${i}" ${afford ? "" : "disabled"}>Wear</button>
        </div>
      </div>`;
    }
    return h;
  }

  _mirrors(now) {
    const s = this.state;
    let h = `<h2>Horizon Mirrors</h2>
      <p class="hint">Mirrors are permanent and infinite after the first Horizon. Every level spends <strong>both aether and banked Horizons</strong>; lifetime Horizons keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.MIRROR_AETHER_COST_MULT))}x and Horizon cost grows 1e${Math.round(Math.log10(C.MIRROR_HORIZON_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Horizon record</div>
        <div class="row-sub">${fmt(s.horizons)} banked · ${fmt(s.horizonTotal)} lifetime → aether x${fmt(D(1).add(s.horizonTotal).pow(C.HORIZON_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.HORIZON_MIRRORS.length; i++) {
      const mirror = C.HORIZON_MIRRORS[i];
      const cost = E.mirrorCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.horizons.gte(cost.horizons);
      const level = s.mirrors[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${mirror.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${mirror.desc} Total x${fmt(D(mirror.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.horizons)} Horizons</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-mirror" data-i="${i}" ${afford ? "" : "disabled"}>Align</button>
        </div>
      </div>`;
    }
    return h;
  }

  _verdicts(now) {
    const s = this.state;
    let h = `<h2>Eschaton Verdicts</h2>
      <p class="hint">Verdicts are permanent and infinite after the first Eschaton. Every level spends <strong>both aether and banked Eschatons</strong>; lifetime Eschatons keep powering the global multiplier, so spending cannot weaken you. Aether cost grows 1e${Math.round(Math.log10(C.VERDICT_AETHER_COST_MULT))}x and Eschaton cost grows 1e${Math.round(Math.log10(C.VERDICT_ESCHATON_COST_MULT))}x per level, far faster than every effect.</p>
      <div class="row"><div class="row-main">
        <div class="row-title">Eschaton record</div>
        <div class="row-sub">${fmt(s.eschatons)} banked · ${fmt(s.eschatonTotal)} lifetime → aether x${fmt(D(1).add(s.eschatonTotal).pow(C.ESCHATON_MULT_EXP))}</div>
      </div></div>`;
    for (let i = 0; i < C.ESCHATON_VERDICTS.length; i++) {
      const verdict = C.ESCHATON_VERDICTS[i];
      const cost = E.verdictCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.eschatons.gte(cost.eschatons);
      const level = s.verdicts[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${verdict.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${verdict.desc} Total x${fmt(D(verdict.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.eschatons)} Eschatons</div>
        </div>
        <div class="row-actions">
          <button data-action="buy-verdict" data-i="${i}" ${afford ? "" : "disabled"}>Render</button>
        </div>
      </div>`;
    }
    return h;
  }

  _firmamentEdicts(now) {
    const s = this.state;
    let h = `<h2>Firmament Edicts</h2>
      <p class="hint">Spend Aether and banked Firmaments for permanent growth. Lifetime Firmaments keep their Aether multiplier even when you spend banked Firmaments. Both costs rise sharply, so each track eventually slows before another reset pushes further.</p>
      <div class="row"><div class="row-main"><div class="row-title">Firmament record</div>
      <div class="row-sub">${fmt(s.firmaments)} banked · ${fmt(s.firmamentTotal)} lifetime → aether x${fmt(D(1).add(s.firmamentTotal).pow(C.FIRMAMENT_MULT_EXP))}</div></div></div>`;
    for (let i = 0; i < C.FIRMAMENT_EDICTS.length; i++) {
      const edict = C.FIRMAMENT_EDICTS[i];
      const cost = E.firmamentEdictCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.firmaments.gte(cost.firmaments);
      const level = s.firmamentEdicts[i];
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${edict.name} <span class="count">Lv ${fmtInt(level)}</span></div>
          <div class="row-desc">${edict.desc} Total x${fmt(D(edict.power).pow(level))}.</div>
          <div class="row-sub">Cost: ${fmt(cost.aether)} aether + ${fmt(cost.firmaments)} Firmaments</div>
        </div>
        <div class="row-actions"><button data-action="buy-firmament-edict" data-i="${i}" ${afford ? "" : "disabled"}>Invest</button></div>
      </div>`;
    }
    return h;
  }

  _relays(now) {
    const s = this.state;
    let h = `<h2>Relays</h2>
      <p class="hint">Relays automate what you would otherwise click. They never create resources — every purchase and reset is exactly the one you could perform by hand, at the same prices, so idle and active play share one economy. Reset relays wait ${C.RELAY_MIN_RUN_SECONDS}s after a reset before firing again, so each run still gathers flux and buys amplifiers.</p>`;
    const groups = [
      { title: "Resonance Relays", cur: "resonance", note: "Bought with permanent Resonance." },
      { title: "Echo Relays", cur: "echoes", note: "Bought with banked Echoes (spending them never lowers your multiplier)." },
      { title: "Essence Relays", cur: "essence", note: "Bought with banked Essence after the first Unbinding; lifetime Essence keeps its multiplier." },
      { title: "Nova Relays", cur: "novae", note: "Bought with banked Novae after the first Realization; the Nova total keeps its multiplier forever." },
      { title: "Aeon Relays", cur: "aeons", note: "Bought with banked Aeons after the first Confluence; lifetime Aeons keep their multiplier forever." },
      { title: "Luminary Relays", cur: "luminaries", note: "Bought with banked Luminaries after the first Apotheosis; lifetime Luminaries keep their multiplier forever." },
      { title: "Zenith Relays", cur: "zeniths", note: "Bought with banked Zeniths after the first Zenith; lifetime Zeniths keep their multiplier forever." },
      { title: "Eternity Relays", cur: "eternities", note: "Bought with banked Eternities after the first Eternity; lifetime Eternities keep their multiplier forever." },
      { title: "Infinitude Relays", cur: "infinitudes", note: "Bought with banked Infinitudes after the first Infinitude; lifetime Infinitudes keep their multiplier forever." },
      { title: "Paragon Relays", cur: "paragons", note: "Bought with banked Paragons after the first Paragon; lifetime Paragons keep their multiplier forever." },
      { title: "Apex Relays", cur: "apexes", note: "Bought with banked Apexes after the first Apex; lifetime Apexes keep their multiplier forever." },
      { title: "Ultima Relays", cur: "ultimates", note: "Bought with banked Ultimates after the first Ultima; lifetime Ultimates keep their multiplier forever." },
      { title: "Pinnacle Relays", cur: "pinnacles", note: "Bought with banked Pinnacles after the first Pinnacle; lifetime Pinnacles keep their multiplier forever." },
      { title: "Summit Relays", cur: "summits", note: "Bought with banked Summits after the first Summit; lifetime Summits keep their multiplier forever." },
      { title: "Horizon Relays", cur: "horizons", note: "Bought with banked Horizons after the first Horizon; lifetime Horizons keep their multiplier forever." },
      { title: "Firmament Relays", cur: "firmaments", note: "Bought with banked Firmaments; lifetime Firmaments keep their multiplier forever." },
      { title: "Eschaton Relays", cur: "eschatons", note: "Bought with banked Eschatons after the first Eschaton; lifetime Eschatons keep their multiplier forever." },
    ];
    for (const grp of groups) {
      h += `<h2>${grp.title}</h2><p class="hint">${grp.note}</p>`;
      for (let i = 0; i < C.RELAYS.length; i++) {
        const r = C.RELAYS[i];
        if (r.currency !== grp.cur) continue;
        const owned = s.relays[i] > 0;
        const cost = D(r.cost);
        const afford = !owned && s[grp.cur].gte(cost);
        h += `<div class="row ${owned ? "" : afford ? "" : "dim"}">
          <div class="row-main">
            <div class="row-title">${r.name} ${owned ? '<span class="count">ACTIVE</span>' : ""}</div>
            <div class="row-desc">${r.desc}</div>
          </div>
          <div class="row-actions">
            ${
              owned
                ? `<button disabled>Owned</button>`
                : `<button data-action="buy-relay" data-id="${r.id}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>`
            }
          </div>
        </div>`;
      }
    }
    return h;
  }

  _prestigeRow(opts) {
    const { title, count, desc, sub, can, action, label, extra } = opts;
    return `<div class="row ${can ? "" : "dim"}">
      <div class="row-main">
        <div class="row-title">${title} <span class="count">${count}</span></div>
        <div class="row-desc">${desc}</div>
        <div class="row-sub">${sub}</div>
        ${extra ? `<div class="row-sub">${extra}</div>` : ""}
      </div>
      <div class="row-actions">
        <button data-action="${action}" ${can ? "" : "disabled"}>${label}</button>
      </div>
    </div>`;
  }

  _asc(now) {
    const s = this.state;
    const req = E.ascensionReq(s);
    const gain = E.ascensionGain(s);
    const can = E.canAscend(s);
    const sreq = E.singularityReq(s);
    const sgain = E.singularityGain(s);
    const scan = E.canSingularity(s);
    const treq = E.transcendenceReq(s);
    const tgain = E.transcendenceGain(s);
    const tcan = E.canTranscend(s);
    const creq = E.convergenceReq(s);
    const cgain = E.convergenceGain(s);
    const ccan = E.canConverge(s);
    const ureq = E.unbindingReq(s);
    const ugain = E.unbindingGain(s);
    const ucan = E.canUnbind(s);
    const rreq = E.realizationReq(s);
    const rgain = E.realizationGain(s);
    const rcan = E.canRealize(s);
    const cfreq = E.confluenceReq(s);
    const cfgain = E.confluenceGain(s);
    const cfcan = E.canConfluence(s);
    const areq = E.apotheosisReq(s);
    const again = E.apotheosisGain(s);
    const acan = E.canApotheosis(s);
    const zreq = E.zenithReq(s);
    const zgain = E.zenithGain(s);
    const zcan = E.canZenith(s);
    const ireq = E.eternityReq(s);
    const igain = E.eternityGain(s);
    const ican = E.canEternity(s);
    const nreq = E.infinitudeReq(s);
    const ngain = E.infinitudeGain(s);
    const ncan = E.canInfinitude(s);
    const preq = E.paragonReq(s);
    const pgain = E.paragonGain(s);
    const pcan = E.canParagon(s);
    const xreq = E.apexReq(s);
    const xgain = E.apexGain(s);
    const xcan = E.canApex(s);
    const vreq = E.ultimaReq(s);
    const vgain = E.ultimaGain(s);
    const vcan = E.canUltima(s);
    const pnreq = E.pinnacleReq(s);
    const pngain = E.pinnacleGain(s);
    const pncan = E.canPinnacle(s);
    const smreq = E.summitReq(s);
    const smgain = E.summitGain(s);
    const smcan = E.canSummit(s);
    const hreq = E.horizonReq(s);
    const hgain = E.horizonGain(s);
    const hcan = E.canHorizon(s);
    const ereq = E.eschatonReq(s);
    const egain = E.eschatonGain(s);
    const ecan = E.canEschaton(s);
    const freq = E.firmamentReq(s);
    const fgain = E.firmamentGain(s);
    const fcan = E.canFirmament(s);

    return `<h2>Ascension</h2>
      <p class="hint">Ascension resets this run (aether, flux, generators, upgrades, amplifiers) and grants Stardust. Stardust permanently multiplies all aether production. Requirements scale ${C.ASC_REQ_MULT}x each time, so resets are never swept.</p>
      ${this._prestigeRow({
        title: "Ascend",
        count: `x${fmtInt(s.asc)}`,
        desc: `Need ${fmt(req)} aether earned this run. You have ${fmt(s.runAether)}.`,
        sub: `Gain: ${fmt(gain)} Stardust · current bonus x${fmt(D(1).add(s.stardust).pow(C.ASC_MULT_EXP))}`,
        can,
        action: "ascend",
        label: "Ascend",
      })}
      <h2>Singularity</h2>
      <p class="hint">The deeper reset. It also wipes Stardust, but grants Cores, which multiply aether production even harder. Requires ${C.SING_MIN_STARDUST} Stardust and ${fmt(sreq)} aether this run.</p>
      ${this._prestigeRow({
        title: "Collapse",
        count: `x${fmtInt(s.sing)}`,
        desc: `Gain: ${fmt(sgain)} Cores · current bonus x${fmt(D(1).add(s.cores).pow(C.SING_MULT_EXP))}`,
        sub: `Needs ${fmt(sreq)} aether this run and ${C.SING_MIN_STARDUST} Stardust (you have ${fmt(s.stardust)}).`,
        can: scan,
        action: "singularity",
        label: "Collapse",
      })}
      <h2>Transcendence</h2>
      <p class="hint">The deeper still reset. It wipes the run, Stardust and Cores. Resonance, Harmony Upgrades and Conduits are kept. Requires ${C.TRANSCEND_MIN_CORES} Cores and ${fmt(treq)} aether earned this run.</p>
      ${this._prestigeRow({
        title: "Transcend",
        count: `x${fmtInt(s.trans)}`,
        desc: `Need ${fmt(treq)} aether earned this run. You have ${fmt(s.runAether)}.`,
        sub: `Gain: ${fmt(tgain)} Echoes · lifetime ${fmt(s.echoTotal)} → aether x${fmt(D(1).add(s.echoTotal).pow(C.TRANSCEND_MULT_EXP))}`,
        can: tcan,
        action: "transcend",
        label: "Transcend",
      })}
      <h2>Convergence</h2>
      <p class="hint">Convergence wipes the Transcendence ladder — run, Stardust, Cores and every Echo — and grants Axioms. Requirements scale 1e${Math.round(Math.log10(C.CONVERGE_REQ_MULT))}x per level. Lifetime Axioms multiply aether even after banked Axioms are spent on Laws.</p>
      ${this._prestigeRow({
        title: "Converge",
        count: `x${fmtInt(s.conv)}`,
        desc: `Need ${fmt(creq)} lifetime Echoes. You have ${fmt(s.echoTotal)}.`,
        sub: `Gain: ${fmt(cgain)} Axioms · ${fmt(s.axiomTotal)} this cycle → aether x${fmt(D(1).add(s.axiomTotal).pow(C.CONVERGE_MULT_EXP))}`,
        can: ccan,
        action: "converge",
        label: "Converge",
      })}
      <h2>Unbinding</h2>
      <p class="hint">This deep reset restarts every lower reset ladder, including Axioms, and grants permanent Essence. Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.UNBIND_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Unbind",
        count: `x${fmtInt(s.unbind)}`,
        desc: `Need ${fmt(ureq)} lifetime Axioms this cycle. You have ${fmt(s.axiomTotal)}.`,
        sub: `Gain: ${fmt(ugain)} Essence · lifetime ${fmt(s.essenceTotal)} → aether x${fmt(D(1).add(s.essenceTotal).pow(C.UNBIND_MULT_EXP))}`,
        can: ucan,
        action: "unbind",
        label: "Unbind",
      })}
      <h2>Realization</h2>
      <p class="hint">This deep reset sits below Confluence. It restarts every lower ladder — including banked and lifetime Essence — and grants permanent Novae, which multiply aether forever. Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.REALIZE_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Realize",
        count: `x${fmtInt(s.realize)}`,
        desc: `Need ${fmt(rreq)} lifetime Essence. You have ${fmt(s.essenceTotal)}.`,
        sub: `Gain: ${fmt(rgain)} Novae · total ${fmt(s.novaTotal)} → aether x${fmt(D(1).add(s.novaTotal).pow(C.REALIZE_MULT_EXP))}`,
        can: rcan,
        action: "realize",
        label: "Realize",
      })}
      <h2>Confluence</h2>
      <p class="hint">The seventh reset. It restarts every lower ladder — including Novae and the whole Essence cycle — and grants permanent Aeons. Edicts, Aether Laws, Vows, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.CONFLUENCE_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Confluence",
        count: `x${fmtInt(s.confluence)}`,
        desc: `Need ${fmt(cfreq)} lifetime Novae. You have ${fmt(s.novaTotal)}.`,
        sub: `Gain: ${fmt(cfgain)} Aeons · total ${fmt(s.aeonTotal)} → aether x${fmt(D(1).add(s.aeonTotal).pow(C.CONFLUENCE_MULT_EXP))}`,
        can: cfcan,
        action: "confluence",
        label: "Confluence",
      })}
      <h2>Apotheosis</h2>
      <p class="hint">A deep reset. It restarts every lower ladder — including the whole Aeon cycle — and grants permanent Luminaries, which multiply aether forever. Accords, Aether Laws, Vows, Edicts, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.APOTHEOSIS_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Apotheosis",
        count: `x${fmtInt(s.apotheosis)}`,
        desc: `Need ${fmt(areq)} lifetime Aeons. You have ${fmt(s.aeonTotal)}.`,
        sub: `Gain: ${fmt(again)} Luminaries · total ${fmt(s.luminaryTotal)} → aether x${fmt(D(1).add(s.luminaryTotal).pow(C.APOTHEOSIS_MULT_EXP))}`,
        can: acan,
        action: "apotheosis",
        label: "Apotheosis",
      })}
      <h2>Zenith</h2>
      <p class="hint">The reset above Apotheosis. It restarts every lower ladder — including the whole Luminary cycle — and grants permanent Zeniths, which multiply aether to the tenth power. Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.ZENITH_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Zenith",
        count: `x${fmtInt(s.zenith)}`,
        desc: `Need ${fmt(zreq)} lifetime Luminaries. You have ${fmt(s.luminaryTotal)}.`,
        sub: `Gain: ${fmt(zgain)} Zeniths · total ${fmt(s.zenithTotal)} → aether x${fmt(D(1).add(s.zenithTotal).pow(C.ZENITH_MULT_EXP))}`,
        can: zcan,
        action: "zenith",
        label: "Reach Zenith",
      })}
      <h2>Eternity</h2>
      <p class="hint">The reset beyond Zenith. It restarts every lower ladder — including the whole Zenith cycle — and grants permanent Eternities, which multiply aether to the eleventh power. Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.ETERNITY_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Eternity",
        count: `x${fmtInt(s.eternity)}`,
        desc: `Need ${fmt(ireq)} lifetime Zeniths. You have ${fmt(s.zenithTotal)}.`,
        sub: `Gain: ${fmt(igain)} Eternities · total ${fmt(s.eternityTotal)} → aether x${fmt(D(1).add(s.eternityTotal).pow(C.ETERNITY_MULT_EXP))}`,
        can: ican,
        action: "eternity",
        label: "Reach Eternity",
      })}
      <h2>Infinitude</h2>
      <p class="hint">The reset beyond Eternity. It restarts every lower ladder — including the whole Eternity cycle — and grants permanent Infinitudes, which multiply aether to the twelfth power. Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.INFINITUDE_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Infinitude",
        count: `x${fmtInt(s.infinitude)}`,
        desc: `Need ${fmt(nreq)} lifetime Eternities. You have ${fmt(s.eternityTotal)}.`,
        sub: `Gain: ${fmt(ngain)} Infinitudes · total ${fmt(s.infinitudeTotal)} → aether x${fmt(D(1).add(s.infinitudeTotal).pow(C.INFINITUDE_MULT_EXP))}`,
        can: ncan,
        action: "infinitude",
        label: "Reach Infinitude",
      })}
      <h2>Paragon</h2>
      <p class="hint">The reset beyond Infinitude. It restarts every lower ladder — including the whole Infinitude cycle — and grants permanent Paragons, which multiply aether to the thirteenth power. Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.PARAGON_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Paragon",
        count: `x${fmtInt(s.paragon)}`,
        desc: `Need ${fmt(preq)} lifetime Infinitudes. You have ${fmt(s.infinitudeTotal)}.`,
        sub: `Gain: ${fmt(pgain)} Paragons · total ${fmt(s.paragonTotal)} → aether x${fmt(D(1).add(s.paragonTotal).pow(C.PARAGON_MULT_EXP))}`,
        can: pcan,
        action: "paragon",
        label: "Reach Paragon",
      })}
      <h2>Apex</h2>
      <p class="hint">The reset beyond Paragon. It restarts every lower ladder — including the whole Paragon cycle — and grants permanent Apexes, which multiply aether to the fourteenth power. Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.APEX_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Apex",
        count: `x${fmtInt(s.apex)}`,
        desc: `Need ${fmt(xreq)} lifetime Paragons. You have ${fmt(s.paragonTotal)}.`,
        sub: `Gain: ${fmt(xgain)} Apexes · total ${fmt(s.apexTotal)} → aether x${fmt(D(1).add(s.apexTotal).pow(C.APEX_MULT_EXP))}`,
        can: xcan,
        action: "apex",
        label: "Reach Apex",
      })}
      <h2>Ultima</h2>
      <p class="hint">The reset above Apex. It restarts every lower ladder — including the whole Apex cycle — and grants permanent Ultimates, which multiply aether to the fifteenth power. Mandates, Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.ULTIMA_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Ultima",
        count: `x${fmtInt(s.ultima)}`,
        desc: `Need ${fmt(vreq)} lifetime Apexes. You have ${fmt(s.apexTotal)}.`,
        sub: `Gain: ${fmt(vgain)} Ultimates · total ${fmt(s.ultimaTotal)} → aether x${fmt(D(1).add(s.ultimaTotal).pow(C.ULTIMA_MULT_EXP))}`,
        can: vcan,
        action: "ultima",
        label: "Reach Ultima",
      })}
      <h2>Pinnacle</h2>
      <p class="hint">The reset above Ultima. It restarts every lower ladder — including the whole Ultima cycle — and grants permanent Pinnacles, which multiply aether to the sixteenth power. Crests, Mandates, Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.PINNACLE_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Pinnacle",
        count: `x${fmtInt(s.pinnacle)}`,
        desc: `Need ${fmt(pnreq)} lifetime Ultimates. You have ${fmt(s.ultimaTotal)}.`,
        sub: `Gain: ${fmt(pngain)} Pinnacles · total ${fmt(s.pinnacleTotal)} → aether x${fmt(D(1).add(s.pinnacleTotal).pow(C.PINNACLE_MULT_EXP))}`,
        can: pncan,
        action: "pinnacle",
        label: "Reach Pinnacle",
      })}
      <h2>Summit</h2>
      <p class="hint">The reset above Pinnacle. It restarts every lower ladder — including the whole Pinnacle cycle — and grants permanent Summits, which multiply aether to the seventeenth power. Crowns, Mirrors, Verdicts, Crests, Mandates, Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.SUMMIT_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Summit",
        count: `x${fmtInt(s.summit)}`,
        desc: `Need ${fmt(smreq)} lifetime Pinnacles. You have ${fmt(s.pinnacleTotal)}.`,
        sub: `Gain: ${fmt(smgain)} Summits · total ${fmt(s.summitTotal)} → aether x${fmt(D(1).add(s.summitTotal).pow(C.SUMMIT_MULT_EXP))}`,
        can: smcan,
        action: "summit",
        label: "Reach Summit",
      })}
      <h2>Horizon</h2>
      <p class="hint">The reset above Summit. It restarts every lower ladder — including the whole Summit cycle — and grants permanent Horizons, which multiply aether to the eighteenth power. Verdicts, Mirrors, Crowns, Crests, Mandates, Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.HORIZON_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Horizon",
        count: `x${fmtInt(s.horizon)}`,
        desc: `Need ${fmt(hreq)} lifetime Summits. You have ${fmt(s.summitTotal)}.`,
        sub: `Gain: ${fmt(hgain)} Horizons · total ${fmt(s.horizonTotal)} → aether x${fmt(D(1).add(s.horizonTotal).pow(C.HORIZON_MULT_EXP))}`,
        can: hcan,
        action: "horizon",
        label: "Reach Horizon",
      })}
      <h2>Eschaton</h2>
      <p class="hint">It restarts every lower ladder It restarts every lower ladder — including the whole Horizon cycle — and grants permanent Eschatons, which multiply aether to the nineteenth power. Verdicts, Mirrors, Crowns, Crests, Mandates, Seals, Sigils, Tenets, Doctrines, Decrees, Accords, Edicts, Vows, Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive. The requirement jumps 1e${Math.round(Math.log10(C.ESCHATON_REQ_MULT))}x each time and rewards are based on that threshold, never overshoot.</p>
      ${this._prestigeRow({
        title: "Eschaton",
        count: `x${fmtInt(s.eschaton)}`,
        desc: `Need ${fmt(ereq)} lifetime Horizons. You have ${fmt(s.horizonTotal)}.`,
        sub: `Gain: ${fmt(egain)} Eschatons · total ${fmt(s.eschatonTotal)} → aether x${fmt(D(1).add(s.eschatonTotal).pow(C.ESCHATON_MULT_EXP))}`,
        can: ecan,
        action: "eschaton",
        label: "Reach Eschaton",
      })}
      <h2>Firmament</h2>
      <p class="hint">The deepest reset. It restarts every lower ladder, including the Eschaton cycle. Lifetime Firmaments multiply Aether to the twentieth power; banked Firmaments fund permanent Edicts and the Firmament Relay. Rewards follow the requirement threshold, not overshoot.</p>
      ${this._prestigeRow({
        title: "Firmament",
        count: `x${fmtInt(s.firmament)}`,
        desc: `Need ${fmt(freq)} lifetime Eschatons. You have ${fmt(s.eschatonTotal)}.`,
        sub: `Gain: ${fmt(fgain)} Firmaments · total ${fmt(s.firmamentTotal)} → aether x${fmt(D(1).add(s.firmamentTotal).pow(C.FIRMAMENT_MULT_EXP))}`,
        can: fcan,
        action: "firmament",
        label: "Reach Firmament",
      })}`;
  }

  _stats(now) {
    const s = this.state;
    const relayCount = s.relays.reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
    return `<h2>Stats</h2>
      <div class="row"><div class="row-main"><div class="row-title">Lifetime aether</div><div class="row-sub">${fmt(s.lifeAether)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Aether this run</div><div class="row-sub">${fmt(s.runAether)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Play time</div><div class="row-sub">${fmtTime(s.playSeconds)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Save age</div><div class="row-sub">${fmtTime(Math.max(0, (now - s.started) / 1000))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Harvests</div><div class="row-sub">${fmtInt(s.clicks)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Ascensions / Singularities / Transcendences / Convergences / Unbindings / Realizations / Confluences / Apotheoses / Zeniths / Eternities / Infinitudes / Paragons / Apexes / Ultimas / Pinnacles / Summits / Horizons / Eschatons / Firmaments</div><div class="row-sub">${fmtInt(s.asc)} / ${fmtInt(s.sing)} / ${fmtInt(s.trans)} / ${fmtInt(s.conv)} / ${fmtInt(s.unbind)} / ${fmtInt(s.realize)} / ${fmtInt(s.confluence)} / ${fmtInt(s.apotheosis)} / ${fmtInt(s.zenith)} / ${fmtInt(s.eternity)} / ${fmtInt(s.infinitude)} / ${fmtInt(s.paragon)} / ${fmtInt(s.apex)} / ${fmtInt(s.ultima)} / ${fmtInt(s.pinnacle)} / ${fmtInt(s.summit)} / ${fmtInt(s.horizon)} / ${fmtInt(s.eschaton)} / ${fmtInt(s.firmament)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Echoes (banked / lifetime)</div><div class="row-sub">${fmt(s.echoes)} / ${fmt(s.echoTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Axioms (banked / cycle total)</div><div class="row-sub">${fmt(s.axioms)} / ${fmt(s.axiomTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Essence (banked / lifetime)</div><div class="row-sub">${fmt(s.essence)} / ${fmt(s.essenceTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Novae (banked / lifetime)</div><div class="row-sub">${fmt(s.novae)} / ${fmt(s.novaTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Aeons (banked / lifetime)</div><div class="row-sub">${fmt(s.aeons)} / ${fmt(s.aeonTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Luminaries (banked / lifetime)</div><div class="row-sub">${fmt(s.luminaries)} / ${fmt(s.luminaryTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Zeniths (banked / lifetime)</div><div class="row-sub">${fmt(s.zeniths)} / ${fmt(s.zenithTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Eternities (banked / lifetime)</div><div class="row-sub">${fmt(s.eternities)} / ${fmt(s.eternityTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Infinitudes (banked / lifetime)</div><div class="row-sub">${fmt(s.infinitudes)} / ${fmt(s.infinitudeTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Paragons (banked / lifetime)</div><div class="row-sub">${fmt(s.paragons)} / ${fmt(s.paragonTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Apexes (banked / lifetime)</div><div class="row-sub">${fmt(s.apexes)} / ${fmt(s.apexTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Ultimates (banked / lifetime)</div><div class="row-sub">${fmt(s.ultimates)} / ${fmt(s.ultimaTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Pinnacles (banked / lifetime)</div><div class="row-sub">${fmt(s.pinnacles)} / ${fmt(s.pinnacleTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Summits (banked / lifetime)</div><div class="row-sub">${fmt(s.summits)} / ${fmt(s.summitTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Horizons (banked / lifetime)</div><div class="row-sub">${fmt(s.horizons)} / ${fmt(s.horizonTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Eschatons (banked / lifetime)</div><div class="row-sub">${fmt(s.eschatons)} / ${fmt(s.eschatonTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Firmaments (banked / lifetime)</div><div class="row-sub">${fmt(s.firmaments)} / ${fmt(s.firmamentTotal)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Conduit levels</div><div class="row-sub">${fmtInt(s.conduits.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Attunement levels</div><div class="row-sub">${fmtInt(s.attunements.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Aether Law levels</div><div class="row-sub">${fmtInt(s.laws.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Vow levels</div><div class="row-sub">${fmtInt(s.vows.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Aeon Edict levels</div><div class="row-sub">${fmtInt(s.edicts.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Luminary Accord levels</div><div class="row-sub">${fmtInt(s.accords.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Zenith Decree levels</div><div class="row-sub">${fmtInt(s.decrees.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Eternity Doctrine levels</div><div class="row-sub">${fmtInt(s.doctrines.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Infinitude Tenet levels</div><div class="row-sub">${fmtInt(s.tenets.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Paragon Sigil levels</div><div class="row-sub">${fmtInt(s.sigils.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Apex Seal levels</div><div class="row-sub">${fmtInt(s.seals.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Ultima Mandate levels</div><div class="row-sub">${fmtInt(s.mandates.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Pinnacle Crest levels</div><div class="row-sub">${fmtInt(s.crests.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Summit Crown levels</div><div class="row-sub">${fmtInt(s.crowns.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Horizon Mirror levels</div><div class="row-sub">${fmtInt(s.mirrors.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Eschaton Verdict levels</div><div class="row-sub">${fmtInt(s.verdicts.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Firmament Edict levels</div><div class="row-sub">${fmtInt(s.firmamentEdicts.reduce((a, b) => a + b, 0))}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Generator milestones</div><div class="row-sub">${fmtInt(s.gens.reduce((a, b) => a + E.genMilestoneSteps(b), 0))} reached</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Relays active</div><div class="row-sub">${relayCount} / ${C.RELAYS.length}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Global multiplier</div><div class="row-sub">x${fmt(E.globalMult(s, now))}</div></div></div>
      <div class="row"><div class="row-actions">
        <button data-action="hard-reset">Hard reset</button>
        <button data-action="save-now">Save now</button>
      </div></div>`;
  }
}
