import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ipNet, cacheUrl, floodGate, keyList, bgDay, SENT_TABLE, SENT_GET, SENT_ADD } from "../src/limits.mjs";

test("ipNet: IPv4 whole, IPv6 its /64", () => {
  assert.equal(ipNet("93.86.1.2"), "93.86.1.2");
  assert.equal(ipNet("::ffff:93.86.1.2"), "93.86.1.2");
  assert.equal(ipNet("2A00:e90:1:2:aaaa:bbbb:cccc:dddd"), "2a00:e90:1:2::/64");
  assert.equal(ipNet("2a00:e90:1:2::9"), ipNet("2a00:0e90:0001:0002:1:2:3:4"));
  assert.equal(ipNet("2a00::5"), "2a00:0:0:0::/64");
  assert.notEqual(ipNet("2a00:e90:1:2::1"), ipNet("2a00:e90:1:3::1"));
  assert.equal(ipNet(null), "");
});

test("cacheUrl keeps only the parameters the route reads", () => {
  assert.equal(cacheUrl("https://a.rs/api/mps?x=1&y=2"), "https://a.rs/api/mps");
  assert.equal(cacheUrl("https://a.rs/api/trazi?x=1&q=novi%20sad", ["q"]), cacheUrl("https://a.rs/api/trazi?q=novi+sad", ["q"]));
  assert.notEqual(cacheUrl("https://a.rs/api/trazi?q=a", ["q"]), cacheUrl("https://a.rs/api/trazi?q=b", ["q"]));
});

test("floodGate: over the limit in the window, free again after it", () => {
  const g = floodGate(3, 1000), a = {}, b = {};
  assert.deepEqual([g(a, 0), g(a, 1), g(a, 2), g(a, 3)], [false, false, false, true]);
  assert.equal(g(b, 3), false);
  assert.equal(g(a, 1002), false);
});

test("keyList: known names only, few reads, a new stream is seen after 5 s, a failed read closes nothing", async () => {
  let n = 0, list = ["5-2026-12-28"];
  const k = keyList(async () => { n++; return list; });
  assert.deepEqual(await Promise.all([k("5-2026-12-28", 0), k("x1", 0), k("x2", 0)]), [true, false, false]);
  for (let i = 0; i < 50; i++) assert.equal(await k("bot-" + i, 1000), false);
  assert.equal(n, 1);
  list = ["5-2026-12-28", "7-2026-12-28"];
  assert.equal(await k("7-2026-12-28", 5000), true);
  assert.equal(n, 2);
  assert.equal(await keyList(async () => { throw new Error("D1"); })("5-2026-12-28", 0), true);
});

test("daily message counter: per account, starts again on a new Belgrade day", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(SENT_TABLE);
  const get = (u, d) => db.prepare(SENT_GET).get(u, d)?.n || 0, add = (u, d) => db.prepare(SENT_ADD).run(u, d);
  for (let i = 0; i < 1000; i++) add(1, "2026-12-28");
  add(2, "2026-12-28");
  assert.equal(get(1, "2026-12-28"), 1000);
  assert.equal(get(2, "2026-12-28"), 1);
  assert.equal(get(1, "2026-12-29"), 0);
  add(1, "2026-12-29");
  assert.equal(get(1, "2026-12-29"), 1);
  assert.equal(bgDay(Date.parse("2026-12-28T23:30:00Z")), "2026-12-29");
});
