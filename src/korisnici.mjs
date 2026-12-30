// Admin meni → Korisnici (menu "korisnici"): counts, the list of all accounts (paged, search, filters) and the basic
// moderation actions on one account. Pure helpers here, so test/korisnici.test.mjs can check them; the route is in admin.js.
import { BAN_FOREVER } from "./modrules.mjs";

/** Korisnici: the super admin, or an admin he gave this menu; every /admin/api/korisnici call checks this on the server. */
export const canManageUsers = (who) => !!who && (who.super === true || Array.isArray(who.perms) && who.perms.includes("korisnici"));

export const PAGE = 50;
export const ACTIVE_MS = 10 * 60_000; // "aktivni": watching time reported in the last 10 min (the page reports every few min)
export const NEW_MS = 7 * 86400_000; // "novi": account made in the last 7 days
export const FILTERS = ["", "mute", "ban", "admin", "new"];

/** The same folding as sfold() in src/page/js/05-core.js (Cyrillic → Latin, č/ć→c, š→s, ž→z, đ/dj→d, accents off, lower case). */
const C2L_ = { "љ": "lj", "њ": "nj", "џ": "dž" };
"абцчћдђефгхијклмнопрсштувзж".split("").forEach((c, i) => (C2L_[c] = "abcčćdđefghijklmnoprsštuvzž"[i]));
export const sfold = (s) => [...String(s || "").toLowerCase()].map((c) => C2L_[c] ?? c).join("").replace(/đ/g, "d").replace(/dj/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/** Midnight of today in Belgrade, as ms. */
export function dayStart(now, tz = "Europe/Belgrade") {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  const off = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(now / 60_000) * 60_000;
  return Date.UTC(+p.year, +p.month - 1, +p.day) - off;
}

const UNTIL = "CAST(COALESCE(banned_until,0) AS INTEGER)";
// an admin is a Google account without a password whose email is the super admin's or in `admins` (as userAdmin in admin.js)
const ADM = "(sub IS NOT NULL AND pw IS NULL AND (lower(email)=?3 OR lower(email) IN (SELECT email FROM admins WHERE email NOT LIKE '#%')))";
const WHERE = { "": "1", mute: `${UNTIL}>?1 AND ${UNTIL}<?2`, ban: `${UNTIL}>=?2`, admin: ADM, new: "created_at>=?4" };

/** One SELECT for the list (one = a single account, id in ?5). Binds: ?1 now, ?2 BAN_FOREVER, ?3 super admin email, ?4 ISO time 7 days ago (+ ?5 limit, ?6 offset when paged).
 *  Only public columns are read: never email, password, IP. */
export function listSql(f, paged, one) {
  return `SELECT id,name,color,avatar,created_at,COALESCE(watch_s,0) watch_s,${UNTIL} until,(${ADM}) adm,(created_at>=?4) nw,(${UNTIL}>?1) lk,(${UNTIL}>=?2) bn
 FROM users WHERE ${one ? "id=?5" : WHERE[FILTERS.includes(f) ? f : ""]} ORDER BY id DESC${paged ? " LIMIT ?5 OFFSET ?6" : ""}`;
}
export const listBinds = (now, superEmail, paged, page) => [now, BAN_FOREVER, superEmail, new Date(now - NEW_MS).toISOString(), ...(paged ? [PAGE, page * PAGE] : [])];
export const countSql = (f) => `SELECT COUNT(*) n FROM (${listSql(f, false)})`;

/** Counts at the top. Binds: ?1 Belgrade midnight ISO, ?2 7 days ago ISO, ?3 active since (ms), ?4 now, ?5 BAN_FOREVER. */
export const STATS_SQL = `SELECT COUNT(*) n, COALESCE(SUM(created_at>=?1),0) d, COALESCE(SUM(created_at>=?2),0) w, COALESCE(SUM(COALESCE(watch_at,0)>?3),0) a,
 COALESCE(SUM(${UNTIL}>?4 AND ${UNTIL}<?5),0) m, COALESCE(SUM(${UNTIL}>=?5),0) b FROM users`;
export const statsBinds = (now) => [new Date(dayStart(now)).toISOString(), new Date(now - NEW_MS).toISOString(), now - ACTIVE_MS, now, BAN_FOREVER];

/** What the page gets for one account: whitelisted fields only. */
export const pubUser = (r) => ({
  id: r.id, name: r.name || "", color: r.color ?? 0, avatar: r.avatar || null, at: r.created_at || null, watch: +r.watch_s || 0,
  until: r.lk ? +r.until : 0, adm: r.adm ? 1 : 0, nw: r.nw ? 1 : 0,
});

/** Admini → Dodaj admina: accounts whose folded chat name (or e-mail) contains the query; names that start with it first. Super admin only. */
export function findUsers(rows, q, max = 8) {
  const fq = sfold(q).slice(0, 60);
  if (!fq) return [];
  // without @ only the part before it counts, or "ma" would find every gmail.com
  const mail = (r) => { const m = String(r.email || "").toLowerCase(); return fq.includes("@") ? m : m.split("@")[0]; };
  const rank = (r) => { const n = sfold(r.name); return n === fq ? 0 : n.startsWith(fq) ? 1 : n.includes(fq) ? 2 : mail(r).includes(fq) ? 3 : 9; };
  return rows.map((r) => [rank(r), r]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
}

/** The list: no search → paged in SQL; a search → the folded name must contain the folded query, then paged here. */
export async function listUsers(all, { f = "", q = "", page = 0, now = Date.now(), superEmail }) {
  f = FILTERS.includes(f) ? f : "";
  page = Math.max(0, Math.floor(+page || 0));
  const fq = sfold(q).slice(0, 40);
  if (!fq) {
    const rows = await all(listSql(f, true), listBinds(now, superEmail, true, page));
    const n = (await all(countSql(f), listBinds(now, superEmail, false)))[0].n;
    return { total: n, page, more: (page + 1) * PAGE < n, users: rows.map(pubUser) };
  }
  const hit = (await all(listSql(f, false), listBinds(now, superEmail, false))).filter((r) => sfold(r.name).includes(fq));
  return { total: hit.length, page, more: (page + 1) * PAGE < hit.length, users: hit.slice(page * PAGE, (page + 1) * PAGE).map(pubUser) };
}
