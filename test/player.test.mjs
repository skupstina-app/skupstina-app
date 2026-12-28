// The committee player's self-repair (src/page/js/75-hls.js), run for real in a vm with a fake <video>, a fake hls.js and a manual clock:
// frozen picture → soft recovery → re-attach with a fresh address; playlist errors; stale retries; giving up. No browser needed.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const strip = (s) => s.replace(/^\/\/.*\n/gm, "").replace(/^export /gm, "");
const SRC = (() => {
  let s = readFileSync(new URL("../src/page/js/75-hls.js", import.meta.url), "utf8");
  s = s.replace("/*@seekplan*/", () => strip(readFileSync(new URL("../src/seekplan.mjs", import.meta.url), "utf8")));
  return s.slice(0, s.indexOf("/* the broadcaster's archive recordings")) + "\n;globalThis.__hlsPlayer=hlsPlayer;";
})();
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36";

function world({ info = { ok: true, dur: 8000, ended: true } } = {}) {
  const clock = { now: 1_000_000 }, timers = new Map(); let tid = 0;
  const add = (fn, ms, every) => { const id = ++tid; timers.set(id, { fn, at: clock.now + ms, every }); return id; };
  const out = { hls: [], beacons: [], warns: [], videos: [] };
  class FakeHls {
    static isSupported() { return true; }
    static Events = { ERROR: "e", MANIFEST_PARSED: "m", FRAG_BUFFERED: "f" };
    static ErrorTypes = { NETWORK_ERROR: "net", MEDIA_ERROR: "media", OTHER_ERROR: "other" };
    constructor(cfg) { this.cfg = cfg; this.on_ = {}; this.calls = []; this.destroyed = false; out.hls.push(this); }
    on(n, f) { this.on_[n] = f; }
    emit(n, ...a) { this.on_[n] && this.on_[n](n, ...a); }
    loadSource(u) { this.src = u; } attachMedia(v) { this.v = v; }
    startLoad() { this.calls.push("startLoad"); } recoverMediaError() { this.calls.push("recoverMediaError"); } swapAudioCodec() { this.calls.push("swapAudioCodec"); }
    destroy() { this.destroyed = true; }
  }
  const mkVideo = () => {
    const L = {}, v = { paused: true, ended: false, readyState: 0, videoWidth: 0, currentTime: 0, error: null, duration: NaN, seeking: false, seekable: { length: 0 }, volume: 1,
      addEventListener(t, f) { (L[t] = L[t] || []).push(f); }, dispatch(t) { (L[t] || []).slice().forEach((f) => f()); },
      setAttribute() {}, removeAttribute() {}, load() {}, remove() {}, canPlayType: () => "maybe",
      play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; this.dispatch("pause"); } };
    out.videos.push(v); return v;
  };
  const doc = {
    hidden: false, head: { appendChild(s) {
      if (/xlcdn/.test(s.src)) { const cb = /callback=(\w+)/.exec(s.src)[1]; queueMicrotask(() => ctx[cb]({ data: "https://cdn.test/live/playlist.m3u8?token=" + out.hls.length })); }
      else if (/hls\.light/.test(s.src)) queueMicrotask(() => { ctx.Hls = FakeHls; s.onload(); });
    } },
    createElement: (t) => (t === "video" ? mkVideo() : { remove() {} }), getElementById: () => ({ appendChild() {} }),
    addEventListener() {}, removeEventListener() {},
  };
  const ctx = vm.createContext({
    document: doc, console: { warn: (...a) => out.warns.push(a.slice(1).join(" ")) },
    navigator: { userAgent: CHROME, sendBeacon: (u, b) => { out.beacons.push(u); return true; } }, Blob: class { constructor(p) { this.p = p; } },
    fetch: async () => ({ ok: true, status: 200, json: async () => info }),
    setTimeout: (f, ms) => add(f, ms, 0), setInterval: (f, ms) => add(f, ms, ms), clearTimeout: (id) => timers.delete(id), clearInterval: (id) => timers.delete(id),
    addEventListener() {}, removeEventListener() {}, encodeURIComponent, Math, JSON, Promise, Error, isFinite, Number, String, RegExp,
    Date: class extends Date { static now() { return clock.now; } },
  });
  ctx.window = ctx;
  vm.runInContext(SRC, ctx);
  const flush = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
  const advance = async (ms, each) => { // run due timers in order; `each(ms)` lets the test move the picture along
    const end = clock.now + ms;
    for (;;) {
      let nid = null, nt = Infinity;
      for (const [id, t] of timers) if (t.at < nt) { nt = t.at; nid = id; }
      if (nid === null || nt > end) break;
      each && each(nt - clock.now); clock.now = nt;
      const t = timers.get(nid); if (t.every) t.at += t.every; else timers.delete(nid);
      t.fn(); await flush();
    }
    each && each(end - clock.now); clock.now = end; await flush();
  };
  return { ctx, out, clock, advance, flush, FakeHls };
}
const play = (v, t = 100) => { v.paused = false; v.readyState = 4; v.videoWidth = 1920; v.currentTime = t; v.dispatch("playing"); };
const moving = (v) => (ms) => { if (!v.paused && v.playbackRate !== 0) v.currentTime += ms / 1000; };
const notes = (w) => w.out.warns.map((x) => x.replace(/ (live|rec)$/, ""));

