// Emberfield: drawing. One frame is the night sky, the stands and their
// crowd, the pitch, the players and the ball, then the scoreboard, the
// buttons and whatever banner or screen the match is showing.

import { CANVAS_W, CANVAS_H, PITCH, PITCH_CX, PITCH_CY, TEAMS } from './config.js';
import { drawPitch } from './pitch.js';
import { drawCrowd } from './crowd.js';
import { drawBall } from './ball.js';
import { drawPlayer } from './players.js';
import { PASS_BTN, SHOOT_BTN, PAUSE_BTN, TITLE_BTN, AGAIN_BTN } from './match.js';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawButton(g, rect, label, hover) {
  g.fillStyle = hover ? '#ffd23f' : '#f5a300';
  roundRect(g, rect.x, rect.y, rect.w, rect.h, 8);
  g.fill();
  g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#14202c';
  g.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
}

function drawScoreboard(g, match) {
  const x = 380;
  const y = 8;
  const w = 520;
  const h = 48;
  g.fillStyle = 'rgba(8, 16, 26, 0.88)';
  roundRect(g, x, y, w, h, 10);
  g.fill();
  g.strokeStyle = '#f5a300';
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Line one: the teams and the score.
  g.font = 'bold 21px "Trebuchet MS", Verdana, sans-serif';
  g.fillStyle = TEAMS.home.shirt;
  g.fillText(TEAMS.home.short, x + 105, y + 16);
  g.fillStyle = '#ffffff';
  g.fillText(`${match.score.home} — ${match.score.away}`, x + w / 2, y + 16);
  g.fillStyle = TEAMS.away.shirt;
  g.fillText(TEAMS.away.short, x + w - 105, y + 16);
  // Line two: the clock and the half.
  g.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  g.fillStyle = '#ffd23f';
  const half = match.half === 1 ? '1ST HALF' : '2ND HALF';
  g.fillText(`${formatClock(match.clock)}  •  ${half}`, x + w / 2, y + 38);
}

function drawBanner(g, match) {
  const b = match.banner;
  if (!b) return;
  const pulse = match.phase === 'goal' ? 1 + 0.12 * Math.sin(match.phaseTime * 10) : 1;
  g.save();
  g.translate(PITCH_CX, PITCH_CY);
  g.scale(pulse, pulse);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
  g.shadowColor = 'rgba(0, 0, 0, 0.7)';
  g.shadowBlur = 18;
  g.fillStyle = '#ffd23f';
  g.fillText(b.text, 0, -10);
  g.shadowBlur = 0;
  g.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  g.fillStyle = '#ffffff';
  g.fillText(b.sub, 0, 52);
  g.restore();
}

function drawTitle(g, match, mouse) {
  g.fillStyle = 'rgba(5, 10, 18, 0.72)';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f5a300';
  g.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('EMBERFIELD', PITCH_CX, 210);
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('Sunset League Soccer', PITCH_CX, 268);
  g.font = '20px "Trebuchet MS", Verdana, sans-serif';
  g.fillStyle = '#c9d4de';
  g.fillText('Emberfield Rovers  vs  Harbor Athletic  •  five-a-side, three minutes', PITCH_CX, 318);
  g.fillText('Move  WASD or arrows      Pass  Space or click', PITCH_CX, 360);
  g.fillText('Shoot  X or the SHOOT button      Sprint  Shift      Switch  Q', PITCH_CX, 392);
  g.fillText('A click on the pitch passes toward it — or runs your player there.', PITCH_CX, 424);
  const hover =
    mouse.x >= TITLE_BTN.x && mouse.x <= TITLE_BTN.x + TITLE_BTN.w &&
    mouse.y >= TITLE_BTN.y && mouse.y <= TITLE_BTN.y + TITLE_BTN.h;
  drawButton(g, TITLE_BTN, 'KICK OFF', hover);
}

function drawFullTime(g, match, mouse) {
  g.fillStyle = 'rgba(5, 10, 18, 0.78)';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd23f';
  g.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('FULL TIME', PITCH_CX, 250);
  g.fillStyle = '#ffffff';
  g.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  g.fillText(`${TEAMS.home.short}  ${match.score.home} — ${match.score.away}  ${TEAMS.away.short}`, PITCH_CX, 330);
  g.font = '24px "Trebuchet MS", Verdana, sans-serif';
  g.fillStyle = '#c9d4de';
  g.fillText(match.result || '', PITCH_CX, 392);
  g.fillText('The sunset derby is decided — see you at the next kick-off.', PITCH_CX, 430);
  const hover =
    mouse.x >= AGAIN_BTN.x && mouse.x <= AGAIN_BTN.x + AGAIN_BTN.w &&
    mouse.y >= AGAIN_BTN.y && mouse.y <= AGAIN_BTN.y + AGAIN_BTN.h;
  drawButton(g, AGAIN_BTN, 'PLAY AGAIN', hover);
}

function drawPaused(g) {
  g.fillStyle = 'rgba(5, 10, 18, 0.55)';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  g.fillStyle = '#ffffff';
  g.font = 'bold 54px "Trebuchet MS", Verdana, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('PAUSED', PITCH_CX, PITCH_CY);
  g.font = '20px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('Press P or the PAUSE button to carry on', PITCH_CX, PITCH_CY + 48);
}

/** One frame: the world, then the interface on top of it. */
export function drawFrame(g, match, mouse) {
  // Night sky around the ground.
  const sky = g.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#0e1c2c');
  sky.addColorStop(1, '#0b1520');
  g.fillStyle = sky;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawCrowd(g, match.crowd);
  drawPitch(g);

  // Players, lowest on the pitch first so they overlap naturally.
  const ordered = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(g, p, p === match.controlled);
  drawBall(g, match.ball);

  drawScoreboard(g, match);
  const overPass =
    mouse.x >= PASS_BTN.x && mouse.x <= PASS_BTN.x + PASS_BTN.w &&
    mouse.y >= PASS_BTN.y && mouse.y <= PASS_BTN.y + PASS_BTN.h;
  const overShoot =
    mouse.x >= SHOOT_BTN.x && mouse.x <= SHOOT_BTN.x + SHOOT_BTN.w &&
    mouse.y >= SHOOT_BTN.y && mouse.y <= SHOOT_BTN.y + SHOOT_BTN.h;
  const overPause =
    mouse.x >= PAUSE_BTN.x && mouse.x <= PAUSE_BTN.x + PAUSE_BTN.w &&
    mouse.y >= PAUSE_BTN.y && mouse.y <= PAUSE_BTN.y + PAUSE_BTN.h;
  drawButton(g, PASS_BTN, 'PASS', overPass);
  drawButton(g, SHOOT_BTN, 'SHOOT', overShoot);
  drawButton(g, PAUSE_BTN, 'PAUSE', overPause);
  // Mute state, top right.
  g.fillStyle = match.muted ? '#ff5d5d' : '#c9d4de';
  g.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText(match.muted ? 'MUTED (M)' : 'SOUND ON (M)', 1250, 32);

  // The full-time screen carries its own heading; the banner would double it.
  if (match.phase !== 'fulltime') drawBanner(g, match);
  if (match.phase === 'title') drawTitle(g, match, mouse);
  if (match.phase === 'fulltime') drawFullTime(g, match, mouse);
  if (match.paused && match.phase !== 'title' && match.phase !== 'fulltime') drawPaused(g);
}
