// NEON FORGE screenshot staging: deterministic mid-battle states for the
// entry screenshots (?shot=cover|title|skill|victory), built from the real
// engine state so every pixel is the game's own render.
import { newBattle, living } from './engine.js';
import { tileCX, tileCY } from './render.js';

function place(u, x, y, hp, ap = 2) {
  u.x = u.px = x; u.y = u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.ap = ap;
}

// The cover: round 3, the squad has pushed to the reactor, Volt Hound is
// selected with cyan movement and red attack range both on the board, and
// the damage preview is open on the Obsidian Titan.
function coverState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 4, 3, 35, 1); place(aegis, 4, 5, 55); place(mantis, 1, 1, 40);
  place(beetle, 3, 6, 47, 0);
  place(crab1, 5, 1, 21); place(drone1, 8, 5, 15); place(crab2, 9, 6, 34);
  place(drone2, 8, 0, 22); place(titan, 7, 4, 63);
  st.round = 3; st.reactorHp = 66; st.kills = 0;
  st.log = [
    'Round 3 — your move, Forgekeeper.',
    'Pulse Mantis hits Ravager Crab for 13.',
    'Obsidian Titan shells the reactor for 7!',
    'Aegis Walker overcharges: +6 damage, +1 range this turn.',
    'Pyro Drone misses Forge Beetle — the crate took the shot.',
  ];
  return {
    st,
    ui: {
      screen: 'game', selected: mantis, mode: 'move', cursor: { x: 5, y: 1 },
      preview: {
        x: tileCX(5), y: tileCY(1), kills: false,
        title: 'Pulse Mantis → Ravager Crab',
        lines: ['Damage 15 · Hit 84% · high ground', 'Enemy HP 21/34', 'Range 4 of 4 — long shot'],
      },
    },
  };
}

// Skill shot: Pulse Mantis lining up an EMP on the Titan, violet skill range
// over the board, a drone already stunned, repair log fresh.
function skillState(seed) {
  const st = newBattle(seed, 1);
  const [hound, aegis, mantis, beetle, crab1, drone1, crab2, drone2, titan] = st.units;
  place(hound, 5, 0, 28, 0); place(aegis, 3, 5, 49); place(mantis, 6, 2, 40);
  place(beetle, 4, 6, 52, 1);
  place(crab1, 7, 2, 13); place(drone1, 8, 5, 8); place(crab2, 10, 6, 34);
  place(drone2, 9, 1, 22); place(titan, 7, 3, 48);
  drone1.stunned = 1;
  aegis.overcharged = true;
  st.round = 4; st.reactorHp = 59;
  st.log = [
    'Forge Beetle repairs Volt Hound for 16 HP.',
    'Pyro Drone is stunned and skips its turn.',
    'Volt Hound hits Ravager Crab for 14.',
    'Round 4 — your move, Forgekeeper.',
  ];
  return {
    st,
    ui: {
      screen: 'game', selected: mantis, mode: 'skill', cursor: { x: 7, y: 3 },
      preview: {
        x: tileCX(7), y: tileCY(3), kills: false,
        title: 'EMP Lance → Obsidian Titan',
        lines: ['Stuns the boss for a round', 'Enemy HP 48/76 · no counterattack', 'Cooldown 3 rounds'],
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
    const { st } = coverState(seed);
    return { st, ui: { screen: 'title', selected: null, mode: 'move', cursor: { x: 5, y: 3 } } };
  }
  if (name === 'skill') return skillState(seed);
  if (name === 'victory') return victoryState(seed);
  return coverState(seed);
}
