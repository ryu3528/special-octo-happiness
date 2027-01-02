# Aetherbound

A small, self-contained incremental game about growing one primary number — **Aether** — as far as mathematics will let it. There is no build step, dependency, puzzle, or mini-game: only production, purchases, permanent multipliers, automation, and twenty reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

The game saves to `localStorage` every ten seconds and on `beforeunload`. Returning players receive up to eight hours of offline progress, replayed in 30-second chunks with their automation active. A live frame that was suspended (a backgrounded tab, a sleeping laptop) is replayed the same way, so a resumed tab can never bank hours of production that no relay was allowed to spend.

## Interface

The main navigation is deliberately limited to five workspaces:

- **Produce** — Generators (with Aetheric Overdrive heat once earned), Upgrades, Amplifier, and Flux sections.
- **Permanent** — Resonance and Harmony, Conduits, the Aetheric Lattice with Keystones, Cadence, Anchor, Imprint Vault, Aetheric Continuance, Aetheric Ephemeris, Aetheric Palimpsest, Aetheric Residue, Aetheric Synthesis, Aetheric Vigil, Aetheric Constellation, Aetheric Meridian, Aetheric Reservoir, Aetheric Tethers, Aetheric Capacitance, Aetheric Harmonics, Aetheric Convection, Aetheric Prisms and the Growing Breach, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, Paragon Sigils, Apex Seals, Ultima Mandates, Pinnacle Crests, Summit Crowns, Horizon Mirrors, Eschaton Verdicts, Firmament Edicts, Loom Edicts, the Aetheric Spindle, and Aetheric Weft.
- **Automation** — every Relay in one place.
- **Resets** — the complete reset ladder, shallowest to deepest.
- **Records** — statistics, save, and hard reset.

Produce and Permanent use a second scrollable section bar instead of adding more top-level tabs. The horizontal progression strip remains a compact map of the game's major eras.

**Nothing is shown before it is earned.** Every currency tile, workspace section, shop track and reset rung is gated behind a persisted discovery flag, so a first-time player sees one workspace with one currency and a single teased next step instead of twenty interlocking ladders. The resources rail itself grows a tile at a time and never shrinks — a deep reset cannot hide a currency that has already been discovered. Only the *next* locked milestone is teased (`Locked · Conduits`, `Next unlocked · Converge once`), and each workspace tab carries an affordability badge while the header carries a reset-readiness chip that jumps straight to the Resets workspace.

## The number-growth loop

**Active play.** **Harvest** grants 0.6 seconds of production and **Surge** grants a timed ×3. Neither is an exclusive gate; idle and active players use the same economy. When a deep permanent stack makes the first post-reset generator expensive, Harvest closes only the gap to the cheapest first unit and then returns to its normal minimum. This prevents both a zero-income deadlock and infinite scaled seeding.

**Aether remains central.**

- Thirty **Generators** produce Aether and Flux. Their unit costs grow ×1.15 against linear unit output.
- Every 25 units of a tier doubles that tier's **count milestone** threshold (25, 50, 100, …), and each milestone reached multiplies that tier's output ×1.25. The exponential unit price still outruns the milestone power law, so the marginal value of a unit keeps falling. The **Aetheric Lattice** (below) rewrites this rule instead of adding another multiplier; Cadence also tightens its threshold spacing, Anchor lowers where the ladder starts, and Tethers carry a predecessor tier's milestones into the tier above.
- **Upgrades** triple a tier for a price that grows ×10.
- **Aetheric Overdrive** (after your first Transcendence): buying units, upgrades or conduits heats that tier, multiplying its Aether by up to ×5 at full heat. Heat cools every second and dies on any reset, so concentrating purchases keeps a tier burning while spreading them lets every tier cool. Tide basins are the opposite: their fill survives shallow resets and empties only at Unbinding and deeper.
- **Amplifiers** spend both Aether and Flux to double all Aether.
- **Condense** converts Flux directly into 30 seconds of Aether production. Its Flux price grows ×1.5 after every use in a run, so stockpiles buy only logarithmically many conversions.
- **Resonators** are bought with Aether and produce permanent Resonance; their ten tiers reach from the first minutes to the deep ladder.
- **Aetheric Vigil** (after your first Realization): keep a dark watch. While the vigil burns, Aether production is dimmed (down to ×0.4 at the cap) and the kept seconds become **Thunder** — up to ×8 on Apotheosis and every rung above it, the light-bearing resets where the deep ladder actually pays. Taking one of those resets spends the whole watch and banks the kept seconds into a permanent Nightfall record that raises the ceiling by one step per doubling. Break the vigil and the watch fades at half a second per second, so the dark window has to be timed against the next deep gate rather than parked all day. Unbinding, Realization and Confluence neither pay nor spend Thunder, so a reset chain cannot burn the watch below the payout it was gathered for.
- **Aetheric Constellation** (after your first Confluence): the firmament is a pattern, not a ladder. A tier is a **star** while its unit count stays inside one band (×10, widened by the Synthesis Breadth voice) of the brightest running tier, and every lit star adds its tier index plus one, times one plus its own Upgrade/Conduit stack depth, to a **star weight** that multiplies all Aether. Stars are never stored: they are derived from the counts you hold right now, so a reset darkens the sky and each run rebuilds it — Aetheric Seeds come back already inside the band, and Convection deepens a star without touching its count. The tension is two-sided: lifting the dim tail spends the bank the head wanted, and pouring units into the brightest tier raises the band bar and dims the stars behind it.
- **Aetheric Meridian** (after your first Apotheosis): the firmament has a **peak**, not just a pattern. The single brightest running tier is crowned, and its stack depth feeds the Synthesis Crown voice (`1 + 1.5 × level × log10(1 + crown depth)`). Like the stars, the crown is derived from live counts and never stored, so a reset uncrowns the peak and Aetheric Seeds restore it immediately. The Meridian deliberately pulls against the Constellation: concentrating into the head deepens the crown but raises the band bar and dims tail stars, while spreading keeps the sky lit but leaves the crown shallow. All four shape voices share one live-anchored price.
- **Aetheric Reservoir** (after your first Transcendence): banked Flux is a reservoir, not a river. Its log-depth (`log10(1 + banked Flux)`) feeds the Synthesis Depth voice. Holding Flux deepens the reservoir; spending it on Amplifiers, Capacitors, Tide dams or Condense shallows it. The reservoir never multiplies Flux itself, so it rewards the shape of the stockpile once and cannot bootstrap its own input.
- **Imprint Vault** (after the first Convergence): every reset arms one conversion. Spend the current Resonance threshold to gain Imprints; lifetime Imprints multiply all Aether, while the slot prevents a large bank from being swept without resets.
- **Aetheric Continuance** (after the first Convergence): install a permanent ward. Each level carries 3% of every tier's actual stack into the next Convergence (18% at the six-level cap), and a completed non-zero-length Convergence banks permanent epochs from its unbroken duration. Epochs multiply all Aether by `1 + 0.01 × epochs`; other resets keep their old wipe rules so cheap Ascension spam cannot farm the ledger.
- **Aetheric Ephemeris** (after the first Continuance ward): arm one running generator tier for the next reset. Each other tier gives up to 25% of its already-carried units, rounded down, and the focused tier receives the sum up to the existing count cap. The carried total is conserved; any successful reset consumes the arm, and broadcast is the default again. This is a routing choice, not another currency or multiplier.
- **Aetheric Palimpsest** (after two Continuance wards): inscribe Upgrade *depth* across Convergences. Each level echoes 5% of every tier's live Upgrade stack (floored, at most 250 per tier, 30% at the six-level cap) into the incoming run, where the echoed levels immediately rebuild the Convection/Constellation/Meridian stacks. Only Convergence pays the echo, an unrebought echo decays, and buying Upgrades just before turning becomes a timing choice instead of a guaranteed loss.
- **Aetheric Reliquary** (after the first Zenith): keep one running tier's *testimony*. Elect a Relic tier; its live count-milestone steps multiply the prestige of Zenith and every deeper crown (`1 + 0.12 × level × steps`). Levels cost Aether and banked Zeniths together, so consecrating before the Eternity turn competes with Zenith Decrees; each deep reset silences the testimony until the Relic is rebuilt.
- **Aetheric Chronicle** (after the first Zenith): keep the *banked* testimony. Continuance's permanent epoch ledger — every unbroken Convergence run ever banked — multiplies the prestige of Zenith and every deeper crown (`1 + 0.001 × level × epochs`). Unlike the Reliquary's live steps, the ledger survives the Zenith wipe, so banking epochs before a crown turn enlarges that very turn; levels cost Aether and banked Zeniths together, competing with Zenith Decrees and Reliquary consecration in the same window.
- **Aetheric Recurrence** (after the first Zenith): keep the *turn* testimony. Every completed Convergence is counted permanently, and those counted turns multiply the prestige of Zenith and every deeper crown (`1 + 0.004 × level × turns`). Where the Chronicle rewards lingering in long unbroken runs, the Recurrence rewards cycling sooner — before a crown turn, tempo is the choice; levels cost Aether and banked Zeniths together, competing with Decrees, consecration and inscription in the same window.
- **Aetheric Residue** (after two Palimpsest inscriptions): keep Amplifier *charge* across Convergences. Each level retains 2% of the live Amplifier stack (floored, at most 20 levels, 12% at the six-level cap) as the incoming run's starting charge, raising both Aether and Flux from the first frame. Only Convergence pays the residue, an unrebought charge decays, and buying Amplifiers just before turning — spending Flux that would otherwise deepen the Reservoir — becomes a timing choice instead of a guaranteed discharge.
- **Conduits** are permanent, per-generator multipliers bought with Aether.
- **Aether Laws** spend both Aether and Axioms, explicitly keeping the primary currency in an infinite upgrade system.
- **Aeon Edicts** and **Luminary Accords** spend both Aether and their banked reset currencies, so the primary currency remains part of the deep shops.
- **Zenith Decrees** spend both Aether and banked Zeniths.
- **Eternity Doctrines** spend both Aether and banked Eternities, keeping Aether central deep into the ladder.
- **Infinitude Tenets** spend both Aether and banked Infinitudes, keeping the primary currency central at the newest depth.
- **Paragon Sigils** spend both Aether and banked Paragons.
- **Apex Seals** spend both Aether and banked Apexes, keeping the primary currency central deep into the ladder.
- **Ultima Mandates** spend both Aether and banked Ultimates, keeping the primary currency central at the newest depth.
- **Pinnacle Crests** spend both Aether and banked Pinnacles, keeping the primary currency central at the newest depth.
- **Summit Crowns** spend both Aether and banked Summits, keeping the primary currency central at the newest depth.
- **Horizon Mirrors** spend both Aether and banked Horizons, keeping the primary currency central at the newest depth.
- **Eschaton Verdicts** spend both Aether and banked Eschatons, keeping the primary currency central deep into the ladder.

