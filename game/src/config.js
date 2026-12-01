// Embervale — every number the game balances on, in one place: the size of the
// clearing, how long a day lasts, what the player and the wolves can do, what
// gathering yields and what building costs. Nothing else in the game hard-codes
// a number that matters; change it here and the whole game retunes.
export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1100;
export const DAY_LENGTH = 120; // seconds of game time in one day
export const NIGHT_START = 0.72; // timeOfDay fraction when night falls
export const WIN_DAY = 4; // live until dawn of this day to win
export const PLAYER_SPEED = 170;
export const PLAYER_RADIUS = 14;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const PLAYER_MAX_WARMTH = 100;
export const AXE_RANGE = 48;
export const AXE_DAMAGE = 22;
export const AXE_ARC = 1.1; // radians either side of the aim direction
export const AXE_COOLDOWN = 0.35;
export const CAMPFIRE_COST = { wood: 5, stone: 2 };
export const BARRICADE_COST = { wood: 4, stone: 0 };
export const CAMPFIRE_RADIUS = 150; // warmth and light radius
export const CAMPFIRE_WOLF_SLOW = 0.55; // wolf speed factor inside the light
export const WOLF_HP = 40;
export const WOLF_SPEED = 96;
export const WOLF_DAMAGE = 9;
export const WOLF_RADIUS = 13;
export const WOLF_ATTACK_COOLDOWN = 0.9;
export const WOLF_MEAT_DROP = 2;
export const TREE_COUNT = 26;
export const ROCK_COUNT = 14;
export const BUSH_COUNT = 10;
export const TREE_HITS = 3; // swings to fell a tree
export const ROCK_HITS = 3; // swings to break a rock
export const HUNGER_DRAIN = 0.25; // per second
export const NIGHT_WARMTH_DRAIN = 1.2; // per second, away from a fire
export const FIRE_WARMTH_REGEN = 3.0; // per second, inside a fire's radius
export const DAY_WARMTH_REGEN = 1.0; // per second
export const BERRY_HUNGER = 18;
export const BERRY_HEALTH = 4;
export const MEAT_HUNGER = 30;
export const MEAT_HEALTH = 10;
