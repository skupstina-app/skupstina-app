# skupstina.app — site

Map of this repo. Read this first, then open only the file you need.
Keep this file a short map: new feature notes go in the matching `docs/*.md` (or a new one listed under Topic docs), not here.

## How it fits together

- `src/worker.js` — the Cloudflare Worker (bundled JS, edit in place): serves the page, `/api/mps`, `/api/contact`,
  `/api/chat` (Durable Object `ChatRoom`, SQLite), MP import from parlament.gov.rs (cron every 10 min, D1 `DB`),
  `/admin/*` (needs `?key=ADMIN_KEY`).
- `/api/live/speakers` is served by the **other repo**, `skupstina-app/skupstina-reader` (it reads who is speaking
  from the stream). Its route runs in front of this Worker.
- The page is **one HTML file built from parts** in `src/page/` by `build.mjs` → `src/generated/index.html`
  (git-ignored). `wrangler deploy`/`dev` run the build automatically. The Worker replaces `/*MPS*/[]` with the MP
  list at request time — that placeholder must stay (it is in `js/00-data.js`).
- All the page's JS is one classic `<script>`: the files in `src/page/js/` are concatenated in name order and share
  one scope. Same for `src/page/css/` into one `<style>`. Keep the number prefixes; add a file by picking a prefix.
- Old: earlier versions were published into D1 (`assets` table, `index.html` + `backup/…`). The Worker no longer
  reads them; the repo is the source of truth.
- Tests: `npm test` (node:test, no dependencies), not in CI yet (adding `- run: npm test` to deploy.yml needs a token with `workflow` scope).
- Public reads of D1 (`/api/arhiva`, `/api/arhiva/day`, `/p/<id>`, `/api/mps`, `/api/novosti`, `/api/izvori`) go through `cached()` in worker.js (Cache API, 60 s; photos 1 day); a change shows within that time. Shared helpers (`b64u`, `unb64u`, `json`, `same`) are in `src/util.mjs`. The session cookie is `id|expiry|created_at-ms` (a reused id never opens another account). Push sign-ups: 60 new devices per IP per hour. A daily run at 03:00 UTC deletes `import_log` rows older than 30 days and `messages` older than 180.

## Topic docs (open only the one the task needs)

- `docs/layout.md` — Screen layouts: phone sideways, desktop
- `docs/live.md` — Live/offline state, notifications (push), @mentions
- `docs/poslanici.md` — **MPs who leave and join**: the one place that decides who is an MP (`mps.active`), every place that shows them, how to take one out by hand
- `docs/poslovnik.md` — Poslovnik (Rules of procedure): text, book tab, live hot article, breaches in Arhiva
- `docs/accounts-chat.md` — Accounts, sign-in, chat, names/colours, watching time, badges, moderation, email consent
- `docs/achievements.md` — Achievements (pop-up, otključavanje), avatars (catalogue, locked, Admin meni → Avatari), the draw and its sounds (`73-ach`, `src/achievements.mjs`, `src/avatars.mjs`, `src/avcat.js`)
- `docs/admin.md` — Admins, Admin meni, Poruke (page, replies, the envelope), seat map editor `/admin/sala`, seat plan
- `docs/arhiva.md` — Arhiva: import, opomene, stenografske beleške, player, Videonet fallback, Kanal (YouTube)
- `docs/odbori.md` — Odbori (committees): sastav, najave, committee streams, rewind recorder, committee archive, page side
- `docs/pretraga.md` — Pretraga (search of everything said), followed words and their notifications
- `docs/blokade.md` — The site is blocked for some people (certificate error, Whalebone), who to write to
- `docs/uputstvo.md` — Uputstvo: the guided tour after sign-up (`82-tura`, `74-tura`, `src/tura.mjs`), the badge tile in Izmeni
- `docs/novo.md` — Novo announcements (Info pop-up + push) and Novosti patch notes

## Where things are

