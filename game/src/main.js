// NEON FORGE — Siege of the Last Reactor: input, animation and game flow.
// Click a mecha, move on the cyan tiles, shoot inside the red range, spend
// skills with intent, then end the turn and watch the siege machines answer.
import { TILE, SKILLS, TERRAIN, MAP } from './config.js';
import {
  newBattle, reachable, shotPreview, attack, useSkill, moveUnit, unitAt,
  living, turnOrder, enemyActivation, finishEnemyPhase, endPhase,
  effectiveRange, dist, terrainAt, key,
} from './engine.js';
import { render, tileAtPixel, tileCX, tileCY, BUTTONS } from './render.js';
import { initAudio, sfx } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

let st = newBattle(seed, 1);
const ui = {
  screen: 'title', selected: null, mode: 'move', cursor: { x: 1, y: 3 },
  moveTiles: null, rangeTiles: null, skillTiles: null, path: null,
  preview: null, hint: '', buttons: {}, acting: null, intent: new Set(),
  projectiles: [], particles: [], floaters: [], best: '',
};
let busy = false;           // an animation or the enemy phase is playing
let hover = null;
const best = (() => { try { return JSON.parse(localStorage.getItem('neon-forge-best') || 'null'); } catch { return null; } })();
if (best) ui.best = 'Best defence: Siege ' + best.siege + ' held in ' + best.rounds + ' rounds';

function saveBest() {
  if (st.phase !== 'won') return;
  try {
    if (!best || st.siege > best.siege || (st.siege === best.siege && st.round < best.rounds))
      localStorage.setItem('neon-forge-best', JSON.stringify({ siege: st.siege, rounds: st.round }));
  } catch { /* private mode */ }
}

// --- selection, highlights, preview ---------------------------------------
function refreshHighlights() {
  ui.moveTiles = ui.rangeTiles = ui.skillTiles = ui.path = null;
  const u = ui.selected;
  ui.buttons = { move: false, attack: false, skill: false, wait: false, end: st.phase === 'player' && !busy };
  if (!u || st.phase !== 'player' || busy) { updateIntent(); return; }
  ui.buttons.wait = u.ap > 0;
  ui.buttons.move = u.ap > 0;
  ui.buttons.attack = u.ap > 0;
  ui.buttons.skill = u.ap > 0 && u.cd === 0;
  if (u.ap <= 0) { ui.hint = u.name + ' is spent — Tab for the next mecha, E to end turn.'; updateIntent(); return; }
  if (ui.mode === 'move') {
    ui.moveTiles = reachable(st, u, u.move);
    ui.rangeTiles = rangeTilesFor(u);
    ui.hint = 'Cyan: move ' + u.move + ' · red: attack range ' + effectiveRange(u) + ' from here';
  } else if (ui.mode === 'attack') {
    ui.rangeTiles = rangeTilesFor(u);
    ui.hint = 'Click an enemy in the red range — preview shows damage and hit chance';
  } else if (ui.mode === 'skill') {
    const skill = SKILLS[u.skill];
    if (skill.kind === 'move') ui.moveTiles = reachable(st, u, 4);
    else if (skill.kind === 'enemy') ui.skillTiles = tilesInRange(u, skill.range);
    else if (skill.kind === 'ally') ui.skillTiles = tilesInRange(u, skill.range);
    ui.hint = skill.label + ': ' + skill.blurb;
  }
  updateIntent();
}
function rangeTilesFor(u) {
  const r = effectiveRange(u), out = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++)
    if (Math.abs(x - u.x) + Math.abs(y - u.y) <= r && !(x === u.x && y === u.y)) out.push({ x, y });
  return out;
}
function tilesInRange(u, r) {
  const out = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++)
    if (Math.abs(x - u.x) + Math.abs(y - u.y) <= r) out.push({ x, y });
  return out;
}
// Enemies that could kill a mecha on their next activation get a red badge.
function updateIntent() {
  ui.intent = new Set();
  if (st.phase !== 'player') return;
  for (const e of living(st, 'enemy'))
    for (const f of living(st, 'player')) {
      const p = shotPreview(st, e, f);
      if (p.ok && p.kills) { ui.intent.add(e.id); break; }
    }
}
function select(u, mode = 'move') {
  ui.selected = u; ui.mode = mode;
  if (u) { ui.cursor = { x: u.x, y: u.y }; sfx.select(); }
  refreshHighlights();
}
function nextUnit() {
  const ready = living(st, 'player').filter(u => u.ap > 0);
  if (!ready.length) { ui.hint = 'All mecha spent — press E to end the turn.'; refreshHighlights(); return; }
  const idx = ready.indexOf(ui.selected);
  select(ready[(idx + 1) % ready.length]);
}

