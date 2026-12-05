// Tuning and the star system of ASTRA SURVEY: every number the world and the
// renderer share lives here, so a balance change is one edit in one place.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const STEP = 1 / 60;
export const MISSION_SECONDS = 360;
export const CREDIT_TARGET = 1800;
export const SHIP_THRUST = 300;
export const SHIP_TURN = 3.6;
export const SHIP_DRAG = 0.45;
export const FUEL_MAX = 100;
export const FUEL_BURN = 3.6;
export const HULL_MAX = 100;
export const SCAN_RANGE = 280;
export const SCAN_SECONDS = 1.2;
export const REFUEL_RANGE = 170;
export const WORLD_RADIUS = 2400;
export const POD_COUNT = 6;
export const POD_FUEL = 25;
export const POD_RICH_FUEL = 40;
export const BEST_KEY = 'astra-survey-best-credits';

// The Vela Reach: one star, one home station, six places worth reaching. Each
// site carries its own survey value, its own hazard and its own discovery line.
export const SITES = [
  {
    id: 'haven', name: 'HAVEN STATION', kind: 'station', color: '#8fd3ff', accent: '#d8f1ff',
    orbit: 340, angle: 0.6, radius: 26, value: 0, hazard: 'none',
    blurb: 'Home berth. Dock close and slow to refuel the Kestrel.',
    found: 'Haven Station — home berth, tanks topped off.',
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'ocean', color: '#2e9fd8', accent: '#7fd4ff',
    orbit: 640, angle: 2.4, radius: 46, value: 220, hazard: 'none',
    blurb: 'A blue marble ocean world. Something glints under the ice shelf.',
    found: 'Thalassa — ocean found, shelf mapped (+220 cr).',
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'volcanic', color: '#e8542f', accent: '#ffb347',
    orbit: 900, angle: 4.4, radius: 40, value: 260, hazard: 'heat',
    blurb: 'A volcanic world. Lava rivers glow — keep clear, the hull cooks.',
    found: 'Cinder — lava flows charted (+260 cr).',
  },
  {
    id: 'verdania', name: 'VERDANIA', kind: 'jungle', color: '#4fbf5a', accent: '#a8e063',
    orbit: 1150, angle: 1.1, radius: 52, value: 300, hazard: 'none',
    blurb: 'A green jungle world, cloud bands hiding a ruined ring city.',
    found: 'Verdania — ring-city ruins (+300 cr).',
  },
  {
    id: 'glaciem', name: 'GLACIEM', kind: 'ice', color: '#bfe8ff', accent: '#ffffff',
    orbit: 1420, angle: 5.5, radius: 38, value: 240, hazard: 'none',
    blurb: 'An ice moon, cracked glaciers over a dark subsurface sea.',
    found: 'Glaciem — subsurface sea found (+240 cr).',
  },
  {
    id: 'halcyon', name: 'HALCYON', kind: 'gas', color: '#e8b45a', accent: '#ffe9b0',
    orbit: 1560, angle: 2.0, radius: 58, value: 300, hazard: 'none',
    blurb: 'A ringed gas giant. Its storm lanes hide the belt’s safe passages.',
    found: 'Halcyon — ring system charted (+300 cr).',
  },
  {
    id: 'ilya', name: 'COMET ILYA', kind: 'comet', color: '#a8e6ff', accent: '#ffffff',
    orbit: 1750, angle: 4.8, radius: 22, value: 260, hazard: 'none',
    blurb: 'A fast comet, ice-bright. Catch it and crack its tanks.',
    found: 'Comet Ilya — ice harvested (+260 cr).',
  },
  {
    id: 'meridian', name: 'SS MERIDIAN', kind: 'derelict', color: '#c9a86a', accent: '#ffe9b0',
    orbit: 1680, angle: 3.3, radius: 30, value: 280, hazard: 'none',
    blurb: 'A dead colony ship, drifting silent for forty years.',
    found: 'SS Meridian — black box recovered (+280 cr).',
  },
  {
    id: 'shard', name: 'THE SHARD', kind: 'anomaly', color: '#b678f0', accent: '#e3b8ff',
    orbit: 1950, angle: 0.2, radius: 34, value: 320, hazard: 'radiation',
    blurb: 'A crystal anomaly that hums. It pays best — and bites hardest.',
    found: 'The Shard — harmonics recorded (+320 cr).',
  },
];

// The ninth world is not on any chart at launch: only the Shard's harmonics
// reveal it, far out past the belt, worth more than any world before it.
export const WANDERER = {
  id: 'wanderer', name: 'PALE WANDERER', kind: 'rogue', color: '#9d8fd0', accent: '#d8ccff',
  orbit: 2250, angle: 5.9, radius: 30, value: 400, hazard: 'none',
  blurb: 'A rogue planet, cold and unlit. Nobody has ever surveyed it.',
  found: 'Pale Wanderer — the ninth world (+400 cr).',
};

// Short labels for the survey bonuses the HUD shows once each is earned.
export const BONUS_LABELS = {
  podsMarked: 'PODS MARKED',
  heatShield: 'HEAT SHIELD',
  wideScan: 'WIDE SCAN',
  richPods: 'RICH PODS',
  thinBelt: 'THIN BELT',
  wanderer: 'WANDERER SIGNAL',
};
