import test from "node:test";
import assert from "node:assert/strict";
import { Decimal, D } from "../js/decimal.js";

const close = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b)), `${a} != ${b}`);

test("basic arithmetic", () => {
  assert.equal(D(2).add(3).toNumber(), 5);
  assert.equal(D(2).mul(3).toNumber(), 6);
  assert.equal(D(10).div(4).toNumber(), 2.5);
  close(D(2).pow(10).toNumber(), 1024);
  close(D(9).sqrt().toNumber(), 3);
  close(D(1000).log10().toNumber(), 3);
});

test("normalization keeps mantissa in [1,10)", () => {
  const d = D(1234);
  assert.ok(d.m >= 1 && d.m < 10);
  assert.equal(d.e, 3);
});

test("add aligns exponents and drops negligible terms", () => {
  assert.equal(D(1e20).add(1).toString(), D(1e20).toString());
  assert.equal(D(1e20).add(1e20).toNumber(), 2e20);
  assert.equal(D(1.5).add(2.5).toNumber(), 4);
});

test("subtraction across signs", () => {
  assert.equal(D(5).sub(3).toNumber(), 2);
  assert.equal(D(3).sub(5).toNumber(), -2);
  assert.equal(D(-3).sub(-5).toNumber(), 2);
  assert.equal(D(1e20).sub(1).toString(), D(1e20).toString());
});

test("exponents beyond 1e308 (googology range)", () => {
  const a = D(1e200).mul(D(1e200)); // 1e400
  assert.equal(a.toString(), "1.000e400");
  const b = a.mul(a); // 1e800
  assert.ok(b.toString().startsWith("1.000e800"));
  const c = D(10).pow(1000000); // 1e1000000
  assert.ok(c.toString().startsWith("1.000e"));
  assert.ok(c.gt(Decimal.fromString("1e308")));
});

test("nested exponent arithmetic stays stable", () => {
  const big = D(10).pow(1000000);
  const sum = big.add(big);
  assert.equal(sum.mul(0.5).toString(), big.toString());
  assert.ok(big.add(1).eq(big)); // 1 is negligible
  assert.ok(big.pow(2).gt(big));
});

test("comparison and ordering", () => {
  assert.ok(D(2).lt(D(3)));
  assert.ok(D(-2).lt(D(-1)));
  assert.ok(Decimal.fromString("1e400").gt(Decimal.fromString("1e300")));
  assert.ok(Decimal.fromString("1e400").gt(Decimal.fromString("1e399")));
  assert.ok(D(0).lt(D(1)));
});

test("pow with fractional exponent", () => {
  close(D(4).pow(0.5).toNumber(), 2);
  close(D(8).pow(1 / 3).toNumber(), 2);
  close(D(2).pow(-1).toNumber(), 0.5);
});

test("floor and toNumber", () => {
  assert.equal(D(3.7).floor().toNumber(), 3);
  assert.equal(D(-3.2).floor().toNumber(), -4);
  assert.equal(D(1e400).toNumber(), Infinity);
});

test("JSON round-trip including nested exponents", () => {
  for (const v of [D(0), D(123.456), D(1e400), D(10).pow(1e6), D(-9.87e5)]) {
    const back = Decimal.fromJSON(v.toJSON());
    assert.equal(back.toString(), v.toString());
  }
});

test("string round-trip", () => {
  assert.equal(Decimal.fromString("1.5e3").toNumber(), 1500);
  assert.equal(Decimal.fromString("-2.5").toNumber(), -2.5);
  assert.equal(Decimal.fromString("0").toNumber(), 0);
});

test("division by zero throws", () => {
  assert.throws(() => D(1).div(0));
});

test("non-finite input is clamped, never NaN", () => {
  const a = Decimal.fromNumber(NaN);
  assert.ok(a.isZero());
  const b = Decimal.fromNumber(Infinity);
  assert.ok(Number.isFinite(b.m));
});

test("overflowing string exponents clamp in the correct direction", () => {
  const huge = "9".repeat(400);
  assert.equal(Decimal.fromString(`1e-${huge}`).toString(), "0");
  assert.equal(Decimal.fromString(`0e${huge}`).toString(), "0");
  assert.ok(Decimal.fromString(`1e${huge}`).gt(D(1e300)));
  assert.ok(Decimal.fromString(`-1e${huge}`).isNegative());
});