// --- animation of engine events -------------------------------------------
function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    ui.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 3, color, life: 0.7 + Math.random() * 0.5 });
  }
}
function floater(x, y, text, color, size = 20) {
  ui.floaters.push({ x, y, text, color, size, life: 1.15 });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

async function playEvents(events) {
  for (const ev of events) {
    if (ev.type === 'move') {
      sfx.move();
      for (const step of ev.path) {
        const sx = ev.unit.px, sy = ev.unit.py, t0 = performance.now();
        await new Promise(done => {
          const tick = now => {
            const k = Math.min(1, (now - t0) / 130);
            ev.unit.px = sx + (step.x - sx) * k;
            ev.unit.py = sy + (step.y - sy) * k - Math.sin(k * Math.PI) * 0.12;
            if (k < 1) requestAnimationFrame(tick); else done();
          };
          requestAnimationFrame(tick);
        });
      }
      ev.unit.px = ev.unit.x; ev.unit.py = ev.unit.y;
    } else if (ev.type === 'shot' || ev.type === 'emp' || ev.type === 'repair' || ev.type === 'reactorHit') {
      const from = ev.from, to = ev.to;
      const x0 = tileCX(from.px), y0 = tileCY(from.py) - 34;
      const x1 = ev.type === 'reactorHit' ? tileCX(5) + TILE / 2 : tileCX(to.px);
      const y1 = ev.type === 'reactorHit' ? tileCY(3) + TILE / 2 : tileCY(to.py) - 34;
      const color = ev.type === 'emp' ? '#C084FC' : ev.type === 'repair' ? '#5CFFB1'
        : from.side === 'player' ? '#27E6FF' : '#FF812E';
      sfx[ev.type === 'emp' ? 'emp' : ev.type === 'repair' ? 'repair' : 'shot']();
      const p = { x: x0, y: y0, vx: (x1 - x0) * 4.2, vy: (y1 - y0) * 4.2, color };
      ui.projectiles.push(p);
      const t0 = performance.now();
      await new Promise(done => {
        const tick = now => {
          const k = Math.min(1, (now - t0) / 240);
          p.x = x0 + (x1 - x0) * k; p.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 26;
          if (k < 1) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
      ui.projectiles = ui.projectiles.filter(q => q !== p);
      if (ev.type === 'shot') {
        if (ev.hit) {
          sfx.hit(); burst(x1, y1, '#FFC94D', ev.killed ? 34 : 16);
          floater(x1, y1 - 44, '−' + ev.dmg, ev.killed ? '#FF3D54' : '#FFFFFF', ev.killed ? 27 : 21);
          if (ev.killed) { sfx.kill(); burst(x1, y1 + 20, '#FF812E', 40, 190); floater(x1, y1 - 78, 'WRECKED', '#FFC94D', 22); }
        } else {
          sfx.miss(); floater(x1, y1 - 44, ev.cover ? 'COVER!' : 'MISS', '#8FA8C4', 19);
        }
      } else if (ev.type === 'emp') {
        burst(x1, y1, '#C084FC', 26, 150); floater(x1, y1 - 50, 'STUNNED', '#C084FC', 21);
      } else if (ev.type === 'repair') {
        burst(x1, y1, '#5CFFB1', 20, 90); floater(x1, y1 - 50, '+' + ev.amount + ' HP', '#5CFFB1', 21);
      } else {
        sfx.alarm(); burst(x1, y1, '#C084FC', 30, 170);
        floater(x1, y1 - 60, 'REACTOR −' + ev.dmg, '#E9D5FF', 22);
      }
      await wait(210);
    } else if (ev.type === 'buff') {
      sfx.buff(); burst(tileCX(ev.unit.px), tileCY(ev.unit.py) - 40, '#FFC94D', 22, 110);
      floater(tileCX(ev.unit.px), tileCY(ev.unit.py) - 86, 'OVERCHARGED', '#FFC94D', 19);
      await wait(260);
    } else if (ev.type === 'hazard') {
      burst(tileCX(ev.unit.px), tileCY(ev.unit.py), '#FF812E', 18, 110);
      floater(tileCX(ev.unit.px), tileCY(ev.unit.py) - 70, '−' + ev.amount + ' conduit', '#FFB02E', 18);
      await wait(240);
    } else if (ev.type === 'stunned') {
      floater(tileCX(ev.unit.px), tileCY(ev.unit.py) - 80, 'STUNNED — skips turn', '#C084FC', 17);
      await wait(320);
    }
  }
}

async function afterAction() {
  refreshHighlights();
  if (st.phase === 'won' || st.phase === 'lost') {
    saveBest();
    sfx[st.phase === 'won' ? 'win' : 'lose']();
    return;
  }
  if (ui.selected && ui.selected.ap <= 0) nextUnit();
  else refreshHighlights();
}

async function doAction(fn) {
  if (busy || st.phase !== 'player') return;
  const events = [];
  if (!fn(events)) { refreshHighlights(); return; }
  busy = true; refreshHighlights();
  await playEvents(events);
  busy = false;
  await afterAction();
}

async function endTurn() {
  if (busy || st.phase !== 'player') return;
  busy = true; ui.selected = null; refreshHighlights();
  const hazardEvents = [];
  endPhase(st, 'player', hazardEvents);
  await playEvents(hazardEvents);
  if (st.phase === 'player') {
    st.phase = 'enemy';
    sfx.turn(); floater(640, 120, 'ENEMY TURN', '#FF3D54', 30);
    await wait(420);
    for (const e of turnOrder(st).filter(u => u.side === 'enemy')) {
      if (st.phase !== 'enemy') break;
      ui.acting = e;
      const events = [];
      enemyActivation(st, e, events);
      await playEvents(events);
      await wait(120);
    }
    ui.acting = null;
    const tail = [];
    finishEnemyPhase(st, tail);
    await playEvents(tail);
  }
  busy = false;
  if (st.phase === 'won' || st.phase === 'lost') { saveBest(); sfx[st.phase === 'won' ? 'win' : 'lose'](); }
  else { sfx.turn(); select(living(st, 'player').find(u => u.ap > 0) || null); }
  refreshHighlights();
}

function restart(siege = st.siege) {
  st = newBattle(seed, siege);
  ui.screen = 'game'; ui.selected = null; busy = false;
  select(living(st, 'player')[0]);
}

// --- pointer ---------------------------------------------------------------
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * canvas.width / r.width, y: (ev.clientY - r.top) * canvas.height / r.height };
}
function updatePreview(tile, px, py) {
  ui.preview = null; ui.path = null;
  if (!tile || busy || ui.screen !== 'game') return;
  const u = ui.selected;
  const occupant = unitAt(st, tile.x, tile.y);
  if (u && ui.mode === 'move' && ui.moveTiles && ui.moveTiles.has(key(tile.x, tile.y)))
    ui.path = ui.moveTiles.get(key(tile.x, tile.y)).path;
  if (u && occupant && occupant.side === 'enemy' && (ui.mode === 'attack' || ui.mode === 'move')) {
    const p = shotPreview(st, u, occupant);
    ui.preview = {
      x: px, y: py, kills: p.ok && p.kills, title: u.name + ' → ' + occupant.name,
      lines: p.ok
        ? ['Damage ' + p.dmg + ' · Hit ' + p.hit + '%' + (p.kills ? ' · KILLS' : ''),
           'Enemy HP ' + occupant.hp + '/' + occupant.maxHp + (p.cover ? ' · in cover (−25%, −3)' : ''),
           'Range ' + p.dist + ' of ' + p.range]
        : [p.why, 'Enemy HP ' + occupant.hp + '/' + occupant.maxHp],
    };
    return;
  }
  if (occupant) {
    ui.preview = {
      x: px, y: py, kills: false, title: occupant.name + ' — ' + occupant.role,
      lines: ['HP ' + occupant.hp + '/' + occupant.maxHp + ' · DMG ' + occupant.dmg + ' · MV ' + occupant.move + ' · RG ' + occupant.range,
              TERRAIN[MAP[tile.y][tile.x]].name],
    };
    return;
  }
  const terr = TERRAIN[MAP[tile.y][tile.x]];
  if (MAP[tile.y][tile.x] !== '.')
    ui.preview = { x: px, y: py, kills: false, title: terr.name.split(' — ')[0], lines: [terr.name] };
}

canvas.addEventListener('pointermove', ev => {
  const p = canvasPos(ev); hover = p;
  const tile = tileAtPixel(p.x, p.y);
  if (tile) ui.cursor = tile;
  updatePreview(tile, p.x, p.y);
});
canvas.addEventListener('pointerdown', ev => {
  initAudio();
  const p = canvasPos(ev);
  if (ui.screen === 'title') { restart(1); return; }
  if (st.phase === 'won' || st.phase === 'lost') return;
  for (const b of BUTTONS) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { pressButton(b.id); return; }
  }
  const tile = tileAtPixel(p.x, p.y);
  if (!tile) {
    // squad panel click selects that mecha
    const idx = Math.floor((p.y - 96) / 128);
    const squad = st.units.filter(u => u.side === 'player');
    if (p.x < 216 && squad[idx] && squad[idx].alive) select(squad[idx]);
    return;
  }
  ui.cursor = tile;
  clickTile(tile);
});

function pressButton(id) {
  if (busy || st.phase !== 'player') return;
  if (id === 'end') { endTurn(); return; }
  const u = ui.selected;
  if (!u) return;
  if (id === 'wait') { doAction(() => { u.ap = 0; return true; }); return; }
  if (id === 'skill' && SKILLS[u.skill].kind === 'self') {
    doAction(events => useSkill(st, u, null, events)); return;
  }
  ui.mode = id; sfx.select(); refreshHighlights();
}

function clickTile(tile) {
  if (busy || st.phase !== 'player') return;
  const occupant = unitAt(st, tile.x, tile.y);
  const u = ui.selected;
  if (occupant && occupant.side === 'player' && ui.mode !== 'skill') { select(occupant); return; }
  if (!u || u.ap <= 0) return;
  if (ui.mode === 'move') {
    if (occupant && occupant.side === 'enemy') { // click enemy = shoot it
      doAction(events => !!attack(st, u, occupant, events)); return;
    }
    doAction(events => moveUnit(st, u, tile, events));
  } else if (ui.mode === 'attack') {
    if (occupant && occupant.side === 'enemy') doAction(events => !!attack(st, u, occupant, events));
  } else if (ui.mode === 'skill') {
    const skill = SKILLS[u.skill];
    if (skill.kind === 'move') doAction(events => {
      if (!moveUnit(st, u, { ...tile, points: 4 }, events)) return false;
      u.cd = skill.cd; return true;
    });
    else if (occupant) doAction(events => useSkill(st, u, occupant, events));
  }
}

// --- keyboard --------------------------------------------------------------
window.addEventListener('keydown', ev => {
  initAudio();
  const k = ev.key.toLowerCase();
  if (ui.screen === 'title') { if (k === 'enter' || k === ' ') restart(1); return; }
  if (st.phase === 'won' || st.phase === 'lost') {
    if (k === 'enter') restart(st.phase === 'won' ? st.siege + 1 : st.siege);
    else if (k === 'r') restart(st.siege);
    return;
  }
  if (k === 'r') { restart(st.siege); return; }
  if (busy) return;
  if (k === 'tab') { ev.preventDefault(); nextUnit(); return; }
  if (k === 'e') { endTurn(); return; }
  if (k === '1') pressButton('move');
  else if (k === '2') pressButton('attack');
  else if (k === '3') pressButton('skill');
  else if (k === '4' || k === ' ') { ev.preventDefault(); pressButton('wait'); }
  else if (k === 'escape') { ui.mode = 'move'; refreshHighlights(); }
  else if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
    ev.preventDefault();
    const d = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
    ui.cursor = {
      x: Math.max(0, Math.min(10, ui.cursor.x + d[0])),
      y: Math.max(0, Math.min(7, ui.cursor.y + d[1])),
    };
    updatePreview(ui.cursor, tileCX(ui.cursor.x), tileCY(ui.cursor.y));
  } else if (k === 'enter') clickTile(ui.cursor);
});

// --- loop ------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const u of st.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
  ui.particles = ui.particles.filter(p => (p.life -= dt) > 0);
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  ui.floaters = ui.floaters.filter(f => (f.life -= dt) > 0);
  for (const f of ui.floaters) f.y -= 34 * dt;
  render(ctx, st, ui, now / 1000);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  const built = setupShot(shot, seed);
  st = built.st; Object.assign(ui, built.ui);
  ui.buttons = { move: true, attack: true, skill: true, wait: true, end: true };
  refreshHighlights();
  if (built.ui.mode) ui.mode = built.ui.mode;
  if (built.ui.preview) ui.preview = built.ui.preview;
  if (built.ui.path) ui.path = built.ui.path;
} else {
  select(null);
}
requestAnimationFrame(frame);
