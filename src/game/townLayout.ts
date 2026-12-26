export const WORLD_HALF = 160; // 320m x 320m expanded open-world island!
export const GRID_SIZE = 160; // 2.0m crisp snow/road cells -> fast 60 FPS
export const CELL_SIZE = (WORLD_HALF * 2) / GRID_SIZE; // 2.0m

export const DAY_NAMES = [
  'Morning Flurries',
  'Amber Snowfall',
  'Coastal Breeze',
  'Cozy Blizzard',
  'Cocoa Peak',
  'Lantern Frost',
  'Golden Powder',
];

export type BiomeType = 'water' | 'shallow' | 'sand' | 'desert' | 'mud' | 'grass' | 'snow' | 'mountain';

export interface ZoneDef {
  id: string;
  name: string;
  x: number;
  z: number;
  heading: number;
  color: string;
}

export const ISLAND_ZONES: ZoneDef[] = [
  { id: 'central', name: 'Central Town', x: 18, z: 0, heading: -Math.PI / 2, color: '#ff7a1a' },
  { id: 'highway', name: 'West Highway', x: -86, z: 4, heading: 0, color: '#f59e0b' },
  { id: 'oasis', name: 'Sunset Oasis', x: -108, z: -40.5, heading: -Math.PI / 2, color: '#eab308' },
  { id: 'harbor', name: 'Harbor Bay', x: 8, z: 82, heading: Math.PI / 2, color: '#38bdf8' },
  { id: 'north', name: 'North Peaks', x: 18, z: -96, heading: Math.PI / 2, color: '#e2e8f0' },
  { id: 'east', name: 'East Village', x: 74, z: 4, heading: 0, color: '#34d399' },
  { id: 'alpine', name: 'Alpine Pass', x: 88, z: -54, heading: 0.4, color: '#6ee7b7' },
  { id: 'airstrip', name: 'Coastal Airstrip', x: 84, z: 98, heading: Math.PI / 2, color: '#a78bfa' },
];

export interface BuildingDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  style: 'bakery' | 'cottage' | 'lodge' | 'garage';
  roofColor: number;
  wallColor: number;
  awningColor: number;
}

export interface FriendDef {
  id: number;
  name: string;
  x: number;
  z: number;
  lookAtX: number;
  lookAtZ: number;
  coatColor: number;
  patchX: number;
  patchZ: number;
  patchRadius: number;
}

export interface BridgeDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export interface RoadSegmentDef {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
  surface: 'asphalt' | 'sand' | 'mud';
}

export interface PropCircle {
  x: number;
  z: number;
  r: number;
}

export interface RectCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MountainDef {
  x: number;
  z: number;
  r: number;
  h: number;
  rot: number;
}

export interface TownLayout {
  buildings: BuildingDef[];
  friends: FriendDef[];
  bridges: BridgeDef[];
  turbines: { x: number; z: number; rot: number }[];
  mountains: MountainDef[];
  pinePositions: { x: number; z: number; scale: number; rot: number }[];
  palmPositions: { x: number; z: number; scale: number; rot: number }[];
  lampPositions: { x: number; z: number }[];
  snowmanPositions: { x: number; z: number; rot: number }[];
  conePositions: { x: number; z: number }[];
  staticColliders: PropCircle[];
  buildingColliders: RectCollider[];
  roadMask: Uint8Array;
  roadLineMask: Uint8Array;
  bridgeMask: Uint8Array;
  totalRoadCells: number;
  isletPos: { x: number; z: number };
  oasisPos: { x: number; z: number };
}

// 4 iconic bridges linking all 8 island districts across turquoise water
export const BRIDGES: BridgeDef[] = [
  // 1. Diagonal South Bridge: West Highway (-86, 108) -> South Harbor (-6, 82)
  { id: 'south_span', x1: -86, z1: 108, x2: -6, z2: 82, halfWidth: 4.2 },
  // 2. Central Lagoon Bridge: Harbor Bay (-2, 74) -> Central Town (-2, 22)
  { id: 'lagoon_span', x1: -2, z1: 74, x2: -2, z2: 22, halfWidth: 4.2 },
  // 3. North Bay Bridge: Central Town (-2, -22) -> North Peaks (-2, -88)
  { id: 'north_span', x1: -2, z1: -22, x2: -2, z2: -88, halfWidth: 4.2 },
  // 4. East Cove Bridge: Harbor Bay (30, 82) -> Coastal Airstrip (74, 82)
  { id: 'east_cove_span', x1: 30, z1: 82, x2: 74, z2: 82, halfWidth: 4.2 },
];

