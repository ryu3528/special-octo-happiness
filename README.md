# Aetherbound

A small, self-contained incremental game about growing one primary number — **Aether** — as far as mathematics will let it. There is no build step, dependency, puzzle, or mini-game: only production, purchases, permanent multipliers, automation, and twelve reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

The game saves to `localStorage` every ten seconds and on `beforeunload`. Returning players receive up to eight hours of offline progress, replayed in 30-second chunks with their automation active.

## Interface

The main navigation is deliberately limited to five workspaces:

- **Produce** — Generators, Upgrades, Amplifier, and Flux sections.
- **Permanent** — Resonance, Conduits, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, and Continuum Canons.
- **Automation** — every Relay in one place.
- **Resets** — the complete reset ladder, shallowest to deepest.
- **Records** — statistics, save, and hard reset.

Produce and Permanent use a second scrollable section bar instead of adding more top-level tabs. The horizontal progression strip remains a compact map of the game's major eras.

## The number-growth loop

**Active play.** **Harvest** grants 0.6 seconds of production and **Surge** grants a timed ×3. Neither is an exclusive gate; idle and active players use the same economy. When a deep permanent stack makes the first post-reset generator expensive, Harvest closes only the gap to the cheapest first unit and then returns to its normal minimum. This prevents both a zero-income deadlock and infinite scaled seeding.

**Aether remains central.**

- Eighteen **Generators** produce Aether and Flux. Their unit costs grow ×1.15 against linear unit output.
- **Upgrades** triple a tier for a price that grows ×10.
- **Amplifiers** spend both Aether and Flux to double all Aether.
- **Condense** converts Flux directly into 30 seconds of Aether production. Its Flux price grows ×1.5 after every use in a run, so stockpiles buy only logarithmically many conversions.
- **Resonators** are bought with Aether and produce permanent Resonance.
- **Conduits** are permanent, per-generator multipliers bought with Aether.
- **Aether Laws** spend both Aether and Axioms, explicitly keeping the primary currency in an infinite upgrade system.
- **Aeon Edicts** and **Luminary Accords** spend both Aether and their banked reset currencies, so the primary currency remains part of the deep shops.
- **Zenith Decrees** spend both Aether and banked Zeniths.
- **Eternity Doctrines** spend both Aether and banked Eternities, keeping Aether central even at the deepest shop.
- **Infinitude Tenets** spend both Aether and banked Infinitudes, keeping the primary currency central at the newest depth.
- **Continuum Canons** spend both Aether and banked Continuums, keeping the primary currency central at the deepest shop in the game.

Upgrades and Conduits may amplify a generator tier freely through a large early-game allowance. Past that threshold, the excess stack also raises the price of that tier's future units. The surcharge asymptotically cancels the stack advantage for marginal units, so one cheap tier cannot dominate forever; all twenty tiers, including the transfinite, boundless and Continuum pairs, enter normal simulated play.

## Secondary currencies feed Aether

- **Flux** buys Amplifiers and converts directly into Aether.
- **Resonance** buys permanent Harmony multipliers for Aether and its feeder currencies.
- **Stardust**, **Cores**, **Echoes**, **Axioms**, **Essence**, and **Novae** all power permanent Aether multipliers.
- **Attunements** spend banked Echoes on permanent multipliers. Lifetime Echoes power the passive multiplier, so spending cannot weaken the player.
- **Aether Laws** spend banked Axioms on Aether, Flux, Resonance, Condense, or reset rewards. Lifetime Axioms in the current Essence cycle power the passive multiplier.
- **Vows** spend banked Essence on permanent multipliers. Lifetime Essence powers its multiplier even after banked Essence is spent.
- **Novae** power permanent Aether multipliers. Lifetime Novae keep that multiplier active after banked Novae buy the Realization Relay.
- **Aeons** power permanent Aether multipliers. Lifetime Aeons keep that multiplier active after banked Aeons buy Edicts and the Confluence Relay.
- **Luminaries** power the Apotheosis cycle. Lifetime Luminaries power their multiplier forever; banked Luminaries buy Accords and the Apotheosis Relay.
- **Zeniths** power a tenth-power Aether multiplier forever; banked Zeniths buy Decrees and the Zenith Relay.
- **Eternities** power an eleventh-power Aether multiplier forever; banked Eternities buy Doctrines and the Eternity Relay.
- **Infinitudes** power a twelfth-power Aether multiplier forever; banked Infinitudes buy Tenets and the Infinitude Relay.
- **Continuums** are the deepest currency. Lifetime Continuums power a thirteenth-power Aether multiplier forever; banked Continuums buy Canons and the Continuum Relay.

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

