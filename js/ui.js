/**
 * Rendering. One resource rail, one workspace bar, one scrollable section bar
 * per workspace, and exactly one panel on screen. Every button is wired through
 * a single delegated click handler, so re-rendering can never orphan a listener.
 *
 * The panels are data-driven: every permanent shop, every reset rung and every
 * relay group is a row in a table below. Writing each of the twenty rungs and
 * seventeen shops out by hand is what made the previous expansions drift apart;
 * one renderer per shape keeps the copy, the prices and the gating consistent.
 */

import * as C from "./config.js";
import * as E from "./engine.js";
import { D, Decimal } from "./decimal.js";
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

/**
 * Progression map, shallowest to deepest. Each era is tied to the same
 * persisted discovery flag as its mechanics, so the strip grows one chip at a
 * time and softly teases only the very next locked milestone — it never dumps
 * the entire late-game roadmap onto a new player.
 */
const EXPANSIONS = [
  { name: "Core", tag: "Aether cycle", desc: "Generators, upgrades, flux, amplifiers and Ascension.", unlock: null },
  { name: "Event Horizon", tag: "Deep production", desc: "Event Horizon and Paradox Engine extend every run.", unlock: null },
  { name: "Resonance", tag: "Permanent growth", desc: "Harmony, Conduits and Attunements turn every secondary currency back into aether.", unlock: "resonance" },
  { name: "Aetheric Overdrive", tag: "Run-scoped heat", desc: "Spending aether heats a tier; a hot tier burns brighter until it cools or a reset lets the fire die.", unlock: "overdrive" },
  { name: "Convergence", tag: "Axiom cycle", desc: "Convergence grants Axioms; Aether Laws spend Axioms and aether together.", unlock: "axioms" },
  { name: "Aetheric Lattice", tag: "Milestone power", desc: "Weaves, Keystones, Cadence and Anchor reshape the generator curve.", unlock: "lattice" },
  { name: "Aetheric Seeds", tag: "Starting breadth", desc: "Permanent plantings sprout as generator units on every reset, keeping milestones and cross-tier links alive.", unlock: "seeds" },
  { name: "Imprint Vault", tag: "Reset-synchronised Resonance", desc: "Each reset arms one Resonance-to-Imprint conversion; lifetime Imprints multiply all Aether.", unlock: "imprints" },
  { name: "Aetheric Tides", tag: "Timed Flux basins", desc: "Each tier impounds diverted Flux over run time; dam a full basin for a permanent Aether-and-Flux tide.", unlock: "tides" },
  { name: "Aetheric Tethers", tag: "Cross-tier coupling", desc: "Predecessor milestones multiply the tier above, linking the whole generator ladder.", unlock: "tethers" },
  { name: "Aetheric Harmonics", tag: "Resonance field", desc: "Every Capacitor level raises the Harmonic Order; three Resonance tracks multiply all Aether.", unlock: "harmonics" },
  { name: "Unbinding", tag: "Essence cycle", desc: "Restart the full Axiom ladder for permanent Essence.", unlock: "essence" },
  { name: "Equilibrium", tag: "Nova cycle", desc: "Vows spend banked Essence; Realization restarts every ladder for Novae.", unlock: "novae" },
  { name: "Aetheric Convection", tag: "Stack-depth output", desc: "Every Convection level multiplies a tier by the depth of its own Upgrade and Conduit stack.", unlock: "convection" },
  { name: "Aetheric Prisms", tag: "Cross-tier routing", desc: "Route one source tier's Flux into the next tier as Aether; switching routes changes the whole economy.", unlock: "prisms" },
  { name: "Aetheric Vigil", tag: "Dark watch", desc: "Keep a dark watch: Aether dims while the kept seconds raise the Thunder that Apotheosis and every rung above it pays.", unlock: "vigil" },
  { name: "Aetheric Constellation", tag: "Breadth pattern", desc: "Every tier that stays inside one band of the brightest running tier is a star; lit stars are weighted by tier and stack depth and multiply all Aether.", unlock: "constellation" },
  { name: "Aetheric Synthesis", tag: "Four-voice chord", desc: "Breadth, Crown, Depth and Watch are four voices of one chord. Charge whichever voice the run needs; every charge raises the shared price.", unlock: "synthesis" },
  { name: "Aetheric Continuance", tag: "Unbroken-run inheritance", desc: "Carry a fraction of every tier's actual stack across Convergences and bank each completed run's unbroken depth as permanent Aether epochs.", unlock: "continuance" },
  { name: "Aetheric Ephemeris", tag: "Focused inheritance", desc: "Arm one Convergence to move part of the other tiers' carried stacks into a chosen running tier; any reset consumes the focus.", unlock: "ephemeris" },
  { name: "Aetheric Palimpsest", tag: "Upgrade echo", desc: "Each Convergence echoes a bounded slice of the outgoing run's Upgrade depth into the next run, so late-run inscription is a timing choice, not a loss.", unlock: "palimpsest" },
  { name: "Aetheric Residue", tag: "Charge residue", desc: "Each Convergence leaves a bounded slice of the outgoing Amplifier charge in the vessel, so charging before the turn deepens the next run.", unlock: "residue" },
  { name: "Aetheric Reliquary", tag: "Live testimony", desc: "Elect one running tier as the Relic; its live milestone weight multiplies every deep crown's prestige until the next reset silences it.", unlock: "reliquary" },
  { name: "Aetheric Chronicle", tag: "Banked testimony", desc: "The permanent epoch ledger of unbroken runs multiplies every deep crown's prestige, and no reset can silence a banked record.", unlock: "chronicle" },
  { name: "Aetheric Recurrence", tag: "Turn testimony", desc: "Every completed Convergence is a counted turn; stitch the Recurrence and that frequency multiplies every deep crown's prestige.", unlock: "recurrence" },
  { name: "Aetheric Liturgy", tag: "Offered production", desc: "Divert a share of live Aether production onto the Censer; Eternity and every deeper crown burn that offering into the prestige reward.", unlock: "liturgy" },
  { name: "Aetheric Spindle", tag: "Loomshard threads", desc: "Spin banked Loomshards into threads on one tier at a time; each thread multiplies that tier's Aether and costs 100x more shards than the last.", unlock: "spindle" },
  { name: "Aetheric Weft", tag: "Cross-tier thread routing", desc: "Route a predecessor's thread into the next tier; its log-depth driver makes every link a real cross-tier choice.", unlock: "weft" },
  { name: "Aetheric Meridian", tag: "Crowned peak", desc: "The brightest running tier is crowned; its stack depth is the Crown voice of Synthesis. Concentrating crowns the peak but dims the stars.", unlock: "meridian" },
  { name: "Aetheric Reservoir", tag: "Impounded Flux", desc: "Banked Flux is a reservoir, not a river; its log-depth is the Depth voice of Synthesis. Spending Flux shallows it, holding deepens it.", unlock: "reservoir" },
  { name: "Growing Breach", tag: "Self-funded field", desc: "Permanent cross-tier conduits turn banked Essence, Aether and Resonance into a growing global Aether field.", unlock: "breach" },
  { name: "Confluence", tag: "Aeon cycle", desc: "This reset grants Aeons; Edicts spend Aether and Aeons for permanent growth.", unlock: "aeons" },
  { name: "Apotheosis", tag: "Luminary cycle", desc: "This reset grants Luminaries; Accords spend Aether and Luminaries for permanent growth.", unlock: "luminaries" },
  { name: "Zenith", tag: "Zenith cycle", desc: "The reset above Apotheosis grants Zeniths; Decrees spend Aether and Zeniths.", unlock: "zeniths" },
  { name: "Eternity", tag: "Eternity cycle", desc: "The reset above Zenith grants Eternities; Doctrines spend them with Aether.", unlock: "eternities" },
  { name: "Infinitude", tag: "Infinite cycle", desc: "The reset beyond Eternity grants Infinitudes; Tenets spend them with Aether.", unlock: "infinitudes" },
  { name: "Paragon", tag: "Sigil cycle", desc: "The reset beyond Infinitude grants Paragons; Sigils spend Aether and Paragons.", unlock: "paragons" },
  { name: "Apex", tag: "Seal cycle", desc: "The reset beyond Paragon grants Apexes; Seals spend Aether and Apexes.", unlock: "apexes" },
  { name: "Ultima", tag: "Mandate cycle", desc: "The reset above Apex grants Ultimates; Mandates spend Aether and Ultimates.", unlock: "ultimates" },
  { name: "Pinnacle", tag: "Crest cycle", desc: "The reset above Ultima grants Pinnacles; Crests spend Aether and Pinnacles.", unlock: "pinnacles" },
  { name: "Summit", tag: "Crown cycle", desc: "The reset above Pinnacle grants Summits; Crowns spend Aether and Summits.", unlock: "summits" },
  { name: "Horizon", tag: "Mirror cycle", desc: "The reset above Summit grants Horizons; Mirrors spend Aether and Horizons.", unlock: "horizons" },
  { name: "Eschaton", tag: "Verdict cycle", desc: "The reset above Horizon grants Eschatons; Verdicts spend Aether and Eschatons.", unlock: "eschatons" },
  { name: "Firmament", tag: "Edict cycle", desc: "Firmaments feed the next rung; Edicts spend Aether and Firmaments, and Fish and Xi extend each run.", unlock: "firmamentEdicts" },
  { name: "Aetheric Loom", tag: "Loomshard cycle", desc: "The deepest reset grants Loomshards; Edicts spend Aether and Loomshards for permanent growth.", unlock: "loomEdicts" },
];

// ---- header rail -----------------------------------------------------------

/**
 * One entry per resource in the rail. `unlock` ties the tile to the same
 * persisted discovery flag the panels use, so a currency appears once and then
 * never disappears again — a deep reset used to hide currencies the player had
 * already earned.
 */
const HEADER_FIELDS = [
  { key: "aether", node: "aether", value: (s) => fmt(s.aether), primary: true },
  { key: "aetherPS", node: "aetherPS", value: (s, now) => `+${fmt(E.aetherPS(s, now))}/s`, primary: true },
  { key: "flux", node: "flux", value: (s) => fmt(s.flux) },
  { key: "fluxPS", node: "fluxPS", value: (s) => `+${fmt(E.fluxPS(s))}/s` },
  { key: "resonance", node: "resonance", group: "res-resonance", unlock: "resonance", value: (s) => fmt(s.resonance) },
  { key: "resonancePS", node: "resonancePS", group: "res-resonance", unlock: "resonance", value: (s) => `+${fmt(E.resonancePS(s))}/s` },
  { key: "stardust", node: "stardust", group: "res-stardust", unlock: "stardust", value: (s) => fmt(s.stardust) },
  { key: "cores", node: "cores", group: "res-cores", unlock: "cores", value: (s) => fmt(s.cores) },
  { key: "echoes", node: "echoes", group: "res-echoes", unlock: "echoes", value: (s) => fmt(s.echoes) },
  { key: "echoSub", node: "echoSub", group: "res-echoes", unlock: "echoes", value: (s) => `total ${fmt(s.echoTotal)}` },
  { key: "axioms", node: "axioms", group: "res-axioms", unlock: "axioms", value: (s) => fmt(s.axioms) },
  { key: "axiomSub", node: "axiomSub", group: "res-axioms", unlock: "axioms", value: (s) => `cycle ${fmt(s.axiomTotal)}` },
  { key: "essence", node: "essence", group: "res-essence", unlock: "essence", value: (s) => fmt(s.essence) },
  { key: "essenceSub", node: "essenceSub", group: "res-essence", unlock: "essence", value: (s) => `lifetime ${fmt(s.essenceTotal)}` },
  { key: "novae", node: "novae", group: "res-novae", unlock: "novae", value: (s) => fmt(s.novae) },
  { key: "novaSub", node: "novaSub", group: "res-novae", unlock: "novae", value: (s) => `lifetime ${fmt(s.novaTotal)}` },
  { key: "aeons", node: "aeons", group: "res-aeons", unlock: "aeons", value: (s) => fmt(s.aeons) },
  { key: "aeonSub", node: "aeonSub", group: "res-aeons", unlock: "aeons", value: (s) => `lifetime ${fmt(s.aeonTotal)}` },
  { key: "luminaries", node: "luminaries", group: "res-luminaries", unlock: "luminaries", value: (s) => fmt(s.luminaries) },
  { key: "luminarySub", node: "luminarySub", group: "res-luminaries", unlock: "luminaries", value: (s) => `lifetime ${fmt(s.luminaryTotal)}` },
  { key: "zeniths", node: "zeniths", group: "res-zeniths", unlock: "zeniths", value: (s) => fmt(s.zeniths) },
  { key: "zenithSub", node: "zenithSub", group: "res-zeniths", unlock: "zeniths", value: (s) => `lifetime ${fmt(s.zenithTotal)}` },
  { key: "eternities", node: "eternities", group: "res-eternities", unlock: "eternities", value: (s) => fmt(s.eternities) },
  { key: "eternitySub", node: "eternitySub", group: "res-eternities", unlock: "eternities", value: (s) => `lifetime ${fmt(s.eternityTotal)}` },
  { key: "infinitudes", node: "infinitudes", group: "res-infinitudes", unlock: "infinitudes", value: (s) => fmt(s.infinitudes) },
  { key: "infinitudeSub", node: "infinitudeSub", group: "res-infinitudes", unlock: "infinitudes", value: (s) => `lifetime ${fmt(s.infinitudeTotal)}` },
  { key: "paragons", node: "paragons", group: "res-paragons", unlock: "paragons", value: (s) => fmt(s.paragons) },
  { key: "paragonSub", node: "paragonSub", group: "res-paragons", unlock: "paragons", value: (s) => `lifetime ${fmt(s.paragonTotal)}` },
  { key: "apexes", node: "apexes", group: "res-apexes", unlock: "apexes", value: (s) => fmt(s.apexes) },
  { key: "apexSub", node: "apexSub", group: "res-apexes", unlock: "apexes", value: (s) => `lifetime ${fmt(s.apexTotal)}` },
  { key: "ultimates", node: "ultimates", group: "res-ultimates", unlock: "ultimates", value: (s) => fmt(s.ultimates) },
  { key: "ultimaSub", node: "ultimaSub", group: "res-ultimates", unlock: "ultimates", value: (s) => `lifetime ${fmt(s.ultimaTotal)}` },
  { key: "pinnacles", node: "pinnacles", group: "res-pinnacles", unlock: "pinnacles", value: (s) => fmt(s.pinnacles) },
  { key: "pinnacleSub", node: "pinnacleSub", group: "res-pinnacles", unlock: "pinnacles", value: (s) => `lifetime ${fmt(s.pinnacleTotal)}` },
  { key: "summits", node: "summits", group: "res-summits", unlock: "summits", value: (s) => fmt(s.summits) },
  { key: "summitSub", node: "summitSub", group: "res-summits", unlock: "summits", value: (s) => `lifetime ${fmt(s.summitTotal)}` },
  { key: "horizons", node: "horizons", group: "res-horizons", unlock: "horizons", value: (s) => fmt(s.horizons) },
  { key: "horizonSub", node: "horizonSub", group: "res-horizons", unlock: "horizons", value: (s) => `lifetime ${fmt(s.horizonTotal)}` },
  { key: "eschatons", node: "eschatons", group: "res-eschatons", unlock: "eschatons", value: (s) => fmt(s.eschatons) },
  { key: "eschatonSub", node: "eschatonSub", group: "res-eschatons", unlock: "eschatons", value: (s) => `lifetime ${fmt(s.eschatonTotal)}` },
  { key: "firmaments", node: "firmaments", group: "res-firmaments", unlock: "firmaments", value: (s) => fmt(s.firmaments) },
  { key: "firmamentSub", node: "firmamentSub", group: "res-firmaments", unlock: "firmaments", value: (s) => `lifetime ${fmt(s.firmamentTotal)}` },
  { key: "loomshards", node: "loomshards", group: "res-loomshards", unlock: "loomshards", value: (s) => fmt(s.loomshards) },
  { key: "loomshardSub", node: "loomshardSub", group: "res-loomshards", unlock: "loomshards", value: (s) => `lifetime ${fmt(s.loomshardTotal)}` },
  { key: "lattice", node: "lattice", group: "res-lattice", unlock: "lattice", value: (s) => `×${fmt(E.milestonePower(s))}` },
  { key: "latticeSub", node: "latticeSub", group: "res-lattice", unlock: "lattice", value: (s) =>
    `${fmtInt(E.weavesOf(s))} weaves${E.cadencesOf(s) > 0 ? ` · ${fmtInt(E.cadencesOf(s))} cadence` : ""}${E.anchorsOf(s) > 0 ? ` · ${fmtInt(E.anchorsOf(s))} anchor` : ""}` },
  { key: "seeds", node: "seeds", group: "res-seeds", unlock: "seeds", value: (s) =>
    `${fmtInt(E.seedTotal(s))} planted` },
  { key: "seedSub", node: "seedSub", group: "res-seeds", unlock: "seeds", value: (s) =>
    `${fmtInt(E.seedTiers(s))} tiers` },
  { key: "imprints", node: "imprints", group: "res-imprints", unlock: "imprints", value: (s) =>
    `×${fmt(E.imprintMult(s))}` },
  { key: "imprintSub", node: "imprintSub", group: "res-imprints", unlock: "imprints", value: (s) =>
    `${fmt(E.imprintTotal(s))} Imprints · ${s.imprintReady === 1 ? "slot armed" : "reset to arm"}` },
  { key: "tides", node: "tides", group: "res-tides", unlock: "tides", value: (s) =>
    `${fmtInt(E.tideTotal(s))} dammed` },
  { key: "tideSub", node: "tideSub", group: "res-tides", unlock: "tides", value: (s) =>
    `${fmtInt(E.tideReadyCount(s))}/${fmtInt(C.GEN_COUNT)} basins full` },
  { key: "overdrive", node: "overdrive", group: "res-overdrive", unlock: "overdrive", value: (s) =>
    `×${fmt(E.overdriveBestMult(s))}` },
  { key: "overdriveSub", node: "overdriveSub", group: "res-overdrive", unlock: "overdrive", value: (s) => {
      const h = E.heatTotal(s);
      return h > 0 ? `${fmtInt(Math.floor(h))} heat banked` : "cold";
    } },
  { key: "convection", node: "convection", group: "res-convection", unlock: "convection", value: (s) =>
    `×${fmt(E.convectionBestMult(s))}` },
  { key: "convectionSub", node: "convectionSub", group: "res-convection", unlock: "convection", value: (s) =>
    `${fmtInt(E.convectionLevels(s))} levels` },
  { key: "prism", node: "prism", group: "res-prisms", unlock: "prisms", value: (s, now) =>
    `+${fmt(E.prismAetherPS(s, now))}/s` },
  { key: "prismSub", node: "prismSub", group: "res-prisms", unlock: "prisms", value: (s) =>
    `${fmtInt(E.prismCount(s))} links · ${fmtInt(E.prismTotal(s))} levels` },
  { key: "breach", node: "breach", group: "res-breach", unlock: "breach", value: (s) =>
    `×${fmt(E.breachMult(s))}` },
  { key: "breachSub", node: "breachSub", group: "res-breach", unlock: "breach", value: (s) =>
    `${fmtInt(E.breachLevels(s))} conduits` },
  { key: "vigil", node: "vigil", group: "res-vigil", unlock: "vigil", value: (s) =>
    `×${fmt(E.vigilThunder(s))}` },
  { key: "vigilSub", node: "vigilSub", group: "res-vigil", unlock: "vigil", value: (s) =>
    `${fmtInt(Math.floor(E.watchOf(s)))}s/${fmtInt(C.VIGIL_WATCH_CAP)}s · ${E.vigilLit(s) ? "dark" : "bright"}` },
  { key: "constellation", node: "constellation", group: "res-constellation", unlock: "constellation", value: (s) =>
    `×${fmt(E.constellationMult(s))}` },
  { key: "constellationSub", node: "constellationSub", group: "res-constellation", unlock: "constellation", value: (s) =>
    `${fmtInt(E.constellationStars(s))}/${C.GEN_COUNT} stars` },
  { key: "meridian", node: "meridian", group: "res-meridian", unlock: "meridian", value: (s) =>
    `×${fmt(E.meridianMult(s))}` },
  { key: "meridianSub", node: "meridianSub", group: "res-meridian", unlock: "meridian", value: (s) => {
    const tier = E.meridianTier(s);
    return tier >= 0
      ? `${C.GENERATORS[tier].name || `Tier ${tier + 1}`} · depth ${fmt(E.meridianDepth(s))}`
      : "uncrowned";
  } },
  { key: "reservoir", node: "reservoir", group: "res-reservoir", unlock: "reservoir", value: (s) =>
    `×${fmt(E.reservoirMult(s))}` },
  { key: "reservoirSub", node: "reservoirSub", group: "res-reservoir", unlock: "reservoir", value: (s) =>
    E.reservoirDepth(s) > 0 ? `depth ${fmt(E.reservoirDepth(s))} · ≈ impounded` : "empty" },
  { key: "synthesis", node: "synthesis", group: "res-synthesis", unlock: "synthesis", value: (s) =>
    `×${fmt(E.synthesisMult(s))}` },
  { key: "synthesisSub", node: "synthesisSub", group: "res-synthesis", unlock: "synthesis", value: (s) =>
    `${fmtInt(E.synthesisCharges(s))}/${fmtInt(C.SYNTHESIS_MAX_CHARGES)} charges · ${fmtInt(E.constellationStars(s))} stars` },
  { key: "continuance", node: "continuance", group: "res-continuance", unlock: "continuance", value: (s) =>
    `×${fmt(E.continuanceEpochMult(s))}` },
  { key: "continuanceSub", node: "continuanceSub", group: "res-continuance", unlock: "continuance", value: (s) =>
    `L${fmtInt(E.continuanceLevel(s))} · ${(E.continuanceCarry(s) * 100).toFixed(0)}% carry · ${fmtInt(E.continuanceEpochs(s))} epochs` },
  { key: "ephemeris", node: "ephemeris", group: "res-ephemeris", unlock: "ephemeris", value: (s) =>
    E.continuanceFocusTier(s) > 0 ? `T${fmtInt(E.continuanceFocusTier(s))}` : "Broadcast" },
  { key: "ephemerisSub", node: "ephemerisSub", group: "res-ephemeris", unlock: "ephemeris", value: (s) => {
      const focus = E.continuanceFocusTier(s);
      return focus > 0
        ? `${C.GENERATORS[focus - 1].name} · next reset`
        : `${(C.EPHEMERIS_TRANSFER_FRACTION * 100).toFixed(0)}% focus transfer · one-shot`;
    } },
  { key: "palimpsest", node: "palimpsest", group: "res-palimpsest", unlock: "palimpsest", value: (s) =>
    `${(E.palimpsestEchoFraction(s) * 100).toFixed(0)}% echo` },
  { key: "palimpsestSub", node: "palimpsestSub", group: "res-palimpsest", unlock: "palimpsest", value: (s) =>
    `L${fmtInt(E.palimpsestLevel(s))} · ${fmtInt(E.palimpsestEchoUnits(s))} Upgrade levels would echo` },
  { key: "residue", node: "residue", group: "res-residue", unlock: "residue", value: (s) =>
    `${(E.residueFraction(s) * 100).toFixed(0)}% charge` },
  { key: "residueSub", node: "residueSub", group: "res-residue", unlock: "residue", value: (s) =>
    `L${fmtInt(E.residueLevel(s))} · ${fmtInt(E.residueCarry(s))} Amplifier levels would remain` },
  { key: "reliquary", node: "reliquary", group: "res-reliquary", unlock: "reliquary", value: (s) =>
    `×${fmt(E.reliquaryPrestige(s))}` },
  { key: "reliquarySub", node: "reliquarySub", group: "res-reliquary", unlock: "reliquary", value: (s) =>
    `L${fmtInt(E.reliquaryLevel(s))} · T${fmtInt(E.relicTierOf(s))} ${C.GENERATORS[E.relicTierOf(s) - 1].name} · ${fmtInt(E.relicSteps(s))} steps` },
  { key: "chronicle", node: "chronicle", group: "res-chronicle", unlock: "chronicle", value: (s) =>
    `×${fmt(E.chroniclePrestige(s))}` },
  { key: "chronicleSub", node: "chronicleSub", group: "res-chronicle", unlock: "chronicle", value: (s) =>
    `L${fmtInt(E.chronicleLevel(s))} · ${fmtInt(E.continuanceEpochs(s))} epochs banked` },
  { key: "recurrence", node: "recurrence", group: "res-recurrence", unlock: "recurrence", value: (s) =>
    `×${fmt(E.recurrencePrestige(s))}` },
  { key: "recurrenceSub", node: "recurrenceSub", group: "res-recurrence", unlock: "recurrence", value: (s) =>
    `L${fmtInt(E.recurrenceLevel(s))} · ${fmtInt(E.recurrenceTurns(s))} turns counted` },
  { key: "spindle", node: "spindle", group: "res-spindle", unlock: "spindle", value: (s) =>
    `×${fmt(E.spindleBestMult(s))}` },
  { key: "spindleSub", node: "spindleSub", group: "res-spindle", unlock: "spindle", value: (s) =>
    `T${fmtInt(E.spindleLevels(s))} threads · ${fmt(s.loomshards)} shards` },
  { key: "weft", node: "weft", group: "res-weft", unlock: "weft", value: (s) =>
    `×${fmt(E.weftBestMult(s))}` },
  { key: "weftSub", node: "weftSub", group: "res-weft", unlock: "weft", value: (s) =>
    `L${fmtInt(E.weftTotal(s))} · ${fmtInt(E.weftCount(s))} routes` },
  { key: "liturgy", node: "liturgy", group: "res-liturgy", unlock: "liturgy", value: (s) =>
    `×${fmt(E.liturgyPrestige(s))}` },
  { key: "liturgySub", node: "liturgySub", group: "res-liturgy", unlock: "liturgy", value: (s) =>
    `L${fmtInt(E.liturgyLevel(s))} · ${C.LITURGY_RATE_NAMES[E.liturgyRateIndex(s)]} · ${fmt(E.liturgyTitheOf(s))} offered` },
  { key: "tethers", node: "tethers", group: "res-tethers", unlock: "tethers", value: (s) =>
    `${fmtInt(E.tetherCount(s))} link${E.tetherCount(s) === 1 ? "" : "s"}` },
  { key: "tetherSub", node: "tetherSub", group: "res-tethers", unlock: "tethers", value: (s) =>
    `${fmtInt(E.tetherTotal(s))}/${fmtInt((C.GEN_COUNT - 1) * C.TETHER_MAX_LEVELS)} levels` },
];

