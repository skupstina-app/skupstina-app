import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { BAN_FOREVER, RAISE_SQL } from "../src/modrules.mjs";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, banned_until)");
db.exec("INSERT INTO users(id) VALUES (1),(2),(3)");
const raise = (id, until) => Number(db.prepare(RAISE_SQL).run(until, id).changes);
const get = (id) => db.prepare("SELECT banned_until b FROM users WHERE id=?").get(id).b;
const now = Date.now(), min = 6e4;

test("first mute applies (banned_until is NULL), the same mute again does nothing", () => {
  assert.equal(raise(1, now + 15 * min), 1);
  assert.equal(raise(1, now + 15 * min + 500), 0);
  assert.equal(get(1), now + 15 * min);
});
test("a longer mute or a ban raises it, a shorter mute never lowers it", () => {
  assert.equal(raise(1, now + 60 * min), 1);
  assert.equal(raise(1, now + 15 * min), 0);
  assert.equal(raise(1, BAN_FOREVER), 1);
  assert.equal(raise(1, now + 1440 * min), 0);
  assert.equal(raise(1, BAN_FOREVER), 0);
  assert.equal(get(1), BAN_FOREVER);
});
test("an old ISO date or 0 in banned_until does not block a new mute", () => {
  db.exec("UPDATE users SET banned_until='2020-01-01T00:00:00.000Z' WHERE id=2");
  assert.equal(raise(2, now + 15 * min), 1);
  db.exec("UPDATE users SET banned_until=0 WHERE id=3");
  assert.equal(raise(3, BAN_FOREVER), 1);
});

test("only Google accounts without a password are trusted, whatever their watching time", async () => {
  const { trusted } = await import("../src/modrules.mjs");
  assert.equal(trusted({ sub: "g1", pw: null }), true);
  assert.equal(trusted({ sub: null, pw: "pbkdf2$…", watch_s: 99999 }), false);
  assert.equal(trusted({ sub: "g1", pw: "pbkdf2$…" }), false);
  assert.equal(trusted(null), false);
});
