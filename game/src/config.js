// One place for every number the game balances on: the field, the ship, the six worlds and
// what each one is worth. Nothing here is read from the network; the art is drawn from these
// colours and the seeded world, so the game is the same offline as on.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'stardrift-best-credits';

export const SHIP = {
  radius: 13,
  accel: 260,
  maxSpeed: 300,
  drag: 0.45,
  fuelMax: 100,
  thrustDrain: 2.6,
  idleDrain: 0.12,
  hullMax: 100,
  mineRange: 110,
  mineRate: 26,
};

export const SURVEY_RADIUS = 86;
export const SURVEY_SECONDS = 2.2;
export const DOCK_RADIUS = 78;
export const LOW_FUEL = 30;

// The six worlds of the Meridian Reach. Each has its own palette, a resource it is rich in and
// a survey reward; the log names them, so a screenshot's log is a record of real finds.
export const PLANETS = [
  { name: 'Aurelia', resource: 'Helium-3', amount: 42, credits: 150, radius: 46, color: '#e8b34b', dark: '#8a5a1d', glow: 'rgba(232,179,75,0.55)', x: 1010, y: 150, detail: 'dunes' },
  { name: 'Thalassa', resource: 'Liquid water', amount: 60, credits: 150, radius: 52, color: '#4aa8e8', dark: '#1d4e7a', glow: 'rgba(74,168,232,0.55)', x: 300, y: 520, detail: 'ocean' },
  { name: 'Pyrrhos', resource: 'Obsidian glass', amount: 35, credits: 180, radius: 40, color: '#e85a3c', dark: '#7a2413', glow: 'rgba(232,90,60,0.55)', x: 1080, y: 520, detail: 'lava' },
  { name: 'Viridis', resource: 'Xenoflora', amount: 48, credits: 180, radius: 44, color: '#6fc95a', dark: '#2c5a24', glow: 'rgba(111,201,90,0.55)', x: 210, y: 160, detail: 'jungle' },
  { name: 'Glaciem', resource: 'Water ice', amount: 55, credits: 150, radius: 38, color: '#cfe8f5', dark: '#6a8fa8', glow: 'rgba(207,232,245,0.55)', x: 640, y: 110, detail: 'ice' },
  { name: 'Zephyr', resource: 'Storm gas', amount: 70, credits: 220, radius: 58, color: '#b48ae8', dark: '#5a3a8a', glow: 'rgba(180,138,232,0.55)', x: 640, y: 620, detail: 'rings', ringed: true },
];

export const STATION = { x: 640, y: 360, name: 'Meridian Station' };
export const ASTEROID_COUNT = 20;
export const CELL_COUNT = 6;
export const ORE_PRICE = 3;

// Ancient relics drifting in the open field: fly close to recover one. Each names itself in
// the log, so a screenshot's log is a record of real finds.
export const RELIC_COUNT = 3;
export const RELICS = [
  { name: 'Derelict Probe', data: 25, credits: 60 },
  { name: 'Data Cache', data: 30, credits: 80 },
  { name: 'Alien Artifact', data: 35, credits: 100 },
];
export const RELIC_RADIUS = 32;

// The comet: a bright wanderer crossing the Reach. Its path is a pure function of the clock,
// so the same seed and the same moment always show it in the same place.
export const COMET_PERIOD = 56;
export const COMET_CROSS = 50;
