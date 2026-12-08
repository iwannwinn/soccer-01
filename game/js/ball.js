// Emberfield: the ball. It has a height (z) as well as x and y, so a shot
// can rise off the grass and fall again, with its shadow staying on the
// ground. It is owned by a player while dribbled, and free once kicked.

import { PITCH_CX, PITCH_CY, PHYS } from './config.js';

export function createBall() {
  return {
    x: PITCH_CX,
    y: PITCH_CY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it travels
    passTo: null, // the teammate a pass is aimed at, or null
    lastTouch: 'home',
    protected: 0, // seconds during which the ball cannot be stolen (kick-off grace)
    kickedBy: null, // the player who last kicked it (cannot retake it at once)
    kickGrace: 0, // seconds during which the kicker cannot recapture
    noCapture: 0, // seconds after a kick during which nobody can take it
  };
}

/** Place the ball at the centre spot for a kick-off. */
export function resetBall(ball) {
  ball.x = PITCH_CX;
  ball.y = PITCH_CY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTo = null;
  ball.protected = 0;
  ball.kickedBy = null;
  ball.kickGrace = 0;
  ball.noCapture = 0;
}

/** Kick the ball toward a point: `speed` across the grass, `loft` upward. */
export function kickTo(ball, tx, ty, speed, loft) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Remember the kicker first: the ball starts at their feet, and without
  // a grace period they would retake it in the same frame and the kick
  // would never travel. Nobody takes it for a beat, then only the kicker
  // stays barred a little longer, so a pass can still be intercepted.
  ball.kickedBy = ball.owner;
  ball.kickGrace = 0.45;
  ball.noCapture = 0.1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = loft;
  ball.owner = null;
}

/** The ball sticks to its owner's feet, just ahead of where they face. */
function followOwner(ball) {
  const o = ball.owner;
  ball.x = o.x + o.faceX * PHYS.dribbleOffset;
  ball.y = o.y + o.faceY * PHYS.dribbleOffset;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

/**
 * Move the ball one frame. A free ball rolls, slows, rises and falls;
 * when it slows near a player, that player takes it. A pass aims at
 * `passTo`, who claims it first when it arrives.
 */
export function updateBall(ball, players, dt) {
  if (ball.protected > 0) ball.protected -= dt;
  if (ball.kickGrace > 0) ball.kickGrace -= dt;
  if (ball.noCapture > 0) ball.noCapture -= dt;
  if (ball.owner) {
    followOwner(ball);
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  const fr = Math.pow(PHYS.ballFriction, dt * 60);
  ball.vx *= fr;
  ball.vy *= fr;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= PHYS.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) ball.vz = -ball.vz * 0.45;
      else ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < PHYS.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Capture: the intended receiver first, else the nearest player in reach.
  // Just after a kick nobody takes it (it is still at the kicker's feet),
  // and the kicker stays barred a little longer so a shot can travel.
  let taker = null;
  if (ball.noCapture <= 0) {
    if (ball.passTo && ball.passTo.active) {
      const d = Math.hypot(ball.passTo.x - ball.x, ball.passTo.y - ball.y);
      if (d < PHYS.captureRadius + 14) taker = ball.passTo;
    }
    if (!taker) {
      let best = PHYS.captureRadius;
      for (const p of players) {
        if (!p.active) continue;
        if (p === ball.kickedBy && ball.kickGrace > 0) continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < best) {
          best = d;
          taker = p;
        }
      }
    }
  }
  if (taker) {
    ball.owner = taker;
    ball.passTo = null;
    ball.lastTouch = taker.team;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
  }
}

/** The ball's shadow on the grass, then the ball itself, lifted by its height. */
export function drawBall(g, ball) {
  const lift = ball.z * 0.55;
  const r = 9 + ball.z * 0.02;
  // Shadow: shrinks and fades as the ball climbs.
  const shadowScale = Math.max(0.45, 1 - ball.z / 320);
  g.fillStyle = 'rgba(0, 0, 0, 0.30)';
  g.beginPath();
  g.ellipse(ball.x, ball.y + 3, r * 1.15 * shadowScale, r * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  g.fill();
  // Ball.
  const bx = ball.x;
  const by = ball.y - lift;
  const grad = g.createRadialGradient(bx - 3, by - 4, 1, bx, by, r + 1);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#c9c9c2');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(bx, by, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#333333';
  g.lineWidth = 1;
  g.stroke();
  // A dark patch so the ball reads at speed.
  g.fillStyle = '#222222';
  g.beginPath();
  g.arc(bx - 1, by - 1, r * 0.38, 0, Math.PI * 2);
  g.fill();
}
