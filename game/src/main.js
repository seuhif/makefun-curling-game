// Aurora Sheet Curling — match flow: ends, hammer, alternating deliveries,
// player aiming/charging/sweeping, the AI skip, and end scoring.
import { SHEET, TEAMS, MATCH, SHOT } from './config.js';
import {
  makeStone, stepStones, anyMoving, clearDeadStones, countScore,
  simulateShot, stoneSpeed, distanceToButton,
} from './physics.js';
import { chooseAiShot, describeShot } from './ai.js';
import { drawScene, VIEW, screenToWorld, shotDistanceText } from './render.js';
import { initAudio, toggleMute, setRumble, stopRumble, playClack, playRelease, playScore } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  stones: [], brushTrail: [], aimPath: null,
  phase: 'aim',           // aim | charging | sliding | ai | banner | over
  end: 1, hammer: 0, currentTeam: 1,
  stonesLeft: [MATCH.stonesPerEnd, MATCH.stonesPerEnd],
  endScores: [], totals: [0, 0],
  aimY: 0, turn: 1, weight: 0.5, chargeDir: 1,
  sweeping: false, deliveredId: null, touchedStone: false,
  banner: null, bannerTimer: 0, aiTimer: 0, aiShot: null,
  status: '', help: '', time: 0, shotMode: null,
};

const keys = new Set();
let pointer = { x: VIEW.w / 2, y: VIEW.h / 2, down: false, lastX: 0, speed: 0 };

function setStatus(text) {
  game.status = text;
  statusEl.textContent = text;
}

function startMatch() {
  game.end = 1;
  game.hammer = Math.random() < 0.5 ? 0 : 1;
  game.endScores = [];
  game.totals = [0, 0];
  startEnd();
  showBanner('AURORA SHEET CURLING',
    `${TEAMS[game.hammer].name} has the hammer. ${MATCH.ends} ends, ${MATCH.stonesPerEnd} stones each.`);
}

function startEnd() {
  game.stones = [];
  game.brushTrail = [];
  game.stonesLeft = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
  game.currentTeam = 1 - game.hammer;   // hammer throws last
  beginTurn();
}

function beginTurn() {
  game.sweeping = false;
  game.deliveredId = null;
  game.touchedStone = false;
  game.weight = 0.5;   // draw weight sits mid-meter
  if (game.currentTeam === 0) {
    game.phase = 'aim';
    setStatus(`Your stone — ${game.stonesLeft[0]} left this end`);
    game.help = 'Mouse aims · A/D turn · hold SPACE/mouse for weight, release to deliver';
    updateAimPreview();
  } else {
    game.phase = 'ai';
    game.aiTimer = 1.0;
    game.aiShot = chooseAiShot(game.stones, 1, game.stonesLeft[1], game.hammer === 1);
    setStatus(`Aurora AI ${describeShot(game.aiShot)}…`);
    game.help = 'The AI skip is reading the house…';
    game.aimPath = null;
  }
}

function speedForWeight(weight) {
  return SHOT.minSpeed + weight * (SHOT.maxSpeed - SHOT.minSpeed);
}

function updateAimPreview() {
  if (game.phase !== 'aim' && game.phase !== 'charging') return;
  const { path } = simulateShot(game.stones, 0, game.aimY, speedForWeight(game.weight), game.turn, true);
  game.aimPath = path;
}

function deliver(team, aimY, speed, turn) {
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.delivered = true;
  stone.moving = true;
  stone.turn = turn;
  stone.spin = turn * 0.9;
  const dx = SHEET.teeX - SHEET.hackX;
  const len = Math.hypot(dx, aimY);
  stone.vx = speed * dx / len;
  stone.vy = speed * aimY / len;
  game.stones.push(stone);
  game.stonesLeft[team]--;
  game.deliveredId = stone.id;
  game.touchedStone = false;
  game.phase = 'sliding';
  game.aimPath = null;
  setStatus(team === 0 ? 'Stone away — sweep it home!' : 'AI stone sliding…');
  game.help = team === 0
    ? 'Hold mouse or S to SWEEP: farther and straighter. Let go to let it curl.'
    : 'Watch the line — sweeping bends it less, friction bends it more.';
  playRelease();
}

function finishDelivery() {
  stopRumble();
  game.sweeping = false;
  const removed = clearDeadStones(game.stones, game.deliveredId, game.touchedStone);
  const delivered = game.stones.find((s) => s.id === game.deliveredId);
  const score = countScore(game.stones);
  if (removed.includes(delivered)) {
    setStatus('That stone is out of play.');
  } else if (delivered && !delivered.removed) {
    setStatus(`${TEAMS[delivered.team].name} stone ${shotDistanceText(delivered)}`
      + (score.team >= 0 ? ` · ${TEAMS[score.team].name} counting ${score.points}` : ' · blank house'));
  }
  if (game.stonesLeft[0] === 0 && game.stonesLeft[1] === 0) {
    scoreEnd();
    return;
  }
  game.currentTeam = 1 - game.currentTeam;
  beginTurn();
}

