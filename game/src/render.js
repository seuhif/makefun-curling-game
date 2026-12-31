// Rendering: an aurora-lit rink seen from above — pebbled ice, painted
// house rings, granite stones with coloured handles, brush trails on the
// ice, and a scoreboard in the sport's own spirit.
import { SHEET, TEAMS, MATCH } from './config.js';
import { countScore, distanceToButton } from './physics.js';

export const VIEW = { w: 1280, h: 800 };
const SHEET_LEFT = 46;
const SHEET_CENTRE_Y = 452;
const SX = (VIEW.w - SHEET_LEFT * 2) / SHEET.length;   // px per metre along the sheet
const SY = 46;                                          // px per metre across (stylised)

export function worldToScreen(x, y) {
  return { x: SHEET_LEFT + x * SX, y: SHEET_CENTRE_Y + y * SY };
}

export function screenToWorld(px, py) {
  return { x: (px - SHEET_LEFT) / SX, y: (py - SHEET_CENTRE_Y) / SY };
}

// Fixed pebble texture so the ice does not shimmer between frames.
const PEBBLES = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({ x: rand() * SHEET.length, y: (rand() * 2 - 1) * SHEET.width / 2, r: 0.6 + rand() * 1.5, a: 0.05 + rand() * 0.13 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(ctx, game, time) {
  drawBackdrop(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, game);
  if (game.aimPath && game.phase === 'aim') drawAimPath(ctx, game);
  drawStones(ctx, game, time);
  if (game.phase === 'sliding' && game.sweeping) drawBrush(ctx, game);
  drawScoreboard(ctx, game);
  drawBottomBar(ctx, game);
  if (game.banner) drawBanner(ctx, game.banner);
}

function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#071426');
  sky.addColorStop(0.45, '#0c2a44');
  sky.addColorStop(1, '#123a52');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Aurora ribbons drifting over the rink.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 16) {
      const y = 66 + band * 34 + Math.sin(x / 190 + time * 0.25 + band * 1.7) * 22
        + Math.sin(x / 67 - time * 0.4) * 7;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,190,0.20)', 'rgba(64,200,255,0.15)', 'rgba(170,120,255,0.12)'][band];
    ctx.lineWidth = 26 - band * 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // Distant pines along the boards.
  ctx.fillStyle = 'rgba(4,20,28,0.85)';
  for (let x = 8; x < VIEW.w; x += 46) {
    const h = 34 + ((x * 37) % 29);
    ctx.beginPath();
    ctx.moveTo(x, 322);
    ctx.lineTo(x + 13, 322 - h);
    ctx.lineTo(x + 26, 322);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSheet(ctx) {
  const top = worldToScreen(0, -SHEET.width / 2);
  const bottom = worldToScreen(SHEET.length, SHEET.width / 2);
  // Wooden boards around the ice.
  ctx.fillStyle = '#5a3d24';
  roundRect(ctx, top.x - 16, top.y - 20, bottom.x - top.x + 32, bottom.y - top.y + 40, 18);
  ctx.fill();
  ctx.fillStyle = '#7a5533';
  roundRect(ctx, top.x - 16, top.y - 20, bottom.x - top.x + 32, 10, 5);
  ctx.fill();
  // Ice.
  const ice = ctx.createLinearGradient(0, top.y, 0, bottom.y);
  ice.addColorStop(0, '#dceef7');
  ice.addColorStop(0.5, '#f4fbff');
  ice.addColorStop(1, '#cfe6f2');
  ctx.fillStyle = ice;
  roundRect(ctx, top.x, top.y, bottom.x - top.x, bottom.y - top.y, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, top.x, top.y, bottom.x - top.x, bottom.y - top.y, 10);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (const p of PEBBLES) {
    const s = worldToScreen(p.x, p.y);
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Centre line and side lines.
  line(ctx, 0, 0, SHEET.length, 0, 'rgba(70,120,160,0.35)', 2);
  line(ctx, 0, -SHEET.width / 2 + 0.12, SHEET.length, -SHEET.width / 2 + 0.12, 'rgba(70,120,160,0.5)', 3);
  line(ctx, 0, SHEET.width / 2 - 0.12, SHEET.length, SHEET.width / 2 - 0.12, 'rgba(70,120,160,0.5)', 3);
  // Hog line (red), tee line and back line (blue).
  line(ctx, SHEET.hogLineX, -SHEET.width / 2, SHEET.hogLineX, SHEET.width / 2, '#d23b3b', 5);
  line(ctx, SHEET.teeX, -SHEET.width / 2, SHEET.teeX, SHEET.width / 2, 'rgba(40,90,170,0.55)', 3);
  line(ctx, SHEET.backLineX, -SHEET.width / 2, SHEET.backLineX, SHEET.width / 2, 'rgba(40,90,170,0.55)', 3);
  drawHouse(ctx);
  drawHack(ctx);
  ctx.restore();
  label(ctx, 'HOG LINE', SHEET.hogLineX, -SHEET.width / 2 - 0.32, '#ff9a8a');
  label(ctx, 'THE HOUSE', SHEET.teeX, -SHEET.width / 2 - 0.32, '#9fd8ff');
}

function line(ctx, x1, y1, x2, y2, color, width) {
  const a = worldToScreen(x1, y1), b = worldToScreen(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  const s = worldToScreen(x, y);
  ctx.fillStyle = color;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, s.x, s.y);
}

function ring(ctx, radius, color) {
  const c = worldToScreen(SHEET.teeX, 0);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, radius * SX, radius * SY, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHouse(ctx) {
  ring(ctx, SHEET.houseRadius, '#2b6cb8');        // 12-foot blue
  ring(ctx, 1.22, '#f4fbff');                     // 8-foot white
  ring(ctx, 0.61, '#d23b3b');                     // 4-foot red
  ring(ctx, 0.16, '#f4fbff');                     // button
  const c = worldToScreen(SHEET.teeX, 0);
  ctx.fillStyle = '#123a52';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHack(ctx) {
  const s = worldToScreen(SHEET.hackX, 0);
  ctx.fillStyle = '#33424f';
  roundRect(ctx, s.x - 22, s.y - 26, 12, 52, 4);
  ctx.fill();
  ctx.fillStyle = '#93a7b5';
  roundRect(ctx, s.x - 20, s.y - 24, 4, 48, 2);
  ctx.fill();
  label(ctx, 'HACK', SHEET.hackX, SHEET.width / 2 + 0.42, '#9fd8ff');
}

function drawBrushTrail(ctx, game) {
  // Pale swept streaks left on the ice where the brush has worked.
  for (const mark of game.brushTrail) {
    const s = worldToScreen(mark.x, mark.y);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * mark.life})`;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - 14, s.y + mark.wiggle);
    ctx.lineTo(s.x + 14, s.y - mark.wiggle);
    ctx.stroke();
  }
}

function drawAimPath(ctx, game) {
  ctx.fillStyle = 'rgba(18,58,82,0.75)';
  game.aimPath.forEach((p, i) => {
    if (i % 3) return;
    const s = worldToScreen(p.x, p.y);
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
  const end = game.aimPath[game.aimPath.length - 1];
  if (end) {
    const s = worldToScreen(end.x, end.y);
    ctx.strokeStyle = TEAMS[game.currentTeam].color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The skip's broom: where you are aiming.
  const broom = worldToScreen(SHEET.teeX, game.aimY);
  drawBroom(ctx, broom.x, broom.y, TEAMS[game.currentTeam].color);
}

function drawBroom(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(38, -52);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, -17, -4, 34, 13, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -14; i <= 14; i += 5) ctx.fillRect(i, 8, 2.5, 7);
  ctx.restore();
}

function drawBrush(ctx, game) {
  const stone = game.stones.find((s) => s.id === game.deliveredId);
  if (!stone) return;
  const s = worldToScreen(stone.x + 0.55, stone.y);
  const wiggle = Math.sin(performance.now() / 28) * 13;
  drawBroom(ctx, s.x, s.y + wiggle, TEAMS[stone.team].color);
  ctx.fillStyle = '#0c4a6e';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', s.x, s.y - 58);
}

function drawStones(ctx, game, time) {
  const counting = new Set(countScore(game.stones).counting.map((s) => s.id));
  const sorted = [...game.stones].filter((s) => !s.removed)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, counting.has(stone.id), time);
}

function drawStone(ctx, stone, isCounting, time) {
  const s = worldToScreen(stone.x, stone.y);
  const r = SHEET.stoneRadius * SX * 1.9;   // chunky, readable from above
  const team = TEAMS[stone.team];
  // Shadow and granite body.
  ctx.fillStyle = 'rgba(18,48,70,0.30)';
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 6, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.2, s.x, s.y, r);
  body.addColorStop(0, '#f2f5f7');
  body.addColorStop(0.55, '#b9c4cc');
  body.addColorStop(1, '#77858f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,75,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Coloured handle, turned by the stone's rotation.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.color;
  roundRect(ctx, -r * 0.72, -r * 0.24, r * 1.44, r * 0.48, r * 0.24);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.1, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (isCounting) {
    ctx.strokeStyle = `rgba(255,196,0,${0.65 + Math.sin(time * 5) * 0.3})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, game) {
  const x = 46, y = 158, w = VIEW.w - 92, h = 92;
  ctx.fillStyle = 'rgba(5,22,38,0.88)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('AURORA SHEET CURLING', x + 24, y + 40);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ff';
  const hammerTeam = TEAMS[game.hammer];
  ctx.fillText(`END ${Math.min(game.end, MATCH.ends)} of ${MATCH.ends}  ·  HAMMER: ${hammerTeam.name}`, x + 24, y + 70);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(game.status, x + 330, y + 70);
  // Per-end scores, curling style.
  const gridX = x + w - 430, cellW = 52;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fc7e8';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), gridX + e * cellW + cellW / 2, y + 26);
  ctx.fillText('TOTAL', gridX + MATCH.ends * cellW + 42, y + 26);
  TEAMS.forEach((team, t) => {
    const rowY = y + 52 + t * 30;
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(gridX - 86, rowY - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.short, gridX - 68, rowY);
    ctx.textAlign = 'center';
    ctx.font = '700 19px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = game.endScores[e]?.[t];
      ctx.fillStyle = e === game.end - 1 ? '#ffd94d' : '#e8f6ff';
      ctx.fillText(v === undefined ? '·' : String(v), gridX + e * cellW + cellW / 2, rowY);
    }
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(String(game.totals[t]), gridX + MATCH.ends * cellW + 42, rowY + 2);
  });
}

function drawBottomBar(ctx, game) {
  const y = VIEW.h - 96;
  ctx.fillStyle = 'rgba(5,22,38,0.88)';
  roundRect(ctx, 46, y, VIEW.w - 92, 72, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Stones remaining this end, as little handles.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bfe6ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('STONES LEFT', 70, y + 26);
  TEAMS.forEach((team, t) => {
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const cx = 76 + i * 24, cy = y + 40 + t * 20;
      ctx.globalAlpha = i < game.stonesLeft[t] ? 1 : 0.18;
      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eef6fa';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(game.help, 300, y + 44);
  drawWeightMeter(ctx, game, y);
}

function drawWeightMeter(ctx, game, barY) {
  const x = VIEW.w - 356, w = 286, y = barY + 34;
  ctx.fillStyle = '#bfe6ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x, barY + 24);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#37c978');
  grad.addColorStop(0.52, '#ffd94d');
  grad.addColorStop(0.78, '#ff8a3d');
  grad.addColorStop(1, '#e23b3b');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(10, w * game.weight), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#dcefff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('GUARD', x + 4, y + 32);
  ctx.fillText('DRAW', x + w * 0.42, y + 32);
  ctx.fillText('TAKEOUT', x + w - 62, y + 32);
  // Turn indicator.
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const turnText = game.turn < 0 ? 'TURN ◀ in-turn' : game.turn > 0 ? 'TURN out-turn ▶' : 'TURN straight';
  ctx.fillText(turnText, x + 92, barY + 24);
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, banner.life);
  const w = 640, h = 118, x = (VIEW.w - w) / 2, y = 316;
  ctx.fillStyle = 'rgba(5,22,38,0.92)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(banner.title, VIEW.w / 2, y + 54);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText(banner.sub, VIEW.w / 2, y + 88);
  ctx.restore();
}

export function shotDistanceText(stone) {
  const d = distanceToButton(stone);
  return d < 0.3 ? 'right on the button!' : `${d.toFixed(2)} m from the button`;
}
