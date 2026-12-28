# MPs who leave and join

Part of the map in `CLAUDE.md`. Everything below runs by itself (cron, no AI).

## One switch: `mps.active`

Who is an MP is decided only by D1 `mps.active`. Never keep a second list of MPs anywhere; read this one. Rows are never deleted.

| What sets it | When |
|---|---|
| `importList` (worker.js): the list on parlament.gov.rs. New → row, profile, photo; no longer there → `active=0` | about every 3.5 h |
| `mandatiSync` (`src/mandati.mjs`): resignations in the Administrative committee's calls and reports (`odb_event`, `odb_sess`, body 161) → `mp_out(mp, at, src)`, `active=0` | every 10 min |

Why both: the Assembly's own list lags. On 28.12.2026 it still had all six who had resigned since 27 November. By law a mandate ends the
day the resignation is handed in (Zakon o izboru narodnih poslanika, čl. 132. st. 5; the reports quote it). `importList` skips whoever is
in `mp_out`, so the stale list can't bring him back; a mandate confirmed later than `mp_out.at` (`mps.mandate_date`) counts again.

Newcomers come only from the Assembly's list (that is where the id, profile and photo are). Until it has them the hall has fewer than 250.
Never add one from the news: the next candidate can refuse the mandate.

If a sitting speaks of a mandate's end but the name can't be read (another reason, such as joining the Government, or a misspelt name),
a message comes to Admin meni → Poruke, once per sitting.

## By hand

    INSERT INTO mp_out(mp,at,src) SELECT id,'2027-01-15','rucno' FROM mps WHERE name_lat='Ime Prezime';

The next 10-minute run does the rest. A mistake: delete the `mp_out` row and the `mp_changes` row; the next list import puts him back (his saved seat must be set again).

## Where MPs show (all follow `active`)

- Page: `/*MPS*/` → `REAL` (Sala, Poslanici, Sastav, group sizes, favourite MP picker), `/*FORMER*/` → `FORMER` (only `arMp()` in `65-arhiva.js`: old
  days keep names, photos and stats). `/api/mps`.
- Seats: `/__seats`, admin editor `/admin/sala`. Leaving frees the saved seat (`seat=NULL`).
- Committees: `/api/odbori` joins on `active=1`. Sastav → Promene: `mp_changes(at, mp_id, kind out|in|back|role)`, `/api/promene`.
- Speaker recognition: the other repo (`skupstina-reader`) reads `/api/mps`.
- Archive, opomene, stenografske beleške, committee reports: all MPs, also former ones, on purpose.
- Speaker and vice-speakers: `importLeadership`, every 6 h.
