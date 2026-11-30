// Embervale: every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on the screen
// size. The world itself is larger than the screen and the camera follows the survivor.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: daylight, then dusk, then night, then dawn. Fractions of the day. */
export const DAY = {
  seconds: 150,
  duskStart: 0.62,
  nightStart: 0.72,
  dawnStart: 0.96,
  /** Survive until the dawn of this day to win. */
  winDay: 4,
};

export const PLAYER = {
  radius: 15,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Seconds between axe swings. */
  swingCooldown: 0.45,
  /** How far the axe reaches, in pixels. */
  swingRange: 70,
  /** Hunger lost per second; an empty belly starts eating health. */
  hungerDrain: 0.42,
  starveDamage: 2.0,
  freezeDamage: 1.5,
  /** Warmth lost per second at night away from a fire. */
  chillDrain: 2.2,
  /** Health regained per second while well fed. */
  regen: 1.6,
  /** Hits to fell a tree, crack a rock, kill a wolf. */
  treeHits: 3,
  rockHits: 4,
  wolfHits: 3,
};

export const GATHER = {
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 3,
  meatPerWolf: 2,
  berryFood: 18,
  meatFood: 35,
  /** Seconds until a picked bush grows berries again. */
  bushRegrow: 60,
};

/** What a building costs, and what it does. */
export const BUILD = {
  campfire: { wood: 5, stone: 3, glow: 170, warm: 150, label: 'Campfire' },
  barricade: { wood: 4, label: 'Barricade' },
  /** How far from the survivor a building may be placed. */
  placeRange: 150,
};

export const WOLF = {
  radius: 13,
  speed: 155,
  chaseRange: 340,
  biteRange: 30,
  biteDamage: 8,
  biteCooldown: 0.9,
  /** Wolves keep clear of a lit campfire's glow. */
  fireKeepOut: 118,
  /** Wolves per night: 2 on night one, one more each night after. */
  basePack: 2,
  maxPack: 6,
};

export const WORLD_GEN = {
  trees: 52,
  rocks: 24,
  bushes: 28,
  grassTufts: 260,
  groundPatches: 90,
  /** Nothing spawns this close to the survivor's start. */
  spawnClear: 130,
};

export const PALETTE = {
  sky: '#0e1420',
  grass: '#4a7c3a',
  grassDark: '#3d6b31',
  grassLight: '#59894a',
  dirt: '#7a6248',
  treeTrunk: '#6b4a2f',
  treeTop: '#2e6b2f',
  treeTopLight: '#3f8a3a',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2f5d2a',
  berry: '#e5484d',
  player: '#2f8f83',
  playerDark: '#1f6a60',
  playerSkin: '#e8b98a',
  wolf: '#7a7f8a',
  wolfDark: '#5c616c',
  wolfEye: '#ff5a4e',
  fireCore: '#ffd23f',
  fireMid: '#ff8c2f',
  fireEdge: '#e5484d',
  barricade: '#8a6a42',
  barricadeDark: '#6b4f30',
  hudPanel: 'rgba(12, 18, 14, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b9b39a',
  health: '#e5484d',
  hunger: '#ff9f2f',
  warmth: '#4fc3f7',
  title: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
