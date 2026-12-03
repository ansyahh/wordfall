// Wordfall: catch falling letters, in order, to spell the target word.
// State machine + update logic. Pure game logic: no DOM here except the
// optional boot() helper at the bottom, which wires the loop for the browser.
import {
  WIDTH, HEIGHT, COLS, COLUMN_X, TILE, CATCHER_Y, CATCHER_HALF,
  CATCHER_SPEED, LIVES_START, WORDS_TO_WIN, WORD_LENGTHS, WORD_TIME,
  CELEBRATE_TIME, POINTS_LETTER, POINTS_STAR, POINTS_WORD,
  STREAK_DOUBLE, STREAK_TRIPLE, STAR_CHANCE, NEEDED_CHANCE,
  fallSpeed, spawnInterval,
} from './config.js';
import { WORDS_BY_LENGTH } from './words.js';
import { makeRng, next, nextInt, pick, range } from './random.js';
import { sfx } from './audio.js';
import { drawFrame } from './render.js';
import { createInputState, bindInput } from './input.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function createGame(seed) {
  const rng = makeRng(seed === undefined ? 1 : seed);
  // Fixed night-sky stars, drawn from the seeded rng so every run with the
  // same seed renders the same sky.
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: next(rng) * WIDTH,
      y: next(rng) * 430,
      r: 0.6 + next(rng) * 1.7,
      tw: next(rng) * Math.PI * 2,
    });
  }
  return {
    seed: seed === undefined ? 1 : seed,
    rng,
    screen: 'title', // title | play | word | win | over
    time: 0,
    score: 0,
    lives: LIVES_START,
    streak: 0,
    bestStreak: 0,
    wordIndex: 0,
    word: '',
    filled: 0,
    letters: [], // falling tiles: { col, x, y, ch, star, vy }
    catcherX: WIDTH / 2,
    timeLeft: WORD_TIME,
    spawnT: 0,
    shakeT: 0,
    flashT: 0,
    celebrateT: 0,
    wordBonus: 0,
    wordsCompleted: 0,
    caughtGood: 0,
    caughtWrong: 0,
    caughtStars: 0,
    particles: [], // { x, y, vx, vy, life, maxLife, color, size }
    stars,
    flashMsg: '',
    flashMsgT: 0,
    input: createInputState(),
    finalStats: null,
  };
}

export function nextNeeded(game) {
  return game.word.charAt(game.filled);
}

export function multiplier(game) {
  if (game.streak >= STREAK_TRIPLE) return 3;
  if (game.streak >= STREAK_DOUBLE) return 2;
  return 1;
}

export function accuracy(game) {
  const total = game.caughtGood + game.caughtWrong;
  if (total === 0) return 100;
  return Math.round((100 * game.caughtGood) / total);
}

function burst(game, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = range(game.rng, 0, Math.PI * 2);
    const v = range(game.rng, 40, speed);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 60,
      life: 0.55,
      maxLife: 0.55,
      color,
      size: range(game.rng, 3, 7),
    });
  }
}

function showMsg(game, msg) {
  game.flashMsg = msg;
  game.flashMsgT = 1.4;
}

export function beginWord(game) {
  const len = WORD_LENGTHS[game.wordIndex];
  game.word = pick(game.rng, WORDS_BY_LENGTH[len]);
  game.filled = 0;
  game.timeLeft = WORD_TIME;
  game.letters = [];
  game.spawnT = 0.5;
}

export function startGame(game) {
  game.score = 0;
  game.lives = LIVES_START;
  game.streak = 0;
  game.bestStreak = 0;
  game.wordIndex = 0;
  game.wordsCompleted = 0;
  game.caughtGood = 0;
  game.caughtWrong = 0;
  game.caughtStars = 0;
  game.particles = [];
  game.finalStats = null;
  game.catcherX = WIDTH / 2;
  game.screen = 'play';
  beginWord(game);
}

function finishStats(game) {
  return {
    score: game.score,
    words: game.wordsCompleted,
    bestStreak: game.bestStreak,
    accuracy: accuracy(game),
  };
}

function gameOver(game) {
  game.screen = 'over';
  game.finalStats = finishStats(game);
  sfx('over');
}

function winGame(game) {
  game.screen = 'win';
  game.finalStats = finishStats(game);
  sfx('win');
}

function completeWord(game) {
  game.wordsCompleted += 1;
  game.wordBonus = POINTS_WORD;
  game.score += POINTS_WORD;
  game.letters = [];
  burst(game, WIDTH / 2, 300, '#ffd34d', 46, 320);
  burst(game, WIDTH / 2, 300, '#7fe7ff', 30, 260);
  if (game.wordIndex >= WORDS_TO_WIN - 1) {
    winGame(game);
  } else {
    game.screen = 'word';
    game.celebrateT = CELEBRATE_TIME;
    sfx('word');
  }
}

function advanceWord(game) {
  game.wordIndex += 1;
  game.screen = 'play';
  beginWord(game);
}

function loseLife(game, reason) {
  game.lives -= 1;
  game.streak = 0;
  game.shakeT = 0.3;
  game.flashT = 0.35;
  showMsg(game, reason);
  sfx('wrong');
  if (game.lives <= 0) gameOver(game);
}

