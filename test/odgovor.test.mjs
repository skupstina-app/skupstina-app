import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanReply, adminRow, userRow, REPLY_MAX } from "../src/odgovor.mjs";

test("cleanReply trims, joins line ends and caps the length", () => {
  assert.equal(cleanReply("  Hvala.\r\nStiže uskoro.  "), "Hvala.\nStiže uskoro.");
  assert.equal(cleanReply("   "), "");
  assert.equal(cleanReply(null), "");
  assert.equal(cleanReply("a".repeat(REPLY_MAX + 50)).length, REPLY_MAX);
});

test("adminRow: no ip hash, sender only when the account still exists, new after por_seen", () => {
  const r = { id: 7, at: "2026-12-16T10:00:00Z", kind: "predlog", msg: "x", mail: "", ip_hash: "abc", uid: 3, uname: "Ana", ucolor: 2, uavatar: "a1", reply: null, reply_at: null, read_at: null };
  const o = adminRow(r, 5);
  assert.equal(o.ip_hash, undefined);
  assert.deepEqual(o.from, { id: 3, name: "Ana", color: 2, avatar: "a1" });
  assert.equal(o.mail, null);
  assert.equal(o.nw, 1);
  assert.equal(adminRow(r, 7).nw, 0);
  assert.equal(adminRow({ ...r, uid: null, uname: null }, 0).from, null);
  assert.equal(adminRow({ ...r, uname: null }, 0).from, null); // account deleted
});

test("userRow gives the sender his text and the answer", () => {
  assert.deepEqual(userRow({ id: 1, kind: "predlog", msg: "m", reply: "r", reply_at: "t", uid: 9 }), { id: 1, kind: "predlog", msg: "m", reply: "r", at: "t" });
});
