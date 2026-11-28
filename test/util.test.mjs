import { test } from "node:test";
import assert from "node:assert/strict";
import { same, b64u, unb64u } from "../src/util.mjs";
import { classify } from "../src/kanal.js";

test("same: equal, different, different length", () => {
  assert.ok(same("abc", "abc"));
  assert.ok(!same("abc", "abd"));
  assert.ok(!same("abc", "abcd"));
  assert.ok(!same("", "a"));
});
test("b64u round trip", () => assert.deepEqual([...unb64u(b64u(new Uint8Array([0, 250, 255, 7, 8])))], [0, 250, 255, 7, 8]));
test("classify: sitting, voting day, committee", () => {
  const a = classify("Прва седница Првог редовног заседања Народне скупштине у Петнаестом сазиву - 17. 11. 2026. (II)");
  assert.equal(a.kind, "sednica"); assert.equal(a.date, "2026-11-17"); assert.equal(a.part, 2);
  assert.equal(classify("Дан за гласање - 20. 11. 2026.").kind, "glasanje");
  assert.equal(classify("Седница Одбора за финансије - 17. 11. 2026."), null);
});
