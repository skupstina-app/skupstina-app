// Pure helpers of the committee recorder (src/rec.js): read the broadcaster's HLS playlists, write our own. Tested in test/rec.test.mjs.

/** a master playlist → the one rendition we keep: the best one up to 2.6 Mbit/s (a sitting is hours long), else the smallest */
export function pickVariant(text, base) {
  const L = text.split(/\r?\n/), v = [];
  for (let i = 0; i < L.length; i++) {
    if (!L[i].startsWith("#EXT-X-STREAM-INF")) continue;
    const bw = +(/BANDWIDTH=(\d+)/.exec(L[i]) || [])[1] || 0;
    const uri = L.slice(i + 1).find((l) => l.trim() && !l.startsWith("#"));
    if (uri) v.push({ bw, uri: new URL(uri.trim(), base).href });
  }
  if (!v.length) return null;
  v.sort((a, b) => a.bw - b.bw);
  return (v.filter((x) => x.bw <= 2.6e6).pop() || v[0]).uri;
}

/** a media playlist → {td, seq, map, enc, ended, segs: [{uri, dur, disc, msn}]} (msn = media sequence number) */
export function parseMedia(text, base) {
  let td = 0, seq = 0, map = null, enc = false, dur = 0, disc = false;
  const segs = [];
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("#EXTINF:")) { dur = parseFloat(l.slice(8)) || 0; continue; }
    if (l.startsWith("#EXT-X-TARGETDURATION:")) { td = +l.split(":")[1] || 0; continue; }
    if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) { seq = +l.split(":")[1] || 0; continue; }
    if (l.startsWith("#EXT-X-DISCONTINUITY") && !l.startsWith("#EXT-X-DISCONTINUITY-SEQUENCE")) { disc = true; continue; }
    if (l.startsWith("#EXT-X-MAP:")) { const m = /URI="([^"]+)"/.exec(l); if (m) map = new URL(m[1], base).href; continue; }
    if (l.startsWith("#EXT-X-KEY:")) { if (!/METHOD=NONE/.test(l)) enc = true; continue; }
    if (l[0] === "#") continue;
    if (dur > 0) segs.push({ uri: new URL(l, base).href, dur, disc, msn: seq + segs.length });
    dur = 0; disc = false;
  }
  return { td, seq, map, enc, segs, ended: /#EXT-X-ENDLIST/.test(text) };
}

/** which of a playlist's segments are new: those after the last one we stored. A playlist that restarted (its numbers fell far back)
    starts over from its first segment, marked as a discontinuity. */
export function newSegs(segs, last) {
  if (!segs.length) return [];
  if (segs[segs.length - 1].msn < last - 50) return segs.map((s, i) => (i ? s : { ...s, disc: true }));
  const out = segs.filter((s) => s.msn > last);
  if (out.length && last >= 0 && out[0].msn > last + 1) out[0] = { ...out[0], disc: true }; // we fell behind the playlist's window: a gap
  return out;
}

/** our own playlist over everything stored: rows [{seq, dur, disc}]; open (EVENT) while recording, closed (VOD) after. */
export function buildPlaylist(rows, { map = false, ended = false } = {}) {
  const ext = map ? "m4s" : "ts", td = Math.max(1, Math.ceil(rows.reduce((m, r) => Math.max(m, r.dur), 0)));
  const o = ["#EXTM3U", "#EXT-X-VERSION:" + (map ? 7 : 3), "#EXT-X-TARGETDURATION:" + td, "#EXT-X-MEDIA-SEQUENCE:0", "#EXT-X-PLAYLIST-TYPE:" + (ended ? "VOD" : "EVENT")];
  if (map) o.push('#EXT-X-MAP:URI="seg/0.mp4"');
  for (const r of rows) { if (r.disc) o.push("#EXT-X-DISCONTINUITY"); o.push("#EXTINF:" + r.dur.toFixed(3) + ",", "seg/" + r.seq + "." + ext); }
  if (ended) o.push("#EXT-X-ENDLIST");
  return o.join("\n") + "\n";
}
