# Aetherbound

A small, self-contained incremental game about growing one primary number — **Aether** — as far as mathematics will let it. There is no build step, dependency, puzzle, or mini-game: only production, purchases, permanent multipliers, automation, and five reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

The game saves to `localStorage` every ten seconds and on `beforeunload`. Returning players receive up to eight hours of offline progress, replayed in 30-second chunks with their automation active.

## Interface

The main navigation is deliberately limited to five workspaces:

- **Produce** — Generators, Upgrades, Amplifier, and Flux sections.
- **Permanent** — Resonance, Conduits, Attunements, and Aether Laws.
- **Automation** — every Relay in one place.
- **Resets** — the complete reset ladder, shallowest to deepest.
- **Records** — statistics, save, and hard reset.

Produce and Permanent use a second scrollable section bar instead of adding more top-level tabs. The horizontal progression strip remains a compact map of the game's major eras.

## The number-growth loop

**Active play.** **Harvest** grants 0.6 seconds of production and **Surge** grants a timed ×3. Neither is an exclusive gate; idle and active players use the same economy. When a deep permanent stack makes the first post-reset generator expensive, Harvest closes only the gap to the cheapest first unit and then returns to its normal minimum. This prevents both a zero-income deadlock and infinite scaled seeding.

**Aether remains central.**

- Ten **Generators** produce Aether and Flux. Their unit costs grow ×1.15 against linear unit output.
- **Upgrades** triple a tier for a price that grows ×10.
- **Amplifiers** spend both Aether and Flux to double all Aether.
- **Condense** converts Flux directly into 30 seconds of Aether production. Its Flux price grows ×1.5 after every use in a run, so stockpiles buy only logarithmically many conversions.
- **Resonators** are bought with Aether and produce permanent Resonance.
- **Conduits** are permanent, per-generator multipliers bought with Aether.
- **Aether Laws** spend both Aether and Axioms, explicitly keeping the primary currency in the deepest infinite upgrade system.

Upgrades and Conduits may amplify a generator tier freely through a large early-game allowance. Past that threshold, the excess stack also raises the price of that tier's future units. The surcharge asymptotically cancels the stack advantage for marginal units, so one cheap tier cannot dominate forever; all ten tiers, including Event Horizon and Paradox Engine, enter normal simulated play.

## Secondary currencies feed Aether

- **Flux** buys Amplifiers and converts directly into Aether.
- **Resonance** buys permanent Harmony multipliers for Aether and its feeder currencies.
- **Stardust**, **Cores**, **Echoes**, **Axioms**, and **Essence** all power permanent Aether multipliers.
- **Attunements** spend banked Echoes on permanent multipliers. Lifetime Echoes power the passive multiplier, so spending cannot weaken the player.
- **Aether Laws** spend banked Axioms on Aether, Flux, Resonance, Condense, or reset rewards. Lifetime Axioms in the current Essence cycle power the passive multiplier.
- **Essence** is the deepest currency. Lifetime Essence powers its multiplier even after banked Essence is spent on its Relay.

Every secondary-currency sink either multiplies Aether directly or strengthens a production/reset path that returns to Aether.

## Infinite Aether Laws

| Law | Effect per level |
| --- | --- |
| Law of Origin | ×3 Aether production |
| Law of Motion | ×2 Flux production |
| Law of Harmony | ×2 Resonance production |
| Law of Return | ×2 condensed Aether |
| Law of Recurrence | ×1.5 all reset rewards |

Every level costs Aether and Axioms. Aether cost grows ×1e30 and Axiom cost grows ×1e4 per level, while no effect grows faster than ×3. Both cost curves independently outpace every payoff, but levels remain available indefinitely at googology scale.

## Reset ladder

| Layer | Requires | Grants | Main wipe |
| --- | --- | --- | --- |
| **Ascension** | 1e10 run Aether; requirement ×8/level | Stardust `(req/1e10)^0.5` | current run |
| **Singularity** | 1e22 run Aether + 100 Stardust; requirement ×1000/level | Cores `(req/1e22)^(1/3)` | run and Stardust |
| **Transcendence** | 1e60 run Aether + 1 Core; requirement ×1e8/level | Echoes `(req/1e60)^(1/4)` | run, Stardust, Cores |
| **Convergence** | 1e100 lifetime Echoes; requirement ×1e6/level | Axioms `(req/1e100)^0.5` | Transcendence ladder and Echoes |
| **Unbinding** | 1e120 lifetime Axioms this cycle; requirement ×1e60/level | Essence `(req/1e120)^(1/5)` | every lower reset ladder, including Axioms |

