import { test } from "node:test";
import assert from "node:assert/strict";
import { liveView, OFF_MS } from "../src/livestate.mjs";
import { mentions, mentionAt, talkers, TALK_MS } from "../src/mention.mjs";

const S0 = { off: false, since: null, saw: false }, T = 1_800_000_000_000;

test("live: never offline", () => assert.equal(liveView({ off: true, since: T - 1e6 }, true, T, T).off, false));
test("unknown counts as live", () => {
  assert.equal(liveView(S0, null, 0, T).off, false);
  assert.equal(liveView({ off: true, since: T - 1e6 }, null, 0, T).off, false);
});
test("short drop stays live, long one goes offline", () => {
  let s = liveView(S0, false, T, T);
  assert.equal(s.off, false);
  s = liveView(s, false, T, T + OFF_MS - 1000);
  assert.equal(s.off, false);
  s = liveView(s, false, T, T + OFF_MS);
  assert.equal(s.off, true);
  assert.equal(liveView(s, true, T, T + OFF_MS + 4000).off, false);
});
test("a drop then live again restarts the tolerance", () => {
  let s = liveView(S0, false, T, T);
  s = liveView(s, true, T, T + 60e3);
  s = liveView(s, false, T + 60e3, T + 70e3);
  assert.equal(liveView(s, false, T + 60e3, T + 120e3).off, false);
});
test("just saw it live: tolerance even when sitting lags behind", () => {
  const s = liveView(liveView(S0, true, T - 3600e3, T), false, T - 3600e3, T + 4000);
  assert.equal(s.off, false);
  assert.equal(liveView(s, false, T - 3600e3, T + 4000 + OFF_MS).off, true);
});
test("live, then no answer, then not live: still tolerance", () => {
  let s = liveView(S0, true, T, T);
  s = liveView(s, null, 0, T + 4000);
  assert.equal(liveView(s, false, T - 3600e3, T + 8000).off, false);
});
test("page opened long after the sitting: offline at once", () => assert.equal(liveView(S0, false, T - 3600e3, T).off, true));
test("no sitting known, never saw live (a day without a sitting): offline at once", () => {
  assert.equal(liveView(S0, false, null, T).off, true);
  assert.equal(liveView(S0, false, 0, T).off, true);
});
test("no sitting known but this page saw it live: still the tolerance", () => {
  const s = liveView(liveView(S0, true, null, T), false, null, T + 4000);
  assert.equal(s.off, false);
  assert.equal(liveView(s, false, null, T + 4000 + OFF_MS).off, true);
});
test("after going offline at once, live comes back at once", () => {
  const s = liveView(S0, false, null, T);
  assert.equal(liveView(s, true, T + 9000, T + 9000).off, false);
});
test("sitting in the future (clock skew) does not hurry it", () => assert.equal(liveView(S0, false, T + 5e3, T).off, false));

test("mentions", () => {
  assert.equal(mentions("@Marko šta misliš?", "Marko"), true);
  assert.equal(mentions("vidi @marko", "Marko"), true);
  assert.equal(mentions("@Petrovic, slažem se", "Petrović"), true);
  assert.equal(mentions("@Dorde", "Đorđe"), true);
  assert.equal(mentions("hej @Marko Petrović!", "Marko Petrović"), true);
  assert.equal(mentions("(@Marko)", "Marko"), true);
});
test("not mentions", () => {
  assert.equal(mentions("Marko je u pravu", "Marko"), false);
  assert.equal(mentions("@Markovic", "Marko"), false);
  assert.equal(mentions("pisi na ana@marko.rs", "Marko"), false);
  assert.equal(mentions("@ ", " "), false);
  assert.equal(mentions("@x", ""), false);
});
test("mentionAt: the @ being typed before the caret", () => {
  assert.deepEqual(mentionAt("@"), { i: 0, q: "" });
  assert.deepEqual(mentionAt("hej @Mar"), { i: 4, q: "Mar" });
  for (const t of ["", "ana@mar", "@Marko ", "hej"]) assert.equal(mentionAt(t), null);
});
test("talkers: only who wrote lately, newest first, once each", () => {
  const f = (s) => s.toLowerCase().replace(/đ/g, "d"), M = (u, n, ago) => ({ u, n, at: T - ago });
  const msgs = [M(1, "Stari", TALK_MS + 1), M(2, "Đorđe", 5000), M(3, "Ana", 4000), M(2, "Đorđe", 3000), M(4, "Ja", 2000), M(5, "Mdorde", 1000), M(null, "Bez", 500)];
  const names = (q) => talkers(msgs, q, f, (u) => u === 4, T).map((m) => m.n);
  assert.deepEqual(names(""), ["Mdorde", "Đorđe", "Ana"]);
  assert.deepEqual(names("dor"), ["Đorđe", "Mdorde"]);
  assert.deepEqual(names("star"), []);
});
