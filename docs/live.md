# Live/offline state, notifications (push), @mentions; MPs who leave and join

Part of the map in `CLAUDE.md`.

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
- Notification look (all kinds, server and page fallback): title always `Skupština app`, body one short sentence ("Sednica je počela.", "Odbor uživo: <short name>", "Neko te je spomenuo u razgovoru."); details are in the app. Stream starts are built by `streamMsg` (`push.mjs`). `/sw.js` shows the app icon plus `badge-96.png` (white logo for the Android status bar, `scripts/icons.py`).
- Mentions: `@name` (`src/mention.mjs`, pasted into `20-chat.js` at `/*@mention*/`): case and diacritics don't matter, the
  name must end there. A message that mentions me gets `.ment` and, with `spom` on and the page hidden, a notification.
- `@` suggestions (`#cment` over the message box, 20-chat.js; `mentionAt` / `talkers` in `src/mention.mjs`): up to 5 people who
  wrote in this chat in the last hour (`TALK_MS`), newest first, taken only from the messages this page already has. Never add
  viewers or accounts who didn't write: nobody may find out who is watching. Not me, not people I blocked.

## MPs who leave and join

- The MP list is synced from parlament.gov.rs every 10 min (`importList`): whoever is no longer on the page gets `mps.active=0` (rows are never deleted),
  whoever is new is inserted and read in full. Each change is also written to D1 `mp_changes(at, mp_id, kind out|in|back, name)`.
  The page is told only about the active ones (`/*MPS*/` → `REAL`, the hall, groups); the ones who left come as `/*FORMER*/` → `FORMER` and
  are used only by `arMp()` in `65-arhiva.js`, so old days keep their names, photos and stats. The archive's opomene matching (`arhiva.js`) also
  reads all MPs, not only active. A resignation shows on the site after the Assembly notes it and parlament.gov.rs updates the list.