// ---- permanent shops -------------------------------------------------------

/**
 * Every permanent shop: the engine shop id (which drives the generic
 * cost/modifier/purchase code), the panel copy, and the discovery flag that
 * hides it until it is earned.
 */
const SHOPS = [
  {
    shop: "attunement", section: "attune", title: "Attunements", nav: "Attunements",
    unlock: "attunements", currency: "echoes", currencyLabel: "Echoes",
    banked: "echoes", levels: "attunements", tracks: C.ATTUNEMENTS,
    total: "echoTotal", totalExp: C.TRANSCEND_MULT_EXP, totalName: "lifetime",
    action: "buy-attunement", verb: "Attune", bankMult: C.ATTUNEMENT_COST_MULT,
  },
  {
    shop: "law", section: "laws", title: "Aether Laws", nav: "Aether Laws",
    unlock: "laws", currency: "axioms", currencyLabel: "Axioms",
    banked: "axioms", levels: "laws", tracks: C.AETHER_LAWS,
    total: "axiomTotal", totalExp: C.CONVERGE_MULT_EXP, totalName: "this cycle",
    action: "buy-law", verb: "Enact",
    aetherMult: C.LAW_AETHER_COST_MULT, bankMult: C.LAW_AXIOM_COST_MULT,
  },
  {
    shop: "vow", section: "vows", title: "Vows", nav: "Vows",
    unlock: "vows", currency: "essence", currencyLabel: "Essence",
    banked: "essence", levels: "vows", tracks: C.VOWS,
    total: "essenceTotal", totalExp: C.UNBIND_MULT_EXP, totalName: "lifetime",
    action: "buy-vow", verb: "Swear", bankMult: C.VOW_COST_MULT,
  },
  {
    shop: "edict", section: "edicts", title: "Aeon Edicts", nav: "Aeon Edicts",
    unlock: "edicts", currency: "aeons", currencyLabel: "Aeons",
    banked: "aeons", levels: "edicts", tracks: C.AEON_EDICTS,
    total: "aeonTotal", totalExp: C.CONFLUENCE_MULT_EXP, totalName: "lifetime",
    action: "buy-edict", verb: "Enact",
    aetherMult: C.EDICT_AETHER_COST_MULT, bankMult: C.EDICT_AEON_COST_MULT,
  },
  {
    shop: "accord", section: "accords", title: "Luminary Accords", nav: "Luminary Accords",
    unlock: "accords", currency: "luminaries", currencyLabel: "Luminaries",
    banked: "luminaries", levels: "accords", tracks: C.LUMINARY_ACCORDS,
    total: "luminaryTotal", totalExp: C.APOTHEOSIS_MULT_EXP, totalName: "lifetime",
    action: "buy-accord", verb: "Enact",
    aetherMult: C.ACCORD_AETHER_COST_MULT, bankMult: C.ACCORD_LUMINARY_COST_MULT,
  },
  {
    shop: "decree", section: "decrees", title: "Zenith Decrees", nav: "Zenith Decrees",
    unlock: "decrees", currency: "zeniths", currencyLabel: "Zeniths",
    banked: "zeniths", levels: "decrees", tracks: C.ZENITH_DECREES,
    total: "zenithTotal", totalExp: C.ZENITH_MULT_EXP, totalName: "lifetime",
    action: "buy-decree", verb: "Enact",
    aetherMult: C.DECREE_AETHER_COST_MULT, bankMult: C.DECREE_ZENITH_COST_MULT,
  },
  {
    shop: "doctrine", section: "doctrines", title: "Eternity Doctrines", nav: "Eternity Doctrines",
    unlock: "doctrines", currency: "eternities", currencyLabel: "Eternities",
    banked: "eternities", levels: "doctrines", tracks: C.ETERNITY_DOCTRINES,
    total: "eternityTotal", totalExp: C.ETERNITY_MULT_EXP, totalName: "lifetime",
    action: "buy-doctrine", verb: "Enact",
    aetherMult: C.DOCTRINE_AETHER_COST_MULT, bankMult: C.DOCTRINE_ETERNITY_COST_MULT,
  },
  {
    shop: "tenet", section: "tenets", title: "Infinitude Tenets", nav: "Infinitude Tenets",
    unlock: "tenets", currency: "infinitudes", currencyLabel: "Infinitudes",
    banked: "infinitudes", levels: "tenets", tracks: C.INFINITUDE_TENETS,
    total: "infinitudeTotal", totalExp: C.INFINITUDE_MULT_EXP, totalName: "lifetime",
    action: "buy-tenet", verb: "Enact",
    aetherMult: C.TENET_AETHER_COST_MULT, bankMult: C.TENET_INFINITUDE_COST_MULT,
  },
  {
    shop: "sigil", section: "sigils", title: "Paragon Sigils", nav: "Paragon Sigils",
    unlock: "sigils", currency: "paragons", currencyLabel: "Paragons",
    banked: "paragons", levels: "sigils", tracks: C.PARAGON_SIGILS,
    total: "paragonTotal", totalExp: C.PARAGON_MULT_EXP, totalName: "lifetime",
    action: "buy-sigil", verb: "Inscribe",
    aetherMult: C.SIGIL_AETHER_COST_MULT, bankMult: C.SIGIL_PARAGON_COST_MULT,
  },
  {
    shop: "seal", section: "seals", title: "Apex Seals", nav: "Apex Seals",
    unlock: "seals", currency: "apexes", currencyLabel: "Apexes",
    banked: "apexes", levels: "seals", tracks: C.APEX_SEALS,
    total: "apexTotal", totalExp: C.APEX_MULT_EXP, totalName: "lifetime",
    action: "buy-seal", verb: "Press",
    aetherMult: C.SEAL_AETHER_COST_MULT, bankMult: C.SEAL_APEX_COST_MULT,
  },
  {
    shop: "mandate", section: "mandates", title: "Ultima Mandates", nav: "Ultima Mandates",
    unlock: "mandates", currency: "ultimates", currencyLabel: "Ultimates",
    banked: "ultimates", levels: "mandates", tracks: C.ULTIMA_MANDATES,
    total: "ultimaTotal", totalExp: C.ULTIMA_MULT_EXP, totalName: "lifetime",
    action: "buy-mandate", verb: "Decree",
    aetherMult: C.MANDATE_AETHER_COST_MULT, bankMult: C.MANDATE_ULTIMA_COST_MULT,
  },
  {
    shop: "crest", section: "crests", title: "Pinnacle Crests", nav: "Pinnacle Crests",
    unlock: "crests", currency: "pinnacles", currencyLabel: "Pinnacles",
    banked: "pinnacles", levels: "crests", tracks: C.PINNACLE_CRESTS,
    total: "pinnacleTotal", totalExp: C.PINNACLE_MULT_EXP, totalName: "lifetime",
    action: "buy-crest", verb: "Raise",
    aetherMult: C.CREST_AETHER_COST_MULT, bankMult: C.CREST_PINNACLE_COST_MULT,
  },
  {
    shop: "crown", section: "crowns", title: "Summit Crowns", nav: "Summit Crowns",
    unlock: "crowns", currency: "summits", currencyLabel: "Summits",
    banked: "summits", levels: "crowns", tracks: C.SUMMIT_CROWNS,
    total: "summitTotal", totalExp: C.SUMMIT_MULT_EXP, totalName: "lifetime",
    action: "buy-crown", verb: "Wear",
    aetherMult: C.CROWN_AETHER_COST_MULT, bankMult: C.CROWN_SUMMIT_COST_MULT,
  },
  {
    shop: "mirror", section: "mirrors", title: "Horizon Mirrors", nav: "Horizon Mirrors",
    unlock: "mirrors", currency: "horizons", currencyLabel: "Horizons",
    banked: "horizons", levels: "mirrors", tracks: C.HORIZON_MIRRORS,
    total: "horizonTotal", totalExp: C.HORIZON_MULT_EXP, totalName: "lifetime",
    action: "buy-mirror", verb: "Align",
    aetherMult: C.MIRROR_AETHER_COST_MULT, bankMult: C.MIRROR_HORIZON_COST_MULT,
  },
  {
    shop: "verdict", section: "verdicts", title: "Eschaton Verdicts", nav: "Eschaton Verdicts",
    unlock: "verdicts", currency: "eschatons", currencyLabel: "Eschatons",
    banked: "eschatons", levels: "verdicts", tracks: C.ESCHATON_VERDICTS,
    total: "eschatonTotal", totalExp: C.ESCHATON_MULT_EXP, totalName: "lifetime",
    action: "buy-verdict", verb: "Render",
    aetherMult: C.VERDICT_AETHER_COST_MULT, bankMult: C.VERDICT_ESCHATON_COST_MULT,
  },
  {
    shop: "firmamentEdict", section: "firmamentEdicts", title: "Firmament Edicts", nav: "Firmament Edicts",
    unlock: "firmamentEdicts", currency: "firmaments", currencyLabel: "Firmaments",
    banked: "firmaments", levels: "firmamentEdicts", tracks: C.FIRMAMENT_EDICTS,
    total: "firmamentTotal", totalExp: C.FIRMAMENT_MULT_EXP, totalName: "lifetime",
    action: "buy-firmament-edict", verb: "Invest",
    aetherMult: C.FIRMAMENT_AETHER_COST_MULT, bankMult: C.FIRMAMENT_COST_MULT,
  },
  {
    shop: "loomEdict", section: "loomEdicts", title: "Loom Edicts", nav: "Loom Edicts",
    unlock: "loomEdicts", currency: "loomshards", currencyLabel: "Loomshards",
    banked: "loomshards", levels: "loomEdicts", tracks: C.LOOM_EDICTS,
    total: "loomshardTotal", totalExp: C.LOOM_MULT_EXP, totalName: "lifetime",
    action: "buy-loom-edict", verb: "Weave",
    aetherMult: C.LOOM_AETHER_COST_MULT, bankMult: C.LOOM_SHARD_COST_MULT,
  },
];

const SHOP_BY_SECTION = Object.fromEntries(SHOPS.map((def) => [def.section, def]));

// ---- reset ladder ----------------------------------------------------------

/**
 * Every rung of the ladder, shallowest first. `reveal` is the discovery flag
 * that puts the rung on screen: a rung appears once the currency the rung
 * *below* it produces has been found, so the panel always shows one earnable
 * step beyond what the player has, and never twenty at once.
 */
const LADDER = [
  {
    action: "ascend", title: "Ascension", verb: "Ascend",
    counter: "asc", grant: "Stardust",
    total: "stardust", totalLabel: "current bonus", multOf: (s) => D(1).add(s.stardust).pow(C.ASC_MULT_EXP),
    req: E.ascensionReq, gain: E.ascensionGain, can: E.canAscend,
    current: (s) => s.runAether, needLabel: "aether earned this run",
    reqMult: C.ASC_REQ_MULT, reveal: null,
    own: "stardust",
    hint: "Ascension resets this run — aether, flux, generators, upgrades, amplifiers — and grants Stardust, which permanently multiplies all Aether production.",
  },
  {
    action: "singularity", title: "Singularity", verb: "Collapse",
    counter: "sing", grant: "Cores",
    total: "cores", totalLabel: "current bonus", multOf: (s) => D(1).add(s.cores).pow(C.SING_MULT_EXP),
    req: E.singularityReq, gain: E.singularityGain, can: E.canSingularity,
    current: (s) => s.runAether, needLabel: "aether earned this run",
    gate: (s) => `Requires ${C.SING_MIN_STARDUST} Stardust (you have ${fmt(s.stardust)})`,
    reqMult: C.SING_REQ_MULT, reveal: "stardust",
    own: "cores",
    hint: "Singularity also wipes Stardust, but grants Cores, which multiply Aether production far harder.",
  },
  {
    action: "transcend", title: "Transcendence", verb: "Transcend",
    counter: "trans", grant: "Echoes",
    total: "echoTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.echoTotal).pow(C.TRANSCEND_MULT_EXP),
    req: E.transcendenceReq, gain: E.transcendenceGain, can: E.canTranscend,
    current: (s) => s.runAether, needLabel: "aether earned this run",
    gate: (s) => `Requires ${C.TRANSCEND_MIN_CORES} Core (you have ${fmt(s.cores)})`,
    reqMult: C.TRANSCEND_REQ_MULT, reveal: "cores",
    own: "echoes",
    hint: "Transcendence wipes the run, Stardust and Cores; Resonance, Harmony, Conduits and the Aetheric Lattice are kept.",
  },
  {
    action: "converge", title: "Convergence", verb: "Converge",
    counter: "conv", grant: "Axioms",
    total: "axiomTotal", totalLabel: "this cycle", multOf: (s) => D(1).add(s.axiomTotal).pow(C.CONVERGE_MULT_EXP),
    req: E.convergenceReq, gain: E.convergenceGain, can: E.canConverge,
    current: (s) => s.echoTotal, needLabel: "lifetime Echoes",
    reqMult: C.CONVERGE_REQ_MULT, reveal: "echoes",
    own: "axioms",
    hint: "Convergence wipes the Transcendence ladder — run, Stardust, Cores and every Echo — and grants Axioms. Lifetime Axioms keep multiplying Aether even after banked Axioms are spent on Aether Laws.",
  },
  {
    action: "unbind", title: "Unbinding", verb: "Unbind",
    counter: "unbind", grant: "Essence",
    total: "essenceTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.essenceTotal).pow(C.UNBIND_MULT_EXP),
    req: E.unbindingReq, gain: E.unbindingGain, can: E.canUnbind,
    current: (s) => s.axiomTotal, needLabel: "lifetime Axioms this cycle",
    reqMult: C.UNBIND_REQ_MULT, reveal: "axioms",
    own: "essence",
    hint: "Unbinding restarts every lower reset ladder, including Axioms, and grants permanent Essence. Aether Laws, Conduits, Attunements, Relays, Resonance and Harmony survive.",
  },
  {
    action: "realize", title: "Realization", verb: "Realize",
    counter: "realize", grant: "Novae",
    total: "novaTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.novaTotal).pow(C.REALIZE_MULT_EXP),
    req: E.realizationReq, gain: E.realizationGain, can: E.canRealize,
    current: (s) => s.essenceTotal, needLabel: "lifetime Essence",
    reqMult: C.REALIZE_REQ_MULT, reveal: "essence",
    own: "novae",
    hint: "Realization restarts every lower ladder — including banked and lifetime Essence — and grants permanent Novae, which multiply Aether forever. Vows and every permanent shop survive.",
  },
  {
    action: "confluence", title: "Confluence", verb: "Confluence",
    counter: "confluence", grant: "Aeons",
    total: "aeonTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.aeonTotal).pow(C.CONFLUENCE_MULT_EXP),
    req: E.confluenceReq, gain: E.confluenceGain, can: E.canConfluence,
    current: (s) => s.novaTotal, needLabel: "lifetime Novae",
    reqMult: C.CONFLUENCE_REQ_MULT, reveal: "novae",
    own: "aeons",
    hint: "Confluence restarts every lower ladder, including the whole Nova cycle, and grants permanent Aeons. Edicts spend Aether and Aeons for permanent growth.",
  },
  {
    action: "apotheosis", title: "Apotheosis", verb: "Apotheosis",
    counter: "apotheosis", grant: "Luminaries",
    total: "luminaryTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.luminaryTotal).pow(C.APOTHEOSIS_MULT_EXP),
    req: E.apotheosisReq, gain: E.apotheosisGain, can: E.canApotheosis,
    current: (s) => s.aeonTotal, needLabel: "lifetime Aeons",
    reqMult: C.APOTHEOSIS_REQ_MULT, reveal: "aeons",
    own: "luminaries",
    hint: "Apotheosis restarts every lower ladder, including the whole Aeon cycle, and grants permanent Luminaries. Accords spend Aether and Luminaries for permanent growth.",
  },
  {
    action: "zenith", title: "Zenith", verb: "Reach Zenith",
    counter: "zenith", grant: "Zeniths",
    total: "zenithTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.zenithTotal).pow(C.ZENITH_MULT_EXP),
    req: E.zenithReq, gain: E.zenithGain, can: E.canZenith,
    current: (s) => s.luminaryTotal, needLabel: "lifetime Luminaries",
    reqMult: C.ZENITH_REQ_MULT, reveal: "luminaries",
    own: "zeniths",
    hint: "Zenith restarts every lower ladder, including the whole Luminary cycle, and grants permanent Zeniths, which multiply Aether to the tenth power. Decrees spend Aether and Zeniths.",
  },
  {
    action: "eternity", title: "Eternity", verb: "Reach Eternity",
    counter: "eternity", grant: "Eternities",
    total: "eternityTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.eternityTotal).pow(C.ETERNITY_MULT_EXP),
    req: E.eternityReq, gain: E.eternityGain, can: E.canEternity,
    current: (s) => s.zenithTotal, needLabel: "lifetime Zeniths",
    reqMult: C.ETERNITY_REQ_MULT, reveal: "zeniths",
    own: "eternities",
    hint: "Eternity restarts every lower ladder, including the whole Zenith cycle, and grants permanent Eternities, which multiply Aether to the eleventh power. Doctrines spend Aether and Eternities.",
  },
  {
    action: "infinitude", title: "Infinitude", verb: "Reach Infinitude",
    counter: "infinitude", grant: "Infinitudes",
    total: "infinitudeTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.infinitudeTotal).pow(C.INFINITUDE_MULT_EXP),
    req: E.infinitudeReq, gain: E.infinitudeGain, can: E.canInfinitude,
    current: (s) => s.eternityTotal, needLabel: "lifetime Eternities",
    reqMult: C.INFINITUDE_REQ_MULT, reveal: "eternities",
    own: "infinitudes",
    hint: "Infinitude restarts every lower ladder, including the whole Eternity cycle, and grants permanent Infinitudes, which multiply Aether to the twelfth power. Tenets spend Aether and Infinitudes.",
  },
  {
    action: "paragon", title: "Paragon", verb: "Reach Paragon",
    counter: "paragon", grant: "Paragons",
    total: "paragonTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.paragonTotal).pow(C.PARAGON_MULT_EXP),
    req: E.paragonReq, gain: E.paragonGain, can: E.canParagon,
    current: (s) => s.infinitudeTotal, needLabel: "lifetime Infinitudes",
    reqMult: C.PARAGON_REQ_MULT, reveal: "infinitudes",
    own: "paragons",
    hint: "Paragon restarts every lower ladder, including the whole Infinitude cycle, and grants permanent Paragons, which multiply Aether to the thirteenth power. Sigils spend Aether and Paragons.",
  },
  {
    action: "apex", title: "Apex", verb: "Reach Apex",
    counter: "apex", grant: "Apexes",
    total: "apexTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.apexTotal).pow(C.APEX_MULT_EXP),
    req: E.apexReq, gain: E.apexGain, can: E.canApex,
    current: (s) => s.paragonTotal, needLabel: "lifetime Paragons",
    reqMult: C.APEX_REQ_MULT, reveal: "paragons",
    own: "apexes",
    hint: "Apex restarts every lower ladder, including the whole Paragon cycle, and grants permanent Apexes, which multiply Aether to the fourteenth power. Seals spend Aether and Apexes.",
  },
  {
    action: "ultima", title: "Ultima", verb: "Reach Ultima",
    counter: "ultima", grant: "Ultimates",
    total: "ultimaTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.ultimaTotal).pow(C.ULTIMA_MULT_EXP),
    req: E.ultimaReq, gain: E.ultimaGain, can: E.canUltima,
    current: (s) => s.apexTotal, needLabel: "lifetime Apexes",
    reqMult: C.ULTIMA_REQ_MULT, reveal: "apexes",
    own: "ultimates",
    hint: "Ultima restarts every lower ladder, including the whole Apex cycle, and grants permanent Ultimates, which multiply Aether to the fifteenth power. Mandates spend Aether and Ultimates.",
  },
  {
    action: "pinnacle", title: "Pinnacle", verb: "Reach Pinnacle",
    counter: "pinnacle", grant: "Pinnacles",
    total: "pinnacleTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.pinnacleTotal).pow(C.PINNACLE_MULT_EXP),
    req: E.pinnacleReq, gain: E.pinnacleGain, can: E.canPinnacle,
    current: (s) => s.ultimaTotal, needLabel: "lifetime Ultimates",
    reqMult: C.PINNACLE_REQ_MULT, reveal: "ultimates",
    own: "pinnacles",
    hint: "Pinnacle restarts every lower ladder, including the whole Ultima cycle, and grants permanent Pinnacles, which multiply Aether to the sixteenth power. Crests spend Aether and Pinnacles.",
  },
  {
    action: "summit", title: "Summit", verb: "Reach Summit",
    counter: "summit", grant: "Summits",
    total: "summitTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.summitTotal).pow(C.SUMMIT_MULT_EXP),
    req: E.summitReq, gain: E.summitGain, can: E.canSummit,
    current: (s) => s.pinnacleTotal, needLabel: "lifetime Pinnacles",
    reqMult: C.SUMMIT_REQ_MULT, reveal: "pinnacles",
    own: "summits",
    hint: "Summit restarts every lower ladder, including the whole Pinnacle cycle, and grants permanent Summits, which multiply Aether to the seventeenth power. Crowns spend Aether and Summits.",
  },
  {
    action: "horizon", title: "Horizon", verb: "Reach Horizon",
    counter: "horizon", grant: "Horizons",
    total: "horizonTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.horizonTotal).pow(C.HORIZON_MULT_EXP),
    req: E.horizonReq, gain: E.horizonGain, can: E.canHorizon,
    current: (s) => s.summitTotal, needLabel: "lifetime Summits",
    reqMult: C.HORIZON_REQ_MULT, reveal: "summits",
    own: "horizons",
    hint: "Horizon restarts every lower ladder, including the whole Summit cycle, and grants permanent Horizons, which multiply Aether to the eighteenth power. Mirrors spend Aether and Horizons.",
  },
  {
    action: "eschaton", title: "Eschaton", verb: "Reach Eschaton",
    counter: "eschaton", grant: "Eschatons",
    total: "eschatonTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.eschatonTotal).pow(C.ESCHATON_MULT_EXP),
    req: E.eschatonReq, gain: E.eschatonGain, can: E.canEschaton,
    current: (s) => s.horizonTotal, needLabel: "lifetime Horizons",
    reqMult: C.ESCHATON_REQ_MULT, reveal: "horizons",
    own: "eschatons",
    hint: "Eschaton restarts every lower ladder, including the whole Horizon cycle, and grants permanent Eschatons, which multiply Aether to the nineteenth power. Verdicts spend Aether and Eschatons.",
  },
  {
    action: "firmament", title: "Firmament", verb: "Reach Firmament",
    counter: "firmament", grant: "Firmaments",
    total: "firmamentTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.firmamentTotal).pow(C.FIRMAMENT_MULT_EXP),
    req: E.firmamentReq, gain: E.firmamentGain, can: E.canFirmament,
    current: (s) => s.eschatonTotal, needLabel: "lifetime Eschatons",
    reqMult: C.FIRMAMENT_REQ_MULT, reveal: "eschatons",
    own: "firmaments",
    hint: "Firmament restarts every lower ladder, including the whole Eschaton cycle, and grants permanent Firmaments, which multiply Aether to the twentieth power. Firmament Edicts spend Aether and Firmaments.",
  },
  {
    action: "loom", title: "Aetheric Loom", verb: "Reach Aetheric Loom",
    counter: "loom", grant: "Loomshards",
    total: "loomshardTotal", totalLabel: "lifetime", multOf: (s) => D(1).add(s.loomshardTotal).pow(C.LOOM_MULT_EXP),
    req: E.loomReq, gain: E.loomGain, can: E.canLoom,
    current: (s) => s.firmamentTotal, needLabel: "lifetime Firmaments",
    reqMult: C.LOOM_REQ_MULT, reveal: "firmaments",
    own: "loomshards",
    hint: "The deepest rung. It restarts every lower ladder, including the whole Firmament cycle, and grants permanent Loomshards, which multiply Aether to the twenty-first power. Loom Edicts spend Aether and Loomshards.",
  },
];

