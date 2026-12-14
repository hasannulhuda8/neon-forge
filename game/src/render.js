// NEON FORGE renderer: foundry board, squad panel, objective/log panel,
// turn-order bar and action bar, all on one 1280x720 canvas. Highlights show
// movement in cyan, attack range in red and skill range in violet, and a
// damage preview follows the cursor so every shot is a readable decision.
import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, MAP, PALETTE, SKILLS } from './config.js';
import { terrainAt, turnOrder, living, shotPreview, dist } from './engine.js';
import { drawUnitSprite, drawPortrait, spriteImage } from './sprites.js';

export const tileCX = x => BOARD_X + x * TILE + TILE / 2;
export const tileCY = y => BOARD_Y + y * TILE + TILE / 2;
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE), y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

// Action-bar buttons, shared with input hit-testing.
export const BUTTONS = [
  { id: 'move',   label: 'MOVE',   key: '1', x: 452, y: 644, w: 118, h: 62 },
  { id: 'attack', label: 'ATTACK', key: '2', x: 578, y: 644, w: 118, h: 62 },
  { id: 'skill',  label: 'SKILL',  key: '3', x: 704, y: 644, w: 150, h: 62 },
  { id: 'wait',   label: 'WAIT',   key: '4', x: 862, y: 644, w: 96,  h: 62 },
  { id: 'end',    label: 'END TURN', key: 'E', x: 966, y: 644, w: 118, h: 62 },
];

const FONT = '"Segoe UI", system-ui, sans-serif';
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function panel(ctx, x, y, w, h, edge = PALETTE.panelEdge) {
  // dark glass: the arena plate glows through, the border carries the status
  ctx.fillStyle = 'rgba(10,18,34,.78)'; ctx.strokeStyle = edge; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 9); ctx.stroke();
}
function hpBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.35 ? color : '#FF3D54';
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * frac), 9, 4); ctx.fill(); }
}

