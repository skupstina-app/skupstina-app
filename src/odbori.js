// Odbori: the Assembly's committees, read from its own pages and its broadcaster, all by cron, nobody's help needed.
// - Sastav: who sits on which committee and as what (predsednik, zamenik predsednika, član, zamenik člana), from each
//   committee's page; who chairs the parliamentary groups. Changes go to D1 mp_changes (kind 'role'), so a profile can show them.
// - Najave: the Assembly's calendar (today … +13 days): plenary and committee sittings and public hearings, with time, room
//   and the agenda from the call (.docx). Kept in odb_event; GET /api/najave.
// - Uživo: the broadcaster's channel list (videonet.co.rs/nsrsSvi.htm) says what each channel carries; the channel's own
//   playlist says whether it is live. Live = 2 good checks in a row, off = 3 misses in a row. GET /api/live/streams.
//   A stream that starts notifies the devices that follow that committee or that sitting (push topics).
// - Arhiva: sittings from the channel's YouTube uploads (yt_video, kanal.js) + the Assembly's report page (summary, chair,
//   who attended, the broadcaster's own recording) + the call (agenda). odb_sess; GET /api/odbori/arhiva, /api/odbori/sednica.
// Every reader keeps the last good copy: a page that parses to nothing (or too little) changes nothing and is logged.
import { sessId, sessFor, topicOf, hearingLines, parseHearingList, parseGuests, hearingWords, hearingOf, decidedBy, parseHearing } from "./odbori-parse.mjs";
import { docParas, isDoc } from "./doc-parse.mjs";
import { BODIES, CHANNELS, bodyOf, classify, fold, lat, longDate, namesToMps, parseActivityList, parseAgenda, parseBodies, parseCalendar,
  parseGroupRoles, parseMembers, parseSednica, parseZasedanja, plenaryPick, parseSessionPage, parseSvi, playlistLive, playlistSig, replacements } from "./odbori-parse.mjs";
import { classify as plClassify } from "./kanal.js";
import { docxParas } from "./beleske.js";
import { topicPush, streamMsg } from "./push.mjs";
import { SHOWN, ensureMandati } from "./mandati.mjs";
import { recStart, recStop, recPurge, recInfo } from "./rec.js";

const PG = "https://www.parlament.gov.rs", UA = "Mozilla/5.0 (compatible; skupstina-app; independent non-commercial)";
const SVI = "https://www.videonet.co.rs/nsrsSvi.htm", JET = "https://rrr.sz.xlcdn.com/?account=frametv&type=live&service=wowza&protocol=https&output=playlist.m3u8&format=jsonp&callback=cb&file=";
const SHORT = Object.fromEntries(BODIES.map((b) => [b.id, b.short]));
const GROUPS = [174, 175]; // the groups' pages (…/poslanicke-grupe.<id>.5006.html); the third one lists MPs without a group
const now = () => Date.now();
const iso = () => new Date().toISOString();
const bgDate = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Belgrade" });
const bgMin = (t = new Date()) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Belgrade", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(t); return +p.find((x) => x.type === "hour").value * 60 + +p.find((x) => x.type === "minute").value; };

async function get(url, opt = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "sr" }, ...opt });
  if (!r.ok) throw new Error(url.slice(0, 120) + " -> " + r.status);
  return r;
}
const st = async (env, k) => (await env.DB.prepare("SELECT v FROM import_state WHERE k=?").bind(k).first())?.v ?? null;
const setSt = (env, k, v) => env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES(?,?)").bind(k, typeof v === "string" ? v : JSON.stringify(v)).run();
const log = (env, msg) => env.DB.prepare("INSERT INTO import_log(at,job,msg) VALUES(?,?,?)").bind(iso(), "odbori", String(msg).slice(0, 2000)).run();
const safeUri = (u) => { try { u = decodeURI(u); } catch (e) { /* as it is */ } return encodeURI(u.replace(/[\x00-\x1f]/g, "")); }; // a tab in a report's title is a 400 there
const due = async (env, k, ms) => now() - (+(await st(env, k)) || 0) > ms;