Upgrades and Conduits may amplify a generator tier freely through a large early-game allowance. Past that threshold, the excess stack also raises the price of that tier's future units. The surcharge asymptotically cancels the stack advantage for marginal units, so one cheap tier cannot dominate forever; all thirty tiers, including the transfinite, boundless, apex, ultima, summit, horizon, eschaton, and fish/xi pairs, enter normal simulated play.

## The Aetheric Lattice

The Lattice is the deepest permanent layer and the only one that changes *rules* rather than stacking another multiplier. It rewrites the game's oldest curves, permanently and for all thirty tiers:

- **Count milestones.** Every weave raises the base of the count-milestone rule from ×1.25 to ×1.25 + ×0.15·weaves. A tier sitting on three milestones multiplies its output by `base³`: the first weave alone takes that from ×1.95 to ×2.74, and the effect compounds with every milestone a player already holds.
- **Upgrade ladders.** Every weave also sharpens the per-tier Upgrade step from ×3 towards ×8, gaining ×0.05 per weave and stopping at 100 weaves. That is the half of the layer that reaches tiers bought one unit at a time: a tier at 150 Upgrade levels produces `1.7e67` times more Aether at full weave than it did unwoven (measured through `aetherPS`), while its Upgrade prices stay on the same 10^level curve.

The cap is not decoration: the Upgrade step can never reach the ×10 Upgrade **price** growth, so an Upgrade level still costs more than it multiplies at every weave count. The Lattice sharpens the rules without ever letting a cost curve lose to its own output.

- A weave costs Aether **and** Resonance together — the primary currency stays sovereign, and the Lattice's only output is more Aether production.
- Aether cost grows ×1e10 per weave and Resonance cost grows ×4, so each weave is an order of magnitude further away than the last; the Lattice can never be swept in one sitting.
- The Lattice is discovered by the first Convergence and is kept by every reset, including Transcendence (which is the layer that wipes Echoes and the shops above it).
- The Lattice Relay weaves automatically, but only out of reserve (a weave must cost at most 1% of the Aether bank and 5% of the Resonance bank) and at most twice per pass, so it can never drain a run into one weave or empty a Resonance bank in a catch-up frame.
- Milestone values are memoised on `first|step|power|steps`, so a woven, tightened or anchored Lattice costs the render loop nothing extra.
- Keystones (below) add a second rule layer that rewrites the deep-stack surcharge threshold, bought with the same weave curve.
- Cadence (below) adds a third rule layer that tightens the count-milestone spacing without changing unit-price growth.
- Anchor (below) adds a fourth scalar rule layer that lowers the first count-milestone threshold without changing milestone power, spacing or unit prices.
- Tethers (below) add a relational layer: an installed link reads the predecessor's bounded milestone count and multiplies the next tier's Aether output, without feeding back into the predecessor.

## Lattice Keystones

Keystones are a second rule layer on top of the Lattice. Where a weave rewrites the milestone and Upgrade curves, a Keystone rewrites the **deep-stack unit-price surcharge**: the point where a tier's unit price starts to climb faster as its count grows.

- **Unlock.** Keystones appear after the 25th weave. Before that the Lattice panel shows only progress toward them, so the mechanic is teased and never reached early.
- **Effect.** Each level raises the surcharge threshold by ×1e12. The threshold starts at the free stack (1e12 units of the price base) and reaches 1e48 at the third level, so a deep stack is no longer priced as harshly. Shallow stacks are untouched because they never reach the threshold.
- **Price.** A Keystone costs the next weave's price multiplied by ×10 per level, paid in Aether **and** Resonance. Both currencies are required and the purchase is atomic: a short second currency charges neither.
- **Cap and persistence.** There are three levels. Levels persist through every reset, like weaves. A save that claims Keystones without the weaves to earn them is repaired to zero.
- **No output change.** A Keystone never changes production, milestone power or the Upgrade step. It only moves the surcharge threshold, so it cannot be a free multiplier.
- **Not automated.** The Lattice Relay weaves; the player sets Keystones.

## Lattice Cadence

Cadence is the Lattice's third rule rewrite. It compresses the geometric spacing between generator count milestones while leaving milestone power and unit-price growth unchanged:

- **Unlock and disclosure.** Setting the first Keystone opens Cadence. Before that, the Lattice panel shows only the next Keystone milestone; once open, the row shows the current step, next step, cost, and Convergence progress.
- **Bounded ladder.** Three levels change the step from ×2 to ×1.6, ×1.44, and ×1.3248. The tightest step still reaches the generator count cap below the defensive milestone limit, and the exponential unit-price curve continues to outrun milestone output.
- **Price and gate.** For level `k` (1–3), the cost is the next weave's price times `100^k` Aether and `4^k` Resonance, paid atomically in both currencies. A persisted Convergence purchase marker permits one Cadence per new Convergence after the last purchase, including one catch-up purchase when the counter is already ahead; it cannot be swept in one cycle.
- **Persistence.** Cadence levels survive ordinary run resets. Unbinding and every deeper reset rebuild the Convergence cycle and its purchase marker. Saves migrate from v22 with zero Cadence, and claims without a Keystone are sanitized away.
- **Not automated.** The player tightens Cadence; the Lattice Relay continues to weave.

## Lattice Anchor

Anchor is the Lattice's fourth rule rewrite. Where weaves raise the power each milestone pays, Keystones move the unit-price surcharge threshold, and Cadence compresses the spacing between milestones, Anchor moves the *origin* of the ladder — the count at which the first milestone lands:

- **Unlock and disclosure.** Setting the first Cadence level opens Anchor. Before that, the Lattice panel shows only the next Cadence milestone; once open, the row shows the current first threshold, the next one, cost, and Convergence progress.
- **Bounded ladder.** Three levels lower the first threshold from 25 to 18, 12, and 8 units, so every threshold of the geometric ladder sits proportionally earlier (at Cadence level 0: 8, 16, 32, … instead of 25, 50, 100, …). The shift is a constant factor — at any count a tier gains at most a few extra milestones — while milestone output stays a power law and the unit price keeps growing exponentially, so the price curve still wins at every scale.
- **Price and gate.** For level `k` (1–3), the cost is priced at the origin of the ladder it shifts — tier `k−1`'s base cost × `1.15^25` (the first-milestone count) × `1000^k` Aether and × `10^k` Resonance, paid atomically in both currencies. It is deliberately *not* priced from the next weave or from a tier's current deep unit price: both import exponent curves (`1e10^weaves`, `1.15^count`) that dwarf the bounded benefit and previously gated Anchor #2 for a full day. A persisted Convergence purchase marker (separate from Cadence's) permits one Anchor per new Convergence after the last purchase; it cannot be swept in one cycle.
- **Persistence.** Anchor levels survive ordinary run resets. Unbinding and every deeper reset rebuild the Convergence cycle and its purchase marker. Saves migrate from v23 with zero Anchor, and claims without a Cadence level are sanitized away.
- **Not automated.** The player lowers Anchor; the Lattice Relay continues to weave.

## Aetheric Tethers

Tethers are the Lattice's relational progression layer, linking adjacent generator tiers rather than adding another isolated multiplier. Link `i` (for `i = 1…29`) connects tier `i-1` to tier `i` and has three levels:

- **Effect.** At level `L`, if the predecessor has reached `n` count milestones, the target tier's Aether output is multiplied by `1 + 0.1 × L × n`. The milestone count is bounded at 96 and the coupling is strictly feed-forward, so the largest possible link multiplier is `29.8`; there is no feedback loop into the predecessor.
- **Unlock and disclosure.** Two Lattice Anchors reveal the Tethers section. Reached and eligible links remain visible, while only the first locked link is teased with its minimal requirement and progress. The discovery flag persists through resets; the earned Anchor prerequisite continues to gate production and purchases in hand-edited saves.
- **Price.** With current level `L` and bounded predecessor milestone steps `n`, link `i` costs `1e6 × (1e3)^n × 2^(i−1) × 100^L` Aether and `1e4 × (1e4)^n × 2^(i−1) × 100^L` Resonance. Both halves price the same bounded benefit driver, never the target's live stack or the predecessor's exponential unit-count depth. Both currencies are charged atomically, and every level adds the same bounded milestone-scaled bonus for 100× the price.
- **Persistence and automation.** Levels survive every reset, and saves migrate from v24 with an empty per-tier track. The Lattice Relay can link one eligible Tether per pass, spending at most 1% of the Aether bank and 5% of the Resonance bank; it does not add a relay slot or shift historical relay indices.

## Aetheric Constellation

The Constellation is the first permanent layer that prices the *shape* of the generator ladder instead of one more row of it. Its rule is a single comparison: with `B = constellationBand` (10 units, plus 5 per Synthesis Breadth voice level) and `M` the brightest running tier's count, tier `i` is **lit** while `count_i × B ≥ M`.