## Infinite Vows

| Vow | Effect per level |
| --- | --- |
| Vow of Abundance | ×2 Aether production |
| Vow of Current | ×1.8 Flux production |
| Vow of Harmony | ×1.7 Resonance production |
| Vow of Return | ×1.7 condensed Aether |
| Vow of Recurrence | ×1.5 all reset rewards |
| Vow of Equilibrium | ×1.25 Nova gain |

Vows are the Essence shop unlocked by the first Unbinding. Each level costs banked Essence at ×100 the previous level while no effect grows faster than ×2, so the shop always stagnates — and spending never weakens the player, because the lifetime Essence total keeps driving its multiplier.

## Infinite Aeon Edicts

| Edict | Effect per level |
| --- | --- |
| Edict of Abundance | ×2 Aether production |
| Edict of Current | ×1.8 Flux production |
| Edict of Harmony | ×1.7 Resonance production |
| Edict of Return | ×1.7 condensed Aether |
| Edict of Ascent | ×1.6 Stardust gain |
| Edict of Echo | ×1.5 Echo gain |

Edicts are the Aether-and-Aeon shop unlocked by the first Confluence. Every level costs Aether and banked Aeons; lifetime Aeons keep driving the passive multiplier, so spending cannot weaken the player. Aether cost grows ×1e30 and Aeon cost grows ×1e12 per level while no effect grows faster than ×2. Both price curves outpace every payoff, and every effect returns to Aether directly or through an existing feeder currency.

## Infinite Luminary Accords

| Accord | Effect per level |
| --- | --- |
| Accord of Abundance | ×2 Aether production |
| Accord of Current | ×1.8 Flux production |
| Accord of Harmony | ×1.7 Resonance production |
| Accord of Return | ×1.7 condensed Aether |
| Accord of Recurrence | ×1.5 all reset rewards |
| Accord of Ascent | ×1.6 Aeon gain |

Accords are the Aether-and-Luminary shop unlocked by the first Apotheosis. Every level costs Aether and banked Luminaries; lifetime Luminaries keep driving the passive multiplier, so spending cannot weaken the player. Aether cost grows ×1e30 and Luminary cost grows ×1e12 per level while no effect grows faster than ×2. Both price curves outpace every payoff, and every effect returns to Aether directly or through an existing feeder/reset path — the Accord of Ascent strengthens the Aeon cycle that feeds the Aether multiplier.

## Infinite Zenith Decrees

| Decree | Effect per level |
| --- | --- |
| Decree of Origin | ×2 Aether production |
| Decree of Current | ×1.8 Flux production |
| Decree of Harmony | ×1.7 Resonance production |
| Decree of Return | ×1.7 condensed Aether |
| Decree of Recurrence | ×1.5 all reset rewards |
| Decree of Radiance | ×1.6 Luminary gain |

Decrees are the deepest Aether-and-Zenith shop unlocked by the first Zenith. Every level costs Aether and banked Zeniths; lifetime Zeniths keep driving the tenth-power Aether multiplier, so spending cannot weaken the player. Aether cost grows ×1e36 and Zenith cost grows ×1e18 per level while no effect grows faster than ×2. Both price curves outpace every payoff; Radiance strengthens the Luminary cycle that feeds the Zenith requirement.

