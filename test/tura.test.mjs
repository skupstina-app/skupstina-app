import { test } from "node:test";
import assert from "node:assert/strict";
import { turCut, turPlace, turStep } from "../src/tura.mjs";

const over = (p, bw, bh, h) => p.x < h.x + h.w && p.x + bw > h.x && p.y < h.y + h.h && p.y + bh > h.y;
test("no hole: the middle of the screen", () => assert.deepEqual(turPlace(390, 844, 300, 200, []), { x: 45, y: 322, side: "", a: 0 }));
test("tab icon at the bottom: the bubble sits above it, the arrow over the icon, inside the screen", () => {
  const h = { x: 324, y: 780, w: 56, h: 44 }, p = turPlace(390, 844, 320, 180, [h]);
  assert.equal(p.side, "up"); assert.equal(p.y, 780 - 16 - 180); assert.equal(p.x, 390 - 320 - 12);
  assert.equal(p.x + p.a, 324 + 28);
});
test("row near the top: below it", () => assert.equal(turPlace(390, 844, 320, 180, [{ x: 16, y: 90, w: 358, h: 88 }]).side, "down"));
test("tall column on the right of a wide screen: beside it, never over it", () => {
  const h = { x: 1000, y: 80, w: 400, h: 780 }, p = turPlace(1440, 900, 340, 180, [h]);
  assert.equal(p.side, "left"); assert.equal(over(p, 340, 180, h), false);
});
test("a hole that fills the phone: covers as little as it can, no arrow, still on screen", () => {
  const p = turPlace(390, 844, 340, 180, [{ x: 16, y: 140, w: 358, h: 620 }]);
  assert.equal(p.side, ""); assert.equal(p.y, 12); // 52 px over its top, 108 px over its bottom
});
test("two holes: neither is covered when there is room", () => {
  const H = [{ x: 240, y: 780, w: 56, h: 44 }, { x: 16, y: 140, w: 358, h: 210 }], p = turPlace(390, 844, 340, 180, H);
  H.forEach((h) => assert.equal(over(p, 340, 180, h), false));
});
test("small phone: never off the screen", () => {
  const p = turPlace(320, 568, 296, 200, [{ x: 8, y: 60, w: 304, h: 440 }]);
  assert.ok(p.x >= 12 && p.y >= 12 && p.x + 296 <= 308 && p.y + 200 <= 556);
});
test("the cut-out is a closed path on whole pixels", () => assert.match(turStep({ x: 10.4, y: 20.2, w: 100, h: 40 }), /^M14 20H106V22H108V24H110V56[HV\d ]+Z$/));
test("a tab over its panel: the panel starts where the tab ends", () => assert.deepEqual(turCut([{ x: 10, y: 50, w: 300, h: 200 }, { x: 20, y: 10, w: 50, h: 52 }]).cut, [{ x: 10, y: 62, w: 300, h: 188 }, { x: 20, y: 10, w: 50, h: 52 }]));
test("a tab inside its panel is framed, not cut", () => { const r = turCut([{ x: 0, y: 0, w: 300, h: 200 }, { x: 20, y: 10, w: 50, h: 50 }]); assert.equal(r.cut.length, 1); assert.equal(r.frame.length, 2); });
