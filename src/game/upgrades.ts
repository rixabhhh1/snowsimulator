import { CarTuneConfig, PaintSwatch, UpgradeDef, UpgradeId, UpgradeLevels, VehicleDef, VehicleId } from './types';

export const VEHICLE_DEFS: VehicleDef[] = [
  {
    id: 'thar',
    name: 'Mahindra Thar 4x4',
    tagline: 'Iconic boxy off-roader with lifted Indian suspension & deep-dish alloys',
    speedMult: 1.06,
    accelMult: 1.14,
    turnMult: 1.12,
    driftGripMult: 0.96,
    bladeScale: 1.02,
    cost: 0,
  },
  {
    id: 'scorpio',
    name: 'Mahindra Scorpio-N',
    tagline: 'Muscular highway & mountain SUV with bold chrome tooth grille',
    speedMult: 1.12,
    accelMult: 1.1,
    turnMult: 1.04,
    driftGripMult: 0.98,
    bladeScale: 1.06,
    cost: 0,
  },
  {
    id: 'fortuner',
    name: 'Toyota Fortuner',
    tagline: 'Wide Legender beast with twin LED projectors & heavy-duty coilovers',
    speedMult: 1.16,
    accelMult: 1.12,
    turnMult: 1.0,
    driftGripMult: 1.02,
    bladeScale: 1.08,
    cost: 0,
  },
  {
    id: 'plow',
    name: 'Heavy Snow Plow',
    tagline: 'Lifted black pickup rig with chrome bumper, halogen pods & red blade',
    speedMult: 1.0,
    accelMult: 1.0,
    turnMult: 0.98,
    driftGripMult: 1.04,
    bladeScale: 1.16,
    cost: 0,
  },
  {
    id: 'rally',
    name: 'Blaze Drift GT',
    tagline: 'Wide sporty coupe built for blazing bridge drifts',
    speedMult: 1.24,
    accelMult: 1.22,
    turnMult: 1.15,
    driftGripMult: 0.78,
    bladeScale: 0.94,
    cost: 0,
  },
  {
    id: 'buggy',
    name: 'Dune Runner',
    tagline: 'Nimble desert & snow off-road buggy with roll cage',
    speedMult: 1.15,
    accelMult: 1.32,
    turnMult: 1.32,
    driftGripMult: 0.9,
    bladeScale: 0.88,
    cost: 0,
  },
  {
    id: 'monster',
    name: 'Summit Monster',
    tagline: 'Giant tires and mega plow scoop for deep powder',
    speedMult: 0.96,
    accelMult: 1.12,
    turnMult: 0.94,
    driftGripMult: 1.08,
    bladeScale: 1.28,
    cost: 0,
  },
];

export const DEFAULT_TUNE: CarTuneConfig = {
  rideHeight: 0.22,
  springStiffness: 1.05,
  damperBounce: 0.95,
  camberDeg: -1.5,
  rimSize: 1.1,
  rimStyle: 'deepDishChrome',
  tireThickness: 1.14,
  engineLevel: 1,
  turboLevel: 1,
  gripLevel: 1,
};

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'obsidian', name: 'Obsidian Black', hex: 0x1b1f26, css: '#1b1f26' },
  { id: 'orange', name: 'Sunset Orange', hex: 0xff7a1a, css: '#ff7a1a' },
  { id: 'crimson', name: 'Napoli Red', hex: 0xc9262e, css: '#c9262e' },
  { id: 'pearl', name: 'Pearl White', hex: 0xe6eaef, css: '#e6eaef' },
  { id: 'silver', name: 'Chrome Silver', hex: 0x9aa4b2, css: '#9aa4b2' },
  { id: 'emerald', name: 'Forest Green', hex: 0x1e5c45, css: '#1e5c45' },
  { id: 'glacier', name: 'Glacier Blue', hex: 0x1e78c8, css: '#1e78c8' },
  { id: 'amber', name: 'Copper Gold', hex: 0xd48e20, css: '#d48e20' },
];

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'blade',
    name: 'Wide Plow Blade',
    shortDesc: 'Sweeps wider snow lanes in one pass.',
    maxLevel: 5,
    baseCost: 70,
    costScale: 1.65,
    effectLabel: (lvl) => `${(3.2 + lvl * 0.65).toFixed(1)}m`,
  },
  {
    id: 'engine',
    name: 'Alpine V8 Engine',
    shortDesc: 'Higher top speed across highways & bridges.',
    maxLevel: 5,
    baseCost: 85,
    costScale: 1.65,
    effectLabel: (lvl) => `${Math.round(100 + lvl * 14)}%`,
  },
  {
    id: 'drift',
    name: 'Studded Drift Tires',
    shortDesc: 'Smoother power-slides & faster combo climb.',
    maxLevel: 5,
    baseCost: 95,
    costScale: 1.7,
    effectLabel: (lvl) => `x${(1 + lvl * 0.25).toFixed(2)}`,
  },
  {
    id: 'nitro',
    name: 'Cocoa Turbo Tank',
    shortDesc: 'Bigger boost tank and quicker recharge.',
    maxLevel: 5,
    baseCost: 110,
    costScale: 1.7,
    effectLabel: (lvl) => `${Math.round(100 + lvl * 22)}%`,
  },
  {
    id: 'magnet',
    name: 'Warmth Aura',
    shortDesc: 'Bonus payout per scoop & easier friend cheers.',
    maxLevel: 5,
    baseCost: 120,
    costScale: 1.75,
    effectLabel: (lvl) => `+${lvl * 25}%`,
  },
];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  blade: 0,
  engine: 0,
  drift: 0,
  nitro: 0,
  magnet: 0,
};

export function getVehicleDef(id: VehicleId): VehicleDef {
  return VEHICLE_DEFS.find((v) => v.id === id) ?? VEHICLE_DEFS[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADE_DEFS.find((d) => d.id === id);
  if (!def || currentLevel >= def.maxLevel) return Infinity;
  return Math.round((def.baseCost * Math.pow(def.costScale, currentLevel)) / 5) * 5;
}

export function getBladeWidth(level: number, vehicleId: VehicleId = 'plow'): number {
  return (3.2 + level * 0.65) * getVehicleDef(vehicleId).bladeScale;
}

export function getMaxSpeed(level: number, vehicleId: VehicleId = 'plow'): number {
  return (21.0 + level * 2.5) * getVehicleDef(vehicleId).speedMult;
}

export function getAccel(level: number, vehicleId: VehicleId = 'plow'): number {
  return (27 + level * 3.8) * getVehicleDef(vehicleId).accelMult;
}

export function getDriftBonusFactor(level: number): number {
  return 1 + level * 0.25;
}

export function getNitroCapacity(level: number): number {
  return 1 + level * 0.22;
}

export function getPayoutMultiplier(level: number): number {
  return 1 + level * 0.25;
}
