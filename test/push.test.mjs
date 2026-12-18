import { test } from "node:test";
import assert from "node:assert/strict";
import { encrypt, vapid, pubKey, okEndpoint, pushWindow, streamMsg, b64u, unb64u } from "../src/push.mjs";

const te = new TextEncoder();
const hmac = async (k, d) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), d));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

test("encrypt: the browser side can decrypt it (RFC 8291)", async () => {
  const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const uaPub = new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const body = await encrypt({ p256dh: b64u(uaPub), auth: b64u(auth) }, '{"t":"Skupština je uživo"}');
  const salt = body.slice(0, 16), rs = new DataView(body.buffer).getUint32(16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
  const ikm = await hmac(await hmac(auth, shared), cat(te.encode("WebPush: info\0"), uaPub, asPub, [1]));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode("Content-Encoding: aes128gcm\0"), [1]))).slice(0, 16);
  const iv = (await hmac(prk, cat(te.encode("Content-Encoding: nonce\0"), [1]))).slice(0, 12);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
  assert.equal(pt[pt.length - 1], 2);
  assert.equal(new TextDecoder().decode(pt.slice(0, -1)), '{"t":"Skupština je uživo"}');
});

test("vapid: a JWT for the push service, signed with our key", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const h = await vapid(jwk, "https://fcm.googleapis.com/fcm/send/abc");
  const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, pubKey(jwk));
  const [a, b, sig] = t.split(".");
  const claims = JSON.parse(new TextDecoder().decode(unb64u(b)));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.ok(claims.exp > Date.now() / 1e3);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, kp.publicKey, unb64u(sig), te.encode(a + "." + b)));
});

test("only real push services", () => {
  assert.ok(okEndpoint("https://fcm.googleapis.com/fcm/send/x"));
  assert.ok(okEndpoint("https://web.push.apple.com/abc"));
  assert.ok(okEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x"));
  assert.ok(okEndpoint("https://wns2-db5p.notify.windows.com/w/?token=x"));
  assert.ok(!okEndpoint("http://fcm.googleapis.com/x"));
  assert.ok(!okEndpoint("https://evil.com/fcm.googleapis.com"));
  assert.ok(!okEndpoint("https://fcm.googleapis.com.evil.com/x"));
  assert.ok(!okEndpoint("https://localhost/x"));
  assert.ok(!okEndpoint("nonsense"));
});

test("check window: 8:30-14:00 Belgrade (winter UTC+1, summer UTC+2)", () => {
  assert.equal(pushWindow(new Date("2026-12-01T07:29:00Z")), false);
  assert.equal(pushWindow(new Date("2026-12-01T07:30:00Z")), true);
  assert.equal(pushWindow(new Date("2026-12-01T12:59:00Z")), true);
  assert.equal(pushWindow(new Date("2026-12-01T13:00:00Z")), false);
  assert.equal(pushWindow(new Date("2026-06-01T06:30:00Z")), true);
  assert.equal(pushWindow(new Date("2026-06-01T12:00:00Z")), false);
});

test("mentionPush: looks up the @names, sends only to real mentions", async () => {
  const { mentionPush } = await import("../src/push.mjs");
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const sub = { p256dh: b64u(await crypto.subtle.exportKey("raw", ua.publicKey)), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) };
  let binds = null;
  const stmt = (sql) => ({ bind: (...a) => { if (sql.includes("JOIN users")) binds = a; return stmt(sql); }, run: async () => ({}),
    all: async () => ({ results: [{ ...sub, endpoint: "https://fcm.googleapis.com/a", name: "Marko" }, { ...sub, endpoint: "https://fcm.googleapis.com/b", name: "Markovic" }] }) });
  const env = { VAPID_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", kp.privateKey)), DB: { prepare: stmt, batch: async () => [] } };
  const sent = [], f = globalThis.fetch;
  globalThis.fetch = async (u) => { sent.push(u); return new Response(null, { status: 201 }); };
  try { await mentionPush(env, { id: 7, name: "Ana" }, "@Marko slažem se", (n) => n.toLowerCase().replace(/[^a-z0-9]/g, "")); }
  finally { globalThis.fetch = f; }
  assert.equal(binds[0], 7);
  assert.ok(binds.includes("marko"));
  assert.deepEqual(sent, ["https://fcm.googleapis.com/a"]);
});

test("streamMsg: always Skupština app, one line saying what is on", () => {
  assert.deepEqual(streamMsg("Zdravlje i porodica", "Sednica odbora: Zdravlje i porodica"), { t: "Skupština app", b: "Odbor uživo: Zdravlje i porodica" });
  assert.deepEqual(streamMsg(null, "Treća sednica 17.12.2026. u 10:00"), { t: "Skupština app", b: "Treća sednica je uživo" });
  assert.deepEqual(streamMsg(null, ""), { t: "Skupština app", b: "Prenos je uživo" });
});
