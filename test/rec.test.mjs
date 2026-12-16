import test from "node:test";
import assert from "node:assert/strict";
import { pickVariant, parseMedia, newSegs, buildPlaylist } from "../src/rec-parse.mjs";
import { StreamRec, recKeyOk, recRoute } from "../src/rec.js";
import { nativeHls, seekPlan } from "../src/seekplan.mjs";
import { family, plogKey, plogBump, plogText } from "../src/plog.mjs";

const MASTER = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
chunklist_w1_b800000.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720
chunklist_w1_b2000000.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080
chunklist_w1_b5000000.m3u8
`;
const MEDIA = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:10
#EXT-X-MEDIA-SEQUENCE:100
#EXTINF:10.0,
media_w1_100.ts
#EXTINF:9.92,
media_w1_101.ts
#EXT-X-DISCONTINUITY
#EXTINF:10.0,
media_w1_102.ts
`;
const BASE = "https://n1.cdn.jetstre.am/session/abc/sz/frametv/wowza4/live/nsOdbor2/playlist.m3u8?token=x";

test("variant: the best one up to 2.6 Mbit/s", () => {
  assert.equal(pickVariant(MASTER, BASE), "https://n1.cdn.jetstre.am/session/abc/sz/frametv/wowza4/live/nsOdbor2/chunklist_w1_b2000000.m3u8");
  assert.equal(pickVariant("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=4000000\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=6000000\nb.m3u8", "https://x/y.m3u8"), "https://x/a.m3u8");
  assert.equal(pickVariant("#EXTM3U\n", BASE), null);
});

test("media playlist: segments, numbers, discontinuity", () => {
  const p = parseMedia(MEDIA, BASE);
  assert.equal(p.td, 10); assert.equal(p.enc, false); assert.equal(p.ended, false);
  assert.deepEqual(p.segs.map((s) => [s.msn, s.dur, s.disc]), [[100, 10, false], [101, 9.92, false], [102, 10, true]]);
  assert.ok(p.segs[0].uri.endsWith("/nsOdbor2/media_w1_100.ts"));
  assert.equal(parseMedia("#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI=\"k\"\n#EXTINF:5,\na.ts", BASE).enc, true);
  const m = parseMedia('#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:5,\na.m4s\n#EXT-X-ENDLIST', BASE);
  assert.ok(m.map.endsWith("/init.mp4")); assert.equal(m.ended, true);
});

test("new segments: after the last stored; a restart; a gap", () => {
  const segs = parseMedia(MEDIA, BASE).segs;
  assert.deepEqual(newSegs(segs, 99).map((s) => s.msn), [100, 101, 102]);
  assert.deepEqual(newSegs(segs, 101).map((s) => s.msn), [102]);
  assert.deepEqual(newSegs(segs, 102), []);
  const gap = newSegs(segs, 90); assert.equal(gap[0].disc, true); assert.equal(gap[0].msn, 100);
  const restart = newSegs(segs, 5000); assert.equal(restart.length, 3); assert.equal(restart[0].disc, true);
  assert.deepEqual(newSegs([], 3), []);
});

