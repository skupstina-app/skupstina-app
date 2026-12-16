// Achievements (dostignuća): doing something for the first time (or reaching a number) earns one, once per account; each one
// earned is one "otključavanje": the account may open one locked avatar (assets/avatars/locked), picked at random by the server.
// Unspent = achievements earned − avatars opened with one, so there is no counter to get out of step (an avatar that was
// free and became locked stays with whoever had it on: an unl row with free=1, which costs nothing; src/avatars.mjs). SQL lives here so
// test/achievements.test.mjs runs the same statements on an in-memory SQLite.

/** The achievements that exist (key → nothing on the server; the page has the titles, ACHN in js/20-chat.js). Never rename a key. */
export const ACH_KEYS = ["prva_poruka"];

/** ach: who earned what and when (ms); unl: which locked avatars an account has opened. Created by ensureIndexes (auth.js) and the chat room. */
export const ACH_TABLES = [
  "CREATE TABLE IF NOT EXISTS ach(uid INTEGER NOT NULL, k TEXT NOT NULL, at INTEGER, PRIMARY KEY(uid, k))",
  "CREATE TABLE IF NOT EXISTS unl(uid INTEGER NOT NULL, av TEXT NOT NULL, at INTEGER, free INTEGER DEFAULT 0, PRIMARY KEY(uid, av))",
  "CREATE INDEX IF NOT EXISTS unl_av ON unl(av)",
];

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

/** Which locked avatar to open: a random one the account doesn't have yet, or null when it has them all. */
export function pickLocked(locked, owned, rnd = Math.random) {
  const left = locked.filter((a) => !owned.includes(a));
  return left.length ? left[Math.floor(rnd() * left.length)] : null;
}
