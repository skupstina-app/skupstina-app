# Novo announcements (Info pop-up + push) and Novosti patch notes

Part of the map in `CLAUDE.md`.

## Novo (announcements)

`src/novo.mjs` is the one place for "we made something new": `NOVO = {id, at, push: {t, b, url}, title, items}`.
- Info pop-up: build.mjs pastes `{id, title, items}` at `/*@novo*/null` in 25-info.js → a "Novo" block first in `#infoPop`,
  and a teal dot on `#infoBtn` until the pop-up is opened (localStorage `novo-seen` = id). `#novo` in the address opens it.
- Push: `announcePush` (push.mjs, every-minute cron) sends `push` once to every device in `push_subs` (`push_sent` ev
  `novo:<id>`), 40 a minute, only from `at` for `SEND_DAYS` (3) and 9:00-21:00 Belgrade time.
- New announcement = edit novo.mjs with a new `id` and today's `at`, push to main. `push: null` = Info dot only.

## Novosti

Podešavanja → row "Novosti" opens `#novDlg`: patch notes from D1 `novosti(id, day, title, body)` (`GET /api/novosti`; `novHTML()` in 25-info.js groups by day: today / yesterday say "Danas" / "Juče", older ones a short date). Admin meni → Patch notes (super admin; `/admin/api/novosti`, `novList()` in admin.js, table seeded once with the first updates) adds or deletes them, so no deploy is needed.
