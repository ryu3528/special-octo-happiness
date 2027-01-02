# Aetherbound code audit

## Expansion 38 — Aetheric Meridian and the peak priced (current)

*Second view of the same findings recorded in `FIELD_REPORT.md`; the field report
stays the single canonical caveat ledger.*

### Read before wiring

Repo tree and file sizes, `package.json`, `ARCHITECTURE.md` (full),
`FIELD_REPORT.md` (head through Expansion 37), `README.md`, `js/config.js`,
`js/engine.js` (production helpers, `genMarginalAether`, `globalMult`,
`UNLOCK_RULES`, `createState`/`resetRun`, the reset ladder, automation/tick),
`js/state.js` (version history, migrations, serialize, deserialize/sanitize),
`js/decimal.js` + `js/format.js` (surface), `js/ui.js` (registries, permanent
sections, generator rows, badges, header rail), `js/main.js`, `index.html`,
`css/style.css`, `tools/simulate.mjs` and `test/expansion37.test.js`.

### Findings and root fixes

- **Concentration had a cost but no payoff.** The Constellation's marginal
  correctly penalized head purchases that lifted the band bar over lit stars,
  leaving post-Confluence concentration as an unpaid sacrifice. The Meridian
  crowns the brightest running tier and spills `1 + depth` into all Aether, so
  the ladder has two priced shapes: spread-for-stars and concentrate-for-crown.
- **The crown cannot be stored, and the flag can be lost.** Both the Apotheosis
  counter and every Luminary record are wiped by Zenith, which in the 24-hour
  run fires in the same action batch as the first Apotheosis. The first full run
  exposed this: a first crown at 16 h 09 m followed immediately by a re-locked
  layer with 0 levels. `apotheosis` now sets `unlocks.meridian` at the instant
  it is earned, and deserialization accepts that flag as evidence (the Vigil
  precedent). A forged level claim with no counter, record or flag is still
  cleared.
- **Marginal honesty, including count ties.** `meridianMarginal` prices a unit
  that takes the crown from a shallower tier as a gain and a shallower peak
  dethroning a deeper crown as a loss; `genMarginalAether` multiplies it in.
  The frame-budget fast path was tightened from `<=` to `<` so a deeper stack
  winning a count tie (the first maximum wins ties) is not skipped.

### Orphans, duplicates and frame budget

- Export sweep across `js/` against `js/`, `tools/` and `test/`: no
  unreferenced exports; all 10 new engine exports are consumed by UI, main,
  simulator or tests.
- CSS `data-layer` sweep: every layer selector in `css/style.css` matches a
  value the UI emits; `--meridian-deep` was removed as an unused token before
  shipping.
- No new full-DOM path: the panel rides the existing slot patcher, the crown
  line is a string on the existing generator row, and the header tile is one
  class toggle per frame.

### Verification

`npm test` 769/769; `node --check` and `git diff --check` clean; `--fast`
simulation exit 0 with five new invariants `true`; default 24-hour run crowns
tier 0 at depth `1.49K`, charges 5/5 levels, carries `×15.90` and reaches
`aether/s` `1.476e6905` against `1.849e6904` in the matched `SIM_MERIDIAN=0`
control, with identical deep milestones and lifetime `3.319e8019`.

## Expansion 37 — Aetheric Constellation and the pattern priced

*Second view of the same findings recorded in `FIELD_REPORT.md`; the field report
stays the single canonical caveat ledger.*

### Read before wiring

Repo tree and file sizes, `package.json`, `ARCHITECTURE.md` (full),
`FIELD_REPORT.md` (head through the Expansion 33 open items), `README.md`,
`js/config.js`, `js/engine.js` (production helpers, milestone ladder,
`globalMult`, `aetherPS`, `tick`, `createState`, `resetRun`, deep gain/action
pairs, unlock and reset registries, automation), `js/state.js` (version history,
migrations, serialize, deserialize/sanitize), `js/decimal.js` + `js/format.js`
(surface), `js/ui.js` (registries, generator rows, Vigil panel, badges, header
rail), `js/main.js`, `index.html`, `css/style.css`, the simulator and the
existing expansion/UI suites.

### Findings and root fixes

- **The ladder had no priced shape.** Every permanent layer multiplied output by
  *how much* was bought; none priced *where* it was bought. The Constellation
  makes membership (a count band around the brightest tier) and stack depth the
  two inputs of a single global multiplier, so routing decisions inside a run
  finally have a visible price.
- **A pattern that cannot be bought.** Stars are derived from live counts, so a
  reset darkens the sky and no save field can assert one. Only the Lens ladder is
  persisted, and sanitization refuses it without the Confluence counter or the
  lifetime Aeon record (a forged disclosure flag no longer suffices).
- **Marginal honesty.** `constellationMarginal` prices a unit that lifts the band
  bar over a lit star as a loss, and is carried by `genMarginalAether` so relays
  and the simulator cannot pretend the firmament is free. A fast path returns `1`
  for provably weight-neutral units, keeping the 10 Hz relay loop at one bounded
  scan.
- **Ledger correction.** The Expansion 36 24-hour lifetime column (`1.661e8020`
  etc.) does not reproduce: the same commit re-run in a clean worktree prints
  `3.319e8019` while reproducing its `aether/s` `8.390e6899` exactly. Recorded in
  the field report rather than silently carried forward.

### Orphans, duplicates and frame budget

- Export sweep across `js/*.js` against `js/`, `tools/` and `test/`: no
  unreferenced exports.
- CSS `data-layer` sweep: every layer selector in `css/style.css` matches a value
  the UI emits; no stranded selectors were found, and the new layer uses tokens
  instead of a duplicated block.
- No new full-DOM path: the panel rides the existing slot patcher, the star rail
  is a static string per render, and the header tile is a single class toggle.

### Verification

`npm test` 742/742; `node --check` and `git diff --check` clean; `--fast`
simulation exit 0 with four new invariants `true`; default 24-hour run reaches
30/30 stars, 5/5 lenses and `aether/s` `1.849e6904`, with matched policy and
base-commit controls recorded in `FIELD_REPORT.md`.

## Expansion 36 — Aetheric Vigil and the Zenith entry-gate root fix

### Read before wiring

Repo tree, package manifest, all four living documents, `config.js`, `engine.js`
(production, `globalMult`, `aetherPS`, `tick`, `createState`, `resetRun`, the
sixteen deep gain/action pairs, unlock and reset registries, automation),
`state.js` (version history, migrations v31-v34, serialize, deserialize and
sanitize), `format.js`, `decimal.js` (surface), `ui.js` (registries, reset-row
rendering, records, header rail, row/gauge helpers), `main.js` action map,
`index.html`, `css/style.css`, the simulator and the existing expansion/UI
suites. This file is a second view of the same findings recorded in
`FIELD_REPORT.md`; the field report stays the single canonical caveat ledger.

### Findings and root fixes

- **Zenith entry gate was mis-scaled against its own documentation.** The 24-hour
  run pays `1.78e20` lifetime Luminaries at the first Apotheosis; the shipped
  `1e24` entry gate was therefore roughly ×5.6e3 away and demanded several more
  Apotheosis cycles, each 36 orders of Aeons deeper. The retune to `1e21`
  restores the intended one-rung gap (×5.62) without touching any exponent, so
  `(1/10) × 10 = 1` and every threshold-derived reward are unchanged.
- **The new layer must not be spendable one rung early.** Thunder pays and is
  spent only on Apotheosis and deeper, so the `Unbinding → Realization →
  Confluence → Apotheosis` burst that this build performs inside one automation
  pass cannot burn the watch below the payout it was gathered for.
- **A free multiplier is not a mechanic.** The watch is bought with Aether
  (dim to ×0.4), capped, and consumed by the payout; the dim scales with the same
  watch, so parking in the dark costs more production than the Thunder returns
  (measured: parked arm ends at `3.3e8019` lifetime Aether vs `1.66e8020`, with
  identical deep timing).
- **`claimVigil` ordering.** Inserted first ahead of the `gain.lte(0)` guard,
  which would have spent a watch on a reset that never fired. It now runs only
  after the payout is fixed and non-zero.

### Save, UI and simulator audit

- **v35 → v36** adds `watch` (run-scoped seconds, clamped to the cap), the
  `vigilLit` 0/1 flag and the permanent `umbral` counter; `migrateV35` adds all
  three at zero and touches no relay slot. Deserialization clears the layer when
  there is no Realization/Nova/flag evidence, so a forged watch, lit flag or
  `umbral` record can never pay Thunder.
- `js/ui.js`, `js/main.js`, `index.html` and `css/style.css` add the locked
  teaser, the gauge/dark-watch row, the Nightfall record row, a header tile with
  a dark-state class, the Permanent navigation entry and badge, `light-vigil` /
  `break-vigil` actions with toasts, `--vigil`/`--vigil-dark` tokens, a scoped
  row treatment, a composited shimmer and a `prefers-reduced-motion` block. The
  reset panel now prints the Thunder that the displayed payout already includes.
- `tools/simulate.mjs` lights and breaks the vigil through the real engine
  actions, estimates the next deep gate's time-to-close from its own continuous
  log-growth (rejecting ≥10-order payout jumps), and reports the watch, ceiling,
  Nightfall tier, claims, peak Thunder, the next deep gate and the Zenith gate.
  `SIM_VIGIL=0` is the matched control; `SIM_VIGIL_LOOKAHEAD` sets the window.

### Verification

- `npm test`: **718 passed, 0 failed, 0 skipped** (~9.5 s), including the new
  `test/expansion36.test.js`. The five older suites that asserted a hard
  `SAVE_VERSION === 35` now assert `>= 35` (round-trip assertions read
  `C.SAVE_VERSION`), because those checks were about their own migration epoch,
  not about freezing the version forever.
- `node --check` on every changed file and `git diff --check`: clean.
- `npm run simulate -- --fast`: exit 0, every Vigil invariant `true`.
- Default 24-hour run: **Zenith #1 at 16 h 09 m**; the newest layer was lit at
  6 h 29 m, held at the 300 s cap, and paid exactly one ×8 Thunder reset.
  `SIM_VIGIL=0`: **0 Zeniths**, lifetime Luminaries `1.78e20`, short ×5.62.
- No `NaN`, `Infinity` or `undefined` in either log.

### Open items

- Eternity through Loom remain beyond 24 h in both arms; the matched control and
  the shortfall math are recorded in `FIELD_REPORT.md` with an Expansion 40
  sunset.
- The Vigil is intentionally manual (no relay); automating it would delete the
  timing decision that is the mechanic.
- Inherited simulator DOM-rebuild and deep-route preparation items remain open.

---

## Expansion 35 — Imprint Vault and bounded Tether pricing

### Read before wiring

Re-inspected the configuration, engine, state migration/sanitization, UI registries and panel rendering, browser action map, static header/CSS, simulator policy and diagnostics, existing expansion/UI/boot tests, and the living documentation. The existing Decimal, reset, relay and row-patch patterns were reused. No historical relay slot or reset rung was changed.

### Findings and root fixes

- The first Vault draft could trust its own persisted discovery flag or positive ledger as evidence. That allowed a hand-edited save to fabricate a permanent multiplier without a Convergence. Discovery now uses current Convergence, the independent persistent Axioms record, or a deeper-reset counter in older saves; a Vault-only flag/ledger is repaired on load. The Axioms record survives Unbinding, and `converge()` persists it immediately so an immediate deeper reset cannot erase the evidence before the next frame.
- The first Tether Aether price still imported target unit cost and predecessor exponential count depth. Both prices now use the same bounded predecessor-step benefit driver: Aether `1e6 × (1e3)^steps × 2^(i−1) × 100^level`; Resonance `1e4 × (1e4)^steps × 2^(i−1) × 100^level`. Target stack depth no longer changes either price, while deeper predecessor milestones still increase both.
- The Vault ledger is derived from `vault`, not saved as a second drifting currency. The next reward is threshold-derived with exponent `1/3`; lifetime Imprints are the geometric sum and the global multiplier is `(1 + lifetime)^3`. The ledger cache is bounded and keyed by the immutable event counter.

### Save, UI and simulator audit

- **v34 → v35** adds `vault: 0` and `imprintReady: 0` without moving relay flags. Serialization round-trips both. Deserialization clamps the counter, accepts only a 0/1 slot, and clears Vault discovery/ledger/slot when there is no Convergence/Axioms evidence. Immediate Convergence→Unbinding and post-Unbinding discovery are covered by tests.
- `js/ui.js`, `js/main.js`, `index.html`, and `css/style.css` add the locked/armed/progress panel, header tile, Records row, Permanent navigation and affordability badge, `buy-imprint` action/toasts, and `--imprint` styling. The Tether hint now states the shipped bounded-step formulas rather than the old target-stack rule.
- `tools/simulate.mjs` uses real `E.buyImprint` calls, records conversion times and the next Resonance gate, reports Tether eligibility/prices, and checks the exact threshold/reward/geometric-sum invariant. `SIM_IMPRINT=0` disables only manual conversions; `SIM_OVERDRIVE=0` zeroes heat every sub-tick.

### Verification

- `npm test`: **696 passed, 0 failed, 0 skipped** in about 8.0 s. `test/expansion35.test.js` covers migration, older deep-save discovery, deep-reset persistence, immediate Convergence→Unbinding, exact ledger values, atomicity, multiplier carriage, save round-trip and tamper repair, extreme finite values and the counter limit, Tether price invariance/steepening, UI codename hygiene, and Vault UI states. Existing Tether and save-version tests were updated to the shipped contracts.
- Syntax checks and `git diff --check`: clean. The 900-second smoke simulation exited 0 with the Vault ledger and Tether stagnation probes both `true`.
- Genuine default 24-hour run: exit 0; lifetime Aether `1.661e8020`, 879 Convergences, **18 Vault conversions** (first 1 h 35 m), **87/87 Tether levels** (first 1 h 48 m), and Apotheosis #1 at **16 h 09 m**. Final Vault gate: event 18 needs `1.000e222` Resonance against `2.438e213` banked.
- Matched `SIM_OVERDRIVE=0` 24-hour run: exit 0; lifetime `8.299e8019`, 879 Convergences, the same **18 conversions** and **87/87 Tethers**, Apotheosis #1 at **16 h 09 m**, peak heat 0.
- Matched `SIM_IMPRINT=0` 24-hour run: exit 0; lifetime `3.817e7784`, 874 Convergences, **zero conversions**, **87/87 Tethers**, Apotheosis #1 at **16 h 17 m**; Unbinding #1/#2 were 2 h 59 m/4 h 36 m versus 2 h 51 m/4 h 28 m with the Vault.
- All three 24-hour arms reported the Vault ledger invariant and Tether value-per-price probe as `true`, with no `NaN`, `Infinity`, or `undefined`. **Zenith through Aetheric Loom remained at zero in every arm**; the 24-hour deep-gate outcome is therefore explicitly not a pass for those layers.
- A supplementary six-hour greedy Tether A/B reached 87/87 levels with displayed lifetime `3.704e4089` versus `2.971e4090` with `SIM_TETHER=0`; reset timings matched. The paired deliberate-policy runs produced the same displayed values. This is recorded as an inconclusive lifetime result under the historical greedy/Decimal accounting caveat, not as proof of Tether superiority. Exact engine output and price tests remain the mechanic-level validation.

### Open items

- Zenith-through-Loom remains beyond the 24-hour window in all arms and needs a later deep-ladder balance review.
- Vault conversion remains intentionally manual/reset-gated; no Vault relay was added. Simulator policy differences are reported as ablation outcomes, not hidden as engine failures.
- Tether lifetime superiority is not established by the supplementary greedy A/B; revisit simulator policy/accounting before tuning the shipped price/output contracts.
- Inherited DOM rebuild and deep-route preparation policy items remain separate open work.

---

## Expansion 31 — Aetheric Prisms (previous)

### Read before wiring

Re-inspected the configuration, engine, state migration, UI/action map, static
resource rail, CSS, simulator, existing expansion tests, UI/boot tests, and the
four living documents. The existing Decimal, reset, relay and row-patch
patterns were reused. No historical relay slot or reset rung was changed.

### Pre-implementation findings

- The inherited simulator could spend the first Nova on a Nova-funded relay
  before an adjacent generator pair existed. The new simulator policy reserves
  that first Nova only while no Prism level is installed, then uses real
  generator/route/purchase functions after automation.
- A route purchased before a simulator reset can be empty by the next sample.
  Flow telemetry therefore samples immediately before `tick`, not after
  automation; the final post-reset zero-flow snapshot is not treated as proof
  of either production or failure.
- A selected but uncharged route, and an installed route whose tiers were
  wiped, must report zero output. The UI now labels both states instead of
  showing hypothetical flow as actual production.
- Installed deep routes must remain visible after a reset. Only never-installed
  ineligible links are collapsed into the next-route teaser.

### New mechanic and numerical audit

`prisms` is a permanent `GEN_COUNT` track with inert index zero; `prismRoute`
is one persisted active link (`1…29`, default `1`). The active route diverts
`0.2` of raw source Flux and converts it at the target base Aether/Flux ratio
(or the documented `1` fallback) × `1 + 0.25 × level`. The converted raw Aether
is added before `globalMult`; diverted raw Flux is subtracted before existing
Flux modifiers. Only one route produces, and both adjacent tiers must be
running.

The next level costs `target.baseCost × GEN_COST_MULT^GEN_MILESTONE_FIRST ×
1e3 × (1e6)^L` Aether and `10^L × 2^(i−1)` Novae. Both are checked before
either is charged. Fixed ladder-origin Aether pricing avoids importing a deep
tier's current unit surcharge. Linear conversion against geometric Aether and
Nova prices gives falling value per price; the simulator probes five links at
three depths and forty levels per curve and reports `true`.

### Save migration and UI audit

- **v30 → v31** adds empty `prisms` and `prismRoute` fields without touching
  relay flags. Serialization round-trips both; loading clamps hostile levels
  and routes, zeroes index zero, and prunes fabricated levels without
  Realization/Nova/disclosure evidence.
- The first Realization/Nova evidence reveals the persisted `prisms` unlock.
  There is no new reset rung, shop, or relay.
- `js/ui.js`, `js/main.js`, `index.html`, and `css/style.css` add the panel,
  header tile, Records row, navigation badge, Route/Charge actions, and
  `--prism` color. Dormant installed routes remain visible and explicitly show
  zero current output until both tiers return.

### Verification

- `npm test`: **653 passed, 0 failed, 0 skipped** in about 6.3 s.
- `test/expansion31.test.js`: **11 tests** covering defaults, inert index zero,
  unlock disclosure, eligibility, exact prices, atomicity, active-route
  conversion, real tick integration, reset persistence, value stagnation,
  v30 migration, round-trip and hostile-save sanitization.
- UI tests cover the uncharged zero-flow display and dormant installed route;
  boot tests cover the new save fields. `git diff --check` is clean.
- Default 24-hour simulation: exit 0 in about **64 s**, lifetime Aether
  `2.009e7696`, 860 Convergences, 30/30 generator tiers, 25/49 unlock flags,
  first Prism charge and positive flow at **6 h 58 m**, **452 levels across
  29/29 links**, 416 positive-flow one-second ticks, peak raw `3.824e286`
  Aether/s. Realization #2/Confluence #1/Apotheosis #1 remained at
  `16 h 37 m`/`16 h 37 m`/`16 h 38 m`; Firmaments and Loomshards stayed `0`.
- Matched `SIM_PRISM=0` control: exit 0 in about **63 s**, lifetime Aether
  `1.004e7696`, the same 860 Convergences and recorded Realization/Confluence/
  Apotheosis milestones, zero Prism levels and no positive flow. Relay
  ownership, Tether/Breach levels and Convection's 1050-level total matched;
  conduit totals differed (**131559 vs 131646**), as did Convection
  depth/strongest (**1356.7 / ×475.859766660147 vs 1358.8 /
  ×476.597290149524**). The approximately 2× lifetime difference is recorded
  as an outcome of the two simulator policies, not hidden or described as a
  pacing failure. The complete-route preparation policy is still an open
  balance-policy item, so this is not a mechanic-only causal estimate.
- No `NaN`, `Infinity` or `undefined` appeared in either 24-hour log. Every
  stagnation probe, including `prism value per level falls`, reported `true`.

### Open items

- Zenith-through-Loom remains beyond the 24-hour window in both arms.
- Prism eligibility is intentionally run-scoped: permanent levels survive a
  reset, but production pauses while an adjacent tier is absent. Continuous
  24-hour Prism output is not claimed.
- Tether breadth and the inherited 400 ms DOM rebuild gap remain separate open
  items; this expansion does not claim to close them.

---

## Expansion 30 — Growing Breach (previous)

### Read before wiring

Re-inspected `package.json`, `ARCHITECTURE.md`, `README.md`, `AUDIT.md`,
`FIELD_REPORT.md`, `js/decimal.js`, `js/format.js`, `js/config.js`,
`js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`,
`css/style.css`, `tools/serve.mjs`, `tools/simulate.mjs`,
`test/relay-fixtures.js`, `test/expansion24.test.js`,
`test/expansion25.test.js`, `test/expansion29.test.js` and `test/ui.test.js`.
The v29 24-hour control was copied out before any edit
(`/tmp/control-24h-v29.log`) and reproduces the stalled state this expansion
resolves: Anchors `1/3`, Tethers `0/87`, lifetime `1.278e7434`. The server's
`fileURLToPath` handling and localhost logging are untouched.

### Pre-implementation sweep

- **Orphan scan (scripted).** Every export in `js/*.js` cross-referenced
  against modules/tests/tools/HTML: **zero unreferenced exports**. Every CSS
  `#id`/`.class` selector against `js/ui.js`, `js/main.js`, `index.html`:
  **zero stranded selectors**. Every literal `data-action` has a handler in
  `js/main.js`: **zero unhandled**. Every header/DOM id referenced from JS
  exists in `index.html`: **zero missing**.
- **Root-cause diagnosis before constants.** The v29 open item blamed
  Resonance alone; measured price-vs-bank trajectories disproved it. The
  Anchor Resonance half is short at 120 m (price `3.095e29` vs bank
  `5.698e28`) but affordable by 150 m, while the Aether half
  (`weaveAether × 1000^anchors`) stays ~`1e3500` ahead of run income through
  24 h. Tether Resonance, priced from the target's Aether unit cost, needs
  ~`1e65.8` against a `1e28.6` bank at the first eligible link — a `12^count`
  deep-stack surcharge imported into the wrong currency.
- **Two candidate Anchor prices were measured and rejected** before settling:
  the inherited weave anchor (the wall itself) and the tier's *current* unit
  cost (a 4000-deep tier-0 stack prices its next unit near `12^4000` — the
  same wall in another currency). The shipped anchor is the ladder origin.
- **Parallel edits to one file clashed mid-run** and silently dropped a few
  simulator/UI lines (the `BREACH` flag declaration, the manual bot block,
  the decay sign). All were reapplied sequentially and re-verified with
  `grep` + a full `npm test`; recorded here so the pattern is not repeated.

### Root fixes (no softcap added)

- **Anchor** (`anchorCost`): `baseCost(k−1) × GEN_COST_MULT^GEN_MILESTONE_FIRST
  × MULT^k` — the tier it shifts, at the ladder origin. The benefit is a
  bounded constant-factor shift of the milestone origin, so the origin is
  the curve that bounds it. Proven invariant by test: identical price at
  0 weaves/shallow stacks and at 400 weaves / 4000 units / 500-level stacks.
- **Tether Resonance**: `1e4 × (1e4)^steps × 2^(i−1) × 100^level` — priced
  from predecessor milestone steps (the benefit driver), immune to weave
  depth and target stack by test. The Aether half keeps target unit price ×
  predecessor `1.15^count` (the honest exponential throttle on a
  linear-in-steps benefit). `4^weaves`, `2^weaves` and the `1000^anchors`
  inheritance are deleted from `js/config.js` and `js/engine.js`.
