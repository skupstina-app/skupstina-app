import test from "node:test";
import assert from "node:assert/strict";
import { pickVariant, parseMedia, newSegs, buildPlaylist } from "../src/rec-parse.mjs";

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