- `starWeight = Σ_lit (i + 1) × (1 + depth_i)`, where `depth_i` is the same log-space Upgrade/Conduit stack depth that prices Aetheric Convection.
- All Aether is multiplied by `1 + 0.004 × starWeight`. Flux and Resonance are untouched, so the layer feeds the primary stream and nothing else.
- **Both directions bite.** A purchase inside an already-lit band on a non-brightest tier is exactly neutral; a purchase that lifts the band bar over a lit tail star is priced as the loss it is. The engine's marginal helper carries that into `genMarginalAether`, so relays, generator rows and the simulator all route for the pattern instead of blindly stacking one tier.

## Aetheric Meridian and Aetheric Reservoir

The Meridian is the permanent crowned-peak layer revealed by the first Apotheosis, and the counterpart to the Constellation's breadth. The single brightest running tier is crowned (the first maximum wins count ties), and its stack depth `1 + depth_crown` feeds the Synthesis Crown voice. Nothing about the crown is persisted: it is recomputed from live counts, so a reset that empties the ladder uncrowns the peak, Aetheric Seeds rebuild it, and Convection deepens the crown without changing its count. The first Apotheosis sets the `meridian` disclosure flag immediately, because Zenith and deeper resets wipe both the Apotheosis counter and the Luminary records. `meridianMarginal` prices one more unit against the peak: neutral inside the crown or below its count, positive when a unit takes the crown, and negative when a shallower peak dethrones a deeper one.

The Reservoir is the permanent impounded-Flux layer revealed by the first Transcendence. Banked Flux is depth: `log10(1 + banked Flux)` feeds the Synthesis Depth voice. Nothing about the impoundment is persisted — depth is recomputed from the live Flux bank, so every reset that wipes Flux empties the reservoir, spending Flux shallows it, and holding deepens it. Flux itself is never multiplied by the shape chord, so a stockpile cannot fund its own deepening. Depth is one logarithm of the Decimal exponent, clamped for tampered nested-exponent banks, so a `1e9000` stockpile is a depth of 9000, never `Infinity`.

## Aetheric Synthesis

Aetheric Synthesis is the one purchasable shape ladder that ties the Constellation, Meridian, Reservoir and Vigil together. Your first Transcendence reveals it; it survives every deeper reset. Four voices contribute `1 + 1.5 × level × log10(1 + shape)` to one shared multiplier: **Breadth** (stars lit × stack depth, which also widens the Constellation band), **Crown** (crowned peak × stack depth), **Depth** (impounded Flux depth) and **Watch** (the permanent kept-dark-watch record).

- **One shared price, four routing choices.** All voices share one live-anchored Aether price: `max(1e20, deepest tier unit price / 1e6) × 1e12^charges`. Every charge raises the price for every voice, and the price tracks the stack you actually built instead of going stale. The multiplier gained per price falls at every charge count and every economy scale, with no softcap.
- **Balanced chords beat specialization.** Each voice is capped at five levels (20 charges total), so an early voice cannot consume the whole ladder before the others open. The chord is the product of the four voice factors, so lifting whichever voice is quietest wins the most all-Aether gain. Because each shape is derived live, a deep reset that empties Flux or the star ladder silences that voice until you rebuild it; the levels themselves are permanent.
- **Migration.** Save v40 folds the retired Deep-field Lens, Meridian level and Reservoir level counters into the first three voice slots and keeps every discovery flag. The first Eternity gate is `1e20` lifetime Zeniths, reachable in a full 24-hour run; deeper gates and the reward exponent are unchanged.

## Aetheric Continuance

Continuance turns the frequent Convergence reset from a total loss of stack into a routing decision. The first Convergence reveals the ward; six permanent levels each cost geometric Aether and Axioms (`1e610 × 1e250^level` and `1e3 × 1e40^level`) and are charged atomically.

- **Cross-cycle inheritance.** At ward level `L`, the next Convergence carries `floor(count × 0.03 × L)` units of each generator tier, merged with the existing Aetheric Seeds floor by keeping the greater of the inherited count and Seed level. The carry is read from the run being ended, not from a fabricated reserve.
- **Permanent epochs.** A completed Convergence with positive run time banks `L × (1 + floor(log10(1 + runSeconds / 60)))` epochs. The permanent ledger multiplies all Aether by `1 + 0.01 × epochs`; zero-length resets pay nothing.
- **No reset farming.** Only Convergence invokes this inheritance path. Ascension and deeper resets retain their established wipes, while all reset requirements, relays and reward exponents remain unchanged.
- **Migration and disclosure.** Save v41 adds `continuance = 0` and `epochs = 0` through `migrateV40`; loading clamps both and requires Convergence, Axiom or persisted disclosure evidence. The mint header tile, Permanent section and affordability badge appear only after discovery.

## Aetheric Ephemeris

Ephemeris routes Continuance inheritance instead of adding another multiplier. The first installed ward reveals it; `continuanceFocus = 0` is the unchanged uniform broadcast. Arming a running tier `f` makes each other tier give up `floor(base[i] × 0.25)` of its carried units, where `base[i] = floor(count[i] × carry)`, and adds the accepted sum to that tier. The existing `MAX_GEN_COUNT` cap limits movement in deterministic tier order, leaving unaccepted portions in their sources, so no units are created or deleted. The existing Seed floor is applied afterward.

Only Convergence uses the focused inheritance. Every successful reset consumes the arm, including an ordinary reset that does not inherit, so the next run returns to broadcast unless the player chooses again. Save v42 adds and round-trips the bounded focus instruction through `migrateV41`; loading clamps it and requires an installed ward. There is no new currency, reset rung, shop, relay, or softcap.

## Aetheric Palimpsest

The Palimpsest carries the axis Continuance and Ephemeris leave behind: Upgrade depth. Every Convergence used to wipe `upg` to zero while permanent Conduits and Harmony Upgrades survived, so the log-space stacks behind Convection, the Constellation star weight and the Meridian crown had to be rebuilt from scratch every couple of minutes — the same geometric replay cost for the same shape, with no choice attached. Two installed Continuance wards reveal the inscription; six permanent levels cost geometric Aether and Axioms (`1e560 × 1e170^level` and `1e2 × 1e25^level`), charged atomically.

- **Exact echo.** At Convergence, tier `i` starts the next run with `min(250, floor(upg[i] × 0.05 × level))` ordinary run-scoped Upgrade levels (30% at the cap), read from the outgoing run before the wipe. The echo is strictly smaller than its source stack and decays geometrically when not rebought (30 → 9 → 2 → 0), so inscription can never bootstrap itself.
- **Timing choice.** Buying Upgrades late in a run is now also an investment in the next run's starting depth: inscribe before turning, or bank the Aether and rebuild after. Only Convergence pays the echo; Ascension and deeper resets keep the total wipe, so cheap-reset spam cannot farm it.
- **Symmetry with the ward.** Counts ride Continuance (merged with Seeds by the greater count), aim rides Ephemeris, and depth rides the Palimpsest. Save v43 adds `palimpsest = 0` through `migrateV42`; loading clamps it and requires two installed wards. There is no new currency, reset rung, shop, relay, or softcap.

## Aetheric Residue

Residue carries the last axis the Continuance family left behind: Amplifier charge. Every Convergence used to discharge `amp` to zero, so the one run-scoped stack that multiplies all Aether (`2^amp`) and all Flux (`1 + 0.25 × amp`) had to be rebuilt through its geometric Aether+Flux price ladder from level zero roughly eight hundred times a day. Two installed Palimpsest inscriptions reveal the residue; six permanent levels cost geometric Aether and Axioms (`1e500 × 1e150^level` and `1e2 × 1e22^level`), charged atomically.

- **Exact residue.** At Convergence, the next run starts with `min(20, floor(amp × 0.02 × level))` ordinary run-scoped Amplifier levels (12% at the cap), read from the outgoing run before the discharge. The residue is strictly smaller than its source stack and decays geometrically when not rebought (100 → 12 → 1), so charge can never bootstrap itself.
- **Timing choice.** Charging Amplifiers late in a run is now also an investment in the next run: kindle before turning, or bank the Flux and rebuild after. Because Amplifier purchases spend Flux, kindling shallows the Reservoir Depth voice in the outgoing run while deepening the incoming run's Aether and Flux — a genuine routing trade. Only Convergence pays the residue; Ascension and deeper resets keep the total discharge, so cheap-reset spam cannot farm it.
- **Symmetry with the ward.** Counts ride Continuance, aim rides Ephemeris, depth rides the Palimpsest, and charge rides Residue. Save v44 adds `residue = 0` through `migrateV43`; loading clamps it and requires two installed inscriptions. All Amplifier reads now pass through the shared `safeCounter` guard, so a tampered fractional/NaN `amp` quarantines to zero instead of poisoning rates. There is no new currency, reset rung, shop, relay, or softcap.

## Aetheric Reliquary

The deep crowns used to empty the whole generator ladder and pay prestige as if the Lattice's count-milestone engineering had never happened. The Reliquary is the bridge: after the first Zenith, elect one running tier as the Relic, and the milestone steps that tier carries *right now* multiply the prestige gained from Zenith and every rung above it (`1 + 0.12 × level × live steps`). The testimony is live and run-scoped — a deep reset empties the ladder and the bonus falls back to ×1 until the Relic tier is rebuilt, so choosing which tier to rebuild first is a deliberate routing decision after every crown. Levels are permanent and priced geometrically in Aether (`1e520 × 1e150^level`) and banked Zeniths (`1e4 × 1e10^level`), charged atomically; because Eternity wipes banked Zeniths, pledging before the turn competes directly with Zenith Decrees.

