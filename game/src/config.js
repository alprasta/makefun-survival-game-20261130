// Every tuning number and colour in one place. The canvas is a fixed 1280x720
// logical area; the world is 2400x1600 and the camera follows the player.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day/night cycle, in seconds. */
export const DAY_LENGTH = 150;
export const WIN_DAY = 5;

export const PLAYER = {
  radius: 16,
  speed: 205,
  gatherRange: 115,
  attackRange: 95,
  pickupRange: 80,
};

export const VITALS = {
  hungerDrain: 0.32, // per second: ~5 minutes to empty from full
  regenRate: 1.6, // hp/s while hunger > 60
  starveRate: 2.2, // hp/s while hunger is 0
  shelterHeal: 2.0, // hp/s near your shelter at night
};

export const NODE = {
  tree: { hp: 3, yield: 1, item: 'wood', respawn: 26 },
  rock: { hp: 3, yield: 1, item: 'stone', respawn: 30 },
  berry: { hp: 1, yield: 2, item: 'berry', respawn: 22 },
  mushroom: { hp: 1, yield: 2, item: 'mushroom', respawn: 24 },
};

export const FOOD = {
  berry: { hunger: 18, health: 0, label: 'Wild Berries' },
  mushroom: { hunger: 12, health: 4, label: 'Mushroom' },
  meal: { hunger: 45, health: 10, label: 'Roasted Meal' },
};

// Crafting recipes. Costs are paid from the inventory; buildings are placed in
// front of the player with the same placement call the player uses.
export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', desc: 'Light at night. Cook meals with E nearby. Scares wolves.',
    cost: { wood: 5, stone: 3 }, key: '1',
  },
  {
    id: 'shelter', name: 'Shelter', desc: 'A thatch hut. Stand near it at night to slowly heal.',
    cost: { wood: 8 }, key: '2',
  },
  {
    id: 'fence', name: 'Spike Fence', desc: 'Wooden spikes. Blocks wolves from reaching you.',
    cost: { wood: 4 }, key: '3',
  },
  {
    id: 'torch', name: 'Torch', desc: 'Portable light. Widens your light radius at night.',
    cost: { wood: 2 }, key: '4',
  },
];

export const WOLF = {
  hp: 60,
  speed: 96,
  speedPerDay: 6,
  damage: 8,
  attackCooldown: 1.2,
  hatchetDamage: 34,
  fireScareRadius: 170,
};

export const PALETTE = {
  grass: '#5d8a3c',
  grassDark: '#4c7430',
  grassLight: '#6f9c48',
  dirt: '#8a6b45',
  pond: '#3f7fa8',
  pondDeep: '#2c5f82',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#4a8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c0392b',
  mushroomCap: '#d94f3d',
  mushroomStem: '#efe3c8',
  flower: '#e8a0c8',
  playerTunic: '#3f7a4e',
  playerSkin: '#e8b98a',
  playerHair: '#5a3a22',
  playerPants: '#4a3a2c',
  wolf: '#3a3f4a',
  wolfDark: '#262a33',
  wolfEye: '#ff5a3c',
  fire: '#ff9a2e',
  fireCore: '#ffd94d',
  panel: 'rgba(18, 24, 16, 0.88)',
  panelEdge: '#5a6b4a',
  text: '#f2f0e4',
  muted: '#b8c4a8',
  accent: '#ffd94d',
  danger: '#e5534b',
  good: '#7ed957',
  barHealth: '#e5534b',
  barHunger: '#f2a541',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'thornvale.best-days';
