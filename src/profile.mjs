// Profile: favourite MP, the extra counters behind the profile stats, and the Rang place. SQL lives here (not inline in
// auth.js) so test/profile.test.mjs can run the same statements against an in-memory SQLite.

/** Columns added to `users` for the profile (ensureIndexes in auth.js runs them; "already there" errors are ignored). */
export const PROFILE_COLUMNS = ["fav_mp INTEGER", "msg_n INTEGER DEFAULT 0", "watch_days INTEGER DEFAULT 0", "watch_best INTEGER DEFAULT 0"];
/** Accounts that watched before the counters existed get what is known: one day, and today's/last day's seconds as the best day. */
export const PROFILE_BACKFILL = "UPDATE users SET watch_days=1, watch_best=MAX(COALESCE(watch_best,0),COALESCE(watch_day_s,0)) WHERE COALESCE(watch_days,0)=0 AND COALESCE(watch_s,0)>0";

/** An active MP the account may pick as favourite (?1 = mps.id). */
export const FAV_SQL = "SELECT id FROM mps WHERE id=?1 AND active=1";
/** The picked MP id from a request body: a positive integer, or null for "none"; anything else is refused (undefined). */
export function favOf(v) {
  if (v === null) return null;
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1) return undefined;
  return v;
}

/** Place on the Rang list: how many ahead (?1 now, ?2 watch_m, ?3 watch_m_at, ?4 id), same order as TOP_ORDER in auth.js. */
export const AHEAD_SQL = "SELECT COUNT(*) n FROM users WHERE watch_m>=1 AND COALESCE(banned_until,0)<=?1 AND (watch_m>?2 OR (watch_m=?2 AND (watch_m_at<?3 OR (watch_m_at=?3 AND id<?4))))";
/** Same test as `COALESCE(banned_until,0)<=now` in the Rang SQL (SQLite puts text after numbers, so an old ISO date there counts as off the list). */
const offList = (b, now) => b != null && !(Number(b === "" ? 0 : b) <= now);
/** 1-based Rang place of a users row, or null (under a full minute, or off the list because of a ban). */
export async function rankOf(db, u, now = Date.now()) {
  if (!u || (u.watch_m || 0) < 1 || offList(u.banned_until, now)) return null;
  const r = await db.prepare(AHEAD_SQL).bind(now, u.watch_m, u.watch_m_at || 0, u.id).first();
  return (r?.n || 0) + 1;
}

/** One watching report (?1 seconds played, ?2 now ms, ?3 Belgrade day "YYYY-MM-DD", ?4 user id) → new total.
 *  Never more than the time since the last report (+30 s) and not past `dayCap` seconds a day; one UPDATE reads the old row,
 *  so reports arriving together can't both pass. Also keeps full minutes (Rang), days watched and the best day. */
export function watchSql(dayCap) {
  const today = "(CASE WHEN watch_day=?3 THEN COALESCE(watch_day_s,0) ELSE 0 END)";
  const add = `CAST(MAX(0, MIN(?1, (?2 - COALESCE(watch_at,0)) / 1000 + 30, ${dayCap} - ${today})) AS INTEGER)`;
  return `UPDATE users SET watch_s=COALESCE(watch_s,0)+${add}, watch_day_s=${today}+${add}, watch_day=?3, watch_at=?2,
      watch_days=COALESCE(watch_days,0)+(CASE WHEN ${add}>0 AND watch_day IS NOT ?3 THEN 1 ELSE 0 END),
      watch_best=MAX(COALESCE(watch_best,0),${today}+${add}),
      watch_m_at=CASE WHEN (COALESCE(watch_s,0)+${add})/60>COALESCE(watch_m,0) THEN ?2 ELSE watch_m_at END,
      watch_m=MAX(COALESCE(watch_m,0),(COALESCE(watch_s,0)+${add})/60) WHERE id=?4 RETURNING watch_s`;
}

/** A chat message was accepted (?1 = user id): the message counter of the profile. */
export const MSG_SQL = "UPDATE users SET msg_n=COALESCE(msg_n,0)+1 WHERE id=?1";

/** Own stats (Izmeni): member since (ms), chat messages, days watched, longest day (seconds), Rang place. */
export async function statsOf(db, u, now = Date.now()) {
  return { since: Date.parse(u.created_at) || 0, msgs: u.msg_n || 0, days: u.watch_days || 0, best: u.watch_best || 0, rank: await rankOf(db, u, now) };
}
