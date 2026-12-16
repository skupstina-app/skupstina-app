// The avatar catalogue at run time (src/avatars.mjs has the rules): built-in pictures from build.mjs + D1 av_cat, kept 30 s per
// isolate (an Admin meni change clears it here at once; other isolates see it within 30 s). The first load of an isolate also
// gives every locked picture to whoever has it on (GRANDFATHER_SQL), so locking a picture never takes it from anyone.
import { AVATAR_FILES, BUILTIN } from "./generated/avatars.js";
import { AV_TABLE, AV_ROWS_SQL, GRANDFATHER_SQL, mergeCat } from "./avatars.mjs";
import { ACH_TABLES } from "./achievements.mjs";

let cat = null, catAt = 0, ready = false;
async function prep(env) {
  if (ready) return;
  for (const q of [AV_TABLE, ...ACH_TABLES]) await env.DB.prepare(q).run();
  try { await env.DB.prepare("ALTER TABLE unl ADD COLUMN free INTEGER DEFAULT 0").run(); } catch (e) { } // already there
  try { await env.DB.prepare("ALTER TABLE av_cat ADD COLUMN rar TEXT").run(); } catch (e) { } // already there
  ready = true;
}
export async function avCatalog(env) {
  if (cat && Date.now() - catAt < 30_000) return cat;
  try {
    const first = !ready;
    await prep(env);
    const rows = (await env.DB.prepare(AV_ROWS_SQL).all()).results;
    cat = mergeCat(BUILTIN, rows);
    catAt = Date.now();
    if (first) for (const c of cat) if (c.state === "locked") await avGrandfather(env, c.id).catch(() => {});
  } catch (e) {
    console.log("avatars: " + e.message);
    if (!cat) cat = mergeCat(BUILTIN, []); // D1 down: the built-in ones still work
  }
  return cat;
}
export const avBust = () => { cat = null; };
export const avGrandfather = (env, id) => env.DB.prepare(GRANDFATHER_SQL).bind(id, Date.now()).run();
/** The PNG bytes of an avatar (built-in file or upload), or null. */
export async function avPng(env, id) {
  if (Object.hasOwn(AVATAR_FILES, id)) return Uint8Array.from(atob(AVATAR_FILES[id]), (c) => c.charCodeAt(0));
  const r = await env.DB.prepare("SELECT png FROM av_cat WHERE id=? AND png IS NOT NULL").bind(id).first().catch(() => null);
  return r ? new Uint8Array(r.png) : null;
}
