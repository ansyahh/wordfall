// Wordfall renderer: drawFrame(ctx, game) paints one 1280x720 frame from the
// game state alone. Pure canvas drawing, no DOM, no network, no images.
// Every screen is drawn from the same state the game logic owns, so the
// screenshots are real renders of the game.
import {
  WIDTH, HEIGHT, COLUMN_X, TILE, CATCHER_Y, CATCHER_HALF, WORD_TIME,
  LIVES_START, WORDS_TO_WIN, WORD_LENGTHS,
} from './config.js';
import { multiplier, nextNeeded, accuracy } from './main.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackground(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  g.addColorStop(0, '#0a0f2e');
  g.addColorStop(0.55, '#141c4d');
  g.addColorStop(1, '#232a63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Twinkling stars.
  for (const s of game.stars) {
    const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(game.time * 1.6 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon, lower right, clear of the lives and streak readouts.
  ctx.save();
  ctx.shadowColor = '#ffe9a8';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath();
  ctx.arc(1160, 152, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(200,190,150,0.5)';
  ctx.beginPath(); ctx.arc(1148, 142, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1172, 162, 5, 0, Math.PI * 2); ctx.fill();

  // Faint column guides so the five lanes read at a glance.
  ctx.strokeStyle = 'rgba(160,190,255,0.08)';
  ctx.lineWidth = 2;
  for (const x of COLUMN_X) {
    ctx.beginPath();
    ctx.moveTo(x, 150);
    ctx.lineTo(x, HEIGHT - 30);
    ctx.stroke();
  }
  // Floor glow.
  const fg = ctx.createLinearGradient(0, HEIGHT - 60, 0, HEIGHT);
  fg.addColorStop(0, 'rgba(90,140,255,0)');
  fg.addColorStop(1, 'rgba(90,140,255,0.22)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, HEIGHT - 60, WIDTH, 60);
}

function drawWordSlots(ctx, game, y) {
  const word = game.word;
  const box = 56;
  const gap = 10;
  const total = word.length * box + (word.length - 1) * gap;
  let x = (WIDTH - total) / 2;
  for (let i = 0; i < word.length; i++) {
    const filled = i < game.filled;
    const isNext = i === game.filled && game.screen === 'play';
    const pulse = isNext ? 0.5 + 0.5 * Math.sin(game.time * 5) : 0;
    ctx.save();
    if (isNext) {
      ctx.shadowColor = '#ffd34d';
      ctx.shadowBlur = 14 + 10 * pulse;
    }
    ctx.fillStyle = filled ? '#1f7a4d' : 'rgba(10,16,48,0.85)';
    rr(ctx, x, y, box, box, 10);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = isNext ? '#ffd34d' : 'rgba(200,220,255,0.55)';
    ctx.lineWidth = isNext ? 3 : 2;
    rr(ctx, x, y, box, box, 10);
    ctx.stroke();
    if (filled) {
      text(ctx, word[i], x + box / 2, y + box / 2 + 2, `bold 38px ${FONT}`, '#ffffff');
    } else if (isNext) {
      text(ctx, '?', x + box / 2, y + box / 2 + 2, `bold 30px ${FONT}`, 'rgba(255,211,77,0.85)');
    }
    x += box + gap;
  }
  return total;
}

function drawHud(ctx, game) {
  // Score, top left.
  text(ctx, 'SCORE', 36, 26, `bold 20px ${FONT}`, '#9fb4ff', 'left');
  text(ctx, String(game.score), 36, 58, `bold 40px ${FONT}`, '#ffffff', 'left');

  // Words progress, under the score.
  text(ctx, `WORDS  ${game.wordsCompleted} / ${WORDS_TO_WIN}`, 36, 100, `bold 22px ${FONT}`, '#cfe4ff', 'left');

  // Lives (hearts), top right.
  text(ctx, 'LIVES', WIDTH - 36 - 3 * 34, 26, `bold 20px ${FONT}`, '#9fb4ff', 'left');
  for (let i = 0; i < LIVES_START; i++) {
    drawHeart(ctx, WIDTH - 52 - i * 38, 58, 30, i < game.lives);
  }

  // Streak + multiplier, top right under the hearts.
  const mult = multiplier(game);
  const streakLabel = game.streak > 0
    ? `STREAK ${game.streak}   x${mult}`
    : 'STREAK 0';
  text(ctx, streakLabel, WIDTH - 36, 100, `bold 22px ${FONT}`, mult >= 3 ? '#ffd34d' : '#cfe4ff', 'right');

  // Target word slots, centred at the top.
  drawWordSlots(ctx, game, 14);
  text(ctx, `WORD ${game.wordIndex + 1} OF ${WORDS_TO_WIN}  —  ${WORD_LENGTHS[game.wordIndex]} LETTERS`, WIDTH / 2, 96, `bold 20px ${FONT}`, '#9fb4ff');

  // Timer bar.
  const barW = 420;
  const barX = (WIDTH - barW) / 2;
  const barY = 122;
  const frac = Math.max(0, game.timeLeft / WORD_TIME);
  ctx.fillStyle = 'rgba(10,16,48,0.85)';
  rr(ctx, barX, barY, barW, 16, 8);
  ctx.fill();
  ctx.fillStyle = frac > 0.33 ? '#4dd8ff' : '#ff5d73';
  if (frac > 0) {
    rr(ctx, barX, barY, barW * frac, 16, 8);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(200,220,255,0.5)';
  ctx.lineWidth = 1.5;
  rr(ctx, barX, barY, barW, 16, 8);
  ctx.stroke();
  text(ctx, `${Math.ceil(game.timeLeft)}s`, barX + barW + 14, barY + 8, `bold 20px ${FONT}`, '#cfe4ff', 'left');

  // Floating feedback message.
  if (game.flashMsgT > 0) {
    ctx.globalAlpha = Math.min(1, game.flashMsgT);
    text(ctx, game.flashMsg, WIDTH / 2, 178, `bold 30px ${FONT}`, '#ffe9a8');
    ctx.globalAlpha = 1;
  }
}

function drawLetter(ctx, letter) {
  const half = TILE / 2;
  ctx.save();
  ctx.translate(letter.x, letter.y);
  if (letter.star) {
    ctx.shadowColor = '#ffd34d';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#f7b500';
    rr(ctx, -half, -half, TILE, TILE, 12);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    rr(ctx, -half, -half, TILE, TILE, 12);
    ctx.stroke();
    text(ctx, '★', 0, 2, `bold 36px ${FONT}`, '#fff8dc');
  } else {
    ctx.shadowColor = '#5aa0ff';
    ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, -half, 0, half);
    g.addColorStop(0, '#2b4a9e');
    g.addColorStop(1, '#16265e');
    ctx.fillStyle = g;
    rr(ctx, -half, -half, TILE, TILE, 12);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(letter.x, letter.y);
    ctx.strokeStyle = 'rgba(190,215,255,0.9)';
    ctx.lineWidth = 2;
    rr(ctx, -half, -half, TILE, TILE, 12);
    ctx.stroke();
    text(ctx, letter.ch, 0, 2, `bold 36px ${FONT}`, '#ffffff');
  }
  ctx.restore();
}

function drawCatcher(ctx, game) {
  const x = game.catcherX;
  const y = CATCHER_Y;
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 18;
  // Tray: a wide basket with a rim.
  ctx.fillStyle = '#c97b2d';
  ctx.beginPath();
  ctx.moveTo(x - CATCHER_HALF, y - 18);
  ctx.lineTo(x + CATCHER_HALF, y - 18);
  ctx.lineTo(x + CATCHER_HALF - 18, y + 22);
  ctx.lineTo(x - CATCHER_HALF + 18, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#8a4d16';
  ctx.fillRect(x - CATCHER_HALF, y - 22, CATCHER_HALF * 2, 8);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(x - CATCHER_HALF, y - 22, CATCHER_HALF * 2, 3);
  // Weave lines on the basket.
  ctx.strokeStyle = 'rgba(255,220,150,0.5)';
  ctx.lineWidth = 2;
  for (const dx of [-40, 0, 40]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 6, y - 12);
    ctx.lineTo(x + dx - 3, y + 18);
    ctx.stroke();
  }
  // Next letter hint above the basket: what to catch next.
  if (game.screen === 'play' && game.word) {
    text(ctx, `NEXT: ${nextNeeded(game)}`, x, y - 44, `bold 24px ${FONT}`, '#ffe9a8');
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, game) {
  // Dim the sky behind the panel.
  ctx.fillStyle = 'rgba(6,10,30,0.55)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  text(ctx, 'WORDFALL', WIDTH / 2, 108, `bold 104px ${FONT}`, '#ffffff');
  text(ctx, 'Catch the letters. Spell the word.', WIDTH / 2, 178, `bold 32px ${FONT}`, '#9fd8ff');

  // How-to-play panel.
  const px = 240, py = 218, pw = 800, ph = 348;
  ctx.fillStyle = 'rgba(10,16,48,0.88)';
  rr(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, px, py, pw, ph, 18);
  ctx.stroke();

  text(ctx, 'HOW TO PLAY', WIDTH / 2, py + 34, `bold 30px ${FONT}`, '#ffd34d');
  const lines = [
    'Letters rain down in 5 columns. Catch them in the basket.',
    'Catch the target word letters IN ORDER to fill its slots.',
    'Right letter: +100 points. Streak grows: x2 at 5, x3 at 10.',
    'Wrong letter: lose 1 heart and your streak resets to zero.',
    'A needed letter that hits the floor just fades away. No penalty.',
    'Golden star letters are worth +250 points when caught.',
    'Spell 5 words in 45 seconds each. 3 hearts. Words get longer.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, WIDTH / 2, py + 76 + i * 29, `24px ${FONT}`, '#e8f0ff');
  });
  text(ctx, 'THE TWIST: spelling under gravity — the word falls apart', WIDTH / 2, py + 76 + 7 * 29, `bold 24px ${FONT}`, '#7fe7ff');
  text(ctx, 'letter by letter, and only the next letter counts.', WIDTH / 2, py + 76 + 7 * 29 + 28, `bold 24px ${FONT}`, '#7fe7ff');

  text(ctx, 'Move:  LEFT / RIGHT arrows  or  A / D  —  or move the mouse', WIDTH / 2, 606, `bold 26px ${FONT}`, '#ffffff');
  const blink = 0.78 + 0.22 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER TO PLAY', WIDTH / 2, 656, `bold 32px ${FONT}`, '#ffd34d');
  ctx.globalAlpha = 1;
}

function drawWordComplete(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,30,0.45)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const pop = 1 + 0.08 * Math.sin(game.time * 10);
  ctx.save();
  ctx.translate(WIDTH / 2, 300);
  ctx.scale(pop, pop);
  text(ctx, 'WORD COMPLETE!', 0, 0, `bold 72px ${FONT}`, '#ffd34d');
  ctx.restore();
  text(ctx, game.word, WIDTH / 2, 380, `bold 56px ${FONT}`, '#ffffff');
  text(ctx, `+${game.wordBonus} WORD BONUS`, WIDTH / 2, 448, `bold 32px ${FONT}`, '#7fe7ff');
  text(ctx, `SCORE  ${game.score}`, WIDTH / 2, 500, `bold 28px ${FONT}`, '#e8f0ff');
}

function drawEnd(ctx, game, won) {
  ctx.fillStyle = 'rgba(6,10,30,0.62)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const st = game.finalStats || { score: game.score, words: game.wordsCompleted, bestStreak: game.bestStreak, accuracy: accuracy(game) };
  text(ctx, won ? 'YOU WIN!' : 'GAME OVER', WIDTH / 2, 150, `bold 96px ${FONT}`, won ? '#ffd34d' : '#ff5d73');
  text(ctx, won ? 'You spelled all 5 words!' : 'Out of hearts — or out of time.', WIDTH / 2, 222, `bold 30px ${FONT}`, '#cfe4ff');

  const px = 390, py = 268, pw = 500, ph = 252;
  ctx.fillStyle = 'rgba(10,16,48,0.9)';
  rr(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, px, py, pw, ph, 18);
  ctx.stroke();
  const rows = [
    ['FINAL SCORE', String(st.score)],
    ['WORDS SPELLED', `${st.words} / ${WORDS_TO_WIN}`],
    ['BEST STREAK', String(st.bestStreak)],
    ['ACCURACY', `${st.accuracy}%`],
  ];
  rows.forEach(([label, value], i) => {
    const y = py + 42 + i * 50;
    text(ctx, label, px + 36, y, `bold 24px ${FONT}`, '#9fb4ff', 'left');
    text(ctx, value, px + pw - 36, y, `bold 28px ${FONT}`, '#ffffff', 'right');
  });

  const blink = 0.78 + 0.22 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER TO PLAY AGAIN', WIDTH / 2, 600, `bold 32px ${FONT}`, '#ffd34d');
  ctx.globalAlpha = 1;
}

export function drawFrame(ctx, game) {
  ctx.save();
  // Screen shake on a wrong catch.
  if (game.shakeT > 0) {
    const m = 9 * (game.shakeT / 0.3);
    ctx.translate(Math.sin(game.time * 91) * m, Math.cos(game.time * 83) * m);
  }
  drawBackground(ctx, game);

  if (game.screen === 'title') {
    drawTitle(ctx, game);
  } else if (game.screen === 'win' || game.screen === 'over') {
    // End screens stand alone: no HUD or falling letters behind them.
    drawEnd(ctx, game, game.screen === 'win');
  } else {
    drawHud(ctx, game);
    for (const letter of game.letters) drawLetter(ctx, letter);
    drawParticles(ctx, game);
    drawCatcher(ctx, game);
    if (game.screen === 'word') drawWordComplete(ctx, game);
  }

  // Red flash on a wrong catch.
  if (game.flashT > 0) {
    ctx.fillStyle = `rgba(255,60,80,${0.22 * (game.flashT / 0.35)})`;
    ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);
  }
  ctx.restore();
}
