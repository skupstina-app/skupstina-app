// Who gets into the admin API: every /admin/api route is called through the real adminRoute (real session cookies, real SQL) as a
// visitor, an ordinary account, an account that only looks like an admin's, an admin with each single menu, and the super admin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";

// the built files (src/generated) and the .html imports aren't there without a build; none of them matters here
registerHooks({
  resolve: (s, c, next) => /generated\/|\.html$/.test(s) ? { url: "stub:" + s, shortCircuit: true } : next(s, c),
  load: (u, c, next) => u.startsWith("stub:") ? { format: "module", shortCircuit: true, source: 'export default "<html></html>"; export const BUILTIN=[],AVATAR_FILES={};' } : next(u, c),
});
const { adminRoute, PERMS, SUPER } = await import("../src/admin.js");
const { authRoute } = await import("../src/auth.js");
const { b64u } = await import("../src/util.mjs");

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT, sub TEXT, email TEXT, name TEXT, nk TEXT, color INTEGER DEFAULT 0, pw TEXT, created_at TEXT, created_ip TEXT, seen_at TEXT, banned_until INTEGER DEFAULT 0, avatar TEXT, watch_s INTEGER DEFAULT 0, watch_at INTEGER DEFAULT 0);
CREATE TABLE messages(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, kind TEXT, msg TEXT, mail TEXT, ip TEXT);
CREATE TABLE import_state(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE photos(id INTEGER PRIMARY KEY, src TEXT);
CREATE TABLE mps(id INTEGER PRIMARY KEY, name_lat TEXT, name_cyr TEXT, first_name TEXT, last_name TEXT, electoral_list TEXT, mp_group TEXT, assembly_role TEXT, seat TEXT, seat_at TEXT, active INTEGER DEFAULT 1, vacant INTEGER);
INSERT INTO messages(at,kind,msg) VALUES('2026-12-01T10:00:00Z','predlog','a'),('2026-12-02T10:00:00Z','predlog','b');`);
const stmt = (sql, b = []) => ({
  bind: (...x) => stmt(sql, x),
  async all() { return { results: db.prepare(sql).all(...b).map((r) => ({ ...r })), meta: {} }; },
  async first() { const r = db.prepare(sql).get(...b); return r ? { ...r } : null; },
  async run() { const r = db.prepare(sql).run(...b); return { meta: { changes: Number(r.changes) } }; },
});
const env = { SALT: "test", GOOGLE_CLIENT_ID: "x", ADMIN_EMAILS: "", DB: { prepare: (s) => stmt(s), batch: async (l) => { const o = []; for (const s of l) o.push(await s.run()); return o; } },
  CHAT: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) } };
globalThis.caches = { default: { delete: async () => true } };

const born = "2026-01-01T00:00:00.000Z";
const mk = (email, name, o = {}) => Number(db.prepare("INSERT INTO users(sub,email,name,nk,pw,created_at) VALUES(?,?,?,?,?,?)").run(o.sub === undefined ? "g-" + name : o.sub, email, name, name, o.pw || null, born).lastInsertRowid);
async function cookie(id, salt = env.SALT) {
  const s = `${id}|${Date.now() + 1e7}|${Date.parse(born)}`, e = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", e.encode("user-session:" + salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return "sk_s=" + encodeURIComponent(s + "|" + b64u(await crypto.subtle.sign("HMAC", k, e.encode(s))));
}
const O = "https://skupstina.app";
async function call(ck, path, body, headers = {}) {
  const u = new URL(O + path), req = new Request(u, { method: body ? "POST" : "GET", headers: { ...(ck ? { cookie: ck } : {}), ...(body ? { origin: O } : {}), ...headers }, body: body && JSON.stringify(body) });
  const r = await adminRoute(req, env, u, u.pathname);
  return { s: r.status, j: await r.clone().json().catch(() => null) };
}
const me = async (ck) => { const u = new URL(O + "/api/auth/me"); return (await (await authRoute(new Request(u, { headers: ck ? { cookie: ck } : {} }), env, u, u.pathname, () => [])).json()).admin; };

const superCk = await cookie(mk(SUPER, "vlasnik")), plain = await cookie(mk("obican@gmail.com", "obican"));
const target = mk("meta@gmail.com", "meta");
mk("nov@gmail.com", "nov");
const admins = {};
for (const p of PERMS) admins[p] = await cookie(mk(`${p}@gmail.com`, "adm" + p));

// every route: the menu it belongs to ("super" = the super admin alone), and calls that read and change something
const R = {
  "/admin/api/admins": ["super", [null, { email: "nov@gmail.com", perms: ["sala"] }, { email: "nov@gmail.com", perms: ["mod"], set: 1 }, { email: "nov@gmail.com", remove: true }]],
  "/admin/api/izvori": ["super", [{ text: "x" }]],
  "/admin/api/korisnici": ["korisnici", [null, { id: target, a: "mute", min: 15 }, { id: target, a: "free" }]],
  "/admin/api/poruke": ["poruke", [null, { id: 999, remove: true }]],
  "/admin/api/novosti": ["novosti", [null, { day: "2026-12-30", title: "t" }]],
  "/admin/api/avatari": ["avatari", [null, { id: "nema", state: "off" }]],
  "/admin/api/avatar": ["avatari", [null]],
  "/admin/api/zabrane": ["mod", [null, { free: target }]],
  "/admin/api/seats": ["sala", [null, { set: [{ id: 1, seat: "0-1-0" }] }]],
  "/admin/api/block": ["sala", [{ seat: "0-1-1", blocked: false }]],
  "/admin/api/lock": ["sala", [{ id: 1, lock: false }]],
};
const OPEN = ["/admin/api/me", "/admin/api/login", "/admin/api/logout"]; // the seat editor's own sign-in
const no = (r) => r.s === 401 || r.s === 403;
const dump = () => ["users", "admins", "messages", "import_state", "novosti", "mps", "av_cat", "mod_log"].map((t) => { try { return JSON.stringify(db.prepare("SELECT * FROM " + t).all()); } catch (e) { return ""; } }).join();

test("every admin route is in this test", () => {
  const src = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8");
  assert.deepEqual([...new Set([...src.matchAll(/p === "(\/admin\/api\/[\w-]+)"/g)].map((m) => m[1]))].sort(), [...Object.keys(R), ...OPEN].sort());
});

test("the super admin gives the menus; each admin gets into his own menu and no other", async () => {
  for (const p of PERMS) assert.equal((await call(superCk, "/admin/api/admins", { email: `${p}@gmail.com`, perms: [p, "admins", "super"] })).s, 200);
  db.exec("INSERT INTO mps(id,name_lat) VALUES(1,'A B')");
  for (const [path, [need, bodies]] of Object.entries(R)) for (const b of bodies) {
    assert.ok(!no(await call(superCk, path, b)), "super " + path);
    for (const p of PERMS) {
      const r = await call(admins[p], path, b);
      if (p === need) assert.ok(!no(r) && r.s < 500, `${p} gets into ${path} (${r.s})`); else assert.ok(no(r), `${p} must not get into ${path} (${r.s})`);
    }
  }
});

test("visitors, ordinary accounts and look-alikes get nothing and change nothing", async () => {
  const pwAcc = await cookie(mk("lazni@gmail.com", "lazni", { sub: null, pw: "x" })); // e-mail never proved by Google
  assert.equal((await call(superCk, "/admin/api/admins", { email: "lazni@gmail.com", perms: PERMS })).s, 404);
  db.prepare("INSERT INTO admins(email,perms) VALUES(?,?)").run("lazni@gmail.com", PERMS.join()); // even with a row in the table
  const seeded = await cookie(mk("#seeded", "seeded"));
  const who = { "nobody": "", ordinary: plain, "password account with an admin's e-mail": pwAcc, "#seeded": seeded,
    "forged signature": await cookie(1, "guess"), "cut signature": superCk.slice(0, -4), "forged editor cookie": "sk_admin=" + encodeURIComponent(`${SUPER}|${Date.now() + 1e7}|abc`) };
  await me(""); // the first call adds the missing columns
  const before = dump();
  for (const [n, ck] of Object.entries(who)) {
    assert.equal(await me(ck), null, n + ": no Admin meni");
    for (const [path, [, bodies]] of Object.entries(R)) for (const b of bodies) assert.equal((await call(ck, path, b)).s, 401, `${n} ${path}`);
  }
  assert.equal(dump(), before);
  await call(superCk, "/admin/api/admins", { email: "lazni@gmail.com", remove: true });
});

test("nobody but the super admin makes admins: not himself, not others, and another site can't do it in his name", async () => {
  for (const p of PERMS) {
    assert.equal((await call(admins[p], "/admin/api/admins", { email: `${p}@gmail.com`, perms: PERMS })).s, 403);
    assert.deepEqual(await me(admins[p]).then((a) => [a.super, a.perms]), [false, [p]]);
  }
  assert.equal((await call(superCk, "/admin/api/admins", { email: "zli@gmail.com", perms: PERMS }, { origin: "https://evil.example" })).s, 403);
  assert.equal((await call(superCk, "/admin/api/admins", { email: SUPER, remove: true })).s, 400);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM admins WHERE email='zli@gmail.com'").get().n, 0);
});

test("an admin with Korisnici can't mute or ban another admin", async () => {
  for (const id of [1, db.prepare("SELECT id FROM users WHERE email='mod@gmail.com'").get().id]) assert.equal((await call(admins.korisnici, "/admin/api/korisnici", { id, a: "ban" })).s, 409);
});

test("taking a menu away and removing an admin work at once; a late change doesn't bring him back", async () => {
  assert.equal((await call(superCk, "/admin/api/admins", { email: "poruke@gmail.com", perms: [], set: 1 })).s, 200);
  assert.equal((await call(admins.poruke, "/admin/api/poruke")).s, 403);
  await call(superCk, "/admin/api/admins", { email: "poruke@gmail.com", remove: true });
  assert.equal((await call(admins.poruke, "/admin/api/poruke")).s, 401);
  assert.equal(await me(admins.poruke), null);
  assert.equal((await call(superCk, "/admin/api/admins", { email: "poruke@gmail.com", perms: PERMS, set: 1 })).s, 404);
  assert.equal(await me(admins.poruke), null);
});

test("only registered accounts can be added: found by chat name, saved with the account's own e-mail", async () => {
  const zika = mk("zika.z@gmail.com", "ŽikaĐurić"), find = (q, ck = superCk) => call(ck, "/admin/api/admins?q=" + encodeURIComponent(q));
  for (const q of ["zika", "ЖИКА", "djuric", "zika.z@"]) assert.deepEqual((await find(q)).j.users.map((x) => [x.id, x.email, x.adm]), [[zika, "zika.z@gmail.com", 0]], q);
  assert.deepEqual((await find("")).j.users, []);
  assert.deepEqual((await find("gmail")).j.users, []); // the domain is not a match
  assert.deepEqual((await find("lazni")).j.users, []); // no Google sign-in
  assert.equal((await find("mod")).j.users[0].adm, 1);
  for (const p of PERMS) assert.ok(no(await find("zika", admins[p])), p + " must not see e-mails");
  assert.ok(no(await find("zika", plain)) && no(await find("zika", "")));
  for (const b of [{ email: "nema@gmail.com" }, { id: 9999 }, { id: "1 OR 1=1" }, {}]) assert.equal((await call(superCk, "/admin/api/admins", { ...b, perms: ["sala"] })).j.err, "noacc");
  assert.equal((await call(superCk, "/admin/api/admins", { id: 1, perms: ["sala"] })).s, 400); // the super admin himself
  await call(superCk, "/admin/api/admins", { id: zika, email: "drugi@gmail.com", perms: ["sala"] });
  assert.equal(db.prepare("SELECT perms FROM admins WHERE email='zika.z@gmail.com'").get().perms, "sala");
  assert.equal(db.prepare("SELECT 1 FROM admins WHERE email='drugi@gmail.com'").get(), undefined);
});

test("unread Poruke are counted for each admin on his own", async () => {
  await call(superCk, "/admin/api/admins", { email: "poruke@gmail.com", perms: ["poruke"] });
  await call(superCk, "/admin/api/poruke");
  db.exec("INSERT INTO messages(at,kind,msg) VALUES('2026-12-03T10:00:00Z','predlog','c')");
  assert.deepEqual([(await me(superCk)).pn, (await me(admins.poruke)).pn, (await me(admins.sala)).pn], [1, 1, 0]);
  await call(admins.poruke, "/admin/api/poruke");
  assert.deepEqual([(await me(superCk)).pn, (await me(admins.poruke)).pn], [1, 0]);
});
