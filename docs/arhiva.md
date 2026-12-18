# Arhiva: import, opomene, stenografske beleške, player, Videonet fallback, Kanal (YouTube)

Part of the map in `CLAUDE.md`.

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
- **When, in words** (`kada(day, {cap, rel, max})`, `src/kada.mjs`, pasted into `05-core.js` at `/*@kada*/`, tested in `test/kada.test.mjs`): danas, juče, prekjuče, pre 3–6 dana, pre nedelju dana, pre 8–13 dana, pre dve nedelje (14–17), pre tri nedelje (18–24), pre mesec dana (25–37), pre mesec i po (38–44); after 44 days the date ("12. oktobar", with the year when not this one). Ahead: sutra, prekosutra, za N dana, za nedelju dana … Belgrade days, so it turns at midnight there. Used in Arhiva: under the date number of a list row (`arUnder`; it replaces the weekday while the day is in range, `rel:1`) and in the pill of the day page, never in the subtitle. Row layout: date + when | title = the sitting (plenary: `ses`; committee: its name) | day number and clock time as two plain parts (`.ar-s`, no dots) | duration, opomene, glasanja. Day page (flat, no box): a row with the day number in the pixel font, month over weekday, and "juče" in a small outline at the right (`.ar-dr`, `.ar-wh`; on desktop beside the date, so it stays clear of the Gledaj snimak button), then h2 = the sitting, then the day number and duration (committee: label, time, duration). Also in Prethodne sednice, Naredne sednice day headings, the MP profile's days, committee next/last tiles, Promene, the live stats' day (`tlDay`), Novo, Poruke. `rel:1` gives "" instead of the date where the date is already shown next to it. A new place that says when something was uses `kada()`, not its own words.
- List / Kalendar switch next to search (`#arVw`, remembered in localStorage `ar-v`): the calendar (`arCal`) draws a month grid per month (newest first), sitting days as tiles (number on top, opomene / glasanja icons with counts stacked under it, right-aligned; tiles grow in height to fit, never overlap the number; same for the Odbori calendar); months are split by a plain "Novembar 2026" line. The titles "Arhiva" / "Sala" show only on wide screens (`.head.dt`).
- **New, seen, saved** (rules and tests: `src/arseen.mjs`, `test/arseen.test.mjs`, pasted into `05-core.js` at `/*@arseen*/`; page side at the top of `65-arhiva.js`; styles `css/54-arseen.css`; state in localStorage `ar-st`, this browser only, no account). Plenary days and committee sittings alike (key `s:<date>` / `o:<id>`).
  - A day is **new** until it is opened or marked "Viđeno"; only days up to 45 days old count, unless marked "Neviđeno" by hand. The first list a browser loads counts as seen (`arsSeed`), so nobody starts with marks. A day on air now is not new (it has the Uživo tab).
  - Trail, never a notification: a small teal square on the Arhiva tab (hidden while on that tab) → a square on Skupština / Odbori → the new rows (soft teal background, square by the date number; calendar tiles too). Opening a day (`arOpen`, `arOpenOdb`) clears it. Nothing else clears it.
  - Row 1 of the list = Skupština | Odbori, the **Sačuvane** filter (`#arSv`, bookmark; works with search and in both kinds) and **Izaberi** (`#arSb`). Select mode turns that same row into a bar: close, count, Izaberi sve / Poništi, then two icon-only buttons: an open envelope (marks seen, while any chosen day is new) or a closed one (new again), and the bookmark (saves, filled = already saved, removes). A square before each row picks it (a tap anywhere on the row does), the list is forced to List while selecting, an action ends select mode. A saved day shows a small filled bookmark with its other icons.
  - **Day page**: the back arrow is a card button (left), the bookmark saves the day (top right, also on desktop where the arrow is hidden). A saved day shows "Dodaj belešku" under the title: tap, write (500 letters), Sačuvaj; the note shows in place and is edited by tapping it. A note shows as a line under the day in the list, is found by the list search (and, with 3+ letters, listed first under "Beleške" in Pretraga), and stays when the day is unsaved (hidden and not searched until it is saved again).
  - Select mode does not rebuild the list: the row's column for the square opens, the bar fades over row 1, and after an action the rows change in place (`arRowSync`).
  - Committee sittings load at boot (after 2.5 s) so the dot knows about them.
- Page (`65-arhiva.js`): `#arhiva[data-v=list|day|play]`, the phone's back button walks back (history state `{ar}`).
  The recording plays the day's parts back to back in our own YouTube player (`arP`; the live `yt` is paused): at a
  part's end the next part loads, or inside one stream we jump over the pause. Clock times come from the speeches'
  clocks. Day page: Ukratko (headlines of passed votes and konstatacije, not "Povreda Poslovnika"), dnevni red, the
  live stats' `seatMap()` + `.xlist`, opomene, glasanja; every row opens the recording at that moment. The list hides
  chair turns under 45 s. Filters: Sve / Opomene / Glasanja / one MP. Search uses `sfold` and drops the last letter of
  long words; the line that matched shows under the day.
- **Taps on the video** (live, plenary and committee players alike; rules in `src/tapzones.mjs`, pasted into 76-player.js at `/*@tapzones*/`, tested in `test/tapzones.test.mjs`; wired by `tapBind` to `#vshield` (76-player.js) and `#arShield` (65-arhiva.js)). A tap waits 280 ms for a second one.
  One tap = show the controls (big play/pause button in the middle, and on the live player the −15/+15 buttons beside it), never pause; they fade after 3 s while playing, a tap while shown hides them, paused they stay. Only the button pauses.
  Two taps on the left/right 40% = −/+15 s with the "+15 s" feedback (`jumpFeed`); more taps on the same side within 0.9 s keep skipping at once. Two taps in the middle = play/pause on touch, full screen on mouse (the archive has no full screen: play/pause).
  Live state classes on `#video`: `ctlon` (shown by a tap), `ctlhide` (touch only: bar hidden), `paused`; archive `#arVid`: `on` (playing), `ctl`. Long press for 2× speed is unchanged (`pSwallow` skips the click that follows it). The live mini player and the Pretraga mini player (`#miSh`) keep their own single tap.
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

## Filters (funnel button next to the search)

One button, two menus by the Skupština / Odbori switch (`arOfMenu` in `65-arhiva.js`):
- Odbori: one committee (`arOdbF`, `ar-of`).
- Skupština: one sitting (only when there is more than one), plus Opomene and Glasanja (days that have any; both can be on). State `arSkF` in `ar-sf`; `arSkPass(d)` is applied in `arList` with the search and the saved filter. The button is teal while a filter is on.

Committee titles drop "Odbor za": `odbName(id)` gives the short name ("Spoljni poslovi", `b.s` from `BODIES.short` in `odbori-parse.mjs`); `odbFull(id)` is the official name (used in the search text, so "odbor za …" still finds it).