// Regression: `pow` used to require an integer exponent, so every fractional
// power (upgrade effects like 1.15^L, prestige gains like ratio^0.5) silently
// saturated to a whole number of multiplications.
test("fractional exponents are honoured, not floored", () => {
  const v = D(10).pow(3.5);
  // 10^3.5 = 3162.27...
  assert.ok(v.gt(D(3162)) && v.lt(D(3163)), v.toString());
  assert.equal(Number.isInteger(v.e), true, "normalised exponent stays integral");
  assert.ok(D(3162) !== null);
});

test("pow with integer exponents stays exact in the mantissa", () => {
  const v = D("1.15").pow(115);
  // exact value is 9.24e6; a floored-power bug produced 1.15 or 1.0e7 instead
  assert.ok(v.gt(D(9e6)) && v.lt(D(1e7)), v.toString());
});

test("exponent stays integral through repeated multiplication", () => {
  let v = D(1);
  for (let i = 0; i < 200; i++) v = v.mul(D("1.7"));
  assert.equal(Number.isInteger(v.e), true);
  assert.ok(v.gt(0) && v.lt(D(1e50)));
});

test("values that differ only in the mantissa still compare correctly", () => {
  const a = D(0).add(D("2.79e12"));
  const b = D(0).add(D("1.82e12"));
  assert.equal(a.gt(b), true);
  assert.equal(b.gt(a), false);
  assert.equal(a.cmp(b) > 0, true);
});

test("toNumber keeps the sign of astronomically large values", () => {
  // The plain-exponent shortcut returned +Infinity for every exponent > 308,
  // including negative mantissas: D("-1e400").toNumber() was +Infinity.
  assert.equal(D("-1e400").toNumber(), -Infinity);
  assert.equal(D("1e400").toNumber(), Infinity);
  assert.equal(D("-1e309").toNumber(), -Infinity);
});

test("nested negative exponents underflow to zero instead of Infinity", () => {
  // 10^(-1e10) written with a Decimal exponent: its toNumber used to return
  // +Infinity (the nested branch ignored both sign and magnitude), which then
  // made floor() produce the MAX sentinel for a value that is nearly zero.
  const tiny = new Decimal(1, D("-1e10"));
  assert.equal(tiny.toNumber(), 0);
  assert.equal(tiny.floor().toString(), "0");
  const tinyNeg = new Decimal(-1, D("-1e10"));
  assert.equal(tinyNeg.toNumber(), 0);
  assert.equal(tinyNeg.floor().toString(), "-1");
  const hugeNeg = new Decimal(-1, D("1e10"));
  assert.equal(hugeNeg.toNumber(), -Infinity);
});

test("floor of a negative value that underflows to zero is -1, not 0", () => {
  assert.equal(D("-1e-400").floor().toString(), "-1");
  assert.equal(D("1e-400").floor().toString(), "0");
  assert.equal(D("-0.5").floor().toString(), "-1");
});

test("fromString parses the nested-exponent notation toString produces", () => {
  const nested = new Decimal(1, D(10).pow(10000)); // 10^(1e10000)
  assert.ok(nested.e instanceof Decimal, "fixture really is nested");
  const back = Decimal.fromString(nested.toString());
  assert.ok(back.cmp(nested) === 0, `${back.toString()} != ${nested.toString()}`);
  const tinyBack = Decimal.fromString("1.000e-1.45e6");
  assert.ok(tinyBack.gt(0) && tinyBack.lt(1), tinyBack.toString());
  assert.equal(Decimal.fromString("+5").toNumber(), 5);
  for (const bad of ["1ee5", "e5", "1e", "1.2.3e4", "--5", "abc", "1e5x"]) {
    assert.throws(() => Decimal.fromString(bad), undefined, bad);
  }
  // A crafted tower of exponents must fail cleanly, not overflow the stack.
  assert.throws(() => Decimal.fromString("1e".repeat(500) + "1"));
});

test("toInt accepts float dust but never silently truncates real fractions", () => {
  assert.equal(D(2).toInt(), 2);
  assert.equal(D("3.0000000000001").toInt(), 3, "float dust rounds cleanly");
  assert.equal(D("3.5").toInt(), null, "real fractions are rejected, not floored");
  assert.equal(D("-2").toInt(), -2, "negative integers are usable exponents");
  assert.equal(D(1e30).toInt(), null, "out of safe range");
});
