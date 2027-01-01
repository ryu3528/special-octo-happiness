# Aetherbound living architecture

## Runtime and file map

- `index.html` — static resource rail, Harvest/Surge controls, tab/section hosts, and the module entry point. Resource tiles start hidden when their progression flag is not earned.
- `js/main.js` — browser bootstrap, delegated action map, monotonic frame delta, offline catch-up, autosave, and the 100 ms tick / 400 ms render / 10 s save loops.
- `js/config.js` — all balance data: generator and resonator ladders, upgrade/conduit curves, permanent shop tracks, reset thresholds/gain exponents, Lattice rules, relays, Capacitance and Harmonics tuning, and `SAVE_VERSION` (currently 28).
- `js/decimal.js` — immutable `Decimal` values represented as `m * 10^e`; `e` may itself be a `Decimal` for exponent towers. Handles normalization, comparisons, arithmetic, powers, floors, JSON/string parsing, and non-finite/negative-input quarantine.
- `js/format.js` — the sole display formatter (`fmt`, `fmtTime`, `fmtInt`) for plain, suffixed, scientific, and nested-exponent values.
- `js/engine.js` — pure economy logic over plain state: derived production and costs, atomic purchases, permanent shops, Lattice/Tethers, Capacitance, Harmonics, reset requirements/gains/resets, unlock registry, relays, automation, ticks, offline replay, and `createState`. No DOM or storage access. Bounded Decimal caches (`GEN_DEPTH_POW`, `CONDUIT_STACK_CACHE`, `GENERATOR_STACK_CACHE`) memoise common per-tier powers so a 30-tier tick stays free of redundant `pow` calls.
- `js/state.js` — save schema, sequential migrations, field-by-field sanitization, unlock pruning, serialization, and localStorage load/save/wipe.
- `js/ui.js` — five workspaces (`Produce`, `Permanent`, `Automation`, `Resets`, `Records`), data-driven shop/reset/relay tables, progressive disclosure, cached header updates, delegated clicks, and row-level DOM patching.
- `css/style.css` — shared dark atmospheric theme, resource/layer color signatures, cards, affordability states, gauges, badges, teasers, and responsive layout.
- `tools/serve.mjs` — dependency-free static server; retains `fileURLToPath` path handling, `0.0.0.0` binding, and localhost logging.
- `tools/simulate.mjs` — headless balance harness using the real `tick`, `runAutomation`, purchases, and resets; also reports stagnation and late-game diagnostics.
- `test/*.test.js` — Node test suite for arithmetic, engine behavior, migrations, every progression layer, UI disclosure/rendering, and boot wiring.

## Currency and progression hierarchy

Aether is the sovereign primary currency. Flux feeds Amplifiers and Condense. Resonance is produced by run-scoped resonators but is permanent; Harmony, the Lattice, and other sinks return it to Aether growth. Stardust, Cores, Echoes, Axioms, Essence, Novae, Aeons, Luminaries, Zeniths, Eternities, Infinitudes, Paragons, Apexes, Ultimates, Pinnacles, Summits, Horizons, Eschatons, Firmaments, and Loomshards form the reset-currency ladder. Each reset reward is derived from its requirement threshold, never overshoot, and its lifetime total drives a permanent Aether multiplier. Banked balances can be spent without weakening that multiplier.

There are **20 reset rungs**, **17 permanent shops**, and **29 relays**. The reset ladder is ordered deepest-first in `engine.js` and shallowest-first in the UI registry. The deepest rung is **Aetheric Loom**: it requires lifetime Firmaments, grants Loomshards, and wipes the Firmament cycle and every lower cycle-local balance/counter. Loomshards, their lifetime total, all permanent shops, relays, Resonance/Harmony, Conduits, and Lattice/Tether investments survive. The first Loom requirement is `1e24` lifetime Firmaments; each later level multiplies it by `1e288`. Gain is threshold-derived with exponent `1/21`, and lifetime Loomshards multiply Aether to the 21st power.

The six Loom Edict tracks use the same generic dual-currency shop path as the older deep shops. Their Aether, Flux, Resonance, Condense, prestige, and Firmament-gain effects all feed existing production/reset routes. Prices use decimal strings above the JavaScript number wall and outgrow their payoffs; no softcap is introduced.

**Aetheric Capacitance** couples Flux into Aether on every tier. Once the player has woven 25 Lattice rules (`CAPACITANCE_UNLOCK_WEAVES`), each tier can hold a Capacitor level that multiplies that tier's Aether output by `1 + CAP_POWER × level × (1 + milestone steps)`. Costs are dual: Aether grows `1e12×` and Flux grows `1e6×` per level, while the effect is linear in both level and milestone steps, so value per price falls monotonically. Rule 1 also extends generator count milestones to Flux output, so Lattice weave/keystone/cadence/anchor/tether investments compound into the Flux stream that funds Capacitor purchases.