// Single source of truth for angled switchback, oasis loop, and mud trail segments
export const CUSTOM_ROAD_SEGMENTS: RoadSegmentDef[] = [
  // Alpine Switchback Pass (NE climbing S-curves linking North Peaks & East Village)
  { x1: 42, z1: -96, x2: 86, z2: -96, halfWidth: 3.9, surface: 'asphalt' },
  { x1: 86, z1: -96, x2: 114, z2: -86, halfWidth: 3.9, surface: 'asphalt' },
  { x1: 114, z1: -86, x2: 114, z2: -64, halfWidth: 3.9, surface: 'asphalt' },
  { x1: 114, z1: -64, x2: 84, z2: -50, halfWidth: 3.9, surface: 'asphalt' },
  { x1: 84, z1: -50, x2: 84, z2: -10, halfWidth: 3.9, surface: 'asphalt' },
  // Summit Overlook spur
  { x1: 114, z1: -86, x2: 126, z2: -104, halfWidth: 4.1, surface: 'asphalt' },

  // Sunset Oasis & Dune Loop (Far West desert encircling the palm oasis)
  { x1: -86, z1: -38, x2: -122, z2: -42, halfWidth: 3.8, surface: 'sand' },
  { x1: -122, z1: -42, x2: -136, z2: -10, halfWidth: 3.8, surface: 'sand' },
  { x1: -136, z1: -10, x2: -134, z2: 26, halfWidth: 3.8, surface: 'sand' },
  { x1: -134, z1: 26, x2: -112, z2: 44, halfWidth: 3.8, surface: 'sand' },
  { x1: -112, z1: 44, x2: -86, z2: 36, halfWidth: 3.8, surface: 'sand' },

  // Coastal Mud Trail connecting East Village down to the Coastal Airstrip
  { x1: 84, z1: 22, x2: 92, z2: 46, halfWidth: 3.8, surface: 'mud' },
  { x1: 92, z1: 46, x2: 96, z2: 64, halfWidth: 3.8, surface: 'mud' },
  { x1: 96, z1: 64, x2: 96, z2: 82, halfWidth: 3.8, surface: 'mud' },
];

export const AIRSTRIP_RECT = {
  minX: 72,
  maxX: 140,
  minZ: 91.5,
  maxZ: 104.5,
};

export const OASIS_CENTER = { x: -115, z: 2 };
export const ISLET_CENTER = { x: 18, z: 48 };

function distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

export function isOnBridge(x: number, z: number): boolean {
  for (const b of BRIDGES) {
    if (distToSegment(x, z, b.x1, b.z1, b.x2, b.z2) <= b.halfWidth) {
      return true;
    }
  }
  return false;
}