let ready = false;
export async function ensure(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS odb_body(id INTEGER PRIMARY KEY, name TEXT NOT NULL, updated_at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS odb_member(body INTEGER NOT NULL, mp INTEGER NOT NULL, role TEXT NOT NULL, since TEXT, PRIMARY KEY(body, mp))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS grp_role(mp INTEGER PRIMARY KEY, grp INTEGER, role TEXT, since TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS odb_event(id TEXT PRIMARY KEY, date TEXT NOT NULL, time TEXT, kind TEXT, body INTEGER, title TEXT, room TEXT, doc TEXT, ord INTEGER, agenda TEXT, seen INTEGER, gone INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS odb_event_date ON odb_event(date)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS odb_sess(id TEXT PRIMARY KEY, body INTEGER NOT NULL, ord INTEGER, date TEXT NOT NULL, kind TEXT, time TEXT, page INTEGER, intro TEXT, text TEXT, chair TEXT, present TEXT, video TEXT, poster TEXT, yt TEXT, dur_s INTEGER, agenda TEXT, live_ms INTEGER, updated_at INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS odb_sess_date ON odb_sess(date)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS mp_changes(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, mp_id INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT)"),
  ]);
  try { await env.DB.prepare("ALTER TABLE mp_changes ADD COLUMN detail TEXT").run(); } catch (e) { /* there */ }
  try { await env.DB.prepare("ALTER TABLE odb_event ADD COLUMN info TEXT").run(); } catch (e) { /* there */ }
  ready = true;
}

// ---------------------------------------------------------------- sastav
/** The committee list, then each committee's page, a few per run (queue in import_state 'odb_q'); every 6 h. */
export async function sastavCron(env) {
  let q = JSON.parse((await st(env, "odb_q")) || "[]");
  if (!q.length) {
    if (!(await due(env, "odb_sastav_at", 6 * 36e5))) return "";
    const bodies = parseBodies(await (await get(PG + "/narodna-skupstina-/sastav/radna-tela/odbori.895.html")).text());
    if (bodies.length < 15) { await log(env, "committee list parsed only " + bodies.length); await setSt(env, "odb_sastav_at", String(now())); return ""; }
    await env.DB.batch(bodies.map((b) => env.DB.prepare("INSERT INTO odb_body(id,name,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated_at=excluded.updated_at").bind(b.id, b.name, now())));
    q = bodies.map((b) => b.id).concat(GROUPS.map((g) => -g));
    await setSt(env, "odb_sastav_at", String(now()));
  }
  const take = q.splice(0, 6), out = [];
  const known = new Set((await env.DB.prepare("SELECT id FROM mps").all()).results.map((r) => r.id));
  for (const id of take) {
    try { out.push(id > 0 ? await body(env, id, known) : await group(env, -id)); } catch (e) { out.push(id + " failed " + e.message); }
  }
  await setSt(env, "odb_q", q);
  return out.filter(Boolean).join("; ");
}
const ROLE_NAME = { p: "predsednik", zp: "zamenik predsednika", c: "član", zc: "zamenik člana" };
async function body(env, id, known) {
  const m = parseMembers(await (await get(`${PG}/narodna-skupstina-/sastav/radna-tela/odbori.${id}.895.html`)).text()).filter((x) => known.has(x.mp));
  if (m.length < 3) return id + ": parsed " + m.length + ", kept";
  const was = new Map((await env.DB.prepare("SELECT mp, role FROM odb_member WHERE body=?").bind(id).all()).results.map((r) => [r.mp, r.role]));
  const name = (await env.DB.prepare("SELECT name FROM odb_body WHERE id=?").bind(id).first())?.name || "Odbor " + id, t = iso(), s = [];
  const first = !was.size; // the first read is the starting point, not a change
  for (const x of m) {
    if (was.get(x.mp) === x.role) continue;
    s.push(env.DB.prepare("INSERT INTO odb_member(body,mp,role,since) VALUES(?,?,?,?) ON CONFLICT(body,mp) DO UPDATE SET role=excluded.role, since=excluded.since").bind(id, x.mp, x.role, t));
    if (!first) s.push(env.DB.prepare("INSERT INTO mp_changes(at,mp_id,kind,name,detail) VALUES(?,?,'role',?,?)").bind(t, x.mp, name, ROLE_NAME[x.role]));
  }
  const now_ = new Set(m.map((x) => x.mp));
  for (const [mp] of was) if (!now_.has(mp)) {
    s.push(env.DB.prepare("DELETE FROM odb_member WHERE body=? AND mp=?").bind(id, mp));
    s.push(env.DB.prepare("INSERT INTO mp_changes(at,mp_id,kind,name,detail) VALUES(?,?,'role',?,?)").bind(t, mp, name, "više nije u odboru"));
  }
  if (s.length) await env.DB.batch(s);
  return s.length ? id + ": " + s.length + " changes" : "";
}
async function group(env, gid) {
  const r = parseGroupRoles(await (await get(`${PG}/narodna-skupstina-/sastav/poslanicke-grupe/poslanicke-grupe.${gid}.5006.html`)).text());
  if (!r.length) return "";
  await env.DB.batch([env.DB.prepare("DELETE FROM grp_role WHERE grp=?").bind(gid),
    ...r.map((x) => env.DB.prepare("INSERT OR REPLACE INTO grp_role(mp,grp,role,since) VALUES(?,?,?,?)").bind(x.mp, gid, x.role, iso()))]);
  return "";
}

// ---------------------------------------------------------------- najave (calendar)
/** Today and tomorrow every run, plus 3 more days of the next two weeks in turn; a new or changed call (.docx) is read for the agenda. */
export async function najaveCron(env) {
  if (!(await due(env, "odb_cal_at", 25 * 60e3))) return "";
  await setSt(env, "odb_cal_at", String(now()));
  const k = (+(await st(env, "odb_cal_k")) || 0) % 12;
  await setSt(env, "odb_cal_k", String(k + 3));
  const days = [0, 1, 2 + k, 3 + k, 4 + k].map((d) => bgDate(now() + d * 864e5));
  let n = 0;
  for (const date of days) {
    let ev;
    try { ev = parseCalendar(await (await get(`${PG}/php/calendar/calendar_small_ajax.php?display=list&calDate=${date}&version=2`)).text(), date); } catch (e) { await log(env, "calendar " + date + ": " + e.message); continue; }
    const ids = ev.map(evId), s = [];
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      s.push(env.DB.prepare("INSERT INTO odb_event(id,date,time,kind,body,title,room,doc,seen,gone) VALUES(?,?,?,?,?,?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET time=excluded.time, title=excluded.title, room=excluded.room, doc=excluded.doc, seen=excluded.seen, gone=0, agenda=CASE WHEN odb_event.doc IS excluded.doc THEN odb_event.agenda ELSE NULL END")
        .bind(ids[i], e.date, e.time, e.kind, e.body, lat(e.title), e.room, e.doc, now()));
    }
    // a sitting taken off the calendar (moved, called off) is hidden, not deleted
    s.push(env.DB.prepare(`UPDATE odb_event SET gone=1 WHERE date=? AND id NOT IN (${ids.map(() => "?").join(",") || "''"})`).bind(date, ...ids));
    await env.DB.batch(s);
    n += ev.length;
  }
  // agenda: up to 3 calls per run
  const { results } = await env.DB.prepare("SELECT id, doc, kind, title FROM odb_event WHERE agenda IS NULL AND (doc LIKE '%.docx' OR doc LIKE '%.doc') AND gone=0 AND date>=? ORDER BY date LIMIT 3").bind(bgDate(now() - 864e5)).all();
  for (const r of results) {
    try {
      const buf = await (await get(PG + safeUri(r.doc))).arrayBuffer();
      const paras = isDoc(new Uint8Array(buf)) ? docParas(buf) : await docxParas(buf);
      if (r.kind === "javno") { // a hearing has one item, its topic; the paper says who organises it and who is invited
        const h = parseHearing(paras);
        await env.DB.prepare("UPDATE odb_event SET agenda=?, info=?, body=COALESCE(body,?) WHERE id=?").bind(JSON.stringify([topicOf(r.title)].filter(Boolean)), JSON.stringify(h.info), h.body, r.id).run();
        continue;
      }
      const a = parseAgenda(paras);
      await env.DB.prepare("UPDATE odb_event SET agenda=?, ord=COALESCE(?,ord), time=COALESCE(time,?) WHERE id=?").bind(JSON.stringify(a.items), a.ord, a.time, r.id).run();
    } catch (e) { await env.DB.prepare("UPDATE odb_event SET agenda='[]' WHERE id=?").bind(r.id).run(); await log(env, "agenda " + r.doc + ": " + e.message); }
  }
  await organizers(env);
  return n ? "calendar " + n + " sittings" : "";
}
// ---- public hearings: the calendar and the channel say only the topic, never the committee ----
// The organiser is written once, in odb_event.body, by the first of: the decision (.doc/.docx, above), an earlier sitting's report that
// decided on this hearing (here), the hearing's own report (report()). Until then it stays unknown and the page shows the topic alone.
// The streams, the archive and the recording all take it from there.
const HEARINGS = { "2026-12-28-x-1500-javnoslusanjeprimena": 177 }; // confirmed by hand, before the .doc was readable
async function organizers(env) {
  const { results } = await env.DB.prepare("SELECT id, date, title FROM odb_event WHERE kind='javno' AND body IS NULL AND gone=0 AND date>=? LIMIT 10").bind(bgDate(now() - 7 * 864e5)).all();
  for (const e of results) {
    const tp = topicOf(e.title);
    let b = HEARINGS[e.id] || null;
    if (!b && tp) {
      const from = new Date(Date.parse(e.date) - 30 * 864e5).toISOString().slice(0, 10);
      const rows = (await env.DB.prepare("SELECT body, COALESCE(intro,'')||' '||COALESCE(text,'') text FROM odb_sess WHERE date>=? AND date<=? AND page IS NOT NULL AND (kind IS NULL OR kind<>'javno')").bind(from, e.date).all()).results;
      b = decidedBy(rows, tp);
    }
    if (b) await env.DB.prepare("UPDATE odb_event SET body=? WHERE id=? AND body IS NULL").bind(b, e.id).run();
  }
}
/** the announced hearing a stream, an upload or a report is about (from..to = days) */
async function hearing(env, from, to, topic) {
  const { results } = await env.DB.prepare("SELECT id, date, body, title FROM odb_event WHERE kind='javno' AND gone=0 AND date>=? AND date<=?").bind(from, to).all();
  return hearingOf(results, topic);
}
const evId = (e) => e.date + "-" + (e.body ?? "x") + "-" + (e.time || "").replace(":", "") + (e.body == null ? "-" + fold(e.title).replace(/[^a-z]/g, "").slice(0, 20) : "");

/** GET /api/najave: what is coming, plenary and committees, the next 14 days, at most 30 */
export async function najaveRoute(env) {
  await ensure(env);
  const today = bgDate(), m = bgMin();
  const { results } = await env.DB.prepare("SELECT id,date,time,kind,body,title,room,ord,agenda FROM odb_event WHERE gone=0 AND date>=? AND date<=? ORDER BY date, time LIMIT 40")
    .bind(today, bgDate(now() + 14 * 864e5)).all();
  const items = results.filter((e) => e.date > today || !e.time || +e.time.slice(0, 2) * 60 + +e.time.slice(3) > m - 240).slice(0, 30)
    .map((e) => ({ id: e.id, d: e.date, t: e.time, k: e.kind, b: e.body, s: e.body ? SHORT[e.body] || null : null, n: e.title, tp: e.kind === "javno" ? topicOf(e.title) : null, r: e.room, o: e.ord, a: e.agenda ? JSON.parse(e.agenda) : null }));
  return json({ items }, 120);
}

// ---------------------------------------------------------------- uživo (streams)
async function jetLive(file) {
  const t = await (await get(JET + file)).text();
  const m = /"data":"([^"]+)"/.exec(t);
  if (!m) return false;
  const url = m[1].replace(/\\\//g, "/");
  if (/VDO-X-404/.test(url)) return false;
  const r = await fetch(url, { headers: { "user-agent": UA } });
  if (!r.ok) return false;
  let body = await r.text();
  if (/#EXT-X-STREAM-INF/.test(body)) {
    const ch = body.split("\n").find((l) => l.trim() && !l.startsWith("#"));
    if (!ch) return false;
    const c = await fetch(new URL(ch.trim(), url), { headers: { "user-agent": UA } });
    if (!c.ok) return false;
    body = await c.text();
  }
  return playlistLive(body) ? playlistSig(body) : false; // false = not live, else what the playlist is at now
}
const ON = 2, OFF = 3, SEND_FOR = 30 * 60e3;
const STALE = 5, ERRS = 5; // checks (a minute apart) with an unchanged playlist / with no answer before a stream counts as ended
/** Every minute from 7:00 to 22:00 Belgrade time: channels with a label, and every channel every 5 minutes.
    Outside those hours only the streams still marked live are checked, so one that runs late gets switched off when it ends. */
