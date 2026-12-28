# Aetherbound

A small, self-contained incremental game about growing a single number — **Aether** —
as far as mathematics will let it. No build step, no dependencies, no puzzles:
just generators, upgrades, multipliers and two reset layers.

## Play

```bash
npm run serve      # then open http://localhost:8080
```

Or open `index.html` directly in a browser (it uses native ES modules).

## The loop

- **Harvest** (click) and **Surge** (timed ×3) are the active half of the game.
- **Generators** produce Aether every second; from the Flux Condenser upward they
  also produce **Flux**.
- **Upgrades** triple a single generator. **Amplifiers** spend Aether *and* Flux to
  double all Aether production. **Condense** turns Flux straight into Aether.
- **Ascension** resets the run and grants **Stardust**, a permanent Aether multiplier.
- **Singularity** is the deeper reset: it also wipes Stardust and grants **Cores**,
  an even larger permanent multiplier.

Every mechanic spends or produces the primary currency (Aether), and every secondary
currency (Flux, Stardust, Cores) exists only to grow Aether.

## Design guarantees

- Upgrade costs always grow faster than the production they grant, so income
  stagnates within a run and a reset becomes necessary.
- Prestige requirements scale steeply (8× per Ascension, 1000× per Singularity) and
  prestige gains are derived from the *threshold*, not the overshoot, so the reset
  layers cannot hyperinflate or be swept accidentally.
- Numbers are stored with a break-the-infinity style `Decimal` (mantissa + nested
  exponent), so the game stays correct into googology-scale values.

## Development

```bash
npm test        # unit tests for the number engine, economy and save validation
npm run simulate  # headless balance/pacing report
```

See [AUDIT.md](AUDIT.md) for the Expansion 1 code audit.
