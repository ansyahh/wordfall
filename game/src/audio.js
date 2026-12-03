// Tiny WebAudio sound effects, generated in code. No audio files, no network.
// Every function is a no-op outside a browser (or before the first user
// gesture), so importing this module in Node is safe.
let ctx = null;

function audioCtx() {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch (_e) {
    return null;
  }
}

function beep(freq, dur, type, vol, when) {
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + (when || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// One named sound per game event. Keep the names in sync with main.js.
export function sfx(name) {
  if (typeof window === 'undefined') return;
  switch (name) {
    case 'catch': // bright rising blip for the right letter
      beep(660, 0.12, 'sine', 0.14, 0);
      beep(990, 0.14, 'sine', 0.12, 0.05);
      break;
    case 'star': // golden sparkle arpeggio
      beep(880, 0.1, 'triangle', 0.12, 0);
      beep(1174, 0.1, 'triangle', 0.12, 0.06);
      beep(1568, 0.16, 'triangle', 0.12, 0.12);
      break;
    case 'wrong': // dull low buzz for the wrong letter
      beep(180, 0.22, 'sawtooth', 0.08, 0);
      beep(120, 0.28, 'sawtooth', 0.08, 0.08);
      break;
    case 'word': // little fanfare when a word is spelled
      beep(523, 0.12, 'triangle', 0.13, 0);
      beep(659, 0.12, 'triangle', 0.13, 0.1);
      beep(784, 0.12, 'triangle', 0.13, 0.2);
      beep(1046, 0.24, 'triangle', 0.13, 0.3);
      break;
    case 'win': // longer winning run
      [523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, 0.22, 'triangle', 0.13, i * 0.13));
      break;
    case 'over': // slow falling notes for game over
      [392, 330, 262, 196].forEach((f, i) => beep(f, 0.3, 'sine', 0.11, i * 0.18));
      break;
    default:
      break;
  }
}
