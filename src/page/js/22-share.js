/* share card (Podešavanja → Podeli, the glue is in 20-chat.js): a 1080×1920 Story picture of the account, drawn on a canvas.
   Brand layout: the hero sky (--sky) with the "skupština.app" wordmark, the pixel building (LOGO in scripts/icons.py) standing on
   the card like the live window over the hero, the pixel-square hall at the bottom. Teal only for the flag and the live dot.
   What must be read stays inside y 250…1600 (Instagram lays its own bars over the top and bottom of a Story).
   d = {dark, t (Latin → Cyrillic, or none), name, color:[light,dark], av, badge, crown (Images or null), secs, rank, fav:{name,f,img}|null} */
const SC_LOGO = [
  "...........#...........", "...........#...........", "...........#...........", "..........###..........",
  ".........#####.........", "........#######........", ".......#########.......", ".......#-#-#-#-#.......",
  ".......#########.......", ".....#############.....", "...#################...", ".#####################.",
  "..###################..", "..#.#.#.#.....#.#.#.#..", "..#.#.#.#.....#.#.#.#..", "..#.#.#.#..#..#.#.#.#..",
  "..#.#.#.#.###.#.#.#.#..", "..#.#.#.#.###.#.#.#.#..", "..#.#.#.#.###.#.#.#.#..", ".#####################.",
  "#######################"];
const SC_FLAG = [[12, 0], [13, 0], [14, 0], [12, 1], [13, 1]];


/* the stepped corner of the design system (--step), scaled: s = size of one step */
function scStep(c, x, y, w, h, s) {
  c.beginPath();
  c.moveTo(x + 2 * s, y); c.lineTo(x + w - 2 * s, y); c.lineTo(x + w - 2 * s, y + s); c.lineTo(x + w - s, y + s); c.lineTo(x + w - s, y + 2 * s);
  c.lineTo(x + w, y + 2 * s); c.lineTo(x + w, y + h - 2 * s); c.lineTo(x + w - s, y + h - 2 * s); c.lineTo(x + w - s, y + h - s); c.lineTo(x + w - 2 * s, y + h - s);
  c.lineTo(x + w - 2 * s, y + h); c.lineTo(x + 2 * s, y + h); c.lineTo(x + 2 * s, y + h - s); c.lineTo(x + s, y + h - s); c.lineTo(x + s, y + h - 2 * s);
  c.lineTo(x, y + h - 2 * s); c.lineTo(x, y + 2 * s); c.lineTo(x + s, y + 2 * s); c.lineTo(x + s, y + s); c.lineTo(x + 2 * s, y + s); c.closePath();
}
/* MP photo shape (--ph4/--ph6): one step per corner */
function scPh(c, x, y, w, h, s) {
  c.beginPath();
  c.moveTo(x + s, y); c.lineTo(x + w - s, y); c.lineTo(x + w - s, y + s); c.lineTo(x + w, y + s); c.lineTo(x + w, y + h - s); c.lineTo(x + w - s, y + h - s);
  c.lineTo(x + w - s, y + h); c.lineTo(x + s, y + h); c.lineTo(x + s, y + h - s); c.lineTo(x, y + h - s); c.lineTo(x, y + s); c.lineTo(x + s, y + s); c.closePath();
}
function scCover(c, img, x, y, w, h, fy) {
  const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r;
  c.drawImage(img, x + (w - iw) / 2, y + (h - ih) * (fy ?? .5), iw, ih);
}
function scFit(c, t, max, size, weight, fam) {
  let s = size; do { c.font = `${weight} ${s}px ${fam}`; if (c.measureText(t).width <= max) break; s -= 2; } while (s > 28);
  if (c.measureText(t).width > max) { while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); t += "…"; }
  return t;
}

