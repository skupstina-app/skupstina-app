import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSednica, parseZasedanja, plenaryPick } from "../src/odbori-parse.mjs";
import { classify } from "../src/kanal.js";
const key = (t) => { const c = classify(t); return c && c.kind === "sednica" ? c.key.split("|").slice(0, 3).join("|") : null; };

// the shape of the Assembly's pages (54099 and 53055, December 2026), shortened
const LIST = `<ul class="menu"><li><a href="/aktivnosti.940.html">Aktivnosti</a></li></ul>
<h3><a href="/Prva_sednica_Narodne_skupštine_Republike_Srbije_u_Petnaestom_sazivu.54099.941.html">Prva sednica Narodne skupštine Republike Srbije u Petnaestom sazivu</a></h3>
<a href="/Prva_sednica_Narodne_skupštine_Republike_Srbije_u_Petnaestom_sazivu.54099.941.html"><img src="x"></a>
<h4><a href="/Četvrta_sednica_Odbora_za_obrazovanje.54622.941.html">Četvrta sednica Odbora za obrazovanje, nauku, tehnološki razvoj i informatičko društvo</a></h4>
<h4><a href="/Predsednik.54620.941.html">Predsednik Narodne skupštine Republike Srbije razgovarao sa ambasadorom Alžira</a></h4>
<h4><a href="/upload/x.docx">STENOGRAFSKE BELEŠKE - Prva sednica Narodne skupštine</a></h4>`;
const PAGE = `<p class="posted">Utorak, 17. novembar 2026.</p><h2>Prva sednica Narodne skupštine Republike Srbije u Petnaestom sazivu</h2>
<p class="preamble">Prva (konstitutivna) sednica počela je u utorak, 17. novembra 2026. godine, sa početkom u 10.00 časova.</p>
<div>Saglasno članu 4. Poslovnika Narodne skupštine, za ovu sednicu određen je sledeći dnevni red:</div><div>&nbsp;</div>
<ol><li style="x"><span>Potvrđivanje mandata narodnih poslanika;</span></li><li>Izbor članova radnih tela Narodne skupštine i</li><li>Izbor članova stalnih delegacija.</li></ol>
<div>Narodna skupština je obrazovala Komisiju.</div><ol><li>Marija Bjelobrk;</li><li>Sara Valentik;</li></ol>`;
const CALLED = `<p class="posted">Petak, 8. januar 2027.</p><h2>Predsednik Narodne skupštine sazvao Drugu sednicu Narodne skupštine Republike Srbije u Petnaestom sazivu</h2>
<p>Predsednik je sazvao Drugu sednicu za utorak, 12. januar 2027. godine, sa početkom u 11.00 časova.</p><p>Za sednicu je predložen sledeći dnevni red:</p><p>1. Predlog zakona o budžetu, koji je podnela Vlada;</p><p>2. Predlog odluke o izboru.</p><p>Sednica će se održati u Velikoj sali.</p>`;

test("the list: only plenary sittings, each once", () => assert.deepEqual(parseZasedanja(LIST, key).map((x) => x.id), [54099]));
test("a sitting's page: the list after 'dnevni red', not the later ones", () => {
  const p = parseSednica(PAGE);
  assert.deepEqual([p.date, p.time, p.adopted], ["2026-11-17", "10:00", true]);
  assert.deepEqual(p.items, ["Potvrđivanje mandata narodnih poslanika", "Izbor članova radnih tela Narodne skupštine", "Izbor članova stalnih delegacija"]);
});
test("Cyrillic page reads the same", () => {
  const p = parseSednica(`<p>Уторак, 17. новембар 2026.</p><h2>Прва седница Народне скупштине Републике Србије</h2><p>Усвојен је следећи дневни ред:</p><ol><li>Избор председника;</li></ol>`);
  assert.deepEqual([p.title, p.date, p.items], ["Prva sednica Narodne skupštine Republike Srbije", "2026-11-17", ["Izbor predsednika"]]);
});
test("the news that a sitting was called: its day, numbered lines, only proposed", () => {
  const p = parseSednica(CALLED);
  assert.deepEqual([p.date, p.time, p.adopted, p.items], ["2027-01-12", "11:00", false, ["Predlog zakona o budžetu, koji je podnela Vlada", "Predlog odluke o izboru"]]);
});
test("no agenda on the page: no items, nothing made up", () => assert.deepEqual(parseSednica("<h2>Druga sednica Narodne skupštine</h2><p>Sednica je počela.</p><ol><li>Neko Ime</li></ol>").items, []));

const N = "Druga sednica Narodne skupštine Republike Srbije u Petnaestom sazivu";
const call = { date: "2027-01-12", time: "11:00", title: N, room: "velika sala", agenda: ["A", "B"] };
test("pick: today's sitting with its call", () => assert.deepEqual(plenaryPick({ today: "2027-01-12", min: 700, events: [call], key }), { d: "2027-01-12", t: "11:00", n: N, r: "velika sala", a: ["A", "B"], next: false }));
test("pick: the adopted agenda replaces the proposed one", () => assert.deepEqual(plenaryPick({ today: "2027-01-12", min: 700, events: [call], pages: [{ date: "2027-01-08", title: "Predsednik sazvao Drugu sednicu Narodne skupštine Republike Srbije", items: ["A"], adopted: false }, { date: "2027-01-12", title: N, items: ["A", "B", "C"], adopted: true }], key }).a, ["A", "B", "C"]));
test("pick: a later day of the same sitting keeps its agenda", () => assert.deepEqual(plenaryPick({ today: "2027-01-13", min: 700, events: [call, { date: "2027-01-13", time: "10:00", title: "Nastavak Druge sednice Narodne skupštine Republike Srbije u Petnaestom sazivu", agenda: [] }], key }).a, ["A", "B"]));
test("pick: another sitting's agenda is never shown", () => assert.deepEqual(plenaryPick({ today: "2027-01-20", min: 700, events: [call, { date: "2027-01-20", time: "10:00", title: "Treća sednica Narodne skupštine Republike Srbije u Petnaestom sazivu", agenda: [] }], key }).a, []));
test("pick: nothing today: the next one; nothing at all: null", () => {
  const p = plenaryPick({ today: "2027-01-10", events: [call], key });
  assert.deepEqual([p.d, p.next], ["2027-01-12", true]);
  assert.equal(plenaryPick({ today: "2027-01-14", events: [call], key }), null);
});
