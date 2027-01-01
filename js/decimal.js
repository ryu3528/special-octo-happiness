/**
 * Decimal - a compact, break-the-infinity style arbitrary-scale number.
 *
 * Representation: value = m * 10^e
 *   - m is a JS number with |m| in [1, 10) (or exactly 0)
 *   - e is either a JS number or another Decimal (for exponents beyond 1e308),
 *     which lets the game reach googology-scale values such as 1e1.5e6.
 *
 * All operations are pure: they never mutate the receiver.
 */

const MAX_SIG = 15; // significant digits kept when aligning exponents
/** Exact powers of ten used by the integer fast paths in `toNumber`. */
const POW10 = [
  1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13,
  1e14, 1e15,
];

export class Decimal {
  /**
   * @param {number} m mantissa
   * @param {number|Decimal} [e=0] exponent
   */
  constructor(m, e = 0) {
    if (e instanceof Decimal) {
      this.m = m;
      this.e = e;
      this._normalizeBig();
    } else {
      this.m = m;
      this.e = e;
      this._normalize();
    }
    Object.freeze(this);
  }

  _normalize() {
    if (!Number.isFinite(this.m) || !Number.isFinite(this.e)) {
      // Non-finite input is clamped to a sentinel so the game can never
      // persist NaN/Infinity into a save file. The sign and zero cases matter
      // for untrusted save strings: a huge negative exponent means zero, not
      // the positive maximum, and 0 times an infinite exponent is still zero.
      if (Number.isNaN(this.m) || Number.isNaN(this.e) || this.m === 0 || this.e === -Infinity) {
        this.m = 0;
        this.e = 0;
      } else {
        this.m = this.m < 0 ? -1 : 1;
        this.e = 1e15;
      }
      return;
    }
    if (this.m === 0) {
      this.e = 0;
      return;
    }
    this._cleanExp();
    // Fast path: the overwhelmingly common shape is a canonical mantissa in
    // [1, 10) with an integer exponent. Nothing below can change such a value,
    // so skip the log/pow scaling pass entirely. This is the single hottest
    // branch in the game: every economy value is a Decimal, and the deep
    // simulation builds hundreds of thousands of them.
    const absFast = Math.abs(this.m);
    if (absFast >= 1 && absFast < 10 && Number.isInteger(this.e) &&
        Math.abs(this.e) < 1e15) return;
    // Fold any fractional part of the exponent into the mantissa so `e` is
    // always an integer for plain numbers. Comparisons assume that: two
    // normalized mantissas in [1,10) can only be ordered by exponent when the
    // exponents are integers. Before this, `10^11.9802516407` (mantissa 2.92)
    // compared *smaller* than `1.82e12` (exponent 12), which let shop functions
    // overspend into negative currency and brick a save.
    if (Math.abs(this.e) < 1e15 && !Number.isInteger(this.e)) {
      const floorE = Math.floor(this.e);
      this.m *= Math.pow(10, this.e - floorE);
      this.e = floorE;
    }
    // Fast path for the shape arithmetic produces most often: one order of
    // magnitude out of range, which needs exactly one scale step. Dividing by
    // `Math.pow(10, 1)` below is the identical operation, so this only skips
    // the logarithm.
    if (absFast >= 10 && absFast < 100) {
      this.m /= 10;
      this.e += 1;
      return;
    }
    // Scale the mantissa into [1, 10) in one exponent-aligned step when
    // possible. Dividing by 10 repeatedly compounds a rounding error per
    // division: D(456) used to come out as 456.00000000000006 because 456/10/10
    // rounds twice while 456/100 rounds once and lands on the nearest mantissa.
    // Dust in a mantissa propagates into cost comparisons and save payloads.
    const abs = Math.abs(this.m);
    if (abs !== 0) {
      const k = Math.floor(Math.log10(abs));
      if (k > -307 && k < 307) {
        this.m /= Math.pow(10, k);
        this.e += k;
        // One corrective pass for log10's edge cases (its result can sit an
        // ulp below or above the true integer boundary).
        if (Math.abs(this.m) >= 10) {
          this.m /= 10;
          this.e += 1;
        } else if (Math.abs(this.m) < 1) {
          this.m *= 10;
          this.e -= 1;
        }
      } else {
        let guard = 0;
        while (Math.abs(this.m) >= 10 && guard++ < 400) {
          this.m /= 10;
          this.e += 1;
        }
        guard = 0;
        while (Math.abs(this.m) < 1 && guard++ < 400) {
          this.m *= 10;
          this.e -= 1;
        }
      }
    }
  }

