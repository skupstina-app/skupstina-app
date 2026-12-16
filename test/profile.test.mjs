import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { PROFILE_COLUMNS, PROFILE_BACKFILL, FAV_SQL, MSG_SQL, favOf, rankOf, watchSql, statsOf } from "../src/profile.mjs";

const DAY_CAP = 14 * 3600;
const mk = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, created_at TEXT, banned_until, watch_s INTEGER DEFAULT 0, watch_at INTEGER DEFAULT 0, watch_day TEXT, watch_day_s INTEGER DEFAULT 0, watch_m INTEGER DEFAULT 0, watch_m_at INTEGER)");
  db.exec("CREATE TABLE mps(id INTEGER PRIMARY KEY, active INTEGER)");
  for (const c of PROFILE_COLUMNS) db.exec("ALTER TABLE users ADD COLUMN " + c);
  return db;
};
// the same calls auth.js makes on D1 (prepare → bind → first/run/all), over node:sqlite
const d1 = (db) => ({ prepare: (sql) => ({ bind: (...a) => ({ first: async () => db.prepare(sql).get(...a) ?? null, run: async () => db.prepare(sql).run(...a) }) }) });
const row = (db, id) => db.prepare("SELECT * FROM users WHERE id=?").get(id);
const report = (db, id, s, t, day) => db.prepare(watchSql(DAY_CAP)).get(s, t, day, id);

test("favourite MP: only a positive integer or null passes the body check", () => {
  assert.equal(favOf(null), null);
  assert.equal(favOf(17), 17);
  for (const bad of [undefined, 0, -3, 1.5, "17", "", NaN, Infinity, [17], {}, true, 2 ** 60]) assert.equal(favOf(bad), undefined, String(bad));
});

test("favourite MP: must exist and be an active member", () => {
  const db = mk();
  db.exec("INSERT INTO mps VALUES (1,1),(2,0)");
  assert.ok(db.prepare(FAV_SQL).get(1));
  assert.equal(db.prepare(FAV_SQL).get(2), undefined, "an MP who left can't be picked");
  assert.equal(db.prepare(FAV_SQL).get(99), undefined);
});

test("watching report: counts seconds, days watched and the best day", () => {
  const db = mk();
  db.exec("INSERT INTO users(id) VALUES (1)");
  const t0 = Date.parse("2026-12-10T10:00:00Z");
  report(db, 1, 600, t0, "2026-12-10");               // first report: slack lets 600 s pass
  report(db, 1, 600, t0 + 600_000, "2026-12-10");     // same day
  let u = row(db, 1);
  assert.equal(u.watch_s, 1200);
  assert.equal(u.watch_days, 1);
  assert.equal(u.watch_best, 1200);
  report(db, 1, 300, t0 + 86_400_000, "2026-12-11");  // next day
  u = row(db, 1);
  assert.equal(u.watch_s, 1500);
  assert.equal(u.watch_days, 2);
  assert.equal(u.watch_best, 1200, "a shorter day doesn't lower the best day");
  report(db, 1, 900, t0 + 86_400_000 + 900_000, "2026-12-11");
  assert.equal(row(db, 1).watch_best, 1200);
  report(db, 1, 900, t0 + 86_400_000 + 1_800_000, "2026-12-11");
  u = row(db, 1);
  assert.equal(u.watch_best, 2100, "the day passes the old best");
  assert.equal(u.watch_days, 2);
});

test("watching report: a report with nothing to add doesn't count a day; full minutes still follow", () => {
  const db = mk();
  db.exec("INSERT INTO users(id, watch_day, watch_day_s, watch_at) VALUES (1,'2026-12-10',?,?)");
  db.prepare("UPDATE users SET watch_day_s=?, watch_at=? WHERE id=1").run(DAY_CAP, Date.parse("2026-12-10T20:00:00Z"));
  report(db, 1, 600, Date.parse("2026-12-10T20:10:00Z"), "2026-12-10");
  const u = row(db, 1);
  assert.equal(u.watch_s, 0);
  assert.equal(u.watch_days, 0);
  const db2 = mk();
  db2.exec("INSERT INTO users(id) VALUES (1)");
  report(db2, 1, 900, Date.now(), "2026-12-10");
  assert.equal(row(db2, 1).watch_m, 15);
});

test("backfill: earlier watchers get one day and today's seconds as a lower bound for the best day; others stay 0", () => {
  const db = mk();
  db.exec("INSERT INTO users(id, watch_s, watch_day_s) VALUES (1, 5000, 1800), (2, 0, 0)");
  db.exec(PROFILE_BACKFILL);
  assert.deepEqual([row(db, 1).watch_days, row(db, 1).watch_best], [1, 1800]);
  assert.deepEqual([row(db, 2).watch_days, row(db, 2).watch_best], [0, 0]);
  db.exec(PROFILE_BACKFILL); // runs on every cold start: a second run changes nothing
  assert.deepEqual([row(db, 1).watch_days, row(db, 1).watch_best], [1, 1800]);
});

test("message counter", () => {
  const db = mk();
  db.exec("INSERT INTO users(id) VALUES (1)");
  db.prepare(MSG_SQL).run(1); db.prepare(MSG_SQL).run(1);
  assert.equal(row(db, 1).msg_n, 2);
});

test("Rang place: by full minutes, then who got there first, then id; banned and under-a-minute have none", async () => {
  const db = mk(), now = Date.now();
  db.exec(`INSERT INTO users(id, watch_m, watch_m_at, banned_until) VALUES
    (1, 90, 500, NULL), (2, 120, 900, NULL), (3, 120, 100, NULL), (4, 0, NULL, NULL), (5, 500, 50, ${now + 60_000}), (6, 90, 500, 0), (7, 90, 400, '2020-01-01T00:00:00.000Z')`);
  const D = d1(db), rk = (id) => rankOf(D, row(db, id), now);
  assert.equal(await rk(3), 1);
  assert.equal(await rk(2), 2);
  assert.equal(await rk(1), 3);
  assert.equal(await rk(6), 4, "same minutes, same time: the lower id first");
  assert.equal(await rk(7), null, "an old ISO text in banned_until is off the list in the SQL too, so no place here either");
  assert.equal(await rk(4), null);
  assert.equal(await rk(5), null, "banned: off the list");
});

test("own stats", async () => {
  const db = mk();
  db.exec("INSERT INTO users(id, created_at, watch_m, watch_m_at, msg_n, watch_days, watch_best) VALUES (1,'2026-11-26T08:00:00.000Z',10,5,42,3,7200)");
  const s = await statsOf(d1(db), row(db, 1));
  assert.deepEqual(s, { since: Date.parse("2026-11-26T08:00:00.000Z"), msgs: 42, days: 3, best: 7200, rank: 1 });
});
