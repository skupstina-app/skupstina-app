// Avatar catalogue: the pictures that come with the code (assets/avatars/64 = free, assets/avatars/locked = opened with an
// achievement) plus the ones the super admin uploads in Admin meni → Avatari (D1 av_cat, PNG 64×64 in the row). A row in av_cat
// with no picture only changes a built-in one (its state or name). State: free (anyone picks it), locked (opened one by one with
// achievements, src/achievements.mjs), off (not offered; whoever has it keeps it). Pure functions + SQL, so the tests can run them.

export const AV_STATES = ["free", "locked", "off"];
/** Rarity of a locked picture (how often a draw gives it, RAR_W in src/achievements.mjs; the padlock tile is tinted grey / green /
 *  purple). Free ones have none. */
export const AV_RARITIES = ["common", "rare", "epic"];
/** Names of the built-in pictures (screen readers, Admin meni); an upload brings its own. */
export const AV_LABELS = { cupic: "Bradonja s naočarima", konj: "Konj", novi: "Senka", poslanik_brkovi: "Poslanik s brkovima", poslanik_mahanje: "Poslanik maše", novinarka: "Novinarka", poslanik_munja: "Poslanik munja" };
export const AV_TABLE = "CREATE TABLE IF NOT EXISTS av_cat(id TEXT PRIMARY KEY, state TEXT NOT NULL, label TEXT, png BLOB, at INTEGER, rar TEXT)";
export const AV_ROWS_SQL = "SELECT id, state, label, png IS NOT NULL AS up, at, rar FROM av_cat ORDER BY at, id";
/** When a picture becomes locked, whoever has it on now keeps it: an "opened" row that costs no achievement (?1 avatar, ?2 now). */
export const GRANDFATHER_SQL = "INSERT INTO unl(uid,av,at,free) SELECT id,avatar,?2,1 FROM users WHERE avatar=?1 ON CONFLICT DO NOTHING";

/** Built-in list [{id, state}] + av_cat rows → the catalogue [{id, state, label, up, rar}], built-ins first, then uploads by time. */
export function mergeCat(builtin, rows) {
  const by = new Map(rows.map((r) => [r.id, r]));
  const st = (s, d) => (AV_STATES.includes(s) ? s : d);
  const rar = (r) => (AV_RARITIES.includes(r) ? r : "common");
  const out = builtin.map((b) => {
    const r = by.get(b.id);
    by.delete(b.id);
    return { id: b.id, state: st(r?.state, b.state), label: r?.label || AV_LABELS[b.id] || b.id, up: false, rar: rar(r?.rar) };
  });
  for (const r of by.values()) if (r.up) out.push({ id: r.id, state: st(r.state, "off"), label: r.label || r.id, up: true, rar: rar(r.rar) });
  return out;
}

/** What the avatar picker of one account gets: free ones and locked ones it has opened with their names, locked ones it hasn't
 *  as id + rarity only (a padlock tile tinted by rarity; the name would give the surprise away). Off ones are left out unless it is the one on now. */
export function pickerList(cat, owned, current) {
  return cat.filter((c) => c.state !== "off" || c.id === current).map((c) =>
    c.state === "locked" && !owned.includes(c.id) ? { id: c.id, st: "locked", rar: c.rar || "common" } : { id: c.id, st: c.state === "locked" ? "mine" : "free", label: c.label });
}

/** May this account put on avatar `a`? free: yes; locked: if it opened it; off: only if it already has it on. */
export function mayWear(cat, a, owned, current) {
  const c = cat.find((x) => x.id === a);
  if (!c) return false;
  if (c.state === "free") return true;
  if (c.state === "locked") return owned.includes(a);
  return a === current;
}

/** A 64×64 PNG (signature + IHDR width/height), at most 64 KB. */
export function pngOk(b) {
  if (!(b instanceof Uint8Array) || b.length < 33 || b.length > 65536) return false;
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (sig.some((v, i) => b[i] !== v)) return false;
  const u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  return String.fromCharCode(...b.slice(12, 16)) === "IHDR" && u32(16) === 64 && u32(20) === 64;
}

/** Id for an upload: the name in plain Latin letters (Cyrillic and č/ć/š/ž/đ folded), plus a short random tail. */
export function avId(label, rnd = Math.random) {
  const CY = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s" };
  const s = String(label || "").toLowerCase().replace(/[а-шђјљњћџ]/g, (c) => CY[c] || "").replace(/đ/g, "dj").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "avatar";
  return s + "_" + Math.floor(rnd() * 36 ** 4).toString(36).padStart(4, "0");
}
