// Guards against spam and against requests made only to run up the Cloudflare bill. Pure helpers, tested in test/limits.test.mjs.

/** At most this many chat messages per account, room and Belgrade day (nobody types that many; a script does). */
export const DAY_MSG = 1000;
/** Open chat connections from one address. High on purpose: phones on one mobile network share an address. */
export const WS_PER_IP = 100;
/** Anything a page sends over the chat socket: more than FLOOD_N in FLOOD_MS is a script, the socket is closed. */
export const FLOOD_N = 60, FLOOD_MS = 10e3;

/** Belgrade calendar day "2026-12-28". */
export const bgDay = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Belgrade" }).format(t);

export const SENT_TABLE = "CREATE TABLE IF NOT EXISTS sent(uid INTEGER PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)";
/** Messages today (binds: uid, day). */
export const SENT_GET = "SELECT n FROM sent WHERE uid=? AND day=?";
/** One more message today; a new day starts from 1, so there is one row per account and nothing to clean (binds: uid, day). */
export const SENT_ADD = "INSERT INTO sent(uid,day,n) VALUES(?,?,1) ON CONFLICT(uid) DO UPDATE SET n=CASE WHEN day=excluded.day THEN n+1 ELSE 1 END, day=excluded.day";

/** The part of an address one customer has: a whole IPv4, the first 64 bits of an IPv6 (he can pick any of the other 64,
 *  so a limit per full IPv6 address limits nobody). */
export function ipNet(ip) {
  ip = String(ip || "").trim().toLowerCase();
  if (!ip.includes(":")) return ip;
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (v4) return v4[1];
  const [a, b] = ip.split("::"), left = a ? a.split(":") : [], right = b ? b.split(":") : [];
  const all = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return all.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(":") + "::/64";
}

/** The address an answer is cached under: the path and only the parameters the route reads, so "?x=1", "?x=2"… can't each
 *  make their own copy (and their own trip to the database). */
export function cacheUrl(url, params = []) {
  const u = new URL(url), out = new URL(u.origin + u.pathname);
  for (const k of params) if (u.searchParams.has(k)) out.searchParams.set(k, u.searchParams.get(k));
  return out.href;
}

/** Counts events per key; true when the key is over FLOOD_N in the current window. In memory only (keys are sockets). */
export function floodGate(n = FLOOD_N, ms = FLOOD_MS) {
  const m = new WeakMap();
  return (key, now = Date.now()) => {
    let s = m.get(key);
    if (!s || now - s.t > ms) m.set(key, (s = { t: now, n: 0 }));
    return ++s.n > n;
  };
}

/** Is `k` a broadcast we know (odbori.js: odb_streams, odb_rec)? Only those get a chat room or a recording object: every made-up name
 *  would otherwise create a Durable Object that is stored, and paid for, for ever. The list is read at most every 5 s for unknown names,
 *  every minute for known ones. If it can't be read at all the answer is yes: a database hiccup must not close a real room. */
export function keyList(load, soon = 5e3, late = 60e3) {
  let keys = null, at = -Infinity, job = null;
  return async (k, now = Date.now()) => {
    const age = now - at;
    if (age >= late || (!(keys && keys.has(k)) && age >= soon)) {
      job ||= (async () => { try { keys = new Set(await load()); } catch (e) { } at = now; job = null; })();
    }
    if (job) await job;
    return keys ? keys.has(k) : true;
  };
}
let known = null;
export const knownKey = (env, k) => (known ||= keyList(async () => {
  const { results } = await env.DB.prepare("SELECT k,v FROM import_state WHERE k IN ('odb_streams','odb_rec')").all();
  const v = Object.fromEntries(results.map((r) => [r.k, JSON.parse(r.v)]));
  return [...Object.values(v.odb_streams || {}).map((s) => s.key), ...(v.odb_rec || []).map((r) => r.k)].filter(Boolean);
}))(k);