- **Breach throttle** is its own: geometric Resonance (×100/level) and an
  Aether half carrying `lifetimeEssence^(1 − 0.9^L)`. The exponent saturates
  toward 1, so the Aether ratio per level is always ≥ 100×; Essence leverage
  cannot grow without bound and the price can never collapse. (An earlier
  draft used the exponent `0.9^L` *falling* toward 0, which would have made
  deep levels cheaper at high lifetime Essence — caught by deriving the
  ratio, fixed to `1 − 0.9^L` before shipping.)

### New mechanic: Growing Breach

A permanent cross-tier field gated by the same two Anchors as Tethers. The
29 conduits share one level `L = Σ breaches[i]`; the field multiplies all
Aether by `1 + 0.05 × L × (1e12 × 100^L)` via `globalMult`. Both prices are
geometric, the effect linear in `L`, so value per price falls at every level
and Essence total (probe: `breach value per level falls: true`). The Breach
Relay (Essence group, before Realization) charges the shallowest conduit one
level per pass out of reserve on Essence (`1e6` banked), Aether (×100) and
Resonance (×20).

### Coupling audit

- `breachMult` folds into `globalMult` only — no tier output reads it
  directly, so generator ranking, Convection depth and milestone math are
  untouched. `genMarginalAether` inherits it through `aetherPS`, keeping
  relay/simulator ranking consistent with production.
- Anchor's new price is stateless (depends only on level), so no cache keys
  the Lattice hot path already owns were disturbed; Tether Resonance reads
  `tetherSteps`, already computed and cached for the multiplier.
- The simulator's Anchor/Tether probes were re-based: Anchor value now falls
  across *levels* (weave depth no longer enters its price), Tether value
  falls across levels and predecessor depth. All probes report `true`.

### Save migration

- **v29 → v30** adds `breaches` (length `BREACH_COUNT`, zero by default) and
  the Breach Relay, inserted in the Essence group immediately before
  Realization.
- The v29 relay layout is frozen as 30 explicit IDs in
  `test/relay-fixtures.js`; `migrateV29` maps flags by identity into the
  31-ID current layout. Loom keeps the final slot, Realization keeps the
  final legacy slot, and every historical flag is asserted by ID in
  `test/expansion30.test.js`.
- `serialize` writes the array; `deserialize` clamps each entry to
  `BREACH_MAX_LEVELS` through `safeArr` and, without the two-Anchor
  prerequisite, zeroes the levels and the relay flag (Anchors are permanent,
  so the current prerequisite is the correct post-reset test).

### UI audit

- `EXPANSIONS` gains Growing Breach (after Convection); `HEADER_FIELDS`
  gains the `breach`/`breachSub` tile (hidden until earned, shown after
  Convection in unlock order); `PERMANENT_ORDER` gains `breach` after
  `convection`; the Permanent section badge counts an affordable Breach.
- The panel reuses `row()` for the locked teaser, the installed-field row
  (dual price, live Essence exponent) and both conduit rows; only charged
  conduits plus one dormant tease render. `buy-breach` is handled in
  `main.js` and charges the shallowest conduit, mirroring the relay.
- CSS adds one custom property (`--breach`) and the standard
  `.res.breach` / `.row[data-layer="breach"]` rules. No new listeners, no
  new formatter (the one `Decimal` import bug the UI test caught is fixed by
  importing from the existing `js/decimal.js`). The expansion number never
  renders in the UI (asserted).

### Verification

- `test/expansion30.test.js`: 15 tests — field defaults, two-Anchor gating
  and persistence across resets, locked no-purchase contract, exact
  Resonance/Essence-exponent price contract at levels 0–1, multiplier
  formula and exact `globalMult` carriage, atomic dual charging, falling
  value per price across levels and Essence totals, Anchor weave/depth
  invariance, Tether weave/stack invariance, relay placement and both
  reserve directions, v29 → v30 identity migration (unit and end-to-end),
  save round-trip, unearned pruning, hostile-counter clamping.
- `test/expansion24.test.js` / `test/expansion25.test.js`: Anchor and Tether
  price contracts rewritten to the root-fixed formulas (the old assertions
  pinned the coupled curves themselves).
- `test/ui.test.js`: one new test — locked teaser, header tile appearance,
  single-dormant-tease discipline, Charge action, purchase moving header
  and rows together, no iteration label.
- `npm test`: **640 passed, 0 failed, 0 skipped** (624 baseline + 15 new + 1 UI).

### Balance record

| Run | Wall clock | Breaches | Anchors | Tethers | Lifetime Aether | Rungs |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| v29 control (pre-edit) | — | — | `1/3` | `0/87` | `1.278e7434` | 834 Conv, 1 Realize, Apotheosis @17 h 17 m |
| `npm run simulate` (default) | 79 s | `102`, first @1 h 53 m | `3/3` | `12/87`, first @1 h 53 m | `1.004e7696` | 860 Conv, Unbind #1 @3 h 20 m, Confluence @16 h 37 m |
| `SIM_BREACH=0` (matched ablation) | 74 s | `0` | `3/3` | `13/87` | `2.096e7441` | 839 Conv, Unbind #1 @3 h 52 m, Confluence @17 h 10 m |

The Breach is worth ~`10^255` lifetime Aether at the day horizon in the
default policy; the ablation proves the Anchor/Tether root fixes stand
without it (Anchors `3/3`, Tethers `>0` in both arms) and that every other
delta is the Breach's own effect. No rung is skipped: reset counts are
identical or earlier, never bypassed.

### Open items

- **Zenith-and-deeper resets / Loom beyond 24 h.** Firmaments and
  Loomshards remain `0` in all three runs above — the pre-existing multi-day
  deep-ladder pacing, unchanged by this expansion. Recorded openly in
  `FIELD_REPORT.md`; not a silent caveat.
- **Tether breadth is eligibility-bound.** With prices fixed, links still
  need both adjacent tiers fielded plus a predecessor milestone; the default
  bot now fields that setup with a real purchase, but deep tiers sit at one
  unit for long stretches, so 4–5 of 29 links are linkable at a time.
- **DOM rebuilds.** Unchanged: panel HTML regenerates on the 400 ms render
  and only changed rows patch in. Known gap, not a completed item.

## Expansion 29 — Aetheric Convection (previous)

### Read before wiring

Re-inspected `package.json`, `ARCHITECTURE.md`, `README.md`, `AUDIT.md`,
`FIELD_REPORT.md`, `js/decimal.js`, `js/format.js`, `js/config.js`,
`js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`,
`css/style.css`, `tools/serve.mjs`, `tools/simulate.mjs`, `test/relay-fixtures.js`,
`test/expansion28.test.js` and `test/ui.test.js`. `ARCHITECTURE.md` was the
living map for the run and is updated at the end of this section's work. The
server's `fileURLToPath` handling and localhost logging are untouched.

### Pre-implementation sweep

- **Orphan scan (scripted this time, not eyeballed).** Every `export function` in
  `js/*.js` was cross-referenced against the other modules, the tests, the tools,
  and `index.html`: **zero unreferenced exports**. Every CSS `#id` and `.class`
  selector was cross-referenced against `js/ui.js`, `js/main.js` and
  `index.html`: **zero stranded selectors**. Every literal `data-action` in
  `js/ui.js` has a handler in `js/main.js` (the only unmatched names are the
  `buy-${track}` template families that are assembled at runtime).
- **Historical fixtures were reaching into the live registry.**
  `test/relay-fixtures.js` now holds frozen literal layouts for v10–v19, v25, v27
  and v28; inserting a relay into `C.RELAYS` can no longer silently rewrite a
  historical migration fixture.
- **A historical test asserted a version, not an outcome.**
  `test/expansion28.test.js` asserted `back.v === 28` after `deserialize`, which
  is false by construction once the chain lands on a newer `SAVE_VERSION`. It now
  asserts `back.v === C.SAVE_VERSION` plus the outcome (Loom owns its flag,
  Harmonics starts off), so every future save version cannot break it again.
- **The ablation knob was not a matched control.** `SIM_CONVECTION=0` disabled the
  bot's manual Convection purchases but still let it buy the Convection Relay, so
  the "without Convection" run was not actually without Convection. The bot now
  skips that relay under the knob, which is what makes the A/B below honest.
- **Verb consistency.** The new purchase action shipped as "Cool"; every other
  layer uses a verb tied to its mechanic (Charge, Tune, Link, Weave), so it is now
  **Stoke**, including the three toasts.
- **Header rail order.** The new tile was inserted between Lattice and Tethers;
  it now sits after Tethers, matching the order the layers actually unlock in.

### New mechanic: Aetheric Convection

A permanent, per-tier amplifier paid for **depth** — the Upgrade/Conduit stack
that already prices a tier's next unit. Geometry:

```text
depth(i) = log10(1 + UPG_POWER^upgrades(i) x conduitPower(i)^conduits(i))
output(i) = ... x (1 + CONVECTION_POWER x level(i) x depth(i))
```

| Constant | Value | Role |
|---|---|---|
| `CONVECTION_POWER` | `0.01` | Lift per level per unit of depth |
| `CONVECTION_AETHER_BASE / _MULT` | `1e6` / `1e6` | Aether price = `genUnitCost(i) x base x mult^level` |
| `CONVECTION_RESONANCE_BASE / _MULT` | `1e8` / `1e6` | Resonance price = `base x mult^level` |
| `CONVECTION_MAX_LEVELS` | `1e6` | Tamper clamp for the array |
| `CONVECTION_RELAY_RESERVE` / `_LEVELS` | `100` / `1` | Reserve multiple on both banks, levels per automation pass |

- Depth is evaluated in log space (`log > 15` keeps the log itself), so a
  4000-level Conduit stack costs one multiplication and cannot reach `Infinity`;
  shallow stacks are evaluated exactly so the panel and tests can check them.
- The Aether half is anchored to `genUnitCost(i)`, so a level is always priced
  against the ladder it amplifies and follows the deep ladder forever.
- Both prices are geometric (`1e6^level`), the effect is linear in level and
  logarithmic in depth, so **value per level falls at every depth**. No softcap,
  no second multiplier stacked to hide a curve: levels are unbounded and honest.
- `convectionMult` folds into `genAetherOutput` and `genMarginalAether`, so the
  panels, the relays, the simulator and the economy cannot disagree. It returns
  a shared `D(1)` for the (common) zero-level case, so the 30-tier hot path pays
  nothing until the layer is earned.
- Gated by the first Realization (`realize > 0 || novaTotal > 0 || novae > 0 ||
  unlocks.convection`); the deserializer clears levels and relay ownership
  without one of those proofs.

### Save migration

- **v28 → v29** adds `convection` (length `GEN_COUNT`, zero by default) and the
  Convection Relay, inserted in the Nova group immediately before Realization.
- The v28 relay layout is frozen as 29 explicit IDs; `migrateV28` maps flags by
  identity, so Loom keeps the final slot and Realization shifts from index 27 to
  28 **with its flag intact** (asserted directly in `test/expansion29.test.js`).
- `serialize` writes the array; `deserialize` clamps each entry to
  `CONVECTION_MAX_LEVELS` through `safeArr` and drops unearned claims.

### Verification

- `test/expansion29.test.js`: 12 tests — unlock gating (including the Nova-bank
  proof), locked no-quote/no-purchase contract, exact shallow depth versus the
  log-space deep path, linear-in-level-and-depth multiplier, per-tier isolation of
  the output lift, monotone price growth with falling value per Aether across 20
  levels, atomic dual-currency charging in both failure directions, cap and
  hostile-counter clamping, the relay's group placement and reserve behaviour
  (both directions), the v28 → v29 migration with identity flag remap, save
  round-trip, and pruning of an unearned flag/levels.
- `test/ui.test.js`: one new test — locked teaser, header tile + chip appearance,
  single-dormant-tease discipline, the Stoke action, and a purchase moving the
  header and the row in the same render.
- `npm test`: **624 passed, 0 failed, 0 skipped** (611 baseline + 12 new + 1 UI).
- Default 24-hour run: exit 0 in **87 s** wall-clock (ablation run 89 s).

### Balance record

| Run | Wall clock | Convection | Lifetime Aether | Rungs |
| --- | ---: | ---: | ---: | --- |
| `npm run simulate` (default) | 87 s | `1050` levels, `35`/tier, first at 7 h 37 m | `1.278e7434` | 834 Convergences, 1 Realization, 1 Apotheosis |
| `SIM_CONVECTION=0` (matched control) | 89 s | `0` | `1.349e7429` | identical rungs and counters |

The layer is worth roughly 10^5 lifetime Aether at the 24-hour horizon and buys
no rung the control did not reach: it accelerates, it does not skip. Both runs
report `convection value per level falls: true`; no NaN, Infinity or negative
balance appears in either log.

### Open items

- **DOM rebuilds.** Unchanged from the previous expansions: panel HTML is
  regenerated on the 400 ms render and only the changed rows are patched into the
  DOM. The full-rebuild guard remains a known gap, not a completed item.
- **Tethers remain unexercised (0/87).** The bot's greedy policy never links a
  Tether inside 24 hours; this is a pre-existing bot/tuning gap tracked in
  `FIELD_REPORT.md` and is not caused by Convection (the control run reports the
  same `0/87`).

## Expansion 28 — Aetheric Harmonics

### Read before wiring

Re-inspected `package.json`, `ARCHITECTURE.md`, `README.md`, `AUDIT.md`,
`FIELD_REPORT.md`, `js/decimal.js`, `js/format.js`, `tools/serve.mjs`,
`index.html`, `js/main.js`, `js/config.js`, `js/state.js`, `js/engine.js`,
`js/ui.js`, `css/style.css`, `tools/simulate.mjs`, `test/boot.test.js`,
`test/expansion27.test.js`, `test/ui.test.js`, and the relay/shop fixtures in the
earlier expansion tests. The server's `fileURLToPath`, `0.0.0.0` binding and
localhost logging were left untouched.

### Findings and fixes

1. **Orphan sweep.** A full export/DOM/CSS/action scan found no unreferenced
   exports, no stranded CSS selectors, no unused DOM IDs and no `data-action`
   missing from `main.js`. The one genuinely dead symbol left from Expansion 27
   (`MODS_CACHE`, a cache object that nothing ever read or wrote) was excised.
2. **Expansion 27 root mismatches repaired.**
   - `capacitorMult` used a binary `steps = milestoneMult === 1 ? 0 : 1`; it now
     uses the real `genMilestoneSteps`, so the documented
     `1 + CAP_POWER × level × (1 + steps)` is exact at every count.
   - `buyCapacitor` subtracted both currencies directly; it now goes through the
     shared `charge` path like every other dual-currency purchase.
   - `genMarginalAether` omitted the tier's Capacitor multiplier while
     `genAetherOutput` included it, so the relays and the simulator mis-ranked
     generators on charged tiers. The marginal now inherits `capacitorMult` and
     matches `genAetherOutput`.
   - The Capacitance panel printed a bogus `levels / (GEN_COUNT ×
     GEN_MILESTONE_MAX_STEPS)` denominator for an unbounded track; it now prints
     the installed level count.
   - The Capacitance balance comment claimed tier-anchored prices; the engine's
     flat `CAP_AETHER_BASE / CAP_FLUX_BASE` geometric prices are the shipped
     behaviour, so the comment now describes them.
3. **Relay placement.** The Harmonics Relay is inserted at the head of the
   Resonance purchase group. Loom must stay the final slot and Realization the
   final legacy slot, so appending was not an option; `migrateV27` remaps the
   frozen 28-ID v27 layout by identity instead of trusting shifted indices.

### New mechanic: Aetheric Harmonics

A global field layered above Capacitance. Every installed Capacitor level
raises a **Harmonic Order** (`Σ level × (1 + that tier's milestone steps)`);
three Resonance tracks (Chord, Overtone, Cadenza) multiply *all* Aether by
`1 + HARMONIC_POWER × Order × Σ harmonic levels`.

| Constant | Value | Role |
|---|---|---|
| `HARMONICS_UNLOCK_CAPACITORS` | 1 | Revealed by the first charged Capacitor |
| `HARMONIC_POWER` | 0.1 | Field strength per Order per Harmonic level |
| `HARMONIC_AETHER_BASE / _MULT` | `1e12` / `1e15` | Aether price per track level |
| `HARMONIC_RESONANCE_BASE / _MULT` | `1e4` / `1e5` | Resonance price per track level |
| `HARMONIC_RELAY_*_RESERVE` | 10 | Aether / Flux / Resonance reserve for the relay |

- Pure number growth: the field is linear in Order and in Harmonic levels, so
  value per price falls monotonically at every level and every weave depth. No
  softcap is introduced; levels are unbounded.
- Flux → Capacitors → Harmonic Order → Aether is a real, auditable chain. The
  Harmonics Relay charges the cheapest affordable Capacitor and tunes one
  affordable Harmonic per pass, always out of reserve.
- Gated by `capacitorLevels >= 1`; the deserializer clears Harmonic levels and
  relay ownership on a save with no Capacitor levels.

### Save migration

- **v27 → v28** adds `harmonics` (length `C.HARMONICS.length`, zero by default)
  and the Harmonics Relay. `serialize` writes both. `SAVE_VERSION` is 28.
- The v27 relay layout is frozen as 28 explicit IDs; `migrateV27` maps flags by
  identity so Loom stays final and Realization stays the final legacy slot.

### Verification

- `test/expansion28.test.js`: 11 tests — unlock gating and persisted disclosure,
  exact Order/level arithmetic, the global multiplier and its presence in
  `globalMult`, atomic dual-currency purchases, geometric price growth,
  relay placement invariants, the relay's charge-then-tune reserve behaviour,
  the v27 → v28 migration, save round-trip and anti-tamper pruning, and
  googology-scale finiteness.
- `npm test`: **611 passed, 0 failed, 0 skipped** (599 baseline + 11 new + 1 UI
  disclosure test).
- Default 24-hour run: exit 0 in ~9 m 30 s wall-clock. First Capacitor and first
  Harmonic both at **1 h 37 m**; final `harmonics 43,43,43`, `order 2652`,
  `mult ×34211.8`; 2652 Capacitor levels; 834 Convergences; 30/30 generator
  tiers; lifetime `1.349e7429`; unlock flags `21/46`; every stagnation probe
  `true`, including the new `harmonic value per level falls: true`. No `NaN`,
  `Infinity` or negative balances.

### Balance decision

