# Odbori (committees): sastav, najave, committee streams, rewind recorder, committee archive, page side

Part of the map in `CLAUDE.md`.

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
  that leaves the calendar gets `gone`). The call (.docx, `doc`) gives the agenda (`parseAgenda`, 3 per run; old `.doc` files are read too, `src/doc-parse.mjs`).
  `GET /api/najave`.
- **Public hearings** (javna slušanja, `kind: "javno"`; tests in `test/hearings.test.mjs`): a committee organises them (Poslovnik čl. 83-84), but the calendar and the
  channel give only the topic. The topic (`topicOf`) shows at once; the organiser is stored once, in `odb_event.body`, by the first of: the decision (.doc/.docx, letterhead;
  its paragraphs are kept in `odb_event.info`), the report of the sitting that decided on it (`decidedBy`), the hearing's own report. Nothing is guessed: unknown = the topic
  alone. `streamsCron` asks again every minute and then ties the archive card (`<body>-<date>-js`) and the recording to it; the stream key stays (it is the chat room). A
  committee word inside a topic ("zaštita životne sredine") is never taken as the organiser (`organizerOf`). Page: `isJs()`, `I_MIC` in 14-streams.js.
- **Uživo** (`streamsCron`, every minute 7:00-22:00; outside those hours only streams still marked live, so a late one gets switched off): `videonet.co.rs/nsrsSvi.htm` names what each channel carries (Odbori 1-12
  → `nsOdbor1-12`, public hearings `nsSlus`/`nsSlus2`; the plenary stays on YouTube); the label stays after the broadcast,
  so liveness comes from the channel's own playlist (Jet-Stream JSONP API → Wowza HLS; offline = 404 or the `VDO-X-404`
  clip). Live after 2 good checks, off after 3 misses; a label from another day → the sitting is taken from the calendar.
  State in `import_state` `odb_streams`. `GET /api/live/streams` → `{k, ch, f (file), b, n, kind, since, ev}`; `k` =
  `<body>-<date>-<ord>` is also the stream's chat room. For 30 min after a start, a batch a minute of push to the topics.
- **Arhiva** (every 28 min): committee uploads in `yt_video` (classified by title, `classify()`) → `odb_sess` (`yt` =
  [[id, dur]]); the report pages (`odbori,-pododbori,-radne-grupe.954.html?offset=N`, older pages once as backfill) give
  summary, chair, who attended (`present.mps`, MPs who are not members `others`), the broadcaster's mp4 and poster; the
  call's agenda is copied on. Names on reports are matched fuzzily (they misspell). `GET /api/odbori/arhiva`, `/api/odbori/sednica?id=`.
  - *One card per sitting* (`sessFor` in odbori-parse.mjs, tested): a stream that goes live before its ordinal is known makes the row `<body>-<date>-0`; the
    report later fills in `ord`, and an upload joins that row instead of making `-<ord>` beside it. The channel corrects titles (date, ordinal) after upload,
    so kanal.js asks the committee uploads of the last 10 days again every hour; an upload that moved leaves its old row, which is deleted if nothing else is on it.
  - *What plays*: the YouTube upload(s); else the broadcaster's mp4 from the report (`v: 1` in the list); else, after the stream has ended, our own recording
    (`r` = rec key in the list, `rec` in `/sednica`; `mp4Player` plays the `.m3u8` with hls.js). The recording's length is stored as `dur_s` when the stream
    ends, until an upload brings its own. "snimak stiže" shows only when none of the three is there. Committees have no stenographic notes: inside, an
    unpublished report reads "Izveštaj sa sednice još nije objavljen."
  - Short sittings are real: e.g. 18.12. Odbor za privredu (one item, 4 min) and Odbor za spoljne poslove (6.5 min); the length is YouTube's own.
