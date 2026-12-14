// NEON FORGE screenshot staging: deterministic mid-battle states for the
// entry screenshots (?shot=hero|strike|overcharge|siege), built from the
// real engine state so every pixel — and every damage preview — is the
// game's own render and its own numbers.
import { newBattle, living, shotPreview, reachable, key } from './engine.js';
import { tileCX, tileCY } from './render.js';

function place(u, x, y, hp, ap = 2) {
  u.x = u.px = x; u.y = u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.ap = ap;
}

// A truthful preview card: numbers come from shotPreview, never typed in.
function previewFor(st, attacker, target, title) {
  const p = shotPreview(st, attacker, target);
  if (!p.ok) throw new Error('staged preview out of range: ' + p.why);
  return {
    x: tileCX(target.x), y: tileCY(target.y), kills: p.kills,
    title: title || (attacker.name + ' → ' + (p.kills ? target.name.split(' ').pop() : target.name)),
    lines: [
      'Damage ' + p.dmg + ' · Hit ' + p.hit + '%' + (p.kills ? ' · KILLS' : ''),
      'Enemy HP ' + target.hp + '/' + target.maxHp + (p.cover ? ' · in cover (−25%, −3)' : ''),
      'Range ' + p.dist + ' of ' + p.range + (p.dist === p.range && p.range > 1 ? ' — long shot' : ''),
    ],
  };
}

// 1 HERO "Last Stand": the Titan looms over the reactor, the four cyan mecha
// hold the line west of it, Pulse Mantis selected with cyan movement and red
// attack range both on the board.
function heroState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 4, 3, 35, 1); place(aegis, 4, 5, 55); place(mantis, 3, 1, 40);
  place(beetle, 3, 6, 47, 0);
  place(crab1, 6, 1, 21); place(drone1, 8, 5, 15); place(crab2, 9, 6, 34);
  place(drone2, 8, 0, 22); place(titan, 7, 3, 63);
  st.round = 3; st.reactorHp = 66; st.kills = 0;
  st.log = [
    'Round 3 — your move, Forgekeeper.',
    'Obsidian Titan shells the reactor for 7!',
    'Pulse Mantis hits Ravager Crab for 13.',
    'Aegis Walker holds the south line.',
  ];
  return {
    st,
    ui: {
      screen: 'game', selected: mantis, mode: 'move', cursor: { x: 6, y: 1 },
      preview: previewFor(st, mantis, crab1),
    },
  };
}

// 2 "Calculated Strike": Pulse Mantis on the high platform lines up the
// killing shot — path, attack range, high-ground bonus and the KILL readout
// all visible at once.
function strikeState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 3, 3, 31); place(aegis, 4, 5, 49); place(mantis, 1, 1, 40);
  place(beetle, 3, 6, 52, 1);
  place(crab1, 5, 1, 13); place(drone1, 8, 5, 15); place(crab2, 9, 6, 34);
  place(drone2, 8, 0, 22); place(titan, 7, 3, 58);
  st.round = 4; st.reactorHp = 59; st.kills = 0;
  st.log = [
    'Round 4 — your move, Forgekeeper.',
    'Volt Hound hits Ravager Crab for 14.',
    'Forge Beetle repairs Aegis Walker for 16 HP.',
    'Obsidian Titan shells the reactor for 7!',
  ];
  const reach = reachable(st, mantis, mantis.move);
  const node = reach.get(key(3, 1));
  return {
    st,
    ui: {
      screen: 'game', selected: mantis, mode: 'attack', cursor: { x: 5, y: 1 },
      path: node ? [{ x: mantis.x, y: mantis.y }, ...node.path] : null,
      preview: previewFor(st, mantis, crab1),
    },
  };
}

// 3 "Overcharge": Aegis Walker, overcharged beside the reactor, about to
// spend the buff on the Titan — cyan power against the red-orange siege.
function overchargeState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 4, 2, 28, 0); place(aegis, 4, 5, 49); place(mantis, 3, 1, 36);
  place(beetle, 3, 6, 52, 1);
  place(crab1, 7, 2, 20); place(drone1, 8, 5, 8); place(crab2, 9, 6, 34);
  place(drone2, 9, 1, 22); place(titan, 6, 6, 48);
  aegis.overcharged = true;
  drone1.stunned = 1;
  st.round = 5; st.reactorHp = 52; st.kills = 0;
  st.log = [
    'Aegis Walker overcharges: +6 damage, +1 range this turn.',
    'Pyro Drone is stunned and skips its turn.',
    'Round 5 — your move, Forgekeeper.',
  ];
  return {
    st,
    ui: {
      screen: 'game', selected: aegis, mode: 'attack', cursor: { x: 6, y: 6 },
      preview: previewFor(st, aegis, titan, 'OVERCHARGE → Obsidian Titan'),
    },
  };
}

// 4 "Reactor Under Siege": reactor hull critical, Forge Beetle's Repair
// Pulse keeping Volt Hound alive while the siege presses from the east.
function siegeState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 4, 3, 18); place(aegis, 4, 6, 33); place(mantis, 3, 2, 24, 0);
  place(beetle, 3, 4, 41);
  place(crab1, 7, 3, 27); place(drone1, 8, 4, 15); place(crab2, 8, 6, 34);
  place(drone2, 7, 1, 22); place(titan, 7, 5, 41);
  st.round = 7; st.reactorHp = 34; st.kills = 0;
  st.log = [
    'Obsidian Titan shells the reactor for 7!',
    'Reactor hull critical — hold the line!',
    'Round 7 — your move, Forgekeeper.',
  ];
  return {
    st,
    ui: {
      screen: 'game', selected: beetle, mode: 'skill', cursor: { x: 4, y: 3 },
      preview: {
        x: tileCX(hound.x), y: tileCY(hound.y), kills: false,
        title: 'Repair Pulse → Volt Hound',
        lines: ['Restore 16 HP · range 2', 'Ally HP ' + hound.hp + '/' + hound.maxHp + ' → ' + (hound.hp + 16), 'Cooldown 2 rounds'],
      },
    },
  };
}

function victoryState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle] = st.units;
  place(hound, 6, 2, 24); place(aegis, 5, 5, 41); place(mantis, 3, 1, 40); place(beetle, 4, 6, 33);
  for (const e of living(st, 'enemy')) { e.alive = false; e.hp = 0; }
  st.phase = 'won'; st.round = 8; st.reactorHp = 52; st.kills = 5;
  st.log = ['The siege breaks. The reactor still burns violet.', 'Obsidian Titan is wrecked!'];
  return { st, ui: { screen: 'game', selected: null, mode: 'move', cursor: { x: 6, y: 3 } } };
}

export function setupShot(name, seed) {
  if (name === 'title') {
    const { st } = heroState(seed);
    return { st, ui: { screen: 'title', selected: null, mode: 'move', cursor: { x: 5, y: 3 } } };
  }
  if (name === 'strike') return strikeState(seed);
  if (name === 'overcharge' || name === 'skill') return overchargeState(seed);
  if (name === 'siege') return siegeState(seed);
  if (name === 'victory') return victoryState(seed);
  return heroState(seed); // hero / cover
}
