// Deterministic screenshot staging: stageShot(shot, game) puts a game into a
// fixed, readable scene for one of the four screenshots. Same seed gives the
// same scene every time. The renderer draws these states exactly as it draws
// live play, so the screenshots are real renders of the game's own code.
import { WIDTH } from './config.js';
import { createGame, startGame } from './main.js';

function setPlayScene(game, opts) {
  startGame(game);
  game.word = opts.word;
  game.filled = opts.filled;
  game.score = opts.score;
  game.streak = opts.streak;
  game.bestStreak = Math.max(game.bestStreak, opts.streak);
  game.lives = opts.lives;
  game.timeLeft = opts.timeLeft;
  game.catcherX = opts.catcherX;
  game.letters = opts.letters.map((l) => ({ ...l }));
  game.time = opts.time || 0;
  game.screen = 'play';
}

// Stage one named scene. game is created by the caller (createGame(seed)).
export function stageShot(shot, game) {
  if (shot === 'start') {
    // Title + how-to-play panel, untouched.
    game.screen = 'title';
    game.time = 0.4; // blink phase near full brightness
    return game;
  }
  if (shot === 'play') {
    // Mid-round: the word MOON is half spelled, letters are falling in
    // several lanes, the next needed letter (O) is on its way down.
    setPlayScene(game, {
      word: 'MOON',
      filled: 2,
      score: 350,
      streak: 3,
      lives: 3,
      timeLeft: 28.4,
      catcherX: 640,
      time: 2.0,
      letters: [
        { col: 2, x: 640, y: 300, ch: 'O', star: false, vy: 190 },
        { col: 0, x: 160, y: 210, ch: 'R', star: false, vy: 175 },
        { col: 4, x: 1120, y: 260, ch: 'A', star: false, vy: 200 },
        { col: 1, x: 400, y: 420, ch: 'U', star: false, vy: 185 },
        { col: 3, x: 880, y: 260, ch: '★', star: true, vy: 165 },
        { col: 3, x: 880, y: 520, ch: 'T', star: false, vy: 195 },
      ],
    });
    return game;
  }
  if (shot === 'word') {
    // Word-complete celebration: RAINBOW spelled, bonus banner, confetti.
    startGame(game);
    game.word = 'RAINBOW';
    game.filled = 7;
    game.score = 1450;
    game.streak = 7;
    game.bestStreak = 7;
    game.lives = 3;
    game.timeLeft = 31.0;
    game.wordsCompleted = 4; // the 4th word was just spelled
    game.wordIndex = 3; // RAINBOW is a 7-letter word: word 4 of 5
    game.wordBonus = 200;
    game.celebrateT = 1.6;
    game.screen = 'word';
    game.time = 3.0;
    // A burst of confetti frozen mid-air.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      game.particles.push({
        x: WIDTH / 2 + Math.cos(a) * (60 + (i % 5) * 42),
        y: 300 + Math.sin(a) * (50 + (i % 4) * 36),
        vx: 0, vy: 0,
        life: 0.5, maxLife: 0.55,
        color: ['#ffd34d', '#7fe7ff', '#ff8fb0', '#9dff8a'][i % 4],
        size: 4 + (i % 3),
      });
    }
    return game;
  }
  if (shot === 'end') {
    // Victory screen with final stats.
    startGame(game);
    game.score = 2450;
    game.streak = 12;
    game.bestStreak = 12;
    game.wordsCompleted = 5;
    game.caughtGood = 46;
    game.caughtWrong = 4;
    game.screen = 'win';
    game.finalStats = { score: 2450, words: 5, bestStreak: 12, accuracy: 92 };
    game.time = 0.4; // blink phase near full brightness
    return game;
  }
  throw new Error(`unknown shot: ${shot}`);
}

// Convenience for tools: build a fresh staged game for a shot name.
export function stagedGame(shot, seed) {
  const game = createGame(seed === undefined ? 1 : seed);
  return stageShot(shot, game);
}
