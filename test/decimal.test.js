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
