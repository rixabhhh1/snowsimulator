import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from './audio';
import {
  buildAlpineMountains,
  buildBridgeMeshes,
  buildChalet,
  buildFriendModel,
  buildGoldenHourEnvScene,
  buildGoldenHourSkyDome,
  buildIslandTerrain,
  buildLighthouseIslet,
  buildOceanMesh,
  buildPalmInstancedMeshes,
  buildPineInstancedMeshes,
  buildRoadFoundationMeshes,
  buildSnowman,
  buildStreetLampsInstanced,
  buildTaskBeacon,
  buildTaskGate,
  buildTownCenterGazebo,
  buildTrafficCone,
  buildVehicleRig,
  buildWaypointArrow,
  buildWindTurbine,
  ConeBody,
  FriendRig,
  GOLDEN_SUN_DIR,
  OceanHandle,
  SnowmanBody,
  TaskBeaconRig,
  TruckRig,
  TurbineRig,
  WindFoliageHandle,
} from './models';
import { TASK_CATEGORY_META, TASK_DEFS } from './tasks';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  CELL_SIZE,
  createTownLayout,
  DAY_NAMES,
  getBiome,
  getZoneName,
  GRID_SIZE,
  ISLAND_ZONES,
  isLandOrBridge,
  isOnRoad,
  TownLayout,
  WORLD_HALF,
  worldToCell,
} from './townLayout';
import {
  ActiveTaskSnapshot,
  CameraView,
  CarTuneConfig,
  FloatingCallout,
  GameMode,
  HudSnapshot,
  SaveData,
  TaskDef,
  TaskSummarySnapshot,
  TouchInputState,
  UpgradeId,
  UpgradeLevels,
  VehicleId,
} from './types';
import {
  DEFAULT_TUNE,
  DEFAULT_UPGRADES,
  getAccel,
  getBladeWidth,
  getDriftBonusFactor,
  getMaxSpeed,
  getNitroCapacity,
  getPayoutMultiplier,
  getUpgradeCost,
  getVehicleDef,
  VEHICLE_DEFS,
} from './upgrades';

const SAVE_KEY = 'frostpine_island_save_v2';
const TARGET_CLEAR_PCT = 75;
const MAX_PARTICLES = 280;
const MAX_SKID_MARKS = 260;
const RAIN_COUNT = 260;
const SNOW_AMBIENT_COUNT = 320;

const VEHICLE_MASS_KG: Record<VehicleId, number> = {
  thar: 1850,
  scorpio: 2150,
  fortuner: 2350,
  plow: 2800,
  rally: 1350,
  buggy: 920,
  monster: 3800,
};

// 35mm Cinematic Lens Shader: subtle radial DOF edge blur, whisper chromatic aberration, film grain & vignette
const CinematicLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uTime: { value: 0 },
    uDofStrength: { value: 0.45 },
    uChromatic: { value: 0.0012 },
    uVignette: { value: 0.28 },
    uGrain: { value: 0.018 },
    uSpeedBlur: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uDofStrength;
    uniform float uChromatic;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uSpeedBlur;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center * vec2(uResolution.x / max(1.0, uResolution.y) * 0.72, 1.0));
      float edgeMask = smoothstep(0.32, 0.92, dist);

      // Subtle 35mm chromatic dispersion only near frame corners
      vec2 ca = center * (uChromatic + uSpeedBlur * 0.0022) * edgeMask;
      vec2 texel = 1.0 / max(vec2(1.0), uResolution);

      float blurRad = (uDofStrength * edgeMask * 2.2) + (uSpeedBlur * edgeMask * 1.4);
      vec3 col;
      if (blurRad > 0.08) {
        vec2 o = texel * blurRad;
        vec3 c0 = vec3(
          texture2D(tDiffuse, vUv + ca).r,
          texture2D(tDiffuse, vUv).g,
          texture2D(tDiffuse, vUv - ca).b
        );
        vec3 c1 = texture2D(tDiffuse, vUv + vec2(o.x, o.y)).rgb;
        vec3 c2 = texture2D(tDiffuse, vUv + vec2(-o.x, o.y)).rgb;
        vec3 c3 = texture2D(tDiffuse, vUv + vec2(o.x, -o.y)).rgb;
        vec3 c4 = texture2D(tDiffuse, vUv + vec2(-o.x, -o.y)).rgb;
        col = c0 * 0.44 + (c1 + c2 + c3 + c4) * 0.14;
      } else {
        col = vec3(
          texture2D(tDiffuse, vUv + ca).r,
          texture2D(tDiffuse, vUv).g,
          texture2D(tDiffuse, vUv - ca).b
        );
      }

      // Gentle 35mm golden-hour color grade (warm sunlit highlights, crisp cool shadow toe)
      col = col * vec3(1.025, 1.005, 0.975);
      float vig = 1.0 - smoothstep(0.45, 1.18, dist) * uVignette;
      col *= vig;

      // Delicate organic film grain
      float g = (rand(vUv * 400.0 + fract(uTime * 1.7)) - 0.5) * uGrain;
      col += g;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  colorIdx: number; // 0 snow, 1 orange spark, 2 gold spark, 3 dust/smoke, 4 desert sand dust
}

interface SkidMark {
  active: boolean;
  age: number;
  life: number;
  x: number;
  z: number;
  angle: number;
  scaleX: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCallout: (callout: FloatingCallout) => void;
}

