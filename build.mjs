// Joins src/page/ back into one page: src/generated/index.html (+ a short content hash),
// and the admin seat editor with the shared seat plan: src/generated/sala.html.
// Runs automatically before `wrangler deploy` / `wrangler dev` (see "build" in wrangler.jsonc).
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { BADGE_H } from "./src/badges.mjs";
import { COLORS } from "./src/colors.mjs";
import { NOVO } from "./src/novo.mjs";

const dir = new URL("./src/page/", import.meta.url);
const read = (p) => readFileSync(new URL(p, dir), "utf8");
const all = (sub) => readdirSync(new URL(sub + "/", dir)).filter((f) => !f.startsWith(".")).sort().map((f) => read(`${sub}/${f}`)).join("");

// avatars that come with the code (the catalogue, src/avatars.mjs + src/avcat.js, adds the ones uploaded in Admin meni → Avatari):
// assets/avatars/64 = free, assets/avatars/locked = opened one by one with achievements (src/achievements.mjs); the file name is
// the id; Admin meni can change either state. assets/avatars/uskoro holds the "coming soon" tiles and the empty avatar.
// The page gets its list from /api/auth/me; the Worker serves them at /a/<id>.png (a locked one only once someone opened it).
const av = new URL("./assets/avatars/", import.meta.url);
const pngs = (sub) => readdirSync(new URL(sub + "/", av)).filter((f) => f.endsWith(".png")).sort().map((f) => f.slice(0, -4));
const AV_IDS = pngs("64"), AV_LOCKED = pngs("locked"), AV_SOON = pngs("uskoro").filter((n) => n !== "prazno");
const avFiles = Object.fromEntries([
  ...AV_IDS.map((n) => [n, readFileSync(new URL(`64/${n}.png`, av)).toString("base64")]),
  ...AV_LOCKED.map((n) => [n, readFileSync(new URL(`locked/${n}.png`, av)).toString("base64")]),
  ...pngs("uskoro").map((n) => ["uskoro-" + n, readFileSync(new URL(`uskoro/${n}.png`, av)).toString("base64")]),
]);


let html = read("index.html");
html = html.replace("/*@css*/", () => all("css"));
html = html.replace(/<!--@html ([\w-]+)-->/g, (_, n) => read(`html/${n}.html`));
html = html.replace("/*@js*/", () => all("js"));
html = html.replace("/*@soon*/[]", () => JSON.stringify(AV_SOON));
// watching badges: the page gets the same hour thresholds the Worker uses (src/badges.mjs)
if (!html.includes("/*@badgeh*/[]")) throw new Error("badge marker /*@badgeh*/[] is missing (js/19-badges.js)");
html = html.replace("/*@badgeh*/[]", () => JSON.stringify(BADGE_H));
// chat name colours: the CSS rules and the unlock functions come from src/colors.mjs (the same file auth.js checks with)
if (!html.includes("/*@ucolors*/") || !html.includes("/*@colors*/")) throw new Error("colour markers /*@ucolors*/ (css/96-auth.css) or /*@colors*/ (js/20-chat.js) are missing");
html = html.replace("/*@ucolors*/", () => COLORS.map(([l], n) => `.u${n},#msgs .u${n}{color:${l}}`).join("") + "\n" + COLORS.map(([, d], n) => `:root[data-mode=dark] .u${n},:root[data-mode=dark] #msgs .u${n}{color:${d}}`).join("") + "\n");
html = html.replace("/*@colors*/", () => readFileSync(new URL("./src/colors.mjs", import.meta.url), "utf8").replace(/^\/\/.*\n/gm, "").replace(/\s*\/\/ .*$/gm, "").replace(/^export /gm, ""));
// live/offline rule, chat mentions, the committee player's seek/native-HLS decisions, player tap zones and the "when was it" words (kada): the same files the tests check (test/), pasted as plain functions
for (const k of ["livestate", "mention", "seekplan", "tapzones", "kada", "arseen", "tura", "instalacija"]) {
  if (!html.includes(`/*@${k}*/`)) throw new Error(`marker /*@${k}*/ is missing`);
  html = html.replace(`/*@${k}*/`, () => readFileSync(new URL(`./src/${k}.mjs`, import.meta.url), "utf8").replace(/^\/\/.*\n/gm, "").replace(/^export /gm, ""));
}
// "Novo" in the Info pop-up: the same announcement the Worker pushes (src/novo.mjs), without the push texts
if (!html.includes("/*@novo*/null")) throw new Error("marker /*@novo*/null is missing (js/25-info.js)");
html = html.replace("/*@novo*/null", () => JSON.stringify({ id: NOVO.id, title: NOVO.title, items: NOVO.items }));
if (/\/\*@(css|js|avatars|soon|locked|badgeh|ucolors|colors|livestate|mention|seekplan|tapzones|kada|arseen|tura|instalacija|novo)\*\/|<!--@html /.test(html)) throw new Error("unfilled include marker");
if (!html.includes("/*MPS*/[]")) throw new Error("MP data placeholder /*MPS*/[] is missing");