/**
 * Rungs the Aetheric Vigil's Thunder multiplies: the light-bearing rungs, from
 * Apotheosis (the first Luminary payout) to the Aetheric Loom. Kept as one set so
 * the reset panel, the records table and the header rail cannot disagree.
 */
const DEEP_RESETS = new Set([
  "apotheosis", "zenith", "eternity", "infinitude", "paragon", "apex", "ultima",
  "pinnacle", "summit", "horizon", "eschaton", "firmament", "loom",
]);

// ---- relays ----------------------------------------------------------------

const RELAY_GROUPS = [
  { currency: "resonance", title: "Resonance Relays", unlock: "resonance", note: "Bought with permanent Resonance." },
  { currency: "echoes", title: "Echo Relays", unlock: "echoes", note: "Bought with banked Echoes; spending them never lowers their multiplier." },
  { currency: "essence", title: "Essence Relays", unlock: "essence", note: "Bought with banked Essence; lifetime Essence keeps its multiplier." },
  { currency: "novae", title: "Nova Relays", unlock: "novae", note: "Bought with banked Novae; the Nova total keeps its multiplier forever." },
  { currency: "aeons", title: "Aeon Relays", unlock: "aeons", note: "Bought with banked Aeons; lifetime Aeons keep their multiplier forever." },
  { currency: "luminaries", title: "Luminary Relays", unlock: "luminaries", note: "Bought with banked Luminaries; lifetime Luminaries keep their multiplier forever." },
  { currency: "zeniths", title: "Zenith Relays", unlock: "zeniths", note: "Bought with banked Zeniths; lifetime Zeniths keep their multiplier forever." },
  { currency: "eternities", title: "Eternity Relays", unlock: "eternities", note: "Bought with banked Eternities; lifetime Eternities keep their multiplier forever." },
  { currency: "infinitudes", title: "Infinitude Relays", unlock: "infinitudes", note: "Bought with banked Infinitudes; lifetime Infinitudes keep their multiplier forever." },
  { currency: "paragons", title: "Paragon Relays", unlock: "paragons", note: "Bought with banked Paragons; lifetime Paragons keep their multiplier forever." },
  { currency: "apexes", title: "Apex Relays", unlock: "apexes", note: "Bought with banked Apexes; lifetime Apexes keep their multiplier forever." },
  { currency: "ultimates", title: "Ultima Relays", unlock: "ultimates", note: "Bought with banked Ultimates; lifetime Ultimates keep their multiplier forever." },
  { currency: "pinnacles", title: "Pinnacle Relays", unlock: "pinnacles", note: "Bought with banked Pinnacles; lifetime Pinnacles keep their multiplier forever." },
  { currency: "summits", title: "Summit Relays", unlock: "summits", note: "Bought with banked Summits; lifetime Summits keep their multiplier forever." },
  { currency: "horizons", title: "Horizon Relays", unlock: "horizons", note: "Bought with banked Horizons; lifetime Horizons keep their multiplier forever." },
  { currency: "eschatons", title: "Eschaton Relays", unlock: "eschatons", note: "Bought with banked Eschatons; lifetime Eschatons keep their multiplier forever." },
  { currency: "firmaments", title: "Firmament Relays", unlock: "firmaments", note: "Bought with banked Firmaments; lifetime Firmaments keep their multiplier forever." },
  { currency: "loomshards", title: "Loom Relays", unlock: "loomshards", note: "Bought with banked Loomshards; lifetime Loomshards keep their multiplier forever." },
];

// ---- small helpers ---------------------------------------------------------

/** Price multiplier label: `1e36x` for the deep shops, `8x` for the shallow. */
function multLabel(mult) {
  if (!(mult > 0) || !Number.isFinite(mult)) return "?x";
  if (mult >= 1e3) return `1e${Math.round(Math.log10(mult))}x`;
  return `${Number(mult.toFixed(2))}x`;
}

/** 0-100 readiness of one requirement, safe against googology-scale values. */
function readinessPct(current, required) {
  try {
    if (!required || !required.gt(0)) return 100;
    const ratio = current.div(required);
    if (ratio.gte(1)) return 100;
    const n = ratio.toNumber();
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n * 100)) : 0;
  } catch {
    return 0;
  }
}

/** Gauge markup used by the reset rows. */
function gauge(pct) {
  const width = Math.max(0, Math.min(100, pct)).toFixed(1);
  const cls = pct >= 100 ? "gauge full" : "gauge";
  return `<div class="${cls}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${width}"><i style="width:${width}%"></i></div>`;
}

function row({ title, count, desc, subs = [], actions = "", extra = "", afford = false, locked = false, parts = {} }) {
  const classes = ["row"];
  if (afford) classes.push("afford");
  if (locked) classes.push("locked");
  const attrs = Object.entries(parts)
    .map(([k, v]) => ` data-${k}="${v}"`)
    .join("");
  const subHtml = subs.filter(Boolean).map((line) => `<div class="row-sub">${line}</div>`).join("");
  return `<div class="${classes.join(" ")}"${attrs}>
    <div class="row-main">
      <div class="row-title">${title}${count ? ` <span class="count">${count}</span>` : ""}</div>
      ${desc ? `<div class="row-desc">${desc}</div>` : ""}
      ${subHtml}
      ${extra}
    </div>
    <div class="row-actions">${actions}</div>
  </div>`;
}

function shopHint(def) {
  const aether = def.aetherMult ? `${multLabel(def.aetherMult)} Aether and ` : "";
  const bank = multLabel(def.bankMult);
  return `Permanent and infinite. Every level costs ${aether}${bank} ${def.currencyLabel}, and both prices outgrow every effect, so each shop eventually stagnates and waits for a deeper cycle. Lifetime ${def.currencyLabel} keep multiplying Aether even after the banked balance is spent.`;
}

