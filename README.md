# Aetherbound

A small, self-contained incremental game about growing a single number — **Aether** —
as far as mathematics will let it. No build step, no dependencies, no puzzles: just
generators, upgrades, multipliers, permanent amplifiers and four reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

Or open `index.html` directly in a browser (it uses native ES modules, so it needs a
local server or a `file://` origin that allows modules).

The game saves to `localStorage` every ten seconds, on `beforeunload`, and catches up
to eight hours of offline production when you return.

## The loop

**Active play.** **Harvest** (click) and **Surge** (timed ×3) are worth doing, but
nothing is gated behind them: an idle player and an active player follow the same
economy.

**Aether, the primary currency.** Everything is bought with it.

- **Generators** produce Aether every second; from the Flux Condenser upward they also
  produce **Flux**. The **Horizon** tier (Event Horizon, Paradox Engine) sits at the
  deep end of the generator list.
- **Upgrades** triple one generator's output.
- **Amplifiers** cost Aether *and* Flux and double all Aether production.
- **Condense** turns Flux straight into a lump of Aether: 30 seconds of production for
  10 Flux. Each condense in a run costs 1.5x more Flux than the last, and the count resets
  with the run, so a Flux stockpile buys only a logarithmic number of condenses.
- **Conduits** are permanent per-generator amplifiers: each level doubles that
  generator's Aether output and raises its Flux output ×1.15, forever.

**Secondary currencies only ever feed Aether.**

- **Resonance** is produced by **Resonators** (bought with Aether, wiped with the run)
  and is itself permanent. It buys **Harmony Upgrades**, permanent multipliers for
  Aether, Flux, Condense, Resonance and every prestige gain.
- **Stardust** (from Ascension), **Cores** (from Singularity) and **Echoes** (from
  Transcendence) are permanent multipliers on Aether production.
- **Axioms** (from Convergence) multiply *all* Aether production, and unlike the layers
  below them they are never wiped by anything.

**Echoes have a shop.** **Attunements** are bought with banked Echoes and are permanent.
The passive Echo multiplier is driven by your *lifetime* Echo total, so spending Echoes
can never weaken you — the shop is pure upside.

**Relays automate what you would do by hand.** They are one-off purchases paid for with
permanent currencies, and they never grant production. A relay will not reset a run
that is younger than `RELAY_MIN_RUN_SECONDS` (60 s), which keeps the Resonance and Echo
economies from being starved by instant resets. The Priming Relay harvests while a run
has no generators at all, so a deep reset can never leave the automation stuck at zero
income.

## The reset ladder

| Layer | Requires | Grants | Wipes | Keeps |
| --- | --- | --- | --- | --- |
| **Ascension** | 1e10 Aether this run | Stardust `(req/1e10)^0.5`, ×8 requirement per level | run | Conduits, Resonance, Harmony, Attunements, Relays, Echoes, Axioms |
| **Singularity** | 1e22 Aether this run, 100 Stardust | Cores `(req/1e22)^(1/3)`, ×1000 requirement per level | run, Stardust | Conduits, Resonance, Harmony, Attunements, Relays, Echoes, Axioms |
| **Transcendence** | 1e60 Aether this run, 1 Core | Echoes `(req/1e60)^(1/4)`, ×1e8 requirement per level | run, Stardust, Cores | Conduits, Resonance, Harmony, Attunements, Relays, Axioms, **Transcendence count** |
| **Convergence** | 1e100 lifetime Echoes | Axioms `(req/1e100)^(1/2)`, ×1e6 requirement per level | run, Stardust, Cores, Echoes | Conduits, Resonance, Harmony, Attunements, Relays, Axioms, Transcendence count |

Ascension grants Stardust that multiplies all Aether production `(1 + stardust)^2`;
Singularity does the same with Cores `(1 + cores)^3`; Transcendence multiplies by
`(1 + lifetime echoes)^4`; Convergence multiplies by `(1 + axioms)^5`.

Convergence deliberately keeps the Transcendence counter: the ladder is a permanent
record, so each Convergence costs a few *extra* ladder levels instead of replaying the
whole climb from zero.

## Design guarantees

These are enforced by `js/config.js` and covered by tests, not just by convention.