- **Exact testimony.** The driver is the elected tier's own `genMilestoneSteps` count (bounded by the shared 96-step cap), read live at the moment of the deep reset. Apotheosis and shallower gains are untouched, and no threshold-derived reward exponent changes, so the `(1/n) × n = 1` invariant of every deep ladder is preserved exactly.
- **Silence, then rebuild.** Levels and the election survive every reset (save v45 carries `reliquary` and `relicTier`); the prestige voice does not. An emptied ladder testifies at ×1 regardless of installed levels.
- **No new currency.** The layer spends the banked Zeniths the Zenith Decrees already spend and feeds primary Aether growth only through the deep reset currencies it enlarges. There is no new reset rung, shop, relay, or softcap; value per level falls because prices are geometric against a bounded linear voice.

## Aetheric Chronicle

The Reliquary testifies from what is *live* — and a deep reset silences it until the Relic tier is rebuilt. The Chronicle is the second testimony, from what is *banked*: Continuance's permanent epoch ledger counts every unbroken Convergence run, survives every reset, and previously voiced only Aether production. After the first Zenith, inscribe the Chronicle, and the banked ledger multiplies the prestige gained from Zenith and every rung above it (`1 + 0.001 × level × banked epochs`). Because the ledger is never wiped, it pays undiluted into the very next crown — farming Continuance wards and unbroken runs before a deep turn now enlarges that turn itself, not just Aether/s. Levels are permanent and priced geometrically in Aether (`1e500 × 1e150^level`) and banked Zeniths (`1e3 × 1e10^level`), charged atomically; because Eternity wipes banked Zeniths, inscribing in the Zenith→Eternity window competes directly with Zenith Decrees and Reliquary consecration.

- **Exact banked testimony.** The driver is the shared `continuanceEpochs` ledger (clamped to the ledger maximum, and silent without the Continuance disclosure, exactly like the epoch Aether multiplier). Apotheosis and shallower gains are untouched, and no threshold-derived reward exponent changes, so the `(1/n) × n = 1` invariant of every deep ladder is preserved exactly.
- **Never silenced.** Levels and the ledger survive every reset (save v46 carries the `chronicle` counter); the voice grows only as unbroken Convergence runs bank more epochs, so the Chronicle is a long-horizon investment, not a pre-turn scramble.
- **No new currency.** The layer spends the banked Zeniths the Zenith Decrees and Reliquary already spend and feeds primary Aether growth only through the deep reset currencies it enlarges. There is no new reset rung, shop, relay, or softcap; value per level falls because prices are geometric against a linear ledger voice.

## Aetheric Recurrence

The Reliquary testifies from what is *live*, the Chronicle from how *long* unbroken runs lasted, and the Recurrence from how *often* the cathedral turned. Every completed Convergence increments the permanent `turns` ledger (and no other reset does), survives every reset, and is retained across reloads from the first Convergence onward. After the first Zenith, stitch the Recurrence, and the counted turns multiply the prestige gained from Zenith and every rung above it (`1 + 0.004 × level × counted turns`). Because the count is never spent or wiped, it pays undiluted into the very next crown — and it rewards the opposite tempo to the Chronicle: lingering banks epochs, cycling sooner banks turns, so the choice before a deep turn is how to spend the runs between crowns. Levels are permanent and priced geometrically in Aether (`1e480 × 1e150^level`) and banked Zeniths (`1e2 × 1e10^level`), charged atomically; because Eternity wipes banked Zeniths, stitching in the Zenith→Eternity window competes directly with Zenith Decrees, Reliquary consecration and Chronicle inscription.

- **Exact counted testimony.** The driver is the shared turn ledger (one count per Convergence, clamped, and silent without the crown and Continuance disclosure). Apotheosis and shallower gains are untouched, and no threshold-derived reward exponent changes, so the `(1/n) × n = 1` invariant of every deep ladder is preserved exactly.
- **Never uncounted.** Stitches and turns survive every reset (save v47 carries both); the voice grows only as Convergences are completed, bounded below by the 60-second relay floor, so frequency cannot be farmed faster than the established reset cadence.
- **No new currency.** The layer spends the banked Zeniths the Zenith Decrees, Reliquary and Chronicle already spend and feeds primary Aether growth only through the deep reset currencies it enlarges. There is no new reset rung, shop, relay, or softcap; value per level falls because prices are geometric against a linear turn voice.

## Imprint Vault

The Imprint Vault is a manual, reset-synchronised Resonance sink revealed by the first Convergence; it adds no currency, shop, relay, or reset rung. Every reset arms **one** slot. Event `n` (starting at zero) costs `1e6 × (1e12)^n` Resonance and pays `floor((requirement / 1e6)^(1/3)) = (1e4)^n` Imprints. Overshoot does not increase the reward, and consuming the slot makes a second purchase impossible until another reset.

Lifetime Imprints are the geometric sum of prior rewards, derived from the saved `vault` event counter rather than stored as a second drifting ledger. All Aether is multiplied by `(1 + lifetime Imprints)^3`; the `1/3` reward exponent and `3` multiplier exponent are reciprocal, so the asymptotic multiplier growth matches the `1e12` requirement curve. Save v35 migrates older payloads with `vault = 0` and `imprintReady = 0`. Discovery uses the persistent Axioms/Convergence record or a deeper-reset record in older saves so it survives Unbinding, while a Vault-only hand-edited flag or positive ledger without that evidence is sanitized away.

See [FIELD_REPORT.md](FIELD_REPORT.md) for the current audit and simulation results.

## Secondary currencies feed Aether

- **Flux** buys Amplifiers and converts directly into Aether.
- **Resonance** buys permanent Harmony multipliers for Aether and its feeder currencies.
- **Imprints** are earned only through the Vault's armed conversions; their lifetime total powers the Vault's global Aether multiplier.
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
- **Eschatons** power a nineteenth-power Aether multiplier forever; banked Eschatons buy Verdicts and the Eschaton Relay.
- **Firmaments** power a twentieth-power Aether multiplier forever and feed the Aetheric Loom requirement; banked Firmaments buy Firmament Edicts and the Firmament Relay.
- **Loomshards** are the deepest currency. Lifetime Loomshards power a twenty-first-power Aether multiplier forever; banked Loomshards buy Loom Edicts, the Loom Relay, permanent Spindle threads, and cross-tier Weft routes.

The **Aetheric Lattice** is the one permanent layer that is not a currency: it is bought with Aether and Resonance and raises the milestone rule itself.

**Aetheric Capacitance** couples Flux into Aether. Once twenty-five Lattice rules are woven, each generator tier can hold Capacitor levels that multiply that tier's Aether output by `1 + 0.1 × level × (1 + milestone steps)`. The cost is dual: Aether grows `1e12×` and Flux grows `1e6×` per level, while the effect is linear in level and milestone steps. Generator count milestones now lift Flux output as well as Aether output, so Lattice investments compound into the Flux stream that funds Capacitor purchases. Levels are unbounded; the value per price falls monotonically at every level and every weave depth.

**Aetheric Harmonics** is the layer above Capacitance, revealed by the first charged Capacitor. Every Capacitor level weighted by its tier's milestone depth raises a global **Harmonic Order**, and three Resonance Harmonic tracks — Chord, Overtone and Cadenza — multiply *all* Aether production by `1 + 0.1 × Order × (sum of Harmonic levels)`. Each track costs `1e12 × 1e15^level` Aether and `1e4 × 1e5^level` Resonance, both paid atomically; the geometric dual price outruns the linear field, so value per price falls at every level and every Order depth. Flux → Capacitors → Harmonic Order → Aether is a real progression chain, and no softcap is introduced. The Harmonics Relay charges the cheapest affordable Capacitor and tunes one affordable Harmonic per pass, always out of reserve.

**Aetheric Convection** is the permanent stack-depth amplifier above Realization, revealed by the first Realization. Every tier keeps its own level track, and each level multiplies that tier's Aether output by `1 + 0.01 × level × depth`, where `depth = log10(1 + UPG_POWER^upgrades × conduitPower^conduits)` is the very stack that already surcharges that tier's next unit. Depth is evaluated in log space, so a four-thousand-level Conduit stack costs one multiplication and can never overflow. A level costs `genUnitCost(i) × 1e6 × 1e6^level` Aether plus `1e8 × 1e6^level` Resonance, charged atomically on both. Both prices are geometric while the effect is linear in level and logarithmic in depth, so value per level falls at every depth and levels are unbounded. The Convection Relay buys one cheapest-eligible level per automation pass, keeping `CONVECTION_RELAY_RESERVE` (100×) the next price in each bank. The layer's point is that depth is no longer only a cost: the tier you stack deepest is also the tier Convection amplifies most.

**Aetheric Prisms** are a permanent cross-tier routing layer revealed by the first Realization. Each adjacent link `i` (`1…29`) has its own permanent level, and one persisted **active route** selects the only link that produces. Both adjacent generator tiers must be running and the source must produce Flux; after a reset, installed levels remain visible but the route is dormant until they are rebuilt. The active route diverts **20%** of the source tier's raw Flux. Its exchange rate is the target's base Aether/Flux ratio (or `1` for a Flux-less target), multiplied by `1 + 0.25 × level`; that raw Aether is added before the existing global Aether multipliers, while the diverted Flux is removed before the existing Flux modifiers. The next level costs `target.baseCost × 1.15^25 × 1e3 × (1e6)^level` Aether plus `10^level × 2^(i−1)` Novae, charged atomically. **Route** selects an eligible link and **Charge** buys a level and selects it; an uncharged selected route produces zero. Levels and the active route survive resets, and save v31 migrates older saves with empty Prism fields. There is no new reset rung, shop, or relay.

