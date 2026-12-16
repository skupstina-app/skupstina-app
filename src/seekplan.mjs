// Pure decisions of the committee player (js/75-hls.js), pasted into the page at /*@seekplan*/ by build.mjs and tested in test/rec.test.mjs.

/** Does this browser play HLS natively well enough to use it? Only Apple's WebKit does (Safari, and every browser on iPhone/iPad).
    Chrome 142+ also answers "maybe" to canPlayType, but its native HLS shows an open (still growing) playlist as live: seekable is empty
    and currentTime is ignored, so neither the live window nor a rewind into our saved copy works there. Those browsers use hls.js (MSE). */
export function nativeHls(ua, canPlay) {
  if (!canPlay) return false;
  ua = String(ua || "");
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Safari\//.test(ua) && !/Chrom(e|ium)\/|Android|Edg\/|OPR\/|Firefox\//.test(ua);
}

/** What a seek to second `t` does while a saved copy exists. Seconds are the recording's seconds.
    mode: "live" (the broadcaster's feed) or "rec" (our copy); edge: the live edge; here: where the clock read BEFORE this seek (never the
    pending target of this very seek: that made every step 0 and kept a rewind on the live feed); pos: video.currentTime;
    lo/hi: the playing source's seekable start/end (hi 0 = unknown yet).
    → {jump} go to the feed's live point | {to:"live"} swap to the feed | {to:"rec", at} swap to the copy at `at` | {seek} set currentTime */
export function seekPlan({ mode, t, edge, here, pos, lo, hi }) {
  if (t >= edge - 1.5) return mode === "rec" ? { to: "live" } : { jump: true };
  if (mode === "live") {
    // a short step back stays on the feed while the feed's own window reaches that far; further back is our copy
    const x = pos + (t - here);
    if (hi > 0 && x >= lo + 3) return { seek: Math.min(x, hi - 0.5) };
    return { to: "rec", at: Math.max(0, t) };
  }
  return { seek: Math.max(0, hi > 0 ? Math.min(t, hi - 0.5) : t) };
}
