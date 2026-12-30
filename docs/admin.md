# Admins, Admin meni, Poruke, seat map editor `/admin/sala`, seat plan

Part of the map in `CLAUDE.md`.

## Admin

- Admins (`src/admin.js`): the super admin is fixed in code (`SUPER` = mgrahovac87@gmail.com: every menu, and the only one
  who manages admins). The others are in D1 `admins(email, perms, added_by, at)`; `perms` = the admin menus they see, any of `PERMS`:
  `korisnici`, `chat` (writes as Skupština App), `poruke`, `novosti` (Patch notes), `avatari`, `sala`, `mod`. Never given: Admini, Izvori,
  the avatar draw test (`who.super`). `ADMIN_EMAILS` (wrangler.jsonc) only seeded that table once, with `sala` (row `#seeded` marks it).
- Hiding a row in the page protects nothing: every `/admin/api/*` route checks its own menu, read fresh from D1 on every call, so
  taking a menu away works at once. `test/pristup.test.mjs` calls every route as a visitor, an ordinary account, look-alikes and an
  admin with each single menu, and fails if a route isn't listed there. A new menu: `PERMS`, `ADM_M` in `21-admin.js`, its row in
  `html/profil.html`, the check in its route, that test.
- An admin is known by his site account: signed in with Google and without a password (an email + password address is
  never checked, so it can't make anyone admin). `/api/auth/me` returns `admin: {super, perms}` (or null).
- Podešavanja → **Admin meni** (only for admins with at least one menu; `21-admin.js`, `71-admin.css`, `#admDlg` in `html/profil.html`):
  **Admini** (super admin only), **Korisnici**, **Chat**, **Poruke**, **Patch notes**, **Avatari**, **Sala** (link to `/admin/sala`), **Moderator** (a link
  to the page `/admin/moderator`, see Accounts and chat → Moderators; the old chat tools live at `/admin/chat?key=`).
- **Admini** is a full page (`#aaDlg`, look in `72-poruke.css`): one card per admin with the icons of his menus; a tap opens the card, a tile
  per menu (dark + tick = he has it, saved at once, requests go one after another) and Ukloni (asks once more). Dodaj admina: type a chat name or
  e-mail (`GET ?q=` → at most 8 accounts, `findUsers`), pick the account, then his menus. Only a registered account can be added (`noacc`
  otherwise); its e-mail is taken from the account. "Još nema nalog" = an older row added before that rule, he hasn't signed in yet.
  `GET/POST /admin/api/admins {id, perms[]} | {email, perms[], set} | {email, remove}`;
  `set` only changes an existing admin (`gone` if he was removed meanwhile).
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

## Admin: unread Poruke

`/api/auth/me` → `admin.pn` (menu `poruke`): messages newer than his own mark in `import_state` (`porSeen` in `src/odgovor.mjs`: `por_seen` for the
super admin, `por_seen:<email>` for the others), which `GET /admin/api/poruke` sets to
the newest id. Shown as a number on Admin meni (`#admB`) and Poruke (`#porB`) and a dot on the Podešavanja tab / desktop gear
(`meDot()` in 25-info.js joins it with the Novosti dot); 21-admin.js asks again on return to the page and every 2 min.

## Admin: Korisnici

Admin meni → **Korisnici** (menu `korisnici`; every `/admin/api/korisnici` call
answers 403 unless `canManageUsers(who)`, i.e. the super admin or `korisnici`; `src/korisnici.mjs`, tested in `test/korisnici.test.mjs`).
- Top: four tiles — Ukupno, Danas (since Belgrade midnight, `dayStart`), 7 dana, Aktivni (watching time reported in the
  last 10 min, `users.watch_at`). Joined = `users.created_at`, which linking Google to a password account renews.
- List: every account, newest first, 50 per page (the next page loads when the end of the list scrolls into view).
  Row: avatar, watching badge, name in its colour, joined date; on the right the gavel (admin), red hammer (banned),
  amber muted speaker + end time, "novo" (made in the last 7 days). Filters Svi / Utišani / Banovani / Admini / Novi
  (Utišani and Banovani show their count). Search: the page sends `sfold(query)`; the server keeps a copy of `sfold`
  (checked against `05-core.js` in the test) and matches it inside the folded name, then pages the hits.
- Only public fields leave the server (`pubUser`: id, name, color, avatar, joined, watching, until, adm, nw):
  no email, password or IP. "Admin" is worked out on the server, as `userAdmin` does.
- Tap a row → one account: clock + hours, calendar + joined date, the chat card's moderation actions — Utišaj
  (15m / 1h / 24h), Banuj (asks once more), open padlock to free (shows the end time or ∞) — and its history from
  `mod_log`. `GET ?id=`, `POST {id, a: mute|ban|free, min}` (`userAct` in admin.js): same rules as the chat
  (`RAISE_SQL`, `MUTE_MIN`, `BAN_FOREVER`; admins can't be muted or banned), logged in `mod_log` under the super admin's
  chat name. The main chat room is told (`/admin/lock` on `ChatRoom`), so the person's message box locks at once and a ban
  hides what they wrote there; committee rooms check `banned_until` on the next message.

## Admin: Poruke and replies

Admin meni → **Poruke** opens a full page (`#porDlg` in `html/profil.html`, the profile sheet's full-screen dialog; last block of
`21-admin.js`; `72-poruke.css`). One card per message (D1 `messages`, newest first, 300 at most): avatar + name of the account that
sent it, or a grey silhouette and "Bez naloga"; kind · time ("danas 13:10", "juče", "14. dec"); the text. A teal square marks the
ones that were new when the page opened. Filters Sve / Predlozi / Kontakt / Bez odgovora (with its count).
- **Odgovori** (only for a message sent from an account): a grey field in the card, Otkaži / Pošalji. The reply then shows under the
  message with the logo, "Odgovor", its time and "Pročitano" once the sender has closed it; **Izmeni odgovor** sends it again
  (it becomes unread again). No account but an e-mail left → **Odgovori e-poštom** (mailto). **Obriši** asks once more
  ("Obriši poruku" / "Otkaži"); deleting a message also takes the reply away from the sender.
- `GET /admin/api/poruke` → `{msgs:[{id, at, kind, msg, mail, from:{id,name,color,avatar}|null, reply, replyAt, readAt, nw}]}`;
  `POST {id, reply}` (errors `empty`, `anon`, `gone`) or `POST {id, remove: true}`. Rows are shaped by `adminRow` in `src/odgovor.mjs`
  (no ip hash leaves the server).
- D1 `messages` gained `uid` (the signed-in sender; `/api/contact` sets it from the session cookie), `reply`, `reply_at`, `read_at`
  (`ensureMsgCols`). Older messages and messages sent signed out have no `uid` and can't be answered in the app.

The sender's side (`26-odgovor.js`, `#odgBtn` / `#odgPop` in `html/header.html`, styles at the end of `80-tabbar.css`):
- An envelope next to Info, only while he has an unread reply (teal dot). A tap opens a bubble from skupština.app: logo, time,
  his own text in grey („…“, at most 3 lines), the reply. No reply box. Closing it (×, a tap outside, Esc) marks it read and the
  envelope goes (or stays for the next unread one).
- `GET /api/odgovor` → his unread replies, oldest first; `POST {id}` → read. Asked when the account is known (`admSet` calls
  `odgCheck`), when the page comes back on screen and every 5 min. A reply also sends a push ("Odgovor na tvoj predlog" /
  "… tvoju poruku") to every device of his with push on; it opens `/#odgovor`, which opens the bubble.
- Suggestion box in the Info pop-up, signed out: Pošalji first shows "Bez naloga ne možemo da ti odgovorimo." with
  **Pošalji bez naloga** (sends it anyway) and **Prijavi se** (opens sign-in; the text stays in the box). Nobody is stopped from sending.

## Admin: Chat

Admin meni → **Chat** (menu `chat`) opens the live chat on a full page (`#acDlg`; `acOpen` in `20-chat.js`, styles at the end of
`72-poruke.css`). It is the same chat, not a copy: `#p-chat` and `#compose` are moved into the dialog while it is open and back when it
closes, so it shows the room of the chosen broadcast, with the same moderation. The logo before the box shows whose name it writes under.
- Sent as `{t:"msg", x, as:"app"}`; `ChatRoom` accepts it only from an admin with `chat` (`userAdmin`, read fresh), otherwise `perm`: it never
  goes out under his own name instead. Same limits as any message (length, 3 s gap, words, links).
- Everyone sees the small logo (`#bdg-app`, `appSvg()` in 19-badges.js) + "Skupština App" (`APP_NAME`): no badge, crown, gavel, user card
  or report button. The row has `msgs.app` = 1 and no `uid`, and the message carries no account id, so nobody can tell who wrote it.
- Reports don't count on it; only a moderator who also has `chat` (or the super admin) can delete it, and that isn't written in Dnevnik. No message counter, no achievements.

## Avatari

Admin meni → Avatari (menu `avatari`): the avatar catalogue — state, upload, delete. All of it is in `docs/achievements.md`.
