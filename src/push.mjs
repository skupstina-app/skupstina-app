// Web Push: notifications that reach a closed app (Obaveštenja, page side in js/77-obav.js, /sw.js shows them).
// Standard Web Push with WebCrypto only: payload encryption RFC 8291 (aes128gcm), sender key VAPID RFC 8292.
// The key pair is the secret VAPID_JWK (a P-256 private JWK); the page gets the public half from GET /api/push.
import { mentions } from "./mention.mjs";
import { NOVO, SEND_DAYS } from "./novo.mjs";
import { b64u, unb64u } from "./util.mjs";
import { ipNet } from "./limits.mjs";
export { b64u, unb64u };

const te = new TextEncoder();
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), data));

/** Encrypt `text` for one subscription ({p256dh, auth}); returns the aes128gcm body. */
export async function encrypt(sub, text) {
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hmac(await hmac(auth, shared), cat(te.encode("WebPush: info\0"), ua, asPub, [1]));
  const salt = crypto.getRandomValues(new Uint8Array(16)), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode("Content-Encoding: aes128gcm\0"), [1]))).slice(0, 16);
  const iv = (await hmac(prk, cat(te.encode("Content-Encoding: nonce\0"), [1]))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, cat(te.encode(text), [2])));
  const head = new Uint8Array(21);
  head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, asPub, ct);
}

export const pubKey = (jwk) => b64u(cat([4], unb64u(jwk.x), unb64u(jwk.y)));

/** VAPID Authorization header for one push service (aud = its origin). */
export async function vapid(jwk, endpoint) {
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o) => b64u(te.encode(JSON.stringify(o)));
  const unsigned = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: "https://skupstina.app" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(unsigned));
  return `vapid t=${unsigned}.${b64u(sig)}, k=${pubKey(jwk)}`;
}

// Only real push services: the server POSTs to these URLs, so a visitor must not be able to point it anywhere else.
const HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com|([\w-]+\.)*push\.apple\.com)$/;
export const okEndpoint = (e) => { try { const u = new URL(e); return u.protocol === "https:" && HOSTS.test(u.hostname) && e.length <= 1000; } catch { return false; } };

let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, uid INTEGER, live INTEGER NOT NULL DEFAULT 0, spom INTEGER NOT NULL DEFAULT 0, at INTEGER, sent INTEGER NOT NULL DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS push_subs_uid ON push_subs(uid)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS import_state(k TEXT PRIMARY KEY, v TEXT)"),
  ]);
  try { await env.DB.prepare("ALTER TABLE push_subs ADD COLUMN ip TEXT").run(); } catch (e) { } // already there
  // topics: JSON list of what else this device follows: "o:*" every committee, "o:<id>" one committee, "e:<event id>" one
  // announced sitting (src/odbori.js). push_sent remembers who got which stream's start, so nobody gets one twice.
  try { await env.DB.prepare("ALTER TABLE push_subs ADD COLUMN topics TEXT").run(); } catch (e) { }
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS push_sent(ev TEXT NOT NULL, endpoint TEXT NOT NULL, at INTEGER, PRIMARY KEY(ev, endpoint))").run();
  ready = true;
}

/** A stream's start as a notification: always "Skupština app" + one line ("Odbor uživo: Zdravlje i porodica", or "<title without the date> je uživo"). */
export const streamMsg = (short, title) => ({ t: "Skupština app", b: short ? "Odbor uživo: " + short : String(title || "Prenos").replace(/\s+\d{1,2}\.\d{1,2}\.\d{4}\..*$/, "") + " je uživo" });
/** Send one notification ({t, b, tag, url}); a subscription the service says is gone is deleted. */
export async function sendPush(env, sub, msg) {
  const jwk = JSON.parse(env.VAPID_JWK);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { authorization: await vapid(jwk, sub.endpoint), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "3600", urgency: "high" },
    body: await encrypt(sub, JSON.stringify(msg)),
  });
  if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(sub.endpoint).run();
  return r.status;
}

/** A device's topics, checked: at most 80, each "o:*", "o:<id>" or "e:<event id>" (src/odbori.js), and at most 10 followed
 *  words "w:<word>" (lower case letters, digits and spaces; src/trazi.mjs). */
export const cleanTopics = (t) => {
  const ok = [...new Set((Array.isArray(t) ? t : []).filter((x) => typeof x === "string" && (/^(o:(\*|\d{1,4})|e:[\w-]{6,60})$/.test(x) || /^w:[\p{Ll}\p{N}](?:[\p{Ll}\p{N} ]{1,38})[\p{Ll}\p{N}]$/u.test(x))))];
  const w = ok.filter((x) => x.startsWith("w:")).slice(0, 10);
  return [...ok.filter((x) => !x.startsWith("w:")).slice(0, 80), ...w];
};

