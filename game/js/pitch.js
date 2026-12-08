// Emberfield: the pitch itself — mowing stripes, white markings and the
// two goals with their nets. Everything the eye reads as "a football
// ground" lives here; the players, ball and crowd are drawn elsewhere.

import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, GOAL_DEPTH } from './config.js';

const LINE = '#f4f6ee';

function line(g, x1, y1, x2, y2) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function drawGoal(g, left) {
  const gx = left ? PITCH.x : PITCH.x + PITCH.w;
  const nx = left ? gx - GOAL_DEPTH : gx;
  const top = PITCH_CY - GOAL_HALF;
  const bottom = PITCH_CY + GOAL_HALF;
  // Net: a pale mesh box behind the goal line.
  g.fillStyle = 'rgba(255, 255, 255, 0.10)';
  g.fillRect(Math.min(gx, nx), top, GOAL_DEPTH, GOAL_HALF * 2);
  g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  g.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = left ? gx - (GOAL_DEPTH * i) / 4 : gx + (GOAL_DEPTH * i) / 4;
    line(g, x, top, x, bottom);
  }
  for (let i = 1; i < 5; i++) {
    const y = top + (GOAL_HALF * 2 * i) / 5;
    line(g, Math.min(gx, nx), y, Math.max(gx, nx), y);
  }
  // Posts and crossbar.
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  line(g, gx, top, gx, bottom);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(gx, top, 4, 0, Math.PI * 2);
  g.arc(gx, bottom, 4, 0, Math.PI * 2);
  g.fill();
}

export function drawPitch(g) {
  // Mowing stripes.
  const bands = 12;
  const bw = PITCH.w / bands;
  for (let i = 0; i < bands; i++) {
    g.fillStyle = i % 2 === 0 ? '#2f8f3e' : '#2a7f37';
    g.fillRect(PITCH.x + i * bw, PITCH.y, bw + 1, PITCH.h);
  }
  // A soft vignette so the pitch sits in the night.
  const shade = g.createRadialGradient(PITCH_CX, PITCH_CY, 200, PITCH_CX, PITCH_CY, 700);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  g.fillStyle = shade;
  g.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  // White markings.
  g.strokeStyle = LINE;
  g.lineWidth = 3;
  g.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  line(g, PITCH_CX, PITCH.y, PITCH_CX, PITCH.y + PITCH.h);
  g.beginPath();
  g.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = LINE;
  g.beginPath();
  g.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  g.fill();

  // Penalty boxes, goal areas and spots, both ends.
  for (const left of [true, false]) {
    const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
    const s = left ? 1 : -1;
    g.strokeRect(Math.min(x0, x0 + s * 150), PITCH_CY - 130, 150, 260);
    g.strokeRect(Math.min(x0, x0 + s * 62), PITCH_CY - 78, 62, 156);
    g.beginPath();
    g.arc(x0 + s * 104, PITCH_CY, 4, 0, Math.PI * 2);
    g.fill();
    // Penalty arc.
    g.beginPath();
    g.arc(x0 + s * 104, PITCH_CY, 62, left ? -0.9 : Math.PI - 0.9, left ? 0.9 : Math.PI + 0.9);
    g.stroke();
    // Corner arcs: a quarter circle inside the pitch, from the corner.
    for (const top of [true, false]) {
      const cy = top ? PITCH.y : PITCH.y + PITCH.h;
      const start = left ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
      const end = start + Math.PI / 2;
      g.beginPath();
      g.arc(x0, cy, 16, start, end);
      g.stroke();
    }
  }

  drawGoal(g, true);
  drawGoal(g, false);
}