// Deterministic sculpted 320m x 320m island shape with lagoons, oasis, switchback ridge & airstrip peninsula
export function sampleIslandMask(x: number, z: number): number {
  // West Highway coastal peninsula (extended N/S so both highway ends and South Bridge ramp sit solidly on land)
  const wPen = Math.max(0, 1 - Math.hypot((x + 86) / 40, z / 152));
  // Sunset Dunes & Oasis bulge on far west (wide enough to ground all 7 ridge wind turbines)
  const duneBulge = Math.max(0, 1 - Math.hypot((x + 124) / 56, (z - 2) / 98));

  // Central Town main landmass
  const central = Math.max(0, 1 - Math.hypot((x - 18) / 48, z / 44));

  // East Village landmass
  const east = Math.max(0, 1 - Math.hypot((x - 76) / 36, (z - 8) / 40));

  // Alpine Switchback Pass NE ridge (extended to ground summit chalet & full switchback bends)
  const alpine = Math.max(0, 1 - Math.hypot((x - 104) / 62, (z + 82) / 64));

  // Solid alpine land bridge linking North Peaks (42,-96) <-> Alpine Pass (86,-96)
  const northAlpineBridge = Math.max(0, 1 - Math.hypot((x - 64) / 42, (z + 96) / 26));

  // Solid mountain saddle linking Alpine Pass (84,-50) <-> East Village (84,-10)
  const alpineEastBridge = Math.max(0, 1 - Math.hypot((x - 84) / 28, (z + 30) / 36));

  // South Harbor Bay landmass
  const south = Math.max(0, 1 - Math.hypot((x - 8) / 44, (z - 92) / 30));

  // Coastal Airstrip SE peninsula (wide enough to ground hangar, tower, depot & full runway)
  const airstrip = Math.max(0, 1 - Math.hypot((x - 108) / 56, (z - 94) / 46));

  // Mud Trail causeway bridging East Village and Coastal Airstrip
  const mudStrip = Math.max(0, 1 - Math.hypot((x - 92) / 24, (z - 52) / 40));

  // North Snowy Alpine landmass
  const north = Math.max(0, 1 - Math.hypot((x - 18) / 58, (z + 106) / 38));

  // Lighthouse islet inside central turquoise lagoon
  const islet = Math.max(0, 1 - Math.hypot((x - ISLET_CENTER.x) / 8.5, (z - ISLET_CENTER.z) / 8.5));

  // Organic coastline ripple
  const noise =
    Math.sin(x * 0.055) * Math.cos(z * 0.05) * 0.065 +
    Math.sin((x + z) * 0.095) * 0.03;

  let raw =
    Math.max(
      wPen,
      duneBulge,
      central,
      east,
      alpine,
      northAlpineBridge,
      alpineEastBridge,
      south,
      airstrip,
      mudStrip,
      north,
      islet,
    ) + noise;

  // Carve turquoise lagoons separating West Highway, Central Town, Harbor & North Peaks
  const lagoonSouth = Math.max(0, 1 - Math.hypot((x + 36) / 30, (z - 48) / 26)) * 0.62;
  const lagoonNorth = Math.max(0, 1 - Math.hypot((x + 36) / 30, (z + 52) / 30)) * 0.64;
  // Carve East Cove bay under the 4th East Cove Bridge
  const eastCove = Math.max(0, 1 - Math.hypot((x - 52) / 21, (z - 72) / 26)) * 0.56;
  // Carve shimmering Palm Oasis water inside the Sunset Oasis dune loop
  const oasisPool = Math.max(0, 1 - Math.hypot((x - OASIS_CENTER.x) / 11.5, (z - OASIS_CENTER.z) / 14.5)) * 0.72;

  raw -= Math.max(lagoonSouth, lagoonNorth, eastCove, oasisPool);

  return Math.max(0, Math.min(1, raw));
}

export function isLandOrBridge(x: number, z: number): boolean {
  if (isOnBridge(x, z) || isOnRoad(x, z)) return true;
  return sampleIslandMask(x, z) > 0.24;
}

export function getBiome(x: number, z: number): BiomeType {
  const m = sampleIslandMask(x, z);
  if (m <= 0.14) return 'water';
  if (m <= 0.24) return 'shallow';
  // Sunset Dunes desert peninsula (excluding oasis shoreline)
  if (x < -98 && z > -66 && z < 66 && m > 0.24) {
    if (Math.hypot((x - OASIS_CENTER.x) / 18, (z - OASIS_CENTER.z) / 22) < 1) return 'sand';
    return 'desert';
  }
  // Coastal Mud Trail corridor between East Village and Airstrip
  if (x >= 76 && x <= 112 && z >= 22 && z <= 76 && m > 0.24) return 'mud';
  // Sandy beaches around Harbor Bay, Airstrip coast & Lighthouse islet
  if (m <= 0.32 && (z > 62 || Math.hypot(x - ISLET_CENTER.x, z - ISLET_CENTER.z) < 10)) return 'sand';
  // Snowy North Peaks & Alpine Switchback Pass
  if (z < -68 && m > 0.24) return 'snow';
  // High rocky alpine ridges
  if (m > 0.6 && ((x > 92 && z < -30) || (x < -38 && z < -70))) return 'mountain';
  return 'grass';
}

export function getZoneName(x: number, z: number): string {
  if (isOnBridge(x, z)) return 'Lagoon Bridge';
  if (x < -98 && z > -68 && z < 68) return 'Sunset Oasis';
  if (x < -58) return 'West Highway';
  if (x > 64 && z > 66) return 'Coastal Airstrip';
  if (x > 62 && z < -32) return 'Alpine Pass';
  if (z < -68) return 'North Peaks';
  if (z > 60) return 'Harbor Bay';
  if (x > 52) return 'East Village';
  return 'Central Town';
}