All gains derive from the current requirement threshold, never from overshoot. Huge overshoots therefore cannot feed a larger reward back into the same reset. Unbinding's reward exponent and Essence multiplier exponent satisfy `(1/5) × 5 = 1`, matching reward growth to its sharply scaling requirement.

Resonance/Harmony, Conduits, Attunements, Aether Laws, and Relays survive every layer. Convergence keeps the Transcendence count so repeated Convergences add ladder levels rather than replaying the entire early climb. Unbinding deliberately restarts both Transcendence and Convergence counts, making each new Essence cycle rebuild its Axiom record.

## Relays and idle play

Relays automate exactly the purchases and resets available manually; they never invent a separate production source. Reset Relays resolve deepest-first and wait for a 60-second minimum run age, preserving time for Flux, Resonance, and purchase tracks to grow. Offline catch-up invokes the same Relay pass between simulation chunks.

The Conduit Relay buys bounded batches rather than draining all Aether. The Condense Relay preserves a large Flux reserve. The Priming Relay cannot remain trapped at zero production after a reset. The Unbinding Relay becomes available after the first manual Unbinding.

## Scaling guarantees

These invariants live in `js/config.js` and are exercised by tests:

- Generator units: ×1.15 cost against linear unit output.
- Generator Upgrades: ×10 cost against ×3 effect.
- Amplifiers: ×10 Aether and ×6 Flux costs against ×2 effect.
- Conduits: ×12 cost against ×2 Aether and ×1.15 Flux effects.
- Harmony: ×10 cost against effects no larger than ×1.25.
- Attunements: ×8 cost against effects no larger than ×2.
- Aether Laws: ×1e30 Aether and ×1e4 Axiom costs against effects no larger than ×3.
- Condense: ×1.5 Flux cost after every conversion in a run.
- Reset requirements: ×8, ×1000, ×1e8, ×1e6, and ×1e60 across the five ladders.

A mantissa-plus-nested-exponent `Decimal` carries the economy beyond ordinary scientific notation. Non-finite input is rejected, bulk purchases use bounded binary searches, timestamps are validated, and saves are migrated and sanitized field by field.

## Measured pacing

A six-hour `tools/simulate.mjs` run uses the real economy and automation loops with an active greedy purchasing policy:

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
| First Transcendence | 29 m 20 s |
| First Attunement | 44 m |
| First Event Horizon | 1 h 5 m |
| First Paradox Engine | 1 h 11 m |
| First Convergence | 1 h 38 m |
| Convergence #10 | 3 h 21 m |
| First Unbinding / Essence | 4 h 8 m |
| Second Unbinding | 5 h 45 m |

The first Convergence gap is 16 minutes; later gaps settle to a two-minute median under full automation. By six simulated hours the player has completed 101 Convergences across two Essence cycles, enacted 45 levels of every Aether Law, and used all ten generator tiers. The first deep tiers arrive before Convergence rather than remaining dead content.

Finite-budget stagnation probes remain bounded: 1e14 Aether buys 56 Upgrade levels for only ×1.002 total production in the configured probe, 1e30 Aether buys 192 Conduit levels, and paired 1e1000 Aether/Axiom budgets buy 144 Aether Law levels.

## Development

```bash
npm test                         # 133 unit, migration, UI, and wiring tests
npm run simulate                 # one simulated day (intentionally intensive)
SIM_SECONDS=21600 npm run simulate   # six simulated hours
TRACE=1 SIM_SECONDS=21600 npm run simulate
```

The engine (`js/engine.js`) is DOM-free; `js/ui.js` renders; `js/main.js` wires actions and timers. All balance constants are in `js/config.js`. See [AUDIT.md](AUDIT.md) for the complete pre/post implementation audit history.