function scoreEnd() {
  const score = countScore(game.stones);
  const row = [0, 0];
  if (score.team >= 0) {
    row[score.team] = score.points;
    game.totals[score.team] += score.points;
    game.hammer = 1 - score.team;      // scoring team gives up the hammer
    playScore(score.points);
    showBanner(`END ${game.end}: ${TEAMS[score.team].name} +${score.points}`,
      score.points >= 3 ? 'A big end! The house is yours.' : 'Points counted. Hammer changes hands.');
  } else {
    showBanner(`END ${game.end}: BLANK`, `${TEAMS[game.hammer].name} keeps the hammer.`);
  }
  game.endScores[game.end - 1] = row;
  game.phase = 'banner';
  game.bannerTimer = 3.2;
  game.help = 'Next end starting…';
}

function afterBanner() {
  game.banner = null;
  const tied = game.totals[0] === game.totals[1];
  if (game.end >= MATCH.ends && !tied) {
    game.phase = 'over';
    const winner = game.totals[0] > game.totals[1] ? 0 : 1;
    showBanner(winner === 0 ? 'YOU WIN THE MATCH!' : 'AURORA AI WINS',
      `Final score ${game.totals[0]} – ${game.totals[1]}. Press R for a rematch.`);
    game.bannerTimer = Infinity;
    game.help = 'Press R to play again · M mute';
    setStatus(`Match over: ${TEAMS[winner].name} wins ${game.totals[winner]}–${game.totals[1 - winner]}`);
    return;
  }
  if (game.end >= MATCH.ends && tied) {
    showBanner('TIED MATCH', 'One extra end decides it. Hammer stays put.');
    game.bannerTimer = 2.4;
    game.phase = 'banner';
    game.end++;
    game.pendingExtraEnd = true;
    return;
  }
  game.end++;
  startEnd();
}

function showBanner(title, sub) {
  game.banner = { title, sub, life: 1 };
}

function update(dt) {
  game.time += dt;
  for (const mark of game.brushTrail) mark.life -= dt * 0.12;
  game.brushTrail = game.brushTrail.filter((m) => m.life > 0);

  if (game.phase === 'charging') {
    game.weight += game.chargeDir * dt / SHOT.chargeSeconds;
    if (game.weight >= 1) { game.weight = 1; game.chargeDir = -1; }
    if (game.weight <= 0) { game.weight = 0; game.chargeDir = 1; }
    updateAimPreview();
  }

  if (game.phase === 'ai') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0 && game.aiShot) {
      deliver(1, game.aiShot.aimY, game.aiShot.speed, game.aiShot.turn);
      game.aiShot = null;
    }
  }

  if (game.phase === 'sliding') {
    const delivered = game.stones.find((s) => s.id === game.deliveredId);
    const playerStone = delivered && delivered.team === 0;
    game.sweeping = playerStone
      ? (pointer.down || keys.has('s'))
      : aiShouldSweep(delivered);
    if (game.sweeping && delivered && stoneSpeed(delivered) > 0.25) {
      game.brushTrail.push({
        x: delivered.x + 0.55, y: delivered.y,
        wiggle: Math.sin(game.time * 22) * 9, life: 1,
      });
      if (game.brushTrail.length > 240) game.brushTrail.shift();
    }
    const events = stepStones(game.stones, dt, game.sweeping, game.deliveredId);
    for (const e of events) {
      playClack(e.impact);
      if (e.a.id === game.deliveredId || e.b.id === game.deliveredId) game.touchedStone = true;
    }
    if (delivered) setRumble(stoneSpeed(delivered), game.sweeping);
    if (!anyMoving(game.stones)) finishDelivery();
  }

  if (game.phase === 'banner') {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) {
      if (game.pendingExtraEnd) {
        game.pendingExtraEnd = false;
        game.banner = null;
        startEnd();
      } else {
        afterBanner();
      }
    }
  }
  if (game.banner && game.phase !== 'banner' && game.phase !== 'over') {
    game.banner.life -= dt * 0.35;
    if (game.banner.life <= 0) game.banner = null;
  }
}

// The AI sweeps when its stone looks light for the house, eases off when hot.
function aiShouldSweep(stone) {
  if (!stone || !stone.moving) return false;
  const speed = stoneSpeed(stone);
  const remaining = Math.max(0, SHEET.teeX - stone.x);
  const needed = Math.sqrt(2 * 0.115 * remaining);
  return speed < needed * 0.98 && stone.x > SHEET.hogLineX;
}