function spawnLetter(game) {
  const col = nextInt(game.rng, COLS);
  const x = COLUMN_X[col];
  const vy = fallSpeed(game.wordIndex) * range(game.rng, 0.9, 1.15);
  if (next(game.rng) < STAR_CHANCE) {
    game.letters.push({ col, x, y: -TILE, ch: '★', star: true, vy });
    return;
  }
  const needed = nextNeeded(game);
  const neededFalling = game.letters.some((l) => !l.star && l.ch === needed);
  if (!neededFalling && next(game.rng) < NEEDED_CHANCE) {
    game.letters.push({ col, x, y: -TILE, ch: needed, star: false, vy });
    return;
  }
  // Decoy: any letter except the needed one, so a catch is unambiguous.
  let ch = ALPHABET.charAt(nextInt(game.rng, 26));
  while (ch === needed) ch = ALPHABET.charAt(nextInt(game.rng, 26));
  game.letters.push({ col, x, y: -TILE, ch, star: false, vy });
}

function catchLetter(game, letter) {
  if (letter.star) {
    game.score += POINTS_STAR;
    game.caughtStars += 1;
    game.caughtGood += 1;
    burst(game, letter.x, letter.y, '#ffd34d', 18, 240);
    showMsg(game, '+250 STAR!');
    sfx('star');
    return;
  }
  if (letter.ch === nextNeeded(game)) {
    game.filled += 1;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    const mult = multiplier(game);
    game.score += POINTS_LETTER * mult;
    game.caughtGood += 1;
    burst(game, letter.x, letter.y, '#7fe7ff', 14, 220);
    showMsg(game, mult > 1 ? `+${POINTS_LETTER * mult}  x${mult} COMBO!` : `+${POINTS_LETTER}`);
    sfx('catch');
    if (game.filled >= game.word.length) completeWord(game);
  } else {
    game.caughtWrong += 1;
    loseLife(game, `WRONG LETTER "${letter.ch}"  -1 HEART`);
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

// One fixed update step. dt is seconds. Reads game.input; the browser loop
// and the tests both drive the game through this function only.
export function stepGame(game, dt) {
  game.time += dt;
  if (game.shakeT > 0) game.shakeT -= dt;
  if (game.flashT > 0) game.flashT -= dt;
  if (game.flashMsgT > 0) game.flashMsgT -= dt;
  updateParticles(game, dt);

  if (game.screen === 'play') {
    // Catcher movement: mouse steers directly, arrows nudge.
    const input = game.input;
    if (input.mouseX !== null && input.mouseX !== undefined) {
      const dx = input.mouseX - game.catcherX;
      game.catcherX += Math.max(-CATCHER_SPEED * dt * 1.6, Math.min(CATCHER_SPEED * dt * 1.6, dx));
    } else {
      if (input.left) game.catcherX -= CATCHER_SPEED * dt;
      if (input.right) game.catcherX += CATCHER_SPEED * dt;
    }
    game.catcherX = Math.max(70, Math.min(WIDTH - 70, game.catcherX));

    // Spawning.
    game.spawnT -= dt;
    if (game.spawnT <= 0) {
      spawnLetter(game);
      game.spawnT = spawnInterval(game.wordIndex) * range(game.rng, 0.85, 1.15);
    }

    // Falling, catching, floor.
    const kept = [];
    for (const letter of game.letters) {
      letter.y += letter.vy * dt;
      const inCatchRow = letter.y + TILE / 2 >= CATCHER_Y - 14 && letter.y - TILE / 2 <= CATCHER_Y + 30;
      if (inCatchRow && Math.abs(letter.x - game.catcherX) <= CATCHER_HALF) {
        catchLetter(game, letter);
        if (game.screen !== 'play') break; // word done or game over
        continue;
      }
      if (letter.y - TILE / 2 > HEIGHT) continue; // hit the floor: just fades away
      kept.push(letter);
    }
    if (game.screen === 'play') game.letters = kept;

    // Word timer.
    if (game.screen === 'play') {
      game.timeLeft -= dt;
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        if (game.wordIndex >= WORDS_TO_WIN - 1) {
          loseLife(game, 'TIME UP!');
          if (game.screen === 'play') gameOver(game);
        } else {
          loseLife(game, 'TIME UP!  NEXT WORD');
          if (game.screen === 'play') {
            game.wordIndex += 1;
            beginWord(game);
          }
        }
      }
    }
  } else if (game.screen === 'word') {
    game.celebrateT -= dt;
    if (game.celebrateT <= 0) advanceWord(game);
  }
}

// Enter / click on a menu screen.
export function confirm(game) {
  if (game.screen === 'title' || game.screen === 'win' || game.screen === 'over') {
    startGame(game);
  }
}

// Browser wiring: create the game, bind input, run the frame loop.
export function boot(canvas) {
  const game = createGame(1);
  bindInput(canvas, game, confirm);
  const ctx = canvas.getContext('2d');
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.05, last === 0 ? 0.016 : (ts - last) / 1000);
    last = ts;
    stepGame(game, dt);
    drawFrame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}
