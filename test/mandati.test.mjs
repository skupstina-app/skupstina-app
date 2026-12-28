import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mandatiSync, mdIso, outIds, outNow, resignations } from "../src/mandati.mjs";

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
test("mandatiSync: takes them out once, frees the seat, warns once", async () => {
  const { db, env } = fakeEnv();
  db.exec(`CREATE TABLE mps(id INTEGER PRIMARY KEY, name_lat TEXT, mandate_date TEXT, active INTEGER, seat TEXT, seat_lock INTEGER);
    CREATE TABLE odb_sess(date TEXT, body INTEGER, intro TEXT, text TEXT, agenda TEXT); CREATE TABLE odb_event(date TEXT, body INTEGER, agenda TEXT, gone INTEGER);
    CREATE TABLE import_state(k TEXT PRIMARY KEY, v TEXT); CREATE TABLE messages(id INTEGER PRIMARY KEY, at TEXT, kind TEXT, msg TEXT);
    CREATE TABLE mp_changes(id INTEGER PRIMARY KEY, at TEXT, mp_id INTEGER, kind TEXT, name TEXT)`);
  for (const m of mps) db.prepare("INSERT INTO mps VALUES(?,?,'17.11.2026.',1,?,1)").run(m.id, m.name, "s" + m.id);
  const S = db.prepare("INSERT INTO odb_sess VALUES(?,?,?,?,?)");
  S.run("2026-11-30", 161, null, R1, null); S.run("2026-12-14", 161, null, R2, null); S.run("2026-12-21", 161, null, LAW, null);
  S.run("2026-12-18", 172, "ostavka na funkciju narodnog poslanika koju je podneo Jovo Bakić", null, null); // another committee: not read
  db.prepare("INSERT INTO odb_event VALUES('2026-12-21',161,?,0)").run(JSON.stringify(A3));
  assert.match(await mandatiSync(env), /Bodiroga/);
  assert.deepEqual(db.prepare("SELECT id FROM mps WHERE active=0 AND seat IS NULL ORDER BY id").all().map((x) => x.id), [1451, 1460, 1494, 1527, 1588, 1626]);
  assert.equal(db.prepare("SELECT at FROM mp_out WHERE mp=1494").get().at, "2026-12-16");
  assert.equal(await mandatiSync(env), ""); // nothing new
  assert.equal(db.prepare("SELECT COUNT(*) n FROM mp_changes").get().n, 6);
  assert.equal((await outIds(env)).size, 6);
  S.run("2027-01-12", 161, null, "Odbor je utvrdio prestanak mandata narodnom poslaniku zbog izbora u Vladu.", null);
  await mandatiSync(env); await mandatiSync(env);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM messages").get().n, 1);
});
