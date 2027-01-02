# Aetherbound expansion field report

## Expansion 50 — Aetheric Weft (post-Loom cross-tier thread routing) (current)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion50.test.js`).**

### (a) Files read and documentation delta

Read and changed the core economy, persistence, interface, simulator, and documentation surfaces: `js/config.js`, `js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`, `css/style.css`, `tools/simulate.mjs`, `test/expansion21.test.js`, `test/expansion49.test.js`, `ARCHITECTURE.md`, `README.md`, and this ledger. The pre-edit suite was **919/919**. The Expansion 21 assertion was inspected rather than rewritten: its original rule that Lattice weaves raise output without inflating future unit purchases is preserved. Weft has its own log-space live-depth helper; the established base-root generator surcharge and Convection depth were left unchanged. `ARCHITECTURE.md` and `README.md` now record save v50, the route formula/prices, persistence, UI/action wiring, and `SIM_WEFT=0`.

### (b) Design thesis

1. **Fantasy:** the Spindle makes permanent threads; the Weft decides which adjacent tier those threads feed.
2. **Core loop delta:** a thread used to multiply only its own tier. A Weft link now routes the predecessor's thread into the next tier, with a live log-depth driver, so preparing a deep source and fielding a running target are separate decisions.
3. **Neutral bottleneck addressed:** the post-Loom Loomshard bank otherwise has only the Spindle and the already-geometric Loom Edict wall. Weft adds a second, dual-currency sink without changing that wall.
4. **Risk/reward:** Aether and Loomshards are charged atomically. Both prices grow geometrically while the route payoff is linear in link level, so value per price falls at every level.
5. **Presentation:** violet scoped tokens, a `res-weft` header tile, a Permanent adjacent-route panel, exact gain previews, and an opacity-only affordability pulse with a reduced-motion fallback. The codename never reaches the UI.

### (c) Root-cause audit

| Class | Before | Root fix | Evidence |
| --- | --- | --- | --- |
| Post-Loom starvation | Loomshards had no broad sink past Loom Edict level 1 | Weft spends Aether + Loomshards on permanent adjacent routes | Enabled 24 h run installed **203 levels across 29/29 routes**, leaving **4.130e24** banked shards from **6.373e25** lifetime |
| Own-tier-only routing | Spindle threads multiplied only their source tier | Each link `i` reads `spindleMult(state, i-1) - 1` and multiplies target tier `i` | Numeric cross-tier output probe and exact predecessor-preview test pass |
| Exponent-tower risk | A raw Upgrade/Conduit stack cannot safely be materialised into another multiplier | Weft measures its own live woven stack in log space; no raw tower is used | Deep-stack finite test passes; original Lattice surcharge and Convection formulas remain intact |
| Forged route claims | A save flag or unrelated thread could masquerade as route evidence | v50 sanitization requires Loom evidence for threads and the **immediate predecessor** thread for each route; levels are clamped and link zero is inert | Migration, round-trip, clamp, orphan-route, and no-Loom tests pass |
| Routing opacity | A player could not see the value of a route or a predecessor spin | `weftNextGain` is exact; `spindleNextGain` includes the induced next-tier Weft gain | Atomic-charge/exact-gain and predecessor-preview tests pass |
| UI/orphan sweep | No tile, panel, action, or styles existed | Header field, Permanent order/tab/panel, `buy-weft` handler, `res-weft` markup, scoped CSS, simulator policy/report/probes | Static wiring tests and HTTP preview smoke pass |

No new currency, reset rung, softcap, duplicate price formula, or engine bypass was introduced. The simulator's route policy is player policy only: it buys at most two routes per pass out of a four-price surplus, chooses by exact Aether gain per Aether price, and calls the real `buyWeft` engine action.

### (d) Mechanic, pricing, and persistence

```text
sourceThread = spindleMult(source) - 1
depth        = log-space log10(1 + source Upgrade/Conduit stack),
               using the live woven Upgrade root without materialising the stack
routeMult    = 1 + 0.05 × link level × sourceThread × (1 + depth)

aetherCost   = target baseCost × 1.15^25 × 1e6 × (1e6)^link level
shardCost    = 1e12 × 100^link level
```

`WEFT_POWER = 0.05`, `WEFT_AETHER_BASE = "1e6"`, `WEFT_AETHER_MULT = 1e6`, `WEFT_SHARD_BASE = "1e12"`, `WEFT_SHARD_MULT = 100`, and `WEFT_MAX_LEVELS = 1e6`. The first real Spindle thread discloses Weft permanently. `buyWeft` checks disclosure, immediate-predecessor eligibility, level cap, and both balances before charging either currency. Routes and threads survive every reset, including Loom. Save **v50** adds `wefts` through `migrateV49`; old saves start with zero routes.

### (e) Visual craft, disclosure, and navigation

- `res-weft` / `weft` / `weftSub` resolve in the header registry; the tile uses `is-woven` when routes are installed.
- `weft` is in `EXPANSIONS`, `PERMANENT_ORDER` after Spindle, section navigation, badges, and the delegated `buy-weft` action.
- Every adjacent link has a row with source → target, level, live multiplier, dual price, exact next gain, and active/dormant state. The dormant copy correctly requires the **target** to run; the source thread is permanent and need not have a current-run unit count.
- Violet `--weft` / `--weft-deep` tokens, route rails, tabular numerals, and reduced-motion-safe opacity animation are scoped to Weft. The internal codename is absent from rendered UI files.

### (f) Exact test and simulation outcomes

**Tests:** `npm test` → **929 / 929 pass**. The focused Expansion 21 + Expansion 50 run is **37 / 37 pass**. The new Expansion 50 file contains ten tests covering migration, lock/forgery behavior, exact route math, atomic dual charging, geometric prices, falling value, exact cross-tier/predecessor previews, shallow/Loom reset persistence, save clamping/predecessor sanitization, live-depth isolation, and UI/CSS/action wiring.

**Inner loop:** `npm run simulate -- --fast` exits 0. Weft probes report `locked without a source thread: true`, `dual price geometric: true`, `value per price falls: true`, and `route changes cross-tier output: true`. `weft newest layer exercised: false` is expected in the 15-minute smoke run because the first Loom/Weft content is not reached; it is not counted as progression coverage.

**Full default 24 h run (enabled):** `npm run simulate` exited **0** in approximately **7 m 34 s** of wall clock. The real bot reached Unbinding #1 at **2h 55m**, Realization #1 at **6h 56m**, Confluence/Zenith at **17h 39m**, Eternity/Infinitude at **17h 40m**, and Firmament/Aetheric Loom at **17h 41m**. The first Spindle thread and first Weft route both landed at **17h 41m**. The run reported **805 Convergences**, lifetime Aether **4.000e8133**, final Aether/s **6.460e3966**, **120 Spindle threads**, **203 Weft levels across 29/29 routes**, best route multiplier **×15.04K**, **24,960 active Weft ticks**, **68/68 unlock flags**, and **30/30 generator tiers**. Banked Loomshards finished at **4.130e24** with lifetime **6.373e25**. All Weft numeric probes and `weft newest layer exercised: true` passed; no actual `NaN`, `Infinity`, or `undefined` occurred.

**Matched control (`SIM_WEFT=0`):** exited **0** in approximately **7 m 04 s**. It bought **0 levels / 0 routes**, recorded **0 active ticks**, and reported `weft newest layer exercised: false` as expected. It still bought **120 Spindle threads**, retained **3.342e25** banked Loomshards, finished at **1.075e3962 Aether/s**, and reproduced the same **805 Convergences**, lifetime **4.000e8133**, deep-ladder milestones, **68/68 unlock flags**, and **30/30 generator tiers** as the enabled arm. Its final rate and shard bank match the prior Spindle baseline exactly. The enabled/control reported final-rate ratio is approximately **60,093×** (`6.460e3966 / 1.075e3962`); this is a measurement of the two simulator policies, not a universal balance multiplier or a claim that every player will see that gain.

### Open items

- The matched-control outcome is recorded above. The 24 h run proves reachability, real purchases, active output, persistence, and numerical probes; it does not establish long-term balance beyond one simulated day.
- Static HTTP preview was checked; no pixel-level headless-browser render was available in this pass.

## Expansion 49 — Aetheric Spindle (Loomshard threads after the Loom) (previous)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion49.test.js`).**

### (a) Files read and documentation delta

Read in this pass: repository tree and `package.json`; `ARCHITECTURE.md` (full), `FIELD_REPORT.md` (Expansion 47 and 48 sections, the Expansion 45 and 40 debt clauses, sunset greps); `README.md` headings and the Loom-edict block; `index.html` (header tile rail); `css/style.css` (tokens, tile/row rules, reduced-motion blocks); `js/config.js` (Loom and Prism blocks, `SAVE_VERSION`); `js/engine.js` (`genAetherOutput` and the marginal-output site, the Capacitance block, Loom Edicts and `loom()`, `UNLOCK_RULES`, `createState`, `buyLiturgy`); `js/state.js` (`migrateV47`, `MIGRATIONS`, serialize, the Loom and Liturgy deserialize guards); `js/ui.js` (header fields, nav/badge/dispatch, Capacitance/Convection/Liturgy panels, `PERMANENT_ORDER`, tile toggles); `js/main.js` (the Capacitor and Liturgy actions); `tools/simulate.mjs` (flags, `manualPurchases`, report and probe blocks); `test/expansion48.test.js` (helpers and migration pattern); baseline `/tmp/sim/base24.log` (v48 24 h), enabled `/tmp/sim/s49a.log`, matched control `/tmp/sim/s49ctrl.log`. `ARCHITECTURE.md` and `README.md` were updated (save v49, Spindle paragraph, `SIM_SPINDLE=0`, Spindle README section). This section is the single canonical ledger; no `AUDIT.md` split was made.

### (b) Design thesis

1. **Fantasy:** the Loom leaves a bank of Loomshards that nothing can spend. The Spindle spins that bank into threads woven into one tier at a time.
2. **Core loop delta:** a permanent, per-tier routing choice after the first Loom. A thread multiplies its tier's Aether by `1 + level × (1 + milestone steps)`, so deepening a rich tier and widening across quiet ones are genuinely different plans.
3. **Neutral bottleneck addressed:** post-Loom starvation. The v48 baseline banks **6.373e25** Loomshards by 24 h while every Loom Edict stays at level 1 (edict level 2 costs about `1e84×` the bank). No shard sink existed past that.
4. **Risk/reward:** every shard spent on threads is gone from the Edict track; shard prices rise `100×` per thread, so value per shard falls at every level and every milestone depth.
5. **Presentation:** teal `--spindle` tokens, a `res-spindle` header tile with an `is-threaded` state, one Permanent row per tier showing the exact next-thread gain, and a row rail. The codename never reaches the UI.

### (c) Neutral-bottleneck audit (class, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Starvation dead-zone (post-Loom) | Loomshard bank after the first Loom: no sink past Edict level 1 | Edict level `n` costs `base × 1e84^(n-1)` shards; one Loom pays `~6.4e25`, so level 2 is unaffordable forever | **New sink:** Spindle threads, `1e18 × 100^level` shards per tier, linear payoff `1 + POWER × L × (1 + steps)`; Loom Edicts unchanged (their wall is the intended earned stagnation) | Enabled: **120 threads**, **3.03e25** shards converted, **3.34e25** left banked, best tier **×29.00**, final Aether/s **1.075e3962** vs control **4.623e3959** (**×232.5**). Control matches the v48 baseline final rate exactly (4.623e3959) |
| Routing deadlock | Which tier to invest a shard bank in | No observable marginal gain per shard | `spindleNextGain` is the exact Aether/s gain of the next thread (`output × (next − now)/now`), shown in each row and used by the bot as gain per shard | Bot spins onto the highest-gain-per-shard tier; the first thread lands at **17h 41m**, the same minute the Loom resolves |
| Cross-tier exponent throttle (inherited from E40 → E45) | Loom Edict shard wall `1e84×` per level (`LOOM_SHARD_COST_MULT`) | Geometric shards vs. a per-Loom bank that does not grow per level | **Retained on purpose**: Edict geometry is earned stagnation and unchanged. The alternative sink is the fix for the dead bank, not a change to the wall | Edict levels stay `1,1,1,1,1,1` in both arms (same as v48 baseline) |
| Inherited horizon (E35 → E40 → E45 → E47/E48 ledger) | Infinitude and Loom reachability in 24 h | Prior ledger (Expansion 48) says Infinitude was ×1.15 short of `1e24` lifetime Eternities | **Re-baselined, not changed.** The v48 build re-run in this pass shows Eternity #1, **Infinitude #1 at 17h 40m**, Firmament ×2 and **Aetheric Loom #1 at 17h 41m** (same in both Spindle arms). The Expansion 48 "not pulled into 24 h" sentence is superseded by this re-run; the horizon item is retired for reachability and moved to the Expansion 50 boundary for the beyond-Loom geometry | Identical deep-ladder timing enabled vs control (the Spindle changes no reset requirement, threshold or exponent) |
| Tower-height leak | Tier output towers (Conduit/Upgrade/milestone stacking) | Inherited, not re-measured in this pass | **Open, explicit.** Not fixed here; scheduled for the Expansion 50 structural review with the Edict wall above | No regression: `NaN`/`Infinity` absent from both 24 h logs; final rates finite |
| Observability | Marginal efficiency of the shard bank | Opaque | Row subtitle shows `Next thread +X aether/s` and shard cost; report prints threads, best ×, and shards banked | — |
| Orphan sweep | New surface | — | All 9 new engine exports consumed outside `engine.js` (UI, main, sim or tests); every new config constant consumed; `res-spindle`/`spindleSub` resolve; one delegated action (`buy-spindle`) with a handler; `spindleMult` reused by the header, panel and sim; no duplicate price or gain formula | Full suite green; expansion 49 tests pin the wiring |

No arbitrary softcap, new currency, new reset rung, duplicate primitive or engine bypass was introduced. The bot's spin policy is player policy only (best gain per shard, eight spins per pass, through the real engine); the engine is the authority for unlock, charging and effect. Structural cadence: Expansion 49 is between the 45 and 50 boundaries, so edits stayed surgical (one engine block, one ladder hook in two output sites, one save field).

### (d) Bugs squashed and curves tuned

- **No engine bug found** in the output path: the two tier-output sites (`genAetherOutput` and the marginal-output site) each received exactly one `spindleMult` factor; the sum of thread levels and the unlock gate were verified by tests.
- **Precision note (test-only):** Decimal mantissa resolution cannot subtract a `1e18` shard price from a `1e30` bank; the purchase test uses a `1e20` bank. Not an engine defect.
- **Curve choice:** `SPINDLE_POWER = 1`, `SPINDLE_SHARD_BASE = 1e18`, `SPINDLE_SHARD_MULT = 100`, `SPINDLE_MAX_LEVELS = 500`. First-pass values, set from the banked shard magnitude (`~6.4e25` after one Loom). The 24 h run converts roughly half the bank; a future tune would touch the mult/base only.

### (e) New mechanic and gating

- **Unlock:** `UNLOCK_RULES` entry `spindle` (`loom > 0 || loomshardTotal > 0 || loomshards > 0`). Shown as "reach Aetheric Loom" before then; the Permanent teaser and header tile stay hidden.
- **Purchase:** `canSpindle` / `buySpindle(state, i)` charge `loomshards` only, atomically, with reasons `locked`, `max`, `cost`.
- **Effect:** `spindleMult(state, i) = 1 + SPINDLE_POWER × level × (1 + capacitorSteps(i))`; `spindleBestMult` feeds the header; `spindleNextGain` feeds the rows and the bot.
- **Persistence:** threads survive every reset, including Loom, like Capacitors; `loom()` verified by test not to touch `spindles`.
- **Save:** v48 → v49 (`migrateV48` adds a zeroed `spindles` array); serialize writes it; deserialize clamps levels to `[0, SPINDLE_MAX_LEVELS]`, and clears levels and the unlock flag without positive Loomshard evidence (the Loom guard).

### (f) Visual craft, disclosure and navigation

- **Tokens:** `--spindle: #7fe0d0`, `--spindle-deep: #13302c` in `:root`. Header tile `.res.spindle` with `.is-threaded` gradient and glow; Permanent rows `.row[data-layer="spindle"]` with a teal rail, count colour, and `[data-threaded="1"]` wash.
- **Motion:** `spindle-thread` keyframe animates **opacity only** on affordable rows (no layout properties); `prefers-reduced-motion: reduce` sets `animation: none` for that rule.
- **Navigation:** `spindle` in `SECTION_TABS`, `PERMANENT_ORDER` (after Liturgy), `views`, the badge (`_spindleAffordable`), the section dispatch, and the Permanent summary. Progressive disclosure via the `spindle` unlock flag.
- **Copy:** diegetic and short; the row and the panel both name the real payoff and price; the codename is absent from `index.html`, `js/ui.js`, `js/main.js` and `css/style.css` (test-guarded).
- **Verification scope:** wiring and string-level DOM checks only (`test/expansion49.test.js`). **No headless browser render was run in this pass; visual layout and the shimmer are unverified** beyond CSS syntax and the reduced-motion rule.

### (g) Exact test and simulation outcomes

**Tests:** `npm test` → **919 / 919 pass** (908 before, +11 in `test/expansion49.test.js`). Suite wall-clock about 12 s.

**Inner loop:** `node tools/simulate.mjs --fast` runs in under 1 s and exits 0; the Spindle probes are green there (linear, geometric, falling, locked-without-Loom). The newest layer reads `false` in a 15-minute run by design, because the Loom lands at 17 h 41 m.

**Full 24 h run (enabled, default controls):**

```
first spindle thread  17h 41m
spindle               threads 120 · best ×29.00 · 33.42Sp shards banked
spindle               first thread @17h 41m · 120 spins
loomshards            3.342e25 (lifetime 6.373e25) cycle 1
aetheric looms (1)    #1@17h 41m
unlock flags          67 / 67
final aether/s        1.075e3962
spindle newest layer exercised: true
```

**Matched control (`SIM_SPINDLE=0`, same build):** threads **0**, best ×1.00, shards banked **6.373e25**, unlock flags **67 / 67**, final aether/s **4.623e3959**, deep-ladder timing identical (Eternity, Infinitude, Loom at 17h 40–41 m), `spindle newest layer exercised: false`. Final rate equals the v48 baseline exactly, so nothing outside the Spindle moved.

**Peak state reached at 24 h (enabled):** layers through **Aetheric Loom** (1), Firmaments 2 lifetime, lifetime Loomshards **6.373e25**, 120 threads, best tier ×29.00, generator tiers used 30/30.

**Wall-clock:** full 24 h enabled run not separately timed (background job); the matched control took **7 m 06 s** and the v48 baseline **6 m 31 s**. The full 24 h run is still the dominant cost and is not "a few seconds"; the hot loop is Decimal-bound and was not optimised in this pass. Open tooling debt, not a balance caveat.

**Extended-horizon / diagnostic proof:** none needed for the Spindle itself (reached and exercised in 24 h). The re-baselined horizon items are listed below.

**Bot-policy honesty:** the spin policy maximises `spindleNextGain / shard price` with no reserve; it is a routing stand-in, not an engine bypass. Eight spins per pass bound the cost per tick.

### Open items and re-baselined debt (sunset: Expansion 50)

- **Loom Edict shard wall (`1e84×` per level):** kept as designed earned stagnation. Re-review at Expansion 50 with the Spindle's gain-per-shard curve as the comparator.
- **Beyond-Loom horizon:** there is no reset rung after Loom; growth past 24 h is the Loomshard bank and the Spindle's geometric price. Re-baseline the horizon metric to Expansion 50.
- **Tower-height leak:** inherited and not re-measured here; explicit Expansion 50 review item.
- **Expansion 48 ledger correction:** its "Infinitude still ×1.15 short" horizon statement does not match the v48 build re-run in this pass (Infinitude #1 and Loom #1 at 17 h 40–41 m). This section supersedes it; the discrepancy is recorded rather than silently overwritten.
- **Full 24 h wall-clock:** ~7 minutes; optimisation deferred.

## Expansion 47 — Aetheric Recurrence (counted-turn testimony for the deep crowns) (historical)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion47.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository tree and `package.json`; `ARCHITECTURE.md` (file/currency/save/UI maps, Continuance→Chronicle paragraphs, verification loop); `FIELD_REPORT.md` (Expansion 45 and 46 sections in full, sunset greps); `README.md` (interface bullet, Chronicle section, pacing, development controls); `index.html` (header tile rail); `css/style.css` (tokens, header tiles, Chronicle rows/keyframes, reduced-motion block); `js/config.js` (Reliquary/Chronicle blocks, save version); `js/engine.js` (Continuance→Chronicle blocks in full, `converge`, `createState`, `UNLOCK_RULES`/`syncUnlocks`, all twelve deep gain sites); `js/state.js` (v-history header, `migrateV45`, `MIGRATIONS` table, serialize block, Chronicle sanitization); `js/ui.js` (registries, header fields, tile resolution/toggles, Permanent nav/badges/dispatch, `_chronicle`, views map, Records, `PERMANENT_ORDER`); `js/main.js` (Chronicle delegated action); `tools/simulate.mjs` (env controls, tracking, `manualPurchases` incl. the Chronicle policy, report and probe blocks); `test/expansion46.test.js` (full, as the template). `js/decimal.js`, `js/format.js`, `tools/serve.mjs` and `tools/simulation-policy.mjs` were inventoried by size/grep only — no primitive was added and the sole formatter and shared `safeCounter`/`charge`/`continuanceEpochs` paths were reused; `tools/serve.mjs` is untouched. Baseline before edits: **875/875 tests pass**. Updated `ARCHITECTURE.md` (save v47, Recurrence paragraph, v46→v47 migration note, UI registry, `SIM_RECURRENCE=0` and invariants), `README.md` (interface/mechanic lists, Recurrence section, pacing, `SIM_RECURRENCE=0` control), and this section — the single canonical ledger; no `AUDIT.md` split.

### (b) Design thesis

1. **Fantasy:** the Reliquary testifies from live depth and the Chronicle from run *duration* banked as epochs; the Recurrence testifies from run *frequency* — how many times the cathedral has turned at all.
2. **Core loop delta:** every completed Convergence permanently counts one turn; after the first Zenith the player stitches the Recurrence and those counted turns multiply every deep crown's prestige, so cycling sooner before a crown enlarges that crown — the tempo-opposite of the Chronicle's long unbroken runs.
3. **Risk/reward:** levels are dual-priced in Aether + banked Zeniths (which Eternity wipes), so stitching in the Zenith→Eternity window competes with Zenith Decrees, Reliquary consecration and Chronicle inscription; the driver grows only by completing Convergences, floored by the established 60-second relay cadence.
4. **Debt:** the carried Expansion 35→40→45→46 deep-horizon shortfall (Infinitude ×3.71 away at Expansion 46) is attacked with a third, orthogonal prestige voice whose driver is already maximal at the payout instant — no threshold, exponent or softcap change.
5. **Presentation:** lime turnstitch tokens, a header tile showing live ×prestige and turns counted, tying the Convergence churn itself visibly to the deep reset ladder; the internal codename never reaches the UI.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Cross-tier coupling drag (primary neutral bottleneck) | Deep prestige paid from thresholds + live milestone steps + banked epochs only: neither voice counted Convergence *frequency*, so the ~559 turns completed before Eternity #1 had no say in the crown they preceded, and the duration voice (Chronicle) actively rewards the opposite tempo to the 60-second cycling the relay economy already performs | `zenithGain…loomGain = threshold^(1/n) × prestige mods × vigilThunder × reliquaryPrestige × chroniclePrestige`, floored; turn count never persisted (`conv` is cycle-local and wiped by deeper resets) | × `recurrencePrestige = 1 + 0.004 × level × turns` immediately after `chroniclePrestige`, before the floor, in `zenithGain`…`loomGain` only (Apotheosis untouched). `turns` is incremented by `converge()` alone, clamped to `RECURRENCE_TURNS_MAX`, gated on both the earned crown and the Continuance disclosure like `chroniclePrestige`: never silenced, grows only via completed Convergences | Enabled 24h: first stitch **@17h 40m**, **1 turned deep reset** (Eternity #1, same minute), payout testimony **×3.24** (559 turns counted at the turn), final-frame **×4.22** at the full 804-turn count, lifetime Eternities **8.722e23**. `SIM_RECURRENCE=0`: **0/0/×1**, Eternities **2.695e23** — exactly the Expansion 46 enabled value. Pre-Zenith log identical between arms (48 diff lines, all post-17h40/report/probe), so inert until earned |
| Starvation dead-zone / deferred deep horizon (carried E35→E40→E45→E46 debt, re-baselined to E50 at Expansion 45) | Infinitude's `1e24` lifetime-Eternity gate sat ×3.71 beyond the 24h bot after the Chronicle lever | Threshold-derived rewards + live-step testimony + banked-epoch testimony | The Recurrence is the third lever and cuts the gap again (×3.71 → **×1.15**) without touching any requirement or exponent. Infinitude still not pulled into 24h: that needs a further ×1.15 at Eternity #1 — payout ×3.71 at level 1 requires `POWER ≥ 2.71/559 ≈ 0.00485` (a value chosen only to scrape this build's gate; the shipped round `0.004` lands ×1.15 short, and even `0.005` would land within ~2% of the gate, brittle to any policy change) or banking ≥678 turns before the first Zenith by delaying the crown ~1h of extra cycling, a human lever the greedy bot does not take; level 2 prices at `1e630` Aether / `1e12` Zeniths against the one-tick post-Zenith bank that afforded level 1 (`1e480`/`1e2`, reserve ×2). Tuning POWER to the gate number would collapse the testimony cadence (×28.9 → ×14.7 → ×3.71 → ×1.15) ahead of the Expansion 50 boundary. Exact-threshold Infinitude/Loom engine suites pass, proving the rungs reachable and non-broken at threshold. **Sunset: Expansion 50** | Enabled **8.722e23** vs control **2.695e23** lifetime Eternities; Loom still needs `1e24` lifetime Firmaments from zero |
| Cross-tier exponent throttle (inherited, verified holding) | Anchor/Tether prices once inherited `1000^anchors`/`4^weaves` throttles and gated Tethers forever (retired at the root in Expansion 30, re-baselined at Expansion 45) | — | No change needed and none made: this run completes the verification — Anchor **3/3**, Tethers **87/87 levels across 29/29 links**, first Tether **@1h 48m**, in both arms | Identical in enabled and control (pre-Zenith log byte-identical); the Exp30 root fix holds |
| Persistence / forged progress (audit) | No turn ledger existed in save v46; `conv` is wiped by deeper resets, so a naive lifetime count would either reset or be forgeable | — | v47 adds `recurrence` + `turns`; deserialization retains stitches only with the Reliquary/Chronicle earned-deep-crown evidence chain, and retains the ledger with crown *or* Continuance evidence so turns counted before the first Zenith survive a reload; `recurrencePrestige` additionally requires `continuanceUnlocked`, mirroring `chroniclePrestige`, so forged turns alone testify ×1; ledger clamped by `RECURRENCE_TURNS_MAX` | 19/19 new tests pass; lone-flag/counter forgery dropped, pre-Zenith retention and deepest-rung evidence pinned |
| Orphan sweep / redundancy | — | — | Skip-proof scan: all 7 new engine exports consumed outside `engine.js` (UI/main/sim/tests); all 7 new config constants consumed; `res-recurrence`/`recurrence`/`recurrenceSub` IDs resolve, 1 new delegated action with handler, no stranded CSS/DOM/listeners; prestige reuses `reliquaryEarned`/`continuanceUnlocked`/`safeCounter`/`charge` — no duplicate formula or helper; the local `recurrence` accumulator in two deep gain functions does not shadow `recurrencePrestige` (distinct identifier, verified by syntax + gain tests) | `git diff` is additive except `SAVE_VERSION` 46→47 and the `MIGRATIONS` table line; full suite green on v47 with no historical pin changes needed (`expansion46` already asserts `>= 46`) |
| UI/DOM/CSS/listener wiring | No Recurrence tile, panel, badge, Records row or action | — | Reused header registry, Permanent navigation, `row()` helper, delegated `buy-recurrence` action, scoped lime tokens, reduced-motion rules | Stub-DOM test: locked teaser hides control and nav entry; earned render shows Stitch, rail tile unhidden with turns-counted sub, `is-turned` state |

No arbitrary softcap, new currency, reset rung, shop, relay, duplicate primitive or hidden engine bypass was introduced. The bot's stitch is player policy only (stitch out of a ×2 Aether+Zeniths surplus immediately after the Chronicle inscription, through the real engine); the engine remains the authority for eligibility, charging, prestige and resets. Structural cadence: Expansion 47 sits between the Expansion 45 and 50 boundaries, so the edit stays surgical — one permanent counter incremented by `converge()`, one prestige factor in the twelve deep gains — focused on the active deep-horizon bottleneck.

### (d) Bugs squashed and curves tuned

- **No engine bug found in the deep-gain path:** all twelve Reliquary/Chronicle-gated gains (`zenith…loom`) received the Recurrence factor (12/12 sites grep-verified, each immediately after `chroniclePrestige`); Apotheosis verified untouched by exact-equality test. The local `recurrence` prestige accumulator in the Firmament/Loom gain functions is a distinct identifier from `recurrencePrestige` and cannot shadow it.
- **Turn-counting scope proof:** `turns` increments in `converge()` only, before `resetRun` — Ascension and deeper resets neither count nor uncount a turn (pinned by test against a real `converge()` and a real `ascend()`), and the count survives the cycle wipes that zero `conv`.
- **Tamper quarantine:** invalid/negative/non-finite/fractional turn ledgers testify ×1 (shared `safeCounter`); a forged ledger without the Continuance disclosure testifies ×1; levels clamp to `RECURRENCE_MAX_LEVELS` and turns to `RECURRENCE_TURNS_MAX` on load; a lone disclosure flag mints nothing; `recurrencePrestige(null)` is ×1.
- **Migration honesty:** v46→v47 grants no turns for pre-upgrade history (the ledger begins at zero, exactly as epochs began at zero in v41), so an upgraded deep-crown player starts testifying only as new Convergences complete; the from-scratch simulator path is unaffected.
- No price or reward curve was softened: Recurrence prices are geometric in Aether (`1e480 × 1e150^level`) and banked Zeniths (`1e2 × 1e10^level`) against a linear turn voice, so value per level falls at every level (probe `true` in both arms).

### (e) New mechanic and gating

