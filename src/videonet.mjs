// The broadcaster's own archive of plenary sittings (videonet.co.rs, the same pictures as the YouTube uploads): the
// fallback when a YouTube video of a day is no longer available. One page per convocation lists every part of every
// day as an mp4: zas<YYYYMMDD><NN><letter>.mp4, where no letter = part (I), a = (II), b = (III)… (NN: the sitting).

export const VN_PAGES = ["https://www.videonet.co.rs/nsrsArhiva15Zl.htm"];
const RE = /https?:\/\/arhiva\.videonet\.co\.rs\/filesnsrs\/zasedanja\/zas(\d{4})(\d{2})(\d{2})(\d{2})([a-z]?)\.mp4/g;

/** The page's HTML → { "YYYY-MM-DD": [mp4 url of part 1, part 2, …] } (parts in order; several sittings on one day by NN). */
export function vnParse(html) {
  const by = {};
  for (const m of String(html || "").matchAll(RE)) {
    const d = `${m[1]}-${m[2]}-${m[3]}`, k = m[4] + (m[5] ? String(m[5].charCodeAt(0) - 96).padStart(2, "0") : "00");
    (by[d] = by[d] || new Map()).set(k, m[0].replace(/^http:/, "https:"));
  }
  const out = {};
  for (const d of Object.keys(by)) out[d] = [...by[d].entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
  return out;
}

/** Days whose live stream YouTube deleted (the channel keeps only the uploaded parts): the day's timeline (stream seconds,
 *  pauses cut) mapped onto the uploads by hand. Found by reading the broadcaster's files of the same parts with the
 *  reader (skupstina-reader, probe on branch probe-mp4) and lining its speaker changes up with the day's speeches:
 *  per piece [day second it starts, upload id, k] with upload second = day second + k (a jump in k = a pause the upload
 *  kept or cut). Each upload is the same cut as the videonet file of that part (same length to the second). */
export const PARTS_FIX = {
  "2026-11-24": [[0, "zm-BK3kiWUo", 2], [468, "zm-BK3kiWUo", 292], [7371, "zQgO0W5TJhI", -7371], [10577, "ZoIJa2rxPUY", -10577], [17825, "tMYd0nvLExg", -17825], [21267, "CIoj5_Wgg_4", -21267]],
  "2026-11-25": [[15, "2YMW6qDv1X8", -15], [1750, "2YMW6qDv1X8", 686]],
};
/** doc.parts from PARTS_FIX: back to back over the day; up = 1 (the parts are the uploads, so the mp4 fallback lines up). */
export function fixParts(doc, fix) {
  const total = doc.total;
  doc.parts = fix.map(([at, v, k], i) => {
    const end = i + 1 < fix.length ? fix[i + 1][0] : total;
    return { v, at, dur: Math.round((end - at) * 100) / 100, s0: Math.max(0, at + k) };
  });
  doc.up = 1;
  return doc;
}
