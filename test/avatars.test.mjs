import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mergeCat, pickerList, mayWear, pngOk, avId, GRANDFATHER_SQL } from "../src/avatars.mjs";
import { ACH_TABLES, AWARD_SQL, UNLOCK_SQL } from "../src/achievements.mjs";

const B = [{ id: "cupic", state: "free" }, { id: "konj", state: "locked" }, { id: "novinarka", state: "locked" }];

test("catalogue: built-ins with their state, a row changes one, uploads come after", () => {
  const c = mergeCat(B, [{ id: "konj", state: "free", label: null, up: 0 }, { id: "x_1", state: "locked", label: "X", up: 1 }, { id: "ghost", state: "free", up: 0 }]);
  assert.deepEqual(c.map((x) => [x.id, x.state, x.up]), [["cupic", "free", false], ["konj", "free", false], ["novinarka", "locked", false], ["x_1", "locked", true]]);
  assert.equal(c[1].label, "Konj");
});

test("picker: locked and not opened = id only; off left out unless worn", () => {
  const c = mergeCat(B, [{ id: "cupic", state: "off", up: 0 }]);
  assert.deepEqual(pickerList(c, ["konj"], null), [{ id: "konj", st: "mine", label: "Konj" }, { id: "novinarka", st: "locked", rar: "common" }]);
  assert.equal(pickerList(c, [], "cupic")[0].id, "cupic");
  assert.ok(mayWear(c, "konj", ["konj"], null));
  assert.ok(!mayWear(c, "novinarka", [], null));
  assert.ok(!mayWear(c, "cupic", [], null) && mayWear(c, "cupic", [], "cupic"));
  assert.ok(!mayWear(c, "nema", [], null));
});

test("locking a picture keeps it for whoever has it on, and that costs no achievement", () => {
  const db = new DatabaseSync(":memory:");
  for (const q of ACH_TABLES) db.exec(q);
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, avatar TEXT)");
  db.exec("INSERT INTO users VALUES(1,'konj'),(2,'cupic')");
  db.prepare(GRANDFATHER_SQL).run("konj", 5);
  db.prepare(GRANDFATHER_SQL).run("konj", 6); // twice = once
  assert.deepEqual(db.prepare("SELECT uid,av,free FROM unl").all().map((r) => ({ ...r })), [{ uid: 1, av: "konj", free: 1 }]);
  db.prepare(AWARD_SQL).get(1, "prva_poruka", 7);
  assert.equal(db.prepare(UNLOCK_SQL).get(1, "novinarka", 8)?.av, "novinarka", "the free row didn't use up the achievement");
});

test("upload checks: 64×64 PNG only; ids in plain Latin", () => {
  const png = (w, h) => { const b = new Uint8Array(40); b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
  assert.ok(pngOk(png(64, 64)));
  assert.ok(!pngOk(png(128, 64)));
  assert.ok(!pngOk(new Uint8Array(40)));
  assert.match(avId("Đorđe Čačak", () => 0), /^djordje_cacak_0000$/);
  assert.match(avId("Шљива", () => 0), /^sljiva_0000$/);
  assert.match(avId("!!!", () => 0), /^avatar_0000$/);
});

test("rarity: common unless a row says rare / epic; the padlock tile gets it, nothing else", () => {
  const c = mergeCat(B, [{ id: "novinarka", state: "locked", up: 0, rar: "epic" }, { id: "y_1", state: "locked", label: "Y", up: 1, rar: "rare" }, { id: "konj", state: "locked", up: 0, rar: "bogus" }]);
  assert.deepEqual(c.map((x) => [x.id, x.rar]), [["cupic", "common"], ["konj", "common"], ["novinarka", "epic"], ["y_1", "rare"]]);
  assert.deepEqual(pickerList(c, [], null).filter((x) => x.st === "locked"), [{ id: "konj", st: "locked", rar: "common" }, { id: "novinarka", st: "locked", rar: "epic" }, { id: "y_1", st: "locked", rar: "rare" }]);
});