export function isOnRoad(x: number, z: number): boolean {
  // 1. All 4 ocean bridges
  if (isOnBridge(x, z)) return true;

  // 2. Coastal Airstrip wide runway & connector apron
  if (x >= AIRSTRIP_RECT.minX && x <= AIRSTRIP_RECT.maxX && z >= AIRSTRIP_RECT.minZ && z <= AIRSTRIP_RECT.maxZ) {
    return true;
  }
  if (x >= 70 && x <= 126 && Math.abs(z - 82) <= 4.0) return true;
  if (Math.abs(x - 76) <= 4.0 && z >= 80 && z <= 102) return true;
  if (Math.abs(x - 122) <= 3.8 && z >= 80 && z <= 94) return true;

  // 3. Angled Alpine Switchback Pass, Oasis Loop & Mud Trail segments
  for (const seg of CUSTOM_ROAD_SEGMENTS) {
    if (distToSegment(x, z, seg.x1, seg.z1, seg.x2, seg.z2) <= seg.halfWidth) return true;
  }

  // 4. West Coast long straight Desert Highway (x = -86, z from -108 to +112)
  if (Math.abs(x + 86) <= 4.0 && z >= -108 && z <= 112) return true;
  if (x >= -98 && x <= -82 && (Math.abs(z + 38) <= 3.6 || Math.abs(z - 36) <= 3.6)) return true;

  // 5. Central Town Grid (full-width waterfront avenue at x = -2)
  if (x >= -6.5 && x <= 44.5 && z >= -22.5 && z <= 22.5) {
    if (
      Math.abs(x + 2) <= 4.1 ||
      Math.abs(x - 18) <= 3.7 ||
      Math.abs(x - 40) <= 3.6 ||
      Math.abs(z + 18) <= 3.7 ||
      Math.abs(z) <= 3.7 ||
      Math.abs(z - 18) <= 3.7
    ) {
      return true;
    }
  }
  // Continuous N-S spine road connecting North Peaks -> Central Town -> Harbor Bay
  if (Math.abs(x + 2) <= 4.1 && z >= -96 && z <= 84) return true;

  // Connector from Central Town east to East Village
  if (Math.abs(z - 4) <= 3.7 && x >= 38 && x <= 88) return true;

  // 6. East Village mini grid
  if (x >= 60 && x <= 88 && z >= -14 && z <= 26) {
    if (Math.abs(x - 64) <= 3.4 || Math.abs(x - 84) <= 3.6 || Math.abs(z + 10) <= 3.4 || Math.abs(z - 22) <= 3.4) {
      return true;
    }
  }

  // 7. South Harbor Town avenues
  if (x >= -14 && x <= 34 && z >= 76 && z <= 104) {
    if (Math.abs(z - 82) <= 4.0 || Math.abs(z - 100) <= 3.5 || Math.abs(x + 6) <= 3.8 || Math.abs(x - 18) <= 3.6) {
      return true;
    }
  }

  // 8. North Alpine Village loop
  if (x >= -10 && x <= 46 && z >= -118 && z <= -90) {
    if (
      Math.abs(z + 96) <= 4.0 ||
      Math.abs(z + 114) <= 3.6 ||
      Math.abs(x + 2) <= 4.0 ||
      Math.abs(x - 20) <= 3.6 ||
      Math.abs(x - 42) <= 3.6
    ) {
      return true;
    }
  }

  return false;
}

export function isCenterDash(x: number, z: number): boolean {
  const dash = (coord: number) => Math.floor((coord + 400) * 0.42) % 2 === 0;
  if (Math.abs(x + 86) < 0.42 && z > -104 && z < 108 && dash(z)) return true;
  if (Math.abs(x + 2) < 0.42 && z > -94 && z < 80 && dash(z)) return true;
  if (distToSegment(x, z, -86, 108, -6, 82) < 0.48 && dash(x + z * 0.3)) return true;
  if (Math.abs(z - 82) < 0.42 && x > 28 && x < 120 && dash(x)) return true;
  if (Math.abs(z - 98) < 0.48 && x > 76 && x < 136 && dash(x * 0.65)) return true;
  if ((Math.abs(x - 18) < 0.42 || Math.abs(x - 40) < 0.42) && z > -18 && z < 18 && dash(z)) return true;
  if ((Math.abs(z) < 0.42 || Math.abs(z - 18) < 0.42 || Math.abs(z + 18) < 0.42) && x > -2 && x < 40 && dash(x)) return true;
  if (Math.abs(z - 4) < 0.42 && x > 40 && x < 84 && dash(x)) return true;
  if (Math.abs(z + 96) < 0.42 && x > -2 && x < 84 && dash(x)) return true;
  return false;
}

export function cellToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: -WORLD_HALF + (gx + 0.5) * CELL_SIZE,
    z: -WORLD_HALF + (gz + 0.5) * CELL_SIZE,
  };
}

export function worldToCell(x: number, z: number): { gx: number; gz: number } {
  return {
    gx: Math.floor((x + WORLD_HALF) / CELL_SIZE),
    gz: Math.floor((z + WORLD_HALF) / CELL_SIZE),
  };
}

