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
