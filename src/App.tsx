import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  CheckCircle2,
  Coins,
  Flag,
  Flame,
  Gauge,
  Heart,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Snowflake,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { SnowPlowEngine } from './game/SnowPlowEngine';
import { TASK_CATEGORY_META } from './game/tasks';
import { ISLAND_ZONES } from './game/townLayout';
import { FloatingCallout, HudSnapshot, RimStyle, UpgradeId } from './game/types';
import {
  DEFAULT_TUNE,
  DEFAULT_UPGRADES,
  getUpgradeCost,
  PAINT_SWATCHES,
  UPGRADE_DEFS,
  VEHICLE_DEFS,
} from './game/upgrades';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  day: 1,
  dayName: 'Morning Flurries',
  zoneName: 'Central Town',
  clearedPct: 0,
  targetPct: 75,
  coins: 60,
  score: 0,
  bestScore: 0,
  comboCount: 0,
  comboMult: 1,
  comboProgress: 0,
  comboBankPending: 0,
  bestCombo: 0,
  isDrifting: false,
  isBoosting: false,
  boostPct: 100,
  speedKmh: 0,
  gear: 2,
  friendsCheered: 0,
  friendsTotal: 12,
  dayReward: 0,
  timeElapsed: 0,
  muted: false,
  upgrades: { ...DEFAULT_UPGRADES },
  vehicle: 'thar',
  unlockedVehicles: ['thar', 'scorpio', 'fortuner', 'plow', 'rally', 'buggy', 'monster'],
  paintHex: 0x1b1f26,
  tune: { ...DEFAULT_TUNE },
  cameraView: 'iso',
  canClearNextDay: false,
  showContinueHint: false,
  activeTask: null,
  tasksCompletedCount: 0,
  tasksTotalCount: 10,
  taskList: [],
};

