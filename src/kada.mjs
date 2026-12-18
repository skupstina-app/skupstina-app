// "Kad je to bilo", in words, for a day (YYYY-MM-DD, Belgrade): one vocabulary for the whole site.
// Pasted into js/05-core.js at /*@kada*/ as plain functions (build.mjs), and checked by test/kada.test.mjs.
//   past:   danas, juče, prekjuče, pre 3 dana … pre 6 dana, pre nedelju dana, pre 8 dana … pre 13 dana,
//           pre dve nedelje (14-17), pre tri nedelje (18-24), pre mesec dana (25-37), pre mesec i po (38-44)
//   ahead:  danas, sutra, prekosutra, za 3 dana … za 6 dana, za nedelju dana, … the same steps with "za"
//   after 44 days (o.max can make it shorter, never longer) the date itself: "12. oktobar", with the year when it is not this one.
// kada(d, {cap, rel, max, now}): cap = first letter upper case; rel = "" instead of the date when the day is out of range
// (for places that have the date next to it anyway); now = a time in ms (tests).
// kadaN(d, now) = whole days since d (negative = ahead); kadaDatum(d, now) = the date as words.
const KADA_MON = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septembar", "oktobar", "novembar", "decembar"];
const kadaBg = (now) => new Date(now).toLocaleDateString("en-CA", { timeZone: "Europe/Belgrade" });
export function kadaN(d, now = Date.now()) {
  return Math.round((Date.parse(kadaBg(now)) - Date.parse(String(d).slice(0, 10))) / 864e5);
}
export function kadaDatum(d, now = Date.now()) {
  const [y, m, dd] = String(d).slice(0, 10).split("-").map(Number);
  return `${dd}. ${KADA_MON[m - 1]}${y !== +kadaBg(now).slice(0, 4) ? " " + y + "." : ""}`;
}
export function kada(d, o = {}) {
  if (!/^\d{4}-\d\d-\d\d/.test(String(d || ""))) return "";
  const now = o.now ?? Date.now(), n = kadaN(d, now), a = Math.abs(n), p = n > 0 ? "pre " : "za ";
  let s = "";
  if (a <= Math.min(o.max ?? 44, 44)) {
    s = n === 0 ? "danas"
      : a === 1 ? (n > 0 ? "juče" : "sutra")
      : a === 2 ? (n > 0 ? "prekjuče" : "prekosutra")
      : a === 7 ? p + "nedelju dana"
      : a < 14 ? p + a + " dana"
      : a < 18 ? p + "dve nedelje"
      : a < 25 ? p + "tri nedelje"
      : a < 38 ? p + "mesec dana"
      : p + "mesec i po";
  }
  if (!s) { if (o.rel) return ""; s = kadaDatum(d, now); }
  return o.cap ? s[0].toUpperCase() + s.slice(1) : s;
}
