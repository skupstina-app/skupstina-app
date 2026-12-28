import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { fillSeats, mandatiSync, mdIso, outIds, outNow, resignations } from "../src/mandati.mjs";
import { replacements, seatPairs } from "../src/odbori-parse.mjs";

const NAMES = { 1588: "Marko Korać", 1626: "Dženan Palamar", 1460: "Dejan Bodiroga", 1451: "Slobodan Vukosavić", 1527: "Radomir Saičić", 1494: "Zoran Đajić", 1: "Stanko Fuštar", 2: "Uroš Radulović", 3: "Sara Valentik", 4: "Jovo Bakić" };
const mps = Object.entries(NAMES).map(([id, name]) => ({ id: +id, name }));
// the committee's real texts (parlament.gov.rs, November and December 2026)
const LAW = "Odbor je utvrdio da je podnošenjem ostavke nastupio uslov iz člana 131. stav 2. tačka 6) Zakona o izboru narodnih poslanika, kojim je ostavka predviđena kao jedan od razloga za prestanak mandata narodnog poslanika.\nS obzirom na to da, u skladu sa članom 132. stav 5. istog zakona, mandat narodnog poslanika prestaje danom podnošenja ostavke, Odbor predlaže Narodnoj skupštini da konstatuje prestanak mandata navedenom narodnom poslaniku.";
const R1 = "Na drugoj sednici Odbora, održanoj 30. novembra 2026. godine, razmotrene su ostavke na funkciju narodnih poslanika koje su podneli Marko Korać, Dženan Palamar, Dejan Bodiroga i Slobodan Vukosavić.\n" + LAW + "\nOdbor je odobrio zahtev narodnog poslanika Uroša Radulovića.";
const R2 = "Predsednik Odbora Stanko Fuštar je izjavio saučešće.\nU nastavku sednice, razmotrena je ostavka na funkciju narodnog poslanika koju je podneo prof. dr Radomir Saičić. " + LAW;
const A3 = ["Razmatranje prijave o povredi Kodeksa ponašanja narodnih poslanika koju je protiv Jova Bakića, narodnog poslanika, podneo podneo Predrag Azdejković (21 broj: 9-5217/26 od 14. decembra 2026. godine)", "Razmatranje ostavke koju je na funkciju narodnog poslanika podneo Zoran Đajić (01 broj:118-5377/26 od 16. decembra 2026. godine)."];

test("resignations: only those who resigned, with the date from the agenda", () => {
  assert.deepEqual([...resignations(R1, mps).out.keys()], [1588, 1626, 1460, 1451]);
  assert.deepEqual([...resignations(R2, mps).out], [[1527, null]]);
  const r = resignations(A3.join("\n"), mps);
  assert.deepEqual([...r.out], [[1494, "2026-12-16"]]);
  assert.deepEqual(r.miss, []);
  assert.equal(resignations("Odbor je kaznio narodnog poslanika Jova Bakića. Odbor je razmotrio ostavku sekretara koju je podneo Marko Korać.", mps).out.size, 0);
});
test("a name nobody has, or no name, is reported and takes nobody out", () => {
  const r = resignations("razmotrena je ostavka na funkciju narodnog poslanika koju je podneo Zoran Dajić.", mps);
  assert.equal(r.out.size, 0); assert.deepEqual(r.miss, ["Zoran Dajić"]);
  assert.equal(resignations("Odbor je utvrdio prestanak mandata narodnom poslaniku zbog izbora u Vladu.", mps).said, true);
});
test("a newer mandate counts again", () => {
  assert.equal(mdIso("17.11.2026."), "2026-11-17");
  assert.deepEqual([...outNow([{ mp: 5, at: "2026-12-09" }, { mp: 6, at: "2026-12-09" }], [{ id: 5, mandate_date: "17.11.2026." }, { id: 6, mandate_date: "3.2.2027." }])], [5]);
});

