# Aetherbound

A small, self-contained incremental game about growing one primary number — **Aether** — as far as mathematics will let it. There is no build step, dependency, puzzle, or mini-game: only production, purchases, permanent multipliers, automation, and eighteen reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

The game saves to `localStorage` every ten seconds and on `beforeunload`. Returning players receive up to eight hours of offline progress, replayed in 30-second chunks with their automation active. A live frame that was suspended (a backgrounded tab, a sleeping laptop) is replayed the same way, so a resumed tab can never bank hours of production that no relay was allowed to spend.

## Interface

The main navigation is deliberately limited to five workspaces:

- **Produce** — Generators, Upgrades, Amplifier, and Flux sections.
- **Permanent** — Resonance, Conduits, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, Paragon Sigils, Apex Seals, Ultima Mandates, Pinnacle Crests, Summit Crowns, Horizon Mirrors, and Eschaton Verdicts.
- **Automation** — every Relay in one place.
- **Resets** — the complete reset ladder, shallowest to deepest.
- **Records** — statistics, save, and hard reset.

Produce and Permanent use a second scrollable section bar instead of adding more top-level tabs. The horizontal progression strip remains a compact map of the game's major eras.

## The number-growth loop

**Active play.** **Harvest** grants 0.6 seconds of production and **Surge** grants a timed ×3. Neither is an exclusive gate; idle and active players use the same economy. When a deep permanent stack makes the first post-reset generator expensive, Harvest closes only the gap to the cheapest first unit and then returns to its normal minimum. This prevents both a zero-income deadlock and infinite scaled seeding.

**Aether remains central.**

- Twenty-eight **Generators** produce Aether and Flux. Their unit costs grow ×1.15 against linear unit output.
- Every 25 units of a tier doubles that tier's **count milestone** threshold (25, 50, 100, …), and each milestone reached multiplies that tier's output ×1.25. The exponential unit price still outruns the milestone power law, so the marginal value of a unit keeps falling.
- **Upgrades** triple a tier for a price that grows ×10.
- **Amplifiers** spend both Aether and Flux to double all Aether.
- **Condense** converts Flux directly into 30 seconds of Aether production. Its Flux price grows ×1.5 after every use in a run, so stockpiles buy only logarithmically many conversions.
- **Resonators** are bought with Aether and produce permanent Resonance; their ten tiers reach from the first minutes to the deep ladder.
- **Conduits** are permanent, per-generator multipliers bought with Aether.
- **Aether Laws** spend both Aether and Axioms, explicitly keeping the primary currency in an infinite upgrade system.
- **Aeon Edicts** and **Luminary Accords** spend both Aether and their banked reset currencies, so the primary currency remains part of the deep shops.
- **Zenith Decrees** spend both Aether and banked Zeniths.
- **Eternity Doctrines** spend both Aether and banked Eternities, keeping Aether central even at the deepest shop.
- **Infinitude Tenets** spend both Aether and banked Infinitudes, keeping the primary currency central at the newest depth.
- **Paragon Sigils** spend both Aether and banked Paragons.
- **Apex Seals** spend both Aether and banked Apexes, keeping the primary currency central even at the deepest shop.
- **Ultima Mandates** spend both Aether and banked Ultimates, keeping the primary currency central at the newest depth.
- **Pinnacle Crests** spend both Aether and banked Pinnacles, keeping the primary currency central at the newest depth.
- **Summit Crowns** spend both Aether and banked Summits, keeping the primary currency central at the newest depth.
- **Horizon Mirrors** spend both Aether and banked Horizons, keeping the primary currency central at the newest depth.
- **Eschaton Verdicts** spend both Aether and banked Eschatons, keeping the primary currency central at the deepest shop.

