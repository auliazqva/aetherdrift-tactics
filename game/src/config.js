// config.js — pure data for AETHERDRIFT, an aurora sky-island tactics
// campaign. Seven unit classes, seven terrain kinds, seven missions with
// four objective types. No logic lives here; engine.js reads this table.

// Terrain: move cost (99 = impassable on foot), defence bonus, attack
// bonus, end-of-turn healing, whether it blocks ranged line of sight.
export const TERRAIN = {
  '.': { name: 'Skymeadow', cost: 1, def: 0, atk: 0, heal: 0, blocks: false, hint: 'Open grass. No bonus.' },
  'r': { name: 'Skyway', cost: 1, def: 0, atk: 0, heal: 0, blocks: false, hint: 'Paved causeway. Fast ground.' },
  'f': { name: 'Pinewood', cost: 2, def: 2, atk: 0, heal: 0, blocks: true, hint: '+2 DEF. Blocks arrows & spells.' },
  'h': { name: 'Highrock', cost: 2, def: 1, atk: 2, heal: 0, blocks: false, hint: '+2 ATK, +1 DEF, +1 range for shooters.' },
  'm': { name: 'Aurora Moss', cost: 1, def: 1, atk: 0, heal: 3, blocks: false, hint: '+1 DEF, heals 3 HP each round.' },
  's': { name: 'Dawn Shrine', cost: 1, def: 2, atk: 0, heal: 4, blocks: false, hint: '+2 DEF, heals 4 HP. Seize it to win.' },
  'b': { name: 'Cloudbridge', cost: 1, def: 0, atk: 0, heal: 0, blocks: false, hint: 'A bridge over the cloudsea.' },
  'w': { name: 'Cloudsea', cost: 99, def: 0, atk: 0, heal: 0, blocks: false, hint: 'Only Windriders can cross.' },
  '#': { name: 'Crystal Wall', cost: 99, def: 0, atk: 0, heal: 0, blocks: true, hint: 'Impassable. Blocks line of sight.' },
};

// Classes. range = [min, max] Manhattan distance. spd sets the visible
// initiative order each round. ability = the class special (cooldown 3).
export const CLASSES = {
  lancer: {
    name: 'Lancer', glyph: 'L', hp: 30, atk: 11, def: 4, move: 5, range: [1, 1], spd: 7,
    color: '#ffd166', dark: '#b97e1e',
    blurb: 'Charge: +3 damage after moving 3+ tiles.',
    ability: 'Piercing Charge', abilityDesc: 'Strike for +4, ignoring DEF.',
  },
  bulwark: {
    name: 'Bulwark', glyph: 'B', hp: 42, atk: 8, def: 7, move: 4, range: [1, 1], spd: 4,
    color: '#7bd3f7', dark: '#2e7fb8',
    blurb: 'A walking wall. Guards nearby allies.',
    ability: 'Aegis Guard', abilityDesc: 'Self + adjacent allies gain +3 DEF for a round.',
  },
  skybow: {
    name: 'Skybow', glyph: 'S', hp: 24, atk: 10, def: 2, move: 5, range: [2, 3], spd: 8,
    color: '#95e06c', dark: '#4d8f2e',
    blurb: 'Longbow of the high isles. Dead zone up close.',
    ability: 'Rain of Arrows', abilityDesc: 'Volley a cross of tiles at range 2-4.',
  },
  storm: {
    name: 'Stormcaller', glyph: 'T', hp: 22, atk: 12, def: 1, move: 4, range: [1, 2], spd: 6,
    color: '#c39bff', dark: '#7b4fd0',
    blurb: 'Calls aurora lightning down on the foe.',
    ability: 'Chain Lightning', abilityDesc: 'Hit a foe; lightning arcs to another nearby.',
  },
  mender: {
    name: 'Mender', glyph: 'M', hp: 25, atk: 6, def: 3, move: 5, range: [1, 2], spd: 9,
    color: '#ffe9a8', dark: '#c9a13b',
    blurb: 'Heals allies for 12 and cleanses poison.',
    ability: 'Radiant Mend', abilityDesc: 'Heal an ally 18 HP and cleanse poison.',
  },
  windrider: {
    name: 'Windrider', glyph: 'W', hp: 27, atk: 10, def: 3, move: 7, range: [1, 1], spd: 11,
    color: '#6cf2d8', dark: '#1e9e86', fly: true,
    blurb: 'Flies over cloudsea, walls and woods.',
    ability: 'Gale Dive', abilityDesc: 'Dive-strike for +5, then slip 2 tiles away.',
  },
  shade: {
    name: 'Shade', glyph: 'D', hp: 24, atk: 11, def: 2, move: 6, range: [1, 1], spd: 12,
    color: '#f78fb3', dark: '#b83a6b',
    blurb: 'Fastest blade. Flanking hits crit hard.',
    ability: 'Venom Fang', abilityDesc: 'Strike and poison: 4 HP a round for 2 rounds.',
  },
};
export const CLASS_ORDER = ['lancer', 'bulwark', 'skybow', 'storm', 'mender', 'windrider', 'shade'];