- `GET /api/odbori`: every committee with members, last/next sitting, count; group chairs.
- **Rewind (recorder)** (`src/rec.js`, `src/rec-parse.mjs`, tested in `test/rec.test.mjs`): `streamsCron` pings `StreamRec` (a Durable Object per
  stream key, SQLite) every minute while a committee is live; its alarm reads the broadcaster's playlist every 1.5-4 s (best rendition up to
  2.6 Mbit/s) and stores each new segment (1 MB rows). `GET /api/rec/<key>/info | index.m3u8 | seg/<n>.ts` (edge-cached) serve one growing
  playlist. Viewers watch the live feed; `hlsPlayer(…, rk)` (75-hls.js) swaps the same `<video>` to the copy when someone rewinds past the
  live window, back when they press Uživo or catch up; times are the recording's seconds in both modes, so 76-player.js is unchanged. The
  copy is purged when `odb_sess` has the sitting's upload (`recKeep`, list in `import_state` `odb_rec`) or 26 h after the stream ended (the
  object also drops itself at 24 h). A drop of up to 2 h resumes the same recording. Not for the plenary (YouTube).
  - *Is it recording?* `GET /api/live/streams` → `k`; `GET /api/rec/<k>/info` → `{ok, dur, n, ended, from}` (404 `none` = nothing saved);
    `index.m3u8` is `EVENT` while on air and ends with `ENDLIST` after. Checked on skupstina.app on 2026-12-16 (Odbor za rad, 12:00): 2013 pieces
    / 2 h 14 min during the sitting, 2063 pieces / 2 h 17 min and `ENDLIST` after it; pieces are valid MPEG-TS; hls.js plays the copy from any
    second (`startPosition`) in Chrome. The recorder was never the problem of "rewind does nothing"; the page was:
  - **Which player library** (`nativeHls` in `src/seekplan.mjs`, pasted into 75-hls.js): hls.js everywhere except Apple WebKit (Safari, every
    iPhone/iPad browser). Chrome 142+ also answers "maybe" to `canPlayType` for HLS, but its native HLS shows our growing playlist as live
    (`seekable` empty, `currentTime` ignored, so a swap opened at second 0 and the live window was unknown). Android was already excluded.
  - **What a seek does** (`seekPlan`, same file, tested in `test/rec.test.mjs` and, in the player itself, `test/player.test.mjs`): the clock must be
    read *before* the seek sets its own pending target. It was read after, so every step back measured 0 and a rewind (also the 15 s buttons) stayed on the
    live feed whenever a saved copy existed (`/info` ok); without a copy it worked. `info()` also keeps the last answer when a poll fails (it used to
    drop the copy for 8 s and swap the timeline between recording seconds and the feed's window).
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
- **Player self-repair** (`hlsPlayer` in 75-hls.js, silent, no UI text): the picture must not stay black. A watchdog checks every 2 s (not while the page is hidden):
  playing but the clock stands still, or the clock runs with no picture (`videoWidth` 0), or attached and never started (not counting a browser that refuses
  autoplay: `NotAllowedError`) for 10 s → step 1 `recoverMediaError()` (frozen) or `startLoad()` (starved); 8 s later step 2 attaches the same place again (live: a
  fresh address from the JSONP API, copy: same second). Waits between attempts grow (0, 0, 3, 8, 20, 45 s); after 8 in a row it reads as ended; 30 s of good picture
  starts over. hls.js fatal errors: a failed piece → `startLoad()` ×4; a media error → `recoverMediaError`, then `swapAudioCodec` + recover, then re-attach; a failed
  playlist (`manifest*`, `level*`: the address ran out) → re-attach at once, because `startLoad()` does not reload a playlist (seen live: one `manifestLoadError`, black for
  good). A first attach that fails (network, timeout) retries with backoff; only "offline" ends it. Coming back to the tab after 15+ s, `online`, a changed network
  and a page restored from cache shorten the first wait to 3 s; a browser-paused video resumes when the tab returns (never one the viewer paused). Every source has a
  generation number: a late failure or retry of one that was already replaced is dropped (a dead feed's retry used to restart the healthy copy).
  *Where to see it*: browser console `[player] <cause> <step> <mode>`, and `POST /api/plog` (≤6 per page, each kind once; only whitelisted tokens + browser/OS family,
  `src/plog.mjs`) counts per day in `import_state` `plog`, shown as "player trouble" at the end of `/admin/status?key=…`. Causes: `stall:frozen|starved|novideo|nostart|mediaerrN`,
  `net:<hls.js detail>`, `media:<detail>`, `other:<detail>`, `attach:<reason>`; steps: `soft`, `reload1-9`, `retry1-4`, `recover`, `swapcodec`, `fallback`, `giveup`.
  Tests: `test/player.test.mjs` runs the real 75-hls.js in a vm with a fake `<video>`, fake hls.js and a manual clock.
- **Hearing look and guests**: a hearing always carries the microphone: in the corner of the committee's picture on tiles (`jsTile`), next to it in rows (`jsRow`). Archive
  page: "Govorili" and "Prisustvovali" from the report's text (`parseGuests`, run at read time in `sednica()`, field `g`): a speaker needs a name, a title or function, and a
  verb of speaking in one sentence, so a name can be missing but not made up. Reports come from the hearings page too (`parseHearingList`, 3012); the day is taken from the report itself, reports older than this convocation are skipped (`odb_js_old`). The call (.doc) names no guests.
- **Clipboard tab** (`data-x="inf"`, `renderInf()` in 79-panels.js): the first tab of "više", always there; a committee or a hearing opens on it. The plenary is `k=sk`
  (`infSk()`, see "The plenary's agenda" below). `GET /api/live/info?k=<stream key>`: title, time, room and the agenda; for a hearing the topic, the organiser and the paper's points (`hearingLines`:
  aim, who takes part). The members tab is hidden while a hearing's organiser is unknown. A tap on the picture in the bar still opens the members.
- **Committee mode** (`body.odb`): the speaker bar shows the committee's name and pixel icon (`odbIcon`, not a face: we can't
  know who speaks), "Druga sednica", no mute, no speaker timer (the live time sits under the viewers count, no box); a tap on the icon opens the table like "više"; "više" → the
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

## The plenary's agenda (`k=sk`)

`GET /api/live/info?k=sk` → `plenaryInfo()` (odbori.js), chosen by `plenaryPick()` (odbori-parse.mjs, `test/plenarna.test.mjs`): today's sitting, else the
next announced one (`next: true`), else nothing. Sources, all by cron: the calendar's plenary rows with the call's agenda (`odb_event`, kind `skupstina`), the
channel's live/scheduled sitting (`yt_video`), and the Assembly's own pages: `plenaryCron` (every 25 min, 7-22 h) reads the lists `zasedanja.948.html` and
`narodna-skupština.942.html`, then each new sitting's page (`…941.html`: the list right after "…sledeći dnevni red:"), kept in `import_state` `pl_sed`.
The page's adopted agenda wins over the call's proposed one; a later day of the same sitting keeps the agenda (same `classify()` key, within 45 days);
another sitting's agenda is never shown. A call published only as a PDF is not read: "Još nije objavljen." until the sitting's page has it.
