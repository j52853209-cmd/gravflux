export const COLS = 10;
export const ROWS = 14;
export const CELL_SIZE = 38;

export const ELEMENTS = {
  CORE: {
    id: 'CORE',
    name: 'Alloy',
    base: '#4b5b73',
    light: '#768aa6',
    dark: '#2b3545',
    glow: 'rgba(118, 138, 166, 0.45)',
    glyph: 'diamond'
  },
  PYRO: {
    id: 'PYRO',
    name: 'Pyro',
    base: '#d9483b',
    light: '#ff7d6b',
    dark: '#8a231c',
    glow: 'rgba(255, 102, 74, 0.55)',
    glyph: 'flame'
  },
  CRYO: {
    id: 'CRYO',
    name: 'Cryo',
    base: '#2b9eb3',
    light: '#6ce5f5',
    dark: '#165a6b',
    glow: 'rgba(108, 229, 245, 0.55)',
    glyph: 'crystal'
  },
  VOLT: {
    id: 'VOLT',
    name: 'Volt',
    base: '#d99b26',
    light: '#ffd866',
    dark: '#85580c',
    glow: 'rgba(255, 216, 102, 0.55)',
    glyph: 'bolt'
  },
  VOID: {
    id: 'VOID',
    name: 'Void',
    base: '#7c4dff',
    light: '#b494ff',
    dark: '#4622a3',
    glow: 'rgba(180, 148, 255, 0.55)',
    glyph: 'ring'
  },
  HAZARD: {
    id: 'HAZARD',
    name: 'Obsidian',
    base: '#3a3d47',
    light: '#595d6b',
    dark: '#1d1f26',
    glow: 'rgba(120, 125, 140, 0.35)',
    glyph: 'crack'
  }
};

export const ELEMENT_KEYS = ['PYRO', 'CRYO', 'VOLT', 'VOID', 'CORE'];

export const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0]
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0]
  ],
  PLUS: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0]
  ]
};

export const SHAPE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const WALL_KICKS = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [-1, -1],
  [1, -1],
  [-2, 0],
  [2, 0],
  [0, 1]
];

export const BOSSES = [
  {
    id: 'cryo_warden',
    name: 'GLACIER WARDEN',
    title: 'Stage I Sentinel',
    maxHp: 900,
    attackInterval: 13,
    accent: '#4dd6eb',
    hazardType: 'FROST_LOCK',
    hazardLabel: 'Frost Lock (Freezes 2 tiles)',
    shape: 'hex'
  },
  {
    id: 'solar_forge',
    name: 'SOLAR ANVIL',
    title: 'Stage II Sentinel',
    maxHp: 1450,
    attackInterval: 11.5,
    accent: '#ff6d4d',
    hazardType: 'OBSIDIAN_RISE',
    hazardLabel: 'Obsidian Surge (+1 garbage row)',
    shape: 'diamond'
  },
  {
    id: 'volt_prism',
    name: 'ARC CONDUIT',
    title: 'Stage III Sentinel',
    maxHp: 2100,
    attackInterval: 10,
    accent: '#ffd152',
    hazardType: 'SHATTER_DROP',
    hazardLabel: 'Static Debris (Drops 3 obsidian blocks)',
    shape: 'tri'
  },
  {
    id: 'abyss_core',
    name: 'SINGULARITY CORE',
    title: 'Stage IV Overlord',
    maxHp: 2900,
    attackInterval: 9,
    accent: '#a97dff',
    hazardType: 'ABYSS_MIX',
    hazardLabel: 'Abyssal Pulse (Frost + Surge)',
    shape: 'oct'
  }
];

