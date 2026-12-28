# Uputstvo (the guided tour) and the badge tile

Part of the map in `CLAUDE.md`.

## Uputstvo

- One modal `<dialog id="tura">` (`html/profil.html`, moved to `body`): a dark layer (`#turV`, no blur: people lost track of where they were) with stepped holes over what the
  bubble (`#turB`) talks about. For each screen first its icon in the menu, then what is on it. Order: Uživo, Arhiva, Sala, Rang, Podešavanja.
- Starts by itself once, right after a **new account** is made (`saveProfile` → `turNew()`), never for visitors without an account or
  for somebody signing in to an old one. Any time: Podešavanja → Uputstvo (`#ptur`). The step is kept in localStorage `tura`
  until it ends, so a reload goes on from there. Nothing is saved on the server.
- Leaves at any step: Preskoči, Esc, the phone's back button; then back to the screen it started from. A tap on the shown thing = Dalje, a tap on the
  dark part does nothing. Arrow keys work. The chat rules (`#rgate`) and the "add to home screen" card wait until it is over (`body.tur`).
- The "više" menu has one step per tab (O sednici, Govornici, Poslovnik); a new tab there gets its own step. The viewer's own tab comes back after the tour.
- **New feature = one line in `TUR`** (`js/82-tura.js`; the fields are explained there). A step whose target is not on screen is left out after 1.5 s.
  Keep it short: one or two sentences, and the bubble names the thing, it does not list everything inside.
- **Between steps, one thing at a time** (`turLeg`): the bubble fades and the dark lifts → the frame travels over the visible page (260-460 ms, by
  distance) → the dark and the bubble come back, one ring goes out from the target. To another screen the frame goes to its menu icon first and the
  screen changes when it is there. A tap on the way finishes the way. Reduced motion: no travel.
- Geometry (`turPlace`: the bubble's place, `turStep`: the cut-out) is `src/tura.mjs`, tests `test/tura.test.mjs`. The approach (one overlay with an even-odd
  cut-out) is the one of driver.js (MIT); it is not used itself because it shows one element at a time and the page has no dependencies.
- This is the one exception to "no explanations" in `CLAUDE.md`.

## Badge tile (Izmeni)

`lvlTile()` in 20-chat.js: my badge, the time watched, how much is left, ten squares, and the next badge as a flat shadow (`.bdg.shd`: shape only,
the colours stay a surprise). Before the first hour only the shadow, on the last level only the badge.
