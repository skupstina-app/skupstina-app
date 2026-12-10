import { test } from "node:test";
import assert from "node:assert/strict";
import { vnParse } from "../src/videonet.mjs";

// a snippet in the page's shape (newest first, each part with an mp4 and an mpg link)
const HTML = `
<p>nastavak Prve sednice ... 24.11.2026. (III) (<a href="https://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026112410b.mp4">MP4 900MB</a> / <a href="https://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026112410b.mpg">MPEG</a>)</p>
<p>nastavak ... 24.11.2026. (II) (<a href="https://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026112410a.mp4">MP4</a>)</p>
<p>nastavak ... 24.11.2026. (I) (<a href="http://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026112410.mp4">MP4</a>)</p>
<p>Prva sednica ... 17.11.2026. (I) (<a href="https://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026111710.mp4">MP4</a>)</p>
<p>again (<a href="https://arhiva.videonet.co.rs/filesnsrs/zasedanja/zas2026111710.mp4">MP4</a>)</p>`;

test("parts of a day in order, http made https, duplicates once", () => {
  const r = vnParse(HTML);
  assert.deepEqual(Object.keys(r).sort(), ["2026-11-17", "2026-11-24"]);
  assert.deepEqual(r["2026-11-24"].map((u) => u.split("/").pop()), ["zas2026112410.mp4", "zas2026112410a.mp4", "zas2026112410b.mp4"]);
  assert.ok(r["2026-11-24"][0].startsWith("https://"));
  assert.equal(r["2026-11-17"].length, 1);
});

test("nothing found → empty", () => {
  assert.deepEqual(vnParse("<html></html>"), {});
});

import { PARTS_FIX, fixParts } from "../src/videonet.mjs";

test("hand-made parts cover the day back to back and start inside their uploads", () => {
  for (const [d, fix] of Object.entries(PARTS_FIX)) {
    const doc = fixParts({ total: 30000, parts: [] }, fix);
    assert.equal(doc.up, 1, d);
    doc.parts.forEach((p, i) => {
      assert.ok(p.s0 >= 0 && p.dur > 0, d + " part " + i);
      if (i) assert.equal(p.at, doc.parts[i - 1].at + doc.parts[i - 1].dur, d + " back to back " + i);
    });
  }
  // 24 Nov: the opening (file = day + 2), then after the break the upload kept ~5 min of it (file = day + 292)
  const p = fixParts({ total: 25214.82 }, PARTS_FIX["2026-11-24"]).parts;
  assert.deepEqual(p.slice(0, 2).map((x) => [x.at, x.s0]), [[0, 2], [468, 760]]);
});
