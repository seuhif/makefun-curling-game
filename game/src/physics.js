// Stone physics: sliding with ice friction, curl from the turn, sweeping,
// and elastic stone-on-stone collisions. Pure functions over plain stone
// objects so the AI can clone a position and simulate candidate shots.
import { SHEET, ICE } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    turn: 0,          // -1 curls one way, +1 the other, 0 straight
    angle: Math.random() * Math.PI * 2,
    spin: 0, moving: false, removed: false, delivered: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}

export function inHouse(s) {
  return distanceToButton(s) <= SHEET.houseRadius + SHEET.stoneRadius * 0.4;
}

export function inPlay(s) {
  return !s.removed && s.x > SHEET.hogLineX - SHEET.stoneRadius
    && s.x < SHEET.backLineX + SHEET.stoneRadius
    && Math.abs(s.y) < SHEET.width / 2 + SHEET.stoneRadius;
}

// Advance every moving stone by dt seconds. `sweeping` is true while the
// player's brush is working the ice in front of the delivered stone.
// Returns a list of collision events {a, b, impact} for sound and sparks.
export function stepStones(stones, dt, sweeping, deliveredId) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.removed || !s.moving) continue;
      const speed = stoneSpeed(s);
      if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const swept = sweeping && s.id === deliveredId;
      // Curl: lateral acceleration perpendicular to travel, stronger as the
      // stone slows — that late bend is the soul of curling.
      const curlScale = Math.min(2.2, 0.55 / Math.max(speed, 0.25));
      const curl = s.turn * ICE.curlAccel * curlScale * (swept ? ICE.sweptCurl : 1);
      const px = -s.vy / speed, py = s.vx / speed;
      s.vx += px * curl * h;
      s.vy += py * curl * h;
      // Ice friction opposes travel.
      const decel = ICE.friction * (swept ? ICE.sweptFriction : 1);
      const newSpeed = Math.max(0, speed - decel * h);
      s.vx *= newSpeed / speed;
      s.vy *= newSpeed / speed;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h;
      s.spin *= Math.max(0, 1 - 0.25 * h);
    }
    collideStones(stones, events);
  }
  for (const s of stones) {
    if (s.moving && stoneSpeed(s) <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  return events;
}

function collideStones(stones, events) {
  const r = SHEET.stoneRadius;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = r * 2;
      if (dist === 0 || dist >= minDist) continue;
      if (!a.moving && !b.moving) continue;
      const nx = dx / dist, ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit spins both stones; the struck stone takes the turn.
      const tangent = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx;
      a.spin += tangent * 0.6;
      b.spin -= tangent * 0.6;
      b.turn = a.turn * 0.55;
      a.moving = stoneSpeed(a) > ICE.stopSpeed;
      b.moving = stoneSpeed(b) > ICE.stopSpeed;
      events.push({ a, b, impact: rel });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

// Remove stones that finished short of the hog line (without touching
// another stone), past the back line, or off the side of the sheet.
export function clearDeadStones(stones, deliveredId, touchedStone) {
  const removed = [];
  for (const s of stones) {
    if (s.removed || !s.delivered) continue;
    const shortOfHog = s.x + SHEET.stoneRadius < SHEET.hogLineX
      && !(s.id === deliveredId && touchedStone);
    const pastBack = s.x - SHEET.stoneRadius > SHEET.backLineX;
    const offSide = Math.abs(s.y) - SHEET.stoneRadius > SHEET.width / 2;
    if (shortOfHog || pastBack || offSide) {
      s.removed = true;
      s.moving = false;
      removed.push(s);
    }
  }
  return removed;
}

// Who is counting, and how many: the team with the stone closest to the
// button scores one for each of its stones closer than the opponent's best.
export function countScore(stones) {
  const live = stones.filter((s) => !s.removed && s.delivered && inHouse(s));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  live.sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const best = live[0];
  const counting = [];
  for (const s of live) {
    if (s.team !== best.team) break;
    counting.push(s);
  }
  return { team: best.team, points: counting.length, counting };
}

// Simulate a delivery on a cloned position; used by the AI and by the
// player's dotted aim preview. Returns the final stones and the path.
export function simulateShot(stones, team, aimY, speed, turn, recordPath = false) {
  const sim = cloneStones(stones);
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.delivered = true;
  stone.moving = true;
  stone.turn = turn;
  stone.spin = turn * 0.9;
  const dy = aimY - 0;
  const dx = SHEET.teeX - SHEET.hackX;
  const len = Math.hypot(dx, dy);
  stone.vx = speed * dx / len;
  stone.vy = speed * dy / len;
  sim.push(stone);
  const path = recordPath ? [{ x: stone.x, y: stone.y }] : null;
  let touched = false;
  let guard = 0;
  while (anyMoving(sim) && guard++ < 240 * 40) {
    const events = stepStones(sim, 1 / 120, false, stone.id);
    if (events.length) touched = true;
    if (path && guard % 6 === 0) path.push({ x: stone.x, y: stone.y });
  }
  clearDeadStones(sim, stone.id, touched);
  return { stones: sim, stone, path };
}
