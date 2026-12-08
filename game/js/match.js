// Emberfield: the match. Owns the clock, the score, the phases (title,
// playing, goal, half-time, full-time, restart) and every action the
// player and the AI take with the ball: pass, shoot, switch, kick-off.

import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, MATCH, PHYS, KEYS, TEAMS } from './config.js';
import { createBall, resetBall, kickTo, updateBall } from './ball.js';
import {
  createPlayers, resetPositions, updatePlayers, nearestToBall,
  bestPassTarget, ownGoalX, targetGoalX,
} from './players.js';
import { createCrowd, exciteCrowd } from './crowd.js';
import { playKick, playWhistle, playCheer, playHorn } from './sound.js';

// Clickable regions, shared with the renderer so what you see is what you tap.
export const PASS_BTN = { x: 100, y: 12, w: 92, h: 40 };
export const SHOOT_BTN = { x: 200, y: 12, w: 92, h: 40 };
export const PAUSE_BTN = { x: 990, y: 12, w: 80, h: 40 };
export const TITLE_BTN = { x: 490, y: 500, w: 300, h: 64 };
export const AGAIN_BTN = { x: 490, y: 566, w: 300, h: 64 };

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createMatch() {
  const match = {
    phase: 'title',
    half: 1,
    clock: MATCH.halfSeconds,
    score: { home: 0, away: 0 },
    players: createPlayers(),
    ball: createBall(),
    crowd: createCrowd(),
    controlled: null,
    kickoffTeam: 'home',
    phaseTime: 0,
    gkHold: 0,
    paused: false,
    muted: false,
    banner: null,
    events: [],
    result: null,
  };
  match.controlled = match.players.find((p) => p.team === 'home' && p.role === 'FW');
  return match;
}

function setBanner(match, text, sub) {
  match.banner = { text, sub: sub || '' };
}

function clearBanner(match) {
  match.banner = null;
}

/** Put both teams on their spots and give the kicking team the ball at the centre. */
function setupKickoff(match, team) {
  resetPositions(match.players, match.half);
  resetBall(match.ball);
  const taker = match.players.find((p) => p.team === team && p.role === 'FW');
  const other = match.players.find((p) => p.team !== team && p.role === 'FW');
  taker.x = PITCH_CX - (team === 'home' ? 14 : -14);
  taker.y = PITCH_CY;
  taker.faceX = team === 'home' ? 1 : -1;
  taker.faceY = 0;
  other.x = PITCH_CX + (team === 'home' ? 40 : -40);
  other.y = PITCH_CY + 46;
  match.ball.owner = taker;
  match.ball.lastTouch = team;
  match.ball.protected = 1.5; // a moment's grace before anyone can steal it
  match.kickoffTeam = team;
  match.gkHold = 0;
  if (team === 'home') match.controlled = taker;
  else match.controlled = nearestToBall(match.players, 'home', match.ball);
}

export function startMatch(match) {
  match.phase = 'playing';
  match.half = 1;
  match.clock = MATCH.halfSeconds;
  match.score = { home: 0, away: 0 };
  match.result = null;
  match.phaseTime = 0;
  clearBanner(match);
  setupKickoff(match, 'home');
  playWhistle(false);
}

function endHalf(match) {
  if (match.half === 1) {
    match.phase = 'halftime';
    match.phaseTime = 0;
    setBanner(match, 'HALF TIME', `${TEAMS.home.short} ${match.score.home} — ${match.score.away} ${TEAMS.away.short}`);
    playWhistle(false);
  } else {
    match.phase = 'fulltime';
    match.phaseTime = 0;
    const { home, away } = match.score;
    match.result =
      home > away ? 'Emberfield Rovers win the sunset derby!'
      : away > home ? 'Harbor Athletic take the derby.'
      : 'A draw under the lights — honours even.';
    setBanner(match, 'FULL TIME', match.result);
    playWhistle(true);
  }
}

function goalScored(match, team) {
  match.score[team] += 1;
  match.concededTeam = team === 'home' ? 'away' : 'home';
  match.phase = 'goal';
  match.phaseTime = 0;
  const scorer = team === 'home' ? 'EMBERFIELD' : 'HARBOR';
  setBanner(match, 'GOAL!', `${scorer} score — ${match.score.home} : ${match.score.away}`);
  exciteCrowd(match.crowd);
  playCheer();
  playHorn();
}

function restartWith(match, team, x, y) {
  match.phase = 'restart';
  match.phaseTime = 0;
  const taker = nearestToBall(match.players, team, { x, y });
  match.ball.x = x;
  match.ball.y = y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  match.ball.passTo = null;
  match.ball.lastTouch = team;
  match.ball.protected = 1.0; // a moment's grace before anyone can steal it
  if (team === 'home') match.controlled = taker;
}