export class UI {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;
    this.tab = "produce";
    this.sections = { produce: "gens", permanent: "res" };
    this.toastTimer = null;
    this._headerText = {};
    this._headerVisible = {};
    this._lastPanel = null;
    this._chunks = null;
    this._lastExpansions = null;
    this._bind();
  }

  _bind() {
    const byId = (id) => document.getElementById(id);
    this.el = {
      tabs: byId("tabs"),
      expansions: byId("expansions"),
      view: byId("view"),
      toast: byId("toast"),
      surge: byId("surgeBtn"),
      surgeLabel: byId("surgeLabel"),
      readiness: byId("readiness"),
      vigilTile: byId("res-vigil"),
      constellationTile: byId("res-constellation"),
      meridianTile: byId("res-meridian"),
      reservoirTile: byId("res-reservoir"),
      synthesisTile: byId("res-synthesis"),
      continuanceTile: byId("res-continuance"),
      ephemerisTile: byId("res-ephemeris"),
      palimpsestTile: byId("res-palimpsest"),
      residueTile: byId("res-residue"),
      reliquaryTile: byId("res-reliquary"),
      chronicleTile: byId("res-chronicle"),
      recurrenceTile: byId("res-recurrence"),
      liturgyTile: byId("res-liturgy"),
      spindleTile: byId("res-spindle"),
      weftTile: byId("res-weft"),
    };
    // Every rail field is resolved once: the per-frame header update must never
    // call getElementById, and `_show` needs the tile as well as its value.
    this._fields = HEADER_FIELDS.map((field) => ({
      ...field,
      node: field.node ? byId(field.node) : null,
      groupNode: field.group ? byId(field.group) : null,
    }));
    this.el.tabs.innerHTML = TABS.map(
      (t) => `<button class="tab" data-tab="${t.id}">${t.label}<span class="tab-badge" hidden></span></button>`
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
    // The readiness chip is a shortcut into the Resets workspace.
    if (this.el.readiness) {
      this.el.readiness.addEventListener("click", () => {
        this.tab = "resets";
        this.renderView();
        this._syncTabs();
      });
    }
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

  /** Progression strip: earned eras plus at most one teased next milestone. */
  _syncExpansions() {
    const earned = EXPANSIONS.filter((e) => this._unlocked(e.unlock));
    const next = EXPANSIONS.find((e) => !this._unlocked(e.unlock));
    const html = earned.map(
      (e) => `<div class="chip"><strong>${e.name}</strong><span>${e.tag}</span><em>${e.desc}</em></div>`
    ).join("") + (next
      ? `<div class="chip locked"><strong>Next · ${next.name}</strong><span>${next.tag}</span><em>${E.unlockNeed(next.unlock)}.</em></div>`
      : "");
    if (html !== this._lastExpansions) {
      this.el.expansions.innerHTML = html;
      this._lastExpansions = html;
    }
  }

  toast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove("show"), 2200);
  }

  /** Cached visibility toggle: no DOM lookup on the frame path. */
  _show(node, on) {
    if (!node) return;
    const key = node.id || node;
    if (this._headerVisible[key] === on) return;
    this._headerVisible[key] = on;
    node.classList.toggle("hidden", !on);
  }

  _text(node, text) {
    if (!node) return;
    const key = node.id || node;
    if (this._headerText[key] === text) return;
    this._headerText[key] = text;
    node.textContent = text;
  }

  _unlocked(id) {
    return id === null || id === undefined ? true : E.isUnlocked(this.state, id);
  }

  /** Cheap per-frame update of the resource rail. */
  renderHeader(now) {
    const s = this.state;
    for (const field of this._fields) {
      // Values are always kept fresh (cheap, diffed); only the reveal is gated,
      // so a tile that unlocks mid-run is already correct the frame it appears.
      if (field.groupNode) this._show(field.groupNode, this._unlocked(field.unlock));
      this._text(field.node, field.value(s, now));
    }

    // The rail tile itself carries the dark state: one class toggle per frame,
    // never a rebuild, so the lit vigil never costs a layout pass.
    if (this.el.vigilTile) this.el.vigilTile.classList.toggle("is-dark", E.vigilLit(s));
    // Same rule for the constellation tile: a whole firmament gets the tint,
    // a partial pattern stays plain, and neither costs a rebuild.
    if (this.el.constellationTile) {
      this.el.constellationTile.classList.toggle(
        "is-full", E.constellationStars(s) === C.GEN_COUNT
      );
    }
    // Same rule for the meridian tile: a crowned peak gets the tint, an
    // uncrowned ladder stays plain, and neither costs a rebuild.
    if (this.el.meridianTile) {
      this.el.meridianTile.classList.toggle("is-crowned", E.meridianTier(s) >= 0);
    }
    // Same rule for the reservoir tile: an impounded stockpile gets the tint,
    // an empty reservoir stays plain, and neither costs a rebuild.
    if (this.el.reservoirTile) {
      this.el.reservoirTile.classList.toggle("is-deep", E.reservoirDepth(s) > 0);
    }
    // The Synthesis tile lights when all four voices are sounding with charge:
    // one cheap class toggle per frame, never a rebuild.
    if (this.el.synthesisTile) {
      let singing = 0;
      for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
        if (E.synthesisLevel(s, v) > 0 && E.synthesisIntensity(s, v) > 0) singing++;
      }
      this.el.synthesisTile.classList.toggle("is-chord", singing === C.SYNTHESIS_VOICE_COUNT);
    }
    // Continuance lights once a ward is installed: one class toggle per frame,
    // never a rebuild, so the header shows cross-cycle inheritance everywhere.
    if (this.el.continuanceTile) {
      this.el.continuanceTile.classList.toggle("is-warded", E.continuanceLevel(s) > 0);
    }
    if (this.el.ephemerisTile) {
      this.el.ephemerisTile.classList.toggle("is-armed", E.continuanceFocusTier(s) > 0);
    }
    if (this.el.palimpsestTile) {
      this.el.palimpsestTile.classList.toggle("is-echoed", E.palimpsestLevel(s) > 0);
    }
    if (this.el.residueTile) {
      this.el.residueTile.classList.toggle("is-charged", E.residueLevel(s) > 0);
    }
    if (this.el.reliquaryTile) {
      this.el.reliquaryTile.classList.toggle("is-kept", E.reliquaryLevel(s) > 0 && E.relicSteps(s) > 0);
    }
    if (this.el.chronicleTile) {
      this.el.chronicleTile.classList.toggle("is-chronicled", E.chronicleLevel(s) > 0 && E.continuanceEpochs(s) > 0);
    }
    if (this.el.recurrenceTile) {
      this.el.recurrenceTile.classList.toggle("is-turned", E.recurrenceLevel(s) > 0 && E.recurrenceTurns(s) > 0);
    }
    if (this.el.liturgyTile) {
      this.el.liturgyTile.classList.toggle("is-offering", E.liturgyLevel(s) > 0 && E.liturgyTitheOf(s).gt(0));
    }
    if (this.el.spindleTile) {
      this.el.spindleTile.classList.toggle("is-threaded", E.spindleLevels(s) > 0);
    }
    if (this.el.weftTile) {
      this.el.weftTile.classList.toggle("is-woven", E.weftTotal(s) > 0);
    }

    const ready = now >= s.surgeReadyAt;
    const active = s.surgeEnd > now;
    this.el.surge.classList.toggle("active", active);
    this.el.surge.disabled = !ready;
    this._text(
      this.el.surgeLabel,
      active ? `Surge ${Math.ceil((s.surgeEnd - now) / 1000)}s`
        : ready ? "Surge"
        : `Surge ${Math.ceil((s.surgeReadyAt - now) / 1000)}s`
    );
  }

  /** Swap in a brand-new save (hard reset) without leaving cached UI state behind. */
  restart(state) {
    this.state = state;
    this.tab = "produce";
    this.sections = { produce: "gens", permanent: "res" };
    this._lastPanel = null;
    this._headerText = {};
    this._headerVisible = {};
    this._chunks = null;
    this._lastExpansions = null;
  }

  renderView() {
    if (this._pointerDown) return; // defer while a press is in flight
    const s = this.state;
    E.syncUnlocks(s);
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
      lattice: () => this._lattice(now),
      seeds: () => this._seeds(),
      imprints: () => this._imprints(),
      tides: () => this._tides(),
      tethers: () => this._tethers(),
      capacitance: () => this._capacitance(),
      harmonics: () => this._harmonics(),
      convection: () => this._convection(),
      prisms: () => this._prisms(),
      breach: () => this._breach(),
      vigil: () => this._vigil(),
      constellation: () => this._constellation(),
      meridian: () => this._meridian(),
      reservoir: () => this._reservoir(),
      synthesis: () => this._synthesis(),
      continuance: () => this._continuance(),
      ephemeris: () => this._ephemeris(),
      palimpsest: () => this._palimpsest(),
      residue: () => this._residue(),
      reliquary: () => this._reliquary(),
      chronicle: () => this._chronicle(),
      recurrence: () => this._recurrence(),
      liturgy: () => this._liturgy(),
      spindle: () => this._spindle(),
      weft: () => this._weft(),
      attune: () => this._shop("attune"),
      laws: () => this._shop("laws"),
      vows: () => this._shop("vows"),
      edicts: () => this._shop("edicts"),
      accords: () => this._shop("accords"),
      decrees: () => this._shop("decrees"),
      doctrines: () => this._shop("doctrines"),
      tenets: () => this._shop("tenets"),
      sigils: () => this._shop("sigils"),
      seals: () => this._shop("seals"),
      mandates: () => this._shop("mandates"),
      crests: () => this._shop("crests"),
      crowns: () => this._shop("crowns"),
      mirrors: () => this._shop("mirrors"),
      verdicts: () => this._shop("verdicts"),
      firmamentEdicts: () => this._shop("firmamentEdicts"),
      loomEdicts: () => this._shop("loomEdicts"),
      relays: () => this._relays(now),
      asc: () => this._asc(now),
      stats: () => this._stats(now),
    };
    const render = views[this.tab] || views.produce;
    const html = render();
    this._patchView(html);
    this._syncTabs();
    this._syncChrome();
    this._syncExpansions();
  }

  /**
   * Frame-budget patching. Panels are built from stable top-level blocks
   * (headings, section bars and `.row` cards); wrapping each block in a
   * `.slot` lets a 400 ms refresh replace only the blocks whose HTML changed
   * instead of re-parsing all thirty generator rows every tick. When the slot
   * layout changes (a tab switch or unlock), the panel is rebuilt once.
   * Test DOM stubs without `children` take the original full-assignment path.
   */
  _patchView(html) {
    if (html === this._lastPanel) return;
    const chunks = html.split(/(?=<div class="row(?:\s|>))/g).filter(Boolean);
    const kids = this.el.view.children;
    if (this._chunks && this._chunks.length === chunks.length &&
        kids && kids.length === chunks.length) {
      for (let i = 0; i < chunks.length; i++) {
        if (chunks[i] !== this._chunks[i]) kids[i].innerHTML = chunks[i];
      }
    } else {
      this.el.view.innerHTML = chunks.map((c) => `<div class="slot">${c}</div>`).join("");
    }
    this._chunks = chunks;
    this._lastPanel = html;
  }

  /** Tab badges and the reset-readiness chip, refreshed with the panel. */
  _syncChrome() {
    const s = this.state;
    const ready = E.deepestReadyReset(s);
    const badges = {
      produce: this._produceAffordable(),
      permanent: this._shopsAffordable(),
      automation: this._relaysAffordable(),
      resets: ready ? 1 : 0,
    };
    for (const b of this.el.tabs.querySelectorAll(".tab")) {
      const badge = b.children && b.children[1] ? b.children[1] : null;
      const n = badges[b.dataset.tab] || 0;
      if (!badge) continue;
      const text = n > 9 ? "9+" : String(n);
      if (badge.textContent !== text || badge.hidden === (n > 0)) {
        badge.textContent = text;
        badge.hidden = n === 0;
      }
    }
    const node = this.el.readiness;
    if (node) {
      const label = ready ? `${this._resetLabel(ready)} ready` : "";
      if (node.textContent !== label) node.textContent = label;
      node.classList.toggle("hidden", !ready);
    }
  }

  _resetLabel(id) {
    const found = LADDER.find((layer) => layer.action === id);
    return found ? found.title : id;
  }

  _produceAffordable() {
    const s = this.state;
    if (s.aether.gte(E.genUnitCost(s, 0))) return 1;
    for (let i = 0; i < C.GEN_COUNT; i++) if (s.aether.gte(E.genUnitCost(s, i))) return 1;
    return 0;
  }

  _convectionAffordable() {
    const s = this.state;
    if (!this._unlocked("convection")) return false;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (s.gens[i] === 0) continue;
      if (E.canConvection(s, i)) return true;
    }
    return false;
  }

  _prismsAffordable() {
    const s = this.state;
    if (!this._unlocked("prisms")) return false;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      if (E.canPrism(s, i)) return true;
    }
    return false;
  }

  _breachAffordable() {
    const s = this.state;
    if (!this._unlocked("breach")) return false;
    const cost = E.breachCost(s);
    return s.aether.gte(cost.aether) && s.resonance.gte(cost.resonance);
  }

  _shopsAffordable() {
    const s = this.state;
    let n = this._tethersAffordable() + this._seedsAffordable() +
      this._tidesAffordable() + (E.canImprint(s) ? 1 : 0) +
      (this._convectionAffordable() ? 1 : 0) +
      (this._prismsAffordable() ? 1 : 0) + (this._breachAffordable() ? 1 : 0);
    for (const def of SHOPS) {
      if (!this._unlocked(def.unlock)) continue;
      for (let i = 0; i < def.tracks.length; i++) {
        const cost = E.shopCost(def.shop, s, i);
        const afford = (!cost.aether || s.aether.gte(cost.aether)) &&
          s[def.banked].gte(cost[def.currency]);
        if (afford) {
          n += 1;
          break;
        }
      }
    }
    return n;
  }

  _seedsAffordable() {
    const s = this.state;
    if (!this._unlocked("seeds")) return 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (E.canSeed(s, i)) return 1;
    }
    return 0;
  }

  _tethersAffordable() {
    const s = this.state;
    if (!this._unlocked("tethers")) return 0;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      if (E.canTether(s, i)) return 1;
    }
    return 0;
  }

  _tidesAffordable() {
    const s = this.state;
    if (!this._unlocked("tides")) return 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (E.canTide(s, i)) return 1;
    }
    return 0;
  }

  _relaysAffordable() {
    const s = this.state;
    let n = 0;
    for (let i = 0; i < C.RELAYS.length; i++) {
      if (s.relays[i] > 0) continue;
      const r = C.RELAYS[i];
      if (!this._unlocked(r.currency) && r.currency !== "resonance") continue;
      if (s[r.currency] && s[r.currency].gte(D(r.cost))) n += 1;
    }
    return n;
  }

  // ---- section navigation --------------------------------------------------

  _permanentSections() {
    return [
      { id: "res", label: "Resonance", unlock: null },
      { id: "conduits", label: "Conduits", unlock: "conduits" },
      ...SHOPS.map((def) => ({ id: def.section, label: def.nav, unlock: def.unlock })),
      { id: "lattice", label: "Lattice", unlock: "lattice" },
      { id: "seeds", label: "Seeds", unlock: "seeds" },
      { id: "imprints", label: "Vault", unlock: "imprints" },
      { id: "tides", label: "Tides", unlock: "tides" },
      { id: "tethers", label: "Tethers", unlock: "tethers" },
      { id: "capacitance", label: "Capacitance", unlock: "capacitance" },
      { id: "harmonics", label: "Harmonics", unlock: "harmonics" },
      { id: "convection", label: "Convection", unlock: "convection" },
      { id: "prisms", label: "Prisms", unlock: "prisms" },
      { id: "breach", label: "Breach", unlock: "breach" },
      { id: "vigil", label: "Vigil", unlock: "vigil" },
      { id: "constellation", label: "Constellation", unlock: "constellation" },
      { id: "meridian", label: "Meridian", unlock: "meridian" },
      { id: "reservoir", label: "Reservoir", unlock: "reservoir" },
      { id: "synthesis", label: "Synthesis", unlock: "synthesis" },
      { id: "continuance", label: "Continuance", unlock: "continuance" },
      { id: "ephemeris", label: "Ephemeris", unlock: "ephemeris" },
      { id: "palimpsest", label: "Palimpsest", unlock: "palimpsest" },
      { id: "residue", label: "Residue", unlock: "residue" },
      { id: "reliquary", label: "Reliquary", unlock: "reliquary" },
      { id: "chronicle", label: "Chronicle", unlock: "chronicle" },
      { id: "recurrence", label: "Recurrence", unlock: "recurrence" },
      { id: "liturgy", label: "Liturgy", unlock: "liturgy" },
      { id: "spindle", label: "Spindle", unlock: "spindle" },
      { id: "weft", label: "Weft", unlock: "weft" },
    ].sort((a, b) => PERMANENT_ORDER.indexOf(a.id) - PERMANENT_ORDER.indexOf(b.id));
  }

  _sectionNav(group, items) {
    const active = this.sections[group];
    const unlocked = items.filter((item) => this._unlocked(item.unlock));
    const locked = items.filter((item) => !this._unlocked(item.unlock));
    const buttons = unlocked.map((item) => {
      const badge = this._sectionBadge(group, item.id);
      return `<button class="section-tab ${item.id === active ? "active" : ""}" data-group="${group}" data-section="${item.id}">${item.label}${
        badge ? `<span class="section-badge">${badge}</span>` : ""
      }</button>`;
    });
    // Softly tease exactly one locked milestone: what it is, and what reveals it.
    const next = locked[0];
    if (next) {
      buttons.push(
        `<button class="section-tab locked" disabled aria-disabled="true">Locked · ${next.label}</button>`
      );
    }
    const teaser = next
      ? `<p class="hint teaser">Next unlocked · <strong>${next.label}</strong> — ${E.unlockNeed(next.unlock)}.</p>`
      : "";
    return `<nav class="section-tabs" aria-label="${group} sections">${buttons.join("")}</nav>${teaser}`;
  }

  _sectionBadge(group, id) {
    const s = this.state;
    if (group !== "permanent") return "";
    if (id === "lattice") return E.canWeave(s) || E.canKeystone(s) || E.canCadence(s) || E.canAnchor(s) ? "1" : "";
    if (id === "seeds") return this._seedsAffordable() ? "1" : "";
    if (id === "imprints") return E.canImprint(s) ? "1" : "";
    if (id === "tides") return this._tidesAffordable() ? "1" : "";
    if (id === "tethers") return this._tethersAffordable() ? "1" : "";
    if (id === "capacitance") {
      for (let i = 0; i < C.GEN_COUNT; i++) {
        const cost = E.capacitorCost(s, i);
        if (s.aether.gte(cost.aether) && s.flux.gte(cost.flux)) return "1";
      }
      return "";
    }
    if (id === "harmonics") {
      for (let i = 0; i < C.HARMONICS.length; i++) {
        const cost = E.harmonicCost(s, i);
        if (s.aether.gte(cost.aether) && s.resonance.gte(cost.resonance)) return "1";
      }
      return "";
    }
    if (id === "convection") return this._convectionAffordable() ? "1" : "";
    if (id === "prisms") return this._prismsAffordable() ? "1" : "";
    if (id === "breach") return this._breachAffordable() ? "1" : "";
    // The Vigil badge lights when a full dark watch is waiting to be spent: that
    // is the one moment the layer needs a decision from the player.
    if (id === "vigil") return E.vigilUnlocked(s) && E.vigilWatchFrac(s) >= 1 ? "1" : "";
    // The Constellation badge lights when a star is one affordable purchase away.
    if (id === "constellation") {
      for (let i = 0; i < C.GEN_COUNT; i++) {
        const need = E.constellationUnitsNeeded(s, i);
        if (need > 0 && need <= 2 && s.aether.gte(E.genUnitCost(s, i))) return "1";
      }
      return "";
    }
    // Meridian and Reservoir are readouts of their voices; the charge
    // affordance lives on the shared Synthesis panel.
    if (id === "meridian" || id === "reservoir") return "";
    if (id === "synthesis") {
      for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
        if (E.canSynthesis(s, v)) return "1";
      }
      return "";
    }
    if (id === "continuance") return E.canContinuance(s) ? "1" : "";
    if (id === "ephemeris") {
      return E.ephemerisUnlocked(s) && E.continuanceFocusTier(s) === 0 &&
        E.continuanceFocusCandidates(s).length > 0 ? "1" : "";
    }
    if (id === "palimpsest") return E.canPalimpsest(s) ? "1" : "";
    if (id === "residue") return E.canResidue(s) ? "1" : "";
    if (id === "reliquary") return E.canReliquary(s) ? "1" : "";
    if (id === "chronicle") return E.canChronicle(s) ? "1" : "";
    if (id === "recurrence") return E.canRecurrence(s) ? "1" : "";
    if (id === "liturgy") return E.canLiturgy(s) ? "1" : "";
    if (id === "spindle") return this._spindleAffordable() ? "1" : "";
    if (id === "weft") return this._weftAffordable() ? "1" : "";
    const def = SHOP_BY_SECTION[id];
    if (!def) return "";
    for (let i = 0; i < def.tracks.length; i++) {
      const cost = E.shopCost(def.shop, s, i);
      const afford = (!cost.aether || s.aether.gte(cost.aether)) && s[def.banked].gte(cost[def.currency]);
      if (afford) return "1";
    }
    return "";
  }

  _produce(now) {
    const nav = this._sectionNav("produce", [
      { id: "gens", label: "Generators", unlock: null },
      { id: "upgs", label: "Upgrades", unlock: null },
      { id: "boosts", label: "Amplifier & Flux", unlock: null },
    ]);
    const section = this.sections.produce;
    if (section === "upgs") return nav + this._upgs(now);
    if (section === "boosts") return nav + this._amps(now) + this._flux(now);
    return nav + this._gens(now);
  }

  _permanent(now) {
    const items = this._permanentSections();
    const nav = this._sectionNav("permanent", items);
    // A hard reset can leave the remembered section on a mechanic that no longer
    // exists for the new state; fall back to the deepest section still shown.
    const remembered = items.find((item) => item.id === this.sections.permanent);
    const section = remembered && this._unlocked(remembered.unlock)
      ? remembered.id
      : (items.find((item) => this._unlocked(item.unlock)) || items[0]).id;
    this.sections.permanent = section;
    if (section === "conduits") return nav + this._conduits(now);
    if (section === "lattice") return nav + this._lattice(now);
    if (section === "seeds") return nav + this._seeds();
    if (section === "imprints") return nav + this._imprints();
    if (section === "tides") return nav + this._tides();
    if (section === "tethers") return nav + this._tethers();
    if (section === "capacitance") return nav + this._capacitance();
    if (section === "harmonics") return nav + this._harmonics();
    if (section === "convection") return nav + this._convection();
    if (section === "prisms") return nav + this._prisms();
    if (section === "breach") return nav + this._breach();
    if (section === "vigil") return nav + this._vigil();
    if (section === "constellation") return nav + this._constellation();
    if (section === "meridian") return nav + this._meridian();
    if (section === "reservoir") return nav + this._reservoir();
    if (section === "synthesis") return nav + this._synthesis();
    if (section === "continuance") return nav + this._continuance();
    if (section === "ephemeris") return nav + this._ephemeris();
    if (section === "palimpsest") return nav + this._palimpsest();
    if (section === "residue") return nav + this._residue();
    if (section === "reliquary") return nav + this._reliquary();
    if (section === "chronicle") return nav + this._chronicle();
    if (section === "recurrence") return nav + this._recurrence();
    if (section === "liturgy") return nav + this._liturgy();
    if (section === "spindle") return nav + this._spindle();
    if (section === "weft") return nav + this._weft();
    if (SHOP_BY_SECTION[section]) return nav + this._shop(section);
    return nav + this._res(now);
  }

  // ---- produce -------------------------------------------------------------

  _gens(now) {
    const s = this.state;
    const power = E.milestonePower(s);
    const step = E.milestoneStep(s);
    const weaves = E.weavesOf(s);
    const cadences = E.cadencesOf(s);
    const first = E.milestoneFirst(s);
    const anchors = E.anchorsOf(s);
    let h = `<h2>Generators</h2><p class="hint">Buy generators with aether. They produce aether and a little flux every second. Milestones begin at ${fmtInt(first)} units and then every ×${fmt(step)} units: each milestone reached multiplies that tier's output x${fmt(power)}, and the price of the next unit still grows ${C.GEN_COST_MULT}x.${
      weaves > 0 ? ` Your Aetheric Lattice has raised that milestone from x${C.GEN_MILESTONE_POWER} across ${fmtInt(weaves)} weaves.` : ""
    }${cadences > 0 ? ` ${fmtInt(cadences)} cadence level${cadences === 1 ? "" : "s"} tighten the spacing from ×${C.GEN_MILESTONE_STEP}.` : ""}${anchors > 0 ? ` ${fmtInt(anchors)} anchor level${anchors === 1 ? "" : "s"} lower the first milestone from ${C.GEN_MILESTONE_FIRST} units.` : ""}${this._unlocked("overdrive") ? ` Aetheric Overdrive: buying units, upgrades or conduits heats that tier (up to ×${fmt(1 + C.HEAT_POWER * Math.sqrt(C.HEAT_MAX))} aether at full heat); heat cools every second and dies on any reset, so feed one tier or let it cool.` : ""}</p>`;
    h += this._deeperTierNote();
    // Once the Constellation is earned, every generator row states its place in
    // the pattern: lit, dim with a distance, or unlit. Routing for stars should
    // never require opening a second panel.
    const starBand = this._unlocked("constellation") ? E.constellationBand(s) : 0;
    let starBrightest = 0;
    if (starBand > 0) {
      for (let i = 0; i < C.GEN_COUNT; i++) {
        starBrightest = Math.max(starBrightest, Number(s.gens[i]) || 0);
      }
    }
    // Once the Meridian is earned, the crowned tier states its place on the
    // peak: routing for the crown should never require opening a second panel.
    const crownTier = this._unlocked("meridian") ? E.meridianTier(s) : -1;
    const crownDepth = crownTier >= 0 ? E.meridianDepth(s) : 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      const cost = E.genUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const out = E.genAetherOutput(s, i);
      const fluxOut = E.genFluxOutput(s, i);
      const steps = E.genMilestoneSteps(s.gens[i], step, first);
      const next = E.genNextMilestone(s, i);
      const milestone = steps > 0
        ? ` · ${steps} milestone${steps === 1 ? "" : "s"} x${fmt(E.genMilestoneMult(s, i))}`
        : "";
      const nextLine = next === null ? "all milestones reached" : `next milestone at ${fmtInt(next)} units`;
      const conduit = s.conduits[i] > 0 ? ` · conduit x${fmt(E.conduitAetherMult(s, i))}` : "";
      const heat = this._unlocked("overdrive") ? E.heatOf(s, i) : 0;
      const heatLine = heat > 0
        ? `overdrive ×${fmt(E.overdriveMult(s, i))} · heat ${fmtInt(Math.floor(heat))}/${C.HEAT_MAX}`
        : "";
      let starLine = "";
      if (starBand > 0) {
        const need = E.constellationUnitsNeeded(s, i);
        const threshold = Math.max(1, Math.ceil(starBrightest / starBand));
        starLine = s.gens[i] > 0
          ? need === 0
            ? `★ in constellation · band ×${fmtInt(starBand)} of ${fmtInt(starBrightest)}`
            : `★ dim · ${fmtInt(need)} unit${need === 1 ? "" : "s"} short of the ${fmtInt(threshold)}-unit band`
          : `★ unlit · ${fmtInt(threshold)} units would join the band`;
      }
      const crownLine = crownTier >= 0 && i === crownTier
        ? `♛ crowned peak · depth ${fmt(crownDepth)} spills into all Aether`
        : "";
      h += row({
        title: `${g.name}`,
        count: `x${fmtInt(s.gens[i])}`,
        desc: g.desc,
        subs: [
          `+${fmt(out)} aether/s${g.flux ? ` · +${fmt(fluxOut)} flux/s` : ""}${conduit}${milestone}`,
          nextLine,
          heatLine,
          starLine,
          crownLine,
        ],
        parts: heat > 0 ? { layer: "overdrive" } : {},
        afford,
        actions: `<button data-action="buy-gen" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
          <button data-action="buy-gen-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>`,
      });
    }
    return h;
  }

  /** A short "what's next" line so the tier ladder ahead is never a mystery. */
  _deeperTierNote() {
    const s = this.state;
    const ps = E.aetherPS(s);
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (s.gens[i] > 0) continue;
      const cost = E.genUnitCost(s, i);
      let eta = "harvest to reach it";
      if (ps.gt(0)) {
        const seconds = cost.div(ps).toNumber();
        eta = Number.isFinite(seconds) ? `about ${fmtTime(seconds)} of current income` : "a long climb from here";
      }
      return `<p class="hint">Next tier · <strong>${C.GENERATORS[i].name}</strong> at ${fmt(cost)} aether — ${eta}.</p>`;
    }
    return "";
  }

  _upgs(now) {
    const s = this.state;
    const power = E.upgradePower(s);
    let h = `<h2>Upgrades</h2><p class="hint">Each upgrade multiplies one generator's output by x${fmt(power)} per level. Very deep upgrade/Conduit stacks also raise that tier's future unit prices, so stacking one tier eventually yields to broad growth. Upgrade cost itself grows ${C.UPG_COST_MULT}x per level, so it always outruns the ladder.</p>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      const cost = E.upgCost(s, i);
      const afford = s.aether.gte(cost);
      const owned = s.upg[i];
      h += row({
        title: `${g.name} Upgrade`,
        count: `Lv ${fmtInt(owned)}`,
        desc: `Multiplies ${g.name} output by x${fmt(power)} per level (total x${fmt(power.pow(owned))}).`,
        afford,
        actions: `<button data-action="buy-upg" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>`,
      });
    }
    return h;
  }

  _conduits(now) {
    const s = this.state;
    let h = `<h2>Conduits</h2>
      <p class="hint">Conduits are bought with aether but their levels are <strong>permanent</strong> — they survive every reset. A level multiplies its tier; beyond a generous free-stack threshold it also raises future unit prices. Its own cost grows ${C.CONDUIT_COST_MULT}x, preventing one enhanced tier from replacing the whole ladder.</p>`;
    h += row({
      title: "Total conduit levels",
      count: fmtInt(s.conduits.reduce((a, b) => a + b, 0)),
      subs: [`Attunement multiplier x${fmt(E.attunementMods(s).aether)}`],
    });
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const c = C.CONDUITS[i];
      const cost = E.conduitUnitCost(s, i);
      const afford = s.aether.gte(cost);
      h += row({
        title: c.name,
        count: `Lv ${fmtInt(s.conduits[i])}`,
        desc: `${c.desc} Now: aether x${fmt(E.conduitAetherMult(s, i))}, flux x${fmt(E.conduitFluxMult(s, i))}.`,
        subs: [`Cost: ${fmt(cost)} aether`],
        afford,
        actions: `<button data-action="buy-conduit" data-i="${i}" ${afford ? "" : "disabled"}>Buy</button>
          <button data-action="buy-conduit-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>`,
      });
    }
    return h;
  }

  _amps(now) {
    const s = this.state;
    const cost = E.ampCost(s);
    const afford = s.aether.gte(cost.aether) && s.flux.gte(cost.flux);
    return `<h2>Amplifiers</h2>
      <p class="hint">Amplifiers spend aether and flux to double all aether production. Flux only matters because it feeds this.</p>
      ${row({
        title: "Global Amplifier",
        count: `Lv ${fmtInt(s.amp)}`,
        desc: `Doubles all aether production. Total multiplier x${fmt(D(C.AMP_POWER).pow(s.amp))}.`,
        subs: [`Cost: ${fmt(cost.aether)} aether + ${fmt(cost.flux)} flux`],
        afford,
        actions: `<button data-action="buy-amp" ${afford ? "" : "disabled"}>Buy</button>`,
      })}`;
  }

  _flux(now) {
    const s = this.state;
    const cost = E.condenseCost(s);
    const gain = E.condenseGain(s, now);
    const afford = s.flux.gte(cost);
    return `<h2>Flux</h2>
      <p class="hint">Flux is a secondary currency. It never stands alone: it buys Amplifiers, and can be condensed straight into aether.</p>
      ${row({
        title: "Stored flux",
        subs: [`${fmt(s.flux)} (+${fmt(E.fluxPS(s))}/s)`],
      })}
      ${row({
        title: "Condense Flux",
        count: `x${fmtInt(s.condenses)}`,
        desc: `Spend ${fmt(cost)} flux for ${fmt(gain)} aether (${C.CONDENSE_SECONDS}s of production). Each condense this run costs ${C.CONDENSE_COST_MULT}x more flux than the last; it resets with the run.`,
        afford,
        actions: `<button data-action="condense" ${afford ? "" : "disabled"}>Condense</button>`,
      })}`;
  }

  _res(now) {
    const s = this.state;
    let h = `<h2>Resonance</h2>
      <p class="hint">Resonators are bought with aether and wiped with the run, but the resonance they generate is <strong>permanent</strong> and is never lost to resets. Spend it on Harmony Upgrades — every one of them multiplies aether production or a currency that feeds it — or weave it into the Aetheric Lattice once Convergence reveals it.</p>
      ${row({
        title: "Stored resonance",
        count: `${fmt(s.resonance)}`,
        subs: [`+${fmt(E.resonancePS(s))}/s`],
      })}`;
    for (let i = 0; i < C.RES_COUNT; i++) {
      const r = C.RESONATORS[i];
      const cost = E.resUnitCost(s, i);
      const afford = s.aether.gte(cost);
      const out = D(r.res).mul(s.resGens[i]);
      h += row({
        title: r.name,
        count: `x${fmtInt(s.resGens[i])}`,
        desc: `Resonator. Cost scales ${C.RES_COST_MULT}x per unit, so resonance production stagnates — reset to push further.`,
        subs: [`+${fmt(out)} resonance/s`, `Cost: ${fmt(cost)} aether`],
        afford,
        actions: `<button data-action="buy-res-gen" data-i="${i}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>
          <button data-action="buy-res-gen-max" data-i="${i}" ${afford ? "" : "disabled"}>Max</button>`,
      });
    }
    h += `<h2>Harmony Upgrades</h2>
      <p class="hint">Permanent multipliers bought with resonance. Costs grow ${C.RES_UPG_COST_MULT}x per level, so they always outrun the effect — budget resonance wisely.</p>`;
    for (let i = 0; i < C.RES_UPGRADES.length; i++) {
      const u = C.RES_UPGRADES[i];
      const cost = E.resUpgCost(s, i);
      const afford = s.resonance.gte(cost);
      h += row({
        title: u.name,
        count: `Lv ${fmtInt(s.resUpg[i])}`,
        desc: `${u.desc} Total x${fmt(D(u.power).pow(s.resUpg[i]))}.`,
        subs: [`Cost: ${fmt(cost)} Resonance`],
        afford,
        actions: `<button data-action="buy-res-upg" data-i="${i}" ${afford ? "" : "disabled"}>Buy</button>`,
      });
    }
    return h;
  }

  // ---- Aetheric Lattice ----------------------------------------------------

  /**
   * The Lattice panel shows the rule it changes, not a vague "+X%": the current
   * power, what it pays at the deepest tier the player owns, and what the next
   * weave would pay at that same count.
   */
  _lattice(now) {
    const s = this.state;
    const power = E.milestonePower(s);
    const weaves = E.weavesOf(s);
    const cost = E.weaveCost(s);
    const afford = E.canWeave(s);
    const nextPower = D(power).add(C.LATTICE_POWER_STEP);
    let bestIndex = -1;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (s.gens[i] > 0) bestIndex = i;
    }
    const count = bestIndex >= 0 ? s.gens[bestIndex] : 0;
    const step = E.milestoneStep(s);
    const first = E.milestoneFirst(s);
    const steps = E.genMilestoneSteps(count, step, first);
    const nowMult = E.genMilestoneMultFor(count, power, step, first);
    const nextMult = E.genMilestoneMultFor(count, nextPower, step, first);
    const tier = bestIndex >= 0 ? C.GENERATORS[bestIndex].name : "your first tier";
    const preview = count > 0
      ? `At <strong>${tier}</strong> (${fmtInt(count)} units, ${steps} milestone${steps === 1 ? "" : "s"}) this pays x${fmt(nowMult)}; one more weave pays x${fmt(nextMult)} at the same count.`
      : `Buy generators to see what the current power is worth.`;

    return `<h2>Aetheric Lattice</h2>
      <p class="hint">The Lattice changes rules instead of stacking another multiplier: weaves raise the <strong>base</strong> every generator count milestone pays, Keystones relax the unit-price surcharge, Cadence tightens the spacing between milestones, and Anchor lowers the first threshold itself. A tier with <em>n</em> units crosses ${C.GEN_MILESTONE_FIRST}, ${C.GEN_MILESTONE_FIRST * C.GEN_MILESTONE_STEP}, ${C.GEN_MILESTONE_FIRST * C.GEN_MILESTONE_STEP ** 2}… at first, and is multiplied once per milestone, so a deeper lattice makes every unit you already own worth more.</p>
      ${row({
        title: "Milestone power",
        count: `x${fmt(power)}`,
        desc: `Base x${C.GEN_MILESTONE_POWER} + ${C.LATTICE_POWER_STEP} per weave · ${fmtInt(weaves)} woven.`,
        subs: [preview, `Unit prices still grow ${C.GEN_COST_MULT}x per unit, so the price curve always outruns the lattice.`],
        parts: { layer: "lattice" },
      })}
      ${row({
        title: "Weave the Lattice",
        count: `Lv ${fmtInt(weaves)}`,
        desc: `Raises milestone power to x${fmt(nextPower)}. Weaves are permanent and survive every reset, including Firmament.`,
        subs: [
          `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
          `Next level costs ${multLabel(C.LATTICE_AETHER_MULT)} aether and ${multLabel(C.LATTICE_RESONANCE_MULT)} Resonance.`,
        ],
        afford,
        actions: `<button data-action="buy-weave" ${afford ? "" : "disabled"}>Weave</button>`,
      })}
      ${this._keystoneRow(weaves)}
      ${this._cadenceRow()}
      ${this._anchorRow()}`;
  }

  /**
   * The second Lattice rule. Locked, it shows only its own progress toward the
   * unlock (the single next milestone); unlocked, it shows the threshold it
   * moves and the price of the next level.
   */
  _keystoneRow(weaves) {
    const s = this.state;
    if (!this._unlocked("keystones")) {
      return row({
        title: "Lattice Keystone",
        count: "Locked",
        desc: `Opens once the Lattice has been woven ${C.KEYSTONE_UNLOCK_WEAVES} times.`,
        subs: [`Progress · ${fmtInt(Math.min(weaves, C.KEYSTONE_UNLOCK_WEAVES))}/${C.KEYSTONE_UNLOCK_WEAVES} weaves`],
        locked: true,
        parts: { layer: "keystone" },
      });
    }
    const level = E.keystonesOf(s);
    const max = level >= C.KEYSTONE_MAX_LEVELS;
    const threshold = E.keystoneThreshold(s);
    const cost = E.keystoneCost(s);
    const afford = E.canKeystone(s);
    const nextThreshold = D(threshold).mul(C.KEYSTONE_THRESHOLD_MULT);
    return row({
      title: "Lattice Keystone",
      count: `Lv ${fmtInt(level)}/${C.KEYSTONE_MAX_LEVELS}`,
      desc: max
        ? `The surcharge threshold is at its ceiling of ${fmt(threshold)} stack.`
        : `Moves the deep-stack price surcharge from stack ${fmt(threshold)} to ${fmt(nextThreshold)}, so unit prices stay flat for ${multLabel(C.KEYSTONE_THRESHOLD_MULT)} more upgrade stack.`,
      subs: max
        ? ["Every keystone is set."]
        : [
            `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
            `Output and milestone power are unchanged; only the price curve moves.`,
          ],
      afford,
      actions: max ? "" : `<button data-action="buy-keystone" ${afford ? "" : "disabled"}>Set keystone</button>`,
      parts: { layer: "keystone" },
    });
  }

  /**
   * The third Lattice rule. Locked, it shows only progress toward the first
   * Keystone; unlocked, it shows the milestone threshold ladder it compresses
   * and the price of the next level.
   */
  _cadenceRow() {
    const s = this.state;
    // Keystone is the preceding locked milestone. Do not stack a second
    // locked teaser in front of it; Cadence is disclosed once Keystone opens.
    if (!this._unlocked("keystones")) return "";
    if (!this._unlocked("cadence")) {
      return row({
        title: "Lattice Cadence",
        count: "Locked",
        desc: `Opens once ${C.CADENCE_UNLOCK_KEYSTONES} Lattice Keystone is set.`,
        subs: [`Progress · ${fmtInt(Math.min(E.keystonesOf(s), C.CADENCE_UNLOCK_KEYSTONES))}/${C.CADENCE_UNLOCK_KEYSTONES} keystone`],
        locked: true,
        parts: { layer: "cadence" },
      });
    }
    const level = E.cadencesOf(s);
    const max = level >= C.CADENCE_MAX_LEVELS;
    const step = E.milestoneStep(s);
    const nextStep = max ? step : step * C.CADENCE_STEP_MULTS[level];
    const cost = E.cadenceCost(s);
    const afford = E.canCadence(s);
    const cycleReady = E.cadenceCycleReady(s);
    const cycleReq = E.cadenceCycleReq(s);
    const cycleProgress = E.cadenceCycleProgress(s);
    return row({
      title: "Lattice Cadence",
      count: `Lv ${fmtInt(level)}/${C.CADENCE_MAX_LEVELS}`,
      desc: max
        ? `The milestone threshold step is at its tightest of ×${fmt(step)}.`
        : `Compresses the count-milestone step from ×${fmt(step)} to ×${fmt(nextStep)}, so every generator reaches more milestones at the same unit count.`,
      subs: max
        ? ["Every cadence is set."]
        : [
            `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
            cycleReady
              ? "Convergence cycle ready."
              : `Next tightening requires Convergence ${fmtInt(cycleReq)} · current ${fmtInt(cycleProgress)}/${fmtInt(cycleReq)}`,
            "Output per milestone and unit prices are unchanged; only the threshold spacing moves.",
          ],
      afford,
      actions: max ? "" : `<button data-action="buy-cadence" ${afford ? "" : "disabled"}>Tighten cadence</button>`,
      parts: { layer: "cadence" },
    });
  }

  /**
   * The fourth Lattice rule. Locked, it shows only progress toward the first
   * Cadence level; unlocked, it shows the first milestone threshold it lowers
   * and the price of the next level.
   */
  _anchorRow() {
    const s = this.state;
    // Cadence is the preceding locked milestone. Do not stack a second
    // locked teaser in front of it; Anchor is disclosed once Cadence opens.
    if (!this._unlocked("cadence")) return "";
    if (!this._unlocked("anchor")) {
      return row({
        title: "Lattice Anchor",
        count: "Locked",
        desc: `Opens once ${C.ANCHOR_UNLOCK_CADENCES} Lattice Cadence level is set.`,
        subs: [`Progress · ${fmtInt(Math.min(E.cadencesOf(s), C.ANCHOR_UNLOCK_CADENCES))}/${C.ANCHOR_UNLOCK_CADENCES} cadence`],
        locked: true,
        parts: { layer: "anchor" },
      });
    }
    const level = E.anchorsOf(s);
    const max = level >= C.ANCHOR_MAX_LEVELS;
    const first = E.milestoneFirst(s);
    const nextFirst = max ? first : C.ANCHOR_FIRSTS[level + 1];
    const cost = E.anchorCost(s);
    const afford = E.canAnchor(s);
    const cycleReady = E.anchorCycleReady(s);
    const cycleReq = E.anchorCycleReq(s);
    const cycleProgress = E.anchorCycleProgress(s);
    return row({
      title: "Lattice Anchor",
      count: `Lv ${fmtInt(level)}/${C.ANCHOR_MAX_LEVELS}`,
      desc: max
        ? `The first milestone lands at its earliest of ${fmtInt(first)} units.`
        : `Lowers the first count milestone from ${fmtInt(first)} to ${fmtInt(nextFirst)} units, so the whole milestone ladder starts earlier at every tier.`,
      subs: max
        ? ["Every anchor is set."]
        : [
            `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
            cycleReady
              ? "Convergence cycle ready."
              : `Next lowering requires Convergence ${fmtInt(cycleReq)} · current ${fmtInt(cycleProgress)}/${fmtInt(cycleReq)}`,
            "Milestone power, spacing and unit prices are unchanged; only the ladder's origin moves.",
          ],
      afford,
      actions: max ? "" : `<button data-action="buy-anchor" ${afford ? "" : "disabled"}>Lower anchor</button>`,
      parts: { layer: "anchor" },
    });
  }

  // ---- Aetheric Seeds ------------------------------------------------------
  //
  // Permanent plantings on each tier. Level L grants L starting units at the
  // start of every reset, so count milestones, Tether predecessor depth,
  // Capacitor weighting and Prism eligibility rebuild immediately. The units
  // themselves are ordinary run-scoped counts — they cost 1.15^n to extend and
  // earn the same milestone power.
  //
  // Dual price is anchored to the tier's live unit cost (so Seeds never bypass
  // the deep-stack surcharge) times a geometric level factor, while payoff is
  // one linear unit. Value per price falls at every level and every stack
  // depth. Purchases only pay off on the next reset, so players choose between
  // current-run growth and post-reset breadth, and choose which tiers to plant.

  _seeds() {
    const s = this.state;
    if (!this._unlocked("seeds")) {
      return row({
        title: "Aetheric Seeds",
        count: "Locked",
        desc: `Opens at your first Convergence. Seeds are permanent plantings that sprout as starting generator units on every reset, preserving milestones and cross-tier links.`,
        locked: true,
        parts: { layer: "seeds" },
      });
    }
    let h = `<h2>Aetheric Seeds</h2>\n      <p class=\"hint\">A Seed is a permanent planting on one generator tier. Level L grants L starting units of that tier at the start of every run, so count milestones, Tether predecessor steps, Capacitor weighting and Prism eligibility rebuild immediately. The units themselves are ordinary run-scoped counts — they pay the same 1.15^n unit price and earn the same milestone power.</p>\n      <p class=\"hint\">Aether price is anchored to the tier's <strong>live unit cost</strong> (so a Seed can never bypass the deep-stack surcharge) times a geometric level factor. Resonance grows geometrically with a mild tier factor. Both prices grow geometrically while the effect adds one linear unit per level, so value per price falls at every level and every stack depth. Buying a Seed does nothing until the next reset: you choose between current-run growth and post-reset breadth, and which tiers to plant.</p>`;
    let shown = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const level = E.seedLevel(s, i);
      const cost = E.seedCost(s, i);
      const can = E.canSeed(s, i);
      const tierName = C.GENERATORS[i].name;
      if (level > 0 || can || (i < 5 && shown < 3)) {
        h += row({
          title: `Seed: ${tierName}`,
          count: level > 0 ? `Lv ${fmtInt(level)}` : "Unseeded",
          desc: level > 0
            ? `Starts every run with ${fmtInt(level)} ${tierName}. At ${fmtInt(level)} units this tier crosses ${fmtInt(E.genMilestoneSteps(level, E.milestoneStep(s), E.milestoneFirst(s)))} milestone${E.genMilestoneSteps(level, E.milestoneStep(s), E.milestoneFirst(s)) === 1 ? "" : "s"}.`
            : `Plant the first level to start every run with 1 ${tierName}.`,
          subs: level > 0
            ? [
                `Aether: ${fmt(cost.aether)} (anchored to ${fmt(E.genUnitCost(s, i))} unit price × ${fmtInt(level)} levels)`,
                `Resonance: ${fmt(cost.resonance)}`,
              ]
            : [
                `Aether: ${fmt(cost.aether)} (anchored to ${fmt(E.genUnitCost(s, i))} unit price)`,
                `Resonance: ${fmt(cost.resonance)}`,
              ],
          afford: can,
          actions: can
            ? `<button data-action="buy-seed" data-i="${i}">Plant</button>`
            : "",
          parts: { layer: "seed" },
        });
        shown++;
      }
    }
    if (shown === 0) {
      h += row({
        title: "Aetheric Seeds",
        count: "Unseeded",
        desc: "No tiers are affordable right now. Grow Aether and Resonance to plant.",
        parts: { layer: "seed" },
      });
    }
    return h;
  }

  // ---- Imprint Vault -------------------------------------------------------

  /** One visible conversion slot, with the exact threshold and reset arming. */
  _imprints() {
    const s = this.state;
    if (!this._unlocked("imprints")) {
      return `<h2>Imprint Vault</h2>${row({
        title: "Imprint Vault",
        count: "Locked",
        desc: "The first Convergence reveals a reset-synchronised Resonance conversion.",
        subs: [`Progress · ${fmtInt(Math.min(s.conv || 0, C.IMPRINTS_UNLOCK_CONVERGENCE))}/${C.IMPRINTS_UNLOCK_CONVERGENCE} Convergence`, "Each reset arms one slot; lifetime Imprints multiply all Aether."],
        locked: true,
        parts: { layer: "imprint" },
      })}`;
    }
    const level = E.imprintLevel(s);
    const req = E.imprintReq(s);
    const gain = E.imprintGain(s);
    const total = E.imprintTotal(s);
    const mult = E.imprintMult(s);
    const armed = s.imprintReady === 1;
    const afford = E.canImprint(s);
    const pct = E.imprintProgress(s) * 100;
    const gainExponent = C.IMPRINT_GAIN_EXP === 1 / 3 ? "1/3" : fmt(D(C.IMPRINT_GAIN_EXP));
    const status = afford
      ? "Slot armed · ready to imprint"
      : armed
        ? "Slot armed · gather the Resonance threshold"
        : "Reset once to arm the next slot";
    return `<h2>Imprint Vault <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">Each reset arms <strong>one</strong> Imprint slot. Spend the current threshold of banked Resonance to convert it; overshoot is not rewarded. Event ${fmtInt(level)} costs ${C.IMPRINT_REQ_RESONANCE_BASE} × ${C.IMPRINT_REQ_MULT}<sup>${fmtInt(level)}</sup> Resonance and pays the threshold ratio raised to ${gainExponent}. Lifetime Imprints are the geometric sum of prior rewards, and all Aether is multiplied by (1 + lifetime)<sup>${C.IMPRINT_MULT_EXP}</sup>.</p>
      ${row({
        title: "Next Imprint",
        count: `Lv ${fmtInt(level)}`,
        desc: `Spend ${fmt(req)} Resonance → +${fmt(gain)} Imprints.`,
        subs: [
          `Banked ${fmt(s.resonance)} Resonance · ${status}`,
          `Lifetime ${fmt(total)} Imprints · all Aether ×${fmt(mult)}`,
        ],
        afford,
        actions: `<button data-action="buy-imprint" ${afford ? "" : "disabled"}>Imprint</button>`,
        extra: `${gauge(pct)}<div class="row-sub readiness-text">${pct >= 100 ? "Threshold met" : `${pct.toFixed(1)}% of the Resonance requirement`}</div>`,
        parts: { layer: "imprint" },
      })}`;
  }

  // ---- Aetheric Tides ------------------------------------------------------

  /**
   * One row per tier that is impounding Flux or already dammed. A basin fills
   * from diverted Flux during the run; damming it spends Aether, banked Flux and
   * Resonance for a permanent tide. Unreached tiers stay hidden, with one teaser.
   */
  _tides() {
    const s = this.state;
    if (!this._unlocked("tides")) {
      return row({
        title: "Aetheric Tides",
        count: "Locked",
        desc: "Opens at your first Unbinding. Tides impound a slice of each tier's live Flux into a basin; a full basin can be dammed for a permanent Aether-and-Flux tide.",
        locked: true,
        parts: { layer: "tide" },
      });
    }
    const relayOwned = E.relayOwned(s, "tide");
    let h = `<h2>Aetheric Tides</h2>\n      <p class="hint">Each generator tier has a basin. While it fills, ${fmt(C.TIDE_FLUX_FRACTION * 100)}% of that tier's raw Flux is impounded instead of being spent, so a basin charges with run time. Fill survives Ascension, Singularity, Transcendence and Convergence, and is emptied only by Unbinding and deeper resets. A full basin can be dammed for a permanent ×(1 + ${C.TIDE_POWER} per level) to that tier's Aether and Flux, and the basin restarts empty. Each basin fills on a fixed clock, so what a tide buys is the permanent lift to that tier's output.</p>\n      <p class="hint">Damming costs Aether, banked Flux and Resonance, each grown geometrically. The Tidal Relay ${relayOwned ? "is installed: it dams one full basin per pass out of reserve." : "dams one full basin per pass out of reserve once installed."}</p>`;
    let shown = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const level = E.tideLevel(s, i);
      const charge = E.tideChargeOf(s, i);
      const cap = E.tideCapacity(s, i);
      const full = charge.gte(cap);
      const can = E.canTide(s, i);
      if (level > 0 || charge.gt(0) || (i < 5 && shown < 3)) {
        const pct = Math.min(100, Math.floor(charge.div(cap).mul(100).toNumber()));
        const cost = E.tideCost(s, i);
        h += row({
          title: `Tide: ${C.GENERATORS[i].name}`,
          count: level > 0 ? `Lv ${fmtInt(level)}` : "Unbasined",
          desc: full
            ? "Basin full. Dam it to lock in a permanent tide."
            : `Basin ${pct}% full. Impounds ${fmt(C.TIDE_FLUX_FRACTION * 100)}% of this tier's Flux until it is full.`,
          subs: [
            `Aether: ${fmt(cost.aether)}`,
            `Flux: ${fmt(E.tideBankFlux(s, i))} from the bank (basin supplies the rest of ${fmt(cost.flux)})`,
            `Resonance: ${fmt(cost.resonance)}`,
          ],
          afford: can,
          actions: can
            ? `<button data-action="buy-tide" data-i="${i}">Dam</button>`
            : "",
          parts: { layer: "tide" },
        });
        shown++;
      }
    }
    if (shown === 0) {
      h += row({
        title: "Aetheric Tides",
        count: "Dry",
        desc: "No basin holds Flux yet. Tiers fill their basins as they produce.",
        parts: { layer: "tide" },
      });
    }
    return h;
  }

  // ---- Aetheric Tethers ----------------------------------------------------

  /**
   * One row per reached link: predecessor milestones multiply the tier above.
   * Unreached tiers are never dumped into the panel — at most one teased row
   * shows where the next link will appear.
   */
  _tethers() {
    const s = this.state;
    if (!this._unlocked("tethers")) {
      return `<h2>Aetheric Tethers</h2>${row({
        title: "Aetheric Tethers",
        count: "Locked",
        desc: `Opens once ${C.TETHER_UNLOCK_ANCHORS} Lattice Anchors are set.`,
        subs: [`Progress · ${fmtInt(Math.min(E.anchorsOf(s), C.TETHER_UNLOCK_ANCHORS))}/${C.TETHER_UNLOCK_ANCHORS} anchors`],
        locked: true,
        parts: { layer: "tether" },
      })}`;
    }
    const step = E.milestoneStep(s);
    const first = E.milestoneFirst(s);
    const power = E.milestonePower(s);
    let strongest = D(1);
    let teased = false;
    let rows = "";
    for (let i = 1; i < C.GEN_COUNT; i++) {
      const prev = C.GENERATORS[i - 1];
      const target = C.GENERATORS[i];
      if (!E.tetherEligible(s, i)) {
        if (!teased) {
          teased = true;
          const tiers = Number(s.gens[i - 1] > 0) + Number(s.gens[i] > 0);
          rows += row({
            title: `Next link · ${prev.name} → ${target.name}`,
            count: "Locked",
            desc: tiers < 2
              ? `Reach both ${prev.name} and ${target.name} to open this link.`
              : `Reach a ${prev.name} count milestone to feed this link.`,
            subs: tiers < 2
              ? [`Progress · ${fmtInt(tiers)}/2 tiers reached`]
              : [`Progress · ${fmtInt(Math.min(E.tetherSteps(s, i), 1))}/1 predecessor milestone`],
            locked: true,
            parts: { layer: "tether" },
          });
        }
        // Later links are considered independently: an eligible link is
        // reached content and remains visible, while every locked link after
        // the first tease stays hidden.
        continue;
      }
      const level = E.tetherLevel(s, i);
      const max = level >= C.TETHER_MAX_LEVELS;
      const steps = E.tetherSteps(s, i);
      const mult = E.tetherMult(s, i);
      if (mult.gt(strongest)) strongest = mult;
      const cost = E.tetherCost(s, i);
      const afford = E.canTether(s, i);
      const nextMult = max
        ? mult
        : D(1).add(D(steps).mul(D(C.TETHER_POWER).mul(level + 1)));
      rows += row({
        title: `${prev.name} → ${target.name}`,
        count: `Lv ${fmtInt(level)}/${C.TETHER_MAX_LEVELS}`,
        desc: max
          ? `Fully linked: ${fmtInt(steps)} predecessor milestones give ${target.name} a total ×${fmt(mult)} multiplier.`
          : `Each level adds ${C.TETHER_POWER} × ${fmtInt(steps)} predecessor milestones to ${target.name}'s multiplier.`,
        subs: max
          ? [`${fmtInt(steps)} predecessor milestones · total ×${fmt(mult)}`, "This link is at its ceiling."]
          : [
              `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
              `${fmtInt(steps)} predecessor milestones · ×${fmt(mult)} now → ×${fmt(nextMult)} next`,
            ],
        afford,
        actions: max ? "" : `<button data-action="buy-tether" data-i="${i}" ${afford ? "" : "disabled"}>Link tier</button>`,
        parts: { layer: "tether" },
      });
    }
    return `<h2>Aetheric Tethers</h2>
      <p class="hint">Tethers link adjacent generator tiers: at level L, n bounded milestones reached by a <strong>predecessor</strong> give the tier above a ×(1 + ${C.TETHER_POWER} × L × n) Aether multiplier, up to ${C.TETHER_MAX_LEVELS} levels per link. They inherit the Lattice's milestone power (×${fmt(power)}), spacing (×${fmt(step)}) and first threshold (${fmtInt(first)} units), so breadth across the whole ladder compounds. For link i, Aether costs 1e6 × 1e3<sup>n</sup> × 2<sup>i−1</sup> × 100<sup>L</sup> and Resonance costs 1e4 × 1e4<sup>n</sup> × 2<sup>i−1</sup> × 100<sup>L</sup>. Both prices use the same bounded benefit driver, never the target's live stack.</p>
      ${row({
        title: "Installed links",
        count: `${fmtInt(E.tetherCount(s))}/${fmtInt(C.GEN_COUNT - 1)}`,
        subs: [`${fmtInt(E.tetherTotal(s))}/${fmtInt((C.GEN_COUNT - 1) * C.TETHER_MAX_LEVELS)} levels set · strongest link ×${fmt(strongest)}`],
        parts: { layer: "tether" },
      })}${rows}`;
  }

  // ---- Aetheric Capacitance ------------------------------------------------

  _capacitance() {
    const s = this.state;
    const unlocked = E.capacitanceUnlocked(s);
    if (!unlocked) {
      const need = `weave ${C.CAPACITANCE_UNLOCK_WEAVES} Lattice rules`;
      return `<h2>Aetheric Capacitance</h2><p class="hint">Couple Flux to Aether on every tier. Need ${need}. You have ${fmtInt(s.weaves)}.</p>`;
    }
    let h = `<h2>Aetheric Capacitance <span class="count">${fmtInt(E.capacitorLevels(s))} levels</span></h2>
      <p class="hint">Capacitors let Flux become Aether. Each level on a tier multiplies that tier's Aether output by <strong>1 + ${C.CAP_POWER}×level×(1 + milestone steps)</strong>. Costs grow 1e12× in Aether and 1e6× in Flux per level, while the effect grows linearly — so the value per price falls at every level and every weave depth.</p>`;
    let totalLevels = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const level = s.capacitors[i] || 0;
      totalLevels += level;
      const mult = E.capacitorMult(s, i);
      const cost = E.capacitorCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.flux.gte(cost.flux);
      h += row({
        title: C.GENERATORS[i].name,
        count: `Lv ${fmtInt(level)}`,
        desc: `Tier output ×${fmt(mult)}. Milestones now also lift Flux.`,
        subs: [`Cost: ${fmt(cost.aether)} aether + ${fmt(cost.flux)} flux`],
        afford,
        actions: `<button data-action="buy-capacitor" data-i="${i}" ${afford ? "" : "disabled"}>Charge</button>`,
      });
    }
    return h;
  }

  // ---- Aetheric Harmonics --------------------------------------------------

  _harmonics() {
    const s = this.state;
    const unlocked = E.harmonicsUnlocked(s);
    if (!unlocked) {
      const need = `charge ${C.HARMONICS_UNLOCK_CAPACITORS} Capacitor`;
      return `<h2>Aetheric Harmonics</h2><p class="hint">Every Capacitor level feeds one shared field that multiplies all Aether. Need ${need}. You have ${fmtInt(E.capacitorLevels(s))}.</p>`;
    }
    const order = E.harmonicOrder(s);
    const levels = E.harmonicLevels(s);
    let h = `<h2>Aetheric Harmonics <span class="count">×${fmt(E.harmonicMult(s))}</span></h2>
      <p class="hint">Every Capacitor level weighted by (1 + milestone steps) raises the <strong>Harmonic Order</strong> (${fmt(order)}). Each Resonance Harmonic level multiplies all Aether by <strong>1 + ${C.HARMONIC_POWER} × Order × Harmonic levels</strong> (currently ${fmt(levels)} levels). Costs grow 1e15× in Aether and 1e5× in Resonance per level while the field grows linearly — value per price falls at every level and every Order depth.</p>`;
    for (let i = 0; i < C.HARMONICS.length; i++) {
      const track = C.HARMONICS[i];
      const level = s.harmonics[i] || 0;
      const cost = E.harmonicCost(s, i);
      const afford = s.aether.gte(cost.aether) && s.resonance.gte(cost.resonance);
      h += row({
        title: track.name,
        count: `Lv ${fmtInt(level)}`,
        desc: track.desc,
        subs: [`Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} resonance`],
        afford,
        actions: `<button data-action="buy-harmonic" data-i="${i}" ${afford ? "" : "disabled"}>Tune</button>`,
      });
    }
    return h;
  }

  // ---- Aetheric Convection -------------------------------------------------

  /**
   * One row per tier that is actually running. Convection pays the *stack* a
   * tier already carries, so every row shows that depth beside the multiplier it
   * buys — the quantity being paid for, not a vague percentage. Tiers the run
   * has not reached stay dormant: at most one is teased, and only the next one.
   */
  _convection() {
    const s = this.state;
    if (!this._unlocked("convection")) {
      return `<h2>Aetheric Convection</h2>${row({
        title: "Aetheric Convection",
        count: "Locked",
        desc: "Opens the first time you Realize. It pays the Upgrade and Conduit stack depth a tier already carries.",
        subs: ["Climb to it: reach Realization in the reset ladder."],
        locked: true,
        parts: { layer: "convection" },
      })}`;
    }
    const total = E.convectionLevels(s);
    let h = `<h2>Aetheric Convection <span class="count">${fmtInt(total)} levels</span></h2>
      <p class="hint">Convection pays for <strong>depth</strong>. Each level multiplies a tier by <strong>1 + ${C.CONVECTION_POWER} × level × stack depth</strong>, where depth is log<sub>10</sub>(1 + that tier's Upgrade and Conduit stack) — the same stack whose surcharge prices its next unit. Stacking a tier deep therefore buys both a steeper price <em>and</em> a bigger Convection payoff. Both prices grow ${multLabel(C.CONVECTION_AETHER_MULT)} per level and the effect is only linear, so each level is worth less than the one before it.</p>
      ${row({
        title: "Installed Convection",
        count: `${fmtInt(total)} levels`,
        subs: [`Strongest tier ×${fmt(E.convectionBestMult(s))}`, "Permanent: levels survive every reset, including Firmament and Loom."],
        parts: { layer: "convection" },
      })}`;
    let teased = false;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const g = C.GENERATORS[i];
      if (!s.gens[i]) {
        if (!teased) {
          teased = true;
          h += row({
            title: `Next tier · ${g.name}`,
            count: "Dormant",
            desc: `Buy a ${g.name} during a run to open its Convection track.`,
            locked: true,
            parts: { layer: "convection" },
          });
        }
        continue;
      }
      const level = E.convectionLevel(s, i);
      const depth = E.convectionDepth(s, i);
      const mult = E.convectionMult(s, i);
      const cost = E.convectionCost(s, i);
      const afford = E.canConvection(s, i);
      const capped = level >= C.CONVECTION_MAX_LEVELS;
      const nextMult = capped ? mult : D(1).add(D(C.CONVECTION_POWER * (level + 1) * depth));
      h += row({
        title: g.name,
        count: `Lv ${fmtInt(level)}`,
        desc: `Stack depth ${fmt(depth)} → aether ×${fmt(mult)}${capped ? "." : `, next level ×${fmt(nextMult)}.`}`,
        subs: [
          `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
          `${fmtInt(s.gens[i])} units · ${fmtInt(s.conduits[i])} conduit levels · ${fmtInt(s.upg[i])} upgrades`,
        ],
        afford,
        actions: capped ? "" : `<button data-action="buy-convection" data-i="${i}"${afford ? "" : " disabled"}>Stoke</button>`,
        parts: { layer: "convection" },
      });
    }
    return h;
  }

  // ---- Aetheric Prisms ----------------------------------------------------

  /**
   * One active route, with permanent levels on every installed link. Never
   * installed links collapse into a teaser, but an installed or selected route
   * stays visible after a reset and is marked dormant until its tiers return.
   */
  _prisms() {
    const s = this.state;
    if (!this._unlocked("prisms")) {
      return `<h2>Aetheric Prisms</h2>${row({
        title: "Aetheric Prisms",
        count: "Locked",
        desc: "Realize once to route one source tier's Flux into the next tier as Aether.",
        subs: ["Only one route is active at a time; levels persist through resets."],
        locked: true,
        parts: { layer: "prism" },
      })}`;
    }
    const active = E.prismRoute(s);
    const activeLevel = E.prismLevel(s, active);
    const activeDormant = !E.prismEligible(s, active);
    let h = `<h2>Aetheric Prisms <span class="count">${fmtInt(E.prismTotal(s))} levels</span></h2>
      <p class="hint">Only the selected route produces. It diverts ${C.PRISM_FLUX_FRACTION * 100}% of the source tier's raw Flux and converts it at the target's base Aether/Flux ratio, raised linearly by its level. Routing reduces Flux available to Amplifiers and Condense; every level costs geometric Aether and Novae, so deeper routes stagnate honestly. Active route: <strong>${C.GENERATORS[active - 1].name} → ${C.GENERATORS[active].name}</strong> (Lv ${fmtInt(activeLevel)}${activeDormant ? " · dormant" : ""}).</p>`;
    let teased = false;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      const source = C.GENERATORS[i - 1];
      const target = C.GENERATORS[i];
      const eligible = E.prismEligible(s, i);
      const level = E.prismLevel(s, i);
      const isActive = i === active;
      if (!eligible && level === 0 && !isActive) {
        if (!teased) {
          teased = true;
          const tiers = Number(s.gens[i - 1] > 0) + Number(s.gens[i] > 0);
          h += row({
            title: `Next route · ${source.name} → ${target.name}`,
            count: "Dormant",
            desc: `Reach both ${source.name} and ${target.name} to open this route.`,
            subs: [`Progress · ${fmtInt(tiers)}/2 tiers reached`],
            locked: true,
            parts: { layer: "prism" },
          });
        }
        continue;
      }

      const dormant = !eligible;
      const cost = E.prismCost(s, i);
      const rate = E.prismConversionRate(s, i);
      const producing = !dormant && isActive && level > 0;
      const previewDiverted = dormant
        ? D(0)
        : E.genFluxOutput(s, i - 1).mul(D(C.PRISM_FLUX_FRACTION));
      const actualDiverted = producing ? E.prismDivertedFlux(s) : D(0);
      const actualConverted = producing ? E.prismRawAetherPS(s) : D(0);
      const afford = !dormant && E.canPrism(s, i);
      let flow;
      let description;
      let actions;
      if (dormant) {
        flow = "Current output: 0 Aether/s; rebuild both adjacent tiers";
        description = level > 0
          ? `Dormant: the permanent Lv ${fmtInt(level)} is preserved. Rebuild ${source.name} and ${target.name} to reactivate it.`
          : `The selected route is dormant. Rebuild ${source.name} and ${target.name} before charging it.`;
        actions = "<button disabled>Rebuild both tiers</button>";
      } else {
        flow = producing
          ? `${fmt(actualDiverted)} raw Flux/s → ${fmt(actualConverted)} raw Aether/s`
          : level > 0
            ? `If routed: ${fmt(previewDiverted)} raw Flux/s → ${fmt(previewDiverted.mul(rate))} raw Aether/s`
            : "Current output: 0 Aether/s; Charge to activate this route";
        description = producing
          ? `Active route: ${fmt(actualDiverted)} raw Flux/s becomes ${fmt(actualConverted)} raw Aether/s at ×${fmt(rate)} exchange.`
          : isActive
            ? "This route is selected but uncharged, so it produces nothing until Charge."
            : level > 0
              ? "This charged route is inactive. Select it to make its conversion the only active Prism stream."
              : "Charge to install the first level; routing alone does not produce Aether.";
        const routeButton = isActive
          ? ""
          : `<button data-action="route-prism" data-i="${i}">Route</button>`;
        actions = `${routeButton}<button data-action="buy-prism" data-i="${i}" ${afford ? "" : "disabled"}>Charge</button>`;
      }
      h += row({
        title: `${source.name} → ${target.name}`,
        count: `Lv ${fmtInt(level)}${isActive ? " · ACTIVE" : ""}${dormant ? " · DORMANT" : ""}`,
        desc: description,
        subs: [
          `Cost: ${fmt(cost.aether)} aether + ${fmt(cost.novae)} Novae`,
          flow,
        ],
        afford,
        actions,
        locked: dormant,
        parts: { layer: "prism" },
      });
    }
    return h;
  }

  // ---- Growing Breach -----------------------------------------------------

  /**
   * One row per cross-tier conduit. All conduits share one global Resonance
   * price and one global Aether multiplier, so the panel shows the shared field
   * above a compact, balanced ladder of the 29 links. Only the next dormant
   * link is teased, matching every other progressive layer.
   */
  _breach() {
    const s = this.state;
    if (!this._unlocked("breach")) {
      return `<h2>Growing Breach</h2>${row({
        title: "Growing Breach",
        count: "Locked",
        desc: "Two Lattice Anchors open the cross-tier Breach conduits. Each level turns banked Essence, Aether and Resonance into a permanent global Aether field.",
        subs: ["Climb to it: set two Lattice Anchors."],
        locked: true,
        parts: { layer: "breach" },
      })}`;
    }
    const total = E.breachLevels(s);
    const cost = E.breachCost(s);
    const decay = 1 - Math.pow(C.BREACH_ESSENCE_DECAY, total);
    const afford = E.breachUnlocked(s) && s.aether.gte(cost.aether) &&
      s.resonance.gte(cost.resonance);
    let h = `<h2>Growing Breach <span class="count">${fmtInt(total)} conduits</span></h2>
      <p class="hint">Each Breach level multiplies <strong>all Aether</strong> by <strong>1 + ${C.BREACH_POWER} × levels × Resonance price</strong>. The Resonance price grows ${multLabel(C.BREACH_RESONANCE_MULT)} per level; the Aether price carries a lifetime-Essence exponent that rises toward 1 (now ${fmt(decay)}), so deep fields are throttled by everything Essence has ever earned. Both currencies are charged atomically and every level is worth less than the last.</p>
      ${row({
        title: "Installed Breach field",
        count: `×${fmt(E.breachMult(s))}`,
        desc: `Next level: ${fmt(cost.aether)} aether + ${fmt(cost.resonance)} Resonance`,
        subs: [
          `Banked Essence ${fmt(s.essence)} · lifetime ${fmt(Decimal.max(s.essenceTotal, s.essence))} → exponent ${fmt(decay)}`,
          "Permanent: conduits survive every reset, including Firmament and Loom.",
        ],
        afford,
        actions: `<button data-action="buy-breach"${afford ? "" : " disabled"}>Charge</button>`,
        parts: { layer: "breach" },
      })}`;
    let teased = false;
    for (let i = 0; i < C.BREACH_COUNT; i++) {
      const level = E.breachLevel(s, i);
      const lower = C.GENERATORS[i].name;
      const upper = C.GENERATORS[i + 1].name;
      if (level === 0 && !teased) {
        teased = true;
        h += row({
          title: `Next conduit · ${lower} → ${upper}`,
          count: "Dormant",
          desc: `Charge one Breach level to open the ${lower} to ${upper} conduit.`,
          locked: true,
          parts: { layer: "breach" },
        });
      } else if (level > 0) {
        h += row({
          title: `${lower} → ${upper}`,
          count: `Lv ${fmtInt(level)}`,
          subs: [`Contributes ${fmtInt(level)} of ${fmtInt(total)} conduit levels to the shared field.`],
          parts: { layer: "breach" },
        });
      }
    }
    return h;
  }

  // ---- generic permanent shop ---------------------------------------------

  // ---- Aetheric Vigil ------------------------------------------------------

  /**
   * One dark watch, one gauge and one Thunder ceiling. Nothing is hidden: the
   * panel states the Aether multiplier being paid right now, the Thunder being
   * gathered and the permanent Nightfall ceiling that `umbral` has raised.
   */
  _vigil() {
    const s = this.state;
    if (!this._unlocked("vigil")) {
      return `<h2>Aetheric Vigil</h2>${row({
        title: "Aetheric Vigil",
        count: "Locked",
        desc: "Your first Realization reveals the dark watch. Keep it lit and Aether dims, but Apotheosis and every rung above it pays louder.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.realize || 0, C.VIGIL_UNLOCK_REALIZE))}/${C.VIGIL_UNLOCK_REALIZE} Realization`,
          "The light-bearing rungs — Apotheosis, Zenith, Eternity and above — pay the Thunder; Unbinding, Realization and Confluence keep the watch burning untouched.",
        ],
        locked: true,
        parts: { layer: "vigil" },
      })}`;
    }
    const lit = E.vigilLit(s);
    const watch = E.watchOf(s);
    const frac = E.vigilWatchFrac(s);
    const pct = frac * 100;
    const thunder = E.vigilThunder(s);
    const ceiling = E.vigilThunderMax(s);
    const tier = E.vigilTier(s);
    const dimNow = 1 - C.VIGIL_DIM_MAX * frac;
    const nextTier = C.VIGIL_TIER_SECONDS * (Math.pow(2, tier + 1) - 1);
    const umbral = Math.max(0, Math.floor(Number(s.umbral) || 0));
    const epithet = ["Nightfall", "Duskfall", "Starless", "Voidwatch", "Eclipse", "Abyssal"][
      Math.min(5, Math.max(0, tier))
    ];
    const status = lit
      ? frac >= 1
        ? "Watch kept at the cap · Thunder ready to spend"
        : "Watch kept · gather more darkness"
      : watch > 0
        ? "Vigil broken · the watch is fading"
        : "Vigil bright · no Thunder gathered";
    return `<h2>Aetheric Vigil <span class="count">×${fmt(thunder)}</span></h2>
      <p class="hint">A light-bearing reset pays more when the run has been <strong>dark</strong>. Each second the vigil burns adds one second of watch, up to ${fmtInt(C.VIGIL_WATCH_CAP)}s, and the watch becomes the Thunder multiplier on <strong>Apotheosis and every rung above it</strong> — the resets that mint the deep currencies. The price is paid in the primary currency while it is earned: Aether production falls to ×${dimNow.toFixed(2)} right now, ×${(1 - C.VIGIL_DIM_MAX).toFixed(2)} at the cap.</p>
      <p class="hint">Taking one of those resets spends the whole watch: the Thunder applies to that payout and the kept seconds bank into your permanent <strong>${epithet}</strong> record. Breaking the vigil does not refund it — the watch fades at ${C.VIGIL_FADE_PER_SECOND}s per second, so the dark window has to be timed, not parked.</p>
      ${row({
        title: "Dark watch",
        count: `Thunder ×${fmt(thunder)}`,
        desc: `Aether ×${dimNow.toFixed(2)} · deep rewards ×${fmt(thunder)} · ceiling ×${fmt(ceiling)}`,
        subs: [
          `Watch ${fmtInt(Math.floor(watch))}s / ${fmtInt(C.VIGIL_WATCH_CAP)}s · ${status}`,
          `Ceiling: base ×${C.VIGIL_THUNDER_BASE} + ${tier} Nightfall tier${tier === 1 ? "" : "s"} = ×${fmt(ceiling)}`,
        ],
        afford: lit,
        extra: `${gauge(pct)}<div class="row-sub readiness-text">${pct >= 100 ? "Watch at the cap" : `${pct.toFixed(1)}% of the watch cap`}</div>`,
        actions: lit
          ? `<button data-action="break-vigil">Break vigil</button>`
          : `<button data-action="light-vigil">Keep vigil</button>`,
        parts: { layer: "vigil", lit: lit ? 1 : 0 },
      })}
      ${row({
        title: `${epithet} record`,
        count: `Tier ${fmtInt(tier)}`,
        desc: `Permanent ${fmtInt(umbral)}s of kept watch. Each Nightfall tier adds +${C.VIGIL_THUNDER_PER_TIER} to the Thunder ceiling forever.`,
        subs: [
          `Next tier at ${fmtInt(nextTier)}s kept · ceiling becomes ×${fmt(D(C.VIGIL_THUNDER_BASE).add((tier + 1) * C.VIGIL_THUNDER_PER_TIER))}`,
          "Claimed by Apotheosis and deeper only — Unbinding, Realization and Confluence neither pay nor spend the watch.",
        ],
        parts: { layer: "vigil" },
      })}`;
  }

  /**
   * Aetheric Constellation: the breadth-pattern layer. The star rail is the
   * whole readout — one chip per generator tier, bright inside the band and dim
   * outside it — so the pattern, its price and the single purchase that would
   * light the next star are all visible without reading a table.
   */
  _constellation() {
    const s = this.state;
    if (!this._unlocked("constellation")) {
      return `<h2>Aetheric Constellation</h2>${row({
        title: "Aetheric Constellation",
        count: "Locked",
        desc: "Your first Confluence reveals the firmament. Every tier whose count stays inside one band of the brightest running tier is a star, and lit stars multiply all Aether.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.confluence || 0, C.CONSTELLATION_UNLOCK_CONFLUENCE))}/${C.CONSTELLATION_UNLOCK_CONFLUENCE} Confluence`,
          "Nothing about the pattern is stored: the stars are derived from the unit counts you hold right now, so a reset darkens the sky and every run rebuilds it.",
        ],
        locked: true,
        parts: { layer: "constellation" },
      })}`;
    }
    const band = E.constellationBand(s);
    const stars = E.constellationStars(s);
    const weight = E.starWeight(s);
    const mult = E.constellationMult(s);
    const names = ["Empty firmament", "First light", "Wanderers", "Trine", "Corona", "Crown of stars", "Whole firmament"];
    const epithet = names[Math.min(names.length - 1, Math.floor(stars / 5))];
    let brightest = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) brightest = Math.max(brightest, Number(s.gens[i]) || 0);
    let rail = "";
    let nextTier = -1;
    let nextNeed = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const count = Number(s.gens[i]) || 0;
      const need = E.constellationUnitsNeeded(s, i);
      const lit = count > 0 && need === 0;
      const tierName = C.GENERATORS[i].name || `Tier ${i + 1}`;
      rail += `<span class="star ${lit ? "is-lit" : count > 0 ? "is-dim" : "is-dark"}" role="listitem" title="${tierName} · ${fmtInt(count)} units · ${
        lit ? "in constellation" : count > 0 ? `${fmtInt(need)} units into the band` : "unlit tier"
      }"><i></i><b>${i + 1}</b></span>`;
      if (need > 0 && (nextTier < 0 || need < nextNeed)) {
        nextTier = i;
        nextNeed = need;
      }
    }
    let nextRow = "";
    if (nextTier >= 0) {
      const count = Number(s.gens[nextTier]) || 0;
      const cost = E.genUnitCost(s, nextTier);
      const afford = s.aether.gte(cost);
      const after = E.starWeight(s, nextTier, count + nextNeed);
      const multAfter = E.synthesisVoiceTerm(s, 0, after).toNumber();
      nextRow = row({
        title: `Dim star · ${C.GENERATORS[nextTier].name || `Tier ${nextTier + 1}`}`,
        count: `${fmtInt(nextNeed)} units`,
        desc: `${fmtInt(count)} bind${count === 1 ? "s" : ""} now; ${fmtInt(nextNeed)} more put this tier inside the ×${fmtInt(band)} band. All Aether ×${fmt(mult)} → ×${fmt(multAfter)}.`,
        subs: [
          `Next unit ${fmt(cost)} Aether · band bar is the brightest tier at ${fmtInt(brightest)} units`,
          "Raising the brightest tier lifts the bar for the whole sky, so a head rush can dim stars the tail already earned.",
        ],
        afford,
        actions: `<button data-action="buy-gen" data-i="${nextTier}"${afford ? "" : " disabled"}>Buy unit</button>`,
        parts: { layer: "constellation", star: nextTier, dim: 1 },
      });
    }
    return `<h2>Aetheric Constellation <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">The firmament is a <strong>pattern</strong>, not a ladder. A tier is a star while its unit count stays inside <strong>×${fmtInt(band)}</strong> of the brightest running tier. Every lit star adds its tier index plus one, times one plus its own Upgrade/Conduit stack depth, to the star weight — and and the Breadth voice of Synthesis turns log10(1 + weight) into a chord factor on all Aether (×${fmt(mult)}).</p>
      <p class="hint">Two moves pull against each other: lifting the dim tail spends the bank the head wanted, and pouring units into the brightest tier raises the band bar and dims everything behind it. Stars are derived from live counts, so any reset darkens the sky — Aetheric Seeds come back already inside the band, and Convection deepens a star without touching its count.</p>
      ${row({
        title: `${epithet} · star weight`,
        count: `Aether ×${fmt(mult)}`,
        desc: `Band ×${fmtInt(band)} units · star weight ${fmt(weight)} · ${fmtInt(stars)}/${C.GEN_COUNT} stars lit`,
        subs: [
          `Brightest running tier holds ${fmtInt(brightest)} units, so a star needs at least ${fmtInt(Math.max(1, Math.ceil(brightest / band)))} units.`,
          "A star pays for membership and stack depth once; its unit price keeps climbing, so value per price falls at every tier.",
        ],
        afford: stars > 0,
        extra: `<div class="star-rail" role="list" aria-label="Firmament stars">${rail}</div>`,
        parts: { layer: "constellation", stars, full: stars === C.GEN_COUNT ? 1 : 0 },
      })}
      ${nextRow}`;
  }

  _meridian() {
    const s = this.state;
    if (!this._unlocked("meridian")) {
      return `<h2>Aetheric Meridian</h2>${row({
        title: "Aetheric Meridian",
        count: "Locked",
        desc: "Your first Apotheosis reveals the meridian. The brightest running tier is crowned, and its stack depth spills into all Aether.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.apotheosis || 0, C.MERIDIAN_UNLOCK_APOTHEOSIS))}/${C.MERIDIAN_UNLOCK_APOTHEOSIS} Apotheosis`,
          "Nothing about the crown is stored: the crowned tier is derived from the unit counts you hold right now, so a reset uncrowns the peak and every run crowns it again.",
        ],
        locked: true,
        parts: { layer: "meridian" },
      })}`;
    }
    const tier = E.meridianTier(s);
    const depth = E.meridianDepth(s);
    const mult = E.meridianMult(s);
    const levels = E.meridianLevels(s);
    const tierName = tier >= 0 ? (C.GENERATORS[tier].name || `Tier ${tier + 1}`) : null;
    // The next crown move: the deepest-stacked tier that is not yet crowned,
    // and what it would take to crown it. This is the Meridian's one routing
    // decision, priced the same way the engine prices it.
    let nextTier = -1;
    let nextNeed = 0;
    let nextDepth = 0;
    let brightest = 0;
    for (let i = 0; i < C.GEN_COUNT; i++) brightest = Math.max(brightest, Number(s.gens[i]) || 0);
    if (tier >= 0) {
      for (let i = 0; i < C.GEN_COUNT; i++) {
        if (i === tier) continue;
        const d = 1 + E.convectionDepth(s, i);
        if (d <= depth) continue;
        const need = Math.max(1, brightest - (Number(s.gens[i]) || 0) + 1);
        if (nextTier < 0 || d > nextDepth) {
          nextTier = i;
          nextNeed = need;
          nextDepth = d;
        }
      }
    }
    let nextRow = "";
    if (nextTier >= 0) {
      const count = Number(s.gens[nextTier]) || 0;
      const cost = E.genBulkCost(s, nextTier, nextNeed);
      const afford = s.aether.gte(cost);
      const multAfter = E.synthesisVoiceTerm(s, 1, null, nextDepth).toNumber();
      nextRow = row({
        title: `Deeper peak · ${C.GENERATORS[nextTier].name || `Tier ${nextTier + 1}`}`,
        count: `${fmtInt(nextNeed)} units`,
        desc: `${fmtInt(count)} bind${count === 1 ? "s" : ""} now; ${fmtInt(nextNeed)} more take the crown. All Aether ×${fmt(mult)} → ×${fmt(multAfter)}.`,
        subs: [
          `Next block ${fmt(cost)} Aether · crown depth ${fmt(depth)} → ${fmt(nextDepth)}`,
          "Crowning a deeper tier raises the band bar for the whole sky, so a peak rush can dim stars the tail already earned.",
        ],
        afford,
        actions: `<button data-action="buy-gen" data-i="${nextTier}"${afford ? "" : " disabled"}>Buy unit</button>`,
        parts: { layer: "meridian", crown: nextTier, dim: 1 },
      });
    }
    return `<h2>Aetheric Meridian <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">The meridian is a <strong>peak</strong>, not a pattern. The brightest running tier is crowned, and its stack depth — one plus its own Upgrade/Conduit depth — spills into all Aether, and the Crown voice of Synthesis turns log10(1 + depth) into a chord factor on all Aether (×${fmt(mult)}).</p>
      <p class="hint">Two moves pull against each other: crowning a deeper tier pours units into the head and raises the band bar for the whole sky, while spreading units to keep the stars lit leaves the crown on a shallow peak. The crown is derived from live counts, so any reset uncrowns the peak — and Convection deepens the crown without touching its count.</p>
      ${row({
        title: tierName ? `♛ ${tierName} · crowned peak` : "Uncrowned peak",
        count: `Aether ×${fmt(mult)}`,
        desc: tierName
          ? `Crown depth ${fmt(depth)} · Crown voice level ${fmtInt(levels)} · brightest tier holds ${fmtInt(brightest)} units`
          : "No tier is running, so no peak is crowned. Buy a unit to crown the first peak.",
        subs: [
          "The crown pays for stack depth once; its unit price keeps climbing, so value per price falls as the ladder deepens.",
          "One more unit of the crowned tier is neutral: the crown only moves when a unit takes the peak from it.",
        ],
        afford: tier >= 0,
        parts: { layer: "meridian", crown: tier >= 0 ? tier : -1, crowned: tier >= 0 ? 1 : 0 },
      })}
      ${nextRow}`;
  }

  _reservoir() {
    const s = this.state;
    if (!this._unlocked("reservoir")) {
      return `<h2>Aetheric Reservoir</h2>${row({
        title: "Aetheric Reservoir",
        count: "Locked",
        desc: "Your first Transcendence reveals the reservoir. Banked Flux is impounded depth, and its log-depth spills into all Aether.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.trans || 0, C.RESERVOIR_UNLOCK_TRANSCEND))}/${C.RESERVOIR_UNLOCK_TRANSCEND} Transcendence`,
          "Nothing about the impoundment is stored: depth is derived from the Flux you hold right now, so a reset that spends Flux shallows the reservoir and the next run refills it.",
        ],
        locked: true,
        parts: { layer: "reservoir" },
      })}`;
    }
    const depth = E.reservoirDepth(s);
    const mult = E.reservoirMult(s);
    const levels = E.reservoirLevels(s);
    return `<h2>Aetheric Reservoir <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">The reservoir is a <strong>stockpile</strong>, not a river. Banked Flux is impounded depth — <strong>log10(1 + banked Flux)</strong> — and the Depth voice of Synthesis turns log10(1 + depth) into a chord factor on all Aether (×${fmt(mult)}).</p>
      <p class="hint">Holding deepens the reservoir; spending Flux (Amplifiers, Capacitors, Tide dams, Condense) shallows it. The reservoir never multiplies Flux itself, so it rewards the shape of the stockpile once — it cannot bootstrap its own input.</p>
      ${row({
        title: depth > 0 ? `≈ ${fmt(s.flux)} Flux impounded` : "Empty reservoir",
        count: `Aether ×${fmt(mult)}`,
        desc: depth > 0
          ? `Depth ${fmt(depth)} · Depth voice level ${fmtInt(levels)} · Flux bank ${fmt(s.flux)}`
          : "No Flux is banked, so no depth is impounded. Let Flux accumulate to fill the reservoir.",
        subs: [
          "Depth is a logarithm: every ×10 of banked Flux adds one depth, so value per price falls as the stockpile deepens.",
          "Spending Flux is not punished twice: the purchase pays for itself, and the reservoir only gives back the spill the shallower bank no longer holds.",
        ],
        afford: depth > 0,
        parts: { layer: "reservoir", depth: depth > 0 ? 1 : 0, level: levels },
      })}`;
  }

  _synthesis() {
    const s = this.state;
    if (!this._unlocked("synthesis")) {
      return `<h2>Aetheric Synthesis</h2>${row({
        title: "Aetheric Synthesis",
        count: "Locked",
        desc: "Your first Transcendence reveals the four-voice chord. Breadth, Crown, Depth and Watch each add a factor to one shared multiplier.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.trans || 0, C.SYNTHESIS_UNLOCK_TRANSCEND))}/${C.SYNTHESIS_UNLOCK_TRANSCEND} Transcendence`,
          "Charging any voice raises the price of every voice, so each charge is a routing choice between breadth, peak, stockpile and watch.",
        ],
        locked: true,
        parts: { layer: "synthesis" },
      })}`;
    }
    const mult = E.synthesisMult(s);
    const charges = E.synthesisCharges(s);
    const cost = E.synthesisCost(s);
    const anchor = E.synthesisAnchor(s);
    const names = ["Breadth", "Crown", "Depth", "Watch"];
    const sources = [
      "stars lit × stack depth",
      "crowned peak × stack depth",
      "impounded Flux depth",
      "kept dark-watch record",
    ];
    const pct = charges / C.SYNTHESIS_MAX_CHARGES * 100;
    let voices = "";
    let live = 0;
    for (let v = 0; v < C.SYNTHESIS_VOICE_COUNT; v++) {
      const unlocked = E.synthesisVoiceUnlocked(s, v);
      const level = E.synthesisLevel(s, v);
      const intensity = E.synthesisIntensity(s, v);
      const term = E.synthesisVoiceTerm(s, v);
      if (unlocked && intensity > 0) live++;
      const can = E.canSynthesis(s, v);
      const nextTerm = intensity > 0
        ? term.mul(1 + C.SYNTHESIS_POWER * intensity / (1 + C.SYNTHESIS_POWER * level * intensity))
        : term;
      voices += row({
        title: `${names[v]} <span class="voice-note">${sources[v]}</span>`,
        count: unlocked ? `Level ${fmtInt(level)} · ×${fmt(term)}` : "Dormant",
        desc: unlocked
          ? intensity > 0
            ? `Intensity ${fmt(intensity)} (log10 of the live shape). Charging this voice lifts its factor from ×${fmt(term)} to ×${fmt(nextTerm)}.`
            : "This voice has no shape yet — build its pattern, peak, bank or watch first."
          : `Opens with ${["Aetheric Constellation", "Aetheric Meridian", "Aetheric Reservoir", "Aetheric Vigil"][v]}.`,
        subs: [
          can ? `Next shared charge ${fmt(cost)} Aether` : `Shared price ${fmt(cost)} Aether`,
          "The chord rewards lifting the quietest voice: every factor multiplies and every charge shares one price.",
        ],
        afford: can,
        actions: can
          ? `<button data-action="buy-synthesis" data-voice="${v}">${level >= C.SYNTHESIS_VOICE_MAX_LEVELS ? `${names[v]} full` : `Charge ${names[v]}`}</button>`
          : "",
        parts: { layer: "synthesis", voice: v, live: unlocked && intensity > 0 ? 1 : 0 },
      });
    }
    return `<h2>Aetheric Synthesis <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">Four voices of one chord: <strong>Breadth</strong> (stars), <strong>Crown</strong> (peak), <strong>Depth</strong> (impounded Flux) and <strong>Watch</strong> (kept darkness). Each voice contributes <strong>1 + ${C.SYNTHESIS_POWER} × level × log10(1 + shape)</strong>, and all four factors multiply into one all-Aether multiplier.</p>
      <p class="hint">All voices share one live-anchored price: <strong>${fmt(cost)} Aether</strong> (anchor ${fmt(anchor)} × ${fmt(C.SYNTHESIS_CHARGE_MULT)}^${fmtInt(charges)}). Charging a voice raises the cost for the others, so the quietest voice is usually the best next purchase. Levels and the chord survive every reset; the shapes themselves are derived live.</p>
      ${row({
        title: `${live}/${C.SYNTHESIS_VOICE_COUNT} voices sounding`,
        count: `${fmtInt(charges)}/${fmtInt(C.SYNTHESIS_MAX_CHARGES)} charges`,
        desc: `${fmtInt(live)} of ${C.SYNTHESIS_VOICE_COUNT} voices currently carry shape · all Aether ×${fmt(mult)}`,
        extra: gauge(pct),
        afford: charges > 0,
        parts: { layer: "synthesis", voices: live, charge: charges },
      })}
      <div class="voice-rail" role="list" aria-label="Synthesis voices">${names.map((n, v) =>
        `<span class="voice ${E.synthesisVoiceUnlocked(s, v) && E.synthesisIntensity(s, v) > 0 ? "is-live" : ""} ${E.synthesisLevel(s, v) > 0 ? "is-charged" : ""}" data-v="${v}"><i></i><b>${n.slice(0, 3)}</b><em>${fmtInt(E.synthesisLevel(s, v))}</em></span>`
      ).join("")}</div>
      ${voices}`;
  }

  _palimpsest() {
    const s = this.state;
    if (!this._unlocked("palimpsest")) {
      return `<h2>Aetheric Palimpsest</h2>${row({
        title: "Aetheric Palimpsest",
        count: "Locked",
        desc: "Deepen the Continuance ward to inscribe the outgoing run's Upgrade depth onto the next one.",
        subs: [
          `Progress · ${fmtInt(Math.min(E.continuanceLevel(s), C.PALIMPSEPT_UNLOCK_WARD))}/${C.PALIMPSEPT_UNLOCK_WARD} Continuance wards`,
          E.unlockNeed("palimpsest") + ". The echo is a starting floor, not a permanent Upgrade level.",
        ],
        locked: true,
        parts: { layer: "palimpsest" },
      })}`;
    }
    const level = E.palimpsestLevel(s);
    const fraction = E.palimpsestEchoFraction(s);
    const nextFraction = Math.min(1, C.PALIMPSEPT_ECHO_PER_LEVEL * (level + 1));
    const units = E.palimpsestEchoUnits(s);
    const cost = E.palimpsestCost(s);
    const can = E.canPalimpsest(s);
    const pct = level / C.PALIMPSEPT_MAX_LEVELS * 100;
    return `<h2>Aetheric Palimpsest <span class="count">${(fraction * 100).toFixed(0)}% echo</span></h2>
      <p class="hint">Continuance carries <strong>counts</strong> and Ephemeris aims them; the Palimpsest carries <strong>depth</strong>. When Convergence turns the run, each tier echoes <strong>${(fraction * 100).toFixed(0)}%</strong> of its Upgrade levels (floored, at most ${fmtInt(C.PALIMPSEPT_ECHO_MAX)} per tier) into the incoming run, where they rebuild the Convection, Constellation and Meridian stacks immediately. Only Convergence pays the echo, an unrebought echo decays, and buying Upgrades late in a run is now a timing choice: inscribe for a head start, or bank the Aether.</p>
      ${row({
        title: "Second inscription",
        count: `${fmtInt(units)} Upgrade levels would echo`,
        desc: `${(fraction * 100).toFixed(0)}% of live Upgrade depth survives Convergence · ${fmtInt(level)}/${C.PALIMPSEPT_MAX_LEVELS} inscription levels installed`,
        extra: gauge(pct),
        afford: level > 0 && units > 0,
        parts: { layer: "palimpsest", echoed: level > 0 ? 1 : 0 },
      })}
      ${row({
        title: level >= C.PALIMPSEPT_MAX_LEVELS ? "Palimpsest complete" : "Inscribe the run",
        count: level >= C.PALIMPSEPT_MAX_LEVELS ? `Level ${fmtInt(level)}` : `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: level >= C.PALIMPSEPT_MAX_LEVELS
          ? `The inscription echoes ${(fraction * 100).toFixed(0)}% of every tier's Upgrade stack at each Convergence, forever.`
          : `Raise the echo from ${(fraction * 100).toFixed(0)}% to ${(nextFraction * 100).toFixed(0)}% of every tier's Upgrade depth at each Convergence.`,
        subs: level >= C.PALIMPSEPT_MAX_LEVELS
          ? ["Every completed Convergence still echoes its depth.", "Counts ride Continuance; depth rides the Palimpsest."]
          : [`Next inscription · ${fmt(cost.aether)} Aether and ${fmt(cost.axioms)} Axioms (both charged together)`,
            "Geometric prices outrun the linear echo fraction, so each level costs more than the last."],
        afford: can,
        actions: level >= C.PALIMPSEPT_MAX_LEVELS
          ? ""
          : `<button data-action="buy-palimpsest" ${can ? "" : "disabled"}>Inscribe ${fmtInt(level + 1)}</button>`,
        parts: { layer: "palimpsest", echoed: level > 0 ? 1 : 0 },
      })}`;
  }

  _residue() {
    const s = this.state;
    if (!this._unlocked("residue")) {
      return `<h2>Aetheric Residue</h2>${row({
        title: "Aetheric Residue",
        count: "Locked",
        desc: "Inscribe the Palimpsest deeper to keep the outgoing run's Amplifier charge in the vessel.",
        subs: [
          `Progress · ${fmtInt(Math.min(E.palimpsestLevel(s), C.RESIDUE_UNLOCK_PALIMPSEPT))}/${C.RESIDUE_UNLOCK_PALIMPSEPT} Palimpsest inscriptions`,
          E.unlockNeed("residue") + ". Retained charge is a starting floor, not a permanent Amplifier level.",
        ],
        locked: true,
        parts: { layer: "residue" },
      })}`;
    }
    const level = E.residueLevel(s);
    const fraction = E.residueFraction(s);
    const nextFraction = Math.min(1, C.RESIDUE_PER_LEVEL * (level + 1));
    const carry = E.residueCarry(s);
    const cost = E.residueCost(s);
    const can = E.canResidue(s);
    const pct = level / C.RESIDUE_MAX_LEVELS * 100;
    return `<h2>Aetheric Residue <span class="count">${(fraction * 100).toFixed(0)}% charge</span></h2>
      <p class="hint">Continuance carries <strong>counts</strong>, Ephemeris aims them and the Palimpsest echoes <strong>depth</strong>; Residue keeps the <strong>charge</strong>. When Convergence turns the run, <strong>${(fraction * 100).toFixed(0)}%</strong> of its Amplifier levels (floored, at most ${fmtInt(C.RESIDUE_CARRY_MAX)} levels) remain as the incoming run's starting charge, raising Aether and Flux from the first frame. Only Convergence pays the residue, an unrebought charge decays, and charging Amplifiers late in a run — spending Flux that would otherwise deepen the Reservoir — is now a timing choice.</p>
      ${row({
        title: "Charge left in the vessel",
        count: `${fmtInt(carry)} Amplifier levels would remain`,
        desc: `${(fraction * 100).toFixed(0)}% of live Amplifier charge survives Convergence · ${fmtInt(level)}/${C.RESIDUE_MAX_LEVELS} residue levels installed`,
        extra: gauge(pct),
        afford: level > 0 && carry > 0,
        parts: { layer: "residue", charged: level > 0 ? 1 : 0 },
      })}
      ${row({
        title: level >= C.RESIDUE_MAX_LEVELS ? "Residue complete" : "Kindle the residue",
        count: level >= C.RESIDUE_MAX_LEVELS ? `Level ${fmtInt(level)}` : `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: level >= C.RESIDUE_MAX_LEVELS
          ? `The residue retains ${(fraction * 100).toFixed(0)}% of every run's Amplifier charge at each Convergence, forever.`
          : `Raise the retained charge from ${(fraction * 100).toFixed(0)}% to ${(nextFraction * 100).toFixed(0)}% of the Amplifier stack at each Convergence.`,
        subs: level >= C.RESIDUE_MAX_LEVELS
          ? ["Every completed Convergence still leaves its charge.", "Counts ride Continuance; depth rides the Palimpsest; charge rides Residue."]
          : [`Next residue level · ${fmt(cost.aether)} Aether and ${fmt(cost.axioms)} Axioms (both charged together)`,
            "Geometric prices outrun the linear retained fraction, so each level costs more than the last."],
        afford: can,
        actions: level >= C.RESIDUE_MAX_LEVELS
          ? ""
          : `<button data-action="buy-residue" ${can ? "" : "disabled"}>Kindle ${fmtInt(level + 1)}</button>`,
        parts: { layer: "residue", charged: level > 0 ? 1 : 0 },
      })}`;
  }

  _reliquary() {
    const s = this.state;
    if (!this._unlocked("reliquary")) {
      return `<h2>Aetheric Reliquary</h2>${row({
        title: "Aetheric Reliquary",
        count: "Locked",
        desc: "Keep one running tier's testimony and let it speak for every deep crown.",
        subs: [
          "Progress · the first Zenith has not yet been reached",
          E.unlockNeed("reliquary") + ". The testimony is live: a deep reset silences it until the Relic tier is rebuilt.",
        ],
        locked: true,
        parts: { layer: "reliquary" },
      })}`;
    }
    const level = E.reliquaryLevel(s);
    const tier = E.relicTierOf(s);
    const steps = E.relicSteps(s);
    const prestige = E.reliquaryPrestige(s);
    const nextPrestige = D(1).add(D(C.RELIQUARY_POWER * (level + 1) * steps));
    const cost = E.reliquaryCost(s);
    const can = E.canReliquary(s);
    const tierName = C.GENERATORS[tier - 1].name;
    const chips = C.GENERATORS.map((gen, i) =>
      `<button class="focus-chip relic-chip ${i + 1 === tier ? "is-relic" : ""}" data-action="elect-relic" data-tier="${i + 1}" title="${gen.name}">${fmtInt(i + 1)}</button>`
    ).join("");
    return `<h2>Aetheric Reliquary <span class="count">×${fmt(prestige)} prestige</span></h2>
      <p class="hint">Zenith and every crown above it empties the generator ladder — but the Reliquary keeps one tier's <strong>live milestone weight</strong> as its testimony. Elect a Relic, rebuild it after each deep reset, and its steps multiply that reset's prestige by <strong>×${fmt(prestige)}</strong> right now. The price is Aether and banked Zeniths, so pledging before the Eternity turn competes with Zenith Decrees: testimony is a timing choice, not a tax.</p>
      ${row({
        title: `${tierName} testifies`,
        count: `${fmtInt(steps)} live milestone steps`,
        desc: `Tier ${fmtInt(tier)} · ${fmtInt(s.gens[tier - 1] || 0)} units running · ×${fmt(prestige)} on Zenith and every deeper prestige reward`,
        subs: [
          `Next level would testify at ×${fmt(nextPrestige)} while these steps stand (each level adds ×${fmt(C.RELIQUARY_POWER)} per live step)`,
          "The deep reset wipes the testimony with the ladder; rebuild the Relic first and the next crown speaks louder.",
        ],
        afford: level > 0 && steps > 0,
        parts: { layer: "reliquary", kept: level > 0 && steps > 0 ? 1 : 0 },
      })}
      <div class="focus-rail" aria-label="Relic tier">${chips}</div>
      ${row({
        title: "Deepen the testimony",
        count: `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: "Each level adds the same live testimony again. Geometric prices outrun a linear voice, so size the pledge to the turn.",
        subs: [`Next level · ${fmt(cost.aether)} Aether and ${fmt(cost.zeniths)} banked Zeniths (both charged together)`],
        afford: can,
        actions: `<button data-action="buy-reliquary" ${can ? "" : "disabled"}>Consecrate ${fmtInt(level + 1)}</button>`,
        parts: { layer: "reliquary", kept: level > 0 && steps > 0 ? 1 : 0 },
      })}`;
  }

  _chronicle() {
    const s = this.state;
    if (!this._unlocked("chronicle")) {
      return `<h2>Aetheric Chronicle</h2>${row({
        title: "Aetheric Chronicle",
        count: "Locked",
        desc: "Let the banked record of unbroken runs speak for every deep crown.",
        subs: [
          "Progress · the first Zenith has not yet been reached",
          E.unlockNeed("chronicle") + ". The ledger is permanent: no reset silences a banked epoch.",
        ],
        locked: true,
        parts: { layer: "chronicle" },
      })}`;
    }
    const level = E.chronicleLevel(s);
    const epochs = E.continuanceEpochs(s);
    const prestige = E.chroniclePrestige(s);
    const nextPrestige = D(1).add(D(C.CHRONICLE_POWER * (level + 1) * epochs));
    const cost = E.chronicleCost(s);
    const can = E.canChronicle(s);
    return `<h2>Aetheric Chronicle <span class="count">×${fmt(prestige)} prestige</span></h2>
      <p class="hint">The Reliquary testifies from what is <strong>live</strong>; the Chronicle testifies from what is <strong>banked</strong>. Every unbroken Convergence writes epochs into Continuance's permanent ledger, and those banked epochs now multiply the prestige of Zenith and every crown above it by <strong>×${fmt(prestige)}</strong> right now. No deep reset can silence the ledger — it only grows — so banking epochs before a crown turn makes that turn speak louder. The price is Aether and banked Zeniths, so inscribing competes with Zenith Decrees and Reliquary consecration in the same window.</p>
      ${row({
        title: "The ledger testifies",
        count: `${fmtInt(epochs)} epochs banked`,
        desc: `×${fmt(prestige)} on Zenith and every deeper prestige reward · each level adds ×${fmt(C.CHRONICLE_POWER)} per banked epoch`,
        subs: [
          `Next level would testify at ×${fmt(nextPrestige)} while the ledger stands at ${fmtInt(epochs)} epochs`,
          "Epochs are banked by completing unbroken Convergence runs with Continuance wards installed; the voice survives the reset it enlarges.",
        ],
        afford: level > 0 && epochs > 0,
        parts: { layer: "chronicle", chronicled: level > 0 && epochs > 0 ? 1 : 0 },
      })}
      ${row({
        title: "Deepen the chronicle",
        count: `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: "Each level reads the whole banked ledger again. Geometric prices outrun a linear voice, so size the inscription to the turn.",
        subs: [`Next level · ${fmt(cost.aether)} Aether and ${fmt(cost.zeniths)} banked Zeniths (both charged together)`],
        afford: can,
        actions: `<button data-action="buy-chronicle" ${can ? "" : "disabled"}>Inscribe ${fmtInt(level + 1)}</button>`,
        parts: { layer: "chronicle", chronicled: level > 0 && epochs > 0 ? 1 : 0 },
      })}`;
  }

  _recurrence() {
    const s = this.state;
    if (!this._unlocked("recurrence")) {
      return `<h2>Aetheric Recurrence</h2>${row({
        title: "Aetheric Recurrence",
        count: "Locked",
        desc: "Let every turn of the cathedral testify for the deep crowns.",
        subs: [
          "Progress · the first Zenith has not yet been reached",
          E.unlockNeed("recurrence") + ". Turns are counted by every Convergence from the beginning; no reset uncounts them.",
        ],
        locked: true,
        parts: { layer: "recurrence" },
      })}`;
    }
    const level = E.recurrenceLevel(s);
    const turns = E.recurrenceTurns(s);
    const prestige = E.recurrencePrestige(s);
    const nextPrestige = D(1).add(D(C.RECURRENCE_POWER * (level + 1) * turns));
    const cost = E.recurrenceCost(s);
    const can = E.canRecurrence(s);
    return `<h2>Aetheric Recurrence <span class="count">×${fmt(prestige)} prestige</span></h2>
      <p class="hint">The Chronicle testifies from how <strong>long</strong> your unbroken runs lasted; the Recurrence testifies from how <strong>often</strong> the cathedral turned. Every completed Convergence is counted permanently, and those counted turns now multiply the prestige of Zenith and every crown above it by <strong>×${fmt(prestige)}</strong> right now. Lingering deepens the epochs; cycling sooner adds turns — before a crown turn, the tempo is the choice. The price is Aether and banked Zeniths, so stitching competes with Zenith Decrees, Reliquary consecration and Chronicle inscription in the same window.</p>
      ${row({
        title: "The turns testify",
        count: `${fmtInt(turns)} turns counted`,
        desc: `×${fmt(prestige)} on Zenith and every deeper prestige reward · each level adds ×${fmt(C.RECURRENCE_POWER)} per counted turn`,
        subs: [
          `Next level would testify at ×${fmt(nextPrestige)} while the count stands at ${fmtInt(turns)} turns`,
          "Turns are counted by completing Convergences, whatever their depth; the voice survives the reset it enlarges.",
        ],
        afford: level > 0 && turns > 0,
        parts: { layer: "recurrence", turned: level > 0 && turns > 0 ? 1 : 0 },
      })}
      ${row({
        title: "Stitch the recurrence",
        count: `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: "Each level reads the whole turn count again. Geometric prices outrun a linear voice, so size the stitch to the turn.",
        subs: [`Next level · ${fmt(cost.aether)} Aether and ${fmt(cost.zeniths)} banked Zeniths (both charged together)`],
        afford: can,
        actions: `<button data-action="buy-recurrence" ${can ? "" : "disabled"}>Stitch ${fmtInt(level + 1)}</button>`,
        parts: { layer: "recurrence", turned: level > 0 && turns > 0 ? 1 : 0 },
      })}`;
  }

  // ---- Aetheric Spindle ----------------------------------------------------

  _spindleAffordable() {
    for (let i = 0; i < C.GEN_COUNT; i++) {
      if (E.canSpindle(this.state, i)) return true;
    }
    return false;
  }

  _spindle() {
    const s = this.state;
    if (!this._unlocked("spindle")) {
      return `<h2>Aetheric Spindle</h2>${row({
        title: "Aetheric Spindle",
        count: "Locked",
        desc: "Spin the Loom's unspent shards into the tiers they feed.",
        subs: [
          "Progress · the first Aetheric Loom has not yet been reached",
          E.unlockNeed("spindle") + ". After it, each thread multiplies one tier's Aether for the rest of the run.",
        ],
        locked: true,
        parts: { layer: "spindle" },
      })}`;
    }
    const total = E.spindleLevels(s);
    let h = `<h2>Aetheric Spindle <span class="count">${fmtInt(total)} threads</span></h2>
      <p class="hint">Loomshards are spun into a thread on one tier at a time. Each thread multiplies that tier's Aether by <strong>1 + ${C.SPINDLE_POWER} × threads × (1 + milestone steps)</strong>. Choose the tier: a thread on the richest tier beats a thread on a quiet one, and the price is the same. Threads cost ${multLabel(C.SPINDLE_SHARD_MULT)} more shards per level, so value per shard falls, and threads survive every reset.</p>`;
    for (let i = 0; i < C.GEN_COUNT; i++) {
      const level = E.spindleLevel(s, i);
      const mult = E.spindleMult(s, i);
      const cost = E.spindleCost(s, i);
      const afford = E.canSpindle(s, i);
      h += row({
        title: C.GENERATORS[i].name,
        count: `Lv ${fmtInt(level)}`,
        desc: `Tier output ×${fmt(mult)} from threads.`,
        subs: [
          `Cost: ${fmt(cost.shards)} Loomshards`,
          `Next thread +${fmt(E.spindleNextGain(s, i))} aether/s`,
        ],
        afford,
        actions: `<button data-action="buy-spindle" data-i="${i}" ${afford ? "" : "disabled"}>Spin</button>`,
        parts: { layer: "spindle", threaded: level > 0 ? 1 : 0 },
      });
    }
    return h;
  }

  // ---- Aetheric Weft -------------------------------------------------------

  _weftAffordable() {
    if (!this._unlocked("weft")) return false;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      if (E.canWeft(this.state, i)) return true;
    }
    return false;
  }

  _weft() {
    const s = this.state;
    if (!this._unlocked("weft")) {
      return `<h2>Aetheric Weft</h2>${row({
        title: "Aetheric Weft",
        count: "Locked",
        desc: "Route a predecessor's thread into the next tier.",
        subs: [E.unlockNeed("weft") + ". The first Spindle thread opens the route."],
        locked: true,
        parts: { layer: "weft" },
      })}`;
    }
    let h = `<h2>Aetheric Weft <span class="count">${fmtInt(E.weftTotal(s))} levels</span></h2>
      <p class="hint">Each link routes the previous tier's permanent Spindle thread into this tier. The target gains <strong>1 + ${C.WEFT_POWER} × link level × source thread × (1 + log-depth)</strong>; depth is measured in log space, so a tall stack cannot become an exponent-tower price. Aether and Loomshards are charged together, and both prices grow geometrically.</p>`;
    for (let i = 1; i < C.GEN_COUNT; i++) {
      const level = E.weftLevel(s, i);
      const cost = E.weftCost(s, i);
      const afford = E.canWeft(s, i);
      const active = E.weftActive(s, i);
      const source = C.GENERATORS[i - 1].name;
      const target = C.GENERATORS[i].name;
      h += row({
        title: `${source} → ${target}`,
        count: `Lv ${fmtInt(level)}`,
        desc: `Target route ×${fmt(E.weftMult(s, i))}${active ? " · actively woven" : " · dormant until the target runs"}`,
        subs: [
          `Cost: ${fmt(cost.aether)} Aether + ${fmt(cost.shards)} Loomshards`,
          `Next level +${fmt(E.weftNextGain(s, i))} aether/s`,
        ],
        afford,
        actions: `<button data-action="buy-weft" data-i="${i}" ${afford ? "" : "disabled"}>Weave</button>`,
        parts: { layer: "weft", active: active ? 1 : 0 },
      });
    }
    return h;
  }

  _liturgy() {
    const s = this.state;
    const rateNames = C.LITURGY_RATE_NAMES;
    const rates = C.LITURGY_RATES;
    if (!this._unlocked("liturgy")) {
      return `<h2>Aetheric Liturgy</h2>${row({
        title: "Aetheric Liturgy",
        count: "Locked",
        desc: "Let the Aether stream itself burn at the deep crown's altar.",
        subs: [
          "Progress · the first Zenith has not yet been reached",
          E.unlockNeed("liturgy") + ". After it, choose how much of every tick's gross production the Censer keeps.",
        ],
        locked: true,
        parts: { layer: "liturgy" },
      })}`;
    }
    const level = E.liturgyLevel(s);
    const rateIdx = E.liturgyRateIndex(s);
    const rate = E.liturgyRate(s);
    const tithe = E.liturgyTitheOf(s);
    const depth = E.liturgyDepth(s);
    const prestige = E.liturgyPrestige(s);
    const nextPrestige = D(1).add(D(C.LITURGY_POWER * (level + 1) * (depth.toNumber() || 0)));
    const cost = E.liturgyCost(s);
    const can = E.canLiturgy(s);
    const rateChips = rateNames.map((name, idx) =>
      `<button data-action="set-liturgy-rate" data-rate="${idx}" ${idx === rateIdx ? 'class="is-active" aria-pressed="true"' : 'aria-pressed="false"'}>${name} · ${Math.round(rates[idx] * 100)}%</button>`
    ).join("");
    return `<h2>Aetheric Liturgy <span class="count">×${fmt(prestige)} prestige</span></h2>
      <p class="hint">The testimony triad reads steps, epochs and turns — three things the Aether ladder does not produce. The Liturgy routes the <strong>stream itself</strong> onto the Censer: pick an offering rate, and every tick burns that share of gross Aether/s onto the altar. Eternity and every deeper crown burn the run's offering into the prestige reward; Zenith deliberately does not, so a rich bank cannot spend the tithe the next crown was meant to read. Burning Aether slows the shop, the generators and the run bank; the voice grows with log-depth, so each doubling adds a fixed step, never a runaway.</p>
      ${row({
        title: "The Censer reads the offering",
        count: `${fmt(tithe)} Aether offered this run`,
        desc: `Log-depth ${fmt(depth)} · ×${fmt(prestige)} on Eternity and every deeper prestige reward`,
        subs: [
          `Next level would testify at ×${fmt(nextPrestige)} with the current offering`,
          "The rate is a run-scoped choice; only Eternity and deeper resets burn the ledger and return it to zero.",
        ],
        afford: level > 0 && tithe.gt(0),
        parts: { layer: "liturgy", offering: level > 0 && tithe.gt(0) ? 1 : 0 },
      })}
      ${row({
        title: "Choose the offering rate",
        count: rateNames[rateIdx] + " · " + Math.round(rate * 100) + "% of gross Aether/s",
        desc: "Silent keeps the whole stream. Higher rates deepen the offering faster but leave less for generators, shops and the run bank. The rate is persisted; a new save starts Silent.",
        subs: [
          `Voice · ×1 + ${fmt(C.LITURGY_POWER)} × level × log-depth of the current offering`,
          "Any rate can be picked at any time; the offering ledger is not reset by the change, only by a deep crown.",
        ],
        actions: `<div class="liturgy-rate-rail">${rateChips}</div>`,
        parts: { layer: "liturgy", offering: level > 0 && tithe.gt(0) ? 1 : 0 },
      })}
      ${row({
        title: "Consecrate another level",
        count: `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: "Each level raises the linear coefficient of the voice. Geometric prices outrun a log-depth voice, so size the consecration to the offering.",
        subs: [`Next level · ${fmt(cost.aether)} Aether and ${fmt(cost.zeniths)} banked Zeniths (both charged together)`],
        afford: can,
        actions: `<button data-action="buy-liturgy" ${can ? "" : "disabled"}>Consecrate ${fmtInt(level + 1)}</button>`,
        parts: { layer: "liturgy", offering: level > 0 && tithe.gt(0) ? 1 : 0 },
      })}`;
  }

  _ephemeris() {
    const s = this.state;
    if (!this._unlocked("ephemeris")) {
      return `<h2>Aetheric Ephemeris</h2>${row({
        title: "Aetheric Ephemeris",
        count: "Locked",
        desc: "Install a Continuance ward to route one incoming stack instead of inheriting every tier uniformly.",
        subs: [
          `Progress · ${fmtInt(Math.min(E.continuanceLevel(s), C.EPHEMERIS_UNLOCK_WARD))}/${C.EPHEMERIS_UNLOCK_WARD} Continuance ward`,
          E.unlockNeed("ephemeris") + ". The focus is a one-shot routing choice, not another currency.",
        ],
        locked: true,
        parts: { layer: "ephemeris" },
      })}`;
    }
    const focus = E.continuanceFocusTier(s);
    const candidates = E.continuanceFocusCandidates(s);
    const carry = E.continuanceCarry(s);
    const broadcast = E.continuanceInherited(s, carry, 0);
    const projected = E.continuanceInherited(s, carry, focus);
    const target = focus > 0 ? focus - 1 : -1;
    const moved = focus > 0 ? E.continuanceFocusTransfer(s, focus) : 0;
    const validFocus = target >= 0 && candidates.includes(target);
    const focusName = target >= 0 ? C.GENERATORS[target].name : "Unknown tier";
    const chips = candidates.map((i) =>
      `<button class="focus-chip ${i === target ? "is-focus" : ""}" data-action="focus-continuance" data-tier="${i + 1}" title="${C.GENERATORS[i].name}">${fmtInt(i + 1)}</button>`
    ).join("");
    const projectionSubs = focus > 0
      ? [
        validFocus
          ? `Projected ${focusName} · ${fmtInt(broadcast[target] || 0)} → ${fmtInt(projected[target] || 0)} carried units (+${fmtInt(moved)})`
          : "The armed tier is not running; this reset will use broadcast inheritance.",
        "Any reset consumes the arm. The next run returns to uniform broadcast unless you choose again.",
      ]
      : [
        `Uniform carry · ${(carry * 100).toFixed(0)}% of every running tier`,
        `Choose a running tier to transfer ${(C.EPHEMERIS_TRANSFER_FRACTION * 100).toFixed(0)}% of the other carried stacks into it.`,
      ];
    return `<h2>Aetheric Ephemeris <span class="count">${focus > 0 ? `Tier ${fmtInt(focus)}` : "Broadcast"}</span></h2>
      <p class="hint">Continuance decides <strong>how much</strong> survives; Ephemeris decides <strong>where it goes</strong>. Arm one running tier for the next reset. Each other tier gives up to ${fmtInt(C.EPHEMERIS_TRANSFER_FRACTION * 100)}% of its carried units, rounded down, and the focused tier receives the sum. The existing count cap limits movement; no units are created or deleted.</p>
      ${row({
        title: validFocus ? `${focusName} focused` : focus > 0 ? "Focus needs a running tier" : "Uniform inheritance",
        count: validFocus ? `+${fmtInt(moved)} carried units` : focus > 0 ? "Broadcast fallback" : "25% transfer off",
        desc: validFocus
          ? `The next Convergence concentrates inheritance into ${focusName}; other tiers keep the remainder.`
          : "Broadcast keeps the established Continuance shape and preserves breadth for the Constellation.",
        subs: projectionSubs,
        afford: candidates.length > 0 && focus === 0,
        parts: { layer: "ephemeris", armed: focus > 0 ? 1 : 0 },
      })}
      <div class="focus-rail" aria-label="Ephemeris focus tiers">${chips || `<span class="hint">Build a running tier to arm a focus.</span>`}</div>
      ${focus > 0 ? `<div class="row-actions"><button data-action="broadcast-continuance">Broadcast next reset</button></div>` : ""}`;
  }

  _continuance() {
    const s = this.state;
    if (!this._unlocked("continuance")) {
      return `<h2>Aetheric Continuance</h2>${row({
        title: "Aetheric Continuance",
        count: "Locked",
        desc: "Your first Convergence reveals the ward that carries an unbroken run into the next cycle.",
        subs: [
          `Progress · ${fmtInt(Math.min(s.conv || 0, C.CONTINUANCE_UNLOCK_CONVERGENCE))}/${C.CONTINUANCE_UNLOCK_CONVERGENCE} Convergence`,
          "Convergence turns the run quickly; Continuance turns what you built into inheritance instead of loss.",
        ],
        locked: true,
        parts: { layer: "continuance" },
      })}`;
    }
    const level = E.continuanceLevel(s);
    const carry = E.continuanceCarry(s);
    const nextCarry = Math.min(1, C.CONTINUANCE_CARRY_PER_LEVEL * (level + 1));
    const epochs = E.continuanceEpochs(s);
    const mult = E.continuanceEpochMult(s);
    const pending = E.continuanceEpochGain(s);
    const cost = E.continuanceCost(s);
    const can = E.canContinuance(s);
    const pct = level / C.CONTINUANCE_MAX_LEVELS * 100;
    return `<h2>Aetheric Continuance <span class="count">×${fmt(mult)}</span></h2>
      <p class="hint">An unbroken run need not vanish when Convergence turns. Each ward level carries <strong>${(carry * 100).toFixed(0)}%</strong> of every tier's actual units across Convergences, merged with Aetheric Seeds by keeping the greater count, and banks <strong>${fmtInt(pending)} epochs</strong> from this run's duration when Convergence ends it. Banked epochs multiply all Aether permanently (<strong>1 + ${C.CONTINUANCE_EPOCH_POWER} × epochs</strong>); buying a ward earlier means more cycles inherit it. Other resets keep their established wipe rules.</p>
      ${row({
        title: "Cross-cycle inheritance",
        count: `${fmtInt(epochs)} epochs · ×${fmt(mult)}`,
        desc: `${(carry * 100).toFixed(0)}% of live generator counts survive Convergence · ${fmtInt(level)}/${C.CONTINUANCE_MAX_LEVELS} ward levels installed`,
        extra: gauge(pct),
        afford: level > 0,
        parts: { layer: "continuance", warded: level > 0 ? 1 : 0 },
      })}
      ${row({
        title: level >= C.CONTINUANCE_MAX_LEVELS ? "Continuance complete" : "Ward the run",
        count: level >= C.CONTINUANCE_MAX_LEVELS ? `Level ${fmtInt(level)}` : `Level ${fmtInt(level)} → ${fmtInt(level + 1)}`,
        desc: level >= C.CONTINUANCE_MAX_LEVELS
          ? `The ward is at its full ${(carry * 100).toFixed(0)}% carry and all epochs remain permanent.`
          : `Raise the carry from ${(carry * 100).toFixed(0)}% to ${(nextCarry * 100).toFixed(0)}% of every tier's stack and add one level to every future epoch ledger.`,
        subs: level >= C.CONTINUANCE_MAX_LEVELS
          ? ["Every completed Convergence still banks its epochs.", "Seeds and Continuance together set each fresh run's starting ladder."]
          : [`Next ward · ${fmt(cost.aether)} Aether and ${fmt(cost.axioms)} Axioms (both charged together)`,
            "Geometric prices outrun the linear carry and epoch ledger, so each level costs more than the last."],
        afford: can,
        actions: level >= C.CONTINUANCE_MAX_LEVELS
          ? ""
          : `<button data-action="buy-continuance" ${can ? "" : "disabled"}>Ward ${fmtInt(level + 1)}</button>`,
        parts: { layer: "continuance", warded: level > 0 ? 1 : 0 },
      })}`;
  }

  _shop(section) {
    const s = this.state;
    const def = SHOP_BY_SECTION[section];
    if (!def) return this._res(Date.now());
    const total = def.total ? s[def.total] : null;
    let h = `<h2>${def.title}</h2><p class="hint">${shopHint(def)}</p>`;
    h += row({
      title: `${def.currencyLabel} record`,
      subs: [
        `${fmt(s[def.banked])} banked · ${fmt(total)} ${def.totalName} → aether x${fmt(D(1).add(total).pow(def.totalExp))}`,
      ],
    });
    for (let i = 0; i < def.tracks.length; i++) {
      const track = def.tracks[i];
      const cost = E.shopCost(def.shop, s, i);
      const bankCost = cost[def.currency];
      const afford = (!cost.aether || s.aether.gte(cost.aether)) && s[def.banked].gte(bankCost);
      const level = s[def.levels][i] || 0;
      const price = [
        cost.aether ? `${fmt(cost.aether)} aether` : null,
        `${fmt(bankCost)} ${def.currencyLabel}`,
      ].filter(Boolean).join(" + ");
      h += row({
        title: track.name,
        count: `Lv ${fmtInt(level)}`,
        desc: `${track.desc} Total x${fmt(D(track.power).pow(level))}.`,
        subs: [`Cost: ${price}`],
        afford,
        actions: `<button data-action="${def.action}" data-i="${i}" ${afford ? "" : "disabled"}>${def.verb}</button>`,
      });
    }
    return h;
  }

  // ---- relay automation ----------------------------------------------------

  _relays(now) {
    const s = this.state;
    let h = `<h2>Relays</h2>
      <p class="hint">Relays automate what you would otherwise click. They never create resources — every purchase and reset is exactly the one you could perform by hand, at the same prices, so idle and active play share one economy. Reset relays wait ${C.RELAY_MIN_RUN_SECONDS}s after a reset before firing again, so each run still gathers flux and buys amplifiers.</p>`;
    let shown = 0;
    for (const grp of RELAY_GROUPS) {
      if (!this._unlocked(grp.unlock)) continue;
      const owned = C.RELAYS.filter((r) => r.currency === grp.currency && s.relays[E.relayIndex(r.id)] > 0).length;
      const total = C.RELAYS.filter((r) => r.currency === grp.currency).length;
      h += `<h2>${grp.title} <span class="count">${owned}/${total}</span></h2><p class="hint">${grp.note}</p>`;
      for (let i = 0; i < C.RELAYS.length; i++) {
        const r = C.RELAYS[i];
        if (r.currency !== grp.currency) continue;
        const isOwned = s.relays[i] > 0;
        const cost = D(r.cost);
        const afford = !isOwned && s[grp.currency] && s[grp.currency].gte(cost);
        h += row({
          title: `${r.name}`,
          count: isOwned ? "ACTIVE" : "",
          desc: r.desc,
          afford,
          actions: isOwned
            ? `<button disabled>Owned</button>`
            : `<button data-action="buy-relay" data-id="${r.id}" ${afford ? "" : "disabled"}>Buy ${fmt(cost)}</button>`,
        });
      }
      shown += 1;
    }
    const hidden = RELAY_GROUPS.filter((g) => !this._unlocked(g.unlock));
    if (hidden.length) {
      h += `<p class="hint teaser">${shown === 0 ? "No relays are available yet. " : ""}Next relay group · <strong>${hidden[0].title}</strong> — ${E.unlockNeed(hidden[0].unlock)}.</p>`;
    }
    return h;
  }

  // ---- reset ladder --------------------------------------------------------

  _prestigeRow(layer) {
    const s = this.state;
    const req = layer.req(s);
    const gain = layer.gain(s);
    const can = layer.can(s);
    const current = layer.current(s);
    const pct = readinessPct(current, req);
    const totalValue = layer.total ? s[layer.total] : null;
    const subs = [
      `Gain: ${fmt(gain)} ${layer.grant} · ${layer.totalLabel} ${fmt(totalValue)} → aether x${fmt(layer.multOf(s))}`,
    ];
    if (layer.gate) subs.push(layer.gate(s));
    // Observability: a deep rung's displayed payout already includes the vigil's
    // Thunder, so say so — the number above is the real payout, not a preview.
    if (DEEP_RESETS.has(layer.action) && E.vigilUnlocked(s)) {
      subs.push(`Vigil Thunder ×${fmt(E.vigilThunder(s))}${E.vigilLit(s) ? ` · dark watch ${fmtInt(Math.floor(E.watchOf(s)))}s` : " · vigil bright"}`);
    }
    const title = `${layer.title}`;
    return row({
      title,
      count: `x${fmtInt(s[layer.counter] || 0)}`,
      desc: `Need ${fmt(req)} ${layer.needLabel}. You have ${fmt(current)}.`,
      subs,
      afford: can,
      extra: `${gauge(pct)}<div class="row-sub readiness-text">${pct >= 100 ? "Primed" : `${pct.toFixed(1)}% of the requirement`}</div>`,
      actions: `<button data-action="${layer.action}" ${can ? "" : "disabled"}>${layer.verb}</button>`,
    });
  }

  _asc(now) {
    const earned = (layer) => layer.reveal === null || this._unlocked(layer.reveal) || this._unlocked(layer.own);
    const visible = LADDER.filter(earned);
    const locked = LADDER.filter((layer) => !earned(layer));
    let h = `<h2>Reset ladder</h2>
      <p class="hint">Each rung restarts the ladder beneath it and grants a permanent currency that multiplies Aether. Requirements are read from the <strong>threshold</strong>, never from overshoot, and every reward scales with the next rung's price — so no reset can be swept. The ladder is always climbed one rung at a time.</p>`;
    for (let i = 0; i < visible.length; i++) {
      const layer = visible[i];
      const deepest = i === visible.length - 1;
      h += `<h2>${layer.title}</h2>
        <p class="hint">${layer.hint} Requirement ×${multLabel(layer.reqMult)} per level.</p>
        ${this._prestigeRow(layer)}${deepest ? `<p class="hint deepest">The deepest reset. ${locked.length ? "One rung deeper still waits to be earned." : "The far end of the ladder — nothing deeper exists."}</p>` : ""}`;
    }
    const next = locked[0];
    if (next) {
      h += `<div class="row locked">
        <div class="row-main">
          <div class="row-title">${next.title} <span class="count">locked</span></div>
          <div class="row-desc">${next.hint}</div>
          <div class="row-sub">Climb to it: ${E.unlockNeed(next.reveal)}.</div>
        </div>
        <div class="row-actions"><button disabled>Locked</button></div>
      </div>`;
    }
    return h;
  }

  // ---- records -------------------------------------------------------------

  _stats(now) {
    const s = this.state;
    const relayCount = s.relays.reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
    const currencies = [
      ["resonance", "Resonance", "resonance"],
      ["stardust", "Stardust", "stardust"],
      ["cores", "Cores", "cores"],
      ["echoes", "Echoes", "echoes"],
      ["axioms", "Axioms", "axioms"],
      ["essence", "Essence", "essence"],
      ["novae", "Novae", "novae"],
      ["aeons", "Aeons", "aeons"],
      ["luminaries", "Luminaries", "luminaries"],
      ["zeniths", "Zeniths", "zeniths"],
      ["eternities", "Eternities", "eternities"],
      ["infinitudes", "Infinitudes", "infinitudes"],
      ["paragons", "Paragons", "paragons"],
      ["apexes", "Apexes", "apexes"],
      ["ultimates", "Ultimates", "ultimates"],
      ["pinnacles", "Pinnacles", "pinnacles"],
      ["summits", "Summits", "summits"],
      ["horizons", "Horizons", "horizons"],
      ["eschatons", "Eschatons", "eschatons"],
      ["firmaments", "Firmaments", "firmaments"],
      ["loomshards", "Loomshards", "loomshards"],
    ];
    const shopRows = [
      ["conduits", "Conduit levels", "conduits"],
      ["attunements", "Attunement levels", "attunements"],
      ["laws", "Aether Law levels", "laws"],
      ["vows", "Vow levels", "vows"],
      ["edicts", "Aeon Edict levels", "edicts"],
      ["accords", "Luminary Accord levels", "accords"],
      ["decrees", "Zenith Decree levels", "decrees"],
      ["doctrines", "Eternity Doctrine levels", "doctrines"],
      ["tenets", "Infinitude Tenet levels", "tenets"],
      ["sigils", "Paragon Sigil levels", "sigils"],
      ["seals", "Apex Seal levels", "seals"],
      ["mandates", "Ultima Mandate levels", "mandates"],
      ["crests", "Pinnacle Crest levels", "crests"],
      ["crowns", "Summit Crown levels", "crowns"],
      ["mirrors", "Horizon Mirror levels", "mirrors"],
      ["verdicts", "Eschaton Verdict levels", "verdicts"],
      ["firmamentEdicts", "Firmament Edict levels", "firmamentEdicts"],
      ["loomEdicts", "Loom Edict levels", "loomEdicts"],
    ];
    let h = `<h2>Stats</h2>
      ${row({ title: "Lifetime aether", subs: [fmt(s.lifeAether)] })}
      ${row({ title: "Aether this run", subs: [fmt(s.runAether)] })}
      ${row({ title: "Play time", subs: [fmtTime(s.playSeconds)] })}
      ${row({ title: "Save age", subs: [fmtTime(Math.max(0, (now - s.started) / 1000))] })}
      ${row({ title: "Harvests", subs: [fmtInt(s.clicks)] })}
      ${row({ title: "Global multiplier", subs: [`x${fmt(E.globalMult(s, now))}`] })}
      ${row({ title: "Relays active", subs: [`${relayCount} / ${C.RELAYS.length}`] })}`;
    if (this._unlocked("lattice")) {
      h += row({
        title: "Aetheric Lattice",
        subs: [
          `${fmtInt(E.weavesOf(s))} weaves · milestone power x${fmt(E.milestonePower(s))} · step x${fmt(E.milestoneStep(s))} · first ${fmtInt(E.milestoneFirst(s))} units`,
          `${fmtInt(E.keystonesOf(s))}/${C.KEYSTONE_MAX_LEVELS} keystones · ${fmtInt(E.cadencesOf(s))}/${C.CADENCE_MAX_LEVELS} cadence · ${fmtInt(E.anchorsOf(s))}/${C.ANCHOR_MAX_LEVELS} anchor`,
        ],
      });
    }
    if (this._unlocked("convection")) {
      h += row({
        title: "Aetheric Convection",
        subs: [
          `${fmtInt(E.convectionLevels(s))} levels · strongest tier ×${fmt(E.convectionBestMult(s))}`,
        ],
      });
    }
    if (this._unlocked("prisms")) {
      const active = E.prismRoute(s);
      h += row({
        title: "Aetheric Prisms",
        subs: [
          `${fmtInt(E.prismCount(s))}/${fmtInt(C.GEN_COUNT - 1)} links · ${fmtInt(E.prismTotal(s))} levels`,
          `Active: ${C.GENERATORS[active - 1].name} → ${C.GENERATORS[active].name} · ${fmt(E.prismAetherPS(s, now))} Aether/s`,
        ],
      });
    }
    if (this._unlocked("breach")) {
      h += row({
        title: "Growing Breach",
        subs: [
          `${fmtInt(E.breachLevels(s))}/${C.BREACH_COUNT} conduits · global aether ×${fmt(E.breachMult(s))}`,
        ],
      });
    }
    if (this._unlocked("vigil")) {
      h += row({
        title: "Aetheric Vigil",
        subs: [
          `Thunder ×${fmt(E.vigilThunder(s))} of a ×${fmt(E.vigilThunderMax(s))} ceiling · ${E.vigilLit(s) ? "dark" : "bright"} watch ${fmtInt(Math.floor(E.watchOf(s)))}s`,
          `Nightfall tier ${fmtInt(E.vigilTier(s))} · ${fmtInt(Math.floor(Number(s.umbral) || 0))}s kept watch banked`,
        ],
        parts: { layer: "vigil" },
      });
    }
    if (this._unlocked("overdrive")) {
      h += row({
        title: "Aetheric Overdrive",
        subs: [
          `hottest tier ×${fmt(E.overdriveBestMult(s))} · ${fmtInt(Math.floor(E.heatTotal(s)))} heat banked this run`,
        ],
        parts: { layer: "overdrive" },
      });
    }
    if (this._unlocked("imprints")) {
      h += row({
        title: "Imprint Vault",
        subs: [
          `${fmtInt(E.imprintLevel(s))} events · ${fmt(E.imprintTotal(s))} lifetime Imprints`,
          `all Aether ×${fmt(E.imprintMult(s))} · ${s.imprintReady === 1 ? "slot armed" : "reset to arm"}`,
        ],
        parts: { layer: "imprint" },
      });
    }
    if (this._unlocked("palimpsest")) {
      h += row({
        title: "Aetheric Palimpsest",
        subs: [
          `${fmtInt(E.palimpsestLevel(s))}/${C.PALIMPSEPT_MAX_LEVELS} inscriptions · ${(E.palimpsestEchoFraction(s) * 100).toFixed(0)}% Upgrade echo`,
          `${fmtInt(E.palimpsestEchoUnits(s))} Upgrade levels would echo at the next Convergence`,
        ],
        parts: { layer: "palimpsest" },
      });
    }
    if (this._unlocked("residue")) {
      h += row({
        title: "Aetheric Residue",
        subs: [
          `${fmtInt(E.residueLevel(s))}/${C.RESIDUE_MAX_LEVELS} residue levels · ${(E.residueFraction(s) * 100).toFixed(0)}% Amplifier charge retained`,
          `${fmtInt(E.residueCarry(s))} Amplifier levels would remain at the next Convergence`,
        ],
        parts: { layer: "residue" },
      });
    }
    if (this._unlocked("reliquary")) {
      h += row({
        title: "Aetheric Reliquary",
        subs: [
          `${fmtInt(E.reliquaryLevel(s))} levels · Tier ${fmtInt(E.relicTierOf(s))} ${C.GENERATORS[E.relicTierOf(s) - 1].name} · ${fmtInt(E.relicSteps(s))} live steps`,
          `×${fmt(E.reliquaryPrestige(s))} on Zenith and deeper prestige rewards`,
        ],
        parts: { layer: "reliquary" },
      });
    }
    if (this._unlocked("chronicle")) {
      h += row({
        title: "Aetheric Chronicle",
        subs: [
          `${fmtInt(E.chronicleLevel(s))} levels · ${fmtInt(E.continuanceEpochs(s))} epochs banked`,
          `×${fmt(E.chroniclePrestige(s))} on Zenith and deeper prestige rewards`,
        ],
        parts: { layer: "chronicle" },
      });
    }
    if (this._unlocked("recurrence")) {
      h += row({
        title: "Aetheric Recurrence",
        subs: [
          `${fmtInt(E.recurrenceLevel(s))} levels · ${fmtInt(E.recurrenceTurns(s))} turns counted`,
          `×${fmt(E.recurrencePrestige(s))} on Zenith and deeper prestige rewards`,
        ],
        parts: { layer: "recurrence" },
      });
    }
    if (this._unlocked("liturgy")) {
      h += row({
        title: "Aetheric Liturgy",
        subs: [
          `${fmtInt(E.liturgyLevel(s))} levels · ${C.LITURGY_RATE_NAMES[E.liturgyRateIndex(s)]} · ${fmt(E.liturgyTitheOf(s))} offered this run`,
          `×${fmt(E.liturgyPrestige(s))} on Eternity and deeper prestige rewards`,
        ],
        parts: { layer: "liturgy" },
      });
    }
    if (this._unlocked("tethers")) {
      h += row({
        title: "Aetheric Tethers",
        subs: [
          `${fmtInt(E.tetherCount(s))}/${fmtInt(C.GEN_COUNT - 1)} links · ${fmtInt(E.tetherTotal(s))}/${fmtInt((C.GEN_COUNT - 1) * C.TETHER_MAX_LEVELS)} levels`,
        ],
      });
    }
    for (const [field, label, unlock] of currencies) {
      if (!this._unlocked(unlock)) continue;
      const total = TOTAL_FIELD[field];
      const value = total ? `${fmt(s[field])} / ${fmt(s[total])}` : fmt(s[field]);
      h += row({ title: `${label} (banked / lifetime)`, subs: [value] });
    }
    for (const [field, label, unlock] of shopRows) {
      if (!this._unlocked(unlock)) continue;
      const levels = s[field] || [];
      h += row({ title: label, subs: [fmtInt(levels.reduce((a, b) => a + b, 0))] });
    }
    h += row({
      title: "Generator milestones",
      subs: [`${fmtInt(s.gens.reduce((a, b) => a + E.genMilestoneSteps(b, E.milestoneStep(s), E.milestoneFirst(s)), 0))} reached`],
    });
    h += `<div class="row"><div class="row-actions">
        <button data-action="hard-reset">Hard reset</button>
        <button data-action="save-now">Save now</button>
      </div></div>`;
    return h;
  }
}

