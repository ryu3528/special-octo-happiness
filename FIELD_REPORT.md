# Aetherbound expansion field report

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