## Infinite Eternity Doctrines

| Doctrine | Effect per level |
| --- | --- |
| Doctrine of Abundance | ×2 Aether production |
| Doctrine of Current | ×1.8 Flux production |
| Doctrine of Harmony | ×1.7 Resonance production |
| Doctrine of Return | ×1.7 condensed Aether |
| Doctrine of Recurrence | ×1.5 all reset rewards |
| Doctrine of Radiance | ×1.6 Zenith gain |

Doctrines are the deepest Aether-and-Eternity shop unlocked by the first Eternity. Every level costs Aether and banked Eternities; lifetime Eternities keep driving the eleventh-power Aether multiplier, so spending cannot weaken the player. Aether cost grows ×1e42 and Eternity cost grows ×1e24 per level while no effect grows faster than ×2. Both price curves outpace every payoff; Radiance strengthens the Zenith cycle that feeds the Eternity requirement.

## Infinite Infinitude Tenets

| Tenet | Effect per level |
| --- | --- |
| Tenet of Abundance | ×2 Aether production |
| Tenet of Current | ×1.8 Flux production |
| Tenet of Harmony | ×1.7 Resonance production |
| Tenet of Return | ×1.7 condensed Aether |
| Tenet of Recurrence | ×1.5 all reset rewards |
| Tenet of Radiance | ×1.6 Eternity gain |

Tenets are the Aether-and-Infinitude shop unlocked by the first Infinitude. Every level costs Aether and banked Infinitudes; lifetime Infinitudes keep driving the twelfth-power Aether multiplier, so spending cannot weaken the player. Aether cost grows ×1e48 and Infinitude cost grows ×1e30 per level while no effect grows faster than ×2. Both price curves outpace every payoff. Radiance strengthens the Eternity cycle that feeds the Infinitude requirement. Prices beyond the JavaScript numeric range are stored as decimal strings and parsed by `Decimal`, never as `Infinity`.

## Infinite Continuum Canons

| Canon | Effect per level |
| --- | --- |
| Canon of Origin | ×2 Aether production |
| Canon of Current | ×1.8 Flux production |
| Canon of Harmony | ×1.7 Resonance production |
| Canon of Return | ×1.7 condensed Aether |
| Canon of Recurrence | ×1.5 all reset rewards |
| Canon of Continuance | ×1.6 Continuum gain |

Canons are the Aether-and-Continuum shop unlocked by the first Continuum. Every level costs Aether and banked Continuums; lifetime Continuums keep driving the thirteenth-power Aether multiplier, so spending cannot weaken the player. Aether cost grows ×1e54 and Continuum cost grows ×1e36 per level while no effect grows faster than ×2. Both price curves outpace every payoff, and every effect returns to Aether directly or through an existing feeder/reset path — Continuance strengthens the Continuum cycle itself.

## Reset ladder

