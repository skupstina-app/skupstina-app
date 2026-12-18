// Arhiva: which days are new to this visitor, and which ones they saved. Pure state functions (no page, no storage):
// pasted into js/05-core.js at /*@arseen*/ as plain functions (build.mjs), checked by test/arseen.test.mjs; 65-arhiva.js keeps
// the state in localStorage "ar-st".
//   state {seen: [key], un: [key], saved: [key], notes: {key: text}, seeded: {sk: 0|1, odb: 0|1}}
//   A note belongs to a saved day (kept when the day is unsaved, shown and searched only while it is saved), at most ARS_NOTE letters.
//   key = "s:<date>" for a plenary day, "o:<id>" for a committee sitting.
//   A day is new when it is not in `seen` and is at most ARS_DAYS old; `un` = marked "neviđeno" by hand, new at any age.
//   The first time a list is loaded for a visitor (`seeded`) everything in it counts as seen, so nobody starts with a full list of marks.
export const ARS_DAYS = 45;
export const ARS_NOTE = 500;
export const arsKey = (kind, id) => (kind === "odb" ? "o:" : "s:") + id;
export const arsFresh = () => ({ seen: [], un: [], saved: [], notes: {}, seeded: { sk: 0, odb: 0 } });
export function arsParse(raw) {
  const s = arsFresh();
  try {
    const j = JSON.parse(raw || "null");
    if (!j || typeof j !== "object") return s;
    for (const k of ["seen", "un", "saved"]) if (Array.isArray(j[k])) s[k] = j[k].filter((x) => typeof x === "string");
    if (j.notes && typeof j.notes === "object") for (const k of Object.keys(j.notes)) if (typeof j.notes[k] === "string" && j.notes[k].trim()) s.notes[k] = j.notes[k].slice(0, ARS_NOTE);
    if (j.seeded) { s.seeded.sk = j.seeded.sk ? 1 : 0; s.seeded.odb = j.seeded.odb ? 1 : 0; }
  } catch (e) {}
  return s;
}
// first load of a kind's list: everything in it is seen. An empty list seeds nothing (a failed answer must not hide later days).
export function arsSeed(st, kind, keys) {
  if (st.seeded[kind] || !keys.length) return st;
  const seen = new Set(st.seen);
  keys.forEach((k) => seen.add(k));
  return { ...st, seen: [...seen], seeded: { ...st.seeded, [kind]: 1 } };
}
export function arsIsNew(st, key, date, now) {
  if (st.un.includes(key)) return true;
  if (st.seen.includes(key)) return false;
  const age = Math.round((Date.parse(new Date(now).toLocaleDateString("en-CA", { timeZone: "Europe/Belgrade" })) - Date.parse(String(date).slice(0, 10))) / 864e5);
  return age >= 0 && age <= ARS_DAYS;
}
// on = true: seen; false: "neviđeno" (new again, whatever its age)
export function arsSeen(st, keys, on) {
  const seen = new Set(st.seen), un = new Set(st.un);
  keys.forEach((k) => { if (on) { seen.add(k); un.delete(k); } else { seen.delete(k); un.add(k); } });
  return { ...st, seen: [...seen], un: [...un] };
}
export function arsSave(st, keys, on) {
  const saved = new Set(st.saved);
  keys.forEach((k) => (on ? saved.add(k) : saved.delete(k)));
  return { ...st, saved: [...saved] };
}
// text "" (after trimming) takes the note away
export function arsNote(st, key, text) {
  const notes = { ...st.notes }, t = String(text || "").trim().slice(0, ARS_NOTE);
  if (t) notes[key] = t; else delete notes[key];
  return { ...st, notes };
}