export async function streamsCron(env) {
  const m = bgMin();
  const night = m < 420 || m >= 1320;
  await ensure(env);
  const S = JSON.parse((await st(env, "odb_streams")) || "{}");
  if (night && !Object.values(S).some((s) => s.live)) return "";
  let labels = {};
  if (!night) try { labels = parseSvi(await (await get(SVI + "?t=" + now())).text()); } catch (e) { await log(env, "svi " + e.message); }
  const sweep = !night && m % 5 === 0, out = [];
  const R = JSON.parse((await st(env, "odb_rec")) || "[]"); let recDirty = false;
  for (const ch of Object.keys(CHANNELS)) {
    if (ch === "Z") continue; // the plenary comes from YouTube (the reader)
    const s = S[ch] || { live: false, hits: 0, miss: 0 };
    if (night && !s.live) continue;
    if (labels[ch] !== undefined) s.label = labels[ch];
    if (!s.label && !s.live && !sweep) { S[ch] = s; continue; }
    let ok = false;
    try {
      const sig = await jetLive(CHANNELS[ch]);
      s.err = 0;
      ok = !!sig;
      if (sig) { s.same = sig === s.sig ? (s.same || 0) + 1 : 0; s.sig = sig; if (s.same >= (s.live ? STALE : 1)) ok = false; } // frozen playlist = the broadcast has ended (and a frozen one never starts a "live")
      else { s.sig = null; s.same = 0; }
    } catch (e) {
      // the broadcaster not answering is no proof of anything, but not for ever: a few checks in a row and it counts as ended
      s.err = (s.err || 0) + 1;
      ok = s.live && s.err < ERRS;
    }
    if (ok) { s.hits++; s.miss = 0; } else { s.miss++; s.hits = 0; }
    if (!s.live && s.hits >= ON) {
      let c = classify(s.label || "") || {};
      // the operator may not have renamed the channel yet: a label from another day means the calendar knows better
      if (c.date !== bgDate()) c = (await calendarNow(env, S)) || { kind: "sednica", body: null };
      Object.assign(s, { live: true, since: now(), body: c.body ?? null, kind: c.kind || "sednica", ord: c.ord ?? null, title: c.date === bgDate() && classify(s.label || "")?.date === bgDate() ? lat(s.label || "") : (c.body ? "Sednica " + (SHORT[c.body] ? "odbora: " + SHORT[c.body] : "odbora") : lat(s.label || "Prenos")), date: bgDate() });
      s.key = (s.body || "k" + ch) + "-" + s.date + (s.ord ? "-" + s.ord : "");
      s.ev = await eventFor(env, s);
      out.push(ch + " live: " + s.title);
      if (s.body) await liveSess(env, s);
    } else if (s.live && s.miss >= OFF) { s.live = false; s.ended = now(); out.push(ch + " off"); const r = R.find((x) => x.k === s.key); if (r) { r.live = false; r.ended = s.ended; recDirty = true; } try { await recStop(env, s.key); } catch (e) { out.push("rec stop " + e.message); }
      // the length of our copy stands in for the sitting's until an upload brings its own (an upload overwrites it)
      if (r && r.sess) try { const i = await recInfo(env, s.key); if (i && i.dur > 0) await env.DB.prepare("UPDATE odb_sess SET dur_s=? WHERE id=? AND (yt IS NULL OR yt='[]')").bind(Math.round(i.dur), r.sess).run(); } catch (e) { out.push("rec info " + e.message); } }
    // a hearing whose organiser was not known yet: asked again every minute, also after it ended while its recording is kept.
    // The key stays as it is (it is the chat room and the recording); the recording is tied to the archive card here.
    const orphan = s.kind === "javno" && s.key && R.find((x) => x.k === s.key && !x.sess);
    if (s.kind === "javno" && s.key && ((s.live && (!s.body || !s.ev)) || orphan)) {
      s.ev = await eventFor(env, s);
      if (s.body) {
        const id = await liveSess(env, s);
        if (orphan) {
          orphan.sess = id; recDirty = true;
          if (!s.live) try { const i = await recInfo(env, s.key); if (i && i.dur > 0) await env.DB.prepare("UPDATE odb_sess SET dur_s=? WHERE id=? AND (yt IS NULL OR yt='[]')").bind(Math.round(i.dur), id).run(); } catch (e) { out.push("rec info " + e.message); }
        }
        out.push(ch + " organiser " + s.body);
      }
    }
    if (s.live && s.key) { if (!R.some((x) => x.k === s.key)) { R.push({ k: s.key, sess: s.body ? sessId(s.body, s.date, s.ord, s.kind) : null, file: CHANNELS[ch], live: true }); recDirty = true; } try { await recStart(env, s.key, CHANNELS[ch]); } catch (e) { out.push("rec " + e.message); } } // every minute: also restarts the saving after a deploy or a hiccup
    S[ch] = s;
  }
  await setSt(env, "odb_streams", S);
  if (await recKeep(env, R)) recDirty = true;
  if (recDirty) await setSt(env, "odb_rec", R);
  // notifications: for 30 minutes after a stream starts, a batch per minute to the devices that follow it
  for (const s of Object.values(S)) if (s.live && now() - s.since < SEND_FOR) {
    const topics = ["o:*", ...(s.body ? ["o:" + s.body] : []), ...(s.ev ? ["e:" + s.ev] : [])];
    const tp = s.kind === "javno" && topicOf(s.title);
    const msg = tp ? { ...streamMsg(null, ""), b: "Javno slušanje uživo: " + (tp.length > 110 ? tp.slice(0, 109).trim() + "…" : tp) } : streamMsg(s.body ? SHORT[s.body] : null, s.title);
    try { const n = await topicPush(env, "st:" + s.key, topics, { ...msg, tag: "st-" + s.key, url: "/#uzivo/" + s.key }); if (n) out.push("push " + n); } catch (e) { out.push("push failed " + e.message); }
  }
  return out.join(", ");
}
/** the archive card of a sitting that is (was) on air */
async function liveSess(env, s) {
  const id = sessId(s.body, s.date, s.ord, s.kind);
  await env.DB.prepare("INSERT INTO odb_sess(id,body,ord,date,kind,live_ms,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET live_ms=COALESCE(odb_sess.live_ms,excluded.live_ms)")
    .bind(id, s.body, s.ord, s.date, s.kind, s.since, now()).run();
  return id;
}
/** The saved copy of a sitting goes when its upload is in the archive (YouTube upload or the broadcaster's own recording), or 26 h after the
    stream ended (the object also drops itself at 24 h). Returns true when the list changed. */