  /**
   * Strip floating-point residue from a numeric exponent.
   *
   * Values that travel through the logarithmic `pow` path pick up exponents
   * such as 2556.0000000000005 (the true value is 10^2556, the residue is a
   * rounding artifact). Left alone it is harmless numerically but it prints as
   * "1.000e2556.0000000000005" and it accumulates across saves. Twelve
   * significant digits is far below the 15 digits the mantissa carries, so
   * this is lossless at display scale while keeping exponents canonical.
   */
  _cleanExp() {
    if (typeof this.e !== "number") return;
    // Fast path: an exponent that is already a whole number has no residue to
    // strip, and integer exponents are the shape every normalized value has.
    // `toPrecision` allocates a string, so guarding it here removes the single
    // largest cost in the game's number layer.
    if (Number.isInteger(this.e)) return;
    const r = Number(this.e.toPrecision(12));
    if (Number.isFinite(r)) this.e = r;
  }

  _normalizeBig() {
    // The nested-exponent constructor is public, so it must be as defensive as
    // the plain-number path. A crafted Decimal or an overflowing intermediate
    // must never leave a NaN mantissa behind: NaN makes every later comparison
    // false and can turn an affordability check into an accidental free buy.
    if (!Number.isFinite(this.m)) {
      if (Number.isNaN(this.m) || this.m === 0) {
        this.m = 0;
        this.e = 0;
      } else {
        this.m = this.m < 0 ? -1 : 1;
        this.e = 1e15;
      }
      return;
    }
    if (this.m === 0) {
      this.e = 0;
      return;
    }
    if (Math.abs(this.m) >= 10 || Math.abs(this.m) < 1) {
      this.e = this.e.add(Math.log10(Math.abs(this.m)));
      this.m = Math.sign(this.m);
    }
  }

  // ---- constructors -------------------------------------------------------

  static from(v) {
    if (v instanceof Decimal) return v;
    if (typeof v === "number") return Decimal.fromNumber(v);
    if (typeof v === "string") return Decimal.fromString(v);
    if (v && typeof v === "object") return Decimal.fromJSON(v);
    throw new TypeError(`Cannot convert ${String(v)} to Decimal`);
  }

  static fromNumber(n) {
    if (!Number.isFinite(n)) {
      if (Number.isNaN(n)) return Decimal.ZERO;
      return n > 0 ? Decimal.MAX : Decimal.NEG_MAX;
    }
    return new Decimal(n, 0);
  }