function drawBackdrop(ctx, t) {
  const plate = spriteImage('arena');
  if (plate) { // the painted foundry floor fills the whole frame, dimmed
    ctx.drawImage(plate, 0, 0, W, H);
    ctx.fillStyle = 'rgba(5,9,18,.52)'; ctx.fillRect(0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0B1526'); g.addColorStop(0.55, PALETTE.bg); g.addColorStop(1, '#0A0F1E');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // distant foundry silhouettes, chimneys and a violet reactor glow
  ctx.fillStyle = '#0E1A2E';
  for (const [x, w, h] of [[0, 150, 210], [150, 90, 150], [1020, 120, 190], [1140, 140, 240], [420, 70, 90], [760, 80, 110]])
    ctx.fillRect(x, 300 - h, w, h + 420);
  ctx.fillStyle = 'rgba(255,129,46,.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % W, y = 120 + ((i * 97) % 200);
    ctx.fillRect(x, y, 5, 7);
  }
  const rg = ctx.createRadialGradient(640, 320, 40, 640, 320, 460);
  rg.addColorStop(0, 'rgba(168,85,247,.20)'); rg.addColorStop(1, 'rgba(168,85,247,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,176,46,.8)';
  for (let i = 0; i < 34; i++) { // drifting forge sparks
    const x = (i * 211 + t * (14 + i % 5 * 6)) % W;
    const y = H - ((i * 149 + t * (22 + i % 7 * 5)) % H);
    ctx.globalAlpha = 0.25 + (i % 4) * 0.16;
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
}

function drawTile(ctx, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const code = MAP[y][x];
  // the painted plate is the floor; tiles are a whisper of checker + grid
  ctx.fillStyle = (x + y) % 2 ? 'rgba(16,28,50,.34)' : 'rgba(8,14,28,.18)';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(110,200,240,.30)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(px, py, TILE, 3);
  if (code === '.') { // rivets, conduit seams and scorch marks dress the floor
    ctx.fillStyle = 'rgba(120,170,220,.35)';
    for (const [rx, ry] of [[7, 7], [TILE - 7, 7], [7, TILE - 7], [TILE - 7, TILE - 7]]) {
      ctx.beginPath(); ctx.arc(px + rx, py + ry, 2, 0, Math.PI * 2); ctx.fill();
    }
    if ((x * 7 + y * 13) % 5 === 0) {
      ctx.strokeStyle = 'rgba(39,230,255,.28)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px + 8, py + TILE - 12); ctx.lineTo(px + TILE - 18, py + TILE - 12); ctx.stroke();
    }
    if ((x * 11 + y * 5) % 7 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.ellipse(px + 24, py + 44, 13, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (code === 'C') { // cover: a riveted steel crate stack you can hide behind
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE - 8, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    const cg = ctx.createLinearGradient(px, py + 8, px, py + TILE - 8);
    cg.addColorStop(0, '#46648F'); cg.addColorStop(0.5, '#2A3D5C'); cg.addColorStop(1, '#16263F');
    ctx.fillStyle = cg; ctx.strokeStyle = '#060D18'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px + 8, py + 14, TILE - 16, TILE - 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5B7FA8'; ctx.fillRect(px + 8, py + 14, TILE - 16, 7); // lit top edge
    ctx.strokeStyle = 'rgba(6,13,24,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 8, py + 36); ctx.lineTo(px + TILE - 8, py + 36); ctx.stroke();
    ctx.fillStyle = '#0E2238';
    for (const [rx, ry] of [[14, 20], [TILE - 14, 20], [14, TILE - 14], [TILE - 14, TILE - 14]]) {
      ctx.beginPath(); ctx.arc(px + rx, py + ry, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.shadowColor = '#27E6FF'; ctx.shadowBlur = 8;
    ctx.fillStyle = '#27E6FF';
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 26); ctx.lineTo(px + TILE / 2 + 11, py + 33);
    ctx.lineTo(px + TILE / 2 + 9, py + 50); ctx.lineTo(px + TILE / 2, py + 56);
    ctx.lineTo(px + TILE / 2 - 9, py + 50); ctx.lineTo(px + TILE / 2 - 11, py + 33);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#FFC94D'; ctx.fillRect(px + TILE / 2 - 10, py + 6, 20, 7);
  } else if (code === 'H') { // high platform: raised ledge with a gold chevron
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(px + 6, py + TILE - 12, TILE - 8, 10);
    const hg = ctx.createLinearGradient(px, py, px, py + TILE);
    hg.addColorStop(0, '#35557E'); hg.addColorStop(1, '#1A2C49');
    ctx.fillStyle = hg; ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 14);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(px + 4, py + 4, TILE - 8, 5);
    ctx.strokeStyle = '#FFC94D'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 18);
    ctx.save(); ctx.shadowColor = '#FFC94D'; ctx.shadowBlur = 9;
    ctx.fillStyle = '#FFC94D';
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 14); ctx.lineTo(px + TILE / 2 + 11, py + 30);
    ctx.lineTo(px + TILE / 2 - 11, py + 30); ctx.closePath(); ctx.fill(); ctx.restore();
  } else if (code === 'X') { // molten conduit
    const pulse = 0.75 + Math.sin(t * 3 + x + y) * 0.25;
    const g = ctx.createRadialGradient(px + TILE / 2, py + TILE / 2, 4, px + TILE / 2, py + TILE / 2, TILE / 2);
    g.addColorStop(0, 'rgba(255,214,90,' + pulse + ')');
    g.addColorStop(0.55, 'rgba(255,110,40,.85)'); g.addColorStop(1, 'rgba(140,30,10,.25)');
    ctx.fillStyle = g; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(255,176,46,.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + TILE - 14); ctx.lineTo(px + 26, py + 34); ctx.lineTo(px + 42, py + 44); ctx.lineTo(px + TILE - 12, py + 16);
    ctx.stroke();
  } else if (code === '#') { // machinery block
    ctx.fillStyle = '#1B2A44'; ctx.strokeStyle = '#060D18'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px + 4, py + 8, TILE - 8, TILE - 14, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#24365A'; ctx.fillRect(px + 10, py + 14, TILE - 20, 16);
    ctx.fillStyle = '#FF812E';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 14 + i * 16, py + 38, 9, 5);
    ctx.strokeStyle = '#3D5A86'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + 30, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#27E6FF'; ctx.beginPath(); ctx.arc(px + TILE / 2, py + 30, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawReactor(ctx, st, t) {
  const cx = BOARD_X + 6 * TILE, cy = BOARD_Y + 4 * TILE; // centre of the 2x2
  const pulse = 0.5 + Math.sin(t * 2.4) * 0.5;
  // violet aura pooling on the tiles around the cradle
  const aura = ctx.createRadialGradient(cx, cy + 30, 20, cx, cy + 30, 190);
  aura.addColorStop(0, 'rgba(168,85,247,' + (0.30 + pulse * 0.14) + ')');
  aura.addColorStop(1, 'rgba(168,85,247,0)');
  ctx.fillStyle = aura; ctx.fillRect(cx - 200, cy - 170, 400, 400);
  ctx.strokeStyle = 'rgba(192,132,252,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(BOARD_X + 5 * TILE + 3, BOARD_Y + 3 * TILE + 3, TILE * 2 - 6, TILE * 2 - 6, 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 66, 62, 14, 0, 0, Math.PI * 2); ctx.fill();
  const img = spriteImage('reactor');
  if (img) {
    const h = 216, w = h * img.naturalWidth / img.naturalHeight;
    ctx.save();
    ctx.shadowColor = '#A855F7'; ctx.shadowBlur = 30 + pulse * 22;
    ctx.drawImage(img, cx - w / 2, cy + 72 - h, w, h);
    ctx.restore();
  } else {
    ctx.save();
    ctx.shadowColor = '#A855F7'; ctx.shadowBlur = 34 + pulse * 20;
    const g = ctx.createLinearGradient(cx, cy - 74, cx, cy + 62);
    g.addColorStop(0, '#F3E8FF'); g.addColorStop(0.4, '#C084FC'); g.addColorStop(1, '#6D28D9');
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76); ctx.lineTo(cx + 34, cy - 18); ctx.lineTo(cx + 22, cy + 52);
    ctx.lineTo(cx, cy + 66); ctx.lineTo(cx - 22, cy + 52); ctx.lineTo(cx - 34, cy - 18);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 3; i++) { // orbiting shards
    const a = t * 0.9 + i * 2.09;
    const sx = cx + Math.cos(a) * 64, sy = cy - 22 + Math.sin(a) * 38;
    ctx.fillStyle = '#C084FC';
    ctx.beginPath(); ctx.moveTo(sx, sy - 11); ctx.lineTo(sx + 7, sy + 6); ctx.lineTo(sx - 7, sy + 6);
    ctx.closePath(); ctx.fill();
  }
}

// Label + HP bar drawn after the units (see drawBoard) so a sprite standing
// beside the cradle can never cover the objective's name or its hull.
function drawReactorLabel(ctx, st) {
  // centred a touch west of the cradle so the pill clears a damage-preview
  // card pinned on a target south-east of the reactor
  const cx = BOARD_X + 6 * TILE - 24, cy = BOARD_Y + 4 * TILE;
  const frac = st.reactorHp / st.reactorMax;
  ctx.fillStyle = 'rgba(8,13,24,.72)';
  ctx.beginPath(); ctx.roundRect(cx - 88, cy + 64, 176, 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(192,132,252,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'LAST REACTOR ' + st.reactorHp + '/' + st.reactorMax, cx, cy + 80, 13, '#E9D5FF', 'center', 900);
  hpBar(ctx, cx - 56, cy + 90, 112, frac, '#A855F7');
}

function highlightTile(ctx, x, y, fill, edge) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2.5; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); }
}

// --- monster grounding -------------------------------------------------------
// Painted siege sprites must sit IN the arena, not on it: a soft offset
// shadow pool, dark ambient occlusion where feet/claws/thrusters meet the
// tile, a whisper of dust and ember light around the contact points, and a
// few floor streaks drawn back over the feet for depth. No flat drop shadow.
function softPool(ctx, cx, cy, rx, ry, color, alpha) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
  g.addColorStop(0, color.replace('A', alpha));
  g.addColorStop(0.62, color.replace('A', alpha * 0.55));
  g.addColorStop(1, color.replace('A', 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
const GROUNDING = {
  // rx/ry/alpha: shadow pool; contacts: x offsets of feet/claws on the tile
  titan: { rx: 56, ry: 14, alpha: 0.66, contacts: [-34, -14, 16, 36], dust: 7, hover: 0 },
  crab:  { rx: 46, ry: 12, alpha: 0.58, contacts: [-34, -17, 6, 27], dust: 6, hover: 0 },
  drone: { rx: 36, ry: 9,  alpha: 0.36, contacts: [-16, 14], dust: 3, hover: 1 },
};
function drawMonsterGrounding(ctx, u, cx, feet, t) {
  const p = GROUNDING[u.kind] || { rx: 40, ry: 11, alpha: 0.52, contacts: [-22, 20], dust: 5, hover: 0 };
  const seed = u.id * 37.7;
  // main shadow pool, offset away from the reactor light (east monsters
  // throw west and vice versa), softer and lower for the hovering drone
  const dir = cx < BOARD_X + 6 * TILE ? 1 : -1;
  softPool(ctx, cx + dir * 7, feet - 1 + p.hover * 3, p.rx, p.ry, 'rgba(2,4,10,A)', p.alpha);
  softPool(ctx, cx + dir * 4, feet - 3, p.rx * 0.62, p.ry * 0.72, 'rgba(0,0,0,A)', p.alpha * 0.75);
  // warm bounce off the floor under the hull — ties sprite to tile colour
  softPool(ctx, cx, feet - 2, p.rx * 0.8, p.ry * 0.8, 'rgba(255,110,46,A)', p.hover ? 0.10 : 0.13);
  // ambient occlusion exactly at each contact point
  for (const ox of p.contacts)
    softPool(ctx, cx + ox, feet - 3, u.boss ? 17 : 13, 5.5, 'rgba(0,0,0,A)', p.hover ? 0.34 : 0.62);
  // settled dust + a few drifting embers around the feet (deterministic)
  for (let i = 0; i < p.dust; i++) {
    const a = seed + i * 2.399;
    const dx = Math.cos(a) * p.rx * (0.55 + (i % 3) * 0.22);
    const dy = Math.sin(a * 1.7) * 3 - 2;
    softPool(ctx, cx + dx, feet + dy, 9 + (i % 3) * 4, 3.4, 'rgba(196,168,138,A)', 0.10);
    if (i % 2 === 0) {
      const ex = cx + dx * 0.8, ey = feet - 4 - ((t * 9 + i * 7 + seed) % 16);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#FFB02E'; ctx.fillRect(ex, ey, 2, 2);
      ctx.globalAlpha = 1;
    }
  }
  if (p.hover) { // thruster wash: a faint hot reflection under the drone
    softPool(ctx, cx, feet - 4, 24, 6, 'rgba(255,129,46,A)', 0.16 + Math.sin(t * 6 + seed) * 0.04);
  }
}
// Drawn back OVER the sprite's lowest pixels: floor streaks, scorch and
// hazard glints in front of the feet, so the monster has depth in the tile.
function drawMonsterForeground(ctx, u, cx, feet, t) {
  const p = GROUNDING[u.kind] || { rx: 40, contacts: [-22, 20], hover: 0 };
  const seed = u.id * 37.7;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 1.93;
    const x0 = cx + Math.cos(a) * p.rx * 0.85;
    const y0 = feet - 1 - (i % 2) * 2;
    ctx.strokeStyle = i % 2 ? 'rgba(10,16,30,.55)' : 'rgba(255,140,60,.20)';
    ctx.lineWidth = i % 2 ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(x0 - 13, y0); ctx.lineTo(x0 + 13, y0 - 2); ctx.stroke();
  }
  if (!p.hover) for (const ox of p.contacts) // grit kicked up over the toes
    softPool(ctx, cx + ox + 3, feet - 2, 10, 3.6, 'rgba(24,20,26,A)', 0.42);
  ctx.restore();
}

function drawBoard(ctx, st, ui, t) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 28;
  ctx.fillStyle = '#0D1626';
  ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  ctx.restore();
  const plate = spriteImage('arena');
  if (plate) ctx.drawImage(plate, BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
  ctx.strokeStyle = '#3D6A9E'; ctx.lineWidth = 2.5;
  ctx.strokeRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (MAP[y][x] !== 'R') drawTile(ctx, x, y, t);
  // attack-range wash first, then movement, then skill targets
  if (ui.rangeTiles) for (const { x, y } of ui.rangeTiles) highlightTile(ctx, x, y, 'rgba(255,61,84,.22)', 'rgba(255,61,84,.7)');
  if (ui.moveTiles) for (const { x, y } of ui.moveTiles.values()) {
    highlightTile(ctx, x, y, 'rgba(39,230,255,.30)', 'rgba(39,230,255,.65)');
    ctx.fillStyle = 'rgba(190,250,255,.95)';
    ctx.beginPath(); ctx.arc(tileCX(x), tileCY(y), 4.5, 0, Math.PI * 2); ctx.fill();
  }
  if (ui.skillTiles) for (const { x, y } of ui.skillTiles) highlightTile(ctx, x, y, 'rgba(168,85,247,.22)', '#A855F7');
  drawReactor(ctx, st, t);
  if (ui.path && ui.path.length) { // dashed route preview to the hovered tile
    ctx.save();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([2, 11]); ctx.shadowColor = '#27E6FF'; ctx.shadowBlur = 8;
    ctx.beginPath();
    ui.path.forEach((p, i) => i ? ctx.lineTo(tileCX(p.x), tileCY(p.y)) : ctx.moveTo(tileCX(p.x), tileCY(p.y)));
    ctx.stroke(); ctx.restore();
    const end = ui.path[ui.path.length - 1];
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(tileCX(end.x), tileCY(end.y), 7, 0, Math.PI * 2); ctx.fill();
  }
  if (ui.cursor) {
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + ui.cursor.x * TILE + 2, BOARD_Y + ui.cursor.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // units, back row first so fronts overlap correctly
  const sorted = [...st.units].filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = tileCX(u.px), feet = tileCY(u.py) + TILE / 2 - 4;
    if (u.side === 'enemy') drawMonsterGrounding(ctx, u, cx, feet, t);
    else {
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath(); ctx.ellipse(cx, feet - 2, u.boss ? 40 : 28, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (ui.selected === u) {
      const bx = BOARD_X + u.x * TILE, by = BOARD_Y + u.y * TILE;
      ctx.strokeStyle = PALETTE.player; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const [ox, oy, dx, dy] of [[3, 3, 1, 1], [TILE - 3, 3, -1, 1], [3, TILE - 3, 1, -1], [TILE - 3, TILE - 3, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(bx + ox + dx * 16, by + oy); ctx.lineTo(bx + ox, by + oy);
        ctx.lineTo(bx + ox, by + oy + dy * 16); ctx.stroke();
      }
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, feet - 2, 34, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath(); ctx.moveTo(cx - 8, feet - 104 + Math.sin(t * 4) * 3);
      ctx.lineTo(cx + 8, feet - 104 + Math.sin(t * 4) * 3); ctx.lineTo(cx, feet - 92 + Math.sin(t * 4) * 3);
      ctx.closePath(); ctx.fill();
    }
    if (u.side === 'enemy' && ui.intent && ui.intent.has(u.id)) { // can kill next turn
      ctx.fillStyle = '#FF3D54';
      ctx.beginPath(); ctx.arc(cx + 26, feet - 88, 11, 0, Math.PI * 2); ctx.fill();
      text(ctx, '!', cx + 26, feet - 87, 15, '#FFFFFF', 'center', 900);
    }
    let groundOpts = null;
    if (u.side === 'enemy') {
      // rim from the reactor, or squad cyan when a mecha is right beside it
      const nearSquad = st.units.some(o => o.alive && o.side === 'player' && dist(o, u) <= 2);
      const west = cx > BOARD_X + 6 * TILE; // reactor light hits this flank
      groundOpts = { ground: true, rimDx: west ? -2.5 : 2.5,
                     rim: nearSquad ? 'rgba(39,230,255,.55)' : 'rgba(192,132,252,.60)' };
    }
    drawUnitSprite(ctx, u.kind, cx, feet, u.boss ? 132 : 100, u.side === 'enemy', t + u.id, u.flash, groundOpts);
    if (u.side === 'enemy') drawMonsterForeground(ctx, u, cx, feet, t);
    if (u.stunned > 0) text(ctx, 'STUNNED', cx, feet - 84, 12, '#C084FC', 'center', 900);
    if (u.overcharged) text(ctx, 'OVERCHARGED', cx, feet - 84, 11, '#FFC94D', 'center', 900);
    // HP bar + numbers + AP pips
    const bw = u.boss ? 76 : 58;
    hpBar(ctx, cx - bw / 2, feet + 3, bw, u.hp / u.maxHp, u.side === 'player' ? PALETTE.player : PALETTE.enemy);
    text(ctx, u.hp + '', cx, feet + 17, 12, '#FFFFFF', 'center', 800);
    if (u.side === 'player' && st.phase === 'player') {
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i < u.ap ? '#FFC94D' : 'rgba(255,255,255,.22)';
        ctx.beginPath(); ctx.arc(cx - bw / 2 - 9, feet - 8 + i * 13, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // projectiles, particles, floating combat text
  for (const p of ui.projectiles) {
    ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 16;
    ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.restore();
  }
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.text, f.x, f.y, f.size, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  if (ui.preview) drawPreview(ctx, ui.preview);
  // topmost board layer: the label pill may touch a preview card's edge but
  // never its text, and no sprite or card can hide the reactor's hull
  drawReactorLabel(ctx, st);
}

function drawPreview(ctx, pv) {
  // big combat readout pinned near the target: hit %, damage, KILL
  const w = 272, h = pv.lines.length * 24 + 42;
  const x = Math.min(W - w - 8, Math.max(8, pv.x + 22));
  const y = Math.min(H - h - 8, Math.max(52, pv.y - h - 18));
  panel(ctx, x, y, w, h, pv.kills ? '#FF3D54' : '#FFC94D');
  text(ctx, pv.title, x + 14, y + 20, pv.kills ? 14 : 15.5, '#FFFFFF', 'left', 900);
  pv.lines.forEach((ln, i) => text(ctx, ln, x + 14, y + 48 + i * 24, i === 0 ? 16 : 13.5,
    i === 0 ? '#FFC94D' : PALETTE.text, 'left', i === 0 ? 900 : 700));
  if (pv.kills) {
    ctx.save(); ctx.shadowColor = '#FF3D54'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#FF3D54';
    ctx.beginPath(); ctx.roundRect(x + w - 66, y + 8, 54, 26, 6); ctx.fill(); ctx.restore();
    text(ctx, 'KILL', x + w - 39, y + 21, 15, '#FFFFFF', 'center', 900);
  }
}

function drawTopBar(ctx, st, ui, t) {
  panel(ctx, 8, 6, W - 16, 40, PALETTE.panelEdge);
  text(ctx, 'NEON FORGE', 22, 26, 21, PALETTE.player, 'left', 900);
  text(ctx, 'Siege of the Last Reactor', 168, 27, 13, PALETTE.muted, 'left', 600);
  // turn order: every living unit by speed, active side lit
  const order = turnOrder(st);
  const startX = 470;
  text(ctx, 'TURN ORDER', startX - 12, 26, 11, PALETTE.muted, 'right', 800);
  order.forEach((u, i) => {
    const cx = startX + 22 + i * 46;
    const active = (st.phase === 'player' && u.side === 'player' && u.ap > 0) ||
                   (st.phase === 'enemy' && ui.acting === u);
    if (active) { ctx.fillStyle = 'rgba(255,201,77,.25)'; ctx.beginPath(); ctx.arc(cx, 26, 20, 0, Math.PI * 2); ctx.fill(); }
    drawPortrait(ctx, u.kind, cx, 26, 16, u.side === 'enemy', t);
    if (u.side === 'player' && u.ap === 0 && st.phase === 'player') {
      ctx.fillStyle = 'rgba(8,13,24,.55)'; ctx.beginPath(); ctx.arc(cx, 26, 16, 0, Math.PI * 2); ctx.fill();
    }
  });
  const phase = st.phase === 'player' ? 'YOUR TURN' : st.phase === 'enemy' ? 'ENEMY TURN' : st.phase.toUpperCase();
  text(ctx, 'ROUND ' + st.round, W - 150, 26, 15, '#FFFFFF', 'right', 800);
  text(ctx, phase, W - 24, 26, 15, st.phase === 'player' ? PALETTE.player : PALETTE.enemy, 'right', 900);
}

function drawSquadPanel(ctx, st, ui, t) {
  panel(ctx, 8, 54, 208, 576);
  text(ctx, 'FORGE SQUAD', 22, 76, 15, PALETTE.player, 'left', 900);
  living(st, 'player').concat(st.units.filter(u => u.side === 'player' && !u.alive)).forEach((u, i) => {
    const y = 96 + i * 128;
    const sel = ui.selected === u;
    panel(ctx, 16, y, 192, 118, sel ? PALETTE.player : PALETTE.panelEdge);
    if (!u.alive) ctx.globalAlpha = 0.45;
    drawPortrait(ctx, u.kind, 52, y + 42, 30, false, t);
    text(ctx, u.name, 92, y + 26, 15, '#FFFFFF', 'left', 800);
    text(ctx, u.role + ' · MV ' + u.move + ' · RG ' + u.range, 92, y + 46, 11.5, PALETTE.muted, 'left', 600);
    hpBar(ctx, 92, y + 56, 104, u.hp / u.maxHp, PALETTE.player);
    text(ctx, u.hp + '/' + u.maxHp, 92, y + 76, 12, '#FFFFFF', 'left', 800);
    for (let a = 0; a < 2; a++) {
      ctx.fillStyle = a < u.ap ? '#FFC94D' : 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.arc(150 + a * 18, y + 76, 6, 0, Math.PI * 2); ctx.fill();
    }
    const skill = SKILLS[u.skill];
    text(ctx, '✦ ' + skill.label + (u.cd > 0 ? '  (cd ' + u.cd + ')' : '  READY'), 26, y + 100, 12.5,
         u.cd > 0 ? PALETTE.muted : '#C084FC', 'left', 800);
    ctx.globalAlpha = 1;
  });
}

function drawObjectivePanel(ctx, st, ui, t) {
  panel(ctx, 1064, 54, 208, 576);
  text(ctx, 'OBJECTIVE', 1078, 76, 15, '#C084FC', 'left', 900);
  text(ctx, 'DEFEND THE', 1078, 100, 17, '#FFFFFF', 'left', 900);
  text(ctx, 'LAST REACTOR', 1078, 122, 17, '#C084FC', 'left', 900);
  const foes = living(st, 'enemy');
  text(ctx, 'Siege machines left: ' + foes.length, 1078, 144, 13, PALETTE.enemy, 'left', 800);
  text(ctx, 'Reactor hull', 1078, 170, 12, PALETTE.muted, 'left', 700);
  hpBar(ctx, 1078, 180, 180, st.reactorHp / st.reactorMax, '#A855F7');
  text(ctx, st.reactorHp + ' / ' + st.reactorMax, 1258, 170, 12, '#E9D5FF', 'right', 800);
  // enemy roster with HP, boss marked
  foes.forEach((u, i) => {
    const y = 210 + i * 44;
    drawPortrait(ctx, u.kind, 1096, y + 14, 15, true, t);
    text(ctx, u.name + (u.boss ? ' ★' : ''), 1118, y + 8, 12.5, '#FFFFFF', 'left', 700);
    hpBar(ctx, 1118, y + 18, 128, u.hp / u.maxHp, PALETTE.enemy);
    text(ctx, u.hp + '', 1252, y + 8, 12, '#FFFFFF', 'right', 800);
  });
  const logY = 210 + Math.max(foes.length, 1) * 44 + 14;
  text(ctx, 'COMBAT LOG', 1078, logY, 13, PALETTE.player, 'left', 900);
  ctx.font = '600 12px ' + FONT; ctx.textAlign = 'left';
  let ly = logY + 22;
  for (const line of st.log.slice(0, 9)) {
    const words = line.split(' '); let row = '';
    for (const w of words) {
      if (ctx.measureText(row + ' ' + w).width > 180 && row) {
        text(ctx, row, 1078, ly, 12, PALETTE.muted, 'left', 600); ly += 16; row = w;
        if (ly > 618) break;
      } else row = row ? row + ' ' + w : w;
    }
    if (ly > 618) break;
    text(ctx, row, 1078, ly, 12, PALETTE.muted, 'left', 600); ly += 19;
    if (ly > 618) break;
  }
}

function drawActionIcon(ctx, id, cx, cy, color, skillId) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (id === 'move') { // boot-arrow: chevrons
    for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx - 12 + i * 11, cy - 9); ctx.lineTo(cx - 2 + i * 11, cy);
      ctx.lineTo(cx - 12 + i * 11, cy + 9); ctx.stroke();
    }
  } else if (id === 'attack') { // crosshair
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy); ctx.lineTo(cx - 6, cy); ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 15, cy);
    ctx.moveTo(cx, cy - 15); ctx.lineTo(cx, cy - 6); ctx.moveTo(cx, cy + 6); ctx.lineTo(cx, cy + 15);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'skill') {
    if (skillId === 'dash') { ctx.beginPath(); ctx.moveTo(cx + 3, cy - 14); ctx.lineTo(cx - 8, cy + 2); ctx.lineTo(cx - 1, cy + 2); ctx.lineTo(cx - 3, cy + 14); ctx.lineTo(cx + 9, cy - 3); ctx.lineTo(cx + 1, cy - 3); ctx.closePath(); ctx.fill(); }
    else if (skillId === 'emp') { ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill(); for (const r of [10, 15]) { ctx.beginPath(); ctx.arc(cx, cy, r, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); } }
    else if (skillId === 'repair') { ctx.fillRect(cx - 3.5, cy - 13, 7, 26); ctx.fillRect(cx - 13, cy - 3.5, 26, 7); }
    else { ctx.beginPath(); ctx.moveTo(cx, cy - 14); ctx.lineTo(cx + 11, cy + 10); ctx.lineTo(cx - 11, cy + 10); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy + 2, 3.4, 0, Math.PI * 2); ctx.fill(); }
  } else if (id === 'wait') { // hourglass
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 12); ctx.lineTo(cx + 9, cy - 12); ctx.lineTo(cx - 9, cy + 12);
    ctx.lineTo(cx + 9, cy + 12); ctx.closePath(); ctx.stroke();
  } else { // end turn flag
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 14); ctx.lineTo(cx - 8, cy + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 14); ctx.lineTo(cx + 13, cy - 8); ctx.lineTo(cx - 8, cy - 2); ctx.closePath(); ctx.fill();
  }
}

