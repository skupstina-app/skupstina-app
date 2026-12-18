import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fold, lat, bodyOf, ordOf, dmyOf, longDate, classify, parseCalendar, parseAgenda, parseMembers, parseBodies, parseGroupRoles,
  parseActivityList, parseSessionPage, parseSvi, playlistLive, playlistSig, namesToMps, replacements, BODIES, sessFor,
} from "../src/odbori-parse.mjs";

// snippets copied from parlament.gov.rs and videonet.co.rs (December 2026)

test("fold: Cyrillic with Latin look-alikes, diacritics", () => {
  assert.equal(fold("Друга седницa Одбора"), "druga sednica odbora");
  assert.equal(fold("Odbor za pravosuđe"), "odbor za pravosudje");
  assert.equal(lat("Друга седница Одбора за одбрану"), "Druga sednica Odbora za odbranu");
});

test("bodyOf: every committee, Cyrillic and Latin, no mix-ups", () => {
  assert.equal(bodyOf("Друга седница Одбора за одбрану и унутрашње послове 10.12.2026."), 177);
  assert.equal(bodyOf("Odbor za poljoprivredu, šumarstvo i vodoprivredu"), 170);
  assert.equal(bodyOf("Odbor za privredu, regionalni razvoj, trgovinu, turizam i energetiku"), 172);
  assert.equal(bodyOf("седница Одбора за контролу служби безбедности"), 160);
  assert.equal(bodyOf("Treća sednica Odbora za administrativno-budžetska i mandatno-imunitetska pitanja"), 161);
  assert.equal(bodyOf("Odbor za rad, socijalna pitanja, društvenu uključenost i smanjenje siromaštva"), 165);
  assert.equal(bodyOf("Odbor za zdravlje i porodicu"), 164);
  assert.equal(bodyOf("Одбор за права детета"), 159);
  assert.equal(bodyOf("Odbor za prostorno planiranje, saobraćaj, infrastrukturu i telekomunikacije"), 169);
  assert.equal(new Set(BODIES.map((b) => b.id)).size, 20);
});

test("ordOf / dmyOf / longDate", () => {
  assert.equal(ordOf("Друга седница Одбора"), 2);
  assert.equal(ordOf("наставак 23. седнице Одбора"), 23);
  assert.equal(ordOf("ДРУГУ СЕДНИЦА ОДБОРА"), 2);
  assert.equal(ordOf("Petnaesta sednica"), 15);
  assert.equal(ordOf("Peta sednica"), 5);
  assert.equal(ordOf("Осмо јавно слушање Одбора"), 8);
  assert.equal(dmyOf("Шесто јавно слушање у Нишу19.08.2026."), "2026-08-19");
  assert.equal(longDate("Četvrtak, 10. decembar 2026."), "2026-12-10");
  assert.equal(longDate("održanoj 10. decembra 2026. godine"), "2026-12-10");
  assert.equal(longDate("понедељак, 7. јун 2026."), "2026-06-07");
  assert.equal(longDate("7. jul 2026."), "2026-07-07");
});

test("classify: sittings yes, press and meetings no", () => {
  assert.deepEqual(classify("Друга седница Одбора за одбрану и унутрашње послове 10.12.2026. у 12.00 часова"), { kind: "sednica", body: 177, ord: 2, date: "2026-12-10", time: "12:00" });
  assert.equal(classify("конференцијa за новинаре Одборa за културу и информисање 07.12.2026."), null);
  assert.equal(classify("састанак председника Одбора за европске интеграције са амбасадором Чешке"), null);
  assert.equal(classify("кзн. председнице Одбора за образовање"), null);
  assert.equal(classify("Осмо јавно слушање Одбора за правосуђе државну управу и локалну самоуправу у Београду 21.08.2026.").kind, "javno");
  assert.equal(classify("Прва седница Другог редовног заседања Народне скупштине Републике Србије").kind, "skupstina");
});

