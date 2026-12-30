// Admins and the seat map editor (/admin/sala).
// Who is an admin: the super admin (SUPER, fixed here) and the emails in D1 `admins`, each with its menus (`perms`, see PERMS).
// The super admin adds and removes admins in the site's Podešavanja → Admin meni → Admini (/admin/api/admins),
// and reads the suggestions and contact messages in Admin meni → Poruke (/admin/api/poruke).
// An admin is recognised by his site account (signed in with Google) or by the editor's own Google sign-in (cookie sk_admin).
// Env: GOOGLE_CLIENT_ID (var), ADMIN_EMAILS (var: only seeds the table once, with the Sala menu), SALT (secret, signs the cookie).
// The old ?key=ADMIN_KEY links still work for the other /admin pages.
import { SHOWN, ensureMandati } from "./mandati.mjs";
import SALA_HTML from "./generated/sala.html";
import MOD_HTML from "./admin/moderator.html";
import { currentUser } from "./auth.js";
import { AV_STATES, AV_RARITIES, pngOk, avId } from "./avatars.mjs";
import { avCatalog, avBust, avGrandfather, avPng } from "./avcat.js";
import { b64u, unb64u, json, same, cookieVal } from "./util.mjs";
import { canManageUsers, findUsers, listUsers, STATS_SQL, statsBinds, pubUser, listSql, listBinds } from "./korisnici.mjs";
import { BAN_FOREVER, MUTE_MIN, RAISE_SQL } from "./modrules.mjs";
import { ensureMsgCols, saveReply, adminRow, ADMIN_SQL, SEEN_SQL, porSeen } from "./odgovor.mjs";
import PAGE_HASH from "./generated/version.js"; // src/admin/sala.html + the shared seat plan, joined by build.mjs

const COOKIE = "sk_admin";
const DAYS = 30;
const enc = new TextEncoder();

/** Who muted / banned / freed whom and which messages a moderator deleted: D1 mod_log(id, at, mname, uid, uname, act, until).
 *  act: mute | ban | free | del. */
let logOk = false;
export async function modLogTable(env) {
  if (logOk) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mod_log(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, mname TEXT, uid INTEGER, uname TEXT, act TEXT NOT NULL, until INTEGER DEFAULT 0)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS mod_log_uid ON mod_log(uid)").run();
  logOk = true;
}
export async function modLog(env, mname, uid, uname, act, until) {
  await modLogTable(env);
  await env.DB.prepare("INSERT INTO mod_log(at,mname,uid,uname,act,until) VALUES(?,?,?,?,?,?)").bind(Date.now(), mname || "", uid || null, uname || "", act, until || 0).run();
}
/** Free an account (atomic: only if it is muted or banned right now). Returns true if it changed. */
export async function modFree(env, uid) {
  const r = await env.DB.prepare("UPDATE users SET banned_until=0 WHERE id=? AND CAST(banned_until AS INTEGER)>?").bind(uid, Date.now()).run();
  return r.meta.changes > 0;
}

/** The super admin: always an admin with every menu, and the only one who manages the other admins. */
export const SUPER = "mgrahovac87@gmail.com";
/** Admin menus an admin can be given, in the order of Admin meni. Admini (who is an admin) is never one of them: it stays the
 *  super admin's alone, and so do Izvori and the avatar draw test. Every route below checks its own menu, on every call. */
export const PERMS = ["korisnici", "chat", "poruke", "novosti", "avatari", "sala", "mod"];
const EMAIL = /^[^\s@|]{1,64}@[^\s@|]{1,190}\.[^\s@|]{2,}$/;

