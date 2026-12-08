// Emberfield: the players. Two teams of five — a goalkeeper, two defenders,
// a midfielder and a forward — with a formation that flips when the teams
// swap ends at half-time. The home team is yours: one player under your
// control, the rest playing to support you. The away team is all AI.

import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, PHYS, STAMINA, TEAMS } from './config.js';

// Formation anchors: u runs from a team's own goal (0) to the goal it
// attacks (1); v runs across the pitch (0 top, 1 bottom).
const FORMATION = [
  { role: 'GK', number: 1, u: 0.05, v: 0.5 },
  { role: 'DF', number: 2, u: 0.30, v: 0.26 },
  { role: 'DF', number: 3, u: 0.30, v: 0.74 },
  { role: 'MF', number: 4, u: 0.55, v: 0.5 },
  { role: 'FW', number: 5, u: 0.76, v: 0.5 },
];

const GK_SHIRT = { home: '#ff5d8f', away: '#ffd23f' };

function anchorFor(team, dir, slot) {
  const ownGoalX = dir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  return {
    x: ownGoalX + dir * slot.u * PITCH.w,
    y: PITCH.y + slot.v * PITCH.h,
  };
}

export function createPlayers() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    FORMATION.forEach((slot, i) => {
      const anchor = anchorFor(teamKey, teamKey === 'home' ? 1 : -1, slot);
      players.push({
        id: `${teamKey}-${i}`,
        team: teamKey,
        role: slot.role,
        number: slot.number,
        x: anchor.x,
        y: anchor.y,
        faceX: teamKey === 'home' ? 1 : -1,
        faceY: 0,
        stamina: STAMINA.max,
        active: true,
        pressTime: 0,
        isGK: slot.role === 'GK',
        anchor,
        moveX: 0,
        moveY: 0,
      });
    });
  }
  return players;
}

/** Which way a team attacks: +1 toward the right goal, -1 toward the left. */
export function attackDir(team, half) {
  if (team === 'home') return half === 1 ? 1 : -1;
  return half === 1 ? -1 : 1;
}

/** The x of a team's own goal line. */
export function ownGoalX(team, half) {
  return attackDir(team, half) > 0 ? PITCH.x : PITCH.x + PITCH.w;
}

/** The x of the goal a team attacks. */
export function targetGoalX(team, half) {
  return attackDir(team, half) > 0 ? PITCH.x + PITCH.w : PITCH.x;
}

/** The centre of the goal a team attacks. */
export function targetGoal(team, half) {
  return { x: targetGoalX(team, half), y: PITCH_CY };
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.w - 8, p.x));
  p.y = Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.h - 8, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.faceX = dx / d;
  p.faceY = dy / d;
}