async function recKeep(env, R) {
  let ch = false;
  for (const r of [...R]) {
    if (r.live) continue;
    let gone = now() - (r.ended || 0) > 26 * 3600e3;
    if (!gone && r.sess && now() - (r.ended || 0) > 10 * 60e3) {
      const a = await env.DB.prepare("SELECT yt, video FROM odb_sess WHERE id=?").bind(r.sess).first();
      gone = !!(a && ((a.yt && a.yt !== "[]") || a.video));
    }
    if (gone) { try { await recPurge(env, r.k); } catch (e) { continue; } R.splice(R.indexOf(r), 1); ch = true; }
  }
  return ch;
}
/** today's committee sitting that should be on now (started within the last 3 h or starts within 30 min), not on air yet */
async function calendarNow(env, S) {
  const busy = new Set(Object.values(S).filter((x) => x.live && x.body).map((x) => x.body)), m = bgMin();
  const { results } = await env.DB.prepare("SELECT body, time, ord, title, kind FROM odb_event WHERE date=? AND gone=0 AND body>0 AND time IS NOT NULL").bind(bgDate()).all();
  const c = results.filter((e) => !busy.has(e.body)).map((e) => ({ ...e, d: m - (+e.time.slice(0, 2) * 60 + +e.time.slice(3)) })).filter((e) => e.d > -30 && e.d < 180).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
  return c ? { kind: c.kind || "sednica", body: c.body, ord: c.ord, date: bgDate() } : null;
}
async function eventFor(env, s) {
  if (s.kind === "javno") { const find = () => hearing(env, s.date, s.date, topicOf(s.title)); let h = await find(); if (h && !h.body && !s.body) { await organizers(env); h = await find(); } if (h && h.body && !s.body) s.body = h.body; return h ? h.id : null; }
  if (!s.body) return null;
  const r = await env.DB.prepare("SELECT id FROM odb_event WHERE date=? AND body=? AND gone=0 ORDER BY time LIMIT 1").bind(s.date, s.body).first();
  return r ? r.id : null;
}
/** GET /api/live/streams: the committee streams on air now ({k, ch, f, b, s, n, kind, since}) */
export async function streamsRoute(env) {
  const S = JSON.parse((await st(env, "odb_streams")) || "{}");
  const streams = Object.entries(S).filter(([, s]) => s.live).map(([ch, s]) => ({ k: s.key, ch, f: CHANNELS[ch], b: s.body || null, s: s.body ? SHORT[s.body] || null : null, n: s.title, tp: s.kind === "javno" ? topicOf(s.title) : null, kind: s.kind, since: s.since, ev: s.ev || null }))
    .sort((a, b) => a.since - b.since);
  return json({ streams, at: now() }, 10);
}

