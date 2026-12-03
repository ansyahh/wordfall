# Wordfall

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ansyahh/wordfall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ansyahh/wordfall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wordfall is an original word game built for the
[make.fun "Build a Word Game People Want to Play" bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).
Letters rain down in five columns and you catch them in a basket — but only
the target word's letters, **in order**, count. Spelling under gravity: the
word falls apart letter by letter, and only the next letter counts.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server, e.g. `node serve.ts` then http://localhost:8080). No network
needed; everything is drawn and generated in code.

- **Move:** Left / Right arrow keys or A / D — or move the mouse.
- **Catch the next letter of the target word** to fill its slot: +100 points.
  Streaks multiply: x2 at a streak of 5, x3 at 10.
- **Wrong letter:** lose 1 heart and your streak resets to zero.
- **A needed letter that hits the floor** just fades away — no penalty.
- **Golden star letters** are worth +250 when caught.
- **Spell 5 words to win.** Each word has 45 seconds; time up loses 1 heart
  and moves to the next word. Words get longer (4 to 8 letters) and letters
  fall faster as you go. You have 3 hearts.

## The game

- `game/index.html` — the page; `game/src/` holds the game, one file per job:
  `config.js` (tuning), `words.js` (134 curated words), `random.js` (seeded
  RNG), `input.js` (keyboard + mouse), `audio.js` (WebAudio beeps),
  `main.js` (state machine: title, play, word-complete, win, game over),
  `render.js` (canvas drawing), `shots.js` (the four staged screenshot
  scenes).
- `screenshots/` — four real renders of the game's own code: the title and
  how-to-play screen, a round in progress, a completed word, and the victory
  screen.
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/`
  to `/output` and writes `/output/dossier.json` with the vendored library
  in `vendor/makefun-game.ts`.
