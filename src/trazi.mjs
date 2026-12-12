// Pretraga: everything said at the plenary sittings. One row per speech in D1 ar_sp, made from ar_dan (doc.speeches and
// tekst, one line per speech in the same order; arhiva.js). `o` is the speech as said, `f` the same words folded
// (Cyrillic → Latin, no diacritics, lower case, letters and digits only), so word i of `o` is word i of `f`.
// GET /api/trazi?q= → the speeches that say it, newest day first, with the moment (day second) and a few words around it.
// Praćene reči: a device that follows a word has the push topic "w:<word>"; when a new day's transcript comes in, each
// device whose words were said that day gets one notification listing them (no live ones: transcripts come after).
import { sendPush } from "./push.mjs";

const C2L = {};
"абвгдђежзијклљмнњопрстћуфхцчџш".split("").forEach((c, i) => {
  C2L[c] = ["a", "b", "v", "g", "d", "đ", "e", "ž", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p", "r", "s", "t", "ć", "u", "f", "h", "c", "č", "dž", "š"][i];
});
/** One word folded like the page's sfold, then only letters and digits ("PDV-a," → "pdva"). */
export const foldWord = (w) => [...String(w || "").toLowerCase()].map((c) => C2L[c] ?? c).join("")
  .replace(/đ/g, "d").replace(/dj/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** Query → stems: words of 4+ letters lose their last letter, so a case ending can follow ("Novi Sad" → nov, sad finds
 *  "Novog Sada", "Novom Sadu"). One-letter words stay and must match exactly ("zakon o radu"). */
export const stems = (q) => String(q || "").split(/\s+/).map(foldWord).filter(Boolean).slice(0, 6).map((w) => (w.length >= 4 ? w.slice(0, -1) : w));
/** The stems worth a LIKE filter in SQL (two letters or more). */
const likes = (st) => st.filter((x) => x.length >= 2);

/** A folded word matches a stem when it starts with it and has at most 3 more letters (Serbian endings: -a, -om, -ima);
 *  a one-letter stem only matches itself. */
const fits = (w, s) => (s.length === 1 ? w === s : w.startsWith(s) && w.length - s.length <= 3);

/** Where in a speech the query is said: word indexes of the first word of each match (the stems one after another). */
export function matchAt(fw, st) {
  const out = [];
  if (!st.length) return out;
  for (let i = 0; i + st.length <= fw.length; i++) {
    let ok = true;
    for (let k = 0; k < st.length && ok; k++) ok = fits(fw[i + k], st[k]);
    if (ok) { out.push(i); i += st.length - 1; }
  }
  return out;
}

/** The rows of one day: [i, at, dur, mp, name, chair, clock, o, f]. Speeches and tekst lines are in the same order. */
export function speechRows(doc, tekst) {
  const S = (doc && doc.speeches) || [], L = String(tekst || "").split("\n");
  return S.map((s, i) => {
    const o = (L[i] || "").replace(/\s+/g, " ").trim();
    return [i, s[0], s[1], s[2] ?? null, s[3] || "", s[6] ? 1 : 0, s[4] || "", o, o.split(" ").map(foldWord).join(" ")];
  }).filter((r) => r[7]);
}

/** "10:05" + seconds → "10:07" */
const addClock = (ck, sec) => { const m = /^(\d{1,2}):(\d{2})$/.exec(ck || ""); if (!m) return ""; const x = +m[1] * 60 + +m[2] + Math.floor(sec / 60); return Math.floor(x / 60) % 24 + ":" + String(x % 60).padStart(2, "0"); };

/** One hit: the moment (start of the speech + its share of the words before), the clock then, and ~30 words around it. */
export function hitOf(row, st) {
  const [i, at, dur, mp, nm, ch, ck, o, f] = row;
  const fw = f.split(" "), ow = o.split(" "), m = matchAt(fw, st);
  if (!m.length) return null;
  const j = m[0], a = Math.max(0, j - 12), b = Math.min(ow.length, j + st.length + 18);
  const t = Math.round((at + (dur || 0) * j / Math.max(1, ow.length)) * 10) / 10;
  return {
    i, mp, nm, ch, c: m.length, at: t, k: addClock(ck, t - at),
    s: [(a > 0 ? "… " : "") + ow.slice(a, j).join(" "), ow.slice(j, j + st.length).join(" "), ow.slice(j + st.length, b).join(" ") + (b < ow.length ? " …" : "")],
  };
}

let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ar_sp(date TEXT NOT NULL, i INTEGER NOT NULL, at REAL, dur REAL, mp INTEGER, nm TEXT, ch INTEGER, ck TEXT, o TEXT, f TEXT, PRIMARY KEY(date, i))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS import_state(k TEXT PRIMARY KEY, v TEXT)"),
  ]);
  ready = true;
}
const getS = async (env, k) => { const r = await env.DB.prepare("SELECT v FROM import_state WHERE k=?").bind(k).first(); try { return r ? JSON.parse(r.v) : null; } catch { return null; } };
const setS = (env, k, v) => env.DB.prepare("INSERT INTO import_state(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, JSON.stringify(v)).run();
const bgDay = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Belgrade" });

/** Cron: days imported or changed since the last run → their rows in ar_sp (4 days a run). A day that is new and recent
 *  (from 3 days ago on) is queued for the word notifications. Returns a log line or "". */
export async function spSync(env) {
  await ensure(env);
  const have = (await getS(env, "sp_sync")) || {};
  const days = (await env.DB.prepare("SELECT date, updated_at u FROM ar_dan").all()).results;
  const todo = days.filter((d) => have[d.date] !== d.u).slice(0, 4);
  if (!todo.length) return "";
  const fresh = [];
  for (const d of todo) {
    const r = await env.DB.prepare("SELECT doc, tekst FROM ar_dan WHERE date=?").bind(d.date).first();
    if (!r) continue;
    let doc; try { doc = JSON.parse(r.doc); } catch { continue; }
    const rows = speechRows(doc, r.tekst);
    const st = [env.DB.prepare("DELETE FROM ar_sp WHERE date=?").bind(d.date)];
    for (const x of rows) st.push(env.DB.prepare("INSERT INTO ar_sp(date,i,at,dur,mp,nm,ch,ck,o,f) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(d.date, ...x));
    for (let k = 0; k < st.length; k += 80) await env.DB.batch(st.slice(k, k + 80));
    if (!(d.date in have) && d.date >= bgDay(Date.now() - 3 * 864e5)) fresh.push(d.date);
    have[d.date] = d.u;
  }
  await setS(env, "sp_sync", have);
  if (fresh.length) await setS(env, "w_new", [...new Set([...((await getS(env, "w_new")) || []), ...fresh])]);
  return "indexed " + todo.map((d) => d.date).join(", ");
}

/** GET /api/trazi?q= → {q, n (all mentions), k (speeches), hits: [{d, i, at, k (clock), mp, nm, ch, c, s: [before, said, after]}]} */
export async function traziRoute(env, u) {
  const q = String(u.searchParams.get("q") || "").slice(0, 80), st = stems(q), lk = likes(st);
  if (!lk.length || st.join("").length < 3) return Response.json({ q, n: 0, k: 0, hits: [] });
  await ensure(env);
  const like = lk.map(() => "f LIKE ?").join(" AND ");
  const rows = (await env.DB.prepare(`SELECT date,i,at,dur,mp,nm,ch,ck,o,f FROM ar_sp WHERE ${like} ORDER BY date DESC, i LIMIT 3000`).bind(...lk.map((s) => "%" + s + "%")).all()).results;
  let n = 0, k = 0;
  const hits = [];
  for (const r of rows) {
    const h = hitOf([r.i, r.at, r.dur, r.mp, r.nm, r.ch, r.ck, r.o, r.f], st);
    if (!h) continue;
    n += h.c; k++;
    if (hits.length < 150) hits.push({ d: r.date, ...h });
  }
  return Response.json({ q, n, k, hits });
}

const MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];
const WD = ["nedelja", "ponedeljak", "utorak", "sreda", "četvrtak", "petak", "subota"];

/** One device's notification for a day: its followed words that were said, most mentioned first, or null. */
export function wordMsg(topics, counts, date) {
  const ws = (topics || []).filter((t) => typeof t === "string" && t.startsWith("w:")).map((t) => t.slice(2)).filter((w) => counts[w] > 0).sort((a, b) => counts[b] - counts[a]);
  if (!ws.length) return null;
  const dt = new Date(date + "T12:00:00Z");
  const list = ws.slice(0, 4).map((w) => `„${w}“ ${counts[w]}×`).join(" · ") + (ws.length > 4 ? ` · +${ws.length - 4}` : "");
  return { t: ws.length === 1 ? `„${ws[0]}“ u Skupštini` : "Praćene reči u Skupštini", b: `${list} · ${WD[dt.getUTCDay()]} ${dt.getUTCDate()}. ${MON[dt.getUTCMonth()]}`, tag: "w:" + date, url: "/#trazi/" + encodeURIComponent(ws[0]) };
}

/** Cron: a new day in the archive (w_new) → every device that follows words said that day gets ONE notification listing
 *  them (push_sent ev "w:<date>", once per device; 40 a run). A day leaves the queue when every device is done, or after 3 days. */
export async function wordPush(env) {
  if (!env.VAPID_JWK) return "";
  await ensure(env);
  let q = ((await getS(env, "w_new")) || []).filter((d) => d >= bgDay(Date.now() - 3 * 864e5));
  if (!q.length) { await setS(env, "w_new", []); return ""; }
  const d = q[0], ev = "w:" + d;
  const subs = (await env.DB.prepare("SELECT s.* FROM push_subs s WHERE s.topics IS NOT NULL AND EXISTS (SELECT 1 FROM json_each(s.topics) j WHERE j.value LIKE 'w:%') AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.ev=? AND p.endpoint=s.endpoint) LIMIT 40").bind(ev).all()).results;
  const counts = {};
  const count = async (w) => {
    if (w in counts) return;
    const st = stems(w), lk = likes(st);
    if (!lk.length) { counts[w] = 0; return; }
    const rows = (await env.DB.prepare(`SELECT f FROM ar_sp WHERE date=? AND ${lk.map(() => "f LIKE ?").join(" AND ")}`).bind(d, ...lk.map((x) => "%" + x + "%")).all()).results;
    counts[w] = rows.reduce((a, r) => a + matchAt(r.f.split(" "), st).length, 0);
  };
  let sent = 0;
  for (const s of subs) {
    let t = [];
    try { t = JSON.parse(s.topics) || []; } catch { }
    for (const x of t) if (typeof x === "string" && x.startsWith("w:")) await count(x.slice(2));
    const msg = wordMsg(t, counts, d);
    if (msg) { try { await sendPush(env, s, msg); sent++; } catch (e) { /* one bad device must not stop the rest */ } }
    await env.DB.prepare("INSERT OR IGNORE INTO push_sent(ev,endpoint,at) VALUES(?,?,?)").bind(ev, s.endpoint, Date.now()).run();
  }
  if (subs.length < 40) q = q.slice(1);
  await setS(env, "w_new", q);
  return sent ? "word push " + sent + " (" + d + ")" : "";
}
