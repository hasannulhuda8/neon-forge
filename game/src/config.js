// NEON FORGE — Siege of the Last Reactor: board, palette and unit roster.
// A turn-based tactics defence: four cyan mecha hold a foundry floor and its
// violet reactor against red-orange siege machines on an 11x8 grid.

export const W = 1280, H = 720;
export const COLS = 11, ROWS = 8;
export const TILE = 72;
export const BOARD_X = 228, BOARD_Y = 54; // top-left of tile (0,0)

export const PALETTE = {
  bg: '#080D18', panel: '#111C2E', panelEdge: '#22344F',
  player: '#27E6FF', playerDim: '#0E7C9B',
  enemy: '#FF3D54', enemyHot: '#FF812E',
  reactor: '#A855F7', gold: '#FFC94D', text: '#E8F4FF', muted: '#8FA8C4',
};

// Terrain codes in MAP rows: . floor, C cover crate, H high platform,
// X molten conduit (hazard), # machinery (blocked, blocks line of sight),
// R reactor (blocked, the thing you defend).
export const MAP = [
  '..C...#..C.',
  '.H..X...X.#',
  '....##.C...',
  '.C...RR..C.',
  '....#RR.H..',
  '..X...##...',
  '#..C...X.C.',
  '.C....#..H.',
];

export const TERRAIN = {
  '.': { name: 'Foundry floor', pass: true },
  C: { name: 'Cover crate — shots at a unit here: −25% hit, −3 damage', pass: true, cover: true },
  H: { name: 'High platform — +1 range, +2 damage from here', pass: true, high: true },
  X: { name: 'Molten conduit — 5 damage at the end of your turn', pass: true, hazard: 5 },
  '#': { name: 'Machinery — blocked, blocks line of sight', pass: false, blocksSight: true },
  R: { name: 'The Last Reactor — if it falls, the forge goes dark', pass: false, blocksSight: true },
};

// skill: id, label, cooldown in rounds, targeting kind, blurb for the action bar.
export const SKILLS = {
  dash:      { label: 'Dash',         cd: 2, kind: 'move',  blurb: 'Move up to 4 extra tiles' },
  overcharge:{ label: 'Overcharge',   cd: 3, kind: 'self',  blurb: '+6 damage and +1 range this turn' },
  emp:       { label: 'EMP Lance',    cd: 3, kind: 'enemy', range: 3, blurb: 'Stun an enemy in range 3 for a round' },
  repair:    { label: 'Repair Pulse', cd: 2, kind: 'ally',  range: 2, blurb: 'Restore 16 HP to an ally in range 2' },
};

// side, sprite key, name, role, hp, move, range, damage, speed (turn order), skill
export const ROSTER = [
  { side: 'player', kind: 'volthound', name: 'Volt Hound',   role: 'Striker',  hp: 44, move: 5, range: 1, dmg: 14, speed: 9, skill: 'dash',       x: 1, y: 3 },
  { side: 'player', kind: 'aegis',     name: 'Aegis Walker', role: 'Bulwark',  hp: 68, move: 3, range: 2, dmg: 12, speed: 5, skill: 'overcharge', x: 1, y: 5 },
  { side: 'player', kind: 'mantis',    name: 'Pulse Mantis', role: 'Lancer',   hp: 40, move: 4, range: 3, dmg: 13, speed: 8, skill: 'emp',        x: 1, y: 1 },
  { side: 'player', kind: 'beetle',    name: 'Forge Beetle', role: 'Mender',   hp: 52, move: 3, range: 2, dmg: 10,  speed: 6, skill: 'repair',     x: 2, y: 6 },
  { side: 'enemy',  kind: 'crab',      name: 'Ravager Crab', role: 'Crusher',  hp: 34, move: 3, range: 1, dmg: 8, speed: 6, x: 9, y: 2 },
  { side: 'enemy',  kind: 'drone',     name: 'Pyro Drone',   role: 'Burner',   hp: 22, move: 4, range: 3, dmg: 6,  speed: 8, x: 9, y: 5 },
  { side: 'enemy',  kind: 'crab',      name: 'Ravager Crab', role: 'Crusher',  hp: 34, move: 3, range: 1, dmg: 8, speed: 5, x: 10, y: 6 },
  { side: 'enemy',  kind: 'drone',     name: 'Pyro Drone',   role: 'Burner',   hp: 22, move: 4, range: 3, dmg: 6,  speed: 7, x: 8, y: 0 },
  { side: 'enemy',  kind: 'titan',     name: 'Obsidian Titan', role: 'Siege boss', hp: 76, move: 2, range: 2, dmg: 11, speed: 4, x: 9, y: 3, boss: true },
];

export const REACTOR_HP = 80;
export const ACTIONS_PER_TURN = 2; // move, attack, skill or wait each cost 1
