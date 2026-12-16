// Player trouble reports from the committee player (js/75-hls.js `hlsNote`): one count per kind and day in import_state `plog`,
// shown in Admin → Status. Nothing the page sends is stored as text: only tokens that pass the patterns below, plus the browser family.

const CAUSE = /^[A-Za-z][A-Za-z0-9:_]{0,39}$/, STEP = /^[a-z]{1,12}\d?$/, MAX_KEYS = 200;

/** "chrome-mac", "safari-ios" … from the User-Agent (coarse on purpose) */
export function family(ua) {
  ua = String(ua || "");
  const os = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Macintosh/.test(ua) ? "mac" : /Windows/.test(ua) ? "win" : /Linux|CrOS/.test(ua) ? "linux" : "other";
  const br = /Edg\//.test(ua) ? "edge" : /Firefox\/|FxiOS\//.test(ua) ? "firefox" : /Chrome\/|CriOS\//.test(ua) ? "chrome" : /Safari\//.test(ua) ? "safari" : "other";
  return br + "-" + os;
}

/** the beacon body ({c: cause, s: step, m: "live"|"rec"}) → "cause/step/mode/browser-os", or null when it is not one of ours */
export function plogKey(text, ua) {
  let j;
  try { j = JSON.parse(String(text).slice(0, 400)); } catch (e) { return null; }
  if (!j || typeof j.c !== "string" || !CAUSE.test(j.c) || typeof j.s !== "string" || !STEP.test(j.s) || (j.m !== "live" && j.m !== "rec")) return null;
  return j.c + "/" + j.s + "/" + j.m + "/" + family(ua);
}

/** the stored state {d: day, n: today's counts, p: yesterday's} with one more of `key` on `day` */
export function plogBump(state, key, day) {
  const s = state && typeof state === "object" && state.d ? state : { d: day, n: {}, p: {} };
  if (s.d !== day) { s.p = s.n || {}; s.n = {}; s.d = day; }
  s.n = s.n || {};
  if (key in s.n || Object.keys(s.n).length < MAX_KEYS) s.n[key] = (s.n[key] || 0) + 1;
  return s;
}

/** the Status page lines, most frequent first */
export function plogText(state) {
  if (!state || !state.d) return "player trouble: none yet";
  const part = (t, o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => "  " + n + "  " + k).join("\n") || "  none";
  return "player trouble " + state.d + "\n" + part("", state.n) + "\nbefore that day\n" + part("", state.p);
}

let win = 0, cnt = 0;
const budget = () => { const m = Math.floor(Date.now() / 60e3); if (m !== win) { win = m; cnt = 0; } return ++cnt <= 60; }; // per Worker instance

/** POST /api/plog (text/plain, so no preflight). Always 204: the page never waits for or learns anything from it. */
export async function plogRoute(req, env) {
  try {
    const key = plogKey(await req.text(), req.headers.get("user-agent"));
    if (key && budget()) {
      const day = new Date().toISOString().slice(0, 10);
      const r = await env.DB.prepare("SELECT v FROM import_state WHERE k='plog'").first();
      let s = null; try { s = r ? JSON.parse(r.v) : null; } catch (e) {}
      await env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES('plog',?)").bind(JSON.stringify(plogBump(s, key, day))).run();
    }
  } catch (e) {}
  return new Response(null, { status: 204 });
}
export async function plogState(env) {
  try { const r = await env.DB.prepare("SELECT v FROM import_state WHERE k='plog'").first(); return r ? JSON.parse(r.v) : null; } catch (e) { return null; }
}