  static fromString(s, _depth = 0) {
    s = String(s).trim();
    if (s === "") return Decimal.ZERO;
    // A nested-exponent value prints as e.g. "1.000e1.45e6", where everything
    // after the first `e` is itself a Decimal exponent. Parsing must accept
    // that shape (recursively) so `toString()` output round-trips instead of
    // throwing and silently zeroing a googology-scale balance in `safeDec`.
    // The depth cap mirrors `fromJSON`: a crafted string of `1e1e1e…` must
    // fail cleanly rather than exhaust the call stack.
    if (_depth > 128) throw new Error(`Invalid Decimal string: ${s}`);
    const eAt = s.search(/e/i);
    if (eAt === -1) {
      if (!/^[+-]?\d*\.?\d+$/.test(s)) throw new Error(`Invalid Decimal string: ${s}`);
      return new Decimal(parseFloat(s), 0);
    }
    const mantStr = s.slice(0, eAt);
    const expStr = s.slice(eAt + 1);
    if (!/^[+-]?\d*\.?\d+$/.test(mantStr)) {
      throw new Error(`Invalid Decimal string: ${s}`);
    }
    const mant = parseFloat(mantStr);
    if (/e/i.test(expStr)) {
      return new Decimal(mant, Decimal.fromString(expStr, _depth + 1));
    }
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(expStr)) {
      throw new Error(`Invalid Decimal string: ${s}`);
    }
    return new Decimal(mant, parseFloat(expStr));
  }

  static fromJSON(o) {
    if (!o || typeof o !== "object") return Decimal.ZERO;
    // Saves are untrusted input. Walk exponent towers iteratively so a
    // hand-edited payload cannot exhaust the call stack during load while still
    // leaving ample room for every practical googology-scale value.
    const mantissas = [];
    let node = o;
    let exponent = 0;
    for (let depth = 0; node && typeof node === "object"; depth++) {
      if (depth > 128) return Decimal.ZERO;
      const m = Number(node.m);
      if (!Number.isFinite(m)) return Decimal.ZERO;
      mantissas.push(m);
      if (typeof node.e === "number" && Number.isFinite(node.e)) {
        exponent = node.e;
        break;
      }
      if (node.e && typeof node.e === "object") {
        node = node.e;
        continue;
      }
      exponent = 0;
      break;
    }
    if (!mantissas.length || !node || typeof node !== "object") return Decimal.ZERO;
    let value = new Decimal(mantissas[mantissas.length - 1], exponent);
    for (let i = mantissas.length - 2; i >= 0; i--) {
      value = new Decimal(mantissas[i], value);
    }
    return value;
  }

  toJSON() {
    return {
      m: this.m,
      e: this.e instanceof Decimal ? this.e.toJSON() : this.e,
    };
  }

  // ---- basics -------------------------------------------------------------

  get sign() {
    return Math.sign(this.m);
  }

  isZero() {
    return this.m === 0;
  }

  isNegative() {
    return this.m < 0;
  }

  neg() {
    return new Decimal(-this.m, this.e);
  }

  abs() {
    return new Decimal(Math.abs(this.m), this.e);
  }

  /**
   * Compare absolute values. Returns -1, 0 or 1.
   *
   * The fast path orders by exponent first, then mantissa. That is only valid
   * when both exponents are plain integers. A fractional exponent is possible
   * on a nested Decimal exponent at googology scale (e.g. `pow` with a
   * fractional exponent produces `1e3.5`), and there "larger exponent"
   * disagrees with the true value whenever the mantissas straddle a power of
   * ten: `10^3.5` (3162) was compared as *greater* than `9.9e3` (9900) because
   * 3.5 > 3. That corrupted every `cmp`-based check — cost affordability,
   * `floor`, bulk-buy searches — at the deepest scales. When either exponent is
   * not a plain integer, fall back to comparing the exact `log10` values, which
   * is monotonic in the value and correct for any exponent shape.
   */
  cmpAbs(b) {
    const a = this.abs();
    b = b.abs();
    if (
      typeof a.e === "number" &&
      typeof b.e === "number" &&
      Number.isInteger(a.e) &&
      Number.isInteger(b.e)
    ) {
      if (a.e !== b.e) return a.e < b.e ? -1 : 1;
      if (a.m === b.m) return 0;
      return a.m < b.m ? -1 : 1;
    }
    return a.log10().cmp(b.log10());
  }

  /** Full signed comparison. */
  cmp(b) {
    b = Decimal.from(b);
    if (this.m === 0 && b.m === 0) return 0;
    if (this.m === 0) return b.m > 0 ? -1 : 1;
    if (b.m === 0) return this.m > 0 ? 1 : -1;
    const s1 = Math.sign(this.m);
    const s2 = Math.sign(b.m);
    if (s1 !== s2) return s1 < s2 ? -1 : 1;
    const c = this.cmpAbs(b);
    return s1 > 0 ? c : -c;
  }

  eq(b) { return this.cmp(b) === 0; }
  ne(b) { return this.cmp(b) !== 0; }
  lt(b) { return this.cmp(b) < 0; }
  lte(b) { return this.cmp(b) <= 0; }
  gt(b) { return this.cmp(b) > 0; }
  gte(b) { return this.cmp(b) >= 0; }

  static _addExp(a, b) {
    if (a instanceof Decimal || b instanceof Decimal) {
      return Decimal.from(a).add(Decimal.from(b));
    }
    return a + b;
  }

  static _subExp(a, b) {
    if (a instanceof Decimal || b instanceof Decimal) {
      return Decimal.from(a).sub(Decimal.from(b));
    }
    return a - b;
  }

  /** this.e - b.e, as a number when small, else a Decimal. */
  _expDiff(b) {
    return Decimal._subExp(this.e, b.e);
  }

  // ---- arithmetic ---------------------------------------------------------

  add(b) {
    b = Decimal.from(b);
    if (this.m === 0) return b;
    if (b.m === 0) return this;
    if (Math.sign(this.m) === Math.sign(b.m)) {
      if (this.m < 0) return this.abs().add(b.abs()).neg();
      return this._addPos(b);
    }
    // Opposite signs: subtract the smaller magnitude from the larger.
    const c = this.cmpAbs(b);
    if (c === 0) return Decimal.ZERO;
    if (c > 0) return this._subPos(b.abs());
    return b._subPos(this.abs()).neg();
  }

  /** this + b, both strictly positive. */
  _addPos(b) {
    let big = this;
    let small = b;
    if (big.cmpAbs(small) < 0) [big, small] = [small, big];
    const diff = big._expDiff(small);
    if (diff instanceof Decimal) {
      if (diff.gt(MAX_SIG)) return big;
      return big._addAligned(small, diff.toNumber());
    }
    if (diff > MAX_SIG) return big;
    return big._addAligned(small, diff);
  }

  _addAligned(small, d) {
    const m = this.m + small.m * Math.pow(10, -d);
    return new Decimal(m, this.e);
  }

  sub(b) {
    b = Decimal.from(b);
    if (b.m === 0) return this;
    if (this.m === 0) return b.neg();
    if (Math.sign(this.m) !== Math.sign(b.m)) return this.add(b.neg());
    if (this.m < 0) {
      // (-|a|) - (-|b|) = |b| - |a|
      return b.abs().sub(this.abs());
    }
    return this._subPos(b);
  }

  /** this - b, both non-negative; may return a negative result. */
  _subPos(b) {
    const c = this.cmpAbs(b);
    if (c < 0) return b._subPos(this).neg();
    if (c === 0) return Decimal.ZERO;
    const diff = this._expDiff(b);
    if (diff instanceof Decimal) {
      if (diff.gt(MAX_SIG)) return this;
      return this._subAligned(b, diff.toNumber());
    }
    if (diff > MAX_SIG) return this;
    return this._subAligned(b, diff);
  }

  _subAligned(b, d) {
    const m = this.m - b.m * Math.pow(10, -d);
    return new Decimal(m, this.e);
  }

  mul(b) {
    b = Decimal.from(b);
    if (this.m === 0 || b.m === 0) return Decimal.ZERO;
    return new Decimal(this.m * b.m, Decimal._addExp(this.e, b.e));
  }

  div(b) {
    b = Decimal.from(b);
    if (b.m === 0) throw new Error("Division by zero");
    if (this.m === 0) return Decimal.ZERO;
    return new Decimal(this.m / b.m, Decimal._subExp(this.e, b.e));
  }

  /**
   * Returns the integer value when this is a small whole number, else null.
   *
   * The tolerance matters: normalization divides the mantissa repeatedly, so
   * the integer 115 is stored as 1.1500000000000001e2 and a strict
   * `Number.isInteger(toNumber())` check fails. That silently pushed `pow` onto
   * its logarithmic path for integer exponents, which collapsed the mantissa to
   * 1 and produced fractional exponents (see `_normalize`).
   */
  toInt() {
    if (this.e instanceof Decimal) return null;
    if (this.e < 0) return null;
    const n = this.toNumber();
    if (!Number.isFinite(n) || Math.abs(n) > 1e6) return null;
    const r = Math.round(n);
    if (Math.abs(n - r) > Math.abs(n) * 1e-12) return null;
    return r;
  }

  /** this^b, computed as 10^(b * log10(this)) for non-integer exponents. */
  pow(b) {
    b = Decimal.from(b);
    if (b.m === 0) return Decimal.ONE;
    if (this.m === 0) return Decimal.ZERO;
    const bi = b.toInt();
    if (bi !== null) {
      if (bi >= 0) return this._powInt(bi);
      return this._powInt(-bi).recip();
    }
    if (this.m < 0) throw new Error("Negative base with non-integer exponent");
    return Decimal.pow10(this.log10().mul(b));
  }

  _powInt(n) {
    let result = Decimal.ONE;
    let base = this;
    while (n > 0) {
      if (n & 1) result = result.mul(base);
      base = base.mul(base);
      n = Math.floor(n / 2);
    }
    return result;
  }

  recip() {
    return Decimal.ONE.div(this);
  }

  sqrt() {
    return this.pow(0.5);
  }

  log10() {
    if (this.m === 0) return Decimal.NEG_MAX;
    const eD = Decimal.from(this.e);
    return eD.add(Math.log10(Math.abs(this.m)));
  }

  static pow10(x) {
    x = Decimal.from(x);
    if (x.m === 0) return Decimal.ONE;
    // Keep small exponents as plain numbers so values like 1.0123 stay clean
    // (and floor()/toInt() keep working) instead of nesting a Decimal exponent.
    const n = x.toNumber();
    if (Number.isFinite(n) && Math.abs(n) < 1e15) return new Decimal(1, n);
    return new Decimal(1, x);
  }

  static pow(base, exp) {
    return Decimal.from(base).pow(exp);
  }

  floor() {
    if (this.m === 0) return Decimal.ZERO;
    let e = this.e;
    if (e instanceof Decimal) {
      const n = e.toNumber();
      if (n === Infinity) return this; // astronomically large: already integer-scale
      if (n === -Infinity) {
        // Exponent below -308: the magnitude is far under 1, so the floor is
        // decided by the sign alone. Returning `this` (the old behaviour,
        // because a nested negative exponent's toNumber overflowed to
        // +Infinity) turned a tiny value into the MAX sentinel.
        return this.m < 0 ? Decimal.fromNumber(-1) : Decimal.ZERO;
      }
      e = n;
    }
    if (e < 0) {
      const n = this.toNumber();
      if (n !== 0) return Decimal.fromNumber(Math.floor(n));
      // toNumber underflowed to zero (magnitude < 1 but non-zero): a negative
      // value floors to -1, not 0. `D("-1e-400").floor()` used to give 0.
      return this.m < 0 ? Decimal.fromNumber(-1) : Decimal.ZERO;
    }
    if (e < 15) return Decimal.fromNumber(Math.floor(this.toNumber()));
    return this;
  }

  toNumber() {
    let e = this.e;
    const signedInf = this.m < 0 ? -Infinity : Infinity;
    if (e instanceof Decimal) {
      const n = e.toNumber();
      if (n === Infinity) return signedInf;
      if (n === -Infinity) return 0; // 10^(-huge) underflows, whatever the sign
      if (Math.abs(n) > 308) return n > 0 ? signedInf : 0;
      e = n;
    }
    if (e > 308) return signedInf;
    if (e < -324) return 0;
    // Fast paths for the shapes the economy produces most often: an exponent of
    // zero returns the mantissa untouched, and a small non-negative exponent
    // whose product lands exactly on a safe integer cannot carry the double
    // rounding dust the decimal-literal path exists to avoid.
    if (e === 0) {
      // Round away far-under-precision residue exactly the way the decimal
      // literal below does (2.9999999999999996 -> 3), without allocating a
      // string. The mantissa is in [1, 10), so the product stays a safe integer.
      return Math.round(this.m * 1e14) / 1e14;
    }
    if (e > 0 && e <= 15) {
      const scaled = this.m * POW10[e];
      if (Number.isSafeInteger(scaled)) return scaled;
    }
    // Reconstruct through the decimal literal rather than a binary multiply:
    // `m * 10^e` rounds twice (once when the mantissa was stored, once in the
    // product) and printed dust like 456.00000000000006 or 455.99999999999994,
    // which then floored to visibly wrong prices. Parsing "m e±k" as a decimal
    // literal rounds once, straight to the intended value.
    if (e >= -307 && e <= 307) {
      const n = Number(`${this.m.toPrecision(MAX_SIG)}e${e}`);
      if (Number.isFinite(n)) return n;
    }
    return this.m * Math.pow(10, e);
  }

  // ---- formatting ---------------------------------------------------------

  toString() {
    if (this.m === 0) return "0";
    if (this.e instanceof Decimal) {
      return `${this.m.toFixed(3)}e${this.e.toString()}`;
    }
    if (this.e >= -6 && this.e <= 21) {
      return Decimal._plain(this.toNumber());
    }
    return `${this.m.toFixed(3)}e${this.e}`;
  }

  static _plain(n) {
    if (!Number.isFinite(n)) return n > 0 ? "Infinity" : "-Infinity";
    return String(n);
  }

  static max(...vals) {
    return vals.reduce((a, b) => (a.gte(b) ? a : b));
  }

  static min(...vals) {
    return vals.reduce((a, b) => (a.lte(b) ? a : b));
  }
}

Decimal.ZERO = new Decimal(0, 0);
Decimal.ONE = new Decimal(1, 0);
Decimal.MAX = new Decimal(9.999, 1e15);
Decimal.NEG_MAX = new Decimal(-9.999, 1e15);

export const D = (v) => Decimal.from(v);
export default Decimal;