const CAL = `<strong>понедељак, 7. децембар</strong>
<div class="scroll"><ul>
<li class=""><p><span class="date">10.00 -</span><a href="/upload/x.docx" title="t">састанак председника Народне скупштине са амбасадором Државе Катар у Републици Србији (Дом Народне скупштине, Трг Николе Пашића 13, сала 1)</a></p></li>
<li class=""><p><span class="date">11.00 -</span><b><font color="red">посета студената Факултета политичких наука Дому Народне скупштине (Трг Николе Пашића 13)</font></b></p></li>
<li class=""><p><span class="date">11.00 -</span><a href="/upload/archive/files/cir/doc/kalendar/15_saziv/saziv 3. sednica ABMI XV (1).docx" title="x">седницa Одбора за административно-буџетска и мандатно-имунитетска питања (Дом Народне скупштине, Трг Николе Пашића 13, сала 2)</a></p></li>
<li class=""><p><span class="date">14.00 -</span><a href="/upload/archive/files/lat/doc/kalendar/15_saziv/07.12.2026. Saziv 2. ODB poljoprivreda LAT.docx" title="x">sednica Odbora za poljoprivredu, šumarstvo i vodoprivredu (Dom Narodne skupštine, Trg Nikole Pašića 13, sala 4)</a></p></li>
</ul></div>`;
test("parseCalendar: only sittings, with time, room and the call", () => {
  const e = parseCalendar(CAL, "2026-12-07");
  assert.equal(e.length, 2);
  assert.deepEqual(e[0], { date: "2026-12-07", time: "11:00", title: "седницa Одбора за административно-буџетска и мандатно-имунитетска питања", doc: "/upload/archive/files/cir/doc/kalendar/15_saziv/saziv 3. sednica ABMI XV (1).docx", room: "sala 2", kind: "sednica", body: 161 });
  assert.equal(e[1].body, 170);
  assert.equal(e[1].room, "sala 4");
});

test("parseAgenda: ordinal, start, items", () => {
  const a = parseAgenda(["РЕПУБЛИКА СРБИЈА", "НАРОДНА СКУПШТИНА", "Одбор за одбрану и унутрашње послове", "8. децембар 2026. године", "С А З И В А М", "ДРУГУ СЕДНИЦУ ОДБОРА ЗА ОДБРАНУ И УНУТРАШЊЕ ПОСЛОВЕ", "ЗА ЧЕТВРТАК, 10. ДЕЦЕМБАР 2026. ГОДИНЕ,", "СА ПОЧЕТКОМ У 12,00 ЧАСОВА", "За ову седницу предлажем следећи", "Д н е в н и р е д:", "-Усвајање записника прве седнице Одбора,", "1. Разматрање Извештаја о стању безбедности у Републици Србији у периоду од јануара до јуна 2026. године;", "2. Разматрање Информације о раду Министарства унутрашњих послова;", "3. Разно.", "Седница ће се одржати у Дому Народне скупштине, у Београду, Трг Николе Пашића 13, у сали II.", "ПРЕДСЕДНИК ОДБОРА"]);
  assert.equal(a.ord, 2);
  assert.equal(a.time, "12:00");
  assert.deepEqual(a.items, ["Usvajanje zapisnika prve sednice Odbora", "Razmatranje Izveštaja o stanju bezbednosti u Republici Srbiji u periodu od januara do juna 2026. godine", "Razmatranje Informacije o radu Ministarstva unutrašnjih poslova", "Razno."]);
});