| Area | HTML | CSS | JS |
|---|---|---|---|
| Head, fonts, first styles | `index.html` (shell) | | |
| Top nav, menu sheet | `html/header.html` | `10-nav` | `10-nav` |
| Uživo: player, speaker bar, chat, live stats | `html/live.html` | `20-live-window`, `60-uzivo`, `62-offline`, `85-chat`, `64-odbori`, `99-sideways` (chat on/off button; phone held sideways) | `14-streams` (several broadcasts, picker, committee bar and table), `15-live`, `20-chat`, `45-numbers`, `70-mini-fullscreen`, `72-mute-engine`, `75-hls` (committee streams), `76-player`, `77-obav`, `78-live-status` |
| Uživo panels: "više" button (2×2 tiles, far right of the speaker bar) → icon tabs: speech stats / Poslovnik; MP profile (tap the speaker photo), time badge on the photo | `html/live.html` (`#p-stats`, `#p-prof`) | `95-panels` | `79-panels` (template bio, seat map: circles that would overlap push apart while a spring pulls them to their seat, `spread()`, with a thin line back to the seat when moved; the list shows each MP's photo (the shared MP photo shape, `99-photos`); `tlDay()`: the stats say which day they are about — danas / juče / date — from `sitting` of `/api/live/speakers` (last time the stream was live; "" → "na poslednjoj sednici")) |
| Sala (seating map), sastav, poslanici | `html/sala.html` | `30-sala` | `28-seatplan` (who sits where, shared with the admin), `30-hall` (Sastav / Poslanici is a menu under the hall; Sastav lists the groups biggest first; on phones the hall stays in view and only the list scrolls; Poslanici: search + filter button `#fbtn` (stranka, pol via `isF`, godine from `by`), a tap on a row or a seat zooms the hall to that MP (`mpZoom`) and the camera follows the list; pixel corner focus `fcsMark`) |
| Sala → Odbori (committees with a pixel picture each, `ODB_ART` in 14-streams; a chosen one's table replaces the hall, `#odbFig`; its title is 16px, at most 3 balanced lines; next / last sitting are two tiles in one row, `.odays`), Sastav → Promene | `html/sala.html` | `64-odbori` | end of `30-hall` (`renderOdbList`, `odbDet`, `promDet`) |
| Rang (crown tab, v1: `#gled`, everyone with ≥1 full minute of watching, by full minutes (shown as `3h 07m`, `wFmt` in 19-badges.js), ties = who reached that minute first; `GET /api/auth/top`, `users.watch_m`/`watch_m_at` set by `/api/auth/watch`; title "Rang lista" centred in the pixel font with a faint pixel "i" at its shoulder (`#gInf`) that opens a one-line bubble (`#gTip`), empty state in the middle of the screen, each person a card with stepped corners (`--step`), 1-3 bigger with a pixel step under the number (1 teal), my card lit, my place after the list when I'm below it; a tap opens the chat's user card `upOpen` (`#upop` is moved to `body`); 20-chat.js is its own block, so other files read the account with `meNow()` and avatar addresses with `avUrl()`; its consts such as `avSrc` are not visible outside), old sample Rang liste (`#rang`, non-v1), govornici | `html/rang.html` | `41-gled`, `40-rang` | `52-gled`, `50-tabs-rang`, `60-govornici` |
| Arhiva (list of days → one day → its recording with a timeline; see `docs/arhiva.md`) | `html/arhiva.html` | `50-arhiva` | `65-arhiva` |
| Pretraga: search of everything said, Prati (followed words), mini player (see `docs/pretraga.md`) | `html/arhiva.html` (`#arQn`, `#arFb`/`#arFm`, `#mini`), `html/profil.html` (`#obRec`) | `53-trazi` | `66-trazi` |
| Podešavanja (gear tab, `#profil`): account card (avatar, badge/crown/gavel + name, Podeli + big Izmeni; Podeli = Story share card `#shDlg`, drawn by `22-share.js`), Ć/Ћ and sun/moon switches, rows, Odjavi se; Izmeni = full-screen profile sheet `#profDlg` (avatar picker `#avDlg`, name colour `#colDlg`, favourite MP, stat tiles; `src/profile.mjs`); mutes; Admin meni `#admDlg` (admins only), full pages Admini `#aaDlg` and Poruke `#porDlg` | `html/profil.html` | `70-profil`, `71-admin`, `72-poruke` | `20-chat` (account card, profile sheet, user card), `21-admin` (Admin meni), `55-mutes` |
| Kontaktiraj nas (form `#kontDlg`) and Izvori podataka (`#izvDlg`, the old "O sajtu"): dialogs opened from rows in Podešavanja, also from `#kontakt` / `#o-sajtu` links; `html/kontakt.html` is empty | `html/profil.html` | `90-launch-kontakt` | `20-chat` |
| Bottom tab bar (phones) | `html/tabbar.html` | `80-tabbar` | `50-tabs-rang` |
| Footer | `html/footer.html` | | |
| Logo, favicon, home-screen icons, link preview | `index.html` (meta, og:*), header/footer inline logo | `10-nav` (`.mark`) | `scripts/icons.py` → `assets/icons/` → `src/generated/icons.js`, served at `/favicon.svg`, `/favicon.ico`, `/icons/*`, `/og.png`; `/manifest.webmanifest` (`MANIFEST` in worker.js) |
| Info button (top right): "Novo" (latest update, from `src/novo.mjs`), "Uskoro stiže" list and a suggestion box (`/api/contact`, kind `predlog`; signed out: a "Prijavi se / Pošalji bez naloga" step); the envelope next to it = an unread reply to my message (`/api/odgovor`, `src/odgovor.mjs`, see `docs/admin.md`) | `html/header.html` (`#infoPop`, `#infoNovo`, `#odgBtn`, `#odgPop`) | `80-tabbar` | `25-info`, `26-odgovor` |
| Data, helpers, boot | | `00-base` (all colour tokens, `--step`/`--ph4`/`--ph6` stepped corners, the one reduced-motion rule, `.empty`), `96-fields` (the one grey text field, close buttons), `99-photos` (the only rule that shapes an MP photo: stepped clip, frame and group plinth painted by `::after`; no other file gives a photo a radius, ring or border; committee seats `.tf` clip a `::before` layer with the image in `--im` so the name under them shows; group key dot) | `00-data`, `05-core`, `25-info`, `40-timeline-views`, `74-install-card` (add to home screen; which card each phone browser gets: `src/instalacija.mjs`), `99-boot` |

The logo is the pixel building from "Dolazi uskoro" (23×21). Change it in `scripts/icons.py` (`LOGO`), run it (with the
@fontsource Wix Madefor Display folder as argument for `og.png`), and paste the new paths into header/footer.
In the wordmark "skupština.app" the dot is always a teal square pixel (`.wdot`; also in the share card and `og.png`).

## Search

Every search box ignores Serbian diacritics and script: `sfold()` (in `js/05-core.js`, copied into `src/admin/sala.html`) turns
Cyrillic into Latin, č/ć→c, š→s, ž→z, đ/dj→d, drops other accents and lower-cases. Run both the query and the text through it.
A new search must use `sfold` too.

## UX rule: no explanations

(The one exception is the guided tour, `docs/uputstvo.md`: a new feature may get a step there instead of text on its screen.)

The UI must explain itself. Don't add helper text, subtitles or hints that say what a screen or button does: a clear
label is enough (tap "Blokirani korisnici" → you know what is there). A screen shows its content, an empty state in a few
words ("Nemaš blokiranih korisnika."), and one obvious action per item. If something seems to need an explanation, fix
the label or the layout instead. Keep only text the user can't do without (e.g. "this can't be undone" before deleting).

## Style

Dark/light via `:root[data-mode=dark]` CSS variables (`--bg`, `--card`, `--ink`, `--mute`, `--line`, `--live` teal…).
Fonts: Wix Madefor Text/Display; pixel accents in Departure Mono (`.px`). Icons are pixel-art inline SVGs
(`<rect>`s, `shape-rendering="crispEdges"`), not stroke icons. Copy is Serbian (Latin). Mobile first.
Group colours: Studentska lista red; Srbija pobeđuje near-black (use a light grey/off-white on dark backgrounds).

The design system (brand book: `.claude/ds/project/README.md`, local only) is applied: tokens in `00-base.css` (`--mute`, `--edge`,
`--live-soft`/`--live-strong`, `--ok`/`--no`/`--alarm`, `--hl`, `--stage`, `--p0`-`--p6`), radii 2/4/6/8 only, 8 type sizes,
weights 400/500, pixel font only at 11/22/33, small icons at `var(--ico)` (19.5px; 17.3px on 3x screens), else 26, spacing 4/8/12/16/24/32, durations 120/200/320 ms with
`--settle`. Inputs stay at 16px (iPhone zooms into smaller fields). Durations read `3h 07m` (`dur` in 00-data.js).

## Deploy

Push to `main` → GitHub Actions builds, `wrangler deploy`, smoke-tests https://skupstina.app (needs repo secrets
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). Pull requests only build. Roll back: Cloudflare dashboard →
Workers → skupstina → Deployments, or revert the commit.

Check a change locally: `node build.mjs` then `npx wrangler deploy --dry-run --outdir /tmp/out`.

Updates reach open pages and home-screen apps: the page HTML is sent with `cache-control: no-cache` (the edge still keeps
it 5 min, keyed by the page hash). `build.mjs` writes that hash into the page (`"/*@ver*/"` in `js/98-update.js`);
the page asks `/api/version`, reloads by itself when it comes back on screen after a minute away and a new version is
out, and otherwise marks Podešavanja → Osveži aplikaciju with "novo" (that row always reloads fresh).
