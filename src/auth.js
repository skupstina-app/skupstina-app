// Visitor accounts: sign in with Google, or with email + password. Needed to write in the chat; reading needs none.
// A new account picks a chat name; its name colour is one of the free ones (src/colors.mjs), changed later in Podešavanja.
// Session: cookie sk_s = "<user id>|<expiry ms>|<HMAC>" signed with the SALT secret, 180 days, HttpOnly.
import { verifyGoogleToken, userAdmin } from "./admin.js";
import { ACH_TABLES, UNLOCK_SQL, AWARD_SQL, ARH_SQL, ARH_S, ARH_REPORT_S, achOf, pickLocked } from "./achievements.mjs";
import { pickerList, mayWear } from "./avatars.mjs";
import { avCatalog } from "./avcat.js";
import { COLORS, COLOR_FREE, colorsOpen } from "./colors.mjs";
import { b64u, unb64u, json, same } from "./util.mjs";
import { PROFILE_COLUMNS, PROFILE_BACKFILL, FAV_SQL, favOf, rankOf, watchSql, statsOf } from "./profile.mjs";

const NAME_DAYS = 30; // a chat name can be changed once every 30 days (colour and avatar any time)
const NAME_FREE_H = 24; // ...except in the first 24 hours after sign-up, when it can be changed freely
// watching time: at most this much a day counts (a tab left playing day and night can't farm badges), and one
// report can't add more than 15 min or more than the time since the previous report (+30 s slack)
const WATCH_DAY_S = 14 * 3600, WATCH_REPORT_S = 900;
// Rang: how many accounts the trophy tab lists
const TOP_N = 100;
const COOKIE = "sk_s", DAYS = 180, TICKET_MIN = 15, PBKDF2_ITER = 100_000;
const enc = new TextEncoder();
const now = () => new Date().toISOString();
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

async function hmac(env, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode("user-session:" + (env.SALT || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
async function sign(env, s) { return s + "|" + (await hmac(env, s)); }
async function unsign(env, v) {
  const i = v.lastIndexOf("|");
  if (i < 0) return null;
  const s = v.slice(0, i);
  return same(await hmac(env, s), v.slice(i + 1)) ? s : null;
}

async function hashPw(pw, saltB64) {
  const salt = saltB64 ? unb64u(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITER }, key, 256);
  return `pbkdf2$${PBKDF2_ITER}$${b64u(salt)}$${b64u(bits)}`;
}
async function checkPw(pw, stored) {
  const [, , salt] = String(stored || "").split("$");
  return !!salt && same(await hashPw(pw, salt), stored);
}

/** Google popup sign-in gives an access token: check with Google that it was issued to our app, then read the account. */
async function verifyAccessToken(token, env) {
  const t = String(token || "");
  if (!t || t.length > 4096 || !env.GOOGLE_CLIENT_ID) return null;
  const info = await (await fetch("https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(t))).json();
  if (info.aud !== env.GOOGLE_CLIENT_ID || !info.sub || !info.email || String(info.email_verified) !== "true") return null;
  const me = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: "Bearer " + t } })).json().catch(() => ({}));
  if (me.sub && me.sub !== info.sub) return null;
  return { email: String(info.email).toLowerCase(), sub: String(info.sub), name: me.given_name || me.name || "" };
}

/** When the name can next be changed (ms), or 0 if it can be changed now. */
const nameNext = (u) => { const t = Date.parse(u?.name_changed_at || "") + NAME_DAYS * 86400_000; return t > Date.now() ? t : 0; };
/** Until when (ms) the name can still be changed freely after sign-up, or 0. */
const nameFree = (u) => { const t = Date.parse(u?.created_at || "") + NAME_FREE_H * 3600_000; return t > Date.now() ? t : 0; };
// users.avatar is only ever set through /api/auth/avatar (which checks the catalogue, src/avatars.mjs), and a deleted upload
// clears it from everyone (admin.js), so what is stored is shown
const avatarOf = (a) => typeof a === "string" && /^[\w-]{1,48}$/.test(a) ? a : null;
const pub = (u) => u && { id: u.id, name: u.name, color: u.color, avatar: avatarOf(u.avatar), email: u.email, google: !!u.sub, nameNext: nameFree(u) ? 0 : nameNext(u), nameFree: nameFree(u), watch: u.watch_s || 0, fav: u.fav_mp || null, rules: !!u.rules_ok, news: u.news_ok == null ? null : !!u.news_ok };
/** What anyone may see about an account (the chat's / Rang user card): avatar, name colour, watching time (the badge follows
    from it), Rang place and favourite MP. Never the email, never the counters of the own profile (statsOf). */