**Growing Breach** is the permanent cross-tier field revealed by setting two Lattice Anchors. Its 29 conduits (tier `i` → `i+1`) share one level `L`, and the installed field multiplies *all* Aether by `1 + 0.05 × L × resonancePrice(L)`, where `resonancePrice(L) = 1e12 × 100^L`. A level is paid in Resonance at that price and in Aether at `resonancePrice × 1e3 × lifetimeEssence^(1 − 0.9^L)` — the lifetime-Essence exponent rises toward 1 as the field deepens, so Essence is a real but saturating throttle and the Aether price ratio per level never drops below the 100× Resonance ratio. Both prices are geometric while the effect is linear in level, so value per price falls at every level and every Essence total; levels are unbounded and no softcap is introduced. The Breach Relay charges the shallowest conduit one level per automation pass, keeping `1e6` banked Essence plus reserve multiples of both prices so Unbinding is never starved. Breach levels are permanent and survive every reset.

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

## Infinite Firmament Edicts

The nineteenth reset layer, **Firmament**, sits above Eschaton. It is
gated by the lifetime Eschatons of the current cycle, grants permanent
Firmaments, and restarts every lower ladder. Lifetime Firmaments power a
twentieth-power Aether multiplier. Firmament Edicts are the Aether-and-Firmament
shop: six tracks (Abundance ×2 Aether, Current ×1.8 flux, Harmony ×1.7
resonance, Return ×1.7 condensed Aether, Recurrence ×1.5 every reset reward,
the End ×1.6 Eschaton gain). Each level costs ×1e96 Aether and ×1e78
Firmaments, so every track stagnates. Every track feeds Aether directly or
through a production or reset path — the End strengthens the Eschaton reward the
Firmament requirement is read from. The Firmament Relay sits in the deep relay
order and waits for the usual 60-second run-age floor.

## Infinite Loom Edicts

The twentieth and deepest reset layer, **Aetheric Loom**, sits above Firmament.
It is gated by the lifetime Firmaments of the current cycle, grants permanent
**Loomshards**, and restarts every lower ladder, including the Firmament cycle.
The first requirement is `1e24` lifetime Firmaments; each later level multiplies
it by `1e288`. Gain is `(req/1e24)^(1/21)`, and lifetime Loomshards power a
twenty-first-power Aether multiplier. Overshoot cannot increase the reward, and
spending banked Loomshards cannot weaken that multiplier.

Loom Edicts are the Aether-and-Loomshard shop: six tracks (Abundance ×2 Aether,
Current ×1.8 flux, Harmony ×1.7 resonance, Return ×1.7 condensed Aether,
Recurrence ×1.5 every reset reward, and the Firmament ×1.6 Firmament gain). Each
level costs ×1e102 Aether and ×1e84 Loomshards. String base prices keep the deep
curve finite in `Decimal`; every track feeds an existing production or reset
route, and the price curves outgrow their payoffs. The Loom Relay is the newest
deep relay and obeys the same 60-second run-age floor and deepest-first blocking
rule. Save version 26 migrates the historical relay flags by identity and adds
the new fields without moving older relay ownership.

## Aetheric Spindle

Once the first Aetheric Loom is reached, banked Loomshards can be spun into permanent threads, one tier at a time. A thread multiplies that tier's Aether by `1 + level × (1 + milestone steps)`. Each thread costs 100× more Loomshards than the last, starting at `1e18`. Each tier's row shows the exact Aether/s its next thread adds, so choosing the tier is the real decision. Threads survive every reset, including Loom. Loom Edicts alone cannot use the bank past level 1, so the Spindle is the second sink for it. Matched control: `SIM_SPINDLE=0`.

## Aetheric Weft

The first real Spindle thread also opens the Aetheric Weft. Each adjacent link routes the predecessor tier's permanent thread into the next generator tier. The target's Aether multiplier is `1 + 0.05 × link level × source thread × (1 + log-depth)`, where log-depth is measured in log space from the source's live Upgrade/Conduit stack. A level costs the target's ladder-origin Aether price plus `1e12 × 100^level` Loomshards; the Aether price also grows `1e6×` per level, and both currencies are charged atomically. Routes and threads survive every reset, including Loom. The Permanent panel shows every adjacent route, its exact next-level Aether/s gain, and whether the target is running. Matched control: `SIM_WEFT=0`.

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
| **Zenith** | 1e21 lifetime Luminaries; requirement ×1e48/level | `floor((zenithReq / 1e21)^(1/10) × existing prestige/multiplier chain)` | every lower ladder, including the Luminary cycle |
| **Eternity** | 1e20 lifetime Zeniths; requirement ×1e60/level | `floor((eternityReq / 1e20)^(1/11) × existing prestige/multiplier chain)` | every lower ladder, including the Zenith cycle |
| **Infinitude** | 1e24 lifetime Eternities; requirement ×1e72/level | Infinitudes `(req/1e24)^(1/12)` | every lower ladder, including the Eternity cycle |
| **Paragon** | 1e8 lifetime Infinitudes; requirement ×1e96/level | Paragons `(req/1e8)^(1/13)` | every lower ladder, including the Infinitude cycle |
| **Apex** | 1e24 lifetime Paragons; requirement ×1e120/level | Apexes `(req/1e24)^(1/14)` | every lower ladder, including the Paragon cycle |
| **Ultima** | 1e24 lifetime Apexes; requirement ×1e144/level | Ultimates `(req/1e24)^(1/15)` | every lower ladder, including the Apex cycle |
| **Pinnacle** | 1e24 lifetime Ultimates; requirement ×1e168/level | Pinnacles `(req/1e24)^(1/16)` | every lower ladder, including the Ultima cycle |
| **Summit** | 1e24 lifetime Pinnacles; requirement ×1e192/level | Summits `(req/1e24)^(1/17)` | every lower ladder, including the Pinnacle cycle |
| **Horizon** | 1e24 lifetime Summits; requirement ×1e216/level | Horizons `(req/1e24)^(1/18)` | every lower ladder, including the Summit cycle |
| **Eschaton** | 1e24 lifetime Horizons; requirement ×1e240/level | Eschatons `(req/1e24)^(1/19)` | every lower ladder, including the Horizon cycle |
| **Firmament** | 1e24 lifetime Eschatons; requirement ×1e264/level | Firmaments `(req/1e24)^(1/20)` | every lower ladder, including the Eschaton cycle |
| **Aetheric Loom** | 1e24 lifetime Firmaments; requirement ×1e288/level | Loomshards `(req/1e24)^(1/21)` | every lower ladder, including the Firmament cycle |

All gains derive from the current requirement threshold, never from overshoot. Huge overshoots therefore cannot feed a larger reward back into the same reset. Unbinding's reward exponent and Essence multiplier exponent satisfy `(1/5) × 5 = 1`, Realization's satisfy `(1/6) × 6 = 1`, Confluence's satisfy `(1/8) × 8 = 1`, Apotheosis's satisfy `(1/9) × 9 = 1`, Zenith's satisfy `(1/10) × 10 = 1`, Eternity's satisfy `(1/11) × 11 = 1`, and Infinitude's satisfy `(1/12) × 12 = 1`, Paragon's satisfy `(1/13) × 13 = 1`, Apex's satisfy `(1/14) × 14 = 1`, Ultima's satisfy `(1/15) × 15 = 1`, Pinnacle's satisfy `(1/16) × 16 = 1`, Summit's satisfy `(1/17) × 17 = 1`, Horizon's satisfy `(1/18) × 18 = 1`, Eschaton's satisfy `(1/19) × 19 = 1`, Firmament's satisfy `(1/20) × 20 = 1`, and Loom's satisfy `(1/21) × 21 = 1`, matching reward growth to each sharply scaling requirement.

Resonance/Harmony, Conduits, Attunements, Aether Laws, Vows, Aeon Edicts, Luminary Accords, Zenith Decrees, Eternity Doctrines, Infinitude Tenets, Paragon Sigils, Apex Seals, Ultima Mandates, Pinnacle Crests, Summit Crowns, Horizon Mirrors, Eschaton Verdicts, Firmament Edicts, Loom Edicts, the Aetheric Lattice, Imprint Vault, Aetheric Tethers, Aetheric Capacitance, Aetheric Harmonics, Aetheric Convection, Aetheric Prisms, the Growing Breach, Spindle threads, Weft routes, and Relays survive every layer; each reset re-arms the Vault's single conversion slot. Convergence keeps the Transcendence count so repeated Convergences add ladder levels rather than replaying the entire early climb. Unbinding deliberately restarts both Transcendence and Convergence counts, making each new Essence cycle rebuild its Axiom record. Realization restarts every ladder below it, including Essence, so each new Nova cycle must re-earn its way up the full reset stack. Confluence restarts every ladder below it, including Novae, while banked and lifetime Aeons and the Edict shop remain permanent. Apotheosis restarts every ladder below it, including the Aeon cycle, while banked and lifetime Luminaries and the Accord shop remain permanent. Zenith restarts every ladder below it, including the Luminary cycle, while banked and lifetime Zeniths and the Decree shop remain permanent. Eternity restarts every ladder below it, including the Zenith cycle, while banked and lifetime Eternities and the Doctrine shop remain permanent. Infinitude restarts every ladder below it, including the Eternity cycle, while banked and lifetime Infinitudes and the Tenet shop remain permanent. Paragon restarts every ladder below it, including the Infinitude cycle, while banked and lifetime Paragons and the Sigil shop remain permanent. Apex restarts every ladder below it, including the Paragon cycle, while banked and lifetime Apexes and the Seal shop remain permanent. Ultima restarts every ladder below it, including the Apex cycle, while banked and lifetime Ultimates and the Mandate shop remain permanent. Pinnacle restarts every ladder below it, including the Ultima cycle, while banked and lifetime Pinnacles and the Crest shop remain permanent. Summit restarts every ladder below it, including the Pinnacle cycle, while banked and lifetime Summits and the Crown shop remain permanent. Horizon restarts every ladder below it, including the Summit cycle, while banked and lifetime Horizons and the Mirror shop remain permanent. Eschaton restarts every ladder below it, including the Horizon cycle, while banked and lifetime Eschatons and the Verdict shop remain permanent. Firmament restarts every ladder below it, including the Eschaton cycle, while banked and lifetime Firmaments, the Firmament Edict shop and the Lattice remain permanent. Aetheric Loom restarts every ladder below it, including the Firmament cycle, while Loomshards, their lifetime total, the Loom Edict shop, and every older permanent investment remain permanent.

