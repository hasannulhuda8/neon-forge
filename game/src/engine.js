// NEON FORGE tactics engine: state, movement, line of sight, combat maths,
// skills and the enemy AI. Pure logic with a seeded RNG and an event log the
// renderer animates; no DOM, so a headless playtest can drive whole battles.
import { COLS, ROWS, MAP, TERRAIN, ROSTER, SKILLS, REACTOR_HP, ACTIONS_PER_TURN } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
export function newBattle(seed = 7, siege = 1) {
  const units = ROSTER.map(r => ({
    ...r, id: nextId++, maxHp: r.hp + (r.side === 'enemy' ? (siege - 1) * 8 : 0),
    hp: r.hp + (r.side === 'enemy' ? (siege - 1) * 8 : 0),
    dmg: r.dmg + (r.side === 'enemy' ? (siege - 1) * 2 : 0),
    ap: ACTIONS_PER_TURN, cd: 0, stunned: 0, overcharged: false, alive: true,
    px: r.x, py: r.y, flash: 0,
  }));
  if (siege > 1) { // the second siege sends one more burner over the wall
    const d = { ...ROSTER[5], id: nextId++, maxHp: 34, hp: 34, dmg: 11, ap: 2, cd: 0, stunned: 0, overcharged: false, alive: true, x: 10, y: 1, px: 10, py: 1, flash: 0 };
    units.push(d);
  }
  return {
    seed, siege, rng: makeRng(seed * 1000 + siege), units,
    reactorHp: REACTOR_HP, reactorMax: REACTOR_HP,
    round: 1, phase: 'player', // player | enemy | won | lost
    log: ['Siege ' + siege + ' — hold the reactor, break the siege force.'],
    kills: 0, shotsFired: 0,
  };
}

export const unitAt = (st, x, y) => st.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const living = (st, side) => st.units.filter(u => u.alive && u.side === side);
export const turnOrder = st => [...st.units].filter(u => u.alive).sort((a, b) => b.speed - a.speed || a.id - b.id);

// Breadth-first reachable tiles within `points`, with the path to each.
// Units block passage; you may not end on an occupied tile.
export function reachable(st, unit, points) {
  const seen = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.cost >= points) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y) || seen.has(key(x, y)) || !terrainAt(x, y).pass) continue;
      const occ = unitAt(st, x, y);
      if (occ && occ.id !== unit.id) continue;
      const node = { x, y, cost: cur.cost + 1, path: [...cur.path, { x, y }] };
      seen.set(key(x, y), node); queue.push(node);
    }
  }
  seen.delete(key(unit.x, unit.y));
  return seen;
}

// Grid line of sight: machinery and the reactor block ranged shots.
export function hasLineOfSight(x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (let guard = 0; guard < 64; guard++) {
    if (x === x1 && y === y1) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== x1 || y !== y1) && terrainAt(x, y).blocksSight) return false;
  }
  return true;
}

export function effectiveRange(unit) {
  return unit.range + (terrainAt(unit.x, unit.y).high ? 1 : 0) + (unit.overcharged ? 1 : 0);
}

// What a shot would do, shown before you commit: damage, hit chance, kill?
export function shotPreview(st, attacker, target) {
  const d = dist(attacker, target);
  const range = effectiveRange(attacker);
  if (d > range) return { ok: false, why: 'Out of range ' + d + ' > ' + range };
  if (d > 1 && !hasLineOfSight(attacker.x, attacker.y, target.x, target.y))
    return { ok: false, why: 'No line of sight — machinery blocks the shot' };
  let dmg = attacker.dmg + (terrainAt(attacker.x, attacker.y).high ? 2 : 0) + (attacker.overcharged ? 6 : 0);
  let hit = attacker.side === 'player' ? 92 : 82;
  const cover = terrainAt(target.x, target.y).cover;
  if (cover) { hit -= 25; dmg = Math.max(1, dmg - 3); }
  if (d === range && range > 1) hit -= 8; // long shot
  return { ok: true, dmg, hit, cover, kills: dmg >= target.hp, dist: d, range };
}

function say(st, msg) { st.log.unshift(msg); if (st.log.length > 40) st.log.length = 40; }