| Layer | Requires | Grants | Main wipe |
| --- | --- | --- | --- |
| **Ascension** | 1e10 run Aether; requirement ×8/level | Stardust `(req/1e10)^0.5` | current run |
| **Singularity** | 1e22 run Aether + 100 Stardust; requirement ×1000/level | Cores `(req/1e22)^(1/3)` | run and Stardust |
| **Transcendence** | 1e60 run Aether + 1 Core; requirement ×1e8/level | Echoes `(req/1e60)^(1/4)` | run, Stardust, Cores |
| **Convergence** | 1e100 lifetime Echoes; requirement ×1e6/level | Axioms `(req/1e100)^0.5` | Transcendence ladder and Echoes |
| **Unbinding** | 1e120 lifetime Axioms this cycle; requirement ×1e60/level | Essence `(req/1e120)^(1/5)` | every lower reset ladder, including Axioms |
| **Realization** | 1e30 lifetime Essence; requirement ×1e36/level | Novae `(req/1e30)^(1/6)` | every lower ladder, including the Essence cycle |
| **Confluence** | 1e28 lifetime Novae; requirement ×1e36/level | Aeons `(req/1e28)^(1/8)` | every lower ladder, including the Nova cycle |
| **Apotheosis** | 1e6 lifetime Aeons; requirement ×1e36/level | Luminaries `(req/1e6)^(1/9)` | every lower ladder, including the Aeon cycle |
| **Zenith** | 1e24 lifetime Luminaries; requirement ×1e48/level | Zeniths `(req/1e24)^(1/10)` | every lower ladder, including the Luminary cycle |
| **Eternity** | 1e24 lifetime Zeniths; requirement ×1e60/level | Eternities `(req/1e24)^(1/11)` | every lower ladder, including the Zenith cycle |
| **Infinitude** | 1e24 lifetime Eternities; requirement ×1e72/level | Infinitudes `(req/1e24)^(1/12)` | every lower ladder, including the Eternity cycle |
| **Continuum** | 1e24 lifetime Infinitudes; requirement ×1e90/level | Continuums `(req/1e24)^(1/13)` | every lower ladder, including the Infinitude cycle |

All gains derive from the current requirement threshold, never from overshoot. Huge overshoots therefore cannot feed a larger reward back into the same reset. Unbinding's reward exponent and Essence multiplier exponent satisfy `(1/5) × 5 = 1`, Realization's satisfy `(1/6) × 6 = 1`, Confluence's satisfy `(1/8) × 8 = 1`, Apotheosis's satisfy `(1/9) × 9 = 1`, Zenith's satisfy `(1/10) × 10 = 1`, Eternity's satisfy `(1/11) × 11 = 1`, Infinitude's satisfy `(1/12) × 12 = 1`, and Continuum's satisfy `(1/13) × 13 = 1`, matching reward growth to each sharply scaling requirement.

Resonance/Harmony, Conduits, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, Continuum Canons, and Relays survive every layer. Convergence keeps the Transcendence count so repeated Convergences add ladder levels rather than replaying the entire early climb. Unbinding deliberately restarts both Transcendence and Convergence counts, making each new Essence cycle rebuild its Axiom record. Realization restarts every ladder below it, including Essence, so each new Nova cycle must re-earn its way up the full reset stack. Confluence restarts every ladder below it, including Novae, while banked and lifetime Aeons and the Edict shop remain permanent. Apotheosis restarts every ladder below it, including the Aeon cycle, while banked and lifetime Luminaries and the Accord shop remain permanent. Zenith restarts every ladder below it, including the Luminary cycle, while banked and lifetime Zeniths and the Decree shop remain permanent. Eternity restarts every ladder below it, including the Zenith cycle, while banked and lifetime Eternities and the Doctrine shop remain permanent. Infinitude restarts every ladder below it, including the Eternity cycle, while banked and lifetime Infinitudes and the Tenet shop remain permanent. Continuum restarts every ladder below it, including the Infinitude cycle, while banked and lifetime Continuums and the Canon shop remain permanent.

## Relays and idle play

Relays automate exactly the purchases and resets available manually; they never invent a separate production source. Reset Relays resolve deepest-first and wait for a 60-second minimum run age, preserving time for Flux, Resonance, and purchase tracks to grow. Offline catch-up invokes the same Relay pass between simulation chunks.

The Conduit Relay buys bounded batches rather than draining all Aether. The Condense Relay preserves a large Flux reserve. The Priming Relay cannot remain trapped at zero production after a reset. The Unbinding Relay becomes available after the first manual Unbinding, the Realization Relay after the first manual Realization, the Confluence Relay after the first manual Confluence, the Apotheosis Relay after the first manual Apotheosis, the Zenith Relay after the first manual Zenith, and the Eternity Relay after the first manual Eternity. The Infinitude Relay becomes available after the first manual Infinitude, and the Continuum Relay after the first manual Continuum. Reset Relays still resolve deepest-first, with Continuum above Infinitude above Eternity above Zenith.