export const RELICS = [
  {
    id: 'plasma_capacitor',
    name: 'Plasma Capacitor',
    tag: 'GRAVITY',
    accent: '#ffd866',
    desc: 'Gravity Shift costs 30% less energy and blasts the Boss for 140 shock damage.'
  },
  {
    id: 'cryo_prism',
    name: 'Cryo Prism',
    tag: 'ELEMENT',
    accent: '#6ce5f5',
    desc: 'Thermal Shock & Superconduct deal +60% damage and stall Boss attack timer by 4.5s.'
  },
  {
    id: 'volatile_core',
    name: 'Volatile Core',
    tag: 'OFFENSE',
    accent: '#ff7d6b',
    desc: 'Every 4th piece spawns primed with a Pyro Blast that vaporizes adjacent hazards on lock.'
  },
  {
    id: 'chain_amplifier',
    name: 'Chain Amplifier',
    tag: 'COMBO',
    accent: '#b494ff',
    desc: 'Gravity Cascades & multi-line combos gain +70% extra Boss damage and score per chain.'
  },
  {
    id: 'aegis_matrix',
    name: 'Aegis Matrix',
    tag: 'DEFENSE',
    accent: '#7be3a8',
    desc: 'Every line clear automatically purges 2 frozen or obsidian hazard tiles on the board.'
  },
  {
    id: 'kinetic_thrusters',
    name: 'Kinetic Thrusters',
    tag: 'TEMPO',
    accent: '#ffa84c',
    desc: 'Hard Drops deal 12 direct Boss damage per row dropped and grant +6 Shift Energy.'
  },
  {
    id: 'quantum_hold',
    name: 'Quantum Hold',
    tag: 'TACTICAL',
    accent: '#72b7ff',
    desc: 'Swapping Hold or selecting from the Tactical Queue grants +15 Shift Energy (once per lock).'
  },
  {
    id: 'void_siphon',
    name: 'Void Siphon',
    tag: 'ELEMENT',
    accent: '#c28fff',
    desc: 'Clearing any Void tile dissolves the lowest garbage tile and charges +20 Shift Energy.'
  }
];

export const REACTIONS = {
  THERMAL_SHOCK: {
    id: 'THERMAL_SHOCK',
    name: 'THERMAL SHOCK',
    color: '#ff9666',
    damage: 210,
    score: 450
  },
  OVERLOAD: {
    id: 'OVERLOAD',
    name: 'OVERLOAD ARC',
    color: '#ffe066',
    damage: 240,
    score: 520
  },
  SUPERCONDUCT: {
    id: 'SUPERCONDUCT',
    name: 'SUPERCONDUCT',
    color: '#73f0ff',
    damage: 190,
    score: 420
  },
  SINGULARITY: {
    id: 'SINGULARITY',
    name: 'VOID SINGULARITY',
    color: '#c299ff',
    damage: 200,
    score: 480
  }
};

export const THEMES = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Forge',
    boardTop: '#0d121b',
    boardBottom: '#090c12',
    gridLine: 'rgba(130, 152, 185, 0.08)',
    dangerLine: 'rgba(255, 92, 74, 0.24)',
    bossBgInner: '#141c2b',
    bossBgOuter: '#090c13'
  },
  shogun: {
    id: 'shogun',
    name: 'Crimson Shogun',
    boardTop: '#190f14',
    boardBottom: '#0d080b',
    gridLine: 'rgba(235, 130, 120, 0.09)',
    dangerLine: 'rgba(255, 196, 86, 0.28)',
    bossBgInner: '#26131a',
    bossBgOuter: '#0f080b'
  },
  glacier: {
    id: 'glacier',
    name: 'Arctic Prism',
    boardTop: '#0c1a26',
    boardBottom: '#07111a',
    gridLine: 'rgba(120, 215, 245, 0.1)',
    dangerLine: 'rgba(255, 110, 130, 0.25)',
    bossBgInner: '#112638',
    bossBgOuter: '#08131d'
  },
  solar: {
    id: 'solar',
    name: 'Solar Void',
    boardTop: '#161224',
    boardBottom: '#0b0914',
    gridLine: 'rgba(186, 148, 255, 0.09)',
    dangerLine: 'rgba(255, 170, 74, 0.28)',
    bossBgInner: '#211936',
    bossBgOuter: '#0d0917'
  }
};

export const MODES = {
  campaign: {
    id: 'campaign',
    name: 'BOSS RUSH',
    desc: 'Battle Sentinel Bosses, counter hazards, and draft Relics after every kill.'
  },
  endless: {
    id: 'endless',
    name: 'ENDLESS FLUX',
    desc: 'Pure high-speed survival with escalating gravity and Relic drafts every 12 lines.'
  }
};