function checkBallOut(match) {
  const b = match.ball;
  if (b.owner) return;
  // Goal lines.
  if (b.x < PITCH.x) {
    if (Math.abs(b.y - PITCH_CY) < GOAL_HALF) {
      goalScored(match, 'away');
    } else {
      const defending = ownGoalX('home', match.half) === PITCH.x ? 'home' : 'away';
      restartWith(match, defending, PITCH.x + 130, PITCH_CY);
    }
    return;
  }
  if (b.x > PITCH.x + PITCH.w) {
    if (Math.abs(b.y - PITCH_CY) < GOAL_HALF) {
      goalScored(match, 'home');
    } else {
      const defending = ownGoalX('home', match.half) === PITCH.x + PITCH.w ? 'home' : 'away';
      restartWith(match, defending, PITCH.x + PITCH.w - 130, PITCH_CY);
    }
    return;
  }
  // Touchlines: a kick-in for the team that did not touch it last.
  if (b.y < PITCH.y) {
    restartWith(match, b.lastTouch === 'home' ? 'away' : 'home', Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, b.x)), PITCH.y + 16);
  } else if (b.y > PITCH.y + PITCH.h) {
    restartWith(match, b.lastTouch === 'home' ? 'away' : 'home', Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, b.x)), PITCH.y + PITCH.h - 16);
  }
}

/** The controlled player passes: toward the click, or toward where they face. */
export function doPass(match, towardX, towardY) {
  const b = match.ball;
  const me = match.controlled;
  if (!me || b.owner !== me) return;
  const target = bestPassTarget(match.players, me, towardX, towardY);
  if (!target) return;
  const lead = 0.3;
  const tx = target.x + (target.x - me.x) * lead * 0.2;
  const ty = target.y + (target.y - me.y) * lead * 0.2;
  kickTo(b, tx, ty, PHYS.passSpeed, 0);
  b.passTo = target;
  b.lastTouch = 'home';
  playKick();
}

/** The controlled player shoots at the far corner from the goalkeeper. */
export function doShoot(match) {
  const b = match.ball;
  const me = match.controlled;
  if (!me || b.owner !== me) return;
  const goalX = targetGoalX('home', match.half);
  const gk = match.players.find((p) => p.team === 'away' && p.isGK);
  const farSide = gk && gk.y > PITCH_CY ? -1 : 1;
  const goalY = PITCH_CY + farSide * 62;
  kickTo(b, goalX, goalY, PHYS.shotSpeed, PHYS.shotLoft);
  b.lastTouch = 'home';
  playKick();
}

/** Hand control to the home outfield player nearest the ball. */
export function switchControl(match) {
  const next = nearestToBall(match.players, 'home', match.ball);
  if (next) match.controlled = next;
}

function processEvents(match) {
  for (const e of match.events) {
    if (e.type === 'aiShoot') {
      const b = match.ball;
      if (b.owner !== e.by) continue;
      const goalX = targetGoalX(e.by.team, match.half);
      const gk = match.players.find((p) => p.team !== e.by.team && p.isGK);
      const farSide = gk && gk.y > PITCH_CY ? -1 : 1;
      kickTo(b, goalX, PITCH_CY + farSide * 62, PHYS.shotSpeed, PHYS.shotLoft);
      b.lastTouch = e.by.team;
      playKick();
    } else if (e.type === 'aiPass') {
      const b = match.ball;
      if (b.owner !== e.by) continue;
      kickTo(b, e.to.x, e.to.y, PHYS.passSpeed, 0);
      b.passTo = e.to;
      b.lastTouch = e.by.team;
      playKick();
    } else if (e.type === 'steal') {
      playKick();
    }
  }
  match.events.length = 0;
}

/** The goalkeeper holds the ball briefly, then plays it out to a defender. */
function updateGoalkeeperHold(match, dt) {
  const b = match.ball;
  if (b.owner && b.owner.isGK) {
    match.gkHold += dt;
    if (match.gkHold > 0.9) {
      match.gkHold = 0;
      const mate = bestPassTarget(match.players, b.owner, b.owner.x, PITCH_CY);
      if (mate) {
        // Capture the team first: the kick frees the ball (owner null).
        const team = b.owner.team;
        kickTo(b, mate.x, mate.y, PHYS.passSpeed, 0);
        b.passTo = mate;
        b.lastTouch = team;
        playKick();
      }
    }
  } else {
    match.gkHold = 0;
  }
}

function autoSwitch(match) {
  const b = match.ball;
  if (b.owner && b.owner.team === 'home' && b.owner !== match.controlled && !b.owner.isGK) {
    match.controlled = b.owner;
    return;
  }
  if (!b.owner || b.owner.team !== 'home') {
    const near = nearestToBall(match.players, 'home', b);
    if (near && near !== match.controlled) match.controlled = near;
  }
}

