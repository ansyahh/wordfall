// Wordfall configuration: one place for every number that tunes the game.
export const WIDTH = 1280;
export const HEIGHT = 720;

export const COLS = 5;
// Column centres, spread across the frame with a margin at each side.
export const COLUMN_X = [160, 400, 640, 880, 1120];

export const TILE = 56; // falling letter tile size in pixels
export const CATCHER_Y = 648; // vertical centre of the catcher tray
export const CATCHER_HALF = 68; // half width of the catch zone
export const CATCHER_SPEED = 560; // pixels per second on keyboard

export const LIVES_START = 3;
export const WORDS_TO_WIN = 5;
export const WORD_LENGTHS = [4, 5, 6, 7, 8]; // word length per round
export const WORD_TIME = 45; // seconds allowed per word
export const CELEBRATE_TIME = 2.2; // seconds the word-complete flash lasts

export const POINTS_LETTER = 100;
export const POINTS_STAR = 250;
export const POINTS_WORD = 200;
export const STREAK_DOUBLE = 5; // streak at which the multiplier becomes x2
export const STREAK_TRIPLE = 10; // streak at which the multiplier becomes x3

export const STAR_CHANCE = 0.07; // share of spawns that are golden stars
export const NEEDED_CHANCE = 0.55; // share of spawns that are the next needed letter

export function fallSpeed(wordIndex) {
  return 132 + wordIndex * 30;
}

export function spawnInterval(wordIndex) {
  return Math.max(0.62, 0.98 - wordIndex * 0.07);
}
