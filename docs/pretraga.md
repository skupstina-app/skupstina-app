# Pretraga (search of everything said), followed words and their notifications

Part of the map in `CLAUDE.md`.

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
- **Guests of public hearings**: people who spoke and institutions that came (`gs` lines in `GET /api/odbori/arhiva`, `hearingWords`) are found in both kinds:
  Odbori shows the matching line under the row (`arGsLine`), Skupština a "Javna slušanja" block above the speeches (`arHearHits`).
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
