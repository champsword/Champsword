# Champsword — Letter UNO (v0.14.0)

A standalone, installable four-player Letter UNO game. No build step, no dependencies, no third-party requests.

## Run locally
Serve the folder with any static server (service workers and modules are happier on `http://localhost` than `file://`):

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Deploy on Render
1. Create a **Static Site** on Render and connect this repository.
2. **Publish Directory:** `.`
3. **Build Command:** leave empty.
4. Deploy. `sw.js`, `manifest.json` and all folders are served as-is.

## Project layout
Everything is split by concern and loaded with plain `<link>` / `<script>` tags — no bundler.

```
index.html                  markup: splash, lobby, game table, overlays, coach marks
manifest.json        PWA metadata, icons, Quick Play shortcut
sw.js                       service worker: precache app shell, offline-first
css/fonts.css               self-hosted Fredoka + Nunito (variable woff2, latin)
css/base.css                tokens, reset, stage shell, shared primitives
css/splash.css              boot screen
css/lobby.css               top bar, profile, mode cards, footer
css/game.css                room, felt, seats, cards, hand, HUD
css/overlays.css            draw prompt, modal, pause, result, rotate gate, effects
css/v03.css                 missions, settings controls, coach marks, toast, share, colour-blind
css/v04.css                 Power Pack mode: fifth lobby card, action-card faces, skip/reverse/wild FX + colour picker
css/v06.css                 card set v3: deeper palette, glossy body + grain, raised oval, symbol corner indices
css/v07.css                 turn-direction ring: three-arrow dial, mirrored on Reverse; the dial carries the active colour
css/v08.css                 Nepali table scene: Marigold Courtyard render (assets/table-3d.jpg) over the CSS scaffold
css/v10.css                 Wild Draw Four challenge: "Challenge or Draw 4" dialog + ruling stamps
css/v11.css                 compact hand layout: flat fixed-strip row, card step-down (hover lift stays as before)
css/v12.css                 playable cards slide up out of the row on the player's turn (same size, ~11% of card height, still cropped at the bottom)
css/v13.css                 UNO!-sized hand: 154px cards flush on the bottom edge, row cut ~17% below the line, one composed hand transform
js/config.js                constants, state, save/load, round autosave, stage fit
js/audio.js                 synthesised SFX, ambient music loop, haptics
js/fx.js                    card throws, deals, draws, particle + celebration effects
js/ui.js                    screens, modals, lobby, settings, stats, pause, toast
js/game.js                  rules, turns, AI, play/draw/resolve, scoring, resume
js/missions.js              daily missions: selection, progress, claiming
js/tutorial.js              first-round spotlight coach marks
js/share.js                 canvas result card + Web Share / download / clipboard
js/main.js                  boot, button bindings, keyboard, PWA registration
fonts/                      Fredoka + Nunito variable woff2
assets/                     table-3d.jpg (3D table scene), room.jpg (legacy), OG image, PWA icons, sounds/
scripts/prepare-web.mjs     copies the web build into www/ for Capacitor
```

Scripts load in this order: config → audio → fx → ui → game → missions → tutorial → share → main. Styles load: fonts → base → splash → lobby → game → overlays → v03 → v04 → v06 → v07 → v08 → v10.

### Card design (v3)
- Letter cards (A–I) show their letter in the centre and in both corners (bottom-right rotated 180°).
- Action cards show a symbol, never a name: flame on Draw All, circle-slash on Skip, reverse arrows on Reverse, a mini four-square emblem on Colour Change, and the values "+2" / "+4" on Draw Two / Wild Draw Four. The big centre glyph uses the same symbol with a heavy ink outline.
- Colour is carried by a 3-stop gradient body with a two-band gloss and fine card-stock grain, a raised white oval, and a warm-white bevelled frame.

