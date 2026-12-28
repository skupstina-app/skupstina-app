// The guided tour's geometry (js/82-tura.js): where the bubble goes and the shape cut out of the blurred layer.
// Plain functions, pasted into the page by build.mjs at /*@tura*/ and checked by test/tura.test.mjs.
/** Bubble position. holes = [{x,y,w,h}] in the order they are shown; the bubble belongs to the last one. Of the places next to
    each hole (below, above, right, left; pushed inside the screen) it takes the one that covers the holes least, the first
    one when equal. side = where the hole is seen from ("" = no arrow: it had to lie over it), ax/ay = the arrow's place on the edge. */
export function turPlace(vw, vh, bw, bh, holes, gap = 16, m = 12) {
  const fit = (v, max) => Math.max(m, Math.min(max - m, v));
  if (!holes.length) return { x: Math.round((vw - bw) / 2), y: Math.round((vh - bh) / 2), side: "", a: 0 };
  let best = null;
  [...holes].reverse().forEach((h) => {
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
    [["down", cx - bw / 2, h.y + h.h + gap], ["up", cx - bw / 2, h.y - gap - bh], ["right", h.x + h.w + gap, cy - bh / 2], ["left", h.x - gap - bw, cy - bh / 2]].forEach(([side, x0, y0]) => {
      const x = Math.round(fit(x0, vw - bw)), y = Math.round(fit(y0, vh - bh));
      const cover = holes.reduce((s, o) => s + Math.max(0, Math.min(x + bw, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + bh, o.y + o.h) - Math.max(y, o.y)), 0);
      if (best && cover >= best.cover) return;
      const v = side === "down" || side === "up", moved = Math.abs(v ? y - y0 : x - x0) > 1;
      const a = v ? Math.max(20, Math.min(bw - 20, cx - x)) : Math.max(20, Math.min(bh - 20, cy - y));
      best = { x, y, side: cover || moved ? "" : side, a: Math.round(a), cover };
    });
  });
  return best;
}
/** Two holes that overlap would fill each other in again (even-odd), so: one that lies inside another is not cut (it only gets its frame),
    and one that starts under the edge of the hole above it begins where that one ends. → {cut, frame} */
export function turCut(holes) {
  const H = holes.map((h) => ({ ...h })), hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  const cut = H.filter((a) => !H.some((b) => b !== a && inside(a, b)));
  for (const a of cut) for (const b of cut) if (a !== b && a.y <= b.y && hit(a, b)) { const y = a.y + a.h; b.h -= y - b.y; b.y = y; }
  return { cut: cut.filter((h) => h.h > 8), frame: H.filter((h) => h.h > 8) };
}
/** A rectangle with the brand's stepped pixel corners (--step in 00-base.css) as an SVG path. */
export function turStep({ x, y, w, h }) {
  const r = Math.round, X = r(x), Y = r(y), R = r(x + w), B = r(y + h);
  return `M${X + 4} ${Y}H${R - 4}V${Y + 2}H${R - 2}V${Y + 4}H${R}V${B - 4}H${R - 2}V${B - 2}H${R - 4}V${B}H${X + 4}V${B - 2}H${X + 2}V${B - 4}H${X}V${Y + 4}H${X + 2}V${Y + 2}H${X + 4}Z`;
}
