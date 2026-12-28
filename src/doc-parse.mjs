// Old Word files (.doc, the binary format) → paragraphs. The Assembly still publishes many calls and hearing decisions this way.
// A .doc is a small file system (OLE2/CFB): the stream WordDocument holds the text, the table stream says where its pieces are.
const END = 0xfffffffa;
const CP = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

function streams(b, dv) {
  const ss = 1 << dv.getUint16(30, true), ms = 1 << dv.getUint16(32, true), cutoff = dv.getUint32(56, true);
  const at = (n) => (n + 1) * ss, per = ss / 4, max = Math.ceil(b.length / ss);
  const fatS = [];
  for (let i = 0; i < 109; i++) { const s = dv.getUint32(76 + i * 4, true); if (s < END) fatS.push(s); }
  for (let d = dv.getUint32(68, true), k = 0; d < END && k < max; k++) {
    for (let i = 0; i < per - 1; i++) { const s = dv.getUint32(at(d) + i * 4, true); if (s < END) fatS.push(s); }
    d = dv.getUint32(at(d) + (per - 1) * 4, true);
  }
  const fat = (n) => { const s = fatS[Math.floor(n / per)]; return s === undefined ? 0xffffffff : dv.getUint32(at(s) + (n % per) * 4, true); };
  const join = (parts, size) => { const o = new Uint8Array(size); let p = 0; for (const x of parts) { if (p >= size) break; const y = x.subarray(0, size - p); o.set(y, p); p += y.length; } return o; };
  const chain = (s) => { const out = []; for (let k = 0; s < END && k <= max; k++) { out.push(b.subarray(at(s), at(s) + ss)); s = fat(s); } return out; };
  const whole = (s) => { const c = chain(s); return join(c, c.length * ss); };
  const dir = whole(dv.getUint32(48, true)), dd = new DataView(dir.buffer);
  const mf = whole(dv.getUint32(60, true)), md = new DataView(mf.buffer);
  const ent = {};
  let root = null;
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nl = dd.getUint16(o + 64, true), type = dir[o + 66];
    if (!type || nl < 2 || nl > 64) continue;
    const e = { start: dd.getUint32(o + 116, true), size: dd.getUint32(o + 120, true) };
    if (type === 5) root = e; else ent[new TextDecoder("utf-16le").decode(dir.subarray(o, o + nl - 2))] = e;
  }
  let mini = null;
  return (name) => {
    const e = ent[name];
    if (!e || e.size > b.length) return null;
    if (e.size >= cutoff) return join(chain(e.start), e.size);
    if (!mini) mini = root ? whole(root.start) : new Uint8Array(0);
    const out = [];
    for (let s = e.start, k = 0; s < END && k <= mini.length / ms; k++) { out.push(mini.subarray(s * ms, (s + 1) * ms)); s = s * 4 + 4 <= mf.length ? md.getUint32(s * 4, true) : 0xffffffff; }
    return join(out, e.size);
  };
}

export const isDoc = (b) => b.length > 1536 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

/** ArrayBuffer of a .doc → its paragraphs (main text only), trimmed, without empty ones */
export function docParas(buf) {
  const b = new Uint8Array(buf);
  if (!isDoc(b)) throw new Error("not a .doc");
  const get = streams(b, new DataView(b.buffer, b.byteOffset, b.byteLength));
  const w = get("WordDocument");
  if (!w) throw new Error("no WordDocument");
  const wv = new DataView(w.buffer), flags = wv.getUint16(10, true);
  if (flags & 0x100) throw new Error("encrypted .doc");
  const t = get(flags & 0x200 ? "1Table" : "0Table");
  if (!t) throw new Error("no table stream");
  const tv = new DataView(t.buffer), main = wv.getUint32(0x4c, true);
  let p = wv.getUint32(0x1a2, true);
  const end = p + wv.getUint32(0x1a6, true);
  while (p < end && t[p] === 1) p += 3 + tv.getUint16(p + 1, true);
  if (p >= end || t[p] !== 2) throw new Error("no piece table");
  const n = (tv.getUint32(p + 1, true) - 4) / 12, cp = p + 5, pcd = cp + (n + 1) * 4;
  let s = "";
  for (let i = 0; i < n && s.length < main; i++) {
    const len = tv.getUint32(cp + i * 4 + 4, true) - tv.getUint32(cp + i * 4, true), fc = tv.getUint32(pcd + i * 8 + 2, true);
    if (fc & 0x40000000) { const o = (fc & 0x3fffffff) >>> 1; for (const c of w.subarray(o, o + len)) s += c >= 0x80 && c < 0xa0 ? CP[c - 0x80] : String.fromCharCode(c); }
    else s += new TextDecoder("utf-16le").decode(w.subarray(fc, fc + len * 2));
  }
  return s.slice(0, main).replace(/\x13[^\x13\x14\x15]*\x14?/g, "").replace(/\x15/g, "").split(/[\r\x07\x0c]/)
    .map((x) => x.replace(/[\x0b\t\xa0]/g, " ").replace(/[\x00-\x1f]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
}
