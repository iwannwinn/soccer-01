// Emberfield — Sunset League Soccer: every number the game shares.
// One place for the canvas, the pitch, the teams, the match and the physics,
// so the other files never disagree about where anything is.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch: x 100..1180, y 150..690. Centre (640, 420).
export const PITCH = { x: 100, y: 150, w: 1080, h: 540 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goals sit on the left and right touchlines. The mouth is 150 high.
export const GOAL_HALF = 75;
export const GOAL_DEPTH = 26;

// Crowd stands above and below the pitch.
export const STAND_TOP = { x: 90, y: 66, w: 1100, h: 72 };
export const STAND_BOTTOM = { x: 90, y: 702, w: 1100, h: 72 };

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Emberfield Rovers',
    short: 'EMBERFIELD',
    shirt: '#f5a300',
    shirtDark: '#c47f00',
    shorts: '#23272e',
    sock: '#f5a300',
    number: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'Harbor Athletic',
    short: 'HARBOR',
    shirt: '#0f766e',
    shirtDark: '#0a5450',
    shorts: '#f2f2ea',
    sock: '#0f766e',
    number: '#ffffff',
  },
};

export const MATCH = {
  halfSeconds: 90,
  goalCelebrateSeconds: 2.6,
  halftimeSeconds: 3.0,
  restartSeconds: 1.2,
  playersPerTeam: 5,
};

// Movement and ball physics (pixels, seconds).
export const PHYS = {
  walkSpeed: 235,
  sprintSpeed: 330,
  aiSpeed: 215,
  gkSpeed: 260,
  dribbleOffset: 16,
  ballFriction: 0.985, // per second factor applied as pow(friction, dt*60)
  ballStopSpeed: 8,
  passSpeed: 560,
  shotSpeed: 780,
  shotLoft: 260, // upward speed of a shot, so the ball rises
  gravity: 520, // pulls the ball's height back down
  captureRadius: 30,
  stealRadius: 30,
  stealSeconds: 0.35,
  kickInSeconds: 1.2,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second of sprinting
  regen: 14, // per second while not sprinting
  lowAt: 25, // below this the player is tired
  tiredFactor: 0.72, // speed multiplier when tired
};

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  pass: ['Space', 'KeyJ'],
  shoot: ['KeyX', 'KeyK'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  switchPlayer: ['KeyQ', 'KeyE', 'Tab'],
  pause: ['KeyP'],
  mute: ['KeyM'],
};
