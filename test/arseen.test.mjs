import test from "node:test";
import assert from "node:assert/strict";
import { arsKey, arsFresh, arsParse, arsSeed, arsIsNew, arsSeen, arsSave, ARS_DAYS } from "../src/arseen.mjs";

const NOW = Date.parse("2026-12-18T12:00:00Z");

test("keys: plenary by date, committee by id", () => {
  assert.equal(arsKey("sk", "2026-11-25"), "s:2026-11-25");
  assert.equal(arsKey("odb", "abc"), "o:abc");
});

test("first load seeds everything as seen, once; an empty list seeds nothing", () => {
  let st = arsFresh();
  assert.equal(arsSeed(st, "sk", []).seeded.sk, 0);
  st = arsSeed(st, "sk", ["s:2026-12-17", "s:2026-12-10"]);
  assert.equal(st.seeded.sk, 1);
  assert.equal(arsIsNew(st, "s:2026-12-17", "2026-12-17", NOW), false);
  // a later day is new, and a second seed does not hide it
  st = arsSeed(st, "sk", ["s:2026-12-17", "s:2026-12-18"]);
  assert.equal(arsIsNew(st, "s:2026-12-18", "2026-12-18", NOW), true);
  assert.equal(st.seeded.odb, 0);
});

test("new = not seen and recent; old unseen days stay quiet", () => {
  const st = arsFresh();
  assert.equal(arsIsNew(st, "s:2026-12-18", "2026-12-18", NOW), true);
  assert.equal(arsIsNew(st, "s:2026-11-03", "2026-11-03", NOW), true); // 45 days
  assert.equal(arsIsNew(st, "s:2026-11-02", "2026-11-02", NOW), false); // 46 days
  assert.equal(ARS_DAYS, 45);
  assert.equal(arsIsNew(st, "s:2026-12-19", "2026-12-19", NOW), false); // not yet
});

test("seen / unseen by hand", () => {
  let st = arsSeen(arsFresh(), ["s:2026-12-18", "o:x"], true);
  assert.equal(arsIsNew(st, "s:2026-12-18", "2026-12-18", NOW), false);
  st = arsSeen(st, ["s:2026-12-18"], false);
  assert.equal(arsIsNew(st, "s:2026-12-18", "2026-12-18", NOW), true);
  // marked unseen by hand, even an old one is new
  st = arsSeen(st, ["s:2026-01-05"], false);
  assert.equal(arsIsNew(st, "s:2026-01-05", "2026-01-05", NOW), true);
  st = arsSeen(st, ["s:2026-01-05"], true);
  assert.equal(arsIsNew(st, "s:2026-01-05", "2026-01-05", NOW), false);
});

test("saved on and off", () => {
  let st = arsSave(arsFresh(), ["s:a", "o:b"], true);
  assert.deepEqual(st.saved.sort(), ["o:b", "s:a"]);
  st = arsSave(st, ["s:a"], false);
  assert.deepEqual(st.saved, ["o:b"]);
});

test("parse survives garbage", () => {
  assert.deepEqual(arsParse(null), arsFresh());
  assert.deepEqual(arsParse("{nope"), arsFresh());
  assert.deepEqual(arsParse('{"seen":[1,"a"],"saved":"x","seeded":{"sk":1}}'), { seen: ["a"], un: [], saved: [], seeded: { sk: 1, odb: 0 } });
});