export class SnowPlowEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private lensPass: ShaderPass | null = null;
  private renderPass: RenderPass | null = null;
  private scene!: THREE.Scene;
  private isoCamera!: THREE.OrthographicCamera;
  private chaseCamera!: THREE.PerspectiveCamera;
  private cameraView: CameraView = 'iso';
  private sunLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextures;
  private sound = new SoundEngine();
  private layout: TownLayout;
  private isSoftwareGl = false;

  // Dynamic world entities
  private truck!: TruckRig;
  private vehicle: VehicleId = 'thar';
  private unlockedVehicles: VehicleId[] = ['thar', 'scorpio', 'fortuner', 'plow', 'rally', 'buggy', 'monster'];
  private paintHex = 0x1b1f26;
  private tune: CarTuneConfig = { ...DEFAULT_TUNE };
  private garageOrbitAngle = 0.72;
  private turbines: TurbineRig[] = [];
  private friends: FriendRig[] = [];
  private cones: ConeBody[] = [];
  private snowmen: SnowmanBody[] = [];
  private chimneys: THREE.Vector3[] = [];
  private ocean!: OceanHandle;
  private pineFoliage: WindFoliageHandle | null = null;
  private palmFoliage: WindFoliageHandle | null = null;
  private snowMesh!: THREE.Mesh;
  private snowGeo!: THREE.PlaneGeometry;
  private snowDepth!: Float32Array;
  private snowBank!: Float32Array;
  private ambientSnow!: THREE.Points;
  private rainMesh!: THREE.InstancedMesh;
  private rainOffsets!: Float32Array;
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  // Persistent fading tire skid / tread marks ring buffer
  private skidMesh!: THREE.InstancedMesh;
  private skidMarks: SkidMark[] = [];
  private skidCursor = 0;
  private skidAccum = 0;

  // Offscreen cached base map + active minimap/bigmap canvas refs
  private baseMapCanvas: HTMLCanvasElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private bigMapCanvas: HTMLCanvasElement | null = null;

  // Task System (3D Beacons, Gate Arches, Roof Waypoint Arrow & Progress)
  private taskBeacons: { def: TaskDef; rig: TaskBeaconRig }[] = [];
  private activeGateGroup: THREE.Group | null = null;
  private waypointArrow: { root: THREE.Group; mat: THREE.MeshStandardMaterial } | null = null;
  private completedTaskIds = new Set<string>();
  private bestTaskTimes: Record<string, number> = {};
  private activeTask: {
    def: TaskDef;
    status: 'active' | 'complete' | 'failed';
    checkpointIndex: number;
    elapsedSec: number;
    timeLeftSec: number | null;
    driftPoints: number;
    plowPct: number;
    plowCheckAccum: number;
    bannerTimer: number;
    failReason?: string;
    beaconLockTimer: number;
  } | null = null;
  private lastTaskId: string | null = null;
  private taskStartCooldown = 0;

  // Pre-allocated scratch math objects (zero GC in render loop!)
  private readonly _dummy = new THREE.Object3D();
  private readonly _vec3 = new THREE.Vector3();
  private readonly _vec3b = new THREE.Vector3();
  private readonly _camFwd = new THREE.Vector3();
  private readonly _color = new THREE.Color();
  private readonly _freshSnowCol = new THREE.Color(0xe3ebf5);
  private readonly _deepSnowCol = new THREE.Color(0xcad6e6);
  private readonly _bankSnowCol = new THREE.Color(0xb8c7da);
  private readonly _roadCol = new THREE.Color(0x282e36);
  private readonly _dashCol = new THREE.Color(0xdba04a);
  private readonly _partColors = [
    new THREE.Color(0xe9f0f8), // 0 snow spray
    new THREE.Color(0xff7718), // 1 orange metallic spark / confetti
    new THREE.Color(0xffe194), // 2 bright golden incandescent spark
    new THREE.Color(0x9aa3ae), // 3 exhaust vapor / chimney smoke
    new THREE.Color(0xc99f62), // 4 desert sand dust cloud
  ];

  // Camera spring-arm state
  private frustumHeight = 36;
  private targetFrustum = 36;
  private camTarget = new THREE.Vector3(18, 0, 0);
  private chasePos = new THREE.Vector3(18, 12, -16);
  private chaseVel = new THREE.Vector3();
  private camHeading = -Math.PI * 0.5;
  private camLookTarget = new THREE.Vector3(18, 1, 0);
  private camRoll = 0;
  private titleAngle = 0.65;
  private shakeTime = 0;
  private shakeAmp = 0;
  private shakeDirX = 0;
  private shakeDirZ = 0;
  private hitstopTimer = 0;

  // Vehicle physics & spring-damper suspension state
  private tx = 18;
  private tz = 0;
  private prevSafeX = 18;
  private prevSafeZ = 0;
  private heading = -Math.PI * 0.5;
  private vx = 0;
  private vz = 0;
  private prevForwardVel = 0;
  private steerAngle = 0;
  private wheelRoll = 0;
  private bodyRoll = 0;
  private bodyRollVel = 0;
  private bodyPitch = 0;
  private bodyPitchVel = 0;
  private bodyHeave = 0;
  private bodyHeaveVel = 0;
  private hornBounce = 0;
  private boostFuel = 1.0;
  private gear = 2; // -1 = R, 1..5 forward gears
  private surfaceType: 'asphalt' | 'snow' | 'sand' | 'grass' = 'snow';

  // Input state
  private keys: Record<string, boolean> = {};
  private touch: TouchInputState = { left: false, right: false, up: false, down: false, drift: false, boost: false };

  // Game progression state
  private mode: GameMode = 'title';
  private day = 1;
  private coins = 60;
  private score = 0;
  private bestScore = 0;
  private bestCombo = 0;
  private upgrades: UpgradeLevels = { ...DEFAULT_UPGRADES };
  private clearedRoadCells = 0;
  private friendsCheered = 0;
  private dayCompletedShown = false;
  private timeElapsed = 0;
  private globalTime = 0;
  private lastDayReward = 0;

  // Drift combo tracking
  private isDrifting = false;
  private isBoosting = false;
  private comboCount = 0;
  private comboMult = 1;
  private comboTimer = 0;
  private comboPendingPoints = 0;
  private comboSnowAccum = 0;
  private nextComboChimeStep = 0;

  // Loop
  private frameId = 0;
  private lastTs = 0;
  private hudAccum = 0;
  private mapAccum = 0;
  private chimneyAccum = 0;
  private scrapeSmooth = 0;
  private calloutId = 1;
  private disposed = false;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onResizeBound: () => void;
  private readonly onWheelBound: (e: WheelEvent) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.layout = createTownLayout();
    this.baseMapCanvas = this.renderStaticIslandMap(320);

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.clearInputs();
    this.onResizeBound = () => this.resize();
    this.onWheelBound = (e) => this.handleWheel(e);

    this.loadSave();
    this.initScene();
    this.resetSnowField(true);
    this.emitHud();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('resize', this.onResizeBound);
    container.addEventListener('wheel', this.onWheelBound, { passive: true });

    this.lastTs = performance.now();
    this.startLoop();
  }

  public bindMinimapCanvas(el: HTMLCanvasElement | null): void {
    this.minimapCanvas = el;
    if (el) this.drawMapOverlay(el, false);
  }

  public bindBigMapCanvas(el: HTMLCanvasElement | null): void {
    this.bigMapCanvas = el;
    if (el) this.drawMapOverlay(el, true);
  }

  private renderStaticIslandMap(size: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const step = (WORLD_HALF * 2) / size;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let py = 0; py < size; py++) {
      const wz = -WORLD_HALF + py * step;
      for (let px = 0; px < size; px++) {
        const wx = -WORLD_HALF + px * step;
        const bio = getBiome(wx, wz);
        let r = 13, g = 54, b = 84;
        if (bio === 'shallow') { r = 31; g = 109; b = 125; }
        else if (bio === 'sand') { r = 199; g = 173; b = 130; }
        else if (bio === 'desert') { r = 178; g = 135; b = 75; }
        else if (bio === 'mud') { r = 91; g = 68; b = 45; }
        else if (bio === 'grass') { r = 74; g = 94; b = 53; }
        else if (bio === 'snow') { r = 219; g = 227; b = 238; }
        else if (bio === 'mountain') { r = 76; g = 83; b = 92; }

        if (isOnRoad(wx, wz)) {
          r = 56; g = 62; b = 72;
        }
        const i = (py * size + px) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = '#ff9c42';
    ctx.lineWidth = 2;
    this.layout.bridges.forEach((br) => {
      ctx.beginPath();
      ctx.moveTo(((br.x1 + WORLD_HALF) / (WORLD_HALF * 2)) * size, ((br.z1 + WORLD_HALF) / (WORLD_HALF * 2)) * size);
      ctx.lineTo(((br.x2 + WORLD_HALF) / (WORLD_HALF * 2)) * size, ((br.z2 + WORLD_HALF) / (WORLD_HALF * 2)) * size);
      ctx.stroke();
    });

    ctx.fillStyle = '#4e3528';
    this.layout.buildings.forEach((b) => {
      const bx = ((b.x - b.w * 0.5 + WORLD_HALF) / (WORLD_HALF * 2)) * size;
      const bz = ((b.z - b.d * 0.5 + WORLD_HALF) / (WORLD_HALF * 2)) * size;
      const bw = Math.max(3, (b.w / (WORLD_HALF * 2)) * size);
      const bd = Math.max(3, (b.d / (WORLD_HALF * 2)) * size);
      ctx.fillRect(bx, bz, bw, bd);
    });

    return c;
  }

  private drawMapOverlay(canvas: HTMLCanvasElement, showLabels: boolean): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.baseMapCanvas, 0, 0, w, h);

    const toX = (wx: number) => ((wx + WORLD_HALF) / (WORLD_HALF * 2)) * w;
    const toY = (wz: number) => ((wz + WORLD_HALF) / (WORLD_HALF * 2)) * h;

    for (const f of this.friends) {
      const fx = toX(f.def.x);
      const fy = toY(f.def.z);
      ctx.beginPath();
      ctx.arc(fx, fy, showLabels ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = f.cheered ? '#4ade80' : '#ff7a1a';
      ctx.fill();
      ctx.lineWidth = showLabels ? 1.8 : 1;
      ctx.strokeStyle = '#fff8ee';
      ctx.stroke();
    }

    // Draw Task Start Beacons & Active Checkpoint Marker
    for (const t of TASK_DEFS) {
      const meta = TASK_CATEGORY_META[t.category];
      const tx = toX(t.startX);
      const ty = toY(t.startZ);
      const isActive = this.activeTask?.def.id === t.id && this.activeTask.status === 'active';
      const done = this.completedTaskIds.has(t.id);
      if (isActive) continue;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI / 4);
      const rs = showLabels ? 5.5 : 3.5;
      ctx.fillStyle = done ? '#4ade80' : meta.css;
      ctx.globalAlpha = done ? 0.65 : 0.95;
      ctx.fillRect(-rs, -rs, rs * 2, rs * 2);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(-rs, -rs, rs * 2, rs * 2);
      ctx.restore();
    }

    const activeTarget = this.getActiveTaskTarget();
    if (activeTarget) {
      const gx = toX(activeTarget.x);
      const gy = toY(activeTarget.z);
      const meta = TASK_CATEGORY_META[this.activeTask!.def.category];
      // Dashed route line from player to active objective
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = meta.css;
      ctx.lineWidth = showLabels ? 2.5 : 1.6;
      ctx.beginPath();
      ctx.moveTo(toX(this.tx), toY(this.tz));
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(gx, gy, showLabels ? 9 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = meta.css;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff8ee';
      ctx.stroke();
    }

    if (showLabels) {
      ctx.font = 'bold 12px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const z of ISLAND_ZONES) {
        const zx = toX(z.x);
        const zy = toY(z.z) - 12;
        const tw = Math.max(82, ctx.measureText(z.name).width + 14);
        ctx.fillStyle = 'rgba(20,30,42,0.84)';
        ctx.fillRect(zx - tw * 0.5, zy - 12, tw, 18);
        ctx.fillStyle = '#fff8ee';
        ctx.fillText(z.name, zx, zy + 1);
      }
    }

    const px = toX(this.tx);
    const py = toY(this.tz);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(Math.sin(this.heading), Math.cos(this.heading)) * -1 + Math.PI);
    const s = showLabels ? 11 : 7;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.85, s * 0.85);
    ctx.lineTo(0, s * 0.4);
    ctx.lineTo(-s * 0.85, s * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#fff8ee';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ff6a00';
    ctx.stroke();
    ctx.restore();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const horizonFogColor = 0xc99c74; // warm dusty golden-hour atmospheric haze
    this.scene.background = new THREE.Color(horizonFogColor);
    this.scene.fog = new THREE.FogExp2(horizonFogColor, 0.0029);

    // Custom Golden-Hour PMREM Environment Map (wet asphalt, chrome, glass reflect warm sun + cool sky)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = buildGoldenHourEnvScene();
    this.scene.environment = pmrem.fromScene(envScene, 0.035).texture;
    pmrem.dispose();

    // Atmospheric Rayleigh/Mie Sky Dome with glowing low solar disc
    this.scene.add(buildGoldenHourSkyDome());

    const aspect = w / Math.max(1, h);
    this.isoCamera = new THREE.OrthographicCamera(
      (-this.frustumHeight * aspect) / 2,
      (this.frustumHeight * aspect) / 2,
      this.frustumHeight / 2,
      -this.frustumHeight / 2,
      1,
      680,
    );
    this.isoCamera.position.set(140, 128, 150);
    this.isoCamera.lookAt(18, 0, 0);

    // 35mm-equivalent natural perspective camera (~44-52 deg vertical FOV)
    this.chaseCamera = new THREE.PerspectiveCamera(48, aspect, 0.25, 680);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Natural Golden-Hour Lighting Rig (NO flat ambient light — crisp warm/cool color temperature contrast!)
    const hemi = new THREE.HemisphereLight(0x88b1dc, 0x453528, 0.72);
    hemi.position.set(0, 120, 0);
    this.scene.add(hemi);

    // Low raking golden-hour sunlight casting long dramatic soft PCF shadows
    this.sunLight = new THREE.DirectionalLight(0xffcb8c, 3.1);
    this.sunLight.position.copy(GOLDEN_SUN_DIR).multiplyScalar(115);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 12;
    this.sunLight.shadow.camera.far = 260;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.05;
    this.sunLight.shadow.radius = 3.2;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool steel-blue twilight rim light for crisp silhouette separation against shadow faces
    const rim = new THREE.DirectionalLight(0x7ca7d9, 0.75);
    rim.position.copy(GOLDEN_SUN_DIR).multiplyScalar(-80);
    rim.position.y = 38;
    this.scene.add(rim);

    // Physically reflective animated ocean
    this.ocean = buildOceanMesh(this.textures);
    this.scene.add(this.ocean.mesh);

    // PBR Island Terrain with normal & roughness maps
    this.scene.add(buildIslandTerrain(this.textures));

    // Wet Weathered Asphalt road foundations (with puddle reflections & cracks!)
    this.scene.add(buildRoadFoundationMeshes(this.textures));

    // Bridges with PBR wet asphalt decks & brushed metal guardrails
    this.scene.add(buildBridgeMeshes(this.layout.bridges, this.textures));

    // Alpine Mountains
    this.scene.add(buildAlpineMountains(this.layout.mountains, this.textures));

    // 6 Giant Spinning Wind Turbines
    this.turbines = this.layout.turbines.map((t) => {
      const rig = buildWindTurbine(t.x, t.z, t.rot, this.textures);
      this.scene.add(rig.root);
      return rig;
    });

    // Lighthouse Islet
    this.scene.add(buildLighthouseIslet(this.layout.isletPos.x, this.layout.isletPos.z, this.textures));

    // Dynamic Plowable Snow Grid with wind-swept normal & glistening ice roughness maps
    this.snowDepth = new Float32Array(GRID_SIZE * GRID_SIZE);
    this.snowBank = new Float32Array(GRID_SIZE * GRID_SIZE);
    this.snowGeo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, GRID_SIZE, GRID_SIZE);
    this.snowGeo.rotateX(-Math.PI / 2);
    const colArr = new Float32Array(this.snowGeo.attributes.position.count * 3);
    this.snowGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    this.snowMesh = new THREE.Mesh(
      this.snowGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        normalMap: this.textures.snowNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: this.textures.snowRoughness,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
    this.snowMesh.receiveShadow = true;
    this.scene.add(this.snowMesh);

    // Town Square Holiday Pine (placed clear of intersection on north plaza lawn)
    this.scene.add(buildTownCenterGazebo(18, -28, this.textures));

    // Chalets with weathered timber planks & warm glowing windows
    this.layout.buildings.forEach((b) => {
      const { group, chimneyTop } = buildChalet(b, this.textures);
      this.scene.add(group);
      this.chimneys.push(chimneyTop);
    });

    // Instanced Pine Forests, Coastal Palms (with vertex wind sway), and Batched Streetlamps
    this.pineFoliage = buildPineInstancedMeshes(this.layout.pinePositions, this.textures);
    this.scene.add(this.pineFoliage.group);
    this.palmFoliage = buildPalmInstancedMeshes(this.layout.palmPositions, this.textures);
    this.scene.add(this.palmFoliage.group);
    this.scene.add(buildStreetLampsInstanced(this.layout.lampPositions, this.textures));

    // Snowmen
    this.snowmen = this.layout.snowmanPositions.map((s) => {
      const sm = buildSnowman(s.x, s.z, s.rot, this.textures);
      this.scene.add(sm.mesh);
      return sm;
    });

    // Traffic Cones
    this.cones = this.layout.conePositions.map((c) => {
      const cone = buildTrafficCone(c.x, c.z);
      this.scene.add(cone.mesh);
      return cone;
    });

    // 12 Cheerful Orange-Scarf Friends
    this.friends = this.layout.friends.map((f) => {
      const rig = buildFriendModel(f, this.textures);
      this.scene.add(rig.root);
      return rig;
    });

    // 3D Task Start Beacons & Hovering Roof Waypoint Arrow
    this.taskBeacons = TASK_DEFS.map((def) => {
      const meta = TASK_CATEGORY_META[def.category];
      const rig = buildTaskBeacon(meta.colorHex);
      rig.root.position.set(def.startX, 0, def.startZ);
      this.scene.add(rig.root);
      return { def, rig };
    });
    this.waypointArrow = buildWaypointArrow();
    this.waypointArrow.root.visible = false;
    this.scene.add(this.waypointArrow.root);

    // Spawn active Vehicle Rig
    this.rebuildVehicleRig();

    // Persistent fading tire skid / tread mark decal ring buffer
    const skidGeo = new THREE.PlaneGeometry(0.46, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: this.textures.skidMark,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKID_MARKS);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.skidMarks.push({ active: false, age: 0, life: 1, x: 0, z: 0, angle: 0, scaleX: 1 });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.scene.add(this.skidMesh);

    // Pooled InstancedMesh particles (snow spray, sand dust, blooming metallic sparks, vapor)
    const pGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      emissive: 0x331400,
      emissiveIntensity: 0.45,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 0, colorIdx: 0 });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._partColors[0]);
    }
    this.scene.add(this.particleMesh);

    // 3D Falling Rain / Sleet Droplets around the active camera
    const dropGeo = new THREE.BoxGeometry(0.028, 0.72, 0.028);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xf4dfbe,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(dropGeo, dropMat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainOffsets = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 68;
      this.rainOffsets[i * 3 + 1] = Math.random() * 28;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    this.scene.add(this.rainMesh);

    // Drifting golden sunlit snow flurries & atmospheric dust motes
    const sPos = new Float32Array(SNOW_AMBIENT_COUNT * 3);
    for (let i = 0; i < SNOW_AMBIENT_COUNT; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 185;
      sPos[i * 3 + 1] = Math.random() * 32;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 185;
    }
    const ambGeo = new THREE.BufferGeometry();
    ambGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.ambientSnow = new THREE.Points(
      ambGeo,
      new THREE.PointsMaterial({
        color: 0xfff0d4,
        size: 0.45,
        map: this.textures.snowParticle,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    );
    this.scene.add(this.ambientSnow);

    // GPU Post-Processing Stack: Half-res subtle UnrealBloom + 35mm Lens DOF/Grain/Vignette + ACES OutputPass
    if (!this.isSoftwareGl) {
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.renderPass = new RenderPass(this.scene, this.isoCamera);
      this.composer.addPass(this.renderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
        0.24, // subtle cinematic bloom strength
        0.48, // soft glow radius
        0.92, // high threshold: only headlights, windows, sun disc, beacon, lighthouse & sparks bloom!
      );
      this.composer.addPass(this.bloomPass);

      this.lensPass = new ShaderPass(CinematicLensShader);
      this.lensPass.uniforms.uResolution.value.set(w, h);
      this.composer.addPass(this.lensPass);

      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.isoCamera);
    }
  }

  private rebuildVehicleRig(): void {
    if (this.truck) {
      this.scene.remove(this.truck.root);
    }
    this.truck = buildVehicleRig(this.vehicle, this.paintHex, this.textures, this.isSoftwareGl);
    this.truck.setBladeWidth(getBladeWidth(this.upgrades.blade, this.vehicle));
    this.truck.applyTune(this.tune);
    this.truck.root.position.set(this.tx, 0, this.tz);
    this.truck.root.rotation.y = this.heading;
    this.scene.add(this.truck.root);
  }

  private resetSnowField(repositionTruck: boolean): void {
    const baseDepth = Math.min(1.0, 0.76 + (this.day - 1) * 0.06);
    this.clearedRoadCells = 0;

    for (let gz = 0; gz < GRID_SIZE; gz++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const idx = gz * GRID_SIZE + gx;
        if (this.layout.roadMask[idx] === 1) {
          const wave = Math.sin(gx * 0.35 + this.day) * Math.cos(gz * 0.32 - this.day) * 0.1;
          this.snowDepth[idx] = Math.max(0.55, Math.min(1.0, baseDepth + wave));
        } else {
          this.snowDepth[idx] = 0;
        }
        this.snowBank[idx] = 0;
      }
    }

    this.friendsCheered = 0;
    this.friends.forEach((f) => {
      f.cheered = false;
      f.cheerTime = 0;
      f.progress = 0;
      f.marker.visible = true;
      f.root.position.set(f.homeX, 0, f.homeZ);
      f.root.rotation.y = f.baseYaw;
      f.body.position.y = 0;
      f.headGroup.rotation.set(0, 0, 0);
      f.legLeft.rotation.x = 0;
      f.legRight.rotation.x = 0;
      f.armLeft.rotation.set(0, 0, 0);
      f.armRight.rotation.set(0, 0, 0);
    });

    this.cones.forEach((c) => {
      c.x = c.homeX; c.z = c.homeZ; c.y = 0;
      c.vx = c.vy = c.vz = 0;
      c.rotX = c.rotZ = c.vRotX = c.vRotZ = 0;
      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.set(0, 0, 0);
    });

    if (repositionTruck) {
      this.tx = 18;
      this.tz = 0;
      this.prevSafeX = this.tx;
      this.prevSafeZ = this.tz;
      this.heading = -Math.PI * 0.5;
      this.vx = this.vz = 0;
      this.prevForwardVel = 0;
      this.steerAngle = 0;
      this.bodyRoll = this.bodyRollVel = 0;
      this.bodyPitch = this.bodyPitchVel = 0;
      this.bodyHeave = this.bodyHeaveVel = 0;
      this.boostFuel = 1.0;
      this.comboCount = 0;
      this.comboMult = 1;
      this.comboTimer = 0;
      this.comboPendingPoints = 0;
      this.comboSnowAccum = 0;
      this.isDrifting = false;
      this.isBoosting = false;
      this.truck.root.position.set(this.tx, 0, this.tz);
      this.truck.root.rotation.y = this.heading;
      this.camTarget.set(this.tx, 0, this.tz);
      this.chaseVel.set(0, 0, 0);
    }

    this.dayCompletedShown = false;
    this.timeElapsed = 0;
    if (this.activeTask?.def.plowZone && this.activeTask.status === 'active') {
      this.activeTask.plowPct = 0;
    }
    this.rebuildAllSnowVertices();
  }

  private rebuildAllSnowVertices(): void {
    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    const col = this.snowGeo.attributes.color as THREE.BufferAttribute;
    const stride = GRID_SIZE + 1;
    for (let vz = 0; vz < stride; vz++) {
      for (let vx = 0; vx < stride; vx++) {
        this.updateSingleSnowVertex(vx, vz, pos, col);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.snowGeo.computeVertexNormals();
  }

  private updateSingleSnowVertex(
    vx: number,
    vz: number,
    pos: THREE.BufferAttribute,
    col: THREE.BufferAttribute,
  ): void {
    const stride = GRID_SIZE + 1;
    const vIdx = vz * stride + vx;

    let depthSum = 0;
    let bankSum = 0;
    let roadCount = 0;
    let dashHit = 0;

    for (let dz = -1; dz <= 0; dz++) {
      for (let dx = -1; dx <= 0; dx++) {
        const cx = Math.min(GRID_SIZE - 1, Math.max(0, vx + dx));
        const cz = Math.min(GRID_SIZE - 1, Math.max(0, vz + dz));
        const cIdx = cz * GRID_SIZE + cx;
        if (this.layout.roadMask[cIdx] === 1) {
          roadCount++;
          depthSum += this.snowDepth[cIdx];
          bankSum += this.snowBank[cIdx];
          if (this.layout.roadLineMask[cIdx] === 1) dashHit++;
        }
      }
    }

    if (roadCount > 0) {
      const avgDepth = depthSum / roadCount;
      const avgBank = Math.min(0.55, bankSum / roadCount);
      // Drop cleared road snow vertices BELOW wet asphalt top (y=0.02) so puddle reflections shine through!
      if (avgDepth < 0.16) {
        pos.setY(vIdx, -0.04);
      } else {
        pos.setY(vIdx, 0.03 + avgDepth * 0.25 + avgBank * 0.14);
      }
      if (avgDepth < 0.26) {
        const blend = THREE.MathUtils.clamp((0.26 - avgDepth) / 0.18, 0, 1);
        this._color.copy(this._freshSnowCol).lerp(dashHit >= 1 ? this._dashCol : this._roadCol, blend);
      } else {
        this._color.copy(this._deepSnowCol).lerp(this._freshSnowCol, avgDepth);
        if (avgBank > 0.1) this._color.lerp(this._bankSnowCol, Math.min(0.65, avgBank * 0.9));
      }
    } else {
      pos.setY(vIdx, -2.5);
      this._color.copy(this._roadCol);
    }

    col.setXYZ(vIdx, this._color.r, this._color.g, this._color.b);
  }

  private updateSnowRegion(minGx: number, maxGx: number, minGz: number, maxGz: number): void {
    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    const col = this.snowGeo.attributes.color as THREE.BufferAttribute;
    const x0 = Math.max(0, minGx);
    const x1 = Math.min(GRID_SIZE, maxGx + 1);
    const z0 = Math.max(0, minGz);
    const z1 = Math.min(GRID_SIZE, maxGz + 1);
    for (let vz = z0; vz <= z1; vz++) {
      for (let vx = x0; vx <= x1; vx++) {
        this.updateSingleSnowVertex(vx, vz, pos, col);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  private loadSave(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<SaveData>;
      if (typeof data.day === 'number' && data.day >= 1) this.day = data.day;
      if (typeof data.coins === 'number' && data.coins >= 0) this.coins = Math.floor(data.coins);
      if (typeof data.score === 'number' && data.score >= 0) this.score = Math.floor(data.score);
      if (typeof data.bestScore === 'number' && data.bestScore >= 0) this.bestScore = Math.floor(data.bestScore);
      if (typeof data.bestCombo === 'number' && data.bestCombo >= 0) this.bestCombo = Math.floor(data.bestCombo);
      if (data.upgrades) this.upgrades = { ...DEFAULT_UPGRADES, ...data.upgrades };
      if (data.vehicle && VEHICLE_DEFS.some((v) => v.id === data.vehicle)) this.vehicle = data.vehicle;
      if (typeof data.paintHex === 'number') this.paintHex = data.paintHex;
      if (data.tune) this.tune = { ...DEFAULT_TUNE, ...data.tune };
      if (data.cameraView === 'iso' || data.cameraView === 'chase' || data.cameraView === 'firstPerson') {
        this.cameraView = data.cameraView;
      }
      if (typeof data.muted === 'boolean') this.sound.setMuted(data.muted);
      if (Array.isArray(data.completedTaskIds)) {
        this.completedTaskIds = new Set(data.completedTaskIds.filter((id) => typeof id === 'string'));
      }
      if (data.bestTaskTimes && typeof data.bestTaskTimes === 'object') {
        this.bestTaskTimes = { ...data.bestTaskTimes };
      }
    } catch {
      // Ignore save parse errors
    }
  }

  private persistSave(): void {
    try {
      const data: SaveData = {
        day: this.day,
        coins: this.coins,
        score: this.score,
        bestScore: this.bestScore,
        bestCombo: this.bestCombo,
        upgrades: this.upgrades,
        vehicle: this.vehicle,
        unlockedVehicles: this.unlockedVehicles,
        paintHex: this.paintHex,
        tune: this.tune,
        cameraView: this.cameraView,
        muted: this.sound.isMuted(),
        completedTaskIds: Array.from(this.completedTaskIds),
        bestTaskTimes: this.bestTaskTimes,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Storage unavailable
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.step(dt);
      const activeCam =
        this.mode === 'shop' || (this.cameraView !== 'iso' && this.mode === 'playing')
          ? this.chaseCamera
          : this.isoCamera;

      // Sync Web Audio 3D spatial listener to active camera
      activeCam.getWorldDirection(this._camFwd);
      this.sound.updateListener(
        activeCam.position.x,
        activeCam.position.y,
        activeCam.position.z,
        this._camFwd.x,
        this._camFwd.y,
        this._camFwd.z,
      );

      if (this.composer && this.renderPass && !this.isSoftwareGl) {
        this.renderPass.camera = activeCam;
        if (this.lensPass) {
          this.lensPass.uniforms.uTime.value = this.globalTime;
          const speed = Math.hypot(this.vx, this.vz);
          const isOverview = this.mode === 'title' || this.mode === 'shop' || this.cameraView === 'iso';
          const targetDof = isOverview ? 0.58 : this.cameraView === 'firstPerson' ? 0.22 : 0.34;
          this.lensPass.uniforms.uDofStrength.value = THREE.MathUtils.damp(
            this.lensPass.uniforms.uDofStrength.value,
            targetDof,
            4,
            dt,
          );
          this.lensPass.uniforms.uSpeedBlur.value = THREE.MathUtils.damp(
            this.lensPass.uniforms.uSpeedBlur.value,
            this.mode === 'playing' ? Math.min(1, speed / 26) * (this.isBoosting ? 1.4 : 0.65) : 0,
            6,
            dt,
          );
        }
        this.composer.render();
      } else {
        this.renderer.render(this.scene, activeCam);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(() => tick(performance.now()));
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number): void {
    this.globalTime += dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Spin wind turbines & roof beacon continuously
    this.truck.beaconPivot.rotation.y += dt * (this.mode === 'playing' ? 7.5 : 3.2);
    for (const t of this.turbines) {
      t.rotor.rotation.z -= dt * t.speed;
    }

    // Animate ocean vertex swells, ripple normals, and wind-swaying pine/palm foliage
    this.ocean.update(this.globalTime);
    this.pineFoliage?.updateWind(this.globalTime);
    this.palmFoliage?.updateWind(this.globalTime);

    this.updateAmbientSnow(dt);
    this.updateRain(dt);
    this.chimneyAccum += dt;
    if (this.chimneyAccum > 0.34 && this.chimneys.length > 0) {
      this.chimneyAccum = 0;
      const chim = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
      this.spawnParticle(chim.x, chim.y, chim.z, 0.7, 1.4, 0.25, 2.2, 0.32, 3);
    }

    if (this.mode === 'playing') {
      this.timeElapsed += dt;
      this.updateDriving(dt);
      this.updatePlowing(dt);
      this.updateCones(dt);
      this.updateSnowmen(dt);
      this.updateCombo(dt);
      this.updateTasks(dt);
    } else {
      this.sound.updateContinuous(false, 0, 0, 0, false, this.gear, false);
    }

    this.updateFriends(dt);
    this.updateParticles(dt);
    this.updateSkidMarks(dt);
    this.updateCamera(dt);

    this.mapAccum += dt;
    if (this.mapAccum >= 0.06) {
      this.mapAccum = 0;
      if (this.minimapCanvas && this.mode === 'playing') this.drawMapOverlay(this.minimapCanvas, false);
      if (this.bigMapCanvas && this.mode === 'map') this.drawMapOverlay(this.bigMapCanvas, true);
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.09) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private sampleSurface(x: number, z: number): 'asphalt' | 'snow' | 'sand' | 'grass' {
    const { gx, gz } = worldToCell(x, z);
    if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
      const idx = gz * GRID_SIZE + gx;
      if (this.layout.roadMask[idx] === 1) {
        return this.snowDepth[idx] < 0.24 ? 'asphalt' : 'snow';
      }
    }
    const bio = getBiome(x, z);
    if (bio === 'desert' || bio === 'sand') return 'sand';
    if (bio === 'snow' || bio === 'mountain') return 'snow';
    return 'grass';
  }

  private updateDriving(dt: number): void {
    const up = !!(this.keys['w'] || this.keys['arrowup'] || this.touch.up);
    const down = !!(this.keys['s'] || this.keys['arrowdown'] || this.touch.down);
    const left = !!(this.keys['a'] || this.keys['arrowleft'] || this.touch.left);
    const right = !!(this.keys['d'] || this.keys['arrowright'] || this.touch.right);
    const wantDrift = !!(this.keys['shift'] || this.touch.drift);
    const wantBoost = !!(this.keys[' '] || this.keys['space'] || this.touch.boost);

    const vDef = getVehicleDef(this.vehicle);
    const massKg = VEHICLE_MASS_KG[this.vehicle];
    const massInertia = 2200 / massKg; // heavier trucks accelerate & recoil with more momentum!
    const tuneSpeedMult = 1 + this.tune.engineLevel * 0.08;
    const tuneAccelMult = 1 + this.tune.engineLevel * 0.08 + this.tune.turboLevel * 0.09;
    const tuneGripMult = 1 + this.tune.gripLevel * 0.12;
    const maxSpd = getMaxSpeed(this.upgrades.engine, this.vehicle) * tuneSpeedMult;
    const accel = getAccel(this.upgrades.engine, this.vehicle) * tuneAccelMult;
    const nitroCap = getNitroCapacity(this.upgrades.nitro) * (1 + this.tune.turboLevel * 0.1);

    this.surfaceType = this.sampleSurface(this.tx, this.tz);
    // Physical surface friction & rolling drag (boosted by custom Off-Road Grip tune!)
    let surfaceGrip = 1.0;
    let rollingDrag = 1.9;
    let surfaceSpeedMult = 1.0;
    if (this.surfaceType === 'asphalt') {
      surfaceGrip = 1.08 * tuneGripMult;
      rollingDrag = 1.65;
      surfaceSpeedMult = 1.04;
    } else if (this.surfaceType === 'snow') {
      surfaceGrip = 0.72 * tuneGripMult;
      rollingDrag = Math.max(1.6, 2.4 - this.tune.gripLevel * 0.12);
      surfaceSpeedMult = Math.min(1.04, 0.94 + this.tune.gripLevel * 0.02);
    } else if (this.surfaceType === 'sand') {
      surfaceGrip = 0.65 * tuneGripMult;
      rollingDrag = Math.max(2.0, 3.1 - this.tune.gripLevel * 0.18);
      surfaceSpeedMult = Math.min(1.02, 0.88 + this.tune.gripLevel * 0.025);
    } else {
      surfaceGrip = 0.86 * tuneGripMult;
      rollingDrag = 2.55;
      surfaceSpeedMult = 0.93;
    }

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    let forwardVel = this.vx * fx + this.vz * fz;
    let lateralVel = this.vx * rx + this.vz * rz;

    const boostDrain = 0.36 / nitroCap;
    const boostRegen = 0.16 * (1 + this.upgrades.nitro * 0.14);
    this.isBoosting = wantBoost && this.boostFuel > 0.04 && (up || Math.abs(forwardVel) > 2);
    if (this.isBoosting) {
      this.boostFuel = Math.max(0, this.boostFuel - boostDrain * dt);
      const boostDir = this.gear === -1 ? -1 : 1;
      const turboBonus = 1 + this.tune.turboLevel * 0.12;
      forwardVel += accel * 0.92 * turboBonus * boostDir * (0.75 + massInertia * 0.25) * dt;
    } else {
      this.boostFuel = Math.min(1, this.boostFuel + boostRegen * dt);
    }

    const gearSpeedMults: Record<number, number> = {
      [-1]: 0.48,
      1: 0.36,
      2: 0.58,
      3: 0.80,
      4: 1.02,
      5: 1.28,
    };
    const gearAccelMults: Record<number, number> = {
      [-1]: 0.95,
      1: 1.45,
      2: 1.22,
      3: 1.05,
      4: 0.94,
      5: 0.86,
    };
    const gSpdMult = gearSpeedMults[this.gear] ?? 0.8;
    const gAccMult = gearAccelMults[this.gear] ?? 1.0;
    const gearMaxSpd = maxSpd * gSpdMult * surfaceSpeedMult;

    if (up) {
      if (this.gear === -1) {
        forwardVel -= accel * gAccMult * (0.78 + massInertia * 0.22) * dt;
      } else {
        forwardVel += accel * gAccMult * (0.78 + massInertia * 0.22) * dt;
      }
    } else if (down) {
      forwardVel -= (forwardVel > 0.5 ? accel * 1.55 : accel * 0.72) * dt;
    } else {
      forwardVel *= Math.exp(-rollingDrag * dt);
    }

    const fwdCap = this.gear === -1 ? maxSpd * 0.2 : this.isBoosting ? gearMaxSpd * 1.32 : gearMaxSpd;
    const revCap = this.gear === -1 ? -gearMaxSpd : -maxSpd * 0.42;
    forwardVel = THREE.MathUtils.clamp(forwardVel, revCap, fwdCap);

    // Measure longitudinal acceleration for realistic weight transfer squat/dive!
    const longAccel = (forwardVel - this.prevForwardVel) / Math.max(0.008, dt);
    this.prevForwardVel = forwardVel;

    const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.52, 9.5, dt);

    const speedRatio = Math.min(1, Math.abs(forwardVel) / 6.0);
    const dirSign = forwardVel >= -0.25 ? 1 : -1;
    const turnRate = (wantDrift ? 3.25 : 2.48) * vDef.turnMult * (1 + this.upgrades.drift * 0.04);
    this.heading += steerInput * turnRate * speedRatio * dirSign * dt;

    const nfx = Math.sin(this.heading);
    const nfz = Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);

    const baseGrip = wantDrift ? 1.8 : Math.abs(steerInput) > 0.5 && Math.abs(forwardVel) > 10 ? 3.9 : 7.8;
    lateralVel *= Math.exp(-baseGrip * surfaceGrip * vDef.driftGripMult * dt);

    this.vx = nfx * forwardVel + nrx * lateralVel;
    this.vz = nfz * forwardVel + nrz * lateralVel;

    const absLat = Math.abs(lateralVel);
    this.isDrifting = Math.abs(forwardVel) > 4.8 && (absLat > 2.0 || (wantDrift && Math.abs(steerInput) > 0.2));

    const nextX = this.tx + this.vx * dt;
    const nextZ = this.tz + this.vz * dt;
    if (isLandOrBridge(nextX, nextZ)) {
      this.tx = nextX;
      this.tz = nextZ;
      this.prevSafeX = nextX;
      this.prevSafeZ = nextZ;
    } else {
      const tryX = isLandOrBridge(nextX, this.tz);
      const tryZ = isLandOrBridge(this.tx, nextZ);
      const hitSpd = Math.hypot(this.vx, this.vz);
      if (tryX) {
        this.tx = nextX;
        this.vz *= -0.4;
      } else if (tryZ) {
        this.tz = nextZ;
        this.vx *= -0.4;
      } else {
        this.tx = this.prevSafeX;
        this.tz = this.prevSafeZ;
        this.vx *= -0.38;
        this.vz *= -0.38;
      }
      if (hitSpd > 3.8) {
        this.triggerBump(Math.min(1, hitSpd / 16), this.tx, this.tz, -nfx, -nfz, true);
      }
    }

    this.resolveCollisions();

    this.truck.root.position.set(this.tx, 0, this.tz);
    this.truck.root.rotation.y = this.heading;

    // ── Second-Order Spring-Damper Suspension Physics (weight transfer + recoil + road bumps) ──
    const latForce = steerInput * Math.min(1, Math.abs(forwardVel) / 13) * (wantDrift ? 0.16 : 0.105);
    const targetRoll = THREE.MathUtils.clamp(latForce + (lateralVel * 0.012), -0.22, 0.22);
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0048, -0.095, 0.105);
    const speedAbs = Math.hypot(this.vx, this.vz);
    const roadBump =
      this.surfaceType === 'asphalt'
        ? Math.sin(this.tx * 0.9 + this.tz * 0.9) * 0.006
        : Math.sin(this.tx * 1.4) * Math.cos(this.tz * 1.4) * 0.032;
    const targetHeave = roadBump * Math.min(1, speedAbs / 8);

    const baseK = this.vehicle === 'monster' ? 68 : this.vehicle === 'rally' ? 120 : 88;
    const baseC = this.vehicle === 'monster' ? 8.5 : 12.2;
    const kSpring = baseK * this.tune.springStiffness;
    const cDamp = baseC * this.tune.damperBounce;

    this.bodyRollVel += (kSpring * (targetRoll - this.bodyRoll) - cDamp * this.bodyRollVel) * dt;
    this.bodyRoll += this.bodyRollVel * dt;

    this.bodyPitchVel += (kSpring * (targetPitch - this.bodyPitch) - cDamp * this.bodyPitchVel) * dt;
    this.bodyPitch += this.bodyPitchVel * dt;

    this.bodyHeaveVel += (kSpring * 1.2 * (targetHeave - this.bodyHeave) - cDamp * this.bodyHeaveVel) * dt;
    this.bodyHeave += this.bodyHeaveVel * dt;

    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 5.0);
    const sq = Math.sin(this.hornBounce * Math.PI);
    this.truck.bodyTilt.rotation.z = this.bodyRoll;
    this.truck.bodyTilt.rotation.x = this.bodyPitch;
    this.truck.bodyTilt.position.y = this.tune.rideHeight + this.bodyHeave + sq * 0.22;
    this.truck.bodyTilt.scale.set(1 + sq * 0.035, 1 - sq * 0.04, 1 + sq * 0.035);

    this.truck.frontWheels.forEach((fw) => (fw.rotation.y = this.steerAngle));
    this.wheelRoll += forwardVel * dt * 1.9;
    this.truck.wheelRollMeshes.forEach((wm) => (wm.rotation.x = this.wheelRoll));

    // Dynamic headlight illumination intensity (brighter in chase/1st-person)
    this.truck.brakeMat.emissiveIntensity = down ? 4.2 : 0.9;
    if (!this.isSoftwareGl) {
      this.truck.headlightBeam.intensity = this.cameraView === 'firstPerson' ? 22 : 13;
    }

    this.truck.nitroFlameLeft.visible = this.isBoosting;
    this.truck.nitroFlameRight.visible = this.isBoosting;
    if (this.isBoosting) {
      const fScale = 0.8 + Math.random() * 0.6;
      this.truck.nitroFlameLeft.scale.set(1, 1, fScale);
      this.truck.nitroFlameRight.scale.set(1, 1, fScale);
    }

    // Persistent tire skid marks on drift or hard braking
    const hardBrake = down && forwardVel > 6;
    if (this.isDrifting || hardBrake) {
      this.skidAccum += dt;
      if (this.skidAccum >= 0.032) {
        this.skidAccum = 0;
        const rearDist = -1.18;
        const wheelSpread = this.vehicle === 'monster' ? 1.25 : 0.94;
        const travelAngle = Math.atan2(this.vx, this.vz);
        for (const side of [-1, 1]) {
          const sx = this.tx + nfx * rearDist + nrx * (side * wheelSpread);
          const sz = this.tz + nfz * rearDist + nrz * (side * wheelSpread);
          this.spawnSkidMark(sx, sz, travelAngle, this.vehicle === 'monster' ? 1.45 : 1.0);
        }
      }
    }

    // Surface-aware dust & spray rooster-tails from rear wheels
    if (speedAbs > 5.5 && (this.isDrifting || this.surfaceType === 'sand' || this.surfaceType === 'asphalt')) {
      const prob = this.isDrifting ? 0.85 : this.surfaceType === 'sand' ? 0.48 : 0.16;
      if (Math.random() < prob) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const spread = this.vehicle === 'monster' ? 1.25 : 0.95;
        const wx = this.tx - nfx * 1.3 + nrx * side * spread;
        const wz = this.tz - nfz * 1.3 + nrz * side * spread;
        const cIdx = this.surfaceType === 'sand' ? 4 : this.surfaceType === 'snow' ? 0 : 3;
        this.spawnParticle(
          wx,
          0.22,
          wz,
          -nfx * (1.2 + speedAbs * 0.12) + (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 1.5,
          -nfz * (1.2 + speedAbs * 0.12) + (Math.random() - 0.5) * 1.4,
          0.55 + Math.random() * 0.35,
          this.isDrifting ? 0.28 : 0.18,
          cIdx,
        );
      }
    }

    // Exhaust vapor & boost sparks
    if (Math.random() < (this.isBoosting ? 0.55 : up ? 0.18 : 0.05)) {
      this._vec3.copy(this.truck.exhaustTipLocal).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.heading);
      this.spawnParticle(
        this.tx + this._vec3.x,
        this._vec3.y,
        this.tz + this._vec3.z,
        -nfx * (this.isBoosting ? 3.5 : 1.2) + (Math.random() - 0.5) * 0.5,
        1.4 + Math.random() * 0.7,
        -nfz * (this.isBoosting ? 3.5 : 1.2) + (Math.random() - 0.5) * 0.5,
        this.isBoosting ? 0.42 : 0.78,
        this.isBoosting ? 0.14 : 0.18,
        this.isBoosting ? 2 : 3,
      );
    }

    const speedNorm = Math.min(1, speedAbs / maxSpd);
    const driftInt = this.isDrifting ? Math.min(1, absLat / 6.0) : 0;
    this.sound.updateContinuous(
      true,
      speedNorm,
      this.scrapeSmooth,
      driftInt,
      this.isBoosting,
      this.gear,
      this.surfaceType === 'asphalt',
    );
  }

  private resolveCollisions(): void {
    const truckRadius = this.vehicle === 'monster' ? 1.65 : 1.45;
    for (const col of this.layout.staticColliders) {
      const dx = this.tx - col.x;
      const dz = this.tz - col.z;
      const minD = col.r + truckRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        this.tx += nx * (minD - dist);
        this.tz += nz * (minD - dist);
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= nx * vn * 1.28;
          this.vz -= nz * vn * 1.28;
          if (Math.abs(vn) > 3.2) {
            this.triggerBump(Math.min(1, Math.abs(vn) / 14), this.tx - nx * truckRadius, this.tz - nz * truckRadius, nx, nz, false);
          }
        }
      }
    }

    for (const b of this.layout.buildingColliders) {
      const cx = THREE.MathUtils.clamp(this.tx, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(this.tz, b.minZ, b.maxZ);
      const dx = this.tx - cx;
      const dz = this.tz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < truckRadius * truckRadius && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.tx += nx * (truckRadius - d);
        this.tz += nz * (truckRadius - d);
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= nx * vn * 1.26;
          this.vz -= nz * vn * 1.26;
          if (Math.abs(vn) > 3.2) {
            this.triggerBump(Math.min(1, Math.abs(vn) / 14), cx, cz, nx, nz, true);
          }
        }
      }
    }
  }

  private triggerBump(
    strength: number,
    hitX = this.tx,
    hitZ = this.tz,
    nx = 0,
    nz = 1,
    metallic = false,
  ): void {
    this.shakeTime = 0.22;
    this.shakeAmp = Math.max(this.shakeAmp, 0.22 + strength * 0.48);
    this.shakeDirX = nx;
    this.shakeDirZ = nz;
    // Physical suspension recoil jolt
    this.bodyPitchVel += (metallic ? 1.8 : 1.1) * strength;
    this.bodyHeaveVel += 1.4 * strength;
    if (strength > 0.55) this.hitstopTimer = 0.024;
    this.sound.playBump(strength, hitX, 1.0, hitZ, metallic);

    // Metallic collision sparks + impact dust cloud!
    const sparkCount = Math.min(16, 4 + Math.ceil(strength * 10));
    for (let i = 0; i < sparkCount; i++) {
      const spread = (Math.random() - 0.5) * 6.5;
      this.spawnParticle(
        hitX,
        0.75 + Math.random() * 0.55,
        hitZ,
        nx * (3.0 + Math.random() * 4.5) + nz * spread,
        2.5 + Math.random() * 4.2,
        nz * (3.0 + Math.random() * 4.5) - nx * spread,
        0.32 + Math.random() * 0.26,
        i % 3 === 0 ? 0.14 : 0.09,
        i % 2 === 0 ? 2 : 1,
      );
    }
    for (let i = 0; i < 4; i++) {
      this.spawnParticle(
        hitX + (Math.random() - 0.5) * 0.7,
        0.4,
        hitZ + (Math.random() - 0.5) * 0.7,
        nx * 1.4 + (Math.random() - 0.5) * 2,
        1.1 + Math.random() * 1.2,
        nz * 1.4 + (Math.random() - 0.5) * 2,
        0.65,
        0.26,
        3,
      );
    }
  }

  private updatePlowing(dt: number): void {
    const speed = Math.hypot(this.vx, this.vz);
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    const bladeWidth = getBladeWidth(this.upgrades.blade, this.vehicle);
    const halfW = bladeWidth * 0.6;
    const bladeCx = this.tx + fx * 2.45;
    const bladeCz = this.tz + fz * 2.45;

    let snowClearedThisFrame = 0;
    let minGx = GRID_SIZE, maxGx = -1, minGz = GRID_SIZE, maxGz = -1;

    const steps = Math.max(5, Math.ceil(bladeWidth * 1.8));
    for (let s = 0; s <= steps; s++) {
      const lateral = -halfW + (s / steps) * (halfW * 2);
      for (const fwdOff of [-0.55, 0.15, 0.78]) {
        const px = bladeCx + rx * lateral + fx * fwdOff;
        const pz = bladeCz + rz * lateral + fz * fwdOff;
        const { gx, gz } = worldToCell(px, pz);
        if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) continue;
        const idx = gz * GRID_SIZE + gx;
        if (this.layout.roadMask[idx] !== 1) continue;

        const prev = this.snowDepth[idx];
        if (prev > 0.08) {
          const cleared = prev - Math.max(0, prev - 0.85);
          this.snowDepth[idx] = Math.max(0, prev - cleared);
          snowClearedThisFrame += cleared;
          if (prev >= 0.24 && this.snowDepth[idx] < 0.24) this.clearedRoadCells++;

          if (gx < minGx) minGx = gx;
          if (gx > maxGx) maxGx = gx;
          if (gz < minGz) minGz = gz;
          if (gz > maxGz) maxGz = gz;
        }
      }
    }

    if (maxGx >= minGx) this.updateSnowRegion(minGx - 2, maxGx + 2, minGz - 2, maxGz + 2);

    const targetScrape = snowClearedThisFrame > 0.02 && speed > 1.2 ? Math.min(1, snowClearedThisFrame / 2.2) : 0;
    this.scrapeSmooth = THREE.MathUtils.damp(this.scrapeSmooth, targetScrape, 12, dt);

    if (snowClearedThisFrame > 0.05) {
      // Subtle physical plow drag while pushing heavy snow banks
      const dragFactor = Math.exp(-Math.min(0.45, snowClearedThisFrame * 0.06) * dt);
      this.vx *= dragFactor;
      this.vz *= dragFactor;

      const dayMult = 1 + (this.day - 1) * 0.25;
      const payoutMult = getPayoutMultiplier(this.upgrades.magnet);
      const basePts = snowClearedThisFrame * 3.8 * dayMult * payoutMult;
      const coinGain = snowClearedThisFrame * 0.7 * dayMult * payoutMult;

      if (this.isDrifting) {
        this.comboSnowAccum += snowClearedThisFrame * getDriftBonusFactor(this.upgrades.drift);
        this.comboPendingPoints += basePts * 1.5;
        this.comboTimer = 1.75;
        const targetStep = Math.floor(this.comboSnowAccum / 3.8);
        if (targetStep > this.comboCount) {
          this.comboCount = targetStep;
          this.comboMult = Math.min(8, 1 + Math.floor(this.comboCount / 2) + (this.comboCount >= 1 ? 1 : 0));
          if (this.comboMult > this.bestCombo) this.bestCombo = this.comboMult;
          if (this.comboCount >= this.nextComboChimeStep) {
            this.sound.playComboTick(this.nextComboChimeStep);
            this.nextComboChimeStep = this.comboCount + 1;
            this.spawnCallout(this.tx, 3.0, this.tz, `DRIFT x${this.comboMult}!`, '#ffad42', 1.15);
          }
        }
      } else {
        this.score += Math.round(basePts);
        this.coins += coinGain;
        if (this.score > this.bestScore) this.bestScore = this.score;
      }

      const sprayCount = Math.min(this.isDrifting ? 6 : 3, Math.ceil(snowClearedThisFrame * 1.8));
      for (let i = 0; i < sprayCount; i++) {
        const side = (Math.random() < 0.7 ? 1 : -1) * (0.6 + Math.random() * 0.4);
        this.spawnParticle(
          bladeCx + rx * (Math.random() - 0.5) * bladeWidth * 0.9,
          0.32 + Math.random() * 0.28,
          bladeCz + rz * (Math.random() - 0.5) * bladeWidth * 0.9,
          rx * side * (3.2 + speed * 0.35) + fx * 1.6,
          2.6 + Math.random() * (this.isDrifting ? 3.5 : 2.1),
          rz * side * (3.2 + speed * 0.35) + fz * 1.6,
          0.52 + Math.random() * 0.25,
          this.isDrifting ? 0.22 : 0.16,
          0,
        );
      }

      // Occasional tiny orange sparks where steel plow blade kisses wet asphalt!
      if (speed > 9 && Math.random() < 0.28) {
        this.spawnParticle(
          bladeCx + rx * (Math.random() - 0.5) * bladeWidth * 0.85,
          0.14,
          bladeCz + rz * (Math.random() - 0.5) * bladeWidth * 0.85,
          -fx * (2.5 + Math.random() * 3) + (Math.random() - 0.5) * 2.5,
          1.2 + Math.random() * 2.1,
          -fz * (2.5 + Math.random() * 3) + (Math.random() - 0.5) * 2.5,
          0.26,
          0.08,
          2,
        );
      }
    }

    const pct = this.getClearedPct();
    if (!this.dayCompletedShown && pct >= TARGET_CLEAR_PCT) {
      this.dayCompletedShown = true;
      const reward = Math.round((150 + this.day * 55 + this.friendsCheered * 20) * getPayoutMultiplier(this.upgrades.magnet));
      this.lastDayReward = reward;
      this.coins += reward;
      this.score += reward * 3;
      if (this.score > this.bestScore) this.bestScore = this.score;
      this.persistSave();
      this.sound.playDayComplete();
      this.mode = 'dayComplete';
      this.clearInputs();
      this.emitHud();
    }
  }

  private updateCombo(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0 && this.comboPendingPoints > 0) {
        const banked = Math.round(this.comboPendingPoints * Math.max(1, this.comboMult));
        this.score += banked;
        this.coins += Math.round(banked * 0.2);
        if (this.score > this.bestScore) this.bestScore = this.score;
        if (this.comboMult >= 2) {
          this.sound.playComboBank(this.comboMult);
          this.spawnCallout(this.tx, 3.3, this.tz, `+${banked}  x${this.comboMult}!`, '#ffe066', 1.25);
        }
        this.comboPendingPoints = 0;
        this.comboCount = 0;
        this.comboMult = 1;
        this.comboSnowAccum = 0;
        this.nextComboChimeStep = 0;
      }
    }
  }

  private getActiveTaskTarget(): { x: number; z: number } | null {
    if (!this.activeTask || this.activeTask.status !== 'active') return null;
    const def = this.activeTask.def;
    if (def.checkpoints && def.checkpoints.length > 0) {
      const cp = def.checkpoints[Math.min(this.activeTask.checkpointIndex, def.checkpoints.length - 1)];
      return { x: cp.x, z: cp.z };
    }
    if (def.plowZone) return { x: def.plowZone.x, z: def.plowZone.z };
    if (def.driftTarget) return { x: def.driftTarget.x, z: def.driftTarget.z };
    return null;
  }

  private rebuildActiveTaskGate(): void {
    if (this.activeGateGroup) {
      this.scene.remove(this.activeGateGroup);
      this.activeGateGroup = null;
    }
    if (!this.activeTask || this.activeTask.status !== 'active') return;
    const target = this.getActiveTaskTarget();
    if (!target) return;
    const def = this.activeTask.def;
    const meta = TASK_CATEGORY_META[def.category];

    if (def.checkpoints && def.checkpoints.length > 0) {
      const gate = buildTaskGate(meta.colorHex);
      gate.position.set(target.x, 0, target.z);
      // Orient gate perpendicular to incoming path for crisp drive-through feel
      const prev =
        this.activeTask.checkpointIndex > 0
          ? def.checkpoints[this.activeTask.checkpointIndex - 1]
          : { x: def.startX, z: def.startZ };
      gate.rotation.y = Math.atan2(target.x - prev.x, target.z - prev.z);
      this.activeGateGroup = gate;
      this.scene.add(gate);
    } else if (def.plowZone || def.driftTarget) {
      const rad = def.plowZone ? def.plowZone.radius : def.driftTarget!.radius;
      const g = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: meta.colorHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(rad - 0.85, rad, 48), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.16;
      g.add(ring);
      g.position.set(target.x, 0, target.z);
      this.activeGateGroup = g;
      this.scene.add(g);
    }
  }

  private computeZoneClearPct(zx: number, zz: number, radius: number): number {
    const { gx, gz } = worldToCell(zx, zz);
    const radCells = Math.ceil(radius / CELL_SIZE);
    let total = 0;
    let cleared = 0;
    for (let dz = -radCells; dz <= radCells; dz++) {
      for (let dx = -radCells; dx <= radCells; dx++) {
        if (dx * dx + dz * dz > radCells * radCells) continue;
        const cx = gx + dx;
        const cz = gz + dz;
        if (cx < 0 || cx >= GRID_SIZE || cz < 0 || cz >= GRID_SIZE) continue;
        const idx = cz * GRID_SIZE + cx;
        if (this.layout.roadMask[idx] === 1) {
          total++;
          if (this.snowDepth[idx] < 0.24) cleared++;
        }
      }
    }
    return total > 0 ? Math.min(100, Math.round((cleared / total) * 100)) : 100;
  }

  private updateTasks(dt: number): void {
    if (this.taskStartCooldown > 0) this.taskStartCooldown -= dt;

    // Animate start beacons
    const hasActive = this.activeTask?.status === 'active';
    for (const tb of this.taskBeacons) {
      const done = this.completedTaskIds.has(tb.def.id);
      const showBeacon = !hasActive;
      tb.rig.root.visible = showBeacon;
      if (!showBeacon) continue;
      tb.rig.diamond.rotation.y += dt * 1.9;
      tb.rig.diamond.position.y = 3.6 + Math.sin(this.globalTime * 2.6 + tb.def.startX * 0.1) * 0.45;
      const pulse = 1 + Math.sin(this.globalTime * 3.1 + tb.def.startZ * 0.1) * 0.08;
      tb.rig.ring.scale.setScalar(pulse);
      tb.rig.pillar.visible = !done;
      (tb.rig.ring.material as THREE.MeshBasicMaterial).opacity = done ? 0.35 : 0.72;

      // Auto-start task on driving inside start beacon ring
      if (this.taskStartCooldown <= 0 && !this.activeTask) {
        if (Math.hypot(this.tx - tb.def.startX, this.tz - tb.def.startZ) < 4.5) {
          this.startTask(tb.def.id, false);
          return;
        }
      }
    }

    if (!this.activeTask) {
      if (this.waypointArrow) this.waypointArrow.root.visible = false;
      return;
    }

    const t = this.activeTask;
    if (t.status !== 'active') {
      if (this.waypointArrow) this.waypointArrow.root.visible = false;
      t.bannerTimer -= dt;
      if (t.status === 'complete' && t.bannerTimer <= 0) {
        this.activeTask = null;
        this.taskStartCooldown = 2.0;
        this.emitHud();
      }
      return;
    }

    t.elapsedSec += dt;
    if (t.timeLeftSec !== null) {
      t.timeLeftSec -= dt;
      if (t.timeLeftSec <= 0) {
        t.timeLeftSec = 0;
        t.status = 'failed';
        t.failReason = 'Out of time';
        t.bannerTimer = 8;
        if (this.activeGateGroup) {
          this.scene.remove(this.activeGateGroup);
          this.activeGateGroup = null;
        }
        this.sound.playBump(0.55, this.tx, 1, this.tz, false);
        this.spawnCallout(this.tx, 3.6, this.tz, 'TIME UP!', '#ff6b6b', 1.3);
        this.emitHud();
        return;
      }
    }

    const def = t.def;
    let completedNow = false;

    if (def.checkpoints && def.checkpoints.length > 0) {
      const cp = def.checkpoints[t.checkpointIndex];
      const d = Math.hypot(this.tx - cp.x, this.tz - cp.z);
      if (d < 6.8) {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          this.spawnParticle(cp.x, 1.4, cp.z, Math.cos(a) * 5, 3.8 + Math.random() * 2, Math.sin(a) * 5, 0.7, 0.2, k % 2 === 0 ? 1 : 2);
        }
        t.checkpointIndex++;
        if (t.checkpointIndex >= def.checkpoints.length) {
          completedNow = true;
        } else {
          this.sound.playComboTick(Math.min(5, t.checkpointIndex));
          this.spawnCallout(this.tx, 3.3, this.tz, `${t.checkpointIndex}/${def.checkpoints.length}`, TASK_CATEGORY_META[def.category].css, 1.15);
          this.rebuildActiveTaskGate();
        }
      }
    } else if (def.plowZone) {
      t.plowCheckAccum += dt;
      if (t.plowCheckAccum >= 0.18) {
        t.plowCheckAccum = 0;
        t.plowPct = this.computeZoneClearPct(def.plowZone.x, def.plowZone.z, def.plowZone.radius);
        if (t.plowPct >= def.plowZone.targetPct) {
          completedNow = true;
        }
      }
    } else if (def.driftTarget) {
      const inZone = Math.hypot(this.tx - def.driftTarget.x, this.tz - def.driftTarget.z) <= def.driftTarget.radius;
      const spd = Math.hypot(this.vx, this.vz);
      if (inZone && this.isDrifting && spd > 4.5) {
        t.driftPoints += spd * dt * 11.5;
        if (t.driftPoints >= def.driftTarget.targetPoints) {
          completedNow = true;
        }
      }
    }

    if (completedNow) {
      t.status = 'complete';
      t.bannerTimer = 4.2;
      this.completedTaskIds.add(def.id);
      const prevBest = this.bestTaskTimes[def.id];
      const isNewBest = prevBest === undefined || t.elapsedSec < prevBest;
      if (isNewBest) this.bestTaskTimes[def.id] = Number(t.elapsedSec.toFixed(1));
      const bonusMult = getPayoutMultiplier(this.upgrades.magnet);
      const coinPayout = Math.round(def.rewardCoins * bonusMult);
      this.coins += coinPayout;
      this.score += def.rewardScore;
      if (this.score > this.bestScore) this.bestScore = this.score;
      if (this.activeGateGroup) {
        this.scene.remove(this.activeGateGroup);
        this.activeGateGroup = null;
      }
      this.sound.playDayComplete();
      this.spawnCallout(this.tx, 3.8, this.tz, `${def.title} +${coinPayout}!`, '#4ade80', 1.35);
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        this.spawnParticle(this.tx, 1.8, this.tz, Math.cos(a) * 5.2, 4.8, Math.sin(a) * 5.2, 1.15, 0.24, k % 2 === 0 ? 1 : 2);
      }
      this.persistSave();
      this.emitHud();
      return;
    }

    // Update pulsing gate ring & floating 3D roof waypoint arrow
    const target = this.getActiveTaskTarget();
    if (this.activeGateGroup) {
      const pulse = 1 + Math.sin(this.globalTime * 5.0) * 0.04;
      this.activeGateGroup.scale.set(pulse, 1, pulse);
    }
    if (this.waypointArrow && target) {
      this.waypointArrow.root.visible = true;
      const meta = TASK_CATEGORY_META[def.category];
      this.waypointArrow.mat.color.setHex(meta.colorHex);
      this.waypointArrow.mat.emissive.setHex(meta.colorHex);
      const yOffset =
        this.cameraView === 'firstPerson'
          ? 2.85 + this.tune.rideHeight
          : 4.1 + this.tune.rideHeight + Math.sin(this.globalTime * 4.5) * 0.16;
      const fwdShift = this.cameraView === 'firstPerson' ? 2.8 : 0;
      this.waypointArrow.root.position.set(
        this.tx + Math.sin(this.heading) * fwdShift,
        yOffset,
        this.tz + Math.cos(this.heading) * fwdShift,
      );
      this.waypointArrow.root.rotation.y = Math.atan2(target.x - this.tx, target.z - this.tz);
    }
  }

  private updateCones(dt: number): void {
    const truckR = 1.65;
    for (const c of this.cones) {
      const dx = c.x - this.tx;
      const dz = c.z - this.tz;
      const dSq = dx * dx + dz * dz;
      if (dSq < truckR * truckR && c.y < 1.2) {
        const d = Math.max(0.05, Math.sqrt(dSq));
        const speed = Math.hypot(this.vx, this.vz);
        c.vx = (dx / d) * (4.5 + speed * 0.55) + this.vx * 0.35;
        c.vz = (dz / d) * (4.5 + speed * 0.55) + this.vz * 0.35;
        c.vy = 4.0 + Math.random() * 2.0;
        c.vRotX = (Math.random() - 0.5) * 10;
        c.vRotZ = (Math.random() - 0.5) * 10;
        this.sound.playBump(0.32, c.x, 0.5, c.z, false);
      }
      if (c.y > 0 || c.vy > 0 || Math.abs(c.vx) > 0.05 || Math.abs(c.vz) > 0.05) {
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.y += c.vy * dt;
        c.vy -= 14.5 * dt;
        c.rotX += c.vRotX * dt;
        c.rotZ += c.vRotZ * dt;
        if (c.y <= 0) {
          c.y = 0;
          c.vy = Math.abs(c.vy) > 1.2 ? -c.vy * 0.35 : 0;
          c.vx *= Math.exp(-5 * dt);
          c.vz *= Math.exp(-5 * dt);
          c.vRotX *= Math.exp(-4.5 * dt);
          c.vRotZ *= Math.exp(-4.5 * dt);
          c.rotX = THREE.MathUtils.damp(c.rotX, 0, 5, dt);
          c.rotZ = THREE.MathUtils.damp(c.rotZ, 0, 5, dt);
        }
        c.mesh.position.set(c.x, c.y, c.z);
        c.mesh.rotation.set(c.rotX, 0, c.rotZ);
      }
    }
  }

  private updateSnowmen(dt: number): void {
    const minD = 2.05;
    for (const sm of this.snowmen) {
      const dx = this.tx - sm.x;
      const dz = this.tz - sm.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.tx += nx * (minD - d);
        this.tz += nz * (minD - d);
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= nx * vn * 1.15;
          this.vz -= nz * vn * 1.15;
          sm.wobbleVel = Math.min(14, Math.abs(vn) * 1.5);
          this.triggerBump(0.42, sm.x, sm.z, nx, nz, false);
        }
      }
      sm.wobbleVel += -sm.wobble * 48 * dt;
      sm.wobbleVel *= Math.exp(-5.2 * dt);
      sm.wobble += sm.wobbleVel * dt;
      sm.mesh.children[1].rotation.z = sm.wobble;
    }
  }

  private updateFriends(dt: number): void {
    const cheerThreshold = Math.max(0.28, 0.5 - this.upgrades.magnet * 0.05);
    const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

    for (const f of this.friends) {
      // Natural scarf breeze flutter
      f.scarfTail.rotation.x = 0.08 + Math.sin(this.globalTime * 4.2 + f.def.id) * 0.14;
      f.scarfTail.rotation.z = -0.18 + Math.cos(this.globalTime * 3.1 + f.def.id * 0.7) * 0.1;

      const distToTruck = Math.hypot(this.tx - f.root.position.x, this.tz - f.root.position.z);
      const playerNear = this.mode === 'playing' && distToTruck < 15.0;

      if (f.cheered) {
        f.jumpPhase += dt * 9.5;
        f.cheerTime += dt;

        // Turn smoothly toward the player when celebrating
        const lookYaw = Math.atan2(this.tx - f.root.position.x, this.tz - f.root.position.z);
        const yawDiff = wrapAngle(lookYaw - f.root.rotation.y);
        f.root.rotation.y += yawDiff * Math.min(1, dt * 6);
        f.headGroup.rotation.y = THREE.MathUtils.damp(f.headGroup.rotation.y, 0, 6, dt);

        const bounce = Math.abs(Math.sin(f.jumpPhase)) * (f.cheerTime < 3.0 ? 0.44 : 0.16);
        f.body.position.y = bounce;
        // Raised enthusiastic cheering arms & slight knee-hop motion
        f.armLeft.rotation.z = THREE.MathUtils.damp(f.armLeft.rotation.z, 2.55 + Math.sin(f.jumpPhase * 1.4) * 0.25, 10, dt);
        f.armRight.rotation.z = THREE.MathUtils.damp(f.armRight.rotation.z, -2.55 - Math.sin(f.jumpPhase * 1.4) * 0.25, 10, dt);
        f.armLeft.rotation.x = THREE.MathUtils.damp(f.armLeft.rotation.x, -0.15, 8, dt);
        f.armRight.rotation.x = THREE.MathUtils.damp(f.armRight.rotation.x, -0.15, 8, dt);
        f.legLeft.rotation.x = THREE.MathUtils.damp(f.legLeft.rotation.x, Math.sin(f.jumpPhase) * 0.22, 10, dt);
        f.legRight.rotation.x = THREE.MathUtils.damp(f.legRight.rotation.x, -Math.sin(f.jumpPhase) * 0.22, 10, dt);
      } else {
        f.jumpPhase += dt * 2.4;
        // Subtle idle patrol walk along a short safe sidewalk line near home (pause & turn to greet when player nears)
        const dirX = Math.cos(f.baseYaw);
        const dirZ = -Math.sin(f.baseYaw);

        if (playerNear) {
          // React to player: stop strolling, turn smoothly to face the vehicle, and give a friendly wave!
          const lookYaw = Math.atan2(this.tx - f.root.position.x, this.tz - f.root.position.z);
          const diff = wrapAngle(lookYaw - f.root.rotation.y);
          f.root.rotation.y += diff * Math.min(1, dt * 4.5);
          f.headGroup.rotation.y = THREE.MathUtils.clamp(diff * 0.4, -0.55, 0.55);

          f.body.position.y = Math.sin(f.jumpPhase * 1.6) * 0.02;
          f.legLeft.rotation.x = THREE.MathUtils.damp(f.legLeft.rotation.x, 0, 8, dt);
          f.legRight.rotation.x = THREE.MathUtils.damp(f.legRight.rotation.x, 0, 8, dt);
          f.armLeft.rotation.z = THREE.MathUtils.damp(f.armLeft.rotation.z, 0.14, 7, dt);
          f.armLeft.rotation.x = THREE.MathUtils.damp(f.armLeft.rotation.x, 0, 7, dt);
          f.armRight.rotation.z = THREE.MathUtils.damp(f.armRight.rotation.z, -2.3 + Math.sin(this.globalTime * 7.2 + f.def.id) * 0.28, 9, dt);
          f.armRight.rotation.x = THREE.MathUtils.damp(f.armRight.rotation.x, -0.22, 8, dt);
        } else {
          // Calm strolling cycle along short sidewalk path
          f.patrolPhase += dt * 0.72;
          const s = Math.sin(f.patrolPhase);
          const ds = Math.cos(f.patrolPhase);
          const targetX = f.homeX + dirX * s * f.patrolRadius;
          const targetZ = f.homeZ + dirZ * s * f.patrolRadius;
          f.root.position.x = THREE.MathUtils.damp(f.root.position.x, targetX, 5, dt);
          f.root.position.z = THREE.MathUtils.damp(f.root.position.z, targetZ, 5, dt);

          const walkSpeedNorm = Math.min(1, Math.abs(ds) * 1.2);
          const walkYaw = f.baseYaw + (ds >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          const yawDiff = wrapAngle(walkYaw - f.root.rotation.y);
          f.root.rotation.y += yawDiff * Math.min(1, dt * 3.0);
          f.headGroup.rotation.y = Math.sin(this.globalTime * 0.9 + f.def.id) * 0.28;

          const stridePhase = this.globalTime * 4.6 + f.def.id * 1.3;
          const legSwing = Math.sin(stridePhase) * 0.36 * walkSpeedNorm;
          f.legLeft.rotation.x = THREE.MathUtils.damp(f.legLeft.rotation.x, legSwing, 8, dt);
          f.legRight.rotation.x = THREE.MathUtils.damp(f.legRight.rotation.x, -legSwing, 8, dt);
          f.armLeft.rotation.x = THREE.MathUtils.damp(f.armLeft.rotation.x, -legSwing * 0.8, 8, dt);
          f.armRight.rotation.x = THREE.MathUtils.damp(f.armRight.rotation.x, legSwing * 0.8, 8, dt);
          f.armLeft.rotation.z = THREE.MathUtils.damp(f.armLeft.rotation.z, 0.14, 7, dt);
          f.armRight.rotation.z = THREE.MathUtils.damp(f.armRight.rotation.z, -0.14, 7, dt);
          f.body.position.y = Math.abs(Math.cos(stridePhase)) * 0.035 * walkSpeedNorm;
        }

        f.marker.position.y = 2.65 + Math.sin(f.jumpPhase * 1.3) * 0.2;
        f.marker.rotation.y += dt * 2.2;

        if (this.mode === 'playing') {
          const { gx, gz } = worldToCell(f.def.patchX, f.def.patchZ);
          const rad = Math.ceil(f.def.patchRadius / CELL_SIZE);
          let total = 0, cleared = 0;
          for (let dz = -rad; dz <= rad; dz++) {
            for (let dx = -rad; dx <= rad; dx++) {
              const cx = gx + dx, cz = gz + dz;
              if (cx < 0 || cx >= GRID_SIZE || cz < 0 || cz >= GRID_SIZE) continue;
              const idx = cz * GRID_SIZE + cx;
              if (this.layout.roadMask[idx] === 1) {
                total++;
                if (this.snowDepth[idx] < 0.24) cleared++;
              }
            }
          }
          f.progress = total > 0 ? cleared / total : 0;
          if (total > 0 && f.progress >= cheerThreshold) {
            f.cheered = true;
            f.marker.visible = false;
            this.friendsCheered++;
            const bonus = Math.round((40 + (this.day - 1) * 12) * getPayoutMultiplier(this.upgrades.magnet));
            this.coins += bonus;
            this.score += bonus * 4;
            if (this.score > this.bestScore) this.bestScore = this.score;
            this.sound.playFriendCheer(f.root.position.x, 1.5, f.root.position.z);
            this.spawnCallout(f.root.position.x, 3.1, f.root.position.z, `${f.def.name} +${bonus}!`, '#ff8c2b', 1.25);
            for (let k = 0; k < 18; k++) {
              const a = (k / 18) * Math.PI * 2;
              this.spawnParticle(f.root.position.x, 1.6, f.root.position.z, Math.cos(a) * 3.2, 4.2, Math.sin(a) * 3.2, 1.1, 0.2, k % 3 === 0 ? 2 : 1);
            }
          }
        }
      }
    }
  }

  private spawnSkidMark(x: number, z: number, angle: number, scaleX = 1): void {
    const s = this.skidMarks[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % MAX_SKID_MARKS;
    s.active = true;
    s.age = 0;
    s.life = 14;
    s.x = x;
    s.z = z;
    s.angle = angle;
    s.scaleX = scaleX;
  }

  private updateSkidMarks(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      const s = this.skidMarks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.skidMesh.setMatrixAt(i, this._dummy.matrix);
        dirty = true;
        continue;
      }
      const fade = s.age > s.life - 3 ? Math.max(0.01, (s.life - s.age) / 3) : 1;
      this._dummy.position.set(s.x, 0.036, s.z);
      this._dummy.rotation.set(0, s.angle, 0);
      this._dummy.scale.set(s.scaleX * fade, 1, 1);
      this._dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this._dummy.matrix);
      dirty = true;
    }
    if (dirty) this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, colorIdx: number): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life; p.size = size; p.colorIdx = colorIdx;
  }

  private updateParticles(dt: number): void {
    let any = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        any = true;
        continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.colorIdx === 3 || p.colorIdx === 4) {
        // Buoyant smoke & sand dust clouds drift & expand softly
        p.vx *= Math.exp(-1.4 * dt);
        p.vz *= Math.exp(-1.4 * dt);
        p.vy *= Math.exp(-0.8 * dt);
      } else {
        // Gravity + bounce on sparks & snow spray
        p.vy -= (p.colorIdx === 2 || p.colorIdx === 1 ? 14.5 : 11.5) * dt;
        if (p.y < 0.08) {
          p.y = 0.08;
          p.vy = p.colorIdx === 2 ? Math.abs(p.vy) * 0.42 : 0;
          p.vx *= Math.exp(-5 * dt);
          p.vz *= Math.exp(-5 * dt);
        }
      }
      const t = p.age / p.life;
      const s = p.colorIdx === 3 || p.colorIdx === 4
        ? p.size * (0.9 + t * 1.9) * (1 - Math.max(0, t - 0.65) * 2.2)
        : p.size * (1 - t * 0.85);
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.age * 4, p.age * 3, 0);
      this._dummy.scale.setScalar(Math.max(0.001, s));
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._partColors[p.colorIdx]);
      any = true;
    }
    if (any) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateRain(dt: number): void {
    const cx = this.cameraView !== 'iso' && this.mode === 'playing' ? this.tx : this.camTarget.x;
    const cz = this.cameraView !== 'iso' && this.mode === 'playing' ? this.tz : this.camTarget.z;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx = i * 3;
      this.rainOffsets[idx] += 2.2 * dt;
      this.rainOffsets[idx + 1] -= (26 + (i % 5) * 2.8) * dt;
      this.rainOffsets[idx + 2] += 1.2 * dt;
      if (this.rainOffsets[idx + 1] < 0) {
        this.rainOffsets[idx] = (Math.random() - 0.5) * 66;
        this.rainOffsets[idx + 1] = 22 + Math.random() * 10;
        this.rainOffsets[idx + 2] = (Math.random() - 0.5) * 66;
      }
      this._dummy.position.set(
        cx + this.rainOffsets[idx],
        this.rainOffsets[idx + 1],
        cz + this.rainOffsets[idx + 2],
      );
      this._dummy.rotation.set(0.05, 0, -0.09);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  private updateAmbientSnow(dt: number): void {
    const pos = this.ambientSnow.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < SNOW_AMBIENT_COUNT; i++) {
      const idx = i * 3;
      arr[idx] += 1.1 * dt;
      arr[idx + 1] -= (2.2 + (i % 5) * 0.3) * dt;
      arr[idx + 2] += 0.65 * dt;
      if (arr[idx + 1] < 0) {
        arr[idx] = (Math.random() - 0.5) * 185;
        arr[idx + 1] = 26 + Math.random() * 8;
        arr[idx + 2] = (Math.random() - 0.5) * 185;
      }
    }
    pos.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);

    // Universal damped screen shake offset (feels visceral in Iso, Chase & First-Person!)
    let shakeX = 0, shakeY = 0, shakeZ = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const osc = Math.sin(this.globalTime * 68);
      shakeX = (Math.random() - 0.5 + this.shakeDirX * 0.65) * this.shakeAmp * (0.65 + 0.35 * osc);
      shakeY = (Math.random() - 0.5) * this.shakeAmp * 0.85;
      shakeZ = (Math.random() - 0.5 + this.shakeDirZ * 0.65) * this.shakeAmp * (0.65 + 0.35 * osc);
      this.shakeAmp *= Math.exp(-9.5 * dt);
    }

    if (this.mode === 'title') {
      this.titleAngle += dt * 0.085;
      this.targetFrustum = 132;
      this.frustumHeight = THREE.MathUtils.damp(this.frustumHeight, this.targetFrustum, 4, dt);
      const r = 148;
      this.isoCamera.position.set(Math.cos(this.titleAngle) * r, 98, Math.sin(this.titleAngle) * r);
      this.isoCamera.lookAt(0, 0, 0);
      this.sunLight.position.copy(GOLDEN_SUN_DIR).multiplyScalar(120);
      this.sunLight.target.position.set(0, 0, 0);
    } else if (this.mode === 'shop') {
      // Dramatic low 3/4 Tuning Garage showcase angle so lift, shocks, deep-dish rims & camber shine!
      this.garageOrbitAngle += dt * 0.14;
      const orbitAngle = this.heading + 0.72 + Math.sin(this.garageOrbitAngle) * 0.22;
      const dist = 7.4;
      const desiredX = this.tx + Math.sin(orbitAngle) * dist;
      const desiredZ = this.tz + Math.cos(orbitAngle) * dist;
      const desiredY = 2.15 + this.tune.rideHeight * 0.9;

      this.chasePos.x = THREE.MathUtils.damp(this.chasePos.x, desiredX, 6.5, dt);
      this.chasePos.y = THREE.MathUtils.damp(this.chasePos.y, desiredY, 6.5, dt);
      this.chasePos.z = THREE.MathUtils.damp(this.chasePos.z, desiredZ, 6.5, dt);

      // Offset look slightly downward so the SUV sits framed above the bottom customization dock
      this.camLookTarget.x = THREE.MathUtils.damp(this.camLookTarget.x, this.tx, 8, dt);
      this.camLookTarget.y = THREE.MathUtils.damp(this.camLookTarget.y, 0.72 + this.tune.rideHeight * 0.45, 8, dt);
      this.camLookTarget.z = THREE.MathUtils.damp(this.camLookTarget.z, this.tz, 8, dt);

      if (Math.abs(this.chaseCamera.fov - 42) > 0.05) {
        this.chaseCamera.fov = THREE.MathUtils.damp(this.chaseCamera.fov, 42, 6, dt);
        this.chaseCamera.updateProjectionMatrix();
      }
      this.chaseCamera.position.copy(this.chasePos);
      this.chaseCamera.up.set(0, 1, 0);
      this.chaseCamera.lookAt(this.camLookTarget);

      // Give headlight showroom sparkle in tuning view
      if (!this.isSoftwareGl) {
        this.truck.headlightBeam.intensity = 18;
      }

      this.sunLight.position.set(
        this.tx + GOLDEN_SUN_DIR.x * 105,
        GOLDEN_SUN_DIR.y * 105 + 16,
        this.tz + GOLDEN_SUN_DIR.z * 105,
      );
      this.sunLight.target.position.set(this.tx, 0, this.tz);
    } else if (this.cameraView === 'firstPerson' && this.mode === 'playing') {
      const hDiff = Math.atan2(Math.sin(this.heading - this.camHeading), Math.cos(this.heading - this.camHeading));
      this.camHeading += hDiff * (1 - Math.exp(-8.5 * dt));

      const fx = Math.sin(this.heading);
      const fz = Math.cos(this.heading);
      const lfx = Math.sin(this.camHeading + this.steerAngle * 0.28);
      const lfz = Math.cos(this.camHeading + this.steerAngle * 0.28);

      let eyeY = 2.65;
      let eyeFwd = 0.95;
      let lookDrop = 0.35;
      if (this.vehicle === 'rally') { eyeY = 1.78; eyeFwd = 0.72; lookDrop = 0.16; }
      else if (this.vehicle === 'buggy') { eyeY = 2.08; eyeFwd = 0.55; lookDrop = 0.22; }
      else if (this.vehicle === 'monster') { eyeY = 3.12; eyeFwd = 1.15; lookDrop = 0.55; }
      else if (this.vehicle === 'thar') { eyeY = 2.48 + this.tune.rideHeight; eyeFwd = 0.58; lookDrop = 0.3; }
      else if (this.vehicle === 'scorpio') { eyeY = 2.55 + this.tune.rideHeight; eyeFwd = 0.68; lookDrop = 0.32; }
      else if (this.vehicle === 'fortuner') { eyeY = 2.46 + this.tune.rideHeight; eyeFwd = 0.72; lookDrop = 0.3; }
      else { eyeY = 2.65 + this.tune.rideHeight; }

      const speed = Math.hypot(this.vx, this.vz);
      const bob = Math.sin(this.timeElapsed * 11) * Math.min(0.035, speed * 0.0022);
      const sq = Math.sin(this.hornBounce * Math.PI) * 0.18;

      const targetX = this.tx + fx * eyeFwd;
      const targetZ = this.tz + fz * eyeFwd;
      const targetY = eyeY + this.bodyHeave * 0.8 + bob + sq;

      this.chasePos.x = THREE.MathUtils.damp(this.chasePos.x, targetX, 14, dt);
      this.chasePos.y = THREE.MathUtils.damp(this.chasePos.y, targetY, 12, dt);
      this.chasePos.z = THREE.MathUtils.damp(this.chasePos.z, targetZ, 14, dt);

      const lookX = this.chasePos.x + lfx * 18;
      const lookZ = this.chasePos.z + lfz * 18;
      const lookY = targetY - lookDrop - this.bodyPitch * 4.5;
      this.camLookTarget.x = THREE.MathUtils.damp(this.camLookTarget.x, lookX, 11, dt);
      this.camLookTarget.y = THREE.MathUtils.damp(this.camLookTarget.y, lookY, 11, dt);
      this.camLookTarget.z = THREE.MathUtils.damp(this.camLookTarget.z, lookZ, 11, dt);

      const targetRoll = -this.steerAngle * Math.min(1, speed / 18) * 0.055 + this.bodyRoll * 0.28;
      this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 7.5, dt);

      const targetFov = 58 + Math.min(10, speed * 0.26) + (this.isBoosting ? 6 : 0);
      if (Math.abs(this.chaseCamera.fov - targetFov) > 0.05) {
        this.chaseCamera.fov = THREE.MathUtils.damp(this.chaseCamera.fov, targetFov, 5, dt);
        this.chaseCamera.updateProjectionMatrix();
      }

      this.chaseCamera.position.set(this.chasePos.x + shakeX * 0.22, this.chasePos.y + shakeY * 0.18, this.chasePos.z + shakeZ * 0.22);
      this.chaseCamera.up.set(Math.sin(this.camRoll) * 0.4, Math.cos(this.camRoll), 0).normalize();
      this.chaseCamera.lookAt(this.camLookTarget);
      this.sunLight.position.set(
        this.tx + GOLDEN_SUN_DIR.x * 110,
        GOLDEN_SUN_DIR.y * 110 + 18,
        this.tz + GOLDEN_SUN_DIR.z * 110,
      );
      this.sunLight.target.position.set(this.tx, 0, this.tz);
    } else if (this.cameraView === 'chase' && this.mode === 'playing') {
      // Second-order spring-arm chase camera with authentic acceleration lag & corner swing!
      const hDiff = Math.atan2(Math.sin(this.heading - this.camHeading), Math.cos(this.heading - this.camHeading));
      this.camHeading += hDiff * (1 - Math.exp(-4.6 * dt));

      const sfx = Math.sin(this.camHeading);
      const sfz = Math.cos(this.camHeading);
      const speed = Math.hypot(this.vx, this.vz);
      const dist = 14.2 + Math.min(3.4, speed * 0.11) + (this.isBoosting ? 2.1 : 0);
      const desiredX = this.tx - sfx * dist;
      const desiredZ = this.tz - sfz * dist;
      const desiredY = 6.9 + Math.min(2.1, speed * 0.065);

      const springK = 42;
      const springC = 11.2;
      this.chaseVel.x += (springK * (desiredX - this.chasePos.x) - springC * this.chaseVel.x) * dt;
      this.chaseVel.y += (springK * 0.85 * (desiredY - this.chasePos.y) - springC * this.chaseVel.y) * dt;
      this.chaseVel.z += (springK * (desiredZ - this.chasePos.z) - springC * this.chaseVel.z) * dt;
      this.chasePos.x += this.chaseVel.x * dt;
      this.chasePos.y += this.chaseVel.y * dt;
      this.chasePos.z += this.chaseVel.z * dt;

      const lookX = this.tx + sfx * 7.8;
      const lookZ = this.tz + sfz * 7.8;
      this.camLookTarget.x = THREE.MathUtils.damp(this.camLookTarget.x, lookX, 8.5, dt);
      this.camLookTarget.y = THREE.MathUtils.damp(this.camLookTarget.y, 1.45, 7.5, dt);
      this.camLookTarget.z = THREE.MathUtils.damp(this.camLookTarget.z, lookZ, 8.5, dt);

      const targetFov = 46 + Math.min(10, speed * 0.24) + (this.isBoosting ? 5.5 : 0);
      if (Math.abs(this.chaseCamera.fov - targetFov) > 0.05) {
        this.chaseCamera.fov = THREE.MathUtils.damp(this.chaseCamera.fov, targetFov, 5, dt);
        this.chaseCamera.updateProjectionMatrix();
      }
      this.camRoll = THREE.MathUtils.damp(this.camRoll, -this.steerAngle * 0.032, 7, dt);

      this.chaseCamera.position.set(this.chasePos.x + shakeX * 0.55, this.chasePos.y + shakeY * 0.45, this.chasePos.z + shakeZ * 0.55);
      this.chaseCamera.up.set(Math.sin(this.camRoll) * 0.35, Math.cos(this.camRoll), 0).normalize();
      this.chaseCamera.lookAt(this.camLookTarget);
      this.sunLight.position.set(
        this.tx + GOLDEN_SUN_DIR.x * 110,
        GOLDEN_SUN_DIR.y * 110 + 18,
        this.tz + GOLDEN_SUN_DIR.z * 110,
      );
      this.sunLight.target.position.set(this.tx, 0, this.tz);
    } else {
      const zoomTarget = this.targetFrustum;
      this.frustumHeight = THREE.MathUtils.damp(this.frustumHeight, zoomTarget, 6, dt);
      const lookX = this.tx + this.vx * 0.3;
      const lookZ = this.tz + this.vz * 0.3;
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, lookX, 6.2, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, lookZ, 6.2, dt);

      this.isoCamera.position.set(this.camTarget.x + 62 + shakeX, 58 + shakeY, this.camTarget.z + 62 + shakeZ);
      this.isoCamera.lookAt(this.camTarget.x, 0.4, this.camTarget.z);
      this.sunLight.position.set(
        this.camTarget.x + GOLDEN_SUN_DIR.x * 112,
        GOLDEN_SUN_DIR.y * 112 + 20,
        this.camTarget.z + GOLDEN_SUN_DIR.z * 112,
      );
      this.sunLight.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    }

    this.isoCamera.left = (-this.frustumHeight * aspect) / 2;
    this.isoCamera.right = (this.frustumHeight * aspect) / 2;
    this.isoCamera.top = this.frustumHeight / 2;
    this.isoCamera.bottom = -this.frustumHeight / 2;
    this.isoCamera.updateProjectionMatrix();
  }

  private spawnCallout(wx: number, wy: number, wz: number, text: string, color: string, scale = 1): void {
    const cam = this.cameraView !== 'iso' && this.mode === 'playing' ? this.chaseCamera : this.isoCamera;
    this._vec3b.set(wx, wy, wz).project(cam);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.callbacks.onCallout({
      id: this.calloutId++,
      text,
      color,
      x: (this._vec3b.x * 0.5 + 0.5) * w,
      y: (-this._vec3b.y * 0.5 + 0.5) * h,
      scale,
    });
  }

  private getClearedPct(): number {
    return this.layout.totalRoadCells > 0
      ? Math.min(100, Math.round((this.clearedRoadCells / this.layout.totalRoadCells) * 100))
      : 0;
  }

  private buildActiveTaskSnapshot(): ActiveTaskSnapshot | null {
    if (!this.activeTask) return null;
    const t = this.activeTask;
    const def = t.def;
    const target = this.getActiveTaskTarget();
    const distanceM = target ? Math.round(Math.hypot(target.x - this.tx, target.z - this.tz)) : 0;
    let progressPct = 0;
    let detailText = '';
    let checkpointsTotal = 0;
    if (def.checkpoints && def.checkpoints.length > 0) {
      checkpointsTotal = def.checkpoints.length;
      progressPct = Math.round((t.checkpointIndex / checkpointsTotal) * 100);
      detailText = `Gate ${Math.min(t.checkpointIndex + 1, checkpointsTotal)}/${checkpointsTotal}`;
    } else if (def.plowZone) {
      progressPct = Math.min(100, Math.round((t.plowPct / def.plowZone.targetPct) * 100));
      detailText = `Cleared ${t.plowPct}% / ${def.plowZone.targetPct}%`;
    } else if (def.driftTarget) {
      progressPct = Math.min(100, Math.round((t.driftPoints / def.driftTarget.targetPoints) * 100));
      detailText = `Drift ${Math.floor(t.driftPoints)} / ${def.driftTarget.targetPoints}`;
    }
    return {
      id: def.id,
      title: def.title,
      category: def.category,
      status: t.status,
      checkpointIndex: t.checkpointIndex,
      checkpointsTotal,
      timeLeftSec: t.timeLeftSec !== null ? Math.ceil(t.timeLeftSec) : null,
      progressPct,
      distanceM,
      detailText,
      failReason: t.failReason,
      rewardCoins: def.rewardCoins,
    };
  }

  private buildTaskListSnapshot(): TaskSummarySnapshot[] {
    return TASK_DEFS.map((def) => {
      const z = ISLAND_ZONES.find((iz) => iz.id === def.zoneId);
      return {
        id: def.id,
        title: def.title,
        shortDesc: def.shortDesc,
        category: def.category,
        zoneId: def.zoneId,
        zoneName: z?.name ?? 'Island',
        rewardCoins: def.rewardCoins,
        completed: this.completedTaskIds.has(def.id),
        bestTimeSec: this.bestTaskTimes[def.id] ?? null,
        distanceM: Math.round(Math.hypot(def.startX - this.tx, def.startZ - this.tz)),
      };
    });
  }

  private emitHud(): void {
    const pct = this.getClearedPct();
    this.callbacks.onHudUpdate({
      mode: this.mode,
      day: this.day,
      dayName: DAY_NAMES[(this.day - 1) % DAY_NAMES.length],
      zoneName: getZoneName(this.tx, this.tz),
      clearedPct: pct,
      targetPct: TARGET_CLEAR_PCT,
      coins: Math.floor(this.coins),
      score: Math.floor(this.score),
      bestScore: Math.floor(this.bestScore),
      comboCount: this.comboCount,
      comboMult: this.comboMult,
      comboProgress: Math.min(1, Math.max(0, this.comboTimer / 1.75)),
      comboBankPending: Math.round(this.comboPendingPoints * Math.max(1, this.comboMult)),
      bestCombo: this.bestCombo,
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      boostPct: Math.round(this.boostFuel * 100),
      speedKmh: Math.round(Math.hypot(this.vx, this.vz) * 3.1),
      gear: this.gear,
      friendsCheered: this.friendsCheered,
      friendsTotal: this.friends.length,
      dayReward: this.lastDayReward,
      timeElapsed: Math.floor(this.timeElapsed),
      muted: this.sound.isMuted(),
      upgrades: { ...this.upgrades },
      vehicle: this.vehicle,
      unlockedVehicles: this.unlockedVehicles,
      paintHex: this.paintHex,
      tune: { ...this.tune },
      cameraView: this.cameraView,
      canClearNextDay: this.dayCompletedShown,
      showContinueHint: this.dayCompletedShown && pct < 100,
      activeTask: this.buildActiveTaskSnapshot(),
      tasksCompletedCount: this.completedTaskIds.size,
      tasksTotalCount: TASK_DEFS.length,
      taskList: this.buildTaskListSnapshot(),
    });
  }

  // ── Public API for React Shell ──
  public startGame(): void {
    this.sound.unlock();
    this.mode = 'playing';
    this.targetFrustum = 38;
    this.sound.playHorn();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.mode === 'playing') { this.mode = 'paused'; this.clearInputs(); }
    else if (this.mode === 'paused' || this.mode === 'shop' || this.mode === 'map' || this.mode === 'tasks') {
      this.mode = 'playing';
    }
    this.emitHud();
  }

  public toggleShop(): void {
    this.sound.unlock();
    if (this.mode === 'playing' || this.mode === 'map' || this.mode === 'tasks') { this.mode = 'shop'; this.clearInputs(); }
    else if (this.mode === 'shop') { this.mode = 'playing'; }
    this.emitHud();
  }

  public toggleMap(): void {
    this.sound.unlock();
    if (this.mode === 'playing' || this.mode === 'shop' || this.mode === 'tasks') { this.mode = 'map'; this.clearInputs(); }
    else if (this.mode === 'map') { this.mode = 'playing'; }
    this.emitHud();
  }

  public toggleTasks(): void {
    this.sound.unlock();
    if (this.mode === 'playing' || this.mode === 'shop' || this.mode === 'map') { this.mode = 'tasks'; this.clearInputs(); }
    else if (this.mode === 'tasks') { this.mode = 'playing'; }
    this.emitHud();
  }

  public startTask(taskId: string, fastTravel = false): void {
    const def = TASK_DEFS.find((d) => d.id === taskId);
    if (!def) return;
    this.sound.unlock();
    this.lastTaskId = def.id;

    if (fastTravel) {
      this.tx = def.startX;
      this.tz = def.startZ;
      this.prevSafeX = def.startX;
      this.prevSafeZ = def.startZ;
      const firstPt = def.checkpoints?.[0];
      if (firstPt) {
        this.heading = Math.atan2(firstPt.x - def.startX, firstPt.z - def.startZ);
      }
      this.vx = this.vz = 0;
      this.prevForwardVel = 0;
      this.chaseVel.set(0, 0, 0);
      this.truck.root.position.set(this.tx, 0, this.tz);
      this.truck.root.rotation.y = this.heading;
      this.camHeading = this.heading;
      this.camRoll = 0;
      this.camTarget.set(this.tx, 0, this.tz);
      this.chasePos.set(this.tx - Math.sin(this.heading) * 15, 8.5, this.tz - Math.cos(this.heading) * 15);
      this.camLookTarget.set(this.tx + Math.sin(this.heading) * 10, 1.5, this.tz + Math.cos(this.heading) * 10);
    }

    this.activeTask = {
      def,
      status: 'active',
      checkpointIndex: 0,
      elapsedSec: 0,
      timeLeftSec: def.timeLimitSec ?? null,
      driftPoints: 0,
      plowPct: def.plowZone ? this.computeZoneClearPct(def.plowZone.x, def.plowZone.z, def.plowZone.radius) : 0,
      plowCheckAccum: 0,
      bannerTimer: 0,
      beaconLockTimer: 0,
    };
    this.rebuildActiveTaskGate();
    this.mode = 'playing';
    this.sound.playHorn();
    this.spawnCallout(this.tx, 3.6, this.tz, def.title, TASK_CATEGORY_META[def.category].css, 1.2);
    this.emitHud();
  }

  public abandonTask(): void {
    if (this.activeGateGroup) {
      this.scene.remove(this.activeGateGroup);
      this.activeGateGroup = null;
    }
    this.activeTask = null;
    this.taskStartCooldown = 2.5;
    if (this.waypointArrow) this.waypointArrow.root.visible = false;
    this.emitHud();
  }

  public retryTask(): void {
    const id = this.activeTask?.def.id ?? this.lastTaskId;
    if (id) this.startTask(id, true);
  }

  public toggleCameraView(): void {
    if (this.cameraView === 'iso') this.cameraView = 'chase';
    else if (this.cameraView === 'chase') this.cameraView = 'firstPerson';
    else this.cameraView = 'iso';

    this.camHeading = this.heading;
    this.camRoll = 0;
    this.chaseVel.set(0, 0, 0);
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    if (this.cameraView === 'firstPerson') {
      this.chasePos.set(this.tx + fx * 0.8, 2.5, this.tz + fz * 0.8);
      this.camLookTarget.set(this.tx + fx * 18, 2.2, this.tz + fz * 18);
    } else if (this.cameraView === 'chase') {
      this.chasePos.set(this.tx - fx * 15, 7.5, this.tz - fz * 15);
      this.camLookTarget.set(this.tx + fx * 7, 1.5, this.tz + fz * 7);
    }
    const label =
      this.cameraView === 'firstPerson' ? 'First Person' : this.cameraView === 'chase' ? 'Chase Cam' : 'Isometric Cam';
    this.spawnCallout(this.tx, 3.2, this.tz, label, '#9de4ff', 1.1);
    this.persistSave();
    this.emitHud();
  }

  public setVehicle(id: VehicleId): void {
    this.sound.unlock();
    this.vehicle = id;
    this.rebuildVehicleRig();
    this.hornBounce = 1.0;
    this.sound.playUpgrade();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.spawnParticle(this.tx, 1.8, this.tz, Math.cos(a) * 4, 3.6, Math.sin(a) * 4, 0.75, 0.22, i % 2 === 0 ? 1 : 2);
    }
    this.persistSave();
    this.emitHud();
  }

  public cycleVehicle(): void {
    const idx = VEHICLE_DEFS.findIndex((v) => v.id === this.vehicle);
    const next = VEHICLE_DEFS[(idx + 1) % VEHICLE_DEFS.length];
    this.setVehicle(next.id);
    this.spawnCallout(this.tx, 3.4, this.tz, next.name, '#ffad42', 1.15);
  }

  public setPaintColor(hex: number): void {
    this.sound.unlock();
    this.paintHex = hex;
    this.truck.setPaintColor(hex);
    this.sound.playComboTick(3);
    this.persistSave();
    this.emitHud();
  }

  public updateTune(patch: Partial<CarTuneConfig>): void {
    this.sound.unlock();
    this.tune = { ...this.tune, ...patch };
    this.truck.applyTune(this.tune);
    if (patch.rideHeight !== undefined) {
      this.bodyHeaveVel += 0.35;
    }
    this.persistSave();
    this.emitHud();
  }

  public resetTune(): void {
    this.sound.unlock();
    this.tune = { ...DEFAULT_TUNE };
    this.truck.applyTune(this.tune);
    this.hornBounce = 0.65;
    this.sound.playComboTick(2);
    this.persistSave();
    this.emitHud();
  }

  public teleportToZone(zoneId: string): void {
    const z = ISLAND_ZONES.find((iz) => iz.id === zoneId);
    if (!z) return;
    this.tx = z.x;
    this.tz = z.z;
    this.prevSafeX = z.x;
    this.prevSafeZ = z.z;
    this.heading = z.heading;
    this.vx = this.vz = 0;
    this.prevForwardVel = 0;
    this.chaseVel.set(0, 0, 0);
    this.truck.root.position.set(this.tx, 0, this.tz);
    this.truck.root.rotation.y = this.heading;
    this.camHeading = z.heading;
    this.camRoll = 0;
    this.camTarget.set(this.tx, 0, this.tz);
    this.chasePos.set(this.tx - Math.sin(this.heading) * 15, 8.5, this.tz - Math.cos(this.heading) * 15);
    this.camLookTarget.set(this.tx + Math.sin(this.heading) * 10, 1.5, this.tz + Math.cos(this.heading) * 10);
    this.mode = 'playing';
    this.sound.playHorn();
    this.spawnCallout(this.tx, 3.5, this.tz, z.name, z.color, 1.25);
    this.emitHud();
  }

  public continuePlowing(): void {
    this.sound.unlock();
    this.mode = 'playing';
    this.emitHud();
  }

  public startNextDay(): void {
    this.sound.unlock();
    this.day += 1;
    this.resetSnowField(true);
    this.mode = 'playing';
    this.sound.playHorn();
    this.persistSave();
    this.emitHud();
  }

  public restartDay(): void {
    this.sound.unlock();
    this.resetSnowField(true);
    this.mode = 'playing';
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.persistSave();
    this.emitHud();
  }

  public honk(): void {
    this.sound.unlock();
    this.sound.playHorn();
    this.hornBounce = 1.0;
    this.friends.forEach((f) => {
      if (Math.hypot(f.def.x - this.tx, f.def.z - this.tz) < 12) {
        f.cheerTime = 0.2;
        f.jumpPhase = 0.2;
      }
    });
  }

  public buyUpgrade(id: UpgradeId): boolean {
    this.sound.unlock();
    const cur = this.upgrades[id];
    const cost = getUpgradeCost(id, cur);
    if (!Number.isFinite(cost) || this.coins < cost) return false;
    this.coins -= cost;
    this.upgrades[id] = cur + 1;
    this.sound.playUpgrade();
    if (id === 'blade') this.truck.setBladeWidth(getBladeWidth(this.upgrades.blade, this.vehicle));
    this.hornBounce = 1.0;
    this.persistSave();
    this.emitHud();
    return true;
  }

  public setGear(nextGear: number): void {
    this.sound.unlock();
    const clamped = nextGear <= 0 ? -1 : Math.min(5, Math.max(1, nextGear));
    if (clamped === this.gear) return;
    this.gear = clamped;
    this.sound.playGearShift(this.gear);
    const label = this.gear < 0 ? 'GEAR R' : `GEAR ${this.gear}`;
    this.spawnCallout(this.tx, 3.1, this.tz, label, '#ffd166', 1.05);
    this.emitHud();
  }

  public shiftGearUp(): void {
    if (this.gear === -1) this.setGear(1);
    else this.setGear(Math.min(5, this.gear + 1));
  }

  public shiftGearDown(): void {
    if (this.gear === 1) this.setGear(-1);
    else if (this.gear > 1) this.setGear(this.gear - 1);
  }

  public setTouchInput(patch: Partial<TouchInputState>): void {
    this.sound.unlock();
    Object.assign(this.touch, patch);
  }

  private clearInputs(): void {
    this.keys = {};
    this.touch = { left: false, right: false, up: false, down: false, drift: false, boost: false };
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    this.sound.unlock();

    if (this.mode === 'title') {
      if (k === 'enter' || k === ' ') this.startGame();
      return;
    }
    if (k === 'escape' || k === 'p') { this.togglePause(); return; }
    if (k === 'b' || k === 'tab') { this.toggleShop(); return; }
    if (k === 'm') { this.toggleMap(); return; }
    if (k === 't') { this.toggleTasks(); return; }
    if (k === 'c') { if (this.mode === 'playing' || this.mode === 'shop') this.cycleVehicle(); return; }
    if (k === 'v') { if (this.mode === 'playing') this.toggleCameraView(); return; }
    if (k === 'h') { if (this.mode === 'playing') this.honk(); return; }

    // Manual gear shifting: E / + / ] up, Q / - / [ down, 1-5 direct, R reverse (ignore key hold auto-repeat)
    if (this.mode === 'playing' && !e.repeat) {
      if (k === 'e' || k === '+' || k === '=' || k === ']') { this.shiftGearUp(); return; }
      if (k === 'q' || k === '-' || k === '_' || k === '[') { this.shiftGearDown(); return; }
      if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5') { this.setGear(Number(k)); return; }
      if (k === 'r') { this.setGear(-1); return; }
    }

    this.keys[k] = true;
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  private handleWheel(e: WheelEvent): void {
    if (this.mode !== 'playing' || this.cameraView !== 'iso') return;
    this.targetFrustum = THREE.MathUtils.clamp(this.targetFrustum + Math.sign(e.deltaY) * 3.5, 18, 95);
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.isoCamera.left = (-this.frustumHeight * aspect) / 2;
    this.isoCamera.right = (this.frustumHeight * aspect) / 2;
    this.isoCamera.top = this.frustumHeight / 2;
    this.isoCamera.bottom = -this.frustumHeight / 2;
    this.isoCamera.updateProjectionMatrix();
    this.chaseCamera.aspect = aspect;
    this.chaseCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      this.lensPass?.uniforms.uResolution.value.set(w, h);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.container.removeEventListener('wheel', this.onWheelBound);
    this.sound.dispose();
    this.textures.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
