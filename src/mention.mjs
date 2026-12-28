// Chat mentions: "@name" anywhere in a message, ignoring case and diacritics (č/ć/š/ž/đ), not inside a word or an email,
// and the name must end there ("@Marko" is not "@Markovic"). Names may have spaces, so the reader's own name is matched.
export const mfold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ");
const MW = /[\p{L}\p{N}]/u;
export function mentions(text, name) {
  const t = mfold(text), n = "@" + mfold(name).trim();
  if (n.length < 2) return false;
  for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) {
    const a = t[i - 1], b = t[i + n.length];
    if (!(a && MW.test(a)) && !(b && MW.test(b))) return true;
  }
  return false;
}
// The "@…" being typed right before the caret → {i: where the @ is, q: what follows it}, or null (an email, a word, a space after it).
export function mentionAt(before) {
  const m = /(^|[^\p{L}\p{N}])@([^\s@]{0,20})$/u.exec(before);
  return m && { i: before.length - m[2].length - 1, q: m[2] };
}
// Who "@" suggests: only people who wrote in the last TALK_MS (never who is just watching), newest first, names that start with
// `q` before names that contain it. `msgs` = the chat's messages, oldest first; `skip(uid)` leaves out me and blocked accounts;
// `fold` = the page's sfold, so č/ć/š/ž/đ and Cyrillic don't matter.
export const TALK_MS = 36e5;
export function talkers(msgs, q, fold, skip, now, max = 5) {
  const f = fold(q), seen = new Set(), a = [], b = [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.u == null || m.at < now - TALK_MS || seen.has(m.u)) continue;
    seen.add(m.u);
    if (skip(m.u)) continue;
    const n = fold(m.n);
    if (n.startsWith(f)) a.push(m); else if (n.includes(f)) b.push(m);
  }
  return a.concat(b).slice(0, max);
}