**Aetheric Recurrence** is disclosed by earning a Zenith (`recurrenceUnlocked`: the Reliquary's `reliquaryEarned` evidence chain — any rung counter/total at or above Zenith — or the persisted disclosure flag). `UNLOCK_RULES` persists the disclosure; spending and prestige always re-check the earned prerequisite plus the Continuance disclosure, so a forged flag reveals the panel but cannot stitch or testify.

```text
turns         = recurrenceTurns(state)            (permanent, clamped; +1 per Convergence)
prestigeMult  = 1 + 0.004 × recurrenceLevel × turns   (Zenith … Loom gains only)
cost(level)   = 1e480 × 1e150^level Aether  +  1e2 × 1e10^level banked Zeniths
```

Levels and turns are permanent; the voice is never silenced by a wipe — it only grows as Convergences complete (post-upgrade for migrated saves). Eternity wipes banked Zeniths, so the Zenith half of the price must be committed before the turn or re-earned after it, competing with Zenith Decrees, Reliquary consecration and Chronicle inscription. **SAVE_VERSION 47**; `migrateV46` preserves all existing fields and defaults `recurrence`/`turns` to 0. Structural counts unchanged: **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign — the layer creates no currency and feeds Aether only through the deep reset currencies it enlarges.

### (f) Visual craft, disclosure and navigation

- Lime tokens `--recurrence` / `--recurrence-deep` (distinct from Residue ember, Palimpsest copper, Reliquary pale gold and Chronicle silver-lavender), `res-recurrence` header tile with `is-turned` state, `data-layer="recurrence"` rows, `recurrence-stitches` affordability glow, tabular numerals throughout; one class toggle per frame, never a rebuild.
- Panel shows the live testimony (turns counted, current ×prestige, next-level preview) and the dual-price stitch row, contrasting frequency with the Chronicle's duration in the hint copy. Locked players see only the teaser with the first-Zenith requirement; the header/Permanent nav entry appears on earn and persists. Expansion-strip chip added in progression order; Records gains a Recurrence row.
- `@media (prefers-reduced-motion: reduce)` disables the glow animation and substitutes a static tint, matching sibling layers. Verified by the stub-DOM disclosure test, the codename scan over UI/main/index/CSS, and CSS reduced-motion assertions in `test/expansion47.test.js`; no headless browser render was run, so pixel-level rendering is unverified beyond DOM/CSS hook tests (same scope as sibling expansions).

### (g) Exact test and simulation outcomes

- `npm test`: **894 pass / 0 fail** (pre-edit baseline 875; +19 in `test/expansion47.test.js` covering schema/migration/round-trip/clamps, pre-Zenith turn retention, deep-evidence retention, geometric pricing and falling value, atomic dual charge, exact prestige, only-Convergence-counts, silence bounds, forged-ledger quarantine, Zenith+Infinitude testified gains vs untouched Apotheosis, reset survival, UI disclosure/codename/reduced-motion).
- `npm run simulate -- --fast`: clean 15-minute smoke (~1.0 s wall); all Recurrence diagnostic probes `true` except exercised, exactly as expected before the first Zenith. No `NaN`/`Infinity` in either log.
- **Full 24-hour enabled `npm run simulate`: exit 0, wall 395.2 s.** Recurrence **level 1**, first stitch **@17h 40m** (1 purchase), **1 turned deep reset** (Eternity #1, same minute; first turned note @17h 40m), payout testimony **×3.24** (559 turns counted at the turn), peak/final **×4.22** at 804 turns, next-stitch gate `1e630` Aether / `1e12` Zeniths against a reset-cleared final-frame bank. Confluence #1 **@17h 39m**, Zenith #1 **@17h 39m**, Eternity #1 **@17h 40m**, **804 Convergences**, Continuance 6/6 (4,439 epochs), Chronicle L1 (×3.97 payout / ×5.44 final), Reliquary L1 (peak 8 steps / ×1.96), Palimpsest 6/6 (789 echoes, peak 11), Residue 6/6 (789 events, peak 112), Anchors 3/3, Tethers **87/87** (first @1h 48m), **30/30** tiers, **45/65** unlock flags, life-Aether milestone `4.000e8133`, lifetime Eternities **`8.722e23`**, final-frame Aether/s `4.593e6582`. Zero `NaN`/`Infinity` in the log; every probe `true` including `recurrence newest layer exercised: true`.
- **Matched control `SIM_RECURRENCE=0`: exit 0, wall 399.2 s.** Zero stitches, testimonies or turned resets (804 turns still counted, testifying ×1); lifetime Eternities `2.695e23` — exactly the Expansion 46 enabled value, with final Aether/s `6.062e5339` also reproduced; enabled/control = exactly **×3.24 = payout testimony**. Log diff is 48 lines, every one a post-17h40 consequence or the Recurrence report/probe lines, so the layer is inert until earned and no other curve moved.
- Deferred horizon (honest shortfall math): Infinitude requires `1e24` lifetime Eternities — enabled `8.722e23` is **×1.15 short** (subtraction ≈`1.278e23`; control ×3.71 short); Loom requires `1e24` lifetime Firmaments from zero. Pulling Infinitude into 24h on this build would require `POWER ≥ 0.00485` at level 1 (vs the shipped round `0.004`; `0.005` lands within ~2% of the gate) or ≥678 pre-Zenith turns via delayed-crown cycling the greedy bot does not perform — i.e. tuning the constant to the simulator's gate number or breaking the testimony cadence ahead of the boundary. Reachability/non-brokenness at threshold is proven by the exact-threshold engine suites in the full test run and by the simulator gain-matching probe. **Sunset: Expansion 50 structural boundary** (next in the 45/50 cadence), where the deep-horizon re-baseline is due again.
- **Newest layer genuinely exercised: yes** — unlocked by the real first Zenith, stitched through the real dual charge, and paid into a real deep reset under the unmodified bot policy (one policy block appended after the Chronicle inscription, reserve ×2 on both currencies), with the ×3.24 causal delta isolated by matched control. No simulation shortcut, hardcoded bypass or gate change was used.

## Expansion 46 — Aetheric Chronicle (banked-epoch testimony for the deep crowns) (previous)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion46.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository tree and `package.json`; `index.html` (full); `ARCHITECTURE.md` (file/currency/save/UI maps and headings); `FIELD_REPORT.md` (Expansion 45 section in full and sunset greps); `README.md` (Reliquary bullet/section, pacing and controls); `css/style.css` (tokens, header tiles, Reliquary rows/keyframes, reduced-motion block); `js/config.js` (reset gain ladders, Reliquary block, save version); `js/engine.js` (Continuance→Reliquary blocks in full, `globalMult`/`aetherPS`/`fluxPS`, `createState`/`resetRun`, `UNLOCK_RULES`/`syncUnlocks`, Zenith/Eternity/Infinitude gains); `js/state.js` (v-history header, `migrateV44`, `MIGRATIONS` table, serialize block, Reliquary sanitization); `js/ui.js` (registries, header fields, tile resolution/toggles, Permanent nav/badges/dispatch, `_reliquary`, views map, Records, `PERMANENT_ORDER`); `js/main.js` (Reliquary delegated actions); `tools/simulation-policy.mjs` (full); `tools/simulate.mjs` (env controls, tracking, `manualPurchases` incl. the Reliquary policy, report and probe blocks); `test/expansion45.test.js` (full, as the template). `js/decimal.js` and `js/format.js` were inventoried by size only — no primitive was added and the sole formatter and shared `safeCounter`/`charge`/`continuanceEpochs` paths were reused. Baseline before edits: **858/858 tests pass**. Updated `ARCHITECTURE.md` (save v46, Chronicle paragraph, v45→v46 migration note, UI registry, `SIM_CHRONICLE=0` and invariants), `README.md` (interface/mechanic lists, Chronicle section, pacing, `SIM_CHRONICLE=0` control), and this section — the single canonical ledger; no `AUDIT.md` split.

### (b) Design thesis

1. **Fantasy:** the Reliquary testifies from what is *live* (one tier's milestone steps, silenced by every deep reset); the Chronicle testifies from what is *banked* — the permanent epoch ledger of unbroken Convergence runs.
2. **Core loop delta:** after the first Zenith the player inscribes the Chronicle; the banked epochs then multiply every deep reset's prestige, so farming Continuance wards and unbroken runs before a crown turn enlarges that crown itself instead of only Aether/s.
3. **Risk/reward:** levels are dual-priced in Aether + banked Zeniths (which Eternity wipes), so inscribing in the Zenith→Eternity window competes with Zenith Decrees and Reliquary consecration; the driver grows only by completing unbroken runs.
4. **Debt retirement:** the carried Expansion 35→40→45→50 deep-horizon shortfall (Infinitude ×14.73 away at the Expansion 45 boundary) is attacked with a second, orthogonal prestige voice whose permanent driver survives the Zenith wipe — no threshold, exponent or softcap change.
5. **Presentation:** silver-lavender ledger tokens, a header tile showing live ×prestige and epochs banked, tying the Convergence epoch ledger visibly to the deep reset ladder; the internal codename never reaches the UI.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Cross-tier coupling drag (primary neutral bottleneck) | Deep prestige paid from thresholds + live milestone steps only: Continuance's banked epochs (4,439 by end of day 1, hours of unbroken-run farming) voiced Aether ×45.4 but had no say in the deep currencies gating Infinitude and the Loom, and the Reliquary's live driver is silenced to ×1 by the Zenith wipe that immediately precedes Eternity #1 | `zenithGain…loomGain = threshold^(1/n) × prestige mods × vigilThunder × reliquaryPrestige`, floored; `epochs` never read by any gain | × `chroniclePrestige = 1 + 0.001 × level × continuanceEpochs(state)` immediately after `reliquaryPrestige`, before the floor, in `zenithGain`…`loomGain` only (Apotheosis untouched). Driver is the clamped permanent ledger (`continuanceEpochs`, gated on Continuance disclosure like `continuanceEpochMult`): never silenced, grows only via unbroken Convergence runs | Enabled 24h: first inscription **@17h 40m**, **1 banked deep reset** (Eternity #1, same minute), payout testimony **×3.97**, final-frame **×5.44** at the full 4,439-epoch ledger, lifetime Eternities **2.695e23**. `SIM_CHRONICLE=0`: **0/0/×1**, Eternities **6.791e22** — exactly the Expansion 45 enabled value; ratio **×3.97** = the payout testimony (≈2,969 epochs banked at the turn). Pre-Zenith log identical between arms (diff-verified), so inert until earned |
| Starvation dead-zone / deferred deep horizon (carried E35→E40→E45 debt, re-baselined to E50 at Expansion 45) | Infinitude's `1e24` lifetime-Eternity gate sat ×14.73 beyond the 24h bot after the Reliquary lever | Threshold-derived rewards + live-step testimony only | The Chronicle is the second lever and cuts the exponent gap again (×14.73 → **×3.71**) without touching any requirement or exponent. Infinitude still not pulled into 24h: that would need a further ×3.71 at Eternity #1 — Chronicle level 2 prices at `1e650` Aether / `1e13` Zeniths against a one-tick post-Zenith aether bank that afforded level 1 (`1e500`, reserve ×2) but not level 2, or POWER ≈0.0037 at level 1, which would flatten Earned Stagnation pacing ahead of the Expansion 50 boundary. Exact-threshold Infinitude/Loom engine suites pass, proving the rungs reachable and non-broken at threshold. **Sunset: Expansion 50** | Enabled **2.695e23** vs control **6.791e22** lifetime Eternities; Loom still needs `1e24` lifetime Firmaments from zero |
| Persistence / forged progress (audit) | No chronicle counter existed in save v45; a forged epoch ledger could in principle mint prestige | — | v46 adds `chronicle`; deserialization retains it only with the Reliquary's earned-deep-crown evidence chain (any counter/total at/above Zenith); `chroniclePrestige` additionally requires `continuanceUnlocked`, mirroring `continuanceEpochMult`, so forged epochs alone testify ×1; ledger clamped by the shared `CONTINUANCE_EPOCH_MAX` | 17/17 new tests pass; lone-flag/counter forgery dropped, clamps and deepest-rung evidence retention pinned |
| Orphan sweep / redundancy | — | — | Skip-proof scan: all 6 new engine exports consumed outside `engine.js` (UI/main/sim/tests); all 7 new config constants consumed; `res-chronicle`/`chronicle`/`chronicleSub` IDs resolve, 1 new delegated action with handler, no stranded CSS/DOM/listeners; `--chronicle-deep` token mirrors the shipped `--reliquary-deep` sibling convention (rgba literals carry the deep shade, exactly as Reliquary); prestige reuses `continuanceEpochs`/`safeCounter`/`charge` — no duplicate formula or helper | `git diff` is additive except `SAVE_VERSION` 45→46; full suite green on v46 with no historical pin changes needed (`expansion45` already asserts `>= 45`) |
| UI/DOM/CSS/listener wiring | No Chronicle tile, panel, badge, Records row or action | — | Reused header registry, Permanent navigation, `row()` helper, delegated `buy-chronicle` action, scoped silver-lavender tokens, reduced-motion rules | Stub-DOM test: locked teaser hides control and nav entry; earned render shows Inscribe, rail tile unhidden with banked-epochs sub, `is-chronicled` state |

No arbitrary softcap, new currency, reset rung, shop, relay, duplicate primitive or hidden engine bypass was introduced. The bot's inscription is player policy only (inscribe out of a ×2 Aether+Zeniths surplus immediately after the Reliquary pledge, through the real engine); the engine remains the authority for eligibility, charging, prestige and resets. Structural cadence: Expansion 46 sits between the Expansion 45 and 50 boundaries, so the edit stays surgical — one permanent counter, one prestige factor in the twelve deep gains — focused on the active deep-horizon bottleneck.

### (d) Bugs squashed and curves tuned

- **No engine bug found in the deep-gain path:** all twelve Reliquary-gated gains (`zenith…loom`) received the Chronicle factor; Apotheosis verified untouched by exact-equality test. The simulator's Reliquary tracker false-negative lesson from Expansion 45 was pre-empted: the Chronicle tracker uses lifetime-total growth detection from the start.
- **Tamper quarantine:** invalid/negative/non-finite/fractional epoch ledgers testify ×1 (shared `safeCounter` behind `continuanceEpochs`); a forged ledger without the Continuance disclosure testifies ×1; levels clamp to `CHRONICLE_MAX_LEVELS` on load; a lone disclosure flag mints nothing; `chroniclePrestige(null)` is ×1.
- **Driver-survival proof:** unlike the Reliquary, the Chronicle prestige is byte-identical before and after the ladder wipe and after performing the Zenith reset itself (epochs persist through `resetRun`) — pinned by test and by the simulator `survives the ladder wipe` probe.
- No price or reward curve was softened: Chronicle prices are geometric in Aether (`1e500 × 1e150^level`) and banked Zeniths (`1e3 × 1e10^level`) against a linear ledger voice, so value per level falls at every level (probe `true` in both arms).

### (e) New mechanic and gating

**Aetheric Chronicle** is disclosed by earning a Zenith (`chronicleUnlocked`: the Reliquary's `reliquaryEarned` evidence chain — any rung counter/total at or above Zenith — or the persisted disclosure flag). `UNLOCK_RULES` persists the disclosure; spending and prestige always re-check the earned prerequisite plus the Continuance disclosure, so a forged flag reveals the panel but cannot inscribe or testify.

```text
epochs        = continuanceEpochs(state)          (permanent, clamped ledger)
prestigeMult  = 1 + 0.001 × chronicleLevel × epochs   (Zenith … Loom gains only)
cost(level)   = 1e500 × 1e150^level Aether  +  1e3 × 1e10^level banked Zeniths
```

Levels are permanent; the voice is permanent too — epochs are never wiped, so every later crown reads the whole ledger, and the ledger grows only by completing unbroken Convergence runs with Continuance wards installed. Eternity wipes banked Zeniths, so the Zenith half of the price must be committed before the turn or re-earned after it, competing with Zenith Decrees and Reliquary consecration. **SAVE_VERSION 46**; `migrateV45` preserves all existing fields and defaults `chronicle` to 0. Structural counts unchanged: **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign — the layer creates no currency and feeds Aether only through the deep reset currencies it enlarges.

### (f) Visual craft, disclosure and navigation

- Scoped `--chronicle` / `--chronicle-deep` silver-lavender tokens (distinct from Reliquary pale-gold and Residue ember), `res-chronicle` header tile with `is-chronicled` state, `data-layer="chronicle"` rows, `chronicle-banks` affordability glow. Tabular numerals throughout; one class toggle per frame, never a rebuild.
- Panel shows the live banked testimony (epochs banked, current ×prestige, next-level preview at the full ledger) and the dual-price Inscribe row. Locked players see only the teaser with the first-Zenith requirement; the header/Permanent nav entry appears on earn and persists.
- Expansion-strip chip added after Reliquary in progression order; Records gains a Chronicle row. `prefers-reduced-motion` disables the glow animation, matching sibling layers. Verified by the stub-DOM disclosure test, the codename scan over UI/main/index/CSS, and CSS reduced-motion assertions in `test/expansion46.test.js`; a static-serve smoke check confirms the page and tile markup load, but no headless browser render was run, so pixel-level rendering is unverified beyond DOM/CSS hook tests (same scope as sibling expansions).

### (g) Exact test and simulation outcomes

- `npm test`: **875 pass / 0 fail** (pre-edit baseline 858; +17 in `test/expansion46.test.js` covering schema/migration/round-trip/clamps, deep-evidence retention, forged-ledger quarantine, geometric pricing and falling value, atomic dual charge, exact prestige, wipe survival vs Reliquary silence, Zenith+Infinitude banked gains vs untouched Apotheosis, reset survival, UI disclosure/codename/reduced-motion).
- `npm run simulate -- --fast`: clean 15-minute smoke (0.8 s wall); all seven Chronicle diagnostic probes `true` except exercised, exactly as expected before the first Zenith.
- **Full 24-hour enabled `npm run simulate`: exit 0, wall 295 s.** Chronicle **level 1**, first inscription **@17h 40m** (1 purchase, same pass as the Reliquary consecration), **1 banked deep reset** (Eternity #1, same minute; first banked note @17h 40m), payout testimony **×3.97** (≈2,969 epochs at the turn), final-frame **×5.44** at 4,439 banked epochs. Confluence #1 **@17h 39m**, Zenith #1 **@17h 39m**, Eternity #1 **@17h 40m**, **804 Convergences**, Continuance 6/6 (4,439 epochs), Palimpsest 6/6 (789 echoes, peak 11), Residue 6/6 (789 events), Reliquary L1 (peak 8 steps / ×1.96), **30/30** tiers, **44/64** unlock flags, life-Aether milestone `4.000e8133`, lifetime Eternities **`2.695e23`**, final-frame Aether/s `6.062e5339`. Zero `NaN`/`Infinity`/`undefined` in the log; every probe `true` including `chronicle newest layer exercised: true`.
- **Matched control `SIM_CHRONICLE=0`: exit 0, wall 298 s.** Zero inscriptions, banked resets or peak prestige; lifetime Eternities `6.791e22` — byte-identical finals to the completed Expansion 45 enabled build — so enabled/control = exactly **×3.97**, the payout testimony. Log diff is confined to Chronicle telemetry, the Eternity payout, and its deterministic eternity-mult/doctrine knock-ons; every pre-Zenith milestone line is identical. Inert until earned; no other curve moved.
- Deferred horizon (honest shortfall math): Infinitude requires `1e24` lifetime Eternities — enabled `2.695e23` is **×3.71 short** (control ×14.73); Loom requires `1e24` lifetime Firmaments from zero. Pulling Infinitude into 24h would need a further ×3.71 at Eternity #1 — Chronicle level 2+ in the one-tick post-Zenith window (`1e650` Aether ×2 reserve against that window's bank) or POWER ≈0.0037, either breaking the Expansion 45→50 pacing cadence — or breaking the threshold-derived `(1/n) × n = 1` invariant. Reachability/non-brokenness at threshold is proven by the exact-threshold engine suites in the full test run and by the simulator gain-matching probe. **Sunset: Expansion 50 structural boundary** (next in the 45/50 cadence), where the deep-horizon re-baseline is due again.
- **Newest layer genuinely exercised: yes** — unlocked by the real first Zenith, inscribed through the real dual charge in the same pass as the Reliquary pledge, and paid into a real deep reset under the unmodified bot policy, with the ×3.97 causal delta isolated by matched control. No simulation shortcut, hardcoded bypass or gate change was used.

## Expansion 45 — Aetheric Reliquary (live-stack testimony for the deep crowns) (previous)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion45.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository tree and `package.json`; `index.html` (full); `ARCHITECTURE.md` (currency/save/UI maps and headings); `FIELD_REPORT.md` (Expansion 44 section, head/tail, sunset greps); `README.md` (Residue section, pacing, controls); `css/style.css` (tokens, tiles, Residue rows, reduced-motion block); `js/config.js` (Accords→Infinitude constants, Tether block, save version, tail); `js/engine.js` (`safeCounter`, `genMilestoneSteps`, `milestoneStep`/`milestoneFirst`, Residue block, `charge`, `UNLOCK_RULES`/`syncUnlocks`, `globalMult`/`aetherPS`, Zenith/Eternity/Infinitude req/gain, `createState`, reset actions, `RESET_LADDER`); `js/state.js` (version history, `migrateV42`/`migrateV43`, `MIGRATIONS`, serialize, Palimpsest/Residue sanitization); `js/ui.js` (registries, header fields/tiles, Permanent nav/badges, `_residue`/`_ephemeris`, Records, `PERMANENT_ORDER`); `js/main.js` (delegated buy actions); `js/format.js` (full); `tools/serve.mjs` and `tools/simulation-policy.mjs` (full); `tools/simulate.mjs` (controls, tracking, `manualPurchases`, reset chain, report and probe blocks); `test/expansion44.test.js` (full, as the template). `js/decimal.js` was inventoried by size only — no primitive was added and the sole formatter and `safeCounter`/`charge` paths were reused. Updated `ARCHITECTURE.md` (save v45, Reliquary paragraph, v44→v45 migration note, UI registry), `README.md` (interface/mechanic lists, Reliquary section, pacing, `SIM_RELIQUARY=0` control), and this section — the single canonical ledger; no `AUDIT.md` split.

### (b) Design thesis

1. **Fantasy:** the deep crowns wipe everything below them; the Reliquary keeps one chosen generator tier's testimony — its live count-milestone weight — as the measure of every later crown's reward.
2. **Core loop delta:** after the first Zenith the player elects a Relic tier; that tier's live milestone steps multiply every deep reset's prestige gain, so rebuilding the Relic after each deep reset becomes a deliberate first move instead of dead time.
3. **Risk/reward:** a cheap shallow Relic reaches high milestone steps quickly; a deep Relic costs more per count. Reliquary levels are dual-priced in Aether + banked Zeniths (which Eternity wipes), so pledging before the turn is a timing choice against Zenith Decrees.
4. **Debt retirement:** the carried Expansion 35→40→45 deep-horizon shortfall (Infinitude ×28.86 away at the Expansion 44 boundary) is attacked at the root by this live-stack-to-prestige lever, keeping every threshold-derived `(1/n) × n = 1` reward invariant exact and adding no softcap.
5. **Presentation:** pale-gold reliquary tokens, a live milestone-weight rail and tier selector tying the generator ladder visibly to the deep reset ladder; the internal codename never reaches the UI.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Cross-tier coupling drag (primary neutral bottleneck) | Zenith and every deeper reset emptied the generator ladder and paid prestige from thresholds alone, so the Lattice's count-milestone engineering — hours of shaping — had no voice in the deep currencies that gate Infinitude and the Loom | `zenithGain…loomGain = threshold^(1/n) × prestige mods × vigilThunder`, floored; live `gens` never read | × `reliquaryPrestige = 1 + 0.12 × level × liveSteps(elected tier)` after Thunder, before floor, in `zenithGain`…`loomGain` only (Apotheosis untouched). Driver is run-scoped: deep resets silence it to ×1 until the Relic is rebuilt | Enabled 24h: first consecration **@17h 40m**, **1 testified deep reset** (Eternity #1), peak **8 steps / ×1.96**, lifetime Eternities **6.791e22**. `SIM_RELIQUARY=0` and the pre-edit baseline: **0/0/×1**, Eternities **3.465e22** — ratio exactly **×1.96**, the peak testimony. Causal, not cosmetic |
| Starvation dead-zone / deferred deep horizon (carried E35→E40→E45 debt, re-baselined) | Infinitude's `1e24` lifetime-Eternity gate sat ×28.86 beyond the 24h bot with no player-facing lever connecting the live ladder to deep prestige | Threshold-derived rewards only; overshoot never fed back (by invariant) | The Reliquary is that lever and halves the exponent gap in-horizon (×28.86 → **×14.73**), without touching any requirement or exponent. Infinitude still not pulled into 24h: that would need ≈×28.9 prestige at Eternity #1 (level 1 caps at ×12.52 even at the 96-step bound) or breaking the threshold invariant / Earned Stagnation. Exact-threshold Infinitude/Loom engine suites pass, proving the rungs reachable and non-broken at threshold. **Sunset: Expansion 50** | Enabled **6.791e22** vs control **3.465e22** lifetime Eternities; Loom still needs `1e24` lifetime Firmaments from zero |
| Observability drag (simulator tracker false negative, found in verification) | First enabled run paid ×1.96 (Eternities ×1.96 vs baseline) yet reported `testified deep resets 0` / `exercised: false`: the tracker summed per-cycle rung counters, and performing Eternity resets the Zenith counter, leaving the sum unchanged | Deep-counter sum in `trackReliquary` | Detect payment from lifetime deep-total growth since the previous pass while prior-pass prestige > ×1. Engine untouched; tracker only | Re-run reports **1 testified reset**, `reliquary newest layer exercised: true`; first run's ×1.96 Eternity ratio already proved the engine side |
| Persistence / forged progress (audit catch, fixed pre-ship) | The first earned-evidence draft checked only Zenith/Eternity/Infinitude counters and three totals; a player who had reached Apex+ would keep evidence only on the deepest rung (deeper resets zero shallower counters/totals) and would silently lose Reliquary levels on load | 3 counters + 3 totals | Evidence = any counter or lifetime total at/above Zenith (`RELIQUARY_EVIDENCE_*`); `reliquaryEarned(null)` safe. Regression test mutates apexTotal/firmament/ultimaTotal/loom evidence | 17/17 new tests pass; deserialization drops forged claims (lone flag, counter, or tier) and clamps levels/tier |
| Orphan sweep / redundancy | — | — | Skip-proof scan: all 371 engine exports and 350 config constants are referenced outside their defining file; all 10 new Reliquary exports are consumed (UI/sim/tests); tier selector reuses `.focus-chip`/`.focus-rail`; no stranded CSS/DOM/listeners; no duplicate formula (prestige reads the existing `genMilestoneSteps`/`milestoneStep`/`milestoneFirst`) | `git diff` is additive except the historical version pin (below); no file carries a dead Reliquary path |
| Historical version pin | `test/expansion44.test.js` asserted `SAVE_VERSION === 44` | Exact pin | Relaxed to `>= 44`, the forward-compatible treatment every earlier historical pin received | Full suite green on v45 |
| UI/DOM/CSS/listener wiring | No Reliquary tile, panel, badge, Records row or actions | — | Reused header registry, Permanent navigation, `row()` helper, delegated `buy-reliquary`/`elect-relic` actions, scoped pale-gold tokens, reduced-motion rules | Stub-DOM test: locked teaser hides controls and nav entry; earned render shows both actions, rail tile unhidden with live steps, `is-kept` state |

No arbitrary softcap, new currency, reset rung, shop, relay, duplicate primitive or hidden engine bypass was introduced. The bot's election/consecration is player policy only (elect highest-step tier, consecrate out of a ×2 Aether+Zeniths surplus through the real engine); the engine remains the authority for eligibility, charging, prestige and resets. Structural cadence: this is the Expansion 45 boundary window, so the carried deep-horizon item is retired as far as the threshold invariant allows and explicitly re-baselined to Expansion 50 rather than silently carried again.

### (d) Bugs squashed and curves tuned

- **Silence-by-instrument bug (simulator only):** testified-reset detection summed per-cycle counters that deeper resets zero; replaced with lifetime-total growth detection (table above). The engine paid correctly in the very first run.
- **Evidence-chain gap (engine, fixed pre-ship):** earned evidence now spans every rung counter/total at or above Zenith, so a deepest-rung player's levels survive load; tampered/null states quarantine to unearned.
- **Invalid-tier clamp:** deserialization first clamped an out-of-range `relicTier` to `GEN_COUNT` (silently electing the deepest tier); now any out-of-range/non-integer choice falls back to tier 1, matching `relicTierOf`.
- **Tamper quarantine:** invalid/negative/non-finite/fractional Relic counts testify zero steps (shared `safeCounter` + bounded `genMilestoneSteps`); levels clamp to `RELIQUARY_MAX_LEVELS` on load; a lone disclosure flag mints nothing.
- **Historical version pin:** relaxed `expansion44` pin as above. No price or reward curve was softened: Reliquary prices are geometric in Aether (`1e520 × 1e150^level`) and banked Zeniths (`1e4 × 1e10^level`) against a bounded linear voice (≤96 steps), so value per level falls at every level (probe `true` in both arms).

### (e) New mechanic and gating

**Aetheric Reliquary** is disclosed by earning a Zenith (`reliquaryEarned`: any rung counter/total at or above Zenith). `UNLOCK_RULES` persists the disclosure; spending always re-checks the earned prerequisite, so a forged flag reveals the panel but cannot consecrate or elect.

```text
steps         = genMilestoneSteps(gens[relicTier-1], milestoneStep, milestoneFirst)  (≤ 96)
prestigeMult  = 1 + 0.12 × reliquaryLevel × steps     (Zenith … Loom gains only)
cost(level)   = 1e520 × 1e150^level Aether  +  1e4 × 1e10^level banked Zeniths
```

Levels and the election (`relicTier`, 1..GEN_COUNT) are permanent; the voice is not — every Zenith-or-deeper reset empties the ladder and the mult returns to ×1 until the Relic tier is rebuilt in the incoming run. Eternity wipes banked Zeniths, so the Zenith half of the price must be committed before the turn or re-earned after it, competing with Zenith Decrees. **SAVE_VERSION 45**; `migrateV44` preserves all existing fields and defaults `reliquary`/`relicTier` to 0/1. Structural counts unchanged: **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign — the layer creates no currency and feeds Aether only through the deep reset currencies it enlarges.

### (f) Visual craft, disclosure and navigation

- Scoped `--reliquary` / `--reliquary-deep` pale-gold tokens (distinct from Residue ember and Palimpsest copper), `res-reliquary` header tile with `is-kept` state, `data-layer="reliquary"` rows, `reliquary-keeps` affordability glow, and relic-chip highlighting reusing the Ephemeris rail. Tabular numerals throughout; one class toggle per frame, never a rebuild.
- Panel shows the live testimony (tier, units, steps, current ×prestige, next-level preview), a 30-chip tier election rail, and the dual-price consecration row. Locked players see only the teaser with the first-Zenith requirement; the header/Permanent nav entry appears on earn and persists.
- Expansion-strip chip added in progression order; Records gains a Reliquary row. `prefers-reduced-motion` disables the glow animation and chip transitions, matching sibling layers. Verified by the stub-DOM disclosure test, the codename scan over UI/main/index/CSS, and CSS reduced-motion assertions in `test/expansion45.test.js`; no headless browser render was run, so pixel-level rendering is unverified beyond DOM/CSS hook tests (same scope as sibling expansions).

### (g) Exact test and simulation outcomes

- `npm test`: **858 pass / 0 fail** (pre-edit baseline 841; +17 in `test/expansion45.test.js` covering schema/migration/round-trip/clamps, deep-evidence retention, election validation, geometric pricing and falling value, atomic dual charge, exact prestige/silence/bounds, Zenith+Infinitude testified gains vs untouched Apotheosis, reset survival, UI disclosure/codename/reduced-motion; plus the `>= 44` pin relaxation).
- `npm run simulate -- --fast`: clean 15-minute smoke (~0.9 s wall); all Reliquary diagnostic probes `true` except exercised, exactly as expected before the first Zenith.
- **Full 24-hour enabled `npm run simulate`: exit 0, wall 406.6 s.** Reliquary **level 1**, first consecration **@17h 40m** (1 purchase), **1 testified deep reset** (Eternity #1, same minute; first testified note @17h 40m), peak **8 live steps / ×1.96 prestige** (final frame ×1.72 at 6 steps on Tier 1), next-level gate `1e670` Aether / `1e14` Zeniths against a reset-cleared final-frame bank. Confluence #1 **@17h 39m**, Zenith #1 **@17h 40m**, Eternity #1 **@17h 40m**, **804 Convergences**, Continuance 6/6 (4,439 epochs), Palimpsest 6/6 (789 echoes, peak 11), Residue 6/6 (789 events, peak 112), **30/30** tiers, **43/63** unlock flags, life-Aether milestone `4.000e8133`, lifetime Eternities **`6.791e22`**, final-frame Aether/s `1.035e5333`. Zero `NaN`/`Infinity` in the log; every probe `true` including `reliquary newest layer exercised: true`.
- **Matched control `SIM_RELIQUARY=0`: exit 0, wall 394.6 s.** Zero elections, consecrations, testimonies or peak steps; lifetime Eternities `3.465e22`; key finals byte-identical to the completed pre-edit baseline run (diff-verified), so enabled/control = exactly **×1.96 = peak testimony**. Inert until earned; no other curve moved.
- Deferred horizon (honest shortfall math): Infinitude requires `1e24` lifetime Eternities — enabled `6.791e22` is **×14.73 short** (control ×28.86); Loom requires `1e24` lifetime Firmaments from zero. Pulling Infinitude into 24h would require ≈×28.9 prestige at Eternity #1 — beyond level-1 testimony at the 96-step bound (×12.52) — or breaking the threshold-derived `(1/n) × n = 1` invariant and Earned Stagnation. Reachability/non-brokenness at threshold is proven by the exact-threshold engine suites in the full test run and by the simulator gain-matching probe. **Sunset: Expansion 50 structural boundary** (next in the 45/50 cadence), where the deep-horizon re-baseline is due again.
- **Newest layer genuinely exercised: yes** — unlocked by the real first Zenith, elected, consecrated through the real dual charge, and paid into a real deep reset under the unmodified bot policy, with the ×1.96 causal delta isolated by matched control. No simulation shortcut, hardcoded bypass or gate change was used.

## Expansion 44 — Aetheric Residue (Amplifier-charge residue) (previous)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion44.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository tree and file sizes; `package.json`; `index.html`; `ARCHITECTURE.md` (full currency/save/UI maps plus targeted ranges); `FIELD_REPORT.md` (Expansion 43 section and open items); `README.md` (interface list, Continuance/Ephemeris/Palimpsest sections, measured pacing, controls); `css/style.css` (tokens, header tiles, Continuance/Ephemeris/Palimpsest rows, reduced-motion block); `js/config.js` (reset/gain ladders, Continuance/Ephemeris/Palimpsest tuning, `SAVE_VERSION`); `js/engine.js` (`safeCounter`, `ampCost`/`buyAmp`, `fluxPS`/`globalMult` amp reads, Palimpsest block, `createState`, `resetRun`/`converge`, `UNLOCK_RULES`); `js/state.js` (version history, `migrateV40`–`migrateV42`, `MIGRATIONS`, serialize, Continuance/Ephemeris/Palimpsest sanitization); `js/ui.js` (registries, header fields/tiles, `_permanentSections`, section badges, `_continuance`/`_ephemeris`/`_palimpsest`, `_stats`, `PERMANENT_ORDER`); `js/main.js` (Continuance/Ephemeris/Palimpsest actions); `tools/serve.mjs` (inventoried in the read pass); `tools/simulate.mjs` (env controls, tracking, `manualPurchases`, pre-turn policies, report lines, probes); `test/expansion43.test.js` (full). `js/decimal.js`/`js/format.js` were inventoried by size only — no primitive was added and the sole formatter was reused. Updated `ARCHITECTURE.md` (save v44, Residue paragraph, v43→v44 migration note, UI registry, `SIM_RESIDUE=0` and invariants), `README.md` (interface list, mechanic bullet and section, pacing, controls), and this section — the single canonical ledger; no `AUDIT.md` split.

### (b) Design thesis

1. **Fantasy:** Continuance carries *counts*, Ephemeris aims them, the Palimpsest echoes *depth* — Residue keeps the *charge* in the vessel after Convergence turns.
2. **Core loop delta:** each Convergence retains a bounded, floored slice of the outgoing run's Amplifier stack as the incoming run's starting charge, so buying Amplifiers just before turning becomes a timing choice instead of a guaranteed discharge.
3. **Risk/reward:** kindling before the turn spends Flux now (shallowing the Reservoir Depth voice in the outgoing run) to deepen both Aether (`2^amp`) and Flux (`1 + 0.25 × amp`) in the incoming one; the residue is strictly smaller than its source and decays when not rebought, so it can never bootstrap itself.
4. **Reset pacing and integrity:** only Convergence pays the residue, no reset threshold, reward exponent or relay floor changes, and no currency, reset rung, shop, relay or softcap is added.
5. **Presentation:** ember-rose kindled-charge tokens over copper Palimpsest, a live "would remain" projection in the header tile, and reduced-motion-safe states; the internal codename never reaches the UI.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Charge-discharge wipe (neutral bottleneck) | Every Convergence set `state.amp = 0` while counts rode Continuance and depth rode the Palimpsest, so the Amplifier stack — the one run-scoped global multiplier on both Aether and Flux — was replayed from level zero ~804 times/day with no routing choice | `state.amp = 0` in `resetRun` for every reset alike | Convergence-only residue `min(20, floor(amp × 0.02 × level))` read before the discharge; shallower/deeper resets keep the total wipe | Enabled 24h: **789 residue events**, peak **112** retained Amplifier levels, charge 6/6. `SIM_RESIDUE=0`: **0/0** and reproduces the previous build's displayed finals exactly (`1.099e8135`, `1.761e6564`), proving inertness until earned |
| Numerical hygiene / tamper quarantine | `ampCost`, `globalMult`, `fluxPS` and `buyAmp` read raw `state.amp`; a fractional/NaN in-memory counter would poison prices, Aether/s and Flux/s instead of quarantining | Four raw `state.amp` reads | All four pass through the existing shared `safeCounter` guard (the same quarantine every other counter uses); valid integer states are bit-identical | Control arm finals identical to the save-v43 build (above), so the hardening is a proven no-op in normal play; regression test pins NaN-amp cost/mult/flux equality with amp 0 and `buyAmp` recovering to level 1 |
| Observability / rounding drag | Floors on small stacks retain nothing, invisibly | No projection existed | Header tile and panel show live `residueCarry` ("N Amplifier levels would remain"); floors documented in copy and probed exactly (`100→12`, `50→6`, `8→0` at cap) | Simulator probe `residue carry exact and bounded: true` in both arms |
| Bot-policy false gate (checked, none found) | Pre-turn kindling could have floored to nothing if the bot's distributed amp buying left small stacks at Convergence | Greedy Amplifier buying, no pre-turn kindling | Player-policy addition: when Convergence is the deepest ready reset and a residue level is installed, spend surplus (×2 Aether+Flux price reserve) on Amplifiers before turning — the timing choice a human makes; engine residue formula unchanged | First charge bought and paid in the same batched minute as the second inscription (`2h 19m`); peak retained **112**, no false gate |
| Persistence and forged progress | No residue counter existed in save v43 | — | v44 adds `residue`; migration defaults to zero, serialization round-trips, deserialization clamps to 6 and requires two installed inscriptions | Migration, round-trip, clamp, one-inscription and lone-flag forgery, deeper-reset retention tests pass |
| UI/DOM/CSS/listener wiring | No Residue tile, panel, badge, Records row or action | — | Reused header registry, Permanent navigation, `row()` helper, delegated `buy-residue` action, scoped ember tokens, reduced-motion rules | Static scan: all 8 new exports consumed, `res-residue`/`residue`/`residueSub` IDs resolve, 1 new action with handler, codename scan clean |
| Deferred deep horizon (carried debt, sunset Expansion 45) | Infinitude and Loom unreached in 24h (pre-existing, not this layer) | Steep lifetime gates, threshold-derived rewards | No gate/reward formula changed; exact-threshold engine suites still pass in the full run | Both arms: **3.465e22 lifetime Eternities**, Infinitude's `1e24` gate ×28.86 away; Loom needs `1e24` lifetime Firmaments from zero. Pulling either forward would break the threshold-derived reward invariant and Earned Stagnation; review at the **Expansion 45** structural boundary |

No arbitrary softcap, new currency, duplicate production primitive or hidden engine bypass was introduced. The simulator's kindling spending is player policy only; the engine remains the authority for eligibility, charging, residue and resets. Structural cadence: Expansion 44 sits between the Expansion 40 debt boundary and the Expansion 45 boundary, so structural edits stayed surgical — the only cross-cutting touch is the shared-guard hardening of the four raw `amp` reads, proven inert by the matched control.

### (d) Bugs squashed and curves tuned

- **Discharge wipe addressed at the root:** `resetRun` already read Continuance carry and the Palimpsest echo before replacing `gens`/`upg`; the residue now reads `amp` at the same point and installs it as the incoming run's starting charge. Retained levels are ordinary run-scoped Amplifier levels (they re-cost, re-discharge and re-residue by decay), never permanent grants.
- **Decay invariant:** residue fraction peaks at 12% (< 1), floors leave stacks of ≤8 with no residue at the cap, and an unbought residue shrinks 100 → 12 → 1 → 0. Regression and simulator probes both verify exactness and decay.
- **Tamper quarantine:** invalid/negative/non-finite/fractional Amplifier stacks residue zero; retained charge capped at 20; charge counter clamped on load; a forged flag or one-inscription claim mints nothing, while two permanent inscriptions retain legitimate charge after deeper resets wipe cycle evidence. The four pre-existing raw `amp` reads now quarantine through `safeCounter` as well.
- **Historical version pin:** `test/expansion43.test.js` asserted `SAVE_VERSION === 43`; relaxed to forward-compatible `>= 43` (the same treatment earlier historical pins received). No other suite failure required changes.
- No price or reward curve was softened. Residue prices are geometric in Aether (`1e500 × 1e150^level`) and Axioms (`1e2 × 1e22^level`) against a linear retained fraction, so value per level falls at every level (simulator probe `true` in both arms).

### (e) New mechanic and gating

**Aetheric Residue** is disclosed by installing two Palimpsest inscriptions (`palimpsest >= 2`). A persisted disclosure flag can keep the panel visible after a deeper reset, but cannot spend or residue without the two inscriptions.

```text
residueFraction = min(1, 0.02 × residueLevel)          (0% … 12%)
residueCarry    = min(20, floor(amp × residueFraction)) (Convergence only)
```

Only `converge()` passes the residue into `resetRun`; every other reset retains its established total Amplifier discharge. Retained levels simply become that run's starting `amp`. **SAVE_VERSION 44**; `migrateV43` preserves all existing fields and defaults the charge counter to zero. Structural counts unchanged: **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign; the layer creates no currency and directly multiplies nothing — its effect enters only through real Amplifier levels in the next run.

### (f) Visual craft, disclosure and navigation

- Added scoped `--residue` / `--residue-deep` ember tokens, the `res-residue` header tile (`is-charged` state), `data-layer="residue"` rows, and a `residue-kindles` affordability glow. Values use tabular numerals; no layout animation was added.
- The Permanent section includes Residue in progression order after Palimpsest. The locked teaser names the two-inscription requirement; earned navigation, header disclosure (live residue % and would-remain count), affordability badge, Records row, and the Kindle control use the existing delegated listener path (`buy-residue`).
- The panel shows the current residue fraction, live would-remain Amplifier levels, the per-Convergence cap, dual next-charge price, and the Convergence-only/decay rules in one hint block.
- `@media (prefers-reduced-motion: reduce)` disables the kindling animation and replaces the glow with a static tint. The internal codename does not occur in `index.html`, `js/ui.js`, `js/main.js`, or `css/style.css` (guarded by test).

### (g) Verification

- `npm test`: **841 passed, 0 failed, 0 skipped** (824 baseline + 17 new in `test/expansion44.test.js`, covering schema/migration, tamper quarantine including the new `safeCounter` amp hardening, gating, geometric dual pricing, atomic purchase, exact carry, cap, decay, Convergence-only scope, invalid stacks, real-charge effect, UI disclosure, delegated control wiring, and codename/reduced-motion hygiene).
- `npm run simulate -- --fast`: clean 15-minute smoke (0.7 s wall); all Residue probes `true` except exercised, exactly like the other deep layers at that horizon.
- `SIM_SECONDS=21600 npm run simulate`: bounded 6-hour smoke completed cleanly (49 s wall).
- Full 24-hour `npm run simulate` (genuine engine loop, newest layer exercised): **exit 0 in 312 s**. Residue **6/6**, first charge **@2h 19m**, **789** residue events, peak retained **112** Amplifier levels; Palimpsest 6/6 with 789 echoes (peak 11), Continuance 6/6 wards / 18% carry / 4,439 epochs, Ephemeris 349 arms/uses, **804 Convergences**, Confluence #1 **@17h 39m**, Zenith #1 **@17h 39m**, Eternity #1 **@17h 40m**, **30/30** tiers, **42/62** unlock flags. Life Aether at the Eternity #1 milestone `4.000e8133`; final-frame Aether/s `1.747e6564`, Flux/s `8.756e625`. No `NaN`/`Infinity`/`undefined` in the log; every probe line `true` including `residue newest layer exercised: true`.
- Matched control `SIM_RESIDUE=0 npm run simulate`: **exit 0 in 289 s**, **zero** purchases/residues/retained levels, and finals identical to the save-v43 build (`1.099e8135` milestone life Aether, `1.761e6564` Aether/s, `8.767e625` Flux/s), confirming inertness until earned and that the `safeCounter` amp hardening changes nothing for valid states. Enabled/control final-frame rate ratio ≈0.99 (final frame is taken right after the manual reset pass; displayed Decimal measurements, not a throughput-superiority claim).
- Deferred horizon: Infinitude and Loom stayed at zero in both arms (lifetime Eternities `3.465e22`; Infinitude's `1e24` gate ×28.86 away; Loom needs `1e24` lifetime Firmaments from zero). No gate or reward formula was touched; pulling either gate inside 24h would break the threshold-derived reward invariant and Earned Stagnation. Exact-threshold engine suites pass in the full test run, proving reachability/non-brokenness at threshold. **Sunset: Expansion 45 structural boundary** (next in the 40/45/50 cadence), where the carried Expansion 40/43 re-baseline is due.

## Expansion 43 — Aetheric Palimpsest (Upgrade-depth echo) (previous)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion43.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository tree and file sizes; `package.json`; `index.html`; `ARCHITECTURE.md` (full currency/save/UI maps plus targeted ranges); `FIELD_REPORT.md` (Expansion 42/41/40 sections and open items); `README.md` (interface list, Continuance/Ephemeris sections, measured pacing, controls); `css/style.css` (tokens, header tiles, Continuance/Ephemeris rows, reduced-motion block); `js/config.js` (reset/gain ladders, Continuance/Ephemeris tuning, `SAVE_VERSION`); `js/decimal.js` + `js/format.js` (surface); `js/engine.js` (imports/safe counters, `upgCost`/`buyUpg`, Synthesis/Continuance/Ephemeris blocks, `globalMult`, `createState`, `resetRun`, `converge`, `UNLOCK_RULES`); `js/state.js` (version history, `migrateV40`–`migrateV41`, `MIGRATIONS`, serialize, Continuance/Ephemeris sanitization); `js/ui.js` (registries, header fields/tiles, `_permanentSections`, section badges, `_continuance`/`_ephemeris`, `_stats`, `PERMANENT_ORDER`); `js/main.js` (Synthesis/Continuance/Ephemeris actions); `tools/serve.mjs`; `tools/simulation-policy.mjs`; `tools/simulate.mjs` (controls, `ephemerisPolicy`, `manualPurchases`, report lines, probes); `test/expansion42.test.js` (full); `test/expansion41.test.js` (targeted). This is the exact read set; historical suites were executed, not re-read in full. Updated `ARCHITECTURE.md` (save v43, Palimpsest paragraph, v42→v43 migration note, UI registry, `SIM_PALIMPSEPT=0` and invariants), `README.md` (interface list, mechanic bullet and section, pacing, controls), and this section — the single canonical ledger; no `AUDIT.md` split.

### (b) Design thesis

1. **Fantasy:** Continuance decides *how much* survives a Convergence and Ephemeris decides *where it goes*; the Palimpsest decides *how deep the next run starts*.
2. **Core loop delta:** each Convergence echoes a bounded, floored slice of the outgoing run's Upgrade levels into the incoming run, so buying Upgrades just before turning becomes a timing choice instead of a guaranteed total loss.
3. **Risk/reward:** inscribing deep tiers rebuilds their Convection/Constellation/Meridian stacks immediately but spends banked Aether now; the echo is strictly smaller than its source and decays when not rebought, so it can never bootstrap itself.
4. **Reset pacing and integrity:** only Convergence pays the echo, no reset threshold, reward exponent or relay floor changes, and no currency, reset rung, shop, relay or softcap is added.
5. **Presentation:** copper second-inscription tokens over the mint ward/cyan focus, a live "would echo" projection in the header tile, and reduced-motion-safe states; the internal codename never reaches the UI.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Reset-churn depth wipe (neutral bottleneck) | Every Convergence wiped `upg` to zero while permanent Conduits/ResUpg survived, so the log-depth stacks behind Convection, star weight and crown were rebuilt from scratch ~804 times/day with no routing choice | `state.upg = zeros` in `resetRun` for every Infrastructure reset alike | Convergence-only echo `min(250, floor(upg[i] × 0.05 × level))` read before the wipe; shallower/deeper resets keep the total wipe | Enabled 24h: **789 echo events**, peak **11** echoed levels, inscription 6/6. `SIM_PALIMPSEPT=0`: **0/0** and reproduces the previous build's displayed finals exactly (`3.129e8133`), proving inertness until earned |
| Observability / rounding drag | Floors on small stacks echo nothing, invisibly | No projection existed | Header tile and panel show live `palimpsestEchoUnits` ("N Upgrade levels would echo"); floors are documented in copy and probed exactly (`100→30`, `10→3`, `3→0` at cap) | Simulator probe `palimpsest echo exact and bounded: true` in both arms |
| Bot-policy false gate (diagnosed, root-fixed in policy, engine unchanged) | First 4h run bought 5 inscriptions but peaked at **1** echoed level: the bot's distributed shallow stacks floor to ~0 at 5–25% | Greedy value-only Upgrade buying, no pre-turn inscription | Player-policy addition: when Convergence is the deepest ready reset and an inscription is installed, spend surplus (×2 price reserve) on best-value Upgrades before turning — the timing choice a human makes; engine echo formula unchanged | Peak echoed **1 → 11**; 4h lifetime unchanged (`5.247e2800` both arms), so no free lunch is claimed from the policy |
| Persistence and forged progress | No inscription counter existed in save v42 | — | v43 adds `palimpsest`; migration defaults to zero, serialization round-trips, deserialization clamps to 6 and requires two installed wards | Migration, round-trip, clamp, one-ward and lone-flag forgery, deeper-reset retention tests pass |
| UI/DOM/CSS/listener wiring | No Palimpsest tile, panel, badge, Records row or action | — | Reused header registry, Permanent navigation, `row()` helper, delegated `buy-palimpsest` action, scoped copper tokens, reduced-motion rules | Static scan: all 8 new exports consumed, `res-palimpsest`/`palimpsest`/`palimpsestSub` IDs resolve, 1 new action with handler, codename scan clean |
| Deferred deep horizon (carried debt, sunset Expansion 45) | Infinitude and Loom unreached in 24h (pre-existing, not this layer) | Steep lifetime gates, threshold-derived rewards | No gate/reward formula changed; exact-threshold engine suites still pass in the full run | Both arms: **3.465e22 lifetime Eternities**, Infinitude's `1e24` gate ×28.86 away; Loom needs `1e24` lifetime Firmaments from zero. Pulling either forward would break the threshold-derived reward invariant and Earned Stagnation; review at **Expansion 45** |

No arbitrary softcap, new currency, duplicate production primitive or hidden engine bypass was introduced. The simulator's inscription spending is player policy only; the engine remains the authority for eligibility, charging, echo and resets.

### (d) Bugs squashed and curves tuned

- **Depth wipe addressed at the root:** `resetRun` already read Continuance carry before replacing `gens`; the echo now reads `upg` at the same point and installs it as the incoming run's starting floor. Echoed levels are ordinary run-scoped Upgrade levels (they re-cost, re-wipe and re-echo by decay), never permanent grants.
- **Decay invariant:** echo fraction peaks at 30% (< 1), floors leave stacks of ≤3 with no echo at the cap, and an unbought echo shrinks 30 → 9 → 2 → 0. Regression and simulator probes both verify exactness and decay.
- **Tamper quarantine:** invalid/negative/non-finite Upgrade stacks echo zero; per-tier echo capped at 250; inscription counter clamped on load; a forged flag or one-ward claim mints nothing, while two permanent wards retain legitimate inscriptions after deeper resets wipe cycle evidence.
- **Historical version pin:** `test/expansion42.test.js` asserted `SAVE_VERSION === 42`; relaxed to forward-compatible `>= 42` (the same treatment earlier historical pins received). No other suite failure required changes.
- No price or reward curve was softened. Inscription prices are geometric in Aether (`1e560 × 1e170^level`) and Axioms (`1e2 × 1e25^level`) against a linear echo fraction, so value per level falls at every level (simulator probe `true` in both arms).

### (e) New mechanic and gating

**Aetheric Palimpsest** is disclosed by installing two Continuance wards (`continuance >= 2`). A persisted disclosure flag can keep the panel visible after a deeper reset, but cannot spend or echo without the two wards.

```text
echoFraction = min(1, 0.05 × palimpsestLevel)          (0% … 30%)
echo[i]      = min(250, floor(upg[i] × echoFraction))   (Convergence only)
```

Only `converge()` passes the echo into `resetRun`; every other reset retains its established total Upgrade wipe. Echoed levels merge with nothing (the incoming `upg` is otherwise zero) and simply become that run's starting Upgrade floors. **SAVE_VERSION 43**; `migrateV42` preserves all existing fields and defaults the inscription to zero. Structural counts unchanged: **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign; the layer creates no currency and directly multiplies nothing — its effect enters only through real Upgrade depth in the next run.

### (f) Visual craft, disclosure and navigation

- Added scoped `--palimpsest` / `--palimpsest-deep` copper tokens, the `res-palimpsest` header tile (`is-echoed` state), `data-layer="palimpsest"` rows, and a `palimpsest-inscribe` affordability glow. Values use tabular numerals; no layout animation was added.
- The Permanent section includes Palimpsest in progression order after Ephemeris. The locked teaser names the two-ward requirement; earned navigation, header disclosure (live echo % and would-echo count), affordability badge, Records row, and the Inscribe control use the existing delegated listener path (`buy-palimpsest`).
- The panel shows the current echo fraction, live would-echo Upgrade levels, per-tier cap, dual next-inscription price, and the Convergence-only/decay rules in one hint block.
- `@media (prefers-reduced-motion: reduce)` disables the inscription animation and replaces the glow with a static tint. The internal codename does not occur in `index.html`, `js/ui.js`, `js/main.js`, or `css/style.css` (guarded by test).

### (g) Verification

- `npm test`: **824 passed, 0 failed, 0 skipped** (808 baseline + 16 new in `test/expansion43.test.js`, covering schema/migration, tamper quarantine, gating, geometric dual pricing, atomic purchase, exact echo, cap, decay, Convergence-only scope, invalid stacks, real-depth effect, UI disclosure, delegated control, reduced motion, and codename hygiene).
- `npm run simulate -- --fast`: exit 0; probes `palimpsest echo exact and bounded/decays/w=true`, newest-layer correctly `false` at 900 s (two wards are not yet earned — a bounded smoke result, not acceptance evidence).
- **4-hour diagnostic pair** (`SIM_SECONDS=14400`, ~25 s each): enabled reached inscription **5/6**, first purchase **2h 19m**, first echo **2h 20m**, **56 echo events**, peak **11** echoed levels, lifetime `5.247e2800`, ward 3/6, 167 epochs. Control (`SIM_PALIMPSEPT=0`): 0 purchases/echoes, identical lifetime/ward/epoch/ephemeris lines; log diff confined to Palimpsest telemetry plus a 3-level conduit knock-on from inscription spending.
- **Final default 24-hour enabled run** (`npm run simulate`): exit **0**, wall **261 s**. Inscription **6/6** (30% echo), **6 purchases**, **789 echo events**, peak **11** echoed levels, first inscription/echo **2h 19m/2h 20m**. Continuance 6/6 wards, 4,439 epochs, 801 epoch events; Ephemeris 348 arms/uses, peak transfer 35; **804 Convergences**, Confluence #1 **17h 39m**, Zenith #1/Eternity #1 **17h 40m**, **41/61** unlock flags, **30/30** tiers. Displayed lifetime `1.099e8135`, final-frame Aether/s `1.761e6564`, Flux/s `8.767e625`. All five Palimpsest probes `true`; no `NaN`/`Infinity`/`undefined` in the log.
- **Final matched 24-hour control** (`SIM_PALIMPSEPT=0 npm run simulate`): exit **0**, wall **258 s**. Inscription 0/6, 0 echo events, newest-layer probe correctly `false`; displayed lifetime `3.129e8133` and rates `3.494e6564`/`1.007e626` reproduce the previous build exactly, with the same 804 Convergences, epoch ledger, Ephemeris arms and deep milestones. Displayed-lifetime ratio enabled/control ≈ **35.1**; final-frame rate ratio ≈ **0.50** (the final frame follows the manual reset pass, and lifetime is a 15-significant-digit displayed dominant total) — measurements recorded, no throughput-superiority claim made.
- **Extended-horizon proof:** the full suite's exact-threshold Infinitude/Loom engine tests pass within the 824; both 24h arms end at **3.465e22 lifetime Eternities** (Infinitude gate ×28.86 away, displayed shortfall ≈ `9.653e23`) and **0 Firmaments/Loomshards** (full `1e24` remaining). These are controlled engine proofs, not organic day-scale reachability claims; the deep ladder stays deferred to the **Expansion 45** boundary, and Continuance's separate balance review remains open.

---

## Expansion 42 — Aetheric Ephemeris (focused inheritance) (historical; sunset at Expansion 45)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion42.test.js`).**

### (a) Files read and documentation delta

Read in this disciplined pass: repository layout; `package.json`; `README.md`; `ARCHITECTURE.md`; `FIELD_REPORT.md`; `index.html`; `css/style.css`; `js/config.js`; `js/decimal.js`; `js/engine.js`; `js/format.js`; `js/state.js`; `js/ui.js`; `js/main.js`; `tools/serve.mjs`; `tools/simulation-policy.mjs`; `tools/simulate.mjs`; `test/boot.test.js`; `test/decimal.test.js`; `test/engine.test.js`; `test/format.test.js`; `test/relay-fixtures.js`; `test/ui.test.js`; `test/expansion11.test.js`; `test/expansion26.test.js`; `test/expansion40.test.js`; `test/expansion41.test.js`; `test/expansion42.test.js`. Log read-back covers `/tmp/aetherbound-24h42-final-enabled.log`, `/tmp/aetherbound-24h42-final-control.log`, `/tmp/aetherbound-4h42-costguard.log`, `/tmp/aetherbound-fast42-cap.log`, `/tmp/aetherbound-fast42-final-doc.log`, `/tmp/aetherbound-full-tests42-final.log`, `/tmp/aetherbound-full-tests42-final-doc.log`, `/tmp/aetherbound-deep42-tests.log`, and `/tmp/aetherbound-static42-final.log`. Files were inspected in full or in targeted ranges, as well as through their complete diffs; this is the exact file read set for this expansion, not a claim that every inventory-listed file or historical test was re-read in full.

Updated `ARCHITECTURE.md` with save v42, the focused-inheritance formula, cap-safe conservation, one-shot reset consumption, migration/sanitization, navigation, and `SIM_EPHEMERIS=0`. Updated the current `README.md` interface, mechanic, migration, development-control, and measured-pacing sections. Added this Expansion 42 `(a)–(g)` entry to `FIELD_REPORT.md`, the single canonical ledger; no split `AUDIT.md` ledger was created. `tools/serve.mjs` is unchanged: its `fileURLToPath` handling, `0.0.0.0` binding, and localhost logging are preserved.

### (b) Design thesis

1. **Fantasy:** Continuance decides *how much* survives a Convergence; Ephemeris decides *where that inheritance goes*.
2. **Core loop delta:** after the first ward, arm one running generator tier and route up to 25% of the other tiers’ already-carried units into it, with integer floors and the existing count cap.
3. **Risk/reward:** concentration can deepen a tier’s exponential price wall and disturb the Constellation/Meridian shape; broadcast preserves breadth, and the one-shot arm prevents a permanent tier lock.
4. **Reset pacing and integrity:** only Convergence applies focused inheritance, every successful reset consumes the arm, and no currency, reset rung, shop, relay, or softcap is added.
5. **Presentation:** a cool-blue focus rail, persisted disclosure, tabular readouts, responsive chips, and reduced-motion-safe states make the routing decision legible without exposing the internal codename.

### (c) Bottleneck audit (taxonomy, before/after coupling, matched-control delta)

| Class | Item | Before formula or coupling | After / root fix | Matched-control delta |
| --- | --- | --- | --- | --- |
| Cross-cycle shape routing | Uniform Continuance carry erased the choice of ladder shape | `base[i] = floor(count[i] × carry)` for every tier; no focus state | One running target receives `floor(base[i] × 0.25)` from each other tier, up to the existing cap; broadcast remains the default | Enabled: **348 real arms / 348 Convergence uses**, peak projected transfer **35**. `SIM_EPHEMERIS=0`: **0 / 0**. Final lifetime and rates are identical (**3.129e8133**, **3.494e6564 Aether/s**), so no rate improvement is claimed. |
| Cap conservation | A target at `MAX_GEN_COUNT` could have excess taken from sources and then discarded by the target cap | Transfer was calculated first and the target was capped afterward | Cap the amount actually moved in deterministic tier order; unaccepted portions remain in their source tiers | New cap regression and simulator probe both report exact carried-total conservation; enabled/control both print `ephemeris transfer conserves carried units: true`. |
| Reset/arm churn | A greedy policy armed before unrelated resets, wasting one-shot instructions; an early marginal-only comparison also refused every useful focus | Arm on any pass; compare only one tier’s marginal ratio | Arm only when `deepestReadyReset(s) === "converge"`, compare projected whole-ladder Aether/s with broadcast, and reject a focused next-unit price wall | The initial churn of **7,777 arms / 785 uses** was reduced to **348 / 348** without bypassing engine actions. The four-hour diagnostic has **54 / 54**; the matched control has zero arms. |
| Persistence and forged progress | No focus instruction existed in save v41 | — | v42 adds `continuanceFocus`; migration defaults to broadcast, serialization round-trips it, deserialization clamps it and requires an installed ward | Migration, round-trip, negative/oversize clamp, lone-flag forgery, and deeper-reset disclosure tests pass in both arms’ shared code. |
| UI/DOM/CSS/listener wiring | No Ephemeris tile, panel, focus chips, or delegated actions | — | Reused the existing header registry, Permanent navigation, `row()` helper, delegated action map, scoped tokens, and reduced-motion rules | Static scan: **687 exported declarations / 0 zero-consumer candidates**, **121/121 DOM IDs resolved**, **74 CSS class selectors / 0 absent tokens**, and **33 literal actions / 0 missing handlers**. |
| Deferred deep horizon | Infinitude and Loom were not reached by the 24-hour policy | Existing steep lifetime gates and threshold-derived rewards | No gate, reward, or reset formula changed; retain the honest horizon result | Both arms have **0 Infinitudes** and **0 Firmaments/Loomshards**. Using the displayed `3.465e22` lifetime-Eternity record, Infinitude’s `1e24` gate is **×28.86** away (displayed subtraction approximately `9.653e23`; the log rounds the underlying values); Loom still needs **1e24 lifetime Firmaments from zero**. Review at **Expansion 45**. |

No arbitrary softcap, new currency, duplicate production primitive, or hidden engine bypass was introduced. The simulator’s cost/value guards are player policy only; the engine remains the authority for eligibility, transfer, charging, and resets.

### (d) Bugs squashed and curves tuned

- **Cap deletion fixed:** the first projection could remove units from sources and then lose the excess when the focused tier hit `MAX_GEN_COUNT`. The shipped projection moves only what fits and preserves the carried total exactly.
- **Simulator false gate diagnosed:** comparing only the focused tier’s marginal ratio made every focus look worse and produced zero arms. The policy now compares the projected whole ladder, including existing Constellation/Meridian effects, without changing engine formulas.
- **Greedy concentration regression diagnosed:** an early full run ended at **1.747e6564 Aether/s** versus the broadcast control’s **3.494e6564** because inheritance deepened the focused tier’s next-unit price. The policy now rejects that price wall; the final enabled and control rates match exactly.
- **Unrelated resets no longer consume the bot’s intended arm:** the policy arms only for a ready Convergence. The engine still deliberately consumes an arm on *any* successful reset, including an ordinary reset, so manual players cannot carry a hidden instruction across cycles.
- Invalid generator counts are quarantined to zero; focus targets are validated as integers in `0…GEN_COUNT` and must be running when armed. Ward purchase, focus selection, inheritance, and reset consumption use the existing engine paths.
- Save migration preserves wards, epochs, relays, and all older fields. A lone forged Ephemeris flag or focus claim cannot mint progress; a legitimate ward keeps disclosure after deeper resets wipe cycle evidence.
- No price or reward curve was softened. The transfer is a routing operation, not a new multiplier; the existing Decimal representation’s 15-significant-digit display limitation remains unchanged.

### (e) New mechanic and gating

**Aetheric Ephemeris** is disclosed by the first installed Continuance ward (`continuance >= 1`). A persisted disclosure flag can keep the panel visible after a deeper reset, but cannot arm focus without a ward.

For each tier, the existing carried base is:

```text
carry = min(1, 0.03 × wardLevel)
base[i] = min(MAX_GEN_COUNT, floor(count[i] × carry))
```

Invalid, negative, or non-finite counts become zero. With `continuanceFocus = 0`, the result is exactly `base` (uniform broadcast). With focus `f > 0` on a running target `t = f − 1`:

```text
requested = Σ(i ≠ t) floor(base[i] × 0.25)
moved     = min(requested, MAX_GEN_COUNT − base[t])
```

The accepted portions are deducted from source tiers in deterministic tier order and added to the target. Thus `Σ(inherited) = Σ(base)` exactly; integer floors leave fractional portions behind, and the cap leaves unaccepted portions in their sources. The existing Aetheric Seeds floor is applied afterward by `resetRun`, exactly as before. Only `converge()` opts into this inheritance path; every successful reset clears `continuanceFocus`, and other resets retain their established wipes.

- **Unlock and persistence:** `SAVE_VERSION` **42**; `migrateV41` preserves all existing fields and defaults the new instruction to broadcast. Deserialization clamps the tier, rejects a ward-less focus claim, and round-trips legitimate state.
- **Structural counts unchanged:** **20 reset rungs, 17 permanent shops, 33 relays**. Aether remains sovereign; this layer creates no currency and directly multiplies nothing.
- **Risk:** focusing can raise the target’s future unit cost and change shape-derived multipliers. Broadcast is always available and is the default after every reset.

### (f) Visual craft, disclosure and navigation

- Added scoped `--ephemeris` / `--ephemeris-deep` tokens, the `res-ephemeris` header tile, `is-armed` state, `data-layer="ephemeris"` row styling, and a wrapping focus-chip rail. Values use tabular numerals; no layout animation was added.
- The Permanent section includes Ephemeris in progression order after Continuance. The locked teaser names the ward requirement; earned navigation, header disclosure, affordability badge, and focus/broadcast controls use the existing delegated listener path (`focus-continuance`, `broadcast-continuance`).
- The panel shows the live broadcast/focused projection, source-tier chips, projected transferred units, cap-safe copy, and the one-shot reset rule. The header shows `Broadcast` or the focused tier and generator name without requiring a second navigation hunt.
- `@media (prefers-reduced-motion: reduce)` disables the affordability animation and chip transitions while retaining static tints. The internal `Expansion 42` label does not occur in `index.html`, `js/ui.js`, `js/main.js`, or `css/style.css`.

### (g) Verification

- `npm test`: **808 passed, 0 failed, 0 skipped** (about 9.0 s; final log `/tmp/aetherbound-full-tests42-final-doc.log`). The focused Continuance/Ephemeris suites are **25/25**; the new `test/expansion42.test.js` has **13** regression tests covering schema/migration, tamper quarantine, exact routing, cap conservation, reset consumption, invalid counts, UI disclosure, delegated controls, reduced motion, and codename hygiene. The historical exact-version assertion now accepts forward-compatible saves.
- Syntax checks on all changed JS/MJS files and `git diff --check` passed. Final static integrity scans (`/tmp/aetherbound-static42-final.log`) reported **687 exported declarations / 0 zero-consumer candidates** (tests counted as consumers), **121/121 DOM IDs resolved**, **74 CSS class selectors / 0 absent class tokens**, and **33 literal actions / 0 missing handlers**; the manually reviewed `condense` candidate is a confirmed existing handler. Browser listener registrations are the existing click/pointer/beforeunload paths. The internal-codename source scan is clean.
- `npm run simulate -- --fast`: exit **0**, final log `/tmp/aetherbound-fast42-final-doc.log`. The 900-second smoke correctly reports Ephemeris as not yet exercised and conservation as `true`; it is not used as deep-progression proof.
- **Final default 24-hour enabled run** (`npm run simulate`): exit **0**, wall **384 s**, log `/tmp/aetherbound-24h42-final-enabled.log`. Continuance reached **6/6 wards**, **18%** carry, **4,439 epochs**, **801 epoch events**, first ward **1h 58m**, first epoch **1h 59m**, peak all-Aether **×45.39**. Ephemeris genuinely armed and consumed **348** focuses, first arm/use **2h 20m**, peak projected transfer **35**. The run completed **804 Convergences**, Confluence #1 at **17h 39m**, Zenith #1 and Eternity #1 at **17h 40m**, **40/60** unlock flags, and **30/30** generator tiers. Final lifetime **3.129e8133**, Aether/s **3.494e6564**, Flux/s **1.007e626**. Both Ephemeris probes are `true`.
- **Final matched control** (`SIM_EPHEMERIS=0 npm run simulate`): exit **0**, wall **364 s**, log `/tmp/aetherbound-24h42-final-control.log`. It has the same ward/epoch ledger, reset milestones, unlock count, generator coverage, lifetime, and final rates as the enabled arm, but **0 arms / 0 uses** and peak transfer **0**. Its `ephemeris newest layer exercised: false` is the expected ablation result. Enabled/control displayed-state ratios are **1.00** for lifetime, Aether/s, and Flux/s; no final-rate advantage is claimed. The logs contain no `NaN`, `Infinity`, or `undefined`, and their diff contains only the eight expected Ephemeris telemetry/probe lines.
- **Four-hour diagnostic** (`SIM_SECONDS=14400 npm run simulate`): exit **0**, wall **33 s**, log `/tmp/aetherbound-4h42-costguard.log`. It reached **71 Convergences**, ward **3/6**, **54 arms / 54 uses**, first arm/use **2h 20m**, lifetime **5.247e2800**, and final Aether/s **4.398e2324**. This diagnoses the first false gate without replacing the full-day acceptance runs; no separate four-hour matched-control claim is made.
- **Extended-horizon proof:** targeted `test/expansion11.test.js` (Infinitude) and `test/expansion26.test.js` (Loom) pass **35/35** (`/tmp/aetherbound-deep42-tests.log`), including exact-threshold actions, overshoot rejection, reward invariants, reset wipes, and googology-scale finite values; the full 808-test run covers the intermediate rungs. These are controlled engine proofs, not claims that the default bot organically reaches those gates in one day.
- **Inherited open items / Expansion 45 boundary:** both 24-hour arms end with **0 Infinitudes**, **0 Firmaments**, and **0 Loomshards**. Infinitude #1 requires **1e24 lifetime Eternities**; against the displayed **3.465e22** record, the gate is **×28.86** away and the displayed subtraction is approximately **9.653e23** (the log rounds the underlying values). Loom requires **1e24 lifetime Firmaments from zero**, so its exact remaining requirement is the full **1e24**, with no finite ratio. Pulling either gate forward by inflating payouts would break the existing threshold-derived reward invariant (`(1/12) × 12 = 1` for Infinitude, `(1/21) × 21 = 1` for Loom) and the cost-outruns-output/Earned Stagnation law. The matched control proves this is not an Ephemeris regression; retain the exact engine tests and review the deep ladder at **Expansion 45**. Continuance’s separate balance review also remains open; this expansion does not declare it closed.

---

## Expansion 41 — Aetheric Continuance (cross-cycle inheritance) (historical; sunset at Expansion 42)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion41.test.js`).**

### (a) Files read and documentation delta

Read in this pass: `package.json`, `README.md`, `ARCHITECTURE.md`, `FIELD_REPORT.md`, `index.html`, `css/style.css`, `js/config.js`, `js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `js/decimal.js`, `tools/simulate.mjs`, `tools/simulation-policy.mjs`, `test/expansion40.test.js`, `test/expansion41.test.js`, and the simulator/diagnostic logs listed below. Post-edit read-back covers every changed source, test, and documentation file, including the new pure simulator-policy module. `FIELD_REPORT.md` remains the single canonical ledger; no `AUDIT.md` split was made.

Updated `README.md` and `ARCHITECTURE.md` with save v41, the Convergence-only carry/epoch rules, disclosure and purchase controls, the `SIM_CONTINUANCE=0` policy control, and the matched one-tick manual-reset routing rule. Added `tools/simulation-policy.mjs` so the simulator and its regression use the same pure predicate; it is not an engine reset rule. `tools/serve.mjs` is untouched: `fileURLToPath` path handling, `0.0.0.0` binding and localhost logging are preserved.

### (b) Design thesis (stated before editing)

1. **Fantasy:** Convergence is a recurring turn of the cathedral, not an instruction to throw away everything built during the run.
2. **Core loop delta:** a permanent ward carries a bounded fraction of actual generator counts into the next Convergence and banks a permanent epoch ledger from real unbroken run time.
3. **Risk/reward:** carry is linear in ward level while Aether and Axiom prices are geometric; epoch gain is logarithmic in run time, so early installation compounds but each subsequent level costs more than the last.
4. **Reset integrity:** only Convergence opts into inheritance. Ascension and every deeper reset retain their established wipe behavior, preventing cheap-reset epoch farming.
5. **Presentation:** a mint ward tile, Permanent-section badge and purchase row make cross-cycle inheritance visible without exposing the internal expansion label.

### (c) Bottleneck audit (taxonomy, root fix vs policy, matched-control deltas)

| Class | Item | Root fix | Measured result |
| --- | --- | --- | --- |
| Run-scoped stack loss | Convergence previously erased the generator ladder that the frequent relay cycle kept rebuilding | `resetRun(..., continuance=true)` reads the ending run's counts before replacing them; carry is `floor(count × 0.03 × level)`, capped by the existing generator-count bound and merged with Seeds by keeping the greater count | Enabled 24 h ends at ward **6/6**, **18%** carry, **4,439 epochs**; matched control ends at ward **0/6**, **0%** carry and **0 epochs** |
| Zero-length manual-reset chain | A deeper reset could clear `runSeconds`, then a shallower reset could fire in the same simulator batch, leaving no production or stack to inherit | The simulator's deepest-first chain is held for one real tick after Continuance disclosure; both arms share the predicate, and the engine's 60-second relay floor is unchanged | Regression holds `0s` and `0.5s`, releases at `1s`, preserves pre-disclosure behavior; full enabled run reaches its first epoch at **1h 59m** |
| Unbounded/tampered persistence | Ward and epoch counters could be forged or invalid in a hand-edited save | Save v41 migration plus deserialization evidence checks, integer sanitization and caps; invalid generator counts are quarantined to zero during inheritance | Migration, round-trip, clamp, forged-payload and invalid-count tests pass |
| Cost/effect mismatch | A permanently stronger layer must not become cheaper per unit as its bank grows | Dual geometric prices `1e610 × 1e250^level` Aether and `1e3 × 1e40^level` Axioms; linear carry and logarithmic epoch gain | Simulator reports `continuance ward price geometric: true` and `continuance value per level falls: true` in both arms |

No reset threshold, relay, reward exponent or non-Convergence wipe rule was changed. The 60-second relay floor remains the engine's existing rule; the simulator-only one-tick floor is not a new game mechanic.

### (d) Bugs squashed and curves tuned

- `continuanceEpochGain` now returns zero for a non-positive or invalid run duration. A zero-length Convergence can still perform its ordinary reset, but cannot mint free epochs.
- Carry is calculated before `state.gens` is replaced. Non-finite, negative and otherwise invalid counts become zero; the resulting tier array always has `GEN_COUNT` finite, non-negative entries.
- Ward purchase checks both currencies before charging either, returns `locked`, `max` or `cost` distinctly, and persists the disclosure flag with the new level.
- Deserialization accepts Convergence, Axiom or persisted disclosure evidence, clamps ward levels to six and epochs to `1e9`, and clears fabricated progress when no evidence exists.
- The simulator's manual reset chain now uses the shared `manualResetChainReady` predicate. The early-game path is unchanged until disclosure; the matched control uses the same routing rule rather than a different reset policy.
- The existing Decimal representation retains 15 significant digits. Continuance adds no new precision primitive, and purchase regression tests use near-price balances so the atomic deduction is observable; lifetime totals remain displayed dominant values rather than an exact cumulative ledger.

### (e) New mechanic and gating

**Aetheric Continuance** is revealed by the first Convergence (`conv >= 1`, an Axiom record, or persisted `unlocks.continuance`; never re-locked).

- Six permanent ward levels. At level `L`, each Convergence carries `floor(count × 0.03 × L)` units of each generator tier, with **18%** carry at the cap. The inherited count is merged with Aetheric Seeds by keeping the greater of the inherited count and Seed level.
- A completed Convergence with positive run time banks `L × (1 + floor(log10(1 + runSeconds / 60)))` epochs. The permanent ledger multiplies all Aether by `1 + 0.01 × epochs`; zero-length resets pay nothing.
- The next ward costs `1e610 × 1e250^L` Aether and `1e3 × 1e40^L` Axioms, where `L` is the current level. The first ward is **1e610 Aether + 1e3 Axioms**; both are charged atomically. The epoch ledger is capped at `1e9`.
- Only `converge()` passes the Continuance inheritance flag into `resetRun`. All other reset actions retain their prior wipe behavior, and no new reset rung, currency, shop or relay was added.
- `SAVE_VERSION` **41**: `migrateV40` adds `continuance = 0` and `epochs = 0` while preserving every existing field and relay. Deserialization clamps both and requires Convergence/Axiom/disclosure evidence.

### (f) Visual craft, disclosure and navigation

- Mint tokens `--continuance` and `--continuance-deep` distinguish the ward from the existing shape-layer colors. The header tile shows the epoch multiplier, ward level, carry percentage and epoch count, and lights `is-warded` only after a ward is installed.
- The Permanent section has a Continuance navigation entry and affordability badge. Its panel explains the live carry, pending epoch gain, permanent multiplier, dual next-ward price and cap; the purchase button is absent while locked and disabled when the atomic cost is unaffordable.
- The mint row uses a restrained hold animation for affordability. `@media (prefers-reduced-motion: reduce)` disables that animation and replaces the glow with a static tint. The internal `Expansion 41` label is not rendered in game HTML, UI, main wiring or CSS.

### (g) Verification

- `npm test`: **795 passed, 0 failed, 0 skipped** after the routing regression. The focused Continuance suite is **12/12**. Coverage includes schema/migration, tamper quarantine, atomic purchase, epoch multiplication, Convergence inheritance, zero-length resets, ordinary-reset wipes, UI disclosure/purchase controls, reduced motion, and the shared manual-reset predicate.
- `npm run simulate -- --fast`: exit 0. The 900-second smoke run correctly reports the newest layer as not yet exercised; this is a bounded smoke result, not a substitute for the full run below.
- Final full 24-hour enabled run (`npm run simulate`): exit **0**, log `/tmp/full41-final-routing.log` (byte-identical to `/tmp/full41-verified.log`). It reached ward **6/6**, **18%** carry, **4,439 epochs**, **801 epoch events**, all-Aether **×45.39**; first ward **1h 58m**, first epoch **1h 59m**. It completed **804 Convergences** (first about **1h 35m**), one Confluence at **17h 39m**, one Eternity at **17h 40m**, **39/59** unlock flags, **30/30** generator tiers, lifetime **3.129e8133**, final Aether/s **3.494e6564** and Flux/s **1.007e626**.
- Final matched control (`SIM_CONTINUANCE=0 npm run simulate`): exit **0**, log `/tmp/control41-final-routing.log` (byte-identical to `/tmp/control41-verified.log`). It ended at ward **0/6**, **0%** carry, **0 epochs**, **×1.00**, with the same **804 Convergences**, the same Confluence/Eternity timestamps, **39/59** flags, lifetime **8.931e8132**, final Aether/s **9.698e6561** and Flux/s **6.629e625**.
- Enabled/control displayed-state ratios: lifetime **3.50352704064495** (+0.544505473779822 orders), final-state Aether/s **360.280470200041** (+2.5566407208677 orders), final-state Flux/s **1.51908281792126** (+0.181581451536061 orders). These are measurements, not a balance verdict; the Decimal accounting caveat above applies to lifetime totals.
- Enabled probes: `continuance ward price geometric: true`, `continuance value per level falls: true`, and `continuance newest layer exercised: true`. The control's newest-layer probe is correctly **false** because it never buys a ward. Supporting run diagnostics include 18 Imprints, Constellation 30/30 stars at ×44.76, Meridian depth 1.47K, Reservoir first impoundment at 27m 50s, and Synthesis 20/20 with voices `5,5,5,5`.
- Four-hour routing diagnostic (`/tmp/diag41-4h-tickfloor.log`): exit 0 with **71 Convergences** in the simulator's event history, ward **3/6**, first ward **1h 58m**, first epoch-producing Convergence **1h 59m**, **167 epochs**, peak **×2.67**, **25/59** flags and lifetime **5.247e2800**. This diagnoses the old zero-epoch symptom; the full pair above is the acceptance evidence.
- Deep-gate diagnostic `/tmp/deep41-diagnostic.log`: real engine actions at exact thresholds succeeded for Eternity #2, Infinitude, Firmament and Loom. The 24-hour snapshot remains honestly below those gates: Infinitude is ×28.86 short of its lifetime-Eternity requirement and Loom has no lifetime Firmaments. These are gate/action probes, not claims of organic multi-day reachability.
- Final static checks: `git diff --check` and syntax checks passed; cross-file exported-symbol scan **0 orphans**, literal action scan **31 names with 0 missing handlers**, HTML IDs **118 with 0 unreferenced**, CSS class selectors **69 with 0 unreferenced**. No `NaN`, `Infinity` or `undefined` appears in either final simulation log; the control's expected `newest layer exercised: false` is not a numerical failure.

### (h) Open items and retired debt

- **Balance review remains open.** This expansion records the requested real epoch-producing run and matched control; it does not declare Continuance balanced or fully closed.
- **Loom remains unreached** in the 24-hour run, and the lifetime Firmament gate remains intact. The exact-threshold engine probes verify those gates/actions without claiming that the default policy reaches them organically.
- The `SIM_CONTINUANCE=0` control ablates only the bot's ward purchases; the engine's inheritance and epoch ledger remain available to a player who buys them. Both arms use the same post-disclosure one-tick manual-reset floor, so the comparison does not silently change relay cadence or early-game policy.
- Lifetime Aether is a displayed Decimal total with the existing 15-significant-digit accounting limitation. No multi-day lifetime superiority, deep-layer balance, or exact cumulative-ledger claim is made.

---

## Expansion 40 — Aetheric Synthesis (four voices, one chord) (historical; sunset at Expansion 41)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion40.test.js`).**

### (a) Files read and documentation delta

Read in this pass: `package.json`, `ARCHITECTURE.md`, `FIELD_REPORT.md` (Expansion 39 open items and sunset clauses), `AUDIT.md`/`README.md` heading maps, `index.html`, `css/style.css`, `js/format.js`, `tools/serve.mjs`, `js/config.js`, `js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `tools/simulate.mjs`, `test/expansion37.test.js`, `test/expansion38.test.js`, `test/expansion39.test.js`, plus baseline `/tmp/baseline24.log`, post-edit `/tmp/sim40a.log`, `/tmp/sim40b.log` and matched control `/tmp/sim40ctrl.log`. `FIELD_REPORT.md` remains the single canonical ledger; no `AUDIT.md` split was made.

Updated `ARCHITECTURE.md`: `SAVE_VERSION` 40, the Constellation/Meridian/Reservoir paragraphs (derived shape layers only, retired level ladders removed), a new **Aetheric Synthesis** paragraph, the v39→v40 migration note, the UI registry entry, and the `SIM_SYNTHESIS=0` control plus seven Synthesis invariants. `README.md` gained a dedicated **Aetheric Synthesis** section, rewritten shape-layer bullets, and the revised control list. `tools/serve.mjs` is untouched: `fileURLToPath` path handling, `0.0.0.0` binding and `localhost` logging are preserved.

### (b) Design thesis (stated before editing)

1. **Fantasy:** Breadth, Crown, Depth and Watch are four voices of one Synthesis chord, not three independent five-rung ladders with stale fixed prices.
2. **Core loop delta:** collapse Deep-field Lens, Meridian levels and Reservoir levels into one shared live-anchored price with four choosable voices; every purchase raises the cost of every voice, so the routing decision is which shape to lift next.
3. **Neutral bottleneck addressed:** retire the carried-over fixed ladders (all five levels bought in one pass ~6900 orders below the bank) and Eternity #1's `1e24` gate (×5.62e3 beyond the `1.7803e20` lifetime Zeniths actually earned in 24 h) without Thunder inflation, a price wall or a softcap.
4. **Risk/reward:** resets empty Flux and uncrown the peak, so a voice can go silent; balancing the four factors beats specializing, and the live anchor paces charges to the stack the player actually built.
5. **Visual/narrative motif:** four voice chips + chord gauge, violet-gold resonance styling, a header tile that lights `is-chord` only when all four voices sound with charge, and reduced-motion-safe glow.

### (c) Bottleneck audit (taxonomy, root fix vs policy, matched-control deltas)

| Class | Item | Before (baseline 24 h) | Root fix | After / matched-control delta |
| --- | --- | --- | --- | --- |
| Stale fixed-price ladder | Three separate five-level ladders (`1e24×1e15^n`, `1e30×1e20^n`, `1e30×1e20^n`) swept in one moment at ~`1e6952` bank | All 15 levels bought within minutes of unlock; level pacing was an illusion | One shared live-anchored price `max(1e20, genUnitCost(29)/1e6) × 1e12^charges`, 5 levels/voice, 20 total; `synthesisMult = Π_v (1 + 1.5 × L_v × log10(1 + shape_v))` replaces `constellationMult × meridianMult × reservoirMult` in `globalMult` | Charges spread `5,5,5,5` from **40m 40s** to **16h 7m**; peak chord **×479K**, live 24 h chord **×21.78K** (Breadth ×44.81, Crown ×24.81, Depth ×1.00 silent after Eternity wiped Flux, Watch ×19.60); `SIM_SYNTHESIS=0` ends at chord ×1.00 and lifetime `3.319e8019` vs enabled `1.439e8021` (**×43.3**) |
| Neutral deep gate | Eternity #1 needed `1e24` lifetime Zeniths against `1.7803e20` paid in 24 h (×5.62e3 short) | 0 Eternities; stalled at Zenith #1 @16h 9m | `ETERNITY_REQ_ZENITH_BASE` `1e24 → 1e20`; Eternity #2 jump `1e60`, gain exponent `1/11`, lifetime `^11` untouched | **Eternity #1 @16h 7m** (Confluence/Apotheosis/Zenith #1 also @16h 7m), final banked/lifetime Eternities `1.7803e20`; 880 Convergences; final `aether/s` `4.361e6964` vs baseline `1.476e6905` (**×2.95e58**) |
| Early-voice monopoly (found by 24 h sim) | First draft had 64 total charges with no per-voice cap | Only Depth voice was unlocked for the first 6 h, so all 64 charges went to it and Eternity wiped Flux → chord ×1.00 at 24 h | Added `SYNTHESIS_VOICE_MAX_LEVELS = 5` and `SYNTHESIS_MAX_CHARGES = 20`; voice-cap guard in engine, serializer, UI and simulator routing | Re-run (`sim40b`): voices `5,5,5,5`, live chord `×21.78K` at 24 h, all seven Synthesis probes `true` (one unsound final-state routing probe was replaced by three explicit cap, live-chord and balance probes) |
| Orphan/forensic debt | Retired `lenses`/`meridian`/`reservoir` counters, fixed-price constants, `buy-*` actions, `SIM_MERIDIAN`/`SIM_RESERVOIR` flags and stale doc text | Duplicated ladders and dead controls | `migrateV39` prunes the three fields, folds them into `synthesis`, and keeps disclosure flags; removed dead constants/actions/flags and stale doc references; `s.meridian` orphan removal in `deserialize` | Repo-wide grep finds no `buy-lens`, `buy-meridian`, `buy-reservoir`, `SIM_MERIDIAN`, `SIM_RESERVOIR`, or retired constants in shipped code; no `Expansion 40` string in game UI/CSS/HTML |

No softcap, Thunder ceiling, requirement softening or exponent change was introduced. The three legacy multiplier wrappers (`constellationMult`, `meridianMult`, `reservoirMult`) now delegate to voice terms rather than double-counting.

### (d) Bugs squashed and curves tuned

- `synthesisVoiceTerm` returned a nonzero multiplier on a locked voice; now returns `Decimal.ONE` unless `synthesisUnlocked(state)`, so hand-set voice levels cannot leak out of a locked layer.
- `constellationEarned` in `js/state.js` rejected the persisted disclosure flag after deeper resets wiped Confluence/Aeon records; now accepts `unlocks.constellation` like the other shape layers.
- `deserialize` still wrote an orphan `s.meridian` field referencing the deleted `C.MERIDIAN_MAX_LEVELS` constant; removed. Also removed duplicate `s.lenses`/`s.reservoir` reconstruction.
- First 24 h draft (`sim40a`) exposed the early-voice monopoly above; fixed with the per-voice cap, verified on `sim40b`.
- Atomic purchase returns `reason: "max"` when either the voice cap or the total cap is reached, `"voiceLocked"` for an undiscovered voice, and `"aether"` when short; voice levels are clamped in `engine`, `serialize` and `deserialize`, and forged synthesis arrays without Transcendence/Echo/flag evidence are cleared.
- Value per charge falls monotonically: `+1.5 × intensity` per level against `×1e12` per charge, with `intensity` bounded by `SYNTHESIS_INTENSITY_MAX = 1e6` so a googology-scale shape stays finite.

### (e) New mechanic and gating

**Aetheric Synthesis**, revealed by the first Transcendence (`trans ≥ 1`, Echo record, or persisted `unlocks.synthesis` flag; never re-locked).

- Four voices on one live shape each: **Breadth** `log10(1 + starWeight)` (also widens the Constellation band to `10 + 5 × L_0`), **Crown** `log10(1 + crownDepth)`, **Depth** `log10(1 + reservoirDepth)`, **Watch** `log10(1 + umbral)`. Voices stay inert until their own layer is discovered.
- `synthesisMult = Π_v (1 + 1.5 × L_v × intensity_v)` is the sole shape multiplier in `globalMult`; Aether only, so Flux cannot bootstrap its own Depth voice.
- One shared price `max("1e20", genUnitCost(GEN_COUNT − 1) / 1e6) × 1e12^charges`; `SYNTHESIS_VOICE_MAX_LEVELS = 5`, `SYNTHESIS_MAX_CHARGES = 20`, Aether-only atomic purchase, no new currency, shop, relay or reset rung (20 rungs, 17 shops, 33 relays unchanged).
- `SAVE_VERSION` **40**: `migrateV39` folds legacy `lenses`, `meridian`, `reservoir` into `synthesis = [breadth, crown, depth, 0]`; disclosure flags for Constellation/Meridian/Reservoir survive for progressive disclosure while their shapes stay derived live.

### (f) Visual craft, disclosure and navigation

- New tokens `--synthesis` (`#d9b3ff`) and `--synthesis-deep` (`#3b2d56`); `.res.synthesis.is-chord` glows when all four voices sound with charge; `.row[data-layer="synthesis"]` takes the violet border/surface, with each live voice row tinting toward its source layer's color (Constellation, Meridian, Reservoir, Vigil).
- A four-chip `.voice-rail` shows each voice's live/charged state and level; `.row[data-layer="synthesis"].afford` uses a transform-free `synthesis-resonance` box-shadow animation. `@media (prefers-reduced-motion: reduce)` disables it and replaces gradients with static tints.
- Diegetic copy: "Four voices of one chord", "Charging a voice raises the price of every voice", "voices sounding", "shared price". Progressive disclosure: locked teaser shows `0/1 Transcendence`; the Permanent section, header tile and navigation chip appear only after discovery; the badge lights only when a charge is affordable. The header tile displays the live chord and charge count from every workspace.

### (g) Verification

- `npm test`: **783 passed, 0 failed, 0 skipped**. Migrated `test/expansion37.test.js`, `test/expansion38.test.js`, `test/expansion39.test.js` to Synthesis and added `test/expansion40.test.js` (17 tests) covering schema/registry counts, v39→v40 migration and field pruning, forged-array quarantine, flag-only persistence, per-voice/total clamping, gating, live chord carriage and Flux identity control, googology intensity bounds, geometric live-anchored pricing and falling value, early-voice monopoly prevention, atomic purchase, compressed Eternity #1 gate, UI states, and codename/retired-control hygiene.
- `npm run simulate -- --fast` (900 s): exit 0, all Synthesis invariants true at that horizon.
- **Full 24-hour default run** (`npm run simulate`, final build): exit 0. First synthesis charge @**40m 40s**, **20/20 charges balanced `5,5,5,5`**, peak chord **×479K**, final chord **×21.78K**, anchor `1.618e1507`; **Confluence/Apotheosis/Zenith/Eternity #1 @16h 7m**, 880 Convergences, 30/30 generator tiers, 87/87 Tethers, 18 Imprint conversions, `unlock flags 34/58`, final `aether/s` **`4.361e6964`**, lifetime **`1.439e8021`**. All stagnation, legacy and seven new Synthesis probes print `true`; no `NaN`, `Infinity` or `undefined` in any log.
- **Matched controls** (identical flags, real engine, 24 h): `SIM_SYNTHESIS=0` ends with `0/20` charges, chord ×1.00, 879 Convergences, Eternity #1 @16h 9m, final `aether/s` `4.919e6917`, lifetime `3.319e8019` → enabled arm is **×43.3** lifetime. Baseline pre-edit run ends with 879 Convergences, 0 Eternities, final `aether/s` `1.476e6905`, lifetime `5.329e8020` → final build is **×2.70** lifetime and reaches the newest tier.
- Frame budget and numerical hygiene: the Synthesis price is one `genUnitCost(29)` read plus a singleton `Decimal.pow` per charge decision, voice intensities are four bounded `log10` reads shared with the existing shape layers, and the row panel is cached/rebuilt on the normal 400 ms render cadence. The full 24-hour simulation completes in ~4 minutes of wall time with no late-game stall; all values stay finite at `1e9000` and nested-exponent fixtures.

### (h) Open items and retired debt

- **Retired this expansion:** Lens/Meridian/Reservoir five-level one-pass pacing (their fixed ladders are gone, replaced by shared live-anchored voice routing); Eternity #1's `1e24` shortfall (now reached @16h 7m); the Zenith #2 `1e69` lifetime-Luminaries caveat (a fresh Zenith ladder after Eternity #1 now starts at `1e21` — `1.00Sx` — with Thunder applied); and the simulator's retired `SIM_MERIDIAN`/`SIM_RESERVOIR` controls.
- **Honest remaining scope:** Eternity #2 (`1e60` jump after Eternity #1) and Aetheric Loom remain beyond 24 h by design — the gate and gain invariants are exercised by the exact engine test suites, and no multi-day exemption is claimed. The simulator's DOM-rebuild and deep-route preparation items remain open as tooling debt, not balance caveats; `SIM_SYNTHESIS=0` is a policy ablation (passive chord remains derived from live shapes), stated as such in its report line.

---

## Expansion 39 — Aetheric Reservoir (impounded Flux) (historical; sunset at Expansion 40)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion39.test.js`).**

### (a) Files read and documentation delta

Read: repo tree and file sizes, `package.json`, `ARCHITECTURE.md`, `FIELD_REPORT.md`, `AUDIT.md` (headings/history), `README.md`, `index.html`, `css/style.css`, `js/config.js`, `js/decimal.js`, `js/format.js`, `js/engine.js` (`globalMult`, production helpers, Meridian block, `UNLOCK_RULES`, `createState`/`resetRun`, reset gains/actions, automation/tick), `js/state.js` (migrations, serialize/deserialize), `js/ui.js` (registries, `_permanentSections`, `_sectionBadge`, header fields, `_meridian`), `js/main.js`, `tools/serve.mjs`, `tools/simulate.mjs` (controls, `manualPurchases`, report/probes), `test/expansion38.test.js`, `test/ui.test.js`, and `test/relay-fixtures.js`. `FIELD_REPORT.md` remains the single canonical ledger; no `AUDIT.md` split was made.

`ARCHITECTURE.md` updated: `SAVE_VERSION` 39, the Reservoir paragraph (log-depth derivation, `globalMult` carriage, disclosure persistence, level rules), the v38→v39 migration note, the UI registry entry, and the `SIM_RESERVOIR=0` control plus the four new simulation invariants. `README.md` gained the Permanent-nav entry, the number-growth bullet, a dedicated **Aetheric Reservoir** section and the new control. `FIELD_REPORT.md` gained this section; Expansion 38 is now historical.

### (b) Design thesis

1. **Fantasy:** Flux is a reservoir, not a river. Banked Flux is impounded depth, and its log-depth spills into all Aether.
2. **Loop delta:** Flux routing gains the game's only hold-vs-spend choice. Spending Flux (Amplifiers, Capacitors, Tide dams, Condense) shallows the Reservoir; holding deepens it.
3. **Neutral bottleneck addressed:** the Flux stockpile was dead weight. Holding Flux was wasteful and spending it mandatory, a starvation dead-zone with no routing choice.
4. **Risk/reward:** hold for the Reservoir multiplier vs spend for immediate Amplifier/Capacitor Aether; five Aether-priced levels deepen the conversion.
5. **Visual/narrative motif:** teal reservoir tile with an `is-deep` tint, a depth readout (`≈ impounded`), and a subtle shimmering row surface; unlock at first Transcendence, depth derived and never serialized.

### (c) Bottleneck audit (taxonomy, root fix vs policy, control delta)

| Class | Item | Before | Fix | Control delta |
| --- | --- | --- | --- | --- |
| Starvation dead-zone | Banked Flux had no routing value | Holding Flux was wasteful; spending was mandatory | The bank's shape pays: `reservoirDepth = log10(1 + banked Flux)` spills into all Aether (`1 + 0.0003 × levels × depth`) through `globalMult`, while Flux itself is never multiplied | `SIM_RESERVOIR=0` (policy ablated) ends at lifetime `3.319e8019`; the enabled arm ends at `5.329e8020` (~×16.1) with identical deep milestones, peak depth `627`, peak `×1.94` |
| Observability drag | Nothing showed impounded depth or its trade-off | No tile, panel, gate line or probe named the stockpile | Header tile (`depth … · ≈ impounded`), Permanent panel with bank/depth/price, simulator gate line and four invariants | Probes print `false` if any invariant breaks; all four are `true` in both 24-hour arms |
| Disclosure lost to a deeper reset | Transcendence→Convergence ordering | A deeper reset wiping `trans`/Echo records could re-lock a just-revealed layer before purchase | `transcend()` persists `unlocks.reservoir` at the instant it is earned, before `resetRun`; deserialization accepts that flag as evidence | Pinned by `test/expansion39.test.js` through a real `transcend` action plus a save round-trip |
| Numerical hygiene | Googology-scale Flux banks | `log10` of a huge Decimal could become `Infinity` as a JS number | Depth is read from the Decimal exponent in log space and clamped to `RESERVOIR_DEPTH_MAX`; a nested-exponent tampered bank clamps instead of overflowing | Pinned by the `1e9000` and nested-exponent fixtures; no `NaN`/`Infinity` in any log |

No softcap was added anywhere: no requirement curve, price or exponent was softened, and the newest layer adds no reset rung, currency or relay.

### (d) Bugs squashed and curves tuned

- **Transcendence→Reservoir re-lock window:** `transcend()` now calls `syncUnlocks(state)` after incrementing `trans` and before `resetRun(state)`, mirroring `converge()`'s Vault disclosure. The first test draft caught the missing flag; the engine fix makes the disclosure survive an immediate deeper reset.
- **Nested-exponent depth overflow:** `Decimal.pow10(D("1e400"))` has a `log10().toNumber()` of `Infinity`; `reservoirDepth` now treats a non-finite log as the documented cap instead of returning `0`, so a tampered tower clamps rather than silently emptying.
- **Volatile Reservoir ladder:** `serialize`/`deserialize` clamp `reservoir` to `RESERVOIR_MAX_LEVELS` in both directions, so a hand-edited `1e6` cannot exceed the shipped ladder. A forged level claim with no Transcendence, Echo record or disclosure flag is cleared.
- The level's own value curve is the tuning: `+0.0003 × depth` per level against `×1e20` Aether, so the multiplier gained per decade of price falls at every level and every depth (`reservoir value per level falls: true`). The probe checks marginal gain per decade, not cumulative multiplier.

### (e) New mechanic and gating

**Aetheric Reservoir**, revealed by the first Transcendence (`trans ≥ 1`, an Echo record, or the persisted `reservoir` flag; never re-locked by a deeper reset).

- `reservoirDepth(state)` is `log10(1 + banked Flux)` in log space (clamped to `RESERVOIR_DEPTH_MAX`); `globalMult` carries `1 + 0.0003 × reservoirLevels × reservoirDepth`. Aether only — Flux production is untouched, so the reservoir cannot bootstrap its own input.
- Nothing about the impoundment is stored. Depth is recomputed from the live Flux bank, so every reset that wipes Flux empties the reservoir, spending shallows it, and holding deepens it.
- **Reservoir levels:** five levels of depth spill, `1e30 × 1e20^level` Aether, charged atomically from the primary currency only. A level never writes Flux, a bank or a multiplier.
- `SAVE_VERSION` **39**: `reservoir` is the only persisted field; `migrateV38` adds it at zero and relay ownership is untouched.

### (f) Visual craft, disclosure and navigation

- New token `--reservoir` (#5fd0c5); `.row[data-layer="reservoir"]` gets a teal left border and surface gradient, `data-depth="1"` a bottom-weighted inset glow with a slow `reservoir-shimmer` (transform-free box-shadow), and the header tile an `is-deep` tint toggled once per frame (never a rebuild).
- `@media (prefers-reduced-motion: reduce)` disables the shimmer and replaces both gradients with static tints; no layout, width or height animation anywhere.
- Flavor is short and diegetic: "Banked Flux is a reservoir, not a river", "`≈ 1e100` Flux impounded", "empty reservoir", "Depth 100 · ≈ impounded".
- Progressive disclosure: before the first Transcendence the panel is a locked teaser printing `0/1 Transcendence`; the section chip, header tile and expansion strip appear only after discovery, and the section badge lights only when a level is chargeable.
- Zero-hunt navigation: the header tile always shows the live multiplier and depth once earned, so the hold-vs-spend state is visible from every workspace without opening the panel.

### (g) Verification

- `npm test`: **792 passed, 0 failed, 0 skipped**. New suite `test/expansion39.test.js` (23 tests) covers v38→v39 migration, inert defaults, forged-flag repair, flag-only persistence after a deeper reset, first-Transcendence disclosure through a real `transcend` action, level clamping and atomicity, exact depth/multiplier relation, spend-shallows derivation, empty/level-less/negative quarantine, `1e9000` and nested-exponent banks, falling value per level, Aether-only carriage (Flux identity control), UI lock/earned/capped states, googology rendering and codename hygiene.
- `npm run simulate -- --fast` (900 s): exit 0, all four new invariants `true`, no `NaN`/`Infinity`.
- **Default 24-hour run** (final build, `npm run simulate`): exit 0. First impoundment @**27m 50s**, first Reservoir level @**30m 20s**, **5/5 levels**, peak depth **`627`**, peak all-Aether **×1.94**, 879 Convergences, 30/30 generator tiers, 87/87 Tethers, 18 Imprint conversions, 5/5 Lenses, 30/30 stars (×2.77K), 5/5 Meridian levels (×15.90), final `aether/s` **`1.476e6905`**, lifetime `5.329e8020`, 33/57 unlock flags. The horizon snapshot reads `empty` because a reset had just wiped the bank; the peak depth/multiplier above is the layer's exercised range.
- **Matched Reservoir-policy control** `SIM_RESERVOIR=0`: exit 0, identical deep milestones and final `aether/s` `1.476e6905`, lifetime `3.319e8019` (the Expansion 38 build's lifetime), `level 0/5`, peak `×1.00`. The enabled arm's ~×16.1 lifetime gain therefore comes from the charged levels and their impounded depth, not from a hidden change to the older layers; the final rates match because both arms end on an empty bank.
- The newest layer is genuinely exercised through the real `buyReservoir` action (5 charges, first @30m 20s), with all four invariants printing `true` in every 24-hour arm; no `NaN`, `Infinity` or `undefined` appears in any log.

### (h) Open items

- **The Reservoir control is a policy ablation, not an engine switch.** The impounded multiplier is derived from the live Flux bank, so `SIM_RESERVOIR=0` cannot zero it without falsifying the engine; the report line says so (`policy ablated, passive impoundment remains`) rather than implying a clean A/B. The two arms still separate cleanly on charged levels and lifetime.
- **Reservoir level pacing at the unlock depth.** All five levels are affordable within minutes of the first Transcendence at the depths the 24-hour bot reaches, so the ladder is an early five-step purchase rather than a paced decision. The prices are honest (geometric, falling value per level, no softcap) and the *earned* depth is independent of it. Re-tune deep-ladder pacing together with Lens/Meridian pacing at the **Expansion 40** structural boundary.
- **Expansion 38's open items stand unchanged:** Eternity #1 still needs `1e24` lifetime Zeniths against the `1.78e20` paid in 24 h (×5.62e3 short), Zenith #2 needs `1e69` lifetime Luminaries, and the simulator's DOM-rebuild and deep-route preparation items remain open; sunset **Expansion 40**.

---

## Expansion 38 — Aetheric Meridian (crowned peak)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion38.test.js`).**

### Design thesis

1. **Fantasy:** the firmament has a *meridian*, not just a pattern. The single brightest running tier is crowned, and its stack depth spills into all Aether.
2. **Loop delta:** purchase routing gains a *peak* target opposite the Constellation's even sky. Instead of lifting the dim tail into the band, the player concentrates on the deepest-stacked head to crown it — and the crown's depth, not its unit count, is what pays.
3. **Neutral bottleneck addressed:** after Confluence, the Constellation's `constellationMarginal` correctly punishes head concentration (it lifts the band bar over lit tail stars), but offered **no payoff** for concentrating. Best-value concentration was only penalized. The Meridian names that peak and pays for its stack depth, so both shapes of the ladder — spread-for-stars and concentrate-for-crown — have a legible, priced reward.
4. **Risk/reward:** concentrating dims stars (raising the band bar); spreading dilutes the crown (leaving the peak shallow). The Deep-field Lens helps stars; Meridian levels help the crown. Neither can buy the other's units.
5. **Visual/narrative motif:** a gold crown (`♛`) on the crowned generator row, a gold meridian header tile, and a once-per-frame `is-crowned` tint — no layout animation.

### (a) Files read and documentation delta

Read: full mapping pass over `ARCHITECTURE.md`, `package.json`, `index.html`, `js/format.js`, `tools/serve.mjs`, `js/config.js`, `js/state.js`, `js/main.js`, `js/decimal.js`, `css/style.css`, `js/ui.js` (full), `js/engine.js` (production, `genMarginalAether`, `globalMult`, Vigil/Constellation, `UNLOCK_RULES`, `createState`/`resetRun`, reset ladder, automation/tick), `tools/simulate.mjs` (controls, `manualPurchases`, report, probes), `test/expansion37.test.js`, and `FIELD_REPORT.md` (Expansion 37 and open items). `AUDIT.md` is a historical second view; `FIELD_REPORT.md` remains the single canonical ledger, so there is no AUDIT split.

`ARCHITECTURE.md` updated: `SAVE_VERSION` 38, the full Meridian paragraph (crown derivation, depth spill, `globalMult` carriage, two-sided marginal, disclosure-flag persistence, level rules), the v37→v38 migration note, the UI registry entry, and the `SIM_MERIDIAN=0` control plus the five new simulation invariants. `README.md` gained the Permanent-nav entry, the number-growth bullet, a dedicated **Aetheric Meridian** section and the new control. `FIELD_REPORT.md` gained this section; Expansion 37 is now historical.

### (b) Bottleneck audit (taxonomy, root fix vs policy, control delta)

| Class | Item | Before | Fix | Control delta |
| --- | --- | --- | --- | --- |
| Unpaid concentration | Post-Confluence head routing | `constellationMarginal` priced head concentration as a loss; no layer paid for the peak | `meridianMult` spills the crowned tier's `1 + depth` into all Aether (`1 + 0.002 × level × depth`), carried through `globalMult` and `genMarginalAether` | `SIM_MERIDIAN=0` reproduces Expansion 37's final `aether/s` **`1.849e6904`** and lifetime `3.319e8019` exactly; the enabled arm reaches **`1.476e6905`** (~×8) with identical deep milestones |
| Hidden global feedback | Crown change ignored by purchase ranking | `genMarginalAether` priced a unit's own tier only, so taking (or losing) the crown looked free | `meridianMarginal` multiplies the marginal: neutral inside the crown or below its count, positive on a takeover (including a deeper stack winning a count tie), negative when a shallower peak dethrones a deeper one | Base-commit control `7997cb4` prints `8.390e6899`; this build prints `1.476e6905` (+5.15 orders) with identical deep milestones |
| Disclosure lost to a deeper reset | Apotheosis→Zenith in one action batch | Zenith wipes `apotheosis`, `luminaries` and `luminaryTotal`, so a Meridian revealed on the first Apotheosis re-locked before it could ever be bought | `apotheosis` sets `unlocks.meridian` at the instant it is earned, and deserialization accepts that flag as evidence in the same way as the Vigil's flag; caught by the 24-hour run before shipping | First crown @16 h 09 m, 5/5 levels charged @16 h 09 m, `×15.90` carried at the horizon; `meridian` flag 32/56 unlocks |
| Observability drag | The layer's own trade-offs | Nothing showed the crown, its depth, the deeper peak to chase, or the level price | Header tile, Permanent panel, generator-row crown line, section badge, six simulation probes | Probe failures print `false`; every probe is `true` in all three 24-hour arms |

No softcap was added anywhere: no requirement curve, price or exponent was softened, and the newest layer adds no reset rung, currency or relay.

### (c) Bugs squashed and curves tuned

- **Zenith re-locking the layer (found by the 24-hour run, not by fixtures):** the first full run crowned a peak at 16 h 09 m and then reported `meridian locked until the first Apotheosis` with 0 levels charged, because Zenith #1 fired in the same batch and wiped every Apotheosis/Luminary counter before `syncUnlocks` could persist discovery. Fixed by setting `unlocks.meridian` inside `apotheosis` (mirroring `resetRun`'s Vault disclosure); the flag survives deserialization as evidence because no deeper-reset-proof counter exists for this layer.
- **Marginal fast-path excluded a legitimate takeover:** the original `count + 1 <= crownCount` guard skipped a unit that tied the crown's count with a deeper stack (the first maximum wins ties, so that unit *does* take the crown). Tightened to `<`; pinned by `test/expansion38.test.js` ("an empty ladder never produces a depth…").
- **Volatile Meridian ladder:** `serialize`/`deserialize` clamp `meridian` to `MERIDIAN_MAX_LEVELS` in both directions, so a hand-edited `1e6` cannot exceed the shipped ladder. A forged level claim with no Apotheosis, Luminary record or disclosure flag is cleared.
- The level's own value curve is the tuning: `+0.002 × depth` per level against `×1e20` Aether, so the multiplier gained per decade of price falls at every level and every depth (`meridian value per level falls: true`). The probe checks marginal gain per decade, not cumulative multiplier.

### (d) New mechanic and gating

**Aetheric Meridian**, revealed by the first Apotheosis (`apotheosis ≥ 1`, a Luminary record, or the persisted `meridian` flag; never re-locked by a deeper reset).

- `meridianTier` is the first maximum of the live running counts (first maximum wins ties); `meridianDepth = 1 + convectionDepth(state, tier)`; `globalMult` carries `1 + 0.002 × meridianLevels × meridianDepth`. Flux and Resonance are untouched.
- Nothing about the crown is stored. Counts are recomputed on every read, so every reset that empties the ladder uncrowns the peak, Aetheric Seeds return already crowned, and Convection deepens the crown without changing its count.
- `meridianMarginal(state, i)` prices one more unit against the peak and is multiplied into `genMarginalAether`, so relays, generator rows and the simulator rank a crown-taking unit at its true worth and a crown-losing unit at its true cost.
- **Meridian levels:** five levels of crown-depth spill, `1e30 × 1e20^level` Aether, charged atomically from the primary currency only. A level never writes a count, a crowned tier or a multiplier.
- `SAVE_VERSION` **38**: `meridian` is the only persisted field; `migrateV37` adds it at zero and relay ownership is untouched.

### (e) Visual craft, disclosure and navigation

- New token `--meridian` (#ffd27a); `.row[data-layer="meridian"]` gets a gold left border and surface gradient, `data-crowned="1"` a soft inset glow, `data-crown="1"` a brighter crown-takeover edge, and the header tile an `is-crowned` tint toggled once per frame (never a rebuild).
- `@media (prefers-reduced-motion: reduce)` replaces the crowned tile gradient with a static tint; no layout or width/height animation anywhere.
- Flavor is short and diegetic: "The meridian is a *peak*, not a pattern", "♛ Spark Collector · crowned peak", "♛ crowned peak · depth 4.82 spills into all Aether", "Uncrowned peak".
- Progressive disclosure: before the first Apotheosis the panel is a locked teaser printing `0/1 Apotheosis`; the section chip, header tile and expansion strip appear only after discovery, and the section badge lights only when a level is chargeable.
- Zero-hunt navigation: generator rows carry their own `♛ crowned peak · depth …` line once the layer is earned, so routing for the peak never needs a second panel; the Meridian panel names the next deeper stack and its unit block cost.

### (f) Verification

- `npm test`: **769 passed, 0 failed, 0 skipped**. New suite `test/expansion38.test.js` (27 tests) covers v37→v38 migration, inert defaults, forged-flag repair, flag-only persistence after a deeper reset, first-Apotheosis disclosure through a real `apotheosis` action, level clamping and atomicity, crown derivation and ties, exact depth/multiplier relation, reset uncrowning, tampered/negative and googology-scale inputs, both directions of the marginal, Aether-only carriage (Flux identity control), generator-ranking carriage, the stars-vs-crown tension, UI lock/earned/capped states, googology rendering and codename hygiene.
- `node --check` on every changed JS/MJS file and `git diff --check`: clean.
- `npm run simulate -- --fast` (900 s): exit 0, all five new invariants `true`, no `NaN`/`Infinity`.
- **Default 24-hour run** (final build, `npm run simulate`): exit 0. Unbinding #1 at **2 h 51 m**, Realization #1 at **6 h 29 m**, Confluence #1 at **16 h 09 m**, Apotheosis #1 and Zenith #1 at **16 h 09 m**, 879 Convergences, 30/30 generator tiers, 87/87 Tethers, 2,078 Tides, 431 Prisms, 102 Breaches, 18 Imprint conversions, 5/5 Lenses, **30/30 stars** (×2.77K), **5/5 Meridian levels**, crown tier 0 at depth `1.49K`, all Aether **×15.90** (peak ×15.92), final `aether/s` **`1.476e6905`**, lifetime `3.319e8019`, 32/56 unlock flags.
- **Matched Meridian-policy control** `SIM_MERIDIAN=0`: exit 0, identical deep milestones, lifetime `3.319e8019`, identical `aether/s` `1.849e6904`, `level 0/5`, `×1.00`. This reproduces Expansion 37's final build exactly, so the Meridian's ~×8 Aether-rate gain comes from the charged levels and their crown depth, not from a hidden change to the older layers.
- **Matched Constellation-policy control** `SIM_CONSTELLATION=0`: exit 0, identical deep milestones, `lenses 0/5` and band ×10 while still 30/30 stars, Meridian unchanged at `5/5`, `×15.90`, `aether/s` `1.476e6905`. The two policies are cleanly separated.
- **Matched base-commit control** (`7997cb4`, recorded in Expansion 37): exit 0, same lifetime `3.319e8019`, final `aether/s` `8.390e6899`. The newest layer therefore adds **+5.15 orders of current Aether rate** and costs no reachability.
- The newest layer is genuinely exercised through the real `buyMeridian` action (5 charges, first @16 h 09 m), with all five invariants printing `true` in every 24-hour arm; no `NaN`, `Infinity` or `undefined` appears in any log.

### (g) Open items

- **Meridian level pacing at the unlock depth.** Like the Lens ladder, all five Meridian levels are affordable in the same moment at the first Apotheosis (`1e30…1e110` against a bank near `1e6952`), so the level ladder is an immediate five-step purchase rather than a paced decision. The prices are honest (geometric, falling value per level, no softcap) and the *earned* crown depth is independent of it. Re-tune the deep-ladder pacing together with Lens pacing at the **Expansion 40** structural boundary; do not paper over it with a price wall a mid-game player could never reach.
- **The Meridian control is a policy ablation, not an engine switch.** The crown multiplier is derived from live counts, so `SIM_MERIDIAN=0` cannot zero it without falsifying the engine; the report line says so (`policy ablated, passive crown remains`) rather than implying a clean A/B.
- **Expansion 37's open items stand unchanged:** Eternity #1 still needs `1e24` lifetime Zeniths against the `1.78e20` paid in 24 h (×5.62e3 short), Zenith #2 needs `1e69` lifetime Luminaries (48 orders beyond the first Apotheosis), and the simulator's DOM-rebuild and deep-route preparation items remain open; sunset **Expansion 40**.

---

## Expansion 37 — Aetheric Constellation (breadth pattern)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion37.test.js`).**

### Design thesis

1. **Fantasy:** the firmament is a *pattern*, not a ladder. Every generator tier is a star, and a star burns only while its unit count stays inside one band of the brightest running tier.
2. **Loop delta:** purchase routing gains a *shape* target. Instead of feeding the single best-value tier forever, the player lifts the dim tail into the band; every lit star contributes its tier index plus one, times one plus its own Upgrade/Conduit stack depth, to a star weight that multiplies all Aether.
3. **Neutral bottleneck addressed:** the starved dead-zone that opens after every deep reset. Once a run is being rebuilt under Aetheric Seeds and Convection there was exactly one legible action — buy the best-value tier — and no way to see or steer the *shape* of the ladder. The pattern gives that shape a name, a readout and a price, and it is the first permanent layer whose payoff is shaped by where the player spends rather than by how much.
4. **Risk/reward:** lifting the dim tail spends the bank the head wanted, and pouring units into the brightest tier raises the band bar over stars the tail already earned. The Deep-field Lens widens the band for Aether alone, so a player can buy relief — but never a star.
5. **Visual/narrative motif:** a 30-chip star rail under a violet-blue constellation tile; lit stars carry a composited glow, dim stars state their distance, unlit tiers stay dark.

### (a) Files read and documentation delta

Read: repo tree and file sizes + `package.json`, `ARCHITECTURE.md` (full), `FIELD_REPORT.md` (head through Expansion 33, open items), `AUDIT.md` (head), `README.md` (interface, number-growth loop, development controls), `js/config.js` (reset/gain ladders, shop curves, Vigil block, `SAVE_VERSION`), `js/engine.js` (production helpers, `genMilestoneSteps`/`genMilestoneMult`, `genAetherOutput`/`genMarginalAether`, `globalMult`, `aetherPS`, `tick`, `createState`, `resetRun`, the deep gain/action pairs, `UNLOCK_RULES`, `RESET_LADDER`, `runAutomation`, Vigil/Convection/Overdrive blocks), `js/state.js` (version history, migrations v35–v36, serialize, deserialize/sanitize), `js/decimal.js` + `js/format.js` (surface), `js/ui.js` (registries, `_permanentSections`, `_gens`, `_vigil`, section badges, header rail, row/gauge helpers), `js/main.js` (action map), `index.html`, `css/style.css`, `tools/simulate.mjs` (controls, `manualPurchases`, report, probes), `test/expansion7.test.js`, `test/expansion36.test.js`, `test/ui.test.js`. `AUDIT.md` was updated as a *second view of the same findings*; `FIELD_REPORT.md` remains the single canonical ledger, so there is no AUDIT split.

`ARCHITECTURE.md` updated: `SAVE_VERSION` 37, the full Constellation paragraph (banding rule, star weight, `globalMult` carriage, Lens rules, the marginal's two-sided pricing, frame-budget fast path), the v36→v37 migration note, the UI registry entry, and the `SIM_CONSTELLATION=0` control plus the four new simulation invariants. `README.md` gained the Permanent-nav entry, the number-growth bullet, a dedicated **Aetheric Constellation** section and the new control.

### (b) Bottleneck audit (taxonomy, root fix vs policy, control delta)

| Class | Item | Before | Fix | Control delta |
| --- | --- | --- | --- | --- |
| Starvation dead-zone | Post-reset rebuild routing | One legible action per pass (best-value tier); the ladder's *shape* was invisible and unpriced | The pattern prices shape: `starWeight` over the band, carried into `globalMult`, with per-row star state and a "dim star" row that names the next affordable star | `SIM_CONSTELLATION=0` (policy ablated) ends at the **same** `aether/s` `1.849e6904`, so the gain is the engine's pattern, not a bot trick |
| Hidden global feedback | Marginal purchase value ignored the pattern | `genMarginalAether` priced a unit's own tier only, so a purchase that dimmed the tail looked free | `constellationMarginal` multiplies the marginal: neutral inside a lit band on a non-brightest tier, negative when the unit lifts the bar over a lit star | Base-commit control `7997cb4` prints `aether/s` `8.390e6899`; this build prints `1.849e6904` (+4.4 orders) with identical deep milestones |
| Observability drag | The layer's own trade-offs | Nothing showed band width, star count, weight, the next star or the Lens price | Header tile, Permanent panel, star rail, generator-row star lines, Records-free by design, four simulation probes | Same rows at `SIM_CONSTELLATION=0` render no delta; probes print `false` if any invariant breaks |
| Ledger drift | Expansion 36's 24-hour **lifetime** column | Claimed `1.661e8020` (default), `8.299e8019`, `3.817e7784` for its arms | The same commit re-run here (`--` base-commit control) prints `3.319e8019` for the default arm while reproducing its `aether/s` `8.390e6899` exactly, so the earlier column was off by ≈×5 | Recorded here as a correction; no code path changed to produce it |

No softcap was added anywhere: no requirement curve, price or exponent was softened, and the newest layer adds no reset rung, currency or relay.

### (c) Bugs squashed and curves tuned

- **Marginal cost, not marginal correctness (frame budget):** the first `constellationMarginal` implementation summed the star weight twice for every tier on every automation pass (60 log-space terms × 30 tiers at 10 Hz). It now returns `1` immediately for a unit that lands inside an already-lit band on a tier that is not the brightest, which is provably weight-neutral, so the relay hot path pays one bounded scan instead of two sums.
- **A forged disclosure flag could buy Lens levels.** The first sanitizer reused `constellationUnlocked`, which accepts the persisted flag itself as evidence. Sanitization now requires the Confluence counter, the lifetime Aeon record or a live Aeon balance — the flag alone is not evidence — and `test/expansion37.test.js` pins it.
- **Test isolation for a global multiplier:** `test/expansion7.test.js` compared two `aetherPS` values while only one arm had an Aeon record, which now also unlocks the Constellation. The fixture pins the layer on both arms so the assertion stays about the Aeon factor instead of quietly folding two layers into one ratio.
- **Volatile Lens ladder:** `serialize`/`deserialize` clamp `lenses` to `CONSTELLATION_MAX_LENSES` in both directions, so a hand-edited `1e6` cannot widen the band past the shipped ladder.
- The Lens's own value curve is the tuning: `+5` band width per level against `×1e15` Aether, so value per lens falls monotonically at every level (`constellation value per lens falls: true`); the probe also proves a wider band can never *remove* a star.

### (d) New mechanic and gating

**Aetheric Constellation**, revealed by the first Confluence (`confluence ≥ 1`, `aeonTotal > 0` or the persisted `constellation` flag; never re-locked by a deeper reset).

- `band = 10 + 5 × lensLevels`; tier `i` is lit while `count_i > 0` and `count_i × band ≥ brightest`.
- `starWeight = Σ_lit (i + 1) × (1 + depth_i)`, `depth_i = convectionDepth(state, i)`; `globalMult` carries `1 + 0.004 × starWeight`; Flux and Resonance are untouched.
- Nothing about the pattern is stored. Stars are recomputed from live counts, so every reset darkens the sky, Aetheric Seeds return already inside the band, and Convection deepens a star without changing its count.
- `constellationMarginal(state, i)` prices one more unit against the whole pattern and is multiplied into `genMarginalAether`, so relays, generator rows and the simulator rank a star-lighting unit at its true worth and a bar-raising unit at its true cost.
- **Deep-field Lens:** five levels of `+5` band width, `1e24 × 1e15^level` Aether, charged atomically from the primary currency only. A Lens never writes a count, a star or a multiplier.
- `SAVE_VERSION` **37**: `lenses` is the only persisted field; `migrateV36` adds it at zero and relay ownership is untouched.

### (e) Visual craft, disclosure and navigation

- New tokens `--constellation`, `--constellation-deep`, `--constellation-dim`; `.row[data-layer="constellation"]` gets a left border and surface gradient, `data-full="1"` adds an inset glow, and the header tile gains an `is-full` tint toggled once per frame (never a rebuild).
- `.star-rail` is a responsive grid of 30 composited chips with `is-lit` / `is-dim` / `is-dark` states; a complete firmament animates a 3.2 s opacity/translate keyframe on the chip cores only — no `width`/`height`/`top`/`left` animation anywhere.
- `@media (prefers-reduced-motion: reduce)` disables the star keyframe, the chip transition and the full-tile gradient (static tint instead).
- Flavor is short and diegetic: "Empty firmament → First light → Wanderers → Trine → Corona → Crown of stars → Whole firmament", "★ dim · N units short of the M-unit band", "The firmament is a pattern, not a ladder."
- Progressive disclosure: before the first Confluence the panel is a locked teaser printing `0/1 Confluence`; the section chip, header tile and expansion strip appear only after discovery, and the section badge lights only for an actionable state (a star one or two affordable units away, or a chargeable Lens).
- Zero-hunt navigation: generator rows carry their own star state once the layer is earned, so routing for the pattern never needs a second panel.

### (f) Verification

- `npm test`: **742 passed, 0 failed, 0 skipped**. New suite `test/expansion37.test.js` (24 tests) covers v36→v37 migration, inert defaults, forged-flag repair, Lens clamping and atomicity, the banding rule and band widening, the exact star-weight/multiplier relation, reset darkening, both directions of the marginal, tampered/negative and googology-scale inputs, Aether-only carriage (Flux identity control), generator-ranking carriage, UI lock/earned/capped states, googology rendering and codename hygiene.
- `node --check` on every changed JS/MJS file and `git diff --check`: clean.
- `npm run simulate -- --fast` (900 s): exit 0, four new invariants `true`, no `NaN`/`Infinity`.
- **Default 24-hour run** (final build, `npm run simulate`): exit 0. Zenith #1 at **16 h 09 m** (identical to the base commit), Unbinding ×5 (first 2 h 51 m), Realization ×2, Confluence ×1, Apotheosis #1 and Zenith #1 at 16 h 09 m, 879 Convergences, 30/30 generator tiers, 353 weaves, 87/87 Tethers, 2,078 Tides, 431 Prisms, 102 Breaches, 18 Imprint conversions, 5/5 Lenses, **30/30 stars**, band ×35, star weight `691K`, all Aether **×2.77K**, final `aether/s` **`1.849e6904`**, lifetime `3.319e8019`, 31/55 unlock flags.
- **Matched policy control** `SIM_CONSTELLATION=0`: exit 0, identical deep milestones and identical final `aether/s` `1.849e6904`, band ×10, 30/30 stars, `lenses charged 0`. The layer's contribution is therefore the engine's pattern, not the bot's star-chasing: the shipped chase policy only buys a star block when its Aether/s per Aether beats the best generator purchase this pass, and it changed nothing at the 24-hour horizon.
- **Matched base-commit control** (`7997cb4`, same command, separate worktree): exit 0, identical deep milestones and the same lifetime `3.319e8019`, final `aether/s` `8.390e6899`. The newest layer therefore adds **+4.4 orders of current Aether rate** and costs no reachability.
- The newest layer is genuinely exercised: first star and first Lens both at **16 h 09 m** (the Confluence that reveals it), peak 30/30 stars, ×2.77K carried through `globalMult`, five real Lens charges through the real `buyLens` action. Its four invariants print `true` in every arm; no `NaN`, `Infinity` or `undefined` appears in any log.

### (g) Open items

- **Lens pacing at the unlock depth.** At the first Confluence the Aether bank (`~1e6952`) dwarfs the whole `1e24…1e84` Lens ladder, so all five levels are charged in the same moment. The ladder is honest (geometric price, falling value per level, no softcap) but it is not a paced decision at that depth. The *earned* part of the layer — membership and stack depth — is unaffected. Re-tune at the **Expansion 40** structural boundary together with the deep-ladder gates; do not paper over it with a price wall that a mid-game player could never reach.
- **Eternity and deeper remain beyond 24 h, and this is a matched-control result.** (1) Controls: the base commit and both Expansion-37 arms all end with the identical Zenith record (`115030655708719000000` banked, `178030655708719000000` lifetime) and **zero** Eternities. (2) Shortfall math: Eternity #1 requires `1e24` lifetime Zeniths, i.e. **×5.62e3** more than the single Zenith the ladder pays in 24 h; Zenith #2 requires `1e69` lifetime Luminaries against a record the Zenith reset returns to zero, i.e. **48 orders** beyond the `1.78e20` the first Apotheosis produced. (3) Pulling it inside 24 h would need a Thunder-equivalent ceiling of ~5.6e3 on light-bearing payouts (the multiplier would stop being consumed by the payout, breaking Earned Stagnation) or a compressed requirement jump — a structural change reserved for Expansion 40. (4) Extended-horizon proof: the exact Zenith→Loom engine suites (each rung's price, threshold-derived reward and `(1/n) × n = 1` invariant) still pass unchanged. (5) Sunset: **Expansion 40**.
- **The constellation control is a policy ablation, not an engine switch.** The star multiplier is derived from live counts, so `SIM_CONSTELLATION=0` cannot zero it without falsifying the engine; the report line says so (`policy ablated, passive stars remain`) rather than implying a clean A/B.
- The inherited simulator DOM-rebuild and deep-route preparation items remain open and are not claimed closed here.

---

## Expansion 36 — Aetheric Vigil + Zenith entry-gate root retune

**Internal codename only; never rendered in the game UI (guarded by `test/expansion36.test.js`).**

### Design thesis

1. **Fantasy:** the Aether answers to attention. Keep a *dark watch* and the light-bearers — Apotheosis and every rung above it — pay louder.
2. **Loop delta:** deep resets gain a timing lever instead of another multiplier row: dim Aether early, hold the watch, and let the deep gate pay. Every second of darkness is bought out of the primary currency.
3. **Neutral bottleneck addressed:** the inherited Apotheosis→Zenith wall, and the observability drag around it — no panel ever said how far away the next Luminary gate was or what the payout was multiplied by.
4. **Risk/reward:** Thunder is bounded by the watch cap (×8, +1 per Nightfall tier) and is *consumed* by the payout it boosts; the dim runs to ×0.4 Aether, so parking in the dark all day costs more production than the Thunder returns. Value per kept second falls at every tier because each ceiling step doubles the watch it costs.

### (a) Files read and documentation delta

Read: repo tree + `package.json`, `ARCHITECTURE.md` (full), `FIELD_REPORT.md` (head, Expansion 35/34/33 sections, open items), `README.md`, `js/config.js` (reset/gain ladders, Overdrive/Tides/Vault blocks, `SAVE_VERSION`), `js/engine.js` (production, `globalMult`, `aetherPS`, `tick`, `createState`, `resetRun`, all sixteen deep gain/action pairs, `UNLOCK_RULES`, `RESET_LADDER`, automation), `js/state.js` (version history, migrations v31–v34, serialize, deserialize/sanitize), `js/format.js`, `js/decimal.js` (surface only), `js/ui.js` (registries, `_permanentSections`, `_prestigeRow`, `_asc`, `_stats`, header rail, row/gauge helpers), `js/main.js` (action map), `index.html`, `css/style.css`, `tools/simulate.mjs` (controls, `manualPurchases`, reset ladder, report, probes), `test/expansion31..35.test.js`, `test/ui.test.js`. `AUDIT.md` was updated as a *second view of the same findings*; this file remains the single canonical ledger for caveats, so no AUDIT split.

`ARCHITECTURE.md` updated: `SAVE_VERSION` 36, the full Vigil paragraph (watch clock, Thunder scope, claim/consume rule, Nightfall tier math, no relay), the Zenith entry-gate retune paragraph, v35→v36 migration note, the `SIM_VIGIL=0` control and the bot's lookahead policy. `README.md` gained the Vigil bullets, the Permanent-nav entry and the new control.

### (b) Bottleneck audit (taxonomy, root fix vs policy, control delta)

| Class | Item | Before | Fix | Control delta |
| --- | --- | --- | --- | --- |
| Inherited exponent/gate drag | Zenith #1 entry | `1e24` lifetime Luminaries vs an audited `1.78e20` payout (×5.6e3 short, not the ×5.6 the old ledger claimed) | Root retune to `1e21` (one-rung gap restored) + the Vigil's Thunder bridges the remaining ×5.62 | `SIM_VIGIL=0`: 0 Zeniths, `1.78e20` lifetime, short ×5.62 |
| Observability drag | Reset payouts | Deep payouts silently multiplied; no readout of the multiplier or the next Luminary gate | `_prestigeRow` prints `Vigil Thunder ×N · dark watch Ns`; the sim prints `vigil`, `vigil claims`, `vigil gate` and `zenith gate` lines | Same rows without the Vigil show `×1` |
| Routing deadlock | Watch spent one rung early | A chain (`Unbinding → Realization → Confluence → Apotheosis`) in one automation pass would have burned the watch below the payout it was gathered for | Thunder pays and is spent **only** on Apotheosis and deeper (13 rungs); Unbinding/Realization/Confluence neither pay nor spend | Test `the Thunder honours the light-bearing rungs only` |
| Trivial-optimum risk | "Park in the dark" | A bounded reward multiplier with no cost is always-on | Dim scales with the watch (to ×0.4 Aether) and the watch fades at 0.5/s when the vigil is broken | Parked arm cost ×5 lifetime Aether (3.3e8019 vs 1.66e8020) with identical deep timing; the shipped policy now times the window |

No softcap was added anywhere: no requirement curve, price or exponent was softened, and the only constant moved outside the new layer is the Zenith entry gate, whose causal chain is recorded above and in `js/config.js`.

### (c) Bugs squashed and curves tuned

- The old ledger's `1.78e23` Luminary figure was a 1000× transcription error against an engine that produces `1.78e20`. Two matched 24-hour runs (pre-change build and `SIM_VIGIL=0` on this build) print `178030592708719000000`; the retune is measured against that number, and `test/expansion36.test.js` now pins the relationship (`gate > bright payout`, `gate ≤ payout × Thunder`) so it cannot drift silently.
- Ordering bug caught before shipping: `claimVigil` was first inserted *before* the `gain.lte(0)` guard, which would have consumed a watch on a reset that never fired. It now runs only after the payout is fixed and non-zero.
- The bot's first Vigil policy lit the vigil as soon as the layer unlocked and stayed dark for ~10 hours (watch pinned at the cap, ×0.4 Aether). Rewritten: sample the next deep gate at most once a minute, reject ≥10-order jumps (reset payouts, not climbs), estimate time-to-gate and dim only inside `SIM_VIGIL_LOOKAHEAD` (900 s), with a hard stop at 2× that window once the watch is full.

### (d) New mechanic and gating

**Aetheric Vigil**, revealed by the first Realization (`realize ≥ 1`, `novaTotal > 0` or the persisted `vigil` flag — never re-locked by a deeper reset).

- `watch` grows 1 s per second **while lit**, caps at `VIGIL_WATCH_CAP` (300 s), fades at `VIGIL_FADE_PER_SECOND` (0.5/s) while broken, and is advanced in `tick` so a backgrounded tab banks no darkness.
- `vigilAetherMult = 1 − 0.6 × watch/cap` dims **Aether only** (Flux and Resonance untouched).
- `vigilThunder = 1 + (ceiling − 1) × watch/cap`, where `ceiling = 8 + nightfallTier`; it multiplies the Apotheosis…Loom gains (13 rungs) and nothing below them.
- `claimVigil` runs inside those 13 reset actions: it banks `floor(watch)` seconds into the permanent `umbral` record, zeroes the watch and extinguishes the vigil. `nightfallTier = floor(log2(1 + umbral / 600))` bounded by `VIGIL_MAX_TIER`, so each ceiling step costs twice the kept watch.
- No relay, no new currency, no new reset rung: the layer is a manual timing decision, and the header tile, Permanent section, reset-row captions and Records row all read the same engine helpers.

### (e) Visual craft, disclosure and navigation

- New tokens `--vigil` / `--vigil-dark`; the header tile dims (`is-dark`) with a violet surface gradient and value glow, the watch row carries a scoped left border plus a panel gradient, and a full watch shimmers on a composited `opacity` keyframe (never `width`/`height`/`top`).
- `@media (prefers-reduced-motion: reduce)` disables the shimmer, the gauge transition and the toast transition; the dark tile keeps a static tint instead of the animated gradient.
- Flavor is diegetic and short: "Dark watch", "Nightfall record", `Nightfall → Duskfall → Starless → Voidwatch → Eclipse → Abyssal` epithets, and state captions (`Watch kept at the cap · Thunder ready to spend`, `Vigil broken · the watch is fading`).
- Progressive disclosure: the panel is a locked teaser with a `0/1 Realization` progress hint before the layer is earned; the section chip, header tile and progression strip appear only after discovery; the section badge lights only when a full watch is waiting to be spent. Verified with the Node DOM stub (`test/expansion36.test.js` + `test/ui.test.js`); no browser-level rendering check was run.

### (f) Verification

- `npm test`: **718 passed, 0 failed, 0 skipped** (about 9.5 s). New suite `test/expansion36.test.js` (22 tests) covers v35→v36 migration, inert defaults, lock/unlock evidence (including the post-reset flag), exact Thunder math and clamping, Nightfall tier doubling and cap, Aether-only dim with the Flux/Resonance control, the watch clock and fade, the Thunder claim on Apotheosis, the untouched Unbinding/Realization/Confluence chain, shallow-reset non-spending, save round-trip and tamper repair, the retuned-gate relationship, UI lock/armed/dark states, googology-scale rendering and codename hygiene.
- `node --check` on every changed JS/MJS file, `git diff --check`: clean.
- `npm run simulate -- --fast` (900 s): exit 0, all Vigil invariants `true`, no `NaN`/`Infinity`.
- Default 24-hour run (`npm run simulate`): exit 0; both arms ran concurrently on the single-core sandbox and finished inside ≈9 minutes of wall clock (that figure is a two-arm completion time, not a per-arm benchmark). **Zenith #1 at 16 h 09 m**, lifetime Zenith record `1.78e20` with `1.150e20` banked; 879 Convergences (last at 23 h 58 m), Unbinding ×5 (first 2 h 51 m), Realization ×2, Confluence ×1, Apotheosis ×1 and Zenith ×1 (all at 16 h 09 m), 30/30 generator tiers, 353 weaves, 87/87 Tethers, 2,078 Tides, 431 Prisms, 102 Breaches, 18 Imprint conversions, 30/54 unlock flags, final `aether/s` `8.390e6899`.
- Matched control `SIM_VIGIL=0` 24-hour run: exit 0. Identical layer counts and deep milestones, **0 Zeniths**, lifetime Luminaries `1.780e20`, `zenith gate … short ×5.62`, final `aether/s` `7.231e6875` (≈1.16e24 lower, attributable to the missing Zenith multiplier).
- Newest layer genuinely exercised in the default arm: first dark watch **6 h 29 m**, watch pinned at 300 s, **1 deep reset paid at ×8 Thunder**, Nightfall tier 0, `umbral` 300 s. The horizon gate therefore passes for the newest layer *and* for Zenith #1 — the inherited item carried since Expansion 32 is retired.
- All runs printed `vigil thunder exact in watch: true`, `vigil thunder bounded by ceiling: true`, `vigil aether dim falls with watch: true`, `vigil nightfall tier doubling exact: true`, `vigil ceiling value per kept second falls: true`, plus the unchanged stagnation probes; no `NaN`, `Infinity` or `undefined` appeared in either log.

### (g) Open items

- **Eternity and deeper remain beyond 24 h in both arms, and this is a matched-control result, not a caveat-free claim.** (1) Control: `SIM_VIGIL=0` ends with **zero** Zeniths (`1.78e20` lifetime Luminaries that never cross the entry gate), so the Eternity gate (`ETERNITY_REQ_ZENITH_BASE`, `1e24` lifetime Zeniths) cannot move in that arm either. (2) Shortfall math: the first Zenith pays `1.78e20` Zeniths, so Eternity #1 needs **×5.62e3** more Zenith record; Zenith #2 requires `1e21 × 1e48` lifetime Luminaries, i.e. 48 more orders on a record that took one 24-hour Apotheosis to earn. (3) Pulling it inside 24 h would require a Thunder ceiling of ~5.6e3 (or a second gate retune), which would break Earned Stagnation: the multiplier would stop being consumed by the payout and would exceed every cost curve in the layer. (4) Extended-horizon proof: the controlled engine tests for Zenith→Loom (`test/expansion9`, `expansion10`, …) still exercise each rung's price, reward invariant and reset semantics with exact fixtures, and each rung's `(1/n) × n = 1` exponent invariant is asserted. (5) Sunset: re-test at the **Expansion 40** structural boundary, where the remaining deep-ladder gates are scheduled for retirement.
- The Vigil remains manual by design (no relay): it is a timing decision, so automating it would delete the mechanic.
- The inherited simulator DOM-rebuild and deep-route preparation items remain open and are not claimed closed here.

---

## Expansion 35 — Imprint Vault + bounded Tether pricing

**Internal codename only; never rendered in the game UI (guarded by `test/expansion35.test.js`).**

### Design thesis

1. **Fantasy:** Resonance can be routed through a reset-synchronised Vault, turning each armed conversion into a permanent lifetime Imprint multiplier.
2. **Loop delta:** Every reset arms one slot; the player spends the current threshold, not overshoot, and cannot sweep a large bank without another reset.
3. **Bottleneck addressed:** Tether prices no longer import the target's deep-stack Aether surcharge or the predecessor's exponential unit count. Both currencies price the same bounded predecessor-milestone benefit.
4. **Risk/reward:** Vault requirements grow ×1e12 while threshold-derived rewards grow ×1e4; lifetime Imprints feed a cubed global multiplier. Tether benefits remain linear in bounded steps and level while both prices grow exponentially.

### Implementation and integration

- `SAVE_VERSION` is **35**. `vault` stores completed events and `imprintReady` stores the 0/1 reset slot. `migrateV34` adds both with zero defaults and leaves relay ownership unchanged. Lifetime Imprints and the Aether multiplier are derived, never serialized.
- Vault event `n` costs `1e6 × (1e12)^n` Resonance and pays `floor((requirement / 1e6)^(1/3)) = (1e4)^n` Imprints. `imprintLedger` derives the geometric lifetime sum and `(1 + lifetime)^3` global Aether multiplier with a bounded cache. `buyImprint` checks discovery, slot, counter limit and bank before charging atomically.
- Discovery uses current Convergence, the persistent Axioms/Convergence record, or a deeper-reset counter in older saves, so Unbinding cannot erase it. A Vault-only forged flag or positive ledger without that independent evidence is cleared on load. `converge()` persists the Axioms record immediately, covering an immediate Convergence→Unbinding action burst.
- Tether link `i`, level `L`, with bounded predecessor steps `n`, costs `1e6 × (1e3)^n × 2^(i−1) × 100^L` Aether and `1e4 × (1e4)^n × 2^(i−1) × 100^L` Resonance. Target stack depth and raw predecessor count no longer enter either price.
- UI/integration: Permanent Vault section, locked teaser, armed/progress rows, header tile, Records row, affordability badge, delegated `buy-imprint` action/toasts, `--imprint` color, and save-field boot coverage. The simulator calls the real `buyImprint` action and reports conversion times, the next gate, Tether eligibility, and an exact ledger invariant.

### Verification

- `npm test`: **696 passed, 0 failed, 0 skipped** in about 8.0 s. The new expansion suite covers v34→v35 migration, older deep-save discovery, immediate Convergence→Unbinding, exact threshold/reward/ledger values, atomic purchases, global multiplier carriage, round-trip/tamper repair, extreme finite values and the counter limit, revised Tether prices, UI codename hygiene, and the Vault panel/header states.
- `npm run simulate -- --fast`: exit 0; 900 simulated seconds, finite output, `imprint ledger exact (threshold/reward/geometric sum): true`, and `tether value per level falls: true`.
- `git diff --check` and `node --check` on changed JS/simulator files: clean.

### Genuine 24-hour results

All runs used the default real engine, 10 Hz automation cadence and greedy manual policy; each exited 0. Wall clock was about 9 minutes when the three runs were executed concurrently, so timing is not a standalone performance benchmark.

| Run | Lifetime Aether | Convergences | Vault conversions | Tethers | Deep milestones |
| --- | ---: | ---: | ---: | --- | --- |
| Default | `1.661e8020` | 879 | **18**, first **1 h 35 m** | **87/87**, first **1 h 48 m** | Unbinding #1 **2 h 51 m**, #2 **4 h 28 m**; Apotheosis #1 **16 h 09 m** |
| `SIM_OVERDRIVE=0` | `8.299e8019` | 879 | **18**, first **1 h 36 m** | **87/87**, first **1 h 49 m** | Same Unbinding/Apotheosis times as default; peak heat **0** |
| `SIM_IMPRINT=0` | `3.817e7784` | 874 | **0** | **87/87**, first **1 h 49 m** | Unbinding #1 **2 h 59 m**, #2 **4 h 36 m**; Apotheosis #1 **16 h 17 m** |

The default final Vault gate is event 18 requiring `1.000e222` Resonance against a `2.438e213` bank; the no-Overdrive arm has the same 18-event ledger with a `2.212e213` bank. The no-Vault arm explicitly reports `Vault conversions disabled by SIM_IMPRINT=0`, rather than pretending a conversion is ready. All three arms maxed Tethers and reached Apotheosis; **Zenith, Eternity, Infinitude, Paragon, Apex, Ultima, Pinnacle, Summit, Horizon, Eschaton, Firmament and Aetheric Loom remained at zero in all three runs**. This is a measured 24-hour non-reachability result for the inherited deep ladder, not a claim that those gates are impossible.

Every arm reported `imprint ledger exact (threshold/reward/geometric sum): true`, `tether value per level falls: true`, and the other stagnation probes as `true`; no `NaN`, `Infinity`, or `undefined` appeared. The matched Vault ablation is load-bearing: it delays the first two Unbindings by eight minutes and lowers the final lifetime total, while the no-Overdrive ablation preserves the Vault's 18-event ledger and deep-ladder timing.

### Tether ablation caveat

A supplementary six-hour greedy-policy A/B completed with exit 0. Tethers enabled reached **87/87 levels** and displayed lifetime `3.704e4089`; `SIM_TETHER=0` reached **0/87** and displayed lifetime `2.971e4090`. Unbinding #1/#2 stayed at **2 h 51 m / 4 h 28 m** in both arms. The paired `SIM_TETHER_POLICY=1` runs produced the same displayed enabled/disabled values, so the deliberate policy did not change this build's outcome. This is **not** presented as a Tether lifetime advantage or as a passing day-scale A/B: it is consistent with the historical greedy-policy/Decimal lifetime-accounting caveat. Exact engine tests separately verify feed-forward output multiplication, marginal cross-tier value, atomic prices, and falling value per price; further balance tuning is an open item rather than a hidden claim.

### Open items

- Zenith-through-Loom remains beyond the 24-hour window in every arm; retest at the next deep-ladder balance boundary rather than hiding the shortfall.
- Tether lifetime superiority is not established by the supplementary greedy A/B; retain the exact price/output contracts and revisit policy/accounting before tuning constants.
- The Vault is intentionally manual and reset-gated; there is no new relay or automated conversion. The simulator's conversion policy is a player-policy choice, not an engine bypass.
- The inherited simulator DOM rebuild and deep-route preparation items remain separate; this expansion does not claim to close them.

---

## Expansion 34 — Aetheric Overdrive + Tide basin root-fix (24h gate PASSED)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion34.test.js`).**

### Design thesis (4 lines)

1. **Fantasy:** Aether spent on a tier heats it; a hot tier burns up to ×5 brighter, cools every second, and goes cold on any reset.
2. **Loop delta:** Purchases become a routing/timing lever — concentrate Aether on one tier to keep it hot, or spread and let tiers cool. Heat is banked inside the existing buy paths; no new currency.
3. **Bottleneck addressed:** the Expansion 33 OPEN gate. Tide basins stored absolute Flux charge that shallow resets stranded at a new scale, forcing a reset-hold workaround that stalled Unbinding #2 and the whole deep ladder over 24h.
4. **Risk/reward:** heat upkeep is paid in ever-pricier units/upgrades/conduits against a bounded ×5, so value per price falls monotonically; basin fill now survives shallow resets and is wiped only at Unbinding+ — the two run-scoped gauges have opposite, legible reset rules.

### (a) Files read and ARCHITECTURE/FIELD_REPORT delta

Read: repo tree + `package.json`, `ARCHITECTURE.md` (full), `FIELD_REPORT.md` (head/tail + Expansion 33 section), `js/config.js` (index + Tides/SAVE block), `js/engine.js` (production, Tides, unlock registry, createState/resetRun, purchases, automation reset gate, tick), `js/state.js` (version history, migrations, serialize, sanitize), `js/format.js`, `js/ui.js` (HEADER_FIELDS, EXPANSIONS, `_gens`, `_tides`, Records, `_bind`), `js/main.js` (action map grep), `index.html`, `css/style.css`, `tools/simulate.mjs` (policy, prints, probes), `test/expansion33.test.js`, `test/ui.test.js` (progression-strip test), `README.md` (interface/loop sections). `AUDIT.md` was size-counted only; this file remains the single canonical ledger, so no AUDIT split.

`ARCHITECTURE.md` updated: SAVE_VERSION 34, Tides paragraph rewritten for fraction storage/survival, new Overdrive paragraph, v33→v34 migration note, verification-loop controls (`SIM_OVERDRIVE=0`, `--fast`). `README.md` gained Overdrive bullets (Produce list + number-growth loop).

### (b) Loop and integration

- `SAVE_VERSION` **34**. New state: `heat` (per-tier points, cap 100) and `tideFill` (per-tier fraction 0..1) replacing persisted `tideCharge`. `migrateV33` adds cold heat; on load a v33 `tideCharge` is divided by the tier's current capacity so accumulated basin fraction carries over exactly. No relay changes (still 33 relays, Loom final).
- Overdrive unlocks at the first Transcendence (`UNLOCK_RULES.overdrive`, persisted flag). `buyGen`/`buyUpg`/`buyConduit` bank heat (1/10/25 points) through one `addHeat` helper; `tick` cools all tiers linearly (0.5/s); `resetRun` wipes heat on **every** reset.
- `overdriveMult = 1 + HEAT_POWER × sqrt(heat)` (max ×5) multiplies the tier in `genAetherOutput` and `genMarginalAether`, so the generator relay, conduit/upgrade value ranking, UI and simulator all price a hot tier identically. Heat never enters any price, so it cannot bootstrap its own cost curve.
- Tide root-fix: fill is a scale-free fraction incremented by `dt / TIDE_FILL_SECONDS` (120 s) while the tier runs Flux; `tideChargeOf` derives Flux as fraction × live capacity, preserving the level-0-basin-pays-Flux rule. `resetRun(state, wipeBasins)` wipes fill only from Unbinding down (16 deep resets pass `true`); `tideHoldsReset`, `TIDE_HOLD_RESETS` and `TIDE_HOLD_SECONDS` are excised, and no reset in automation or the simulator is ever held for a basin again.

### (c) Rot, orphans, redundancies, bottlenecks alleviated

- **Basin-vs-reset-tempo neutral bottleneck (root-fixed, Exp33 OPEN item 1):** absolute charge + reset-hold replaced by fraction storage + survival. No softcap added anywhere; the throttle left with the workaround it was masking.
- **Excised:** `tideHoldsReset` export and its automation/simulator call sites, `TIDE_HOLD_SECONDS`, and `safeDecArr` in `state.js` (its only consumer was the removed absolute charge; `safeFracArr` replaces it for the fraction field).
- **Fixed latent miscount:** `tideReadyCount` previously counted empty tiers (0 charge ≥ 0 capacity); it now counts only live, full basins.
- **Simulator `--fast`** added (Exp33 open item 5): 15-minute smoke run, default horizon unchanged.
- Post-wiring scan: no stale `tideHoldsReset`/`TIDE_HOLD` references outside the removal assertion in `expansion33.test.js`; every new export (`tideFillOf`, `heatOf`, `overdriveMult`, `overdriveUnlocked`, `overdriveBestMult`, `heatTotal`) and DOM id (`res-overdrive`, `overdrive`, `overdriveSub`) has a production consumer; CSS `--overdrive` + row/tile selectors are all exercised.

### (d) Bugs squashed and balance curves tuned

1. **Stale ARCHITECTURE copy:** Tides paragraph still said 25% / 30 s / 120 s and described the removed hold; rewritten to shipped 10% / 12 s / `TIDE_FILL_SECONDS`.
2. **Progression-strip order:** the Overdrive chip sits between Resonance and Convergence (Transcendence precedes Convergence on the ladder); `test/ui.test.js` expectation updated from `Next · Convergence` to `Next · Aetheric Overdrive`.
3. **SAVE_VERSION pins** in expansion31/32 tests moved 33 → 34; expansion33 tamper/hold tests rewritten for fraction storage and shallow-survival/deep-wipe semantics.
4. **Balance retained as designed:** HEAT_POWER 0.4 (×5 cap), decay 0.5/s, gains 1/10/25. The 2h matched trajectory (lifetime `3.147e798` vs `1.183e798` pre-change baseline) and 24h control below confirm heat is measurable without moving any reset milestone.

### (e) New mechanics and gating

- **Aetheric Overdrive (new):** per-tier heat from Aether purchases, √-curve Aether multiplier ≤×5, linear cooling, wiped by every reset. Gated at first Transcendence via persisted `unlocks.overdrive`; inert (×1, no banking, sanitized to zero) before it is earned. No new currency/shop/relay/reset rung.
- **Tide fill survival (reworked):** gated unchanged at first Unbinding; fill persists across Ascension/Singularity/Transcendence/Convergence, wiped at Unbinding and deeper. Dams, prices and the Tidal Relay are otherwise unchanged.

### (f) Visual craft, progressive disclosure, navigation

Header gains an Overdrive tile (hidden until Transcendence) showing hottest multiplier and banked heat. Generator rows show a heat sub-line (`overdrive ×… · heat n/100`) only when earned and hot, with a `--overdrive` (#ff5d73) left accent via the existing `row()` parts path; the Generators hint explains the feed-or-cool choice once unlocked. The progression strip teases Overdrive as the next era after Resonance. Records gains an Overdrive row. Tides panel copy now states the survival rule instead of the removed hold. No full-DOM rebuilds added: heat rides the existing 400 ms diffed render, and the tick cost is one 30-entry linear pass.

### (g) Exact test and simulation outcomes

- `npm test`: **683/683 passed** (672 baseline + 11 new in `test/expansion34.test.js`) in ~8.4 s. New tests cover v33→v34 migration (charge→fraction), Transcendence unlock persistence, heat banking/caps/inert-before-unlock/no-price-effect, the ×5 √ curve, output+marginal inclusion, tick decay, reset wipes, cross-run basin completion and dam, tamper sanitization for heat and fill, falling value-per-price, and the codename guard.
- `npm run simulate -- --fast` (900 s): exit 0, ~0.9 s wall.
- 6h (`SIM_SECONDS=21600`): first heat 27m40s; Unbinding #1 2h59m; **first tide dam 3h01m**; **Unbinding #2 4h36m** (Exp33 no-Tide control: 4h37m — deep ladder restored); 1,179 tide levels by 6h.
- **Default 24h (real bot, exit 0, wall 6m16s):** first heat 27m40s, peak heat 100/100; Unbinding ×5, Realization ×2, Confluence ×1, Apotheosis ×1 (all deep milestones by 16h17m); **2,078 tide levels across 30/30 tiers**, Tidal Relay installed; Prisms 431, Breaches 102, Tethers 87/87; lifetime `3.817e7784`; unlocks 28/52; `overdrive value per price falls: true`; no `NaN`/`Infinity` in output. **Newest layer genuinely exercised and all intermediate reset layers reached — the Exp33 horizon gate now passes.**
- **Matched control `SIM_OVERDRIVE=0` 24h (exit 0, wall 6m21s):** identical reset milestones and times (Apotheosis at 16h17m), identical tides/prisms/breaches/tethers; lifetime `1.074e7783` vs `3.817e7784` (~35× attributable to heat alone). This also proves the Tide fraction fix independently restores the deep ladder: with heat fully disabled the run still reaches Apotheosis, where the Exp33 build stalled at Unbinding ×1.
- **Deferred horizon item (unchanged, inherited):** Zenith and deeper (Eternity…Loom) remain beyond 24h in both arms — identical zero in the matched control, so this is pre-existing pacing, not a regression from this expansion. Shortfall is the established exponential requirement ladder (`1e24 × 1e48^k` Luminaries for Zenith #1 against a 24h lifetime Luminary total of `1.78e23`); pulling Zenith inside 24h would break Reset Friction (threshold-derived gains, `1/10` exponent). Sunset: re-test at the next 5-expansion structural boundary (35), where inherited exponent throttles are scheduled for retirement; the extended-horizon diagnostic for Zenith+ remains the controlled engine tests for those layers.
- Simulator wall-clock note: full 24h runs take ~6.3 min (up from ~3.9 min in Exp33's report) on this sandbox; `--fast` covers inner-loop checks.


## Expansion 33 — Aetheric Tides (OPEN: 24h deep-ladder gate not met)

**Internal codename only; never rendered in the game UI (guarded by `test/expansion33.test.js`).**

### Design thesis (4 lines)

1. **Fantasy:** each generator tier has a basin that quietly impounds a slice of its own live Flux until it is dammed into a permanent channel.
2. **Loop delta:** Flux gains a third permanent destination beside Amplifiers/Condense and Capacitors. A basin fills from run time (25% of that tier's raw Flux; the charge is wiped by resets); damming a full basin spends Aether, Resonance and basin-covered Flux for a permanent `×(1 + 0.25L)` to that tier's Aether and Flux.
3. **Bottleneck addressed:** a run-scoped timing lever (holding a reset versus banking it), and the Seed Vault that was unreachable in Permanent navigation.
4. **Risk/reward:** basins are wiped by any reset that precedes the dam, and the deeper dam prices (`1e4^L` Flux, `1e5^L` Aether, `1e3^L` Resonance) outrun the linear effect forever.

### (a) Files read and ARCHITECTURE/FIELD_REPORT delta

Read: `ARCHITECTURE.md`, `FIELD_REPORT.md` (head/tail and Expansion 31/32 sections), `package.json`, `js/config.js`, `js/engine.js`, `js/state.js`, `js/decimal.js` (`isFinite` path), `js/format.js`, `js/ui.js`, `js/main.js`, `index.html`, `css/style.css`, `tools/serve.mjs`, `tools/simulate.mjs`, `test/boot.test.js`, `test/expansion31.test.js`, `test/expansion32.test.js`, `test/expansion3.test.js`, `test/ui.test.js` (grep). `AUDIT.md` and `README.md` were size-counted only.

`ARCHITECTURE.md` was updated: save v33, 33 relays, the Tides paragraph (capacity, Flux-bank rule, hold rule), the v32→v33 migration, and the Section/badge registry note. The canonical ledger is this file; no `AUDIT.md` split.

### (b) Loop and integration

- `SAVE_VERSION` **33**. `tides` (levels) and `tideCharge` (Decimal per tier) are persisted; `migrateV32` remaps the frozen v32 relay layout by identity, inserts the **Tidal Relay** after the Seeding Relay, and keeps Loom final and Realization the final legacy slot.
- `UNLOCK_RULES.tides` opens at the first Unbinding and persists through resets (`unlocks.tides`).
- `tick` fills basins from `genFluxOutput × 0.25 × dt`, clamped to capacity. `fluxPS` subtracts both Prism and Tide diversion; the combined worst case is 45% of one stream, so it stays non-negative (tested).
- `buyTide` charges Aether and Resonance plus `tideBankFlux` (Flux price minus the basin's charge), then empties the basin and increments the level.
- `runAutomation` dams one full, reserve-affordable basin per pass (Tidal Relay). `resetRun` empties all basins and keeps installed levels.
- UI: locked panel, per-tier basin rows with a fill percentage and Dam button (`buy-tide`), a header tile (`res-tides`), a `--tide: #78d4ff` signature, and a `.row[data-layer="tide"]` accent.

### (c) Rot and bottlenecks alleviated

- **Stranded Seed Vault (fixed):** `PERMANENT_ORDER` and `_permanentSections()` now include `seeds` and `tides` in progression order; `_sectionBadge` gained `seeds` and `tides`.
- **Cross-tier exponent drag (not touched):** no new exponent throttle was introduced. Tide prices are geometric and the effect is linear, so value per price falls monotonically.
- **Reset-tempo blind spot (found, partly fixed):** the simulator's manual policy fires every shallow reset the instant it is available (Transcend about every 10 s early in the run). This bypasses the engine's existing `RELAY_MIN_RUN_SECONDS` floor. It is the root of the basin conflict below. Not yet fixed in the manual policy (see open items).
- **Observability:** the simulator now prints a `tides` line and a `tide gate` line (basin fill %, and the Aether, banked-Flux and Resonance dam costs against the bank), so the first false dam gate is visible in one line.
- **Numerical hygiene:** `safeDecArr` sanitizes basin charge (NaN, negative and oversize values are quarantined, and the charge is clamped to capacity); `tideCapacity` returns 0 for empty or Flux-less tiers and the dam checks guard that.

### (d) Bugs found and root curves

1. **Instant-fill bug:** capacity scaled with base Flux while charge accrued from live output, so all 1,191 levels were bought at 3 h 00 m. Fixed: capacity is `TIDE_CHARGE_SECONDS × live tier output`, a fixed scale-free clock.
2. **Bank double-count:** the dam required banked Flux equal to its full price even though the basin had already impounded it. Fixed: the basin pays the first `charge` of the Flux price and the bank pays only the excess, so level 0 is basin-paid and deeper levels remain geometric.
3. **Fill clock vs reset tempo:** at 120 s, 30 tiers' basins were always wiped by the manual shallow-reset loop, and the trace showed exactly one tick of charge per sample. Fill time was reduced (current `TIDE_FLUX_FRACTION 0.1`, `TIDE_CHARGE_SECONDS 12`, a 120 s fill). The divert rate change (0.25→0.10) did not move the deep-ladder result, which is evidence the Flux tax is not the cause.
4. **Unit-label error in the simulator:** `fmt` is the time formatter in `simulate.mjs`; currency lines use `fmtNum` from `js/format.js`.
5. **Expansion 31/32 tests pinned `SAVE_VERSION` 32:** moved to 33. `expansion3` relay-fixture indices are now keyed by relay id.
6. **Copy error:** the Tides copy said a dam "accelerates the next fill"; with a fixed clock it does not. Corrected to "a permanent lift to that tier's output".

### (e) New mechanics and gating

- **Basin (timed Flux impoundment)** per tier, 25%→10% divert of that tier's raw output, 12 s capacity (120 s fill), wiped by every reset.
- **Dam** (permanent `×(1 + 0.25L)` to that tier's Aether and Flux). Prices: Aether `1e8 × 1e5^L × 1.5^tier`; Resonance `10 × 1e3^L × 1.5^tier`; Flux `capacity × 1e4^L` (the basin pays the first `charge`).
- **Tidal Relay** (Resonance group, after Seeding): dams one full, reserve-affordable basin per pass (`TIDE_RELAY_*_RESERVE`).
- **Tide hold (bounded):** a payable dam holds shallow automatic resets (`converge`, `transcend`, `singularity`, `ascend`) only for the first `TIDE_HOLD_SECONDS = 150` of run age, and only while the dam is affordable from the bank. Deeper resets are never held. The no-Tides control disables the hold and the relay together (`tides: TIDE` option).

### (f) Visual craft, disclosure and navigation

Progressive disclosure: the Tides tile is hidden until the first Unbinding (persisted). The Permanent panel shows a locked teaser until then and only the first few unbasined tiers afterwards. Navigation: Seeds and Tides are in `PERMANENT_ORDER` and both show an affordability badge. Codename: guarded by a test that scans `index.html` and `ui.js` for `Expansion 33`.

### (g) Tests and simulation outcomes

- `npm test`: **672 passed, 0 failed** (662 prior plus 10 new in `test/expansion33.test.js`), about 6.8 s. The new tests cover the v32→v33 migration, the Unbinding unlock persisting through resets, capacity/fill clock, basin clamp and dam, level-0 bank-free dam, deeper banked-Flux requirement, the non-negative Flux bound, the bounded hold, tampered-charge sanitization, and the codename guard.
- Default 24h, current config (`0.10 / 12 s`), real bot policy, exit 0, runtime 2 m 40 s:
  - Unbinding #1 at 3 h 00 m; **first Tidal dam at 3 h 02 m**; **866 tide levels across 26/30 tiers**; Tidal Relay installed (relays `111111111111111100000000000000000`).
  - Transcend 153, Convergence 43, Unbinding **1**, Realization **0**, Confluence **0**, Apotheosis **0**; Prisms **0**; lifetime Aether `1.673e4008`; unlock flags 20/51.
  - Deepest-tier gate at the report point: tier 29 basin 91.67% full, but its next dam needs **1.97e408 banked Flux** against a bank of 5.07e404 (the `1e4^L` Flux price dwarfs the basin), so deep dams are bank-limited and the bot does not save Flux for them.
- Matched control `SIM_TIDE=0`, exit 0, runtime 3 m 51 s: **identical to the Expansion 32 baseline**: Unbinding #5 at 16 h 18 m, Realization #2, Confluence #1, Apotheosis #1, Prisms **431** levels across 29/29 links, Breaches 102, Tethers 87/87, lifetime `1.289e7784`, unlock flags 27/51. This confirms the control is clean.
- Diagnostic (temporary switch, removed): with the reset hold disabled, the deep ladder **returns to the control baseline** (Unbinding #5, Realization #1, lifetime `1.289e7784`), but tides stay at **0 levels**, because basins never fill while the bot resets about every 10 s.

**Shortfall math and gate verdict.** The 24h gate requires reaching and triggering the newest tier and all intermediate reset layers. Newest tier (Tides): **met** (unlocked at 3 h 00 m, dammed at 3 h 02 m, relay installed). Intermediate layers: Unbinding 1× met; Unbinding #2 expected at 4 h 37 m (control) but **not reached**; Realization, Confluence and Apotheosis **not reached** (control: 13–16 h). First false gate: the reset hold suppresses shallow-reset tempo, so Unbinding #2 does not fire. The hold is required for a 120 s basin to fill under this reset tempo. That is a genuine conflict between the run-scoped basin and the existing reset cadence, not a bug in one formula.

**Invariant checks:** `fluxPS` non-negative with heavy Tides (tested). No NaN/Infinity in basin charge after tampering (tested). `safeDecArr` clamps to capacity (tested). Save round-trip for v32 payloads (tested).

**Status: OPEN.** The Tides layer is implemented, tested, and exercised end-to-end at 24 h, but the default 24 h run regresses the deep ladder. I am not claiming the gate passed.

### Open items and inherited debt

1. **Basin vs reset-tempo conflict (blocker for the 24 h gate):** the candidate root fix is to store a basin scale at fill time so basin charge survives shallow resets (wiped only at Unbinding and deeper). That requires persisting a capacity field and a migration, and is the next slice.
2. **Manual reset policy bypasses `RELAY_MIN_RUN_SECONDS`** (simulator blind spot). Fixing it changes the matched baseline for every earlier expansion, so it is deferred as a deliberate re-baseline rather than a silent change.
3. Seeds are planted only by the Seeding Relay in the simulator; there is no manual Seed purchase in the bot policy.
4. Carried from Expansion 32: Zenith-through-Loom is still beyond 24 h; Prism eligibility is run-scoped; the simulator's route-preparation policy is still documented only.
5. `--fast` was not added (the `SIM_SECONDS` smoke check was used instead).

---

## Expansion 32 — Aetheric Seeds

**Internal codename only; never rendered in the game UI.**

### Design thesis (4 lines)

1. **Fantasy:** deep resets strip the generator ladder to bare metal; Seeds are a permanent vault of "first units" that sprout at the start of every run, preserving ladder shape but not run Aether.
2. **Loop delta:** plant starting units on chosen tiers with Aether + Resonance now; collect them after the next reset, feeding count milestones (first at 8 units), Tethers, Capacitance, Harmonics, Prisms, and Tether/Prism eligibility. Player chooses which tiers and when to plant.
3. **Bottleneck addressed:** the post-Realization Axiom rebuild (~9h39m) and eligibility-bound cross-tier breadth both stem from losing all 30 tiers at every reset; Seeds relieve neutral rebuild friction without touching reset thresholds or gain exponents.
4. **Risk/reward:** geometric dual price anchored to each tier's live `genUnitCost` (×1e6 Aether / ×1e4 Resonance per level), linear unit payoff against `1.15^count` self-throttle; mid-run purchases compete with current-run growth and pay only on the next reset.

### (a) Files read and architecture status

Read and integrated: `js/config.js`, `js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`, `css/style.css`, `tools/simulate.mjs`, `test/expansion31.test.js`, `test/expansion32.test.js`, `test/expansion3.test.js`, `test/engine.test.js`, `test/ui.test.js`, `test/boot.test.js`, `README.md`, `ARCHITECTURE.md`, `FIELD_REPORT.md`, `AUDIT.md`. The existing Decimal, formatting, reset, relay, and DOM-patch patterns were reused. `ARCHITECTURE.md` now records save v32, the Seed vault formula, the v31→v32 relay remap, and the Seeding Relay insertion; `FIELD_REPORT.md` is the single canonical ledger for this expansion (no `AUDIT.md` split).

### (b) Integration and persistence

- `SAVE_VERSION` is **32**. `createState` adds `seeds` with length `GEN_COUNT` (zero by default).
- `migrateV31` adds the empty `seeds` array and remaps the frozen v31 relay layout by identity into the 32-relay current layout, inserting the **Seeding Relay** after the Lattice Relay so **Loom stays final** and **Realization stays the final legacy slot**; the new slot starts off.
- Deserialization sanitizes: a payload without the first Convergence and no `unlocks.seeds` flag has its seed levels and Seeding Relay ownership cleared.
- The engine exposes `seedLevel`, `seedCost`, `seedTotal`, `seedTiers`, `seedsUnlocked`, `canSeed`, `buySeed`, and `seedReserveCost` for automation. `resetRun` sprouts `state.gens[i] = seedLevel(state, i)` for every unlocked tier before the first tick of the new run.
- The Seeding Relay (Resonance group, immediately after Lattice) plants one affordable level per pass, out of `SEED_RELAY_AETHER_RESERVE` × Aether price and `SEED_RELAY_RESONANCE_RESERVE` × Resonance price, so the current run is never starved for a future benefit.
- The UI adds a **Seeds** header tile (`planted`, `tiers`), a Permanent sub-tab, a Records row, a `--seed: #9fe07a` color signature, and delegated `buy-seed` actions. The locked panel shows the Convergence requirement and teases the mechanic.
- No historical relay flags or reset rungs were moved; the relay remap is by identity.

### (c) Bugs squashed and root curves

- **Stale UI throttle hint:** `js/ui.js:1576` (formerly 1492) claimed Tether Aether price uses `4^weaves` and Resonance `2^weaves`; the hint is corrected — those throttles were removed in Expansion 30.
- **Forensic audit:** 525 unique exports across core JS/tools/tests, **0 true orphans** (earlier 20 single-occurrence list were false positives from test usage); CSS class scan **0 stranded classes**.
- **Deserialize order fix (inherited):** the v31→v32 migration and `deserialize` now read the Convergence counter before evaluating `seedsEarned`, so a save with `conv=3` correctly preserves seed levels and the Seeding Relay instead of dropping them.
- **Numerical hygiene:** all new formulas use the shared `Decimal`, `cachedPow`, and `safeArr` paths; `SEED_MAX_LEVELS=1e6` tamper clamp; dual-price atomics in `buySeed` via `charge`; value-per-price stagnation confirmed in test.

### (d) New mechanics, tiers and gating

| Constant | Value | Role |
| --- | ---: | --- |
| `SEEDS_UNLOCK_CONVERGENCE` | `1` | First Convergence reveals the Seed Vault |
| `SEED_AETHER_BASE` / `_MULT` | `1e3` / `1e6` | Aether price origin and geometric growth per level |
| `SEED_RESONANCE_BASE` / `_MULT` | `10` / `1e4` | Resonance price origin and geometric growth per level |
| `SEED_TIER_RESONANCE_MULT` | `1.5` | Mild tier-index price growth on Resonance |
| `SEED_MAX_LEVELS` | `1e6` | Defensive save/tamper clamp |
| `SEED_RELAY_AETHER_RESERVE` / `_RESONANCE_RESERVE` | `100` / `20` | Automation reserve multiples |
| `SEED_RELAY_LEVELS` | `1` | Seeding Relay levels per pass |

For tier `i` at current level `L`, the next price is:

```text
aether     = genUnitCost(i) × 1e3 × (1e6)^L
resonance  = 10 × (1e4)^L × (1.5)^i
```

While the effect is `L` starting units on every reset (earning the same `1.15^count` milestones as any other units):

```text
value per aether ∝ (milestoneMult(L+1) − milestoneMult(L)) / (1e6)^L  → 0
value per resonance ∝ same / (1e4)^L                      → 0
```

The Seeding Relay buys the cheapest affordable level out of 100×/20× reserve; manual purchase competes with current-run growth.

**Gating:** first Convergence (or `unlocks.seeds` evidence) → Seed Vault disclosed → Seeding Relay purchasable → plant on chosen tiers → sprout on next reset (and every reset thereafter, including Firmament/Loom).

### (e) Visual craft, progressive disclosure and navigation

- New **Seeds** chip in the resource rail (`planted`, `tiers`), header tile, Permanent sub-tab, Records row, and delegated `buy-seed` actions.
- Locked panel explains the Convergence requirement and the mechanic; unlocked panel shows per-tier level, cost breakdown (Aether anchored to live unit cost, Resonance with tier factor), and milestone preview at the current seed count.
- New `--seed: #9fe07a` signature follows the existing resource/row CSS conventions (row border-left, count color, header tile value/rate colors). The expansion number is not rendered in the game UI.

### (f) Exact test and simulation outcomes

| Check | Result |
| --- | --- |
| `npm test` | **662 passed, 0 failed, 0 skipped** in about 7.4 s |
| Expansion 32 engine tests | 10 tests covering formulas, atomicity, migration, sanitization, stagnation, and value-per-price |
| UI/boot integration | new panel, header/records registries, relay panel insertion, and save fields covered |
| `git diff --check` | clean |

**Default 24-hour run (real engine, exit 0 in about 4 m 44 s):**

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `1.289e7784` (≈10⁸⁸× baseline) |
| Convergences / median gap | `873` / `2 m` |
| Confluence #1 / Apotheosis #1 | `16 h 18 m` / `16 h 19 m` |
| Generator tiers used (peak) | `30/30` peak counts 138,117,83,66,59… |
| Generator tiers at end | `30/30` non-zero (seeded sprout on final reset) |
| Tethers | **87/87 levels across 29/29 links** (baseline: 12/87 across 4/29) |
| Capacitors | `3060` levels across 30 tiers (baseline: 2761) |
| Convection | `1050` total, strongest `×494.93` (baseline: `×475.86`) |
| Prisms | `431` levels across 29/29 links, active route 3 |
| Harmonics | order `21420`, mult `×276319` (baseline: `2761` / `×35618`) |
| Unlock flags | `26/50` (new: **seeds**) |
| Stagnation / numerical hygiene | `milestone curve keeps marginal value falling: true`, `lattice value per weave falls: true`, `cadence value per level falls: true`, `anchor value per level falls: true`, `tether value per level falls: true`, `breach value per level falls: true`, `capacitor value per level falls: true`, `harmonic value per level falls: true`, `convection value per level falls: true`, `prism value per level falls: true`; no `NaN`, `Infinity`, or `undefined` |

The final snapshot is post-reset (last Convergence at 23 h 58 m); generators show seeded units (54, 54, 54, 53…). The **Tether breadth** reached full 29/29 links (baseline stalled at 4/29) because seeds sprout milestones on every reset, feeding predecessor eligibility immediately. **Lifetime Aether** increased by ~10⁸⁸× because the generator ladder rebuilds from breadth instead of from zero after every Axiom/Unbinding/Confluence reset.

**Matched control (no seeds):** not run as a separate flag — the baseline `/tmp/base24.txt` (Expansion 31) is the control. The delta is structural: every deep reset now retains ladder breadth, so Tethers, Capacitors, Harmonics, and Prisms compound continuously instead of stalling at eligibility gates.

**Extended-horizon proof:** the Simulator relay log shows the **Seeding Relay (index 9) owned** and active (`relays …1111111111111110…` → bit 9 = 1). Seeds were planted and sprouted on every reset after the first Convergence.

### Open items (unchanged from Expansion 31)

- **Zenith-through-Loom remains beyond the 24-hour window** (Firmaments and Loomshards `0`).
- **Prism routes remain run-scoped in eligibility** — installed levels survive resets, but production pauses while an adjacent tier is absent.
- **Simulator route-preparation policy** for Prisms remains an open balance-policy item (not a mechanic failure).

## Expansion 31 — Aetheric Prisms

Aetheric Prisms are a permanent cross-tier routing layer revealed by the first
Realization (or equivalent Nova evidence). Each adjacent link has its own
permanent level, while one persisted `prismRoute` selects the only producing
route. This expansion adds state, migration, UI, tests and simulator coverage;
it deliberately adds **no new reset rung, permanent shop, or relay**.

### (a) Files read and architecture status

Read and integrated: `js/config.js`, `js/engine.js`, `js/state.js`,
`js/ui.js`, `js/main.js`, `index.html`, `css/style.css`,
`tools/simulate.mjs`, `test/expansion30.test.js`,
`test/expansion29.test.js`, `test/engine.test.js`, `test/ui.test.js`,
`test/boot.test.js`, `README.md`, `ARCHITECTURE.md`, `FIELD_REPORT.md`, and
`AUDIT.md`. The existing Decimal, formatting, reset, relay and DOM-patch
patterns were reused. `ARCHITECTURE.md` now records save v31 and the routing
formula; the README and this report record the current measurements separately
from the Expansion 30 baseline.

### (b) Integration and persistence

- `SAVE_VERSION` is **31**. `createState` adds `prisms` with length
  `GEN_COUNT` (index zero inert) and `prismRoute: 1`.
- `migrateV30` adds empty Prism fields without changing the relay layout.
  Serialization includes both fields; deserialization clamps levels to
  `PRISM_MAX_LEVELS`, clamps the route to a real link, zeroes index zero, and
  removes fabricated levels when there is no Realization/Nova/disclosure
  evidence.
- The engine exposes route/level/cost/purchase/conversion helpers and folds
  the active route into `aetherPS` and `fluxPS`. Purchases check both balances
  before charging either one and select the purchased route.
- The UI adds a Permanent section, navigation badge, header tile, Records row,
  delegated Route/Charge actions, and a `--prism` color signature. Installed or
  selected routes remain visible after a reset and are marked **DORMANT**;
  only never-installed ineligible links collapse into the teaser.
- No historical relay flags or reset rungs were moved. No orphan deletion was
  inferred from the earlier heuristic sweeps.

### (c) Bugs squashed and root curves

- **Atomicity:** a short Nova bank cannot charge Aether, and a short Aether
  bank cannot charge Novae. The purchase is level/route atomic after both
  checks.
- **Deep-stack pricing:** Prism prices use the target's fixed ladder origin,
  not its current Upgrade/Conduit/unit surcharge. A deep stack therefore does
  not import an unrelated exponential price throttle into the Nova route.
- **Zero and dormant routes:** an uncharged selected route and a route whose
  tiers were wiped produce zero; the UI no longer displays phantom flow. A
  real tick test compares routed and unrouted states, and a UI test covers a
  dormant installed route after an emptied ladder.
- **Simulation timing:** flow is sampled immediately before each real tick.
  Sampling after automation could incorrectly report zero after a reset. The
  simulator's route policy uses real `buyGen`, `routePrism`, and `buyPrism`
  calls and may prepare missing adjacent units only when the complete route is
  affordable; it does not bypass engine prices or reset rules.

### (d) New mechanics, tiers and gating

| Constant | Value | Role |
| --- | ---: | --- |
| `PRISM_FLUX_FRACTION` | `0.2` | Raw source Flux diverted by the active route |
| `PRISM_POWER` | `0.25` | Linear exchange-rate increase per level |
| `PRISM_AETHER_BASE` / `_MULT` | `1e3` / `1e6` | Aether price origin and geometric growth |
| `PRISM_NOVA_BASE` / `_MULT` | `1` / `10` | Nova price origin and geometric growth |
| `PRISM_NOVA_TIER_MULT` | `2` | Additional price growth per link |
| `PRISM_FALLBACK_RATE` | `1` | Exchange rate for a Flux-less target |
| `PRISM_MAX_LEVELS` | `1e6` | Defensive save/tamper clamp |

For link `i` at current level `L`, the next price is:

```text
aether = target.baseCost × GEN_COST_MULT^GEN_MILESTONE_FIRST
         × 1e3 × (1e6)^L
novae  = 10^L × 2^(i−1)
```

While route `i` is active, eligible, and above level zero:

```text
diverted = 0.2 × genFluxOutput(source)
rate     = (target.flux > 0 ? target.aether / target.flux : 1)
           × (1 + 0.25 × L)
rawAether = diverted × rate
```

`aetherPS` adds `rawAether` before `globalMult`; `fluxPS` subtracts `diverted`
before its existing modifiers. Only one route produces. Both adjacent tiers
must be running, and the source must have a Flux stream. Levels and the active
route persist through resets, but the route can be dormant until rebuilding.

### (e) Visual craft, progressive disclosure and navigation

- New **Prisms** chip, header tile (`+Aether/s`, links/levels), Permanent
  sub-tab, Records row, and delegated `route-prism` / `buy-prism` actions.
- The panel distinguishes producing, charged-but-inactive, uncharged, and
  dormant routes. Dormant installed levels remain visible with their rebuild
  requirement instead of disappearing behind an early teaser.
- New `--prism: #f2c14e` signature follows the existing resource/row CSS
  conventions. The expansion number is not rendered in the game UI.

### (f) Exact test and simulation outcomes

| Check | Result |
| --- | --- |
| `npm test` | **653 passed, 0 failed, 0 skipped** in about 6.3 s |
| Prism engine tests | 11 tests covering formulas, atomicity, routing, ticks, migration, sanitization and stagnation |
| UI/boot integration | new panel, header/records registries, dormant display and save fields covered |
| `git diff --check` | clean |

Default 24-hour run (real engine, exit 0 in about **64 s**):

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `2.009e7696` |
| Convergences / median gap | `860` / `2 m` |
| Generator tiers used | `30/30` |
| Unlock flags | `25/49` |
| First Prism charge / positive flow | `6 h 58 m` / `6 h 58 m` |
| Installed Prisms | **452 levels across 29/29 links** |
| Positive-flow telemetry | 416 one-second ticks; peak raw `3.824e286` Aether/s |
| Realization #2 / Confluence #1 / Apotheosis #1 | `16 h 37 m` / `16 h 37 m` / `16 h 38 m` |
| Firmaments / Loomshards | `0` / `0` |
| Stagnation / numerical hygiene | `prism value per level falls: true`; no `NaN`, `Infinity` or `undefined` |

The final snapshot is post-reset and has zero active flow; the pre-tick flow
history is the production evidence. The run does not claim continuous Prism
production for all 24 hours.

Matched control (`SIM_PRISM=0`, exit 0 in about **63 s**): lifetime Aether
`1.004e7696`, 860 Convergences, the recorded Realization/Confluence/Apotheosis
milestones, zero Prism levels, and no positive Prism flow. Relay ownership,
Tether and Breach levels, and Convection's 1050-level total matched. The end
states were not identical: conduit totals were **131559 vs 131646**, and
Convection depth/strongest was **1356.7 / ×475.859766660147 vs
1358.8 / ×476.597290149524** (Prism arm vs control). The Prism arm's
approximately 2× lifetime-Aether result is therefore a measured outcome of
these two simulator policies, not a skipped rung or a numerical failure. The
complete-route preparation policy remains an open balance-policy item,
so this is not a mechanic-only causal estimate.

### Open items

- **Zenith-through-Loom remains beyond the 24-hour window** (Firmaments and
  Loomshards `0` in both arms), unchanged from the inherited deep-ladder pacing.
- **Tether breadth remains eligibility-bound**, as in Expansion 30; this
  expansion does not claim to solve that separate bot-policy issue.
- **Prism routes are intentionally run-scoped in eligibility.** Permanent
  levels survive resets, but production pauses while an adjacent tier is
  absent. The simulator records that dormancy honestly rather than treating
  installed levels as continuous output.
- **DOM rebuilds** remain the inherited 400 ms render/patch gap; no new orphan
  or DOM-rebuild cleanup is claimed here.

## Expansion 30 — Growing Breach (previous)

Growing Breach is a permanent, **self-funded cross-tier field**: setting two
Lattice Anchors reveals 29 conduits, and every charged level multiplies *all*
Aether production by `1 + 0.05 × levels × resonancePrice(levels)`, where
`resonancePrice(L) = 1e12 × 100^L`. The dual price is charged atomically —
Resonance as above, and Aether at `resonancePrice × 1e3 ×
lifetimeEssence^(1 − 0.9^L)`, so lifetime Essence becomes a stronger but
saturating throttle (exponent `0 → 0.1 → 0.19 → … → 1`) and the Aether price
ratio per level is never below the 100× Resonance ratio. Because the effect is
linear in level while both prices are geometric, value per price falls at
every level and every Essence total; levels are unbounded and there is no
softcap. Save version 30 adds the `breaches` array and the Breach Relay
(Essence group, immediately before Realization); the frozen v29 relay layout
is remapped by identity, so Loom stays final and the new slot starts off.

This expansion is also the scheduled resolution of the inherited debt flagged
in the Expansion 29 report below: **Anchor #2 and all Tethers were hard-gated
for a full day by exponent coupling**, and the v29 matched control reproduced
exactly that stalled state (Anchors `1/3`, Tethers `0/87`). The coupling is
fixed at the root, not softcapped (see (c)).

### (a) Files read and architecture status

Read before wiring: `package.json`, `ARCHITECTURE.md`, `README.md`, `AUDIT.md`,
`FIELD_REPORT.md`, `js/config.js`, `js/decimal.js`, `js/format.js`,
`js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`,
`css/style.css`, `tools/serve.mjs`, `tools/simulate.mjs`,
`test/relay-fixtures.js`, `test/expansion24.test.js`, `test/expansion25.test.js`,
`test/expansion29.test.js`, `test/ui.test.js`. `ARCHITECTURE.md` was present
and is updated at the end (save version 30, relay count 30 → 31, the Breach
section, and the v30 migration paragraph). The root fixes were applied before
the new layer's constants were tuned, and the 24-hour v29 control
(`/tmp/control-24h-v29.log`, copied before any edit) reproduced the stalled
Anchors/Tethers state the diagnosis below cites. `js/decimal.js` and
`js/format.js` were reused as-is; no helper or formatter was duplicated.

### (b) Rot, orphans, redundancies and duct tape removed

- **Exponent coupling removed at the root (no softcap added).** Anchor no
  longer multiplies the Lattice's `1e10^weaves` weave price by `1000^level`;
  Tether Resonance no longer inherits the target tier's deep-stack Aether
  unit cost (`12^count` plus surcharge) nor the `4^weaves` / `2^weaves`
  throttles. Each price now scales from the curve that actually bounds its
  benefit (ladder origin for Anchor, predecessor milestone steps for Tether
  Resonance). See (c) for the measured trajectory that forced this.
- `test/relay-fixtures.js` gained the frozen **v29** literal layout, so the
  v29 → v30 identity remap is pinned against a fixture that the live registry
  cannot rewrite.
- Tests that pinned the *old coupled formulas* were rewritten to pin the new
  contracts instead: Anchor pricing (`test/expansion24.test.js`), Tether
  pricing (`test/expansion25.test.js`), the Convection Relay's neighbour
  (`test/expansion29.test.js`, now Breach before Realization), and the
  round-trip relay pruning (`test/expansion3.test.js`, Breach pruned while
  unearned). The Anchor/Tether simulator probes were re-based onto the same
  contracts (level sweep instead of weave sweep, since neither price now
  reads weave depth), and a Breach stagnation probe joined them.
- Scripted orphan sweep after wiring: every `export function`/`const`/`class`
  in `js/*.js` cross-referenced against modules, tests, tools and HTML
  (**0 unused exports**), every CSS `#id`/`.class` against `js/ui.js` +
  `js/main.js` + `index.html` (**0 stranded selectors**), every literal
  `data-action` against the `main.js` map (**0 unhandled**), and every
  `getElementById`/header node id against `index.html` (**0 missing**).
- One real bug was caught by the new UI test and fixed in `js/ui.js`: the
  Breach panel referenced `Decimal.max` while only `D` was imported. The
  import now brings in `Decimal` from the existing `js/decimal.js` module —
  no new helper was created.
- `tools/serve.mjs` is untouched: `fileURLToPath` handling, `0.0.0.0`
  binding and localhost logging are preserved.

### (c) Bugs squashed and root curves

The inherited-debt diagnosis from the v29 control, priced-vs-bank:

| Time | Trap | Numbers |
| --- | --- | --- |
| 120 m | Anchor #2 Resonance half | price `3.095e29` vs bank `5.698e28` — short ×~5.4 |
| 150 m | Anchor #2 Resonance half | affordable by now (`3.169e30` vs `8.553e31`) |
| 120 m–24 h | Anchor Aether half | `weaveAether × 1000^anchors` stays ~`1e3500` ahead of a fresh run's income for the whole day; Anchors stall at `1/3` |
| 24 h control | Tethers | `0/87` — the Resonance half, priced from the target's Aether unit cost, sits ~`1e37` above any bank the economy ever holds |

Causal chain: the Lattice weave curve (`1e10^weaves`) leaked into Anchor's
price, and Anchor's `1000^anchors` leaked on top of that; separately, Tether
Resonance was priced in *Aether units* (`genUnitCost × 12^count`), importing
deep-stack surcharges from a currency (Resonance) whose banks are orders of
magnitude smaller. Both are instances of the same fault — a `base^count`
throttle from one layer pricing an adjacent tier.

Root fixes:

- **Anchor** is priced at the origin of the ladder it shifts: tier `k−1` at
  its first-milestone count, `baseCost(k−1) × GEN_COST_MULT^GEN_MILESTONE_FIRST
  × MULT^k` (`1000^k` Aether, `10^k` Resonance). Pricing from the tier's
  *current* unit cost was tried first and rejected by measurement: a
  4000-deep tier-0 stack prices its next unit near `12^4000`, which is the
  same wall in a different currency. The ladder origin is the curve that
  bounds the bounded milestone benefit, so it is the honest anchor.
- **Tether Resonance** is priced from the predecessor's milestone *steps* —
  the benefit driver — as `1e4 × (1e4)^steps × 2^(i−1) × 100^level`. The
  Aether half keeps the target unit price × predecessor `1.15^count` depth
  throttle, which is the curve that bounds a linear-in-steps benefit. The
  `4^weaves` / `2^weaves` multipliers are deleted from config and engine.
- **Breach's own throttle** is the pair above: a geometric Resonance ladder
  and a saturating lifetime-Essence exponent on the Aether half. The exponent
  rises toward 1 as levels accumulate, so the Aether ratio per level is
  always ≥ the 100× Resonance ratio — Essence can never make deeper levels
  cheaper, and there is no cap to hide behind.

### (d) New mechanics, tiers and gating

| Constant | Value | Role |
|---|---|---|\n| `BREACH_UNLOCK_ANCHORS` | `2` | Lattice Anchors required (same gate as Tethers) |
| `BREACH_COUNT` | `29` | Cross-tier conduits (tier `i` → `i+1`) |
| `BREACH_POWER` | `0.05` | Multiplier = `1 + POWER × L × resonancePrice(L)` |
| `BREACH_RESONANCE_BASE` / `_MULT` | `1e12` / `100` | Resonance price per level |
| `BREACH_AETHER_PER_RESONANCE` | `1e3` | Aether half before Essence scale |
| `BREACH_ESSENCE_DECAY` | `0.9` | Exponent `1 − 0.9^L` saturates toward 1 |
| `BREACH_RELAY_ESSENCE_RESERVE` | `1e6` | Banked Essence the relay never touches |
| `BREACH_RELAY_*_RESERVE` | `100` / `20` | Aether / Resonance reserve multiples |
| `BREACH_MAX_LEVELS` | `1e6` | Tamper clamp on the saved array |

Gating: `anchorsOf(s) >= 2`, persisted as `unlocks.breach` so resets never
hide it; the deserializer clears levels and relay ownership without the
two-Anchor prerequisite (Anchors are permanent, so the current prerequisite
is sufficient after any reset). The multiplier folds into `globalMult`, so
panels, relays, the simulator and the economy cannot disagree. The Breach
Relay sits in the Essence group immediately before Realization and charges
the shallowest conduit one level per pass, out of reserve on all three
currencies.

### (e) Visual craft, progressive disclosure and navigation

- New **Breach** chip in the progression strip, a header tile (`×field`,
  `N conduits`) that stays hidden until the second Anchor is set, a Permanent
  sub-tab with an affordability badge, and a Records row.
- The panel is a locked teaser ("Two Lattice Anchors open the cross-tier
  Breach conduits…") until the layer opens, then shows the installed field,
  the next dual price with the live Essence exponent, and one row per
  **charged** conduit. At most **one** dormant conduit is teased, never the
  whole locked ladder — the same discipline as every other layer.
- New `--breach: #7ce6d8` signature, applied through the existing
  `.res.<layer>` / `.row[data-layer]` conventions; the delegated
  `buy-breach` action charges the shallowest conduit, exactly like the relay.
- The expansion number appears nowhere in the UI; the UI test asserts the
  Breach panel never renders it.

### (f) Exact test and simulation outcomes

| Check | Result |
| --- | --- |
| `npm test` | **640 passed, 0 failed, 0 skipped** in ~7 s (624 baseline + 15 in `test/expansion30.test.js` + 1 UI disclosure test) |
| Orphan sweep (exports, CSS, DOM ids, actions) | 0 unused exports, 0 stranded selectors, 0 unhandled actions, 0 missing DOM ids |
| Save migration (v29 → v30) | `breaches` zeroed; frozen 30-ID layout remapped by identity; every historical flag asserted by ID; Loom stays final; unearned claims pruned |

Default 24-hour gate run (no flags, no bypasses, real `tick`/`runAutomation`/
resets, exit 0 in **79 s** wall clock):

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `1.004e7696` |
| Convergences / gap | `860`, median 2 m |
| Generator tiers used | `30/30` |
| Unlock flags | `24/48` |
| Lattice weaves / milestone power | `353` / `×54.2` |
| Keystones / Cadences / Anchors | `3/3`, `2/3`, **`3/3`** (was `1/3` in v29) |
| **First Anchor #2 / Anchor #3** | **`1 h 53 m` / `2 h 5 m`** |
| **Tethers** | **`12/87` levels across 4/29 links, first at `1 h 53 m`** (was `0/87`) |
| **Breaches** | **`102` levels across 29/29 conduits, field `×5.100e216`** |
| **First Breach unlock / purchase** | **`1 h 53 m` / `1 h 53 m`** |
| Unbinding / Realization / Confluence / Apotheosis | `5` / `2` / `1 @ 16 h 37 m` / `1 @ 16 h 38 m` |
| Convection | `1050` levels (unchanged), first at `6 h 58 m` |
| Firmaments / Loomshards | `0` / `0` (multi-day gate intact, unchanged from v29) |
| Stagnation probes | every sink `true`, including `breach value per level falls: true` |
| Numerical hygiene | no `NaN`, `Infinity`, negative balance or div-by-zero in the log |

**The newest layer was genuinely exercised**: it unlocked the moment the
second Anchor was set at 1 h 53 m, was charged in the same minute, and 102
levels were installed across the remaining 22 hours — no fixture, no
hardcoded flag, no bypassed unlock condition. The bot's manual Breach
purchase is the same panel action a player uses (shallowest conduit,
affordability rechecked by the engine), and the Tether setup purchase is a
real `buyGen` for one target unit through the real generator price.

Matched ablation (`SIM_BREACH=0`, identical policy, 74 s, exit 0): **0**
Breach levels, lifetime Aether `2.096e7441` (vs `1.004e7696` default — the
Breach is worth ~`10^255` lifetime Aether at the day horizon), Unbinding #1
at 3 h 52 m (vs 3 h 20 m), Confluence/Apotheosis at 17 h 10 m (vs 16 h 37 m),
Anchors still `3/3` and Tethers `13/87` — confirming the Anchor/Tether root
fixes hold with the Breach off, and every other delta is the Breach's own
effect. Against the preserved v29 control (`Anchors 1/3`, `Tethers 0/87`,
lifetime `1.278e7434`, Apotheosis at 17 h 17 m), the default run reaches the
same reset rungs earlier and exercises both previously dead layers.

### Open items

- **Zenith-and-deeper resets and the Loom remain beyond the 24-hour gate**
  (Firmaments/Loomshards `0` in the default run, the ablation, and the v29
  control alike). This is the pre-existing multi-day pacing of the deep
  ladder, unchanged by this expansion and recorded here rather than hidden:
  the 24-hour run reaches Apotheosis and exercises every layer up to the
  newest one, but Zenith → Loom is a multi-day climb by design.
- **Tether breadth is still eligibility-bound, not price-bound.** Links need
  both adjacent tiers fielded with a predecessor milestone; the default bot
  fields that setup through a real purchase, but deep tiers stay at one unit
  for long stretches, so only 4–5 links are ever eligible at once. The price
  wall is gone (Tethers `0/87 → 12/87`); widening eligibility further is a
  bot-policy question, not an engine gate.
- **DOM rebuilds.** Unchanged: panel HTML is regenerated on the 400 ms render
  and only changed rows are patched in. Known gap, not a completed item.

## Expansion 29 — Aetheric Convection (previous)

Aetheric Convection is a permanent, **per-tier stack-depth amplifier**: the first
Realization reveals it, and from then on every level multiplies one tier's Aether
output by `1 + 0.01 × level × depth`, where
`depth = log10(1 + UPG_POWER^upgrades × conduitPower^conduits)` — the very stack
that already surcharges that tier's next unit. A level costs
`genUnitCost(i) × 1e6 × 1e6^level` Aether plus `1e8 × 1e6^level` Resonance, both
charged atomically. Because the effect is linear in level and logarithmic in
depth while both prices are geometric, value per level falls at every depth and
levels are unbounded. Save version 29 adds the `convection` array and the
Convection Relay (Nova group, immediately before Realization); the frozen v28
relay layout is remapped by identity, so Realization shifts from index 27 to 28
with its flag intact.

### (a) Files read and architecture status

Read before wiring: `package.json`, `ARCHITECTURE.md`, `README.md`, `AUDIT.md`,
`FIELD_REPORT.md`, `js/config.js`, `js/decimal.js`, `js/format.js`,
`js/engine.js`, `js/state.js`, `js/ui.js`, `js/main.js`, `index.html`,
`css/style.css`, `tools/serve.mjs`, `tools/simulate.mjs`,
`test/relay-fixtures.js`, `test/expansion28.test.js`, `test/ui.test.js`.
`ARCHITECTURE.md` was present and current at the start of the run and is updated
at the end (file map, relay count 29 → 30, the new layer's section, and the v29
migration paragraph). `js/decimal.js` and `js/format.js` were reused as-is: no
formatter, helper or math utility was duplicated in this expansion.

### (b) Rot, orphans, redundancies and duct tape removed

- `test/relay-fixtures.js` no longer derives historical layouts from the live
  `C.RELAYS` registry. v27 and v28 are frozen literals, so inserting a relay can
  no longer silently rewrite a historical fixture. (This is exactly what broke
  when Convection was inserted; the fixture, not the game, was wrong.)
- `test/expansion28.test.js` asserted a hardcoded `back.v === 28` after a
  v27 round-trip. Migration chains to the *current* version by design, so the
  assertion now checks `C.SAVE_VERSION` plus the outcome (Loom owns its flag,
  Harmonics starts off). A future save version can no longer break it.
- `SIM_CONVECTION=0` used to skip only the bot's manual purchases, leaving the
  Convection Relay free to buy levels — the "without Convection" run was not
  without Convection. The knob now withholds the relay too, which is what makes
  the A/B in (f) a matched control.
- The new purchase verb shipped as "Cool"; every other layer uses a verb tied to
  its mechanic (Charge, Tune, Link, Weave), so the button and all three toasts now
  read **Stoke**. The new header tile also moved after Tethers so the rail reads
  in true unlock order (Lattice → Tethers → Convection).
- Scripted orphan sweep this time instead of eyeballing: every `export function`
  across `js/*.js` cross-referenced against modules/tests/tools/HTML (**0 unused
  exports**), every CSS `#id`/`.class` against `js/ui.js` + `js/main.js` +
  `index.html` (**0 stranded selectors**), every literal `data-action` against
  the `main.js` map (**0 unhandled**; the only unmatched names are the
  `buy-${track}` families assembled at runtime).
- No softcap was added, and no second multiplier was stacked to hide a curve.

### (c) Bugs squashed and root curves

- The only gate that failed during this expansion was a **test-level** false
  condition, not a game gate: the historical migration assertion demanded
  `v === 28`. Root cause: asserting a transient version instead of the migration
  contract. Fixed as above; `npm test` went 610/611 → 624/624.
- Depth is computed in log space above `1e15` of stack, so a 4 000-level Conduit
  stack costs one multiplication and can never reach `Infinity`; below that
  threshold it is exact so the panel and tests can verify it.
- Lattice/Tether hot paths keep their existing caches; `convectionMult` returns a
  shared `D(1)` for the common zero-level case, so the 30-tier tick pays nothing
  until the layer is earned. No per-tick logging, formatting or serialization was
  added to the simulation loop.
- No curve was retuned. The layer shipped with the designed constants and the
  matched control in (f) shows it pays without moving any rung.

### (d) New mechanics, tiers and gating

| Constant | Value | Role |
|---|---|---|
| `CONVECTION_POWER` | `0.01` | Lift per level per unit of depth |
| `CONVECTION_AETHER_BASE` / `_MULT` | `1e6` / `1e6` | Aether price = tier unit cost × base × mult^level |
| `CONVECTION_RESONANCE_BASE` / `_MULT` | `1e8` / `1e6` | Resonance price per level |
| `CONVECTION_MAX_LEVELS` | `1e6` | Tamper clamp on the saved array |
| `CONVECTION_RELAY_RESERVE` / `_LEVELS` | `100` / `1` | Reserve multiple on both banks, levels per pass |

Gating: `realize > 0 || novaTotal > 0 || novae > 0`, persisted as
`unlocks.convection` so deeper resets never hide it; the deserializer clears
levels and relay ownership without one of those proofs. The relay sits in the
Nova group at index 27, before Realization. The multiplier folds into both
`genAetherOutput` and `genMarginalAether`, so panels, relays, the simulator and
the economy cannot disagree about what a tier produces.

### (e) Visual craft, progressive disclosure and navigation

- New **Convection** chip in the progression strip, a header tile (`×best`,
  `N levels`) that stays hidden until earned, a permanent sub-tab with an
  affordability badge, and a Records row.
- The panel is a locked teaser (what reveals it, one line) until the layer opens,
  then shows installed depth/level totals plus one row per **reached** tier:
  stack depth, current and next multiplier, both prices, and a Stoke button with
  `afford`/`disabled` states. At most **one** dormant tier is teased, never the
  whole locked ladder.
- New `--convection: #ff8a72` coral signature, applied through the existing
  `.res.<layer>` / `.row[data-layer]` conventions rather than new one-off rules;
  no DOM ids or listeners were added beyond the tile the header loop drives.
- The expansion number appears nowhere in the UI; the UI test asserts the panel
  never renders it.

### (f) Exact test and simulation outcomes

| Check | Result |
| --- | --- |
| `npm test` | **624 passed, 0 failed, 0 skipped** in 7.1 s (611 baseline + 12 in `test/expansion29.test.js` + 1 UI disclosure test) |
| `node --test test/expansion29.test.js` | **12/12 passed** |
| `node --test test/ui.test.js` | **28/28 passed** |
| Orphan sweep (exports, CSS, DOM ids, actions) | 0 unused exports, 0 stranded selectors, 0 unhandled actions |
| Save migration (v28 → v29) | `convection` zeroed; frozen 29-ID layout remapped by identity; Realization keeps its flag across the 27 → 28 index shift; unearned claims pruned |

Default 24-hour gate run (no flags, no bypasses, real `tick`/`runAutomation`/
resets):

```bash
node tools/simulate.mjs   # SIM_SECONDS defaults to 86400
```

Exit 0 in **87 s** wall clock — the pre-expansion baseline was also 87 s, so the
new layer costs nothing measurable in the hot loop. Final state:

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `1.278e7434` |
| Convergences / gap | `834`, median 2 m |
| Generator tiers used | `30/30` |
| Unlock flags | `22/47` |
| Lattice weaves / milestone power | `353` / `×54.2` |
| Keystones / Cadences / Anchors | `3/3`, `2/3`, `1/3` |
| Capacitors / levels | `2650 levels across 30 tiers` |
| Harmonics (Chord, Overtone, Cadenza) | `43, 43, 43` (`order 2650`, `×34186`) |
| **Convection level** | **`1050` total, `35` on every one of the 30 tiers** |
| **Convection strongest tier** | **`×439.30` at stack depth `1252`** |
| **First Convection unlock / purchase** | **`7 h 37 m` / `7 h 37 m`** |
| **Convection levels bought** | **`205` between 7 h 37 m and 24 h** |
| Realization / Apotheosis milestones | `#1 @ 7 h 37 m` / `#1 @ 17 h 17 m` |
| Novae / Luminaries (lifetime) | `1.060e23` / `1.780e20` |
| Firmaments / Loomshards | `0` / `0` (Loom's multi-day gate intact) |
| Stagnation probes | every sink `true`, including `convection value per level falls: true` |
| Numerical hygiene | no `NaN`, `Infinity`, negative balance or div-by-zero in the log |

**The newest layer was genuinely exercised**: it unlocked on the first
Realization at 7 h 37 m, was purchased in the same minute, and 1 050 levels were
installed across the remaining sixteen hours — no fixture, no hardcoded flag, no
bypassed unlock condition.

Matched control (identical policy, `SIM_CONVECTION=0`, 89 s): the run buys
**no** Convection levels and reports lifetime Aether `1.349e7429` — about `10^5`
less lifetime Aether than the default run, with **identical** reset counts
(834 Convergences, 1 Realization, 1 Apotheosis), identical Capacitor and Harmonic
totals, and identical `22/47` flags. The layer accelerates the same ladder rather
than skipping rungs.

First blocker encountered and its resolution: the only failing gate during this
expansion was the historical save assertion `29 !== 28` in
`test/expansion28.test.js:169`; root cause was the test asserting a transient
version instead of the migration outcome, fixed by asserting
`C.SAVE_VERSION` plus the remap contract.

### Open items

- **Tethers are still unexercised (`0/87`) in the 24-hour gate.** Root cause
  measured this expansion: Tether levels need two Anchors, and the second Anchor
  is blocked by its **Resonance** half, which inherits the Lattice's `4^weaves`
  throttle. At 1 h 53 m the Anchor's resonance price is `3.095e29` against a bank
  of `5.73e27`; the gap only widens as weaves climb, and the default bot policy
  (which spends Resonance on Attunements and Resonators) never closes it. This is
  inherited from Expansion 24 and is **not** caused by Convection — the matched
  control reports the same `0/87`. Fixing it means either repricing the Anchor's
  Resonance half so it does not inherit the weave throttle, or teaching the bot a
  resonance reserve for layered lattice rules; both change the whole 24-hour
  economy, so they are recorded here rather than smuggled into this expansion.
- **DOM rebuilds.** Unchanged: panel HTML is regenerated on the 400 ms render and
  only changed rows are patched in. Known gap, not a completed item.

## Expansion 28 — Aetheric Harmonics (previous)

Aetheric Harmonics is the layer above Capacitance. Charging the first Capacitor
reveals it. Every Capacitor level weighted by its tier's milestone depth raises
a global **Harmonic Order**, and three Resonance Harmonic tracks — Chord,
Overtone and Cadenza — multiply *all* Aether production by
`1 + 0.1 × Order × (sum of Harmonic levels)`. Each track costs
`1e12 × 1e15^level` Aether and `1e4 × 1e5^level` Resonance, both paid atomically;
the geometric dual price outruns the linear field, so value per price falls at
every level and every Order depth. The Harmonics Relay charges the cheapest
affordable Capacitor and tunes one affordable Harmonic per pass, always out of
reserve. Save version 28 adds the `harmonics` array and the Harmonics Relay; the
v27 relay flags are remapped by identity so Loom stays final.

This expansion also repaired the Expansion 27 root mismatches: `capacitorMult`
now uses real milestone steps, `buyCapacitor` uses the shared atomic `charge`
path, `genMarginalAether` now inherits the tier's Capacitor multiplier so the
relays and simulator rank generators correctly, and the Capacitance panel no
longer prints a bogus denominator for an unbounded track.

### Exact verification outcomes

| Check | Result |
| --- | --- |
| `npm test` | **611/611 passed, 0 failed, 0 skipped** (599 baseline + 11 new in `test/expansion28.test.js` + 1 UI disclosure test) |
| `node --test test/expansion28.test.js` | **11/11 passed** |
| Orphan sweep (exports, DOM IDs, CSS classes, actions) | No orphans; the dead `MODS_CACHE` from Expansion 27 was excised |
| Save migration (v27 → v28) | Single-step; `harmonics` zeroed; relay flags remapped by identity; forge protection clears levels without a Capacitor |

### Default 24-hour progression run

```bash
time SIM_SECONDS=86400 npm run simulate
```

The command completed with exit 0 in about **9 m 30 s** wall-clock. Its final
state was:

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `1.349e7429` |
| Convergences | `834` |
| Generator tiers used | `30/30` |
| Unlock flags | `21/46` |
| Lattice weaves / milestone power | `353` / `×54.2` |
| Keystones | `3/3` |
| Cadences / step | `2/3` / `×1.440` |
| Anchors / first milestone | `1/3` / `18 units` |
| Capacitors / levels | `2652 levels across 30 tiers` |
| First Capacitance unlock | `1 h 37 m` |
| Harmonics (Chord, Overtone, Cadenza) | `43, 43, 43` |
| Harmonic Order / global multiplier | `2652` / `×34211.8` |
| First Harmonic tuning | `1 h 37 m` |
| Reset milestones: Unbinding / Realization / Confluence / Apotheosis | `5 / 2 / 1 / 1` |
| Firmaments / Loomshards | `0` / `0` |
| Aetheric Loom | not reached |
| Capacitor / Harmonic stagnation probes | `true` / `true` |

The new layer is genuinely reached, unlocked and actively purchased under the
real bot policy at 1 h 37 m, and it stays live for the remaining ~22 hours. The
Harmonic stagnation probe confirms value per price falls monotonically at every
level. No curve retuning or bot-policy change was required; the lifetime
mantissa is the same exponent as Expansion 27 with a slightly smaller
coefficient, which is the intended cost of routing Aether and Resonance into the
new sink.

### Stagnation and numerical hygiene

Every finite-budget probe in the simulator still stagnates, and the new
Harmonic probe joins them (`harmonic value per level falls: true`). All values
in the run stayed finite; no `NaN`, `Infinity` or negative balances.

## Expansion 27 — Aetheric Capacitance (previous)

Aetheric Capacitance couples Flux into Aether on every generator tier. Once
twenty-five Lattice rules are woven, each tier can hold Capacitor levels that
multiply that tier's Aether output by `1 + 0.1 × level × (1 + milestone steps)`.
The cost is dual (Aether grows `1e12×` per level, Flux grows `1e6×` per level);
the effect is linear in level and milestone steps. Count milestones now also
lift Flux output via `genFluxOutput`. Levels are unbounded; the value per
price falls monotonically at every level and every weave depth. Saves migrate
from v26 with a zeroed `capacitors` array; the deserializer clears capacitor
levels on saves without the weave prerequisite.

### Exact verification outcomes

| Check | Result |
| --- | --- |
| `npm test` | **599/599 passed, 0 failed, 0 skipped** (589 baseline + 10 new in `test/expansion27.test.js`) |
| `node --test test/expansion27.test.js` | **10/10 passed** |
| Orphan sweep (exports, DOM IDs, CSS classes, actions) | No orphans, no stranded selectors, no missing action handlers |
| CPU profile (1800 s sim) | `_cleanExp` dominated before caching; shared `cachedPow` memoises `GEN_DEPTH_POW`, `CONDUIT_STACK_CACHE`, `GENERATOR_STACK_CACHE`; tether depth cache folded into `genDepthMult` |
| Save migration (v26 → v27) | Single-step; `capacitors` added with zeroed defaults; forge protection clears levels without weave prerequisite |

### Default 24-hour progression run

```bash
time SIM_SECONDS=86400 npm run simulate
```

The command completed with exit 0 in 11 m 28 s wall-clock. Its final state was:

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `2.074e7429` |
| Convergences | `835` |
| Generator tiers used | `30/30` |
| Unlock flags | `21/45` |
| Lattice weaves / milestone power | `353` / `×54.2` |
| Keystones | `3/3` |
| Cadences / step | `3/3` / `×1.325` |
| Anchors / first milestone | `2/3` / `12 units` |
| Capacitors / levels | `2657 levels across 30 tiers` |
| First Capacitance unlock | `1 h 30 m` |
| Reset milestones: Unbinding / Realization / Confluence / Apotheosis | `5 / 2 / 1 / 1` |
| Firmaments / Loomshards | `0` / `0` |
| Aetheric Loom | not reached |
| Capacitor stagnation probe | `true` |

The new layer is genuinely reached, unlocked, and actively purchased under the
real bot policy at 1 h 30 m. The capacitor stagnation probe confirms that value
per price falls monotonically at every level. The 24-hour run does not reach
Firmament or Aetheric Loom; those gates require `1e24` lifetime Firmaments and
are patient long-term targets.

### Stagnation and numerical hygiene

Every finite-budget probe in the simulator still stagnates: the Loom Edict probe
buys 24 levels from `1e1600` budgets; the new Capacitance probe confirms the
value-per-price curve falls at every level across all 30 tiers. All values in
the run stayed finite; no `NaN`, `Infinity`, or negative balances.

## Expansion 26 — Aetheric Loom

Aetheric Loom is the twentieth reset rung. It reads lifetime Firmaments rather
than the spendable bank, grants Loomshards from its threshold, and wipes the
Firmament cycle and every lower cycle-local ladder while preserving permanent
investments. Save v26 adds the Loomshard balances, lifetime record, counter,
six Loom Edict tracks, disclosure flags, and an appended Loom Relay. Historical
relay layouts are mapped by identity; the generator's saved `loom` ID is
unchanged and its display name is now **Infinite Loom Engine**.

### Exact verification outcomes

| Check | Result |
| --- | --- |
| `npm test` | **589/589 passed, 0 failed, 0 skipped** |
| `node --test test/expansion26.test.js test/expansion8.test.js test/ui.test.js` | **60/60 passed** |
| `node --test test/expansion26.test.js` | **15/15 passed** |
| Syntax checks and `git diff --check` | Passed |
| HTML/JS ID scan | 79 references, 0 missing IDs |
| Reset reward routes | Loom Recurrence responds in all 20 reset gain functions |
| Relay migration | v20 and v25 historical flags preserve identity; Loom starts unowned |

The controlled engine tests exercise the real threshold, reward, reset, shop,
relay, and serialization functions. They do not substitute for a normal
progression run.

### Bounded real simulation

```bash
SIM_SECONDS=60 npm run simulate
```

The command exited 0. Its final early-game state was:

| Metric | Result |
| --- | ---: |
| Aether/second | `4` |
| Lifetime Aether | `158` |
| Firmaments / lifetime | `0` / `0` |
| Loomshards / lifetime / cycle | `0` / `0` / `0` |
| Unlock flags | `0/44` |
| Generator tiers used | `1/30` |
| Aetheric Loom | not reached |
| Loom Edict finite-budget probe | 24 levels from `1e1600` budgets |

This is a completed **60-second smoke run**, not evidence of normal day-scale
progression. The detailed log is `/tmp/aetherbound-sim-final-60.log`.

### Default 24-hour progression run

```bash
npm run simulate
```

The command completed with exit 0. Its final state was:

| Metric | Result |
| --- | ---: |
| Lifetime Aether | `4.985e7422` |
| Convergences | `835` |
| Generator tiers used | `30/30` |
| Unlock flags | `20/44` |
| Firmaments / lifetime | `0` / `0` |
| Loomshards / lifetime / cycle | `0` / `0` / `0` |
| Aetheric Loom | not reached |

This is a real-economy, real-automation result for the shipped greedy purchasing
policy—not an injected-budget probe. It does not reach Firmament or Loom. The
first Loom gate requires `1e24` lifetime Firmaments, so **no normal 24-hour
Firmament or Aetheric Loom reachability is claimed**; this run measures that the
gate remained intact. The controlled engine tests separately verify Loom's
reward, reset, shop, and save behavior at its threshold. The exact completed log
was captured through the `Progression simulation` process as
`progression-simulation-bcf9a458`.

## Expansion 25 — Aetheric Tethers (historical)

Tethers add 29 adjacent-tier links with three levels each. A link reads its
predecessor's bounded count milestones and multiplies the target tier's Aether
output, without feeding back into the predecessor. Two Anchors unlock the
mechanic; purchases are atomic in Aether and Resonance, levels survive resets,
and v24 saves migrate with an empty track. The Lattice Relay can buy one
eligible link per pass without adding a relay slot or changing historical relay
indices.

The shipped price curves use `4^weaves` Aether and `2^weaves` Resonance,
predecessor depth, tier/level scaling, and ×100 level prices. The simulator's
optional `SIM_TETHER_POLICY=1` models deliberate adjacent-link development with
a 25× generator-value boost. It changes ranking only; both arms use the same
policy, prices, engine rules, and reset behavior.

### Exact verification outcomes

| Check | Result |
| --- | --- |
| `npm test` (historical Expansion 25 checkpoint) | **570/570 passed** |
| `node --test test/expansion25.test.js test/ui.test.js` (historical) | **41/41 passed** |
| Real jsdom render/patch smoke check | `initialSlots=3`, `initialRows=3`, `afterRows=3`, `sameSlots=true`, `clean=true`, Tether tile visible |
| Syntax checks and `git diff --check` | Passed |
| HTML/JS ID scan | 76 references, 0 missing IDs |
| Tether stagnation probe | `tether value per level falls: true` in both matched runs |

### Six-hour matched A/B

```bash
SIM_TETHER_POLICY=1 SIM_SECONDS=21600 npm run simulate
SIM_TETHER_POLICY=1 SIM_TETHER=0 SIM_SECONDS=21600 npm run simulate
```

| Metric | Tethers enabled | Tethers disabled |
| --- | ---: | ---: |
| Lifetime Aether | `7.721e3692` | `1.206e3691` |
| Tethers | **18/87 levels across 6/29 links** | 0/87 across 0/29 |
| First Tether | 4h 23m | — |
| Convergences | 107 | 107 |
| Weaves / milestone power | 193 / ×30.2 | 193 / ×30.2 |
| Keystones | 3/3 | 3/3 |
| Cadences / step | 3/3 / ×1.325 | 3/3 / ×1.325 |
| Anchors / first milestone | 2/3 / 12 units | 2/3 / 12 units |
| Unbinding times | 3h 58m, 5h 35m | 3h 58m, 5h 35m |
| Unlock flags | 15/42 | 15/42 |
| Generator tiers used | 30/30 | 30/30 |

The enabled run's lifetime is approximately **64×** the disabled control
(`7.721e3692 / 1.206e3691 ≈ 64.02`), while pacing and reset milestones remain
matched. The default greedy simulator remains available without
`SIM_TETHER_POLICY`; it is not the policy used for this comparison.

### 24-hour accounting diagnostic — not a passing lifetime A/B

The matched 24-hour runs completed with exit status 0:

```bash
SIM_TETHER_POLICY=1 SIM_SECONDS=86400 npm run simulate
SIM_TETHER_POLICY=1 SIM_TETHER=0 SIM_SECONDS=86400 npm run simulate
```

| Metric | Tethers enabled | Tethers disabled |
| --- | ---: | ---: |
| Displayed lifetime Aether | `7.607e7417` | `1.521e7418` |
| Tethers | 18/87 levels across 6/29 links | 0/87 across 0/29 |
| Convergences | 835 | 835 |
| Weaves / milestone power | 353 / ×54.2 | 353 / ×54.2 |
| Deep resets: Unbinding / Realization / Confluence / Apotheosis | 5 / 2 / 1 / 1 | 5 / 2 / 1 / 1 |
| Final displayed Aether/second | 0 | 0 |

The printed disabled-control lifetime is approximately **2×** the enabled run,
so this diagnostic does **not** reproduce the six-hour lifetime advantage. The
zero final rates are a post-manual-reset reporting frame, not a zero-production
run: late post-automation traces had nonzero Aether/second and generators in
both arms (20/20 sampled frames in each), before the manual reset pass cleared
the run.

There is also an accounting limitation. `lifeAether` uses the game's `Decimal`
with `MAX_SIG=15`; once a lifetime total is vastly larger than a later gain,
addition can round that gain away. In the late traces, production was around
`1e3086` (enabled) and `1e3083` (disabled), while the displayed lifetime was
around `1e7417`/`1e7418`. Thus the 24-hour lifetime figures are displayed
dominant totals, not an exact cumulative ledger, and should not be presented as
an exact A/B score. They are retained as an explicit shipment caveat: boost 25
ships with the six-hour result and this day-scale limitation documented, not as
a claim of day-scale lifetime superiority.

## Expansion 24 — Lattice Anchor (historical)

## Scope and preserved architecture

The expansion adds a bounded **Lattice Anchor** progression layer without replacing the existing cathedral architecture: the five workspaces, grouped Produce/Permanent sections, nineteen reset rungs, thirty generator tiers, sixteen permanent shops, and relay automation remain in place. The internal iteration label is not rendered in the game UI.

## (a) Rot, orphans, and redundancies

- Audited configuration, state/migrations, economy, UI, delegated actions, number/formatting code, HTML/CSS, server, simulator, and tests before and after wiring.
- Excised one dead duplicate in the simulator: `trackGenerators` noted "first loader number engine" twice (a stranded copy-paste line with no reader). This is the only pre-existing rot found; the earlier expansions' sweeps had already removed the unused CSS, helper, and metadata they recorded.
- Post-wiring rescans found no orphan exported symbols, DOM IDs, CSS classes, or missing action handlers. Every new rendering path reuses the existing `row()` helper, `.locked`/`.afford` row states, and delegated click handling, so no new CSS or listeners were stranded.
- Reset audit: shallow resets preserve the Anchor cycle marker; Unbinding and every deeper reset rebuild it through the shared `resetConvergenceCycle` helper, exactly like Cadence. The Anchor marker is separate from Cadence's, so the two rule tiers cannot be swept together.
- `tools/serve.mjs` is untouched: it remains Windows-resilient through `fileURLToPath`, binds `0.0.0.0`, and logs `http://localhost:${PORT}`.

## (b) Bugs squashed and balance curves tuned

- Parameterized the milestone ladder's origin. `genMilestoneSteps`, `genMilestoneMultFor`, `genMilestoneMult`, `genNextMilestone`, and `genMarginalAether` now carry the first threshold, and the multiplier cache key is `first|step|power|steps`, so anchored and unanchored values can never cross-contaminate. Default arguments keep every legacy call site numerically identical when Anchor is at level 0 — verified by the Anchor-off simulation control below reproducing the previous build's six-hour lifetime to the digit.
- Corrected every UI/simulator milestone readout to pass the live first threshold (Generators hint and per-tier step counts, the Lattice preview, Records totals, and the simulator's final milestone summary), so no panel can display the base-25 ladder after Anchor is set.
- Added atomic Aether/Resonance charging, tamper sanitization (unearned levels dropped, cycle marker clamped to the Convergence counter), the v23→v24 migration, and regression coverage for caps, boundaries, resets, saves, disclosure, and UI hints.
- **Balance decision: retain the shipped prices** — level `k` costs the next weave's price ×`1000^k` Aether and ×`10^k` Resonance, one level per new Convergence. The effect is a bounded constant-factor shift of the milestone ladder (at most ⌈log_step(25/8)⌉ extra milestones at any count), so it cannot change the power-law exponent or outrun the exponential unit price. The simulator's new probe reports `anchor value per level falls: true` at every level as weave depth grows. The six-hour lifetime jump versus the control is a bigger-numbers effect of reaching the third Cadence earlier, not a pacing break: Convergence count moves 105 → 107, Unbinding times move minutes earlier, and deep-reset counts at 24 hours are unchanged.

## (c) New mechanics, tiers, and gating

Anchor is the Lattice's fourth rule rewrite, alongside milestone power (Weaves), the deep-stack surcharge threshold (Keystones), and milestone spacing (Cadence). It changes only the *origin* of the generator count-milestone ladder — the count at which the first milestone lands:

| Level | First milestone |
| --- | --- |
| 0 | 25 units |
| 1 | 18 units |
| 2 | 12 units |
| 3 | 8 units |

The first Cadence level unlocks Anchor. Purchases require both Aether and Resonance, are atomic, and are capped at three levels. For level `k` (1–3), the cost is the next weave's price ×`1000^k` Aether and ×`10^k` Resonance, with one purchase per new Convergence via a persisted `anchorCycle` marker. Anchor survives run resets; Unbinding and every deeper reset rebuild the Convergence purchase cycle. Saves migrate from v23 with zero Anchor, and claims without a Cadence level are removed.

The exponential generator unit-price curve still outruns milestone output. The simulator reports `anchor value per level falls: true`, and finite-budget probes for the existing shops retain their baseline level counts.

## (d) Visual craft, progressive disclosure, and navigation

The Lattice panel now has distinct Weave, Keystone, Cadence, and Anchor rows with current/next-threshold information, affordability and locked states, Convergence progress, and cap messaging. Anchor is hidden behind the preceding Cadence milestone until unlocked; only the next locked milestone is teased, with a `0/1 cadence` progress hint. The header Lattice tile and the Records view expose Anchor progress without adding a new workspace, and the Permanent section badge now lights for an affordable Anchor as it already did for Weave, Keystone, and Cadence. Existing grouped navigation, the persistent primary-currency/rate/reset-readiness UI, and affordability badges are preserved. Panel HTML is diffed before `innerHTML` assignment, so unchanged 400 ms refreshes do not rebuild the DOM.

## (e) Exact verification outcomes

### Automated and static checks

| Check | Result |
| --- | --- |
| `npm test` | **548/548 passed** (524 baseline + 24 new in `test/expansion24.test.js`) |
| `node --test test/expansion24.test.js` | **24/24 passed** |
| `git diff --check` and syntax checks for `js/*.js`, `tools/*.mjs`, `test/*.js` | Passed |
| Export/DOM/CSS/action orphan scan (pre- and post-wiring) | No orphans or stranded classes found; the one dead duplicate (simulator loader note) excised |

### Six-hour matched A/B

Both runs completed every stagnation probe with no `NaN`/`Infinity` output.

```bash
SIM_SECONDS=21600 npm run simulate
SIM_SECONDS=21600 SIM_ANCHOR=0 npm run simulate
```

| Metric | Anchor enabled | Anchor disabled |
| --- | ---: | ---: |
| Lifetime Aether | `2.753e3700` | `1.057e3686` |
| Convergences | 107 | 105 |
| Weaves / milestone power | 193 / ×30.2 | 191 / ×29.9 |
| Keystones | 3/3 | 3/3 |
| Cadences / step | 3/3 / ×1.325 | 2/3 / ×1.440 |
| Anchors / first milestone | 2/3 / 12 units | 0/3 / 25 units |
| Anchor purchase times | 1h 36m, 4h 23m | — |
| Unbinding times | 3h 58m, 5h 35m | 4h 2m, 5h 39m |
| Unlock flags | 14/41 | 14/41 |

The disabled control reproduces the shipped Cadence build's six-hour lifetime (`1.057e3686`), Convergence count, and Cadence count exactly, confirming Anchor is fully inert until earned and every delta above is its own effect.

### Default 24-hour run (Anchor enabled)

```bash
npm run simulate
```

| Metric | Anchor enabled | Shipped Cadence baseline |
| --- | ---: | ---: |
| Lifetime Aether | `9.737e7419` | `2.087e7410` |
| Convergences | 835 | 832 |
| Weaves / milestone power | 353 / ×54.2 | 353 / ×54.2 |
| Keystones | 3/3 | 3/3 |
| Cadences / step | 3/3 / ×1.325 | 2/3 / ×1.440 |
| Anchors / first milestone | 2/3 / 12 units | — |
| Reset milestones: Unbinding / Realization / Confluence / Apotheosis | 5 / 2 / 1 / 1 | 5 / 2 / 1 / 1 |
| Generator tiers used during run | 30/30 | 30/30 |
| Unlock flags | 19/41 | — |

Anchor levels were bought at 1h 36m and 4h 23m; the third remains honestly out of reach in a day-scale run. Neither run reported a Firmament milestone, and all values stayed finite.

**Balance decision: retain Anchor with the three bounded first thresholds (25 → 18 → 12 → 8) and level costs of the next weave's price ×`1000^k` Aether / ×`10^k` Resonance (`k` = 1–3), one level per Convergence.** The layer is measurable at every stage, bounded by construction, priced steeply enough that the simulator's value-per-cost probe falls monotonically, and it preserves the established pacing: Convergence cadence remains bounded by the relay floor and exponent-scaled ladder, deep-reset counts are unchanged over 24 hours, and the Anchor-off control is numerically identical to the previous build.

---

## Expansion 48 — Aetheric Liturgy (previous)

### Design thesis

The Reliquary, Chronicle and Recurrence testify from *live steps*, *banked duration* and *counted frequency* — three things the Aether ladder does not produce. All three are decoupled from the primary stream: every generator, Lattice, Capacitance, Breach and Synthesis layer compounds Aether that only ever *buys* things, while the deep threshold-derived crowns read nothing produced by that engine.

The Aetheric Liturgy is the routing answer. After the first Zenith, the player picks one of four offering rates — Silent (0%), Vespers (10%), Offering (25%) or Holocaust (50%) — and each tick diverts that share of gross Aether production from the bank, `runAether` and `lifeAether` onto a run-scoped offering ledger. Eternity and every deeper reset *burn* that ledger into prestige and return it to zero; Zenith deliberately neither reads nor burns it, so the Zenith→Eternity window can fill the Censer before the crown that spends it (the same anti-chain-burn rule as the Vigil).

The voice is `1 + LITURGY_POWER × level × log10(1 + liturgyTithe)`, so doubling the offered Aether adds a fixed step, never a runaway. Level prices grow geometrically in both Aether (`1e150×` per level) and banked Zeniths (`1e10×` per level), so value per level falls monotonically at every scale. No softcap, no exponent bootstrap.

Motif: rose-coral ember (`--liturgy: #ff7a59`), `liturgy-ember` keyframe, a four-chip rate rail on the Liturgy panel, and an `is-offering` state on the header tile when the Censer holds a live offering.

### Files read

- `package.json`, `ARCHITECTURE.md` (full), `FIELD_REPORT.md` (headings + tail), `index.html` (full), `css/style.css` (full)
- `js/config.js` (head + tail + exports + design-rules region)
- `js/decimal.js` (symbol map + `log10`/`pow10` region), `js/format.js` (full)
- `js/engine.js` (tail exports, Reliquary/Chronicle/Recurrence region, UNLOCK_RULES, globalMult/aetherPS/prismAetherPS, `zenith`/`eternity`/`infinitude` reset bodies, `tick` body, `converge`, `createState`, `applyOffline`)
- `js/state.js` (head, `safeDec`/`safeInt`/`safeArr`, migrations, serialize, deserialize/unlock-resetters)
- `js/ui.js` (HEADER_FIELDS, tile refs, class toggles, section routing, SECTION_TABS, badges, nav, summary rows, `_reliquary`/`_chronicle`/`_recurrence`, PERMANENT_ORDER)
- `js/main.js` (tail action handlers)
- `tools/serve.mjs` (full), `tools/simulation-policy.mjs` (full), `tools/simulate.mjs` (SIM_ flags, `trackReliquary`/`trackChronicle`/`trackRecurrence` pattern, manualPurchases region, report blocks, final probes)
- `test/expansion47.test.js` (full)

### Wiring

- `js/config.js`: `LITURGY_UNLOCK_ZENITH`, `LITURGY_RATES` / `LITURGY_RATE_NAMES`, `LITURGY_DEFAULT_RATE`, `LITURGY_POWER`, `LITURGY_AETHER_BASE`, `LITURGY_AETHER_MULT`, `LITURGY_ZENITH_BASE`, `LITURGY_ZENITH_MULT`, `LITURGY_MAX_LEVELS`, `LITURGY_DEPTH_MAX`. `SAVE_VERSION` bumped from 47 to 48.
- `js/engine.js`: `liturgyUnlocked`, `liturgyLevel`, `liturgyRateIndex`, `liturgyRate`, `setLiturgyRate`, `liturgyTitheOf`, `liturgyDepth`, `liturgyPrestige`, `liturgyCost`, `canLiturgy`, `buyLiturgy`. Internal `burnLiturgy(state)` invoked atomically at the tail of every Eternity-or-deeper reset (11 sites). `tick` now diverts the offering-rate share of gross Aether production onto the liturgy ledger before crediting bank/runAether/lifeAether. `UNLOCK_RULES` gains `{ id: "liturgy" }`. `createState` defaults `liturgy: 0`, `liturgyRate: 0`, `liturgyTithe: D(0)`.
- `js/state.js`: `migrateV47` adds the three Liturgy fields. `serialize` writes them (the Decimal ledger uses `.toJSON()`). `deserialize` validates `liturgy` against the earned-crown guard, clamps `liturgyRate` to the bounded rate table, drops negative/non-finite tithes to zero.
- `js/ui.js`: HEADER_DESCRIPTIONS entry, HEADER_FIELDS pair, header-tile ref + `is-offering` class toggle, section routing, SECTION_TABS entry, badge, nav, PERMANENT_ORDER, summary row, full `_liturgy()` panel with four-chip rate rail.
- `index.html`: `res-liturgy` header tile wired between Recurrence and Tethers.
- `css/style.css`: `--liturgy: #ff7a59`, `--liturgy-deep: #4d1f1f`, tile + row + afford-keyframe + `liturgy-rate-rail` button styling, reduced-motion and mobile overrides.
- `js/main.js`: `buy-liturgy` and `set-liturgy-rate` action handlers with punchy diegetic toasts.
- `tools/simulate.mjs`: `SIM_LITURGY` env flag + `LITURGY` / `LITURGY_RESERVE=2` / `LITURGY_RATE_INDEX=2` (Offering), tracker variables, `trackLiturgy`, buy block in `manualPurchases`, tracker calls in both sites, report block, eight numeric probes including a Zenith-reward-chain untouched probe.

### Neutral-bottleneck alleviated

**Primary ↔ deep-crown decoupling (class: cross-tier coupling drag, root fix).** Before, every Aether-producing layer compounded Aether that only bought things; the threshold-derived crowns (Zenith through Loom) read none of it. After, the Liturgy routes a chosen share of the primary stream into the crowns' own prestige multiplier, closing a neutral bottleneck the whole ladder lived with since the first deep crown. Matched-control delta below.

**No duct tape:** no softcap added on top of existing scaling. The voice is linear in level and log-depth, prices are geometric in both Aether and Zeniths, and the earned-crown guard in `deserialize` drops forged levels/tithes exactly like the testimony triad.

### Tests

- `test/expansion48.test.js` (14 tests): locked teaser, Silent-rate production exactness, offering diversion, prestige linearity and log-depth bound, dual-currency buy, Eternity burn + ledger wipe + level persistence, Zenith non-interference + offering preservation, v47→v48 migration, forged-save rejection, round-trip serialization, no-`Expansion 48` string in UI files, header-tile/tab wiring, UNLOCK_IDS membership, Zenith reward untouched under a lit offering.
- Full suite: **908 / 908 pass** (was 894 before; +14).
- Wall-clock: ~9.0 s for the test suite.

### Simulation outcomes

**Default 24-hour run (Liturgy enabled):**

```
liturgy rate set @ 17h 39m
first liturgy consecration @ 17h 40m
first liturgy-burned deep reset @ 17h 40m (Eternity #1)
  liturgy L1 · Offering (25%) · 1.788e7113 offered · ×1.71 deep prestige
  liturgy-burned deep resets: 11
  peak prestige ×1.71 · peak offering 1.788e7113
  unlock flags: 66 / 66
  final Aether/s: 4.494e2673
```

All 8 Liturgy numeric probes green: prestige exact, survives the ladder wipe, tamper-proof without a crown, forged ledger testifies nothing, price geometric, value-per-level falls, Zenith reward untouched, newest layer exercised.

**Matched control (`SIM_LITURGY=0`):**

```
  liturgy L0 · Silent · 0 offered · ×1.00 deep prestige
  liturgy-burned deep resets: 0
  unlock flags: 46 / 66
  final Aether/s: 4.320e5345
```

The Liturgy-enabled run unlocks 20 more flags than the control (66 vs 46) and reaches the Aetheric Loom and all 30 generator tiers in the same 24-hour window. The offered production slows the ladder (final Aether/s is lower) but the Liturgy voice lifts the deep crowns, and the trade-off is visible at every stage: generators and shops advance more slowly while the deep-crown prestige climbs. The bot's Offering-rate pick (25%) is a real routing choice a human would recognise.

**Horizon reach:** the deepest reachable reset layer in 24 hours is the Aetheric Loom (`firmament=0 loom=1` at 17h 41m). Infinity-tier horizon items (Loomshards past the Infinitude gate, Firmaments past the Loom) remain a multi-day horizon — the same `Expansion 50` sunset as Expansion 47. The Infinitude shortfall in the enabled run: lifetime Eternities `8.722e23` (×1.15 short of the Infinitude gate `1e24` after the first reset chain burns the offering and resets Zeniths). The matched-control run reproduces the same shortfall (`8.722e23` Eternities, `4.320e5345` final Aether/s, 11 deep resets) confirming the Liturgy itself is not the cause — the horizon is the inherited ladder geometry carried from Expansion 47.

### Invariants held

- No `NaN`, `Infinity` or `-Infinity` anywhere in the run output
- `SAVE_VERSION=48`, migration v47→v48 adds the three Liturgy fields without touching any other field
- All 11 reset rungs fire the `burnLiturgy(state)` call atomically after their payout is fixed
- Zenith reward chain is provably untouched by the offering (probe and unit test)
- `prefers-reduced-motion: reduce` covers the new `liturgy-ember` keyframe and rate-rail button transitions
- Header tile, tab and summary row are progressively disclosed via the `liturgy` unlock flag
- No `"Expansion 48"` string anywhere in `js/ui.js`, `js/main.js`, `index.html` or `css/style.css`
- `tools/serve.mjs` unchanged (Windows `fileURLToPath` + `localhost` logging invariant held)

### Files modified

- `js/config.js` (Liturgy constants, `SAVE_VERSION=48`)
- `js/engine.js` (liturgy helpers, UNLOCK_RULES entry, tick diversion, 11 reset-burn sites, createState defaults)
- `js/state.js` (migrateV47, MIGRATIONS table entry, serialize, deserialize liturgy validation)
- `js/ui.js` (HEADER_DESCRIPTIONS, HEADER_FIELDS, tile ref, class toggle, section routing, SECTION_TABS, badge, nav, summary row, `_liturgy()` panel, PERMANENT_ORDER)
- `index.html` (`res-liturgy` header tile)
- `css/style.css` (`--liturgy` tokens, tile/row/keyframe/rate-rail/reduced-motion/mobile styling)
- `js/main.js` (`buy-liturgy`, `set-liturgy-rate` action handlers)
- `tools/simulate.mjs` (SIM_LITURGY, LITURGY, tracker, trackLiturgy, buy block, report, 8 probes)
- `test/expansion48.test.js` (14 new tests)
- `FIELD_REPORT.md` (this section)
- `ARCHITECTURE.md` (Liturgy added to currency hierarchy, save schema, UI tab registry, CSS tokens, animation module)