const MEM = `<table><tr><td align="left"><strong>
<a href="/ALEKSANDAR_ARSI%C4%86.1519.891.html">ARSIĆ  ALEKSANDAR</a></strong>
 (član)<br />Poslanička grupa „Studentska lista“<br /><a href="/MILICA_VASILjEVI%C4%86+BLAGOJEVI%C4%86.1561.891.html">
VASILjEVIĆ BLAGOJEVIĆ  MILICA</a>
(zamenik člana)<br/>Poslanička grupa „Studentska lista“</td></tr>
<tr><td><strong><a href="/PREDRAG_MR%C4%90A.1456.891.html">MRĐA  PREDRAG</a></strong>
  (<strong>zamenik predsednika</strong>) <br />Poslanička grupa „Studentska lista“<br /> <a href="/MLADEN_KRSTI%C4%86.1570.891.html">
 KRSTIĆ  MLADEN </a>
 (zamenik člana)
 <br/></td></tr>
<tr><td><strong><a href="/SVETLANA_STANAREVI%C4%86.1575.891.html">STANAREVIĆ  SVETLANA</a></strong> (predsednik)<br/></td></tr></table>`;
test("parseMembers: id, role, name", () => {
  assert.deepEqual(parseMembers(MEM), [
    { mp: 1519, role: "c", name: "Aleksandar Arsić" }, { mp: 1561, role: "zc", name: "Milica Vasiljević Blagojević" },
    { mp: 1456, role: "zp", name: "Predrag Mrđa" }, { mp: 1570, role: "zc", name: "Mladen Krstić" }, { mp: 1575, role: "p", name: "Svetlana Stanarević" }]);
  assert.deepEqual(parseBodies('<a href="/narodna-skupstina-/sastav/radna-tela/odbori.177.895.html">Odbor za odbranu i unutrašnje poslove</a> <a href="/x/pododbori.3663.html">Pododbori</a>'), [{ id: 177, name: "Odbor za odbranu i unutrašnje poslove" }]);
  assert.deepEqual(parseGroupRoles('<strong> <a href="/ARSI.1519.891.html"> ARSIĆ ALEKSANDAR </a> </strong> </td> <strong> <a href="/JOVO_BAKI%C4%86.1512.891.html"> BAKIĆ JOVO </a> </strong> predsednik </td>'), [{ mp: 1512, role: "p" }]);
});

test("parseActivityList", () => {
  const l = parseActivityList(`<li><p class="posted">Četvrtak, 10. decembar 2026. </p>
                    <h4><a title="Druga sednica Odbora za odbranu i unutrašnje poslove" href="/Druga_sednica_Odbora_za_odbranu_i_unutrašnje_poslove.54285.941.html">Druga sednica Odbora za odbranu i unutrašnje poslove</a></h4>`);
  assert.deepEqual(l, [{ page: 54285, href: "/Druga_sednica_Odbora_za_odbranu_i_unutrašnje_poslove.54285.941.html", date: "2026-12-10", title: "Druga sednica Odbora za odbranu i unutrašnje poslove" }]);
});

const PAGE = `<div class="col w538"><div class="block"><p class="posted">Četvrtak, 10. decembar 2026.</p>
<h2>Druga sednica Odbora za odbranu i unutrašnje poslove</h2><p class="preamble">Na sednici Odbora za odbranu i unutrašnje poslove, održanoj 10. decembra 2026. godine, razmotreni su Izveštaji.</p>
<hr class="delimiter"/><div><div style="text-align: justify;">Izveštaje je članovima Odbora obrazložio ministar unutrašnjih poslova Ivica Dačić.</div><div><br/></div>
<div style="text-align: justify;">Sednici je predsedavala prof. dr Svetlana Stanarević, a prisustvovali su sledeći članovi i zamenici članova Odbora: Feđa Dimović, Mitar Krstić, prof. dr Jovo Bakić, dr Predrag Mrđa i prof. dr Ljubica Oparnica.</div></div>
<hr class="delimiter"/><h3>Odbori vezani za ovu aktivnost</h3><p><ul><li><a href="/narodna-skupstina-/sastav/radna-tela/odbori.177.895.html">Odbor</a></li></ul></p>
<video width="100%" controls poster='https://arhiva.videonet.co.rs/filesnsrs/odbor/odbor2026121012.jpg'><source src="https://arhiva.videonet.co.rs/filesnsrs/odbor/odbor2026121012.mp4" type="video/mp4"></video>`;
test("parseSessionPage", () => {
  const p = parseSessionPage(PAGE);
  assert.equal(p.date, "2026-12-10");
  assert.equal(p.body, 177);
  assert.equal(p.chair, "Svetlana Stanarević");
  assert.deepEqual(p.present, ["Feđa Dimović", "Mitar Krstić", "Jovo Bakić", "Predrag Mrđa", "Ljubica Oparnica"]);
  assert.equal(p.video, "https://arhiva.videonet.co.rs/filesnsrs/odbor/odbor2026121012.mp4");
  assert.equal(p.poster, "https://arhiva.videonet.co.rs/filesnsrs/odbor/odbor2026121012.jpg");
  assert.match(p.text, /Ivica Dačić/);
  assert.doesNotMatch(p.text, /predsedavala/);
  assert.deepEqual(namesToMps(p.present, [{ id: 1, name: "Feđa Dimović" }, { id: 2, name: "Ljubica Oparnica" }, { id: 3, name: "Jovo Bakić" }]), [1, 3, 2]);
});

