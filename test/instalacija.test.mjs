import { test } from "node:test";
import assert from "node:assert/strict";
import { installKind, chromeLink } from "../src/instalacija.mjs";

const C = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36";
const S = C.replace("Chrome/", "SamsungBrowser/29.0 Chrome/");
const I = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

test("Chrome on Android installs, with or without its prompt", () => {
  assert.equal(installKind(C), "chrome");
  assert.equal(installKind(C, { prompt: true }), "chrome");
});

test("browsers that only leave a shortcut send people to Chrome, even when they offer a prompt", () => {
  for (const ua of [C + " EdgA/147.0", C + " OPR/90.0", C + " XiaoMi/MiuiBrowser/14.1", "Mozilla/5.0 (Android 15; Mobile; rv:148.0) Gecko/148.0 Firefox/148.0",
    C.replace("K)", "K; wv)"), C + " Instagram 400.0", C + " [FB_IAB/FB4A;FBAV/500.0]"]) assert.equal(installKind(ua, { prompt: true }), "go", ua);
  assert.equal(installKind(C, { brave: true, prompt: true }), "go");
});

test("Samsung Internet installs only when it offered the prompt", () => {
  assert.equal(installKind(S, { prompt: true }), "chrome");
  assert.equal(installKind(S), "go");
});

test("iPhone and iPad keep the Share steps; none inside other apps or on a computer", () => {
  assert.equal(installKind(I), "ios");
  assert.equal(installKind(I + " Instagram 400.0"), "");
  assert.equal(installKind("Mozilla/5.0 (Macintosh)", { mac: true }), "ios");
  assert.equal(installKind("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/147.0.0.0 Safari/537.36"), "");
});

test("the link opens Chrome itself, on the card", () => {
  assert.equal(chromeLink("skupstina.app"), "intent://skupstina.app/?a2hs#Intent;scheme=https;package=com.android.chrome;end");
});
