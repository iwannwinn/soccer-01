// Emberfield: the boot and the game loop. A fixed frame step, the crowd
// and the match updated every frame, the scoreboard and screens drawn
// after. A `?shot=` query presets a scene for screenshots — a real render
// of the game's own code, with the state set up first.

import { CANVAS_W, CANVAS_H } from './config.js';
import { input } from './input.js';
import { unlockAudio, setMuted } from './sound.js';
import { createMatch, updateMatch, applyShot } from './match.js';
import { updateCrowd } from './crowd.js';
import { drawFrame } from './render.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const match = createMatch();

input.attach(canvas);

// Audio starts only after a gesture; unlock on the first of any of these.
const unlockOnce = () => unlockAudio();
window.addEventListener('pointerdown', unlockOnce, { once: true });
window.addEventListener('keydown', unlockOnce, { once: true });

// A screenshot preset: ?shot=start | play | goal | end.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(match, shot);

// A small handle for play-testing and screenshots: the match itself.
window.__emberfield = { match, version: 1 };

let last = performance.now();

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;
  setMuted(match.muted);
  updateCrowd(match.crowd, dt);
  const pressedBefore = input.beginFrame();
  updateMatch(match, input, dt);
  drawFrame(g, match, input.mouse());
  input.endFrame(pressedBefore);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
void CANVAS_W;
void CANVAS_H;