// ---- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.w,
    y: (event.clientY - rect.top) / rect.height * VIEW.h,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  pointer.speed = Math.abs(p.x - pointer.lastX);
  pointer.lastX = p.x;
  pointer.x = p.x;
  pointer.y = p.y;
  if (game.phase === 'aim' || game.phase === 'charging') {
    const world = screenToWorld(p.x, p.y);
    game.aimY = Math.max(-2.3, Math.min(2.3, world.y));
    updateAimPreview();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  pointer.down = true;
  canvas.setPointerCapture(event.pointerId);
  if (game.phase === 'aim') {
    game.phase = 'charging';
    game.chargeDir = 1;
    game.help = 'Release at the weight you want — green guard, yellow draw, red takeout.';
  }
});

canvas.addEventListener('pointerup', () => {
  pointer.down = false;
  if (game.phase === 'charging') {
    deliver(0, game.aimY, speedForWeight(game.weight), game.turn);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  initAudio();
  if (key === 'a' || key === 'arrowleft') { game.turn = Math.max(-1, game.turn - 1); updateAimPreview(); }
  if (key === 'd' || key === 'arrowright') { game.turn = Math.min(1, game.turn + 1); updateAimPreview(); }
  if (key === ' ' && game.phase === 'aim' && !event.repeat) {
    event.preventDefault();
    game.phase = 'charging';
    game.chargeDir = 1;
  }
  if (key === 'm') setStatus(toggleMute() ? 'Sound off' : 'Sound on');
  if (key === 'r') startMatch();
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ' && game.phase === 'charging') {
    deliver(0, game.aimY, speedForWeight(game.weight), game.turn);
  }
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.w * dpr;
  canvas.height = VIEW.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- screenshot scenes ---------------------------------------------------
// ?shot=cover|play|end|takeout stages a real position with the game's own
// renderer so screenshots show the complete game: sheet, house, both
// teams' stones, a brush trail, end, hammer and score.
function stageStone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.angle = angle;
  game.stones.push(s);
  return s;
}

function stageShot(name) {
  game.shotMode = name;
  game.end = 3;
  game.hammer = 0;
  game.endScores = [[2, 0], [0, 1]];
  game.totals = [2, 1];
  game.stonesLeft = [3, 3];
  game.currentTeam = 0;
  stageStone(1, SHEET.teeX + 0.32, -0.28, 0.6);          // AI counting stone
  stageStone(0, SHEET.teeX - 0.55, 0.52, 2.4);           // red in the 4-foot
  stageStone(1, SHEET.teeX - 1.15, -0.95, 1.2);
  stageStone(0, SHEET.teeX + 1.05, 0.85, 4.0);
  stageStone(0, SHEET.teeX - 3.6, 0.08, 0.2);            // centre guard
  stageStone(1, SHEET.teeX - 4.9, -0.75, 3.1);
  stageStone(1, SHEET.teeX + 0.1, 1.45, 5.2);
  stageStone(0, SHEET.teeX - 2.2, -1.5, 1.8);
  if (name === 'cover' || name === 'takeout') {
    const sliding = stageStone(0, SHEET.teeX - 5.6, 0.34, 0.9);
    sliding.moving = true;
    sliding.vx = 2.4;
    sliding.vy = -0.06;
    sliding.turn = 1;
    game.deliveredId = sliding.id;
    game.phase = 'sliding';
    game.sweeping = true;
    game.stonesLeft = [2, 3];
    for (let i = 0; i < 46; i++) {
      game.brushTrail.push({
        x: sliding.x - i * 0.16, y: sliding.y + Math.sin(i / 3) * 0.05,
        wiggle: Math.sin(i * 1.4) * 9, life: 1 - i / 60,
      });
    }
    setStatus('Your stone — sweep it home! YOU counting 1');
    game.help = 'Hold mouse or S to SWEEP: farther and straighter. Let go to let it curl.';
  } else if (name === 'end') {
    game.phase = 'banner';
    game.bannerTimer = 999;
    game.endScores = [[2, 0], [0, 1], [2, 0]];
    game.totals = [4, 1];
    game.stonesLeft = [0, 0];
    showBanner('END 3: YOU +2', 'Points counted. Hammer changes hands.');
    setStatus('End 3 scored: YOU +2');
    game.help = 'Next end starting…';
  } else {
    game.phase = 'aim';
    game.aimY = -0.55;
    game.turn = 1;
    game.weight = 0.5;
    setStatus('Your stone — 3 left this end · AI counting 1');
    game.help = 'Mouse aims · A/D turn · hold SPACE/mouse for weight, release to deliver';
    updateAimPreview();
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else startMatch();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shotMode) update(dt);
  else game.time += dt;
  drawScene(ctx, game, game.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