export function moveUnit(st, unit, dest, events) {
  const reach = reachable(st, unit, dest.points ?? unit.move);
  const node = reach.get(key(dest.x, dest.y));
  if (!node) return false;
  unit.x = dest.x; unit.y = dest.y; unit.ap -= 1;
  events.push({ type: 'move', unit, path: node.path });
  return true;
}

// Resolve one attack. Returns the event the renderer plays (shot, miss, kill).
export function attack(st, attacker, target, events) {
  const p = shotPreview(st, attacker, target);
  if (!p.ok || attacker.ap < 1) return null;
  attacker.ap -= 1; st.shotsFired++;
  const roll = Math.floor(st.rng() * 100);
  const ev = { type: 'shot', from: attacker, to: target, hit: roll < p.hit, dmg: p.dmg, cover: p.cover };
  if (ev.hit) {
    target.hp -= p.dmg; target.flash = 1;
    say(st, attacker.name + ' hits ' + target.name + ' for ' + p.dmg + (p.cover ? ' (cover soaked 3)' : '') + '.');
    if (target.hp <= 0) {
      target.hp = 0; target.alive = false; ev.killed = true;
      if (target.side === 'enemy') st.kills++;
      say(st, target.name + ' is wrecked!');
    }
  } else {
    say(st, attacker.name + ' misses ' + target.name + (p.cover ? ' — the crate took the shot.' : '.'));
  }
  events.push(ev);
  checkEnd(st);
  return ev;
}

export function useSkill(st, unit, target, events) {
  const skill = SKILLS[unit.skill];
  if (!skill || unit.cd > 0 || unit.ap < 1) return false;
  if (skill.kind === 'self') {
    unit.overcharged = true;
    say(st, unit.name + ' overcharges: +6 damage, +1 range this turn.');
    events.push({ type: 'buff', unit });
  } else if (skill.kind === 'enemy') {
    if (!target || target.side !== 'enemy' || dist(unit, target) > skill.range) return false;
    if (!hasLineOfSight(unit.x, unit.y, target.x, target.y)) return false;
    target.stunned = 1; target.flash = 1;
    say(st, unit.name + ' EMPs ' + target.name + ' — stunned for a round.');
    events.push({ type: 'emp', from: unit, to: target });
  } else if (skill.kind === 'ally') {
    if (!target || target.side !== 'player' || dist(unit, target) > skill.range) return false;
    const healed = Math.min(16, target.maxHp - target.hp);
    target.hp += healed;
    say(st, unit.name + ' repairs ' + target.name + ' for ' + healed + ' HP.');
    events.push({ type: 'repair', from: unit, to: target, amount: healed });
  } else return false; // dash is a move, handled by moveUnit with points=4
  unit.ap -= 1; unit.cd = skill.cd;
  return true;
}

export function checkEnd(st) {
  if (st.phase === 'won' || st.phase === 'lost') return st.phase;
  if (!living(st, 'enemy').length) { st.phase = 'won'; say(st, 'The siege breaks. The reactor still burns violet.'); }
  else if (!living(st, 'player').length) { st.phase = 'lost'; say(st, 'Your mecha are scrap. The forge goes dark.'); }
  else if (st.reactorHp <= 0) { st.reactorHp = 0; st.phase = 'lost'; say(st, 'The reactor is breached. The forge goes dark.'); }
  return st.phase;
}

// End of a side's phase: conduit burns, cooldowns tick, AP refresh.
export function endPhase(st, side, events) {
  for (const u of living(st, side)) {
    const hz = terrainAt(u.x, u.y).hazard;
    if (hz) {
      u.hp -= hz; u.flash = 1;
      say(st, u.name + ' stands in molten conduit: −' + hz + ' HP.');
      events.push({ type: 'hazard', unit: u, amount: hz });
      if (u.hp <= 0) { u.hp = 0; u.alive = false; if (u.side === 'enemy') st.kills++; say(st, u.name + ' melts into the conduit.'); }
    }
    u.overcharged = false;
  }
  checkEnd(st);
}

