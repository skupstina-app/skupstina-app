// Tap rules shared by the live, plenary and committee players (like YouTube). Pasted into 76-player.js at /*@tapzones*/
// as plain functions (no top-level consts: 65-arhiva.js uses them before 76 runs), and checked by test/tapzones.test.mjs.
// A tap waits a moment to see if a second one follows. One tap = one() (show/hide the controls, never pause).
// Two taps on the left/right side = jump(-1 | 1); after that, taps on the same side keep jumping. Two taps in the middle = mid(kind).
// zone: -1 left, 0 middle, 1 right. kind: "mouse" or "touch".
export function tapZone(x) {
  return x < 0.4 ? -1 : x > 0.6 ? 1 : 0;
}
export function tapper(o, env) {
  env = env || { now: () => Date.now(), set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) };
  let timer = null, dir = 0, bdir = 0, until = 0;
  return (zone, kind) => {
    const now = env.now();
    if (zone && zone === bdir && now < until) {
      if (timer !== null) env.clear(timer);
      timer = null; until = now + 900; o.jump(zone); return;
    }
    if (timer !== null) {
      env.clear(timer); timer = null;
      if (zone === dir) {
        if (zone) { bdir = zone; until = now + 900; o.jump(zone); } else o.mid(kind);
        return;
      }
    }
    dir = zone;
    timer = env.set(() => { timer = null; o.one(); }, 280);
  };
}