/** D1 `admins` (email, perms "sala,mod", added_by, at); created once per isolate, filled once from ADMIN_EMAILS (row "#seeded" marks that). */
let adminsReady = false;
async function ensureAdmins(env) {
  if (adminsReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admins(email TEXT PRIMARY KEY, perms TEXT NOT NULL DEFAULT '', added_by TEXT, at TEXT)").run();
  if (!(await env.DB.prepare("SELECT 1 FROM admins WHERE email='#seeded'").first())) {
    const at = new Date().toISOString(), seed = String(env.ADMIN_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter((x) => EMAIL.test(x) && x !== SUPER);
    await env.DB.batch([
      ...seed.map((e) => env.DB.prepare("INSERT OR IGNORE INTO admins(email,perms,added_by,at) VALUES(?,'sala','ADMIN_EMAILS',?)").bind(e, at)),
      env.DB.prepare("INSERT OR IGNORE INTO admins(email,perms,added_by,at) VALUES('#seeded','',NULL,?)").bind(at),
    ]);
  }
  adminsReady = true;
}

/** Novosti (patch notes) in D1 `novosti(id, day, title, body)`; created once, first filled with the early updates. Newest day first. */
const NOV0 = [
  ["2026-11-28", "Laka pretraga Poslovnika", "ukucaj broj člana i odmah vidiš šta piše, pa lako dođeš i do tačnog stava."],
  ["2026-11-28", "Pametno informisanje tokom gledanja", "dok gledaš prenos, sajt ti pametno predloži član Poslovnika koji vredi da pročitaš."],
  ["2026-11-27", "Arhiva", "prošli dani sednica, sa snimkom i statistikom po danu."],
  ["2026-11-27", "Profili poslanika", "osnovni podaci o svakom poslaniku."],
  ["2026-11-26", "Rangiranje po vremenu gledanja", "što duže gledaš prenos, to viši nivo dobijaš."],
  ["2026-11-26", "Utišavanje poslanika", "isključi zvuk prenosa dok govori neko koga ne želiš da slušaš."],
  ["2026-11-25", "Profil i ikonice", "tvoj nalog sa avatarom, bojom imena i ikonicom pored imena u četu."],
  ["2026-11-25", "Tačniji raspored sedenja", "poslanici su u sali tamo gde zaista sede."],
];
let novReady = false;
export async function novList(env) {
  if (!novReady) {
    const had = await env.DB.prepare("SELECT 1 FROM sqlite_master WHERE name='novosti'").first();
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS novosti(id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '')").run();
    if (!had) await env.DB.batch(NOV0.slice().reverse().map((r) => env.DB.prepare("INSERT INTO novosti(day,title,body) VALUES(?,?,?)").bind(...r)));
    await env.DB.batch([
      env.DB.prepare("UPDATE novosti SET body=? WHERE body=?").bind("ukucaj broj člana i odmah vidiš šta piše, pa lako dođeš i do tačnog stava.", "ukucaj broj člana (npr. 107) i odmah vidiš tekst, a možeš i da pređeš na tačno određeni stav."),
      env.DB.prepare("UPDATE novosti SET body=? WHERE body=?").bind("dok gledaš prenos, sajt ti pametno predloži član Poslovnika koji vredi da pročitaš.", "kad mnogo gledalaca otvori isti član Poslovnika, i tebi se prikaže mali podsetnik sa njegovim tekstom dok gledaš prenos."),
    ]);
    novReady = true;
  }
  return (await env.DB.prepare("SELECT id,day,title,body FROM novosti ORDER BY day DESC, id DESC LIMIT 200").all()).results;
}
const permList = (s) => String(s || "").split(",").filter((x) => PERMS.includes(x));

/** What this email may do: {email, super, perms[]}, or null if it is not an admin. */
export async function adminOf(env, email) {
  email = String(email || "").toLowerCase();
  if (!email || email.startsWith("#")) return null;
  if (email === SUPER) return { email, super: true, perms: [...PERMS] };
  await ensureAdmins(env);
  const row = await env.DB.prepare("SELECT perms FROM admins WHERE email=?").bind(email).first();
  return row ? { email, super: false, perms: permList(row.perms) } : null;
}
/** Admin rights from a site account: only an account signed in with Google and without a password, so the email is
 *  surely his (an email + password account's address is never checked). */
// async, so callers can always .catch() it (a plain null here made /api/auth/me fail for email + password accounts)
export const userAdmin = async (env, user) => user && user.sub && !user.pw ? adminOf(env, user.email) : null;

async function hmac(env, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode("admin-session:" + (env.SALT || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** The admin behind this request ({email, super, perms, via: "site" | "admin"}), or null:
 *  first the site account (sk_s), then the editor's own Google sign-in (sk_admin). */
export async function adminWho(req, env) {
  const site = await userAdmin(env, await currentUser(req, env).catch(() => null));
  if (site) return { ...site, via: "site" };
  const email = await cookieEmail(req, env), a = email && await adminOf(env, email);
  return a ? { ...a, via: "admin" } : null;
}
async function cookieEmail(req, env) {
  if (!env.SALT) return null;
  const c = (req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  if (!c) return null;
  const [email, exp, sig] = cookieVal(c.slice(COOKIE.length + 1)).split("|");
  if (!email || !exp || !sig || Date.now() > +exp) return null;
  if (!same(sig, await hmac(env, email + "|" + exp))) return null;
  return email;
}

let jwks = null, jwksAt = 0;
async function googleKey(kid) {
  if (!jwks || Date.now() - jwksAt > 3600_000) {
    jwks = (await (await fetch("https://www.googleapis.com/oauth2/v3/certs")).json()).keys;
    jwksAt = Date.now();
  }
  const k = jwks.find((x) => x.kid === kid);
  return k && crypto.subtle.importKey("jwk", k, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
}

/** Checks a Google ID token (from Sign in with Google): {email, sub, name} if valid, else null. */
export async function verifyGoogleToken(token, env) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || !env.GOOGLE_CLIENT_ID) return null;
  const head = JSON.parse(new TextDecoder().decode(unb64u(parts[0])));
  const body = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  const key = await googleKey(head.kid);
  if (!key || head.alg !== "RS256") return null;
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1]));
  if (!ok) return null;
  if (body.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (body.iss !== "accounts.google.com" && body.iss !== "https://accounts.google.com") return null;
  if (!body.exp || body.exp * 1000 < Date.now() || !body.email_verified) return null;
  return { email: String(body.email).toLowerCase(), sub: String(body.sub), name: body.given_name || body.name || "" };
}

const SEAT = /^([0-6]-[0-7]-\d{1,2}|p-[0-8])$/; // hall seat row-section-index, or presidium place p-0..p-8

/** mps.seat_lock (1 = the seat editor can't move this MP); added once per isolate. */
let lockCol = false;
async function ensureLockCol(env) {
  if (lockCol) return;
  try { await env.DB.prepare("ALTER TABLE mps ADD COLUMN seat_lock INTEGER DEFAULT 0").run(); } catch (e) { } // already there
  lockCol = true;
}

/** Blocked hall seats (nobody is placed there, not even automatically): comma list in import_state 'blocked'. */
async function blockedList(env) {
  const r = await env.DB.prepare("SELECT v FROM import_state WHERE k='blocked'").first().catch(() => null);
  return r && r.v ? String(r.v).split(",") : [];
}

/** After a seat change: drop this data centre's cached copies of the page and of /api/seats, so the change shows at once here;
 *  elsewhere the page catches up within 5 minutes, and open pages pick it up from /api/seats within a minute (30-hall.js). */
async function purgeSeats(req) {
  const o = new URL(req.url).origin, c = caches.default;
  await Promise.all([c.delete(new Request(o + "/__seats")), c.delete(new Request(o + "/__page_h" + PAGE_HASH))]).catch(() => {});
}

/** Korisnici: mute (15 min / 1 h / 24 h), ban or free one account, with the chat's rules (RAISE_SQL: never shortens, a repeat
 *  is a no-op; admins can't be muted or banned). Logged in mod_log like a moderator's action; the main chat room is told, so the
 *  account's message box locks at once and a ban hides what it wrote there (other rooms check banned_until on every message). */
async function userAct(env, who, b) {
  const uid = Number.isInteger(b.id) ? b.id : 0, a = b.a;
  const t = uid && await env.DB.prepare("SELECT id,name,email,sub,pw,banned_until FROM users WHERE id=?").bind(uid).first();
  if (!t) return json({ ok: false, err: "gone" }, 404);
  if (await userAdmin(env, t).catch(() => null)) return json({ ok: false, err: "admin" }, 409);
  const me = (await env.DB.prepare("SELECT name FROM users WHERE email=?").bind(who.email).first())?.name || "admin";
  const tell = (until, ban) => env.CHAT.get(env.CHAT.idFromName("main")).fetch(`https://room/admin/lock?uid=${uid}&until=${until}${ban ? "&ban=1" : ""}`).catch(() => {});
  let until = 0;
  if (a === "free") {
    if (await modFree(env, uid)) { await modLog(env, me, uid, t.name, "free", 0); await tell(0); }
  } else if (a === "mute" || a === "ban") {
    if (a === "mute" && !MUTE_MIN.includes(+b.min)) return json({ ok: false, err: "bad" }, 400);
    until = a === "ban" ? BAN_FOREVER : Date.now() + +b.min * 60_000;
    if ((await env.DB.prepare(RAISE_SQL).bind(until, uid).run()).meta.changes) {
      await modLog(env, me, uid, t.name, a, a === "ban" ? 0 : until);
      await tell(until, a === "ban");
    }
  } else return json({ ok: false, err: "bad" }, 400);
  return json({ ok: true });
}

/** Handles /admin/sala and /admin/api/*; returns null for anything else. */
export async function adminRoute(req, env, u, p) {
  if (p === "/admin/sala") {
    return new Response(SALA_HTML.replace("__CLIENT_ID__", env.GOOGLE_CLIENT_ID || ""), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer", "content-security-policy": "frame-ancestors 'none'" },
    });
  }
  // Moderator space (like Sala, a page of its own): the page asks /admin/api/zabrane, which checks the "mod" right
  if (p === "/admin/moderator") {
    return new Response(MOD_HTML, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer", "content-security-policy": "frame-ancestors 'none'" },
    });
  }
  if (!p.startsWith("/admin/api/")) return null;
  const same = (req.headers.get("origin") || u.origin) === u.origin;
  if (req.method === "POST" && !same) return json({ ok: false }, 403);

  if (p === "/admin/api/me") {
    const a = await adminWho(req, env), sala = !!a && a.perms.includes("sala");
    return json({ email: sala ? a.email : null, via: sala ? a.via : null, clientId: env.GOOGLE_CLIENT_ID || null });
  }
  if (p === "/admin/api/login" && req.method === "POST") {
    const { credential } = await req.json().catch(() => ({}));
    const email = (await verifyGoogleToken(credential, env).catch(() => null))?.email || null;
    const a = email && await adminOf(env, email);
    if (!a || !a.perms.includes("sala")) return json({ ok: false, err: email ? "not_admin" : "bad_token", email }, 403);
    const exp = String(Date.now() + DAYS * 86400_000);
    const v = encodeURIComponent(email + "|" + exp + "|" + (await hmac(env, email + "|" + exp)));
    return json({ ok: true, email }, 200, { "set-cookie": `${COOKIE}=${v}; Path=/admin; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Strict` });
  }
  if (p === "/admin/api/logout") return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });

  const who = await adminWho(req, env);
  if (!who) return json({ ok: false, err: "login" }, 401);

  // Admini (super admin only): list, find an account to add (?q=, chat name or e-mail), add (account id + menus), change, remove.
  // Only a registered account (signed in with Google, no password) can be made an admin; its e-mail comes from the account.
  if (p === "/admin/api/admins") {
    if (!who.super) return json({ ok: false, err: "super" }, 403);
    await ensureAdmins(env);
    const q = u.searchParams.get("q");
    if (q !== null && req.method === "GET") {
      const { results } = await env.DB.prepare("SELECT u.id,u.name,u.color,u.avatar,u.email,(a.email IS NOT NULL) adm FROM users u LEFT JOIN admins a ON a.email=lower(u.email) WHERE u.sub IS NOT NULL AND u.pw IS NULL ORDER BY u.id DESC").all();
      return json({ ok: true, users: findUsers(results, q).map((x) => ({ id: x.id, name: x.name, color: x.color ?? null, avatar: x.avatar || null, email: x.email, adm: x.adm || x.email === SUPER ? 1 : 0 })) });
    }
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      let email = String(b.email || "").trim().toLowerCase();
      if (!b.remove && !b.set) {
        const acc = await env.DB.prepare("SELECT email FROM users WHERE (id=? OR lower(email)=?) AND sub IS NOT NULL AND pw IS NULL").bind(Number.isInteger(b.id) ? b.id : 0, Number.isInteger(b.id) ? "" : email).first();
        if (!acc) return json({ ok: false, err: "noacc" }, 404);
        email = String(acc.email).toLowerCase();
      }
      if (!EMAIL.test(email) || email === SUPER) return json({ ok: false, err: "email" }, 400);
      if (b.remove) await env.DB.batch([
        env.DB.prepare("DELETE FROM admins WHERE email=?").bind(email),
        env.DB.prepare("DELETE FROM import_state WHERE k=?").bind(porSeen({ email })),
      ]);
      else {
        const perms = PERMS.filter((x) => Array.isArray(b.perms) && b.perms.includes(x)).join(",");
        // set: change the menus of someone who is an admin; never brings back one removed in another tab
        if (b.set) {
          if (!(await env.DB.prepare("UPDATE admins SET perms=? WHERE email=?").bind(perms, email).run()).meta.changes) return json({ ok: false, err: "gone" }, 404);
        } else
        await env.DB.prepare("INSERT INTO admins(email,perms,added_by,at) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET perms=excluded.perms")
          .bind(email, perms, who.email, new Date().toISOString()).run();
      }
    }
    const { results } = await env.DB.prepare("SELECT a.email,a.perms,a.at,u.name,u.avatar,u.color,(u.sub IS NOT NULL AND u.pw IS NULL) g FROM admins a LEFT JOIN users u ON u.email=a.email WHERE a.email NOT LIKE '#%' ORDER BY a.at").all();
    const own = await env.DB.prepare("SELECT name,avatar,color FROM users WHERE email=?").bind(SUPER).first();
    return json({ ok: true, super: SUPER, me: own ? { name: own.name, avatar: own.avatar || null, color: own.color ?? null } : null, perms: PERMS, admins: results.map((x) => ({ email: x.email, perms: permList(x.perms), name: x.name || null, avatar: x.avatar || null, color: x.color ?? null, google: !!x.g })) });
  }

  // Avatari (menu "avatari"): every picture of the catalogue (src/avatars.mjs) with how many have it on / opened it; change its
  // state (free / locked / off), rarity (common / rare / epic, how often a draw gives it) or name, upload a new one (64×64 PNG, made in the page), delete an upload (whoever had it on
  // gets the empty avatar). Locking one never takes it from whoever has it on now (avGrandfather).
  if (p === "/admin/api/avatar") {
    if (!who.perms.includes("avatari")) return json({ ok: false, err: "perm" }, 403);
    const b = await avPng(env, String(u.searchParams.get("id") || ""));
    return b ? new Response(b, { headers: { "content-type": "image/png", "cache-control": "private, max-age=300" } }) : new Response("not found", { status: 404 });
  }
  if (p === "/admin/api/avatari") {
    if (!who.perms.includes("avatari")) return json({ ok: false, err: "perm" }, 403);
    let cat = await avCatalog(env);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({})), at = Date.now();
      const label = b.label == null ? null : String(b.label).replace(/\s+/g, " ").trim().slice(0, 40);
      if (b.up) {
        const st = AV_STATES.includes(b.state) ? b.state : "free";
        let png; try { png = Uint8Array.from(atob(String(b.png || "")), (c) => c.charCodeAt(0)); } catch (e) { png = null; }
        if (!png || !pngOk(png)) return json({ ok: false, err: "png" }, 400);
        if (!label) return json({ ok: false, err: "label" }, 400);
        const rar = AV_RARITIES.includes(b.rar) ? b.rar : "common";
        await env.DB.prepare("INSERT INTO av_cat(id,state,label,png,at,rar) VALUES(?,?,?,?,?,?)").bind(avId(label), st, label, png.buffer, at, rar).run();
      } else {
        const c = cat.find((x) => x.id === b.id);
        if (!c) return json({ ok: false, err: "id" }, 404);
        if (b.remove) {
          if (!c.up) return json({ ok: false, err: "builtin" }, 400);
          await env.DB.batch([
            env.DB.prepare("DELETE FROM av_cat WHERE id=?").bind(c.id),
            env.DB.prepare("UPDATE users SET avatar=NULL WHERE avatar=?").bind(c.id),
            env.DB.prepare("DELETE FROM unl WHERE av=? AND COALESCE(free,0)=1").bind(c.id),
          ]);
        } else {
          const st = AV_STATES.includes(b.state) ? b.state : c.state, lb = label || c.label, rar = AV_RARITIES.includes(b.rar) ? b.rar : c.rar || "common";
          // a built-in one gets a row without a picture (only its state, name and rarity); an upload keeps its picture
          await env.DB.prepare("INSERT INTO av_cat(id,state,label,png,at,rar) VALUES(?,?,?,NULL,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state, label=excluded.label, rar=excluded.rar").bind(c.id, st, lb, at, rar).run();
          if (st === "locked" && c.state !== "locked") await avGrandfather(env, c.id);
        }
      }
      avBust();
      cat = await avCatalog(env);
    }
    const n = async (sql) => Object.fromEntries((await env.DB.prepare(sql).all().catch(() => ({ results: [] }))).results.map((r) => [r.k, r.n]));
    const [on, op] = await Promise.all([n("SELECT avatar k, COUNT(*) n FROM users WHERE avatar IS NOT NULL GROUP BY avatar"), n("SELECT av k, COUNT(*) n FROM unl WHERE COALESCE(free,0)=0 GROUP BY av")]);
    return json({ ok: true, items: cat.map((c) => ({ ...c, on: on[c.id] || 0, opened: op[c.id] || 0 })) });
  }

  // Zabrane pisanja (moderators): who is muted or banned now, the log, and "free" one account
  if (p === "/admin/api/zabrane") {
    if (!who.perms.includes("mod")) return json({ ok: false, err: "perm" }, 403);
    await modLogTable(env);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const uid = Number.isInteger(b.free) ? b.free : 0, t = uid && await env.DB.prepare("SELECT name FROM users WHERE id=?").bind(uid).first();
      if (t && await modFree(env, uid)) {
        const me = await env.DB.prepare("SELECT name FROM users WHERE email=?").bind(who.email).first();
        await modLog(env, me?.name || "admin", uid, t.name, "free", 0);
      }
    }
    const now = Date.now();
    const rows = (await env.DB.prepare("SELECT u.id,u.name,u.avatar,CAST(u.banned_until AS INTEGER) until,(SELECT mname FROM mod_log l WHERE l.uid=u.id AND l.act IN ('mute','ban') ORDER BY l.id DESC LIMIT 1) by,(SELECT at FROM mod_log l WHERE l.uid=u.id AND l.act IN ('mute','ban') ORDER BY l.id DESC LIMIT 1) at FROM users u WHERE CAST(u.banned_until AS INTEGER)>? ORDER BY until DESC LIMIT 200").bind(now).all()).results;
    const log = (await env.DB.prepare("SELECT at,mname,uname,act,until FROM mod_log ORDER BY id DESC LIMIT 100").all()).results;
    return json({ ok: true, now, rows, log });
  }

  // Korisnici (menu "korisnici"): counts, every account (paged, search, filters), and mute / ban / free one account.
  // No private data leaves here: pubUser() whitelists the fields (no email, password, IP).
  if (p === "/admin/api/korisnici") {
    if (!canManageUsers(who)) return json({ ok: false, err: "perm" }, 403);
    await ensureAdmins(env);
    const now = Date.now(), all = async (sql, b) => (await env.DB.prepare(sql).bind(...b).all()).results;
    if (req.method === "POST") return userAct(env, who, await req.json().catch(() => ({})));
    const id = parseInt(u.searchParams.get("id"));
    if (id) {
      const r = (await all(listSql("", false, true), [...listBinds(now, SUPER, false), id]))[0];
      if (!r) return json({ ok: false, err: "gone" }, 404);
      await modLogTable(env);
      const h = (await env.DB.prepare("SELECT at,mname,act,until FROM mod_log WHERE uid=? AND act!='del' ORDER BY id DESC LIMIT 10").bind(id).all()).results;
      return json({ ok: true, now, user: pubUser(r), h });
    }
    const page = parseInt(u.searchParams.get("p")) || 0;
    const [stats, list] = await Promise.all([
      page ? null : env.DB.prepare(STATS_SQL).bind(...statsBinds(now)).first(),
      listUsers(all, { f: u.searchParams.get("f") || "", q: u.searchParams.get("q") || "", page, now, superEmail: SUPER }),
    ]);
    return json({ ok: true, now, stats, ...list });
  }

  // Poruke (menu "poruke"): suggestions from the Info pop-up (kind "predlog") and the contact form (D1 messages); read,
  // answer (only messages from an account: the answer shows behind the sender's envelope, src/odgovor.mjs), delete
  if (p === "/admin/api/poruke") {
    if (!who.perms.includes("poruke")) return json({ ok: false, err: "perm" }, 403);
    await ensureMsgCols(env);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (!Number.isInteger(b.id)) return json({ ok: false, err: "bad" }, 400);
      if (b.remove) await env.DB.prepare("DELETE FROM messages WHERE id=?").bind(b.id).run();
      else if (typeof b.reply === "string") { const e = await saveReply(env, b.id, b.reply); if (e) return json({ ok: false, err: e }, 400); }
    }
    const seen = +((await env.DB.prepare(SEEN_SQL).bind(porSeen(who)).first().catch(() => null))?.v || 0);
    const { results } = await env.DB.prepare(ADMIN_SQL).all();
    // opening Poruke reads them: the unread mark (/api/auth/me → admin.pn) counts only newer ones; this answer still marks them "nw" (the page keeps that mark until it is closed)
    if (results.length && results[0].id > seen) await env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES(?,?)").bind(porSeen(who), String(results[0].id)).run();
    return json({ ok: true, msgs: results.map((r) => adminRow(r, seen)) });
  }

  // Novosti (menu "novosti"): add / delete patch notes shown in Podešavanja → Novosti
  if (p === "/admin/api/novosti") {
    if (!who.perms.includes("novosti")) return json({ ok: false, err: "perm" }, 403);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      await novList(env);
      if (b.remove && Number.isInteger(b.id)) await env.DB.prepare("DELETE FROM novosti WHERE id=?").bind(b.id).run();
      else {
        const day = String(b.day || ""), title = String(b.title || "").trim().slice(0, 120), body = String(b.body || "").trim().slice(0, 600);
        if (!/^\d{4}-\d\d-\d\d$/.test(day) || !title) return json({ ok: false, err: "bad" }, 400);
        await env.DB.prepare("INSERT INTO novosti(day,title,body) VALUES(?,?,?)").bind(day, title, body).run();
      }
    }
    return json({ ok: true, items: await novList(env) });
  }

  // Izvori podataka (super admin only): the text of the Izvori dialog; empty = back to the built-in text
  if (p === "/admin/api/izvori" && req.method === "POST") {
    if (!who.super) return json({ ok: false, err: "super" }, 403);
    const t = String((await req.json().catch(() => ({}))).text ?? "").trim().slice(0, 4000);
    if (t) await env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('izvori',?)").bind(t).run();
    else await env.DB.prepare("DELETE FROM import_state WHERE k='izvori'").run();
    return json({ ok: true, text: t });
  }

  if (!who.perms.includes("sala")) return json({ ok: false, err: "login" }, 401);

  await ensureLockCol(env);
  await ensureMandati(env);
  if (p === "/admin/api/seats" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT m.id,m.name_lat n,m.electoral_list l,m.mp_group pg,m.assembly_role r,m.seat s,m.seat_lock lk,(m.active=0) v,(SELECT 1 FROM photos p WHERE p.id=m.id) ph FROM mps m WHERE " + SHOWN + " AND m.name_lat IS NOT NULL ORDER BY m.last_name,m.first_name").all();
    return json({ ok: true, mps: results, blocked: await blockedList(env) });
  }
  if (p === "/admin/api/block" && req.method === "POST") {
    const { seat, blocked } = await req.json().catch(() => ({}));
    if (typeof seat !== "string" || !SEAT.test(seat) || seat.startsWith("p-")) return json({ ok: false, err: "bad" }, 400);
    let list = (await blockedList(env)).filter((k) => k !== seat);
    if (blocked) {
      if (await env.DB.prepare("SELECT 1 FROM mps WHERE seat=?").bind(seat).first()) return json({ ok: false, err: "taken" }, 409);
      list.push(seat);
    }
    await env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('blocked',?)").bind(list.join(",")).run();
    await purgeSeats(req);
    return json({ ok: true });
  }
  if (p === "/admin/api/seats" && req.method === "POST") {
    const { set } = await req.json().catch(() => ({}));
    if (!Array.isArray(set) || !set.length || set.length > 20) return json({ ok: false, err: "bad" }, 400);
    const at = new Date().toISOString(), st = [], bl = await blockedList(env);
    // the lock (seat_lock) is only a guard in the editor against dragging someone by accident; swaps onto a locked seat are allowed
    for (const x of set) {
      const id = parseInt(x.id), seat = x.seat == null ? null : String(x.seat);
      if (!id || (seat !== null && (!SEAT.test(seat) || bl.includes(seat)))) return json({ ok: false, err: "bad" }, 400);
      if (seat) st.push(env.DB.prepare("UPDATE mps SET seat=NULL,seat_at=? WHERE seat=? AND id<>?").bind(at, seat, id));
      st.push(env.DB.prepare("UPDATE mps SET seat=?,seat_at=? WHERE id=?").bind(seat, at, id));
    }
    await env.DB.batch(st);
    await purgeSeats(req);
    return json({ ok: true });
  }
  if (p === "/admin/api/lock" && req.method === "POST") {
    const { id, lock } = await req.json().catch(() => ({}));
    const n = parseInt(id);
    if (!n) return json({ ok: false, err: "bad" }, 400);
    const r = await env.DB.prepare("UPDATE mps SET seat_lock=? WHERE id=? AND (?=0 OR seat IS NOT NULL)").bind(lock ? 1 : 0, n, lock ? 1 : 0).run();
    return r.meta.changes ? json({ ok: true }) : json({ ok: false, err: "no_seat" }, 409);
  }
  return json({ ok: false }, 404);
}
