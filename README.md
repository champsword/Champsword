# Champsword — Letter UNO (v0.2.0)

A standalone, responsive four-player Letter UNO game. No build tools or dependencies are required for the web build.

## Run locally
Open `index.html` in a modern browser.

## Deploy on Render
1. Create a **Static Site** on Render and connect this repository.
2. Set the **Publish Directory** to `.`.
3. Leave Build Command empty.
4. Deploy.

## Game
- 4 players; 7 cards each.
- 4 colours: red, blue, green, yellow.
- Letters A–I, two copies of each per colour.
- One same-colour Discard All per colour.
- 76 cards total (80 in Fun Pack).
- Match by colour or letter; Discard All clears every card of that colour from your hand.
- The human player may draw even when a playable card exists.

## Modes
| Mode | Twist |
| --- | --- |
| Classic | Standard 76-card game |
| Go Wild | 2× rewards, faster AI turns |
| Fun Pack | Extra Discard All cards |
| Contest | Win the crown, +150 trophies |

## Features
- **Per-turn countdown ring** around the active avatar (20 s for the player; auto-draws and passes on timeout).
- **Pause menu** (gear button or `Esc`): resume, restart, settings, quit to lobby.
- **Sort hand** button or `S`: FLIP-animates every card into colour/letter order.
- **Keyboard controls**: `1–9` play that card, `D` draw, `S` sort, `U` call UNO, `Esc` pause/close dialog.
- **Live move ticker** and **active-colour chip** in the HUD.
- **Victory / defeat overlay** with confetti, animated reward count-up, rematch and lobby buttons.
- **Progression saved locally** (coins, trophies, level bar, daily bonus streak, win stats).
- **Daily bonus** once per day with an escalating streak reward.
- **Stats screen** and **Settings** (sound effects, reduced motion, reset progress).
- **Synthesised sound design** for every action — no audio files needed.
- **Motion everywhere**: staggered lobby entrance, card hover shine, 3D card throws with motion smear, discard-all shockwave, deal/draw flights, UNO shout, seat halos.

## Difficulty / fairness notes
- AI players think for a randomised beat, then play the first legal card or draw one.
- A round also ends when the 3-minute round clock reaches zero; the player with the fewest cards wins.

## Mobile app
See `MOBILE-APP.md`. `npm run prepare:web` now copies `index.html`, `styles.css`, `game.js` and `assets/` into `www/` for Capacitor.