function drawActionBar(ctx, st, ui, t) {
  panel(ctx, 8, 638, W - 16, 76);
  const u = ui.selected;
  if (u && u.side === 'player') {
    drawPortrait(ctx, u.kind, 52, 676, 28, false, t);
    text(ctx, u.name, 92, 662, 16, '#FFFFFF', 'left', 800);
    text(ctx, 'HP ' + u.hp + '/' + u.maxHp + ' · AP ' + u.ap + ' · DMG ' + (u.dmg + (u.overcharged ? 6 : 0)), 92, 684, 12.5, PALETTE.muted, 'left', 700);
    text(ctx, ui.hint || '', 92, 702, 12, '#FFC94D', 'left', 700);
  } else {
    text(ctx, ui.hint || 'Select a mecha', 24, 676, 15, '#FFC94D', 'left', 800);
  }
  for (const b of BUTTONS) {
    const enabled = ui.buttons[b.id];
    const active = ui.mode === b.id;
    ctx.fillStyle = active ? '#16405E' : enabled ? '#16283F' : '#101A2C';
    ctx.strokeStyle = active ? PALETTE.player : enabled ? '#35557E' : '#22344F';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.stroke();
    const color = enabled ? (b.id === 'attack' ? '#FF8A9A' : b.id === 'skill' ? '#C084FC' : PALETTE.player) : '#54687F';
    drawActionIcon(ctx, b.id, b.x + 26, b.y + 24, color, u && u.skill);
    const label = b.id === 'skill' && u ? SKILLS[u.skill].label.toUpperCase() : b.label;
    text(ctx, label, b.x + 46, b.y + 24, b.w > 130 ? 14 : 13, enabled ? '#FFFFFF' : '#54687F', 'left', 800);
    text(ctx, '[' + b.key + ']', b.x + b.w - 10, b.y + 48, 11, PALETTE.muted, 'right', 700);
    if (b.id === 'skill' && u && u.cd > 0) text(ctx, 'cd ' + u.cd, b.x + 46, b.y + 48, 11.5, PALETTE.muted, 'left', 700);
  }
  text(ctx, 'Tab unit · Arrows+Enter · R restart', 1256, 702, 11, PALETTE.muted, 'right', 600);
}

