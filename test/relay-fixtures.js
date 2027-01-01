// Frozen source layouts for historical migration fixtures. Keys are the save
// version being migrated *from*; no layout is derived from the current registry.
// Returning fresh objects keeps the existing `findIndex((r) => r.id === id)`
// assertions intact without allowing a fixture to mutate the frozen ID list.
const LAYOUTS = Object.freeze({
  10: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "zenith",
    "apotheosis", "confluence", "realize",
  ]),
  11: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "eternity",
    "zenith", "apotheosis", "confluence", "realize",
  ]),
  12: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "infinitude",
    "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  13: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "paragon",
    "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  14: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "apex", "paragon",
    "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  15: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "ultima", "apex",
    "paragon", "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  16: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "pinnacle", "ultima",
    "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  17: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "summit", "pinnacle",
    "ultima", "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
    "confluence", "realize",
  ]),
  18: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "horizon", "summit",
    "pinnacle", "ultima", "apex", "paragon", "infinitude", "eternity", "zenith",
    "apotheosis", "confluence", "realize",
  ]),
  19: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "ascend", "singularity", "transcend", "converge", "unbind", "eschaton", "horizon",
    "summit", "pinnacle", "ultima", "apex", "paragon", "infinitude", "eternity",
    "zenith", "apotheosis", "confluence", "realize",
  ]),
  25: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "lattice", "ascend", "singularity", "transcend", "converge", "unbind", "firmament",
    "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex", "paragon",
    "infinitude", "eternity", "zenith", "apotheosis", "confluence", "realize",
  ]),
  // v26 appended the Loom Relay; v27 added Capacitance (no relay); v28 inserted
  // the Harmonics Relay at the head of the Resonance group. Both layouts are
  // frozen here so a later registry insertion can never rewrite history.
  27: Object.freeze([
    "prime", "gen", "resonator", "upgrade", "amplifier", "conduit", "condense",
    "lattice", "ascend", "singularity", "transcend", "converge", "unbind",
    "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima", "apex",
    "paragon", "infinitude", "eternity", "zenith", "apotheosis", "confluence",
    "realize", "loom",
  ]),
  28: Object.freeze([
    "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
    "condense", "lattice", "ascend", "singularity", "transcend", "converge",
    "unbind", "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima",
    "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
    "confluence", "realize", "loom",
  ]),
  29: Object.freeze([
    "prime", "harmonic", "gen", "resonator", "upgrade", "amplifier", "conduit",
    "condense", "lattice", "ascend", "singularity", "transcend", "converge",
    "unbind", "firmament", "eschaton", "horizon", "summit", "pinnacle", "ultima",
    "apex", "paragon", "infinitude", "eternity", "zenith", "apotheosis",
    "confluence", "convection", "realize", "loom",
  ]),
});

export function historicalRelays(version) {
  const ids = LAYOUTS[version];
  if (!ids) throw new RangeError(`unknown historical relay layout ${version}`);
  return ids.map((id) => ({ id }));
}
