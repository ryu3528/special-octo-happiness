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

const TABS = [
  { id: "gens", label: "Generators" },
  { id: "upgs", label: "Upgrades" },
  { id: "amps", label: "Amplifiers" },
  { id: "flux", label: "Flux" },
  { id: "res", label: "Resonance" },
  { id: "asc", label: "Ascension" },
  { id: "stats", label: "Stats" },
];

const EXPANSIONS = [
  { name: "Core", tag: "Generators", desc: "Generators, upgrades, amplifiers, flux and two reset layers." },
  { name: "Resonance", tag: "Permanent", desc: "Aether-bought resonators; resonance and Harmony Upgrades persist through every reset." },
  { name: "Transcendence", tag: "Deepest reset", desc: "Wipes everything below it. Grants Echoes, multiplying all aether production." },
];

export class UI {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;
    this.tab = "gens";
    this.toastTimer = null;
    this._bind();
  }

  _bind() {
    this.el = {
      aether: document.getElementById("aether"),
      aetherPS: document.getElementById("aetherPS"),
      flux: document.getElementById("flux"),
      fluxPS: document.getElementById("fluxPS"),
      stardust: document.getElementById("stardust"),
      cores: document.getElementById("cores"),
      resonance: document.getElementById("resonance"),
      resonancePS: document.getElementById("resonancePS"),
      echoes: document.getElementById("echoes"),
      tabs: document.getElementById("tabs"),
      expansions: document.getElementById("expansions"),
      view: document.getElementById("view"),
      toast: document.getElementById("toast"),
      surge: document.getElementById("surgeBtn"),
      surgeLabel: document.getElementById("surgeLabel"),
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
      const b = ev.target.closest("[data-action]");
      if (!b) return;
      this.actions[b.dataset.action](b.dataset);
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
    let html = "";
    if (this.tab === "gens") html = this._gens(now);
    else if (this.tab === "upgs") html = this._upgs(now);
    else if (this.tab === "amps") html = this._amps(now);
    else if (this.tab === "flux") html = this._flux(now);
    else if (this.tab === "res") html = this._res(now);
    else if (this.tab === "asc") html = this._asc(now);
    else html = this._stats(now);
    this.el.view.innerHTML = html;
    this._syncTabs();
  }

  _gens(now) {
    const s = this.state;
    let h = `<h2>Generators</h2><p class="hint">Buy generators with aether. They produce aether (and flux, from the Condenser up) every second.</p>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      const cost = E.genUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const out = D(g.aether).mul(s.gens[i]).mul(D(C.UPG_POWER).pow(s.upg[i]));
      const fluxOut = D(g.flux).mul(s.gens[i]);
      h += `<div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">${g.name} <span class="count">x${fmtInt(s.gens[i])}</span></div>
          <div class="row-desc">${g.desc}</div>
          <div class="row-sub">+${fmt(out)} aether/s${g.flux ? ` · +${fmt(fluxOut)} flux/s` : ""}</div>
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
    let h = `<h2>Upgrades</h2><p class="hint">Each upgrade triples one generator's output. Costs grow 10x per level, so they always outrun production and force a reset eventually.</p>`;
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
    const cost = D(C.CONDENSE_FLUX_COST);
    const gain = E.condenseGain(s, now);
    const afford = s.flux.gte(cost);
    return `<h2>Flux</h2>
      <p class="hint">Flux is a secondary currency. It never stands alone: it buys Amplifiers and can be condensed straight into aether.</p>
      <div class="row">
        <div class="row-main">
          <div class="row-title">Stored flux</div>
          <div class="row-sub">${fmt(s.flux)} (+${fmt(E.fluxPS(s))}/s)</div>
        </div>
      </div>
      <div class="row ${afford ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Condense Flux</div>
          <div class="row-desc">Spend ${fmt(cost)} flux for ${fmt(gain)} aether (${C.CONDENSE_SECONDS}s of production).</div>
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
    return `<h2>Ascension</h2>
      <p class="hint">Ascension resets this run (aether, flux, generators, upgrades, amplifiers) and grants Stardust. Stardust permanently multiplies all aether production. Requirements scale 8x each time, so resets are never swept.</p>
      <div class="row ${can ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Ascend <span class="count">x${fmtInt(s.asc)}</span></div>
          <div class="row-desc">Need ${fmt(req)} aether earned this run. You have ${fmt(s.runAether)}.</div>
          <div class="row-sub">Gain: ${fmt(gain)} Stardust · current bonus x${fmt(D(1).add(s.stardust).pow(C.ASC_MULT_EXP))}</div>
        </div>
        <div class="row-actions">
          <button data-action="ascend" ${can ? "" : "disabled"}>Ascend</button>
        </div>
      </div>
      <h2>Singularity</h2>
      <p class="hint">The deeper reset. It also wipes Stardust, but grants Cores, which multiply aether production even harder. Requires ${C.SING_MIN_STARDUST} Stardust and ${fmt(sreq)} aether this run.</p>
      <div class="row ${scan ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Collapse <span class="count">x${fmtInt(s.sing)}</span></div>
          <div class="row-desc">Gain: ${fmt(sgain)} Cores · current bonus x${fmt(D(1).add(s.cores).pow(C.SING_MULT_EXP))}</div>
        </div>
        <div class="row-actions">
          <button data-action="singularity" ${scan ? "" : "disabled"}>Collapse</button>
        </div>
      </div>
      <h2>Transcendence</h2>
      <p class="hint">The deepest reset. It wipes the run, Stardust (and Ascension), Cores (and Singularity). Resonance and Harmony Upgrades are kept. Requires ${C.TRANSCEND_MIN_CORES} Cores and ${fmt(treq)} aether earned this run.</p>
      <div class="row ${tcan ? "" : "dim"}">
        <div class="row-main">
          <div class="row-title">Transcend <span class="count">x${fmtInt(s.trans)}</span></div>
          <div class="row-desc">Need ${fmt(treq)} aether earned this run. You have ${fmt(s.runAether)}.</div>
          <div class="row-sub">Gain: ${fmt(tgain)} Echoes · current bonus x${fmt(D(1).add(s.echoes).pow(C.TRANSCEND_MULT_EXP))}</div>
        </div>
        <div class="row-actions">
          <button data-action="transcend" ${tcan ? "" : "disabled"}>Transcend</button>
        </div>
      </div>`;
  }

  _stats(now) {
    const s = this.state;
    return `<h2>Stats</h2>
      <div class="row"><div class="row-main"><div class="row-title">Lifetime aether</div><div class="row-sub">${fmt(s.lifeAether)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Aether this run</div><div class="row-sub">${fmt(s.runAether)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Play time</div><div class="row-sub">${fmtTime(s.playSeconds)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Harvests</div><div class="row-sub">${fmtInt(s.clicks)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Ascensions / Singularities / Transcendences</div><div class="row-sub">${fmtInt(s.asc)} / ${fmtInt(s.sing)} / ${fmtInt(s.trans)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Echoes</div><div class="row-sub">${fmt(s.echoes)}</div></div></div>
      <div class="row"><div class="row-main"><div class="row-title">Global multiplier</div><div class="row-sub">x${fmt(E.globalMult(s, now))}</div></div></div>
      <div class="row"><div class="row-actions">
        <button data-action="hard-reset">Hard reset</button>
        <button data-action="save-now">Save now</button>
      </div></div>`;
  }
}