// The Dawnwarden roster. Recruits join as the campaign climbs; everyone
// levels up (+2 HP, +1 ATK every other mission) between isles.
export const ROSTER = [
  { name: 'Kael', cls: 'lancer', joins: 0 },
  { name: 'Sora', cls: 'skybow', joins: 0 },
  { name: 'Mira', cls: 'mender', joins: 0 },
  { name: 'Bram', cls: 'bulwark', joins: 0 },
  { name: 'Yuna', cls: 'storm', joins: 1 },
  { name: 'Fenn', cls: 'windrider', joins: 2 },
  { name: 'Vex', cls: 'shade', joins: 3 },
];
const ENEMY_NAMES = ['Rook', 'Havoc', 'Sable', 'Grim', 'Nyx', 'Orin', 'Vandal', 'Hexa', 'Murk', 'Juno', 'Fable', 'Crow'];

// Seven missions. rows = terrain grid; foes = [class, x, y] spawns;
// party = spawn tiles for the roster members who have joined.
export const MISSIONS = [
  {
    name: 'Isle 1 · First Light Meadow', objective: 'rout', par: 6,
    brief: 'Umbral Corsairs have landed on the meadow isle. Rout them all.',
    rows: [
      '....ff.....',
      '..f....h...',
      '....mm.....',
      '.r..##..f..',
      '.r......h..',
      '..f..mm....',
      '....f...f..',
      '...........',
    ],
    party: [[1, 6], [0, 7], [2, 7], [1, 5]],
    foes: [['lancer', 9, 1], ['skybow', 10, 3], ['shade', 8, 5], ['bulwark', 9, 6]],
  },
  {
    name: 'Isle 2 · Pinewood Ambush', objective: 'rout', par: 7,
    brief: 'Corsairs hide in the pines. Woods give +2 DEF and block arrows — flank them. Yuna the Stormcaller joins you.',
    rows: [
      '..ff...ff...',
      '.f..h...f...',
      '...f..f.....',
      '..##.mm.##..',
      '....f..f....',
      '.f....h..f..',
      '...ff....f..',
      '..f....ff...',
    ],
    party: [[1, 7], [0, 6], [2, 7], [1, 5], [3, 7]],
    foes: [['shade', 9, 1], ['skybow', 10, 2], ['lancer', 8, 4], ['storm', 10, 5], ['bulwark', 9, 6]],
  },
  {
    name: 'Isle 3 · The Cloudbridge', objective: 'seize', par: 8,
    brief: 'Cross the cloudbridge and seize the Dawn Shrine. Fenn the Windrider can fly the cloudsea.',
    rows: [
      '.....ww...s.',
      '..f..ww..f..',
      '.....ww.....',
      '..h..bb..h..',
      '.....ww..f..',
      '.f...ww.....',
      '.....ww..m..',
      '..m..ww.....',
    ],
    party: [[1, 6], [0, 7], [2, 7], [1, 5], [3, 7], [0, 5]],
    foes: [['bulwark', 7, 3], ['skybow', 9, 2], ['lancer', 8, 5], ['storm', 10, 6], ['shade', 7, 1]],
  },
  {
    name: 'Isle 4 · Aurora Hollow', objective: 'survive', survive: 6, par: 6,
    brief: 'Hold the moss hollow for 6 rounds while the aurora recharges the shrine. Vex the Shade joins you.',
    rows: [
      '...mm..mm...',
      '.f..mmmm..f.',
      '....mssm....',
      '..h.mssm.h..',
      '....mmmm....',
      '.f..mmmm..f.',
      '...mm..mm...',
      '.....ff.....',
    ],
    party: [[5, 3], [4, 4], [6, 4], [5, 2], [6, 2], [4, 3], [7, 3]],
    foes: [['lancer', 1, 1], ['shade', 10, 1], ['skybow', 0, 4], ['storm', 11, 4], ['windrider', 5, 7], ['bulwark', 6, 0]],
  },
  {
    name: 'Isle 5 · Crystal Teeth', objective: 'rout', par: 9,
    brief: 'Crystal walls split the isle. Mind line of sight — shooters cannot fire through crystal or pine.',
    rows: [
      '....#....#..',
      '.f..#..h.#..',
      '....#....#..',
      '..mm.bb.mm..',
      '....#....#..',
      '.h..#..f.#..',
      '....#....#..',
      '..f...m...f.',
    ],
    party: [[1, 6], [0, 7], [2, 7], [1, 5], [3, 7], [0, 5], [2, 5]],
    foes: [['storm', 10, 1], ['skybow', 11, 3], ['lancer', 8, 5], ['shade', 10, 6], ['bulwark', 8, 3], ['mender', 11, 6]],
  },
  {
    name: 'Isle 6 · Corsair Skyport', objective: 'boss', par: 9,
    brief: 'Captain Morvain holds the skyport. Defeat Morvain — the crew will scatter.',
    rows: [
      '..f..rr...f..',
      '.....rr......',
      '.h...rr...h..',
      '....frrf.....',
      '..mm.rr.mm...',
      '.....rr......',
      '.f...rr...f..',
      '.....rr......',
      '..m..rr..m...',
    ],
    party: [[5, 8], [4, 7], [6, 8], [5, 7], [4, 8], [3, 7], [7, 8]],
    foes: [['bulwark', 6, 2], ['skybow', 3, 1], ['storm', 9, 1], ['lancer', 4, 4], ['shade', 8, 4], ['mender', 6, 0], ['windrider', 10, 3]],
    boss: { name: 'Morvain', cls: 'lancer', x: 6, y: 1, hp: 48, atk: 12 },
  },
  {
    name: 'Isle 7 · The Umbral Throne', objective: 'boss', par: 11,
    brief: 'The Umbral Regent waits above the cloudsea. End the corsair reign.',
    rows: [
      '.....sss.....',
      '..f..s#s..f..',
      '.....h.h.....',
      '.ww..mmm..ww.',
      '.ww..f.f..ww.',
      '....bb.bb....',
      '..f...r...f..',
      '.....rrr.....',
      '..m..r.r..m..',
    ],
    party: [[5, 8], [4, 7], [6, 8], [5, 7], [4, 8], [3, 6], [7, 8]],
    foes: [['storm', 3, 1], ['skybow', 9, 1], ['bulwark', 5, 2], ['shade', 2, 5], ['windrider', 10, 5], ['mender', 6, 2], ['lancer', 4, 4]],
    boss: { name: 'Umbral Regent', cls: 'storm', x: 6, y: 0, hp: 46, atk: 12 },
  },
];
export { ENEMY_NAMES };
export const OBJECTIVE_TEXT = {
  rout: 'Rout every Corsair',
  seize: 'Seize the Dawn Shrine (end a turn on it)',
  survive: 'Survive the rounds shown',
  boss: 'Defeat the boss',
};
