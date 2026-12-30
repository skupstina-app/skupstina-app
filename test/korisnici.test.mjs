import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { canManageUsers, listUsers, pubUser, listSql, listBinds, STATS_SQL, statsBinds, sfold, dayStart, PAGE } from "../src/korisnici.mjs";
import { BAN_FOREVER } from "../src/modrules.mjs";

const SUPER = "boss@gmail.com";

test("only the super admin or an admin with the Korisnici menu may use Korisnici", () => {
  assert.equal(canManageUsers({ email: SUPER, super: true, perms: ["sala", "mod"] }), true);
  assert.equal(canManageUsers({ email: "m@gmail.com", super: false, perms: ["mod"] }), false);
  assert.equal(canManageUsers({ email: "s@gmail.com", super: false, perms: ["sala", "mod"] }), false);
  assert.equal(canManageUsers({ email: "k@gmail.com", super: false, perms: ["korisnici"] }), true);
  assert.equal(canManageUsers({ email: "x@gmail.com", super: "true" }), false);
  assert.equal(canManageUsers(null), false);
  assert.equal(canManageUsers(undefined), false);
});

test("the admin route checks the right before anything else", () => {
  const src = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8");
  const i = src.indexOf('if (p === "/admin/api/korisnici") {');
  assert.ok(i > 0);
  assert.match(src.slice(i, i + 120), /^if \(p === "\/admin\/api\/korisnici"\) \{\s*if \(!canManageUsers\(who\)\) return json\(\{ ok: false, err: "perm" \}, 403\);/);
  // the route sits after the login check, so `who` is the signed-in admin
  assert.ok(src.indexOf("const who = await adminWho(req, env);") < i);
});

test("the page only shows Korisnici with that menu", () => {
  const js = readFileSync(new URL("../src/page/js/21-admin.js", import.meta.url), "utf8");
  assert.match(js, /korisnici:\["#admKor","Korisnici"\]/);
});

test("pubUser never passes on email, password or IP", () => {
  const u = pubUser({ id: 1, name: "Ana", email: "a@b.rs", pw: "pbkdf2$x", sub: "g1", created_ip: "1.2.3.4", created_at: "2026-12-01T10:00:00.000Z", watch_s: 99, until: 0, lk: 0, adm: 0, nw: 1 });
  assert.deepEqual(Object.keys(u).sort(), ["adm", "at", "avatar", "color", "id", "name", "nw", "until", "watch"]);
  assert.ok(!JSON.stringify(u).includes("a@b.rs") && !JSON.stringify(u).includes("1.2.3.4"));
  assert.ok(!/email|pw|ip\b/.test(listSql("", true).split("FROM users")[0].replace(/lower\(email\)|SELECT email FROM admins WHERE email NOT LIKE|sub IS NOT NULL AND pw IS NULL/g, "")));
});

test("sfold here is the same as the page's sfold", () => {
  const core = readFileSync(new URL("../src/page/js/05-core.js", import.meta.url), "utf8").split("\n");
  const page = new Function(core.find((l) => l.startsWith("const C2L_=")) + "\n" + core.find((l) => l.startsWith("const sfold=")) + "\nreturn sfold;")();
  for (const s of ["Цветковић", "Đorđe Đukić", "DJURO", "  Šćepan  Žižić ", "Ana-Marija", "Љубица Њ"]) assert.equal(sfold(s), page(s));
});

test("dayStart is Belgrade midnight", () => {
  assert.equal(new Date(dayStart(Date.parse("2026-12-16T13:08:00Z"))).toISOString(), "2026-12-15T23:00:00.000Z");
  assert.equal(new Date(dayStart(Date.parse("2026-07-01T23:30:00Z"))).toISOString(), "2026-07-01T22:00:00.000Z");
});

const now = Date.parse("2026-12-16T13:00:00Z");
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, color INTEGER, avatar TEXT, email TEXT, sub TEXT, pw TEXT, created_at TEXT, created_ip TEXT, watch_s INTEGER, watch_at INTEGER, banned_until)");
db.exec("CREATE TABLE admins(email TEXT PRIMARY KEY, perms TEXT)");
db.exec("INSERT INTO admins VALUES('#seeded',''),('mod@gmail.com','mod')");
const ins = db.prepare("INSERT INTO users(id,name,email,sub,pw,created_at,watch_at,banned_until) VALUES(?,?,?,?,?,?,?,?)");
const old = "2026-10-01T10:00:00.000Z";
ins.run(1, "Boss", SUPER, "g1", null, old, now - 60_000, null);
ins.run(2, "Moderator", "mod@gmail.com", "g2", null, old, 0, 0);
ins.run(3, "FakeMod", "mod2@gmail.com", null, "pbkdf2$x", old, 0, null); // not an admin: password account
ins.run(4, "Muted", "m@x.rs", null, "p", old, 0, now + 15 * 60_000);
ins.run(5, "Banned", "b@x.rs", null, "p", old, 0, BAN_FOREVER);
ins.run(6, "OldMute", "o@x.rs", null, "p", old, 0, "2020-01-01T00:00:00.000Z");
ins.run(7, "Цветковић", "c@x.rs", "g7", null, "2026-12-16T08:00:00.000Z", now - 20 * 60_000, null);
for (let i = 8; i < 8 + 120; i++) ins.run(i, "user" + i, "u" + i + "@x.rs", null, "p", "2026-12-12T10:00:00.000Z", 0, null);
const all = async (sql, b) => db.prepare(sql).all(...b);
const L = (o) => listUsers(all, { now, superEmail: SUPER, ...o });