function storyCard(d) {
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), dark = !!d.dark, t = d.t || (x => x);
  const T = dark
    ? { bg: "#111211", card: "#1a1c1b", ink: "#ecebe6", mute: "#a3a39e", line: "rgba(255,255,255,.09)", edge: "#2c2e2d", sky: "#16233d", dots: "rgba(255,255,255,.1)", bld: "#ecebe6", win: "#6a6c69", live: "#5fc2b6", chip: "#222423", sh: "rgba(0,0,0,.5)" }
    : { bg: "#f5f5f2", card: "#ffffff", ink: "#171717", mute: "#646462", line: "rgba(0,0,0,.08)", edge: "#e4e3de", sky: "#5d97de", dots: "rgba(0,0,0,.12)", bld: "#171717", win: "#969693", live: "#1f7a72", chip: "#efeee9", sh: "rgba(0,0,0,.10)" };
  const DISP = '"Wix Madefor Display","Wix Madefor Text",sans-serif', TXT = '"Wix Madefor Text",sans-serif', PX = '"Departure Mono",monospace';
  c.textBaseline = "alphabetic"; c.imageSmoothingEnabled = false;

  /* sky down to the card's top, paper below */
  const cells = []; if (d.rank) cells.push("rank"); if (d.fav) cells.push("fav");
  const CT = 720, CX = 72, CW = W - 144, CB = CT + (cells.length ? 752 : 560);
  c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
  c.fillStyle = T.sky; c.fillRect(0, 0, W, CT + 120);

  /* wordmark */
  c.fillStyle = "#ffffff"; c.textAlign = "center"; c.font = `500 128px ${DISP}`;
  { /* three pieces, so the dot is our teal as in the header; shrunk together if the font is wider than the picture */
    const [a, b] = ["skupština", "skupština."].map(t => c.measureText(t).width), all = c.measureText("skupština.app").width, k = Math.min(1, (W - 144) / all);
    c.save(); c.translate(W / 2 - all * k / 2, 340); c.scale(k, 1); c.textAlign = "left";
    c.fillText("skupština", 0, 0); c.fillText("app", b, 0); c.fillStyle = T.live; c.fillRect(Math.round((a + b) / 2 - 9), -18, 18, 18); c.restore();
  }

  /* the pixel building, standing on the card */
  const S = 14, LW = SC_LOGO[0].length * S, LH = SC_LOGO.length * S, LX = (W - LW) / 2, LY = CT - LH;
  /* card with a soft drop (the --ring of the app, simplified) */
  c.save(); c.shadowColor = T.sh; c.shadowBlur = 48; c.shadowOffsetY = 18; c.fillStyle = T.card; scStep(c, CX, CT, CW, CB - CT, 8); c.fill(); c.restore();
  c.fillStyle = T.card; scStep(c, CX, CT, CW, CB - CT, 8); c.fill();
  SC_LOGO.forEach((r, y) => { for (let x = 0; x < r.length; x++) { if (r[x] === "#") c.fillStyle = T.bld; else if (r[x] === "-") c.fillStyle = T.win; else continue; c.fillRect(LX + x * S, LY + y * S, S, S); } });
  c.fillStyle = T.live; SC_FLAG.forEach(([x, y]) => c.fillRect(LX + x * S, LY + y * S, S, S));

  /* avatar, left (pixel art, 64 px files: 3× with no smoothing); name + badges to its right */
  const AS = 192, AX = CX + 64, AY = CT + 72;
  c.save(); scStep(c, AX, AY, AS, AS, 6); c.clip(); c.fillStyle = T.chip; c.fillRect(AX, AY, AS, AS); if (d.av) scCover(c, d.av, AX, AY, AS, AS); c.restore();
  const NX = AX + AS + 40, NW = CX + CW - 64 - NX;
  c.textAlign = "left";
  const IS = 56, my = AY + AS / 2; let ix = NX;
  if (d.badge) { c.drawImage(d.badge, ix, my - IS / 2, IS, IS); ix += IS + 12; }
  if (d.crown) { c.drawImage(d.crown, ix, my - IS / 2, IS, IS); ix += IS + 12; }
  if (ix > NX) ix += 4;
  c.fillStyle = d.color ? d.color[dark ? 1 : 0] : T.ink;
  const nm = scFit(c, d.name || "", CX + CW - 64 - ix, 64, 500, DISP); c.textBaseline = "middle"; c.fillText(nm, ix, my + 2); c.textBaseline = "alphabetic";

  /* the hero number: hours watched */
  c.fillStyle = T.ink; c.textAlign = "left";
  c.font = `400 132px ${PX}`; c.fillText(wFmt(d.secs), CX + 64, CT + 440);
  c.fillStyle = T.mute; c.font = `400 36px ${TXT}`; c.fillText(t("gledanja Skupštine"), CX + 64, CT + 496);

  /* two cells: Rang place, favourite MP */
  const RY = CT + 552; if (cells.length) { c.fillStyle = T.line; c.fillRect(CX + 64, RY, CW - 128, 2); }
  /* the Rang cell only needs "#n": with both, it gets 280 px and the favourite MP the rest */
  const RW = 280, cw = cells.length > 1 ? null : CW - 128;
  cells.forEach((k, i) => {
    const x = CX + 64 + (i ? RW : 0), y = RY + 40, w = cw || (i ? CW - 128 - RW : RW);
    if (i) { c.fillStyle = T.line; c.fillRect(x - 1, y - 8, 2, 112); }
    const px = x + (i ? 40 : 0);
    if (k === "rank") {
      c.fillStyle = T.mute; c.font = `400 30px ${TXT}`; c.fillText(t("Rang lista"), px, y + 22);
      c.fillStyle = T.ink; c.font = `400 66px ${PX}`; c.fillText("#" + d.rank, px, y + 98);
    } else {
      const f = d.fav, P = f.img ? 96 : 0;
      if (P) { c.save(); scPh(c, px, y, P, P, 6); c.clip(); c.fillStyle = T.chip; c.fillRect(px, y, P, P);
      if (f.img) { c.imageSmoothingEnabled = true; scCover(c, f.img, px, y, P, P, .2); c.imageSmoothingEnabled = false; }
      c.restore(); }
      const tx = px + (P ? P + 24 : 0), tw = x + w - tx;
      c.fillStyle = T.mute; c.font = `400 30px ${TXT}`; c.fillText(t(f.f ? "Omiljena poslanica" : "Omiljeni poslanik"), tx, y + 22, tw);
      c.fillStyle = T.ink; const fn = scFit(c, t(f.name), tw, 40, 500, DISP); c.fillText(fn, tx, y + 80);
    }
  });

  /* the hall: square seats in a half circle, rising from the bottom edge (the pixel-square hall map of the app) */
  c.fillStyle = T.dots;
  const hy = Math.max(H - 56, CB + 600);
  for (let r = 132; r <= 352; r += 44) {
    const n = Math.round(Math.PI * r / 44);
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, x = W / 2 - Math.cos(a) * r, y = hy - Math.sin(a) * r;
      if (y < H + 10) c.fillRect(Math.round(x - 9), Math.round(y - 9), 18, 18); }
  }

  /* the address under the card */
  c.textAlign = "center"; c.font = `400 44px ${PX}`; const u = "www.skupstina.app", uw = c.measureText(u).width;
  c.fillStyle = T.live; c.fillRect(W / 2 - uw / 2 - 26, CB + 86, 18, 18);
  c.fillStyle = T.mute; c.fillText(u, W / 2 + 14, CB + 106);
  return cv;
}