Upgrades and Conduits may amplify a generator tier freely through a large early-game allowance. Past that threshold, the excess stack also raises the price of that tier's future units. The surcharge asymptotically cancels the stack advantage for marginal units, so one cheap tier cannot dominate forever; all twenty-eight tiers, including the transfinite, boundless, apex, ultima, summit, horizon, and eschaton pairs, enter normal simulated play.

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
- **Paragons** power a thirteenth-power Aether multiplier forever; banked Paragons buy Sigils and the Paragon Relay.
- **Apexes** power a fourteenth-power Aether multiplier forever; banked Apexes buy Seals and the Apex Relay.
- **Ultimates** power a fifteenth-power Aether multiplier forever; banked Ultimates buy Mandates and the Ultima Relay.
- **Pinnacles** power a sixteenth-power Aether multiplier forever; banked Pinnacles buy Crests and the Pinnacle Relay.
- **Summits** power a seventeenth-power Aether multiplier forever; banked Summits buy Crowns and the Summit Relay.
- **Horizons** power an eighteenth-power Aether multiplier forever; banked Horizons buy Mirrors and the Horizon Relay.
- **Eschatons** are the deepest currency. Lifetime Eschatons power a nineteenth-power Aether multiplier forever; banked Eschatons buy Verdicts and the Eschaton Relay.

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

## Infinite Paragon Sigils

The twelfth reset layer, **Paragon**, sits above Infinitude. It is gated by the lifetime Infinitudes of the current cycle, grants permanent Paragons, and restarts every lower ladder. Lifetime Paragons power a thirteenth-power Aether multiplier. Paragon Sigils are the Aether-and-Paragon shop: six tracks (Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7 condensed Aether, Recurrence ×1.5 every reset reward, Perpetuity ×1.6 Infinitude gain). Each level costs ×1e54 Aether and ×1e36 Paragons, so every track stagnates. Every track feeds Aether directly or through a production or reset path. The Paragon Relay sits at the deepest end of the relay order and waits for the usual 60-second run-age floor.

## Infinite Apex Seals

The thirteenth reset layer, **Apex**, sits above Paragon. It is gated by the lifetime Paragons of the current cycle, grants permanent Apexes, and restarts every lower ladder. Lifetime Apexes power a fourteenth-power Aether multiplier. Apex Seals are the Aether-and-Apex shop: six tracks (Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7 condensed Aether, Recurrence ×1.5 every reset reward, Supremacy ×1.6 Paragon gain). Each level costs ×1e60 Aether and ×1e42 Apexes, so every track stagnates. Every track feeds Aether directly or through a production or reset path. The Apex Relay sits at the deepest end of the relay order and waits for the usual 60-second run-age floor.

## Infinite Ultima Mandates

The fourteenth reset layer, **Ultima**, sits above Apex. It is gated by the lifetime Apexes of the current cycle, grants permanent Ultimates, and restarts every lower ladder. Lifetime Ultimates power a fifteenth-power Aether multiplier. Ultima Mandates are the Aether-and-Ultima shop: six tracks (Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7 condensed Aether, Recurrence ×1.5 every reset reward, Apex ×1.6 Apex gain). Each level costs ×1e66 Aether and ×1e48 Ultimates, so every track stagnates. Every track feeds Aether directly or through a production or reset path. The Ultima Relay sits at the deepest end of the relay order and waits for the usual 60-second run-age floor.

## Infinite Pinnacle Crests

The fifteenth reset layer, **Pinnacle**, sits above Ultima. It is gated by the
lifetime Ultimates of the current cycle, grants permanent Pinnacles, and
restarts every lower ladder. Lifetime Pinnacles power a sixteenth-power Aether
multiplier. Pinnacle Crests are the Aether-and-Pinnacle shop: six tracks
(Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7
condensed Aether, Recurrence ×1.5 every reset reward, Ascendancy ×1.6 Ultima
gain). Each level costs ×1e72 Aether and ×1e54 Pinnacles — each continuing the
previous deep shops' +6 exponent step — so every track stagnates. Every track
feeds Aether directly or through a production or reset path: Ascendancy
strengthens the Ultima reward the Pinnacle requirement is read from. The
Pinnacle Relay sits at the deepest end of the relay order and waits for the
usual 60-second run-age floor.