// Enemy AI, one unit at a time so the renderer can play each activation:
// take a killing shot if one exists, else hunt the weakest reachable mecha,
// else march on the reactor and shell it.
export function enemyActivation(st, unit, events) {
  if (!unit.alive || st.phase !== 'enemy') return;
  if (unit.stunned > 0) {
    unit.stunned--; unit.ap = 0;
    say(st, unit.name + ' is stunned and skips its turn.');
    events.push({ type: 'stunned', unit });
    return;
  }
  unit.ap = ACTIONS_PER_TURN;
  let guard = 0;
  while (unit.ap > 0 && unit.alive && st.phase === 'enemy' && guard++ < 6) {
    const foes = living(st, 'player');
    if (!foes.length) break;
    // 1) a kill shot from here?
    const killShot = foes.filter(f => { const p = shotPreview(st, unit, f); return p.ok && p.kills; })
      .sort((a, b) => a.hp - b.hp)[0];
    if (killShot) { attack(st, unit, killShot, events); continue; }
    // 2) any shot at the weakest mecha in range?
    const inRange = foes.filter(f => shotPreview(st, unit, f).ok).sort((a, b) => a.hp - b.hp)[0];
    if (inRange && (unit.ap === 1 || st.rng() < 0.85)) { attack(st, unit, inRange, events); continue; }
    // 3) move: toward a tile that can shoot the weakest mecha, else the reactor.
    const target = [...foes].sort((a, b) => a.hp - b.hp)[0];
    const reach = reachable(st, unit, unit.move);
    let best = null, bestScore = -Infinity;
    for (const node of reach.values()) {
      const probe = { ...unit, x: node.x, y: node.y };
      const p = shotPreview(st, probe, target);
      let score = -dist(node, target) * 2 - node.cost * 0.1;
      if (p.ok) score += 40 + (p.kills ? 60 : 0) + p.dmg;
      if (terrainAt(node.x, node.y).cover) score += 4;
      if (terrainAt(node.x, node.y).hazard) score -= 25;
      if (score > bestScore) { bestScore = score; best = node; }
    }
    const reactorDist = Math.min(...[[5, 3], [6, 3], [5, 4], [6, 4]].map(([x, y]) => Math.abs(unit.x - x) + Math.abs(unit.y - y)));
    if (best && dist(best, target) < dist(unit, target)) { moveUnit(st, unit, best, events); continue; }
    if (best && reactorDist > 2 && dist(best, { x: 5, y: 3 }) < dist(unit, { x: 5, y: 3 }) && st.round >= 3) {
      moveUnit(st, unit, best, events); continue;
    }
    // 4) shell the reactor when nothing better is in reach.
    if (reactorDist <= unit.range + 1 && unit.ap > 0) {
      unit.ap -= 1;
      const dmg = Math.max(2, unit.dmg - 4);
      st.reactorHp -= dmg;
      say(st, unit.name + ' shells the reactor for ' + dmg + '!');
      events.push({ type: 'reactorHit', from: unit, dmg });
      checkEnd(st);
      continue;
    }
    if (best) { moveUnit(st, unit, best, events); continue; }
    unit.ap = 0;
  }
  unit.ap = 0;
}

// After the last enemy activation: conduit burns, then a fresh player round.
export function finishEnemyPhase(st, events) {
  if (st.phase !== 'enemy') return;
  endPhase(st, 'enemy', events);
  if (st.phase === 'enemy') {
    st.round++; st.phase = 'player';
    for (const u of living(st, 'player')) { u.ap = ACTIONS_PER_TURN; if (u.cd > 0) u.cd--; }
    say(st, 'Round ' + st.round + ' — your move, Forgekeeper.');
  }
}

export function runEnemyPhase(st, events) {
  st.phase = 'enemy';
  for (const u of turnOrder(st).filter(u => u.side === 'enemy')) {
    if (st.phase !== 'enemy') break;
    enemyActivation(st, u, events);
  }
  finishEnemyPhase(st, events);
}

export function endPlayerPhase(st, events) {
  if (st.phase !== 'player') return;
  endPhase(st, 'player', events);
  if (st.phase === 'player') runEnemyPhase(st, events);
}