test("a healthy picture is left alone", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); play(w.out.videos[0]);
  await w.advance(60000, moving(w.out.videos[0]));
  assert.deepEqual(w.out.warns, []); assert.equal(w.out.hls.length, 1); p.destroy();
});

test("frozen picture: soft recovery at 10 s, then the source is attached again with a fresh address", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); const v = w.out.videos[0]; play(v);
  await w.advance(10000, moving(v));
  assert.equal(w.out.hls.length, 1);
  await w.advance(14000); // the clock stands still: not paused, readyState 4
  assert.deepEqual(notes(w).slice(0, 1), ["stall:frozen soft"]);
  assert.deepEqual(w.out.hls[0].calls, ["recoverMediaError"]);
  await w.advance(12000);
  assert.ok(notes(w).includes("stall:frozen reload1"), notes(w).join(" | "));
  assert.equal(w.out.hls[0].destroyed, true); assert.equal(w.out.hls.length, 2);
  assert.match(w.out.hls[1].src, /token=1/); // asked the broadcaster again: a new address
  play(v, 100); await w.advance(30000, moving(v)); // the new source plays: nothing more happens
  assert.equal(w.out.warns.length, 2); assert.equal(w.out.beacons.length, 2); assert.equal(w.out.beacons[0], "/api/plog");
  p.destroy();
});

test("a playlist that fails (address ran out) is re-attached at once: startLoad() cannot reload it", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); play(w.out.videos[0]);
  w.out.hls[0].emit("e", { fatal: true, type: "net", details: "manifestLoadError" });
  await w.flush();
  assert.deepEqual(w.out.hls[0].calls, []);
  assert.equal(w.out.hls.length, 2); assert.equal(w.out.hls[0].destroyed, true);
  assert.deepEqual(notes(w), ["net:manifestLoadError reload1"]);
  p.destroy();
});

test("a piece that fails loads again (4 times, later each time), then the source is attached again", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); play(w.out.videos[0]); const h = w.out.hls[0], err = () => h.emit("e", { fatal: true, type: "net", details: "fragLoadError" });
  err(); err(); err(); err(); await w.advance(30000, moving(w.out.videos[0])); // four tries, each answered by startLoad()
  assert.equal(h.calls.filter((c) => c === "startLoad").length, 4); assert.equal(w.out.hls.length, 1);
  err(); await w.flush();
  assert.equal(w.out.hls.length, 2); assert.ok(notes(w).includes("net:fragLoadError reload1"));
  p.destroy();
});

test("media errors: recover, then swap the audio codec and recover, then attach again", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); play(w.out.videos[0]); const h = w.out.hls[0], err = () => h.emit("e", { fatal: true, type: "media", details: "bufferAppendError" });
  err(); assert.deepEqual(h.calls, ["recoverMediaError"]);
  err(); assert.deepEqual(h.calls, ["recoverMediaError", "swapAudioCodec", "recoverMediaError"]);
  err(); await w.flush(); assert.equal(w.out.hls.length, 2);
  p.destroy();
});

test("a late failure of a source that was already replaced does not touch the new one (found live: a dead feed's retry restarted the healthy copy)", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); play(w.out.videos[0]);
  const fail = (i) => w.out.hls[i].emit("e", { fatal: true, type: "net", details: "manifestLoadError" });
  fail(0); await w.flush(); fail(1); await w.flush(); fail(2); await w.flush(); // the third is held back (3 s gap)
  const before = w.out.warns.length;
  p.seekTo(1000); await w.flush(); // the viewer rewinds: our copy replaces the feed
  assert.match(w.out.hls[w.out.hls.length - 1].src, /\/api\/rec\/165-2026-12-16\/index\.m3u8/);
  const n = w.out.hls.length; play(w.out.videos[0], 1000);
  await w.advance(60000, moving(w.out.videos[0]));
  assert.equal(w.out.hls.length, n); assert.equal(w.out.warns.length, before); p.destroy();
});

