// Watching badges: a small pixel building next to a name in the chat, grown by the hours a viewer has watched the
// live stream (users.watch_s). One list of thresholds for everything: the Worker puts the level on chat messages,
// build.mjs pastes the same list into the page (/*@badgeh*/[] in js/19-badges.js), which draws the pictures.
//
// BADGE_H[i] = hours needed for level i+1. Under the first threshold there is no badge (level 0).
// The ladder: 1 h per level for the first 10 levels (1…10 h), then 2 h per level until 50 h, then 3 h per level to the end.
// BADGE_LEVELS is how many pictures exist (js/19-badges.js draws that many); the last one is the gold trophy. With 19
// pictures the ladder ends at 28 h, so the 3 h steps only start once pictures 31+ are drawn: raise BADGE_LEVELS and add art.
export const BADGE_LEVELS = 19;
const FAST = 10, MID_UNTIL_H = 50, STEP_H = [1, 2, 3];
/** The hour thresholds of the first `levels` levels. */
export function badgeLadder(levels = BADGE_LEVELS) {
  const a = [];
  let h = 0;
  for (let i = 0; i < levels; i++) {
    h += i < FAST ? STEP_H[0] : h < MID_UNTIL_H ? STEP_H[1] : STEP_H[2];
    a.push(h);
  }
  return a;
}
export const BADGE_H = badgeLadder();

/** Level 0..BADGE_H.length for a number of watched seconds. */
export function badgeLevel(watchS) {
  const h = (Number(watchS) || 0) / 3600;
  let n = 0;
  while (n < BADGE_H.length && h >= BADGE_H[n]) n++;
  return n;
}
