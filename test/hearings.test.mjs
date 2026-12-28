import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { classify, topicOf, topicIn, hearingOf, decidedBy, parseHearing, parseHearingList, parseGuests, hearingWords, sessFor } from "../src/odbori-parse.mjs";
import { docParas } from "../src/doc-parse.mjs";

// the channel's label on 28.12.2026: only the topic, no committee
const LABEL = "javno slušanje: Primena propisa, bezbednosni i drugi rizici u zaštiti javnog interesa u vezi sa postavljanjem kampa u Pionirskom parku tzv. „Ćacilendu“ u periodu od 6. marta 2025. godine do 25. oktobra 2026. godine 28.12.2026. u 15.00 časova";
const TOPIC = "Primena propisa, bezbednosni i drugi rizici u zaštiti javnog interesa u vezi sa postavljanjem kampa u Pionirskom parku tzv. „Ćacilendu“ u periodu od 6. marta 2025. godine do 25. oktobra 2026. godine";
// a .doc made for this test in the form of the Assembly's hearing decisions (letterhead broken over two lines)
const DOC = readFileSync(new URL("./fixtures/hearing.doc", import.meta.url));
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

test("topicOf: calendar, channel, report and numbered hearings", () => {
  assert.equal(topicOf(LABEL), TOPIC);
  assert.equal(topicOf("Održano javno slušanje na temu: Međunarodna specijalizovana izložba EKSPO 2027 – preuzete obaveze"), "Međunarodna specijalizovana izložba EKSPO 2027 – preuzete obaveze");
  assert.equal(topicOf("Peto javno slušanje Odbora za pravosuđe na temu „Predstavljanje Predloga zakona“"), "Predstavljanje Predloga zakona");
  assert.equal(topicOf("Осмо јавно слушање Одбора за правосуђе државну управу и локалну самоуправу у Београду 21.08.2026."), null);
});
test("a topic that sounds like a committee is not the organiser", () => {
  assert.equal(classify("javno slušanje: Zaštita životne sredine 12.01.2027.").body, null);
  assert.equal(classify("Javno slušanje Odbora za kulturu i informisanje: Finansije medija 12.01.2027.").body, 166);
  assert.equal(classify("Осмо јавно слушање Одбора за правосуђе државну управу 21.08.2026.").body, 175);
});
test(".doc: paragraphs and the organiser from the letterhead, not a committee mentioned later", () => {
  const p = docParas(ab(DOC));
  assert.equal(p[0], "РЕПУБЛИКА СРБИЈА");
  assert.ok(p.some((x) => x.includes("Đ š ž")));
  assert.equal(parseHearing(p).body, 177);
});
test(".doc: a broken file is an error, never a hang", () => {
  assert.throws(() => docParas(new Uint8Array(3000).buffer));
  for (let i = 600; i < DOC.length; i += 1531) { const c = new Uint8Array(DOC); c.fill(1, i, i + 64); try { docParas(c.buffer); } catch (e) { /* fine */ } }
});
test("who decided; which hearing; no guessing", () => {
  const r = [{ body: 177, text: "Odbor je doneo Odluku o organizovanju javnog slušanja na temu " + TOPIC }, { body: 166, text: "Odluka o javnom slušanju o izložbi EKSPO" }];
  assert.equal(decidedBy(r, TOPIC), 177);
  assert.equal(decidedBy([{ body: 177, text: "doneli Odluku o organizovanju javnog slušanja." }], TOPIC), null);
  assert.equal(hearingOf([{ title: LABEL }, { title: "javno slušanje: EKSPO 2027 preuzete obaveze" }], TOPIC).title, LABEL);
  assert.equal(hearingOf([{ title: LABEL }], "Nešto sasvim deseto o poljoprivredi"), null);
  assert.ok(topicIn(TOPIC, TOPIC) === 1);
});
test("a hearing and a sitting of one committee on one day are two cards", () => {
  const rows = [{ id: "177-2026-12-28-0", body: 177, date: "2026-12-28", ord: null, kind: "sednica" }];
  assert.equal(sessFor(rows, 177, "2026-12-28", null, "javno"), "177-2026-12-28-js");
  assert.equal(sessFor(rows, 177, "2026-12-28", 6, "sednica"), "177-2026-12-28-0");
});

