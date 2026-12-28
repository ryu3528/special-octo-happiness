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