export function createTownLayout(): TownLayout {
  const roadMask = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const roadLineMask = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const bridgeMask = new Uint8Array(GRID_SIZE * GRID_SIZE);
  let totalRoadCells = 0;

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const { x, z } = cellToWorld(gx, gz);
      const idx = gz * GRID_SIZE + gx;
      if (isOnBridge(x, z)) bridgeMask[idx] = 1;
      if (isOnRoad(x, z)) {
        roadMask[idx] = 1;
        totalRoadCells++;
        if (isCenterDash(x, z)) {
          roadLineMask[idx] = 1;
        }
      }
    }
  }

  // Detailed PBR buildings across all 8 districts (central, east, harbor, north, alpine, airstrip, west, oasis)
  const buildings: BuildingDef[] = [
    // Central Town 4 blocks
    { id: 'c_bakery', x: 8.0, z: -9.0, w: 6.4, d: 5.4, h: 4.2, rotY: 0, style: 'bakery', roofColor: 0x4b3832, wallColor: 0xead7be, awningColor: 0xff7a1a },
    { id: 'c_lodge', x: 29.0, z: -9.0, w: 7.0, d: 5.6, h: 4.9, rotY: 0, style: 'lodge', roofColor: 0x3b4958, wallColor: 0xc28353, awningColor: 0xe65c1c },
    { id: 'c_garage', x: 8.0, z: 9.0, w: 6.8, d: 5.6, h: 4.0, rotY: Math.PI, style: 'garage', roofColor: 0x404d5c, wallColor: 0xe2ceb0, awningColor: 0xff922b },
    { id: 'c_cottage', x: 29.0, z: 9.0, w: 6.2, d: 5.2, h: 3.9, rotY: Math.PI, style: 'cottage', roofColor: 0x5c3a2e, wallColor: 0xd9a778, awningColor: 0xd96b27 },

    // East Village hillside cottages
    { id: 'e_1', x: 74.0, z: 14.0, w: 5.8, d: 4.8, h: 3.8, rotY: -Math.PI / 2, style: 'cottage', roofColor: 0x4d342c, wallColor: 0xf1dec6, awningColor: 0xff7a1a },
    { id: 'e_2', x: 74.0, z: -3.5, w: 6.0, d: 4.6, h: 4.2, rotY: 0, style: 'bakery', roofColor: 0x3d4d5e, wallColor: 0xe7d2b4, awningColor: 0xf97316 },
    { id: 'e_3', x: 94.0, z: 8.0, w: 5.6, d: 5.0, h: 3.6, rotY: -Math.PI / 2, style: 'lodge', roofColor: 0x52392e, wallColor: 0xc98a5b, awningColor: 0xea580c },

    // South Harbor Bay coastal town
    { id: 's_1', x: 6.0, z: 91.0, w: 6.0, d: 4.6, h: 3.6, rotY: 0, style: 'bakery', roofColor: 0x2e5b73, wallColor: 0xf4e8d6, awningColor: 0xff7a1a },
    { id: 's_2', x: 27.0, z: 92.0, w: 5.6, d: 4.6, h: 3.9, rotY: -Math.PI / 2, style: 'garage', roofColor: 0x3c5263, wallColor: 0xe5d3b7, awningColor: 0x38bdf8 },
    { id: 's_3', x: -18.5, z: 95.0, w: 5.4, d: 4.6, h: 3.4, rotY: Math.PI / 2, style: 'cottage', roofColor: 0x5e4133, wallColor: 0xe7c39c, awningColor: 0xff8c2b },

    // North Peaks Alpine Village cabins
    { id: 'n_1', x: 9.0, z: -105.0, w: 6.6, d: 4.8, h: 4.5, rotY: 0, style: 'lodge', roofColor: 0x364454, wallColor: 0xb97b4c, awningColor: 0xff7a1a },
    { id: 'n_2', x: 31.0, z: -105.0, w: 5.8, d: 4.6, h: 4.0, rotY: 0, style: 'cottage', roofColor: 0x4b3832, wallColor: 0xe4d0b6, awningColor: 0xea6a19 },

    // Alpine Switchback Pass summit chalet
    { id: 'a_1', x: 132.0, z: -112.0, w: 6.4, d: 5.2, h: 4.6, rotY: -0.7, style: 'lodge', roofColor: 0x334155, wallColor: 0xb87b4d, awningColor: 0x34d399 },
    { id: 'a_2', x: 98.0, z: -72.0, w: 5.4, d: 4.6, h: 3.8, rotY: 0.4, style: 'cottage', roofColor: 0x4b3832, wallColor: 0xead7be, awningColor: 0xff7a1a },

    // Coastal Airstrip Hangar & Control Tower Lodge
    { id: 'ap_hangar', x: 112.0, z: 71.0, w: 13.0, d: 7.4, h: 5.6, rotY: 0, style: 'garage', roofColor: 0x334155, wallColor: 0xd8dee6, awningColor: 0xa78bfa },
    { id: 'ap_tower', x: 90.0, z: 112.0, w: 6.0, d: 5.2, h: 6.6, rotY: Math.PI, style: 'lodge', roofColor: 0x2f4356, wallColor: 0xe9e1d6, awningColor: 0x38bdf8 },
    { id: 'ap_depot', x: 128.0, z: 112.0, w: 6.6, d: 5.0, h: 3.9, rotY: Math.PI, style: 'garage', roofColor: 0x475569, wallColor: 0xe2ceb0, awningColor: 0xf59e0b },

    // West Highway roadhouse & desert diner stops
    { id: 'w_1', x: -75.0, z: -56.0, w: 5.8, d: 5.0, h: 3.6, rotY: -Math.PI / 2, style: 'garage', roofColor: 0x4a3d33, wallColor: 0xedd6b4, awningColor: 0xff7a1a },
    { id: 'w_2', x: -75.0, z: 12.0, w: 6.0, d: 5.0, h: 3.8, rotY: -Math.PI / 2, style: 'bakery', roofColor: 0x3e4d5e, wallColor: 0xe9cfac, awningColor: 0xf59e0b },
    { id: 'w_3', x: -75.0, z: 68.0, w: 5.6, d: 4.8, h: 3.5, rotY: -Math.PI / 2, style: 'cottage', roofColor: 0x5c3e2e, wallColor: 0xdca574, awningColor: 0xff8c2b },

    // Sunset Oasis desert outpost
    { id: 'o_1', x: -102.0, z: -18.0, w: 5.6, d: 4.8, h: 3.5, rotY: Math.PI / 2, style: 'cottage', roofColor: 0x7a5130, wallColor: 0xf1dcc0, awningColor: 0xeab308 },
    { id: 'o_2', x: -104.0, z: 24.0, w: 5.6, d: 4.6, h: 3.6, rotY: Math.PI / 2, style: 'bakery', roofColor: 0x6b472b, wallColor: 0xebd3b3, awningColor: 0xf97316 },
  ];

  const buildingColliders: RectCollider[] = buildings.map((b) => ({
    minX: b.x - b.w * 0.5 - 0.5,
    maxX: b.x + b.w * 0.5 + 0.5,
    minZ: b.z - b.d * 0.5 - 0.5,
    maxZ: b.z + b.d * 0.5 + 0.5,
  }));

  // 7 giant spinning wind turbines along the far western golden dune ridge
  const turbines = [
    { x: -148, z: -40, rot: 0.9 },
    { x: -150, z: -14, rot: 1.0 },
    { x: -149, z: 12, rot: 0.85 },
    { x: -146, z: 36, rot: 0.95 },
    { x: -136, z: 58, rot: 1.05 },
    { x: -134, z: -58, rot: 0.88 },
    { x: -112, z: -64, rot: 0.92 },
  ];

  // Dramatic snow-capped mountain ranges framing North Peaks, Alpine Pass & East ridge
  const mountains: MountainDef[] = [
    // NW peaks guarding North Bay
    { x: -46, z: -108, r: 22, h: 34, rot: 0.4 },
    { x: -28, z: -128, r: 18, h: 28, rot: 1.2 },
    // North alpine towering range
    { x: 54, z: -135, r: 20, h: 34, rot: 0.8 },
    { x: 20, z: -134, r: 19, h: 30, rot: 1.7 },
    { x: -4, z: -132, r: 18, h: 27, rot: 2.2 },
    // Alpine Switchback Pass soaring backdrops (kept safely off road curves!)
    { x: 138, z: -76, r: 19, h: 32, rot: 0.5 },
    { x: 138, z: -44, r: 17, h: 26, rot: 1.9 },
    { x: 94, z: -118, r: 17, h: 28, rot: 1.1 },
    // East Village ridge
    { x: 108, z: -12, r: 18, h: 24, rot: 2.8 },
    { x: 112, z: 18, r: 16, h: 21, rot: 0.9 },
    // Central-north rocky cliff peak
    { x: 58, z: -42, r: 14, h: 19, rot: 1.4 },
    // South-east coastal crag behind harbor
    { x: 42, z: 106, r: 12, h: 14, rot: 2.1 },
  ];

  // 12 Cheerful Orange-Scarf Friends distributed across the expanded 8-district island
  const friendSpecs: Omit<FriendDef, 'id'>[] = [
    // Central Town (2)
    { name: 'Pip', x: 12.5, z: -4.2, lookAtX: 18, lookAtZ: 0, coatColor: 0x3d6d8c, patchX: 18, patchZ: -4, patchRadius: 6 },
    { name: 'Milo', x: 23.5, z: 4.2, lookAtX: 18, lookAtZ: 0, coatColor: 0x5c7c4e, patchX: 18, patchZ: 6, patchRadius: 6 },
    // West Highway & Oasis (3)
    { name: 'Toby', x: -80.2, z: -42.0, lookAtX: -86, lookAtZ: -42, coatColor: 0x2e6470, patchX: -86, patchZ: -42, patchRadius: 6 },
    { name: 'Nora', x: -91.8, z: 10.0, lookAtX: -86, lookAtZ: 10, coatColor: 0x6b5a8a, patchX: -86, patchZ: 10, patchRadius: 6 },
    { name: 'Gus', x: -126.0, z: -4.0, lookAtX: -136, lookAtZ: -4, coatColor: 0x4b7466, patchX: -136, patchZ: -4, patchRadius: 6 },
    // Harbor Bay South (2)
    { name: 'Dot', x: -2.0, z: 76.5, lookAtX: -2, lookAtZ: 82, coatColor: 0x9b5a4d, patchX: -2, patchZ: 82, patchRadius: 6 },
    { name: 'Leo', x: 22.0, z: 87.5, lookAtX: 22, lookAtZ: 82, coatColor: 0x3b587a, patchX: 22, patchZ: 82, patchRadius: 6 },
    // North Peaks Alpine Village (2)
    { name: 'Fern', x: 4.0, z: -90.5, lookAtX: -2, lookAtZ: -96, coatColor: 0x4f7349, patchX: -2, patchZ: -96, patchRadius: 6 },
    { name: 'Otis', x: 38.0, z: -90.5, lookAtX: 42, lookAtZ: -96, coatColor: 0x7a4e61, patchX: 40, patchZ: -96, patchRadius: 6 },
    // East Village & Alpine Pass (2)
    { name: 'Kip', x: 60.0, z: -1.5, lookAtX: 64, lookAtZ: 4, coatColor: 0x356d7f, patchX: 64, patchZ: 4, patchRadius: 6 },
    { name: 'Rue', x: 119.5, z: -98.0, lookAtX: 126, lookAtZ: -104, coatColor: 0x875842, patchX: 122, patchZ: -98, patchRadius: 6 },
    // Coastal Airstrip (1)
    { name: 'Sky', x: 108.0, z: 87.5, lookAtX: 108, lookAtZ: 98, coatColor: 0x3b82f6, patchX: 108, patchZ: 92, patchRadius: 6 },
  ];
  const friends: FriendDef[] = friendSpecs.map((f, i) => ({ ...f, id: i + 1 }));

  // Streetlamps along town plazas, airstrip apron & highway intersections
  const lampPositions = [
    { x: 12.0, z: -13.5 },
    { x: 24.0, z: -13.5 },
    { x: 12.0, z: 13.5 },
    { x: 24.0, z: 13.5 },
    { x: 3.5, z: -5.2 },
    { x: 34.5, z: -5.2 },
    { x: -80.8, z: -18 },
    { x: -80.8, z: 24 },
    { x: -80.8, z: 74 },
    { x: -10.5, z: 76.5 },
    { x: 22.0, z: 76.5 },
    { x: 60.0, z: 10 },
    { x: 4.0, z: -102 },
    { x: 26.0, z: -102 },
    { x: 91.5, z: -42 },
    { x: 120.0, z: -76 },
    { x: 84.0, z: 88.5 },
    { x: 112.0, z: 88.5 },
    { x: 132.0, z: 88.5 },
  ];

  // Snowmen tucked into snowy north, alpine & central yards
  const snowmanPositions = [
    { x: 12.5, z: 10.5, rot: 0.4 },
    { x: 23.5, z: -10.5, rot: -0.6 },
    { x: -10.5, z: -106.0, rot: 0.3 },
    { x: 36.0, z: -106.0, rot: -0.4 },
    { x: 96.0, z: -80.0, rot: 0.8 },
    { x: 128.0, z: -98.0, rot: -0.8 },
    { x: 68.0, z: -6.5, rot: 0.8 },
  ];

  // Playful movable orange traffic cones across bridges, airstrip & highway
  const conePositions = [
    { x: -5.8, z: 36 },
    { x: 1.8, z: 36 },
    { x: -5.8, z: -46 },
    { x: 1.8, z: -46 },
    { x: -48, z: 96.5 },
    { x: -32, z: 88.5 },
    { x: 46, z: 78.2 },
    { x: 58, z: 85.8 },
    { x: -90.2, z: -12 },
    { x: -81.8, z: 16 },
    { x: 52, z: 0.6 },
    { x: 52, z: 7.4 },
    { x: 94, z: 93 },
    { x: 94, z: 103 },
    { x: 116, z: 93 },
    { x: 116, z: 103 },
  ];

  // Populate lush BIG pine forests & oasis/coastal palms across the 320m island
  const pinePositions: { x: number; z: number; scale: number; rot: number }[] = [];
  const palmPositions: { x: number; z: number; scale: number; rot: number }[] = [];

  for (let i = 0; i < 680; i++) {
    const a = i * 2.39996;
    const r = 12 + Math.sqrt(i / 680) * 142;
    const x = Math.cos(a) * r * 1.04;
    const z = Math.sin(a) * r * 0.98;
    if (Math.abs(x) > WORLD_HALF - 8 || Math.abs(z) > WORLD_HALF - 8) continue;
    const bio = getBiome(x, z);
    if (bio === 'water' || bio === 'shallow' || bio === 'desert' || bio === 'mountain') continue;
    if (isOnRoad(x, z)) continue;
    // Keep clear of buildings, airstrip runway zone, friends, turbines & mountain peaks
    if (x > 64 && x < 146 && z > 78 && z < 110) continue;
    if (buildings.some((b) => Math.abs(x - b.x) < b.w * 0.72 + 2.5 && Math.abs(z - b.z) < b.d * 0.72 + 2.5)) continue;
    if (friends.some((f) => Math.hypot(x - f.x, z - f.z) < 4.0)) continue;
    if (mountains.some((m) => Math.hypot(x - m.x, z - m.z) < m.r * 0.88)) continue;
    if (turbines.some((t) => Math.hypot(x - t.x, z - t.z) < 5.0)) continue;
    if (isOnBridge(x, z)) continue;
    if (isOnRoad(x + 2.8, z) || isOnRoad(x - 2.8, z) || isOnRoad(x, z + 2.8) || isOnRoad(x, z - 2.8)) continue;

    if (bio === 'sand' || Math.hypot(x - OASIS_CENTER.x, z - OASIS_CENTER.z) < 24) {
      palmPositions.push({ x, z, scale: 1.24 + (i % 5) * 0.14, rot: i * 0.8 });
    } else if (z > 62 && (i % 3 !== 0)) {
      palmPositions.push({ x, z, scale: 1.22 + (i % 5) * 0.14, rot: i * 0.7 });
    } else {
      pinePositions.push({ x, z, scale: 1.42 + ((i * 37) % 100) / 88, rot: i * 0.91 });
    }
  }

  // Dedicated lush palm ring right around the Sunset Oasis pond
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = OASIS_CENTER.x + Math.cos(a) * 14.5;
    const pz = OASIS_CENTER.z + Math.sin(a) * 17.5;
    if (!isOnRoad(px, pz) && sampleIslandMask(px, pz) > 0.25) {
      palmPositions.push({ x: px, z: pz, scale: 1.38 + (i % 3) * 0.16, rot: i * 1.1 });
    }
  }

  // Static circle colliders: lamps + turbines + mountain bases + Central Plaza Holiday Tree + trees
  const staticColliders: PropCircle[] = [];
  staticColliders.push({ x: 18, z: -28, r: 2.6 });
  lampPositions.forEach((l) => staticColliders.push({ x: l.x, z: l.z, r: 0.52 }));
  turbines.forEach((t) => staticColliders.push({ x: t.x, z: t.z, r: 1.6 }));
  mountains.forEach((m) => staticColliders.push({ x: m.x, z: m.z, r: m.r * 0.62 }));
  pinePositions.forEach((p) => staticColliders.push({ x: p.x, z: p.z, r: 0.66 * p.scale }));
  palmPositions.forEach((p) => staticColliders.push({ x: p.x, z: p.z, r: 0.56 * p.scale }));

  return {
    buildings,
    friends,
    bridges: BRIDGES,
    turbines,
    mountains,
    pinePositions,
    palmPositions,
    lampPositions,
    snowmanPositions,
    conePositions,
    staticColliders,
    buildingColliders,
    roadMask,
    roadLineMask,
    bridgeMask,
    totalRoadCells,
    isletPos: { ...ISLET_CENTER },
    oasisPos: { ...OASIS_CENTER },
  };
}
