var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
import PAGE from "./generated/index.html";
import PAGE_HASH from "./generated/version.js";
import { adminRoute, userAdmin, novList, modLog, modLogTable, modFree } from "./admin.js";
import { BAN_FOREVER, MUTE_MIN, RAISE_SQL } from "./modrules.mjs";
import { authRoute, currentUser, trusted, topIds } from "./auth.js";
import { arhivaRoute, arhivaCron, arhivaImport, vnCron } from "./arhiva.js";
import { kanalCron, kanalRoute, nextRoute } from "./kanal.js";
import { beleskeCron } from "./beleske.js";
import { badgeLevel } from "./badges.mjs";
import { MSG_SQL } from "./profile.mjs";
import { ipNet, cacheUrl, floodGate, knownKey, bgDay, DAY_MSG, WS_PER_IP, SENT_TABLE, SENT_GET, SENT_ADD } from "./limits.mjs";
import { ACH_TABLES, AWARD_SQL, REG_STEP_SQL, REG_GET_SQL, REG_N, REG_GAP_MS } from "./achievements.mjs";
import { pushRoute, pushCron, pushWindow, mentionPush, announcePush } from "./push.mjs";
import { ensureMsgCols, odgovorRoute } from "./odgovor.mjs";
import { traziRoute, spSync, wordPush } from "./trazi.mjs";
import { StreamRec, recRoute } from "./rec.js";
import { plogRoute, plogState, plogText } from "./plog.mjs";
import { odboriCron, streamsCron, streamsRoute, liveInfoRoute, najaveRoute, arhivaList as odbArhiva, sednica as odbSednica, odboriRoute, mpExtras, promeneRoute } from "./odbori.js";
import { avCatalog, avPng } from "./avcat.js";
import { SOUND_FILES } from "./generated/sounds.js";
import { ICON_FILES } from "./generated/icons.js";
import POSLOVNIK from "../assets/poslovnik.json";
import { SHOWN, ensureMandati, fillSeats, mandatiSync, outIds } from "./mandati.mjs";
const POSLOVNIK_JSON = JSON.stringify(POSLOVNIK);
var UA = "Mozilla/5.0 (compatible; skupstina-app; independent non-commercial)";
var PG = "https://www.parlament.gov.rs";
var LIST_URL = PG + "/" + encodeURI("\u043D\u0430\u0440\u043E\u0434\u043D\u0430-\u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0430/\u0441\u0430\u0441\u0442\u0430\u0432/\u043D\u0430\u0440\u043E\u0434\u043D\u0438-\u043F\u043E\u0441\u043B\u0430\u043D\u0438\u0446\u0438/\u0430\u043A\u0442\u0443\u0435\u043B\u043D\u0438-\u0441\u0430\u0437\u0438\u0432.11.html");
var FONT_CDN = "https://cdn.jsdelivr.net/npm/@fontsource/";
var now = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "now");
var C2L = { \u0410: "A", \u0411: "B", \u0412: "V", \u0413: "G", \u0414: "D", \u0402: "\u0110", \u0415: "E", \u0416: "\u017D", \u0417: "Z", \u0418: "I", \u0408: "J", \u041A: "K", \u041B: "L", \u0409: "Lj", \u041C: "M", \u041D: "N", \u040A: "Nj", \u041E: "O", \u041F: "P", \u0420: "R", \u0421: "S", \u0422: "T", \u040B: "\u0106", \u0423: "U", \u0424: "F", \u0425: "H", \u0426: "C", \u0427: "\u010C", \u040F: "D\u017E", \u0428: "\u0160" };
for (const [k, v] of Object.entries({ ...C2L })) C2L[k.toLowerCase()] = v.toLowerCase();
var toLat = /* @__PURE__ */ __name((s) => [...s || ""].map((c) => C2L[c] ?? c).join(""), "toLat");
var strip = /* @__PURE__ */ __name((s) => (s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim(), "strip");
var TITLE = /^(проф\.?|др\.?|мр\.?|доц\.?|дипл\.?|prof\.?|dr\.?|mr\.?|doc\.?|dipl\.?)$/i;
var cap = /* @__PURE__ */ __name((w) => w.split("-").map((p) => p ? p[0].toLocaleUpperCase("sr") + p.slice(1).toLocaleLowerCase("sr") : p).join("-"), "cap");
function splitName(raw) {
  const toks = strip(raw).replace(/\s+-\s+/g, "-").split(" ").filter(Boolean), title = [], rest = [];
  for (const t of toks) (TITLE.test(t) ? title : rest).push(t.toLocaleLowerCase("sr"));
  return { first: rest.slice(0, -1).map(cap).join(" "), last: cap(rest.at(-1) || ""), title: title.join(" ") };
}
__name(splitName, "splitName");
async function sha256(buf) {
  const b = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
async function get(url, opt = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "sr" }, ...opt });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  return r;
}
__name(get, "get");
var log = /* @__PURE__ */ __name((env, job, msg) => env.DB.prepare("INSERT INTO import_log(at,job,msg) VALUES(?,?,?)").bind(now(), job, String(msg).slice(0, 2e3)).run(), "log");
var getState = /* @__PURE__ */ __name(async (env, k) => (await env.DB.prepare("SELECT v FROM import_state WHERE k=?").bind(k).first())?.v ?? null, "getState");
var setState = /* @__PURE__ */ __name((env, k, v) => env.DB.prepare("INSERT OR REPLACE INTO import_state(k,v) VALUES(?,?)").bind(k, v).run(), "setState");
async function importList(env) {
  const html = await (await get(LIST_URL)).text();
  const rows = [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((r) => /\.\d+\.245\.html/.test(r));
  // the list lags: whoever resigned stays out even while it still has him (src/mandati.mjs)
  const ids = [], st = [], gone = await outIds(env);
  for (const r of rows) {
    const id = +r.match(/\.(\d+)\.245\.html/)[1];
    const tds = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
    const listName = tds[0] || "";
    const native = (listName.match(/\(([^)]+)\)/) || [])[1] || null;
    ids.push(id);
    if (gone.has(id)) continue;
    st.push(env.DB.prepare("INSERT INTO mps(id,party_code,place,birth_year,list_row,name_native,first_seen,updated_at,active,convocation) VALUES(?,?,?,?,?,?,?,?,1,15) ON CONFLICT(id) DO UPDATE SET party_code=excluded.party_code,place=excluded.place,birth_year=excluded.birth_year,list_row=excluded.list_row,name_native=excluded.name_native,active=1,vacant=NULL,updated_at=excluded.updated_at").bind(id, tds[1] && tds[1] !== "-" ? tds[1] : null, tds[2] || null, parseInt(tds[3]) || null, listName, native, now(), now()));
  }
  if (ids.length < 200) throw new Error("list page parsed only " + ids.length + " MPs");
  // history: who left and who came since the last run (rows are never deleted, only active=0, so old days keep their MPs)
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS mp_changes(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, mp_id INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT)").run();
  const was = new Map((await env.DB.prepare("SELECT id,name_lat FROM mps WHERE active=1").all()).results.map((r) => [r.id, r.name_lat]));
  const known = new Set((await env.DB.prepare("SELECT id FROM mps").all()).results.map((r) => r.id));
  const act = ids.filter((id) => !gone.has(id));
  if (was.size) {
    // his place is vacant until somebody new comes; a whole new convocation leaves nothing vacant
    const left = [...was].filter(([id]) => !act.includes(id)), vac = left.length <= 20 ? now().slice(0, 10) : null;
    for (const [id, name] of left) {
      st.push(env.DB.prepare("INSERT INTO mp_changes(at,mp_id,kind,name) VALUES(?,?,'out',?)").bind(now(), id, name));
      st.push(env.DB.prepare("UPDATE mps SET active=0, vacant=? WHERE id=?").bind(vac, id));
    }
    for (const id of act) if (!was.has(id)) st.push(env.DB.prepare("INSERT INTO mp_changes(at,mp_id,kind,name) VALUES(?,?,?,NULL)").bind(now(), id, known.has(id) ? "back" : "in"));
  }
  await env.DB.batch(st);
  // newcomers first, so their name and photo are there in minutes, not hours
  await setState(env, "mps_queue", JSON.stringify([...ids].sort((a, b) => was.has(a) - was.has(b))));
  await setState(env, "mps_list_at", now());
  await log(env, "mps", "list ok: " + ids.length + (act.length < ids.length ? ", " + (ids.length - act.length) + " of them resigned" : ""));
  return ids.length;
}
__name(importList, "importList");
function field(html, label) {
  const re = new RegExp("<h4>\\s*" + label + "\\s*</h4>\\s*<p>([\\s\\S]*?)</p>");
  const m = html.match(re);
  return m ? strip(m[1]) : null;
}
__name(field, "field");
async function importProfile(env, id) {
  const html = await (await get(PG + "/_." + id + ".245.html")).text();
  const i0 = html.indexOf("single_member"), i1 = html.indexOf("<!-- /block -->", i0);
  const blk = html.slice(i0, i1 > 0 ? i1 : void 0);
  const h2 = (blk.match(/<h2>([\s\S]*?)<\/h2>/) || [])[1] || "";
  let heading = strip(h2), native = null, cyrName = heading;
  const par = heading.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (par) {
    native = par[1];
    cyrName = par[2];
  }
  const n = splitName(cyrName);
  const name_cyr = (n.first + " " + n.last).trim();
  let name_lat = toLat(name_cyr);
  if (native) {
    const nn = splitName(native);
    name_lat = (nn.first + " " + nn.last).trim();
  }
  const g = /* @__PURE__ */ __name((l) => field(blk, l), "g");
  const partyRaw = g("\u041F\u043E\u043B\u0438\u0442\u0438\u0447\u043A\u0430 \u0441\u0442\u0440\u0430\u043D\u043A\u0430 \u043D\u0430 \u0447\u0438\u0458\u0438 \u043F\u0440\u0435\u0434\u043B\u043E\u0433 \u0458\u0435 \u0438\u0437\u0430\u0431\u0440\u0430\u043D/\u0430");
  const photo = (blk.match(/image_holder[^>]*>\s*<img src="([^"]*\/poslanici\/[^"]+)"/) || [])[1] || null;
  await env.DB.prepare("UPDATE mps SET name_cyr=?,name_lat=?,first_name=?,last_name=?,title=?,electoral_list=?,mp_group=?,party=?,mandate_date=?,profession=?,assembly_role=COALESCE(?,assembly_role),place=COALESCE(?,place),photo_src=?,updated_at=? WHERE id=?").bind(
    name_cyr,
    name_lat,
    n.first,
    n.last,
    n.title || null,
    g("\u0418\u0437\u0431\u043E\u0440\u043D\u0430 \u043B\u0438\u0441\u0442\u0430"),
    g("\u041F\u043E\u0441\u043B\u0430\u043D\u0438\u0447\u043A\u0430 \u0433\u0440\u0443\u043F\u0430"),
    partyRaw && !/^-\s*\(-\)$/.test(partyRaw) ? partyRaw : null,
    g("\u0414\u0430\u0442\u0443\u043C \u043F\u043E\u0442\u0432\u0440\u0452\u0438\u0432\u0430\u045A\u0430 \u043F\u043E\u0441\u043B\u0430\u043D\u0438\u0447\u043A\u043E\u0433 \u043C\u0430\u043D\u0434\u0430\u0442\u0430"),
    g("\u0417\u0430\u043D\u0438\u043C\u0430\u045A\u0435"),
    g("\u0424\u0443\u043D\u043A\u0446\u0438\u0458\u0430 \u0443 \u041D\u0430\u0440\u043E\u0434\u043D\u043E\u0458 \u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0438 \u0420\u0435\u043F\u0443\u0431\u043B\u0438\u043A\u0435 \u0421\u0440\u0431\u0438\u0458\u0435"),
    g("\u041C\u0435\u0441\u0442\u043E \u043F\u0440\u0435\u0431\u0438\u0432\u0430\u043B\u0438\u0448\u0442\u0430"),
    photo,
    now(),
    id
  ).run();
  if (photo) {
    const have = await env.DB.prepare("SELECT src FROM photos WHERE id=?").bind(id).first();
    if (!have || have.src !== photo) {
      const big = photo.replace("/upload/thumbs/images/", "/upload/images/").replace(/_150x0(\.\w+)$/, "$1");
      let r;
      try {
        r = await get(PG + big);
      } catch (e) {
        r = await get(PG + photo);
      }
      const buf = await r.arrayBuffer();
      await env.DB.prepare("INSERT OR REPLACE INTO photos(id,src,type,bytes,sha256,fetched_at) VALUES(?,?,?,?,?,?)").bind(id, photo, r.headers.get("content-type") || "image/jpeg", buf, await sha256(buf), now()).run();
    }
  }
}
__name(importProfile, "importProfile");
async function mpBatch(env, n = 12) {
  let q = JSON.parse(await getState(env, "mps_queue") || "[]");
  const take = q.splice(0, n), errs = [];
  for (const id of take) {
    try {
      await importProfile(env, id);
    } catch (e) {
      errs.push(id + ": " + e.message);
    }
  }
  await setState(env, "mps_queue", JSON.stringify(q));
  try {
    const n = await fillSeats(env);
    if (n) await log(env, "mandati", "vacant places filled: " + n);
  } catch (e) {
    errs.push("fillSeats: " + e.message);
  }
  if (errs.length) await log(env, "mps", errs.join(" | "));
  if (!q.length) {
    await setState(env, "mps_done", now());
    await log(env, "mps", "profiles done");
  }
  return { done: take.length, left: q.length, errs };
}
__name(mpBatch, "mpBatch");
var ROLE_P = "\u041F\u0440\u0435\u0434\u0441\u0435\u0434\u043D\u0438\u043A \u041D\u0430\u0440\u043E\u0434\u043D\u0435 \u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0435";
var ROLE_V = "\u041F\u043E\u0442\u043F\u0440\u0435\u0434\u0441\u0435\u0434\u043D\u0438\u043A \u041D\u0430\u0440\u043E\u0434\u043D\u0435 \u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0435";
async function importLeadership(env) {
  const up = /* @__PURE__ */ __name((s) => (s || "").toLocaleUpperCase("sr").replace(/[ABEKMHOPCTXJ]/g, (c) => "\u0410\u0412\u0415\u041A\u041C\u041D\u041E\u0420\u0421\u0422\u0425\u0408"["ABEKMHOPCTXJ".indexOf(c)]).replace(/\s+/g, " ").trim(), "up");
  const { results: mps } = await env.DB.prepare("SELECT id,name_cyr FROM mps WHERE active=1 AND name_cyr IS NOT NULL").all();
  const byName = new Map(mps.map((m) => [up(m.name_cyr), m.id]));
  const vhtml = await (await get(PG + "/" + encodeURI("\u043D\u0430\u0440\u043E\u0434\u043D\u0430-\u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0430/\u0441\u0430\u0441\u0442\u0430\u0432/\u043F\u043E\u0442\u043F\u0440\u0435\u0434\u0441\u0435\u0434\u043D\u0438\u0446\u0438/\u043F\u043E\u0442\u043F\u0440\u0435\u0434\u0441\u0435\u0434\u043D\u0438\u0446\u0438.9.html"))).text();
  const vice = [...new Set([...vhtml.matchAll(/потпредседници\/[^'"]+\.\d+\.html['"]>([^<]+)<\/a>/g)].map((m) => up(strip(m[1]))))].filter((n) => byName.has(n));
  const bhtml = await (await get(PG + "/" + encodeURI("\u043D\u0430\u0440\u043E\u0434\u043D\u0430-\u0441\u043A\u0443\u043F\u0448\u0442\u0438\u043D\u0430/\u0441\u0430\u0441\u0442\u0430\u0432/\u043F\u0440\u0435\u0434\u0441\u0435\u0434\u043D\u0438\u043A/\u0431\u0438\u043E\u0433\u0440\u0430\u0444\u0438\u0458\u0430-.2418.html"))).text();
  const i0 = bhtml.indexOf("col w538"), btext = up(strip(bhtml.slice(i0 > 0 ? i0 : 0, (i0 > 0 ? i0 : 0) + 2e4)));
  let pres = null, best = 1e9;
  for (const [n, id] of byName) {
    const k = btext.indexOf(n);
    if (k >= 0 && k < best && !vice.includes(n)) {
      best = k;
      pres = id;
    }
  }
  if (!vice.length && !pres) throw new Error("leadership pages parsed nothing");
  const st = [env.DB.prepare("UPDATE mps SET assembly_role=NULL")];
  if (pres) st.push(env.DB.prepare("UPDATE mps SET assembly_role=? WHERE id=?").bind(ROLE_P, pres));
  for (const n of vice) st.push(env.DB.prepare("UPDATE mps SET assembly_role=? WHERE id=?").bind(ROLE_V, byName.get(n)));
  await env.DB.batch(st);
  await setState(env, "lead_at", now());
  await log(env, "lead", "speaker " + (pres || "none") + ", vice " + vice.length);
  return { pres, vice: vice.length };
}
__name(importLeadership, "importLeadership");
async function mpsJson(env, which = "active") {
  // active: sitting MPs (/api/mps, also what the reader matches speakers against); page: they and the vacant places; former: everyone else
  const former = which === "former";
  await ensureMandati(env);
  const { results } = await env.DB.prepare("SELECT m.id,m.name_lat,m.name_cyr,m.electoral_list,m.mp_group,m.party,m.party_code,m.place,m.birth_year,m.assembly_role,m.title,m.profession,m.mandate_date,m.seat,m.active,m.vacant,(SELECT src FROM mp_out o WHERE o.mp=m.id) AS osrc,(SELECT 1 FROM photos p WHERE p.id=m.id) AS ph FROM mps m WHERE " + ({ active: "m.active=1", page: SHOWN, former: "m.active=0 AND m.vacant IS NULL AND m.convocation=15" })[which] + " AND m.name_lat IS NOT NULL ORDER BY m.last_name,m.first_name").all();
  // committees [[body, role]], group chair (grole p/zp), whose seat he took (rep: id) or, for one who left, who took his (took)
  const x = await mpExtras(env);
  return results.map((r) => ({ id: r.id, l: r.name_lat, c: r.name_cyr, list: r.electoral_list, pg: r.mp_group, party: r.party, code: r.party_code, place: r.place, by: r.birth_year, role: r.assembly_role, prof: r.profession, md: r.mandate_date, seat: r.seat, ph: r.ph ? 1 : 0,
    ...(x && x.odb.has(r.id) ? { odb: x.odb.get(r.id) } : {}), ...(x && x.grp.has(r.id) ? { grole: x.grp.get(r.id) } : {}),
    ...(x && x.rep.has(r.id) ? { rep: x.rep.get(r.id) } : {}), ...(x && x.took.has(r.id) ? { took: x.took.get(r.id) } : {}),
    ...(!r.active && r.vacant ? { vac: r.vacant } : {}), ...(!r.active && r.osrc === "odbor" ? { res: 1 } : {}),
    ...(x && former && x.at.has(r.id + "out") ? { left: x.at.get(r.id + "out") } : {}) }));
}
__name(mpsJson, "mpsJson");
var H = /* @__PURE__ */ __name((body, type, extra = {}) => new Response(body, { headers: { "content-type": type, "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "strict-transport-security": "max-age=31536000", "content-security-policy": "frame-ancestors 'none'", ...extra } }), "H");
var json = /* @__PURE__ */ __name((o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }), "json");
var esc = /* @__PURE__ */ __name((s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"), "esc");
async function fonts(req, ctx, name) {
  const dm = name === "departure-mono.woff2";
  if (!dm && !/^wix-madefor-(display|text)-(latin|latin-ext|cyrillic)-(400|500)-normal\.woff2$/.test(name)) return new Response("not found", { status: 404 });
  const cache = caches.default, key = new Request(new URL(req.url).origin + "/fonts/" + name);
  let r = await cache.match(key);
  if (r) return r;
  const fam = name.startsWith("wix-madefor-display") ? "wix-madefor-display" : "wix-madefor-text";
  const up = await fetch(dm ? "https://cdn.jsdelivr.net/gh/rektdeckard/departure-mono@main/public/assets/DepartureMono-Regular.woff2" : FONT_CDN + fam + "@5.3.0/files/" + name);
  if (!up.ok) return new Response("font unavailable", { status: 502 });
  r = new Response(await up.arrayBuffer(), { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*" } });
  ctx.waitUntil(cache.put(key, r.clone()));
  return r;
}
__name(fonts, "fonts");
// Saved seats only ({s:{id:seat}}), so open pages follow the admin's seat changes without reloading (30-hall.js polls it).
// Cached 15 s per data centre; a save in the admin drops this data centre's copy (admin.js).
async function seatsJson(req, env, ctx) {
  const cache = caches.default, key = new Request(new URL(req.url).origin + "/__seats");
  let r = await cache.match(key);
  if (r) return r;
  await ensureMandati(env);
  const { results } = await env.DB.prepare("SELECT m.id,m.seat FROM mps m WHERE " + SHOWN + " AND m.seat IS NOT NULL").all();
  const s = {};
  for (const x of results) s[x.id] = x.seat;
  const b = await env.DB.prepare("SELECT v FROM import_state WHERE k='blocked'").first().catch(() => null);
  r = new Response(JSON.stringify({ s, b: b && b.v ? String(b.v).split(",") : [] }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=15" } });
  ctx.waitUntil(cache.put(key, r.clone()));
  return r;
}
__name(seatsJson, "seatsJson");
// public GETs that read D1: one copy per data centre for `ttl` seconds (a response that says max-age=0 is not kept).
// `params`: the query parameters the route reads; any other is left out of the key, so it can't be used to get past the cache
async function cached(req, ctx, ttl, fn, params) {
  const cache = caches.default, key = new Request(cacheUrl(req.url, params));
  const hit = await cache.match(key);
  if (hit) return hit;
  let r = await fn();
  if (!r.ok || /max-age=0/.test(r.headers.get("cache-control") || "")) return r;
  r = new Response(r.body, r);
  r.headers.set("cache-control", "public, max-age=" + ttl);
  ctx.waitUntil(cache.put(key, r.clone()));
  return r;
}
__name(cached, "cached");
async function page(env, ctx, req) {
  // The page is built from src/page/ at deploy time (build.mjs); its content hash keys the cache,
  // so every deploy that changes the page is served at once.
  const ver = "h" + PAGE_HASH;
  const cache = caches.default, key = new Request(new URL(req.url).origin + "/__page_" + ver);
  let r = await cache.match(key);
  if (!r) {
    const html = PAGE;
    const data = JSON.stringify(await mpsJson(env, "page")).replace(/</g, "\\u003c");
    const old = JSON.stringify(await mpsJson(env, "former")).replace(/</g, "\\u003c");
    r = H(html.replace("/*MPS*/[]", () => data).replace("/*FORMER*/[]", () => old), "text/html; charset=utf-8", { "cache-control": "public, max-age=300" });
    ctx.waitUntil(cache.put(key, r.clone()));
  }
  // the edge keeps it 5 min; browsers and home-screen apps must ask every time, so a deploy shows on the next open
  r = new Response(r.body, r);
  r.headers.set("cache-control", "no-cache");
  return r;
}
__name(page, "page");
async function contact(req, env) {
  const o = req.headers.get("origin") || "";
  if (o && !/^https:\/\/(www\.)?skupstina\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return json({ ok: false }, 403);
  let f;
  try {
    f = await req.formData();
  } catch {
    return json({ ok: false }, 400);
  }
  if ((f.get("website") || "").length) return json({ ok: true });
  const msg = String(f.get("msg") || "").trim().slice(0, 4e3), mail = String(f.get("mail") || "").trim().slice(0, 200), kind = String(f.get("kind") || "poruka").slice(0, 40);
  if (msg.length < 3) return json({ ok: false, err: "short" }, 400);
  const ip = ipNet(req.headers.get("cf-connecting-ip")), day = now().slice(0, 10);
  const ipHash = (await sha256(new TextEncoder().encode(ip + day + (env.SALT || "")))).slice(0, 16);
  const c = await env.DB.prepare("SELECT COUNT(*) n FROM messages WHERE ip_hash=? AND at>=?").bind(ipHash, day).first();
  if (c.n >= 10) return json({ ok: false, err: "limit" }, 429);
  // a signed-in sender is remembered, so the super admin can answer him in the app (src/odgovor.mjs)
  const me = await currentUser(req, env).catch(() => null);
  await ensureMsgCols(env);
  await env.DB.prepare("INSERT INTO messages(at,kind,msg,mail,ip_hash,uid) VALUES(?,?,?,?,?,?)").bind(now(), kind, msg, mail || null, ipHash, me ? me.id : null).run();
  return json({ ok: true });
}
__name(contact, "contact");
function adminPage(title, body, refresh) {
  return H("<!doctype html><meta charset=utf-8><meta name=robots content=noindex>" + (refresh ? '<meta http-equiv=refresh content="' + refresh + '">' : "") + "<title>" + title + '</title><body style="font:16px system-ui;padding:24px"><h1>' + title + "</h1>" + body, "text/html; charset=utf-8", { "cache-control": "no-store" });
}
__name(adminPage, "adminPage");
// ---- chat: anyone reads; only registered accounts (D1 users) write. Name, colour and bans come from the account. ----
var CHAT_KEEP = 1e3, CHAT_INIT = 80, CHAT_GAP = 3e3, CHAT_LEN = 300, REPORTS_TO_HIDE = 3;
// the name on messages written from Admin meni → Chat (nobody can register it: RESERVED, no spaces)
var APP_NAME = "Skupština App";
var LOOK = { "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h", "і": "i", "ј": "j" };
var LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "i", "|": "i", "€": "e" };
function fold(s, look) {
  s = (s || "").toLocaleLowerCase("sr");
  s = look ? [...s].map((c) => LOOK[c] ?? C2L[c] ?? c).join("") : toLat(s);
  s = s.replace(/đ/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "");
  return [...s].map((c) => LEET[c] ?? c).join("");
}
__name(fold, "fold");
var BAD_TOK = [
  /(^|[^li])jeb/, /^pick(a|e|i|o|u|om|ama|in[aeiou]?|ic[aeiou]|etin[aeiou])$/, /^kur(ac|ca|cu|cem|ce|ci|cin[aeiou]?|cin)$/, /^kurv/, /^peder/, /^pizd/,
  /^drk(a|aj|adz|ic)/, /^sisaj(te)?$/, /^kuck(a|o|e|u|om|ice)$/, /^siptar/, /^balij/, /^mrs(ni|nu|i|ite)$/,
  /fuck/, /^fck/, /^fuk(ing|in|er|ers|ed)?$/, /^fucc/, /^phuc?k/, /^fvck/, /^fcuk/, /^cunt/, /^nigg/, /^niga$/, /^fag(s|got|gots|gy)?$/,
  /^retard/, /^trann/, /^whor/, /^slut/, /^bitch/, /^biatch/, /^dickhead/, /^asshole/, /^arsehole/, /^motherf/, /^kys$/
];
var BAD_RUN = ["jebem", "jebote", "jebac", "picka", "pickom", "kurac", "kurcu", "kurva", "peder", "pizda", "fuck", "nigger", "nigga", "faggot", "motherf", "killyourself", "ubijse", "ubicute", "ubijemte", "zakoljemte"];
function badWords(text) {
  for (const look of [false, true]) {
    const f = fold(text, look);
    const toks = f.split(/[^a-z]+/).filter(Boolean);
    for (const t of toks) {
      const c = t.replace(/(.)\1+/g, "$1");
      if (BAD_TOK.some((re) => re.test(t) || re.test(c))) return true;
    }
    const run = f.replace(/[^a-z]/g, ""), runc = run.replace(/(.)\1+/g, "$1");
    if (BAD_RUN.some((w) => run.includes(w) || runc.includes(w))) return true;
  }
  return false;
}
__name(badWords, "badWords");
// .to .me .co are also everyday words after a missed space ("Tačno.To je…"), so those three only count with a path after them
var LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|rs|io|ly|gg|tv|info|xyz|ru|eu|ba|hr|app|live|link)\b|\b[a-z0-9-]+\.(me|co|to)\/|\S+@\S+\.\S+|t\.me\/)/i;
var PHONE_RE = /(\+\s*3\s*8\s*1|\b0)\s*6\d[\s\-\/.]*\d{3}[\s\-\/.]*\d{3,4}|\d{9,}/;
function checkText(x) {
  if (badWords(x)) return "bad";
  if (LINK_RE.test(x)) return "link";
  if (PHONE_RE.test(x)) return "phone";
  return null;
}
__name(checkText, "checkText");
var nameKey = /* @__PURE__ */ __name((n) => fold(n, false).replace(/[^a-z0-9]/g, ""), "nameKey");
var RESERVED = /admin|moder|skupstin|sistem|system|official|zvanic|support|podrska/;
/** banned_until in ms (written as ms; an ISO date also works) */
function untilMs(v) {
  if (!v) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : Date.parse(v) || 0;
}
__name(untilMs, "untilMs");
// Chat names: one word (no spaces, so "@name" in the chat is never ambiguous), 4 to 20 characters, at least 4 of them
// letters or digits. Names made before this rule keep working; the rule applies when a name is picked or changed.
function checkName(n) {
  n = (n || "").trim();
  if (/\s/.test(n)) return ["space", n];
  if (n.length > 20) return ["len", n];
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(n)) return ["chars", n];
  const k = nameKey(n);
  if (k.length < 4) return ["len", n];
  if (RESERVED.test(k) || checkText(n)) return ["bad", n];
  return [null, n, k];
}
__name(checkName, "checkName");
const flood = floodGate();
var ChatRoom = class {
  static {
    __name(this, "ChatRoom");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.sql.exec("CREATE TABLE IF NOT EXISTS msgs(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, name TEXT, nk TEXT, text TEXT, hidden INTEGER DEFAULT 0)");
    // reports are per account (rid = reporter's user id); the old per-IP name and ban tables are gone
    this.sql.exec("DROP TABLE IF EXISTS names");
    this.sql.exec("DROP TABLE IF EXISTS bans");
    try { if (!this.q("SELECT 1 FROM pragma_table_info('reports') WHERE name='rid'").length) this.sql.exec("DROP TABLE IF EXISTS reports"); } catch (e) { }
    this.sql.exec("CREATE TABLE IF NOT EXISTS reports(mid INTEGER, rid INTEGER, at INTEGER, PRIMARY KEY(mid, rid))");
    this.sql.exec(SENT_TABLE);
    for (const c of ["color INTEGER", "uid INTEGER", "badge INTEGER", "moder INTEGER", "rk INTEGER", "app INTEGER"]) try { this.sql.exec("ALTER TABLE msgs ADD COLUMN " + c); } catch (e) { }
  }
  q(sql, ...a) {
    return [...this.sql.exec(sql, ...a)];
  }
  pub(m) {
    // b: the writer's watching badge level when he wrote it (src/badges.mjs); 0 or null = no badge
    // moder (the writer's role when he wrote it): 1 chat moderator (admin with the "mod" menu) → md: 1, the page adds a gavel
    // (the owner gets the gavel too; old rows with 2 were his crown and show as the gavel now)
    // rk: the writer's place on the Rang list when he wrote it, 1-3 → rk, the page adds a gold / silver / bronze crown
    // app: written by an admin with the "chat" menu as the site itself (Admin meni → Chat); the row has no uid, so nothing says who wrote it
    if (m.app) return { id: m.id, n: APP_NAME, x: m.text, at: m.at, app: 1 };
    return { id: m.id, n: m.name, x: m.text, at: m.at, c: m.color ?? null, u: m.uid ?? null, b: m.badge || 0, ...m.moder ? { md: 1 } : {}, ...m.rk >= 1 && m.rk <= 3 ? { rk: m.rk } : {} };
  }
  /** The first three of the Rang list (user ids), read from D1 at most once a minute per room. */
  async top3() {
    if (this.topAt && Date.now() - this.topAt < 60e3) return this.top;
    try { this.top = await topIds(this.env, 3); this.topAt = Date.now(); } catch (e) { this.top = this.top || []; }
    return this.top;
  }
  /** Earn an achievement; tell this socket only the first time. The tables are made by auth.js, or here if this runs first. */
  async award(ws, uid, k, at) {
    const go = () => this.env.DB.prepare(AWARD_SQL).bind(uid, k, at).first();
    let r;
    try { r = await go(); } catch (e) {
      try { for (const q of ACH_TABLES) await this.env.DB.prepare(q).run(); r = await go(); } catch (e2) { return; }
    }
    if (r) this.send(ws, { t: "ach", k: r.k });
  }
  /** "regularan_posetilac": this message counts if the last one that counted was REG_GAP_MS ago; at REG_N the achievement.
   *  The socket remembers when the next one can count (a.rn), so D1 is asked at most once per REG_GAP_MS per connection. */
  async regStep(ws, uid, at) {
    const db = this.env.DB;
    let r;
    try { r = await db.prepare(REG_STEP_SQL).bind(uid, at, REG_GAP_MS).first(); } catch (e) {
      try { for (const q of ACH_TABLES) await db.prepare(q).run(); r = await db.prepare(REG_STEP_SQL).bind(uid, at, REG_GAP_MS).first(); } catch (e2) { return; }
    }
    if (!r) r = await db.prepare(REG_GET_SQL).bind(uid).first().catch(() => null);
    if (!r) return;
    let a;
    try { a = ws.deserializeAttachment() || {}; } catch (e) { return; } // the socket is gone
    a.rn = r.at + REG_GAP_MS;
    if (r.n >= REG_N) { a.rg = 1; await this.award(ws, uid, "regularan_posetilac", at); }
    try { ws.serializeAttachment(a); } catch (e) { }
  }
  send(ws, o) {
    try {
      ws.send(JSON.stringify(o));
    } catch (e) {
    }
  }
  all(o) {
    const s = JSON.stringify(o);
    for (const ws of this.ctx.getWebSockets()) try {
      ws.send(s);
    } catch (e) {
    }
  }
  /** The writer's account, read fresh from D1 on every message (so a rename, a ban, a new badge level or moderator rights apply at once).
   *  email, sub and pw are only read for userAdmin (moderator check); they never go into a message. */
  user(uid) {
    return uid ? this.env.DB.prepare("SELECT id,name,color,banned_until,watch_s,email,sub,pw FROM users WHERE id=?").bind(uid).first() : null;
  }
  /** ms > 0: ban for ms, but never shorter than what the account already has; ms = 0: free it. */
  async banUser(uid, ms) {
    if (ms > 0) await this.env.DB.prepare(RAISE_SQL).bind(Date.now() + ms, uid).run();
    else await this.env.DB.prepare("UPDATE users SET banned_until=0 WHERE id=?").bind(uid).run();
  }
  /** Tell the account's open pages it is muted/banned until `until` (0 = free), so the message box shows it at once. */
  lockTo(uid, until) {
    for (const w of this.ctx.getWebSockets()) if ((w.deserializeAttachment() || {}).uid === uid) this.send(w, { t: "lock", until });
  }
  async countSoon() {
    if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + 4e3);
  }
  async alarm() {
    this.all({ t: "v", n: this.ctx.getWebSockets().length });
    const h = this.pslHot();
    if (h.n + ":" + h.c !== this.lastHot) { this.lastHot = h.n + ":" + h.c; this.all({ t: "psl", ...h }); }
    // a burst fades by itself once its readers are older than PSL_WIN: look again even if nobody connects or types
    if (h.n) await this.ctx.storage.setAlarm(Date.now() + 20e3);
  }
  /** A burst on one Poslovnik article: in the last PSL_WIN, at least PSL_MIN viewers opened the same article, they are at least
   *  PSL_SHARE of everyone watching, and at least PSL_FOCUS of everyone who opened any article then. Strict on purpose: a few
   *  people browsing must never pop it up for all; only a crowd that all looked up the same article at once (an MP just named it). */
  pslHot() {
    const c = new Map(), old = Date.now() - PSL_WIN, all = this.ctx.getWebSockets();
    let any = 0;
    for (const ws of all) {
      const a = ws.deserializeAttachment() || {};
      if (a.psl && a.pat > old) { any++; c.set(a.psl, (c.get(a.psl) || 0) + 1); }
    }
    let n = null, k = 0;
    for (const [x, v] of c) if (v > k) { n = x; k = v; }
    return k >= PSL_MIN && k >= all.length * PSL_SHARE && k >= any * PSL_FOCUS ? { n, c: k } : { n: null, c: 0 };
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/ws") {
      const net = "ip:" + ipNet(req.headers.get("cf-connecting-ip"));
      if (this.ctx.getWebSockets(net).length >= WS_PER_IP) return new Response("too many", { status: 429 });
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server, [net]);
      let user = null;
      try { user = JSON.parse(req.headers.get("x-user") || "null"); } catch (e) { }
      server.serializeAttachment({ uid: user?.id ?? null, last: 0, lastText: "" });
      // no history: a viewer sees the chat from the moment they join
      // ban: until when this account may not write (0 = may write); gone: messages hidden in the last 3 h, so a page that was closed
      // meanwhile drops them from its own saved copy of the chat
      const row = user ? await this.user(user.id).catch(() => null) : null, until = row ? untilMs(row.banned_until) : 0;
      const gone = this.q("SELECT id FROM msgs WHERE hidden>0 AND at>?", Date.now() - 3 * 36e5).map((r) => r.id);
      // a page that lost its connection (phone in the background) asks for what it missed: since = last message id it has; at most 50, from the last 10 min
      const since = +u.searchParams.get("since") | 0, missed = since > 0 ? this.q("SELECT * FROM msgs WHERE id>? AND hidden=0 AND at>? ORDER BY id LIMIT 50", since, Date.now() - 6e5).map((r) => this.pub(r)) : [];
      this.send(server, { t: "init", msgs: missed, v: this.ctx.getWebSockets().length, me: user ? { name: user.name, color: user.color } : null, psl: this.pslHot(), ban: until > Date.now() ? until : 0, gone });
      await this.countSoon();
      return new Response(null, { status: 101, webSocket: client });
    }
    if (u.pathname === "/count") return json({ n: this.ctx.getWebSockets().length });
    if (u.pathname === "/admin") {
      const rows = this.q("SELECT m.*, (SELECT COUNT(*) FROM reports r WHERE r.mid=m.id) rep FROM msgs m ORDER BY id DESC LIMIT 200");
      const bans = (await this.env.DB.prepare("SELECT id,name,email,banned_until until FROM users WHERE CAST(banned_until AS INTEGER)>? ORDER BY banned_until DESC").bind(Date.now()).all()).results;
      return json({ rows, bans, online: this.ctx.getWebSockets().length });
    }
    if (u.pathname === "/admin/hide") {
      const id = +u.searchParams.get("id"), on = u.searchParams.get("undo") ? 0 : 1;
      this.sql.exec("UPDATE msgs SET hidden=? WHERE id=?", on ? 2 : 0, id);
      if (on) this.all({ t: "del", ids: [id] });
      return json({ ok: true });
    }
    // Admin meni → Korisnici changed banned_until in D1 (admin.js userAct): lock the account's open pages; a ban also hides what it wrote
    if (u.pathname === "/admin/lock") {
      const b = +u.searchParams.get("uid"), until = +u.searchParams.get("until") || 0;
      if (!b) return json({ ok: false }, 400);
      this.lockTo(b, until);
      if (u.searchParams.get("ban")) {
        const ids = this.q("SELECT id FROM msgs WHERE uid=? AND hidden=0", b).map((x) => x.id);
        this.sql.exec("UPDATE msgs SET hidden=2 WHERE uid=? AND hidden=0", b);
        if (ids.length) this.all({ t: "del", ids });
      }
      return json({ ok: true });
    }
    if (u.pathname === "/admin/ban") {
      const b = +u.searchParams.get("uid"), h = +(u.searchParams.get("h") || 24);
      if (!b) return json({ ok: false }, 400);
      await this.banUser(b, h * 36e5);
      this.lockTo(b, h > 0 ? Date.now() + h * 36e5 : 0);
      if (h > 0) {
        const ids = this.q("SELECT id FROM msgs WHERE uid=? AND hidden=0 AND at>?", b, Date.now() - 864e5).map((r) => r.id);
        this.sql.exec("UPDATE msgs SET hidden=2 WHERE uid=? AND at>?", b, Date.now() - 864e5);
        if (ids.length) this.all({ t: "del", ids });
      }
      return json({ ok: true });
    }
    return new Response("not found", { status: 404 });
  }
  async webSocketMessage(ws, raw) {
    if (flood(ws)) { try { ws.close(1008, "flood"); } catch (e) { } return; }
    if (typeof raw !== "string" || raw.length > 2e3) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    let a = ws.deserializeAttachment() || {};
    if (m.t === "msg") {
      if (!a.uid) return this.send(ws, { t: "err", code: "login" });
      const me = await this.user(a.uid);
      if (!me) return this.send(ws, { t: "err", code: "login" });
      if (untilMs(me.banned_until) > Date.now()) return this.send(ws, { t: "err", code: "banned", until: untilMs(me.banned_until) });
      const x = String(m.x || "").replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g, " ").replace(/\s+/g, " ").trim();
      if (!x) return;
      if (x.length > CHAT_LEN) return this.send(ws, { t: "err", code: "long" });
      const now2 = Date.now(), day = bgDay(now2);
      a = ws.deserializeAttachment() || a; // another message may have gone through while D1 answered
      if (now2 - (a.last || 0) < CHAT_GAP) return this.send(ws, { t: "err", code: "fast" });
      if (x === a.lastText && now2 - a.last < 6e4) return this.send(ws, { t: "err", code: "dup" });
      const perMin = this.q("SELECT COUNT(*) n FROM msgs WHERE uid=? AND at>?", me.id, now2 - 6e4)[0].n;
      if (perMin >= 12) return this.send(ws, { t: "err", code: "fast" });
      if ((this.q(SENT_GET, me.id, day)[0]?.n || 0) >= DAY_MSG) return this.send(ws, { t: "err", code: "day" });
      const bad = checkText(x);
      if (bad) return this.send(ws, { t: "err", code: bad });
      const adm = await userAdmin(this.env, me).catch(() => null), mod = adm?.super || adm?.perms.includes("mod") ? 1 : 0;
      // Admin meni → Chat: write as the site. Never falls back to the writer's own name, and stores nothing that points to his account
      if (m.as === "app") {
        if (!adm?.perms.includes("chat")) return this.send(ws, { t: "err", code: "perm" });
        const row = this.q("INSERT INTO msgs(at,name,text,app) VALUES(?,?,?,1) RETURNING *", now2, APP_NAME, x)[0];
        this.sql.exec("DELETE FROM msgs WHERE id<?", row.id - CHAT_KEEP);
        ws.serializeAttachment({ ...a, last: now2, lastText: x });
        this.all({ t: "m", m: this.pub(row) });
        // id 0: not his account, so his own blocks don't decide who hears about it
        this.ctx.waitUntil(mentionPush(this.env, { id: 0 }, x, nameKey).catch(() => {}));
        return;
      }
      const rk = (await this.top3()).indexOf(me.id) + 1;
      const row = this.q("INSERT INTO msgs(at,name,text,color,uid,badge,moder,rk) VALUES(?,?,?,?,?,?,?,?) RETURNING *", now2, me.name, x, me.color, me.id, badgeLevel(me.watch_s), mod, rk || null)[0];
      this.sql.exec(SENT_ADD, me.id, day);
      this.sql.exec("DELETE FROM msgs WHERE id<?", row.id - CHAT_KEEP);
      // the profile's message counter (users.msg_n); a failed count never blocks the message
      this.ctx.waitUntil(this.env.DB.prepare(MSG_SQL).bind(me.id).run().catch(() => {}));
      // achievement "prva_poruka" (src/achievements.mjs): the first accepted message of an account; asked once per connection,
      // and only this socket hears about it (the page shows the pop-up and adds one "otključavanje")
      if (!a.a1) { a.a1 = 1; this.ctx.waitUntil(this.award(ws, me.id, "prva_poruka", now2)); }
      // "regularan_posetilac": one message per 45 min counts (regStep sets a.rn to when the next one can); the 1-minute hold here
      // only stops a burst of messages from all asking D1 while the first answer is on its way
      if (!a.rg && now2 >= (a.rn || 0)) { a.rn = now2 + 6e4; this.ctx.waitUntil(this.regStep(ws, me.id, now2)); }
      a.last = now2;
      a.lastText = x;
      ws.serializeAttachment(a);
      this.all({ t: "m", m: this.pub(row) });
      // push to the accounts this message @mentions, after everyone has it on screen
      const job = mentionPush(this.env, me, x, nameKey).catch(() => {});
      if (this.ctx.waitUntil) this.ctx.waitUntil(job);
      return;
    }
    if (m.t === "mod") return this.mod(ws, a, m);
    if (m.t === "report") {
      if (!a.uid) return this.send(ws, { t: "err", code: "login" });
      const id = +m.id, msg = this.q("SELECT uid,hidden,app FROM msgs WHERE id=?", id)[0];
      if (!msg || msg.hidden || msg.app || msg.uid === a.uid) return;
      // only Google accounts (trusted) that also watched an hour count (a few fresh Google accounts must not be able to hide or ban); the page shows "Prijavljeno" either way
      const rep = await this.user(a.uid);
      if (!trusted(rep) || (rep.watch_s || 0) < 3600 || untilMs(rep.banned_until) > Date.now()) return;
      this.sql.exec("INSERT OR IGNORE INTO reports(mid,rid,at) VALUES(?,?,?)", id, a.uid, Date.now());
      const n = this.q("SELECT COUNT(*) n FROM reports WHERE mid=?", id)[0].n;
      if (n >= REPORTS_TO_HIDE) {
        this.sql.exec("UPDATE msgs SET hidden=1 WHERE id=?", id);
        this.all({ t: "del", ids: [id] });
        const lost = this.q("SELECT COUNT(*) n FROM msgs WHERE uid=? AND hidden=1 AND at>?", msg.uid, Date.now() - 36e5)[0].n;
        // never an automatic ban for an admin (moderators, the owner): only a person bans them
        if (lost >= 3 && msg.uid && !await userAdmin(this.env, await this.user(msg.uid)).catch(() => null)) await this.banUser(msg.uid, 864e5);
      }
      this.sql.exec("DELETE FROM reports WHERE at<?", Date.now() - 7 * 864e5);
      return;
    }
    // which Poslovnik article this viewer reads (null: none); counted by pslHot
    if (m.t === "psl") {
      const n = m.n == null ? null : /^\d{1,3}$/.test(String(m.n)) ? String(m.n) : undefined;
      if (n === undefined || n === (a.psl ?? null)) return;
      ws.serializeAttachment({ ...a, psl: n, pat: Date.now() });
      return this.countSoon();
    }
    if (m.t === "ping") return this.send(ws, { t: "pong" });
  }
  /** Moderator actions from the chat: info / mute / ban / free on an account, del on a message. The rights are read fresh from D1
   *  on every call. Every change is one conditional UPDATE (only if it really changes something), so two moderators tapping at once
   *  (or a double tap) apply and log it once; an admin account can never be muted or banned from here. */
  async mod(ws, a, m) {
    const me = await this.user(a.uid), adm = me && await userAdmin(this.env, me).catch(() => null);
    if (!adm || !adm.perms.includes("mod")) return;
    const re = (o) => this.send(ws, { t: "mod", a: m.a, ...o });
    try {
      if (m.a === "del") {
        const id = +m.id, msg = this.q("SELECT uid,name,hidden,app FROM msgs WHERE id=?", id)[0];
        if (!msg) return re({ ok: false, err: "gone" });
        if (msg.hidden) return re({ ok: true, id });
        if (msg.app && !adm.perms.includes("chat")) return re({ ok: false, err: "admin" });
        const t = msg.uid && await this.user(msg.uid);
        if (t && t.id !== me.id && await userAdmin(this.env, t).catch(() => null) && !adm.super) return re({ ok: false, err: "admin" });
        if (!this.sql.exec("UPDATE msgs SET hidden=2 WHERE id=? AND hidden=0", id).rowsWritten) return re({ ok: true, id }); // another moderator was first
        this.all({ t: "del", ids: [id] });
        // the site's own message: not in Dnevnik, moderators would read there who writes them
        if (!msg.app) await modLog(this.env, me.name, msg.uid, msg.name, "del", 0);
        return re({ ok: true, id });
      }
      const uid = +m.uid, t = uid && uid !== me.id ? await this.user(uid) : null;
      if (!t) return re({ ok: false, err: "bad", uid });
      const tadm = await userAdmin(this.env, t).catch(() => null), now = Date.now();
      if (m.a === "info") {
        await modLogTable(this.env);
        const h = (await this.env.DB.prepare("SELECT at,mname,act,until FROM mod_log WHERE uid=? AND act!='del' ORDER BY id DESC LIMIT 6").bind(uid).all()).results;
        const n = (await this.env.DB.prepare("SELECT COUNT(*) n FROM mod_log WHERE uid=? AND act IN ('mute','ban')").bind(uid).first()).n;
        return re({ ok: true, uid, until: Math.max(untilMs(t.banned_until), 0), adm: tadm ? 1 : 0, n, h });
      }
      if (tadm) return re({ ok: false, err: "admin", uid });
      let until, r;
      if (m.a === "mute") {
        const min = MUTE_MIN.includes(+m.min) ? +m.min : 0;
        if (!min) return re({ ok: false, err: "bad", uid });
        until = now + min * 6e4;
      } else if (m.a === "ban") until = BAN_FOREVER;
      else if (m.a === "free") {
        if (await modFree(this.env, uid)) { await modLog(this.env, me.name, uid, t.name, "free", 0); this.lockTo(uid, 0); }
        return re({ ok: true, uid, until: 0 });
      } else return;
      r = await this.env.DB.prepare(RAISE_SQL).bind(until, uid).run();
      if (!r.meta.changes) return re({ ok: true, uid, until: untilMs(t.banned_until), same: 1 });
      await modLog(this.env, me.name, uid, t.name, m.a, m.a === "ban" ? 0 : until);
      this.lockTo(uid, until);
      if (m.a === "ban") {
        // a ban removes everything the person wrote (all messages the room still has), for everyone watching
        const ids = this.q("SELECT id FROM msgs WHERE uid=? AND hidden=0", uid).map((x) => x.id);
        this.sql.exec("UPDATE msgs SET hidden=2 WHERE uid=? AND hidden=0", uid);
        if (ids.length) this.all({ t: "del", ids });
      }
      return re({ ok: true, uid, until });
    } catch (e) {
      return re({ ok: false, err: "net" });
    }
  }
  async webSocketClose(ws, code) {
    try {
      ws.close(code === 1005 ? 1e3 : code, "bye");
    } catch (e) {
    }
    await this.countSoon();
  }
  async webSocketError(ws) {
    await this.countSoon();
  }
};
function chatAdminPage(d, key) {
  const k = encodeURIComponent(key), t = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString().slice(5, 16).replace("T", " "), "t");
  const rows = d.rows.map((r) => "<tr" + (r.hidden ? ' style="opacity:.45"' : "") + "><td>" + t(r.at) + "</td><td><b>" + esc(r.name) + "</b></td><td>" + esc(r.text) + "</td><td>" + (r.rep || "") + "</td><td>" + (r.hidden ? '<a href="/admin/chat/hide?id=' + r.id + "&undo=1&key=" + k + '">vrati</a>' : '<a href="/admin/chat/hide?id=' + r.id + "&key=" + k + '">sakrij</a>') + ' \xB7 <a href="/admin/chat/ban?uid=' + r.uid + "&h=24&key=" + k + '">ban 24h</a> \xB7 <a href="/admin/chat/ban?uid=' + r.uid + "&h=720&key=" + k + '">30 dana</a></td></tr>').join("");
  const bans = d.bans.map((b) => "<li><b>" + esc(b.name) + "</b> (" + esc(b.email) + ") do " + t(untilMs(b.until)) + ' <a href="/admin/chat/ban?uid=' + b.id + "&h=0&key=" + k + '">skini</a></li>').join("");
  return adminPage("Razgovor", "<p>Na sajtu: " + d.online + "</p>" + (bans ? "<h3>Banovani</h3><ul>" + bans + "</ul>" : "") + '<table cellpadding=6 style="border-collapse:collapse;font-size:14px"><tr><th>Vreme</th><th>Ime</th><th>Poruka</th><th>Prijave</th><th></th></tr>' + rows + "</table>", 30);
}
__name(chatAdminPage, "chatAdminPage");
// one room per broadcast: "main" is the plenary (as before), a committee stream's key (from /api/live/streams) its own room
const roomOf = (u) => { const r = u.searchParams.get("room") || ""; return /^[\w-]{3,40}$/.test(r) && r !== "main" ? "r:" + r : "main"; };
// GET /api/chat/count?rooms=a,b: viewers in each broadcast's room (the stream picker shows them)
async function roomCounts(env, u) {
  const rooms = [...new Set((u.searchParams.get("rooms") || "").split(",").filter((r) => /^[\w-]{3,40}$/.test(r)))].slice(0, 8);
  const n = await Promise.all(rooms.map(async (r) => { try { if (r !== "main" && !await knownKey(env, r)) return 0; return (await (await env.CHAT.get(env.CHAT.idFromName(r === "main" ? "main" : "r:" + r)).fetch("https://room/count")).json()).n; } catch (e) { return null; } }));
  return new Response(JSON.stringify(Object.fromEntries(rooms.map((r, i) => [r, n[i]]))), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=15" } });
}
async function chatRoute(req, env, u) {
  const room = roomOf(u);
  if (room !== "main" && !await knownKey(env, room.slice(2))) return new Response("no such room", { status: 404 });
  const stub = env.CHAT.get(env.CHAT.idFromName(room));
  const h = new Headers(req.headers);
  h.delete("x-user");
  if (u.pathname === "/api/chat") {
    const user = await currentUser(req, env).catch(() => null);
    if (user) h.set("x-user", JSON.stringify({ id: user.id, name: user.name, color: user.color }));
  }
  return stub.fetch(new Request(new URL(u.pathname === "/api/chat" ? "/ws" + (+u.searchParams.get("since") > 0 ? "?since=" + (+u.searchParams.get("since") | 0) : "") : u.pathname.replace("/admin/chat", "/admin") + u.search, u.origin), { headers: h }));
}
__name(chatRoute, "chatRoute");
// home-screen app (Android/Chrome install; iOS uses the apple-touch-icon and meta tags in index.html)
var MANIFEST = JSON.stringify({
  id: "/", name: "skupština.app", short_name: "Skupština", lang: "sr-Latn", start_url: "/", scope: "/", display: "standalone",
  background_color: "#f5f5f2", theme_color: "#f5f5f2",
  description: "Narodna skupština uživo: prenos sednica, poslanici i statistika.",
  icons: [
    { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    { src: "/favicon.svg?v=2", sizes: "any", type: "image/svg+xml" }
  ]
});
// service worker: shows pushed notifications (src/push.mjs) and the page's own, opens the site on a tap; no fetch handler,
// so it never caches or intercepts anything
var SW = 'self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(d.t||"Skupština app",{body:d.b||"",tag:d.tag,icon:"/icons/icon-192.png?v=2",badge:"/icons/badge-96.png?v=1",data:{url:d.url||"/"}}))});self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||"/";e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>l.length?l[0].focus():clients.openWindow(u)))});';
// Poslovnik burst (pslHot): how many, what share of the viewers, and how one-sided, within how long
const PSL_MIN = 4, PSL_SHARE = 0.03, PSL_FOCUS = 0.6, PSL_WIN = 90e3;
var worker_default = {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    if (u.hostname.startsWith("www.")) return Response.redirect("https://" + u.hostname.slice(4) + p + u.search, 301);
    try {
      if (p.startsWith("/fonts/")) return fonts(req, ctx, p.slice(7));
      if (p.startsWith("/a/")) {
        // the "coming soon" tiles, then the catalogue (src/avatars.mjs): a locked one stays a surprise until the first account
        // opens it (never cached while it is closed); an off one still shows for whoever has it on
        const id = p.endsWith(".png") ? p.slice(3, -4) : "", no = () => new Response("not found", { status: 404, headers: { "cache-control": "no-store" } });
        const c = id.startsWith("uskoro-") ? { state: "free" } : (await avCatalog(env)).find((x) => x.id === id);
        if (!c) return no();
        if (c.state === "locked" && !(await env.DB.prepare("SELECT 1 FROM unl WHERE av=? LIMIT 1").bind(id).first().catch(() => null))) return no();
        const bytes = await avPng(env, id);
        if (!bytes) return no();
        return new Response(bytes, { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
      }
      // the avatar draw's sounds (assets/sounds, js/20-chat.js "achievements")
      if (p.startsWith("/s/") && p.endsWith(".mp3") && Object.hasOwn(SOUND_FILES, p.slice(3, -4)))
        return new Response(Uint8Array.from(atob(SOUND_FILES[p.slice(3, -4)]), (c) => c.charCodeAt(0)), { headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=604800" } });
      if (p === "/manifest.webmanifest") return H(MANIFEST, "application/manifest+json", { "cache-control": "no-cache" });
      // /apple-touch-icon*.png at the root too: iOS asks there no matter what the page links
      if (p === "/favicon.ico" || p === "/favicon.svg" || p === "/og.png" || p.startsWith("/icons/") || p.startsWith("/apple-touch-icon")) {
        const f = p === "/favicon.ico" ? "favicon-32.png" : p.startsWith("/apple-touch-icon") ? "apple-touch-icon.png" : p.slice(p.lastIndexOf("/") + 1);
        if (!Object.hasOwn(ICON_FILES, f)) return new Response("not found", { status: 404 });
        const bytes = Uint8Array.from(atob(ICON_FILES[f]), (c) => c.charCodeAt(0));
        return new Response(bytes, { headers: { "content-type": f.endsWith(".svg") ? "image/svg+xml" : "image/png", "cache-control": "public, max-age=86400" } });
      }
      if (p.startsWith("/p/")) {
        if (!/^\/p\/\d{1,9}$/.test(p)) return new Response("not found", { status: 404 });
        const id = parseInt(p.slice(3));
        return await cached(req, ctx, 86400, async () => {
          const row = await env.DB.prepare("SELECT type,bytes FROM photos WHERE id=?").bind(id).first();
          if (!row) return new Response("not found", { status: 404 });
          return new Response(new Uint8Array(row.bytes), { headers: { "content-type": row.type } });
        });
      }
      // the Rules of Procedure, from the Assembly's page (scripts/poslovnik.py); the page loads it when it first needs an article
      if (p === "/poslovnik.json") return new Response(POSLOVNIK_JSON, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=3600" } });
      if (p === "/api/mps") return await cached(req, ctx, 60, async () => json(await mpsJson(env)));
      if (p === "/api/seats") return seatsJson(req, env, ctx);
      if (p === "/api/izvori") return await cached(req, ctx, 60, async () => json({ text: await getState(env, "izvori") || "" }));
      if (p === "/api/novosti") return await cached(req, ctx, 60, async () => json({ items: await novList(env) }));
      if (p === "/api/version") return json({ v: PAGE_HASH });
      if (p === "/api/live/speakers") return json({ segments: [] });
      if (p === "/api/arhiva/potvrde") return await arhivaRoute(req, env, u, p);
      if (p === "/api/arhiva" || p === "/api/arhiva/day") return await cached(req, ctx, 60, () => arhivaRoute(req, env, u, p), p === "/api/arhiva/day" ? ["d"] : []);
      if (p === "/api/trazi") return await cached(req, ctx, 60, () => traziRoute(env, u), ["q"]);
      if (p === "/api/kanal") return await cached(req, ctx, 60, () => kanalRoute(req, env, u));
      if (p === "/api/next") return await cached(req, ctx, 60, () => nextRoute(env));
      if (p === "/api/live/streams") return await cached(req, ctx, 10, () => streamsRoute(env));
      if (p === "/api/live/info") return await cached(req, ctx, 60, () => liveInfoRoute(env, u.searchParams.get("k")), ["k"]);
      if (p.startsWith("/api/rec/")) return await recRoute(req, env, ctx, p);
      if (p === "/api/plog" && req.method === "POST") return await plogRoute(req, env);
      if (p === "/api/najave") return await cached(req, ctx, 120, () => najaveRoute(env));
      if (p === "/api/odbori") return await cached(req, ctx, 300, () => odboriRoute(env));
      if (p === "/api/promene") return await cached(req, ctx, 300, () => promeneRoute(env));
      if (p === "/api/odbori/arhiva") return await cached(req, ctx, 60, () => odbArhiva(env));
      if (p === "/api/odbori/sednica") return await cached(req, ctx, 60, () => odbSednica(env, u.searchParams.get("id")), ["id"]);
      if (p === "/api/chat/count") return await cached(req, ctx, 15, () => roomCounts(env, u), ["rooms"]);
      if (p === "/api/push") return await pushRoute(req, env, (await currentUser(req, env).catch(() => null))?.id);
      if (p === "/sw.js") return H(SW, "text/javascript; charset=utf-8", { "cache-control": "no-cache" });
      if (p === "/api/contact" && req.method === "POST") return contact(req, env);
      if (p === "/api/odgovor") {
        if (req.method === "POST" && (req.headers.get("origin") || u.origin) !== u.origin) return json({ ok: false }, 403);
        return await odgovorRoute(req, env, await currentUser(req, env).catch(() => null));
      }
      if (p === "/api/chat") {
        if (req.headers.get("upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
        const o = req.headers.get("origin") || "";
        if (o && !/^https:\/\/(www\.)?skupstina\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return new Response("no", { status: 403 });
        return chatRoute(req, env, u);
      }
      if (p === "/robots.txt") return H("User-agent: *\nAllow: /\n", "text/plain");
      // where security filters and researchers report a problem (RFC 9116); Expires must be moved forward once a year
      if (p === "/.well-known/security.txt") return H("Contact: https://skupstina.app/#kontakt\nExpires: 2027-12-01T00:00:00.000Z\nPreferred-Languages: sr, en\nCanonical: https://skupstina.app/.well-known/security.txt\n", "text/plain; charset=utf-8");
      if (p.startsWith("/api/auth/")) return await authRoute(req, env, u, p, checkName);
      if (p === "/admin/sala" || p === "/admin/moderator" || p.startsWith("/admin/api/")) {
        const r = await adminRoute(req, env, u, p);
        if (r) return r;
      }
      if (p.startsWith("/admin/")) {
        if (!env.ADMIN_KEY || u.searchParams.get("key") !== env.ADMIN_KEY) return new Response("no", { status: 403 });
        if (p === "/admin/import-mps") {
          let started = "";
          const q0 = await getState(env, "mps_queue");
          if (u.searchParams.get("restart") || (!q0 || q0 === "[]") && !await getState(env, "mps_done")) started = "<p>List: " + await importList(env) + " MPs</p>";
          const r = await mpBatch(env);
          const next = r.left ? "/admin/import-mps?key=" + encodeURIComponent(env.ADMIN_KEY) : null;
          return adminPage("MP import", started + "<p>Batch: " + r.done + ", left: " + r.left + "</p><pre>" + esc(r.errs.join("\n")) + "</pre>" + (next ? "<p>continuing</p>" : "<p><b>Done.</b></p>"), next ? "1;url=" + next : 0);
        }
        if (p === "/admin/chat") return chatAdminPage(await (await chatRoute(req, env, u)).json(), env.ADMIN_KEY);
        if (p === "/admin/chat/hide" || p === "/admin/chat/ban") {
          await chatRoute(req, env, u);
          return Response.redirect(u.origin + "/admin/chat?key=" + encodeURIComponent(env.ADMIN_KEY), 302);
        }
        if (p === "/admin/import-lead") return json(await importLeadership(env));
        if (p === "/admin/status") {
          const a = await env.DB.prepare("SELECT COUNT(*) n, SUM(name_lat IS NOT NULL) named, (SELECT COUNT(*) FROM photos) photos FROM mps WHERE active=1").first();
          const l = await env.DB.prepare("SELECT at,job,msg FROM import_log ORDER BY id DESC LIMIT 15").all();
          const m = await env.DB.prepare("SELECT COUNT(*) n FROM messages").first();
          return adminPage("Status", "<pre>" + JSON.stringify({ ...a, messages: m.n }, null, 1) + "</pre><pre>" + esc(l.results.map((x) => x.at + " " + x.job + " " + x.msg).join("\n")) + "</pre><pre>" + esc(plogText(await plogState(env))) + "</pre>");
        }
      }
      if (p === "/" || p === "/index.html") return await page(env, ctx, req);
      return new Response("Nije prona\u0111eno", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    } catch (e) {
      ctx.waitUntil(log(env, "error", p + " " + (e.stack || e)));
      return new Response("Gre\u0161ka", { status: 500 });
    }
  },
  async scheduled(ev, env, ctx) {
    // once a day (the 10-minute run at 03:00 UTC): old import logs and contact messages go
    if (ev.cron !== "* * * * *" && new Date(ev.scheduledTime).toISOString().slice(11, 15) === "03:0") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM import_log WHERE at<?").bind(new Date(Date.now() - 30 * 864e5).toISOString()),
        env.DB.prepare("DELETE FROM messages WHERE at<?").bind(new Date(Date.now() - 180 * 864e5).toISOString()),
      ]).catch(() => {});
    }
    // every minute: only the "Skupština je uživo" check, and only 8:30-14:00 Belgrade time (the 10-minute run does it otherwise)
    if (ev.cron === "* * * * *") {
      if (pushWindow()) try { const r = await pushCron(env); if (r) await log(env, "push", r); } catch (e) { await log(env, "push", "failed: " + e.message); }
      try { const r = await streamsCron(env); if (r) await log(env, "streams", r); } catch (e) { await log(env, "streams", "failed: " + e.message); }
      // the "Novo" announcement (src/novo.mjs), a batch a minute until every device has it
      try { const n = await announcePush(env); if (n) await log(env, "push", "novo " + n); } catch (e) { await log(env, "push", "novo failed: " + e.message); }
      return;
    }
    if (!pushWindow()) try { const r = await pushCron(env); if (r) await log(env, "push", r); } catch (e) { await log(env, "push", "failed: " + e.message); }
    try {
      await arhivaCron(env);
    } catch (e) {
      await log(env, "arhiva", "cron failed: " + e.message);
    }
    try {
      const k = await kanalCron(env);
      if (k) await log(env, "kanal", k);
    } catch (e) {
      await log(env, "kanal", "failed: " + e.message);
    }
    try {
      const n = await arhivaImport(env);
      if (n) await log(env, "arhiva", "imported " + n + " day(s) from skupstina.live");
    } catch (e) {
      await log(env, "arhiva", "import failed: " + e.message);
    }
    // Pretraga: new or changed days → ar_sp (src/trazi.mjs), then the followed words said on a new day
    try {
      const r = await spSync(env);
      if (r) await log(env, "trazi", r);
      const w = await wordPush(env);
      if (w) await log(env, "push", w);
    } catch (e) {
      await log(env, "trazi", "failed: " + e.message);
    }
    try {
      const v = await vnCron(env);
      if (v) await log(env, "arhiva", v);
    } catch (e) {
      await log(env, "arhiva", "videonet failed: " + e.message);
    }
    try {
      await odboriCron(env);
    } catch (e) {
      await log(env, "odbori", "failed: " + e.message);
    }
    try {
      const m = await mandatiSync(env);
      if (m) await log(env, "mandati", m);
    } catch (e) {
      await log(env, "mandati", "failed: " + e.message);
    }
    try {
      const b = await beleskeCron(env);
      if (b) await log(env, "beleske", b);
    } catch (e) {
      await log(env, "beleske", "failed: " + e.message);
    }
    // before the list: reading 250 profiles takes longer than the 3 h between two lists, so after them its turn never came
    const la = await getState(env, "lead_at");
    if (!la || Date.now() - Date.parse(la) > 6 * 36e5) {
      try {
        await importLeadership(env);
        return;
      } catch (e) {
        await log(env, "lead", "failed: " + e.message);
      }
    }
    const q = await getState(env, "mps_queue");
    const last = await getState(env, "mps_list_at");
    if ((!q || q === "[]") && (!last || Date.now() - Date.parse(last) > 3 * 36e5)) {
      try {
        await importList(env);
      } catch (e) {
        await log(env, "mps", "list failed: " + e.message);
      }
      return;
    }
    if (q && q !== "[]") {
      await mpBatch(env);
      return;
    }
  }
};
export {
  ChatRoom,
  StreamRec,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