// ---- the real cron functions against SQLite, with the Assembly and the broadcaster faked ----
function fakeEnv() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE import_state(k TEXT PRIMARY KEY, v TEXT); CREATE TABLE import_log(at TEXT, job TEXT, msg TEXT); CREATE TABLE mps(id INTEGER, name_lat TEXT, active INTEGER, electoral_list TEXT); CREATE TABLE yt_video(id TEXT, title TEXT, dur_s INTEGER, published_at TEXT, gone INTEGER, kind TEXT)");
  const prep = (q, a = []) => ({ bind: (...x) => prep(q, x), run: async () => db.prepare(q).run(...a), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }) });
  return { db, DB: { prepare: (q) => prep(q), batch: async (l) => { for (const s of l) await s.run(); } } };
}
test("a hearing on air: topic at once, the committee from the .doc, then the archive card; the room key never changes", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-12T14:05:00Z") });
  const L = LABEL.replace("28.12.2026", "12.01.2027");
  const { najaveCron, streamsCron, streamsRoute, liveInfoRoute, najaveRoute, ensure } = await import("../src/odbori.js");
  const env = fakeEnv(); let seq = 0, docUp = false;
  t.mock.method(globalThis, "fetch", async (u) => {
    u = String(u);
    if (u.includes("nsrsSvi")) return new Response(`<div class="styleJS1">${L}</div>`);
    if (u.includes("xlcdn")) return new Response(u.includes("nsSlus&") || u.endsWith("file=nsSlus") ? 'cb({"data":"https:\\/\\/x.test\\/a.m3u8"})' : 'cb({"data":"https:\\/\\/x.test\\/VDO-X-404.m3u8"})');
    if (u.includes("x.test")) return new Response(`#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:${++seq}\n#EXTINF:4,\ns${seq}.ts\n`);
    if (u.includes("calendar_small")) return new Response(u.includes("2027-01-12") ? `<ul><li class=""><p><span class="date">15.00 -</span><a href="/upload/n.doc">${L.replace(/ 12\.01\.2027.*/, "")} (Dom Narodne skupštine, mala sala)</a></p></li></ul>` : "<ul></ul>");
    if (u.endsWith("/upload/n.doc")) { if (!docUp) throw new Error("not yet"); return new Response(DOC); }
    throw new Error("unexpected " + u);
  });
  await ensure(env);
  const step = async () => { t.mock.timers.tick(60e3); await streamsCron(env); return (await (await streamsRoute(env)).json()).streams[0]; };
  await step(); let s = await step();
  assert.equal(s.kind, "javno"); assert.equal(s.b, null); assert.equal(s.tp, TOPIC); // nothing announced yet: the topic, no guess
  const key = s.k;
  docUp = true; await najaveCron(env);
  s = await step();
  assert.equal(s.b, 177); assert.equal(s.k, key); assert.ok(s.ev);
  const row = env.db.prepare("SELECT * FROM odb_sess").all();
  assert.equal(row.length, 1); assert.equal(row[0].id, "177-2027-01-12-js"); assert.equal(row[0].kind, "javno");
  const rec = JSON.parse(env.db.prepare("SELECT v FROM import_state WHERE k='odb_rec'").get().v);
  assert.equal(rec[0].k, key); assert.equal(rec[0].sess, row[0].id);
  const inf = await (await liveInfoRoute(env, key)).json();
  assert.equal(inf.tp, TOPIC); assert.equal(inf.t, "15:00"); assert.equal(inf.r, "mala sala"); assert.equal(inf.b, 177);
  assert.ok(inf.l.some((x) => x.startsWith("Učesnici"))); assert.ok(!inf.l.some((x) => /REPUBLIKA/.test(x)));
  assert.equal((await liveInfoRoute(env, "nema")).status, 404);
  const n = (await (await najaveRoute(env)).json()).items[0];
  assert.equal(n.b, 177); assert.equal(n.tp, TOPIC);
  t.mock.timers.tick(26 * 60e3); await najaveCron(env); // the calendar is read again: the organiser stays
  assert.equal(env.db.prepare("SELECT body FROM odb_event").get().body, 177);
});

