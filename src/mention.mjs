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