// ---- the plenary's agenda (the clipboard tab, k=sk) ----
// Before the sitting: the calendar's call (.doc/.docx, najaveCron) or the news that it was called; once it has begun, its own page has the
// agenda the Assembly adopted. import_state pl_sed = the newest few, one per page: [{id, title, date, time, items, adopted, at}].
const plKey = (title) => { const c = plClassify(title); return c && c.kind === "sednica" ? c.key.split("|").slice(0, 3).join("|") : null; }; // without the convocation: not every source says it
export async function plenaryCron(env) {
  const m = bgMin();
  if (m < 420 || m > 1320 || !(await due(env, "pl_sed_at", 25 * 60e3))) return "";
  await setSt(env, "pl_sed_at", String(now()));
  const old = JSON.parse((await st(env, "pl_sed")) || "[]"), have = new Map(old.map((x) => [x.id, x])), links = new Map();
  for (const p of ["/aktivnosti/narodna-skupština/zasedanja.948.html", "/aktivnosti/narodna-skupština.942.html"]) {
    try { parseZasedanja(await (await get(PG + safeUri(p))).text(), plKey).slice(0, 4).forEach((l) => links.has(l.id) || links.set(l.id, l)); } catch (e) { await log(env, "zasedanja: " + e.message); }
  }
  let n = 0;
  for (const l of links.values()) {
    const h = have.get(l.id);
    // a sitting's page is written day by day; two weeks after it began, or two hours after a good read, it is left alone
    if (h && ((h.date && Date.parse(h.date) < now() - 14 * 864e5) || (h.adopted && h.items.length && now() - h.at < 2 * 36e5))) continue;
    if (n++ >= 3) break;
    try { const x = parseSednica(await (await get(PG + safeUri(l.path))).text()); if (x && (x.items.length || !h)) have.set(l.id, { id: l.id, ...x, at: now() }); } catch (e) { await log(env, "sitting page " + l.id + ": " + e.message); }
  }
  if (!n) return "";
  await setSt(env, "pl_sed", [...have.values()].sort((a, b) => b.id - a.id).slice(0, 8));
  return "plenary pages " + n;
}
async function plenaryInfo(env) {
  const today = bgDate(), from = new Date(Date.parse(today) - 45 * 864e5).toISOString().slice(0, 10);
  const events = (await env.DB.prepare("SELECT date,time,title,room,agenda FROM odb_event WHERE kind='skupstina' AND gone=0 AND date>=? AND date<=?").bind(from, bgDate(now() + 21 * 864e5)).all()).results
    .map((e) => ({ ...e, agenda: e.agenda ? JSON.parse(e.agenda) : [] }));
  try { // a sitting the calendar lacks (a later day, a changed time) but the channel has on air or scheduled
    const { results } = await env.DB.prepare("SELECT title, live, sched_start, actual_start FROM yt_video WHERE kind='sednica' AND gone=0 AND live IN ('live','upcoming')").all();
    for (const v of results) {
      const at = Date.parse(v.actual_start || v.sched_start || ""), date = v.live === "live" ? today : at ? bgDate(at) : null;
      if (!date || date < today || events.some((e) => e.date === date)) continue;
      const tm = at ? new Date(at).toLocaleTimeString("en-GB", { timeZone: "Europe/Belgrade", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : null;
      events.push({ date, time: v.live === "live" ? null : tm, title: lat(v.title).replace(/\s+\d{1,2}\.\s?\d{1,2}\.\s?\d{4}\..*$/, ""), room: null, agenda: [] });
    }
  } catch (e) { /* yt_video may not exist yet */ }
  const x = plenaryPick({ today, min: bgMin(), events, pages: JSON.parse((await st(env, "pl_sed")) || "[]"), key: plKey });
  return json({ k: "sk", kind: "skupstina", b: null, n: null, d: null, t: null, r: null, a: [], next: false, ...x, o: null, tp: null, l: [] }, 60);
}

/** GET /api/live/info?k=<stream key> (sk = the plenary: today's sitting, else the next announced one, next: true): what was announced about the sitting on air: {n title, kind, b, d, t, r room, o ordinal, a agenda, tp topic, l lines} */
export async function liveInfoRoute(env, k) {
  await ensure(env);
  if (k === "sk") return plenaryInfo(env);
  const s = Object.values(JSON.parse((await st(env, "odb_streams")) || "{}")).find((x) => x.live && x.key === String(k || ""));
  if (!s) return json({ err: "none" }, 0, 404);
  const e = s.ev ? await env.DB.prepare("SELECT date, time, title, room, ord, agenda, info FROM odb_event WHERE id=?").bind(s.ev).first() : null;
  const js = s.kind === "javno", tp = js ? topicOf(s.title) || (e && topicOf(e.title)) : null;
  return json({ k: s.key, kind: s.kind, b: s.body || null, n: e ? e.title : null, d: s.date, t: e?.time || null, r: e?.room || null, o: s.ord || e?.ord || null,
    a: !js && e?.agenda ? JSON.parse(e.agenda) : [], tp, l: js && e?.info ? hearingLines(JSON.parse(e.info), tp) : [] }, 60);
}

// ---------------------------------------------------------------- arhiva
/** Every 30 min: the uploads (yt_video) and the report pages (newest list page; older pages once, as backfill). */
export async function arhivaCron(env) {
  if (!(await due(env, "odb_arh_at", 28 * 60e3))) return "";
  await setSt(env, "odb_arh_at", String(now()));
  const out = [];
  // 1. YouTube uploads → sessions (only what the title says; nothing fetched)
  const vids = (await env.DB.prepare("SELECT id,title,dur_s,published_at FROM yt_video WHERE gone=0 AND kind IS NULL AND published_at>=? ORDER BY published_at").bind("2026-11-17").all()).results;
  // a sitting may already be in under another id (the stream went live before its ordinal was known: `-0`; the report filled it in later):
  // join it the way report() does, or a second card appears for the same sitting
  const rows = (await env.DB.prepare("SELECT id, body, date, ord, kind, yt FROM odb_sess WHERE date>=?").bind("2026-11-17").all()).results;
  const by = new Map();
  for (const v of vids) {
    const c = classify(v.title);
    if (c && c.kind === "javno" && !c.body && c.date) c.body = (await hearing(env, c.date, c.date, topicOf(v.title)))?.body || null;
    if (!c || !c.body || !c.date || c.kind === "skupstina") continue;
    const id = sessFor(rows, c.body, c.date, c.ord, c.kind);
    if (!by.has(id)) by.set(id, { c, yt: [], dur: 0 });
    const x = by.get(id);
    x.yt.push([v.id, v.dur_s || 0]);
    x.dur += v.dur_s || 0;
  }
  const s = [];
  for (const [id, x] of by) s.push(env.DB.prepare("INSERT INTO odb_sess(id,body,ord,date,kind,yt,dur_s,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET yt=excluded.yt, dur_s=excluded.dur_s, kind=excluded.kind, ord=COALESCE(odb_sess.ord,excluded.ord)")
    .bind(id, x.c.body, x.c.ord, x.c.date, x.c.kind, JSON.stringify(x.yt), x.dur, now()));
  // an upload whose title was corrected (wrong date or ordinal) moves to its real sitting: the old card loses it, and goes if nothing else is left on it
  for (const r of rows) if (r.yt && r.yt !== "[]" && !by.has(r.id)) s.push(env.DB.prepare("UPDATE odb_sess SET yt=NULL, dur_s=NULL WHERE id=?").bind(r.id));
  s.push(env.DB.prepare("DELETE FROM odb_sess WHERE date>=? AND yt IS NULL AND page IS NULL AND video IS NULL AND live_ms IS NULL").bind("2026-11-17"));
  await env.DB.batch(s);
  // a hearing of the previous convocation got in on 28.12.2026 (its day was misread on the hearings page)
  await env.DB.prepare("DELETE FROM odb_sess WHERE date<? AND page IS NOT NULL").bind("2026-11-17").run();
  // 2. report pages: list page 0 every run, older pages one per run until the convocation's start
  const back = +(await st(env, "odb_arh_back")) || 1;
  const pages = [0].concat(back > 0 && back < 12 ? [back] : [], "js"); // js = the page with public hearings only
  const mps = (await env.DB.prepare("SELECT id, name_lat name FROM mps WHERE name_lat IS NOT NULL").all()).results;
  const old = new Set(JSON.parse((await st(env, "odb_js_old")) || "[]")), old0 = old.size; // hearings of earlier convocations: read once, never again
  let reached = false, read = 0;
  for (const off of pages) {
    let list = [];
    try { list = (off === "js" ? parseHearingList : parseActivityList)(await (await get(off === "js" ? `${PG}/aktivnosti/narodna-skupstina/radna-tela/javna-slusanja.3012.html` : `${PG}/aktivnosti/narodna-skup%C5%A1tina/radna-tela/odbori,-pododbori,-radne-grupe.954.html?offset=${off}`)).text()); } catch (e) { out.push("list " + off + " " + e.message); continue; }
    if (off === "js" && !list.length) out.push("hearings page: nothing found");
    if (off && off !== "js" && (!list.length || list.some((x) => x.date && x.date < "2026-11-17"))) reached = true;
    for (const it of list) {
      if ((off === "js" ? old.has(it.page) : !it.date || it.date < "2026-11-17") || read >= 4) continue;
      const c = classify(it.title);
      if (!c || (!c.body && c.kind !== "javno")) continue; // a hearing's title has no committee; its report links to it
      const have = await env.DB.prepare("SELECT page, date, updated_at, video FROM odb_sess WHERE page=?").bind(it.page).first();
      // a report is read when it appears, then every 3 h for 3 days (its recording and corrections come later)
      if (have) {
        const age = now() - Date.parse(it.date || have.date);
        if (age > 3 * 864e5 || (have.video && age > 864e5) || now() - (have.updated_at || 0) < 3 * 36e5) continue;
      }
      read++;
      try { if ((await report(env, it, c, mps)) === "old") old.add(it.page); } catch (e) { out.push("report " + it.page + " " + e.message); }
    }
  }
  if (old.size !== old0) await setSt(env, "odb_js_old", JSON.stringify([...old].slice(-200)));
  if (back > 0) await setSt(env, "odb_arh_back", String(reached ? 0 : back + 1));
  // 3. agendas of past calls onto their sessions
  await env.DB.prepare("UPDATE odb_sess SET agenda=(SELECT e.agenda FROM odb_event e WHERE e.date=odb_sess.date AND e.body=odb_sess.body AND (e.kind='javno')=(COALESCE(odb_sess.kind,'')='javno') AND e.agenda IS NOT NULL AND e.agenda<>'[]' AND (e.ord IS NULL OR odb_sess.ord IS NULL OR e.ord=odb_sess.ord) LIMIT 1), time=COALESCE(time,(SELECT e.time FROM odb_event e WHERE e.date=odb_sess.date AND e.body=odb_sess.body AND (e.kind='javno')=(COALESCE(odb_sess.kind,'')='javno') LIMIT 1)) WHERE agenda IS NULL").run();
  if (read) out.push("reports " + read);
  return out.join(", ");
}
async function report(env, it, c, mps) {
  const p = parseSessionPage(await (await get(PG + safeUri(it.href))).text());
  let b = p.body || c.body, date = p.date || it.date;
  if (!date) throw new Error("no date");
  if (date < "2026-11-17") return "old"; // the archive starts with this convocation
  if (c.kind === "javno") { // the report can come a few days later: the day is the announced hearing's
    const h = await hearing(env, new Date(Date.parse(date) - 5 * 864e5).toISOString().slice(0, 10), date, topicOf(it.title));
    if (h) { date = h.date; if (!b) b = h.body; else if (!h.body) await env.DB.prepare("UPDATE odb_event SET body=? WHERE id=?").bind(b, h.id).run(); }
    if (!b) return;
  }
  const present = namesToMps(p.present, mps), chair = namesToMps(p.chair ? [p.chair] : [], mps)[0] || null;
  // the same sitting may already be in from YouTube with or without its ordinal: join it
  const ex = await env.DB.prepare("SELECT id FROM odb_sess WHERE body=? AND date=? AND (ord=? OR ord IS NULL OR ? IS NULL) AND COALESCE(kind='javno',0)=? ORDER BY ord IS NULL LIMIT 1").bind(b, date, c.ord, c.ord, c.kind === "javno" ? 1 : 0).first();
  const id = ex ? ex.id : sessId(b, date, c.ord, c.kind);
  await env.DB.prepare("INSERT INTO odb_sess(id,body,ord,date,kind,page,intro,text,chair,present,video,poster,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET ord=COALESCE(odb_sess.ord,excluded.ord), page=excluded.page, intro=excluded.intro, text=excluded.text, chair=excluded.chair, present=excluded.present, video=COALESCE(excluded.video,odb_sess.video), poster=COALESCE(excluded.poster,odb_sess.poster), updated_at=excluded.updated_at")
    .bind(id, b, c.ord, date, c.kind, it.page, p.intro, p.text, JSON.stringify({ mp: chair, name: p.chair }), JSON.stringify({ mps: present, names: p.present, others: namesToMps(p.others, mps) }), p.video, p.poster, now()).run();
}

/** GET /api/odbori/arhiva: committee sittings, newest first */
export async function arhivaList(env) {
  await ensure(env);
  const [{ results }, rec] = await Promise.all([
    env.DB.prepare("SELECT id,body,ord,date,kind,time,intro,yt,dur_s,poster,video,present,agenda,live_ms,CASE WHEN kind='javno' THEN text END text FROM odb_sess WHERE (yt IS NOT NULL OR page IS NOT NULL OR video IS NOT NULL OR live_ms IS NOT NULL) ORDER BY date DESC, time DESC LIMIT 600").all(),
    recCopies(env)]);
  // a sitting that was only on air shows once its stream has ended and our copy is there (until the upload or the report brings its own)
  const items = results.filter((r) => r.yt || r.page || r.video || rec.has(r.id));
  return json({ items: items.map((r) => ({ id: r.id, b: r.body, s: SHORT[r.body] || null, o: r.ord, d: r.date, k: r.kind, t: r.time, i: r.intro, yt: r.yt ? JSON.parse(r.yt) : [], dur: r.dur_s || null, ph: r.poster, n: r.present ? JSON.parse(r.present).mps.length : null, a: r.agenda ? JSON.parse(r.agenda).length : 0,
    ...(r.kind === "javno" ? { gs: hearingWords(r.agenda ? JSON.parse(r.agenda) : [], [r.intro, r.text].filter(Boolean).join("\n")) } : {}),
    ...(r.video ? { v: 1 } : {}), ...(rec.has(r.id) ? { r: rec.get(r.id) } : {}) })) }, 60);
}
/** sitting id → key of our recording, for streams that have ended and whose copy is still kept */
async function recCopies(env) {
  const R = JSON.parse((await st(env, "odb_rec")) || "[]");
  return new Map(R.filter((x) => !x.live && x.sess).map((x) => [x.sess, x.k]));
}
/** GET /api/odbori/sednica?id= */
export async function sednica(env, id) {
  await ensure(env);
  const r = await env.DB.prepare("SELECT * FROM odb_sess WHERE id=?").bind(String(id || "")).first();
  if (!r) return json({ err: "none" }, 0, 404);
  const name = (await env.DB.prepare("SELECT name FROM odb_body WHERE id=?").bind(r.body).first())?.name || null;
  const rec = (await recCopies(env)).get(r.id) || null;
  let g = null; // a hearing: who spoke and who came, read out of the report each time (so a better parser fixes the old ones too)
  if (r.kind === "javno" && r.text) {
    g = parseGuests([r.intro, r.text].filter(Boolean).join("\n"));
    const mps = (await env.DB.prepare("SELECT id, name_lat name FROM mps WHERE name_lat IS NOT NULL").all()).results;
    for (const x of g.sp) x.mp = namesToMps([x.name], mps)[0] || null;
  }
  return json({ id: r.id, b: r.body, name, s: SHORT[r.body] || null, o: r.ord, d: r.date, k: r.kind, t: r.time, i: r.intro, text: r.text, chair: r.chair ? JSON.parse(r.chair) : null,
    present: r.present ? JSON.parse(r.present) : null, yt: r.yt ? JSON.parse(r.yt) : [], dur: r.dur_s, mp4: r.video, ph: r.poster, agenda: r.agenda ? JSON.parse(r.agenda) : [], live: r.live_ms, rec, ...(g ? { g } : {}) }, 60);
}

// ---------------------------------------------------------------- /api/odbori (bodies + members) and MP enrichment
/** GET /api/odbori: every committee with its members [mp, role], its last and next sitting; the group chairs. */
export async function odboriRoute(env) {
  await ensure(env);
  await ensureMandati(env);
  const [b, m, g, last, next] = await Promise.all([
    env.DB.prepare("SELECT id,name FROM odb_body").all(),
    env.DB.prepare("SELECT o.body, o.mp, o.role FROM odb_member o JOIN mps m ON m.id=o.mp AND " + SHOWN).all(),
    env.DB.prepare("SELECT mp, grp, role FROM grp_role").all(),
    env.DB.prepare("SELECT body, MAX(date) d, COUNT(*) n FROM odb_sess GROUP BY body").all(),
    env.DB.prepare("SELECT body, MIN(date||' '||COALESCE(time,'')) d FROM odb_event WHERE gone=0 AND date>=? AND body>0 GROUP BY body").bind(bgDate()).all(),
  ]);
  const ORD = { p: 0, zp: 1, c: 2, zc: 3 };
  const mem = new Map();
  for (const r of m.results) { if (!mem.has(r.body)) mem.set(r.body, []); mem.get(r.body).push([r.mp, r.role]); }
  const L = new Map(last.results.map((r) => [r.body, r])), N = new Map(next.results.map((r) => [r.body, r.d]));
  const bodies = b.results.map((x) => ({ id: x.id, name: x.name, s: SHORT[x.id] || x.name, m: (mem.get(x.id) || []).sort((p, q) => ORD[p[1]] - ORD[q[1]]), last: L.get(x.id)?.d || null, n: L.get(x.id)?.n || 0, next: N.get(x.id) || null }))
    .sort((p, q) => p.s.localeCompare(q.s, "sr"));
  return json({ bodies, grp: g.results.map((r) => [r.mp, r.grp, r.role]) }, 300);
}
/** For /api/mps: each MP's committees [[body, role]], group role, and whose seat he took; for the former ones, who took theirs. */
export async function mpExtras(env) {
  try {
    await ensure(env);
    const [m, g, ch, li] = await Promise.all([
      env.DB.prepare("SELECT body, mp, role FROM odb_member").all(),
      env.DB.prepare("SELECT mp, role FROM grp_role").all(),
      env.DB.prepare("SELECT at, mp_id mp, kind FROM mp_changes WHERE kind IN ('in','out')").all(),
      env.DB.prepare("SELECT id, electoral_list list FROM mps").all(),
    ]);
    const odb = new Map(), grp = new Map(g.results.map((r) => [r.mp, r.role])), at = new Map();
    for (const r of m.results) { if (!odb.has(r.mp)) odb.set(r.mp, []); odb.get(r.mp).push([r.body, r.role]); }
    for (const r of ch.results) at.set(r.mp + r.kind, r.at.slice(0, 10));
    const rep = replacements(ch.results, new Map(li.results.map((r) => [r.id, r])));
    const took = new Map([...rep].map(([a, b]) => [b, a]));
    return { odb, grp, rep, took, at };
  } catch (e) { return null; }
}

/** GET /api/promene: who left, who came (and in whose place), who got or lost a committee role; newest first, last 120 */
export async function promeneRoute(env) {
  await ensure(env);
  await ensureMandati(env);
  const { results } = await env.DB.prepare("SELECT c.at, c.mp_id mp, c.kind, c.name, c.detail, m.name_lat n, (SELECT src FROM mp_out o WHERE o.mp=c.mp_id) osrc FROM mp_changes c LEFT JOIN mps m ON m.id=c.mp_id ORDER BY substr(c.at,1,10) DESC, c.id DESC LIMIT 120").all();
  const x = await mpExtras(env);
  return json({ items: results.map((r) => ({ at: r.at.slice(0, 10), mp: r.mp, k: r.kind, n: r.n || r.name || null, ...(r.kind === "out" && r.osrc === "odbor" ? { res: 1 } : {}), b: r.kind === "role" ? r.name : null, d: r.detail || null, rep: r.kind === "in" && x ? x.rep.get(r.mp) || null : null })) }, 300);
}

const json = (o, max = 0, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": max ? "public, max-age=" + max : "no-store" } });

/** The 10-minute cron's share. */
export async function odboriCron(env) {
  await ensure(env);
  const out = [];
  for (const [n, f] of [["sastav", sastavCron], ["najave", najaveCron], ["plenarna", plenaryCron], ["arhiva", arhivaCron]]) {
    try { const r = await f(env); if (r) out.push(n + ": " + r); } catch (e) { out.push(n + " failed: " + e.message); }
  }
  if (out.length) await log(env, out.join(" | "));
  return out.join(" | ");
}