## Infinite Summit Crowns

The sixteenth reset layer, **Summit**, sits above Pinnacle. It is gated by the
lifetime Pinnacles of the current cycle, grants permanent Summits, and
restarts every lower ladder. Lifetime Summits power a seventeenth-power Aether
multiplier. Summit Crowns are the Aether-and-Summit shop: six tracks
(Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7
condensed Aether, Recurrence ×1.5 every reset reward, Pinnacle ×1.6 Pinnacle
gain). Each level costs ×1e78 Aether and ×1e60 Summits — each continuing the
previous deep shops' +6 exponent step — so every track stagnates. Every track
feeds Aether directly or through a production or reset path: the Pinnacle
track strengthens the Pinnacle reward the Summit requirement is read from. The
Summit Relay sits at the deepest end of the relay order and waits for the
usual 60-second run-age floor.

## Infinite Eschaton Verdicts

The eighteenth reset layer, **Eschaton**, sits above Horizon. It is gated by the
lifetime Horizons of the current cycle, grants permanent Eschatons, and
restarts every lower ladder. Lifetime Eschatons power a nineteenth-power Aether
multiplier. Eschaton Verdicts are the Aether-and-Eschaton shop: six tracks
(Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7
condensed Aether, Recurrence ×1.5 every reset reward, Horizon ×1.6 Horizon
gain). Each level costs ×1e90 Aether and ×1e72 Eschatons — each continuing the
previous deep shops' +6 exponent step — so every track stagnates. Every track
feeds Aether directly or through a production or reset path: the Horizon track
strengthens the Horizon reward the Eschaton requirement is read from. The
Eschaton Relay sits at the deepest end of the relay order and waits for the
usual 60-second run-age floor.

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
| **Paragon** | 1e8 lifetime Infinitudes; requirement ×1e96/level | Paragons `(req/1e8)^(1/13)` | every lower ladder, including the Infinitude cycle |
| **Apex** | 1e24 lifetime Paragons; requirement ×1e120/level | Apexes `(req/1e24)^(1/14)` | every lower ladder, including the Paragon cycle |
| **Ultima** | 1e24 lifetime Apexes; requirement ×1e144/level | Ultimates `(req/1e24)^(1/15)` | every lower ladder, including the Apex cycle |
| **Pinnacle** | 1e24 lifetime Ultimates; requirement ×1e168/level | Pinnacles `(req/1e24)^(1/16)` | every lower ladder, including the Ultima cycle |
| **Summit** | 1e24 lifetime Pinnacles; requirement ×1e192/level | Summits `(req/1e24)^(1/17)` | every lower ladder, including the Pinnacle cycle |
| **Horizon** | 1e24 lifetime Summits; requirement ×1e216/level | Horizons `(req/1e24)^(1/18)` | every lower ladder, including the Summit cycle |
| **Eschaton** | 1e24 lifetime Horizons; requirement ×1e240/level | Eschatons `(req/1e24)^(1/19)` | every lower ladder, including the Horizon cycle |

All gains derive from the current requirement threshold, never from overshoot. Huge overshoots therefore cannot feed a larger reward back into the same reset. Unbinding's reward exponent and Essence multiplier exponent satisfy `(1/5) × 5 = 1`, Realization's satisfy `(1/6) × 6 = 1`, Confluence's satisfy `(1/8) × 8 = 1`, Apotheosis's satisfy `(1/9) × 9 = 1`, Zenith's satisfy `(1/10) × 10 = 1`, Eternity's satisfy `(1/11) × 11 = 1`, and Infinitude's satisfy `(1/12) × 12 = 1`, Paragon's satisfy `(1/13) × 13 = 1`, Apex's satisfy `(1/14) × 14 = 1`, Ultima's satisfy `(1/15) × 15 = 1`, Pinnacle's satisfy `(1/16) × 16 = 1`, Summit's satisfy `(1/17) × 17 = 1`, Horizon's satisfy `(1/18) × 18 = 1`, and Eschaton's satisfy `(1/19) × 19 = 1`, matching reward growth to each sharply scaling requirement.