const card = async (env, u) => ({ id: u.id, name: u.name, color: u.color, avatar: avatarOf(u.avatar), watch: u.watch_s || 0, fav: u.fav_mp || null, rank: await rankOf(env.DB, u) });
/** The accounts this user has blocked (their chat messages are hidden for him). */
const blocksOf = async (env, uid) => (await env.DB.prepare("SELECT u.id,u.name,u.color,u.avatar FROM blocks b JOIN users u ON u.id=b.bid WHERE b.uid=? ORDER BY b.at DESC").bind(uid).all().catch(() => ({ results: [] }))).results.map((u) => ({ id: u.id, name: u.name, color: u.color, avatar: avatarOf(u.avatar) }));

/** "2026-11-26" in Belgrade (the daily watching limit starts again at local midnight). */
function belgradeDay(t) {
  try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Belgrade" }).format(t); }
  catch (e) { return new Date(t).toISOString().slice(0, 10); }
}

export { trusted } from "./modrules.mjs";

/** The signed-in user (row from users), or null. */
export async function currentUser(req, env) {
  if (!env.SALT) return null;
  const c = (req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  if (!c) return null;
  const s = await unsign(env, decodeURIComponent(c.slice(COOKIE.length + 1)));
  if (!s) return null;
  const [id, exp, born] = s.split("|");
  if (Date.now() > +exp) return null;
  const user = await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(+id).first();
  // the cookie also holds when the account was made: a deleted account's id can be handed to a new one, and its old cookie
  // must not open it; linking Google renews created_at, so the cookies from before the link stop working too
  return user && born === String(Date.parse(user.created_at) || 0) ? user : null;
}
async function sessionCookie(env, user) {
  const v = encodeURIComponent(await sign(env, user.id + "|" + (Date.now() + DAYS * 86400_000) + "|" + (Date.parse(user.created_at) || 0)));
  return `${COOKIE}=${v}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

async function ipKey(req, env) {
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const d = await crypto.subtle.digest("SHA-256", enc.encode(ip + "|auth|" + (env.SALT || "")));
  return b64u(d).slice(0, 22);
}
async function tooManyFails(env, ip) {
  const r = await env.DB.prepare("SELECT COUNT(*) n FROM auth_fail WHERE ip=? AND at>?").bind(ip, Date.now() - 15 * 60_000).first();
  return r.n >= 10;
}
const fail = (env, ip) => env.DB.batch([
  env.DB.prepare("INSERT INTO auth_fail(ip,at) VALUES(?,?)").bind(ip, Date.now()),
  env.DB.prepare("DELETE FROM auth_fail WHERE at<?").bind(Date.now() - 86400_000),
]);

/** One account per email, per chat name and per Google account: enforced by unique indexes (once per isolate). */
let indexed = false;
async function ensureIndexes(env) {
  if (indexed) return;
  for (const [n, c] of [["users_email", "email"], ["users_nk", "nk"], ["users_sub", "sub"]]) {
    try { await env.DB.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS ${n} ON users(${c})`).run(); } catch (e) { console.log("index " + n + ": " + e.message); }
  }
  try { await env.DB.prepare("ALTER TABLE users ADD COLUMN name_changed_at TEXT").run(); } catch (e) { } // already there
  try { await env.DB.prepare("ALTER TABLE users ADD COLUMN avatar TEXT").run(); } catch (e) { } // already there
  for (const c of ["watch_s INTEGER DEFAULT 0", "watch_at INTEGER DEFAULT 0", "watch_day TEXT", "watch_day_s INTEGER DEFAULT 0", "rules_ok INTEGER DEFAULT 0", "news_ok INTEGER", "watch_m INTEGER DEFAULT 0", "watch_m_at INTEGER"]) try { await env.DB.prepare("ALTER TABLE users ADD COLUMN " + c).run(); } catch (e) { }
  for (const c of PROFILE_COLUMNS) try { await env.DB.prepare("ALTER TABLE users ADD COLUMN " + c).run(); } catch (e) { }
  try { await env.DB.prepare(PROFILE_BACKFILL).run(); } catch (e) { }
  // Rang: accounts that had full minutes before watch_m existed get them now, reached at their last report (best we know)
  try { await env.DB.prepare("UPDATE users SET watch_m=watch_s/60, watch_m_at=COALESCE(watch_at,0) WHERE watch_m_at IS NULL AND watch_s>=60").run(); } catch (e) { }
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS blocks(uid INTEGER NOT NULL, bid INTEGER NOT NULL, at TEXT, PRIMARY KEY(uid, bid))").run();
  for (const q of ACH_TABLES) try { await env.DB.prepare(q).run(); } catch (e) { console.log("ach: " + e.message); }
  indexed = true;
}
/** A unique-index error from D1 → our error code. */
const clash = (e) => /UNIQUE/i.test(String(e?.message)) ? (/email/.test(e.message) ? "email_taken" : "name_taken") : null;

