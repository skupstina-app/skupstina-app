import { test } from "node:test";
import assert from "node:assert/strict";
import { tapper, tapZone } from "../src/tapzones.mjs";

// fake clock: timers run when the clock passes them
function rig() {
  let t = 1000, id = 0, q = [];
  const log = [];
  const env = {
    now: () => t,
    set: (f, ms) => { q.push({ id: ++id, at: t + ms, f }); return id; },
    clear: (i) => { q = q.filter((x) => x.id !== i); },
  };
  const tap = tapper({ one: () => log.push("one"), jump: (d) => log.push("jump" + d), mid: (k) => log.push("mid:" + k) }, env);
  const wait = (ms) => { t += ms; q.filter((x) => x.at <= t).sort((a, b) => a.at - b.at).forEach((x) => { q = q.filter((y) => y !== x); x.f(); }); };
  return { tap, wait, log };
}

test("zones: 40% each side, middle between", () => {
  assert.deepEqual([0, 0.39, 0.4, 0.5, 0.6, 0.61, 1].map(tapZone), [-1, -1, 0, 0, 0, 1, 1]);
});
test("single tap waits, then toggles controls once, anywhere", () => {
  for (const z of [-1, 0, 1]) {
    const r = rig(); r.tap(z, "touch");
    assert.deepEqual(r.log, []); r.wait(279); assert.deepEqual(r.log, []);
    r.wait(2); assert.deepEqual(r.log, ["one"]);
  }
});
test("double tap on a side jumps that way, without toggling the controls", () => {
  const r = rig(); r.tap(-1, "touch"); r.wait(120); r.tap(-1, "touch"); r.wait(1000);
  assert.deepEqual(r.log, ["jump-1"]);
  const q = rig(); q.tap(1, "mouse"); q.wait(100); q.tap(1, "mouse"); q.wait(1000);
  assert.deepEqual(q.log, ["jump1"]);
});
test("more taps on the same side keep jumping at once, then it ends", () => {
  const r = rig(); r.tap(1, "touch"); r.wait(100); r.tap(1, "touch"); r.tap(1, "touch"); r.wait(300); r.tap(1, "touch");
  assert.deepEqual(r.log, ["jump1", "jump1", "jump1"]);
  r.wait(1000); r.tap(1, "touch"); r.wait(300);
  assert.deepEqual(r.log.slice(3), ["one"]);
});
test("double tap in the middle: mid, with the pointer kind", () => {
  const r = rig(); r.tap(0, "touch"); r.wait(100); r.tap(0, "touch"); r.wait(1000);
  assert.deepEqual(r.log, ["mid:touch"]);
  const m = rig(); m.tap(0, "mouse"); m.wait(100); m.tap(0, "mouse"); m.wait(1000);
  assert.deepEqual(m.log, ["mid:mouse"]);
});
test("slow second tap is a new single tap", () => {
  const r = rig(); r.tap(-1, "touch"); r.wait(300); r.tap(-1, "touch"); r.wait(300);
  assert.deepEqual(r.log, ["one", "one"]);
});
test("taps on different sides do not jump; the last one counts as a single tap", () => {
  const r = rig(); r.tap(-1, "touch"); r.wait(100); r.tap(1, "touch"); r.wait(300);
  assert.deepEqual(r.log, ["one"]);
});
test("after a jump, a tap on the other side starts fresh", () => {
  const r = rig(); r.tap(1, "touch"); r.wait(100); r.tap(1, "touch"); r.wait(100); r.tap(-1, "touch"); r.wait(300);
  assert.deepEqual(r.log, ["jump1", "one"]);
});