test("parseSvi and playlistLive", () => {
  const s = parseSvi(`<body> <br>Odbori 2<br> <div align="center" class="styleO2">Друга седница Одбора за одбрану и унутрашње послове 10.12.2026. у 12.00 часова</div> <br>Odbori 1<br> <div align="center" class="styleO1"></div><br>Zasedanja<br> <div align="center" class="styleZ"></div><br>Ostalo1<br> <div align="center" class="styleOS1">x</div>`);
  assert.deepEqual(s, { O2: "Друга седница Одбора за одбрану и унутрашње послове 10.12.2026. у 12.00 часова", O1: "", Z: "" });
  assert.equal(playlistLive("#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3.133,\nmedia_0.ts\n#EXT-X-ENDLIST\n"), false);
  assert.equal(playlistLive("#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:812\n#EXTINF:4.0,\nmedia_812.ts\n#EXTINF:4.0,\nmedia_813.ts\n"), true);
});

test("replacements: same list, closest in time, each seat once", () => {
  const mps = new Map([[1, { list: "A" }], [2, { list: "A" }], [3, { list: "B" }], [4, { list: "A" }], [5, { list: "B" }]]);
  const r = replacements([
    { at: "2026-12-01T10:00:00Z", mp: 1, kind: "out" }, { at: "2026-12-03T10:00:00Z", mp: 3, kind: "out" },
    { at: "2026-12-09T10:00:00Z", mp: 2, kind: "in" }, { at: "2026-12-09T10:00:00Z", mp: 5, kind: "in" }, { at: "2026-12-10T10:00:00Z", mp: 4, kind: "in" },
  ], mps);
  assert.deepEqual([...r], [[2, 1], [5, 3]]);
});

import { cleanTopics } from "../src/push.mjs";
import { DatabaseSync } from "node:sqlite";
test("push topics: only known shapes; the follow query finds each device once", () => {
  assert.deepEqual(cleanTopics(["o:*", "o:177", "e:2026-12-14-175-1600", "x", "o:abc", "o:177", 5]), ["o:*", "o:177", "e:2026-12-14-175-1600"]);
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE push_subs(endpoint TEXT PRIMARY KEY, topics TEXT); CREATE TABLE push_sent(ev TEXT, endpoint TEXT, PRIMARY KEY(ev,endpoint))");
  db.exec(`INSERT INTO push_subs VALUES ('a','["o:*"]'),('b','["o:177"]'),('c','["o:160"]'),('d',NULL),('e','["e:2026-12-10-177-1200","o:177"]')`);
  db.exec("INSERT INTO push_sent VALUES ('st:x','e')");
  const t = ["o:*", "o:177", "e:2026-12-10-177-1200"];
  const r = db.prepare(`SELECT s.endpoint FROM push_subs s WHERE s.topics IS NOT NULL AND EXISTS (SELECT 1 FROM json_each(s.topics) j WHERE j.value IN (${t.map(() => "?").join(",")})) AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.ev=? AND p.endpoint=s.endpoint) ORDER BY 1`).all(...t, "st:x");
  assert.deepEqual(r.map((x) => x.endpoint), ["a", "b"]);
});