Resonance/Harmony, Conduits, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, Paragon Sigils, Apex Seals, Ultima Mandates, Pinnacle Crests, Summit Crowns, Horizon Mirrors, Eschaton Verdicts, and Relays survive every layer. Convergence keeps the Transcendence count so repeated Convergences add ladder levels rather than replaying the entire early climb. Unbinding deliberately restarts both Transcendence and Convergence counts, making each new Essence cycle rebuild its Axiom record. Realization restarts every ladder below it, including Essence, so each new Nova cycle must re-earn its way up the full reset stack. Confluence restarts every ladder below it, including Novae, while banked and lifetime Aeons and the Edict shop remain permanent. Apotheosis restarts every ladder below it, including the Aeon cycle, while banked and lifetime Luminaries and the Accord shop remain permanent. Zenith restarts every ladder below it, including the Luminary cycle, while banked and lifetime Zeniths and the Decree shop remain permanent. Eternity restarts every ladder below it, including the Zenith cycle, while banked and lifetime Eternities and the Doctrine shop remain permanent. Infinitude restarts every ladder below it, including the Eternity cycle, while banked and lifetime Infinitudes and the Tenet shop remain permanent. Paragon restarts every ladder below it, including the Infinitude cycle, while banked and lifetime Paragons and the Sigil shop remain permanent. Apex restarts every ladder below it, including the Paragon cycle, while banked and lifetime Apexes and the Seal shop remain permanent. Ultima restarts every ladder below it, including the Apex cycle, while banked and lifetime Ultimates and the Mandate shop remain permanent. Pinnacle restarts every ladder below it, including the Ultima cycle, while banked and lifetime Pinnacles and the Crest shop remain permanent. Summit restarts every ladder below it, including the Pinnacle cycle, while banked and lifetime Summits and the Crown shop remain permanent. Horizon restarts every ladder below it, including the Summit cycle, while banked and lifetime Horizons and the Mirror shop remain permanent. Eschaton restarts every ladder below it, including the Horizon cycle, while banked and lifetime Eschatons and the Verdict shop remain permanent.

## Relays and idle play

Relays automate exactly the purchases and resets available manually; they never invent a separate production source. Reset Relays resolve deepest-first and wait for a 60-second minimum run age, preserving time for Flux, Resonance, and purchase tracks to grow. Offline catch-up invokes the same Relay pass between simulation chunks.

The Conduit Relay buys bounded batches rather than draining all Aether. The Condense Relay preserves a large Flux reserve. The Priming Relay cannot remain trapped at zero production after a reset. The Unbinding Relay becomes available after the first manual Unbinding, the Realization Relay after the first manual Realization, the Confluence Relay after the first manual Confluence, the Apotheosis Relay after the first manual Apotheosis, the Zenith Relay after the first manual Zenith, and the Eternity Relay after the first manual Eternity. The Infinitude Relay becomes available after the first manual Infinitude. Reset Relays still resolve deepest-first, with Eschaton above Horizon above Summit above Pinnacle above Ultima above Apex above Paragon above Infinitude above Eternity above Zenith. The Paragon Relay becomes available after the first manual Paragon, the Apex Relay becomes available after the first manual Apex, the Ultima Relay becomes available after the first manual Ultima, the Pinnacle Relay becomes available after the first manual Pinnacle, the Summit Relay becomes available after the first manual Summit, the Horizon Relay after the first manual Horizon, and the Eschaton Relay after the first manual Eschaton. A ready deeper reset always blocks every shallower automatic reset while its own relay is still missing.

## Scaling guarantees

These invariants live in `js/config.js` and are exercised by tests:

