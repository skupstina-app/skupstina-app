# MPs who leave and join

Part of the map in `CLAUDE.md`. Everything below runs by itself (cron, no AI).

## Three states, one place: `mps.active` + `mps.vacant`

Never keep a second list of MPs anywhere; read this one. Rows are never deleted.

| State | D1 | On the page |
|---|---|---|
| sitting | `active=1` | normal |
| vacant place: he left, nobody new is published | `active=0`, `vacant`=since when | he stays where he was, crossed out, "dao ostavku", an empty outline in the group's colour, "Novi poslanik još nije objavljen" |
| former | `active=0`, `vacant` NULL | only in the archive and in Promene |

| What changes it | When |
|---|---|
| `importList` (worker.js), the list on parlament.gov.rs: newcomer → `active=1`, profile, photo; no longer there → vacant | about every 3.5 h |
| `mandatiSync` (`src/mandati.mjs`), resignations in the Administrative committee's calls and reports (`odb_event`, `odb_sess`, body 161) → `mp_out(mp, at, src)`, vacant | once in 2 days (`import_state` `mandati_at`; delete that row to run it at the next cron) |
| `fillSeats` (`src/mandati.mjs`): a newcomer on the same electoral list takes the oldest vacant place and its saved seat → the one who left is former | with every batch of the profile import |

Why two sources: the Assembly's own list lags. On 28.12.2026 it still had all six who had resigned since the end of November. By law a mandate ends the
day the resignation is handed in (Zakon o izboru narodnih poslanika, čl. 132. st. 5; the reports quote it). `importList` skips whoever is
in `mp_out`, so the stale list can't bring him back; a mandate confirmed later than `mp_out.at` (`mps.mandate_date`) counts again.

Newcomers come only from the Assembly's list (id, profile, photo). Never add one from the news: the next candidate can refuse the mandate.
"Došla na mesto: X" is written only when it is certain (`replacements`); when several come at once to several places of one list, nobody is named.

If a sitting speaks of a mandate's end but the name can't be read (another reason, such as joining the Government, or a misspelt name),
a message comes to Admin meni → Poruke, once per sitting. Then check it and do it by hand:

    INSERT INTO mp_out(mp,at,src) SELECT id,'2027-01-15','rucno' FROM mps WHERE name_lat='Ime Prezime';
    DELETE FROM import_state WHERE k='mandati_at';

`src` 'odbor' = he resigned ("dao ostavku"); 'rucno' = any other reason ("više nije poslanik"). A mistake: delete the `mp_out` and the `mp_changes` row; the next
list import puts him back.

## Where MPs show

On the page a vacant one is in `mps` with `m.vac` (and `m.res` = resigned). **Every name goes through `nmV(m, text)`, the reason is `outTxt(m)`** (05-core.js), photos through
`phOf` (`.pv`). `groups[g][2]` = sitting, `groups[g][3]` = vacant. Count sitting MPs with `!m.vac`.

- `/*MPS*/` → `REAL` = sitting + vacant: Sala, Poslanici, Sastav, group page ("Upražnjena mesta"), profile, committee tables and lists, favourite MP (picker: sitting only).
- `/*FORMER*/` → `FORMER`: only `arMp()` in `65-arhiva.js` (old days keep names, photos and stats).
- `/api/mps`: sitting only. The other repo (`skupstina-reader`) matches speakers against it.
- `/api/seats`, `/admin/sala`, `/api/odbori`: sitting + vacant (`SHOWN` in mandati.mjs), so every map gives the same seats.
- Sastav → Promene: `mp_changes(at, mp_id, kind out|in|back|role)`, `/api/promene`.
- Archive, opomene, stenografske beleške, committee reports: all MPs, on purpose. Speaker and vice-speakers: `importLeadership`, every 6 h.