test("parseSessionPage: chair with title, MPs who are not members, misspelled names", () => {
  const P = (t) => `<div class="col w538"><p class="posted">Utorak, 8. decembar 2026.</p><h2>Druga sednica</h2><div>${t}</div><h3>Odbori vezani za ovu aktivnost</h3><a href="/x/odbori.171.895.html">x</a>`;
  let p = parseSessionPage(P("Sednici je predsedavao predsednik Odbora dr Dejan Šoškić, a prisustvovali su članovi i zamenici članova Odbora: dr Danijela Stojić Panić, Andrea Besedeš Nađ i Milan Matić, kao i narodni poslanici koji nisu članovi Odbora Nina Kuburović, Milica Tošić Mirka Marinković i Vladimir Balać."));
  assert.equal(p.chair, "Dejan Šoškić");
  assert.deepEqual(p.present, ["Danijela Stojić Panić", "Andrea Besedeš Nađ", "Milan Matić"]);
  assert.deepEqual(p.others, ["Nina Kuburović", "Milica Tošić Mirka Marinković", "Vladimir Balać"].filter((x) => x.split(" ").length <= 4));
  assert.deepEqual(namesToMps(p.present, [{ id: 1, name: "Danijela Stošić Panić" }, { id: 2, name: "Andrea Beszédes Nagy" }, { id: 3, name: "Milan Matić" }, { id: 4, name: "Milan Marić" }]), [1, 2, 3]);
  p = parseSessionPage(P("Sednici je predsedavala predsednica Odbora prim. dr Katarina Stanković, a prisustvovali su: Maja Krstić i dr Marija Bjelobrk, a sednici je prisustvovao i narodni poslanik Marijan Rističević, koji nije član Odbora."));
  assert.equal(p.chair, "Katarina Stanković");
  assert.deepEqual(p.present, ["Maja Krstić", "Marija Bjelobrk"]);
  assert.deepEqual(p.others, ["Marijan Rističević"]);
});

test("replacements: a new convocation (many newcomers in a day) is not a replacement", () => {
  const ch = [{ at: "2026-11-17T10:00:00Z", mp: 900, kind: "out" }], mps = new Map([[900, { list: "A" }]]);
  for (let i = 0; i < 30; i++) { ch.push({ at: "2026-11-17T10:00:00Z", mp: 1000 + i, kind: "in" }); mps.set(1000 + i, { list: "A" }); }
  assert.equal(replacements(ch, mps).size, 0);
});

test("playlistSig changes while live and stays the same when frozen", () => {
  const a = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:812\n#EXTINF:4.0,\nmedia_812.ts\n#EXTINF:4.0,\nmedia_813.ts\n";
  const b = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:813\n#EXTINF:4.0,\nmedia_813.ts\n#EXTINF:4.0,\nmedia_814.ts\n";
  assert.notEqual(playlistSig(a), playlistSig(b));
  assert.equal(playlistSig(a), playlistSig(a));
});

test("sessFor: an upload joins the card its sitting already has", () => {
  // the stream went live before the ordinal was known (id -0); the report then said it was the fifth
  const R = [{ id: "164-2026-12-17-3", body: 164, date: "2026-12-17", ord: 3 }, { id: "164-2026-12-17-0", body: 164, date: "2026-12-17", ord: 5 }];
  assert.equal(sessFor(R, 164, "2026-12-17", 5), "164-2026-12-17-0");
  assert.equal(sessFor(R, 164, "2026-12-17", 3), "164-2026-12-17-3");
  assert.equal(sessFor(R, 168, "2026-12-17", 3), "168-2026-12-17-3");
  // one card with no ordinal is claimed by the first; another sitting that day gets its own
  const Q = [{ id: "1-d-0", body: 1, date: "d", ord: null }];
  assert.equal(sessFor(Q, 1, "d", 2), "1-d-0");
  assert.equal(sessFor(Q, 1, "d", 3), "1-d-3");
  assert.equal(sessFor(Q, 1, "d", 2), "1-d-0");
  assert.equal(sessFor(Q, 1, "d", null), "1-d-0");
});
