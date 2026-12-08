// Emberfield: keyboard and mouse input, in canvas coordinates.
// The game reads held keys for movement, edge presses for actions,
// and clicks for passing and moving. One frame consumes each press.

import { KEYS } from './config.js';

const held = new Set();
const pressed = new Set();
let clickPoint = null;
let mouseX = 0;
let mouseY = 0;
let canvasEl = null;

function toCanvas(clientX, clientY) {
  const rect = canvasEl.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * canvasEl.width,
    y: ((clientY - rect.top) / rect.height) * canvasEl.height,
  };
}

export const input = {
  attach(canvas) {
    canvasEl = canvas;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) pressed.add(e.code);
      held.add(e.code);
    });
    window.addEventListener('keyup', (e) => held.delete(e.code));
    window.addEventListener('blur', () => held.clear());
    canvas.addEventListener('mousemove', (e) => {
      const p = toCanvas(e.clientX, e.clientY);
      mouseX = p.x;
      mouseY = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toCanvas(e.clientX, e.clientY);
      mouseX = p.x;
      mouseY = p.y;
      clickPoint = p;
    });
  },

  /** Movement direction from held keys, normalised. */
  axis() {
    let x = 0;
    let y = 0;
    if (KEYS.left.some((c) => held.has(c))) x -= 1;
    if (KEYS.right.some((c) => held.has(c))) x += 1;
    if (KEYS.up.some((c) => held.has(c))) y -= 1;
    if (KEYS.down.some((c) => held.has(c))) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  },

  isHeld(codes) {
    return codes.some((c) => held.has(c));
  },

  /** True once per key press; consumed when read. */
  takePressed(codes) {
    for (const c of codes) {
      if (pressed.has(c)) {
        pressed.delete(c);
        return true;
      }
    }
    return false;
  },

  /** Snapshot of presses present before this frame's update. */
  beginFrame() {
    return new Set(pressed);
  },

  /** The last click point, consumed when read. */
  takeClick() {
    const p = clickPoint;
    clickPoint = null;
    return p;
  },

  peekClick() {
    return clickPoint;
  },

  mouse() {
    return { x: mouseX, y: mouseY };
  },

  endFrame(snapshot) {
    // Only drop presses that were already there before this frame's
    // update (they went unconsumed and are stale). A press that landed
    // while the frame was updating or drawing stays for the next frame,
    // so a quick tap can never be swallowed between update and clear.
    if (snapshot) {
      for (const c of snapshot) pressed.delete(c);
    } else {
      pressed.clear();
    }
  },
};
