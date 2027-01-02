/**
 * Small, pure policies shared by the headless simulator and its regressions.
 * These are player-policy decisions, not engine reset rules.
 */

/** One real simulation tick after disclosure before a manual reset chain. */
export const CONTINUANCE_RUN_FLOOR = 1;

/**
 * Whether the simulator may run its deepest-first manual reset chain.
 *
 * Before Continuance is disclosed, preserve the legacy early-game policy. Once
 * disclosed, a fresh reset has runSeconds = 0; waiting one tick prevents a
 * deeper reset and a shallower reset from firing in the same batch with no
 * production or stack left to inherit. The engine and relay floor are untouched.
 */
export function manualResetChainReady(state, continuanceDisclosed) {
  if (!continuanceDisclosed) return true;
  const seconds = Number(state && state.runSeconds);
  return Number.isFinite(seconds) && seconds >= CONTINUANCE_RUN_FLOOR;
}