test("list: newest first, paged by PAGE, with a total", async () => {
  const a = await L({});
  assert.equal(a.total, 127);
  assert.equal(a.users.length, PAGE);
  assert.equal(a.users[0].id, 127);
  assert.equal(a.more, true);
  const c = await L({ page: 2 });
  assert.equal(c.users.length, 127 - 2 * PAGE);
  assert.equal(c.more, false);
  assert.equal(c.users.at(-1).id, 1);
});

test("filters: muted, banned, admin, new", async () => {
  assert.deepEqual((await L({ f: "mute" })).users.map((u) => u.id), [4]);
  assert.deepEqual((await L({ f: "ban" })).users.map((u) => u.id), [5]);
  assert.deepEqual((await L({ f: "admin" })).users.map((u) => u.id), [2, 1]);
  assert.equal((await L({ f: "new" })).total, 121);
  assert.equal((await L({ f: "nonsense" })).total, 127);
  const m = (await L({ f: "mute" })).users[0];
  assert.equal(m.until, now + 15 * 60_000);
  assert.equal((await L({ q: "oldmute" })).users[0].until, 0); // an old ISO date is not a mute
});

test("search folds script and accents, and pages its hits", async () => {
  assert.deepEqual((await L({ q: "cvetkovic" })).users.map((u) => u.id), [7]);
  assert.deepEqual((await L({ q: "ЦВЕТ" })).users.map((u) => u.id), [7]);
  const s = await L({ q: "user1" });
  assert.equal(s.total, 38); // user10..19 and user100..127
  assert.equal(s.users.length, 38);
  assert.equal((await L({ q: "user", page: 1 })).users.length, PAGE);
  assert.equal((await L({ q: "user", page: 2 })).users.length, 120 - 2 * PAGE);
  assert.equal((await L({ q: "mod", f: "admin" })).total, 1);
});

test("stats: total, today, 7 days, active, muted, banned", () => {
  const s = db.prepare(STATS_SQL).get(...statsBinds(now));
  assert.deepEqual({ ...s }, { n: 127, d: 1, w: 121, a: 1, m: 1, b: 1 });
});

test("one account by id", () => {
  const r = db.prepare(listSql("", false, true)).get(...listBinds(now, SUPER, false), 2);
  assert.equal(pubUser(r).adm, 1);
});