test("our playlist: open while recording, closed after", () => {
  const rows = [{ seq: 1, dur: 10, disc: 0 }, { seq: 2, dur: 9.92, disc: 1 }];
  const a = buildPlaylist(rows);
  assert.match(a, /PLAYLIST-TYPE:EVENT/); assert.doesNotMatch(a, /ENDLIST/);
  assert.match(a, /EXT-X-DISCONTINUITY\n#EXTINF:9.920,\nseg\/2.ts/);
  assert.match(a, /TARGETDURATION:10\n/);
  const b = buildPlaylist(rows, { ended: true, map: true });
  assert.match(b, /VOD/); assert.match(b, /ENDLIST/); assert.match(b, /EXT-X-MAP:URI="seg\/0.mp4"/); assert.match(b, /seg\/1.m4s/);
});

// ---- the page side: which player library, and what a seek does -------------------------------------------------------------------------
const UA = {
  claudeApp: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Claude/19.9903.1 Chrome/156.0.8078.129 Safari/537.36",
  chromeMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36",
  edgeWin: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36 Edg/156.0.0.0",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  safariIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  chromeIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36",
  firefoxMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
};

test("native HLS only on Apple WebKit: Chrome 156 says maybe but cannot seek our growing playlist (found live: seekable empty, currentTime ignored)", () => {
  assert.equal(nativeHls(UA.claudeApp, "maybe"), false);
  assert.equal(nativeHls(UA.chromeMac, "maybe"), false);
  assert.equal(nativeHls(UA.edgeWin, "maybe"), false);
  assert.equal(nativeHls(UA.chromeAndroid, "maybe"), false);
  assert.equal(nativeHls(UA.firefoxMac, ""), false);
  assert.equal(nativeHls(UA.safariMac, "maybe"), true);
  assert.equal(nativeHls(UA.safariIphone, "maybe"), true);
  assert.equal(nativeHls(UA.chromeIphone, "maybe"), true); // every iPhone browser is WebKit
  assert.equal(nativeHls(UA.safariMac, ""), false); // cannot play it at all
  assert.equal(nativeHls("", "maybe"), false);
});

test("rewind: far back leaves the live feed for the copy (the clock is read before this seek's own target is set)", () => {
  // live 2h14m into the sitting, the feed's window is about a minute (lo..hi), picture 41 s into it; the viewer drags to 1h15m
  const base = { mode: "live", edge: 8104, pos: 1250, lo: 1200, hi: 1262, t: 4504 };
  assert.deepEqual(seekPlan({ ...base, here: 8100 }), { to: "rec", at: 4504 });
  // the old order read the clock after setting the target: here === t, the step was 0 and the rewind stayed on the feed. This is the bug, kept as a check:
  assert.deepEqual(seekPlan({ ...base, here: 4504 }), { seek: 1250 });
  // Chrome's native HLS (no seekable at all): never "seek" into nothing
  assert.deepEqual(seekPlan({ ...base, here: 8100, lo: 0, hi: 0 }), { to: "rec", at: 4504 });
});

test("short step back stays on the feed while its window reaches; at or past live goes to live", () => {
  const base = { mode: "live", edge: 8104, here: 8100, pos: 1250, lo: 1200, hi: 1262 };
  assert.deepEqual(seekPlan({ ...base, t: 8085 }), { seek: 1235 }); // −15 s
  assert.deepEqual(seekPlan({ ...base, t: 8040 }), { to: "rec", at: 8040 }); // −60 s: beyond the window (1190 < lo+3)
  assert.deepEqual(seekPlan({ ...base, t: 8103 }), { jump: true });
  assert.deepEqual(seekPlan({ ...base, mode: "rec", t: 8103 }), { to: "live" });
  assert.deepEqual(seekPlan({ ...base, t: 99999 }), { jump: true });
});

test("inside the copy: clamp to what is loaded, or go to the asked second while it is still loading", () => {
  const base = { mode: "rec", edge: 8104, here: 3000, pos: 3000 };
  assert.deepEqual(seekPlan({ ...base, t: 1000, lo: 0, hi: 8000 }), { seek: 1000 });
  assert.deepEqual(seekPlan({ ...base, t: 8050, lo: 0, hi: 8000 }), { seek: 7999.5 });
  assert.deepEqual(seekPlan({ ...base, t: 1000, lo: 0, hi: 0 }), { seek: 1000 });
  assert.deepEqual(seekPlan({ ...base, t: -5, lo: 0, hi: 0 }), { seek: 0 });
});

test("the recording key as the page sends it", () => {
  assert.equal(recKeyOk("165-2026-12-16"), true);
  assert.equal(recKeyOk("k5-2026-12-16"), true);
  assert.equal(recKeyOk("12-2026-12-16-2"), true);
  assert.equal(recKeyOk("../x"), false);
  assert.equal(recKeyOk("165-2026-12-16/../../x"), false);
});

// ---- player trouble reports (src/plog.mjs) -------------------------------------------------------------------------------------------
test("plog: only known shapes are kept, with a coarse browser", () => {
  assert.equal(family(UA.claudeApp), "chrome-mac");
  assert.equal(family(UA.safariIphone), "safari-ios");
  assert.equal(family(UA.chromeIphone), "chrome-ios");
  assert.equal(family(UA.edgeWin), "edge-win");
  assert.equal(family(UA.chromeAndroid), "chrome-android");
  assert.equal(family(UA.firefoxMac), "firefox-mac");
  assert.equal(plogKey('{"c":"stall:frozen","s":"reload2","m":"rec"}', UA.safariMac), "stall:frozen/reload2/rec/safari-mac");
  assert.equal(plogKey('{"c":"net:levelLoadError","s":"retry1","m":"live"}', UA.chromeMac), "net:levelLoadError/retry1/live/chrome-mac");
  for (const bad of ["", "x", "{}", '{"c":"<b>","s":"soft","m":"live"}', '{"c":"a","s":"soft","m":"other"}', '{"c":"a","s":"Soft!","m":"live"}', '{"c":"' + "a".repeat(60) + '","s":"soft","m":"live"}', "[]", "null"])
    assert.equal(plogKey(bad, UA.chromeMac), null, bad);
});

test("plog: counts per day, yesterday kept, bounded", () => {
  let s = plogBump(null, "a/b/live/x", "2026-12-16");
  s = plogBump(s, "a/b/live/x", "2026-12-16"); s = plogBump(s, "c/d/rec/x", "2026-12-16");
  assert.deepEqual(s.n, { "a/b/live/x": 2, "c/d/rec/x": 1 });
  s = plogBump(s, "a/b/live/x", "2026-12-17");
  assert.deepEqual(s.n, { "a/b/live/x": 1 }); assert.deepEqual(s.p, { "a/b/live/x": 2, "c/d/rec/x": 1 });
  for (let i = 0; i < 300; i++) s = plogBump(s, "k" + i, "2026-12-17");
  assert.ok(Object.keys(s.n).length <= 200);
  assert.match(plogText(s), /player trouble 2026-12-17\n {2}\d+ {2}/);
  assert.match(plogText(null), /none yet/);
});

// ---- the recorder itself, against a fake broadcaster (what ran on skupstina.app: 2013 pieces, 2 h 14 min, played back by hls.js) ----------------
const sqlite = await import("node:sqlite").catch(() => null);
const fakeState = () => {
  const db = new sqlite.DatabaseSync(":memory:"); let alarm = null;
  return { storage: {
    sql: { exec(q, ...b) {
      const st = db.prepare(q), args = b.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x));
      if (/^\s*SELECT/i.test(q)) { const rows = st.all(...args).map((r) => ({ ...r })); return { toArray: () => rows }; }
      st.run(...args); return { toArray: () => [] };
    } },
    getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t; }, deleteAlarm: async () => { alarm = null; }, deleteAll: async () => {},
  } };
};
const seg = (n, size) => { const b = new Uint8Array(size).fill(n % 251); b[0] = 0x47; return b; };