## Relays and idle play

Relays automate exactly the purchases and resets available manually; they never invent a separate production source. Reset Relays resolve deepest-first and wait for a 60-second minimum run age, preserving time for Flux, Resonance, and purchase tracks to grow. Offline catch-up invokes the same Relay pass between simulation chunks.

The Conduit Relay buys bounded batches rather than draining all Aether. The Condense Relay preserves a large Flux reserve. The Priming Relay cannot remain trapped at zero production after a reset. The Unbinding Relay becomes available after the first manual Unbinding, the Realization Relay after the first manual Realization, the Confluence Relay after the first manual Confluence, the Apotheosis Relay after the first manual Apotheosis, the Zenith Relay after the first manual Zenith, and the Eternity Relay after the first manual Eternity. The Infinitude Relay becomes available after the first manual Infinitude. Reset Relays still resolve deepest-first, with Aetheric Loom above Firmament above Eschaton above Horizon above Summit above Pinnacle above Ultima above Apex above Paragon above Infinitude above Eternity above Zenith. The Paragon Relay becomes available after the first manual Paragon, the Apex Relay becomes available after the first manual Apex, the Ultima Relay becomes available after the first manual Ultima, the Pinnacle Relay becomes available after the first manual Pinnacle, the Summit Relay becomes available after the first manual Summit, the Horizon Relay after the first manual Horizon, and the Eschaton Relay after the first manual Eschaton. The Loom Relay becomes available after the first Aetheric Loom and automates only that deepest ready reset. A ready deeper reset always blocks every shallower automatic reset while its own relay is still missing.

## Scaling guarantees

These invariants live in `js/config.js` and are exercised by tests:

- Generator units: ×1.15 cost against linear unit output.
- Generator milestones: ×1.25 per doubling of the unit count from 25 (a power law the exponential unit price outruns at every count).
- Generator Upgrades: ×10 cost against a ×3 effect that the Aetheric Lattice can raise to at most ×8.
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
- Firmament Edicts: ×1e96 Aether and ×1e78 Firmament costs against effects no larger than ×2.
- Loom Edicts: ×1e102 Aether and ×1e84 Loomshard costs against effects no larger than ×2.
- Aetheric Lattice: ×1e10 Aether and ×4 Resonance costs against a +0.15 milestone-base step and a +0.05 Upgrade-step step (capped at 100 weaves, so the Upgrade step stays below the ×10 Upgrade price). The value of a weave never rises.
- Lattice Keystones: ×10 per level over the next weave's price, against a ×1e12 surcharge-threshold step capped at three levels. Keystones never touch output, so they cannot outrun the economy they serve.
- Lattice Cadence: level `k` costs the next weave's price ×`100^k` Aether and ×`4^k` Resonance, against a bounded three-step threshold contraction. Its value-per-cost probe falls as weave depth increases, and the exponential unit-price curve still outruns milestone output.
- Lattice Anchor: level `k` costs tier `k−1` at its ladder origin (base cost × `1.15^25`) times `1000^k` Aether and `10^k` Resonance, against a bounded three-step lowering of the first milestone threshold (25 → 18 → 12 → 8 units). It shifts the ladder by a constant factor only, its value-per-cost probe falls as level grows, and the exponential unit-price curve still outruns milestone output. Pricing from the weave curve or from a deep tier's current unit price was measured to gate Anchor #2 for a full day and is deliberately avoided.
- Aetheric Tethers: each level adds a bounded linear predecessor-milestone bonus, while both prices grow exponentially in bounded predecessor milestone steps and ×100 per level. The simulator checks value per price in both currencies across level and predecessor-step sweeps.
- Imprint Vault: each event's Resonance requirement grows ×1e12 while its threshold-derived reward grows ×1e4; the lifetime geometric sum feeds a cubed global multiplier, and one armed slot prevents unscaled sweeping.
- Aetheric Capacitance: each tier level multiplies that tier's Aether by `1 + 0.1 × level × (1 + milestone steps)`, while Aether and Flux prices grow `1e12×` and `1e6×` per level. The effect is linear in level and steps; the prices are geometric, so value per price falls monotonically and levels are unbounded.
- Aetheric Harmonics: every Capacitor level raises a global Harmonic Order weighted by its tier's milestone steps, and three Resonance tracks multiply all Aether by `1 + 0.1 × Order × levels`. Each track costs `1e12 × 1e15^level` Aether and `1e4 × 1e5^level` Resonance; the geometric dual price outruns the linear field, so value per price falls at every level and every Order depth.
- Aetheric Convection: each tier level multiplies that tier's Aether by `1 + 0.01 × level × depth`, where depth is `log10(1 + UPG_POWER^upgrades × conduitPower^conduits)` — the same stack that prices its units. Aether price is `genUnitCost(i) × 1e6 × 1e6^level` and Resonance `1e8 × 1e6^level`. The effect is linear in level and logarithmic in depth; both prices are geometric, so value per level falls at every depth and the generator ladder still sets the pace.
- Aetheric Prisms: each active link diverts `0.2` of its source's raw Flux and converts it at the target base ratio × `1 + 0.25 × level`; the Aether price grows `1e6×` and the Nova price grows `10×` per level (plus `2×` per link), while the effect is linear, so value per price falls monotonically. Only one route produces, and both adjacent tiers are required.
- Growing Breach: each level multiplies *all* Aether by `1 + 0.05 × L × resonancePrice(L)` with `resonancePrice(L) = 1e12 × 100^L`, while the Aether price carries a saturating lifetime-Essence exponent `1 − 0.9^L`. The effect is linear in level; both prices are geometric (Aether ratio always ≥ 100×), so value per price falls at every level and every Essence total, and levels are unbounded.
- Condense: ×1.5 Flux cost after every conversion in a run.
- Reset requirements: ×8, ×1000, ×1e8, ×1e6, ×1e60, ×1e36, ×1e36, ×1e36, ×1e48, ×1e60, ×1e72, ×1e96, ×1e120, ×1e144, ×1e168, ×1e192, ×1e216, ×1e240, and ×1e264, then ×1e288 for Aetheric Loom across the twenty ladders.

A mantissa-plus-nested-exponent `Decimal` carries the economy beyond ordinary scientific notation. Non-finite input is rejected, bulk purchases use bounded binary searches, timestamps are validated, and saves are migrated and sanitized field by field.

### Current Expansion 47 pacing

The current save-v47 build completed matched 24-hour simulator runs. The Aetheric Recurrence genuinely stitched **level 1** at **17 h 40 m** (the first Zenith, in the same pass as the Reliquary consecration and Chronicle inscription), stood on **804 counted turns** by the final frame, and paid **×3.24** prestige into Eternity #1 the same minute (559 turns counted at the turn) — lifetime Eternities `8.722e23` against `2.695e23` in the control, a ratio of exactly the counted testimony at the turn (final-frame prestige ×4.22 once the count is complete). The Chronicle still inscribed **level 1** and paid **×3.97** at the turn (final-frame ×5.44 on 4,439 epochs), the Reliquary still consecrated **level 1** and peaked at **8 live milestone steps** (**×1.96**), Residue kindled **6/6** (**789** events), the Palimpsest **6/6** (**789** echoes, peak **11**), Continuance **6/6 wards / 4,439 epochs**, Tethers completed **87/87 levels across 29/29 links** (first at **1 h 48 m**), **804 Convergences**, Confluence #1 **17 h 39 m**, Zenith #1 **17 h 39 m**, Eternity #1 **17 h 40 m**, **30/30** tiers, **45/65** unlock flags, life Aether milestone `4.000e8133`, final-frame Aether/s `4.593e6582`.

The matched `SIM_RECURRENCE=0` control made **zero** stitches/testimonies and reproduced the save-v46 build's displayed finals exactly (lifetime Eternities `2.695e23`, life Aether `4.000e8133`, final Aether/s `6.062e5339`); the enabled/control Eternity ratio is the ×3.24 counted testimony — inert until earned, with the pre-Zenith simulator log identical between arms. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full ledger, diagnostics, and the deferred-horizon math.