The **Steward Relay** (2e6 banked Echoes) automates the permanent shops themselves: one level per pass in each currency-only shop (Harmony, Attunements, Vows) and at most one Aether-priced level per pass across Aether Laws, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets and Continuum Canons, and only while 95% of the run's Aether stays available for generators and conduits. It refuses any purchase that would leave the banked balance below the price of the next unowned relay in that currency, so buying the Steward can never make an earlier relay unreachable. It spends the same stagnating budgets a player would spend by hand; it never invents a purchase.

## Scaling guarantees

These invariants live in `js/config.js` and are exercised by tests:

- Generator units: ×1.15 cost against linear unit output.
- Generator Upgrades: ×10 cost against ×3 effect.
- Amplifiers: ×10 Aether and ×6 Flux costs against ×2 effect.
- Conduits: ×12 cost against ×2 Aether and ×1.15 Flux effects.
- Harmony: ×10 cost against effects no larger than ×1.25.
- Attunements: ×8 cost against effects no larger than ×2.
- Aether Laws: ×1e30 Aether and ×1e4 Axiom costs against effects no larger than ×3.
- Vows: ×100 Essence cost against effects no larger than ×2.
- Aeon Edicts: ×1e30 Aether and ×1e12 Aeon costs against effects no larger than ×2.
- Luminary Accords: ×1e30 Aether and ×1e12 Luminary costs against effects no larger than ×2.
- Zenith Decrees: ×1e36 Aether and ×1e18 Zenith costs against effects no larger than ×2.
- Eternity Doctrines: ×1e42 Aether and ×1e24 Eternity costs against effects no larger than ×2.
- Infinitude Tenets: ×1e48 Aether and ×1e30 Infinitude costs against effects no larger than ×2.
- Continuum Canons: ×1e54 Aether and ×1e36 Continuum costs against effects no larger than ×2.
- Condense: ×1.5 Flux cost after every conversion in a run.
- Reset requirements: ×8, ×1000, ×1e8, ×1e6, ×1e60, ×1e36, ×1e36, ×1e36, ×1e48, ×1e60, ×1e72, and ×1e90 across the twelve ladders.

A mantissa-plus-nested-exponent `Decimal` carries the economy beyond ordinary scientific notation. Non-finite input is rejected, bulk purchases use bounded binary searches, timestamps are validated, and saves are migrated and sanitized field by field.

## Measured pacing

A 24-hour `tools/simulate.mjs` run uses the real economy and automation loops with an active greedy purchasing policy. The deep rows below come from the same script run for five days, because those layers are deliberately slower than a day:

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
| First Paradox Engine | 1 h 12 m |
| First Recursion Spire | 1 h 15 m |
| First Omega Bloom | 1 h 17 m |
| First Ascendant Forge | 1 h 20 m |
| First Infinite Loom | 1 h 22 m |
| First Aleph Cascade | 1 h 23 m |
| First Absolute Monolith | 1 h 26 m |
| First Ouroboros Reactor | 1 h 26 m |
| First Boundless Spire | 1 h 28 m |
| First Continuum Anchor | 1 h 29 m |
| First Aetherbound Nexus | 1 h 30 m |
| First Convergence | 1 h 38 m |
| Convergence #10 | 3 h 25 m |
| First Unbinding / Essence | 4 h 15 m |
| First Vow | 4 h 15 m |
| Second Unbinding | 5 h 52 m |
| First Realization / Novae | 7 h 53 m |
| Second Unbinding cycle rebuild | 14 h 45 m |
| Second Realization | 17 h 32 m |
| First Confluence / Aeons | 17 h 32 m |
| First Aeon Edict | 17 h 32 m |
| First Apotheosis / Luminaries | 17 h 32 m |
| First Luminary Accord | 17 h 32 m |
| First Zenith / Zeniths | 85 h 50 m |
| First Eternity / Eternities | 85 h 50 m |
| First Infinitude / Infinitudes | 85 h 50 m |
| First Continuum / Continuums | 85 h 50 m |