- **Every cost curve outruns its payoff, so income always stagnates.** Generator cost
  ×1.15 per unit against linear output; upgrades cost ×10 per level for ×3; amplifiers
  cost ×10 (Aether) / ×6 (Flux) for ×2; conduits cost ×12 for ×2; attunements cost ×8
  for at most ×2; Harmony Upgrades cost ×10 for at most ×1.25.
- **Prestige gains come from the threshold, never from the overshoot.** Overshooting a
  requirement grants exactly as much as touching it, so no reset can feed itself.
- **Reset layers cannot be swept, and cannot stall.** Each layer's gain exponent times
  its multiplier exponent sits in a narrow band — Ascension `0.5 × 2`, Singularity
  `1/3 × 3`, Transcendence `1/4 × 4`, Convergence `1/2 × 5`. Below the band a layer
  grinds to a halt; above it the layer sweeps every minute. The band keeps every layer
  at a steady, multi-minute cadence.
- **Numbers never break.** A `Decimal` (mantissa + nested exponent) carries the whole
  economy into googology scale; every operation is guarded so NaN and Infinity can not
  enter the game state, and saves are sanitised field by field on load.
- **Nothing is gated behind a mini-game.** Every mechanic is a purchase or a reset.

## Measured pacing

From `npm run simulate` — the real engine at the real tick rate, playing greedily with
manual purchases until the relays take over:

| Milestone | Time |
| --- | --- |
| First generator | 10 s |
| First upgrade | 2 m 40 s |
| First resonator | 4 m |
| First amplifier | 5 m 20 s |
| First conduit | 5 m 40 s |
| First relay | 7 m 20 s |
| First Ascension | 9 m 40 s |
| First Singularity | 12 m 50 s |
| First Transcendence | 29 m 0 s |
| First Attunement | 43 m 0 s |
| Every relay installed | 1 h 2 m |
| First Convergence | 1 h 35 m |
| Convergence #10 | 1 h 54 m |
| Convergence #100 | 3 h 53 m |
| Convergence #200 | 6 h 5 m |
| Convergence #400 | 10 h 29 m |
| Convergence #1000 | 23 h 40 m |

Convergence gaps: first 5 m, median 2 m, last 2 m — the cadence settles instead of
accelerating or stalling. After one simulated day the run has reached 1.001e3039
Axioms, 6.3e6181 lifetime Echoes, 6.8e3 levels in every Attunement and 4.3e64981
lifetime Aether, still climbing on every axis.

Both stagnation checks stay finite with the Horizon tier in place: 1e14 Aether of
upgrades across the ten generator tiers buys only a ×1.002 production gain (the Paradox
Engine's 50 units dominate the baseline, so this check is weak; see the open issue below),
and 1e30 Aether buys 192 Conduit levels for a ×2,106 gain (a finite step, not a new exponent).

## Open balance issue: one tier dominates

The simulated player, which buys by value per aether, never buys anything but **Spark
Collectors** for the whole game: after 1,000 Convergences it owns 91 Sparks, 60,206 Spark
Conduit levels, and no other generator at all. The cause is structural. Upgrades and Conduits
multiply a tier's *output* without changing the *price* of its next unit. A Spark unit bought
late in a run therefore produces 2^60,000 times what a fresh Coil does, for almost the same
price, so no other tier is ever the best buy. The Horizon tier is built, saved and tested, but
the optimal player never reaches it. Fixing this needs a deliberate economy change, not a
one-line tweak. Two candidate fixes were tried and measured: pricing units by upgrade level
(no change in behaviour), and pricing units by both upgrade and Conduit level (the run stalls
before the first Singularity). Both were reverted. See AUDIT.md, finding 36.

Conduit levels are logarithmic in the Aether spent (the cost grows ×12 per level), so a
late-game Conduit sits in the tens of thousands of levels rather than being swept — and
a Conduit only amplifies the generator it is attached to, so levelling the generators
you actually run is the efficient play.

## Development

```bash
npm test           # 116 unit/wiring tests
npm run simulate   # headless balance + pacing report
SIM_SECONDS=86400 npm run simulate
TRACE=1 npm run simulate   # per-Convergence trace
```

The engine (`js/engine.js`) is DOM-free and pure; `js/ui.js` only renders, `js/main.js`
only wires actions and timers. Balance lives entirely in `js/config.js`.

See [AUDIT.md](AUDIT.md) for the full code audits of all three expansion passes.
