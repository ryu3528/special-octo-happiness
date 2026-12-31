# Aetherbound expansion field report

## Scope and preserved architecture

The expansion adds a bounded **Lattice Cadence** progression layer without replacing the existing cathedral architecture: the five workspaces, grouped Produce/Permanent sections, nineteen reset rungs, thirty generator tiers, sixteen permanent shops, and relay automation remain in place. The internal iteration label is not rendered in the game UI.

## (a) Rot, orphans, and redundancies

- Audited configuration, state/migrations, economy, UI, delegated actions, number/formatting code, HTML/CSS, server, simulator, and tests before and after wiring.
- Removed the unused `.row.dim` rule, the simulator's dead `cheapestUpgrade` helper, and unused reset-ladder metadata (`section`, `banked`, and `bankLabel`). Confirmed those reset-ladder fields had no readers; the separate permanent-shop `section`/`banked` metadata remains in use.
- Replaced repeated simulator shop searches, buyers, and stagnation probes with catalog-driven helpers derived from `SHOP_CATALOG`; the original purchase order and 50-purchase batching are preserved.
- Final scans found no orphan exported symbols, DOM IDs, CSS classes, or missing action handlers. A fully unlocked render pass covered 31 panels with no `undefined`, `NaN`, or `Infinity`; the standalone Surge button remains separately wired.
- Reset audit: all 15 deep resets clear both Convergence and the Cadence purchase marker; the four shallow/cycle paths preserve or advance it correctly.
- `tools/serve.mjs` remains Windows-resilient through `fileURLToPath`, binds `0.0.0.0`, and logs `http://localhost:${PORT}`.

## (b) Bugs and balance tuning

- Corrected fractional-Cadence milestone estimation against the actual geometric thresholds. The defensive step cap is 96; the tightest normal step remains below it at the generator count cap.
- Fixed a catch-up bug where an already-ahead Convergence counter could sweep multiple Cadence levels. A persisted `cadenceCycle` marker now permits one purchase per new Convergence after the last purchase, including one catch-up purchase, and deep resets rebuild the cycle.
- Added atomic Aether/Resonance charging, tamper sanitization, v22→v23 migration, and regression coverage for caps, boundaries, resets, saves, disclosure, and UI hints.
- Retained the 100× Aether / 4× Resonance price curve after controlled comparisons. The 10× Aether variant produced six-hour lifetime `2.643e3685` with two Cadences; the Resonance-heavy 100×/100× variant produced `6.448e3681` with only one. The shipped curve produced `1.057e3686` with two Cadences and, relative to the Cadence-disabled control, higher Echoes and Axioms.
- The six-hour A/B is an explicit short-horizon tradeoff, not a hidden numerical failure: Cadence improves Echoes and Axioms, while the control has higher lifetime Aether and Cores. The matched 24-hour results below reverse the lifetime-Aether ordering and support retaining the current Cadence prices and pacing.

## (c) New mechanic, tiers, and gating

Cadence is the Lattice's third rule rewrite, alongside milestone power (Weaves) and the deep-stack surcharge (Keystones). It changes only the geometric spacing between generator count milestones:

| Level | Threshold step |
| --- | ---: |
| 0 | ×2 |
| 1 | ×1.6 |
| 2 | ×1.44 |
| 3 | ×1.3248 |

The first Keystone unlocks Cadence. Purchases require both Aether and Resonance, are atomic, and are capped at three levels. For level `k` (1–3), the cost is the next weave's price ×`100^k` Aether and ×`4^k` Resonance. Cadence survives ordinary run resets; Unbinding and every deeper reset rebuild the Convergence purchase cycle. Saves migrate from v22 with zero Cadence, and claims without a Keystone are removed.

The exponential generator unit-price curve still outruns milestone output. The simulator reports `cadence value per level falls: true`, and finite-budget probes for the existing shops retain their baseline level counts.

## (d) Visual craft, progressive disclosure, and navigation