- Generator units: ×1.15 cost against linear unit output.
- Generator milestones: ×1.25 per doubling of the unit count from 25 (a power law the exponential unit price outruns at every count).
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
- Paragon Sigils: ×1e54 Aether and ×1e36 Paragon costs against effects no larger than ×2.
- Apex Seals: ×1e60 Aether and ×1e42 Apex costs against effects no larger than ×2.
- Ultima Mandates: ×1e66 Aether and ×1e48 Ultima costs against effects no larger than ×2.
- Pinnacle Crests: ×1e72 Aether and ×1e54 Pinnacle costs against effects no larger than ×2.
- Summit Crowns: ×1e78 Aether and ×1e60 Summit costs against effects no larger than ×2.
- Horizon Mirrors: ×1e84 Aether and ×1e66 Horizon costs against effects no larger than ×2.
- Eschaton Verdicts: ×1e90 Aether and ×1e72 Eschaton costs against effects no larger than ×2.
- Condense: ×1.5 Flux cost after every conversion in a run.
- Reset requirements: ×8, ×1000, ×1e8, ×1e6, ×1e60, ×1e36, ×1e36, ×1e36, ×1e48, ×1e60, ×1e72, ×1e96, ×1e120, ×1e144, ×1e168, ×1e192, ×1e216, and ×1e240 across the eighteen ladders.

A mantissa-plus-nested-exponent `Decimal` carries the economy beyond ordinary scientific notation. Non-finite input is rejected, bulk purchases use bounded binary searches, timestamps are validated, and saves are migrated and sanitized field by field.

## Measured pacing

A 24-hour `tools/simulate.mjs` run uses the real economy and automation loops with an active greedy purchasing policy:

| Milestone | Time |
| --- | --- |
| First generator | 10 s |
| First upgrade | 2 m 40 s |
| First tier milestone | 3 m 40 s |
| First resonator | 4 m |
| First amplifier | 5 m 10 s |
| First conduit | 5 m 20 s |
| First harmony upgrade | 5 m 50 s |
| First relay | 7 m 10 s |
| First Ascension | 9 m 10 s |
| First Singularity | 11 m 40 s |
| First Transcendence | 26 m 10 s |
| First Attunement | 38 m 0 s |
| First Event Horizon | 1 h 1 m |
| First Paradox Engine | 1 h 2 m |
| First Recursion Spire | 1 h 6 m |
| First Omega Bloom | 1 h 9 m |
| First Ascendant Forge | 1 h 11 m |
| First Infinite Loom | 1 h 13 m |
| First Aleph Cascade | 1 h 14 m |
| First Absolute Monolith | 1 h 16 m |
| First Ouroboros Reactor | 1 h 17 m |
| First Boundless Spire | 1 h 18 m |
| First Diagonal Engine | 1 h 20 m |
| First Ackermann Reactor | 1 h 21 m |
| First Busy Beaver Engine | 1 h 22 m |
| First Goodstein Reactor | 1 h 23 m |
| First Hydra Reactor | 1 h 25 m |
| First Graham Engine | 1 h 26 m |
| First Convergence | 1 h 29 m |
| Convergence #10 | 3 h 18 m |
| First Unbinding / Essence | 4 h 9 m |
| First Vow | 4 h 10 m |
| First Realization / Novae | 7 h 47 m |
| Second Unbinding cycle rebuild | 14 h 39 m |
| Second Realization | 17 h 27 m |
| First Confluence / Aeons | 17 h 27 m |
| First Aeon Edict | 17 h 27 m |
| First Apotheosis / Luminaries | 17 h 27 m |
| First Luminary Accord | 17 h 27 m |
| First Zenith / Zeniths | beyond the 24-hour pacing window |
| First Eternity / Eternities | beyond the 24-hour pacing window |
| First Infinitude / Infinitudes | beyond the 24-hour pacing window |
| First Paragon / Paragons | beyond the 24-hour pacing window |
| First Apex / Apexes | beyond the 24-hour pacing window |
| First Ultima / Ultimates | beyond the 24-hour pacing window |
| First Pinnacle / Pinnacles | beyond the 24-hour pacing window |
| First Summit / Summits | beyond the 24-hour pacing window |
| First Horizon / Horizons | beyond the 24-hour pacing window |
| First Eschaton / Eschatons | beyond the 24-hour pacing window |

