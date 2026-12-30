import { Decimal } from "./decimal.js";

const SUFFIX = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

/** Human-readable number formatting that stays legible into googology range. */
export function fmt(d) {
  d = Decimal.from(d);
  if (d.isZero()) return "0";
  const neg = d.isNegative();
  const a = d.abs();
  let out;
  if (a.e instanceof Decimal) {
    // Nested exponent: 1.23e1.45e6
    out = `${a.m.toFixed(2)}e${expStr(a.e)}`;
  } else if (a.e >= -2 && a.e < 3) {
    const n = a.toNumber();
    out = n >= 100 ? Math.floor(n).toString() : n.toFixed(2);
  } else if (a.e >= 3 && a.e <= 33) {
    let tier = Math.floor(a.e / 3);
    // One rounding via the decimal literal keeps 4.56e5 at "456.00K" instead
    // of drifting an ulp around the 100-boundary suffix switch.
    let mant = Number(`${a.m.toPrecision(12)}e${a.e - tier * 3}`);
    // Rounding can push the mantissa over the 1000 boundary (9.996e5 rounds to
    // "1000K"); promote it to the next suffix so no value ever prints as
    // "1000K" / "1000M" / "1000No".
    const step = (m) => Number(m.toFixed(m >= 100 ? 0 : 2));
    if (step(mant) >= 1000 && tier + 1 < SUFFIX.length) {
      tier += 1;
      mant /= 1000;
    }
    out = `${step(mant).toFixed(mant >= 100 ? 0 : 2)}${SUFFIX[tier]}`;
  } else {
    // Small negative exponents and anything past Dc use scientific notation.
    out = `${a.m.toFixed(3)}e${a.e}`;
  }
  return neg ? "-" + out : out;
}

function expStr(e) {
  if (e instanceof Decimal) return `${e.m.toFixed(2)}e${expStr(e.e)}`;
  return String(e);
}

export function fmtTime(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value)) return "0s";
  const s = Math.max(0, Math.floor(value));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function fmtInt(n) {
  const value = Number(n);
  // Counts are sanitized on load, but keep the renderer safe for direct or
  // tampered callers too: invalid values must never leak NaN/Infinity into the
  // page, and negative counts have no meaningful display.
  if (!Number.isFinite(value)) return "0";
  return Math.max(0, Math.floor(value)).toLocaleString("en-US");
}
