# Achievements (dostignuća), avatars (catalogue, locked, Admin meni → Avatari), draw sounds

Part of the map in `CLAUDE.md`. Accounts, sign-in and the chat are in `docs/accounts-chat.md`.

## At a glance

- Doing something for the first time earns an **achievement** (once per account). Each one = one **otključavanje**: the account may
  open one locked avatar, picked at random by the server. Unspent = earned − opened with one (no counter of its own).
- Which pictures exist and whether each is free / locked / off is the **avatar catalogue**; the super admin (or an admin with that menu) manages it (and uploads
  new pictures) in Podešavanja → Admin meni → Avatari, no deploy needed.
- Code map (add a feature by touching only these):

| What | Where |
|---|---|
| SQL + keys of achievements, `pickLocked` (tests: `test/achievements.test.mjs`) | `src/achievements.mjs` |
| Catalogue rules: states, picker list, `mayWear`, PNG check, ids (tests: `test/avatars.test.mjs`) | `src/avatars.mjs` |
| Catalogue at run time (built-ins + D1 `av_cat`, 30 s cache per isolate, grandfathering, `avPng`) | `src/avcat.js` |
| `/api/auth/me` (`ach`, `avs`), `/avatar`, `/unlock`, `/relock`; delete account clears `ach`/`unl` | `src/auth.js` |
| Awarding on a chat message (`ChatRoom.award`, `{t:"ach",k}`), `/a/<id>.png`, `/s/<name>.mp3` | `src/worker.js` |
| Admin meni → Avatari API (`/admin/api/avatari`, `/admin/api/avatar?id=`) | `src/admin.js` |
| Pop-up, key button, draw, sounds, relock button (block "achievements" + picker, in the chat's block) | `src/page/js/20-chat.js` |
| Admin meni → Avatari screen (`#avUp`, `#avAdm`) | `src/page/js/21-admin.js`, `html/profil.html` (`data-v="avatari"`), `css/71-admin.css` |
| Pop-up, dots, key button, draw animation CSS | `src/page/css/73-ach.css` |
| Built-in pictures / sounds (+ originals) | `assets/avatars/{64,locked,uskoro}`, `assets/sounds` (+ `src/*.wav`) |

## Achievements

- D1 tables `ach(uid,k,at)` (earned) and `unl(uid,av,at,free)` (locked avatars opened; `free=1` = kept from before it was locked,
  costs nothing), made by `ensureIndexes` (auth.js), `avcat.js` or `ChatRoom.award`, whichever runs first. `/api/auth/me` returns
  `ach: {ach, unl, tok}`. Deleting the account deletes both tables' rows for it.
- Now:
  - `prva_poruka` "Prva poruka" (was "Prva reč"; the key stays), the first accepted chat message (`ChatRoom`, asked once per socket,
    `a.a1`); accounts that wrote before it shipped get it with their next message. The room sends `{t:"ach",k}` to that socket only.
  - `regularan_posetilac` "Regularan posetilac": `REG_N` = 5 chat messages that count, one counts only `REG_GAP_MS` = 45 min after
    the last one that counted (a burst = 1). D1 `ach_prog(uid,k,n,at)`, `REG_STEP_SQL` (one statement); `ChatRoom.regStep`, the
    socket keeps `a.rn` (when the next one can count) so D1 is asked at most once per 45 min per connection; `a.rg` = done.
  - `arhivicar` "Arhivista": 1 h (`ARH_S`) of an Arhiva recording really playing, in total. The page counts 10 s steps
    while the Arhiva player plays on screen (state 1, tab visible, a tap/key/scroll in the last 30 min; 20-chat.js after the
    watching time) and sends them every minute and on leaving to `POST /api/auth/arhiva` (`ARH_SQL`: never more than the time since
    the last report + 30 s, max 900 s a report). At 3600 the answer carries `ach` and the page shows the pop-up (`achGot`).
  - `big_fan` "Big Fan": the first time a favourite MP is picked (`POST /api/auth/fav` with an MP, not the ×); the answer carries
    `ach` and the page shows the pop-up (`pfFav` → `achGot`). Accounts that had a favourite before it shipped get it on their next
    `/api/auth/me` (`achAvs`, no pop-up, just the unspent dot). Clearing and picking again earns nothing new.
  - `glasnik` "Glasnik": the first time Podeli or Kopiraj link is tapped in the share card `#shDlg` (opening it, Sačuvaj or a
    failed copy earn nothing); `shAch` in 20-chat.js → `POST /api/auth/podeli`, the answer carries `ach` → pop-up. The share
    buttons carry pixel icons (share / save / copy); a copied link turns the copy icon into a check for 1.6 s, no text notice.
- New achievement: add the key to `ACH_KEYS`, a title to `ACHN` (20-chat.js), award it where it happens (`AWARD_SQL`, then tell
  the page the way `award()` does).
- Page: `#achT` (moved to `body`) slides in from the right under the header: teal tile with a pixel cup, "Dostignuće" in the pixel
  font, the title, "+1 avatar" with a key (only while locked avatars are left), a bar running out (5.6 s, stops on hover); a tap opens
  Izmeni → avatar picker. While one is unspent: a teal dot on Izmeni and on the big avatar, and in `#avDlg` a full-width teal
  key button "Otključaj" with the number (`#avTok`) sits above Sačuvaj; with no unspent one it stays, muted and disabled (hidden only
  when no locked avatar is left). A tap on a locked tile does the same. The picker is only the grid + that button + Sačuvaj.

## The draw (picker → Otključaj)

- Which one: `pickLocked` first picks a rarity by `RAR_W` (common 60 / rare 30 / epic 10, only among rarities with a picture left
  for this account, so the shares are renormalised), then one picture of it, all equal. A new upload is in its pool at once.
- Locked tiles get a light running round their edge; one tile lights up per beat of the glow sound (`HOP_MS`), the last beat is the
  one `POST /api/auth/unlock` picked (server: random among the locked ones this account lacks; `none` = all open, the achievement
  waits for new ones; a double tap can't spend one twice, `UNLOCK_SQL` is one statement). At `REVEAL_MS` = 5000 the shackle lifts,
  a flash, the picture comes out with "novo" and pixel sparks. The draw always takes 5 s. The pick is never the user's.
- Sounds (`assets/sounds/*.mp3` from the `.wav` originals in `assets/sounds/src`, 128k mono; build.mjs → `src/generated/sounds.js`,
  served at `/s/<name>.mp3`): `glow` plays from the start, `pop` at 5 s. Web Audio (`sndCtx`, woken by the tap; iPhone plays nothing
  before a tap); hops are timed on the same clock, late by the device's output latency. Loaded when the picker opens with an
  unspent one; no sound in time = the same draw, silent; closing the picker stops them. New sound: wav in `src`,
  `ffmpeg -i src/x.wav -c:a libmp3lame -b:a 128k -ac 1 x.mp3`; a new rhythm goes in `HOP_MS`.
- Super admin only (testing): "Zaključaj ponovo" under the grid (`#avRelock`, two taps) → `POST /api/auth/relock`: his avatars
  opened with achievements go back under the padlock and the achievements are unspent again (kept-from-before ones stay).

## Avatars

- Catalogue (`src/avatars.mjs` rules, `src/avcat.js` run time): the built-in pictures (`assets/avatars/64` = free,
  `assets/avatars/locked` = opened with achievements; 64 px PNG, file name = id; the 1254 px originals sit in `assets/avatars`) and the
  ones uploaded in Admin meni (D1 `av_cat`: id, state, label, png). State per picture: free / locked / off (not offered; whoever has
  it on keeps it); a picture-less `av_cat` row only changes a built-in one. Now free: `cupic`, `poslanik_brkovi`, `poslanik_mahanje`;
  locked: `konj`, `novi`, `novinarka`, `poslanik_munja`. Give a built-in one to everyone: move its file to `64` (or set Slobodan).
- Locking never takes a picture from whoever has it on: `GRANDFATHER_SQL` gives them an `unl` row with `free=1`, on the first
  catalogue load of an isolate and when the admin locks one.
- The page gets its list from `/api/auth/me` (`avs`: `{id, st: free|mine|locked, label}`; a locked one not opened comes as an id
  only → padlock tile `.avt.lk`), so new pictures need no deploy (other isolates see a change within 30 s). Saved in `users.avatar`
  (`POST /api/auth/avatar`, `mayWear`: free yes, locked only if opened, off only if already worn).
- `/a/<id>.png` serves the catalogue (a locked one only once some account opened it; 404 `no-store` before) and `/a/uskoro-<n>.png`.
  `assets/avatars/uskoro` = "coming soon" tiles + the empty avatar (`prazno`, `scripts/avatar-placeholders.py`), `/*@soon*/[]` in
  20-chat.js. Add a built-in: drop its 64 px PNG into `64` or `locked` (the label goes in `AV_LABELS`, avatars.mjs).
- Rarity (`AV_RARITIES`: common / rare / epic, `av_cat.rar`, default common): only for non-free pictures. The picker gets it for
  locked ones (`{id, st:"locked", rar}`) and tints the padlock tile `.r-rare` green (`--p1`), `.r-epic` purple (`--p4`) with a soft
  inner glow; common stays grey (73-ach.css). Admin meni: a Common / Rare / Epic switch under each non-free picture and on upload.
- Admin meni → Avatari (menu `avatari`, `/admin/api/avatari`, thumbnails from `/admin/api/avatar?id=` whatever the state): each picture
  with how many have it on and how many opened it, Slobodan / Zaključan / Skriven, upload (any image, cut to the middle square and
  drawn at 64×64 in the browser, name, Slobodan / Zaključan), delete an upload (double tap; whoever had it gets the empty avatar;
  built-ins can only be hidden).