No curve retuning and no bot-policy change were needed: the first Capacitor
lands at 1 h 37 m under the existing policy, so Harmonics opens immediately
after and is actively tuned for the remaining ~22 hours. The 24h lifetime
mantissa (`1.349e7429` vs Expansion 27's `2.074e7429`) is the same exponent with
a slightly smaller mantissa — the harmonic sink competes with generator
spending, which is the intended trade-off, not a pacing break.

### Open items

- **DOM rebuilds.** Unchanged from Expansion 24: the panel-string guard skips
  `innerHTML` when the HTML is unchanged, but the HTML is still regenerated
  every 400 ms. Known gap, not a completed item.

---

## Expansion 27 — Aetheric Capacitance (previous)

### Read before wiring

Re-inspected `package.json`, `index.html`, `tools/serve.mjs`, `tools/serve.mjs`,
`js/config.js`, `js/decimal.js`, `js/format.js`, `js/engine.js`, `js/state.js`,
`js/ui.js`, `js/main.js`, `css/style.css`, `ARCHITECTURE.md`, `README.md`,
`AUDIT.md`, `FIELD_REPORT.md`, plus `test/boot.test.js`, `test/ui.test.js`,
`test/expansion25.test.js`, `test/expansion26.test.js`, and the shop/relay
excerpts in earlier expansion tests. The server's `fileURLToPath`, `0.0.0.0`
binding, and localhost logging were left untouched.

### Findings and fixes

1. **Orphan sweep clean.** A full grep over all exports vs all call sites
   found no unreferenced exports, no stranded CSS selectors, no unused DOM IDs,
   and no `data-action` strings missing from `main.js`. The permanent-shop
   wrappers, the `_shop` renderer, and the UI section registry already agree on
   the same shop ids.

2. **Hot-path caching.** The CPU profile of a 1800 s simulation put
   `decimal.js:_cleanExp` at the top of the self-time list, fed by hundreds of
   redundant `D(1.15).pow(n)` calls inside `genStackCostMult`, `genUnitCost`,
   `conduitAetherMult`, `conduitFluxMult`, `genBulkCost`, and
   `tetherPredecessorDepth`. A shared `cachedPow` helper now memoises those
   three exponent patterns behind bounded `Map` caches (`GEN_DEPTH_POW`,
   `CONDUIT_STACK_CACHE`, `GENERATOR_STACK_CACHE`, `MODS_CACHE`); the old
   per-shop `tetherPredecessorDepth` map collapsed into `genDepthMult`.
   Functional behaviour is unchanged; the cache keys are plain integer strings.

3. **Capacitance wiring.** The new layer is pure number growth: a per-tier
   level that multiplies that tier's Aether output by a linear function of
   level and milestone steps. Costs are dual (Aether × 1e12/level, Flux ×
   1e6/level); the effect is linear in both inputs, so value per price falls
   monotonically. Rule 1 also extends count milestones to Flux output via
   `genFluxOutput`. The shop is gated by `weaves >= 25` and enforced at both
   the engine (`capacitanceUnlocked`) and the save layer (`deserialize` clears
   capacitor levels on saves without the prerequisite).

4. **Save migration.** Version 26→27 is a single-step migration that adds a
   zeroed `capacitors` array of length `GEN_COUNT`. The deserialization
   forge-protection block sits immediately after `s.weaves = safeInt(...)` so
   the `capEarned` check sees the migrated weaves, not the default `0`. The
   v26 `expansion26.test.js` assertion `SAVE_VERSION === 26` was loosened to
   `>= 26`; `expansion25.test.js` got the same treatment. The boot-test save
   key list now includes `capacitors`.

5. **Simulator wiring.** Capacitance is bought in `manualPurchases` per pass,
   choosing the tier with the highest `(gain in log10) / (cost in log10)` ratio,
   up to 20 levels per pass. The first-capacitance timestamp and the level
   total are printed at the end of the run. A dedicated stagnation probe
   verifies both the monotonic cost growth and the monotonically falling value
   ratio across 200 levels per tier.

6. **UI section registration.** `capacitance` was added to `PERMANENT_ORDER`,
   `_permanentSections`, `_sectionBadge`, and the dispatch map in `_permanent`.
   The renderer (`_capacitance`) uses `row()` with an `afford` state and
   delegated `buy-capacitor` actions. The section badge lights when any tier's
   capacitor is affordable.

7. **Tests.** Ten new tests in `test/expansion27.test.js` cover the unlock
   gate, per-tier cost and effect, atomic dual-currency purchase, bad-index
   rejection, save round-trip, forge protection, migration, googology-scale
   finiteness, and tier independence. All 599 tests pass (10.1 s).

### 24-hour simulation

Completed with exit 0 in 11 m 28 s wall-clock. Lifetime Aether `2.074e7429`,
835 Convergences, all 30 generator tiers used, 21/45 unlock flags, 353 Lattice
weaves, 3 keystones, 3 cadences, 2 anchors, 2657 capacitor levels across 30
tiers, first capacitor at 1 h 30 m. The new layer is genuinely reached,
unlocked, and actively purchased under the real bot policy. The capacitor
stagnation probe reports `true`.

## Expansion 26 — Aetheric Loom

### Read before wiring

The implementation mapped `package.json`, `index.html`, `tools/serve.mjs`,
`js/config.js`, `js/decimal.js`, `js/format.js`, `js/engine.js`, `js/state.js`,
`js/ui.js`, `js/main.js`, `css/style.css`, and `tools/simulate.mjs`, then inspected
`test/boot.test.js`, `test/ui.test.js`, `test/expansion25.test.js`,
`test/expansion20.test.js`, `test/expansion22.test.js`, reset/migration excerpts
in `test/expansion21.test.js`, and economy excerpts in `test/engine.test.js`.
`README.md`, `AUDIT.md`, and `FIELD_REPORT.md` were read for existing contracts.
`ARCHITECTURE.md` was absent and was created as the living map before logic
changes. The server's `fileURLToPath`, `0.0.0.0` binding, and localhost logging
were left untouched.

### Findings and fixes

1. **Relay migration risk.** The old relay migrations are positional, and the
   new relay must not shift any historical flag. The v20→v21 Lattice step now
   stops at the historical 27-slot layout; v25→v26 uses an explicit 27-ID
   identity map and appends Loom. Historical fixtures name the new identity
   explicitly instead of accidentally constructing a future-length save.
2. **Incomplete effect wiring found in the post-wire review.** The first Loom
   shop draft had Aether and lifetime-multiplier routes but had not yet connected
   Flux, Resonance, Condense, recurrence, or the dedicated Firmament-gain track.
   Those effects now use the same production/reset formulas as the older deep
   shops and have direct output tests.
3. **Numerical test fixtures.** Two new tests initially subtracted `1` from huge
   Decimals; at the engine's 15-significant-digit precision that is a no-op. The
   fixtures now use genuinely insufficient balances, preserving the engine's
   arithmetic rather than hiding a precision bug.
4. **Stale deepest-layer copy.** Firmament is no longer described as the deepest
   reset/currency or the final relay. The README, reset table, relay ordering,
   scaling list, and UI hints now include Aetheric Loom.
5. **Display-name collision.** The historical generator keeps its saved `loom`
   identity but is now rendered as **Infinite Loom Engine**, distinct from the
   **Aetheric Loom** reset. No save migration or generator index changed.
6. **Multiplier and hot-path review.** The Accord Aether track is applied exactly
   once in `globalMult`; an exact-ratio regression test prevents a duplicate
   multiplier. Automation now returns immediately when no relay is owned and
   skips the reset scan when only purchase relays are owned, without changing
   deepest-first blocking whenever a reset relay exists.

### New mechanic and gating

Aetheric Loom is the twentieth reset rung. Its first gate is `1e24` lifetime
Firmaments, its requirement multiplier is `1e288`, and its threshold-derived
reward uses exponent `1/21`; lifetime Loomshards multiply Aether to the 21st
power. The reset wipes the Firmament cycle and lower cycle-local state while
preserving Loomshards, every permanent shop/relay, and Lattice/Tether investments.
Six infinite Loom Edict tracks spend Aether and banked Loomshards atomically.
The Loom Relay uses the existing deepest-first automation and 60-second run-age
floor. Persistent discovery flags keep earned content visible; unearned Loom
claims are repaired on load rather than becoming an unlock bypass.

### Post-wire audit

- Reused the generic shop, reset, relay, formatter, row, gauge, delegated-action,
  and `_patchView` paths. No new tick listener, parallel economy folder, arbitrary
  softcap, or full-DOM tick rebuild was added.
- Static scan: **79 HTML IDs / 79 static JS references / 0 missing IDs**. Syntax
  checks for config, Decimal, formatting, engine, state, UI, main, simulator, and
  server passed; `git diff --check` passed.
- Save v26 serializes compact Decimal/counter/track fields, validates them on
  load, and preserves the existing storage key and all older fields.

### Verification

- `npm test`: **589/589 passed, 0 failed, 0 skipped**.
- Targeted Loom/Accord/UI suites (`node --test test/expansion26.test.js
  test/expansion8.test.js test/ui.test.js`): **60/60 passed**.
- Real bounded progression simulation (`SIM_SECONDS=60 npm run simulate`): exit
  **0**. Final lifetime Aether was `158`, Loomshards were `0` (lifetime `0`,
  cycle `0`), unlock flags were `0/44`, and the run reported that Aetheric Loom
  was not reached. The Loom Edict stagnation probe bought **24** levels from
  `1e1600` Aether/Loomshard budgets. These are early-game smoke results only.
- The default `npm run simulate` (86,400 simulated seconds) completed with exit
  **0**. It reported lifetime Aether `4.985e7422`, **835** Convergences, **30/30**
  generator tiers, and **20/44** unlock flags. Firmaments and Loomshards were
  both `0` (including lifetime totals), and Aetheric Loom was **not reached**.
  The first Loom gate requires `1e24` lifetime Firmaments, so this is a verified
  non-reachability result for this policy, not a claim that the gate is impossible.
  The bounded smoke log is `/tmp/aetherbound-sim-final-60.log`.

## Expansion 25 — Aetheric Tethers (historical)

- **Coupling and marginal accounting.** Tether output is feed-forward from tier
  `i-1` to tier `i`; `genAetherOutput`, `genMarginalAether`, conduits, relays, and
  the simulator share the same multiplier path. Cross-tier marginal value is
  included only when a predecessor purchase crosses an actual milestone.
- **Atomicity and hostile saves.** Both currencies are checked and charged
  atomically. Save v25 adds a bounded per-tier track, migrates v24 with zero
  levels, clamps hostile counters, and drops unearned claims when the Anchor
  prerequisite is absent. Discovery flags cannot activate output by themselves.
- **Automation and UI.** The existing Lattice Relay buys one eligible link per
  pass with reserve checks; no relay slot or historical index moved. Progressive
  disclosure shows reached links and teases only the first locked link. Header,
  Records, navigation, and `_patchView()` preserve stable slots.
- **Simulator separation.** The default greedy policy and the optional deliberate
  link-development policy are distinct. `SIM_TETHER_POLICY=1` applies the same
  25× ranking boost to both Tether-on and Tether-off runs; it does not alter
  engine rules or resets. Temporary `TETHER_DEBUG` instrumentation was removed.
- **Balance.** The selected curves are `4^weaves` Aether and `2^weaves`
  Resonance with ×100 level prices. The cleaned six-hour matched run records
  18/87 levels across 6/29 links, first Tether at 4h 23m, and displayed lifetime
  Aether `7.721e3692` versus `1.206e3691` disabled (about 64× higher with
  Tethers). Both arms complete 107 Convergences and pass the value-per-price
  probe. The 24-hour diagnostic instead prints `7.607e7417` versus
  `1.521e7418` disabled (about 2× higher disabled); `Decimal`'s 15-digit
  lifetime alignment makes that a dominant-total diagnostic, not an exact
  cumulative score. Boost 25 ships with this caveat explicitly documented; no
  day-scale lifetime superiority is claimed. See [FIELD_REPORT.md](FIELD_REPORT.md)
  for the reset-frame and accounting details.
- **Verification (historical Expansion 25 checkpoint).** Full suite: **570/570**.
  Targeted Expansion 25/UI suite: **41/41**. The current Loom checkpoint is
  **589/589**, recorded above. The Expansion 25 real jsdom render/patch smoke
  check passed with stable slots and no invalid rendered values. Its HTML/JS scan
  found 76 ID references and no missing IDs; syntax checks and `git diff --check`
  passed. Exact commands and the matched table are in
  [FIELD_REPORT.md](FIELD_REPORT.md).

# Expansion 1 — Code Audit (historical)

This expansion built the game from an empty repository and then audited the whole
codebase (number engine, economy, persistence, formatting, UI wiring). Below are the
defects and balance problems found, and how each was resolved. Every fix is covered
by a test in `test/`.

## Correctness bugs (hidden)

1. **Sign-mixing recursion in `Decimal.add/sub`.** Adding numbers of opposite sign
   called `sub`, which called `add` again with the opposite sign — infinite
   recursion (`Maximum call stack size exceeded`) on e.g. `3 - 5`. Rewrote the
   arithmetic around private `_addPos` / `_subPos` helpers that assume positive
   magnitudes, so sign handling happens exactly once.

2. **`toNumber()` returned `Infinity` for small Decimal exponents.** A value like
   `10^3.01` (exponent stored as a `Decimal`) reported `Infinity`, breaking `pow`,
   `floor` and `maxAffordableGen`. `toNumber` now converts a small Decimal exponent
   back to a number first.

3. **`pow` lost precision through the log path.** `2^10` produced
   `1024.0000000000002`. Added an integer fast path (exponentiation by squaring) for
   small whole-number exponents; the log path is only used for fractional exponents.

4. **`pow10` nested tiny exponents, which broke `floor`.** `sqrt(1.02)` stored its
   exponent as a `Decimal(0.0043)`, so `floor()` (which skipped Decimal exponents)
   never floored. That un-floored Stardust then propagated Decimal exponents through
   the global multiplier, corrupting `maxAffordableGen` and the number formatter.
   `pow10` now keeps exponents below `1e15` as plain numbers.

5. **`maxAffordableGen` could hang or return 0.** With astronomically large income the
   logarithm became `Infinity`; the verification loop then either bought nothing or
   incremented one step at a time without bound. Now the count is clamped to a safe
   cap (`MAX_GEN_COUNT = 1e12`) and both verification loops are bounded.

6. **Number formatter produced `undefined` / lost precision.** The suffix table was
   indexed by a negative tier for small negative exponents (`1e-7` → `undefined`),
   and the "plain" range was so wide that `1500` and `2.5e6` printed as long digit
   strings. Ranges were fixed: plain for `[1e-2, 1e3)`, suffixes for `[1e3, 1e33]`,
   scientific otherwise, and nested scientific notation for googology-scale values.

## Balance problems

7. **Singularity hyperinflation (runaway feedback).** Prestige gains were computed
   from `runAether`, so overshooting the requirement gave a bigger gain, which gave a
   bigger multiplier, which caused a bigger overshoot next run. The simulator showed
   the Singularity exponent *doubling* every reset (1e45 → 1e65 → 1e84 …) within
   minutes — exactly the hyperinflation the design forbids. **Fix:** prestige gains
   are now derived from the *requirement threshold*, not the overshoot, so each reset
   grants a deterministic amount and requirements always outpace multipliers. The
   overshoot is still rewarded indirectly (you reach the threshold faster), but it can
   no longer compound.

8. **Pacing.** Tuned with `npm run simulate` (a greedy auto-player). Final pacing for
   an optimal player: first generator ~10 s, first upgrade ~3 min, first amplifier
   ~5 min, first Ascension ~19 min, first Singularity ~2 h 45 m, with later resets
   naturally faster (standard incremental acceleration) but bounded — no runaway.
   Upgrade cost growth was raised from 8× to 10× per level to keep within-run income
   stagnating harder against the 3× payoff.

## Loopholes / redundancy removed

- **No NaN/Infinity can enter a save.** `Decimal` clamps non-finite input, and
  `deserialize` re-validates every field (negative counts → 0, `NaN` → 0, unknown
  version → discard). Tampered saves are sanitized, not trusted.
- **Buy-max can never overspend** and is verified against the bulk-cost formula.
- **Prestige cannot be triggered below its requirement**, and Singularity also
  requires a minimum Stardust balance.
- **Surge has a hard cooldown** and cannot be chained.
- **Offline progress is capped** (8 h) and uses the same production function as live
  play, so there is no separate offline economy to exploit.
- **Division by zero throws** instead of producing `Infinity`.
- **Generator counts are capped** to stay inside safe-integer range.

## Known limitation

The `Decimal` exponent is a JS number up to ~1e308 and a nested `Decimal` beyond
that, so values up to roughly `10^(10^308)` are exact. Reaching that scale requires
far more play than the game is designed for; beyond it the value clamps to the
sentinel maximum rather than corrupting state.

# Expansion 2 — Code Audit

This expansion added the Resonance layer (Resonators + Harmony Upgrades, a permanent
secondary currency that only ever feeds Aether) and the Transcendence reset layer
(granting Echoes). It bumped the save format to v2 and audited the whole codebase
again, before and after the content work. Findings continue the Expansion 1 numbering.

## Correctness bugs (hidden)

9. **Save wipe on version bump.** `deserialize` rejected any payload whose `v` did
   not match the current version, so shipping a new save version would silently
   discard every existing player's progress. **Fix:** a proper v1 → v2 migration
   path (`migrateV1`) that carries all existing fields forward and zeroes only the
   new permanent-currency fields. Covered by a dedicated migration test.

10. **Lost activations under the re-render loop.** The UI rebuilt `#view`'s DOM
    every 400 ms, so a button could be replaced between `pointerdown` and `click`,
    silently dropping the action. **Fix:** the re-render is deferred while a press
    is in flight (with a hard 1 s unlock so the view can never wedge).

11. **Fractional generator purchases corrupted counts.** `buyGen` / `buyResGen`
    accepted non-integer `k` (a `k <= 0` check only), adding fractional counts into
    integer state. **Fix:** `Number.isInteger` guards on every purchase entry point.

12. **Floating-point `Infinity` leaked into display paths.** Generator/amplifier
    per-second outputs were computed with plain JS doubles (`Math.pow(3, 700)` is
    finite but `Math.pow(2, 1e9)` is `Infinity`), and the amplifier's total
    multiplier display used `Math.pow` as well. All display math now uses `Decimal`,
    which clamps correctly at every scale.

13. **Unguarded engine indices.** The new resonance/harmony look-ups now validate
    their index and throw `RangeError` instead of returning `undefined` and
    producing `NaN` costs.

14. **Dead code removed.** `Decimal.log2`, `Decimal.TEN`, `Decimal.HUNDRED` were
    unused; removed rather than left to rot.

15. **Save caps inconsistent with engine caps.** `deserialize` clamped generator
    counts to 1e9 while the engine allows 1e12; the array validator now takes an
    explicit cap and gens/resonators use 1e12, matching the engine.

## Balance work

16. **New content initially doubled early-game speed.** The first cut of the Harmony
    Upgrades (powers 1.25/1.3/1.4) pulled the first Singularity from ~2 h 45 m down
    to ~1 h 15 m — too generous, since Resonance is available from the first minutes.
    Harmony power exponents were lowered (1.15/1.2/1.25) so Resonance accelerates
    progress modestly rather than trivializing it. Pacing now lands at ~17 m 50 s
    for the first Ascension and ~1 h 35 m for the first Singularity.

17. **Transcendence was reachable too early and swept every ~20 minutes.** The base
    requirement was raised to 1e60 aether in a single run (first Transcendence at
    ~4 h 7 m for a greedy auto-player), and the per-level multiplier sharpened to
    1e8×. The gain is derived from the *requirement threshold* — never the
    overshoot — with `TRANSCEND_GAIN_EXP * TRANSCEND_MULT_EXP = 1`, the same
    anti-hyperinflation invariant the lower layers use. Result: sharp 1e8× cost
    scaling per level, infinite googology-scale growth (Echoes reach ~1e672 by
    week's end in simulation), no hyperinflation, no runaway.

18. **Resonance economy stagnation profile verified.** Resonator cost growth (1.15×
    per unit, like generators) guarantees income stagnates; Harmony Upgrade costs
    grow 10× per level against ≤1.25× power — they can never pay for themselves.
    Resonance is only ever converted into Aether growth (Aether/Flux/Condense/
    Stardust/Cores harmonies and the resonator harmony itself), never into a
    standalone victory condition.

## Persistence

- v1 saves migrate in place to v2 (`migrateV1`): new permanent currencies start at
  zero, everything else carries forward. Migration, round-trip and corruption tests
  cover the new fields.
- Resonance, Echoes, Harmony Upgrade levels and the Transcendence counter survive
  every reset including the deepest one (`ascend`, `singularity`, `transcend`) —
  covered by tests.

## Design invariants preserved

- Aether is the primary currency and is spent by every mechanic, including the new
  Resonators (bought with Aether).
- Every secondary currency exists only to grow Aether.
- Prestige requirements scale steeply; gains are threshold-derived.
- Anti-runaway: every cost curve outpaces its payoff (verified by the stagnation
  check in `npm run simulate`: finite ×2.6 production gain for 1e12 aether of
  upgrades, unchanged by the new systems).

# Expansion 3 — Code Audit

This expansion added the permanent half of the economy — **Conduits** (aether-bought,
permanent per-generator amplifiers), **Attunements** (an Echo shop), **Relays**
(permanent automation) and **Convergence** (a fourth, deepest reset layer) — and then
audited the whole game again with the headless simulator. Everything below was found
by that pass; each fix is covered by a test in `test/`.

## Correctness bugs (hidden)

19. **Fractional exponents were silently floored, and the fix for *that* was itself
    broken.** `Decimal.pow` decided between the exact integer path and the
    logarithmic path with `Number.isInteger(b.toNumber())`, but `1.15` is stored as
    `1.1500000000000001e2`, so `pow(115)` — an *integer* — took the log path and
    collapsed the mantissa to 1, leaving a fractional exponent behind. The tolerant
    `toInt()` (relative epsilon `1e-12`) sends real integers back to the exact path, and
    `_normalize()` now folds a fractional exponent into the mantissa instead of
    shipping `1e5.01` through the economy. Without both halves `1.15^115` evaluated to
    `1` and every cost curve in the game quietly stopped growing.

20. **Bulk purchases could leave a negative balance.** Prices are geometric sums, so
    `maxAffordableBulk`'s verification compared a cost with dust in the last
    significant digit: the buy was accepted, the subtraction left `-4.4e-12` aether,
    and a negative balance then propagates into `log10` (NaN) on the next cost
    calculation. Purchases now use exact integer counts, re-verify against the real
    balance, and clamp at zero.

21. **The automation starved itself: every relay fired the *shallowest* reset it
    owned.** With several relays installed, the Ascension relay reset the run every
    tick while a Singularity was already affordable, so the deeper layers could never
    be reached — observed as a Transcendence that granted `+1` Echo forever
    (`1.999999999999993`, pinned). Relays are now evaluated deepest-first and a deeper
    *pending* reset blocks every shallower one until it fires. This is the same
    "deeper reset wins" rule the manual play pattern uses.

22. **A deep reset could permanently deadlock the game.** After a reset, Aether is zero
    and every generator is zero, so no relay can afford the first generator and the
    automation sits at 0 aether/s forever (reproduced at 22 % of a 3-day simulation).
    The **Priming Relay** exists for exactly this: while a run has no generators it
    performs harvest clicks, so every layer has a bootstrap. A regression test asserts
    that a zeroed run recovers the first generator.

23. **Relays were not ordered by cost, so the shop was a trap.** The list followed
    content order, which put a Resonance-priced relay behind an Echo-priced one: the
    player could see and want a relay that was unreachable until a reset layer they had
    not unlocked. The relay list is now sorted by cost with each relay's real
    requirement.

24. **A stale `resUpg` array from an older save produced `undefined` costs.** v2 saves
    store six Harmony upgrade levels; this build has seven. Without the sanitiser
    rebuilding the array to the configured length, `resUpg[6]` is `undefined`,
    `D(undefined)` is NaN, and the Harmony panel renders NaN. `deserialize` now
    rebuilds *every* configured array to its configured length, whatever the save
    contains.

25. **`echoTotal` could be lower than `echoes`.** Hand-edited or partially migrated
    saves could hold a lifetime total below the banked balance, which makes the passive
    Echo multiplier smaller than the currency the player is holding — the shop would
    then *improve* their multiplier by spending. Sanitising clamps
    `echoTotal >= echoes`.

26. **The save had no record of how long the current run had lived.** Relays need a
    minimum run age, and `last` is a wall-clock timestamp that keeps advancing while
    the game is closed — deriving a run age from it would have let a player skip the
    gate by reloading. `runSeconds` is now a persisted, engine-owned counter.

## Balance work

27. **The Convergence cadence is set by the requirement multiplier, not by the
    gain/multiplier product.** The first cut copied the lower layers' `p * q = 1`
    invariant, and the deepest layer then took 13 minutes at first and over two hours
    later — the ladder outgrew the payoff. Re-measured with the interleaved simulator,
    `p * q` of 1, 2.5 and 3 all settle at the *same* median two-minute cadence, because
    the cycle is bounded by `CONVERGE_REQ_MULT` (3 ladder levels per cycle) plus the
    relay minimum run age, not by the multiplier. What the product actually decides is
    how fast the numbers inflate: `(1e6)^1 = 1e6` versus `(1e6)^2.5 = 1e15` Axiom
    multiplier per cycle. It sits at **2.5** so Axioms and lifetime Aether reach
    googology scale within a day without the layer becoming a pure number printer. The
    pacing knob is `CONVERGE_REQ_MULT`; the flavour knob is `CONVERGE_MULT_EXP`.

28. **Convergence reset the Transcendence counter, so every cycle replayed the whole
    ladder.** With the counter reset, each Convergence had to re-climb from zero: the
    first hours of the game repeated forever and the deeper content became dead weight.
    Convergence now keeps `state.trans` (the ladder is a permanent record); each cycle
    costs a few extra ladder levels instead of all of them.

29. **Conduits were a trap in their first draft.** They cost Aether *and* Flux, grew 24x
    per level and gave 1.75x, so they could never pay themselves back and competed with
    the Flux that Conduits themselves consume. They are now Aether-only, grow **12x**
    per level and give **2x** aether / **1.15x** flux — a real permanent multiplier
    whose cost still outruns its payoff (a fixed budget buys only a logarithmically
    growing number of levels, verified by test).

30. **Relays could reset a run before Resonance had produced anything.** Resonance is
    produced during a run but survives resets, so a relay resetting on a fixed short
    cadence starved the Resonance economy to zero and the new layers never unlocked.
    `RELAY_MIN_RUN_SECONDS` (60 s) makes relays wait; manual play is unaffected.

31. **The simulator was lying, which meant every balance number before it was
    suspect.** `tools/simulate.mjs` called `runAutomation` fifty times back-to-back
    with no tick in between, so auto-buyers always observed zero income — the same
    starvation bug 21 fixes in the engine, recreated inside the test tool. It reported
    `5,887` Convergences in three days. The loop now interleaves one real tick with one
    automation pass (10 Hz, exactly like `js/main.js`), and every pacing number quoted
    in `README.md` comes from the interleaved version.

## Removed

- Dead code left over from the first Conduit draft: the Flux cost path, the
  `maxAffordableGen` walk-back used by the old relay, and the `CONDUIT_FLUX_*` constants.
- `Decimal.log2`, `Decimal.TEN`, `Decimal.HUNDRED` (previously removed in Expansion 2)
  are still gone; nothing re-introduced them.

## Verification

- `npm test` — **98 tests, 0 failures**. `test/expansion3.test.js` covers Conduit
  costs/effects/permanence, Attunement costs and every attunement effect, the passive
  Echo multiplier surviving spend, relay purchase rules, the priming bootstrap, the
  deepest-first reset gate, the minimum run age, Convergence's requirement/gain/wipe
  semantics, save v3 migration and tamper sanitising.
- `test/ui.test.js` renders all ten tabs against a DOM stub at three points in the
  game (fresh, mid-run, googology scale) and asserts no `NaN` / `undefined` /
  `Infinity` ever reaches the page, plus that the internal expansion codename never
  appears in the UI.
- `test/boot.test.js` boots the real `js/main.js` against a DOM stub, steps the actual
  100 ms/400 ms/autosave loops, clicks tabs, buttons, Harvest and Surge through the
  delegated handler, and verifies autosave + `beforeunload`.
- `npm run simulate` — pacing and the two stagnation checks (§README).

# Expansion 4 — Code Audit

This expansion added the **Horizon** generator tier (Event Horizon and Paradox Engine) and
audited the whole game again with the headless simulator. Findings continue the numbering from
Expansion 3. The save format moves to v4.

## Correctness bugs (hidden)

32. **Relays stopped working the moment the tab closed.** `applyOffline` only ran production
    (`tick`) over the away time, never the automation. A player with every relay installed
    earned aether while away but never bought, upgraded, reset or harvested. **Fix:** away time
    is now replayed in `OFFLINE_STEP_SECONDS` (30 s) chunks with `runAutomation` between them,
    exactly like live play. Still capped at 8 hours, and the catch-up stays well under two
    seconds. Covered by `test/expansion4.test.js`.

33. **The Convergence requirement multiplier was displayed as "1Mx".** The header text
    formatted the multiplier `1e6` as an abbreviated number. It now reads `1e6x`.

34. **The simulator measured one tier and reported it as the game.** Its manual policy bought a
    generator only when no upgrade was affordable, so it never bought a new tier. Every pacing
    number in the README therefore described a game with only Spark Collectors. **Fix:** the
    simulator now compares the value per aether of the next upgrade against the next generator
    unit. Pacing is unchanged, because the greedy result is still tier 0 (see finding 36).

35. **The stagnation check's budget was too small for ten tiers.** It spent 1e12 aether on
    upgrades, which no longer covers the new tiers. The budget is now 1e14.

37. **Condense was a flux-to-aether loophole.** `condense` cost a flat 10 flux for 30 s of
    current production, and nothing made the next condense more expensive. From 1,000,000 flux
    the game gave 100,000 condenses, about 3 million seconds of production, and the condense relay
    could make up to 100 per second. The income bypassed every generator cost curve. **Fix:**
    each condense in a run costs `CONDENSE_COST_MULT` (1.5x) more flux than the last. The count is
    a new persisted field, `condenses`, reset with the run. The condense relay keeps its reserve
    at 100x the current price. The same 1e6 flux now buys 26 condenses. Save version bumped to v5
    with a migration. Covered by `test/expansion4.test.js`.

## Content

- **Horizon tier.** Event Horizon (6e10 base, 8.5e7 aether/unit, 6,000 flux/unit) and Paradox
  Engine (9e12 base, 1e10 aether/unit, 4.2e4 flux/unit). Value per aether falls tier by tier, as
  it does for all existing tiers.
- **Save v4.** Per-generator arrays grow from 8 to 10 entries. `safeArr` pads them with zeros, so
  `migrateV3` only bumps the version. Covered by migration and round-trip tests.
- **Expansion strip.** A "Horizon" chip describes the new tier. No version number appears in the
  UI; `test/ui.test.js` checks this.

## Open issue (not fixed in this expansion)

36. **Upgrades and Conduits stack on one tier, so only one tier is ever bought.** Upgrades (×3)
    and Conduits (×2 per level) multiply a tier's *output*, but neither changes the *price* of
    that tier's next unit. The best value per aether is therefore always the tier with the most
    Conduit levels. In the one-day simulation, the greedy player owns 91 Spark Collectors and
    60,206 Spark Conduit levels after 1,000 Convergences, and has never bought any other tier.
    Every tier above Spark, including the new Horizon tier, is effectively unused by an optimal
    player. Two fixes were measured: pricing units by upgrade level (no change in behaviour), and
    pricing units by upgrade and Conduit level (progression stalls before the first Singularity).
    Both were reverted. A real fix must make a higher tier overtake a Conduit-stacked tier without
    stalling the early game. Options to evaluate next: cap Conduit output per tier, or scale each
    tier's Conduit cost with its index.

## Verification

- `npm test`: **116 tests, 0 failures** (109 after the Horizon work, plus 7 for condense escalation). `test/expansion4.test.js` covers the Horizon tier, the
  v3 to v4 migration, the padding of short generator arrays, offline automation, and offline
  step accuracy. `test/ui.test.js` gained checks for the Horizon chip and the Convergence text.
- `npm run simulate` (one simulated day): the milestones match Expansion 3 to within 10 seconds,
  except the first Ascension (9m 20s, was 9m 30s).

# Expansion 5 — Code Audit

A full pre-implementation pass re-read the number engine, every economy path, all migrations, UI/bootstrap loops, simulator, styles, and the complete test suite. The baseline was 116/116 passing tests. This pass adds Aether Laws, Unbinding/Essence, resolves finding 36, and replaces the ten-way top navigation. Findings continue from the earlier audits. The save payload moves to v6; the storage key remains unchanged so existing saves are discovered.

## Correctness, exploit, and balance findings

38. **Finding 36 resolved: a single enhanced tier permanently dominated every generator above it.** Directly pricing every Upgrade and Conduit into every future unit was re-tested and again produced the previously documented pre-Singularity stall. The final solution has two regions: a generous `GEN_STACK_FREE_MULT` allowance preserves the early acceleration, while stack beyond that allowance surcharges future units by `stack / allowance`. At deep scale, output and marginal unit cost therefore rise together; adding still more stack cannot improve that tier's marginal unit value forever. A six-hour simulation buys all ten tiers, reaching Event Horizon at 1h05m and Paradox Engine at 1h11m. Tests pin both the asymptotic cancellation and multi-tier Relay behavior.

39. **Deep permanent stacks could create a post-reset zero-income deadlock.** Once the new surcharge applies, all first units can cost much more than the fixed one-Aether Harvest minimum. A player without a generator would need an absurd click count; the Priming Relay would suffer the same delay. `clickGain` now closes only the gap to the cheapest first unit over at most `PRIME_CLICKS`. The scaled seed stops immediately when a unit is affordable, preventing it from becoming an unbounded free-Aether farming path. Decimal dust on the closing click receives a one-part-per-trillion cushion. A test uses 1,000 Conduit levels on every tier and proves both bootstrap and cutoff.

40. **The Conduit Relay contradicted its own starvation guard.** Its comment promised one level per pass, but the implementation called `buyConduitMax` and could consume the whole balance before Generator automation ran. The Relay now buys at most `CONDUIT_RELAY_LEVELS` (three), falling back to one affordable level. This becomes especially important when a deep stack surcharges the next unit.

41. **Bulk cost and purchase entry points validated amounts inconsistently.** `resBulkCost` accepted fractional counts; generator/resonator indexes could fall through to undefined configuration; direct purchases could push counts over `MAX_GEN_COUNT`. Generator, Resonator, Conduit, Harmony, and Law paths now use integer/range assertions, and direct unit purchases enforce remaining count capacity. Invalid calls fail or throw a deliberate `RangeError` before touching balances.

42. **Non-finite timestamps could poison live state.** `surge(state, NaN)` wrote NaN cooldown fields, `applyOffline(state, Infinity)` could leave `last = Infinity`, and `createState(NaN)` accepted a broken clock. Surge rejects invalid time, offline application returns a zero-gain no-op without mutating the timestamp, and state creation substitutes a finite current timestamp. Tests cover NaN and Infinity explicitly.

43. **Spendable Axioms would have made their own shop a production trap.** If the existing passive multiplier used the banked balance, every Aether Law purchase would reduce Aether production. v6 introduces `axiomTotal`, initialized from existing Axioms during migration. Convergence adds to both balances; Laws spend only banked Axioms; the multiplier uses the lifetime total for the current Essence cycle. The same banked/lifetime split is used for Essence so purchasing the Unbinding Relay cannot weaken production. Deserialization enforces `total >= banked` after tampering.

44. **The ten equal-weight tabs obscured related mechanics.** The top row now has five workspaces: Produce, Permanent, Automation, Resets, and Records. Produce and Permanent contain scrollable section bars, reducing navigation choice without hiding any mechanic. Old internal panel IDs remain render aliases for compatibility and direct tests, but are not shown as top-level tabs. Mobile rows/actions now stack cleanly below 640px.

## New number-growth content

45. **Aether Laws.** Five infinite permanent upgrades spend both Aether and banked Axioms. They multiply Aether, Flux, Resonance, Condense, or reset rewards, so every effect returns to the primary currency. Per-level prices grow ×1e30 Aether and ×1e4 Axioms against effects of at most ×3. Either price independently outpaces its effect. A paired 1e1000 budget buys only 144 total Law levels in the simulator's stagnation probe.

46. **Unbinding and Essence.** The fifth reset requires 1e120 lifetime Axioms in the current cycle and jumps ×1e60 per level. Reward is threshold-derived with exponent 1/5; lifetime Essence multiplies Aether to the fifth power. Thus the base reward/requirement invariant is `(1/5) × 5 = 1`, while Law bonuses remain bounded by their much steeper prices. Unbinding resets every lower reset currency and counter, including the Axiom cycle, while permanent investment systems survive. The first Unbinding is manual; its one-Essence Relay automates later cycles deepest-first with the same 60-second floor.

47. **Save migration and stale-array handling.** v5→v6 carries current Axioms into `axiomTotal`, initializes Essence, Unbinding, and Laws to zero, and pads the new Relay slot. All new Decimal fields reject negative/non-finite payloads, all arrays are fixed-length and integer-sanitized, and lifetime totals are clamped above banked balances. v1 through v5 migrations still chain into the current schema.

## Post-implementation audit

The complete codebase was reviewed again after integration:

- **Number safety:** all new formulas use `Decimal`; no native multiplication is used on player-scale balances. Threshold rewards ignore overshoot. Googology-scale UI rendering covers Axioms, Essence, Laws, and the fifth requirement without `NaN`, `Infinity`, or `undefined`.
- **Atomicity:** dual-resource Law purchases check both balances before charging either. Failed purchases leave both untouched. Reset gains are computed before any wipe.
- **Reset ordering:** Unbinding is checked before Convergence, Transcendence, Singularity, and Ascension. A missing deep Relay blocks a shallower reset from destroying ready progress. Every reset reuses the tested run wipe and explicitly handles its own lower currencies/counters.
- **Loop/race behavior:** the 100ms economy loop remains single-threaded; the view still defers rebuilds during pointer presses; offline automation uses bounded 30-second steps. All bulk searches remain logarithmic and bounded to 1e12 units.
- **Dead/redundant state:** the old open one-tier issue and stale Conduit Relay behavior are removed. Lifetime Axiom/Essence totals each have a distinct multiplier/migration purpose. No expansion iteration number is rendered in the game UI.
- **Primary-currency rule:** every new repeatable purchase consumes Aether, and each new secondary currency/effect directly multiplies Aether or a feeder path. No puzzle, mini-game, or non-growth gate was introduced.

## Verification

- `npm test` — **133 tests, 0 failures**. The 16 new tests in `test/expansion5.test.js` cover generator-stack saturation, tier rotation, deep-run priming, invalid bulk/index/cap inputs, atomic dual-resource Laws, every Law effect, anti-runaway Law curves, Unbinding thresholds/wipes/persistence, Essence multipliers, deepest-first automation, v5 migration, tamper sanitization, and invalid timestamps. Existing migration, Decimal, engine, UI, and real-bootstrap tests remain green.
- `git diff --check` — clean.
- `SIM_SECONDS=7200 npm run simulate` — early pacing remains aligned: Ascension 9m40s, Singularity 12m50s, Transcendence 29m20s, Horizon 1h05m, Paradox 1h11m, first Convergence 1h38m.
- `TRACE=1 SIM_SECONDS=21600 npm run simulate` — first Unbinding 4h08m, second 5h45m, 101 total Convergences across two Essence cycles by six hours; Convergence gaps settle to a two-minute median; all ten generator tiers are used; every Law reaches level 45. No negative/non-finite balance appears.

# Expansion 6 — Code Audit

A full pre-implementation pass re-read every economy path, both persistence layers, the UI
bootstrap, the simulator, the styles and the complete test suite. The baseline was 133/133
passing tests. This pass adds **Realization** (the sixth reset layer, granting Novae), the
permanent **Vow** shop that finally gives banked Essence a sink, and two deeper generator
tiers. Findings continue from the earlier audits. The save payload moves to v7; the storage
key is unchanged so existing saves are discovered.

## Correctness bugs (hidden)

48. **`Decimal` normalization compounded one rounding error per power-of-ten division.**
    `_normalize` walked the mantissa into `[1, 10)` by dividing by 10 in a loop, so
    `D(456)` produced the mantissa `4.5600000000000005` (456/10/10 rounds twice while
    456/100 rounds once), and `D(1e30)`, `D(123456789)` and friends carried the same class
    of dust. The dust then escaped through `toNumber` (`m * 10^e` rounds a second time) and
    printed literally in save payloads and cost rows: a purchase priced `456` could read
    `455.99999999999994` or `456.00000000000006` depending on the path that built it.
    **Fix:** `_normalize` now scales the mantissa in a single exponent-aligned step
    (`m / 10^floor(log10|m|)`) with one corrective pass for `log10` edge cases, and
    `toNumber` reconstructs through the decimal literal (`Number("m e±k")`) so only one
    rounding ever happens. The suffix-tier mantissa in `format.js` gets the same treatment.
    Verified exact for 456, 1e30, 123456789, 1e15, 999 and the full existing test suite.

49. **Banked Essence had no sink, so the fifth layer's shop currency idled.** After the
    single one-Essence Unbinding Relay the currency accumulated forever and the Resource
    chip duplicated the lifetime multiplier forever. **Fix:** the permanent Vow shop (below)
    spends banked Essence on six infinite upgrades while the lifetime total keeps its
    multiplier, mirroring the Attunement/Law pattern.

## Content

50. **Realization (sixth reset layer).** Requires 1e30 lifetime Essence and ×1e36 per level;
    grants Novae `(req/1e30)^(1/6)`, floored and scaled by the Law/Vow reward multipliers.
    `(1/6) × 6 = 1` preserves the threshold invariant shared by Ascension, Singularity,
    Transcendence and Unbinding. The reset wipes every lower ladder **and the whole Essence
    cycle** (banked and lifetime Essence restart at zero), while Resonance/Harmony,
    Conduits, Attunements, Aether Laws, Vows and Relays survive. The lifetime Nova total
    multiplies all Aether production at the sixth power; banked Novae are never wiped
    because no layer sits above them.

51. **Vows (permanent Essence shop).** Six infinite upgrades spend banked Essence: Aether
    ×2, Flux ×1.8, Resonance ×1.7, Condense ×1.7, all reset rewards ×1.5, and Nova gain
    ×1.25. Cost grows ×100 per level while every effect grows at most ×2, so the shop
    always stagnates — a stagnation probe confirms a 1e1000 Essence budget buys a finite
    number of levels. Every effect returns to Aether directly or through a feeder/reset path.

52. **Equilibrium generator tiers.** Recursion Spire (1.3e15 base, 1.13e12 Aether/unit,
    2.9e5 Flux/unit) and Omega Bloom (1.7e17 base, 1.15e14 Aether/unit, 2.1e6 Flux/unit).
    Value per Aether keeps falling tier by tier (1.11e-3 → 8.7e-4 → 6.8e-4), so both tiers
    are bought during normal play like the Horizon pair before them.

53. **Realization Relay and save v7.** The one-Nova relay automates Realization deepest-first
    with the same 60-second run floor; Novae are its permanent currency. `migrateV6` carries
    v6 payloads forward with the Nova ladder and Vow shop starting at zero, and every new
    Decimal field is sanitized and clamped (`novaTotal >= novae`) on load.

## Post-implementation audit

- **Number safety:** all new formulas use `Decimal`; the Nova/Vow multipliers join
  `globalMult` through lifetime totals with a `max()` guard against tampered saves. Googology-scale
  UI rendering covers Novae, Vows and the sixth requirement without NaN/Infinity/undefined.
- **Atomicity:** `buyVow` checks the balance before charging; failed purchases leave Essence
  untouched. Realization computes its gain before any wipe and reuses the tested run wipe.
- **Reset ordering:** Realization is checked before Unbinding in the deepest-first chain, so
  a shallow relay can never destroy a ready deepest reset. A missing Realization Relay
  blocks all shallower relay resets exactly like the Unbinding case.
- **Loop/race behavior:** no new per-tick loops; the 100 ms economy loop, 30 s offline
  chunks, pointer-down render deferral and bounded binary searches are unchanged.
- **Dead/redundant state:** every new persisted field (`novae`, `novaTotal`, `realize`,
  `vows`) has a distinct multiplier, threshold or purchase purpose. No expansion iteration
  number appears anywhere in the UI (`test/ui.test.js` extends the codename checks to the
  new strip entry).
- **Known cosmetic residue:** decimal-mantissa alignment in `add`/`sub` can leave ~1e-13
  relative dust on balances (visible only in raw simulator traces, never after `fmt`).
  It is pre-existing, bounded by the 15-significant-digit representation, and cannot
  produce negative balances because `charge` snaps subtractions that land near or below zero.

# Expansion 7 — Code Audit

This iteration added **Confluence**, the seventh reset layer, the permanent **Aeon**
currency, and the infinite **Aeon Edict** shop. The pre-implementation pass re-read the
number engine, economy, persistence, UI bootstrap, simulator, styles, and tests. The
baseline was 164/164 passing tests. Findings continue the numbering above.

## Correctness and exploit fixes

54. **Overflowing save strings could inject a sentinel balance.** `Decimal.fromString`
    accepted an exponent with hundreds of digits. When `parseFloat` overflowed to negative
    infinity, `_normalize` took its generic non-finite branch and converted the value to
    the *positive* maximum; even `0e<huge>` became that maximum. A hand-edited save could
    therefore turn a tiny or zero balance into `1e1000000000000000`. Non-finite normalization
    now handles zero, negative exponents, NaN, and signs explicitly: tiny/zero values stay
    zero, while infinite values retain their sign. Regression tests cover both direct Decimal
    parsing and the save deserializer.

55. **Wall-clock changes could farm offline or live production.** `applyOffline` moved
    `state.last` backwards when the clock rolled back, allowing the same interval to be
    replayed after a forward jump. The live frame loop had the same problem through its
    `Date.now()` delta. Offline timestamps now never move backwards, and frame deltas use a
    monotonic clock; wall time remains only for persistence and Surge timestamps. Tests cover
    rollback/replay, and the existing bootstrap suite covers the live loop.

56. **Adding a relay could silently change old save meanings.** The Confluence Relay is
    inserted before Realization to preserve the legacy final-relay slot expected by existing
    saves and tests. `migrateV7` derives the insertion slot from the relay configuration and
    inserts a zero flag only for the old one-entry-shorter layout. Existing Realization ownership,
    all earlier flags, and already-migrated payloads are preserved. A dedicated migration test
    checks the old final slot explicitly.

57. **Invalid display values could leak non-finite text.** `fmtInt` formatted NaN and
    Infinity directly if called with invalid data, and `fmtTime` could render
    `Infinityh NaNm`. Both now return a safe zero display for non-finite values; integer
    counts also clamp negative values, matching the load sanitizer's invariant.

## New number-growth content

58. **Confluence and Aeons.** Confluence requires 1e28 lifetime Novae and increases its
    requirement ×1e36 per level. Reward is threshold-derived with exponent 1/8, never from
    overshoot; lifetime Aeons multiply Aether to the eighth power, preserving `(1/8) × 8 = 1`.
    The reset wipes every lower currency and counter, including the Nova and Essence cycles,
    while Resonance/Harmony, Conduits, Attunements, Aether Laws, Vows, Edicts, Relays, and
    banked/lifetime Aeons survive. The one-Aeon Confluence Relay automates the reset
    deepest-first with the existing minimum run age.

59. **Aeon Edicts.** Six infinite permanent upgrades spend both Aether and banked Aeons:
    Aether ×2, Flux ×1.8, Resonance ×1.7, Condense ×1.7, Stardust gain ×1.6, and Echo gain
    ×1.5. Every effect returns to Aether directly or through an existing feeder/reset path.
    Aether prices grow ×1e30 and Aeon prices grow ×1e12 per level, while effects grow at most
    ×2, so both currencies stagnate against their payoff. Purchases check and charge both
    balances atomically; lifetime Aeons keep powering the passive multiplier after spending.

60. **UI and simulation integration.** Aeons appear progressively in the resource header;
    Edicts live in the scrollable Permanent sections; Confluence joins the reset ladder;
    Records includes the new counters; and the simulator buys Edicts, performs Confluences,
    and includes a bounded dual-currency stagnation probe. The internal iteration codename is
    not rendered in the game UI.

## Post-implementation audit

- **Number safety:** all new formulas use `Decimal`; lifetime Aeons use the same
  banked/lifetime `max()` guard as the other spendable currencies. Googology-scale rendering
  covers Aeons, Edicts, and the new requirement without NaN/Infinity/undefined.
- **Atomicity:** `buyEdict` checks both balances before charging either. Confluence computes
  its gain before any wipe and reuses the tested run wipe.
- **Reset ordering:** Confluence is checked before Realization, Unbinding, Convergence,
  Transcendence, Singularity, and Ascension. A missing Confluence Relay blocks every shallower
  automatic reset while it is ready.
- **Loop/race behavior:** offline replay uses the same bounded chunks and automation pass;
  frame deltas are monotonic; pointer-down render deferral and bounded bulk searches remain
  unchanged.
- **Dead/redundant state:** `aeons`, `aeonTotal`, `confluence`, and `edicts` each have distinct
  multiplier, threshold, or purchase purposes. No expansion iteration number appears in the UI.

## Verification

- `npm test` — **183 tests, 0 failures** at the post-implementation audit point. The new
  tests cover threshold invariants, reset wipes/permanence, every Edict effect, atomic dual-
  currency purchases, finite-budget stagnation, save round-trips and tampering, v7 relay
  migration, deepest-first automation, run-age gating, overflowing save strings, and clock
  rollback.
- `git diff --check` — clean.
- A 48-hour simulator run (`SIM_SECONDS=172800 npm run simulate`) completed successfully.
  It measured the first Confluence/Aeons at 17 h 28 m and the first Aeon Edict at
  17 h 29 m, reported 1,824 Convergence events, used all 12 generator tiers and all
  14 Relays, and ended at lifetime Aether `1.613e11834`. Only one Confluence occurred
  in that window because the next requirement is intentionally `1e36` times higher;
  this is documented as deep long-term pacing, not as repeated-Confluence cadence.
  The final current-cycle counters were `1/0/454/162/7/2/1` for
  Ascension/Singularity/Transcendence/Convergence/Unbinding/Realization/Confluence.
- The final post-audit suite was rerun after the documentation and bootstrap-copy
  edits: **183 tests, 0 failures**. A six-hour post-change simulator run also
  completed with the expected early milestones, 99 Convergences, lifetime Aether
  `2.245e3845`, all 12 generator tiers, and no NaN/Infinity/undefined output.

# Expansion 8 — Code Audit

This iteration added **Apotheosis**, the eighth reset layer, the permanent
**Luminary** currency, the infinite **Luminary Accord** shop, two deeper generator
tiers, and the Apotheosis Relay. The pre-implementation pass re-read the number
engine, every economy path, both persistence layers, the UI bootstrap, the
simulator, the styles, and the complete test suite. The baseline was 201/201
passing tests after the prior expansions (183 before this pass's own additions).
Findings continue the numbering above. The save payload moves to v9; the storage
key is unchanged so existing saves are discovered.

## Correctness and exploit fixes

61. **Fractional nested exponents compared by exponent instead of by value.**
    `Decimal.cmpAbs` ordered two magnitudes by their exponent first and the
    mantissa second. That is only valid for integer exponents. At googology scale
    a fractional nested exponent is reachable (`pow` with a fractional exponent
    produces values like `1e3.5`), and there "larger exponent" disagrees with the
    true value whenever the mantissas straddle a power of ten: `10^3.5` (3162)
    was compared as *greater* than `9.9e3` (9900) because 3.5 > 3. This corrupted
    every `cmp`-based check — cost affordability, `floor`, the bulk-buy binary
    searches, `Decimal.max/min` — exactly at the scales the deepest shop and reset
    layer operate in. **Fix:** `cmpAbs` keeps the exact fast path when both
    exponents are plain integers, and otherwise falls back to comparing the exact
    `log10` values, which is monotonic in the value and correct for any exponent
    shape. The now-unused `Decimal._cmpExp` helper was removed as dead code. A
    regression test pins the `10^3.5 < 9.9e3` ordering and the unchanged integer
    fast path.

62. **Chained relay migrations could misalign the deepest relay flags.**
    `migrateV7` derived the expected relay count from the *current* configured
    length (`C.RELAYS.length - 1`). When Expansion 8 added the Apotheosis relay,
    that expression became 14, but a real v7 save still has 13 relay entries, so
    the Confluence insertion silently skipped. The chained v8→v9 migration then
    also skipped, and the 13-entry v7 array was padded to 15 with every flag
    shifted one slot — the legacy Realization flag landed on the Apotheosis relay.
    **Fix:** both relay migrations now splice against explicit historical relay
    counts (`V7_RELAY_COUNT = 13`, `V8_RELAY_COUNT = 14`) and insert relative to
    the *source* layout (before the last slot, and before the second-to-last
    slot), so they stay correct no matter how many relays later expansions add.
    A dedicated test migrates a v7 save through the full chain and asserts the
    prime, Confluence, Realization, and Apotheosis flags all land on their own
    relays.

## New number-growth content

63. **Apotheosis and Luminaries.** Apotheosis requires 1e6 lifetime Aeons and
    increases its requirement ×1e36 per level. The reward is threshold-derived
    with exponent 1/9, never from overshoot; lifetime Luminaries multiply Aether
    to the ninth power, preserving `(1/9) × 9 = 1`. The reset wipes every lower
    currency and counter, including the Aeon cycle, while Resonance/Harmony,
    Conduits, Attunements, Aether Laws, Vows, Edicts, Accords, Relays, and
    banked/lifetime Luminaries survive. The one-Luminary Apotheosis Relay
    automates the reset deepest-first with the existing minimum run age.

64. **Luminary Accords.** Six infinite permanent upgrades spend both Aether and
    banked Luminaries: Aether ×2, Flux ×1.8, Resonance ×1.7, Condense ×1.7, all
    reset rewards ×1.5, and Aeon gain ×1.6. Every effect returns to Aether
    directly or through an existing feeder/reset path — the Aeon-gain Accord
    strengthens the Aeon cycle that feeds the Aether multiplier. Aether prices
    grow ×1e30 and Luminary prices grow ×1e12 per level while effects grow at
    most ×2, so both currencies stagnate against their payoff. Purchases check and
    charge both balances atomically; lifetime Luminaries keep powering the passive
    multiplier after spending. The Accord of Recurrence joins the Law and Vow
    Recurrence bonuses on every reset reward, and the Accord of Ascent joins the
    Confluence gain.

65. **Ascension generator tiers.** Ascendant Forge (2.2e22 base, 1.2e19 Aether/unit,
    2.2e11 Flux/unit) and Infinite Loom Engine (3e27 base, 1.4e24 Aether/unit, 2.6e16
    Flux/unit). Value per Aether keeps falling tier by tier (6.8e-4 → 5.5e-4 →
    4.7e-4), so both tiers are bought during the Transcendence-cycle climb like the
    tiers before them. The simulator confirms all fourteen tiers are used.

## Post-implementation audit

- **Number safety:** all new formulas use `Decimal`; lifetime Luminaries use the
  same banked/lifetime `max()` guard as the other spendable currencies. The
  `cmpAbs` fix removes the last comparison path that could mis-order fractional
  nested exponents. Googology-scale UI rendering covers Luminaries, Accords, and
  the eighth requirement without NaN/Infinity/undefined.
- **Atomicity:** `buyAccord` checks both balances before charging either.
  Apotheosis computes its gain before any wipe and reuses the tested run wipe.
- **Reset ordering:** Apotheosis is checked before Confluence, Realization,
  Unbinding, Convergence, Transcendence, Singularity, and Ascension. A missing
  Apotheosis Relay blocks every shallower automatic reset while it is ready.
- **Loop/race behavior:** no new per-tick loops; the 100 ms economy loop, 30 s
  offline chunks, pointer-down render deferral, and bounded binary searches are
  unchanged. The simulator interleaves one tick with one automation pass.
- **Dead/redundant state:** `luminaries`, `luminaryTotal`, `apotheosis`, and
  `accords` each have a distinct multiplier, threshold, or purchase purpose. The
  dead `Decimal._cmpExp` helper was removed. No expansion iteration number appears
  in the UI (`test/ui.test.js` extends the codename checks to the new strip entry).
- **Primary-currency rule:** every new repeatable purchase consumes Aether, and
  each new secondary currency/effect directly multiplies Aether or a feeder path.
  No puzzle, mini-game, or non-growth gate was introduced.

## Verification

- `npm test` — **201 tests, 0 failures**. The 18 new tests in
  `test/expansion8.test.js` cover the Apotheosis threshold/multiplier invariants,
  threshold-derived gains, the full wipe/permanence semantics, atomic dual-currency
  Accord purchases, every Accord effect, the Recurrence multiplier on reset rewards,
  finite-budget Accord stagnation, save round-trips and tampering, v8 and chained
  v7 relay migrations, deepest-first Apotheosis automation, run-age gating, the
  `cmpAbs` fractional-exponent regression, and the new tiers' value ordering. The
  prior migration, Decimal, engine, UI, and real-bootstrap suites were updated for
  the new generator/relay counts and remain green.
- `git diff --check` — clean.
- A 24-hour simulator run (`SIM_SECONDS=86400 npm run simulate`) completed
  successfully. It measured the first Confluence/Aeons at 17 h 30 m, the first
  Apotheosis/Luminaries at 17 h 30 m, and the first Luminary Accord at 17 h 30 m,
  reported 825 Convergence events, used all 14 generator tiers and all 15 Relays,
  and ended at lifetime Aether `1.130e7815` with 90 levels of every Aether Law,
  two levels of every Aeon Edict, and two levels of every Luminary Accord. Only
  one Confluence (and one Apotheosis) occurred in that window because the next
  requirement is intentionally `1e36` times higher; this is documented as deep
  long-term pacing. A six-hour run confirmed the early pacing is unchanged
  (first Convergence 1 h 38 m, first Unbinding 4 h 13 m) and that all 14 tiers
  are used, with no NaN/Infinity/undefined output.
- Finite-budget stagnation probes: a paired 1e1000 Aether/Luminary budget buys
  179 Luminary Accord levels (finite, so the shop stagnates), joining the existing
  Law, Vow, and Edict probes.

# Expansion 9 — Code Audit

This iteration added **Zenith**, the ninth reset layer, the permanent Zenith
currency, the infinite Zenith Decree shop, and its deepest-first relay. Before
adding the content, the audit reread the Decimal implementation, every economy
path, state migrations, reset wipe semantics, offline replay, bootstrap timers,
all rendered sections, the simulator, and the complete existing test suite. The
baseline was 201/201 passing tests.

## Pre-implementation findings and fixes

66. **Public nested-exponent construction could preserve a NaN mantissa.** The
    plain Decimal constructor sanitized non-finite mantissas, but the nested
    exponent path did not. A malformed intermediate could therefore poison later
    comparisons: `NaN` is false for both affordability directions and could make
    a buy loop behave as if money were free. `_normalizeBig` now applies the same
    finite/sentinel policy as `_normalize`, with explicit zero and sign handling.

67. **Save exponent towers recursed on untrusted depth.** `Decimal.fromJSON`
    walked nested exponent objects recursively. A hand-edited save could exhaust
    the loader call stack before field-level sanitization ran. Loading now walks
    the tower iteratively and rejects towers deeper than 128 nodes, while keeping
    normal googology-scale nested values intact.

68. **Long-lived counters could cross the safe-integer boundary.** Condense,
    click, reset counters, play-time, and run-time used ordinary `+= 1` or `+= dt`.
    At `Number.MAX_SAFE_INTEGER`, the next increment can repeat or round backward,
    which would make escalating costs stop escalating. Safe integer counters now
    clamp at the hard maximum, while fractional durations use a separate finite
    duration path so 100 ms live ticks still accumulate correctly. Condense
    refuses a purchase at the hard maximum, and Surge timestamps are clamped to
    the same finite range.

69. **Loaded spendable Aether was not bounded by lifetime Aether.** The loader
    already repaired an impossible run total, but a crafted payload could still
    keep a larger current Aether balance. Deserialization now clamps both current
    Aether and run Aether to the lifetime record, closing the reset-gate bypass.

## New number-growth content

70. **Zenith and Zeniths.** Zenith requires `1e24` lifetime Luminaries and raises
    that threshold by `1e48` each level. Its reward is computed from the threshold
    only, with exponent `1/10`; lifetime Zeniths multiply Aether by the tenth
    power, preserving `(1/10) × 10 = 1`. Zenith wipes every lower currency and
    counter, including the full Luminary cycle, while Resonance/Harmony, Conduits,
    Attunements, Aether Laws, Vows, Edicts, Accords, Relays, and Zenith investment
    survive.

71. **Zenith Decrees.** Six infinite Aether-and-Zenith upgrades cover Aether,
    Flux, Resonance, Condense, reset rewards, and Luminary gain. Their prices grow
    `1e36` in Aether and `1e18` in Zeniths per level while effects are at most `2x`.
    Dual-currency purchases are atomic, lifetime Zeniths keep the passive bonus
    active after spending, and Radiance feeds the Luminary path that reaches the
    next Zenith threshold. Every repeatable new purchase therefore spends Aether
    and returns to Aether directly or through an existing feeder/reset path.

72. **Version-10 persistence.** v9 payloads have fifteen historical relay slots.
    The v9→v10 migration inserts exactly one Zenith slot before Apotheosis, then
    pads and sanitizes every new Zenith/Decree field. The source relay count is
    explicit, so the migration cannot misassign legacy Apotheosis, Confluence,
    or Realization ownership if later relay types are added.

## Post-implementation audit

- **Reset ordering:** automation checks Zenith before Apotheosis, Confluence,
  Realization, Unbinding, Convergence, Transcendence, Singularity, and Ascension.
  A missing Zenith Relay blocks every shallower automatic reset while Zenith is
  ready, and the 60-second run-age floor still applies.
- **Number safety:** all Zenith formulas and Decree prices use Decimal; the
  lifetime/banked `max()` guard prevents spending from lowering the passive
  multiplier. The iterative save parser, safe counters, and lifetime-balance
  clamp are covered by regression tests. The full UI renders Zeniths and Decrees
  at normal and nested-exponent scales without NaN, Infinity, or undefined text.
- **Atomicity and wipes:** Zenith computes its gain before any wipe, charges no
  currency itself, preserves all permanent investment tracks, and only resets
  the layers it owns. Decrees check both balances before either is charged.
- **Progression balance:** Zenith’s `1e48` threshold growth is sharper than the
  existing deep layers. Decree cost curves (`1e36` and `1e18`) outpace every
  effect, and the finite-budget probe buys 135 levels from paired `1e1000`
  budgets. No new loop or multiplier creates a standalone secondary-currency
  victory path.
- **UI and race behavior:** Zenith is integrated into the existing scrollable
  Permanent and Resets sections, the resource header is progressively disclosed,
  and the relay list remains grouped by currency. No internal iteration number or
  expansion codename is rendered in the game UI. Pointer-down render deferral,
  monotonic frame deltas, bounded bulk searches, and chunked offline automation
  remain active.
- **Dead state check:** `zeniths`, `zenithTotal`, `zenith`, `decrees`, and the new
  relay each have distinct threshold, multiplier, purchase, or automation roles.
  No duplicate currency or unused shop track was introduced.

## Verification

- `npm test` — **219 tests, 0 failures**. The new Zenith suite covers the
  threshold invariant, lifetime gating, overshoot immunity, full reset wipe and
  permanence semantics, every Decree route, atomic purchases, finite-budget
  stagnation, relay ordering and run-age gating, v9 migration, tamper repair,
  counter overflow, nested-save hardening, and the lifetime-Aether invariant.
- `git diff --check` — clean after the post-implementation documentation pass.
- A 24-hour `npm run simulate` completed successfully with the real 100 ms-style
  interleaving, all fourteen generator tiers, 825 Convergences, one Confluence,
  one Apotheosis, fifteen of sixteen relays active, and no Zenith yet. That is
  intentional: the first Zenith gate is a lifetime `1e24` Luminaries target, so
  the new deepest reset is a patient long-term objective rather than a sweep of
  the existing day-scale loop. The simulator also reports 135 bounded Zenith
  Decree levels from the fixed-budget stagnation probe.

# Expansion 10 — Code Audit

This iteration added **Eternity**, the tenth reset layer, the permanent
Eternity currency, the infinite Eternity Doctrine shop, the Aleph Cascade and
Absolute Monolith generator tiers, and the Eternity Relay. Before adding the
content, the audit reread the Decimal implementation, every economy path, all
ten gain functions, state migrations, reset wipe semantics, offline replay,
bootstrap timers, all rendered sections, the simulator, and the complete
existing test suite. The baseline was 219/219 passing tests.

## Pre-implementation findings and fixes

70. **Dead serialized state: the `started` timestamp was never read.** Every
    save created, migrated, and sanitized a `started` field that no engine,
    UI, or test code path ever consumed (verified by grep across the whole
    codebase). Dead state invites save-format drift, so it now has a defined
    role: the Records tab reports the save's age from that timestamp, with a
    clamp that keeps a backwards system clock from rendering a negative
    duration.

71. **Stale measured-pacing documentation.** The README's deep-generator
    milestones no longer matched a deterministic run of the committed code —
    the base commit's simulator reaches the Ascendant Forge at 1 h 20 m and
    the Infinite Loom Engine at 1 h 22 m, not the documented 1 h 24 m / 1 h 31 m.
    Measured pacing is now treated as part of post-implementation
    verification: the table is refreshed from a fresh run of the real
    simulator after every balance change.

## New number-growth content

72. **Eternity and Eternities.** Eternity requires `1e24` lifetime Zeniths —
    deliberately above the prestige-modified gain of a first Zenith, so the
    automation cannot chain two deepest-layer resets back to back — and raises
    that threshold by `1e60` each level, sharper than Zenith's own `1e48`. Its
    reward is computed from the threshold only, with exponent `1/11`; lifetime
    Eternities multiply Aether by the eleventh power, preserving
    `(1/11) × 11 = 1`. Eternity wipes every lower currency and counter,
    including the full Zenith cycle, while Resonance/Harmony, Conduits,
    Attunements, Aether Laws, Vows, Edicts, Accords, Decrees, Relays, and
    Eternity investment survive.

73. **Eternity Doctrines.** Six infinite Aether-and-Eternity upgrades cover
    Aether, Flux, Resonance, Condense, reset rewards, and Zenith gain. Their
    prices grow `1e42` in Aether and `1e24` in Eternities per level while
    effects are at most `2x`, a sharper curve than the Decree shop beneath
    them. Dual-currency purchases are atomic, lifetime Eternities keep the
    passive bonus active after spending, and Radiance feeds the Zenith path
    that reaches the next Eternity threshold. Every repeatable new purchase
    therefore spends Aether and returns to Aether directly or through an
    existing feeder/reset path.

74. **Transfinite generator tiers.** The Aleph Cascade (`4e32` base cost) and
    the Absolute Monolith (`5.6e37`) continue the value-per-aether decay chain
    (`4.67e-4 → 4.0e-4 → 3.39e-4`) so both are bought during normal deep runs
    instead of dominating or idling. Their Conduits derive automatically from
    the generator table, and the gens/upgrades/conduits state arrays pad
    through `safeArr`, so no migration code is needed for the new tiers. The
    measured run buys both (1 h 23 m and 1 h 25 m) well before the first
    Convergence (1 h 38 m), which lands at exactly the same time as the base
    commit — the new tiers join the economy without shifting the reset
    cadence.

75. **Version-11 persistence.** v10 payloads have sixteen historical relay
    slots. The v10→v11 migration inserts exactly one Eternity slot before the
    historical Zenith slot, then pads and sanitizes every new
    Eternity/Doctrine field. As in v9→v10, the source relay count is explicit
    (`V10_RELAY_COUNT = 16`), so the migration cannot misassign legacy
    Zenith, Apotheosis, Confluence, or Realization ownership if later relay
    types are added.

## Post-implementation audit

- **Reset ordering:** automation checks Eternity before Zenith, Apotheosis,
  Confluence, Realization, Unbinding, Convergence, Transcendence,
  Singularity, and Ascension. A missing Eternity Relay blocks every shallower
  automatic reset while Eternity is ready, and the 60-second run-age floor
  still applies at the new depth (regression-tested).
- **Number safety:** all Eternity formulas and Doctrine prices use Decimal;
  the lifetime/banked `max()` guard prevents spending from lowering the
  passive multiplier; threshold-derived gains keep overshoot out of the
  reward. Tampered saves sanitize `eternities`, `eternityTotal`, `eternity`,
  and `doctrines` field by field, and the new currency name deliberately
  avoids the JavaScript `Infinity` literal so the UI's leaked-value audit can
  stay strict.
- **Atomicity and wipes:** Eternity computes its gain before any wipe, charges
  no currency itself, preserves all permanent investment tracks, and only
  resets the layers it owns. Doctrines check both balances before either is
  charged.
- **Progression balance:** Eternity's `1e60` threshold growth outpaces every
  payoff beneath it. Doctrine cost curves (`1e42` and `1e24`) dwarf their
  at-most-2x effects, and the finite-budget probe buys a bounded number of
  levels from paired `1e1000` budgets. The new tiers spend Aether, produce
  Aether and Flux, and the Doctrine shop spends Aether with banked Eternities
  — the primary currency remains part of every new mechanic, and no loop
  creates a standalone secondary-currency victory path.
- **UI and race behavior:** Eternity is integrated into the scrollable
  Permanent and Resets sections, the resource header is progressively
  disclosed, the relay list gains an Eternity group, and the expansion strip
  gains a chip without any internal iteration number or version label.
  Pointer-down render deferral, monotonic frame deltas, bounded bulk
  searches, and chunked offline automation remain active.
- **Dead state check:** `eternities`, `eternityTotal`, `eternity`, and
  `doctrines` each have distinct threshold, multiplier, purchase, or
  automation roles; the previously dead `started` field is now displayed.
  The relay list is seventeen entries with Realization still the final legacy
  slot, verified by the migration and ordering tests.

## Verification

- `npm test` — **242 tests, 0 failures**. The new Eternity suite covers the
  threshold invariant, lifetime gating, overshoot immunity, full reset wipe
  and permanence semantics, every Doctrine route, atomic purchases,
  finite-budget stagnation, relay ordering and run-age gating, v10 migration,
  tamper repair, the transfinite tiers' value ordering and play integration,
  and the Doctrine reward tracks.
- `git diff --check` — clean after the post-implementation documentation pass.
- A 24-hour `npm run simulate` completed successfully with the real 100 ms
  interleaving (see the refreshed pacing table in the README): all sixteen
  generator tiers in use, the two transfinite tiers bought during the first
  Transcendence-cycle climb, the same Convergence cadence as the base commit,
  and no Eternity yet. That is intentional: the first Eternity gate is a
  lifetime `1e24` Zeniths target that sits above the first Zenith's own gain,
  so the new deepest reset remains a patient long-term objective rather than
  a sweep of the day-scale loop.

# Expansion 11 — Code Audit

This iteration added **Infinitude**, the eleventh reset layer, the permanent
Infinitude currency, the infinite Infinitude Tenet shop, the Ouroboros Reactor
and Boundless Spire generator tiers, and the Infinitude Relay. The pre-implementation
review covered the Decimal representation, every reset gain and wipe path, save
migrations, relay ordering, offline replay, bootstrap actions, rendered sections,
and the simulator. The baseline was 242/242 passing tests.

## Pre-implementation findings and fixes

76. **Googology prices must not pass through JavaScript numbers.** The new Tenet
    base prices (`1e380` through `1e430`) and two existing Doctrine prices
    (`1e310` and `1e320`) were numeric literals. JavaScript evaluates those
    literals as `Infinity` before `Decimal.from` can inspect them, turning them
    into the Decimal sentinel and making the affected tracks unaffordable. The
    prices are now decimal strings, preserving their intended values. A regression
    test checks every deep-shop price against its Decimal representation.
77. **Deep content needs an explicit save boundary.** v11 payloads have seventeen
    historical relay slots. The v11→v12 migration inserts Infinitude immediately
    before Eternity using that source count, then pads the two new generator
    tiers through the existing `safeArr` path. New banked/lifetime currencies,
    the reset counter, and all six Tenet tracks are serialized and sanitized
    field by field.

## New number-growth content

78. **Infinitude and Infinitudes.** Infinitude requires `1e24` lifetime Eternities
    and raises that threshold by `1e72` per level, sharper than Eternity's own
    `1e60`. Reward is threshold-derived with exponent `1/12`; lifetime Infinitudes
    multiply Aether by the twelfth power, preserving `(1/12) × 12 = 1`. The reset
    wipes every lower currency and counter, including the complete Eternity cycle,
    while Infinitudes, their lifetime record, Tenets, and all older permanent
    investments survive. Failed resets do not mutate state, and overshoot cannot
    increase the reward.
79. **Infinitude Tenets.** Six infinite Aether-and-Infinitude upgrades cover Aether,
    Flux, Resonance, Condense, every reset reward, and Eternity gain. Aether cost
    grows `1e48` and Infinitude cost grows `1e30` per level while effects are at
    most `2x`. Dual-currency purchases are atomic; lifetime Infinitudes keep the
    passive multiplier active after banked Infinitudes are spent. Every track has
    a production or reset path back to Aether.
80. **Boundless generator tiers.** Ouroboros Reactor (`8e39` base cost) and
    Boundless Spire (`1.2e42`) continue the strictly decreasing value-per-Aether
    chain. Their Conduits and upgrade state are generated by the existing tables,
    so they participate in normal production, upgrades, Conduits, automation, and
    saves without a parallel code path.
81. **Infinitude Relay.** The relay is inserted at the deepest end of the configured
    relay order. Automation checks Infinitude before Eternity and every shallower
    layer; a missing deepest relay blocks shallower automatic resets, and the
    existing 60-second run-age floor applies at the new depth.

## Post-implementation audit

- **Number safety:** a recursive config audit found no remaining non-finite numeric
  constants. The overflowing Doctrine/Tenet prices are Decimal-safe strings. Reset
  requirements, rewards, costs, multipliers, and formatting continue to use Decimal;
  no new division by zero or negative-currency path was introduced.
- **Save integrity:** fresh saves and v11 migrations round-trip without losing legacy
  relay ownership or existing currencies. `infinitudes`, `infinitudeTotal`,
  `infinitude`, and `tenets` have defaults, serialization, bounds, and tamper repair.
  The save version is 12; the storage key remains unchanged.
- **Exploits and dead code:** threshold-only rewards prevent overshoot feedback;
  lifetime-versus-banked gating prevents spending from weakening production; both
  Tenet balances are checked before either is charged. Every new state key and shop
  track has a threshold, multiplier, purchase, automation, UI, or simulation role.
- **Performance and races:** the header still updates individually without a DOM
  rebuild, panel rendering remains on the existing 400 ms cadence with pointer-down
  deferral, bulk searches stay bounded, and offline replay remains chunked. The new
  relay participates in the same deepest-first automation pass as every other reset.
- **UI:** the scrollable Permanent section gains Tenets, Resets gains Infinitude,
  Automation gains an Infinitude group, Records includes the new counters, and the
  header progressively discloses Infinitudes. No internal expansion codename or
  expansion version number is rendered.
- **Progression balance:** the new generator value chain remains strictly decreasing;
  Tenet price curves outgrow their effects; the finite paired-budget probe is bounded.
  The primary currency remains part of every new purchase and all secondary rewards
  feed Aether directly or through an existing feeder/reset path.

## Verification

- `npm test` — **263 tests, 0 failures**. The new suite covers the threshold and
  multiplier invariants, lifetime gating, overshoot immunity, complete wipes and
  permanence, failed-reset atomicity, every Tenet route and reset-reward track,
  dual-currency atomicity, finite-budget stagnation, relay ordering and run-age
  gating, v11 migration, tamper repair, overflowing prices, generator integration,
  UI rendering, and bootstrap action wiring.
- `git diff --check` — clean.
- A full 24-hour `npm run simulate` completed successfully with no `NaN`, `Infinity`,
  `undefined`, division-by-zero, or runtime-error markers. It used all eighteen
  generator tiers, reached 824 Convergences, five Unbinding milestones, two
  Realizations, one Confluence, and one Apotheosis, and reported 77 bounded Tenet
  levels from the fixed-budget probe. The first Convergence remains at 1 h 38 m;
  the new tiers appear at 1 h 26 m and 1 h 27 m, with only a small later-pacing
  shift. Zenith, Eternity, and Infinitude remain intentionally beyond the 24-hour
  window. The simulator log is retained outside the repository at
  `/tmp/aetherbound-sim.log` for this session's inspection.

# Expansion 12 — Code Audit (reconstructed)

No audit section was written for this expansion, so the number was skipped in this
log. The entry is rebuilt from the save-format notes in `js/state.js` (save v12)
and the configuration. The number is inferred from the save version, not from a
recorded label.

## Content

1. **Infinitude layer (eleventh reset rung).** Requires `1e24` lifetime Eternities,
   scaled by `1e72` per level. Gain exponent `1/12` against multiplier exponent `12`,
   so the two cancel and the overshoot gain is the same as in the layers below.
2. **Infinitude Tenets.** Five tracks (Abundance, Current, Harmony, Return,
   Recurrence). Each level costs `1e48×` Aether and `1e30×` Infinitudes, against
   effects of at most ×2, so the price curves eventually dominate and the layer has
   a soft stagnation point.
3. **Infinitude Relay.** Inserted immediately before the Eternity relay, using the
   historical seventeen-entry layout, so every legacy relay flag keeps its meaning.
4. **Save v12.** `migrateV11` carries every field forward. Infinitudes and Tenet
   levels start at zero.

No dedicated test file exists. The layer is exercised by `test/expansion11.test.js`
and `test/expansion13.test.js`, which both reference Infinitude.

# Expansion 13 — Code Audit

This iteration added **Paragon**, the twelfth reset layer, the permanent Paragon
currency, the six-track Paragon Sigil shop, and the Paragon Relay at the deepest
end of the relay order. The save format moves to v13 with a `migrateV12` path.
The baseline was 263/263 passing tests.

## Pre-implementation findings and fixes

82. **Stale "deepest" copy.** The Apotheosis panel still called itself "the
    deepest reset" after Eternity and Infinitude existed. The copy now reads "a
    deep reset", and the Paragon panel owns the "deepest" description.
83. **Inconsistent layer name.** The Apotheosis title and button said
    "Apotheose" while every other surface said "Apotheosis". Both are corrected.
84. **Relay copy.** The Infinitude relay description was checked against the
    Eternity requirement it actually uses and found correct; no change was needed.
85. **Decimal infinity sentinel (retained).** `Decimal.fromNumber(±Infinity)`
    maps to the `±9.999e(1e15)` sentinel rather than `Number.MAX_VALUE`. It is a
    googology-scale ceiling, not a JavaScript wall, so it is kept. The sentinel
    never reaches a save, because `deserialize` rejects non-finite mantissas.

## New number-growth content

86. **Paragon layer.** Requirement is `1e8` lifetime Infinitudes in the current
    cycle, multiplied by `1e96` per level. Gain is `(req/1e8)^(1/13)`, and lifetime
    Paragons multiply Aether by the thirteenth power, preserving `(1/13) × 13 = 1`.
    The reset wipes every lower currency and counter, including the Infinitude
    cycle. Paragons, lifetime Paragons, Sigils, and older permanent investments
    survive. Overshoot cannot increase the reward. A failed reset does not mutate
    state. The first Paragon needs three Infinitude resets (total ≈ `1e12` > `1e8`).
87. **Paragon Sigils.** Six tracks: Abundance (×2 Aether), Current (×1.8 flux),
    Harmony (×1.7 resonance), Return (×1.7 condensed Aether), Recurrence (×1.5 every
    reset reward), and Perpetuity (×1.6 Infinitude gain). Each level costs
    `1e54×` Aether and `1e36×` Paragons, against effects of at most ×2. Prices are
    decimal strings above `1e520`. Purchases are atomic dual-currency charges.
88. **Paragon Relay.** Added at the head of the deep relay tail, so it is checked
    first by `runAutomation`. A missing Paragon Relay blocks every shallower
    automatic reset under a ready Paragon, and the existing 60-second run-age
    floor applies.

## Bugs and gaps closed during implementation

89. **Sigil production gap (caught by the new test suite).** The first draft wired
    Sigils into Aether and the reset rewards only. Flux, resonance, and condensed
    Aether were not affected, so the Sigil tracks for those lines were silent. The
    new `every Sigil returns to Aether` test found it. `fluxPS`, `resonancePS`, and
    `condenseGain` now multiply by the matching Sigil track.
90. **Name collision with the render guard.** The Sigil of Infinity name contained
    the word the UI suite forbids in rendered output, so the Infinity track was
    renamed "Sigil of Perpetuity".
91. **Simulator dead-code.** The simulator collected Paragon times without printing
    them and omitted `paragon` from its milestone records. Both are now printed.

## Post-implementation audit

- **Number safety:** probes across Paragon levels `0` to `1e9` and Sigil levels
  `0` to `1e9` produced finite requirements, gains, and costs. Exact-funds purchases
  leave `0`, never a negative balance. A `1e5000` Paragon balance round-trips
  through the save.
- **Save integrity:** v12 migrations insert the Paragon slot at the historical
  eighteen-entry boundary and preserve every legacy relay flag. A v13 save with
  the new slot is not remapped again. Tampered Paragon fields are repaired to zero.
  Older tests that pinned `SAVE_VERSION === 12` now assert `>= 12`.
- **Exploits and dead code:** every new state key has a threshold, multiplier,
  purchase, automation, UI, or simulation role. Lifetime-versus-banked gating
  prevents spending from weakening production. Every Sigil track has a production
  or reset path back to Aether.
- **Performance:** the header updates per frame without a DOM rebuild. Panels stay
  on the 400 ms cadence with pointer-down deferral. The new panels add no per-frame
  work beyond the existing shop render.
- **UI:** the Permanent section gains "Paragon Sigils", Resets gains "Paragon",
  Automation gains a "Paragon Relays" group, Records includes the counters, and the
  header discloses Paragons progressively. No expansion codename or version number
  is rendered, and a UI test enforces it.

## Verification

- `npm test` — **281 tests, 0 failures**. The new `test/expansion13.test.js` covers
  the threshold and multiplier invariant, lifetime gating, overshoot immunity,
  complete wipes and survivals, failed-reset atomicity, deepest-first automation
  and the run-age floor, Sigil atomicity and price-decimal safety, every Sigil
  route back to Aether, the finite-budget stagnation probe, v12 migration, and
  tamper repair.
- `npm run simulate` (one simulated day) completed with exit code 0. The first
  Convergence stays at 1 h 38 m and the Unbinding, Realization, and Confluence
  milestones are unchanged from Expansion 11, so the new layer adds no early-game
  pacing shift. The Paragon gate lies beyond the 24-hour window by design. A
  `1e1000` paired Sigil budget buys 53 levels, which is bounded.

# Expansion 14 — Code Audit

This iteration added **Apex**, the thirteenth reset layer, the permanent Apex
currency, the six-track Apex Seal shop, the Apex Relay at the deepest end of
the relay order, and the Diagonal Engine / Ackermann Reactor generator tiers.
The save format moves to v14 with a `migrateV13` path. The baseline was
281/281 passing tests.

## Pre-implementation findings and fixes

92. **Signed-overflow leaks in `Decimal.toNumber()`.** The plain-exponent
    shortcut returned `+Infinity` for every exponent above 308 regardless of
    the mantissa sign (`D("-1e400").toNumber()` was `+Infinity`), and the
    nested-exponent branch returned `+Infinity` whenever the exponent's
    magnitude exceeded 308 — including deeply negative exponents, where the
    true value underflows to zero. `toNumber()` now returns a signed infinity
    for huge positive exponents and `0` for huge negative ones.
93. **`Decimal.floor()` produced the MAX sentinel for tiny nested values.**
    Because of finding 92, `new Decimal(1, D("-1e10")).floor()` returned
    `9.999e1000000000000000` (via `fromNumber(Infinity)`) for a value that is
    effectively zero. Plain negative values that underflow `toNumber()` to
    zero also floored to `0` instead of `-1` (`D("-1e-400")`). `floor()` now
    resolves the sign from the exponent/mantissa when the magnitude is far
    below 1.
94. **`Decimal.fromString()` could not parse its own output.** Nested values
    print as `1.000e1.45e6`, but the string parser accepted only a single
    fractional exponent, so a round-trip through `toString()` threw — and a
    save field carrying that shape would silently zero in `safeDec`. The
    parser now handles a recursive exponent (depth-capped at the same 128
    levels `fromJSON` uses, so a crafted `1e1e1e…` string fails cleanly) and
    accepts a leading `+`. Malformed strings still throw.
95. **Stale "deepest" copy.** The Confluence and Apotheosis expansion-strip
    chips still called their resets "the deepest reset" several layers after
    they stopped being deepest, and the Paragon reset panel owned the word
    "deepest". The strip copy now reads neutrally for those layers, the
    Paragon panel reads "the reset beyond Infinitude", and the new Apex
    panel owns "deepest".
96. **Wrong flux/generator hints.** The Flux panel claimed flux buys
    "Amplifiers and Conduits" (Conduits are bought with Aether), and the
    Generators panel claimed flux arrives "from the Condenser up" (every
    tier produces flux). Both hints are corrected.
97. **README drift.** The intro still said "eleven reset layers" and
    "eighteen tiers", the Permanent list omitted Paragon Sigils, and the
    secondary-currency list omitted Paragons. All are refreshed below.

## New number-growth content

98. **Apex layer.** Requirement is `1e24` lifetime Paragons in the current
    cycle, multiplied by `1e120` per level (continuing the deep layers'
    +24 exponent step: 48 / 60 / 72 / 96 / 120). Gain is
    `(req/1e24)^(1/14)`, and lifetime Apexes multiply Aether by the
    fourteenth power, preserving `(1/14) × 14 = 1`. The reset wipes every
    lower currency and counter, including the Paragon cycle. Apexes,
    lifetime Apexes, Seals, and older permanent investments survive.
    Overshoot cannot increase the reward, and a failed reset does not mutate
    state. The `1e24` base gate sits above the bare first Paragon gain of 1,
    so the first Apex needs a second Paragon rather than chaining two
    deepest-layer resets back to back.
99. **Apex Seals.** Six tracks: Abundance (×2 Aether), Current (×1.8 flux),
    Harmony (×1.7 resonance), Return (×1.7 condensed Aether), Recurrence
    (×1.5 every reset reward), and Supremacy (×1.6 Paragon gain). Each level
    costs `1e60×` Aether and `1e42×` Apexes — each continuing the previous
    deep shops' +6 exponent step — against effects of at most ×2. Prices are
    decimal strings above `1e620`. Purchases are atomic dual-currency
    charges, and every track is wired into production or a reset reward
    (`fluxPS`, `resonancePS`, `condenseGain`, all twelve prestige gains, and
    `paragonGain` for the Supremacy feeder).
100. **Apex generator tiers.** Diagonal Engine (`1.8e44` base, `3.6e40`
     Aether/unit) and Ackermann Reactor (`2.7e46`, `4.5e42`) continue the
     strictly decreasing value-per-Aether chain (2.4e-4 → 2.0e-4 → 1.7e-4).
     Their Conduits and upgrade state come from the existing tables, so they
     join production, automation, and saves with no parallel code path.
     Flux scales with Aether output rather than repeating the Boundless
     pair's outsized flux jump.
101. **Apex Relay.** Inserted at the head of the deep relay tail, so it is
     checked first by `runAutomation`. A missing Apex Relay blocks every
     shallower automatic reset under a ready Apex, and the existing
     60-second run-age floor applies.

## Bugs and gaps closed during implementation

102. **Simulator Sigil levels were never printed.** The final-state report
     printed every shop except Paragon Sigils even though the simulator buys
     them. Seals and Sigils are both printed now, alongside Apexes and the
     Apex counter, and Apex firsts/times are tracked like every other layer.
103. **Hardcoded tier counts.** Two older suites pinned `GEN_COUNT === 18`;
     both now pin `20`, matching the new ladder size.

## Post-implementation audit

- **Number safety:** probes across Apex levels `0` to `1e9` and Seal levels
  `0` to `1e9` produced finite requirements, gains, costs, and shop
  multipliers. Exact-funds Seal purchases leave `0`, never a negative
  balance. A `1e5000` Apex balance round-trips through the save, nested
  exponent strings round-trip through `fromString`, and `tick` with NaN /
  infinite / negative / huge `dt` never yields a non-finite gain.
- **Save integrity:** v13 migrations insert the Apex slot at the historical
  nineteen-entry boundary and preserve every legacy relay flag; v12 payloads
  chain through both insertions. The two new generator tiers pad to zero via
  `safeArr`. A v14 save with the new relay slot is not remapped again.
  Tampered Apex fields are repaired to zero, and the lifetime/banked `max()`
  guard keeps the passive multiplier intact after Seal purchases.
- **Exploits and dead code:** every new state key has a threshold,
  multiplier, purchase, automation, UI, or simulation role. Threshold-derived
  gains keep overshoot out of the reward; lifetime-versus-banked gating
  prevents spending from weakening production; both Seal balances are
  checked before either is charged. A Paragon reset does not wipe Apexes or
  Seals (regression-tested).
- **Performance:** the header updates per frame without a DOM rebuild.
  Panels stay on the 400 ms cadence with pointer-down deferral. The new
  panels add no per-frame work beyond computing one more shop's mods inside
  the existing multiplier passes.
- **UI:** the Permanent section gains "Apex Seals", Resets gains "Apex",
  Automation gains an "Apex Relays" group, Records includes the counters,
  the header discloses Apexes progressively, and the expansion strip gains
  an Apex chip. No internal iteration codename or version number is
  rendered, and a UI test enforces it.

## Verification

- `npm test` — **308 tests, 0 failures**. The new `test/expansion14.test.js`
  covers the threshold and multiplier invariants, lifetime gating, overshoot
  immunity, complete wipes and survivals (including Apex surviving a
  Paragon reset), failed-reset atomicity, deepest-first automation and the
  run-age floor, Seal atomicity and price-decimal safety, every Seal route
  back to Aether, the finite-budget stagnation probe, the generator value
  chain and tier integration, v13 (and chained v12) migration, and tamper
  repair. Four Decimal regressions cover signed `toNumber`, tiny-value
  `floor`, and nested-string parsing.
- `npm run simulate` (one simulated day) completed with exit code 0 and no
  `NaN` / `Infinity` / `undefined` markers in the log. All twenty generator
  tiers are used; the Diagonal Engine and Ackermann Reactor land at 1 h 29 m
  and 1 h 30 m; the first Convergence stays at 1 h 38 m. Later milestones
  shift by one minute (first Unbinding 4 h 15 m, first Realization 7 h 53 m,
  first Confluence and Apotheosis 17 h 33 m) because the new tiers are
  bought in the first deep cycle. The run reaches 823 Convergences with the
  usual two-minute median gap, 90 levels of every Aether Law, and two
  levels of every Aeon Edict and Luminary Accord. Zenith through Apex sit
  beyond the 24-hour window by design, and a paired `1e1000` Aether/Apex
  budget buys 38 Seal levels, which is bounded.

# Expansion 15 — Code Audit

This iteration added **Ultima**, the fourteenth reset layer, the permanent Ultima
currency, the six-track Ultima Mandate shop, the Ultima Relay at the deepest end
of the relay order, and the Busy Beaver Engine / Goodstein Reactor generator
tiers. The save format moves to v15 with a `migrateV14` path. The baseline was
308/308 passing tests.

## Pre-implementation findings and fixes

104. **Wrong-layer feeder double-dips.** Every deep shop's final track boosts the
     gain of the layer *beneath* it (its own requirement currency), but two
     tracks also inflated the reward one layer up. The Decree of Radiance
     (Luminary gain) was multiplied into `zenithGain` as well as
     `apotheosisGain`, and the Seal of Supremacy (Paragon gain) was multiplied
     into `apexGain` as well as `paragonGain` — probed directly: five levels of
     either track raised the wrong layer's reward. Both tracks now feed only
     the reward they name; `zenithGain` keeps the Doctrine of Radiance track
     (Zenith gain) and `apexGain` gains the new Mandate of the Apex track
     (Apex gain), which is its correct feeder. Regression tests pin both
     exclusions in each direction.
105. **Stale "deepest" copy.** The Apex expansion-strip chip and the Apex reset
     panel still called Apex the deepest reset. The chip now reads "the reset
     beyond Paragon" and the Ultima panel owns "deepest" copy.
106. **Simulator and suite pins.** The simulator's hardcoded generator notes
     stopped at index 19, three older suites pinned `GEN_COUNT === 20`, and the
     Expansion 14 migration test built its v13/v12 relay layouts by filtering
     only the newest relay. All are extended to the new layout (22 tiers,
     Ultima slot excluded from the historical layouts).

## New number-growth content

107. **Ultima layer.** Requirement is `1e24` lifetime Apexes in the current
     cycle, multiplied by `1e144` per level (continuing the deep layers' +24
     exponent step: 48 / 60 / 72 / 96 / 120 / 144). Gain is
     `(req/1e24)^(1/15)`, and lifetime Ultimates multiply Aether by the
     fifteenth power, preserving `(1/15) × 15 = 1`. The reset wipes every lower
     currency and counter, including the Apex cycle. Ultimates, lifetime
     Ultimates, Mandates, and older permanent investments survive. Overshoot
     cannot increase the reward, and a failed reset does not mutate state. The
     `1e24` base gate sits above the bare first Apex gain of 1, so the first
     Ultima needs a second Apex rather than chaining two deepest-layer resets
     back to back.
108. **Ultima Mandates.** Six tracks: Abundance (×2 Aether), Current (×1.8 flux),
     Harmony (×1.7 resonance), Return (×1.7 condensed Aether), Recurrence
     (×1.5 every reset reward), and Apex (×1.6 Apex gain). Each level costs
     `1e66×` Aether and `1e48×` Ultimates — each continuing the previous deep
     shops' +6 exponent step — against effects of at most ×2. Prices are
     decimal strings above `1e720`. Purchases are atomic dual-currency charges,
     and every track is wired into production or a reset reward (`fluxPS`,
     `resonancePS`, `condenseGain`, all thirteen prestige gains, and `apexGain`
     for the Apex feeder; the Recurrence track additionally lifts `ultimaGain`).
109. **Ultima generator tiers.** Busy Beaver Engine (`4.1e48` base, `5.7e44`
     Aether/unit) and Goodstein Reactor (`6.2e50`, `7.4e46`) continue the
     strictly decreasing value-per-Aether chain (1.7e-4 → 1.4e-4 → 1.2e-4).
     Their Conduits and upgrade state come from the existing tables, so they
     join production, automation, and saves with no parallel code path. Flux
     scales with Aether output rather than repeating an outsized flux jump.
110. **Ultima Relay.** Inserted at the head of the deep relay tail, so it is
     checked first by `runAutomation`. A missing Ultima Relay blocks every
     shallower automatic reset under a ready Ultima, and the existing
     60-second run-age floor applies.

## Post-implementation audit

- **Number safety:** probes across Ultima levels `0` to `1e6` (and
  `MAX_SAFE_INTEGER` counters), Mandate levels `0` to `1e9`, and generator
  stacks of `1e6` on all 22 tiers produced finite requirements, gains, costs,
  and shop multipliers. Exact-funds Mandate purchases leave `0`, never a
  negative balance. A `1e1e6` Ultimates balance round-trips through the save,
  and `tick` with NaN / infinite / negative / huge `dt` never yields a
  non-finite gain. A recursive scan found no non-finite numeric constants in
  the config; every new deep price is a Decimal-safe string.
- **Save integrity:** v14 migrations insert the Ultima slot at the historical
  twenty-entry boundary and preserve every legacy relay flag; v13 payloads
  chain through both insertions. The two new generator tiers pad to zero via
  `safeArr`. A v15 save with the new relay slot is not remapped again.
  Tampered Ultima fields are repaired to zero, and the lifetime/banked `max()`
  guard keeps the passive multiplier intact after Mandate purchases.
- **Exploits and dead code:** every new state key has a threshold, multiplier,
  purchase, automation, UI, or simulation role. Threshold-derived gains keep
  overshoot out of the reward; lifetime-versus-banked gating prevents spending
  from weakening production; both Mandate balances are checked before either
  is charged. An Apex reset does not wipe Ultimates or Mandates
  (regression-tested), and the two wrong-layer feeder lines from finding 104
  are removed rather than left to double-count.
- **Performance:** the header updates per frame without a DOM rebuild.
  Panels stay on the 400 ms cadence with pointer-down deferral. The new
  panels add no per-frame work beyond computing one more shop's mods inside
  the existing multiplier passes.
- **UI:** the Permanent section gains "Ultima Mandates", Resets gains
  "Ultima", Automation gains an "Ultima Relays" group, Records includes the
  counters, the header discloses Ultimates progressively, and the expansion
  strip gains an Ultima chip. No internal iteration codename or version
  number is rendered, and a UI test enforces it.

## Verification

- `npm test` — **332 tests, 0 failures**. The new `test/expansion15.test.js`
  covers the threshold and multiplier invariants, lifetime gating, overshoot
  immunity, complete wipes and survivals (including Ultimates surviving an
  Apex reset), failed-reset atomicity, deepest-first automation and the
  run-age floor, Mandate atomicity and price-decimal safety, every Mandate
  route back to Aether, the feeder-audit regressions from finding 104, the
  finite-budget stagnation probe, the generator value chain and tier
  integration, v14 (and chained v13) migration, tamper repair, and UI wiring.
- `npm run simulate` (one simulated day) completed with exit code 0 and no
  `NaN` / `Infinity` / `undefined` markers in the log. All twenty-two
  generator tiers are used; the Busy Beaver Engine and Goodstein Reactor land
  at 1 h 31 m and 1 h 32 m; the first Convergence stays at 1 h 38 m and the
  first Unbinding at 4 h 15 m. The run reaches 824 Convergences with the
  usual two-minute median gap, 90 levels of every Aether Law, and two levels
  of every Aeon Edict and Luminary Accord. Zenith through Ultima sit beyond
  the 24-hour window by design, and a paired `1e1000` Aether/Ultima budget
  buys 26 Mandate levels, which is bounded.

# Expansion 16 — Code Audit

This iteration added **Pinnacle**, the fifteenth reset layer, the permanent
Pinnacle currency, the six-track Pinnacle Crest shop, the Pinnacle Relay at the
deepest end of the relay order, **generator count milestones**, and three
resonator tiers, plus a hardening pass on the frame loop and the number
formatter. The save format moves to v16 with a `migrateV15` path. The baseline
was 332/332 passing tests.

## Pre-implementation findings and fixes

111. **Five copies of the per-tier production formula.** `baseAetherPS`,
     `fluxPS`, `conduitValue`, the relay purchase loop inside `runAutomation`,
     the generator panel in `ui.js`, and `tools/simulate.mjs` each rebuilt
     `count x broken-in x harmony x milestone x laws` by hand. Any new
     multiplier added to one and not the others leaves the displayed income,
     the automation's greedy buying, and the real tick disagreeing — the same
     shape as finding 104's feeder double-count. The tier formulas now exist
     once (`genAetherOutput`, `genFluxOutput`, `genMarginalAether`) and every
     caller, including the panel and the simulator, goes through them.
112. **A long frame was banked without automation.** The live loop ticked the
     whole (capped) delta in one call and then ran a single automation pass, so
     a backgrounded tab for twenty minutes produced twenty minutes of Aether
     that no relay was ever allowed to spend, and idle play silently stopped
     acting for the length of the stall. `advance()` now replays long frames in
     `OFFLINE_STEP_SECONDS` chunks with `runAutomation` between them, and
     `applyOffline` delegates to it instead of keeping a second, subtly
     different copy of the same loop.
113. **`undefined` counts killed the render loop.** The production loops tested
     `count === 0` rather than falsiness, so a state whose `gens`/`resGens`
     array was shorter than the configured ladder pushed `undefined` into a
     Decimal addition and threw `Cannot convert undefined to Decimal` out of
     `renderHeader`. Reproduced while growing the resonator ladder. The guards
     are now falsy checks, and every fixture sizes its arrays from the config
     constants so the class of failure cannot come back through a new tier.
114. **`1000K`, `1000M`, `1000No`.** `fmt` picked the suffix from
     `floor(e/3)` and only then rounded the mantissa, so any mantissa that
     rounded up across the boundary printed four digits: `9.996e5` rendered as
     `1000K`, `9.9999e8` as `1000M`, `9.995e32` as `1000No`. The rounding step
     now runs first and promotes the suffix when it reaches 1000.
115. **Milestone multipliers were recomputed every frame.** With twenty-two
     tiers the multiplier was two `pow` calls per tier per frame (once for the
     income readout, once for the marginal-value comparison). The multiplier is
     a pure function of the step count, so the forty possible values are now
     cached once (`MILESTONE_MULT`) and shared.

## New number-growth content

116. **Pinnacle layer.** Requirement is `1e24` lifetime Ultimates in the current
     cycle, multiplied by `1e168` per level; the reward is
     `(req / 1e24)^(1/16)` Pinnacles. `GAIN_EXP x MULT_EXP = 1` keeps the usual
     reward/requirement balance: the requirement grows `1e168` per level while
     the gain exponent shrinks the overshoot factor to a sixteenth, so each
     Pinnacle level demands strictly more Ultimates than the last.
117. **Pinnacle Crests.** Six permanent tracks bought with Aether *and* banked
     Pinnacles at once: `x1e72` Aether and `x1e54` Pinnacles per level (the next
     step after the Mandate shop's `1e66`/`1e48`), against `x2` Abundance, `x1.8`
     Current, `x1.7` Harmony, `x1.7` Return, `x1.5` Recurrence and `x1.6`
     Ascendancy. Every track is Aether or a production/reset input to it, and
     Ascendancy feeds the Ultima reward the Pinnacle requirement is read from,
     so the primary currency stays central at the newest depth. Both balances
     are checked before either is charged.
118. **Generator count milestones.** Every 25 units doubles that tier's next
     threshold (25, 50, 100, …) and grants `x1.25` to that tier's output, capped
     at forty steps. Output is `n * 1.25^(log2(n/25))`, a power law of `n^0.322`,
     against a `1.15^n` unit price, so marginal value strictly decreases at
     every count — the milestone cannot be farmed into infinite growth.
119. **Three resonator tiers.** `Fractal Choir` (`9.2e9`), `Absolute Tuning
     Fork` (`2.4e11`), giving Resonance (and through Harmony, Aether) a
     mid-to-deep buying target instead of one saturated bell.
120. **Pinnacle Relay.** Sits at the deepest index of the relay order, awaits
     the first manual Pinnacle, and obeys the same 60-second run-age floor; a
     ready deeper reset still blocks every shallower automatic reset.
121. **Save v16.** `relays`, `pinnacles`, `pinnacleTotal`, `crestAether`,
     `crestPinnacles` and `crests` are serialized, `migrateV15` inserts the
     Pinnacle relay slot into historical layouts, and every new key is
     sanitized to a clean default (non-negative, clamped, array padded to
     `PINNACLE_CRESTS.length`).

## Post-implementation audit

- **Invariants.** `GAIN_EXP * MULT_EXP = 1` holds for the new layer, pinned by
  test. Lifetime-versus-banked Pinnacles are separated so buying Crests can
  never weaken the passive multiplier, and a Pinnacle reset never touches
  Crests, banked Pinnacle totals, or anything below the Ultima cycle that
  survives Ultima.
- **Atomicity.** A failed Pinnacle (or a failed Crest purchase) charges
  nothing: both budgets are verified before either is spent, and reset
  side-effects only run after the threshold check.
- **Races and drift.** `advance()` chunks long frames with the automation pass
  interleaved and replays hostile `dt` values (negative, `NaN`, `Infinity`)
  as no-ops. Every count is `Math.max(0, …)` clamped and every cost is a
  Decimal, so a tampered or float-drifted count cannot produce a negative
  price or a non-finite balance.
- **Exploits and dead code.** The count milestone is threshold-derived, so
  overshoot never feeds a larger reward; the Crest price continues the deep
  shops' exponent rhythm, so it staggers. An unused-export scan over every
  module found none; the action audit (`data-action` values against
  `main.js` handlers) found no unhandled button and no handler without a
  trigger.
- **Performance** (saturated twenty-two-tier state, DOM stubbed): tick 1.19 ms,
  header 1.05 ms, production panel 1.94 ms, resets panel 1.18 ms, three
  automation passes 0.006 ms. Panels stay on the 400 ms cadence with
  pointer-down deferral, the header updates per frame without a DOM rebuild,
  and the milestone cache removed the per-tier `pow` work.
- **UI.** The header discloses Pinnacles profitably, the Permanent section
  gains "Pinnacle Crests", Resets gains "Pinnacle", Automation gains a
  "Pinnacle Relays" group, the generator panel shows the next milestone and
  the current tier multiplier, Records includes the new counters, and the
  expansion strip gains a Pinnacle chip. No internal iteration codename or
  version number appears in the rendered page (asserted by test), and no
  formatted value can regress to `1000K`.

## Verification

- `npm test` — **365 tests, 0 failures**. The new `test/expansion16.test.js`
  (32 tests) covers the Pinnacle exponent invariant, threshold and gain
  monotonicity, the lifetime gating, complete wipes and survivals, failed-reset
  atomicity, deepest-first automation with a missing relay, Crest cost growth,
  dual-currency atomicity, bounded stacks, feeder routes, the milestone power
  law, the strictly decreasing marginal value, deep resonator tiers, chunked
  `advance` with hostile deltas, the v14/v15/v16 migrations, tamper sanitizing,
  save round-trips, and the rendered UI.
- `npm run simulate` (24 simulated hours, 12 m 17 s wall) exited 0 with no
  `NaN`, `Infinity` or `undefined` in the log. The run reaches 830
  Convergences, five Unbindings, two Realizations, one Confluence and one
  Apotheosis; all twenty-two generator tiers are used with peak counts of
  116 / 93 / 75 / 50 / 41, so the milestone tiers are exercised. The first
  Convergence lands at 1 h 30 m and the first Unbinding at 4 h 5 m — slightly
  earlier than the pre-milestone baseline, which is the intended early-game
  lift. Zenith through Pinnacle sit beyond the window by design, and every
  finite-budget stagnation probe stays bounded, including 16 Crest levels from
  paired `1e1000` budgets.

# Expansion 17 — Code Audit

This iteration added **Summit**, the sixteenth reset layer, the permanent
Summit currency, the six-track Summit Crown shop, the Summit Relay at the
deepest end of the relay order, the Hydra Reactor / Graham Engine generator
tiers, and the Omega Tuning Fork / Eternal Choir resonator tiers. The save
format moves to v17 with a `migrateV16` path. The baseline was 365/365 passing
tests.

## Pre-implementation findings and fixes

122. **Stale "deepest" copy.** The Ultima expansion-strip chip and the Ultima
    reset panel still called Ultima the deepest reset, one layer after
    Pinnacle took that title. The chip and panel now read "the reset above
    Apex", and the Summit panel owns "deepest" copy.
123. **Historical relay-layout fixtures.** The Expansion 10/11/13/14/15/16
    migration suites built their legacy relay layouts by filtering only their
    own era's newest relay out of the *current* relay list. Adding the Summit
    relay would leave those fixtures one (or more) entries too long, so the
    explicit historical source counts in the chained migrations would skip
    their splice and misalign every legacy flag after the insertion point.
    Each fixture now excludes every relay added after its own era, restoring
    the true historical counts (16/17/18/19/20/21). The four suites that
    pinned `GEN_COUNT === 22` now pin 24, matching the new ladder size.
124. **Probes that came back clean.** A recursive scan found no non-finite
    numeric constants in the config, the Crest feeder probe confirmed the
    Ultima track lifts only the Ultima reward (no wrong-layer double-dip of
    the finding-104 shape), and hostile `dt` probes (`NaN`, `Infinity`,
    negative, `1e308`) stayed finite. The baseline suite was 365/365 green.

## Bugs closed during implementation

125. **New generator tiers drafted 10x too weak.** The first Hydra/Graham
    output values put their value-per-aether at `9.8e-6`/`8.2e-6` instead of
    the intended `9.8e-5`/`8.2e-5` — a full order-of-magnitude cliff after the
    Goodstein Reactor's `1.19e-4` that would have made both tiers dead weight.
    A value-chain probe caught it before the tests were written; outputs and
    flux were scaled up 10x and the full chain is now pinned by test.

## New number-growth content

126. **Summit layer.** Requirement is `1e24` lifetime Pinnacles in the current
    cycle, multiplied by `1e192` per level (continuing the deep layers' +24
    exponent step: 48 / 60 / 72 / 96 / 120 / 144 / 168 / 192). Gain is
    `(req/1e24)^(1/17)`, and lifetime Summits multiply Aether by the
    seventeenth power, preserving `(1/17) × 17 = 1`. The reset wipes every
    lower currency and counter, including the Pinnacle cycle. Summits,
    lifetime Summits, Crowns, and older permanent investments survive.
    Overshoot cannot increase the reward, and a failed reset does not mutate
    state. The `1e24` base gate sits above the bare first Pinnacle gain of 1,
    so the first Summit needs a second Pinnacle rather than chaining two
    deepest-layer resets back to back.
127. **Summit Crowns.** Six tracks: Abundance (×2 Aether), Current (×1.8 flux),
    Harmony (×1.7 resonance), Return (×1.7 condensed Aether), Recurrence
    (×1.5 every reset reward), and Pinnacle (×1.6 Pinnacle gain). Each level
    costs `1e78×` Aether and `1e60×` Summits — each continuing the previous
    deep shops' +6 exponent step — against effects of at most ×2. Prices are
    decimal strings above `1e880`. Purchases are atomic dual-currency charges,
    and every track is wired into production or a reset reward (`fluxPS`,
    `resonancePS`, `condenseGain`, all fifteen prestige gains, and
    `pinnacleGain` for the Pinnacle feeder; the Recurrence track additionally
    lifts `summitGain`). The feeder is regression-tested in both directions:
    the Pinnacle track lifts only the Pinnacle reward, never the Summit or
    Ultima rewards.
128. **Summit tiers.** Hydra Reactor (`9.4e52` base, `9.2e48` Aether/unit) and
    Graham Engine (`1.4e55`, `1.15e51`) continue the strictly decreasing
    value-per-Aether chain (1.19e-4 → 9.8e-5 → 8.2e-5). Their Conduits and
    upgrade state come from the existing tables, so they join production,
    automation, and saves with no parallel code path. The Omega Tuning Fork
    (`5.8e12`) and Eternal Choir (`1.5e14`) extend the resonator value chain
    the same way (1.92e-5 → 1.60e-5 → 1.33e-5).
129. **Summit Relay and save v17.** The relay is inserted at the head of the
    deep relay tail, so it is checked first by `runAutomation`; a missing
    Summit Relay blocks every shallower automatic reset under a ready Summit,
    and the existing 60-second run-age floor applies. `migrateV16` inserts
    the Summit slot at the historical twenty-two-entry boundary (before
    Pinnacle) and preserves every legacy relay flag; v15 payloads chain
    through both insertions. The new generator and resonator tiers pad to
    zero via `safeArr`. The two new state pairs (`summits`/`summitTotal`,
    `summit`, `crowns`) are serialized and sanitized field by field.

## Post-implementation audit

- **Number safety:** probes across Summit levels `0` to `1e6`, Crown levels
  `0` to `1e9`, and saturated 24-tier stacks produced finite requirements,
  gains, costs, and shop multipliers. Exact-funds Crown purchases leave `0`,
  never a negative balance. A `1e1e6`-scale balance round-trips through the
  save, `tick`/`advance` with `NaN` / infinite / negative / huge `dt` never
  yield a non-finite gain, and a recursive config scan found no non-finite
  numeric constants (every new deep price is a Decimal-safe string).
- **Save integrity:** v16 migrations insert the Summit slot at the historical
  twenty-two-entry boundary and preserve every legacy relay flag; v15
  payloads chain through both deep insertions. A v17 save with the new relay
  slot is not remapped again. Tampered Summit fields are repaired to zero,
  and the lifetime/banked `max()` guard keeps the passive multiplier intact
  after Crown purchases.
- **Exploits and dead code:** every new state key has a threshold,
  multiplier, purchase, automation, UI, or simulation role. Threshold-derived
  gains keep overshoot out of the reward; lifetime-versus-banked gating
  prevents spending from weakening production; both Crown balances are
  checked before either is charged. A Pinnacle reset does not wipe Summits
  or Crowns (regression-tested in both directions). An action audit over
  `js/ui.js` found every concrete `data-action` handled in `js/main.js` and
  every reset layer reachable from both the Resets panel and automation.
- **Performance:** on a saturated 24-tier, googology-scale state a tick
  costs ~0.9 ms and a full global-multiplier pass ~0.16 ms. The header
  updates per frame without a DOM rebuild; panels stay on the 400 ms cadence
  with pointer-down deferral. The new panels add no per-frame work beyond
  computing one more shop's mods inside the existing multiplier passes.
- **UI:** the Permanent section gains "Summit Crowns", Resets gains
  "Summit", Automation gains a "Summit Relays" group, Records includes the
  counters, the header discloses Summits progressively, and the expansion
  strip gains a Summit chip. No internal iteration codename or version
  number is rendered, and a UI test enforces it.

## Verification

- `npm test` — **389 tests, 0 failures**. The new `test/expansion17.test.js`
  covers the threshold and multiplier invariants, lifetime gating, overshoot
  immunity, complete wipes and survivals (including Summits surviving a
  Pinnacle reset), failed-reset atomicity, deepest-first automation and the
  run-age floor, Crown atomicity and price-decimal safety, every Crown route
  back to Aether, the feeder-direction regressions, the finite-budget
  stagnation probe, the generator/resonator value chains and tier
  integration, v16 (and chained v15) migration, tamper repair, and UI
  wiring. The older migration fixtures and generator-count pins were updated
  for the new layout and remain green.
- `npm run simulate` (one simulated day) completed with exit code 0 and no
  `NaN` / `Infinity` / `undefined` markers in the log. All twenty-four
  generator tiers are used; the Hydra Reactor and Graham Engine land at
  1 h 25 m and 1 h 26 m; the first Convergence stays at 1 h 29 m and the
  first Unbinding at 4 h 6 m. The run reaches 829 Convergences with the
  usual two-minute median gap, 90 levels of every Aether Law, and two levels
  of every Aeon Edict and Luminary Accord. Zenith through Summit sit beyond
  the 24-hour window by design, and a paired `1e1000` Aether/Summit budget
  buys 11 Crown levels, which is bounded. The measured pacing table in the
  README was refreshed from this run.

# Expansion 18 — Code Audit (reconstructed)

No audit section was written for this expansion, but it shipped with
`test/expansion18.test.js` (18 tests). This entry is rebuilt from the code, the save
notes (save v18) and that file.

## Content

1. **Horizon layer (seventeenth reset rung).** Requires `1e24` lifetime Summits,
   scaled by `1e216` per level. Gain exponent `1/18` against multiplier exponent
   `18`. Horizon uses lifetime Summits rather than banked ones.
2. **Horizon Mirrors.** Six tracks: Origin, Current, Harmony, Return, Recurrence,
   and the Summit track. Each level costs `1e84×` Aether (`MIRROR_AETHER_COST_MULT`)
   and `1e66×` Horizons (`MIRROR_HORIZON_COST_MULT`).
3. **Two generator tiers and two Resonator tiers.** `safeArr` pads the per-tier
   arrays to the configured length, so no explicit padding was needed.
4. **Horizon Relay and save v18.** The relay is inserted immediately before Summit,
   using the historical twenty-three-entry layout. Legacy relay flags keep their
   meaning, and every Horizon field is serialized and sanitized.

## Verification

`test/expansion18.test.js` covers the threshold and multiplier invariant, the
lifetime-Summit source, overshoot immunity, the wipe that keeps investments,
failed-reset atomicity, lifetime-Horizon multipliers, Mirror atomicity and cost
curves, finite paired budgets, the Summit feed, the v17 migration with its relay
slot, and tamper repair.

# Expansion 19 — Code Audit

This iteration added **Eschaton**, the eighteenth reset layer, the permanent
Eschaton currency, the six-track Eschaton Verdict shop, the Eschaton Relay at
the deepest end of the relay order, the Strong Critical Graph / Loader Number
Engine generator tiers, and the Graham Tuning Fork / Loader Chime resonator
tiers. The save format moves to v19 with a `migrateV18` path. The baseline was
407/407 passing tests. The Horizon layer and Mirror shop shipped in the
previous iteration without an audit section or a README test-count refresh;
both gaps are closed below.

## Pre-implementation findings and fixes

130. **Stale "deepest" copy and a duplicate chip name.** The Summit strip chip
    and Summit reset panel still called Summit the deepest reset, and the
    Horizon chip and panel repeated the claim after Horizon took the title.
    The strip also used "Horizon" for two different chips (the Event Horizon
    generator pair and the Horizon reset layer), and the Summit/Horizon panels
    omitted the Mirrors and Verdicts shops from their survivor lists.
    Summit now reads "the reset above Pinnacle", Horizon reads "the reset above
    Summit", the generator chip is "Event Horizon", the survivor lists name
    every permanent shop above them, and Eschaton owns the "deepest" copy.
    A UI test pins exactly one "The deepest reset." sentence in the Resets
    panel.
131. **Historical relay-layout fixtures.** Adding the Eschaton Relay would
    leave the v10-v18 migration fixtures (which filter only their own era's
    later relays out of the *current* list) one entry too long. Every fixture
    now also excludes "eschaton", restoring the true historical counts
    (16/17/18/19/20/21/22/23/24). The suites that pinned `GEN_COUNT === 26`
    and `RES_COUNT === 12` now pin 28 and 14.
132. **The "every tab renders cleanly" lists had stopped growing.** `TABS` in
    `test/ui.test.js` ended at "mandates", so the Crests, Crowns, and Mirrors
    panels were never covered by the fresh/mid-run/googology render sweeps.
    The list now includes crests, crowns, mirrors, and verdicts.
133. **Dead conditional in the Mirror panel.** The row class ternary read
    `afford ? "" : afford ? "" : "dim"`. It is a plain afford/dim split now.
134. **Stale README counts.** The README still described sixteen reset layers,
    twenty-four generator tiers, 389 tests, and ended its ladder table at
    Summit (the Horizon row was missing). All counts, the ladder table, the
    scaling-guarantee list, the relay-order prose, and the pacing table were
    refreshed from the measured simulation below.
135. **Probes that came back clean.** A recursive scan found no non-finite
    numeric constants in the config, the Mirror feeder probe confirmed the
    Summit track lifts only the Summit reward, hostile `dt` probes (`NaN`,
    `Infinity`, negative, `1e308`) stayed finite, and the baseline suite was
    407/407 green. One process note: a parallel-edit race corrupted
    `js/config.js` mid-implementation; it was recovered from git and all
    further same-file edits were made by a single sequential writer with
    count-asserted replacements, then syntax-checked.

## New number-growth content

136. **Eschaton layer.** Requirement is `1e24` lifetime Horizons in the current
    cycle, multiplied by `1e240` per level (continuing the deep layers' +24
    exponent step: 48 / 60 / 72 / 96 / 120 / 144 / 168 / 192 / 216 / 240). Gain
    is `(req/1e24)^(1/19)`, and lifetime Eschatons multiply Aether by the
    nineteenth power, preserving `(1/19) × 19 = 1`. The reset wipes every lower
    currency and counter, including the Horizon cycle. Eschatons, lifetime
    Eschatons, Verdicts, and older permanent investments survive. Overshoot
    cannot increase the reward, and a failed reset does not mutate state. The
    `1e24` base gate sits above the bare first Horizon gain of 1, so the first
    Eschaton needs a second Horizon rather than chaining two deepest-layer
    resets back to back.
137. **Eschaton Verdicts.** Six tracks: Abundance (×2 Aether), Current (×1.8
    flux), Harmony (×1.7 resonance), Return (×1.7 condensed Aether),
    Recurrence (×1.5 every reset reward), and Horizon (×1.6 Horizon gain).
    Each level costs `1e90×` Aether and `1e72×` Eschatons — each continuing the
    previous deep shops' +6 exponent step — against effects of at most ×2.
    Prices are decimal strings above `1e1000`. Purchases are atomic
    dual-currency charges, and every track is wired into production or a reset
    reward (`fluxPS`, `resonancePS`, `condenseGain`, all eighteen prestige
    gains, the global multiplier, and `horizonGain` for the Horizon feeder;
    the Recurrence track additionally lifts `eschatonGain`). The feeder is
    regression-tested in both directions: the Horizon track lifts only the
    Horizon reward, never the Eschaton or Summit rewards.
138. **Eschaton tiers.** Strong Critical Graph (`5e61` base, `2.15e57`
    Aether/unit) and Loader Number Engine (`8e63`, `2.8e59`) continue the
    strictly decreasing value-per-Aether chain (5.31e-5 → 4.3e-5 → 3.5e-5).
    Their Conduits and upgrade state come from the existing tables, so they
    join production, automation, and saves with no parallel code path. The
    Graham Tuning Fork (`2.6e18`) and Loader Chime (`6.8e19`) extend the
    resonator value chain the same way (8.8e-6 → 6.9e-6 → 5.7e-6).
139. **Eschaton Relay and save v19.** The relay is inserted at the head of the
    deep relay tail, so it is checked first by `runAutomation`; a missing
    Eschaton Relay blocks every shallower automatic reset under a ready
    Eschaton, and the existing 60-second run-age floor applies. `migrateV18`
    inserts the Eschaton slot at the historical twenty-four-entry boundary
    (before Horizon) and preserves every legacy relay flag; v17 payloads chain
    through both deep insertions. The new generator and resonator tiers pad to
    zero via `safeArr`. The two new state pairs (`eschatons`/`eschatonTotal`,
    `eschaton`, `verdicts`) are serialized and sanitized field by field.

## Post-implementation audit

- **Number safety:** probes across Eschaton levels `0` to `1e6`, Verdict levels
  `0` to `1e9`, and saturated 28-tier stacks (every shop at level 1000)
  produced finite requirements, gains, costs, and shop multipliers. Exact-
  funds Verdict purchases leave `0`, never a negative balance. `tick` /
  `advance` with `NaN` / infinite / negative / huge `dt` never yield a
  non-finite gain, and a recursive config scan found no non-finite numeric
  constants (every new deep price is a Decimal-safe string).
- **Save integrity:** v18 migrations insert the Eschaton slot at the historical
  twenty-four-entry boundary and preserve every legacy relay flag; v17
  payloads chain through both deep insertions. A current-version save is not
  remapped again. Tampered Eschaton fields are repaired to zero (`safeDec`
  rejects the negative lifetime sentinel, `safeInt` clamps the counter,
  `safeArr` zeroes negative Verdict entries), and the lifetime/banked `max()`
  guard keeps the passive multiplier intact after Verdict purchases.
- **Exploits and dead code:** every new state key has a threshold, multiplier,
  purchase, automation, UI, or simulation role. Threshold-derived gains keep
  overshoot out of the reward; lifetime-versus-banked gating prevents spending
  from weakening production; both Verdict balances are checked before either
  is charged. A Horizon reset does not wipe Eschatons or Verdicts
  (regression-tested in both directions). An action audit over `js/ui.js`
  found every concrete `data-action` handled in `js/main.js` (the prestige
  rows dispatch through a shared `${action}` template whose call sites were
  checked individually, Eschaton included), and every `E.*` call in the UI,
  main, and simulator resolves to a real engine export.
- **Performance:** on a saturated 28-tier, googology-scale state a tick costs
  ~1.9 ms and a full global-multiplier pass ~0.4 ms (an absurd
  every-shop-at-1000 state ticks in ~4.6 ms). The header updates per frame
  without a DOM rebuild; panels stay on the 400 ms cadence with pointer-down
  deferral. The new panels add no per-frame work beyond computing one more
  shop's mods inside the existing multiplier passes.
- **UI:** the Permanent section gains "Eschaton Verdicts", Resets gains
  "Eschaton", Automation gains an "Eschaton Relays" group, Records includes
  the counters, the header discloses Eschatons progressively, and the
  expansion strip gains an Eschaton chip. No internal iteration codename or
  version number is rendered, and a UI test enforces it.

## Verification

- `npm test` — **432 tests, 0 failures**. The new `test/expansion19.test.js`
  (23 tests) covers the threshold and multiplier invariants, lifetime gating,
  overshoot immunity, complete wipes and survivals (including Eschatons
  surviving a Horizon reset), failed-reset atomicity, deepest-first automation
  blocking and the run-age floor, Verdict atomicity and price-decimal safety,
  every Verdict route back to Aether, the feeder-direction regressions, the
  finite-budget stagnation probe, the generator/resonator value chains and
  tier integration, v18 (and chained v17) migration, tamper repair, and UI
  wiring. The older migration fixtures, count pins, boot save-key list, and
  render-tab sweep were updated for the new layout and remain green.
- `npm run simulate` (one simulated day) completed with exit code 0 and no
  `NaN` / `Infinity` / `undefined` markers in the log. All twenty-eight
  generator tiers are used; the Strong Critical Graph and Loader Number Engine
  land at 1 h 33 m and 1 h 35 m, just after the Rayo Generator. Early pacing
  is unchanged through the first Resonance and Transcendence milestones; the
  first Convergence stays at 1 h 29 m, the first Unbinding moves 4 h 6 m →
  4 h 9 m, and the run reaches 827 Convergences with the usual two-minute
  median gap, 90 levels of every Aether Law, and two levels of every Aeon
  Edict and Luminary Accord. Zenith through Eschaton sit beyond the 24-hour
  window by design, and a paired `1e1200` Aether/Eschaton budget buys 14
  Verdict levels, which is bounded. The measured pacing table in the README
  was refreshed from this run.

# Expansion 20 — Code Audit

This section documents the **Firmament** layer (the deepest rung and its shop),
which shipped without a written audit. It is reconstructed from the code and
from `test/expansion20.test.js` so the audit trail no longer skips a number.

## Content

1. **Firmament layer.** Requirement is `1e24` lifetime Eschatons in the current
   cycle, multiplied by `1e264` per level (continuing the deep layers' +24
   exponent step). Gain is `(req/1e24)^(1/20)`, and lifetime Firmaments multiply
   Aether by the twentieth power, preserving `(1/20) × 20 = 1`. The reset wipes
   every lower currency and counter, including the Eschaton cycle; Firmaments,
   lifetime Firmaments, Firmament Edicts, the Aetheric Lattice, and every older
   permanent investment survive. Rewards are read from the threshold, never from
   overshoot, and a failed reset does not mutate state.
2. **Firmament Edicts.** Six Aether-and-Firmament tracks: Abundance (×2 Aether),
   Current (×1.8 flux), Harmony (×1.7 resonance), Return (×1.7 condensed Aether),
   Recurrence (×1.5 every reset reward), and the End (×1.6 Eschaton gain). Each
   level costs `1e96×` Aether and `1e78×` Firmaments — the +6 exponent step of
   the deep shops — against effects of at most ×2, and every base price above
   `1e1000` is a decimal string. Purchases are atomic dual-currency charges.
3. **Firmament tiers.** The Fish Number Engine (`1.2e66` base) and Xi Function
   Reactor (`1.8e68`) continue the strictly decreasing value-per-Aether chain
   behind the Loader Number Engine. They join production, automation, and saves
   through the existing tier tables with no parallel code path.
4. **Firmament Relay and save v20.** The relay is appended at the deepest end of
   the relay order (it never proceeds below a deeper ready reset, and it obeys
   the 60-second run-age floor). `migrateV19` inserts the Firmament slot at the
   historical nine-entry deep boundary and preserves every legacy relay flag;
   the two new state pairs plus `firmamentEdicts` are serialized and sanitized
   field by field, and `SAVE_VERSION` moved to 20.

## Verification

`test/expansion20.test.js` (13 tests) covers the threshold and multiplier
invariants, overshoot immunity, the complete wipe and every survival, failed
reset atomicity, deepest-first automation, Edict atomicity and price-decimal
safety, every Edict route back to Aether, the finite-budget stagnation probe,
the tier value chain, v19 migration, tamper repair, and save round-trip.

# Expansion 21 — Code Audit

## Pre-implementation findings

1. **Seventeen hand-written shops.** Attunements, Laws, Vows, Edicts, Accords,
   Decrees, Doctrines, Tenets, Sigils, Seals, Mandates, Crests, Crowns, Mirrors,
   Verdicts, and Firmament Edicts each carried their own cost function, mods
   function, purchase function, and validation. The bodies were the same
   dual-currency formula with different constants, so the deep shops had already
   drifted apart (two returned a different cost shape than the rest, and two
   charged before checking the second currency). Replaced with one `SHOP_DEFS`
   table plus `shopCost` / `shopMods` / `buyShopLevel`; the seventeen public
   names (`lawCost`, `buyLaw`, …) stay as thin wrappers so no caller or test had
   to change.
2. **Nineteen-level nested ternary in automation.** `runAutomation` resolved
   which reset to fire through a hand-written ternary chain that had to be edited
   every time a rung was added — and the header readiness text and the Resets
   panel each re-derived the same "deepest ready layer" logic independently.
   Extracted to a single `RESET_LADDER` table with `RESET_IDS` and
   `deepestReadyReset`, consumed by automation, the readiness chip, and the
   panel. Automation now also *returns* earlier if the deepest ready rung's relay
   is missing, which the old ternary could not express.
3. **Milestone cache keyed only by step count.** `genMilestoneMult` memoised on
   the number of milestones, which is correct only while the per-milestone power
   is a constant. Re-keyed on `power|steps` (with a bounded cache) before adding
   anything that changes the power.
4. **Dead exports and a dead branch.** `SHOP_IDS` was exported and never used,
   and the old UI carried view aliases for panels that no longer existed as
   tabs. The zero-use export is gone; the view aliases are now internal aliases
   onto the five real workspaces, covered by the render sweep.
5. **No discovery layer at all.** Every currency tile, tab, shop and rung was
   visible from the first frame: a new player met nineteen reset layers and
   seventeen shops at once, in a ten-tab row with no grouping and no badges.

## New mechanic: the Aetheric Lattice

6. **Rules, not another multiplier.** The Lattice is the first permanent layer
   that rewrites existing rules instead of stacking a bonus: each *weave* raises
   the generator count-milestone base from ×1.25 to ×1.25 + ×0.15·weaves **and**
   sharpens the per-tier Upgrade step from ×3 towards ×8 (+0.05 per weave, capped
   at 100 weaves), for every tier, permanently. A tier on three milestones goes
   from ×1.95 to ×2.74 with one weave, and the payoff grows with the milestone
   depth a player already holds. The Upgrade half exists because the milestone
   half only reaches tiers that hold many units: in the measured 24-hour run the
   deep tiers sit at one unit each, so on the deepest state the milestone half
   lifted the tier it helped by ×81,500 — and that tier was `1e-332` of total
   production — while the capped Upgrade half is worth `7.9e63` on the same tier. The `×8` cap keeps the Upgrade step strictly below
   the `×10` Upgrade price, so the increment law survives the new layer (proved
   by a test, not by inspection).
7. **Sovereignty and stagnation.** A weave costs Aether **and** Resonance, and
   its only output is more Aether production — nothing else is priced in weaves,
   and no secondary currency is spent to buy one. Aether cost grows ×1e10 per
   weave and Resonance cost ×4, while both halves of the payoff are bounded (the
   milestone base grows linearly and the Upgrade step is capped), so the value of
   a weave falls monotonically (verified by the simulator). The weave
   counter is capped at `LATTICE_MAX_WEAVES` and clamped on load.
8. **Earned, then automated.** `buyWeave` refuses with `reason:"locked"` until
   the first Convergence, which is also the moment the panel and its rail tile
   are disclosed. The Lattice Relay weaves at most twice per pass **and only out
   of reserve** — a weave must cost at most 1% of the Aether bank and 5% of the
   Resonance bank — so a long catch-up frame or a huge stock cannot be drained
   into one weave. (The first implementation had no reserve rule; the 1-hour
   simulation immediately showed a relay spending a run's entire Aether on one
   weave and stalling production by seven orders of magnitude — 1.09e77 lifetime
   Aether against the pre-expansion 1.84e84. Two integer comparisons fixed it,
   and the 1-hour pacing now matches the baseline exactly.)

## Progressive disclosure and navigation

9. **Everything gates.** A `UNLOCK_RULES` registry (38 entries: 19 currencies and
   19 shops) drives the rail, the section bars, the panels, and the reset
   teasers. `isUnlocked` answers from the persisted flag first and from the live
   predicate second, so a mechanic appears the frame it is earned and can never
   disappear into a deep reset. `syncUnlocks` runs once per advance step and
   writes the flags into the save.
10. **Only the next step is teased.** Locked workspaces show `Locked · Conduits`
    plus one line of copy (`Next unlocked · Conduits — produce Resonance`), and
    the Resets panel shows exactly one locked rung — the next one — with its
    requirement. Nothing else about the future ladder is on screen.
11. **Zero-hunt navigation.** Five workspaces (Produce, Permanent, Automation,
    Resets, Records) with a scrollable section bar inside the two that hold many
    mechanics; a persistent rail that always shows Aether, its rate, and every
    earned currency; affordability badges on the workspace tabs; and a
    reset-readiness chip that opens the Resets workspace directly. The rail is
    anchored, the panel is a single scroll region, and the header never rebuilds.
12. **One renderer per shape.** The UI is now table-driven (`HEADER_FIELDS`,
    `SHOPS`, `LADDER`, `RELAY_GROUPS`): adding a shop or a rung means adding a
    row, not writing a panel. The panel HTML is diffed against the last frame, a
    press in flight defers the rebuild (so a click is never eaten by a re-render
    landing between pointer-down and pointer-up), and the header writes are
    guarded per field.

## Post-wire audit

- **Orphans:** a node sweep over every export reports no unused engine or config
  exports outside their module (`SHOP_IDS` was removed; the remaining
  `*Mods`/`relayCost`/"shop" names are internal-use exports called inside
  `engine.js`). Every `data-action` the UI emits (49) has a handler in
  `js/main.js`, and every handler has a live action. No CSS class is defined
  without being rendered, and every class the UI emits now has a rule
  (`.section-tabs`, `.tab-badge`, `.row.afford`, `.row.locked`, `.gauge`,
  `.teaser`, `.readiness`, `.hint.deepest`, `.hidden` were added). Every
  `index.html` id is referenced; every referenced id exists.
- **A trap found by measuring:** the Upgrade half of the Lattice first shipped
  without an exemption from the deep-stack *surcharge*, and the surcharge is
  computed from the same upgrade stack it sharpened. Weaving therefore raised
  both a tier's output and the price of its future units, and the two cancelled:
  the 24-hour run came out *below* the pre-expansion baseline. The surcharge now
  uses the base ×3 step, so a weave sharpens output without inflating prices
  (`genUnitCost` is identical at 0 and 353 weaves, asserted by a test), and a
  tier with 150 Upgrade levels gains `7.9e63` production at full weave.
- **Numbers:** a googology-scale state (every tier at 1e6 units, every shop
  unlocked, `weaves = 1e6`, `aether = 1.2e203434`) renders all 27 views with no
  `undefined` / `NaN` / `Infinity`; `weaveCost` at the cap is finite on both
  currencies; hostile `weaves` values (`-5`, `NaN`, `"12"`) collapse to 0; a
  locked weave charges nothing; a capped weave charges nothing.
- **Save integrity:** `serialize`/`deserialize` now carry `weaves` and `unlocks`.
  `migrateV20` remaps relays **by id** (`C.RELAYS` order minus the new slot)
  rather than by offset, so the legacy Ascension flag keeps its own slot and the
  new Lattice slot arrives off; unknown unlock keys are dropped, falsy flags are
  normalized to 0, and earned flags are re-inferred by `syncUnlocks` on load. A
  new test asserts every `createState` field is either saved or on a declared
  transient allowlist, so a future field cannot be silently forgotten.
- **Performance:** a full panel render on a saturated state (every tier at 1e6
  units, every shop unlocked, 1e6 weaves) is ~2.0 ms and runs on the 400 ms
  cadence; the header costs ~0.76 ms per frame at 10 Hz; `advance` is ~0.81 ms per
  tick. No per-frame DOM rebuild, no `getElementById` on the frame path. No per-frame DOM rebuild, no `getElementById` on the
  frame path.
- **Copy:** no iteration number or codename is rendered anywhere
  (`test/ui.test.js` enforces it); "The deepest reset." is generated once, on
  the deepest *visible* rung, so it follows the player's progress instead of
  being hard-coded on one layer.

## Verification

- `npm test` — **472 tests, 0 failures** (445 before this iteration, plus 25 in
  `test/expansion21.test.js` and 2 new UI gating tests). The new suite covers the milestone-power formula
  and cache, weave-cost scaling on both currencies, atomic purchases, the
  unlock-after-Convergence gate, the relay's surplus rule and per-pass cap,
  unlock-flag inference and idempotence, the shared reset ladder and
  deepest-first automation, v20 → v21 migration by name, hostile payload
  clamping, save-key completeness, and the separateness of the Lattice from the
  reset currencies. Fixtures for iterations 10–20 gained the new relay id and the
  version pin was bumped, and the UI gating-sensitive tests now seed the layer
  they assert on instead of rendering a fresh save.
- `npm run simulate` — a **24-hour** run exits 0 with no `NaN` / `Infinity` /
  `undefined` in the log. It reaches 831 Convergences (827 on the previous
  build), five Unbindings, two Realizations, one Confluence and one Apotheosis,
  with 353 weaves at milestone power ×54.2, 90 levels of every Aether Law, 865
  Attunement levels, 16 of 38 unlocks discovered and `2.5e7407` lifetime Aether
  (`1.6e7402` without the Lattice). All thirty generator tiers are used. A
  **1-hour** run is identical to the previous build to the digit (`1.836e84`
  lifetime Aether, 8 of 30 tiers), because the Lattice is unreachable before the
  first Convergence at 1 h 29 m. The simulator also reports the weave count,
  milestone power, unlock coverage, and proves that the value of a weave falls
  monotonically from the first to the sixty-fourth while the price at the cap
  stays finite (`1.0e10000006` Aether, `9.8e602060` Resonance).

# Expansion 22 — Code Audit (Lattice Keystones)

## Pre-implementation findings

- Baseline before any edit: `npm test` 474 pass / 0 fail. The README and this log said 472 at Expansion 21, a two-test drift that the README now reconciles.
- Six-hour baseline (`/tmp/sim/base6h.txt`): 103 Convergences, 191 weaves, lifetime `1.382e3682`, 11 of 38 unlock flags.
- Dead-code sweep: 18 `*Mods` helpers were exported only for `engine.js`. `res-flux` was the only DOM id in `index.html` with no reader. No CSS class was unused.
- Save-format sweep: `deserialize` and `migrateForTest` each repeated a 20-line `if (v === n)` chain.

## Orphan and redundancy cleanup

- The 18 `*Mods` helpers, `relayCost` and `buyShopLevel` are no longer exported. They stay internal.
- `genStackMult` is removed. `genStackCostMult` reads the Keystone threshold directly, so there is one surcharge path.
- `weaveCostAt` is internal. The Lattice price is read through `weaveCost`.
- `res-flux` is removed from `index.html` and nothing references it.
- The two hand-written migration chains are replaced by one `MIGRATIONS` table, keyed by the version each step upgrades from. Both the loader and `migrateForTest` use it.

## Numerical hygiene and a defect found in this pass

- Keystone prices stay finite and monotone past the googology wall (test 5). Hostile Keystone counts are clamped (test 10).
- **Defect, fixed.** The table lookup resolved `"v": "constructor"` to `Object.prototype.constructor`. That returned the payload unchanged, so `deserialize` looped forever on a hand-edited save. The table now only accepts own integer keys, and each step must strictly advance the version. The regression test covers `constructor`, `__proto__`, `toString`, `"1"`, `1.5`, negatives, `null`, arrays and objects.

## Save migration

- **v21 → v22** adds `keystones: 0`. Every other field is carried over.
- `serialize` writes `keystones`. `deserialize` keeps levels only when `keystonesUnlocked` is true, so a save that claims Keystones without the weaves is repaired to zero.
- `SAVE_VERSION` is 22.

## New mechanic: Lattice Keystones

A second Lattice rule layer. It rewrites the deep-stack unit-price surcharge threshold and does not touch output.

| Constant | Value | Role |
|---|---|---|
| `KEYSTONE_UNLOCK_WEAVES` | 25 | Unlock after the 25th weave |
| `GEN_STACK_FREE_MULT` | 1e12 | Base threshold, reached at level 0 |
| `KEYSTONE_THRESHOLD_MULT` | 1e12 | Threshold step per level (thresholds 1e12, 1e24, 1e36, 1e48) |
| `KEYSTONE_MAX_LEVELS` | 3 | Level cap |
| `KEYSTONE_PRICE_MULT` | 10 | Price is the next weave's price × 10^(level+1), in Aether and Resonance |

Keystones persist through every reset. The Lattice panel teases the mechanic with progress until the 25th weave, then offers it and badges an affordable purchase. At the cap the row stops being offered.

### Tuning record

- A fixed 1e280 Aether price never bought a Keystone in a full run. Aether was drained by Lattice and other purchases first.
- A price of 1e2× or 1e4× over the next weave also bought none. The relay's buy window does not admit it. Only ×10 bought Keystones.
- Threshold step 1e3, eight levels (`k6h_f`): no measurable effect, because the surcharge sat far above the threshold.
- Step 1e6 (`k6h_g`): three of three bought, but lifetime was unchanged from baseline. The surcharge did not bind, so the mechanic was inert.
- Step 1e100 (`k6h_h`): one of three bought, lifetime fell and unbinding slipped to 4 h 06 m. Rejected.
- **Chosen: step 1e12, three levels.** The only tested setting that is both measurable and bounded.
- Decision on the old eight-level question: three levels is final. The cap is reached at 14 h 47 m in the 24-hour run, so the cap is the binding limit and raising it is not needed.

## Verification

- `test/expansion22.test.js`: 28 tests across unlock gating, price and atomicity, cap and clamping, the surcharge invariant, output invariance, reset persistence, relay exclusion, save round trip and tampering, the v21 → v22 migration, the full v20 walk, future and garbage versions, dead helpers, DOM-id wiring, and the three Lattice panel states (teased, opened and badged, capped).
- `npm test`: 502 pass, 0 fail.
- Six hours, Keystones on (`k6h_i.txt`): 2 of 3 bought at 1 h 31 m and 1 h 36 m. Convergence #10 at 3 h 15 m and #50 at 5 h 30 m are unchanged. Unbinding #2 at 5 h 41 m is unchanged. Lifetime is `5.173e3687`, about 3.7×10⁵ times the baseline.
- Six hours, Keystones off (`k6h_off.txt`): matches `base6h.txt` on lifetime, weaves and milestone times. The only difference is the new unlock flag.
- Twenty-four hours (`k24h.txt`, exit 0): 831 Convergences, 353 weaves, five unbindings, two Realizations, one Confluence and one Apotheosis. All three Keystones are bought (the third at 14 h 47 m). Lifetime `1.963e7408`, about eight times the pre-Keystone `2.454e7407`. No NaN, Infinity or runaway values. The 24-hour run predates the `constructor` guard, which only changes how hostile saves load.

## Open items

- **DOM rebuilds.** The panel-string guard in `ui.js` predates this expansion. It skips `innerHTML` when the HTML is unchanged, but the HTML is still regenerated every 400 ms. Produce-tab numbers change on most ticks, so no measured reduction was delivered in this expansion. This is a known gap, not a completed item.

---

## Expansion 24 audit (Lattice Anchor, save v24)

### Pre-implementation sweep
- Export/DOM/CSS scan: no unreferenced exports, DOM ids, CSS classes, or missing `data-action` handlers. The header, panels, badges, and readiness chip all resolve through the existing tables.
- One dead duplicate was found and excised: `tools/simulate.mjs` noted "first loader number engine" twice in `trackGenerators` (a stranded copy-paste line). Removed; nothing else referenced it.
- Frame budget reconfirmed: the panel HTML diff guard in `renderView` remains the only DOM-rebuild guard; this expansion adds no per-frame allocation to the hot path (the anchored first threshold is a precomputed frozen array lookup, exactly like `keystoneThreshold`).

### New mechanic: Lattice Anchor
A fourth Lattice rule layer. It rewrites the *origin* of the generator count-milestone ladder — the first threshold — which no earlier tier touched (weaves = power, Keystones = surcharge threshold, Cadence = spacing).

| Constant | Value | Role |
|---|---|---|
| `ANCHOR_UNLOCK_CADENCES` | 1 | Unlock after the first Cadence level |
| `ANCHOR_FIRSTS` | [25, 18, 12, 8] | First milestone threshold per level |
| `ANCHOR_MAX_LEVELS` | 3 | Level cap |
| `ANCHOR_AETHER_PRICE_MULT` | 1e3 | Aether price is the next weave's price × 1000^k |
| `ANCHOR_RESONANCE_PRICE_MULT` | 10 | Resonance price is the next weave's price × 10^k |

- `genMilestoneSteps(count, step, first)`, `genMilestoneMultFor(count, power, step, first)`, `genMilestoneMult`, `genNextMilestone`, and `genMarginalAether` now carry the first threshold; the multiplier cache key is `first|step|power|steps`. Default arguments preserve every legacy call site and test.
- Bounded effect: a constant-factor shift of the ladder (≤ ⌈log_step(25/8)⌉ extra milestones at any count, ≤ 4 at the tightest Cadence step). Milestone output stays a power law; the ×1.15 exponential unit price still outruns it. The simulator probe `anchor value per level falls: true` confirms value-per-aether declines with weave depth at every level.
- One Anchor per Convergence via the persisted `anchorCycle` marker, separate from Cadence's. Unbinding and deeper resets rebuild both cycles (`resetConvergenceCycle`); shallow resets preserve the marker.

### Save migration
- **v23 → v24** adds `anchors: 0, anchorCycle: 0`. `serialize` writes both. `deserialize` keeps levels only when `anchorsUnlocked` (≥1 Cadence) is true and clamps the marker to the current Convergence counter, mirroring Cadence. Unknown unlock keys continue to be pruned by `safeUnlocks` against `UNLOCK_IDS` (now 41 ids).
- `SAVE_VERSION` is 24.

### Verification
- `test/expansion24.test.js`: 24 tests — gating and persisted disclosure, the `[25, 18, 12, 8]` ladder, exact geometric boundaries at base and tightest Cadence steps, the generator-cap bound, output-up/price-unchanged, cache-key isolation across firsts, geometric prices, atomicity, the one-per-Convergence anti-sweep gate, locked/cap no-charge, value-falls stagnation, hostile counters, reset persistence/cycle rebuild, round-trip, the v23 → v24 migration, tampered markers and unearned claims, and the five Lattice-panel / Generators-panel disclosure states.
- `npm test`: 548 pass, 0 fail (524 baseline + 24 new).
- Six hours, Anchor on: anchors bought at 1 h 36 m and 4 h 23 m (2/3), Cadence 3/3, 107 Convergences, lifetime `2.753e3700`. Six hours, Anchor off (`SIM_ANCHOR=0`): reproduces the shipped Cadence build exactly — lifetime `1.057e3686`, 105 Convergences, Cadence 2/3 — differing only in the new unlock flag (14/41 vs 13/40). No NaN or Infinity in either run.
- Twenty-four hours, Anchor on (exit 0): 835 Convergences, 353 weaves, Keystones 3/3, Cadences 3/3, Anchors 2/3 (first milestone at 12 units), lifetime `9.737e7419`, unlock flags 19/41, all 30 generator tiers used, every stagnation probe finite (`anchor value per level falls: true`). Deep-reset counts are unchanged (5 Unbindings, 2 Realizations, 1 Confluence, 1 Apotheosis); only their timing moves minutes earlier.

### Balance decision
Retain the shipped prices (next weave ×`1000^k` Aether / ×`10^k` Resonance, one level per Convergence). The matched six-hour control is bit-identical to the previous build with Anchor off, so every measured delta is Anchor's own effect: earlier Unbindings (3 h 58 m / 5 h 35 m vs 4 h 02 m / 5 h 39 m), two extra Convergences, and the third Cadence reached — with Convergence cadence still bounded by the 60-second relay floor and the exponent-scaled ladder, so the larger lifetime figure is a bigger-number effect, not a pacing break.

### Open items
- **DOM rebuilds.** Unchanged from Expansion 23: the panel-string guard skips `innerHTML` when the HTML is unchanged, but the HTML is still regenerated every 400 ms. Known gap, not a completed item.
