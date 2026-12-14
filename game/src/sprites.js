// NEON FORGE unit art: seven hand-painted mecha sprites (assets/*.png, one
// unmistakable silhouette per class — hound, shield-walker, mantis, beetle,
// crab, drone and the obsidian titan) plus the violet reactor and the arena
// plate. Cyan forge machines face right, red-orange siege machines face
// left. The vector painters below remain as the instant fallback while the
// painted sprites load, so the board is never blank.

function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function poly(ctx, pts, fill, stroke = 'rgba(4,10,20,.85)', lw = 2) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function circ(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function glowDot(ctx, x, y, r, color) {
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 12;
  circ(ctx, x, y, r, '#FFFFFF'); circ(ctx, x, y, r * 0.75, color); ctx.restore();
}
function leg(ctx, x, y, len, w, color, bend = 6) {
  poly(ctx, [[x - w, y], [x + w, y], [x + w + bend, y + len * 0.55], [x + w + bend + 3, y + len],
             [x - w + bend - 2, y + len], [x - w + bend, y + len * 0.55]], color);
}

// Each painter draws inside a 100x100 box, feet at y=96, facing +x.
const PAINTERS = {
  volthound(ctx, t) { // quadruped robot dog, lightning-coil spine, fanged jaw
    const body = grad(ctx, 0, 30, 0, 75, [[0, '#7DF3FF'], [0.45, '#27E6FF'], [1, '#0B6E8C']]);
    leg(ctx, 26, 62, 34, 5, '#0B4A63', -4); leg(ctx, 40, 64, 32, 5, '#0E7C9B', 3);
    leg(ctx, 68, 64, 32, 5, '#0B4A63', -3); leg(ctx, 80, 62, 34, 5, '#0E7C9B', 4);
    poly(ctx, [[16, 52], [30, 36], [66, 32], [84, 44], [82, 62], [60, 70], [30, 68], [16, 62]], body);
    poly(ctx, [[30, 40], [62, 36], [74, 46], [40, 52], [28, 50]], 'rgba(255,255,255,.35)', null);
    for (let i = 0; i < 4; i++) { // coil spine arcs
      ctx.beginPath(); ctx.arc(36 + i * 11, 34 - Math.sin(t * 3 + i) * 1.5, 7, Math.PI, 0);
      ctx.strokeStyle = '#BFF6FF'; ctx.lineWidth = 3; ctx.stroke();
      glowDot(ctx, 36 + i * 11, 26, 2.6, '#27E6FF');
    }
    poly(ctx, [[72, 30], [92, 34], [100, 44], [98, 56], [82, 60], [70, 50]], grad(ctx, 70, 30, 100, 60, [[0, '#A5F7FF'], [1, '#1288AD']])); // head
    poly(ctx, [[84, 56], [99, 54], [95, 65], [84, 64]], '#08384D'); // jaw
    for (let i = 0; i < 4; i++) poly(ctx, [[85 + i * 4, 56], [87.5 + i * 4, 56], [86 + i * 4, 62]], '#EFFFFF', null);
    poly(ctx, [[74, 32], [64, 14], [80, 22]], '#0E7C9B'); // ear fin
    poly(ctx, [[84, 30], [82, 16], [90, 24]], '#27E6FF');
    glowDot(ctx, 90, 43, 4, '#FFE45E');
    circ(ctx, 98, 50, 2.6, '#06283A'); // nose
    ctx.beginPath(); ctx.moveTo(16, 50); ctx.quadraticCurveTo(2, 38 + Math.sin(t * 4) * 4, 6, 22);
    ctx.strokeStyle = '#27E6FF'; ctx.lineWidth = 4; ctx.stroke();
    glowDot(ctx, 6, 20, 3.6, '#27E6FF');
    circ(ctx, 52, 54, 7, '#08384D', '#7DF3FF'); glowDot(ctx, 52, 54, 3.6, '#27E6FF');
  },
  aegis(ctx, t) { // bulky walker behind a tower shield, shoulder cannon
    const armor = grad(ctx, 0, 10, 0, 96, [[0, '#8FF5FF'], [0.4, '#27C4E6'], [1, '#0B5E7C']]);
    leg(ctx, 34, 66, 30, 8, '#0B4A63', -3); leg(ctx, 56, 66, 30, 8, '#0E7C9B', 3);
    poly(ctx, [[26, 34], [58, 28], [66, 52], [60, 72], [30, 72], [22, 52]], armor);
    poly(ctx, [[30, 36], [56, 32], [58, 44], [32, 46]], 'rgba(255,255,255,.35)', null);
    circ(ctx, 44, 24, 11, grad(ctx, 33, 13, 55, 35, [[0, '#C9FAFF'], [1, '#1288AD']]), 'rgba(4,10,20,.85)');
    poly(ctx, [[36, 22], [54, 22], [52, 28], [38, 28]], '#06283A', null);
    glowDot(ctx, 46, 25, 3, '#27E6FF');
    poly(ctx, [[52, 14], [92, 8], [94, 16], [56, 22]], '#0B4A63'); // cannon
    circ(ctx, 93, 12, 5, '#06283A', '#27E6FF'); glowDot(ctx, 93, 12, 2.4, '#FFC94D');
    const shield = grad(ctx, 62, 18, 96, 92, [[0, '#BFF6FF'], [0.35, '#27E6FF'], [1, '#0A5E80']]);
    poly(ctx, [[66, 20], [92, 26], [90, 78], [78, 94], [66, 80]], shield);
    poly(ctx, [[72, 28], [86, 32], [84, 72], [77, 84], [72, 72]], 'rgba(6,40,58,.45)', null);
    ctx.save(); ctx.shadowColor = '#27E6FF'; ctx.shadowBlur = 14;
    poly(ctx, [[79, 38], [84, 52], [79, 68], [74, 52]], '#EFFFFF', null); ctx.restore();
    poly(ctx, [[20, 40], [8, 58], [16, 64], [26, 52]], '#0E7C9B'); // rear arm
    glowDot(ctx, 44, 56, 4, '#27E6FF');
  },
  mantis(ctx, t) { // sleek insectoid lancer, twin pulse blades, folded wings
    const shell = grad(ctx, 0, 8, 0, 96, [[0, '#A5F7FF'], [0.45, '#27E6FF'], [1, '#5B4BD6']]);
    leg(ctx, 38, 62, 34, 4, '#2A2A72', -8); leg(ctx, 52, 64, 32, 4, '#3D3DA8', 6);
    poly(ctx, [[30, 58], [14, 84], [22, 88], [38, 66]], '#2A2A72');
    poly(ctx, [[34, 30], [58, 22], [66, 44], [56, 68], [38, 66], [30, 48]], shell);
    poly(ctx, [[12, 18], [40, 30], [34, 52], [10, 44]], 'rgba(124,92,255,.55)'); // wing
    poly(ctx, [[16, 8], [44, 24], [38, 40], [14, 30]], 'rgba(165,247,255,.5)');
    circ(ctx, 60, 20, 10, grad(ctx, 50, 10, 70, 30, [[0, '#E6FDFF'], [1, '#1288AD']]), 'rgba(4,10,20,.85)');
    poly(ctx, [[54, 12], [46, 0], [58, 6]], '#7C5CFF'); poly(ctx, [[64, 11], [62, -2], [70, 8]], '#7C5CFF');
    glowDot(ctx, 64, 20, 3.6, '#FFE45E'); glowDot(ctx, 56, 22, 2.6, '#FF3D9E');
    const flick = Math.sin(t * 5) * 2;
    poly(ctx, [[60, 42], [98, 30 + flick], [100, 36 + flick], [64, 52]], grad(ctx, 60, 30, 100, 50, [[0, '#EFFFFF'], [1, '#27E6FF']])); // blade
    poly(ctx, [[56, 56], [90, 66 - flick], [88, 72 - flick], [54, 64]], grad(ctx, 54, 56, 90, 72, [[0, '#C9FAFF'], [1, '#7C5CFF']]));
    glowDot(ctx, 47, 46, 4.2, '#B68CFF');
    poly(ctx, [[36, 34], [54, 28], [56, 38], [38, 42]], 'rgba(255,255,255,.4)', null);
  },
  beetle(ctx, t) { // round forge beetle, furnace chimney, repair arms
    const dome = grad(ctx, 0, 22, 0, 88, [[0, '#9DF3FF'], [0.4, '#27C4E6'], [1, '#0B5E7C']]);
    leg(ctx, 28, 72, 24, 6, '#0B4A63', -4); leg(ctx, 48, 76, 20, 6, '#0E7C9B', 2); leg(ctx, 68, 72, 24, 6, '#0B4A63', 5);
    ctx.beginPath(); ctx.arc(50, 62, 34, Math.PI, 0); ctx.lineTo(84, 78); ctx.lineTo(16, 78); ctx.closePath();
    ctx.fillStyle = dome; ctx.fill(); ctx.strokeStyle = 'rgba(4,10,20,.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 62, 34, Math.PI * 1.08, Math.PI * 1.55);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 6; ctx.stroke();
    poly(ctx, [[50, 28], [50, 78], [56, 78], [56, 32]], 'rgba(6,40,58,.35)', null); // shell seam
    for (const [x, y] of [[34, 46], [68, 44], [40, 62], [64, 62]]) circ(ctx, x, y, 3, '#08384D', '#7DF3FF');
    poly(ctx, [[30, 34], [38, 34], [40, 12], [32, 12]], '#0B4A63'); // chimney
    circ(ctx, 36, 10, 6, '#06283A', '#FFB02E');
    glowDot(ctx, 36, 10 - Math.sin(t * 6) * 1.5, 3.4, '#FFB02E');
    circ(ctx, 50, 58, 11, '#3A1C05', '#FFB02E');
    glowDot(ctx, 50, 58, 6, '#FF812E'); // furnace heart
    poly(ctx, [[80, 58], [96, 48], [99, 54], [84, 66]], '#0E7C9B'); // repair arm
    circ(ctx, 97, 51, 4.5, '#08384D', '#27E6FF'); glowDot(ctx, 97, 51, 2.4, '#7DF3FF');
    poly(ctx, [[78, 70], [92, 76], [90, 82], [76, 78]], '#0B4A63');
    glowDot(ctx, 76, 52, 3.2, '#FFE45E'); glowDot(ctx, 84, 60, 2.6, '#FFE45E');
  },
  crab(ctx, t) { // spiky crusher crab, giant claws (drawn facing +x, flipped in play)
    const shell = grad(ctx, 0, 24, 0, 88, [[0, '#FFB02E'], [0.45, '#FF5A3C'], [1, '#8C1428']]);
    for (let i = 0; i < 3; i++) {
      poly(ctx, [[30 + i * 12, 70], [16 + i * 10, 92], [24 + i * 10, 95], [38 + i * 12, 76]], '#5E0D1C');
      poly(ctx, [[62 + i * 8, 72], [72 + i * 8, 94], [80 + i * 8, 92], [70 + i * 8, 74]], '#7A1224');
    }
    ctx.beginPath(); ctx.ellipse(50, 56, 36, 26, 0, 0, Math.PI * 2);
    ctx.fillStyle = shell; ctx.fill(); ctx.strokeStyle = 'rgba(20,4,8,.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i < 5; i++) poly(ctx, [[26 + i * 12, 38], [31 + i * 12, 20 - (i % 2) * 5], [37 + i * 12, 38]], '#FF812E');
    ctx.beginPath(); ctx.ellipse(42, 46, 22, 12, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
    const snap = Math.sin(t * 3.2) * 3;
    poly(ctx, [[76, 44], [98, 30 + snap], [100, 42 + snap], [86, 52]], grad(ctx, 76, 30, 100, 54, [[0, '#FFD166'], [1, '#FF3D54']])); // top claw
    poly(ctx, [[78, 58], [98, 66 - snap], [94, 76 - snap], [78, 68]], grad(ctx, 78, 56, 98, 76, [[0, '#FF812E'], [1, '#C2183A']])); // bottom claw
    poly(ctx, [[14, 50], [2, 40], [0, 50], [12, 60]], '#C2183A');
    ctx.strokeStyle = '#5E0D1C'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(66, 36); ctx.lineTo(72, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(56, 34); ctx.lineTo(58, 20); ctx.stroke();
    glowDot(ctx, 73, 20, 4, '#FFE45E'); glowDot(ctx, 58, 18, 3.4, '#FFE45E');
    glowDot(ctx, 50, 58, 5, '#FF3D54');
  },
  drone(ctx, t) { // hovering pyro drone, rotor ring, flamethrower nozzle
    const bob = Math.sin(t * 4) * 3;
    ctx.save(); ctx.translate(0, bob);
    ctx.beginPath(); ctx.ellipse(48, 30, 42, 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,129,46,.75)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(48, 30, 42, 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]); ctx.lineDashOffset = -t * 90; ctx.stroke(); ctx.setLineDash([]);
    const body = grad(ctx, 0, 30, 0, 78, [[0, '#FFD166'], [0.45, '#FF5A3C'], [1, '#8C1428']]);
    poly(ctx, [[24, 38], [72, 38], [82, 56], [66, 74], [32, 74], [16, 56]], body);
    poly(ctx, [[28, 42], [68, 42], [72, 50], [26, 50]], 'rgba(255,255,255,.35)', null);
    circ(ctx, 62, 56, 10, '#2A060D', '#FF812E'); glowDot(ctx, 62, 56, 5.5, '#FF3D54'); // eye
    poly(ctx, [[76, 62], [98, 68], [98, 76], [74, 74]], '#5E0D1C'); // nozzle
    circ(ctx, 98, 72, 4.5, '#2A060D', '#FFB02E');
    const fl = 8 + Math.sin(t * 11) * 3;
    poly(ctx, [[99, 68], [99 + fl, 72], [99, 76]], 'rgba(255,176,46,.9)', null);
    poly(ctx, [[30, 74], [26, 90], [34, 90], [38, 74]], '#7A1224');
    poly(ctx, [[58, 74], [56, 90], [64, 90], [64, 74]], '#7A1224');
    glowDot(ctx, 34, 62, 3.4, '#FFB02E'); glowDot(ctx, 44, 66, 2.8, '#FF812E');
    poly(ctx, [[40, 38], [36, 20], [46, 26]], '#C2183A');
    glowDot(ctx, 36, 18, 3, '#FF3D54');
    ctx.restore();
  },
  titan(ctx, t) { // obsidian siege boss, molten core, hammer arm
    const armor = grad(ctx, 0, 4, 0, 96, [[0, '#4A3566'], [0.45, '#241536'], [1, '#0D0716']]);
    leg(ctx, 32, 68, 28, 10, '#170D26', -3); leg(ctx, 58, 68, 28, 10, '#241536', 3);
    poly(ctx, [[18, 30], [66, 22], [78, 48], [68, 74], [26, 74], [14, 50]], armor);
    poly(ctx, [[22, 34], [62, 28], [66, 40], [26, 44]], 'rgba(255,129,46,.30)', null);
    for (let i = 0; i < 4; i++) poly(ctx, [[24 + i * 13, 26], [29 + i * 13, 8 - (i % 2) * 4], [35 + i * 13, 26]], '#170D26');
    circ(ctx, 46, 20, 12, grad(ctx, 34, 8, 58, 32, [[0, '#5E4780'], [1, '#170D26']]), 'rgba(0,0,0,.9)');
    poly(ctx, [[36, 12], [26, 0], [40, 6]], '#FF812E'); poly(ctx, [[56, 12], [64, 0], [52, 6]], '#FF812E'); // horns
    poly(ctx, [[37, 19], [55, 19], [53, 25], [39, 25]], '#0D0716', null);
    glowDot(ctx, 43, 22, 3, '#FF3D54'); glowDot(ctx, 51, 22, 3, '#FF3D54');
    circ(ctx, 46, 52, 13, '#2A0E04', '#FF812E');
    glowDot(ctx, 46, 52, 8 + Math.sin(t * 4) * 1.2, '#FF812E'); // molten core
    ctx.strokeStyle = 'rgba(255,129,46,.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(46, 52); ctx.lineTo(30, 40); ctx.moveTo(46, 52); ctx.lineTo(64, 42);
    ctx.moveTo(46, 52); ctx.lineTo(38, 68); ctx.moveTo(46, 52); ctx.lineTo(58, 66); ctx.stroke();
    poly(ctx, [[68, 36], [84, 30], [88, 52], [74, 58]], '#241536'); // hammer arm
    poly(ctx, [[80, 8], [99, 14], [95, 44], [78, 38]], grad(ctx, 78, 8, 99, 44, [[0, '#5E4780'], [1, '#170D26']]));
    poly(ctx, [[82, 14], [96, 18], [94, 28], [81, 24]], 'rgba(255,129,46,.55)', null);
    glowDot(ctx, 88, 26, 3.6, '#FFB02E');
    poly(ctx, [[16, 42], [2, 62], [10, 68], [22, 54]], '#170D26');
    for (let i = 0; i < 3; i++) poly(ctx, [[4 + i * 5, 64], [8 + i * 5, 64], [6 + i * 5, 72]], '#FF812E', null);
  },
};

export const SPRITE_KINDS = Object.keys(PAINTERS);

// Painted sprites, loaded once from game/assets/. Enemy art is painted
// facing left already, so `flip` only mirrors the vector fallback.
const IMAGES = {};
if (typeof Image !== 'undefined') {
  for (const name of [...SPRITE_KINDS, 'reactor', 'arena']) {
    const img = new Image();
    img.src = new URL('../assets/' + name + (name === 'arena' ? '.jpg' : '.png'), import.meta.url);
    IMAGES[name] = img;
  }
}
export function spriteImage(name) {
  const img = IMAGES[name];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

// Draw a unit centred at (cx, feetY), `size` px tall, with a gentle idle bob.
// `opts.ground` (board enemies only) seats the painted sprite in the arena:
// saturation pulled toward the gritty floor and a thin rim of reactor violet
// (or squad cyan) on the side the light comes from — never a flat drop shadow.
export function drawUnitSprite(ctx, kind, cx, feetY, size, flip, t, flash = 0, opts = null) {
  const img = spriteImage(kind);
  const bob = Math.sin(t * 2.2 + cx * 0.01) * 2.2;
  if (img) {
    const w = size * img.naturalWidth / img.naturalHeight;
    ctx.save();
    const filters = [];
    if (flash > 0) filters.push('brightness(' + (1 + flash * 1.6) + ')');
    if (opts && opts.ground) {
      filters.push('saturate(.82)', 'contrast(1.03)', 'brightness(.97)');
      if (opts.rim) filters.push('drop-shadow(' + opts.rimDx + 'px 0 2px ' + opts.rim + ')');
    }
    if (filters.length) ctx.filter = filters.join(' ');
    ctx.drawImage(img, cx - w / 2, feetY - size + bob, w, size);
    ctx.restore();
    return;
  }
  const s = size / 100;
  ctx.save();
  ctx.translate(cx, feetY + bob);
  ctx.scale(flip ? -s : s, s);
  ctx.translate(-50, -96);
  PAINTERS[kind](ctx, t);
  if (flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, flash) + ')';
    ctx.fillRect(-10, -14, 120, 116);
  }
  ctx.restore();
}

// Small portrait for panels and the turn-order bar (clipped circle bust).
export function drawPortrait(ctx, kind, cx, cy, r, flip, t) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = flip ? '#2A0E18' : '#0A2438'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  drawUnitSprite(ctx, kind, cx, cy + r * 1.05, r * 2.3, flip, t);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = flip ? '#FF3D54' : '#27E6FF'; ctx.lineWidth = 2; ctx.stroke();
}