/** GET /api/push → {key} (public VAPID key, null when push is not set up); POST /api/push {sub, live, spom, topics} saves this
 *  device's choice (both off = forget the device). `uid` is the signed-in account, for mentions. */
const NEW_PER_HOUR = 60; // new devices one address (IP) may add per hour; keeps a script from filling the table with fake ones
export async function pushRoute(req, env, uid) {
  if (!env.VAPID_JWK) return Response.json({ key: null });
  if (req.method === "GET") return Response.json({ key: pubKey(JSON.parse(env.VAPID_JWK)) });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const raw = await req.text();
  if (raw.length > 6000) return Response.json({ ok: false }, { status: 413 });
  let b; try { b = JSON.parse(raw); } catch { return Response.json({ ok: false }, { status: 400 }); }
  const s = b && b.sub, k = s && s.keys;
  if (!s || !okEndpoint(s.endpoint) || !k || !/^[\w-]{80,100}$/.test(k.p256dh || "") || !/^[\w-]{16,32}$/.test(k.auth || "")) return Response.json({ ok: false }, { status: 400 });
  await ensure(env);
  const live = b.live ? 1 : 0, spom = b.spom && uid ? 1 : 0, topics = cleanTopics(b.topics);
  if (!live && !spom && !topics.length) await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(s.endpoint).run();
  else {
    const ip = b64u(await crypto.subtle.digest("SHA-256", te.encode((ipNet(req.headers.get("cf-connecting-ip")) || "local") + "|push|" + (env.SALT || "")))).slice(0, 22);
    const known = await env.DB.prepare("SELECT 1 FROM push_subs WHERE endpoint=?").bind(s.endpoint).first();
    if (!known && (await env.DB.prepare("SELECT COUNT(*) n FROM push_subs WHERE ip=? AND at>?").bind(ip, Date.now() - 3600e3).first()).n >= NEW_PER_HOUR) return Response.json({ ok: false }, { status: 429 });
    await env.DB.prepare("INSERT INTO push_subs(endpoint,p256dh,auth,uid,live,spom,at,ip,topics) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, uid=excluded.uid, live=excluded.live, spom=excluded.spom, at=excluded.at, topics=excluded.topics")
      .bind(s.endpoint, k.p256dh, k.auth, uid || null, live, spom, Date.now(), ip, JSON.stringify(topics)).run();
  }
  return Response.json({ ok: true });
}

// "Skupština je uživo": checked by the cron (every minute 8:30-14:00 Belgrade time, else every 10 min). A start counts
// only after LIVE_GAP off the air, so a short drop or the lunch pause doesn't notify again.
const LIVE_GAP = 20 * 60e3, SEND_FOR = 30 * 60e3;
// shortcut: at most BATCH sends per run (subrequest limit); 40 a minute is fine for hundreds of devices, queue them for thousands
const BATCH = 40;

/** The reader's live state; if this Worker can't reach it, recent writes to speech_segments (the reader writes them while
 *  someone speaks) count as live. */
async function liveNow(env) {
  try {
    const j = await (await fetch("https://skupstina.app/api/live/speakers", { headers: { "cache-control": "no-cache" } })).json();
    if (typeof j.live === "boolean") return [j.live, "reader"];
  } catch (e) { /* fall through */ }
  const r = await env.DB.prepare("SELECT MAX(updated_at) u FROM speech_segments").first();
  return [!!(r && r.u && Date.now() - r.u < 180e3), "segments"];
}

const bgMin = (t) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Belgrade", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(t); return +p.find((x) => x.type === "hour").value * 60 + +p.find((x) => x.type === "minute").value; };
/** true when the every-minute cron should check (8:30-14:00 Belgrade); the 10-minute cron always checks. */
export const pushWindow = (t = new Date()) => { const m = bgMin(t); return m >= 510 && m < 840; };