const out = new URL("./src/generated/", import.meta.url);
mkdirSync(out, { recursive: true });
// write only what changed: `wrangler dev` watches src/, so rewriting the same files would rebuild forever
const put = (f, x) => { try { if (readFileSync(f, "utf8") === x) return; } catch {} writeFileSync(f, x); };
// the page knows its own version (98-update.js compares it with /api/version to pick up a new deploy)
if (!html.includes('"/*@ver*/"')) throw new Error("version marker \"/*@ver*/\" is missing");
const hash = createHash("sha1").update(html).digest("hex").slice(0, 10);
html = html.replace('"/*@ver*/"', JSON.stringify(hash));
put(new URL("index.html", out), html);
put(new URL("version.js", out), `export default ${JSON.stringify(hash)};\n`);
// logo files (assets/icons, drawn by scripts/icons.py): favicon, home-screen icons, link preview image
const ic = new URL("./assets/icons/", import.meta.url);
const icons = Object.fromEntries(readdirSync(ic).filter((f) => /\.(png|svg)$/.test(f)).sort().map((f) => [f, readFileSync(new URL(f, ic)).toString("base64")]));
put(new URL("icons.js", out), `// built from assets/icons by build.mjs\nexport const ICON_FILES = ${JSON.stringify(icons)};\n`);
put(new URL("avatars.js", out), `// built from assets/avatars by build.mjs\nexport const BUILTIN = ${JSON.stringify([...AV_IDS.map((id) => ({ id, state: "free" })), ...AV_LOCKED.map((id) => ({ id, state: "locked" }))])};\nexport const AVATAR_FILES = ${JSON.stringify(avFiles)};\n`);
// sounds (assets/sounds/*.mp3, the .wav originals in assets/sounds/src): served by the Worker at /s/<name>.mp3
const snd = new URL("./assets/sounds/", import.meta.url);
const sounds = Object.fromEntries(readdirSync(snd).filter((f) => f.endsWith(".mp3")).sort().map((f) => [f.slice(0, -4), readFileSync(new URL(f, snd)).toString("base64")]));
put(new URL("sounds.js", out), `// built from assets/sounds by build.mjs\nexport const SOUND_FILES = ${JSON.stringify(sounds)};\n`);
// the admin seat editor shares the seat plan with the page (src/page/js/28-seatplan.js), so both show the same seats
let sala = readFileSync(new URL("./src/admin/sala.html", import.meta.url), "utf8");
if (!sala.includes("/*@seatplan*/")) throw new Error("seat plan marker /*@seatplan*/ is missing in src/admin/sala.html");
sala = sala.replace("/*@seatplan*/", () => read("js/28-seatplan.js"));
put(new URL("sala.html", out), sala);
console.log(`page built: ${html.length} chars, ${hash}`);
