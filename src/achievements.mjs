// Achievements (dostignuća): doing something for the first time (or reaching a number) earns one, once per account; each one
// earned is one "otključavanje": the account may open one locked avatar (assets/avatars/locked), picked at random by the server.
// Unspent = achievements earned − avatars opened with one, so there is no counter to get out of step (an avatar that was
// free and became locked stays with whoever had it on: an unl row with free=1, which costs nothing; src/avatars.mjs). SQL lives here so
// test/achievements.test.mjs runs the same statements on an in-memory SQLite.

/** The achievements that exist (key → nothing on the server; the page has the titles, ACHN in js/20-chat.js). Never rename a key. */
export const ACH_KEYS = ["prva_poruka", "regularan_posetilac", "arhivicar", "big_fan", "glasnik"];

/** "Regularan posetilac": REG_N chat messages that count, and one counts only REG_GAP_MS after the last one that counted
 *  (5 messages at once = 1). "Arhivista": ARH_S seconds of an Arhiva recording really playing, in total. */
export const REG_N = 5, REG_GAP_MS = 45 * 60e3, ARH_S = 3600, ARH_REPORT_S = 900;

/** ach: who earned what and when (ms); unl: which locked avatars an account has opened. Created by ensureIndexes (auth.js) and the chat room. */
export const ACH_TABLES = [
  "CREATE TABLE IF NOT EXISTS ach(uid INTEGER NOT NULL, k TEXT NOT NULL, at INTEGER, PRIMARY KEY(uid, k))",
  "CREATE TABLE IF NOT EXISTS unl(uid INTEGER NOT NULL, av TEXT NOT NULL, at INTEGER, free INTEGER DEFAULT 0, PRIMARY KEY(uid, av))",
  "CREATE INDEX IF NOT EXISTS unl_av ON unl(av)",
  // progress towards an achievement that takes more than one step (n = steps or seconds so far, at = last step, ms)
  "CREATE TABLE IF NOT EXISTS ach_prog(uid INTEGER NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid, k))",
];

/** A chat message towards "regularan_posetilac" (?1 uid, ?2 now ms, ?3 REG_GAP_MS): counts only if the last counted one was at
 *  least ?3 ago. Returns {n, at} when it counted, nothing when it was too soon (then REG_GET_SQL says when the next one counts). */
export const REG_STEP_SQL = "INSERT INTO ach_prog(uid,k,n,at) VALUES(?1,'regularan_posetilac',1,?2) ON CONFLICT(uid,k) DO UPDATE SET n=n+1, at=?2 WHERE ?2-at>=?3 RETURNING n, at";
export const REG_GET_SQL = "SELECT n, at FROM ach_prog WHERE uid=?1 AND k='regularan_posetilac'";
/** Seconds of Arhiva towards "arhivicar" (?1 uid, ?2 seconds, ?3 now ms): never more than the time since the last report
 *  (+30 s), so two tabs playing at once don't count twice. Returns {n} = seconds so far. */
export const ARH_SQL = "INSERT INTO ach_prog(uid,k,n,at) VALUES(?1,'arhivicar',?2,?3) ON CONFLICT(uid,k) DO UPDATE SET n=n+CAST(MAX(0,MIN(?2,(?3-at)/1000+30)) AS INTEGER), at=?3 RETURNING n";

/** Earn an achievement (?1 uid, ?2 key, ?3 now ms): returns the key the first time, nothing after. */
export const AWARD_SQL = "INSERT INTO ach(uid,k,at) VALUES(?1,?2,?3) ON CONFLICT DO NOTHING RETURNING k";

/** Open one avatar (?1 uid, ?2 avatar id, ?3 now ms), only while the account has an unspent achievement; one statement, so
 *  two taps at once can't spend the same one twice. Returns the avatar id, or nothing (none left to spend, or already open). */
export const UNLOCK_SQL = "INSERT INTO unl(uid,av,at) SELECT ?1,?2,?3 WHERE (SELECT COUNT(*) FROM ach WHERE uid=?1)>(SELECT COUNT(*) FROM unl WHERE uid=?1 AND COALESCE(free,0)=0) ON CONFLICT DO NOTHING RETURNING av";

/** What the own account has: achievements earned (keys), avatars opened (ids), unspent count. `db` is D1 (prepare/bind/all). */
export async function achOf(db, uid) {
  const [a, u] = await Promise.all([
    db.prepare("SELECT k FROM ach WHERE uid=? ORDER BY at").bind(uid).all().catch(() => ({ results: [] })),
    db.prepare("SELECT av, free FROM unl WHERE uid=? ORDER BY at").bind(uid).all().catch(() => ({ results: [] })),
  ]);
  const ach = a.results.map((r) => r.k), unl = u.results.map((r) => r.av), paid = u.results.filter((r) => !r.free).length;
  return { ach, unl, tok: Math.max(0, ach.length - paid) };
}

/** How often each rarity comes out of a draw (src/avatars.mjs AV_RARITIES): first the rarity, by these weights among the rarities
 *  that still have a picture this account lacks, then one picture of it, all equal. A new upload joins its rarity's pool at once. */
export const RAR_W = { common: 60, rare: 30, epic: 10 };

/** Which locked avatar to open: `locked` = [{id, rar}] (or plain ids = common). A random one the account doesn't have yet, rarity
 *  first (RAR_W), or null when it has them all. */
export function pickLocked(locked, owned, rnd = Math.random) {
  const left = locked.map((a) => (typeof a === "string" ? { id: a, rar: "common" } : a)).filter((a) => !owned.includes(a.id));
  if (!left.length) return null;
  const by = {};
  for (const a of left) (by[RAR_W[a.rar] ? a.rar : "common"] ||= []).push(a.id);
  const rs = Object.keys(RAR_W).filter((r) => by[r]), tot = rs.reduce((t, r) => t + RAR_W[r], 0);
  let x = rnd() * tot, r = rs[rs.length - 1];
  for (const k of rs) { if (x < RAR_W[k]) { r = k; break; } x -= RAR_W[k]; }
  const g = by[r];
  return g[Math.min(g.length - 1, Math.floor(rnd() * g.length))];
}