function UpgradeIcon({ id }: { id: UpgradeId }) {
  switch (id) {
    case 'blade':
      return <Snowflake className="h-5 w-5" />;
    case 'engine':
      return <Gauge className="h-5 w-5" />;
    case 'drift':
      return <Wind className="h-5 w-5" />;
    case 'nitro':
      return <Flame className="h-5 w-5" />;
    case 'magnet':
      return <Sparkles className="h-5 w-5" />;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const bigMapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);
  const calloutLayerRef = useRef<HTMLDivElement | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [shopTab, setShopTab] = useState<
    'vehicles' | 'suspension' | 'rims' | 'camber' | 'upgrades' | 'paint'
  >('suspension');
  const [taskFilter, setTaskFilter] = useState<'all' | 'todo' | 'done'>('all');

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const spawnDomCallout = (c: FloatingCallout) => {
      const layer = calloutLayerRef.current;
      if (!layer) return;
      const el = document.createElement('div');
      el.className = 'callout-pop font-display pointer-events-none absolute font-bold tracking-wide';
      el.style.left = `${c.x}px`;
      el.style.top = `${c.y}px`;
      el.style.color = c.color;
      el.style.fontSize = `${Math.round(20 * (c.scale ?? 1))}px`;
      el.style.textShadow = '0 3px 0 rgba(20,30,42,0.85), 0 6px 14px rgba(10,18,28,0.45)';
      el.textContent = c.text;
      layer.appendChild(el);
      window.setTimeout(() => el.remove(), 980);
    };

    const engine = new SnowPlowEngine(mount, {
      onHudUpdate: (snap) => setHud(snap),
      onCallout: spawnDomCallout,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Bind live map canvases whenever HUD switches mode
  useEffect(() => {
    engineRef.current?.bindMinimapCanvas(hud.mode === 'playing' ? minimapRef.current : null);
    engineRef.current?.bindBigMapCanvas(hud.mode === 'map' ? bigMapRef.current : null);
  }, [hud.mode]);

  const canAffordAny = UPGRADE_DEFS.some(
    (def) => hud.coins >= getUpgradeCost(def.id, hud.upgrades[def.id]),
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#2b2420]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Direct-DOM Floating Callouts Layer */}
      <div ref={calloutLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />

      {/* TITLE SCREEN */}
      {hud.mode === 'title' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-6 py-8 md:py-10">
          <div className="title-bob flex flex-col items-center text-center">
            <svg
              viewBox="0 0 560 172"
              className="w-[min(92vw,560px)] drop-shadow-[0_14px_28px_rgba(6,22,44,0.58)]"
              role="img"
              aria-label="Snow Simulator"
            >
              <defs>
                <linearGradient id="crestOuterEdge" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#d9f4ff" />
                  <stop offset="38%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0369a1" />
                </linearGradient>
                <linearGradient id="crestPlate" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#163c6b" />
                  <stop offset="52%" stopColor="#0b2242" />
                  <stop offset="100%" stopColor="#07162b" />
                </linearGradient>
                <linearGradient id="snowCapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="68%" stopColor="#d8f0ff" />
                  <stop offset="100%" stopColor="#94d2f8" />
                </linearGradient>
                <linearGradient id="snowTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="54%" stopColor="#e8f6ff" />
                  <stop offset="100%" stopColor="#8ed3fb" />
                </linearGradient>
                <linearGradient id="simTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#d4f7ff" />
                  <stop offset="50%" stopColor="#56d4ff" />
                  <stop offset="100%" stopColor="#11a2f0" />
                </linearGradient>
                <linearGradient id="crestSheen" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                  <stop offset="48%" stopColor="#7dd3fc" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="lowerLipGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0f325c" />
                  <stop offset="100%" stopColor="#051326" />
                </linearGradient>
              </defs>

              {/* Outer dark anchor silhouette for crisp separation over sunlit snow */}
              <polygon
                points="68,14 492,14 542,76 508,144 416,144 388,162 172,162 144,144 52,144 18,76"
                fill="#06162b"
              />

              {/* Sharp chamfered icy-blue beveled frame */}
              <polygon
                points="72,20 488,20 534,76 502,138 412,138 386,156 174,156 148,138 58,138 26,76"
                fill="url(#crestOuterEdge)"
              />

              {/* Deep glacial navy main plate */}
              <polygon
                points="78,27 482,27 524,76 495,131 408,131 384,148 176,148 152,131 65,131 36,76"
                fill="url(#crestPlate)"
              />

              {/* Subtle diagonal frost facet sheen across upper crest */}
              <polygon
                points="78,27 482,27 524,76 280,76 36,76"
                fill="url(#crestSheen)"
              />

              {/* Lower sharp tapered accent bar */}
              <polygon
                points="154,131 406,131 384,148 176,148"
                fill="url(#lowerLipGrad)"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeOpacity="0.65"
              />
              <line x1="196" y1="139.5" x2="238" y2="139.5" stroke="#e2f4ff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
              <line x1="322" y1="139.5" x2="364" y2="139.5" stroke="#e2f4ff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
              <polygon points="248,144 265,134 275,140 280,132 285,140 295,134 312,144" fill="#e8f6ff" />

              {/* Frosted snow drift caps along top chamfered shoulders */}
              <path
                d="M72 28 L108 16 Q132 10 156 20 Q176 15 196 24 L190 31 Q166 25 144 31 Q116 24 88 33 L62 48 L56 41 Z"
                fill="url(#snowCapGrad)"
                stroke="#0c2f59"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M488 28 L452 16 Q428 10 404 20 Q384 15 364 24 L370 31 Q394 25 416 31 Q444 24 472 33 L498 48 L504 41 Z"
                fill="url(#snowCapGrad)"
                stroke="#0c2f59"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Inner razor hairline bevel */}
              <polygon
                points="82,31 478,31 516,76 490,126 70,126 44,76"
                fill="none"
                stroke="#9be7ff"
                strokeWidth="1.5"
                strokeOpacity="0.45"
              />

              {/* Heavy dark recessed wordmark backing + main white-ice SNOW text */}
              <text
                x="280"
                y="84"
                textAnchor="middle"
                fill="#041225"
                stroke="#041225"
                strokeWidth="12"
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontWeight="700"
                fontSize="68"
                letterSpacing="7"
              >
                SNOW
              </text>
              <text
                x="280"
                y="80"
                textAnchor="middle"
                fill="url(#snowTextGrad)"
                stroke="#0c3668"
                strokeWidth="5"
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontWeight="700"
                fontSize="68"
                letterSpacing="7"
              >
                SNOW
              </text>

              {/* Heavy dark backing + bright cyan SIMULATOR text */}
              <text
                x="280"
                y="120"
                textAnchor="middle"
                fill="#041225"
                stroke="#041225"
                strokeWidth="9"
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontWeight="700"
                fontSize="35"
                letterSpacing="6"
              >
                SIMULATOR
              </text>
              <text
                x="280"
                y="118"
                textAnchor="middle"
                fill="url(#simTextGrad)"
                stroke="#062c59"
                strokeWidth="4"
                strokeLinejoin="round"
                paintOrder="stroke"
                fontFamily="Fredoka, system-ui, sans-serif"
                fontWeight="700"
                fontSize="35"
                letterSpacing="6"
              >
                SIMULATOR
              </text>
            </svg>
          </div>

          <div className="pointer-events-auto flex flex-col items-center gap-3.5">
            <button
              onClick={() => engineRef.current?.startGame()}
              className="font-display flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-[#ffd08a] bg-[#ff7a1a] px-10 py-3.5 text-2xl font-bold tracking-wide text-[#fffaf2] shadow-[0_6px_0_#c24d05,0_14px_28px_rgba(14,30,48,0.45)] transition-transform hover:-translate-y-0.5 hover:bg-[#ff8a30] active:translate-y-1 active:shadow-[0_2px_0_#c24d05]"
            >
              <Play className="h-6 w-6 fill-current" />
              Start Driving
            </button>
            <div className="rounded-xl bg-[#182a3ce0] px-4 py-1.5 text-xs font-semibold tracking-wider text-[#f3e8d9] shadow-md sm:text-sm">
              WASD Drive · Shift Drift · Space Boost · T Tasks · M Map · B Garage
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE HUD */}
      {hud.mode !== 'title' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left: Snow Clear Progress, Zone & Friends */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3 rounded-2xl border border-[#ff9d4d66] bg-[#182a3ce8] px-3.5 py-2 shadow-lg">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff7a1a] text-[#fff8ee] shadow-inner">
                  <Snowflake className="h-5 w-5" />
                </div>
                <div className="min-w-[132px] sm:min-w-[165px]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xs font-semibold uppercase tracking-wider text-[#ffbe76]">
                      Day {hud.day} · {hud.zoneName}
                    </span>
                    <span className="font-display tabular-nums text-base font-bold text-[#fff8ee]">
                      {hud.clearedPct}%
                    </span>
                  </div>
                  <div className="relative mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#2e465e]">
                    <div
                      className="h-full rounded-full bg-[#ff8c2b] transition-[width] duration-150"
                      style={{ width: `${Math.min(100, (hud.clearedPct / hud.targetPct) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-[#bfd2e3]">
                    <span>Goal {hud.targetPct}%</span>
                    <span className="inline-flex items-center gap-1 text-[#ffad42]">
                      <Heart className="h-3 w-3 fill-current" />
                      <span className="tabular-nums">
                        {hud.friendsCheered}/{hud.friendsTotal}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {hud.showContinueHint && hud.mode === 'playing' && (
                <button
                  onClick={() => engineRef.current?.startNextDay()}
                  className="pointer-events-auto font-display flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#ffd08a] bg-[#ff7a1a] px-3 py-1.5 text-sm font-bold text-[#fffaf2] shadow-[0_3px_0_#c24d05] hover:bg-[#ff8d35]"
                >
                  <Sparkles className="h-4 w-4" />
                  Next Storm →
                </button>
              )}

              {/* Slim Active Task HUD Strip */}
              {hud.activeTask && (hud.mode === 'playing' || hud.mode === 'map') && (
                <div
                  className="pointer-events-auto w-[220px] rounded-2xl border bg-[#142230ee] px-3 py-2 text-[#fff8ee] shadow-lg sm:w-[252px]"
                  style={{
                    borderColor:
                      hud.activeTask.status === 'complete'
                        ? '#4ade80'
                        : hud.activeTask.status === 'failed'
                          ? '#f87171'
                          : TASK_CATEGORY_META[hud.activeTask.category].css,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold text-[#fffaf2]">
                        {hud.activeTask.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#bfd2e3]">
                        <span>{TASK_CATEGORY_META[hud.activeTask.category].label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-[#ffd166]">
                          +{hud.activeTask.rewardCoins}
                        </span>
                      </div>
                    </div>
                    {hud.activeTask.timeLeftSec !== null && hud.activeTask.status === 'active' && (
                      <div className="flex shrink-0 items-center gap-1 font-display tabular-nums text-sm font-bold text-[#fffaf2]">
                        <Timer className="h-3.5 w-3.5 text-[#ffad42]" />
                        {hud.activeTask.timeLeftSec}s
                      </div>
                    )}
                  </div>

                  {hud.activeTask.status === 'active' && (
                    <>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#24394d]">
                        <div
                          className="h-full rounded-full transition-[width] duration-150"
                          style={{
                            width: `${hud.activeTask.progressPct}%`,
                            backgroundColor: TASK_CATEGORY_META[hud.activeTask.category].css,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-[#d9e7f2]">
                        <span className="tabular-nums">{hud.activeTask.detailText}</span>
                        <span className="tabular-nums text-[#9de4ff]">{hud.activeTask.distanceM}m</span>
                      </div>
                      <div className="mt-1.5 flex gap-1.5">
                        <button
                          onClick={() => engineRef.current?.retryTask()}
                          className="flex-1 cursor-pointer rounded-lg bg-[#243d57] py-1 text-[11px] font-bold text-[#fff8ee] hover:bg-[#315070]"
                        >
                          Restart
                        </button>
                        <button
                          onClick={() => engineRef.current?.abandonTask()}
                          className="cursor-pointer rounded-lg bg-[#243d57] px-2.5 py-1 text-[11px] font-bold text-[#bfd2e3] hover:bg-[#315070]"
                        >
                          Stop
                        </button>
                      </div>
                    </>
                  )}

                  {hud.activeTask.status === 'complete' && (
                    <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-[#4ade80]">
                      <span>Task Complete</span>
                      <span className="tabular-nums">+{hud.activeTask.rewardCoins} coins</span>
                    </div>
                  )}

                  {hud.activeTask.status === 'failed' && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#fca5a5]">
                        {hud.activeTask.failReason ?? 'Failed'}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => engineRef.current?.retryTask()}
                          className="cursor-pointer rounded-lg bg-[#ff7a1a] px-2.5 py-1 text-[11px] font-bold text-[#fffaf2] hover:bg-[#ff8a30]"
                        >
                          Retry
                        </button>
                        <button
                          onClick={() => engineRef.current?.abandonTask()}
                          className="cursor-pointer rounded-lg bg-[#243d57] px-2 py-1 text-[11px] font-bold text-[#bfd2e3] hover:bg-[#315070]"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right: Coins, Score & Quick Action Row */}
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-[#ffad4266] bg-[#182a3ce8] px-3 py-2 shadow-lg">
                  <Coins className="h-4 w-4 text-[#ffbf47]" />
                  <span className="font-display tabular-nums text-base font-bold text-[#fff8ee]">
                    {hud.coins}
                  </span>
                </div>
                <div className="hidden items-center gap-1.5 rounded-xl border border-[#7ea3c444] bg-[#182a3ce8] px-3 py-2 shadow-lg sm:flex">
                  <Trophy className="h-4 w-4 text-[#ffd08a]" />
                  <span className="font-display tabular-nums text-base font-bold text-[#fff8ee]">
                    {hud.score}
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
                <button
                  onClick={() => engineRef.current?.cycleVehicle()}
                  className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ffad4288] bg-[#182a3ce8] px-2.5 py-1.5 text-xs font-bold text-[#ffbe76] shadow-md hover:bg-[#243d57]"
                  title="Change Car (C)"
                >
                  <Car className="h-4 w-4" />
                  <span className="hidden sm:inline">Car</span>
                  <span className="rounded bg-[#00000033] px-1 text-[10px]">C</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleTasks()}
                  className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#34d39988] bg-[#182a3ce8] px-2.5 py-1.5 text-xs font-bold text-[#86efac] shadow-md hover:bg-[#243d57]"
                  title="Tasks (T)"
                >
                  <Flag className="h-4 w-4" />
                  <span className="hidden sm:inline">Tasks</span>
                  <span className="tabular-nums text-[11px] text-[#fff8ee]">
                    {hud.tasksCompletedCount}/{hud.tasksTotalCount}
                  </span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMap()}
                  className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#38bdf888] bg-[#182a3ce8] px-2.5 py-1.5 text-xs font-bold text-[#9de4ff] shadow-md hover:bg-[#243d57]"
                  title="Big World Map (M)"
                >
                  <MapIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">Map</span>
                  <span className="rounded bg-[#00000033] px-1 text-[10px]">M</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleCameraView()}
                  className="font-display flex cursor-pointer items-center gap-1 rounded-xl border border-[#7ea3c455] bg-[#182a3ce8] px-2.5 py-1.5 text-xs font-bold text-[#fff8ee] shadow-md hover:bg-[#243d57]"
                  title="Switch Iso / Chase / First Person Camera (V)"
                >
                  <Camera className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {hud.cameraView === 'iso' ? 'Iso' : hud.cameraView === 'chase' ? 'Chase' : '1st'}
                  </span>
                </button>
                <button
                  onClick={() => {
                    setShopTab('suspension');
                    engineRef.current?.toggleShop();
                  }}
                  className={`font-display flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold shadow-md transition-colors ${
                    canAffordAny
                      ? 'border-[#ffd08a] bg-[#ff7a1a] text-[#fffaf2] hover:bg-[#ff8a30]'
                      : 'border-[#7ea3c455] bg-[#182a3ce8] text-[#fff8ee] hover:bg-[#243d57]'
                  }`}
                  title="Garage (B)"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span className="hidden sm:inline">Garage</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-[#7ea3c455] bg-[#182a3ce8] p-2 text-[#fff8ee] shadow-md hover:bg-[#243d57]"
                  aria-label="Toggle Mute"
                >
                  {hud.muted ? <VolumeX className="h-4 w-4 text-[#ff8c82]" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => engineRef.current?.togglePause()}
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-[#7ea3c455] bg-[#182a3ce8] p-2 text-[#fff8ee] shadow-md hover:bg-[#243d57]"
                  aria-label="Pause"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Bar: Corner Minimap + Drift Combo + Speed/Boost */}
          <div className="flex items-end justify-between gap-2">
            {/* Compact Clickable Corner Minimap */}
            {hud.mode === 'playing' && (
              <button
                onClick={() => engineRef.current?.toggleMap()}
                className="pointer-events-auto group relative hidden cursor-pointer overflow-hidden rounded-2xl border-2 border-[#ffad42aa] bg-[#0b64b8] shadow-xl sm:block"
                title="Open Big Map (M)"
              >
                <canvas ref={minimapRef} width={144} height={144} className="block h-[132px] w-[132px] md:h-[144px] md:w-[144px]" />
                <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between rounded-lg bg-[#182a3cd8] px-2 py-0.5 text-[10px] font-bold text-[#fff8ee]">
                  <span>{hud.zoneName}</span>
                  <span className="text-[#ffad42]">M</span>
                </div>
              </button>
            )}

            {/* Center Drift Combo + Speed/Boost Cluster */}
            <div className="flex flex-1 flex-col items-center gap-2">
              {(hud.comboBankPending > 0 || hud.isDrifting) && hud.mode === 'playing' && (
                <div className="flex flex-col items-center rounded-2xl border-2 border-[#ffad42] bg-[#182a3cf0] px-5 py-1.5 shadow-xl">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-[#ffad42]">
                      {hud.isDrifting ? 'Drifting' : 'Bank'}
                    </span>
                    <span className="font-display tabular-nums text-2xl font-bold text-[#fffaf2]">
                      x{hud.comboMult}
                    </span>
                    <span className="font-display tabular-nums text-sm font-bold text-[#ffd88a]">
                      +{hud.comboBankPending}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-[#2e465e]">
                    <div
                      className="h-full rounded-full bg-[#ff8c2b]"
                      style={{ width: `${Math.round(hud.comboProgress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#7ea3c444] bg-[#182a3ce8] px-3.5 py-2 shadow-lg">
                {/* Manual Gear Shifter (- / R,1..5 / +) */}
                <div className="flex items-center gap-1 rounded-xl bg-[#102030] p-1">
                  <button
                    onClick={() => engineRef.current?.shiftGearDown()}
                    className="font-display flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[#243d57] text-sm font-bold text-[#fff8ee] hover:bg-[#315070] active:scale-95"
                    title="Gear Down (Q / -)"
                    aria-label="Gear down"
                  >
                    −
                  </button>
                  <div className="flex min-w-[34px] flex-col items-center leading-none">
                    <span className="text-[9px] font-bold uppercase text-[#9cb6cc]">Gear</span>
                    <span className="font-display text-base font-bold text-[#ffad42]">
                      {hud.gear < 0 ? 'R' : hud.gear}
                    </span>
                  </div>
                  <button
                    onClick={() => engineRef.current?.shiftGearUp()}
                    className="font-display flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[#ff7a1a] text-sm font-bold text-[#fffaf2] hover:bg-[#ff8a30] active:scale-95"
                    title="Gear Up (E / +)"
                    aria-label="Gear up"
                  >
                    +
                  </button>
                </div>

                <div className="h-6 w-px bg-[#3b5773]" />
                <div className="flex items-baseline gap-1">
                  <span className="font-display tabular-nums text-xl font-bold text-[#fff8ee]">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[11px] font-bold uppercase text-[#9cb6cc]">km/h</span>
                </div>
                <div className="h-6 w-px bg-[#3b5773]" />
                <div className="flex items-center gap-2">
                  <Zap
                    className={`h-4 w-4 ${
                      hud.isBoosting ? 'fill-[#ffd166] text-[#ffd166]' : 'text-[#ff9c42]'
                    }`}
                  />
                  <div className="h-2.5 w-20 overflow-hidden rounded-full bg-[#2e465e] sm:w-28">
                    <div
                      className={`h-full rounded-full ${
                        hud.isBoosting ? 'bg-[#ffd166]' : 'bg-[#ff7a1a]'
                      }`}
                      style={{ width: `${hud.boostPct}%` }}
                    />
                  </div>
                </div>
                <span className="hidden text-[11px] font-semibold text-[#9cb6cc] lg:inline">
                  Q/E or 1–5 Gear · Shift Drift · Space Boost
                </span>
              </div>

              {/* Mobile touch controls */}
              {hud.mode === 'playing' && (
                <div className="pointer-events-auto flex w-full items-center justify-between pt-1 md:hidden">
                  <div className="flex gap-2">
                    <button
                      onPointerDown={(e) => { e.preventDefault(); engineRef.current?.setTouchInput({ left: true }); }}
                      onPointerUp={() => engineRef.current?.setTouchInput({ left: false })}
                      onPointerCancel={() => engineRef.current?.setTouchInput({ left: false })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#ffad42aa] bg-[#182a3ce8] text-xl font-bold text-[#fff8ee]"
                    >
                      ◀
                    </button>
                    <button
                      onPointerDown={(e) => { e.preventDefault(); engineRef.current?.setTouchInput({ right: true }); }}
                      onPointerUp={() => engineRef.current?.setTouchInput({ right: false })}
                      onPointerCancel={() => engineRef.current?.setTouchInput({ right: false })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#ffad42aa] bg-[#182a3ce8] text-xl font-bold text-[#fff8ee]"
                    >
                      ▶
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onPointerDown={(e) => { e.preventDefault(); engineRef.current?.setTouchInput({ drift: true }); }}
                      onPointerUp={() => engineRef.current?.setTouchInput({ drift: false })}
                      onPointerCancel={() => engineRef.current?.setTouchInput({ drift: false })}
                      className="font-display flex h-12 items-center justify-center rounded-xl border border-[#ffad42] bg-[#243d57e8] px-3 text-xs font-bold text-[#ffbe76]"
                    >
                      DRIFT
                    </button>
                    <button
                      onPointerDown={(e) => { e.preventDefault(); engineRef.current?.setTouchInput({ boost: true, up: true }); }}
                      onPointerUp={() => engineRef.current?.setTouchInput({ boost: false, up: false })}
                      onPointerCancel={() => engineRef.current?.setTouchInput({ boost: false, up: false })}
                      className="font-display flex h-12 items-center justify-center rounded-xl border border-[#ffd08a] bg-[#ff7a1a] px-3 text-xs font-bold text-[#fffaf2]"
                    >
                      <Zap className="h-4 w-4" />
                    </button>
                    <button
                      onPointerDown={(e) => { e.preventDefault(); engineRef.current?.setTouchInput({ up: true }); }}
                      onPointerUp={() => engineRef.current?.setTouchInput({ up: false })}
                      onPointerCancel={() => engineRef.current?.setTouchInput({ up: false })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#ffad42aa] bg-[#182a3ce8] text-xl font-bold text-[#fff8ee]"
                    >
                      ▲
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Balance spacer on desktop opposite minimap */}
            <div className="hidden w-[144px] sm:block" />
          </div>
        </div>
      )}

      {/* BIG INTERACTIVE 3D ISLAND MAP OVERLAY (M) */}
      {hud.mode === 'map' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1c2b99] p-3 sm:p-4">
          <div className="w-full max-w-3xl rounded-3xl border-2 border-[#38bdf8] bg-[#182a3cf5] p-4 text-[#fff8ee] shadow-2xl sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b73c9] text-[#fffaf2]">
                  <MapIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold leading-tight sm:text-2xl">
                    Snow Simulator Map
                  </h2>
                  <p className="text-xs font-medium text-[#9de4ff]">
                    320m × 320m · 8 Districts · 4 Bridges · Tasks {hud.tasksCompletedCount}/{hud.tasksTotalCount}
                  </p>
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.toggleMap()}
                className="cursor-pointer rounded-xl bg-[#243d57] p-2 text-[#fff8ee] hover:bg-[#315070]"
                aria-label="Close map"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-4 md:flex-row md:items-start">
              <div className="overflow-hidden rounded-2xl border-2 border-[#ffad42aa] bg-[#0b64b8] shadow-xl">
                <canvas ref={bigMapRef} width={420} height={420} className="block h-[min(72vw,360px)] w-[min(72vw,360px)]" />
              </div>

              <div className="flex w-full flex-1 flex-col gap-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9cb6cc]">
                  Fast Travel Districts
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ISLAND_ZONES.map((z) => (
                    <button
                      key={z.id}
                      onClick={() => engineRef.current?.teleportToZone(z.id)}
                      className="font-display flex cursor-pointer items-center gap-2 rounded-xl border border-[#7ea3c433] bg-[#21384f] px-3 py-2 text-left text-xs font-bold text-[#fff8ee] hover:border-[#ffad42] hover:bg-[#2b4966] sm:text-sm"
                    >
                      <MapPin className="h-4 w-4 shrink-0" style={{ color: z.color }} />
                      <span className="truncate">{z.name}</span>
                    </button>
                  ))}
                </div>

                <div className="rounded-xl bg-[#102030] p-3 text-[11px] text-[#bfd2e3]">
                  <div className="grid grid-cols-2 gap-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#ff7a1a]" /> Waiting friend
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#4ade80]" /> Cheered / Done
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rotate-45 bg-[#38bdf8]" /> Time Trial
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rotate-45 bg-[#34d399]" /> Hill Climb
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rotate-45 bg-[#f59e0b]" /> Delivery
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rotate-45 bg-[#a78bfa]" /> Drift Target
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rotate-45 bg-[#ff7a1a]" /> Plow Blitz
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => engineRef.current?.toggleTasks()}
                  className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#ff7a1a] px-4 py-2.5 text-sm font-bold text-[#fffaf2] shadow-[0_3px_0_#c24d05] hover:bg-[#ff8a30]"
                >
                  <Flag className="h-4 w-4" />
                  Browse All Tasks ({hud.tasksCompletedCount}/{hud.tasksTotalCount})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TASKS DRAWER OVERLAY (T) */}
      {hud.mode === 'tasks' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1c2b99] p-3 sm:p-4">
          <div className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-[#34d399] bg-[#182a3cf7] p-4 text-[#fff8ee] shadow-2xl sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#059669] text-[#fffaf2]">
                  <Flag className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold leading-tight sm:text-2xl">
                    Island Tasks
                  </h2>
                  <p className="text-xs font-medium text-[#86efac]">
                    {hud.tasksCompletedCount} of {hud.tasksTotalCount} completed · Drive into beacons or fast-start below
                  </p>
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.toggleTasks()}
                className="cursor-pointer rounded-xl bg-[#243d57] p-2 text-[#fff8ee] hover:bg-[#315070]"
                aria-label="Close tasks"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-3 flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${hud.tasksTotalCount})` },
                  { id: 'todo', label: `Open (${hud.tasksTotalCount - hud.tasksCompletedCount})` },
                  { id: 'done', label: `Done (${hud.tasksCompletedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTaskFilter(tab.id)}
                  className={`font-display cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    taskFilter === tab.id
                      ? 'bg-[#ff7a1a] text-[#fffaf2]'
                      : 'bg-[#21384f] text-[#bfd2e3] hover:bg-[#2c4762]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-1">
              {hud.taskList
                .filter((item) => {
                  if (taskFilter === 'todo') return !item.completed;
                  if (taskFilter === 'done') return item.completed;
                  return true;
                })
                .map((item) => {
                  const meta = TASK_CATEGORY_META[item.category];
                  const isActive = hud.activeTask?.id === item.id && hud.activeTask.status === 'active';
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#7ea3c433] bg-[#21384f] p-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-sm font-bold text-[#fffaf2] sm:text-base">
                            {item.title}
                          </h3>
                          {item.completed && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ade80]" aria-label="Completed" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#d1e0ee]">{item.shortDesc}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#9cb6cc]">
                          <span style={{ color: meta.css }}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.zoneName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.distanceM}m away</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-[#ffd166]">+{item.rewardCoins} coins</span>
                          {item.bestTimeSec !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums text-[#4ade80]">Best {item.bestTimeSec}s</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isActive ? (
                          <button
                            onClick={() => engineRef.current?.abandonTask()}
                            className="cursor-pointer rounded-xl bg-[#374151] px-3 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#4b5563]"
                          >
                            Stop
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => engineRef.current?.startTask(item.id, false)}
                              className="cursor-pointer rounded-xl bg-[#16283a] px-3 py-2 text-xs font-bold text-[#9de4ff] hover:bg-[#2a4560]"
                            >
                              Track
                            </button>
                            <button
                              onClick={() => engineRef.current?.startTask(item.id, true)}
                              className="font-display cursor-pointer rounded-xl bg-[#ff7a1a] px-3.5 py-2 text-xs font-bold text-[#fffaf2] hover:bg-[#ff8a30]"
                            >
                              Start
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* SLEEK BOTTOM-DOCKED INDIAN SUV TUNING GARAGE (B) — Center 3D viewport stays 100% unobstructed! */}
      {hud.mode === 'shop' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-2.5 sm:p-4">
          <div className="pointer-events-auto w-full max-w-[940px] rounded-3xl border border-[#ff9d4d99] bg-[#142230f2] p-3.5 text-[#fff8ee] shadow-[0_-10px_34px_rgba(0,0,0,0.55)] sm:p-4">
            {/* Compact Header Row */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff7a1a] text-[#fffaf2]">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold leading-tight sm:text-xl">
                    Tuning Garage · {VEHICLE_DEFS.find((v) => v.id === hud.vehicle)?.name}
                  </h2>
                  <p className="text-[11px] font-medium text-[#9cb6cc]">
                    Live 3D suspension lift, deep-dish rims, camber & engine mods
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 rounded-xl bg-[#203549] px-2.5 py-1.5">
                  <Coins className="h-3.5 w-3.5 text-[#ffbf47]" />
                  <span className="font-display tabular-nums text-sm font-bold">{hud.coins}</span>
                </div>
                <button
                  onClick={() => engineRef.current?.resetTune()}
                  className="cursor-pointer rounded-xl bg-[#203549] px-2.5 py-1.5 text-[11px] font-bold text-[#bfd2e3] hover:bg-[#2c4762]"
                  title="Reset Tune"
                >
                  Reset
                </button>
                <button
                  onClick={() => engineRef.current?.toggleShop()}
                  className="font-display flex cursor-pointer items-center gap-1 rounded-xl bg-[#ff7a1a] px-3 py-1.5 text-xs font-bold text-[#fffaf2] hover:bg-[#ff8a30]"
                  aria-label="Done customizing"
                >
                  Drive
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Requested Sleek Customization Tabs */}
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'vehicles', label: 'SUVs' },
                  { id: 'suspension', label: 'Indian Suspension' },
                  { id: 'rims', label: 'Rim Size' },
                  { id: 'camber', label: 'Camber' },
                  { id: 'upgrades', label: 'Engine Upgrade' },
                  { id: 'paint', label: 'Body Paint' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setShopTab(tab.id)}
                  className={`font-display shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                    shopTab === tab.id
                      ? 'bg-[#ff7a1a] text-[#fffaf2] shadow-[0_2px_0_#c24d05]'
                      : 'bg-[#1f3448] text-[#bfd2e3] hover:bg-[#29445e] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Contents */}
            <div className="max-h-[190px] overflow-y-auto pr-1 sm:max-h-[205px]">
              {shopTab === 'vehicles' && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {VEHICLE_DEFS.map((v) => {
                    const active = hud.vehicle === v.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => engineRef.current?.setVehicle(v.id)}
                        className={`cursor-pointer rounded-2xl border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#ffad42] bg-[#ff7a1a2a]'
                            : 'border-[#7ea3c433] bg-[#1e3144] hover:border-[#ffad4288]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-xs font-bold text-[#fff8ee] sm:text-sm">{v.name}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[10px] text-[#9cb6cc]">{v.tagline}</p>
                        <div className="mt-1.5 flex gap-2 text-[10px] font-bold text-[#ffbe76]">
                          <span>SPD {Math.round(v.speedMult * 100)}%</span>
                          <span>GRIP {Math.round(v.driftGripMult * 100)}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {shopTab === 'suspension' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-1.5 flex justify-between text-xs font-bold">
                      <span className="text-[#bfd2e3]">Ride Height (Lift)</span>
                      <span className="tabular-nums text-[#ffad42]">+{Math.round(hud.tune.rideHeight * 100)} cm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.55}
                      step={0.01}
                      value={hud.tune.rideHeight}
                      onChange={(e) => engineRef.current?.updateTune({ rideHeight: parseFloat(e.target.value) })}
                      className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                    />
                    <div className="mt-2 flex gap-1.5">
                      {[
                        { label: 'Stock', val: 0 },
                        { label: 'Lifted', val: 0.28 },
                        { label: 'Monster', val: 0.52 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          onClick={() => engineRef.current?.updateTune({ rideHeight: p.val })}
                          className="flex-1 cursor-pointer rounded-lg bg-[#142230] py-1 text-[10px] font-bold text-[#bfd2e3] hover:bg-[#ff7a1a] hover:text-white"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-1.5 flex justify-between text-xs font-bold">
                      <span className="text-[#bfd2e3]">Spring Stiffness</span>
                      <span className="tabular-nums text-[#ffad42]">{Math.round(hud.tune.springStiffness * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={hud.tune.springStiffness}
                      onChange={(e) => engineRef.current?.updateTune({ springStiffness: parseFloat(e.target.value) })}
                      className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                    />
                    <p className="mt-2 text-[10px] text-[#9cb6cc]">Softer = plush trail flex · Stiffer = tight cornering</p>
                  </div>

                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-1.5 flex justify-between text-xs font-bold">
                      <span className="text-[#bfd2e3]">Damper Bounce</span>
                      <span className="tabular-nums text-[#ffad42]">{Math.round(hud.tune.damperBounce * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.8}
                      step={0.05}
                      value={hud.tune.damperBounce}
                      onChange={(e) => engineRef.current?.updateTune({ damperBounce: parseFloat(e.target.value) })}
                      className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                    />
                    <p className="mt-2 text-[10px] text-[#9cb6cc]">Controls heavy-duty shock rebound over snow bumps</p>
                  </div>
                </div>
              )}

              {shopTab === 'rims' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-1.5 flex justify-between text-xs font-bold">
                      <span className="text-[#bfd2e3]">Alloy Rim Size</span>
                      <span className="tabular-nums text-[#ffad42]">{Math.round(hud.tune.rimSize * 20)}&quot;</span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.35}
                      step={0.02}
                      value={hud.tune.rimSize}
                      onChange={(e) => engineRef.current?.updateTune({ rimSize: parseFloat(e.target.value) })}
                      className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                    />
                    <p className="mt-2 text-[10px] text-[#9cb6cc]">Deep-dish 5-spoke off-road alloys</p>
                  </div>

                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-1.5 flex justify-between text-xs font-bold">
                      <span className="text-[#bfd2e3]">Mud-Terrain Tire</span>
                      <span className="tabular-nums text-[#ffad42]">{Math.round(hud.tune.tireThickness * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.45}
                      step={0.02}
                      value={hud.tune.tireThickness}
                      onChange={(e) => engineRef.current?.updateTune({ tireThickness: parseFloat(e.target.value) })}
                      className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                    />
                    <p className="mt-2 text-[10px] text-[#9cb6cc]">Wider chunky lugs & taller sidewall</p>
                  </div>

                  <div className="rounded-2xl bg-[#1e3144] p-3">
                    <div className="mb-2 text-xs font-bold text-[#bfd2e3]">Rim Finish</div>
                    <div className="flex flex-col gap-1.5">
                      {(
                        [
                          { id: 'deepDishChrome', label: 'Deep-Dish Chrome' },
                          { id: 'matteBlack', label: 'Matte Black' },
                          { id: 'bronzeBeadlock', label: 'Bronze Beadlock' },
                        ] as { id: RimStyle; label: string }[]
                      ).map((r) => (
                        <button
                          key={r.id}
                          onClick={() => engineRef.current?.updateTune({ rimStyle: r.id })}
                          className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs font-bold ${
                            hud.tune.rimStyle === r.id
                              ? 'bg-[#ff7a1a] text-white'
                              : 'bg-[#142230] text-[#bfd2e3] hover:bg-[#274059]'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {shopTab === 'camber' && (
                <div className="rounded-2xl bg-[#1e3144] p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#bfd2e3]">Wheel Camber Angle</span>
                    <span className="font-display tabular-nums text-base text-[#ffad42]">
                      {hud.tune.camberDeg > 0 ? `+${hud.tune.camberDeg.toFixed(1)}` : hud.tune.camberDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-10}
                    max={10}
                    step={0.5}
                    value={hud.tune.camberDeg}
                    onChange={(e) => engineRef.current?.updateTune({ camberDeg: parseFloat(e.target.value) })}
                    className="h-2.5 w-full cursor-pointer accent-[#ff7a1a]"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      { label: 'Zero (0°)', deg: 0 },
                      { label: 'Off-Road (-1.5°)', deg: -1.5 },
                      { label: 'Aggressive (-5°)', deg: -5 },
                      { label: 'VIP Stance (-8.5°)', deg: -8.5 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => engineRef.current?.updateTune({ camberDeg: preset.deg })}
                        className="cursor-pointer rounded-xl bg-[#142230] px-3 py-1.5 text-xs font-bold text-[#bfd2e3] hover:bg-[#ff7a1a] hover:text-white"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {shopTab === 'upgrades' && (
                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {[
                      { key: 'engineLevel' as const, label: 'Engine Speed', val: hud.tune.engineLevel, unit: `Stage ${hud.tune.engineLevel}` },
                      { key: 'turboLevel' as const, label: 'Turbo Boost', val: hud.tune.turboLevel, unit: `Stage ${hud.tune.turboLevel}` },
                      { key: 'gripLevel' as const, label: 'Off-Road Grip', val: hud.tune.gripLevel, unit: `Stage ${hud.tune.gripLevel}` },
                    ].map((u) => (
                      <div key={u.key} className="rounded-2xl bg-[#1e3144] p-2.5">
                        <div className="mb-1 flex justify-between text-xs font-bold">
                          <span className="text-[#bfd2e3]">{u.label}</span>
                          <span className="text-[#ffad42]">{u.unit}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={5}
                          step={1}
                          value={u.val}
                          onChange={(e) => engineRef.current?.updateTune({ [u.key]: parseInt(e.target.value, 10) })}
                          className="h-2 w-full cursor-pointer accent-[#ff7a1a]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {UPGRADE_DEFS.map((def) => {
                      const lvl = hud.upgrades[def.id];
                      const isMax = lvl >= def.maxLevel;
                      const cost = getUpgradeCost(def.id, lvl);
                      const affordable = !isMax && hud.coins >= cost;
                      return (
                        <div
                          key={def.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-[#7ea3c433] bg-[#1e3144] px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ff7a1a2b] text-[#ffad42]">
                              <UpgradeIcon id={def.id} />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-display text-xs font-bold">{def.name}</span>
                                <span className="rounded bg-[#102030] px-1 text-[10px] font-bold text-[#ffbe76]">
                                  {def.effectLabel(lvl)}
                                </span>
                              </div>
                              <div className="mt-1 flex gap-0.5">
                                {Array.from({ length: def.maxLevel }).map((_, i) => (
                                  <span
                                    key={i}
                                    className={`h-1 w-4 rounded-full ${i < lvl ? 'bg-[#ff8c2b]' : 'bg-[#355069]'}`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                          <button
                            disabled={!affordable}
                            onClick={() => engineRef.current?.buyUpgrade(def.id)}
                            className={`font-display flex min-w-[68px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                              isMax
                                ? 'cursor-default bg-[#2e465e] text-[#9cb6cc]'
                                : affordable
                                ? 'bg-[#ff7a1a] text-[#fffaf2] hover:bg-[#ff8a30]'
                                : 'cursor-not-allowed bg-[#2e465e] text-[#7c97ad]'
                            }`}
                          >
                            {isMax ? 'MAX' : (
                              <>
                                <Coins className="h-3 w-3 text-[#ffd97d]" />
                                <span className="tabular-nums">{cost}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {shopTab === 'paint' && (
                <div className="flex flex-wrap gap-2">
                  {PAINT_SWATCHES.map((sw) => {
                    const active = hud.paintHex === sw.hex;
                    return (
                      <button
                        key={sw.id}
                        onClick={() => engineRef.current?.setPaintColor(sw.hex)}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                          active
                            ? 'border-[#fff8ee] bg-[#ff7a1a2b]'
                            : 'border-[#7ea3c433] bg-[#1e3144] hover:border-[#ffffff66]'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-[#ffffff55] shadow-inner"
                          style={{ backgroundColor: sw.css }}
                        />
                        <span>{sw.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.mode === 'paused' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#14202c66] p-4">
          <div className="w-full max-w-xs rounded-3xl border-2 border-[#ff9d4d] bg-[#182a3cf5] p-6 text-center text-[#fff8ee] shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-[#fffaf2]">Paused</h2>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#ffbe76]">
              Day {hud.day} · {hud.clearedPct}% Cleared
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#ff7a1a] py-3 text-lg font-bold text-[#fffaf2] shadow-[0_4px_0_#c24d05] hover:bg-[#ff8d35]"
              >
                <Play className="h-5 w-5 fill-current" />
                Resume
              </button>
              <button
                onClick={() => engineRef.current?.toggleMap()}
                className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#243d57] py-2.5 text-base font-bold text-[#9de4ff] hover:bg-[#315070]"
              >
                <MapIcon className="h-4 w-4" />
                Big Map
              </button>
              <button
                onClick={() => {
                  setShopTab('vehicles');
                  engineRef.current?.toggleShop();
                }}
                className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#243d57] py-2.5 text-base font-bold text-[#fff8ee] hover:bg-[#315070]"
              >
                <Car className="h-4 w-4 text-[#ffad42]" />
                Cars & Upgrades
              </button>
              <button
                onClick={() => engineRef.current?.restartDay()}
                className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#243d57] py-2.5 text-base font-bold text-[#bfd2e3] hover:bg-[#315070]"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Day
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAY COMPLETE MODAL */}
      {hud.mode === 'dayComplete' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#14202c66] p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#ffad42] bg-[#182a3cf5] p-6 text-center text-[#fff8ee] shadow-2xl">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff7a1a] text-[#fffaf2] shadow-lg">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="font-display text-3xl font-bold text-[#fffaf2]">Island Clear!</h2>
            <p className="mt-1 text-sm font-semibold text-[#ffbe76]">
              Day {hud.day} · {hud.dayName}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#21384f] p-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-[#9cb6cc]">Bonus</div>
                <div className="font-display tabular-nums text-lg font-bold text-[#ffd166]">
                  +{hud.dayReward}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-[#9cb6cc]">Friends</div>
                <div className="font-display tabular-nums text-lg font-bold text-[#ffad42]">
                  {hud.friendsCheered}/{hud.friendsTotal}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-[#9cb6cc]">Max x</div>
                <div className="font-display tabular-nums text-lg font-bold text-[#fff8ee]">
                  x{Math.max(1, hud.bestCombo)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.startNextDay()}
                className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#ff7a1a] py-3 text-lg font-bold text-[#fffaf2] shadow-[0_4px_0_#c24d05] hover:bg-[#ff8d35]"
              >
                <Sparkles className="h-5 w-5" />
                Next Storm (Day {hud.day + 1})
              </button>
              <button
                onClick={() => engineRef.current?.continuePlowing()}
                className="font-display cursor-pointer rounded-2xl bg-[#243d57] py-2.5 text-sm font-bold text-[#fff8ee] hover:bg-[#315070]"
              >
                Keep Exploring
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
