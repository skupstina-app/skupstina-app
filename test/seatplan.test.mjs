import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/page/js/28-seatplan.js", import.meta.url), "utf8");
const { seatPlan, hallSeats } = new Function(src + ";return {seatPlan,hallSeats}")();
const ring = new Map(hallSeats(1).seats.map((p) => [p.key, p.ring]));

test("no free seat in front of an automatic seat, blocked seats stay empty", () => {
  // two groups, 200 MPs; group 0 has many saved seats in the back row, so its defaults get pushed around
  const L = [...Array(200)].map((_, i) => ({ id: i + 1, g: i < 120 ? 0 : 1, seat: i < 30 ? `6-${1 + (i % 3)}-${i % 8}` : null }));
  const blocked = ["0-3-1"];
  const p = seatPlan(L, { blocked, seat: (m) => m.seat, grp: (m) => m.g, rank: () => 3, name: () => "", id: (m) => m.id });
  assert.ok(!p.empty.includes("0-3-1") && ![...p.at.values()].includes("0-3-1"));
  const backAuto = Math.max(...L.filter((m) => !p.saved.has(m)).map((m) => ring.get(p.at.get(m))));
  for (const k of p.empty) assert.ok(ring.get(k) >= backAuto - 1, `free seat ${k} in front of row ${backAuto}`);
});