### Power Pack rules (104 cards)
- **Skip** (2 per colour) — the next seat in play order loses its turn.
- **Reverse** (1 per colour) — play order flips for the rest of the round. The three-arrow dial on the felt mirrors and flips round, so its arrowheads point along the new direction.
- **Draw Two +2** (2 per colour) — the next seat draws 2 cards from the deck and loses its turn. Match it by colour or by symbol (a +2 can be played on a +2).
- **Colour Change** (4 cards, colourless, four-square symbol on the face) — playable on anything at any time. The player picks the new active colour from four squares; the felt washes and the played card turns into that colour.
- **Wild Draw Four +4** (4 cards, colourless, four-square emblem with a "+4" tag) — playable on anything at any time. The player picks the new colour; then the next seat chooses **Challenge** or **Draw 4**:
  - **Draw 4** — takes 4 cards and loses the turn.
  - **Challenge** — the play is checked against the colour that was active *before* the +4. If the thrower was still holding a card of that colour, the play was illegal: **the thrower draws 4** and the challenger plays on. If the thrower had no card of that colour, the challenge fails: **the challenger draws 6** and loses the turn.
  Bots decide with a risk estimate (a thrower left holding many cards is challenged more often). A +4 that empties the thrower's hand wins outright, so no challenge follows.
- Power cards never start the discard pile. A card that empties your hand ends the round at once — its penalty does not fire.
- The AI holds colour cards back while a normal card fits, and always picks the colour it holds most of.
- Deck balance: 72 letters + 4 Discard All + 8 Skip + 4 Reverse + 8 Draw Two + 4 Colour Change + 4 Wild Draw Four = 104.

**Progression**
- Coins, trophies, level + XP bar, win stats, daily bonus with escalating streak — all saved to `localStorage`.
- Three rotating **Daily Missions** with progress bars and coin claims; badge count on the lobby button.
- Settings: sound effects + volume, ambient music + volume, colour-blind shape markers, vibration feedback, reduced motion, replay tutorial, reset progress.

**PWA & sharing**
- Installable (standalone, landscape), works offline after first load, Quick Play app shortcut (`?quick=1`).
- Share result: canvas result card (1080×1080) through the Web Share API, falling back to PNG download + copied text.
- Open Graph / Twitter preview image (`assets/og-image.png`), self-hosted fonts (no Google Fonts request).

**Polish**
- First-round coach marks pointing at a playable card, the deck and the UNO button.
- Card throws play a recorded card slap (`assets/sounds/play-card.mp3`) and card draws play a recorded slide (`assets/sounds/draw-card.mp3`) — both via WebAudio buffers that respect the SFX volume, with synthesised fallbacks. Other actions are synthesised, plus the procedural ambient pad. Draws include your Draw button, timeout auto-draws, AI draws and each card dealt by a +2 / +4 penalty.
- Motion throughout: staggered lobby entrance, card shine, 3D throws with motion smear, discard-all shockwave, deal/draw flights, UNO shout, victory confetti and reward count-up.
- Hand layout matches the UNO! Mobile reference: one straight row of equal 154 px cards locked to a fixed 634 px section — the width of a 9-card hand (154 + 8 × 60) — sitting flush on the bottom edge with about a sixth of the card cut below the line, overlapped so every card shows its corner index, last card in front shown whole. The opening 7-card hand simply centres in that section; with more cards the row squeezes inside it (12 cards = 147 px at 44 px pitch, 16 = 115 px, 22 = 87 px, floor 76 px) and never spills sideways. On your turn the playable cards slide up out of the row (~11% of card height, same size) with their gold glow so the legal plays read at a glance; lifted cards stay cropped by the bottom line like the rest of the row. Hover is the original 16 px lift + 1.055 scale, and in a squeezed hand hover lifts ~26% of the card so its corner index clears the row. Bot rows compress the same way once they pass a handful of cards.

## Mobile app
See `MOBILE-APP.md`. `npm run prepare:web` copies `index.html`, `manifest.json`, `sw.js`, `css/`, `js/`, `fonts/` and `assets/` into `www/` for Capacitor.

## Notes
- AI think time is randomised; an AI plays the first legal card or draws one.
- Icons and the OG image were rendered from vector sources; the source HTML used to generate them is not kept in the repo.
