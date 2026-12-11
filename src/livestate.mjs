// Live or not, as the page shows it. The reader (/api/live/speakers) decides; the page only follows its answers.
// live: true, false, or null when there is no answer (network error, no "live" field) = unknown, which counts as live:
// a player with nothing in it is better than "not live" over a real broadcast. "Not live" shows only after OFF_MS of
// "not live" in a row, counted from `sitting` (the last moment the reader saw the stream live), so a short drop never flips it.
export const OFF_MS = 90e3;
// `saw`: this page has seen "live" since it was last offline; then the count starts now, even if `sitting` lags behind.
// A page that never saw "live" and gets no `sitting` (the reader has not seen this stream live at all) is offline at once:
// the tolerance is for a viewer of a real broadcast, not for opening the page on a day without one.
export function liveView(prev, live, sitting, now) {
  if (live !== false) return { off: false, since: null, saw: live === true || !!prev.saw };
  const since = prev.since ?? (prev.saw ? now : sitting > 0 ? Math.min(sitting, now) : 0);
  const off = now - since >= OFF_MS;
  return { off, since, saw: off ? false : !!prev.saw };
}
