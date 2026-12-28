// Mandati: who is no longer an MP, although parlament.gov.rs still lists him (its list can lag by weeks). No AI, no news.
// Source: the Administrative committee (body 161), whose calls and reports odbori.js already keeps in D1 (odb_event, odb_sess).
// "Mandat narodnog poslanika prestaje danom podnošenja ostavke" (Zakon o izboru narodnih poslanika, čl. 132. st. 5), so whoever
// it names there is out, from the date of the resignation when the agenda gives it, else from the sitting's day.
// D1 mp_out(mp, at, src): src "odbor" = read here, "rucno" = put in by hand (docs/poslanici.md). importList (worker.js) leaves these
// people out too. His place then stays VACANT (mps.vacant = since when): the page keeps showing him there, crossed out, "dao ostavku",
// until the Assembly's list brings somebody new on the same electoral list (fillSeats), who gets the seat.
// A mandate confirmed after `at` (mps.mandate_date) counts again: an MP who comes back is not blocked.
import { fold, seatPairs } from "./odbori-parse.mjs";

export const ADMIN_BODY = 161;
const MON = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septemb", "oktob", "novemb", "decemb"];
const TITLES = /(?<![\p{L}])(?:prof|doc|dr|mr|sc|spec|dipl|ing|prim|akademik)(?:\.|(?=\s))\s*/giu;
const SAID = /ostavk\p{L}*[^.;\n]{0,80}narodn\p{L}* poslani|prestan\p{L}* mandata[^.;\n]{0,80}poslani/iu;
const HIT = /ostavk\p{L}*[^.;\n]{0,80}?poslani\p{L}*[^.;\n]{0,40}?podne(?:o|la|li|le)\s+([^.;\n(]+)(\([^)]*\))?/giu;

