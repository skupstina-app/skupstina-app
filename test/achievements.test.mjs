import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ACH_TABLES, AWARD_SQL, UNLOCK_SQL, achOf, pickLocked } from "../src/achievements.mjs";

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