/** One frame of the match. `input` is the shared input module. */
export function updateMatch(match, input, dt) {
  match.phaseTime += dt;

  // Clicks are answered first, in every phase.
  const click = input.takeClick();
  if (click) {
    if (match.phase === 'title' && inside(TITLE_BTN, click.x, click.y)) {
      startMatch(match);
      return;
    }
    if (match.phase === 'fulltime' && inside(AGAIN_BTN, click.x, click.y)) {
      startMatch(match);
      return;
    }
    if (match.phase === 'playing') {
      if (inside(PASS_BTN, click.x, click.y)) {
        const me = match.controlled;
        if (me) doPass(match, me.x + me.faceX * 200, me.y + me.faceY * 200);
        return;
      }
      if (inside(SHOOT_BTN, click.x, click.y)) {
        doShoot(match);
        return;
      }
      if (inside(PAUSE_BTN, click.x, click.y)) {
        match.paused = !match.paused;
        return;
      }
      // A click on the pitch: pass toward it with the ball, or run to it without.
      if (match.ball.owner === match.controlled) {
        doPass(match, click.x, click.y);
      } else if (match.controlled) {
        match.controlled.moveTarget = {
          x: Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.w - 8, click.x)),
          y: Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.h - 8, click.y)),
        };
      }
      return;
    }
  }

  if (input.takePressed(KEYS.pause)) match.paused = !match.paused;
  if (input.takePressed(KEYS.mute)) {
    match.muted = !match.muted;
  }
  if (match.paused) return;
  if (match.phase === 'title' || match.phase === 'fulltime') {
    if (input.takePressed(['Enter', 'Space'])) startMatch(match);
    return;
  }

  if (match.phase === 'goal') {
    if (match.phaseTime >= MATCH.goalCelebrateSeconds) {
      clearBanner(match);
      if (match.clock <= 0) endHalf(match);
      else {
        setupKickoff(match, match.concededTeam || 'away');
        match.phase = 'playing';
        match.phaseTime = 0;
      }
    }
    return;
  }

  if (match.phase === 'halftime') {
    if (match.phaseTime >= MATCH.halftimeSeconds) {
      clearBanner(match);
      match.half = 2;
      match.clock = MATCH.halfSeconds;
      match.phase = 'playing';
      match.phaseTime = 0;
      setupKickoff(match, 'away');
    }
    return;
  }

  if (match.phase === 'restart') {
    if (match.phaseTime >= MATCH.restartSeconds) {
      match.phase = 'playing';
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase !== 'playing') return;

  // The clock runs only while the ball is in play.
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    const ballStillMoving = !match.ball.owner && Math.hypot(match.ball.vx, match.ball.vy) >= 30;
    if (!ballStillMoving) {
      endHalf(match);
      return;
    }
    // A travelling ball finishes before the whistle; play on this frame.
  }

  const axis = input.axis();
  const move = {
    x: axis.x,
    y: axis.y,
    sprint: input.isHeld(KEYS.sprint),
  };
  if (input.takePressed(KEYS.pass)) {
    const me = match.controlled;
    if (me) doPass(match, me.x + me.faceX * 200, me.y + me.faceY * 200);
  }
  if (input.takePressed(KEYS.shoot)) doShoot(match);
  if (input.takePressed(KEYS.switchPlayer)) switchControl(match);

  updatePlayers(match.players, match.ball, match.controlled, move, dt, match.half, match.events);
  updateBall(match.ball, match.players, dt);
  processEvents(match);
  updateGoalkeeperHold(match, dt);
  autoSwitch(match);
  checkBallOut(match);
}

/**
 * Set the game up for a screenshot: `start` is the kick-off, `play` a shot
 * in flight, `goal` the celebration, `end` the full-time board. The scene
 * is a real render of the game's own code, with the state preset.
 */
export function applyShot(match, shot) {
  if (shot === 'start') {
    match.phase = 'playing';
    match.half = 1;
    match.clock = MATCH.halfSeconds;
    match.score = { home: 0, away: 0 };
    clearBanner(match);
    setupKickoff(match, 'home');
  } else if (shot === 'play') {
    match.phase = 'playing';
    match.half = 1;
    match.clock = 62;
    match.score = { home: 0, away: 0 };
    clearBanner(match);
    setupKickoff(match, 'home');
    // An attack in progress: the home forward carries the ball toward the box.
    const fw = match.players.find((p) => p.team === 'home' && p.role === 'FW');
    const mf = match.players.find((p) => p.team === 'home' && p.role === 'MF');
    fw.x = PITCH.x + PITCH.w * 0.78;
    fw.y = PITCH_CY - 40;
    mf.x = PITCH.x + PITCH.w * 0.62;
    mf.y = PITCH_CY + 90;
    match.ball.owner = fw;
    match.ball.x = fw.x + 16;
    match.ball.y = fw.y;
    match.controlled = fw;
  } else if (shot === 'goal') {
    match.phase = 'goal';
    match.phaseTime = 0.6;
    match.half = 1;
    match.clock = 58;
    match.score = { home: 1, away: 0 };
    setBanner(match, 'GOAL!', 'EMBERFIELD score — 1 : 0');
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.w + 8;
    match.ball.y = PITCH_CY - 20;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
    exciteCrowd(match.crowd);
  } else if (shot === 'end') {
    match.phase = 'fulltime';
    match.phaseTime = 0;
    match.half = 2;
    match.clock = 0;
    match.score = { home: 2, away: 1 };
    match.result = 'Emberfield Rovers win the sunset derby!';
    setBanner(match, 'FULL TIME', match.result);
  }
}
