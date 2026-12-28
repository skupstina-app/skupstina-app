// Committees (odbori): reading the Assembly's pages. Only parsing here (no network, no D1), so test/odbori.test.mjs can
// check every rule against real snippets. src/odbori.js fetches, stores and serves.

// ---- text ----
// Cyrillic words with Latin look-alike letters inside ("седницa") are made all Cyrillic first, then everything becomes
// plain lower-case Latin without diacritics (č ć → c, đ → dj), so one rule matches Cyrillic and Latin titles alike.
const HG = { a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у", A: "А", C: "С", E: "Е", O: "О", P: "Р", X: "Х", H: "Н", K: "К", M: "М", T: "Т", B: "В" };
const CY = "абвгдђежзијклљмнњопрстћуфхцчџш";
const LA = ["a", "b", "v", "g", "d", "dj", "e", "z", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p", "r", "s", "t", "c", "u", "f", "h", "c", "c", "dz", "s"];
const LAD = ["a", "b", "v", "g", "d", "đ", "e", "ž", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p", "r", "s", "t", "ć", "u", "f", "h", "c", "č", "dž", "š"];
export const fold = (s) => String(s || "").split(/(\s+)/).map((w) => (/[Ѐ-ӿ]/.test(w) ? w.replace(/[acepxyACEOPXHKMTB]/g, (c) => HG[c]) : w)).join("")
  .toLowerCase().split("").map((c) => { const i = CY.indexOf(c); return i < 0 ? c : LA[i]; }).join("")
  .replace(/đ/g, "dj").normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Cyrillic → Serbian Latin with diacritics (for text shown on the page; the page itself switches to Cyrillic on request). */
export const lat = (s) => [...String(s || "")].map((c) => {
  const l = c.toLowerCase(), i = CY.indexOf(l);
  if (i < 0) return c;
  const r = LAD[i];
  return c === l ? r : r[0].toUpperCase() + r.slice(1);
}).join("");
export const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
/** "ARSIĆ  ALEKSANDAR" (surname first, capitals) → "Aleksandar Arsić" */
export const nameCase = (s) => String(s || "").trim().toLocaleLowerCase("sr").split(/\s+/).map((w) => w.split("-").map((p) => (p ? p[0].toLocaleUpperCase("sr") + p.slice(1) : p)).join("-")).join(" ");

// ---- the committees ----
// id = the Assembly's own page id (…/odbori.177.895.html); short = the chip on our pages; re = a rule on fold(text).
// The full names come from the Assembly's list page (sastav); a committee missing here still works with its full name.
export const BODIES = [
  { id: 178, short: "Ustavna pitanja", re: /ustavn\w* pitanj/ },
  { id: 177, short: "Odbrana", re: /za odbranu|odbran\w* i unutrasnj/ },
  { id: 176, short: "Spoljni poslovi", re: /spoljn\w* poslov/ },
  { id: 175, short: "Pravosuđe", re: /pravosudj/ },
  { id: 174, short: "Ljudska prava", re: /ljudsk\w* i manjinsk/ },
  { id: 173, short: "Dijaspora", re: /dijaspor/ },
  { id: 172, short: "Privreda", re: /\bprivred/ },
  { id: 171, short: "Finansije", re: /finansij/ },
  { id: 170, short: "Poljoprivreda", re: /poljoprivred/ },
  { id: 169, short: "Saobraćaj", re: /prostorn\w* planiranj/ },
  { id: 168, short: "Obrazovanje", re: /obrazovanj/ },
  { id: 167, short: "Kosovo i Metohija", re: /kosov/ },
  { id: 166, short: "Kultura", re: /kultur\w* i informisanj/ },
  { id: 165, short: "Rad", re: /socijaln\w* pitanj|smanjenj\w* siromastv/ },
  { id: 164, short: "Zdravlje i porodica", re: /zdravlj\w* i porodic/ },
  { id: 163, short: "Životna sredina", re: /zivotn\w* sredin/ },
  { id: 162, short: "Evropske integracije", re: /evropsk\w* integracij/ },
  { id: 161, short: "Administrativni", re: /administrativn/ },
  { id: 160, short: "Službe bezbednosti", re: /kontrol\w* sluzb/ },
  { id: 159, short: "Prava deteta", re: /prava detet/ },
];
export const bodyOf = (text) => { const s = fold(text); const b = BODIES.find((x) => x.re.test(s)); return b ? b.id : null; };

/** The committee named first after the word "odbor" (a hearing's title or its decision, whose letterhead is the organiser), else null. */
export function organizerOf(text) {
  const s = fold(text);
  for (const m of s.matchAll(/\bodbor\w*\s+(?:za|o)\s/g)) {
    const part = s.slice(m.index, m.index + 130).split(/\bodbor/)[1] || "";
    const hit = BODIES.map((b) => ({ id: b.id, i: ("odbor" + part).search(b.re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)[0];
    if (hit) return hit.id;
  }
  return null;
}

// ---- public hearings (javna slušanja, Poslovnik čl. 83-84): a committee organises them, the title says only the topic ----
/** "javno slušanje: Primena propisa … 28.12.2026. u 15.00 časova" → "Primena propisa …"; no topic → null */
export function topicOf(title) {
  let t = lat(strip(title)).replace(/^.*?javn\S*\s+slušanj[^\s:]*/i, "").replace(/\s*\d{1,2}\.\s?\d{1,2}\.\s?\d{4}\.?(?:\s*u\s+\d{1,2}[.,:]\d{2}(?:\s*(?:časova|h))?)?\s*$/i, "").trim();
  const m = /^(?:Odbora\s.*?)?\bna temu\b\s*:?\s*(.+)$/i.exec(t);
  if (m) t = m[1]; else if (/^Odbora\s/i.test(t) || !/^\s*[:–-]/.test(t)) return null;
  t = t.replace(/^[\s:–-]+/, "").trim();
  const q = /^[„"“](.*)[“”"]$/.exec(t);
  if (q && !/[„“”"]/.test(q[1])) t = q[1];
  return t.length > 3 ? t[0].toLocaleUpperCase("sr") + t.slice(1) : null;
}
const words = (s) => new Set(fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 4).map((w) => w.slice(0, 6)));
/** how much of topic a is in text b, 0-1 (word stems, so cases don't matter) */
export function topicIn(a, b) {
  const A = words(a), B = words(b);
  return A.size ? [...A].filter((w) => B.has(w)).length / A.size : 0;
}
/** Which announced hearing a title is about: the one with its topic; without a topic only when there is a single one. */
export function hearingOf(events, topic) {
  if (!topic) return events.length === 1 ? events[0] : null;
  const m = events.map((e) => ({ e, x: topicIn(topicOf(e.title) || e.title, topic) })).sort((a, b) => b.x - a.x);
  return m.length && m[0].x >= 0.6 ? m[0].e : null;
}
/** Which committee decided to hold it: the report of an earlier sitting that speaks of a hearing on this topic. rows: [{body, text}] */
export function decidedBy(rows, topic) {
  const b = new Set(rows.filter((r) => /javn\w* slusanj/.test(fold(r.text)) && topicIn(topic, r.text) >= 0.6).map((r) => r.body));
  return b.size === 1 ? [...b][0] : null;
}
/** The decision or invitation (.doc/.docx): who organises, and its paragraphs (topic, aim, who is invited) */
export function parseHearing(paras) {
  const P = (paras || []).map((x) => String(x).trim()).filter(Boolean);
  return { body: organizerOf(P.join(" ")), info: P.filter((x) => x.length > 40).map((x) => lat(x).slice(0, 1200)).slice(0, 25) };
}

/** What of a hearing's paper is worth showing next to the picture: its numbered points and who takes part, without the letterhead,
 *  the legal grounds and the topic (shown on its own) */
export const hearingLines = (info, topic) => (info || []).filter((x) => {
  const f = fold(x);
  if (/^na osnovu clana|^o ?d ?l ?u ?k|^narodna skupstina|^broj/.test(f)) return false;
  if (!/^\d{1,2}\s*[.)]\s*\D|\bcilj|ucesni|govorni|pozvan|prisustvova/.test(f)) return false;
  return !topic || words(x).size > words(topic).size + 4 || topicIn(topic, x) < 0.9;
}).map((x) => x.replace(/^\s*\d{1,2}\s*[.)]\s*/, "")).slice(0, 8);

const ORD = [[/^prv/, 1], [/^drug/, 2], [/^trec/, 3], [/^cetvrt/, 4], [/^petnaest/, 15], [/^pet[aeiou]/, 5], [/^sesnaest/, 16], [/^sest/, 6],
  [/^sedamnaest/, 17], [/^sedm/, 7], [/^osamnaest/, 18], [/^osm/, 8], [/^devetnaest/, 19], [/^devet/, 9], [/^deset/, 10], [/^jedanaest/, 11],
  [/^dvanaest/, 12], [/^trinaest/, 13], [/^cetrnaest/, 14], [/^dvadeset/, 20]];
/** "Druga sednica", "nastavak 23. sednice", "ДРУГУ СЕДНИЦУ" → 2, 23, 2 */
export function ordOf(text) {
  const s = fold(text);
  const n = /(\d{1,3})\.\s*(?:sednic|javn)/.exec(s);
  if (n) return +n[1];
  const w = /([a-z]+)\s+(?:sednic|javn\w* slusanj)/.exec(s);
  if (w) for (const [re, k] of ORD) if (re.test(w[1])) return k;
  return null;
}
/** "10.12.2026." anywhere (also glued to a word: "Нишу19.08.2026.") → "2026-12-10" */
export function dmyOf(text) {
  const m = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(String(text || ""));
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}
const MON = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septembar", "oktobar", "novembar", "decembar"];
/** "Četvrtak, 10. decembar 2026." / "10. decembra 2026." / Cyrillic → "2026-12-10" */
export function longDate(text) {
  const s = fold(text);
  const m = /(\d{1,2})\.\s*([a-z]+)\s+(\d{4})/.exec(s);
  if (!m) return null;
  const i = MON.findIndex((x) => m[2].startsWith(x.slice(0, 3)) && (x !== "jun" || m[2].startsWith("jun")) && (x !== "jul" || m[2].startsWith("jul")));
  return i < 0 ? null : `${m[3]}-${String(i + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
const timeOf = (text) => { const m = /\b(\d{1,2})[.,:](\d{2})\b/.exec(String(text || "")); return m ? m[1].padStart(2, "0") + ":" + m[2] : null; };

/** What a title (YouTube upload, a stream's label, a calendar line) is about.
 *  kind: "sednica" (a committee sitting), "javno" (a public hearing), "skupstina" (a plenary sitting), or null for everything
 *  else (press conferences, meetings, visits). */
export function classify(title) {
  const s = fold(title);
  if (/konferencij|\bkzn\b|sastan|poset|obracanj|prijem|potpisuj|konsultacij|izjav/.test(s)) return null;
  let body = bodyOf(s), kind = null;
  if (/javn\w* slusanj/.test(s)) kind = "javno";
  else if (/sednic/.test(s) && /odbor/.test(s)) kind = body ? "sednica" : null;
  else if (/(sednic|zasedanj)/.test(s) && /(narodne skupstine|\bnsrs\b)/.test(s)) kind = "skupstina";
  if (!kind) return null;
  // a hearing's title is usually its topic: "zaštita životne sredine" there is what they talk about, not who organises it
  if (kind === "javno") body = organizerOf(s);
  return { kind, body: kind === "skupstina" ? 0 : body, ord: ordOf(s), date: dmyOf(title), time: /\bu\s+\d{1,2}[.,:]\d{2}/.test(s) ? timeOf(s.slice(s.search(/\bu\s+\d{1,2}[.,:]\d{2}/))) : null };
}

// ---- calendar: /php/calendar/calendar_small_ajax.php?display=list&calDate=YYYY-MM-DD&version=2 ----
/** → [{date, time, title, doc, room, kind, body}] for sittings only (plenary, committees, public hearings) */
export function parseCalendar(html, date) {
  const out = [];
  for (const li of String(html || "").matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) {
    const t = /<span class="date">\s*(\d{1,2})[.:](\d{2})/.exec(li[1]);
    const a = /<a href="([^"]+)"/.exec(li[1]);
    const text = strip(li[1].replace(/<span class="date">[\s\S]*?<\/span>/, ""));
    if (!text) continue;
    const c = classify(text);
    if (!c) continue;
    const place = (/\(([^()]*)\)\s*$/.exec(text) || [])[1] || "";
    const room = (/((?:mala|velika|plava|zelena|crvena)\s+sala|sala\s+[\wIVX]+)\s*$/i.exec(lat(place)) || [])[1] || null;
    out.push({ date, time: t ? t[1].padStart(2, "0") + ":" + t[2] : null, title: text.replace(/\s*\([^()]*\)\s*$/, ""), doc: a ? a[1] : null, room, kind: c.kind, body: c.body });
  }
  return out;
}

// ---- the call to a sitting (saziv .docx): ordinal, start time and agenda ----
export function parseAgenda(paras) {
  const P = (paras || []).map((p) => String(p).trim()).filter(Boolean);
  const k = P.findIndex((p) => fold(p).replace(/[^a-z]/g, "").startsWith("dnevnired"));
  let ord = null, time = null;
  for (const p of P.slice(0, k < 0 ? 15 : k)) {
    const f = fold(p);
    if (ord == null && /sednic/.test(f)) ord = ordOf(f.replace(/sednicu/, "sednica"));
    if (!time && /pocetkom/.test(f)) time = timeOf(f);
  }
  const items = [];
  if (k >= 0) for (const p of P.slice(k + 1)) {
    const f = fold(p);
    if (/^(sednica ce se odrzati|predsednik|clanovi odbora koji|napomena)/.test(f)) break;
    items.push(lat(p.replace(/^\s*(?:\d{1,2}\s*[.)]|[-–•])\s*/, "")).replace(/[;,]\s*$/, ""));
  }
  return { ord, time, items: items.filter((x) => x.length > 2).slice(0, 80) };
}

// ---- the plenary: its own pages (…/zasedanja.948.html lists the sittings; a sitting's page has the agenda the Assembly adopted) ----
const ENT = { bdquo: "„", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", scaron: "š", Scaron: "Š" };
const text = (h) => strip(String(h || "").replace(/&(\w+);/g, (m, k) => ENT[k] || m));
/** links on a listing page to news about plenary sittings → [{id, path, title}], in page order, each once. isPl(title) = is it a plenary sitting */
export function parseZasedanja(html, isPl) {
  const out = [], seen = new Set();
  for (const m of String(html || "").matchAll(/<a\b[^>]*href="([^"]*?\.(\d+)\.941\.html)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const title = lat(text(m[3]));
    if (!title || seen.has(m[2]) || /stenografsk/i.test(title) || !isPl(title)) continue;
    seen.add(m[2]);
    out.push({ id: +m[2], path: m[1].replace(/^https?:\/\/[^/]+/, ""), title });
  }
  return out;
}
/** A sitting's page, or the news that it was called: {title, date (of the sitting), time, items, adopted: the Assembly voted this agenda (not only proposed)}.
    The agenda is the list right after "…sledeći dnevni red:"; later lists on the page (candidates, groups) are not it. */
export function parseSednica(html) {
  const s = String(html || ""), h = /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(s);
  if (!h) return null;
  const title = lat(text(h[1])), after = s.slice(h.index + h[0].length), lead = text(after.slice(0, 6000));
  const f = fold(lead), called = /\bza\s+[a-z]+\s*,?\s+(\d{1,2}\.\s*[a-z]+\s+\d{4})/.exec(f);
  const posted = [...s.slice(0, h.index).matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => longDate(text(m[1]))).filter(Boolean).pop() || null;
  const tm = /pocetkom u\s+(\d{1,2})[.,:](\d{2})/.exec(f);
  const k = /dnevni\s+red\s*(?:<[^>]+>\s*|&nbsp;)*:/i.exec(lat(after));
  let items = [], adopted = false;
  if (k) { // lat() keeps no positions (one letter can become two), so the search runs on the Latin text throughout
    const L = lat(after), rest = L.slice(k.index + k[0].length);
    adopted = /(usvojil\w*|utvrdil\w*|odredjen)/.test(fold(text(L.slice(Math.max(0, k.index - 300), k.index))).split(/[.;]\s/).pop());
    const l = /<(ol|ul)\b[^>]*>([\s\S]*?)<\/\1>/.exec(rest);
    if (l && text(rest.slice(0, l.index)).length < 40) items = [...l[2].matchAll(/<li\b[^>]*>([\s\S]*?)(?=<\/li>|<li\b|$)/g)].map((m) => text(m[1]));
    else for (const p of rest.split(/<\/p>|<\/div>|<br\s*\/?>/).map(text).filter(Boolean)) { // no list: numbered lines
      const n = /^(\d{1,2})\s*[.)]\s*(.+)$/.exec(p);
      if (n && +n[1] === items.length + 1) items.push(n[2]); else if (items.length || p.length > 40) break;
    }
  }
  return { title, date: called ? longDate(called[1]) : posted, time: tm ? tm[1].padStart(2, "0") + ":" + tm[2] : null, items: items.map((x) => x.replace(/(?:\s*[;,]|\s+i|\.)\s*$/, "")).filter((x) => x.length > 2).slice(0, 80), adopted };
}
/** What the clipboard tab says about the plenary. key(title) = one sitting across its days. events = the calendar's plenary rows and YouTube's
    scheduled/live sittings [{date, time, title, room, agenda[]}], pages = sittings' pages [{date, title, items, adopted}].
    Today's sitting, else the next one announced, else null; the agenda only from the same sitting (its page first, then its call), never guessed. */
export function plenaryPick({ today, min = 0, events = [], pages = [], key }) {
  const t = (e) => (e.time ? +e.time.slice(0, 2) * 60 + +e.time.slice(3) : 0), by = (a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""));
  const E = [...events].sort(by), day = E.filter((e) => e.date === today);
  // two sittings on one day: the last one that has started (they can start early), else the first
  let e = day.filter((x) => t(x) <= min + 30).pop() || day[0] || null;
  if (!e) { const p = pages.find((x) => x.date === today); if (p) e = { date: today, time: p.time || null, title: p.title }; }
  const next = !e;
  if (!e) e = E.find((x) => x.date > today) || null;
  if (!e) return null;
  const k = e.title ? key(e.title) : null, near = (d) => d && d <= e.date && Date.parse(e.date) - Date.parse(d) < 45 * 864e5;
  const p = k && pages.filter((x) => x.items.length && near(x.date) && key(x.title) === k).sort((a, b) => (b.adopted ? 1 : 0) - (a.adopted ? 1 : 0))[0];
  const c = (e.agenda && e.agenda.length ? e : null) || (k && E.filter((x) => x.agenda && x.agenda.length && near(x.date) && key(x.title) === k).pop());
  return { d: e.date, t: e.time || null, n: e.title || null, r: e.room || null, a: p ? p.items : c ? c.agenda : [], next };
}

// ---- a committee's page (…/odbori.<id>.895.html): members and their roles ----
const ROLE = (r) => { const s = fold(r); return /zamenik predsednik/.test(s) ? "zp" : /predsednik/.test(s) ? "p" : /zamenik clan/.test(s) ? "zc" : /clan/.test(s) ? "c" : null; };
/** → [{mp, role}]: p predsednik, zp zamenik predsednika, c član, zc zamenik člana */
export function parseMembers(html) {
  const out = [], seen = new Set();
  // the role may be bold inside the brackets: "(<strong>zamenik predsednika</strong>)"
  for (const m of String(html || "").matchAll(/href="[^"]*?\.(\d+)\.891\.html"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,400}?)\(((?:<[^>]+>|[^()<]){3,80})\)/g)) {
    const role = ROLE(strip(m[4]));
    if (!role || seen.has(+m[1])) continue;
    seen.add(+m[1]);
    const w = strip(m[2]).split(/\s+/); // "VASILjEVIĆ BLAGOJEVIĆ  MILICA": surname(s) first, first name last
    out.push({ mp: +m[1], role, name: nameCase([w.at(-1), ...w.slice(0, -1)].join(" ")) });
  }
  return out;
}
/** The committee list page (odbori.895.html) → [{id, name}] */
export function parseBodies(html) {
  const out = [], seen = new Set();
  for (const m of String(html || "").matchAll(/href="[^"]*odbori\.(\d+)\.895\.html"[^>]*>\s*([^<]{6,160}?)\s*<\/a>/g)) {
    if (seen.has(+m[1]) || !/odbor/i.test(m[2])) continue;
    seen.add(+m[1]);
    out.push({ id: +m[1], name: strip(m[2]) });
  }
  return out;
}

// ---- a parliamentary group's page: who chairs it ----
export function parseGroupRoles(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/href="[^"]*?\.(\d+)\.891\.html"[^>]*>[^<]*<\/a>\s*<\/strong>\s*([^<]{3,60})</g)) {
    const r = ROLE(m[2]);
    if (r === "p" || r === "zp") out.push({ mp: +m[1], role: r });
  }
  return out;
}

// ---- activities: the list of committee news (…/radne-tela/odbori,-pododbori,-radne-grupe.954.html?offset=N) ----
export function parseActivityList(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<p class="posted">([^<]*)<\/p>\s*<h4><a title="[^"]*" href="([^"]+?\.(\d+)\.941\.html)">([^<]+)<\/a>/g))
    out.push({ page: +m[3], href: m[2], date: longDate(m[1]), title: strip(m[4]) });
  return out;
}

/** The page with public hearings only: any link to a report whose name says it is a hearing. Its day is not read here (on that page it can
 *  stand before or after the link, so it could be the neighbour's): the report itself says it. */
export function parseHearingList(html) {
  const out = [], seen = new Set();
  for (const m of String(html || "").matchAll(/<a\b([^>]*?)href="([^"]+?\.(\d+)\.941\.html)"([^>]*)>([\s\S]*?)<\/a>/g)) {
    const title = [strip(m[5]), strip((/title="([^"]*)"/.exec(m[1] + m[4]) || [])[1] || "")].find((t) => /javn\w* slusanj/.test(fold(t)));
    if (title && !seen.has(+m[3])) { seen.add(+m[3]); out.push({ page: +m[3], href: m[2], date: null, title }); }
  }
  return out;
}

// ---- who spoke at a hearing and who came (from the report's text) ----
// Only what the text says outright: a person counts as a speaker when one sentence has their name, a title or a function, and a verb of
// speaking after it. Better one name short than a wrong one.
const UP = "A-ZČĆŠŽĐ", LO = "a-zčćšžđ";
// a function or an institution with its own capital ("Predsednik Odbora Slobodan …") is not the start of a name
const NOTNM = "Predsedni|Potpredsedni|Direktor|Minist|Profesor|Predstavni|Član|Novinar|Advokat|Sekretar|Savet|Zameni|Pomoćni|Uredni|Istraživač|Stručnjak|Ekspert|Poslani|Poverenik|Načelni|Sudija|Tužil|Koordinator|Odbor|Narodn|Republi|Fakultet|Transparentnost|Cent[ar]|Delegacij|Srbij|Skupštin|Vlad[aeiu]\\b|Fiskaln|Univerzitet";
const NM = `(?!${NOTNM})[${UP}][${LO}]+(?:\\s+[${UP}]\\.)?(?:[\\s-][${UP}][${LO}]+){1,2}`;
const FN = "predsednic|predsednik|potpredsedni|direktor|minist|profesor|predstavni|član|novinar|advokat|sekretar|savetni|zameni|pomoćni|uredni|istraživač|stručnjak|ekspert|poslani|poverenic|poverenik|načelni|sudija|tužil|koordinator|programsk|izvršn|osnivač";
const SAY = /^(?:\s*,)?[^.;]{0,90}?\b(?:istakao|istakla|naveo|navela|rekao|rekla|kazao|kazala|ocenio|ocenila|ukazao|ukazala|naglasio|naglasila|podsetio|podsetila|poručio|poručila|objasnio|objasnila|izjavio|izjavila|smatra|napomenuo|napomenula|predstavio|predstavila|govorio|govorila|upozorio|upozorila|otvorio|otvorila|izneo|iznela|izložio|izložila|konstatovao|konstatovala|predočio|predočila|pozdravio|pozdravila|zahvalio|zahvalila|osvrnuo|osvrnula|zaključio|zaključila|dodao|dodala|pojasnio|pojasnila|govori|ističe|navodi|smatrao|smatrala|obrazložio|obrazložila)\b/;
export function parseGuests(text) {
  const T = lat(String(text || "")), sp = new Map();
  const S = T.split(/\n+/).flatMap((p) => p.replace(/\b(prof|doc|dr|mr|tzv|br|čl|st)\.\s*/gi, "$1.\u00a0").split(/(?<=[^\s]{2}\.)\s+(?=[A-ZČĆŠŽĐ„“])/)).map((x) => x.replace(/\u00a0/g, " ").trim()).filter(Boolean);
  for (const s of S) {
    for (const m of s.matchAll(new RegExp(`(?<![${UP}${LO}])((?:(?:[Pp]rof\\.|[Dd]oc\\.|[Dd]r\\.?|[Mm]r\\.?)\\s*)*)(${NM})(?![${LO}])`, "g"))) {
      const name = m[2], pre = s.slice(0, m.index), post = s.slice(m.index + m[0].length);
      const a = /^\s*,\s*([^,;.]{4,110}),/.exec(post), after = a && new RegExp("^(?:" + FN + ")", "i").test(a[1]) ? a[1] : null;
      // "Predsednik Odbora za prostorno planiranje, saobraćaj, …": a committee's name has commas in it
      const c = /(?:^|[\s,])((?:pot)?predsedni\S+\s+Odbora\s+(?:za|o)\s[^.;]{3,130})$/i.exec(pre.replace(/\s+$/, ""));
      const b = c || new RegExp(`(?:^|[\\s,])((?:narodn\\S+\\s+)?(?:${FN})[^,;.]{0,110})$`, "i").exec(pre.replace(/\s+$/, "")), before = b ? b[1].trim() : null;
      if (!SAY.test(after ? post.slice(a[0].length) : post)) continue;
      if (!m[1] && !after && !before) continue;
      if (/\b(?:da|što|kako|koj[aeiu]|jer)\b/.test(before || "")) continue;
      const f = after || before, k = fold(name);
      if (!sp.has(k)) sp.set(k, { name, f: f ? f[0].toLocaleUpperCase("sr") + f.slice(1) : null });
      else if (!sp.get(k).f && f) sp.get(k).f = f[0].toLocaleUpperCase("sr") + f.slice(1);
      break; // the first one in a sentence speaks; the others are spoken about
    }
  }
  // who came: the official sentences. With ";" they are a list, else the sentence stays whole (names of institutions have commas and "i" in them)
  const came = [];
  for (const s of S) {
    const m = /(?:slušanj\S*\s+(?:su|je)\s+prisustvova\S+|slušanj\S*\s+prisustvova\S+\s+(?:su|je)|^prisustvova\S+\s+su)\s+(?:i\s+)?(.+?)\.?$/i.exec(s);
    if (!m || /^narodni poslanici koji nisu/i.test(m[1]) || /^članovi(?:\/zamenici)?[^,;]*:/i.test(m[1])) continue;
    for (const x of m[1].split(/\s*;\s*/)) if (x.length > 3) came.push(x[0].toLocaleUpperCase("sr") + x.slice(1));
  }
  return { sp: [...sp.values()].slice(0, 40), came: came.slice(0, 25) };
}

/** What a hearing is found by in the search: its topic, everyone who spoke (name, function), who came: one line each */
export const hearingWords = (agenda, text) => {
  const g = text ? parseGuests(text) : { sp: [], came: [] };
  // the chair's greeting names the guests one by one, in the accusative: not fit for a list on the page, good for finding them
  const hello = lat(String(text || "")).split("\n").filter((p) => /pozdravi(?:o|la)\b/.test(p) && /slušanj/i.test(p)).flatMap((p) => p.slice(p.search(/pozdravi(?:o|la)\b/)).split(/,\s*/).slice(1))
    .map((x) => x.replace(/^kao i\s+/, "").replace(/\.$/, "").trim()).filter((x) => x.length > 5 && x.length < 160 && /[A-ZČĆŠŽĐ]/.test(x)).map((x) => x[0].toLocaleUpperCase("sr") + x.slice(1));
  return [...(agenda || []), ...g.sp.map((x) => x.name + (x.f ? ", " + x.f[0].toLowerCase() + x.f.slice(1) : "")), ...g.came, ...hello.slice(0, 40)];
};

// ---- one activity page (a sitting's report) ----
const TITLES = /^(?:prof\.?|dr|mr|doc\.?|dipl\.?|prim\.?|akademik|predsednic\w*\s+odbora|predsednik\s+odbora|zamenic\w*\s+predsednika\s+odbora|zamenik\s+predsednika\s+odbora)\s+/i;
const cleanName = (s) => { let x = String(s).trim().replace(/^(?:i|a)\s+/, ""); while (TITLES.test(x)) x = x.replace(TITLES, ""); return x.replace(/,?\s*koj\w* (?:nije|nisu) član\w* Odbora.*$/i, "").replace(/[.,;]+$/, "").trim(); };
const nameList = (t) => t.replace(/\.\s*$/, "").split(/,\s*|\s+i\s+|\s+и\s+/).map(cleanName).filter((x) => x.split(" ").length >= 2 && x.split(" ").length <= 4 && x.length < 60);
export function parseSessionPage(html) {
  const s = String(html || "");
  const i = s.indexOf('class="col w538"');
  const blk = s.slice(i < 0 ? 0 : i);
  const end = blk.search(/<h3>\s*(?:Odbori vezani|Одбори везани)|<!-- print_end/);
  const main = end > 0 ? blk.slice(0, end) : blk;
  const posted = strip((/<p class="posted">([\s\S]*?)<\/p>/.exec(main) || [])[1]);
  const title = strip((/<h2>([\s\S]*?)<\/h2>/.exec(main) || [])[1]);
  const intro = strip((/<p class="preamble">([\s\S]*?)<\/p>/.exec(main) || [])[1]);
  const after = main.slice(main.indexOf("</h2>") + 5).replace(/<p class="preamble">[\s\S]*?<\/p>/, "");
  const paras = after.split(/<\/div>|<\/p>|<br\s*\/?>/).map(strip).filter((x) => x.length > 2);
  const text = paras.join("\n");
  let chair = null, present = [], others = [];
  const ch = /(?:Sednic\w* je predsedava\w*|Седниц\w* је председава\w*)\s+(.+?)(?:,\s|\s+a\s+|\s+а\s+|\.\s*$)/m.exec(text);
  if (ch) chair = cleanName(ch[1]);
  const pr = /(?:prisustvoval\w*|присуствовал\w*)[^:\n]*:\s*([^\n]+)/i.exec(text);
  if (pr) {
    // "…: A, B i C, kao i narodni poslanici koji nisu članovi Odbora D i E." / "…, a sednici je prisustvovao i narodni poslanik F, koji nije član Odbora."
    const [mem, oth] = pr[1].split(/,?\s*(?:kao i|a sednici (?:je|su) prisustvova\w* i)\s+narodn\w* poslani\w*(?:\s+koj\w* (?:nisu|nije) član\w* Odbora)?\s*/i);
    present = nameList(mem);
    if (oth) others = nameList(oth);
  }  const body = +((/odbori\.(\d+)\.895\.html/.exec(blk) || [])[1] || 0) || null;
  const video = (/(https?:\/\/arhiva\.videonet\.co\.rs\/[^"' ]+\.mp4)/.exec(blk) || [])[1] || null;
  const poster = (/poster=['"](https?:\/\/[^'"]+\.jpg)/.exec(blk) || [])[1] || null;
  return { date: longDate(posted), title, intro, text: paras.filter((p) => !/^(Sednic\w* je predsedava|Odbori vezani)/.test(p)).join("\n"), chair, present, others, body, video, poster };
}

// ---- the broadcaster's channel list (videonet.co.rs/nsrsSvi.htm) ----
// Odbori 1-12 → nsOdbor1-12, Zasedanja → nsZasedanje1, JavnaSlusanja1/2 → nsSlus/nsSlus2. The label is what the operator set
// for the channel (stays after the broadcast ends, so it says what, not whether).
export const CHANNELS = Object.fromEntries([
  ...Array.from({ length: 12 }, (_, i) => ["O" + (i + 1), "nsOdbor" + (i + 1)]),
  ["Z", "nsZasedanje1"], ["JS1", "nsSlus"], ["JS2", "nsSlus2"],
]);
export function parseSvi(html) {
  const out = {};
  for (const m of String(html || "").matchAll(/class="style(\w+)">([\s\S]*?)<\/div>/g)) if (CHANNELS[m[1]]) out[m[1]] = strip(m[2]);
  return out;
}
/** A media playlist that is really live: segments, no end marker, not the broadcaster's "offline" clip. */
export const playlistLive = (text) => /#EXTM3U/.test(text) && /#EXTINF/.test(text) && !/#EXT-X-ENDLIST/.test(text) && !/VDO-X-404/.test(text);

/** What a playlist is "at": its media sequence and last segment. A real live one changes every few seconds; one that is
    the same for minutes is a frozen copy of a broadcast that has ended (no end marker, nothing new). */
export const playlistSig = (text) => {
  const seq = /#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(text)?.[1] ?? "";
  const last = String(text).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).pop() || "";
  return seq + "|" + last;
};

// ---- names on a report → MP ids ----
/** mps: [{id, name}] (Latin names); returns ids of the names that are MPs, in order, without repeats */
export function namesToMps(names, mps) {
  const all = mps.map((m) => ({ id: m.id, f: fold(m.name) }));
  const by = new Map(all.map((m) => [m.f, m.id]));
  const out = [];
  for (const n of names || []) {
    const f = fold(n), w = f.split(" ");
    let id = by.get(f) ?? by.get(w.slice(1).concat(w[0]).join(" "));
    // the reports misspell names now and then ("Stojić Panić" for Stošić Panić, "Besedeš Nađ" for Beszédes Nagy):
    // the closest MP with the same first name, at most 3 letters off
    if (id == null) {
      let best = 4;
      for (const m of all) if (m.f.split(" ")[0] === w[0]) { const d = lev(m.f, f); if (d < best) { best = d; id = m.id; } }
    }
    if (id != null && !out.includes(id)) out.push(id);
  }
  return out;
}
const lev = (a, b) => {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
};

// ---- who came in whose place ----
/** changes: [{at, mp, kind: 'out'|'in'}], mps: Map id → {list} (electoral list). A newcomer fills the oldest vacant seat of his electoral
 *  list (that is how mandates are given). → [{in, out, sure}]; sure=false when several came at once to several vacant seats of one
 *  list: the seats are filled, but nobody can tell who took whose, so no page may say it. */
export function seatPairs(changes, mps) {
  const day = (c) => String(c.at).slice(0, 10), listOf = (id) => (mps.get(id) || {}).list;
  // a day with many newcomers is a new convocation, not a replacement: those days are left out
  const perDay = new Map();
  for (const c of changes) if (c.kind === "in") perDay.set(day(c), (perDay.get(day(c)) || 0) + 1);
  changes = changes.filter((c) => (perDay.get(day(c)) || 0) <= 20).map((c) => ({ ...c, t: Date.parse(c.at) })).sort((a, b) => a.t - b.t);
  const outs = changes.filter((c) => c.kind === "out"), used = new Set(), pairs = [], groups = new Map();
  for (const c of changes) if (c.kind === "in" && listOf(c.mp)) { const k = day(c) + "|" + listOf(c.mp); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
  for (const g of groups.values()) {
    const free = outs.filter((o) => !used.has(o.mp) && listOf(o.mp) === listOf(g[0].mp) && o.t <= g[0].t + 2 * 864e5 && g[0].t - o.t <= 365 * 864e5);
    g.slice(0, free.length).forEach((c, i) => { used.add(free[i].mp); pairs.push({ in: c.mp, out: free[i].mp, sure: free.length === 1 }); });
  }
  return pairs;
}
/** → Map inId → outId, only the pairs that are certain */
export const replacements = (changes, mps) => new Map(seatPairs(changes, mps).filter((p) => p.sure).map((p) => [p.in, p.out]));

// ---- archive: one card per sitting ----
export const sessId = (b, d, o, kind) => b + "-" + d + "-" + (o || (kind === "javno" ? "js" : 0));
/** the id a sitting already has (same committee and day, same ordinal or one of them unknown; a known ordinal first), else a new one.
 *  A hearing and a sitting of the same committee on the same day are two cards. */
export function sessFor(rows, b, d, o, kind) {
  const js = kind === "javno";
  const m = rows.filter((r) => r.body === b && r.date === d && (r.kind === "javno") === js && (o == null || r.ord == null || r.ord === o)).sort((x, y) => (x.ord == null) - (y.ord == null));
  if (!m.length) { const id = sessId(b, d, o, kind); rows.push({ id, body: b, date: d, ord: o ?? null, kind: kind || "sednica" }); return id; }
  if (m[0].ord == null && o != null) m[0].ord = o; // claimed: a second sitting the same day with another ordinal gets its own card
  return m[0].id;
}