/** "17.11.2026." → "2026-11-17" */
export const mdIso = (s) => { const m = String(s || "").match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
const wordDate = (s) => {
  const m = fold(s).match(/(\d{1,2})\.\s*([a-z]+)\s+(\d{4})/), i = m ? MON.findIndex((x) => m[2].startsWith(x)) : -1;
  return i < 0 ? null : `${m[3]}-${String(i + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
};

/** One sitting's text (report + agenda) → {out: Map mp → date|null, miss: names no MP has, said: does it speak of a mandate's end}.
 *  Names must match exactly (diacritics and script aside): a wrong guess would take a sitting MP out of the hall. */
export function resignations(text, mps) {
  const t = String(text || "").replace(TITLES, ""), by = new Map();
  for (const m of mps) { const w = fold(m.name).split(" "); by.set(w.join(" "), m.id); by.set(w.slice(-1).concat(w.slice(0, -1)).join(" "), m.id); }
  const out = new Map(), miss = [];
  for (const h of t.matchAll(HIT)) {
    const d = h[2] ? wordDate(h[2]) : null;
    for (const raw of h[1].split(/,|\s+i\s+/)) {
      const n = raw.trim();
      if (!n) continue;
      const id = by.get(fold(n).replace(/\s+/g, " "));
      if (id != null) out.set(id, d || out.get(id) || null);
      else if (/^\p{Lu}\p{Ll}+[\s-]+\p{Lu}/u.test(n)) miss.push(n);
    }
  }
  return { out, miss, said: SAID.test(t) };
}

/** rows of mp_out + mps [{id, mandate_date}] → Set of ids whose mandate is over now */
export function outNow(rows, mps) {
  const md = new Map(mps.map((m) => [m.id, mdIso(m.mandate_date)]));
  return new Set(rows.filter((r) => r.at >= (md.get(r.mp) || "")).map((r) => r.mp));
}

/** SQL: who is shown on the page (m = mps): sitting MPs and the ones whose place is still vacant */
export const SHOWN = "(m.active=1 OR m.vacant IS NOT NULL)";
let ready = false;
export async function ensureMandati(env) {
  if (ready) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mp_out(mp INTEGER PRIMARY KEY, at TEXT NOT NULL, src TEXT NOT NULL)").run();
  try { await env.DB.prepare("ALTER TABLE mps ADD COLUMN vacant TEXT").run(); } catch (e) { /* there */ }
  ready = true;
}
/** For importList: the ids that stay out even if the Assembly's list still has them. */
export async function outIds(env) {
  await ensureMandati(env);
  const [o, m] = await Promise.all([env.DB.prepare("SELECT mp, at FROM mp_out").all(), env.DB.prepare("SELECT id, mandate_date FROM mps").all()]);
  return outNow(o.results, m.results);
}

/** Vacant places that somebody new has taken: he gets the saved seat, the one who left is a former MP from then on. Runs with the
 *  profile import, so a newcomer never stands next to the place he filled. → how many */
export async function fillSeats(env) {
  await ensureMandati(env);
  const v = (await env.DB.prepare("SELECT id, seat, seat_lock lk FROM mps WHERE vacant IS NOT NULL AND active=0").all()).results;
  if (!v.length) return 0;
  const [c, m] = await Promise.all([
    env.DB.prepare("SELECT at, mp_id mp, kind FROM mp_changes WHERE kind IN ('in','out')").all(),
    env.DB.prepare("SELECT id, electoral_list list, active, seat FROM mps").all(),
  ]);
  const by = new Map(m.results.map((x) => [x.id, x])), open = new Map(v.map((x) => [x.id, x])), st = [], done = new Set();
  const free = (id) => { done.add(id); st.push(env.DB.prepare("UPDATE mps SET vacant=NULL, seat=NULL, seat_lock=0 WHERE id=?").bind(id)); };
  for (const p of seatPairs(c.results, by)) {
    const o = open.get(p.out), n = by.get(p.in);
    if (!o || !n) continue;
    free(o.id);
    if (o.seat && n.active && !n.seat) st.push(env.DB.prepare("UPDATE mps SET seat=?, seat_lock=? WHERE id=?").bind(o.seat, o.lk || 0, n.id));
  }
  // whatever the pairs say, 250 sitting MPs leave no vacant place
  if (m.results.filter((x) => x.active).length >= 250) for (const id of open.keys()) if (!done.has(id)) free(id);
  if (st.length) await env.DB.batch(st);
  return done.size;
}

const EVERY = 2 * 864e5 - 5 * 60e3;
/** From the 10-minute cron, but it reads only once in two days (import_state mandati_at; delete that row to run it at once): the
 *  committee's sittings → whoever resigned leaves, his place becomes vacant. → a line for the log or "" */
export async function mandatiSync(env) {
  await ensureMandati(env);
  const last = +((await env.DB.prepare("SELECT v FROM import_state WHERE k='mandati_at'").first())?.v || 0);
  if (Date.now() - last < EVERY) return "";
  const [s, e, m, o, w] = await Promise.all([
    env.DB.prepare("SELECT date, intro, text, agenda FROM odb_sess WHERE body=?").bind(ADMIN_BODY).all(),
    env.DB.prepare("SELECT date, agenda FROM odb_event WHERE body=? AND gone=0").bind(ADMIN_BODY).all(),
    env.DB.prepare("SELECT id, name_lat name, mandate_date, active FROM mps WHERE name_lat IS NOT NULL").all(),
    env.DB.prepare("SELECT mp, at, src FROM mp_out").all(),
    env.DB.prepare("SELECT v FROM import_state WHERE k='mandati_warn'").first(),
  ]);
  const days = new Map(); // a sitting = its call + its report
  for (const r of [...e.results, ...s.results]) {
    const a = r.agenda ? JSON.parse(r.agenda).join("\n") : "";
    days.set(r.date, [days.get(r.date), r.intro, r.text, a].filter(Boolean).join("\n"));
  }
  const rows = new Map(o.results.map((r) => [r.mp, r])), st = [], warned = new Set(JSON.parse(w?.v || "[]")), warn = [];
  for (const [day, text] of [...days].sort()) {
    const r = resignations(text, m.results);
    for (const [mp, d] of r.out) {
      const at = d && d <= day ? d : day, was = rows.get(mp);
      if (was && was.at >= at) continue;
      rows.set(mp, { mp, at });
      st.push(env.DB.prepare("INSERT INTO mp_out(mp,at,src) VALUES(?,?,'odbor') ON CONFLICT(mp) DO UPDATE SET at=excluded.at, src=excluded.src").bind(mp, at));
    }
    if ((r.miss.length || (r.said && !r.out.size)) && !warned.has(day)) { warned.add(day); warn.push([day, r.miss]); }
  }
  const out = outNow([...rows.values()], m.results), left = m.results.filter((x) => x.active && out.has(x.id));
  for (const x of left) {
    st.push(env.DB.prepare("INSERT INTO mp_changes(at,mp_id,kind,name) VALUES(?,?,'out',?)").bind(rows.get(x.id).at + "T12:00:00.000Z", x.id, x.name));
    st.push(env.DB.prepare("UPDATE mps SET active=0, vacant=? WHERE id=?").bind(rows.get(x.id).at, x.id));
  }
  // wording it can't read (another reason than a resignation, a misspelt name): a message in Admin meni → Poruke, once per sitting
  for (const [day, miss] of warn) st.push(env.DB.prepare("INSERT INTO messages(at,kind,msg) VALUES(?,'ispravka',?)").bind(new Date().toISOString(),
    `Automatska poruka: Administrativni odbor je ${day} razmatrao prestanak mandata, a app nije prepoznao ${miss.length ? "ime: " + miss.join(", ") : "kome"}. Proveri i skini poslanika ručno (docs/poslanici.md).`));
  if (warn.length) st.push(env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('mandati_warn',?)").bind(JSON.stringify([...warned])));
  st.push(env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('mandati_at',?)").bind(String(Date.now())));
  await env.DB.batch(st);
  return [left.length ? "mandate over: " + left.map((x) => x.name).join(", ") : "", warn.length ? "unread: " + warn.map((x) => x[0]).join(", ") : ""].filter(Boolean).join(" | ");
}
