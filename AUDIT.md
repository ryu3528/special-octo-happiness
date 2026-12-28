# Expansion 1 — Code Audit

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
