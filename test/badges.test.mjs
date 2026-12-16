import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGE_H, BADGE_LEVELS, badgeLadder, badgeLevel } from "../src/badges.mjs";

test("ladder: 1 h steps for 10 levels, then 2 h, then 3 h once past 50 h", () => {
  assert.deepEqual(BADGE_H, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28]);
  assert.equal(BADGE_H.length, BADGE_LEVELS);
  const long = badgeLadder(40);
  assert.equal(long[19], 30);   // still 2 h steps below 50 h
  assert.equal(long[29], 50);   // 2 h up to 50
  assert.equal(long[30], 53);   // then 3 h each
  assert.equal(long[39], 80);
});
test("level from watched seconds", () => {
  assert.equal(badgeLevel(0), 0);
  assert.equal(badgeLevel(3599), 0);
  assert.equal(badgeLevel(3600), 1);
  assert.equal(badgeLevel(10 * 3600), 10);
  assert.equal(badgeLevel(11 * 3600 + 3599), 10);
  assert.equal(badgeLevel(12 * 3600), 11);
  assert.equal(badgeLevel(28 * 3600), 19);
  assert.equal(badgeLevel(500 * 3600), 19);
});