The first Convergence gap is 18 minutes; later gaps settle to a two-minute median under full automation. By 24 simulated hours the run reaches 827 Convergences, five Unbinding milestones, two Realizations, one Confluence, and one Apotheosis, with 90 levels of every Aether Law, two levels of every Aeon Edict, and two levels of every Luminary Accord at the end. All twenty-eight generator tiers are used, and the early tiers carry 116 / 93 / 75 / 50 / 41 units, so their count milestones (×1.25 each at 25, 50 and 100 units) are live during normal play. The transfinite pair lands just after the Loom (1 h 14 m and 1 h 16 m), the Ouroboros/Boundless pair follows at 1 h 17 m and 1 h 18 m, the Diagonal Engine and Ackermann Reactor land at 1 h 20 m and 1 h 21 m, the Busy Beaver Engine and Goodstein Reactor land at 1 h 22 m and 1 h 23 m, and the Hydra Reactor and Graham Engine land at 1 h 25 m and 1 h 26 m; the first Convergence is at 1 h 29 m; the Strong Critical Graph and Loader Number Engine follow at 1 h 33 m and 1 h 35 m, and the first Unbinding lands at 4 h 9 m. Each Realization still rebuilds the ladder beneath it. Zenith, Eternity, Infinitude, Paragon, Apex, Ultima, Pinnacle, Summit, Horizon, and Eschaton intentionally sit beyond this day-scale loop: their first gates are lifetime `1e24` Luminaries, Zeniths, Eternities, Apexes, Ultimates, Pinnacles, Summits and Horizons, and `1e8` Infinitudes respectively, so they remain patient long-term targets rather than rapid reset sweeps.

Finite-budget stagnation probes remain bounded: 1e14 Aether buys 56 Upgrade levels without a measurable production ratio change in the configured probe, 1e30 Aether buys 217 Conduit levels, paired 1e1000 Aether/Axiom budgets buy 143 Aether Law levels, a 1e1000 Essence budget buys 2,996 Vow levels across the six tracks, paired 1e1000 Aether/Aeon budgets buy 181 Aeon Edict levels, paired 1e1000 Aether/Luminary budgets buy 179 Luminary Accord levels, paired 1e1000 Aether/Zenith budgets buy 135 Zenith Decree levels, paired 1e1000 Aether/Eternity budgets buy 105 Eternity Doctrine levels after the overflow repair, and paired 1e1000 Aether/Infinitude budgets buy 77 Infinitude Tenet levels, paired 1e1000 Aether/Paragon budgets buy 53 Paragon Sigil levels, paired 1e1000 Aether/Apex budgets buy 38 Apex Seal levels, paired 1e1000 Aether/Ultima budgets buy 26 Ultima Mandate levels, and paired 1e1000 Aether/Pinnacle budgets buy 16 Pinnacle Crest levels, paired 1e1000 Aether/Summit budgets buy 11 Summit Crown levels, paired 1e1000 Aether/Horizon budgets buy 6 Horizon Mirror levels, and paired 1e1200 Aether/Eschaton budgets buy 14 Eschaton Verdict levels. The milestone curve is bounded the same way: from 1 unit to a trillion, the aether-per-price value of one more unit of a tier never stops falling.

## Development

```bash
npm test                         # 432 unit, migration, UI, and wiring tests
npm run simulate                 # one simulated day (intentionally intensive)
SIM_SECONDS=21600 npm run simulate   # six simulated hours
TRACE=1 SIM_SECONDS=21600 npm run simulate
```

The engine (`js/engine.js`) is DOM-free; `js/ui.js` renders; `js/main.js` wires actions and timers. All balance constants are in `js/config.js`. See [AUDIT.md](AUDIT.md) for the complete pre/post implementation audit history.