test("hearings page: found by the report's name whatever the markup; the day is left to the report", () => {
  const L = parseHearingList(`<li><a href="/a.doc">najava</a><p>28.12.2026.</p></li><li><a href="/Odr%C5%BEano_javno_slu%C5%A1anje.54466.941.html">Održano javno slušanje na temu: EKSPO</a><p>četvrtak, 17. decembar 2026.</p></li><li><a title="Održano Osmo javno slušanje" href="/x.53874.941.html"><img></a></li><a href="/x.1.941.html">Peta sednica</a>`);
  assert.deepEqual(L.map((x) => [x.page, x.date]), [[54466, null], [53874, null]]);
});
test("the hearings page end to end: this convocation's report comes in, an older one stays out and is read once", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-28T21:00:00Z") });
  const { arhivaCron, ensure } = await import("../src/odbori.js?fresh");
  const env = fakeEnv(), hit = {};
  const page = (d, h, x) => `<div class="col w538"><p class="posted">${d}</p><h2>${h}</h2><p>${x}</p></div><h3>Odbori vezani</h3><a href="/odbori.166.895.html">x</a>`;
  t.mock.method(globalThis, "fetch", async (u) => {
    u = String(u); const k = (/\.(\d+)\.941/.exec(u) || [])[1]; if (k) hit[k] = (hit[k] || 0) + 1;
    if (u.includes("3012")) return new Response(`<a href="/n.54466.941.html">Održano javno slušanje na temu: EKSPO 2027 obaveze</a> 17. decembar 2026. <a href="/o.53874.941.html">Održano Osmo javno slušanje Odbora za kulturu</a>`);
    if (k === "54466") return new Response(page("četvrtak, 17. decembar 2026.", "Održano javno slušanje", "Predsednik Odbora Slobodan Bubnjević otvorio je javno slušanje."));
    if (k === "53874") return new Response(page("petak, 21. avgust 2026.", "Osmo", "x"));
    return new Response("");
  });
  await ensure(env);
  await arhivaCron(env); t.mock.timers.tick(30 * 60e3); await arhivaCron(env);
  assert.deepEqual(env.db.prepare("SELECT page, body, date FROM odb_sess").all().map((r) => [r.page, r.body, r.date]), [[54466, 166, "2026-12-17"]]);
  assert.equal(hit[53874], 1);
});
test("guests: official wording → who spoke, who came; nobody who is only mentioned", () => {
  const g = parseGuests([
    "Predsednik Odbora Slobodan Bubnjević otvorio je javno slušanje i pozdravio prisutne.",
    "Prof. dr Dejan Šoškić, predsednik Odbora za finansije, ukazao je na troškove. Petar Petrović iz Transparentnosti Srbija nije došao.",
    "Direktorka Centra za primer Ana Anić istakla je da je ministar Marko Marković odgovoran.",
    "Beogradski Sajam je dobio novu lokaciju.",
    "Javnom slušanju su prisustvovali narodni poslanici koji nisu članovi Odbora: Miroslav Petrašinović, Nenad Krstić.",
    "Javnom slušanju su prisustvovali i ministarka državne uprave i lokalne samouprave Snežana Paunović; pomoćnici ministra državne uprave i lokalne samouprave Radovan Arežina i Jovan Knežević; predstavnik Delegacije EU u Srbiji Sanda Babić.",
  ].join("\n"));
  assert.deepEqual(g.sp.map((x) => x.name), ["Slobodan Bubnjević", "Dejan Šoškić", "Ana Anić"]);
  assert.equal(g.sp[1].f, "Predsednik Odbora za finansije");
  assert.equal(g.came.length, 3); assert.match(g.came[0], /^Ministarka .* Snežana Paunović$/);
});

test("search words of a hearing: topic, name with function, who came", () => {
  assert.deepEqual(hearingWords(["EKSPO 2027"], "Prof. dr Dejan Šoškić, predsednik Odbora za finansije, ukazao je na troškove."), ["EKSPO 2027", "Dejan Šoškić, predsednik Odbora za finansije"]);
  assert.deepEqual(hearingWords(null, null), []);
});

test("guests: a real report (21.08.2026, shortened)", () => {
  const x = readFileSync(new URL("./fixtures/hearing-report.txt", import.meta.url), "utf8"), g = parseGuests(x);
  assert.deepEqual(g.sp.map((p) => [p.name, p.f]), [["Uglješa Mrdić", "Predsednik Odbora"], ["Nenad Vujić", "Ministar pravde"], ["Miroslav Petrašinović", "Narodni poslanik"]]);
  assert.equal(g.came.length, 1);
  assert.ok(hearingWords([], x).some((l) => l.includes("Slobodana Velisavljevića")));
});

test("guests: the EKSPO report (17.12.2026, shortened): committees with commas in their name, 'osvrnuo se'", () => {
  const g = parseGuests(readFileSync(new URL("./fixtures/hearing-report-2.txt", import.meta.url), "utf8"));
  assert.deepEqual(g.sp.map((p) => [p.name, p.f]), [["Slobodan Bubnjević", "Predsednik Odbora za kulturu i informisanje"],
    ["Aleksandar Milojković", "Predsednik Odbora za prostorno planiranje, saobraćaj, infrastrukturu i telekomunikacije"],
    ["Dejan Šoškić", "Predsednik Odbora za finansije, republički budžet i kontrolu trošenja javnih sredstava"]]);
  assert.match(g.came[0], /Transparentnost Srbija/);
});

test("a stream that ends after 22:00 is switched off; a quiet night asks the broadcaster nothing", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-12T20:57:00Z") }); // 21:57 in Belgrade
  const { streamsCron, streamsRoute, ensure } = await import("../src/odbori.js?night");
  const env = fakeEnv(); let seq = 0, ended = false, calls = 0;
  t.mock.method(globalThis, "fetch", async (u) => {
    u = String(u); calls++;
    if (u.includes("nsrsSvi")) return new Response(`<div class="styleJS1">${LABEL.replace("28.12.2026", "12.01.2027")}</div>`);
    if (u.includes("xlcdn")) return new Response(!ended && u.endsWith("file=nsSlus") ? 'cb({"data":"https:\\/\\/x.test\\/a.m3u8"})' : 'cb({"data":"https:\\/\\/x.test\\/VDO-X-404.m3u8"})');
    if (u.includes("x.test")) return new Response(`#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:${++seq}\n#EXTINF:4,\ns${seq}.ts\n`);
    throw new Error("unexpected " + u);
  });
  await ensure(env);
  const step = async () => { t.mock.timers.tick(60e3); await streamsCron(env); return (await (await streamsRoute(env)).json()).streams; };
  await step(); assert.equal((await step()).length, 1); // on air before 22:00
  assert.equal((await step()).length, 1); // still on air after it
  ended = true;
  await step(); await step(); assert.equal((await step()).length, 0);
  calls = 0; await step(); assert.equal(calls, 0);
});