/** Name (and, for a new account, a colour) from a request body; returns [error code, name, name key, colour].
    A new account only gets one of the free colours (the others open with watching time, /api/auth/color). */
function profileOf(body, checkName) {
  const [err, name, nk] = checkName(body.name);
  if (err) return ["name_" + err];
  const color = COLOR_FREE.includes(body.color) ? body.color : COLOR_FREE[Math.floor(Math.random() * COLOR_FREE.length)];
  return [null, name, nk, color];
}

/** Rang: the first n accounts (ids, in order): full minutes, then who reached that minute first; banned accounts left out.
 *  Used by the Rang list and by the chat (the first three get a gold / silver / bronze crown next to their name). */
export const TOP_ORDER = "watch_m DESC, watch_m_at ASC, id ASC";
export async function topIds(env, n) {
  await ensureIndexes(env);
  const { results } = await env.DB.prepare(`SELECT id FROM users WHERE watch_m>=1 AND COALESCE(banned_until,0)<=? ORDER BY ${TOP_ORDER} LIMIT ?`).bind(Date.now(), n).all();
  return results.map((r) => r.id);
}

/** The own achievements and the avatar picker's list (src/avatars.mjs pickerList). */
async function achAvs(env, me) {
  const cat = await avCatalog(env); // first: its first load in an isolate may give this account a picture that became locked
  let ach = await achOf(env.DB, me.id);
  // "Big Fan" for accounts that picked a favourite MP before the achievement existed (the next /me gives it to them)
  if (me.fav_mp && !ach.ach.includes("big_fan") && await env.DB.prepare(AWARD_SQL).bind(me.id, "big_fan", Date.now()).first().catch(() => null))
    ach = await achOf(env.DB, me.id);
  return { ach, avs: pickerList(cat, ach.unl, me.avatar) };
}

