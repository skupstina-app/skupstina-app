import { test } from "node:test";
import assert from "node:assert/strict";
import { kada, kadaN, kadaDatum } from "../src/kada.mjs";

// Friday 18 Dec 2026, 12:00 in Belgrade (UTC+1)
const NOW = Date.UTC(2026, 11, 18, 11, 0);
const day = (back) => new Date(Date.UTC(2026, 11, 18 - back, 12)).toISOString().slice(0, 10);
const k = (back, o) => kada(day(back), { now: NOW, ...o });

test("past: the words step with the distance", () => {
  const want = { 0: "danas", 1: "juče", 2: "prekjuče", 3: "pre 3 dana", 5: "pre 5 dana", 6: "pre 6 dana", 7: "pre nedelju dana",
    8: "pre 8 dana", 13: "pre 13 dana", 14: "pre dve nedelje", 17: "pre dve nedelje", 18: "pre tri nedelje", 24: "pre tri nedelje",
    25: "pre mesec dana", 37: "pre mesec dana", 38: "pre mesec i po", 44: "pre mesec i po" };
  for (const [n, w] of Object.entries(want)) assert.equal(k(+n), w, n + " days back");
});

test("after 44 days the date, with the year only when it is not this one", () => {
  assert.equal(k(45), "3. novembar");
  assert.equal(kada("2026-10-12", { now: NOW }), "12. oktobar");
  assert.equal(kada("2025-12-30", { now: NOW }), "30. decembar 2025.");
});

test("ahead: sutra, prekosutra, za N dana …", () => {
  const want = { 1: "sutra", 2: "prekosutra", 4: "za 4 dana", 7: "za nedelju dana", 10: "za 10 dana", 15: "za dve nedelje", 30: "za mesec dana" };
  for (const [n, w] of Object.entries(want)) assert.equal(kada(day(-n), { now: NOW }), w, n + " days ahead");
});

test("cap, rel and max", () => {
  assert.equal(k(1, { cap: true }), "Juče");
  assert.equal(k(60, { rel: true }), "");
  assert.equal(k(60, { cap: true }), "19. oktobar");
  assert.equal(k(5, { max: 2 }), "13. decembar");
  assert.equal(k(5, { max: 2, rel: true }), "");
  assert.equal(k(100, { max: 999, rel: true }), "", "max never goes past 44 days");
});

test("the day turns at Belgrade midnight, not UTC", () => {
  const d = "2026-12-18";
  assert.equal(kada(d, { now: Date.UTC(2026, 11, 18, 22, 30) }), "danas"); // 23:30 in Belgrade
  assert.equal(kada(d, { now: Date.UTC(2026, 11, 18, 23, 30) }), "juče"); // 00:30 on the 19th in Belgrade
  assert.equal(kadaN(d, Date.UTC(2026, 11, 20, 11)), 2);
});

test("bad input gives nothing", () => {
  for (const v of [null, undefined, "", "juče", 5]) assert.equal(kada(v, { now: NOW }), "");
  assert.equal(kadaDatum("2026-12-05", NOW), "5. decembar");
});