test("recorder: start → pieces stored once → info, playlist, pieces served → stop closes the playlist", { skip: !sqlite }, async () => {
  const realFetch = globalThis.fetch;
  let media = "", sizes = {};
  globalThis.fetch = async (url) => {
    url = String(url);
    if (url.startsWith("https://rrr.sz.xlcdn.com/")) return new Response('cb({"data":"https:\\/\\/cdn.test\\/s\\/master.m3u8?t=1"})');
    if (url.startsWith("https://cdn.test/s/master.m3u8")) return new Response("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nchunk.m3u8?t=1\n");
    if (url.startsWith("https://cdn.test/s/chunk.m3u8")) return new Response(media);
    const m = /media_(\d+)\.ts/.exec(url);
    if (m) return new Response(seg(+m[1], sizes[m[1]] || 50_000));
    return new Response("no", { status: 404 });
  };
  const list = (a, b) => "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:" + a + "\n" + Array.from({ length: b - a + 1 }, (_, i) => "#EXTINF:4.0,\nmedia_" + (a + i) + ".ts").join("\n") + "\n";
  try {
    sizes[102] = 1_200_000; // more than one 1 MB row
    const rec = new StreamRec(fakeState());
    const call = (path, method = "GET", body) => rec.fetch(new Request("https://rec/" + path, { method, body: body && JSON.stringify(body) }));
    assert.equal((await call("info")).status, 404); // nothing yet
    assert.deepEqual(await (await call("start", "POST", { file: "nsOdbor1" })).json(), { ok: true });
    assert.equal((await call("start", "POST", { file: "nsOdbor9" })).status, 200); // another channel under the same key: refused, not mixed in
    media = list(100, 102); await rec.alarm();
    media = list(101, 104); await rec.alarm(); // 101, 102 are not stored again
    const info = await (await call("info")).json();
    assert.equal(info.ok, true); assert.equal(info.n, 5); assert.equal(info.dur, 20); assert.equal(info.ended, false);
    const pl = await (await call("index.m3u8")).text();
    assert.match(pl, /PLAYLIST-TYPE:EVENT/); assert.doesNotMatch(pl, /ENDLIST/); assert.equal((pl.match(/seg\/\d+\.ts/g) || []).length, 5);
    const big = new Uint8Array(await (await call("seg/3.ts")).arrayBuffer());
    assert.equal(big.length, 1_200_000); assert.deepEqual(big, seg(102, 1_200_000)); // two rows, joined back in order
    assert.equal((await call("seg/99.ts")).status, 404);
    await call("stop", "POST");
    const done = await (await call("index.m3u8")).text();
    assert.match(done, /PLAYLIST-TYPE:VOD/); assert.match(done, /ENDLIST/);
    assert.equal((await (await call("info")).json()).ended, true);
    // the stream comes back within 2 h: the same recording carries on
    assert.deepEqual(await (await call("start", "POST", { file: "nsOdbor1" })).json(), { ok: true });
    media = list(103, 106); await rec.alarm();
    assert.equal((await (await call("info")).json()).n, 7);
  } finally { globalThis.fetch = realFetch; }
});