test("a feed that is really gone: eight attempts, then it reads as ended (no endless loop)", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", { onStateChange: (e) => states.push(e.data) }, "165-2026-12-16"), states = [];
  await w.flush(); play(w.out.videos[0]);
  for (let i = 0; i < 40 && !states.includes(0); i++) { const h = w.out.hls[w.out.hls.length - 1]; h.emit("e", { fatal: true, type: "net", details: "manifestLoadError" }); await w.advance(50000); }
  assert.ok(states.includes(0), "ended"); assert.equal(w.out.hls.length, 9); // the first one and eight re-attaches
  assert.ok(notes(w).some((x) => /giveup$/.test(x)));
  p.destroy();
});

test("a browser that refuses autoplay is not 'fixed' over and over: that waits for the viewer's tap", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); const v = w.out.videos[0]; v.play = () => { const e = new Error("blocked"); e.name = "NotAllowedError"; return Promise.reject(e); };
  await w.advance(120000);
  assert.equal(w.out.hls.length, 1); assert.deepEqual(w.out.warns, []);
  p.destroy();
});

test("a player that attached but never started is reloaded", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); await w.advance(60000); // paused, never played, play() allowed but nothing starts
  assert.ok(w.out.hls.length >= 2); assert.ok(notes(w).some((x) => /^stall:nostart/.test(x)), notes(w).join(" | "));
  p.destroy();
});

test("Chrome gets hls.js, not its native HLS; a rewind with the live window unknown goes to the copy", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); const v = w.out.videos[0]; play(v, 30);
  assert.ok(w.out.hls[0].src, "hls.js attached (not v.src)"); assert.equal(v.src, undefined);
  await w.advance(1000);
  p.seekTo(p.liveEdge() - 3600); await w.flush();
  assert.equal(w.out.hls.length, 2);
  assert.ok(Math.abs(w.out.hls[1].cfg.startPosition - 4400) < 1, "opens at the asked second: " + w.out.hls[1].cfg.startPosition); // 8000 s recorded, an hour back
  p.destroy();
});

test("rewind while the feed has a window (the live case): far back → our copy; a short step back stays on the feed", async () => {
  const w = world(), p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); const v = w.out.videos[0]; play(v, 1250);
  v.seekable = { length: 1, start: () => 1200, end: () => 1262 }; w.out.hls[0].liveSyncPosition = 1260; // the feed keeps about a minute
  await w.advance(1000);
  const at = p.getCurrentTime(); assert.ok(Math.abs(at - 7988) < 3, "the clock reads recording seconds: " + at);
  p.seekTo(at - 15); await w.flush(); // −15 s: inside the window
  assert.equal(w.out.hls.length, 1); assert.ok(Math.abs(v.currentTime - 1235) < 2, "stayed on the feed at " + v.currentTime);
  p.seekTo(4400); await w.flush(); // an hour back: the old order measured a step of 0 and stayed here
  assert.equal(w.out.hls.length, 2); assert.match(w.out.hls[1].src, /\/api\/rec\/165-2026-12-16\/index\.m3u8/); assert.equal(w.out.hls[1].cfg.startPosition, 4400);
  p.destroy();
});

test("the saved copy's length: asked every 20 s, not while hidden on the live feed, and the timeline never stops in between", async () => {
  const info = { ok: true, dur: 8000, ended: false }, w = world({ info }), T0 = w.clock.now, doc = w.ctx.document;
  let asked = 0; const vis = [], f = w.ctx.fetch;
  w.ctx.fetch = (...a) => { asked++; info.dur = 8000 + (w.clock.now - T0) / 1000; return f(...a); };
  doc.addEventListener = (t, fn) => { if (t === "visibilitychange") vis.push(fn); };
  const p = w.ctx.__hlsPlayer("ytp", "nsOdbor1", {}, "165-2026-12-16");
  await w.flush(); const v = w.out.videos[0]; play(v);
  assert.equal(asked, 1);
  for (let s = 1; s <= 60; s++) { await w.advance(1000, moving(v)); assert.ok(Math.abs(p.getDuration() - (8000 + s)) < 0.01, "at " + s + " s: " + p.getDuration()); }
  assert.equal(asked, 4);
  doc.hidden = true; vis.forEach((x) => x()); await w.advance(60000, moving(v));
  assert.equal(asked, 4);
  doc.hidden = false; vis.forEach((x) => x()); await w.flush();
  assert.equal(asked, 5); assert.ok(Math.abs(p.getDuration() - 8120) < 0.01);
  p.destroy();
});
