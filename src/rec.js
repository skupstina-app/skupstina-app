// Committee recorder: while a committee stream is on air, one StreamRec Durable Object per stream saves its video pieces (HLS segments)
// into its own SQLite storage and serves them back as one growing playlist, so a viewer can rewind to the start of the sitting.
// Viewers still watch the live feed at the broadcaster; only a rewind loads our copy (light on us, nothing extra per live viewer).
// The copy is dropped when the sitting's upload shows up in the archive (odbori.js, recKeep) or 24 h after the stream ended, whichever is first.
import { json } from "./util.mjs";
import { cacheUrl, knownKey } from "./limits.mjs";
import { pickVariant, parseMedia, newSegs, buildPlaylist } from "./rec-parse.mjs";

const UA = "Mozilla/5.0 (compatible; skupstina-app; independent non-commercial)";
const JET = "https://rrr.sz.xlcdn.com/?account=frametv&type=live&service=wowza&protocol=https&output=playlist.m3u8&format=jsonp&callback=cb&file=";
const CHUNK = 1_000_000, MAX_BYTES = 6e9, KEEP_MS = 24 * 3600e3, DEAD_MS = 10 * 60e3, PER_TICK = 8;
/** a stream key as odbori.js makes it: `<body>-<date>[-<ord>]` or `k<channel>-<date>` */
export const recKeyOk = (k) => /^(\d{1,3}|k[A-Z0-9]{1,4})-\d{4}-\d{2}-\d{2}(-\d{1,2})?$/.test(String(k || ""));