// Section order is progression order, not alphabetical: it doubles as the
// recommended route through the permanent shops.
const PERMANENT_ORDER = [
  "res", "conduits", "attune", "laws", "lattice", "seeds", "imprints", "continuance", "ephemeris", "palimpsest", "residue", "reliquary", "chronicle", "recurrence", "liturgy", "spindle", "weft", "tides", "tethers", "capacitance",
  "vigil", "constellation", "meridian", "reservoir", "synthesis",
  "harmonics",
  "vows", "convection", "prisms", "breach", "edicts", "accords", "decrees", "doctrines", "tenets", "sigils",
  "seals", "mandates", "crests", "crowns", "mirrors", "verdicts",
  "firmamentEdicts", "loomEdicts",
];

// Lifetime companion of each recorded currency (used by the records table).
const TOTAL_FIELD = {
  resonance: null, stardust: null, cores: null, echoes: "echoTotal",
  axioms: "axiomTotal", essence: "essenceTotal", novae: "novaTotal",
  aeons: "aeonTotal", luminaries: "luminaryTotal", zeniths: "zenithTotal",
  eternities: "eternityTotal", infinitudes: "infinitudeTotal",
  paragons: "paragonTotal", apexes: "apexTotal", ultimates: "ultimaTotal",
  pinnacles: "pinnacleTotal", summits: "summitTotal", horizons: "horizonTotal",
  eschatons: "eschatonTotal", firmaments: "firmamentTotal",
  loomshards: "loomshardTotal",
};
