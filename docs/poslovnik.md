# Poslovnik (Rules of procedure): text, book tab, live hot article, breaches in Arhiva

Part of the map in `CLAUDE.md`.

## Poslovnik

- Text: `scripts/poslovnik.py` reads the official page (parlament.gov.rs, "Ceo Poslovnik (prečišćeni tekst)", URL in the script) →
  `assets/poslovnik.json` ({n, g glava, o odeljak, s: [[stav, alineje…]…]}), served at `/poslovnik.json`. Run it again when the Rules change.
- Page: `js/80-poslovnik.js`, `css/97-poslovnik.css`. Book tab: type the article, optionally the stav ("107 1" / "107.1");
  stavovi are numbered rows, the asked one lit, chips jump between stavovi; empty box = all articles by glava.
- Live: the viewer's open article (typed or picked, held 2 s; a preview never counts) goes to `ChatRoom` (`{t:"psl",n}`, kept on the
  socket). `pslHot` is strict: ≥`PSL_MIN` viewers opened the same article within `PSL_WIN`, they are ≥`PSL_SHARE` of everyone
  connected and ≥`PSL_FOCUS` of all who opened any article. Then everyone on Uživo during a broadcast gets a small pop-up under
  the speaker bar (once per article per 10 min, gone after 40 s), and the book tab shows that article as a preview.
- Arhiva: `pslRefs()` in arhiva.js finds "povreda Poslovnika … član N (stav M)" in the transcript (only breach speeches, first
  line naming an article, not Ustav/Kodeks/zakon) → `doc.psl` [at, speech end, član, stav]. While it plays, a book chip with the
  number shows next to the speaker; tap → the article in a bubble, the stav lit. On desktop the article card opens in the left column under the filter chips (in flow, the speech list shrinks below it); the switch at the end of the chip row (`#arPsw`, localStorage `ar-psl-auto`, default on, hidden on days without `doc.psl`) makes it open by itself while the breach speech plays and close when it ends; the X closes it for that speech (`arPslDis`), the chip opens it by hand and then it stays until the X. Phones: chip + bubble only.