function fakeEnv() {
  const db = new DatabaseSync(":memory:");
  const prep = (sql, a = []) => ({ bind: (...b) => prep(sql, b), run: async () => db.prepare(sql).run(...a), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null });
  return { db, env: { DB: { prepare: (s) => prep(s), batch: async (l) => { for (const x of l) await x.run(); } } } };
}
test("resigned → vacant place → filled by the newcomer of the same list", async () => {
  const { db, env } = fakeEnv(), again = () => db.exec("DELETE FROM import_state WHERE k='mandati_at'");
  db.exec(`CREATE TABLE mps(id INTEGER PRIMARY KEY, name_lat TEXT, mandate_date TEXT, active INTEGER, seat TEXT, seat_lock INTEGER, electoral_list TEXT);
    CREATE TABLE odb_sess(date TEXT, body INTEGER, intro TEXT, text TEXT, agenda TEXT); CREATE TABLE odb_event(date TEXT, body INTEGER, agenda TEXT, gone INTEGER);
    CREATE TABLE import_state(k TEXT PRIMARY KEY, v TEXT); CREATE TABLE messages(id INTEGER PRIMARY KEY, at TEXT, kind TEXT, msg TEXT);
    CREATE TABLE mp_changes(id INTEGER PRIMARY KEY, at TEXT, mp_id INTEGER, kind TEXT, name TEXT)`);
  const list = { 1626: "Ljudski", 1588: "SNS" };
  for (const m of mps) db.prepare("INSERT INTO mps VALUES(?,?,'17.11.2026.',1,?,0,?)").run(m.id, m.name, "s" + m.id, list[m.id] || "SL");
  const S = db.prepare("INSERT INTO odb_sess VALUES(?,?,?,?,?)");
  S.run("2026-11-30", 161, null, R1, null); S.run("2026-12-14", 161, null, R2, null); S.run("2026-12-21", 161, null, LAW, null);
  S.run("2026-12-18", 172, "ostavka na funkciju narodnog poslanika koju je podneo Jovo Bakić", null, null); // another committee: not read
  db.prepare("INSERT INTO odb_event VALUES('2026-12-21',161,?,0)").run(JSON.stringify(A3));
  assert.match(await mandatiSync(env), /Bodiroga/);
  assert.deepEqual(db.prepare("SELECT id FROM mps WHERE active=0 AND vacant IS NOT NULL AND seat IS NOT NULL ORDER BY id").all().map((x) => x.id), [1451, 1460, 1494, 1527, 1588, 1626]);
  assert.equal(db.prepare("SELECT vacant FROM mps WHERE id=1494").get().vacant, "2026-12-16");
  S.run("2027-01-12", 161, null, "Odbor je utvrdio prestanak mandata narodnom poslaniku zbog izbora u Vladu.", null);
  assert.equal(await mandatiSync(env), ""); // not again for two days
  assert.equal(db.prepare("SELECT COUNT(*) n FROM messages").get().n, 0);
  again(); assert.match(await mandatiSync(env), /unread: 2027-01-12/); again(); assert.equal(await mandatiSync(env), "");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM messages").get().n, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM mp_changes").get().n, 6);
  assert.equal((await outIds(env)).size, 6);
  assert.equal(await fillSeats(env), 0); // nobody new yet
  const N = (id, name, l) => { db.prepare("INSERT INTO mps VALUES(?,?,'20.1.2027.',1,NULL,0,?,NULL)").run(id, name, l); db.prepare("INSERT INTO mp_changes(at,mp_id,kind) VALUES('2027-01-20T10:00:00.000Z',?,'in')").run(id); };
  N(2001, "Nova Prva", "Ljudski"); N(2002, "Nova Druga", "SL");
  assert.equal(await fillSeats(env), 2);
  assert.equal(db.prepare("SELECT seat FROM mps WHERE id=2001").get().seat, "s1626");
  assert.deepEqual({ ...db.prepare("SELECT active, vacant, seat FROM mps WHERE id=1626").get() }, { active: 0, vacant: null, seat: null });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM mps WHERE vacant IS NOT NULL").get().n, 4);
  again(); await mandatiSync(env); // the old report doesn't make the filled place vacant again
  assert.equal(db.prepare("SELECT COUNT(*) n FROM mps WHERE vacant IS NOT NULL").get().n, 4);
});
test("who came in whose place is said only when it is certain", () => {
  const L = new Map([[1, { list: "A" }], [2, { list: "A" }], [3, { list: "B" }], [11, { list: "A" }], [12, { list: "B" }]]);
  const ch = [{ at: "2026-11-30", mp: 1, kind: "out" }, { at: "2026-12-09", mp: 2, kind: "out" }, { at: "2026-12-01", mp: 3, kind: "out" }, { at: "2027-01-20", mp: 11, kind: "in" }, { at: "2027-01-20", mp: 12, kind: "in" }];
  assert.deepEqual(seatPairs(ch, L), [{ in: 11, out: 1, sure: false }, { in: 12, out: 3, sure: true }]);
  assert.deepEqual([...replacements(ch, L)], [[12, 3]]);
});