export async function pushCron(env) {
  if (!env.VAPID_JWK) return "";
  await ensure(env);
  const now = Date.now(), [live, src] = await liveNow(env);
  const row = await env.DB.prepare("SELECT v FROM import_state WHERE k='push_live'").first();
  const st = row ? JSON.parse(row.v) : {};
  if (live && !st.live) { if (!st.offAt || now - st.offAt >= LIVE_GAP) st.ev = now; st.live = true; }
  else if (!live && st.live) { st.live = false; st.offAt = now; }
  st.src = src; // which source answered (reader, or the speech_segments fallback)
  await env.DB.prepare("INSERT INTO import_state(k,v) VALUES('push_live',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(st)).run();
  if (!st.ev || now - st.ev > SEND_FOR) return "";
  const { results } = await env.DB.prepare("SELECT * FROM push_subs WHERE live=1 AND sent<? LIMIT ?").bind(st.ev, BATCH).all();
  for (const s of results) {
    try { await sendPush(env, s, { t: "Skupština app", b: "Sednica je počela.", tag: "live", url: "/#uzivo" }); } catch (e) { /* one bad device must not stop the rest */ }
    await env.DB.prepare("UPDATE push_subs SET sent=? WHERE endpoint=?").bind(st.ev, s.endpoint).run();
  }
  return results.length ? "live push " + results.length : "";
}

/** "Novo" (src/novo.mjs): every signed-up device gets the announcement once (push_sent ev "novo:<id>"), a batch per run,
 *  within SEND_DAYS of NOVO.at and only 9:00-21:00 Belgrade time. Returns how many were sent. */
export async function announcePush(env, t = Date.now()) {
  const P = NOVO.push;
  if (!env.VAPID_JWK || !P) return 0;
  const from = Date.parse(NOVO.at + "T00:00:00Z"), m = bgMin(new Date(t));
  if (!(t >= from && t < from + SEND_DAYS * 864e5 && m >= 540 && m < 1260)) return 0;
  await ensure(env);
  const ev = "novo:" + NOVO.id;
  const { results } = await env.DB.prepare("SELECT s.* FROM push_subs s WHERE NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.ev=? AND p.endpoint=s.endpoint) LIMIT ?").bind(ev, BATCH).all();
  for (const s of results) {
    try { await sendPush(env, s, { t: P.t, b: P.b, tag: "novo", url: P.url || "/" }); } catch (e) { /* one bad device must not stop the rest */ }
    await env.DB.prepare("INSERT OR IGNORE INTO push_sent(ev,endpoint,at) VALUES(?,?,?)").bind(ev, s.endpoint, Date.now()).run();
  }
  return results.length;
}

/** One stream started (ev = its key): send to the devices following any of `topics`, a batch per call, each device once. */
export async function topicPush(env, ev, topics, msg) {
  if (!env.VAPID_JWK || !topics.length) return 0;
  await ensure(env);
  const { results } = await env.DB.prepare(`SELECT s.* FROM push_subs s WHERE s.topics IS NOT NULL AND EXISTS (SELECT 1 FROM json_each(s.topics) j WHERE j.value IN (${topics.map(() => "?").join(",")})) AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.ev=? AND p.endpoint=s.endpoint) LIMIT ?`)
    .bind(...topics, ev, BATCH).all();
  for (const s of results) {
    try { await sendPush(env, s, msg); } catch (e) { /* one bad device must not stop the rest */ }
    await env.DB.prepare("INSERT OR IGNORE INTO push_sent(ev,endpoint,at) VALUES(?,?,?)").bind(ev, s.endpoint, Date.now()).run();
  }
  return results.length;
}

/** A chat message: notify the accounts it @mentions (switch "spom" on, not the writer, not someone who blocked the writer).
 *  nameKey = the chat's name key (users.nk). At most 3 "@" are looked at. */
export async function mentionPush(env, me, text, nameKey) {
  if (!env.VAPID_JWK || !text.includes("@")) return;
  const keys = new Set();
  let at = 0;
  for (const m of text.matchAll(/@/g)) {
    if (++at > 3) break;
    const s = text.slice(m.index + 1, m.index + 21);
    for (let i = s.length; i >= 2; i--) if (i === s.length || !/[\p{L}\p{N}]/u.test(s[i])) { const k = nameKey(s.slice(0, i)); if (k.length >= 2) keys.add(k); }
  }
  if (!keys.size) return;
  await ensure(env);
  const ks = [...keys].slice(0, 60);
  const { results } = await env.DB.prepare(`SELECT s.endpoint, s.p256dh, s.auth, u.name FROM push_subs s JOIN users u ON u.id=s.uid WHERE s.spom=1 AND u.id<>? AND u.nk IN (${ks.map(() => "?").join(",")}) AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.uid=u.id AND b.bid=?) LIMIT 20`)
    .bind(me.id, ...ks, me.id).all();
  for (const s of results) if (mentions(text, s.name)) {
    try { await sendPush(env, s, { t: "Skupština app", b: "Neko te je spomenuo u razgovoru.", tag: "spom", url: "/#uzivo" }); } catch (e) { /* skip this device */ }
  }
}