function drawTitle(ctx, st, ui, t) {
  drawBoard(ctx, st, { ...ui, selected: null, moveTiles: null, rangeTiles: null, skillTiles: null, preview: null, cursor: null }, t);
  ctx.fillStyle = 'rgba(5,9,18,.74)'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  ctx.save(); ctx.shadowColor = PALETTE.player; ctx.shadowBlur = 30;
  text(ctx, 'NEON FORGE', cx, 196, 84, '#EFFFFF', 'center', 900); ctx.restore();
  text(ctx, 'SIEGE OF THE LAST REACTOR', cx, 252, 26, '#C084FC', 'center', 800);
  text(ctx, 'Four mecha. One reactor. A siege force at the wall.', cx, 296, 18, '#FFFFFF', 'center', 600);
  text(ctx, 'Move on cyan · shoot inside the red range · cover, high ground and molten', cx, 336, 15, PALETTE.muted, 'center', 600);
  text(ctx, 'conduits change every shot. Skills: Dash, Overcharge, EMP, Repair Pulse.', cx, 360, 15, PALETTE.muted, 'center', 600);
  // the squad, large
  const kinds = ['volthound', 'aegis', 'mantis', 'beetle'];
  kinds.forEach((k, i) => drawUnitSprite(ctx, k, cx - 270 + i * 180, 540, 150, false, t + i));
  const pulse = 0.75 + Math.sin(t * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO DEFEND THE FORGE', cx, 606, 20, '#FFC94D', 'center', 900);
  ctx.globalAlpha = 1;
  if (ui.best) text(ctx, ui.best, cx, 642, 14, PALETTE.muted, 'center', 700);
}

function drawEnd(ctx, st, ui, t) {
  const won = st.phase === 'won';
  ctx.fillStyle = won ? 'rgba(6,20,26,.68)' : 'rgba(26,6,12,.72)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  ctx.save(); ctx.shadowColor = won ? PALETTE.player : PALETTE.enemy; ctx.shadowBlur = 28;
  text(ctx, won ? 'THE FORGE HOLDS' : 'THE FORGE GOES DARK', cx, 238, 58, '#FFFFFF', 'center', 900);
  ctx.restore();
  text(ctx, won ? 'The siege is broken and the reactor still burns violet.'
                : 'The siege machines roll over the foundry floor.', cx, 292, 18, '#FFFFFF', 'center', 600);
  const survivors = living(st, 'player').length;
  text(ctx, 'Rounds: ' + st.round + '   ·   Machines wrecked: ' + st.kills + '   ·   Mecha standing: ' + survivors +
            '   ·   Reactor: ' + st.reactorHp + '/' + st.reactorMax, cx, 340, 17, '#FFC94D', 'center', 800);
  living(st, 'player').forEach((u, i, arr) =>
    drawUnitSprite(ctx, u.kind, cx - (arr.length - 1) * 90 + i * 180, 520, 140, false, t + i));
  text(ctx, won ? 'ENTER — face Siege ' + (st.siege + 1) + ' (stronger machines)      R — replay this siege'
                : 'ENTER or R — defend the forge again', cx, 596, 18, '#FFFFFF', 'center', 800);
}

export function render(ctx, st, ui, t) {
  drawBackdrop(ctx, t);
  if (ui.screen === 'title') { drawTitle(ctx, st, ui, t); return; }
  drawTopBar(ctx, st, ui, t);
  drawSquadPanel(ctx, st, ui, t);
  drawObjectivePanel(ctx, st, ui, t);
  drawBoard(ctx, st, ui, t);
  drawActionBar(ctx, st, ui, t);
  if (st.phase === 'won' || st.phase === 'lost') drawEnd(ctx, st, ui, t);
}

export { shotPreview, dist, terrainAt };