/** /api/auth/*; returns null for other paths. `checkName` is the chat's name rule. */
export async function authRoute(req, env, u, p, checkName) {
  if (!p.startsWith("/api/auth/")) return null;
  if (req.method === "POST" && (req.headers.get("origin") || u.origin) !== u.origin) return json({ ok: false }, 403);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  if (p === "/api/auth/me") {
    await ensureIndexes(env);
    const me = await currentUser(req, env);
    // admin: which admin menus this account sees in Podešavanja (null for everyone else)
    const adm = me ? await userAdmin(env, me).catch(() => null) : null;
    // pn: messages (Poruke) the super admin hasn't opened yet: newer than import_state 'por_seen' (set when he opens Poruke)
    const pn = adm && adm.super ? (await env.DB.prepare("SELECT COUNT(*) n FROM messages WHERE id>COALESCE((SELECT CAST(v AS INTEGER) FROM import_state WHERE k='por_seen'),0)").first().catch(() => null))?.n || 0 : 0;
    return json({ user: pub(me), blocks: me ? await blocksOf(env, me.id) : [], ...me ? await achAvs(env, me) : { ach: null, avs: null }, admin: adm && { super: adm.super, perms: adm.perms, pn }, clientId: env.GOOGLE_CLIENT_ID || null });
  }
  // the card shown when someone taps a name in the chat
  if (p === "/api/auth/user") {
    await ensureIndexes(env);
    const row = await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(+u.searchParams.get("id") || 0).first();
    return row ? json(await card(env, row)) : json({ ok: false }, 404);
  }
  // The own profile's numbers (Podešavanja → Izmeni): signed-in only; the public card (/api/auth/user) shows less.
  if (p === "/api/auth/stats") {
    await ensureIndexes(env);
    const me = await currentUser(req, env);
    return me ? json({ ok: true, ...await statsOf(env.DB, me) }) : json({ ok: false, err: "login" }, 401);
  }
  // Rang (trophy tab): everyone with at least one full minute of watching, by full minutes; equal minutes → who reached that
  // minute first (watch_m_at, set by /api/auth/watch when the count of full minutes goes up). Banned accounts are left out.
  if (p === "/api/auth/top") {
    await ensureIndexes(env);
    const t = Date.now(), ord = TOP_ORDER;
    const { results } = await env.DB.prepare(`SELECT id, name, color, avatar, watch_s, watch_m FROM users WHERE watch_m>=1 AND COALESCE(banned_until,0)<=? ORDER BY ${ord} LIMIT ${TOP_N}`).bind(t).all();
    const me = await currentUser(req, env);
    let mine = null;
    if (me && (me.watch_m || 0) >= 1 && !results.some((r) => r.id === me.id)) { const rank = await rankOf(env.DB, me, t); if (rank) mine = { rank, m: me.watch_m }; }
    return json({ top: results.map((r) => ({ id: r.id, name: r.name, color: r.color, avatar: avatarOf(r.avatar), m: r.watch_m })), mine });
  }
  if (p === "/api/auth/logout") return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
  if (req.method !== "POST") return json({ ok: false }, 405);
  const ip = await ipKey(req, env);
  await ensureIndexes(env);

  // Google: an existing account signs in; a new one gets a short ticket and picks a name and colour next.
  if (p === "/api/auth/google") {
    const g = body.access_token ? await verifyAccessToken(body.access_token, env).catch(() => null) : await verifyGoogleToken(body.credential, env).catch(() => null);
    if (!g) return json({ ok: false, err: "google" }, 400);
    let user = await env.DB.prepare("SELECT * FROM users WHERE sub=?").bind(g.sub).first();
    if (!user) {
      user = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(g.email).first();
      // link a password account: Google just proved the email, the password never did (anyone could have signed up
      // with this address first), so it goes and only Google signs in from now on; a new created_at signs out every
      // older cookie of this account (the cookie carries it), so whoever made the password account loses it
      if (user) user = await env.DB.prepare("UPDATE users SET sub=?, pw=NULL, created_at=? WHERE id=? RETURNING *").bind(g.sub, now(), user.id).first();
    }
    if (user) {
      await env.DB.prepare("UPDATE users SET seen_at=? WHERE id=?").bind(now(), user.id).run();
      return json({ ok: true, user: pub(user) }, 200, { "set-cookie": await sessionCookie(env, user) });
    }
    const ticket = await sign(env, ["g", g.sub, g.email, Date.now() + TICKET_MIN * 60_000].join("|"));
    return json({ ok: true, need: "profile", ticket, suggest: g.name.replace(/\s+/g, "").slice(0, 20) });
  }

  if (p === "/api/auth/login") {
    if (await tooManyFails(env, ip)) return json({ ok: false, err: "slow" }, 429);
    const email = String(body.email || "").trim().toLowerCase();
    const user = email && await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
    if (!user || !user.pw || !(await checkPw(String(body.password || ""), user.pw))) {
      await fail(env, ip);
      return json({ ok: false, err: !user ? "no_account" : !user.pw ? "use_google" : "wrong" }, 400);
    }
    await env.DB.prepare("UPDATE users SET seen_at=? WHERE id=?").bind(now(), user.id).run();
    return json({ ok: true, user: pub(user) }, 200, { "set-cookie": await sessionCookie(env, user) });
  }

  // New account: with a Google ticket, or with email + password.
  if (p === "/api/auth/register") {
    const recent = await env.DB.prepare("SELECT COUNT(*) n FROM users WHERE created_ip=? AND created_at>?").bind(ip, new Date(Date.now() - 3600_000).toISOString()).first();
    if (recent.n >= 5) return json({ ok: false, err: "slow" }, 429);
    const [err, name, nk, color] = profileOf(body, checkName);
    if (err) return json({ ok: false, err }, 400);
    let sub = null, email, pw = null;
    if (body.ticket) {
      const t = await unsign(env, String(body.ticket));
      const [kind, s, e, exp] = (t || "").split("|");
      if (kind !== "g" || Date.now() > +exp) return json({ ok: false, err: "ticket" }, 400);
      sub = s; email = e;
    } else {
      email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!EMAIL.test(email)) return json({ ok: false, err: "email" }, 400);
      if (password.length < 8 || password.length > 200) return json({ ok: false, err: "password" }, 400);
      pw = await hashPw(password);
    }
    if (await env.DB.prepare("SELECT 1 FROM users WHERE nk=?").bind(nk).first()) return json({ ok: false, err: "name_taken" }, 409);
    if (await env.DB.prepare("SELECT 1 FROM users WHERE email=?").bind(email).first()) return json({ ok: false, err: "email_taken" }, 409);
    let user;
    try {
      // news_ok: the "Šaljite mi novosti na e-adresu" box at sign-up (1 ticked, 0 not); NULL = an older account never asked
      user = await env.DB.prepare("INSERT INTO users(sub,email,pw,name,nk,color,created_at,created_ip,seen_at,news_ok) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING *")
        .bind(sub, email, pw, name, nk, color, now(), ip, now(), body.news ? 1 : 0).first();
    } catch (e) {
      const c = clash(e); if (c) return json({ ok: false, err: c }, 409);
      throw e;
    }
    return json({ ok: true, user: pub(user) }, 200, { "set-cookie": await sessionCookie(env, user) });
  }

  const user = await currentUser(req, env);
  if (!user) return json({ ok: false, err: "login" }, 401);
  // Name colour: any time, one this account has opened (src/colors.mjs: the free ones + one per 2 h watched), or the one
  // it already has (an older account may keep a colour it chose before the colours had to be opened).
  if (p === "/api/auth/color") {
    const c = body.color;
    if (!Number.isInteger(c) || c < 0 || c >= COLORS.length) return json({ ok: false, err: "color" }, 400);
    if (c !== user.color && !colorsOpen(user.id, user.watch_s).includes(c)) return json({ ok: false, err: "color_locked" }, 403);
    const row = await env.DB.prepare("UPDATE users SET color=? WHERE id=? RETURNING *").bind(c, user.id).first();
    return json({ ok: true, user: pub(row) });
  }
  // Name only (the colour has its own route above).
  if (p === "/api/auth/profile") {
    const [err, name, nk] = profileOf(body, checkName);
    if (err) return json({ ok: false, err }, 400);
    const renamed = name !== user.name;
    if (renamed && nameNext(user)) return json({ ok: false, err: "name_wait", next: nameNext(user) }, 429);
    if (nk !== user.nk && await env.DB.prepare("SELECT 1 FROM users WHERE nk=? AND id<>?").bind(nk, user.id).first()) return json({ ok: false, err: "name_taken" }, 409);
    if (!renamed) return json({ ok: true, user: pub(user) });
    let row;
    try {
      row = await env.DB.prepare("UPDATE users SET name=?,nk=?,name_changed_at=? WHERE id=? RETURNING *").bind(name, nk, nameFree(user) ? null : now(), user.id).first();
    }
    catch (e) { if (clash(e)) return json({ ok: false, err: "name_taken" }, 409); throw e; }
    return json({ ok: true, user: pub(row) });
  }
  // News by email: yes / no (asked once at sign-up or in a pop-up for older accounts, changed in Podešavanja → Obaveštenja).
  // Only the answer is stored; nothing is sent from here (users.news_ok = 1 is the list).
  if (p === "/api/auth/news") {
    const row = await env.DB.prepare("UPDATE users SET news_ok=? WHERE id=? RETURNING *").bind(body.on ? 1 : 0, user.id).first();
    return json({ ok: true, user: pub(row) });
  }
  // Chat rules accepted (once per account; the page covers the chat with the rules until this is set).
  if (p === "/api/auth/rules") {
    const row = await env.DB.prepare("UPDATE users SET rules_ok=1 WHERE id=? RETURNING *").bind(user.id).first();
    return json({ ok: true, user: pub(row) });
  }
  // Avatar: a free one from the catalogue, a locked one this account has opened, or none; any time (src/avatars.mjs mayWear).
  if (p === "/api/auth/avatar") {
    const a = body.avatar == null ? null : String(body.avatar);
    if (a !== null && !mayWear(await avCatalog(env), a, (await achOf(env.DB, user.id)).unl, user.avatar)) return json({ ok: false, err: "avatar" }, 400);
    const row = await env.DB.prepare("UPDATE users SET avatar=? WHERE id=? RETURNING *").bind(a, user.id).first();
    return json({ ok: true, user: pub(row) });
  }
  // Open a locked avatar with an unspent achievement (src/achievements.mjs): the server picks which one, at random among those this
  // account doesn't have; the page then plays the draw and lands on it. none = all are open (the achievement stays for later ones).
  if (p === "/api/auth/unlock") {
    const st = await achOf(env.DB, user.id);
    if (st.tok < 1) return json({ ok: false, err: "tok", ach: st }, 409);
    const cat = await avCatalog(env);
    const av = pickLocked(cat.filter((c) => c.state === "locked").map((c) => ({ id: c.id, rar: c.rar })), st.unl);
    if (!av) return json({ ok: false, err: "none", ach: st }, 409);
    const row = await env.DB.prepare(UNLOCK_SQL).bind(user.id, av, Date.now()).first();
    const now2 = await achOf(env.DB, user.id);
    return row ? json({ ok: true, av, label: cat.find((c) => c.id === av)?.label || av, ach: now2 }) : json({ ok: false, err: "tok", ach: now2 }, 409);
  }
  // Testing the draw (super admin's own account only): lock again every avatar he opened with an achievement, so the achievements
  // count as unspent again (src/achievements.mjs: unspent = earned − opened). Pictures he kept from before they were locked
  // (unl.free=1) stay. If he wears one that goes, he gets the empty avatar.
  if (p === "/api/auth/relock") {
    const adm = await userAdmin(env, user).catch(() => null);
    if (!adm || !adm.super) return json({ ok: false, err: "super" }, 403);
    const paid = (await env.DB.prepare("SELECT av FROM unl WHERE uid=? AND COALESCE(free,0)=0").bind(user.id).all()).results.map((r) => r.av);
    await env.DB.prepare("DELETE FROM unl WHERE uid=? AND COALESCE(free,0)=0").bind(user.id).run();
    const row = paid.includes(user.avatar) ? await env.DB.prepare("UPDATE users SET avatar=NULL WHERE id=? RETURNING *").bind(user.id).first() : user;
    return json({ ok: true, n: paid.length, user: pub(row), ...await achAvs(env, row) });
  }
  // Favourite MP (poslanik): the id of an active MP from the list, or null to clear it; any time.
  if (p === "/api/auth/fav") {
    const f = favOf(body.mp);
    if (f === undefined) return json({ ok: false, err: "fav" }, 400);
    if (f !== null && !(await env.DB.prepare(FAV_SQL).bind(f).first())) return json({ ok: false, err: "fav" }, 400);
    const row = await env.DB.prepare("UPDATE users SET fav_mp=? WHERE id=? RETURNING *").bind(f, user.id).first();
    // "Big Fan" (src/achievements.mjs): the first time a favourite MP is picked; the answer says so (ach) for the pop-up
    const got = f === null ? null : await env.DB.prepare(AWARD_SQL).bind(user.id, "big_fan", Date.now()).first().catch(() => null);
    return json({ ok: true, user: pub(row), ach: got ? got.k : null });
  }
  // Watching time: the page sends the seconds the live stream really played (every few minutes); never more than the
  // time since the last report (so two tabs or two phones don't count twice) and never more than WATCH_DAY_S a day
  // (Belgrade calendar day). Done in one UPDATE that reads the old row, so reports arriving together can't both pass.
  // Returns the new total, so the page can show a new badge level right away.
  if (p === "/api/auth/watch") {
    const s = Math.min(WATCH_REPORT_S, Math.max(0, Math.floor(Number(body.s) || 0))), t = Date.now(), day = belgradeDay(t);
    if (s <= 0) return json({ ok: true, watch: user.watch_s || 0 });
    // the page says how long it played; the server only believes it while the broadcast is on (push cron's state, src/push.mjs;
    // no state yet = unknown = count, as the page does)
    const pl = await env.DB.prepare("SELECT v FROM import_state WHERE k='push_live'").first().catch(() => null);
    if (pl && JSON.parse(pl.v).live === false) return json({ ok: true, watch: user.watch_s || 0 });
    const row = await env.DB.prepare(watchSql(WATCH_DAY_S))
      .bind(s, t, day, user.id).first();
    return json({ ok: true, watch: row?.watch_s || 0 });
  }
  // "Arhivista" (src/achievements.mjs): the page sends the seconds an Arhiva recording really played (every minute and when the
  // page is left); at ARH_S in total the achievement is earned and the answer says so (ach), so the page shows the pop-up.
  if (p === "/api/auth/arhiva") {
    const s = Math.min(ARH_REPORT_S, Math.max(0, Math.floor(Number(body.s) || 0))), t = Date.now(), k = "arhivicar";
    if (s <= 0) return json({ ok: true });
    const has = await env.DB.prepare("SELECT 1 FROM ach WHERE uid=? AND k=?").bind(user.id, k).first().catch(() => null);
    if (has) return json({ ok: true, done: true });
    let row;
    try { row = await env.DB.prepare(ARH_SQL).bind(user.id, s, t).first(); } catch (e) {
      for (const q of ACH_TABLES) await env.DB.prepare(q).run();
      row = await env.DB.prepare(ARH_SQL).bind(user.id, s, t).first();
    }
    const n = row?.n || 0;
    if (n < ARH_S) return json({ ok: true, n });
    const got = await env.DB.prepare(AWARD_SQL).bind(user.id, k, t).first();
    return json({ ok: true, n, done: true, ach: got ? k : null });
  }
  // "Glasnik" (src/achievements.mjs): the page tells that the account tapped Podeli or Kopiraj link in the share card
  // (not just opened it); earned once, the answer says so (ach) for the pop-up.
  if (p === "/api/auth/podeli") {
    const got = await env.DB.prepare(AWARD_SQL).bind(user.id, "glasnik", Date.now()).first().catch(() => null);
    return json({ ok: true, ach: got ? got.k : null });
  }
  // Block / unblock an account: its messages are hidden for this user (only on his side; the other one isn't told).
  if (p === "/api/auth/block") {
    const id = Math.floor(Number(body.id) || 0);
    if (!id || id === user.id) return json({ ok: false, err: "block" }, 400);
    if (body.on === false) await env.DB.prepare("DELETE FROM blocks WHERE uid=? AND bid=?").bind(user.id, id).run();
    else {
      if (!(await env.DB.prepare("SELECT 1 FROM users WHERE id=?").bind(id).first())) return json({ ok: false, err: "block" }, 404);
      const n = await env.DB.prepare("SELECT COUNT(*) n FROM blocks WHERE uid=?").bind(user.id).first();
      if (n.n >= 500) return json({ ok: false, err: "block" }, 429);
      await env.DB.prepare("INSERT OR IGNORE INTO blocks(uid,bid,at) VALUES(?,?,?)").bind(user.id, id, now()).run();
    }
    return json({ ok: true, blocks: await blocksOf(env, user.id) });
  }
  // Delete the account: the row and its blocks go; the name is free again. A banned account can't escape the ban this way.
  if (p === "/api/auth/delete") {
    if (Number(user.banned_until) > Date.now()) return json({ ok: false, err: "banned" }, 403);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM blocks WHERE uid=? OR bid=?").bind(user.id, user.id),
      // a deleted account's id can go to a new one: it must not inherit achievements or opened avatars
      env.DB.prepare("DELETE FROM ach WHERE uid=?").bind(user.id),
      env.DB.prepare("DELETE FROM unl WHERE uid=?").bind(user.id),
      env.DB.prepare("DELETE FROM users WHERE id=?").bind(user.id),
    ]);
    await env.DB.prepare("DELETE FROM ach_prog WHERE uid=?").bind(user.id).run().catch(() => {}); // progress towards achievements
    // this account's devices stop getting mentions (the table may not exist yet)
    await env.DB.prepare("UPDATE push_subs SET uid=NULL, spom=0 WHERE uid=?").bind(user.id).run().catch(() => {});
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
  }
  return json({ ok: false }, 404);
}