/** The teammate best placed to receive a pass from `from`, toward a point. */
export function bestPassTarget(players, from, towardX, towardY) {
  const mates = players.filter((p) => p.team === from.team && p !== from && p.active);
  if (mates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - from.x;
    const dy = m.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const tx = towardX - from.x;
    const ty = towardY - from.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const align = (dx * tx + dy * ty) / (dist * tLen); // 1 = straight at the point
    const score = align * 2 - dist / 600;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/**
 * One frame of player movement. `controlled` is the home player under the
 * keyboard; `ai` decides what every other player does. The ball's owner
 * is read from `ball`, and `events` collects what happened (pass, shot,
 * steal) for the match to answer with sound and banners.
 */
export function updatePlayers(players, ball, controlled, move, dt, half, events) {
  const owner = ball.owner;
  const ownerTeam = owner ? owner.team : null;
  for (const p of players) {
    if (!p.active) continue;
    const dir = attackDir(p.team, half);
    if (p === controlled) {
      updateControlled(p, move, dt);
      continue;
    }
    if (p.isGK) {
      updateGoalkeeper(p, ball, dir, dt);
      continue;
    }
    if (ownerTeam === p.team) updateAttacker(p, ball, owner, dir, dt, events, players);
    else updateDefender(p, ball, owner, dt);
  }
  // Steals: a defender pressed against the carrier takes the ball,
  // unless the ball is still under kick-off protection.
  if (owner && !owner.isGK && !(ball.protected > 0)) {
    for (const p of players) {
      if (p.team === owner.team || !p.active) continue;
      const d = Math.hypot(p.x - owner.x, p.y - owner.y);
      if (d < PHYS.stealRadius) {
        p.pressTime += dt;
        if (p.pressTime >= PHYS.stealSeconds) {
          p.pressTime = 0;
          ball.owner = p;
          ball.lastTouch = p.team;
          ball.x = p.x;
          ball.y = p.y;
          events.push({ type: 'steal', by: p });
        }
      } else {
        p.pressTime = 0;
      }
    }
  }
}

function updateControlled(p, move, dt) {
  const sprinting = move.sprint && p.stamina > 1 && (move.x !== 0 || move.y !== 0);
  if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  else p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  let speed = sprinting ? PHYS.sprintSpeed : PHYS.walkSpeed;
  if (p.stamina < STAMINA.lowAt) speed *= STAMINA.tiredFactor;
  if (move.x !== 0 || move.y !== 0) {
    // Keyboard input wins over a click-to-move target.
    p.moveTarget = null;
    p.x += move.x * speed * dt;
    p.y += move.y * speed * dt;
    p.faceX = move.x;
    p.faceY = move.y;
  } else if (p.moveTarget) {
    const dx = p.moveTarget.x - p.x;
    const dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) {
      p.moveTarget = null;
    } else {
      p.x += (dx / d) * speed * dt;
      p.y += (dy / d) * speed * dt;
      p.faceX = dx / d;
      p.faceY = dy / d;
    }
  }
  clampToPitch(p);
}

function updateGoalkeeper(p, ball, dir, dt) {
  const goalX = dir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  const homeX = goalX + dir * 22;
  // Track the ball along the goal line.
  const targetY = Math.max(PITCH_CY - GOAL_HALF + 10, Math.min(PITCH_CY + GOAL_HALF - 10, ball.y));
  // A shot flying at the goal: dive at where it will cross the line.
  let tx = homeX;
  let ty = targetY;
  let speed = PHYS.gkSpeed;
  if (!ball.owner && Math.abs(ball.vx) > 200) {
    const flyingAtGoal = (dir > 0 && ball.vx > 0) || (dir < 0 && ball.vx < 0);
    if (flyingAtGoal) {
      const t = (goalX - ball.x) / ball.vx;
      if (t > 0 && t < 0.9) {
        tx = goalX + dir * 6;
        ty = ball.y + ball.vy * t;
        speed = PHYS.gkSpeed * 1.5;
      }
    }
  }
  moveToward(p, tx, ty, speed, dt);
  clampToPitch(p);
}

function updateAttacker(p, ball, owner, dir, dt, events, players) {
  if (p === owner) {
    // The carrier dribbles at the goal, veering a little as they run.
    const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const distToGoal = Math.abs(goalX - p.x);
    const nearGoal = distToGoal < 300 && Math.abs(p.y - PITCH_CY) < 190;
    if (nearGoal && Math.random() < dt * 1.4) {
      events.push({ type: 'aiShoot', by: p });
      return;
    }
    // A marker closing in and a mate open: lay it off.
    const markerNear = players.some(
      (q) => q.team !== p.team && q.active && Math.hypot(q.x - p.x, q.y - p.y) < 70,
    );
    if (markerNear && Math.random() < dt * 1.0) {
      const mate = bestPassTarget(players, p, goalX, PITCH_CY);
      if (mate) {
        events.push({ type: 'aiPass', by: p, to: mate });
        return;
      }
    }
    const tx = goalX;
    const ty = PITCH_CY + Math.sin((p.x + p.y) * 0.01) * 60;
    moveToward(p, tx, ty, PHYS.aiSpeed, dt);
    clampToPitch(p);
    return;
  }
  // Support: hold a spot between the anchor and the ball, shifted upfield.
  const tx = p.anchor.x + (ball.x - p.anchor.x) * 0.35;
  const ty = p.anchor.y + (ball.y - PITCH_CY) * 0.25;
  moveToward(p, tx, ty, PHYS.aiSpeed * 0.85, dt);
  clampToPitch(p);
}

function updateDefender(p, ball, owner, dt) {
  if (!owner) {
    // Loose ball: the nearest defender goes and gets it.
    moveToward(p, ball.x, ball.y, PHYS.aiSpeed, dt);
    clampToPitch(p);
    return;
  }
  // Press the carrier if close, else hold shape between ball and own goal.
  const d = Math.hypot(p.x - owner.x, p.y - owner.y);
  if (d < 260) {
    moveToward(p, owner.x, owner.y, PHYS.aiSpeed * 1.05, dt);
  } else {
    const tx = (p.anchor.x + ball.x) / 2;
    const ty = (p.anchor.y + ball.y) / 2;
    moveToward(p, tx, ty, PHYS.aiSpeed * 0.8, dt);
  }
  clampToPitch(p);
}

/** The player nearest the ball on a team (for switching control). */
export function nearestToBall(players, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || !p.active || p.isGK) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Reset every player to their formation spot for a kick-off. */
export function resetPositions(players, half) {
  for (const p of players) {
    const dir = attackDir(p.team, half);
    const anchor = anchorFor(p.team, dir, FORMATION.find((s) => s.number === p.number));
    p.anchor = anchor;
    p.x = anchor.x;
    p.y = anchor.y;
    p.faceX = dir;
    p.faceY = 0;
    p.stamina = STAMINA.max;
    p.pressTime = 0;
  }
}

/** Draw a player: shirt circle, number, facing tick, control ring, stamina. */
export function drawPlayer(g, p, isControlled) {
  const team = TEAMS[p.team];
  // Shadow.
  g.fillStyle = 'rgba(0, 0, 0, 0.25)';
  g.beginPath();
  g.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  g.fill();
  // Body.
  const shirt = p.isGK ? GK_SHIRT[p.team] : team.shirt;
  const grad = g.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, 15);
  grad.addColorStop(0, shirt);
  grad.addColorStop(1, p.isGK ? shirt : team.shirtDark);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(p.x, p.y, 14, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  g.lineWidth = 2;
  g.stroke();
  // Number.
  g.fillStyle = team.number;
  g.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(p.number), p.x, p.y + 0.5);
  // Facing tick.
  g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(p.x + p.faceX * 14, p.y + p.faceY * 14);
  g.lineTo(p.x + p.faceX * 20, p.y + p.faceY * 20);
  g.stroke();
  if (isControlled) {
    // Gold ring and a marker above, so you always find your player.
    g.strokeStyle = '#ffd23f';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(p.x, p.y, 20, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(p.x, p.y - 34);
    g.lineTo(p.x - 7, p.y - 26);
    g.lineTo(p.x + 7, p.y - 26);
    g.closePath();
    g.fill();
    // Stamina bar.
    const w = 34;
    const frac = p.stamina / STAMINA.max;
    g.fillStyle = 'rgba(0, 0, 0, 0.55)';
    g.fillRect(p.x - w / 2, p.y + 22, w, 5);
    g.fillStyle = frac > 0.5 ? '#7ddc4f' : frac > 0.25 ? '#ffcf3f' : '#ff5d5d';
    g.fillRect(p.x - w / 2, p.y + 22, w * frac, 5);
  }
}