test("recorder route: /api/rec/<key>/… reaches the object for that key; bad keys and paths are 404", { skip: !sqlite }, async () => {
  const realCaches = globalThis.caches, stored = new Map();
  globalThis.caches = { default: { match: async (r) => stored.get(r.url)?.clone(), put: async (r, res) => { stored.set(r.url, res); } } };
  try {
    const rec = new StreamRec(fakeState());
    rec.m = { file: "nsOdbor1", at: 1, run: 1, last: 5, seq: 3, dur: 12, bytes: 1, seen: [], fail: 0, failAt: 0 };
    const seen = [];
    const env = { REC: { idFromName: (k) => k, get: (id) => ({ fetch: (url, o) => { seen.push([id, String(url)]); return rec.fetch(new Request(url, o)); } }) } };
    const ctx = { waitUntil: () => {} };
    const go = (p) => recRoute(new Request("https://skupstina.app" + p), env, ctx, p);
    const r = await go("/api/rec/165-2026-12-16/info");
    assert.equal(r.status, 200); assert.equal((await r.json()).n, 3); assert.deepEqual(seen, [["165-2026-12-16", "https://rec/info"]]);
    assert.equal((await go("/api/rec/not-a-key/info")).status, 404);
    assert.equal((await go("/api/rec/165-2026-12-16/other")).status, 404);
    assert.equal(seen.length, 1);
  } finally { globalThis.caches = realCaches; }
});
