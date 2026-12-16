import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ACH_TABLES, AWARD_SQL, UNLOCK_SQL, REG_STEP_SQL, REG_GET_SQL, REG_GAP_MS, ARH_SQL, RAR_W, achOf, pickLocked } from "../src/achievements.mjs";

const mk = () => { const db = new DatabaseSync(":memory:"); for (const q of ACH_TABLES) db.exec(q); return db; };
// the calls auth.js makes on D1 (prepare → bind → all), over node:sqlite
const d1 = (db) => ({ prepare: (sql) => ({ bind: (...a) => ({ all: async () => ({ results: db.prepare(sql).all(...a) }) }) }) });
const award = (db, uid, k, at = 1) => db.prepare(AWARD_SQL).get(uid, k, at) ?? null;
const unlock = (db, uid, av, at = 2) => db.prepare(UNLOCK_SQL).get(uid, av, at) ?? null;

test("an achievement is earned once", () => {
  const db = mk();
  assert.deepEqual({ ...award(db, 1, "prva_poruka") }, { k: "prva_poruka" });
  assert.equal(award(db, 1, "prva_poruka"), null);
  assert.deepEqual({ ...award(db, 2, "prva_poruka") }, { k: "prva_poruka" });
});

test("one achievement opens one avatar, never more", async () => {
  const db = mk();
  assert.equal(unlock(db, 1, "novinarka"), null, "nothing earned yet");
  award(db, 1, "prva_poruka");
  assert.deepEqual(await achOf(d1(db), 1), { ach: ["prva_poruka"], unl: [], tok: 1 });
  assert.deepEqual({ ...unlock(db, 1, "novinarka") }, { av: "novinarka" });
  assert.equal(unlock(db, 1, "poslanik_munja"), null, "spent");
  assert.equal(unlock(db, 1, "novinarka"), null, "already open");
  assert.deepEqual(await achOf(d1(db), 1), { ach: ["prva_poruka"], unl: ["novinarka"], tok: 0 });
  assert.deepEqual(await achOf(d1(db), 2), { ach: [], unl: [], tok: 0 }, "other accounts untouched");
});

test("the server picks only an avatar the account doesn't have", () => {
  const L = ["a", "b", "c"];
  assert.equal(pickLocked(L, ["a", "b"]), "c");
  assert.equal(pickLocked(L, L), null);
  assert.equal(pickLocked(L, [], () => 0.99), "c");
  assert.equal(pickLocked(L, [], () => 0), "a");
});

test("draw: rarity first by weight among those left, then a picture of it", () => {
  const L = [{ id: "c1", rar: "common" }, { id: "c2", rar: "common" }, { id: "r1", rar: "rare" }, { id: "e1", rar: "epic" }];
  const seq = (...v) => { let i = 0; return () => v[i++]; };
  assert.equal(pickLocked(L, [], seq(0, 0)), "c1");
  assert.equal(pickLocked(L, [], seq(0.59, 0.99)), "c2");
  assert.equal(pickLocked(L, [], seq(0.61, 0)), "r1");
  assert.equal(pickLocked(L, [], seq(0.91, 0)), "e1");
  // only epic left → always epic; a new upload is in its pool at once
  assert.equal(pickLocked(L, ["c1", "c2", "r1"], seq(0, 0)), "e1");
  assert.equal(pickLocked([...L, { id: "e2", rar: "epic" }], ["c1", "c2", "r1"], seq(0, 0.9)), "e2");
  // over many draws the shares follow RAR_W
  let x = 1; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const n = { c: 0, r: 0, e: 0 };
  for (let i = 0; i < 20000; i++) n[pickLocked(L, [], rnd)[0]]++;
  const tot = RAR_W.common + RAR_W.rare + RAR_W.epic;
  assert.ok(Math.abs(n.c / 20000 - RAR_W.common / tot) < 0.02 && Math.abs(n.e / 20000 - RAR_W.epic / tot) < 0.01, JSON.stringify(n));
});

test("regularan posetilac: one message per 45 min counts", () => {
  const db = mk(), step = (at) => db.prepare(REG_STEP_SQL).get(1, at, REG_GAP_MS) ?? null, M = 60e3;
  assert.equal(step(0).n, 1);
  for (let i = 1; i <= 5; i++) assert.equal(step(i * 1000), null, "a burst counts once");
  assert.equal(step(44 * M), null);
  assert.equal(step(45 * M).n, 2);
  assert.equal(step(90 * M).n, 3);
  assert.deepEqual({ ...db.prepare(REG_GET_SQL).get(1) }, { n: 3, at: 90 * M });
  assert.equal(step(135 * M).n, 4);
  assert.equal(step(500 * M).n, 5);
});

test("arhiva majstor: seconds add up, never more than the time between reports", () => {
  const db = mk(), add = (s, at) => db.prepare(ARH_SQL).get(1, s, at).n;
  assert.equal(add(600, 0), 600);
  assert.equal(add(600, 600e3), 1200);
  assert.equal(add(600, 610e3), 1240, "a second tab can't double it: 10 s + 30 s slack");
  assert.equal(add(900, 10e6), 2140);
  assert.equal(add(900, 11e6), 3040);
  assert.ok(add(900, 12e6) >= 3600);
});
