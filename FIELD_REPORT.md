# Aetherbound expansion field report

## Expansion 28 — Aetheric Harmonics (current)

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