**Infinitude, Firmament, and Aetheric Loom remained at zero in every arm** (enabled lifetime Eternities `8.722e23`, ×1.15 short of Infinitude's `1e24` gate; control ×3.71 short), so this is not a claim that the deepest gates are reachable in one day. The exact-threshold Infinitude/Loom engine tests pass in the full suite, but organic deep-gate progression remains deferred to the Expansion 50 structural review. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full ledger and diagnostics.

### Historical pacing below

These earlier entries are retained as historical baselines, not current-save acceptance evidence.

The historical save-v35 build completed three genuine 24-hour simulator runs. The default run reached **18 Imprint conversions** (first at **1 h 35 m**), **87/87 Tether levels across 29/29 links** (first at **1 h 48 m**), **879 Convergences**, and **Apotheosis #1 at 16 h 09 m**, with lifetime Aether `1.661e8020` and 29/53 unlock flags. The matched `SIM_IMPRINT=0` control made **zero** conversions, reached **874 Convergences**, and reached Apotheosis at **16 h 17 m**; Unbinding #1/#2 moved from 2 h 51 m/4 h 28 m to 2 h 59 m/4 h 36 m. The matched `SIM_OVERDRIVE=0` control still made **18 conversions** and reached Apotheosis at **16 h 09 m**, with lifetime Aether `8.299e8019` and zero heat. All three runs used the real engine/automation loop, reported `imprint ledger exact ...: true` and `tether value per level falls: true`, and contained no `NaN`, `Infinity`, or `undefined`. **Zenith through Aetheric Loom remained at zero in every arm**, so this is not a claim that the deepest gates are reachable in one day. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full table and diagnostics.

The figures below are historical pre-Loom baselines, not a verified result for the current save-v45 build. The current Loom outcomes and the completed 24-hour run are recorded in [FIELD_REPORT.md](FIELD_REPORT.md).

The Expansion 30 build also completed a bounded early-game smoke run:

```bash
SIM_SECONDS=60 npm run simulate
```

It exited 0 with lifetime Aether `158`, Loomshards `0`, and no Aetheric Loom reached. Its finite-budget Loom Edict probe bought 24 levels from `1e1600` Aether/Loomshard budgets. This early-game smoke run does **not** establish deep-gate reachability.

The default `npm run simulate` 24-hour progression run also completed with exit 0, reaching lifetime Aether `2.074e7429`, 835 Convergences, all 30 generator tiers, and 21/45 unlock flags. Aetheric Capacitance unlocked at 1 h 30 m alongside the first Lattice weave and finished the day with 2657 levels across the thirty tiers. Firmaments and Loomshards remained `0`, so Aetheric Loom was **not reached**. The first Loom gate requires `1e24` lifetime Firmaments; this is a measured non-reachability result under the simulator's greedy policy, not a claim that the gate is impossible. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full table.

The Expansion 30 default 24-hour run completed with exit 0 in **79 s** of wall clock: lifetime Aether `1.004e7696`, 860 Convergences, 30/30 generator tiers, 24/48 unlock flags, 2763 Capacitor levels, Aetheric Harmonics tuned to `43, 43, 43` (`×35643.7`), 1050 Convection levels (35 on every tier, strongest `×476.6`), Lattice Anchors maxed at **3/3** (Anchor #2 at **1 h 53 m**, #3 at 2 h 5 m — previously gated for the whole day), **12/87 Tether levels** (first at 1 h 53 m), and **102 Growing Breach levels across all 29 conduits** (field `×5.100e216`, first charged at 1 h 53 m), so the newest layer is genuinely reached and exercised under the real bot policy. Unbinding #1 lands at 3 h 20 m, Realization #1 at 6 h 58 m, Confluence #1 at 16 h 37 m and Apotheosis #1 at 16 h 38 m. The matched ablation (`SIM_BREACH=0`, 74 s) buys no Breach levels, finishes at lifetime Aether `2.096e7441` (~10²⁵⁵ less), and reaches Unbinding #1/Confluence ~30 minutes later — while still maxing Anchors and linking Tethers, confirming the Anchor/Tether root fixes stand without the Breach. Against the preserved previous-build control (Anchors `1/3`, Tethers `0/87`, Apotheosis at 17 h 17 m), no rung is skipped and the two previously dead layers now play. Firmaments and Loomshards remain `0`, so Aetheric Loom is still not reached in a day-scale run; every stagnation probe, including `breach value per level falls`, reports `true`. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full Expansion 30 table.

The historical save-v31 default 24-hour run completed with exit 0 in about **64 s**. It reached lifetime Aether `2.009e7696`, 860 Convergences (median gap 2 m), all 30 generator tiers, and 25/49 unlock flags. The first Prism was charged and produced at **6 h 58 m**; the run installed **452 levels across all 29 links**, with positive raw Prism flow on 416 one-second ticks and a peak raw converted stream of `3.824e286` Aether/s. Realization #2, Confluence #1 and Apotheosis #1 remained at 16 h 37 m, 16 h 37 m and 16 h 38 m. Firmaments and Loomshards stayed `0`, so Aetheric Loom was not reached. The final snapshot is after a reset and therefore shows zero active Prism flow; the pre-tick telemetry, not that empty snapshot, is the production evidence. `prism value per level falls` and every other stagnation probe reported `true`, and the log contained no `NaN`, `Infinity` or `undefined`.

The matched `SIM_PRISM=0` control completed in about **63 s** with the historical lifetime Aether `1.004e7696`, the same 860 Convergences and the recorded Realization/Confluence/Apotheosis milestones. It bought no Prism levels and recorded no positive Prism flow. Relay ownership, Tether and Breach levels, and Convection's 1050-level total matched, but conduit totals (**131559 vs 131646**) and Convection depth/strongest (**1356.7 / ×475.859766660147 vs 1358.8 / ×476.597290149524**) differed. Thus the Prism arm's roughly 2× lifetime-Aether difference is a measured outcome of the two simulator policies, not a skipped reset rung or a numerical failure. The complete-route preparation policy remains an open balance-policy item, so this is not a mechanic-only causal estimate. See [FIELD_REPORT.md](FIELD_REPORT.md) for the full current table and the inherited deep-gate caveats.

A historical 24-hour `tools/simulate.mjs` run used the real economy and automation loops with an active greedy purchasing policy:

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
| First Infinite Loom Engine | 1 h 13 m |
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
| First Unbinding / Essence | 4 h 4 m |
| First Vow | 4 h 10 m |
| First Realization / Novae | 7 h 42 m |
| Second Unbinding cycle rebuild | 14 h 34 m |
| Second Realization | 17 h 22 m |
| First Confluence / Aeons | 17 h 22 m |
| First Aeon Edict | 17 h 22 m |
| First Apotheosis / Luminaries | 17 h 22 m |
| First Luminary Accord | 17 h 22 m |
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
| First Firmament / Firmaments | beyond the 24-hour pacing window |
| First Aetheric Loom / Loomshards | not reached in the historical baseline |
| First Aetheric Capacitance | 1 h 30 m |

The first Convergence gap is 18 minutes; later gaps settle to a two-minute median under full automation. By 24 simulated hours the run reaches 831 Convergences, five Unbindings, two Realizations, one Confluence and one Apotheosis, with 353 Lattice weaves (milestone power ×54.2), 90 levels of every Aether Law, two levels of every Aeon Edict, two levels of every Luminary Accord, 865 Attunement levels and a lifetime total of `2.5e7407` Aether. All thirty generator tiers are used, and the early tiers carry 116 / 93 / 75 / 50 / 41 units, so their count milestones are live during normal play. The transfinite pair lands just after the Infinite Loom Engine (1 h 14 m and 1 h 16 m), the Ouroboros/Boundless pair follows at 1 h 17 m and 1 h 18 m, the Diagonal Engine and Ackermann Reactor land at 1 h 20 m and 1 h 21 m, the Busy Beaver Engine and Goodstein Reactor land at 1 h 22 m and 1 h 23 m, the Hydra Reactor and Graham Engine land at 1 h 25 m and 1 h 26 m, the TREE function engine at 1 h 27 m, the first Convergence at 1 h 29 m (which is also the first weave — the Lattice is earned there, not merely affordable), the Rayo Generator at 1 h 29 m, the Strong Critical Graph, Loader Number Engine, Fish Number Engine and Xi Function Reactor at 1 h 33 m, 1 h 35 m, 1 h 36 m and 1 h 38 m, the first Unbinding at 4 h 4 m, the first Realization at 7 h 42 m, the fourth Unbinding at 14 h 34 m, and Confluence and Apotheosis at 17 h 22 m. Each Realization still rebuilds the ladder beneath it. In that historical baseline, Zenith, Eternity, Infinitude, Paragon, Apex, Ultima, Pinnacle, Summit, Horizon, Eschaton, Firmament and Aetheric Loom remained beyond the day-scale loop: their first gates are lifetime `1e24` of the previous currency (`1e8` Infinitudes), so they are patient long-term targets rather than rapid reset sweeps. This is historical pacing context, not a current Loom reachability claim.

**The Lattice weave layer is measured two ways.** A 1-hour run is identical to the pre-Lattice baseline (`1.836e84` lifetime Aether, 8 of 30 tiers, the same milestone times to the second), because nothing about the Lattice is reachable before the first Convergence — the layer cannot touch the early game it does not appear in. Over 24 hours the weave-first run finishes slightly *ahead* of the same bot on the previous build (identical economy, no Lattice): 831 Convergences against 827, the first Unbinding at 4 h 4 m instead of 4 h 9 m, Confluence and Apotheosis at 17 h 22 m instead of 17 h 27 m, and `2.5e7407` lifetime Aether against `1.6e7402`. The gain is modest in the total because the deep endgame is bound by the 60-second reset floor rather than by output; where production *is* the constraint the layer is enormous — a tier at 116 units and 150 Upgrade levels produces `1.7e67` times more Aether at full weave, and the same tier's milestone factor alone rises from ×1.95 to ×159,000.

Finite-budget stagnation probes remain bounded: 1e14 Aether buys 56 Upgrade levels without a measurable production ratio change in the configured probe, 1e30 Aether buys 217 Conduit levels, paired 1e1000 Aether/Axiom budgets buy 143 Aether Law levels, a 1e1000 Essence budget buys 2,996 Vow levels across the six tracks, paired 1e1000 Aether/Aeon budgets buy 181 Aeon Edict levels, paired 1e1000 Aether/Luminary budgets buy 179 Luminary Accord levels, paired 1e1000 Aether/Zenith budgets buy 135 Zenith Decree levels, paired 1e1000 Aether/Eternity budgets buy 105 Eternity Doctrine levels after the overflow repair, and paired 1e1000 Aether/Infinitude budgets buy 77 Infinitude Tenet levels, paired 1e1000 Aether/Paragon budgets buy 53 Paragon Sigil levels, paired 1e1000 Aether/Apex budgets buy 38 Apex Seal levels, paired 1e1000 Aether/Ultima budgets buy 26 Ultima Mandate levels, and paired 1e1000 Aether/Pinnacle budgets buy 16 Pinnacle Crest levels, paired 1e1000 Aether/Summit budgets buy 11 Summit Crown levels, paired 1e1000 Aether/Horizon budgets buy 6 Horizon Mirror levels, paired 1e1200 Aether/Eschaton budgets buy 14 Eschaton Verdict levels, and paired 1e1400 Aether/Firmament budgets buy 20 Firmament Edict levels; paired 1e1600 Aether/Loomshard budgets buy 24 Loom Edict levels. The milestone curve is bounded the same way: from 1 unit to a trillion, the aether-per-price value of one more unit of a tier never stops falling, and the Lattice curve is probed identically — the aether value of one more weave falls monotonically from the first weave to the sixty-fourth, while the price at the cap stays finite (`1.000e10000006` Aether and `9.802e602060` Resonance).

**Pre-Cadence Keystone control:** With Keystones off (`SIM_KEYSTONE=0`) a six-hour run matches the pre-Keystone baseline to the second: lifetime `1.382e3682` Aether, 191 weaves, Convergence #10 at 3 h 15 m, Convergence #50 at 5 h 30 m and unbinding #2 at 5 h 41 m. The only difference is the new Keystone unlock flag (12 of 39 flags, against 11 of 38). With Keystones on, the first two are bought at 1 h 31 m and 1 h 36 m, and the six-hour lifetime rises to `5.173e3687`, about 3.7×10⁵ times the baseline. Convergence and unbinding pacing is unchanged. Over 24 hours all three levels are bought (the third at 14 h 47 m). The run reaches 831 Convergences, 353 weaves, five unbindings, two Realizations, one Confluence and one Apotheosis, the same counts and milestone times as the pre-Keystone 24-hour run. Lifetime Aether is `1.963e7408`, about eight times the pre-Keystone `2.454e7407`, because the Keystones lift the deep-stack surcharge. The run finishes with the threshold at 1e48 and no NaN, Infinity or runaway values. These are control measurements with Cadence disabled; current Cadence outcomes are in [FIELD_REPORT.md](FIELD_REPORT.md).

## Current Expansion 50 validation

The save-v50 default 24-hour simulation exited 0 in about **7 m 34 s**. It reached Infinitude at **17h 40m**, Firmament and Aetheric Loom at **17h 41m**, and installed the first Spindle thread and first Weft route in that same minute. The enabled run finished with **805 Convergences**, lifetime Aether **4.000e8133**, final Aether/s **6.460e3966**, **120 Spindle threads**, **203 Weft levels across all 29 routes**, and **24,960 active Weft ticks**; all Weft probes, including `weft newest layer exercised`, passed. The matched `SIM_WEFT=0` run also exited 0, bought **0 routes**, retained **3.342e25** banked Loomshards, and finished at **1.075e3962 Aether/s** with the same deep milestones and lifetime Aether. The enabled/control final-rate ratio is approximately **60,093×** under these two policies; it is a simulator measurement, not a universal player-balance claim. See [FIELD_REPORT.md](FIELD_REPORT.md) for the complete ledger and caveats.

## Development

```bash
npm test                         # 929 unit, migration, UI, and wiring tests
SIM_SECONDS=60 npm run simulate  # bounded early-game Loom smoke run
npm run simulate                 # one simulated day (intentionally intensive)
SIM_SECONDS=21600 npm run simulate   # six simulated hours
TRACE=1 SIM_SECONDS=21600 npm run simulate
SIM_WEAVE=0 SIM_SECONDS=21600 npm run simulate   # same run, Lattice weaving off
SIM_KEYSTONE=0 SIM_SECONDS=21600 npm run simulate # same run, Keystones off
SIM_CADENCE=0 SIM_SECONDS=21600 npm run simulate # same run, Cadence off
SIM_ANCHOR=0 SIM_SECONDS=21600 npm run simulate  # same run, Anchor off
SIM_TETHER=0 SIM_SECONDS=21600 npm run simulate  # same run, Tethers off
SIM_TETHER_POLICY=1 SIM_SECONDS=21600 npm run simulate  # deliberate link development
SIM_TETHER_POLICY=1 SIM_TETHER=0 SIM_SECONDS=21600 npm run simulate  # matched control
SIM_CONVECTION=0 SIM_SECONDS=21600 npm run simulate  # same run, Convection off (relay too)
SIM_BREACH=0 SIM_SECONDS=21600 npm run simulate      # same run, Growing Breach off (relay too)
SIM_PRISM=0 npm run simulate                         # matched no-Prism control
SIM_OVERDRIVE=0 npm run simulate                     # matched no-Overdrive control
SIM_VIGIL=0 npm run simulate                         # matched no-Vigil control
SIM_CONSTELLATION=0 npm run simulate                 # Constellation policy ablated
SIM_SYNTHESIS=0 npm run simulate                     # Synthesis policy ablated
SIM_CONTINUANCE=0 npm run simulate                   # matched no-Continuance-ward control
SIM_EPHEMERIS=0 npm run simulate                     # matched no-focused-inheritance control
SIM_PALIMPSEPT=0 npm run simulate                    # matched no-inscription control
SIM_RESIDUE=0 npm run simulate                       # matched no-Residue control
SIM_RELIQUARY=0 npm run simulate                     # matched no-Reliquary control
SIM_CHRONICLE=0 npm run simulate                     # matched no-Chronicle control
SIM_RECURRENCE=0 npm run simulate                    # matched no-Recurrence control
SIM_SPINDLE=0 npm run simulate                       # matched no-Spindle-thread control
SIM_WEFT=0 npm run simulate                          # matched no-Weft-route control
SIM_IMPRINT=0 npm run simulate                       # matched no-Vault-conversion control
```

`SIM_TETHER_POLICY=1` gives the first incomplete reached adjacent link a 25×
generator-value boost in both arms. It changes simulator ranking only; engine
rules, prices, and reset behavior are identical. The paired commands are useful
for exercising the policy, but the current six-hour runs do **not** establish a
Tether lifetime advantage: enabled and disabled displayed lifetimes were
`3.704e4089` and `2.971e4090`, with matched Unbinding times. Treat that result
as an inconclusive balance/accounting diagnostic, not a passing A/B; see
[FIELD_REPORT.md](FIELD_REPORT.md) for the caveat and exact commands.

`SIM_PRISM=0` is the matched no-Prism control. With Prisms enabled, the simulator reserves the first Nova from Nova-funded relays until the first route is installed. Its route policy runs after automation and may buy missing adjacent generator units only when the complete route, including the Prism price, is affordable; this is simulator policy, not a new live-game relay or an engine bypass. Pre-tick flow telemetry records actual production before a later reset can empty the route.

`SIM_WEFT=0` disables only the bot's Weft route purchases; the engine's routes remain available to a player who has a real predecessor thread. `SIM_SPINDLE=0` likewise disables only thread purchases, not the engine's Spindle effects.

`SIM_IMPRINT=0` disables only the simulator's manual Vault conversions; it does not bypass the engine or fabricate a ledger. `SIM_CONSTELLATION=0` ablates the Constellation *policy* (no star chasing); the passive star multiplier is derived from live counts and is reported as still active rather than pretending the layer is gone. `SIM_SYNTHESIS=0` ablates the Synthesis *policy* (no shared charges); the passive chord is still derived from the live shapes and reported as active. `SIM_CONTINUANCE=0` ablates only the bot's ward purchases; the engine's real Convergence inheritance and epoch ledger remain available to a player who buys them. `SIM_EPHEMERIS=0` ablates only the bot's focused-inheritance policy: it never calls `setContinuanceFocus`, while ward purchases, permanent epochs, and uniform Continuance inheritance remain active. `SIM_PALIMPSEPT=0` ablates only the bot's inscription purchases and its inscribe-before-turning Upgrade spending; the engine echo remains available to a player who buys inscriptions, and the control reproduces the previous build's displayed finals exactly. `SIM_RESIDUE=0` ablates only the bot's residue purchases and its kindle-before-turning Amplifier spending; the engine residue remains available to a player who buys charge, and the control reproduces the save-v43 build's displayed finals exactly. `SIM_RELIQUARY=0` ablates only the bot's Relic elections and consecrations; the engine testimony remains available to a player who earns a Zenith and consecrates. `SIM_CHRONICLE=0` ablates only the bot's Chronicle inscriptions; the engine banked testimony remains available to a player who earns a Zenith and inscribes, and the control reproduces the save-v45 build's displayed finals exactly. `SIM_RECURRENCE=0` ablates only the bot's Recurrence stitches; the engine counted testimony remains available to a player who earns a Zenith and stitches, and the control reproduces the save-v46 build's displayed finals exactly. With wards installed, the enabled bot arms only immediately before a ready Convergence, compares projected whole-ladder Aether/s against broadcast, and rejects a focused next-unit cost increase; these are conservative player policies, not engine rules. Both arms use the same one-tick post-disclosure manual-reset routing floor, preventing zero-length reset chains without changing the relay floor or early-game policy. `SIM_OVERDRIVE=0` zeroes heat every sub-tick while leaving the rest of the economy unchanged. `SIM_VIGIL=0` never lights the vigil and drains the watch, leaving every other policy identical. Use these paired runs for Vault, Overdrive and Vigil balance measurements; `SIM_VIGIL_LOOKAHEAD` (seconds, default 420) sets how early the bot dims before the next deep gate.

The engine (`js/engine.js`) is DOM-free; `js/ui.js` renders; `js/main.js` wires actions and timers. All balance constants are in `js/config.js`. See [FIELD_REPORT.md](FIELD_REPORT.md) for the current canonical ledger; [AUDIT.md](AUDIT.md) remains historical audit context.