export class StreamRec {
  constructor(state) {
    this.st = state; this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS seg(seq INTEGER PRIMARY KEY, dur REAL NOT NULL, disc INTEGER NOT NULL DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS chunk(seq INTEGER NOT NULL, i INTEGER NOT NULL, d BLOB NOT NULL, PRIMARY KEY(seq, i))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)");
    const r = this.sql.exec("SELECT v FROM meta WHERE k='m'").toArray()[0];
    this.m = r ? JSON.parse(r.v) : null;
  }
  save() { this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('m',?)", JSON.stringify(this.m)); }

  async fetch(req) {
    const u = new URL(req.url), p = u.pathname, m = this.m;
    if (p === "/start" && req.method === "POST") {
      const { file } = await req.json();
      if (!/^ns[A-Za-z0-9]{2,16}$/.test(file || "")) return json({ error: "file" }, 400);
      if (!this.m) this.m = { file, at: Date.now(), run: 1, last: -1, seq: 0, dur: 0, bytes: 0, seen: [], fail: 0, failAt: 0 };
      else if (this.m.file !== file) return json({ ok: false, why: "file" });
      else if (this.m.ended && (this.m.full || Date.now() - this.m.ended > 2 * 3600e3)) return json({ ok: false, why: "ended" });
      else { this.m.run = 1; delete this.m.ended; this.m.failAt = 0; } // the stream dropped for a moment and came back: carry on in the same recording
      this.save();
      const al = await this.st.storage.getAlarm();
      if (al == null || al > Date.now() + 60e3) await this.st.storage.setAlarm(Date.now() + 300);
      return json({ ok: true });
    }
    if (p === "/stop" && req.method === "POST") {
      if (m && !m.ended) { m.run = 0; m.ended = Date.now(); this.save(); await this.st.storage.setAlarm(m.ended + KEEP_MS); }
      return json({ ok: true });
    }
    if (p === "/purge" && req.method === "POST") { await this.st.storage.deleteAlarm(); await this.st.storage.deleteAll(); this.m = null; return json({ ok: true }); }
    if (!m || !m.seq) return new Response("none", { status: 404, headers: { "cache-control": "public, max-age=5" } });
    if (p === "/info") return json({ ok: true, dur: Math.round(m.dur * 10) / 10, n: m.seq, ended: !!m.ended, from: m.at, full: !!m.full }, 200, { "cache-control": "public, max-age=4" });
    if (p === "/index.m3u8") {
      const rows = this.sql.exec("SELECT seq, dur, disc FROM seg WHERE seq>0 ORDER BY seq").toArray();
      return new Response(buildPlaylist(rows, { map: !!m.map, ended: !!m.ended }), { headers: { "content-type": "application/vnd.apple.mpegurl", "cache-control": "public, max-age=" + (m.ended ? 60 : 3) } });
    }
    const s = /^\/seg\/(\d+)\.(ts|m4s|mp4)$/.exec(p);
    if (s) {
      const parts = this.sql.exec("SELECT d FROM chunk WHERE seq=? ORDER BY i", +s[1]).toArray().map((r) => new Uint8Array(r.d));
      if (!parts.length) return new Response("gone", { status: 404 });
      const out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
      let o = 0; for (const a of parts) { out.set(a, o); o += a.length; }
      return new Response(out, { headers: { "content-type": m.map ? "video/mp4" : "video/mp2t", "cache-control": "public, max-age=86400, immutable" } });
    }
    return new Response("not found", { status: 404 });
  }

  async alarm() {
    const m = this.m;
    if (!m) return;
    if (!m.run) { // stopped: the 24 h are over
      if (m.ended && Date.now() >= m.ended + KEEP_MS) { await this.st.storage.deleteAll(); this.m = null; }
      return;
    }
    let wait = 3000;
    try { wait = await this.tick(); } catch (e) { m.fail = (m.fail || 0) + 1; if (!m.failAt) m.failAt = Date.now(); m.err = String(e.message || e).slice(0, 120); }
    // the broadcaster gone for 10 minutes: this recording is over (the cron normally says so first)
    if (m.failAt && Date.now() - m.failAt > DEAD_MS) { m.run = 0; m.ended = Date.now(); this.save(); await this.st.storage.setAlarm(m.ended + KEEP_MS); return; }
    this.save();
    if (m.run) await this.st.storage.setAlarm(Date.now() + wait);
  }

  /** the broadcaster's playlist address is per viewer and short-lived: ask for ours, then pick the rendition */
  async resolve(m) {
    const t = await (await fetch(JET + m.file, { headers: { "user-agent": UA } })).text();
    const x = /"data":"([^"]+)"/.exec(t);
    if (!x) throw new Error("no address");
    const url = x[1].replace(/\\\//g, "/");
    if (/VDO-X-404/.test(url)) throw new Error("offline");
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (!r.ok) throw new Error("playlist " + r.status);
    const body = await r.text();
    m.pl = /#EXT-X-STREAM-INF/.test(body) ? pickVariant(body, url) : url;
    if (!m.pl) throw new Error("no rendition");
    m.plAt = Date.now();
  }
  async grab(uri, base) {
    let r = await fetch(uri, { headers: { "user-agent": UA } });
    // some sessions carry the token only on the playlist's address
    if (r.status === 403) { const q = new URL(base).search; if (q && !new URL(uri).search) r = await fetch(uri + q, { headers: { "user-agent": UA } }); }
    if (!r.ok) throw new Error("segment " + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }
  store(seq, dur, disc, bytes) {
    this.sql.exec("INSERT OR REPLACE INTO seg(seq,dur,disc) VALUES(?,?,?)", seq, dur, disc ? 1 : 0);
    for (let i = 0, o = 0; o < bytes.length; i++, o += CHUNK) this.sql.exec("INSERT OR REPLACE INTO chunk(seq,i,d) VALUES(?,?,?)", seq, i, bytes.slice(o, o + CHUNK).buffer);
  }
  async tick() {
    const m = this.m;
    if (!m.pl || Date.now() - m.plAt > 4 * 60e3) await this.resolve(m);
    let r = await fetch(m.pl, { headers: { "user-agent": UA } });
    if (!r.ok) { await this.resolve(m); r = await fetch(m.pl, { headers: { "user-agent": UA } }); if (!r.ok) throw new Error("media playlist " + r.status); }
    const p = parseMedia(await r.text(), m.pl);
    if (p.enc) { m.run = 0; m.err = "encrypted"; return 0; }
    if (p.map && !m.map) { this.store(0, 0, 0, await this.grab(p.map, m.pl)); m.map = p.map; }
    let n = 0;
    for (const s of newSegs(p.segs, m.last)) {
      if (n >= PER_TICK || m.bytes > MAX_BYTES) { if (m.bytes > MAX_BYTES) { m.full = 1; m.run = 0; m.ended = Date.now(); await this.st.storage.setAlarm(m.ended + KEEP_MS); } break; }
      const key = s.uri.replace(/\?.*$/, "");
      if (m.seen.includes(key)) { m.last = Math.max(m.last, s.msn); continue; }
      const bytes = await this.grab(s.uri, m.pl);
      this.store(++m.seq, s.dur, s.disc, bytes);
      m.dur += s.dur; m.bytes += bytes.length; m.last = s.msn; n++;
      m.seen.push(key); if (m.seen.length > 60) m.seen.shift();
    }
    m.fail = 0; m.failAt = 0; m.err = "";
    return Math.min(4000, Math.max(1500, (p.td || 6) * 400));
  }
}

// ---- called from odbori.js (cron) ---------------------------------------------------------------------------------------------
const stub = (env, k) => env.REC.get(env.REC.idFromName(k));
const post = (env, k, what, body) => stub(env, k).fetch("https://rec/" + what, { method: "POST", body: body ? JSON.stringify(body) : undefined });
export const recStart = (env, k, file) => post(env, k, "start", { file });
export const recStop = (env, k) => post(env, k, "stop");
export const recPurge = (env, k) => post(env, k, "purge");
export const recInfo = async (env, k) => { const r = await stub(env, k).fetch("https://rec/info"); return r.ok ? r.json() : null; };

// ---- GET /api/rec/<key>/info | index.m3u8 | seg/<n>.ts ------------------------------------------------------------------------
export async function recRoute(req, env, ctx, p) {
  const m = /^\/api\/rec\/([^/]+)\/(info|index\.m3u8|seg\/\d+\.(?:ts|m4s|mp4))$/.exec(p);
  if (!m || !recKeyOk(m[1]) || !env.REC) return new Response("not found", { status: 404 });
  if (!await knownKey(env, m[1])) return new Response("none", { status: 404 });
  const cache = caches.default, key = new Request(cacheUrl(req.url), req); // a "?x=…" doesn't make a second copy
  // everything is answered from the edge when it can be: pieces never change, the playlist and the length live a few seconds; a thousand
  // viewers rewinding wake the object only about once per few seconds, not once each
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await stub(env, m[1]).fetch("https://rec/" + m[2]);
  if (r.ok || r.status === 404) { const c = new Response(r.body, r); ctx.waitUntil(cache.put(key, c.clone())); return c; }
  return r;
}
