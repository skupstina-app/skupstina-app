// Mandati: who is no longer an MP, although parlament.gov.rs still lists him (its list can lag by weeks). No AI, no news.
// Source: the Administrative committee (body 161), whose calls and reports odbori.js already keeps in D1 (odb_event, odb_sess).
// "Mandat narodnog poslanika prestaje danom podnošenja ostavke" (Zakon o izboru narodnih poslanika, čl. 132. st. 5), so whoever
// it names there is out, from the date of the resignation when the agenda gives it, else from the sitting's day.
// D1 mp_out(mp, at, src): src "odbor" = read here, "rucno" = put in by hand (docs/poslanici.md). importList (worker.js) leaves these
// people out too. A mandate confirmed after `at` (mps.mandate_date) counts again: an MP who comes back is not blocked.
import { fold } from "./odbori-parse.mjs";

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

const TABLE = "CREATE TABLE IF NOT EXISTS mp_out(mp INTEGER PRIMARY KEY, at TEXT NOT NULL, src TEXT NOT NULL)";
/** For importList: the ids that stay out even if the Assembly's list still has them. */
export async function outIds(env) {
  await env.DB.prepare(TABLE).run();
  const [o, m] = await Promise.all([env.DB.prepare("SELECT mp, at FROM mp_out").all(), env.DB.prepare("SELECT id, mandate_date FROM mps").all()]);
  return outNow(o.results, m.results);
}

/** Every 10-minute cron, after odboriCron: reads the committee's sittings, takes out whoever left. → a line for the log or "" */
export async function mandatiSync(env) {
  await env.DB.prepare(TABLE).run();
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
    st.push(env.DB.prepare("UPDATE mps SET active=0, seat=NULL, seat_lock=0 WHERE id=?").bind(x.id));
  }
  // wording it can't read (another reason than a resignation, a misspelt name): a message in Admin meni → Poruke, once per sitting
  for (const [day, miss] of warn) st.push(env.DB.prepare("INSERT INTO messages(at,kind,msg) VALUES(?,'ispravka',?)").bind(new Date().toISOString(),
    `Automatska poruka: Administrativni odbor je ${day} razmatrao prestanak mandata, a app nije prepoznao ${miss.length ? "ime: " + miss.join(", ") : "kome"}. Proveri i skini poslanika ručno (docs/poslanici.md).`));
  if (warn.length) st.push(env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('mandati_warn',?)").bind(JSON.stringify([...warned])));
  if (st.length) await env.DB.batch(st);
  return [left.length ? "mandate over: " + left.map((x) => x.name).join(", ") : "", warn.length ? "unread: " + warn.map((x) => x[0]).join(", ") : ""].filter(Boolean).join(" | ");
}
