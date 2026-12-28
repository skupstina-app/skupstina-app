import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
const w = src("worker.js");

test("writing as the app: super admin only, and it never falls through to a message in his own name", () => {
  const i = w.indexOf('if (m.as === "app") {'), own = w.indexOf('"INSERT INTO msgs(at,name,text,color,uid');
  assert.ok(i > 0 && own > i);
  const block = w.slice(i, w.indexOf("const rk = ", i));
  assert.match(block, /^if \(m\.as === "app"\) \{\s*if \(!adm\?\.super\) return /);
  assert.match(block, /return;\s*\}\s*$/);
  assert.match(block, /INSERT INTO msgs\(at,name,text,app\)/); // no uid, colour, badge or role
  assert.doesNotMatch(block, /me\./);
});

test("the message everyone gets says nothing about the account", () => {
  const line = w.split("\n").find((l) => l.includes("if (m.app) return {"));
  assert.deepEqual([...line.matchAll(/(\w+):/g)].map((m) => m[1]), ["id", "n", "x", "at", "app"]);
});

test("the page shows Chat only to the super admin", () => {
  assert.match(src("page/js/21-admin.js"), /\$\("#admChat"\)\.hidden=!ADM\.super;/);
  assert.match(src("page/html/profil.html"), /id="admChat" hidden>/);
});
