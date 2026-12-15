# skupstina.app — site

Map of this repo. Read this first, then open only the file you need.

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

## Where things are

| Area | HTML | CSS | JS |
|---|---|---|---|
| Head, fonts, first styles | `index.html` (shell) | | |
| Top nav, menu sheet | `html/header.html` | `10-nav` | `10-nav` |
| Uživo: player, speaker bar, chat, live stats | `html/live.html` | `20-live-window`, `60-uzivo`, `62-offline`, `85-chat`, `64-odbori`, `99-sideways` (chat on/off button; phone held sideways) | `14-streams` (several broadcasts, picker, committee bar and table), `15-live`, `20-chat`, `45-numbers`, `70-mini-fullscreen`, `72-mute-engine`, `75-hls` (committee streams), `76-player`, `77-obav`, `78-live-status` |
| Uživo panels: "više" button (2×2 tiles, far right of the speaker bar) → icon tabs: speech stats / Poslovnik; MP profile (tap the speaker photo), time badge on the photo | `html/live.html` (`#p-stats`, `#p-prof`) | `95-panels` | `79-panels` (template bio, seat map: circles that would overlap push apart while a spring pulls them to their seat, `spread()`, with a thin line back to the seat when moved; the list shows each MP's photo (the shared MP photo shape, `99-photos`); `tlDay()`: the stats say which day they are about — danas / juče / date — from `sitting` of `/api/live/speakers` (last time the stream was live; "" → "na poslednjoj sednici")) |
| Sala (seating map), sastav, poslanici | `html/sala.html` | `30-sala` | `28-seatplan` (who sits where, shared with the admin), `30-hall` (Sastav / Poslanici is a menu under the hall; Sastav lists the groups biggest first; on phones the hall stays in view and only the list scrolls; Poslanici: search + filter button `#fbtn` (stranka, pol via `isF`, godine from `by`), a tap on a row or a seat zooms the hall to that MP (`mpZoom`) and the camera follows the list; pixel corner focus `fcsMark`) |
| Sala → Odbori (committees with a pixel picture each, `ODB_ART` in 14-streams; a chosen one's table replaces the hall, `#odbFig`; its title is 16px, at most 3 balanced lines; next / last sitting are two tiles in one row, `.odays`), Sastav → Promene | `html/sala.html` | `64-odbori` | end of `30-hall` (`renderOdbList`, `odbDet`, `promDet`) |
| Rang (crown tab, v1: `#gled`, everyone with ≥1 full minute of watching, by full minutes (shown as `3h 07m`, `wFmt` in 19-badges.js), ties = who reached that minute first; `GET /api/auth/top`, `users.watch_m`/`watch_m_at` set by `/api/auth/watch`; title "Rang lista" centred in the pixel font with a faint pixel "i" at its shoulder (`#gInf`) that opens a one-line bubble (`#gTip`), empty state in the middle of the screen, 1-3 bigger with a pixel step under the number (1 teal), my row lit, my place after the list when I'm below it; a tap opens the chat's user card `upOpen` (`#upop` is moved to `body`); 20-chat.js is its own block, so other files read the account with `meNow()` and avatar addresses with `avUrl()`; its consts such as `avSrc` are not visible outside), old sample Rang liste (`#rang`, non-v1), govornici | `html/rang.html` | `41-gled`, `40-rang` | `52-gled`, `50-tabs-rang`, `60-govornici` |
| Arhiva (list of days → one day → its recording with a timeline; see Arhiva below) | `html/arhiva.html` | `50-arhiva` | `65-arhiva` |
| Pretraga: search of everything said, Prati (followed words), mini player (see Pretraga below) | `html/arhiva.html` (`#arQn`, `#arFb`/`#arFm`, `#mini`), `html/profil.html` (`#obRec`) | `53-trazi` | `66-trazi` |
| Podešavanja (gear tab, `#profil`): account card with avatar + Izmeni, Ć/Ћ and sun/moon switches, rows, Odjavi se; avatar picker `#avDlg`; mutes; Admin meni `#admDlg` (admins only) | `html/profil.html` | `70-profil`, `71-admin` | `20-chat` (account card, avatar picker), `21-admin` (Admin meni), `55-mutes` |
| Kontaktiraj nas (form `#kontDlg`) and Izvori podataka (`#izvDlg`, the old "O sajtu"): dialogs opened from rows in Podešavanja, also from `#kontakt` / `#o-sajtu` links; `html/kontakt.html` is empty | `html/profil.html` | `90-launch-kontakt` | `20-chat` |
| Bottom tab bar (phones) | `html/tabbar.html` | `80-tabbar` | `50-tabs-rang` |
| Footer | `html/footer.html` | | |
| Logo, favicon, home-screen icons, link preview | `index.html` (meta, og:*), header/footer inline logo | `10-nav` (`.mark`) | `scripts/icons.py` → `assets/icons/` → `src/generated/icons.js`, served at `/favicon.svg`, `/favicon.ico`, `/icons/*`, `/og.png`; `/manifest.webmanifest` (`MANIFEST` in worker.js) |
| Info button (top right): "Novo" (latest update, from `src/novo.mjs`), "Uskoro stiže" list and a suggestion box (`/api/contact`, kind `predlog`) | `html/header.html` (`#infoPop`, `#infoNovo`) | `80-tabbar` | `25-info` |
| Data, helpers, boot | | `00-base` (all colour tokens, `--step`/`--ph4`/`--ph6` stepped corners, the one reduced-motion rule, `.empty`), `96-fields` (the one grey text field, close buttons), `99-photos` (the only rule that shapes an MP photo: stepped clip, frame and group plinth painted by `::after`; no other file gives a photo a radius, ring or border; committee seats `.tf` clip a `::before` layer with the image in `--im` so the name under them shows; group key dot) | `00-data`, `05-core`, `25-info`, `40-timeline-views`, `74-install-card` (add to home screen), `99-boot` |

The logo is the pixel building from "Dolazi uskoro" (23×21). Change it in `scripts/icons.py` (`LOGO`), run it (with the
@fontsource Wix Madefor Display folder as argument for `og.png`), and paste the new paths into header/footer.

## Phone held sideways (`css/99-sideways.css`)

`(orientation:landscape) and (max-height:500px)` — every phone, any width (phones from 761 px wide also get the desktop rules,
so this file comes last and sets everything the live window needs). Uživo is video + chat over the whole screen, no nav or tab
bar: the video fills the height less a slim 52 px speaker bar, the bar is exactly as wide as the video, safe areas (notch, home
bar) keep their room, the chat button hides the chat. Other screens: desktop bar slimmed to 52 px (≥761), a lower, slimmer tab
bar (<761). `SIDE` in `70-mini-fullscreen.js` is the same query: no mini player sideways, and turning the phone resets leftover
state (mini player, keyboard state, scroll to top, chat repainted — iPhone kept a black stale layer over the chat).

## Desktop (≥761px, `css/98-desktop.css`)

An app, not a landing page: no hero, menu sheet or footer. The top bar (white over a slightly deeper paper) has the screens as tabs with their pixel icons (`.dtabs` in header.html: Uživo, Sala, Arhiva, Rang (v1 only, `.dv1`)) and a gear (`#dMe`) for Podešavanja; they use the phone's `setTab()` (`dtSync()` marks the current one in 50-tabs-rang.js). Teal (`--acc` = `--live`) marks where you are: current tab (text + underline), gear, the open day in Arhiva, sitting days in the calendar, "Gledaj snimak". One screen at a time (`data-screen`, same as phones; `#arhiva` too: `body.v1.arh[data-tab=arhiva]`, never under other screens). Uživo fills the window: player + speaker bar left, chat column right (header with viewers). The chat header has no title. Chat on/off is one button, `#chatTg` (an arrow + a chat bubble, `css/99-sideways.css`, `50-tabs-rang.js`), over the header's left end (`css/98-desktop.css`: its `left` follows the chat column's edge and slides with it); closed, it sits in the stage's top-right corner and the arrow flips. On desktop and on phones (not a phone held sideways; phones: `css/85-chat.css` end, button 40 px, the stream title may take two lines) `50-tabs-rang.js` moves two nodes: the "više" button `#podBtn` to the right end of the chat header (its panels open on that side; `.side>.tabs` stays visible while one is open) and the viewers chip `#viewers` into the speaker bar, before the mute button, so it is always there, also offline. The chip also holds the live timer (`#stm`/`#sTm`, `14-streams.js`): time since the broadcast started, a committee's `since`, the plenary's YouTube `actual_start` (`live.start` of `/api/kanal`); hidden offline or while the start is unknown. The speaker bar's subtitle in committee mode has no "od hh:mm" any more. `body.nochat` (localStorage `nochat`) sets `--chaton:0`; the chat track is `calc(var(--chatfix) * var(--chaton))` and animates while the column keeps its width, so the chat slides out to the right and the player grows (transitions only after the first paint, `body.anim`). The video and the speaker bar are one block as wide as the video (`.vsticky` gets the width). Offline (`body.off`) the chat is always shown and the button hidden; while a "više" panel is open the chat is shown too but the button stays (it reads "hide"; a tap closes the panel and hides the chat). The keyboard layout (`body.kb`) only on touch screens. Offline (`body.off`) the stage shows two columns under the speaker bar (`.offw`), nothing behind a dropdown: "Naredne sednice" (`#offNext`, `offNext()` in 78-live-status.js: every coming sitting under a day heading, with its bell; an arrow opens the agenda where there is one; the bar just says "Sednica trenutno nije u toku") and "Prethodne sednice" (`#offRec`, `arRecent()` in 65-arhiva.js: the newest plenary day first, then the 7 newest plenary days and committee sittings together; under the name only how long ago (`arAgo`: juče, pre 3 dana, pre nedelju dana, pre dve nedelje…) and how long it lasted; a click opens it in Arhiva, the arrow opens what happened there under the card: the plenary's headlines (`arUkr`), a committee's agenda, both fetched on first open). Both columns are the same separate cards. Every card has its picture (`sesIcon()`): the committee's pixel icon on a grey tile, the plenary's building (the logo) on a teal tile so it stands out. Uživo is always the first screen on load (phones and desktop). Arhiva is master-detail: the list/calendar of days stays left (sticky, the open day marked with `aria-current`), the newest day opens by itself on the right (`arLoad`), "Gledaj snimak" sits next to the day's title. Playing a recording (`data-v=play`) swaps the left column: the list/calendar hides and the recording's own panel takes its place (‹ back + title, filter chips, the speech list `#arTok` scrolling inside the column), video + speaker + timeline (`.ar-stage`) on the right, all in one screen height with no page scroll; ‹ brings the list, calendar and day overview back. Sala/Poslanici are one tab: the Sastav/Poslanici segment (`#salaSeg`) stays at the top of the right column as on phones, only the note under the hall is hidden; the Poslanici list is a plain list where the row under the mouse lights its seat (`lens()` in 30-hall.js skips the middle-row lens when `innerWidth>760`). The phone layout is untouched (everything is inside `@media(min-width:761px)`).

## MPs who leave and join

- The MP list is synced from parlament.gov.rs every 10 min (`importList`): whoever is no longer on the page gets `mps.active=0` (rows are never deleted),
  whoever is new is inserted and read in full. Each change is also written to D1 `mp_changes(at, mp_id, kind out|in|back, name)`.
  The page is told only about the active ones (`/*MPS*/` → `REAL`, the hall, groups); the ones who left come as `/*FORMER*/` → `FORMER` and
  are used only by `arMp()` in `65-arhiva.js`, so old days keep their names, photos and stats. The archive's opomene matching (`arhiva.js`) also
  reads all MPs, not only active. A resignation shows on the site after the Assembly notes it and parlament.gov.rs updates the list.

## Offline, obaveštenja, spominjanja

- Live or offline: the reader's `/api/live/speakers` (`live`, `sitting`) is the only source. `src/livestate.mjs` (`liveView`,
  pasted into `72-mute-engine.js` at `/*@livestate*/`, tested in `test/`): no answer = unknown = live; offline only after
  `OFF_MS` (90 s) of "not live" in a row (from `sitting`, or from now if this page just saw it live); a page that never saw
  it live and gets no `sitting` is offline at once (`updated` is not used: the reader moves it all day). The page asks every 4 s
  live, 10 s unsure, offline 15 s from 8:00 to 22:00 Belgrade time, else every 10 min (low load); the committee list every 20 s
  in the day. The offline screen waits for the first committee answer (`stTried`), so a committee on air never flashes offline. Our own Worker's fallback `/api/live/speakers` has no
  `live` field on purpose (unknown, never "offline").
- Offline screen (`body.off`, `78-live-status.js`, `css/62-offline.css`): no video (the YouTube player is destroyed, a new one
  starts when live comes back, no reload); the speaker bar keeps the "više" menu and shows one line: "Sledeća sednica: utorak
  u 10:00" from `GET /api/next` (YouTube's next scheduled sitting stream, `yt_video`, `kanal.js`), else "Prenos trenutno nije
  u toku". Bell next to it = the "live" notification setting. A viewer still playing is never cut off.
- Obaveštenja (`77-obav.js`): Podešavanja → Obaveštenja, two switches, `live` and `spom`, per device (localStorage `obav`).
  Delivered by Web Push (`src/push.mjs`, WebCrypto only: RFC 8291 encryption, VAPID with the secret `VAPID_JWK`, a P-256
  private JWK; the page gets the public key from `GET /api/push`). The page subscribes and sends its choice to `POST
  /api/push` (D1 `push_subs`, endpoint must be a real push service host; with the signed-in account for mentions; again
  after sign-in/out via `obavSync` in `ui()`); `/sw.js` shows the push. Without push (no PushManager) the open page shows
  them itself. "Uživo": cron `* * * * *` checks 8:30-14:00 Belgrade time, the 10-minute cron the rest of the day
  (`pushCron`: the reader's `live`, else recent `speech_segments` writes; state in `import_state` `push_live`, `src` says
  which answered); a start counts after 20 min off air, at most 40 sends per run. Mentions: `ChatRoom` → `mentionPush`
  (users by `nk`, not the writer, not if they blocked the writer). New kind: a key + a `data-obav` switch + a sender.
- Mentions: `@name` (`src/mention.mjs`, pasted into `20-chat.js` at `/*@mention*/`): case and diacritics don't matter, the
  name must end there. A message that mentions me gets `.ment` and, with `spom` on and the page hidden, a notification.
- Tests: `npm test` (node:test, no dependencies), not in CI yet (adding `- run: npm test` to deploy.yml needs a token with `workflow` scope).
- Public reads of D1 (`/api/arhiva`, `/api/arhiva/day`, `/p/<id>`, `/api/mps`, `/api/novosti`, `/api/izvori`) go through `cached()` in worker.js (Cache API, 60 s; photos 1 day); a change shows within that time. Shared helpers (`b64u`, `unb64u`, `json`, `same`) are in `src/util.mjs`. The session cookie is `id|expiry|created_at-ms` (a reused id never opens another account). Push sign-ups: 60 new devices per IP per hour. A daily run at 03:00 UTC deletes `import_log` rows older than 30 days and `messages` older than 180.

## Poslovnik

- Text: `scripts/poslovnik.py` reads the official page (parlament.gov.rs, "Ceo Poslovnik (prečišćeni tekst)", URL in the script) →
  `assets/poslovnik.json` ({n, g glava, o odeljak, s: [[stav, alineje…]…]}), served at `/poslovnik.json`. Run it again when the Rules change.
- Page: `js/80-poslovnik.js`, `css/97-poslovnik.css`. Book tab: type the article, optionally the stav ("107 1" / "107.1");
  stavovi are numbered rows, the asked one lit, chips jump between stavovi; empty box = all articles by glava.
- Live: the viewer's open article (typed or picked, held 2 s; a preview never counts) goes to `ChatRoom` (`{t:"psl",n}`, kept on the
  socket). `pslHot` is strict: ≥`PSL_MIN` viewers opened the same article within `PSL_WIN`, they are ≥`PSL_SHARE` of everyone
  connected and ≥`PSL_FOCUS` of all who opened any article. Then everyone on Uživo during a broadcast gets a small pop-up under
  the speaker bar (once per article per 10 min, gone after 40 s), and the book tab shows that article as a preview.
- Arhiva: `pslRefs()` in arhiva.js finds "povreda Poslovnika … član N (stav M)" in the transcript (only breach speeches, first
  line naming an article, not Ustav/Kodeks/zakon) → `doc.psl` [at, speech end, član, stav]. While it plays, a book chip with the
  number shows next to the speaker; tap → the article in a bubble, the stav lit. On desktop the article card opens in the left column under the filter chips (in flow, the speech list shrinks below it); the switch at the end of the chip row (`#arPsw`, localStorage `ar-psl-auto`, default on, hidden on days without `doc.psl`) makes it open by itself while the breach speech plays and close when it ends; the X closes it for that speech (`arPslDis`), the chip opens it by hand and then it stays until the X. Phones: chip + bubble only.

## Accounts and chat

- Chat names (`checkName` in worker.js): one word, no spaces (the name box drops them as you type), 4-20 characters with at
  least 4 letters/digits. Older names that break the rule keep working until changed.
- Visitor accounts (`src/auth.js`, D1 `users`): Sign in with Google (same `GOOGLE_CLIENT_ID`) or email + password
  (PBKDF2). A new account picks a chat name (the chat's name rules, unique); it gets a random free name colour.
  Session cookie `sk_s` signed with `SALT`, 180 days. Routes `/api/auth/me|google|login|register|profile|logout`.
- One account per email; chat names are unique per account (unique indexes on `users.email`, `users.nk`, `users.sub`,
  created by `src/auth.js`). There are no other names: the old anonymous names (browser key + IP) are removed.
- The name can be changed once every 30 days (`users.name_changed_at`, `NAME_DAYS` in auth.js; the first name at sign-up
  doesn't count, and in the first 24 h after sign-up, `NAME_FREE_H`, changes are free); colour any time (see Name colours). A new name is confirmed in the dialog first ("next change in 30 days"). Name, colour,
  avatar and sign-out live in Podešavanja (the gear tab), not under the chat box.
- Name colours (`src/colors.mjs`, the only list): `COLORS[n]` = [light, dark] text colour of `.u<n>` (build.mjs writes the CSS
  at `/*@ucolors*/` in `css/96-auth.css` and pastes the file's functions at `/*@colors*/` in `js/20-chat.js`). 28 colours, shown
  pastel set first, then darker (`COLOR_SHOW`, 14 + 14). Light blue, light green, light orange (0-2) are open for everyone;
  one more opens every 2 h of `watch_s`, in a random order per account (`colorOrder(uid)`, seeded, same on both sides).
  Locked ones are a "?" tile. Picked in Podešavanja by tapping the account name (`#colDlg`: only the grid, × and tap outside to close, "Gledaj skupštinu da otključaš još boja" at the bottom while some are locked), saved by `POST /api/auth/color`
  (checks `colorsOpen`; the colour an account already has stays allowed). Not asked at sign-up. New colour: append to
  `COLORS` (never renumber) and place it in `COLOR_SHOW`.
- Avatars: every PNG in `assets/avatars/64` (64 px, file name = id) can be picked; `assets/avatars/uskoro` holds the
  "coming soon" tiles and the empty avatar (`prazno`), drawn by `scripts/avatar-placeholders.py`. `build.mjs` turns them
  into `src/generated/avatars.js` (served by the Worker at `/a/<id>.png`, `/a/uskoro-<n>.png`) and fills
  `/*@avatars*/[]` and `/*@soon*/[]` in `js/20-chat.js`. Saved in `users.avatar` (`POST /api/auth/avatar`, any time).
  Add an avatar: drop its 64 px PNG in `assets/avatars/64` (and a label in `AVN` in 20-chat.js).
  Locked avatars: a 64 px PNG in `assets/avatars/locked` (the 1254 px original next to the others in `assets/avatars`) is
  not served, not in `AVATAR_IDS`, and `/api/auth/avatar` refuses it; the page gets only the ids (`AV_LOCKED`) and shows a
  padlock tile (`.avt.lk`) in the picker, never the picture. Now: `poslanik_munja`, `novinarka`. Unlock method not built yet; to give one
  out, move its PNG into `assets/avatars/64` (and add a rule that decides who may pick it).
- Tap a name in the chat → a small card (`#upop`, 20-chat.js): avatar, name, watching time (clock + hours only, no
  words; never the email) from `GET /api/auth/user?id=`, and Blokiraj/Odblokiraj. Watching time (`20-chat.js`): every 10 s
  counts while the Assembly is on air (`apiLive || plLive`, also when the viewer is behind live or resumes later) and the
  player plays in a visible tab; muted playback only counts within 30 min of a tap/key/scroll (the page autoplays muted).
  No broadcast = nothing counts, not even a replay. Sent to `POST /api/auth/watch` every minute and on leaving (beacon as
  `text/plain`); one atomic UPDATE in auth.js adds `users.watch_s`, never more than the time since the last report
  (`watch_at`, so tabs/devices don't add up) and at most `WATCH_DAY_S` = 14 h per Belgrade day (`watch_day`, `watch_day_s`).
  The server drops a report while `import_state` `push_live` says the broadcast is off. Watching time never makes an account
  trusted: only Google accounts without a password count in reports and Arhiva confirmations (`trusted` in `src/modrules.mjs`).
- Watching badges: a 15×15 pixel building in front of the name in the chat, grown by `watch_s`. The hour thresholds live
  only in `src/badges.mjs` (`BADGE_H`, 19 levels: a quick ramp 1, 2, 4, 7, 11, 16 h, then every 7 h up to 100 h, and a gold trophy at 150 h); `ChatRoom` stores the writer's level on
  each message (`msgs.badge`, sent as `m.b`) and `build.mjs` fills `/*@badgeh*/[]` in `js/19-badges.js`, which draws the
  pictures once as SVG `<symbol>`s (`#bdg-1`…) and gives `badgeSvg(n)` (`<use>`). The levels have no names on screen.
  Also in the user card (next to the hours) and in Podešavanja in front of the account name (`#pLvl`, faint before the
  first hour); a tap there shows a bubble with watched time / next badge's hours, e.g. `137h 20m / 175h` (`#pLvlB`).
- Moderator gavel: a chat moderator (admin with the `mod` menu, `userAdmin` in admin.js, checked fresh on every message;
  the owner too) gets a 15×15 pixel gavel before his name. `ChatRoom` stores it on the message (`msgs.moder`, sent as
  `m.md: 1`; old rows with 2 were the owner's crown and show as the gavel); `19-badges.js` draws it once as `#bdg-mod` and gives `modSvg()`.
- Rang crowns: the first three of the Rang list (`topIds` in auth.js, same order as `/api/auth/top`; `ChatRoom.top3()` reads
  it at most once a minute) get a crown between the watching badge and the name: gold, silver, bronze (`msgs.rk`, sent as
  `m.rk` 1-3; `#bdg-crown-1..3`, `crownSvg(rank)`, one picture with the metal colours swapped). Also on the Rang list rows.
- Blocking: D1 `blocks(uid,bid)`, `POST /api/auth/block {id,on}`; the list comes with `/api/auth/me` (`blocks`). Only the
  blocker stops seeing the messages (hidden in the page). Podešavanja → Blokirani korisnici lists them (Odblokiraj; empty: "Nemaš blokiranih korisnika.").
- Chat rules gate (`#rgate` in live.html, `ui()` in 20-chat.js, `css/85-chat.css`): after sign-in, until the account has accepted the rules (`users.rules_ok`, `me.rules`, `POST /api/auth/rules`), a panel covers the chat (pixel bubble icon, the rules, "Slažem se sa pravilima"). Once per account; signed-out viewers see the chat as before. The rules text also lives in `#rulesDlg` (footer link `#pravila`) and in the sign-up dialog.
- Obriši nalog: `POST /api/auth/delete` removes the user row and his blocks (refused while banned).
- Theme: light / dark / auto (`tema` in localStorage; auto follows the device and its changes; the default).
- Chat (`ChatRoom` in worker.js, page `js/20-chat.js`): anyone can read; the server sends no history (a viewer sees messages
  from when they open the page). To survive a reload (also the automatic update reload) the page keeps the last 200 messages
  (max 3 h old) in localStorage `chatHist` and puts them back on load; the `init` message carries `gone` (ids hidden in the last
  3 h) so a page that was closed while a moderator deleted something drops them from its saved copy. Only signed-in users can post; the Worker passes the user id to the room as `x-user`,
  and the room reads name, colour and `banned_until` (ms) from D1 `users` on every message. Rate limits, reports
  and bans are per account (`/admin/chat/ban?uid=…`); 3 messages hidden by reports in an hour = 24 h ban.
- Notifications in the chat are one pill over the message box (`toast()` in 20-chat.js, `#toast`): icon + at most a few words,
  gone by itself; a refused send also shakes the box. There is no text line under the chat. Connecting: the box's placeholder
  breathes (`.compose.conn`). Muted / banned: the box is off with a red icon tile and "Utišan do 14:30" / "Banovan"
  (`.compose.lock`, `lock()`); the server sends `ban` (until, ms) in `init`, `{t:"lock",until}` when a moderator acts, and `until`
  with the `banned` error.
- Moderators (admin with the `mod` menu; rights read fresh from D1 on every call, `ChatRoom.mod()`, WebSocket `{t:"mod",a,…}`):
  tap a name → the card has a 2×2: mute (15 min / 1 h / 24 h; shows the end time once muted, tap again = free), ban (hammer, asks
  to confirm; no end; hides every message the person wrote), history (clock + number of mutes/bans), block. Tap a message → trash
  (delete) + report. A mute/ban is `users.banned_until` (`BAN_FOREVER` in `src/modrules.mjs`) raised by one conditional UPDATE
  (`RAISE_SQL`, tested in `test/modrules.test.mjs`): never shortens, a repeat within a minute is a no-op, so nothing is applied or
  logged twice. Admins and moderators can't be muted/banned from here, nobody can act on themselves. Every action goes into D1
  `mod_log` (created on first use, `modLog` in admin.js). Admin meni → Moderator opens `/admin/moderator`, a page of its own like
  Sala (`src/admin/moderator.html`, served by admin.js, data and "free" from `/admin/api/zabrane`, needs the `mod` right): three
  parts with a pixel icon and a count each — Banovani (hammer), Utišani (muted, time left), Dnevnik (who did what) — and an open-padlock
  button on each person to lift the restriction (the same open padlock frees them in the chat card).
- Test locally: `npx wrangler dev --local --local-upstream localhost:8787` (needs `.dev.vars` with `SALT`, and the
  tables created with `wrangler d1 execute DB --local`).

## Admin

- Admins (`src/admin.js`): the super admin is fixed in code (`SUPER` = mgrahovac87@gmail.com: every menu, and the only one
  who manages admins). The others are in D1 `admins(email, perms, added_by, at)`; `perms` = the admin menus they see,
  `sala` and/or `mod`. `ADMIN_EMAILS` (wrangler.jsonc) only seeded that table once, with `sala` (row `#seeded` marks it).
- An admin is known by his site account: signed in with Google and without a password (an email + password address is
  never checked, so it can't make anyone admin). `/api/auth/me` returns `admin: {super, perms}` (or null).
- Podešavanja → **Admin meni** (only for admins; `21-admin.js`, `71-admin.css`, `#admDlg` in `html/profil.html`):
  **Admini** (super admin only: add by email, tick Sala/Moderator, remove; `GET/POST /admin/api/admins
  {email, perms[] | remove}`), **Poruke** (super admin only: suggestions from Beleške and contact messages, D1 `messages`; filter Sve/Predlozi/Kontakt, delete; `GET/POST /admin/api/poruke {id, remove}`), **Sala** (link to `/admin/sala`), **Moderator** (a link to the page `/admin/moderator`, see
  Accounts and chat → Moderators; the old chat tools live at `/admin/chat?key=`).
- `/admin/sala`: seat map editor (`src/admin/sala.html`, routes in `src/admin.js`). Opens straight away for an admin with
  `sala` who is signed in on the site (no second sign-in, no Odjavi button, ‹ goes back to the site). Otherwise it offers
  its own Sign in with Google: the ID token is checked against `GOOGLE_CLIENT_ID` and the email must be an admin with
  `sala`; that gives a session cookie `sk_admin` (signed with the `SALT` secret, 30 days). Seats are saved in `mps.seat` as `row-section-index`
  (row 0 nearest the presidium; section 0 and index 0 on the right as seen on the broadcast, same as `30-hall.js`).
  8 sections: the six inner ones have 7 rows, 3,4,5,5,6,7,8 (the 3-seat front row juts out one row nearer the presidium); the two
  outer ones start one row back, level with the inner second row, and have 6 rows, 6,7,7,7,8,8 (314 seats). The row in a key
  is counted inside its section (outer row 0 sits on the hall's second ring).
  The Speaker and vice-presidents sit on the presidium bench instead: 9 places `p-0`..`p-8` (left to right as on the
  broadcast): 4 VPs, `p-4` the Speaker, `p-5` secretary general, `p-6` deputy secretary general, 2 VPs (GS and ZGS sit
  on the Speaker's own left, as in the hall). GS and GSD are
  not MPs and their places are fixed.
- One seat plan for every map: `src/page/js/28-seatplan.js` (`hallSeats`, `seatPlan`, `benchSlots`). The site uses it through
  `seatLayout()` in `30-hall.js` (Sala and the stats panel map); `build.mjs` pastes the same file into the editor at `/*@seatplan*/`
  → `src/generated/sala.html` (what admin.js serves). Saved seats win; everyone else gets an automatic seat in his group's wedge
  (groups go round the hall in the order their saved seats show), and a save only pushes the person who sat there to the nearest
  free seat of his own group. Last, any free seat (not a blocked one) takes the nearest automatic member from a row further back, of its wedge's group or of the person sitting nearest it, so the front rows fill first and empty seats are at the back (`test/seatplan.test.mjs`). The editor does not show the automatic places: it draws saved seats only (so an accidental tap saves nothing).
- Editor: moves are drag only (pointer events, mouse and touch; on touch list rows drag by the photo, and on the hall a swipe
  moves the hall, also over people: press and hold someone 250 ms to pick him up, then drag; the page itself never scrolls; the filters are remembered in the browser, localStorage `sala-f`); a tap opens a card
  with the photo big (to recognise the face), simple info, lock and remove. A plain drag doesn't move a locked MP; press and hold him (450 ms) to unlock,
  then drag on. `mps.seat_lock` = 1 locks an MP on his seat
  (column added by `ensureLockCol` in admin.js; `POST /admin/api/lock {id,lock}`). The lock is only an editor guard: dropping
  someone on a locked MP swaps them, and "Skloni sa mesta" (card, or drag to the list) unlocks and removes. Zoom: buttons, Ctrl/⌘+wheel, double-click, two-finger pinch. On phones the map fills the screen and the list below is a bottom sheet: down it shows 3 rows, tap or drag its handle to raise it to 70% of the screen (bigger photos, more rows); starting a drag from the list lowers it again; browser page zoom is off so the list stays sharp. Filters (stranka, mesto: neraspoređeni/raspoređeni, pol) sit in one button next to search; pol is guessed from the first name (`sexOf`, -a = female, with exception lists `MALE_A`/`FEM_X`), since the import has no gender field.
- Seat changes reach the site fast: a save drops the cached page and `/api/seats` in that data centre; open pages poll
  `/api/seats` (saved seats only, edge cache 15 s) 4 s after load and every minute, and redraw every map.
- Other `/admin/*` pages still use `?key=ADMIN_KEY`.

## Arhiva

- One sitting day = one document in D1 `ar_dan` (`doc` JSON, `tekst` = transcript for later search). `src/arhiva.js`:
  - **Import** (`arhivaImport`, cron every 10 min): https://skupstina.live/data/sessions.json lists their days; a day that is
    new or updated there (`src_updated`) is read whole (`traka-<id>.json`) and turned into our document by `buildDoc`:
    `parts` [{v, at, dur, s0}] (YouTube videos, or stretches of one stream, back to back with the pauses cut out),
    `speeches` [at, dur, mp|null, name if not an MP, clock, summary, chair], `ev` (glasanje and konstatacija from their
    votes, kvorum left out; opomena found by us in the chair's words, see `opomene()`), `agenda`, `inter`. All `at` are
    day seconds. At most 2 days per run. Days of the 15th convocation (17, 18, 19, 24, 25 Nov 2026) come from here.
  - **Opomene** (`opomene()`): the chair gives one now ("izričem vam opomenu", "moram da vam izreknem opomenu"), not
    talks about one. Sure = the MP is named in that sentence or the next two ("… Gospodine Mirkoviću"), or the chair cut
    into one MP's speech (same MP before and after) → `ev`. Not sure → `cand` (with the MPs who spoke around it), which
    signed-in visitors confirm in the recording (a bubble while it plays; `GET/POST /api/arhiva/potvrde`, D1
    `ar_potvrda`): settled by an admin's answer, or by ≥3 answers with one side ≥3× the other. "izrekao sam opomenu X …
    povlačim" takes X's opomena back. `PARSER` (in arhiva.js) is part of `src_updated`: bump it and every day is read again.
  - **Stenografske beleške** (`src/beleske.js`, cron, hourly; every 30 min while a day has none): the Assembly's own
    transcript (.docx) is the last word on opomene. Found through the Redovna/Vanredna zasedanja pages → the sitting's
    page → its `stenografske_beleske/*.docx` links (date from the file name); read again when size/date change. The docx is
    unzipped in the Worker (`docxParas`), `parseSten` finds who got one (name in the sentence; "i vama" → the last two who
    shouted from the seats; else the last one who shouted; else the MP cut off; "povlačim" takes it back) and the vote
    counts. `applySten` puts them on the timeline (our find at that time, then a crowd question, then the chair's turn),
    drops ours the notes don't have, clears the crowd questions, marks matching votes `ok`. D1 `ar_beleske(date, url, sig,
    st, log)`; also applied after every re-import, so the notes always win.
  - **Roles change over time** (a temporary chair at the first sittings, new groups): each doc keeps that day's
    `who` {mp: [role, list]} and `chairs`; speeches by the chair carry the chair flag and are left out of "Najviše govorili".
  - **Our own days** (`arhivaCron`): the reader's `speech_segments` (one stream = one day) → `arhiva_dani` (title,
    `start_ms`, `len_s` from the stream's YouTube page, which YouTube often refuses to Cloudflare, then null). Such a day
    shows (`obrada: 1`, "u obradi") only until the import has the same date.
  - Routes: `GET /api/arhiva` (list, with `hay` and `lines` for search), `GET /api/arhiva/day?d=<date>` (the document).
- List / Kalendar switch next to search (`#arVw`, remembered in localStorage `ar-v`): the calendar (`arCal`) draws a month grid per month (newest first), sitting days as tiles with a duration bar and opomene; months are split by a plain "Novembar 2026" line. The titles "Arhiva" / "Sala" show only on wide screens (`.head.dt`).
- Page (`65-arhiva.js`): `#arhiva[data-v=list|day|play]`, the phone's back button walks back (history state `{ar}`).
  The recording plays the day's parts back to back in our own YouTube player (`arP`; the live `yt` is paused): at a
  part's end the next part loads, or inside one stream we jump over the pause. Clock times come from the speeches'
  clocks. Day page: Ukratko (headlines of passed votes and konstatacije, not "Povreda Poslovnika"), dnevni red, the
  live stats' `seatMap()` + `.xlist`, opomene, glasanja; every row opens the recording at that moment. The list hides
  chair turns under 45 s. Filters: Sve / Opomene / Glasanja / one MP. Search uses `sfold` and drops the last letter of
  long words; the line that matched shows under the day.
- Sources are not shown under the content: they are listed in O sajtu → Izvori (`html/kontakt.html`, Podešavanja on phones) and the footer.
- **Videonet fallback** (`src/videonet.mjs`, `vnCron` in arhiva.js, hourly): the broadcaster's own archive page
  (`VN_PAGES`, `nsrsArhiva15Zl.htm` for the 15th convocation; add the next one when a new convocation starts) lists each
  plenary day's parts as `zas<YYYYMMDD><NN><letter>.mp4` (no letter = (I), a = (II)…), the same cuts as the YouTube uploads.
  Stored in `import_state` `vn_plen`; `/api/arhiva/day` adds `vn` [mp4 per part]. When YouTube's player reports an error
  (video removed/private/blocked), `arFallback()` in 65-arhiva.js switches the whole day to the mp4s (only when the day is made of the uploaded
  parts, one video per part from second 0, as many as `vn`; a day made of stretches of one live stream, e.g. 24 and 25 Nov, does not
  line up with the files and is left alone) and plays them in `mp4Player()` (75-hls.js, answers like YouTube's player). Committee
  sittings use the report page's mp4 the same way (as fallback for a single upload, or as the recording when there is none).
- **Days whose live stream YouTube deleted** (24 and 25 Nov 2026): `PARTS_FIX` in `src/videonet.mjs` maps the day's timeline
  (stream seconds, pauses cut) onto the uploaded parts: per piece [day second, upload id, k], upload second = day second + k.
  Found by running the reader over the broadcaster's mp4s of those parts (skupstina-reader, probe workflow on branch `probe-mp4`:
  replay of a direct .mp4, downloaded first; YouTube blocks GitHub's runners) and lining its speaker changes up with the day's
  speeches (most within ±5 s). `/api/arhiva/day` applies it at serve time (survives re-imports) and sets `up: 1`, which also lets
  the mp4 fallback use the same pieces. Another such day: run the probe over its parts, match, add a line.
- "Sledeća sednica" (YouTube's next scheduled plenary stream, from `yt_video`) shows only on the newest day, until a newer day is in.
- Open to everyone since 27 Nov 2026 (`body.arh`, set for all in 65-arhiva.js).
- **Kanal** (`src/kanal.js`, cron): the @ParlamentSrbija channel through the YouTube Data API (secret `YT_API_KEY`):
  new uploads every run, older ones backfilled from `KANAL_FROM`, plenary videos of the last 21 days and live/upcoming
  ones asked again hourly (`gone` = YouTube no longer has it). `classify(title)` → `kind` (sednica / glasanje / pitanja,
  else null: committees, press conferences, meetings…), `skey` (one sitting across its days: Latin look-alike letters
  folded, "Prva sednica" and "nastavak Prve sednice" the same), `date`, `part` ((I)…(VI)). Stored in D1 `yt_video`.
  It fills `start_ms` (actualStartTime) and `dan` (rank of the date in its sitting) of our own days. `GET /api/kanal`:
  days with their stream and parts in order, the live and the next scheduled sitting.
- Next (not built yet): the reader run over a day's parts, so our speech times hold after the live stream is deleted
  (the channel deletes it some days after uploading the parts; then a day must play from the parts); the same title rule
  in the reader, so only sittings are live.

## Odbori (committees)

Since the 15th convocation most of the Assembly's work is in its 20 committees, often two or three at once. Everything
comes by cron from the Assembly's own pages and broadcaster; nobody enters anything. Parsing is in `src/odbori-parse.mjs`
(pure, tested in `test/odbori.test.mjs` with real snippets), fetching/storing/serving in `src/odbori.js`. Every reader
keeps the last good copy: a page that parses to too little changes nothing and is logged (`import_log`, job `odbori`).
- **Sastav** (every 6 h, 6 pages per 10-min run, queue `odb_q`): the committee list (`odbori.895.html`) → D1 `odb_body`;
  each committee's page → `odb_member(body, mp, role p|zp|c|zc)` (the role can be bold inside the brackets); the two
  groups' pages → `grp_role` (group chair p / deputy zp). A role that changes goes to `mp_changes` (kind `role`, `name` =
  committee, `detail` = role). The MP list is now read every 3 h (was 20 h), so resignations and newcomers show the same day.
- **Who came in whose place**: `replacements()` pairs an `in` with the `out` of the same electoral list within 90 days
  (closest first, each seat once; a day with >20 newcomers is a new convocation and is skipped). `/api/mps` gives `odb`
  [[body, role]], `grole`, `rep` (whose seat he took); `/*FORMER*/` gives `took`, `left`. `GET /api/promene`: the changes.
- **Najave** (every 25 min): the calendar `php/calendar/calendar_small_ajax.php?display=list&calDate=D&version=2` for today,
  tomorrow and 3 more of the next 14 days in turn → `odb_event` (plenary, committee sittings, public hearings; a sitting
  that leaves the calendar gets `gone`). The call (.docx, `doc`) gives the agenda (`parseAgenda`, 3 per run; `.doc` is skipped).
  `GET /api/najave`.
- **Uživo** (`streamsCron`, every minute 7:00-22:00): `videonet.co.rs/nsrsSvi.htm` names what each channel carries (Odbori 1-12
  → `nsOdbor1-12`, public hearings `nsSlus`/`nsSlus2`; the plenary stays on YouTube); the label stays after the broadcast,
  so liveness comes from the channel's own playlist (Jet-Stream JSONP API → Wowza HLS; offline = 404 or the `VDO-X-404`
  clip). Live after 2 good checks, off after 3 misses; a label from another day → the sitting is taken from the calendar.
  State in `import_state` `odb_streams`. `GET /api/live/streams` → `{k, ch, f (file), b, n, kind, since, ev}`; `k` =
  `<body>-<date>-<ord>` is also the stream's chat room. For 30 min after a start, a batch a minute of push to the topics.
- **Arhiva** (every 28 min): committee uploads in `yt_video` (classified by title, `classify()`) → `odb_sess` (`yt` =
  [[id, dur]]); the report pages (`odbori,-pododbori,-radne-grupe.954.html?offset=N`, older pages once as backfill) give
  summary, chair, who attended (`present.mps`, MPs who are not members `others`), the broadcaster's mp4 and poster; the
  call's agenda is copied on. Names on reports are matched fuzzily (they misspell). `GET /api/odbori/arhiva`, `/api/odbori/sednica?id=`.
- `GET /api/odbori`: every committee with members, last/next sitting, count; group chairs.
- **Rewind (recorder)** (`src/rec.js`, `src/rec-parse.mjs`, tested in `test/rec.test.mjs`): `streamsCron` pings `StreamRec` (a Durable Object per
  stream key, SQLite) every minute while a committee is live; its alarm reads the broadcaster's playlist every 1.5-4 s (best rendition up to
  2.6 Mbit/s) and stores each new segment (1 MB rows). `GET /api/rec/<key>/info | index.m3u8 | seg/<n>.ts` (edge-cached) serve one growing
  playlist. Viewers watch the live feed; `hlsPlayer(…, rk)` (75-hls.js) swaps the same `<video>` to the copy when someone rewinds past the
  live window, back when they press Uživo or catch up; times are the recording's seconds in both modes, so 76-player.js is unchanged. The
  copy is purged when `odb_sess` has the sitting's upload (`recKeep`, list in `import_state` `odb_rec`) or 26 h after the stream ended (the
  object also drops itself at 24 h). A drop of up to 2 h resumes the same recording. Not for the plenary (YouTube).
- **Speaker detection** does not work for committees: their picture has no name captions and no timer (checked on whole
  recordings), so nobody is followed, nothing is muted and there are no speech stats for them.

Page side:
- **Several broadcasts** (`14-streams.js`): one on air = Uživo as always. Two or more = the player's box shows them side by
  side (`#vpick`; muted live previews with hls.js at the lowest level, not on save-data/2g/3g; the plenary tile is the
  building), the name under each and the viewers (`GET /api/chat/count?rooms=`). A tap goes in; the choice is kept for the
  day (`prenos`). The switch button (`#swBtn`, next to Info, only while 2+ are on air, with their number) opens the
  picker again. Push links `#uzivo/<key>` open that broadcast. `curK` = `"sk"` (plenary) or the stream key.
- **Committee player** (`75-hls.js`): `hlsPlayer()` answers like YouTube's player, so `76-player.js` drives it unchanged;
  the address comes from the broadcaster's JSONP API per viewer (short-lived token), Safari plays HLS natively.
- **Committee mode** (`body.odb`): the speaker bar shows the committee's name and pixel icon (`odbIcon`, not a face: we can't
  know who speaks), "Druga sednica", no mute, no speaker timer (the live time sits in the viewers chip); a tap on the icon opens the table like "više"; "više" → the
  committee's table (`odbTable`: chair at the head as a big square under the gold pixel crown (`.tcr`, very small, in the photo's bottom-left corner), deputy chair next as a smaller one, both in group colour, members round an oval, deputy members below; a tap
  opens the profile). Chat: one room per broadcast (`chatRoom(k)` in 20-chat.js, `?room=` → `idFromName("r:"+k)`, history
  per room in localStorage).
- **Offline line**: "Sledeće sednice ▾" opens the coming sittings (`/api/najave` + the plenary's scheduled YouTube stream
  from `/api/next`, which ticks the plenary row on that day or adds it; with no dated plenary sitting it gets an undated row
  first). Three rows, the rest behind the arrow row (`nxAll`). Each row: agenda on tap, a bell (`e:<event id>`; the plenary
  row = `obav.live`). With a list the side bell is hidden (`.voffl.lst`). Outside clicks close it (by `composedPath`, as
  bells redraw the list).
- **Obaveštenja**: `push_subs.topics` (JSON): `o:*` every committee, `o:<id>` one, `e:<id>` one announced sitting (dropped
  client-side once its day passed); `push_sent(ev, endpoint)` so nobody gets a start twice. Podešavanja → Obaveštenja →
  "Odbori uživo" lists a switch per committee; Sala → Odbori → a committee has its own bell.
- **Arhiva**: Skupština | Odbori at the top (`ar-k`), the committee filter (`ar-of`), list and calendar for both. A plenary
  day's tabs: Pregled (headlines + dnevni red), Govornici, Opomene, Glasanja. A committee sitting: Pregled (dnevni red +
  the report), Prisutni (the table, who was there lit, other MPs who came); "Gledaj snimak" plays the upload(s).
  The committee recording (`#arhiva.odbp`, `arOdbPlay()` in 65-arhiva.js) has none of the plenary's speech parts: the top says
  the committee and "Druga sednica · date", the speaker row shows the chair (photo → profile) and "Prisutno N", the timeline is a
  slim seek bar (played part teal) with time marks (`#arTicks`, about 5-7 on round minutes), the clock says elapsed / total, and
  beside the video (phones: under it) the agenda, the report and who came (`#arOInfo`; a tap opens the profile in place).
- **Scrub bubble** (`#arTip`, `arTip()`): over any recording's timeline, while dragging (and on mouse hover), the exact moment
  under the pointer: a committee's elapsed h:mm:ss; a plenary day's clock time and who speaks there.

## Pretraga (everything said)

- Lives in Arhiva's own search box (no menu of its own). Server: `src/trazi.mjs` (tested in `test/trazi.test.mjs`).
  `spSync` (10-minute cron, 4 days a run) turns each new or changed `ar_dan` day into D1 `ar_sp` — one row per speech
  (`o` as said, `f` the same words folded: `foldWord`, letters/digits only, so word i of `o` is word i of `f`; `ck` clock).
  `GET /api/trazi?q=` (cached 60 s): words of 4+ letters lose their last letter and may take up to 3 more ("Novi Sad" finds
  "Novog Sada", "Srbija" finds "Srbiji/Srbijom"); one-letter words must match exactly; the words must follow each other.
  No dictionary: a stem that changes inside the word (vrabac → vrapca) or a hyphenated pair ("Sad-Subotica") is missed.
  → `{n mentions, k speeches, hits ≤150: {d, i, at (day second: speech start + its share of the words before), k clock,
  mp, nm, ch, c, s: [before, said, after]}}`.
- Page (`66-trazi.js`): 3+ letters (Skupština) → the speeches that say it, by day (a day heading opens that day), the
  speaker's photo, clock, the words around it; the number of mentions sits in the box (`#arQn`), the list/calendar switch
  hides while searching. A hit opens the mini player (`#mini`, drops from the top, × / swipe up / Esc close it) 3 s before
  the moment; its expand button opens the day in Arhiva's player at the second it is on.
- **Following**: one bell next to the box (`#arFb`, in Skupština and Odbori; the words are always looked for in plenary speeches, a word tapped in its menu switches to Skupština) is everything about it. Its menu (`#arFm`): while
  something is typed, "Prati „…“" / "Pratiš „…“" on top (follow / stop, the word as typed, localStorage `ar-fol`, at most
  10; following turns on its notification, push topic `w:<word in lower case>`, `cleanTopics` allows at most 10); then every
  followed word — tap = search, × = stop following. The bell is filled teal when the typed word is followed. The notification
  switches per word are in Podešavanja → Obaveštenja → **Praćene reči**.
- Beside the box, in this order: the bell, the committee filter (Odbori; `#arOf`, an icon button, the committee
  name as its label/title, teal when one is picked), the list/calendar switch. Odbori: search, bell, filter, switch. Placeholder "Pretraži bilo šta" (Odbori: "Pretraži").
- **New mentions in the app**: `ar-fol-seen` = newest archive day seen per word (set when followed and when its search is
  opened). A newer day that says it → a teal pixel dot (`.trd`) on the bell and on the Arhiva tab (phone tab bar and
  desktop tab), `+N` next to the word in the menu; opening the word clears it.
- **Notifications** only when the archive gets a new day (no live transcripts): a day `spSync` sees for the first time and
  from the last 3 days goes to `import_state` `w_new`; `wordPush` sends each device ONE notification for that day listing
  its words said (`wordMsg`: „novi sad“ 4× · „pdv“ 2× · sreda 9. dec; `push_sent` ev `w:<date>`), link `#trazi/<word>`.

## Search

Every search box ignores Serbian diacritics and script: `sfold()` (in `js/05-core.js`, copied into `src/admin/sala.html`) turns
Cyrillic into Latin, č/ć→c, š→s, ž→z, đ/dj→d, drops other accents and lower-cases. Run both the query and the text through it.
A new search must use `sfold` too.

## UX rule: no explanations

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

## Novo (announcements)

`src/novo.mjs` is the one place for "we made something new": `NOVO = {id, at, push: {t, b, url}, title, items}`.
- Info pop-up: build.mjs pastes `{id, title, items}` at `/*@novo*/null` in 25-info.js → a "Novo" block first in `#infoPop`,
  and a teal dot on `#infoBtn` until the pop-up is opened (localStorage `novo-seen` = id). `#novo` in the address opens it.
- Push: `announcePush` (push.mjs, every-minute cron) sends `push` once to every device in `push_subs` (`push_sent` ev
  `novo:<id>`), 40 a minute, only from `at` for `SEND_DAYS` (3) and 9:00-21:00 Belgrade time.
- New announcement = edit novo.mjs with a new `id` and today's `at`, push to main. `push: null` = Info dot only.

## Email consent

`users.news_ok` (NULL = never asked, 1 yes, 0 no; `me.news`). Sign-up has an unticked box "Šaljite mi novosti na e-adresu"
(`#aNews`, sent as `news` to `/api/auth/register`); an older account gets `#newsDlg` once, 4 s after the page opens (any answer,
also closing it, is stored); Podešavanja → Obaveštenja → "Novosti na e-adresu" (`#obMail`) changes it (`POST /api/auth/news {on}`).
Nothing sends email yet: the list is `SELECT email FROM users WHERE news_ok=1`.

## Admin: unread Poruke

`/api/auth/me` → `admin.pn` (super admin): messages newer than `import_state` `por_seen`, which `GET /admin/api/poruke` sets to
the newest id. Shown as a number on Admin meni (`#admB`) and Poruke (`#porB`) and a dot on the Podešavanja tab / desktop gear
(`meDot()` in 25-info.js joins it with the Novosti dot); 21-admin.js asks again on return to the page and every 2 min.

## Novosti

Podešavanja → row "Novosti" opens `#novDlg`: patch notes from D1 `novosti(id, day, title, body)` (`GET /api/novosti`; `novHTML()` in 25-info.js groups by day: today / yesterday say "Danas" / "Juče", older ones a short date). Admin meni → Patch notes (super admin; `/admin/api/novosti`, `novList()` in admin.js, table seeded once with the first updates) adds or deletes them, so no deploy is needed.
