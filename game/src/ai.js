// The Aurora AI skip: it reads the house, tries candidate draws, guards and
// takeouts in simulation, and plays the shot that leaves the best position.
// Difficulty adds execution noise, so a club-level AI misses sometimes.
import { SHEET } from './config.js';
import { simulateShot, countScore, distanceToButton, inHouse } from './physics.js';

// How good a resting position is for `team`: counting stones are king,
// shot stone next, then guards in front of the house and buried stones.
export function evaluatePosition(stones, team) {
  const score = countScore(stones);
  let value = 0;
  if (score.team === team) value += score.points * 3.2;
  else if (score.team !== -1) value -= score.points * 3.2;
  for (const s of stones) {
    if (s.removed || !s.delivered) continue;
    const d = distanceToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) value += (mine ? 1 : -1) * Math.max(0, 1.6 - d * 0.55);
    // A guard on the centre line in front of the house is worth having.
    const guardZone = s.x > SHEET.teeX - 6.5 && s.x < SHEET.teeX - SHEET.houseRadius
      && Math.abs(s.y) < 1.1;
    if (guardZone) value += mine ? 0.45 : -0.45;
    // Stones that sailed through the house help nobody.
    if (s.x > SHEET.teeX + SHEET.houseRadius) value += mine ? -0.15 : 0.15;
  }
  return value;
}

function drawSpeed(targetX) {
  // Speed whose friction run-out lands near targetX: v = sqrt(2 * a * d),
  // nudged up because curl and the delivery line eat a little pace.
  const dist = targetX - SHEET.hackX;
  return Math.sqrt(2 * 0.115 * dist) * 1.015;
}

// Candidate shots: draws to spots around the button, guards, and takeouts
// on every opponent stone that matters, each with both turns.
export function candidateShots(stones, team) {
  const shots = [];
  const drawSpots = [
    { x: SHEET.teeX, y: 0 }, { x: SHEET.teeX - 0.7, y: 0.45 },
    { x: SHEET.teeX - 0.7, y: -0.45 }, { x: SHEET.teeX + 0.55, y: 0.3 },
    { x: SHEET.teeX + 0.55, y: -0.3 }, { x: SHEET.teeX - 1.25, y: 0 },
  ];
  for (const spot of drawSpots) {
    for (const turn of [-1, 1]) {
      shots.push({
        kind: 'draw', turn,
        aimY: spot.y - turn * 0.85,           // aim wide, let it curl in
        speed: drawSpeed(spot.x),
      });
    }
  }
  for (const guardX of [SHEET.teeX - 4.6, SHEET.teeX - 3.4]) {
    for (const turn of [-1, 1]) {
      shots.push({
        kind: 'guard', turn,
        aimY: -turn * 0.7,
        speed: drawSpeed(guardX),
      });
    }
  }
  const targets = stones.filter((s) => !s.removed && s.delivered && s.team !== team
    && (inHouse(s) || Math.abs(s.y) < 1.2));
  for (const t of targets) {
    for (const turn of [-1, 1]) {
      for (const pace of [1.28, 1.55]) {
        shots.push({
          kind: 'takeout', turn,
          aimY: t.y * (SHEET.teeX - SHEET.hackX) / Math.max(1, t.x - SHEET.hackX) - turn * 0.8,
          speed: drawSpeed(t.x) * pace,
        });
      }
    }
  }
  return shots;
}

// Pick and "throw" a shot: simulate every candidate, keep the best few,
// then add human-ish execution error scaled by difficulty (0 club, 1 pro).
export function chooseAiShot(stones, team, stonesLeft, hasHammer, difficulty = 0.55) {
  const before = evaluatePosition(stones, team);
  let best = null;
  for (const shot of candidateShots(stones, team)) {
    const { stones: after } = simulateShot(stones, team, shot.aimY, shot.speed, shot.turn);
    let value = evaluatePosition(after, team);
    // With hammer and the last stone, a blank end keeps the hammer: do not
    // settle for a single point when a blank is on offer.
    if (hasHammer && stonesLeft === 1) {
      const score = countScore(after);
      if (score.team === team && score.points === 1) value -= 0.9;
      if (score.team === -1) value += 0.7;
    }
    // Early stones: prefer guards and draws over wild takeouts.
    if (stonesLeft > 5 && shot.kind === 'takeout') value -= 0.35;
    if (!best || value > best.value) best = { ...shot, value, gain: value - before };
  }
  const noise = 1 - difficulty;
  best.aimY += (Math.random() * 2 - 1) * 0.34 * noise;
  best.speed *= 1 + (Math.random() * 2 - 1) * 0.045 * noise;
  return best;
}

export function describeShot(shot) {
  if (shot.kind === 'takeout') return 'calls the takeout';
  if (shot.kind === 'guard') return 'lays a guard';
  return 'draws to the house';
}