The first Convergence gap is 18 minutes; later gaps settle to a two-minute median under full automation. By 24 simulated hours the run reaches 824 Convergences, five Unbinding milestones, two Realizations, one Confluence, and one Apotheosis, with 90 levels of every Aether Law, two levels of every Aeon Edict, and two levels of every Luminary Accord at the end. All twenty generator tiers are used. The transfinite pair lands just after the Loom (1 h 23 m and 1 h 26 m), the Ouroboros/Boundless pair follows at 1 h 26 m and 1 h 28 m, and the Continuum pair lands at 1 h 29 m and 1 h 30 m; the first Convergence remains at 1 h 38 m. The Steward Relay comes online at the `2e6` Echo mark and levels every permanent shop from then on. These purchases cause only a small later-pacing shift (the first Unbinding is 4 h 15 m rather than 4 h 14 m), while each Realization still rebuilds the ladder beneath it. A 48-hour run continues the same loop without a wall: 1,818 Convergences, four Unbindings, two Realizations and two Confluences (the second at 28 h 35 m), every value finite, and the second Confluence costs a longer rebuild than the first — the intended soft slowdown, not a stall. Zenith, Eternity, Infinitude and Continuum sit beyond the first day on purpose: their first gates are lifetime `1e24` Luminaries, Zeniths, Eternities and Infinitudes respectively, and each of those counts only exists once the layer beneath it has produced for a while. They are patient targets — but they are reachable. A five-day run climbed the whole ladder: Zenith, Eternity, Infinitude and Continuum all opened at 85 h 50 m as one breakthrough (the deep entry gates share the same `1e24` floor, so once the permanent multipliers are large enough a single deep reward clears all four at once — AUDIT finding 91 explains why that cascade is a one-off breakthrough rather than repeatable sweeping), the first Decree, Doctrine, Tenet and Canon landed within the hour after, all twenty relays (including the Continuum and Steward Relays) were installed, and 5,141 Convergences ran by the close. The deeper shops then level slowly — three Decree levels, two Doctrine, Tenet and Canon levels by then — exactly the soft slowdown the price curves are built for.

Finite-budget stagnation probes remain bounded: 1e14 Aether buys 56 Upgrade levels without a measurable production ratio change in the configured probe, 1e30 Aether buys 217 Conduit levels, paired 1e1000 Aether/Axiom budgets buy 143 Aether Law levels, a 1e1000 Essence budget buys 2,996 Vow levels across the six tracks, paired 1e1000 Aether/Aeon budgets buy 181 Aeon Edict levels, paired 1e1000 Aether/Luminary budgets buy 179 Luminary Accord levels, paired 1e1000 Aether/Zenith budgets buy 135 Zenith Decree levels, paired 1e1000 Aether/Eternity budgets buy 105 Eternity Doctrine levels after the overflow repair, paired 1e1000 Aether/Infinitude budgets buy 77 Infinitude Tenet levels, and paired 1e1000 Aether/Continuum budgets buy 58 Continuum Canon levels.

## Development

```bash
npm test                         # 291 unit, migration, UI, and wiring tests
npm run simulate                 # one simulated day (intentionally intensive)
SIM_SECONDS=21600 npm run simulate   # six simulated hours
TRACE=1 SIM_SECONDS=21600 npm run simulate
```

The engine (`js/engine.js`) is DOM-free; `js/ui.js` renders; `js/main.js` wires actions and timers. All balance constants are in `js/config.js`. See [AUDIT.md](AUDIT.md) for the complete pre/post implementation audit history.
