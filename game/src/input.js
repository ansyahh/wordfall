// Keyboard and mouse input for Wordfall. The browser loop owns the DOM;
// this module only translates DOM events into the plain input state that
// stepGame reads, so the game logic itself never touches the DOM.
import { WIDTH } from './config.js';

// Fresh input state: arrow keys held, and the mouse x position (canvas
// pixels) when the pointer is over the canvas, otherwise null.
export function createInputState() {
  return { left: false, right: false, mouseX: null };
}

// Attach listeners to the canvas. onConfirm is called when the player presses
// Enter (start on the title screen, play again on an end screen).
export function bindInput(canvas, game, onConfirm) {
  const input = game.input;
  const scaleX = () => canvas.getBoundingClientRect().width / WIDTH;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      input.left = true;
      input.mouseX = null; // keys take over from the mouse
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      input.right = true;
      input.mouseX = null;
      e.preventDefault();
    } else if (e.key === 'Enter') {
      onConfirm(game);
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) / scaleX();
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouseX = null;
  });
  canvas.addEventListener('click', () => {
    if (game.screen === 'title' || game.screen === 'win' || game.screen === 'over') {
      onConfirm(game);
    }
  });
}
