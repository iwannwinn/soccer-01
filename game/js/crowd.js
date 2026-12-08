// Emberfield: the crowd. Two stands of dots in team colours and neutrals,
// drawn from a seeded shuffle so the crowd is the same every time the
// game loads. A goal sends excitement to the top and the stands jump;
// a slow wave travels along the rows between goals.

import { STAND_TOP, STAND_BOTTOM } from './config.js';

// A small seeded generator: the same crowd, every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#d8d8d8', '#c9c9c9', '#f5a300', '#0f766e', '#e8e8e8', '#8a9bb0', '#ff8a5c', '#7ddc4f'];

function buildStand(rect, seed) {
  const rnd = mulberry32(seed);
  const dots = [];
  const cols = 64;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dots.push({
        x: rect.x + 12 + (c + 0.5) * ((rect.w - 24) / cols) + (rnd() - 0.5) * 6,
        y: rect.y + 10 + (r + 0.5) * ((rect.h - 16) / rows) + (rnd() - 0.5) * 4,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
        size: 3 + rnd() * 1.6,
      });
    }
  }
  return dots;
}

export function createCrowd() {
  return {
    top: buildStand(STAND_TOP, 1234567),
    bottom: buildStand(STAND_BOTTOM, 7654321),
    excitement: 0,
    time: 0,
    waveX: -200,
  };
}

/** A goal lifts the crowd; it settles back on its own. */
export function exciteCrowd(crowd) {
  crowd.excitement = 1;
}

export function updateCrowd(crowd, dt) {
  crowd.time += dt;
  crowd.excitement = Math.max(0, crowd.excitement - dt * 0.25);
  crowd.waveX += dt * 130;
  if (crowd.waveX > 1400) crowd.waveX = -200;
}

/** The stands and their dots; a dot jumps when the crowd is excited or the wave passes. */
export function drawCrowd(g, crowd) {
  for (const rect of [STAND_TOP, STAND_BOTTOM]) {
    g.fillStyle = '#1d2b3a';
    g.fillRect(rect.x, rect.y, rect.w, rect.h);
    g.fillStyle = '#26394e';
    for (let i = 0; i < 5; i++) {
      g.fillRect(rect.x, rect.y + 8 + i * 14, rect.w, 2);
    }
  }
  const dots = [...crowd.top, ...crowd.bottom];
  for (const d of dots) {
    const wave = Math.max(0, 1 - Math.abs(d.x - crowd.waveX) / 90);
    const jump = crowd.excitement * 7 * Math.abs(Math.sin(crowd.time * 7 + d.phase)) + wave * 6;
    const r = d.size + crowd.excitement * 1.2 + wave * 0.8;
    g.fillStyle = d.color;
    g.beginPath();
    g.arc(d.x, d.y - jump, r, 0, Math.PI * 2);
    g.fill();
  }
  // Advertising boards between the stands and the pitch.
  g.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const boards = [
    { text: 'EMBERFIELD SUNSET LEAGUE', x: 640, y: 146 },
    { text: 'SUNSET LEAGUE • KICK OFF AT DUSK', x: 640, y: 696 },
  ];
  for (const b of boards) {
    g.fillStyle = '#f5a300';
    g.fillRect(b.x - 210, b.y - 9, 420, 18);
    g.fillStyle = '#14202c';
    g.fillText(b.text, b.x, b.y + 0.5);
  }
}
