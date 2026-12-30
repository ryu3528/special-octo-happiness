import test from "node:test";
import assert from "node:assert/strict";
import { D } from "../js/decimal.js";
import { fmt, fmtTime, fmtInt } from "../js/format.js";

test("plain and suffixed numbers", () => {
  assert.equal(fmt(D(0)), "0");
  assert.equal(fmt(D(5)), "5.00");
  assert.equal(fmt(D(1500)), "1.50K");
  assert.equal(fmt(D(2.5e6)), "2.50M");
  assert.equal(fmt(D(1e33)), "1.00Dc");
});

test("rounded mantissas promote to the next suffix instead of printing 1000K", () => {
  assert.equal(fmt(D(999999)), "1.00M");
  assert.equal(fmt(D("9.996e5")), "1.00M");
  assert.equal(fmt(D("9.9999e8")), "1.00B");
  assert.equal(fmt(D("9.995e32")), "1.00Dc");
  assert.equal(fmt(D("9.996e14")), "1.00Qa");
  assert.equal(fmt(D("9.996e33")), "10.00Dc");
  assert.equal(fmt(D("9.996e36")), "9.996e36");
  assert.equal(fmt(D(-999999)), "-1.00M");
});

test("small and large exponents use scientific notation", () => {
  assert.equal(fmt(D(0.001)), "1.000e-3");
  assert.equal(fmt(D(0.0000001)), "1.000e-7");
  assert.equal(fmt(D(1e40)), "1.000e40");
});

test("googology-scale nested exponents format without crashing", () => {
  const huge = D(10).pow(1000000);
  const out = fmt(huge);
  assert.ok(out.includes("e"));
  assert.ok(!out.includes("undefined"));
  assert.ok(!out.includes("NaN"));
});

test("negative numbers keep their sign", () => {
  assert.equal(fmt(D(-5)), "-5.00");
  assert.equal(fmt(D(-1e6)), "-1.00M");
});

test("time formatting", () => {
  assert.equal(fmtTime(45), "45s");
  assert.equal(fmtTime(125), "2m 5s");
  assert.equal(fmtTime(3700), "1h 1m");
  assert.equal(fmtTime(NaN), "0s");
  assert.equal(fmtTime(Infinity), "0s");
});

test("integer formatting never leaks invalid values into the UI", () => {
  assert.equal(fmtInt(1234.9), "1,234");
  assert.equal(fmtInt(-2), "0");
  assert.equal(fmtInt(NaN), "0");
  assert.equal(fmtInt(Infinity), "0");
});
