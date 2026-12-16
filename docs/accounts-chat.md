# Accounts, sign-in, chat, names/colours/avatars (incl. locked), achievements, watching time, badges, moderation, email consent

Part of the map in `CLAUDE.md`.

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
  avatar and sign-out live in Podešavanja (the gear tab), not under the chat box; name, colour, avatar and the rest of the profile are edited in the Izmeni sheet (see Profile).
- Name colours (`src/colors.mjs`, the only list): `COLORS[n]` = [light, dark] text colour of `.u<n>` (build.mjs writes the CSS
  at `/*@ucolors*/` in `css/96-auth.css` and pastes the file's functions at `/*@colors*/` in `js/20-chat.js`). 28 colours, shown
  pastel set first, then darker (`COLOR_SHOW`, 14 + 14). Light blue, light green, light orange (0-2) are open for everyone;
  one more opens every 2 h of `watch_s`, in a random order per account (`colorOrder(uid)`, seeded, same on both sides).
  Locked ones are a "?" tile. Picked in Podešavanja → Izmeni by tapping the colour square beside the name (`#colDlg`, a popup over the sheet: only the grid, × and tap outside to close, "Gledaj skupštinu da otključaš još boja" at the bottom while some are locked), saved by `POST /api/auth/color`
  (checks `colorsOpen`; the colour an account already has stays allowed). Not asked at sign-up. New colour: append to
  `COLORS` (never renumber) and place it in `COLOR_SHOW`.
- Avatars: a catalogue (`src/avatars.mjs` rules, `src/avcat.js` at run time, 30 s per isolate, tested in `test/avatars.test.mjs`) of
  the built-in pictures (`assets/avatars/64` = free, `assets/avatars/locked` = opened with achievements; 64 px PNG, file name = id;
  the 1254 px originals sit in `assets/avatars`) and the ones uploaded in Admin meni → Avatari (D1 `av_cat`: id, state, label, png).
  State per picture: free / locked / off (not offered; whoever has it on keeps it); a picture-less `av_cat` row only changes a
  built-in one. Now free: `cupic`, `poslanik_brkovi`, `poslanik_mahanje`; locked: `konj`, `novi`, `novinarka`, `poslanik_munja`.
  Locking never takes a picture from whoever has it on: `GRANDFATHER_SQL` gives them an `unl` row with `free=1` (costs no
  achievement), on the first catalogue load of an isolate and when the admin locks one. The page gets its list from `/api/auth/me`
  (`avs`: `{id, st: free|mine|locked, label}`; a locked one not opened comes as an id only → padlock tile `.avt.lk`), so new
  pictures need no deploy. `/a/<id>.png` serves the catalogue (a locked one only once some account opened it; 404 `no-store`
  before) and `/a/uskoro-<n>.png`; `assets/avatars/uskoro` = "coming soon" tiles + the empty avatar (`prazno`,
  `scripts/avatar-placeholders.py`), `/*@soon*/[]` in 20-chat.js. Saved in `users.avatar` (`POST /api/auth/avatar`, `mayWear`).
  Admin meni → Avatari (super admin, `/admin/api/avatari`, thumbnails from `/admin/api/avatar?id=` whatever the state): each
  picture with how many have it on and how many opened it, Slobodan / Zaključan / Skriven, upload (any image, cut to the middle
  square and drawn at 64×64 in the browser, name, Slobodan / Zaključan), delete an upload (whoever had it gets the empty avatar).
- Tap a name in the chat or a row of the Rang list → a small card (`#upop`, 20-chat.js): avatar, name (with the Rang crown
  for the first three), watching time + badge (clock + hours only, no words), Rang place (crown icon + `#n`), favourite MP (heart + photo + name), from
  `GET /api/auth/user?id=` (`card()` in auth.js: id, name, color, avatar, watch, fav, rank; never the email or the own-profile counters), and Blokiraj/Odblokiraj. Watching time (`20-chat.js`): every 10 s
  counts while the Assembly is on air (`apiLive || plLive`, also when the viewer is behind live or resumes later) and the
  player plays in a visible tab; muted playback only counts within 30 min of a tap/key/scroll (the page autoplays muted).
  No broadcast = nothing counts, not even a replay. Sent to `POST /api/auth/watch` every minute and on leaving (beacon as
  `text/plain`); one atomic UPDATE in auth.js adds `users.watch_s`, never more than the time since the last report
  (`watch_at`, so tabs/devices don't add up) and at most `WATCH_DAY_S` = 14 h per Belgrade day (`watch_day`, `watch_day_s`).
  The server drops a report while `import_state` `push_live` says the broadcast is off. Watching time never makes an account
  trusted: only Google accounts without a password count in reports and Arhiva confirmations (`trusted` in `src/modrules.mjs`).
- Watching badges: a 15×15 pixel building in front of the name in the chat, grown by `watch_s`. The hour thresholds live
  only in `src/badges.mjs` (`BADGE_H` from `badgeLadder`, 19 levels = 19 pictures, `BADGE_LEVELS`: 1 h per level for the first 10 (1…10 h), then 2 h per level until 50 h, then 3 h per level; with 19 pictures that ends at 28 h on the gold trophy, the 3 h steps start once more art exists); `ChatRoom` stores the writer's level on
  each message (`msgs.badge`, sent as `m.b`) and `build.mjs` fills `/*@badgeh*/[]` in `js/19-badges.js`, which draws the
  pictures once as SVG `<symbol>`s (`#bdg-1`…) and gives `badgeSvg(n)` (`<use>`). The levels have no names on screen.
  Also in the user card (next to the hours) and in Podešavanja in front of the account name (`.pfic`, `paintIcons()`: badge —
  faint before the first hour —, Rang crown, moderator gavel, same order as in the chat). The Izmeni sheet's hours tile shows
  watched time / next badge's hours, e.g. `137h 20m / 175h`.
- Moderator gavel: a chat moderator (admin with the `mod` menu, `userAdmin` in admin.js, checked fresh on every message;
  the owner too) gets a 15×15 pixel gavel before his name. `ChatRoom` stores it on the message (`msgs.moder`, sent as
  `m.md: 1`; old rows with 2 were the owner's crown and show as the gavel); `19-badges.js` draws it once as `#bdg-mod` and gives `modSvg()`.
- Rang crowns: the first three of the Rang list (`topIds` in auth.js, same order as `/api/auth/top`; `ChatRoom.top3()` reads
  it at most once a minute) get a crown between the watching badge and the name: gold, silver, bronze (`msgs.rk`, sent as
  `m.rk` 1-3; `#bdg-crown-1..3`, `crownSvg(rank)`, one picture with the metal colours swapped). Also on the Rang list rows.
- Blocking: D1 `blocks(uid,bid)`, `POST /api/auth/block {id,on}`; the list comes with `/api/auth/me` (`blocks`). Only the
  blocker stops seeing the messages (hidden in the page). Podešavanja → Blokirani korisnici lists them (Odblokiraj; empty: "Nemaš blokiranih korisnika.").
- Chat rules gate (`#rgate` in live.html, `ui()` in 20-chat.js, `css/85-chat.css`): after sign-in, until the account has accepted the rules (`users.rules_ok`, `me.rules`, `POST /api/auth/rules`), a panel covers the chat (pixel bubble icon, the rules, "Slažem se sa pravilima"). Once per account; signed-out viewers see the chat as before. The rules text also lives in `#rulesDlg` (footer link `#pravila`) and in the sign-up dialog.
- Profile (Podešavanja → Izmeni, `#profDlg`, 20-chat.js "profile" block; no helper text, icons + numbers):
  - Podešavanja top: the account card is avatar, badge / crown / gavel + name (no email) and two dark buttons: Podeli (`#pshare`, icon only under 520 px) and Izmeni (`#pedit`).
  - Podeli opens `#shDlg`: a 1080×1920 Story picture of the account, drawn on a canvas by `storyCard()` in `js/22-share.js`
    (the glue is the "share card" block in 20-chat.js). Brand sky (`--sky`) with the "skupština.app" wordmark, the pixel building
    standing on the card, the hall's square seats at the bottom; on the card: avatar (64 px file at 3×, no smoothing), badge +
    Rang crown + name in its colour, watching time big in the pixel font, then Rang place and favourite MP (photo only, no group
    plinth) when there are any; `www.skupstina.app` under it. Light/dark follows the page, labels follow Ć/Ћ. Readable parts stay
    in y 250…1600 (Instagram's bars). Buttons: Podeli (only where `navigator.canShare({files})`), Sačuvaj (PNG download), Kopiraj
    link. The message is `shMsg()`: "Gledaj uživo Skupštinu sa mnom 👉 www.skupstina.app". The picture is made when the sheet opens
    so the tap on Podeli still counts for Safari; on iPhone/iPad the picture is shared alone and the message goes to the clipboard
    ("Poruka je kopirana."), because WebKit drops text or fails when a file and text are shared together.
  - Izmeni opens a full-screen sheet: big avatar (tap → `#avDlg`), a rows card — name (tap → the name dialog, 30-day rule; the colour
    square beside it → `#colDlg`, a popup rather than an inline grid because 28 colours would fill the sheet), email (read-only, only
    the owner ever sees it; changing it isn't built), favourite MP — and six tiles, icon + number only: clock hours watched (`/ next badge`),
    crown Rang place (`#n`, `–` when not on the list), calendar member since, speech bubble chat messages, sun days watched (`9d`),
    bolt longest day (`5h 25m`). Hours/Rang/since are exact; the other three count from the day the profile shipped (see below).
  - Favourite MP (`users.fav_mp` = `mps.id`, `POST /api/auth/fav {mp}`; `null` clears; `me.fav`): second view of the sheet with a
    search (`sfold` over the page's MP list) and the shared MP photo; the row has an × to clear. Server check (`favOf`, `FAV_SQL` in
    `src/profile.mjs`): a positive integer that is an **active** `mps` row, else `{err:"fav"}` 400. An MP who later leaves just stops
    showing (the page resolves the id in its list).
  - Counters (columns added by `ensureIndexes`, `PROFILE_COLUMNS`): `msg_n` +1 per accepted chat message (`ChatRoom`, `MSG_SQL`, fire-and-forget
    via `waitUntil`; counts from when it shipped, the room keeps no history); `watch_days` +1 the first report that adds time on a Belgrade day and
    `watch_best` = most seconds in one day, both inside the one atomic `/api/auth/watch` UPDATE (`watchSql`; the old accounts got
    `PROFILE_BACKFILL`: one day and the last day's seconds as a lower bound). `GET /api/auth/stats` (signed-in only) returns
    `{since, msgs, days, best, rank}` for the sheet; `rank` also feeds the crown in front of the own name. Rang place = `rankOf` (same
    order as `/api/auth/top`; banned or under a full minute → `null`).
  - Tests: `test/profile.test.mjs` (SQL on in-memory SQLite, fav validation).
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

## Achievements (dostignuća)

- `src/achievements.mjs` (SQL + `ACH_KEYS`, tested in `test/achievements.test.mjs`), D1 tables `ach(uid,k,at)` (earned) and
  `unl(uid,av,at)` (locked avatars opened), made by `ensureIndexes` (and by `ChatRoom.award` if it runs first). Each achievement
  earned = one "otključavanje"; unspent = earned − opened with one (`unl.free=0`; no counter of its own). `/api/auth/me` returns `ach: {ach, unl, tok}`.
  Deleting the account deletes both.
- Now: `prva_poruka` "Prva reč", the first accepted chat message (`ChatRoom`, asked once per socket, `a.a1`); accounts that wrote
  before it shipped get it with their next message. The room sends `{t:"ach",k}` to that socket only.
- Page (20-chat.js "achievements", `css/73-ach.css`): `#achT` (moved to `body`) slides in from the right under the header: teal tile
  with a pixel cup, "Dostignuće" in the pixel font, the title (`ACHN`), "+1 avatar" with a key (only while locked avatars are left),
  a bar running out (5.6 s, stops on hover); a tap opens Izmeni → avatar picker. While one is unspent: a teal dot on Izmeni and on
  the big avatar, and under the name in `#avDlg` the teal key button "Otključaj" with the number (`#avTok`; a tap on a locked tile
  does the same). The draw: locked tiles get a light running round their edge, a highlight hops over them while `POST /api/auth/unlock`
  picks one (server, random among those the account lacks; `none` = all open, the achievement waits for new ones), slows down and
  stops on it, the shackle lifts, a flash, the picture comes out with "novo" and pixel sparks. It is not picked for the user.
- Sounds (`assets/sounds/*.mp3`, made from the `.wav` originals in `assets/sounds/src` with ffmpeg, 128k mono; build.mjs →
  `src/generated/sounds.js`, served at `/s/<name>.mp3`): `glow` (5 s, its blips are the hop beats `HOP_MS`) plays from the start of
  the draw, `pop` at `REVEAL_MS` = 5000 when the padlock opens. Web Audio (`sndCtx`, woken by the tap on Otključaj); the hops are
  timed on the same start, late by the device's output latency, and the draw now always takes 5 s. Loaded when the picker opens
  with an unspent one; no sound in time = the same draw, silent; closing the picker stops them. Replace a sound: new wav in
  `src`, `ffmpeg -i src/x.wav -c:a libmp3lame -b:a 128k -ac 1 x.mp3`; a new rhythm goes in `HOP_MS`.
- Super admin only (testing): "Zaključaj ponovo" under the picker's grid (`#avRelock`, two taps) → `POST /api/auth/relock`: his
  avatars opened with achievements go back under the padlock and the achievements are unspent again (kept-from-before ones stay).
- Which pictures are locked is the avatar catalogue's business (see Avatars); `/api/auth/unlock` picks among its locked ones.
- New achievement: add the key to `ACH_KEYS`, a title to `ACHN`, and award it where it happens (`AWARD_SQL`, then tell the page).

## Email consent

`users.news_ok` (NULL = never asked, 1 yes, 0 no; `me.news`). Sign-up has an unticked box "Šaljite mi novosti na e-adresu"
(`#aNews`, sent as `news` to `/api/auth/register`); an older account gets `#newsDlg` once, 4 s after the page opens (any answer,
also closing it, is stored); Podešavanja → Obaveštenja → "Novosti na e-adresu" (`#obMail`) changes it (`POST /api/auth/news {on}`).
Nothing sends email yet: the list is `SELECT email FROM users WHERE news_ok=1`.
