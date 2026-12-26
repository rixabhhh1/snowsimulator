export type GameMode = 'title' | 'playing' | 'paused' | 'shop' | 'dayComplete' | 'map' | 'tasks';

export type CameraView = 'iso' | 'chase' | 'firstPerson';

export type UpgradeId = 'blade' | 'engine' | 'drift' | 'nitro' | 'magnet';

export type VehicleId = 'thar' | 'scorpio' | 'fortuner' | 'plow' | 'rally' | 'buggy' | 'monster';

export type RimStyle = 'deepDishChrome' | 'matteBlack' | 'bronzeBeadlock';

export type TaskCategory = 'race' | 'climb' | 'delivery' | 'plow' | 'drift';

export interface TaskPoint {
  x: number;
  z: number;
  label?: string;
}

export interface TaskDef {
  id: string;
  title: string;
  shortDesc: string;
  category: TaskCategory;
  zoneId: string;
  startX: number;
  startZ: number;
  rewardCoins: number;
  rewardScore: number;
  timeLimitSec?: number;
  checkpoints?: TaskPoint[];
  plowZone?: { x: number; z: number; radius: number; targetPct: number };
  driftTarget?: { x: number; z: number; radius: number; targetPoints: number };
}

export interface ActiveTaskSnapshot {
  id: string;
  title: string;
  category: TaskCategory;
  status: 'active' | 'complete' | 'failed';
  checkpointIndex: number;
  checkpointsTotal: number;
  timeLeftSec: number | null;
  progressPct: number;
  distanceM: number;
  detailText: string;
  failReason?: string;
  rewardCoins: number;
}

export interface TaskSummarySnapshot {
  id: string;
  title: string;
  shortDesc: string;
  category: TaskCategory;
  zoneId: string;
  zoneName: string;
  rewardCoins: number;
  completed: boolean;
  bestTimeSec: number | null;
  distanceM: number;
}

export interface CarTuneConfig {
  rideHeight: number; // 0.0 to 0.55 m lift
  springStiffness: number; // 0.5 to 2.0 multiplier
  damperBounce: number; // 0.4 to 1.8 multiplier
  camberDeg: number; // -10 to +10 degrees
  rimSize: number; // 0.85 to 1.35 scale
  rimStyle: RimStyle;
  tireThickness: number; // 0.85 to 1.45 scale
  engineLevel: number; // 0 to 5 tune stage
  turboLevel: number; // 0 to 5 tune stage
  gripLevel: number; // 0 to 5 tune stage
}

export interface VehicleDef {
  id: VehicleId;
  name: string;
  tagline: string;
  speedMult: number;
  accelMult: number;
  turnMult: number;
  driftGripMult: number;
  bladeScale: number;
  cost: number; // 0 = unlocked by default
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: number;
  css: string;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  shortDesc: string;
  maxLevel: number;
  baseCost: number;
  costScale: number;
  effectLabel: (level: number) => string;
}

export type UpgradeLevels = Record<UpgradeId, number>;

export interface HudSnapshot {
  mode: GameMode;
  day: number;
  dayName: string;
  zoneName: string;
  clearedPct: number;
  targetPct: number;
  coins: number;
  score: number;
  bestScore: number;
  comboCount: number;
  comboMult: number;
  comboProgress: number;
  comboBankPending: number;
  bestCombo: number;
  isDrifting: boolean;
  isBoosting: boolean;
  boostPct: number;
  speedKmh: number;
  gear: number; // -1 = R, 1..5 forward gears
  friendsCheered: number;
  friendsTotal: number;
  dayReward: number;
  timeElapsed: number;
  muted: boolean;
  upgrades: UpgradeLevels;
  vehicle: VehicleId;
  unlockedVehicles: VehicleId[];
  paintHex: number;
  tune: CarTuneConfig;
  cameraView: CameraView;
  canClearNextDay: boolean;
  showContinueHint: boolean;
  activeTask: ActiveTaskSnapshot | null;
  tasksCompletedCount: number;
  tasksTotalCount: number;
  taskList: TaskSummarySnapshot[];
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  scale?: number;
}

export interface SaveData {
  day: number;
  coins: number;
  score: number;
  bestScore: number;
  bestCombo: number;
  upgrades: UpgradeLevels;
  vehicle: VehicleId;
  unlockedVehicles: VehicleId[];
  paintHex: number;
  tune: CarTuneConfig;
  cameraView: CameraView;
  muted: boolean;
  completedTaskIds?: string[];
  bestTaskTimes?: Record<string, number>;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  drift: boolean;
  boost: boolean;
}
