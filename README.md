# Champsword — Letter UNO (v0.4.3)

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
assets/                     room backdrop, OG image, PWA icons
scripts/prepare-web.mjs     copies the web build into www/ for Capacitor
```

Scripts load in this order: config → audio → fx → ui → game → missions → tutorial → share → main. Styles load: fonts → base → splash → lobby → game → overlays → v03 → v04.

### Power Pack rules
- **Skip** (2 per colour) — the next seat in play order loses its turn.
- **Reverse** (1 per colour) — play order flips for the rest of the round (the arrows on the felt spin the other way).
- **Colour Change** (4 colourless cards, marked with a four-square emblem instead of a name) — playable on anything at any time. The player then picks the new active colour from four squares (the AI picks the colour it holds most of). The played card on the pile turns into the chosen colour (no longer black) and the felt washes to that colour exactly like a colour card changing the pile.
- Skip and Reverse are coloured cards: match them by colour or card type. Colour Change needs no match at all.
- Official UNO-style Wild cards are planned as a later addition; the four colour-change cards are not named "Wild".

## Game
- 4 players, 7 cards each. Four colours, letters A–I (two of each per colour), one Discard All per colour. 76 cards (80 in Fun Pack).
- Match the top card by colour or letter. Discard All clears every card of that colour from your hand.
- Power Pack mode (92 cards) adds Skip, Reverse and Colour Change cards — see below.
- You may draw at any time, even when a playable card exists.

| Mode | Twist |
| --- | --- |
| Classic | Standard 76-card game |
| Go Wild | 2× rewards, faster AI turns |
| Fun Pack | Extra Discard All cards |
| Contest | Win the crown, +150 trophies |
| Power Pack | 92 cards — adds Skip, Reverse and Colour Change cards; +300 coins, +50 trophies on a win |

## Features
**Play**
- Per-turn 20 s countdown ring around the active avatar; timeout auto-draws and passes.
- 3-minute round clock; when it hits zero the fewest-card player wins.
- Pause menu (gear / `Esc`): resume, restart, settings, quit — truly freezes clock, AI and ring.
- **Auto-arranged hand**: cards are always grouped by colour (red → blue → green → yellow), letters A–I then action cards, so a drawn card slots straight into its colour group like UNO. Keyboard controls (`1–9` play, `D` draw, `U` UNO, `Esc` pause), live move ticker, active-colour chip, win-streak chip.
- Auto-saved round: close the tab mid-game and the lobby offers **CONTINUE · MODE**.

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
- Synthesised sound for every action + procedural ambient pad — no audio files.
- Motion throughout: staggered lobby entrance, card shine, 3D throws with motion smear, discard-all shockwave, deal/draw flights, UNO shout, victory confetti and reward count-up.

## Mobile app
See `MOBILE-APP.md`. `npm run prepare:web` copies `index.html`, `manifest.json`, `sw.js`, `css/`, `js/`, `fonts/` and `assets/` into `www/` for Capacitor.

## Notes
- AI think time is randomised; an AI plays the first legal card or draws one.
- Icons and the OG image were rendered from vector sources; the source HTML used to generate them is not kept in the repo.