**Aetheric Harmonics** is the layer above Capacitance. Charging the first Capacitor reveals it. Every installed Capacitor level contributes to a global **Harmonic Order** (`Σ level × (1 + that tier's milestone steps)`), and three Resonance Harmonic tracks (Chord, Overtone, Cadenza) multiply *all* Aether production by `1 + HARMONIC_POWER × Order × Σ harmonic levels`. Each track costs Aether (`1e12 × 1e15^level`) and Resonance (`1e4 × 1e5^level`) atomically; the geometric dual price outruns the linear field, so value per price falls at every level and every Order depth. The chain Flux → Capacitors → Harmonic Order → Aether is the load-bearing progression route, and no softcap is introduced.

## Math and numerical conventions

Use `D(...)`/`Decimal.from(...)` for every economy value; never put `Number.MAX_VALUE` arithmetic in progression formulas. String base prices are intentional above the JS number wall. Keep counters finite, non-negative, integer, and bounded; use the existing `safeCounter`, `safeDuration`, `safeArr`, and `charge` paths. Bulk purchases use bounded binary search, and milestone/tether multipliers use bounded caches. Formatting must never print `NaN` or `Infinity` for valid game values. `Decimal` retains 15 significant digits, so a displayed lifetime total is not an exact cumulative ledger when later gains are vastly smaller.

## Save and migration entry point

`state.js` walks `MIGRATIONS` one version at a time from the payload's `v` to `C.SAVE_VERSION`, rejecting unknown/future versions. Each migration adds only new defaults and preserves existing fields. Relay insertions must be mapped by relay identity against the historical layout; never assign flags by a shifted current index.

Version 28 adds the `harmonics` array (length `C.HARMONICS.length`, zero by default) and the Harmonics Relay. The relay sits at the head of the Resonance purchase group, so `migrateV27` remaps the frozen 28-ID v27 layout by identity (Loom stays final, Realization stays the final legacy slot) and the new slot starts off. A save with no Capacitor levels has its Harmonic levels and relay ownership cleared on load. Version 27 adds the `capacitors` array (length `GEN_COUNT`, zero by default). A save whose `weaves` is below `CAPACITANCE_UNLOCK_WEAVES` has its capacitor levels cleared on load. Version 26 adds `loomshards`, `loomshardTotal`, `loom`, `loomEdicts`, and the appended Loom relay slot. The v25 layout is frozen as 27 explicit relay IDs; `migrateV25` maps those flags by identity and leaves Loom off. The v20 and v21 layouts are frozen as explicit 26- and 27-ID lists as well, so the Lattice migration cannot consume a future Loom slot or inherit a later registry insertion. Deserialization validates Decimals, arrays, counters, unlock flags, and earned prerequisites. A payload without a positive lifetime/banked Loomshard record has forged Loom counters, shop levels, relay ownership, and disclosure flags cleared. Unknown unlock keys are pruned through `UNLOCK_IDS`.

## UI registry and CSS conventions

`TABS` is the top-level workspace registry. `SHOPS`, `LADDER`, `RELAY_GROUPS`, `HEADER_FIELDS`, `EXPANSIONS`, `PERMANENT_ORDER`, and `TOTAL_FIELD` in `ui.js` drive their respective panels and records. Engine `SHOP_DEFS`, `UNLOCK_RULES`, `RESET_LADDER`, and `C.RELAYS` are the corresponding economy registries. New content must update both sides, the action map in `main.js`, and the static header tile in `index.html`.

Reuse `row()`, `gauge()`, `fmt()`, existing `.row`/`.afford`/`.locked` states, section badges, and delegated `[data-action]` handling. Add CSS custom properties for new layer colors rather than duplicating selectors. Persist discovery flags so resets never hide already-earned content; reveal only the next locked milestone. The internal iteration label is documentation-only and is never rendered in the game UI.

## Verification loop

Run `npm test`, syntax/diff checks, and a bounded `SIM_SECONDS=60 npm run simulate` smoke check after wiring. The simulator must buy and reset through the real engine, including the newest layer; a targeted fixture or a hardcoded bypass is not a substitute. Check unlock order, reset cadence, finite values, stagnation probes, and late-game frame cost. A bounded early-game run is useful but does not establish deep-gate reachability. When running the long default 24-hour simulation, record its exact completion and deep-gate outcome in `FIELD_REPORT.md` rather than assuming either. Update this file, `README.md`, `AUDIT.md`, and `FIELD_REPORT.md` when the architecture or balance changes.
