import { test } from "node:test";
import assert from "node:assert/strict";
import { foldWord, stems, matchAt, speechRows, hitOf, wordMsg } from "../src/trazi.mjs";
import { cleanTopics } from "../src/push.mjs";

test("foldWord: script, diacritics and punctuation", () => {
  assert.equal(foldWord("Новог"), "novog");
  assert.equal(foldWord("PDV-a,"), "pdva");
  assert.equal(foldWord("Đorđević"), "dordevic");
  assert.equal(foldWord("Šabac."), "sabac");
});

test("stems: case endings may follow", () => {
  assert.deepEqual(stems("Novi Sad"), ["nov", "sad"]);
  assert.deepEqual(stems("  pdv "), ["pdv"]);
  assert.deepEqual(stems("zakon o radu"), ["zako", "o", "rad"]);
});

const f = (s) => s.split(" ").map(foldWord);
test("matchAt: the words one after another, in any case", () => {
  assert.deepEqual(matchAt(f("obilaznice oko Novog Sada i Novom Sadu"), stems("Novi Sad")), [2, 5]);
  assert.deepEqual(matchAt(f("Sad je novi zakon"), stems("Novi Sad")), []);
  assert.deepEqual(matchAt(f("novinar iz Sada"), stems("Novi Sad")), []);
  assert.deepEqual(matchAt(f("izmene zakona o PDV-u i PDV"), stems("PDV")), [3, 5]);
  assert.deepEqual(matchAt(f("izmene Zakona o radu i zakona u radu"), stems("zakon o radu")), [1]);
  assert.deepEqual(matchAt(f("Srbiji, Srbijom i Srbiju"), stems("Srbija")), [0, 1, 3]);
});

test("speechRows + hitOf: moment inside the speech and the words around it", () => {
  const doc = { speeches: [[100, 60, 12, "", "10:05", "", 0], [160, 40, null, "Ministar", "10:06", "", 0]] };
  const rows = speechRows(doc, "Dobar dan svima.\nGovorim o Novom Sadu danas, i to je sve.");
  assert.equal(rows.length, 2);
  const h = hitOf(rows[1], stems("novi sad"));
  assert.equal(h.c, 1);
  assert.equal(h.nm, "Ministar");
  assert.ok(h.at > 160 && h.at < 200);
  assert.equal(h.k, "10:06");
  assert.deepEqual(h.s, ["Govorim o", "Novom Sadu", "danas, i to je sve."]);
  assert.equal(hitOf(rows[0], stems("novi sad")), null);
});

test("cleanTopics: followed words, at most 10", () => {
  assert.deepEqual(cleanTopics(["w:novi sad", "w:PDV", "w:<x>", "o:3"]), ["o:3", "w:novi sad"]);
  assert.equal(cleanTopics(Array.from({ length: 14 }, (_, i) => "w:rec" + i)).length, 10);
});

test("wordMsg: one notification per device and day, its words said that day", () => {
  const c = { "novi sad": 4, "pdv": 2, "ekspo": 0 };
  const m = wordMsg(["o:3", "w:pdv", "w:novi sad", "w:ekspo"], c, "2026-12-09");
  assert.equal(m.t, "Praćene reči u Skupštini");
  assert.equal(m.b, "„novi sad“ 4× · „pdv“ 2× · sreda 9. dec");
  assert.equal(m.url, "/#trazi/novi%20sad");
  assert.equal(wordMsg(["w:pdv"], c, "2026-12-09").t, "„pdv“ u Skupštini");
  assert.equal(wordMsg(["w:ekspo", "o:*"], c, "2026-12-09"), null);
});