The Lattice panel now has distinct Weave, Keystone, and Cadence rows with current/next-step information, affordability and locked states, Convergence progress, and cap messaging. The header and Records views expose Lattice progress without adding a new workspace. Existing grouped navigation, persistent primary-currency/rate/reset-readiness UI, and affordability badges are preserved. Panel HTML is diffed before `innerHTML` assignment, so unchanged 400 ms refreshes do not rebuild the DOM.

Cadence is hidden behind the preceding Keystone milestone until unlocked; only the next locked milestone is teased. No internal iteration label appears in rendered panels.

## (e) Exact verification outcomes

### Automated and static checks

| Check | Result |
| --- | --- |
| `npm test` | **524/524 passed**, 10,830.169377 ms (final rerun; `/tmp/final-npm-test-after-report.txt`) |
| `node --test test/expansion23.test.js` | **22/22 passed**, 201.179912 ms (final rerun) |
| `git diff --check` and syntax checks for `js/*.js`, `tools/*.mjs`, `test/*.js` | Passed |
| Geometric milestone boundary sweep | **5,958 checks passed** |
| Export/DOM/CSS orphan scan | 390 exported symbols, 73 DOM IDs; no orphans or stranded classes found |

### Six-hour matched A/B

Both final-code commands exited 0 (180,739 ms and 177,527 ms). Logs: `/tmp/final-exact-6h-on.txt` and `/tmp/final-exact-6h-off.txt`.

```bash
SIM_SECONDS=21600 npm run simulate
SIM_SECONDS=21600 SIM_CADENCE=0 npm run simulate
```

| Metric | Cadence enabled | Cadence disabled |
| --- | ---: | ---: |
| Lifetime Aether | `1.057e3686` | `5.173e3687` |
| Lifetime Echoes | `2.463e146` | `2.463e134` |
| Cycle Axioms | `3.231e30` | `3.231e24` |
| Final Cores | `0` | `6.520e90` |
| Convergences | 105 | 103 |
| Weaves / milestone power | 191 / ×29.9 | 191 / ×29.9 |
| Keystones | 3/3 | 2/3 |
| Cadences / step | 2/3 / ×1.440 | 0/3 / ×2.000 |
| Cadence purchase times | 1h 36m, 2h 16m | — |
| Unbinding times | 4h 2m, 5h 39m | 4h 4m, 5h 41m |

### Default 24-hour runs

The final post-fix runs `balance-simulation-final-24-hour-fc25c83f` (enabled) and `balance-simulation-final-24h-cad-6d2f84e2` (control) both exited 0 and completed every stagnation probe:

```bash
npm run simulate
SIM_CADENCE=0 npm run simulate
```

| Metric | Cadence enabled | Cadence disabled |
| --- | ---: | ---: |
| Lifetime Aether | `2.087e7410` | `1.963e7408` |
| Final Cores | `5.137e163` | `0` |
| Final Echoes | `3.138e285` | `0` |
| Final cycle Axioms | `4.010e110` | `4.010e107` |
| Convergences | 832 | 831 |
| Reset milestones: Unbinding / Realization / Confluence / Apotheosis | 5 / 2 / 1 / 1 | 5 / 2 / 1 / 1 |
| Weaves / milestone power | 353 / ×54.2 | 353 / ×54.2 |
| Keystones | 3/3 | 3/3 |
| Cadences / step | 2/3 / ×1.440 | 0/3 / ×2.000 |
| Generator tiers used during run | 30/30 | 30/30 |

The enabled run bought Cadence at 1h 36m and 2h 16m; its third Keystone arrived at 1h 41m, versus 14h 47m for the control. Final Confluence/Apotheosis occurred at 17h 19m with Cadence and 17h 22m without it. Enabled lifetime Aether is approximately **106.3×** the control's; enabled final Echoes and cycle Axioms are also higher. Neither run reported a Firmament milestone, and both remained finite.

**Balance decision: retain Cadence with the three bounded steps and level costs of the next weave's price ×`100^k` Aether / ×`4^k` Resonance (`k` = 1–3).** The short-horizon control advantage is explicitly retained as a measurement, but the matched day-scale run favors the enabled build in lifetime Aether, secondary progression, and Convergence pacing. This is a simulator-policy result rather than a proof that every possible player strategy improves; no further price changes are justified by these runs alone.
