import * as THREE from 'three';
import {
  AIRSTRIP_RECT,
  BridgeDef,
  BuildingDef,
  CUSTOM_ROAD_SEGMENTS,
  FriendDef,
  getBiome,
  isOnRoad,
  MountainDef,
  sampleIslandMask,
  WORLD_HALF,
} from './townLayout';
import { ProceduralTextures } from './textures';
import { CarTuneConfig, VehicleId } from './types';

export interface TruckRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  bladePivot: THREE.Group;
  bladeMeshGroup: THREE.Group;
  frontWheels: THREE.Group[];
  wheelRollMeshes: THREE.Group[];
  beaconPivot: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
  nitroFlameLeft: THREE.Mesh;
  nitroFlameRight: THREE.Mesh;
  headlightBeam: THREE.SpotLight;
  exhaustTipLocal: THREE.Vector3;
  bladeTipLocal: THREE.Vector3;
  paintMaterial: THREE.MeshPhysicalMaterial;
  baseBodyY: number;
  setBladeWidth: (widthMeters: number) => void;
  setPaintColor: (hex: number) => void;
  applyTune: (tune: CarTuneConfig) => void;
}

export interface TurbineRig {
  root: THREE.Group;
  rotor: THREE.Group;
  speed: number;
}

export interface WindFoliageHandle {
  group: THREE.Group;
  updateWind: (timeSec: number) => void;
}

export interface FriendRig {
  def: FriendDef;
  root: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  legLeft: THREE.Group;
  legRight: THREE.Group;
  scarfTail: THREE.Mesh;
  marker: THREE.Mesh;
  cheered: boolean;
  cheerTime: number;
  jumpPhase: number;
  progress: number;
  homeX: number;
  homeZ: number;
  baseYaw: number;
  patrolPhase: number;
  patrolRadius: number;
}

export interface ConeBody {
  mesh: THREE.Group;
  x: number;
  z: number;
  y: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  vRotX: number;
  vRotZ: number;
  homeX: number;
  homeZ: number;
}

export interface SnowmanBody {
  mesh: THREE.Group;
  x: number;
  z: number;
  wobble: number;
  wobbleVel: number;
}

// Sun direction shared between sky dome, directional key light, ocean glint & fog
export const GOLDEN_SUN_DIR = new THREE.Vector3(0.68, 0.27, -0.68).normalize();

export function buildGoldenHourEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  // Sky hemisphere gradient dome for PMREM reflections (warm sunset horizon, cool cobalt zenith)
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: GOLDEN_SUN_DIR.clone() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 groundCol = vec3(0.14, 0.12, 0.11);
        vec3 horizonCol = vec3(0.95, 0.56, 0.28);
        vec3 midSky = vec3(0.36, 0.48, 0.68);
        vec3 zenithCol = vec3(0.10, 0.20, 0.40);
        vec3 col = d.y < 0.0
          ? mix(horizonCol * 0.45, groundCol, clamp(-d.y * 3.0, 0.0, 1.0))
          : mix(horizonCol, mix(midSky, zenithCol, smoothstep(0.15, 0.85, d.y)), smoothstep(0.0, 0.45, d.y));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.72, 0.35) * pow(sunAmt, 14.0) * 1.4;
        col += vec3(1.0, 0.94, 0.80) * pow(sunAmt, 280.0) * 5.0;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  env.add(new THREE.Mesh(skyGeo, skyMat));

  // Subtle warm ground bounce disc for underside reflections on metallic chassis
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(12, 20),
    new THREE.MeshBasicMaterial({ color: 0x3b3029 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4;
  env.add(floor);

  return env;
}

export function buildGoldenHourSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: GOLDEN_SUN_DIR.clone() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float elev = clamp(d.y, -0.2, 1.0);
        vec3 lowerHaze = vec3(0.76, 0.56, 0.42);
        vec3 horizonGold = vec3(0.95, 0.63, 0.36);
        vec3 upperPeach = vec3(0.55, 0.52, 0.60);
        vec3 zenithBlue = vec3(0.14, 0.28, 0.50);

        vec3 sky = mix(horizonGold, upperPeach, smoothstep(0.0, 0.28, elev));
        sky = mix(sky, zenithBlue, smoothstep(0.18, 0.82, elev));
        if (elev < 0.0) {
          sky = mix(horizonGold, lowerHaze * 0.55, smoothstep(0.0, -0.2, elev));
        }

        // Mie forward scattering golden glow around low sun
        vec3 sDir = normalize(uSunDir);
        float sunDot = max(dot(d, sDir), 0.0);
        sky += vec3(1.0, 0.62, 0.28) * pow(sunDot, 5.0) * 0.42;
        sky += vec3(1.0, 0.82, 0.54) * pow(sunDot, 42.0) * 0.9;
        // Crisp bright solar disc (triggers subtle bloom!)
        float disc = smoothstep(0.9982, 0.9994, sunDot);
        sky += vec3(2.8, 2.2, 1.45) * disc;

        // Subtle high-altitude wispy sunlit cirrus bands
        float cloud = sin(d.x * 11.0 + d.z * 7.0) * cos(d.z * 9.0 - d.x * 5.0);
        float cloudMask = smoothstep(0.28, 0.82, cloud) * smoothstep(0.04, 0.28, elev) * (1.0 - smoothstep(0.5, 0.9, elev));
        vec3 cloudCol = mix(vec3(0.92, 0.72, 0.54), vec3(1.0, 0.86, 0.68), pow(sunDot, 3.0));
        sky = mix(sky, cloudCol, cloudMask * 0.22);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export interface OceanHandle {
  mesh: THREE.Mesh;
  update: (timeSec: number) => void;
}

export function buildOceanMesh(textures: ProceduralTextures): OceanHandle {
  const geo = new THREE.PlaneGeometry(1200, 1200, 48, 48);
  geo.rotateX(-Math.PI / 2);

  const oceanNormal = textures.snowNormal.clone();
  oceanNormal.needsUpdate = true;
  oceanNormal.wrapS = THREE.RepeatWrapping;
  oceanNormal.wrapT = THREE.RepeatWrapping;
  oceanNormal.repeat.set(28, 28);

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x0f4766,
    roughness: 0.16,
    metalness: 0.12,
    reflectivity: 0.95,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    normalMap: oceanNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    transparent: true,
    opacity: 0.91,
    envMapIntensity: 1.55,
  });

  // Extend PBR ocean with subtle animated vertex swells (keeps real shadows, fog & golden sun reflections!)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float waveA = sin(transformed.x * 0.09 + uTime * 1.15) * 0.12;
       float waveB = cos(transformed.z * 0.11 - uTime * 0.9) * 0.10;
       transformed.y += waveA + waveB;`,
    );
  };
  mat.customProgramCacheKey = () => 'frostpine-ocean-v2';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.45;
  mesh.receiveShadow = true;

  return {
    mesh,
    update: (t: number) => {
      uniforms.uTime.value = t;
      oceanNormal.offset.set(t * 0.018, t * 0.012);
    },
  };
}

function makeCurvedBlade(
  bladePivot: THREE.Group,
  textures: ProceduralTextures,
  orangePaint: THREE.Material,
  steelMat: THREE.Material,
  chromeMat: THREE.Material,
  zOffset = 0.78,
  heightScale = 1.0,
): THREE.Group {
  const pushArmGeo = new THREE.BoxGeometry(0.15, 0.14, 0.78);
  const armL = new THREE.Mesh(pushArmGeo, steelMat);
  armL.position.set(-0.52, 0, 0.34);
  armL.castShadow = true;
  bladePivot.add(armL);
  const armR = new THREE.Mesh(pushArmGeo, steelMat);
  armR.position.set(0.52, 0, 0.34);
  armR.castShadow = true;
  bladePivot.add(armR);

  // Hydraulic lift piston cylinder
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.68, 8), chromeMat);
  piston.position.set(0, 0.24, 0.36);
  piston.rotation.x = 0.95;
  bladePivot.add(piston);

  const bladeMeshGroup = new THREE.Group();
  bladeMeshGroup.position.set(0, 0.06, zOffset);
  bladePivot.add(bladeMeshGroup);

  const bShape = new THREE.Shape();
  bShape.moveTo(0, -0.44 * heightScale);
  bShape.quadraticCurveTo(0.42, -0.08 * heightScale, 0.22, 0.44 * heightScale);
  bShape.lineTo(0.08, 0.48 * heightScale);
  bShape.quadraticCurveTo(0.24, -0.05 * heightScale, -0.14, -0.42 * heightScale);
  bShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bShape, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.5);
  bladeGeo.rotateY(-Math.PI / 2);

  // Weathered industrial hazard blade with scrape normal & roughness maps
  const bladeFaceMat = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughnessMap: textures.hazardRoughness,
    normalMap: textures.hazardNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.78,
    metalness: 0.42,
    envMapIntensity: 1.15,
  });
  const bladeBody = new THREE.Mesh(bladeGeo, bladeFaceMat);
  bladeBody.castShadow = true;
  bladeBody.receiveShadow = true;
  bladeMeshGroup.add(bladeBody);

  const scrapeLip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 0.16), chromeMat);
  scrapeLip.position.set(0, -0.41 * heightScale, 0.04);
  bladeMeshGroup.add(scrapeLip);

  // Tall high-visibility orange blade-edge guide poles (matching heavy-duty winter plow photo)
  const guideMat = new THREE.MeshStandardMaterial({
    color: 0xff5a14,
    emissive: 0x6b1d00,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const markerGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.92, 6);
  const flagL = new THREE.Mesh(markerGeo, guideMat);
  flagL.position.set(-0.485, 0.78 * heightScale, 0.14);
  bladeMeshGroup.add(flagL);
  const flagR = new THREE.Mesh(markerGeo, guideMat);
  flagR.position.set(0.485, 0.78 * heightScale, 0.14);
  bladeMeshGroup.add(flagR);

  const tipGeo = new THREE.SphereGeometry(0.042, 6, 6);
  const tipL = new THREE.Mesh(tipGeo, guideMat);
  tipL.position.set(-0.485, 0.78 * heightScale + 0.46, 0.14);
  bladeMeshGroup.add(tipL);
  const tipR = new THREE.Mesh(tipGeo, guideMat);
  tipR.position.set(0.485, 0.78 * heightScale + 0.46, 0.14);
  bladeMeshGroup.add(tipR);

  return bladeMeshGroup;
}

interface WheelAssembly {
  steerGroup: THREE.Group;
  camberGroup: THREE.Group;
  rollGroup: THREE.Group;
  tireGroup: THREE.Group;
  rimGroup: THREE.Group;
  shockBody: THREE.Mesh;
  shockSpring: THREE.Group;
  side: number;
  baseRadius: number;
  baseWidth: number;
  baseY: number;
}

function attachWheels(
  root: THREE.Group,
  wheelCoords: { x: number; y: number; z: number; front: boolean; r: number; w: number }[],
  rubberMat: THREE.Material,
  rimMat: THREE.MeshPhysicalMaterial,
  chromeMat: THREE.Material,
): {
  frontWheels: THREE.Group[];
  wheelRollMeshes: THREE.Group[];
  applyWheelTune: (tune: CarTuneConfig) => void;
} {
  const frontWheels: THREE.Group[] = [];
  const wheelRollMeshes: THREE.Group[] = [];
  const assemblies: WheelAssembly[] = [];

  const shockRedMat = new THREE.MeshStandardMaterial({
    color: 0xd92a1e,
    roughness: 0.34,
    metalness: 0.65,
  });
  const coilOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    roughness: 0.38,
    metalness: 0.48,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x222830,
    roughness: 0.6,
    metalness: 0.78,
  });
  const beadlockMat = new THREE.MeshStandardMaterial({
    color: 0xd8a84a,
    roughness: 0.3,
    metalness: 0.9,
  });
  const barrelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x161a1f,
    roughness: 0.55,
    metalness: 0.72,
  });

  const lugGeoBase = new THREE.BoxGeometry(1, 1, 1);

  for (const wc of wheelCoords) {
    const side = Math.sign(wc.x) || 1;
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wc.x, wc.y, wc.z);

    // Camber pivot sits inside steering knuckle so live camber tilts tire cleanly around contact centerline
    const camberGroup = new THREE.Group();
    steerGroup.add(camberGroup);

    const rollGroup = new THREE.Group();
    camberGroup.add(rollGroup);

    // Thick Mud-Terrain Tire with chunky shoulder lugs
    const tireGroup = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(wc.r, wc.r, wc.w, 22);
    tireGeo.rotateZ(Math.PI / 2);
    const tireBody = new THREE.Mesh(tireGeo, rubberMat);
    tireBody.castShadow = true;
    tireBody.receiveShadow = true;
    tireGroup.add(tireBody);

    // Chunky mud-terrain outer shoulder tread blocks (12 lugs around perimeter)
    const lugCount = 12;
    for (let k = 0; k < lugCount; k++) {
      const a = (k / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeoBase, rubberMat);
      lug.scale.set(wc.w * 0.94, wc.r * 0.14, wc.r * 0.24);
      lug.position.set(0, Math.cos(a) * wc.r * 0.97, Math.sin(a) * wc.r * 0.97);
      lug.rotation.x = a;
      tireGroup.add(lug);
    }
    rollGroup.add(tireGroup);

    // Deep-Dish Chrome Alloy Rim (outer lip barrel + concave recessed dish + 5 bold spokes + hub + lugs)
    const rimGroup = new THREE.Group();
    const innerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r * 0.61, wc.r * 0.61, wc.w * 0.92, 18).rotateZ(Math.PI / 2),
      barrelDarkMat,
    );
    rimGroup.add(innerBarrel);

    // Outer deep-dish polished lip ring facing outward
    const lipRing = new THREE.Mesh(
      new THREE.TorusGeometry(wc.r * 0.59, wc.r * 0.065, 10, 22).rotateY(Math.PI / 2),
      rimMat,
    );
    lipRing.position.x = side * wc.w * 0.44;
    rimGroup.add(lipRing);

    // Deep concave stepped ring
    const dishStep = new THREE.Mesh(
      new THREE.TorusGeometry(wc.r * 0.47, wc.r * 0.055, 8, 20).rotateY(Math.PI / 2),
      rimMat,
    );
    dishStep.position.x = side * wc.w * 0.28;
    rimGroup.add(dishStep);

    // 5 muscular star alloy spokes
    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(wc.w * 0.24, wc.r * 0.13, wc.r * 0.52),
        rimMat,
      );
      spoke.position.set(side * wc.w * 0.22, Math.cos(sa) * wc.r * 0.26, Math.sin(sa) * wc.r * 0.26);
      spoke.rotation.x = sa + Math.PI / 2;
      rimGroup.add(spoke);
    }

    // Center hub cap & beadlock ring bolts
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r * 0.16, wc.r * 0.19, wc.w * 0.36, 12).rotateZ(Math.PI / 2),
      chromeMat,
    );
    cap.position.x = side * wc.w * 0.26;
    rimGroup.add(cap);

    const beadRing = new THREE.Mesh(
      new THREE.TorusGeometry(wc.r * 0.55, wc.r * 0.022, 6, 18).rotateY(Math.PI / 2),
      beadlockMat,
    );
    beadRing.position.x = side * wc.w * 0.49;
    rimGroup.add(beadRing);

    rollGroup.add(rimGroup);

    // Heavy-Duty Exposed Red/Orange Coilover Shock Absorber & Control Arm (anchors to wheel knuckle!)
    const shockX = wc.x - side * (wc.w * 0.45 + 0.14);
    const controlArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.16), armMat);
    controlArm.position.set(wc.x - side * 0.22, wc.y * 0.72, wc.z);
    root.add(controlArm);

    const shockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.62, 10), shockRedMat);
    shockBody.position.set(shockX, wc.y + 0.34, wc.z);
    shockBody.rotation.z = side * 0.12;
    root.add(shockBody);

    const shockSpring = new THREE.Group();
    shockSpring.position.set(shockX, wc.y + 0.34, wc.z);
    shockSpring.rotation.z = side * 0.12;
    for (let c = -2; c <= 2; c++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 6, 12).rotateX(Math.PI / 2), coilOrangeMat);
      coil.position.y = c * 0.082;
      shockSpring.add(coil);
    }
    root.add(shockSpring);

    root.add(steerGroup);
    if (wc.front) frontWheels.push(steerGroup);
    wheelRollMeshes.push(rollGroup);
    assemblies.push({
      steerGroup,
      camberGroup,
      rollGroup,
      tireGroup,
      rimGroup,
      shockBody,
      shockSpring,
      side,
      baseRadius: wc.r,
      baseWidth: wc.w,
      baseY: wc.y,
    });
  }

  const applyWheelTune = (tune: CarTuneConfig) => {
    const camberRad = THREE.MathUtils.degToRad(tune.camberDeg);
    if (tune.rimStyle === 'deepDishChrome') {
      rimMat.color.setHex(0xe2e8f0);
      rimMat.metalness = 0.96;
      rimMat.roughness = 0.12;
    } else if (tune.rimStyle === 'matteBlack') {
      rimMat.color.setHex(0x1f242c);
      rimMat.metalness = 0.48;
      rimMat.roughness = 0.56;
    } else {
      rimMat.color.setHex(0xb88642);
      rimMat.metalness = 0.88;
      rimMat.roughness = 0.24;
    }

    for (const a of assemblies) {
      // Scale mud-terrain tire thickness (height + width) & keep wheel grounded on road!
      const tireScaleR = 0.9 + (tune.tireThickness - 0.85) * 0.42;
      const tireScaleW = tune.tireThickness;
      a.tireGroup.scale.set(tireScaleW, tireScaleR, tireScaleR);
      a.steerGroup.position.y = a.baseRadius * tireScaleR;

      // Scale deep-dish alloy rim diameter & match dish width nicely
      a.rimGroup.scale.set(Math.max(0.9, tireScaleW * 0.96), tune.rimSize, tune.rimSize);

      // Live wheel camber tilt (mirrored left vs right so negative camber tucks tops inward!)
      a.camberGroup.rotation.z = a.side * camberRad;

      // Dynamically stretch visible red/orange coilover shock absorber with lift rideHeight!
      const liftRatio = 1 + tune.rideHeight * 1.45;
      a.shockBody.scale.set(1, liftRatio, 1);
      a.shockBody.position.y = a.baseRadius * tireScaleR + 0.34 * liftRatio;
      a.shockSpring.scale.set(1, liftRatio, 1);
      a.shockSpring.position.y = a.baseRadius * tireScaleR + 0.38 * liftRatio;
    }
  };

  return { frontWheels, wheelRollMeshes, applyWheelTune };
}

export function buildVehicleRig(
  vehicleId: VehicleId,
  paintHex: number,
  textures: ProceduralTextures,
  isSoftwareGl = false,
): TruckRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Soft radial contact shadow directly beneath chassis (prevents floating feel)
  const shadowGeo = new THREE.PlaneGeometry(vehicleId === 'monster' ? 4.4 : 3.6, 5.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.05;
  root.add(shadowPlane);

  // Automotive metallic clearcoat with micro-scratches, swirl marks & road dust variation
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.56,
    roughnessMap: textures.carPaintRoughness,
    normalMap: textures.carPaintNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    metalness: 0.38,
    clearcoat: 0.88,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.35,
  });
  const trimColor = new THREE.Color(paintHex).multiplyScalar(0.66);
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.64,
    roughnessMap: textures.metalBrushedRoughness,
    metalness: 0.28,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2a313a,
    roughness: 0.56,
    roughnessMap: textures.metalBrushedRoughness,
    normalMap: textures.metalBrushedNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.84,
    envMapIntensity: 1.25,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d7de,
    roughness: 0.24,
    roughnessMap: textures.metalBrushedRoughness,
    normalMap: textures.metalBrushedNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    metalness: 0.94,
    anisotropy: 0.6,
    envMapIntensity: 1.45,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d21,
    roughness: 0.94,
    metalness: 0.04,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101c26,
    roughness: 0.08,
    metalness: 0.16,
    clearcoat: 1.0,
    reflectivity: 1.0,
    envMapIntensity: 1.8,
  });
  // Emissive intensities > 1.0 trigger subtle golden UnrealBloom halo!
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffd28a,
    emissiveIntensity: 3.4,
    roughness: 0.12,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2f,
    emissive: 0xb31b12,
    emissiveIntensity: 0.9,
    roughness: 0.22,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffb326,
    emissive: 0xff8000,
    emissiveIntensity: 2.9,
    roughness: 0.18,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xdcd3c3,
    roughness: 0.72,
    roughnessMap: textures.carPaintRoughness,
    metalness: 0.08,
  });

  // Ground-skimming warm halogen headlight beam illuminating wet road ahead
  const headlightBeam = new THREE.SpotLight(0xffe1ad, isSoftwareGl ? 0 : 12, 34, Math.PI / 5.2, 0.65, 1.45);
  headlightBeam.position.set(0, 1.25, 1.8);
  headlightBeam.target.position.set(0, 0.0, 18);
  bodyTilt.add(headlightBeam);
  bodyTilt.add(headlightBeam.target);

  const rimAlloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 1.0,
    envMapIntensity: 1.65,
  });

  const beaconPivot = new THREE.Group();
  let frontWheels: THREE.Group[] = [];
  let wheelRollMeshes: THREE.Group[] = [];
  let applyWheelTune: (tune: CarTuneConfig) => void = () => {};
  let bladePivot = new THREE.Group();
  let bladeMeshGroup = new THREE.Group();
  let exhaustTipLocal = new THREE.Vector3(0.95, 2.8, -0.25);
  let baseBodyY = 0;

  const flameGeo = new THREE.ConeGeometry(0.22, 1.05, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb733,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  const nitroFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  nitroFlameLeft.visible = false;
  const nitroFlameRight = new THREE.Mesh(flameGeo, flameMat);
  nitroFlameRight.visible = false;
  bodyTilt.add(nitroFlameLeft, nitroFlameRight);

  if (vehicleId === 'thar') {
    // ── Mahindra Thar 4x4: Boxy icon, 7-slat grille, round LED halo lamps, wide black flares, hardtop & spare tire ──
    const blackCladMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.78, metalness: 0.15 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.28, 3.65), steelMat);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    bodyTilt.add(chassis);

    // Muscular square body tub
    const lowerTub = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.76, 3.55), paintMaterial);
    lowerTub.position.set(0, 1.08, -0.05);
    lowerTub.castShadow = true;
    lowerTub.receiveShadow = true;
    bodyTilt.add(lowerTub);

    // Sculpted raised bonnet with iconic hood latches
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 1.18), paintMaterial);
    hood.position.set(0, 1.48, 1.14);
    hood.castShadow = true;
    bodyTilt.add(hood);
    [-0.78, 0.78].forEach((sx) => {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), blackCladMat);
      latch.position.set(sx, 1.44, 1.42);
      bodyTilt.add(latch);
    });

    // Iconic 7-slat vertical Thar front grille
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 0.14), blackCladMat);
    grilleBox.position.set(0, 1.16, 1.72);
    bodyTilt.add(grilleBox);
    for (let s = -3; s <= 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.18), chromeMat);
      slat.position.set(s * 0.16, 1.16, 1.73);
      bodyTilt.add(slat);
    }

    // Round LED halo headlamps
    const hlRingGeo = new THREE.TorusGeometry(0.145, 0.025, 8, 18);
    const hlLensGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.09, 14).rotateX(Math.PI / 2);
    [-0.56, 0.56].forEach((sx) => {
      const lens = new THREE.Mesh(hlLensGeo, headlightMat);
      lens.position.set(sx, 1.16, 1.74);
      bodyTilt.add(lens);
      const ring = new THREE.Mesh(hlRingGeo, chromeMat);
      ring.position.set(sx, 1.16, 1.77);
      bodyTilt.add(ring);
    });

    // Chunky steel off-road front & rear bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.24, 0.34), blackCladMat);
    fBumper.position.set(0, 0.72, 1.84);
    fBumper.castShadow = true;
    bodyTilt.add(fBumper);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.24, 0.28), blackCladMat);
    rBumper.position.set(0, 0.72, -1.86);
    bodyTilt.add(rBumper);

    // Wide trapezoidal fender flares over mud-terrain tires
    [
      [-1.02, 1.12],
      [1.02, 1.12],
      [-1.02, -1.16],
      [1.02, -1.16],
    ].forEach(([fx, fz]) => {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.08), blackCladMat);
      flare.position.set(fx, 1.12, fz);
      flare.castShadow = true;
      bodyTilt.add(flare);
    });

    // Hardtop textured black cabin roof + upright windshield + side glass
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.74, 2.08), blackCladMat);
    cabin.position.set(0, 1.8, -0.45);
    cabin.castShadow = true;
    bodyTilt.add(cabin);
    const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 0.09), glassMat);
    wsFrame.position.set(0, 1.78, 0.6);
    wsFrame.rotation.x = -0.14;
    bodyTilt.add(wsFrame);
    [-0.89, 0.89].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.38), glassMat);
      sw.position.set(sx, 1.8, -0.45);
      bodyTilt.add(sw);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 1.8), blackCladMat);
      step.position.set(sx * 1.14, 0.64, -0.02);
      bodyTilt.add(step);
    });

    // Signature tailgate-mounted full-size spare mud tire!
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18).rotateX(Math.PI / 2), rubberMat);
    spareTire.position.set(0, 1.3, -1.98);
    spareTire.castShadow = true;
    bodyTilt.add(spareTire);
    const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12).rotateX(Math.PI / 2), rimAlloyMat);
    spareRim.position.set(0, 1.3, -1.99);
    bodyTilt.add(spareRim);

    // Roof LED off-road lightbar
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.14), blackCladMat);
    lightBar.position.set(0, 2.24, 0.56);
    bodyTilt.add(lightBar);
    const barGlow = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.065, 0.08), headlightMat);
    barGlow.position.set(0, 2.24, 0.62);
    bodyTilt.add(barGlow);

    // Rectangular red taillights
    [-0.78, 0.78].forEach((sx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.08), brakeMat);
      tl.position.set(sx, 1.12, -1.84);
      bodyTilt.add(tl);
    });

    beaconPivot.position.set(0, 2.34, 0.1);
    beaconPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10), beaconMat));
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.56, 0.68, -2.25);
    nitroFlameRight.position.set(0.56, 0.68, -2.25);
    exhaustTipLocal = new THREE.Vector3(0.62, 0.68, -1.95);

    const wh = attachWheels(
      root,
      [
        { x: -1.04, y: 0.56, z: 1.12, front: true, r: 0.56, w: 0.46 },
        { x: 1.04, y: 0.56, z: 1.12, front: true, r: 0.56, w: 0.46 },
        { x: -1.04, y: 0.56, z: -1.16, front: false, r: 0.56, w: 0.46 },
        { x: 1.04, y: 0.56, z: -1.16, front: false, r: 0.56, w: 0.46 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.56, 1.88);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.72, 0.92);
  } else if (vehicleId === 'scorpio') {
    // ── Mahindra Scorpio-N: Bold wide muscular SUV with chrome tooth grille & sculpted hood ──
    const blackCladMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.72, metalness: 0.18 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.3, 4.1), steelMat);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    bodyTilt.add(chassis);

    const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.84, 4.24), paintMaterial);
    bodyLower.position.set(0, 1.12, 0);
    bodyLower.castShadow = true;
    bodyLower.receiveShadow = true;
    bodyTilt.add(bodyLower);

    // Lower protective cladding & chrome side step boards
    const clad = new THREE.Mesh(new THREE.BoxGeometry(2.09, 0.24, 4.16), blackCladMat);
    clad.position.set(0, 0.78, 0);
    bodyTilt.add(clad);
    [-1.12, 1.12].forEach((sx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 2.2), chromeMat);
      rail.position.set(sx, 0.62, -0.05);
      bodyTilt.add(rail);
    });

    // Sculpted raised hood dome
    const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.18, 1.32), paintMaterial);
    hoodBulge.position.set(0, 1.56, 1.32);
    hoodBulge.castShadow = true;
    bodyTilt.add(hoodBulge);

    // Full-length spacious cabin + rear spoiler + roof rails
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.76, 2.68), paintMaterial);
    cabin.position.set(0, 1.88, -0.45);
    cabin.castShadow = true;
    bodyTilt.add(cabin);
    const roofRailsGeo = new THREE.BoxGeometry(0.08, 0.09, 2.25);
    [-0.78, 0.78].forEach((sx) => {
      const rail = new THREE.Mesh(roofRailsGeo, chromeMat);
      rail.position.set(sx, 2.31, -0.5);
      bodyTilt.add(rail);
    });
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 0.34), paintMaterial);
    spoiler.position.set(0, 2.28, -1.88);
    bodyTilt.add(spoiler);

    // Signature Scorpio-N vertical chrome tooth grille
    const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 0.12), blackCladMat);
    grilleBg.position.set(0, 1.28, 2.1);
    bodyTilt.add(grilleBg);
    for (let s = -2; s <= 2; s++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.36, 0.15), chromeMat);
      tooth.position.set(s * 0.24, 1.28, 2.11);
      bodyTilt.add(tooth);
    }

    // Dual projector LED headlamps + C-shape fog lamps
    [-0.74, 0.74].forEach((sx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), headlightMat);
      hl.position.set(sx, 1.28, 2.12);
      bodyTilt.add(hl);
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), headlightMat);
      fog.position.set(sx * 1.05, 0.88, 2.12);
      bodyTilt.add(fog);
    });

    // Chrome front skid plate
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.2, 0.2), chromeMat);
    skid.position.set(0, 0.68, 2.14);
    bodyTilt.add(skid);

    // Glass windows
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.56, 0.08), glassMat);
    ws.position.set(0, 1.84, 0.9);
    ws.rotation.x = -0.32;
    bodyTilt.add(ws);
    [-0.96, 0.96].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 2.18), glassMat);
      sw.position.set(sx, 1.88, -0.46);
      bodyTilt.add(sw);
    });
    const rw = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.5, 0.08), glassMat);
    rw.position.set(0, 1.88, -1.8);
    bodyTilt.add(rw);

    // Tall vertical taillights
    [-0.88, 0.88].forEach((sx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.09), brakeMat);
      tl.position.set(sx, 1.38, -2.14);
      bodyTilt.add(tl);
    });

    beaconPivot.position.set(0, 2.38, 0.1);
    beaconPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), beaconMat));
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.56, 0.68, -2.42);
    nitroFlameRight.position.set(0.56, 0.68, -2.42);
    exhaustTipLocal = new THREE.Vector3(0.65, 0.66, -2.18);

    const wh = attachWheels(
      root,
      [
        { x: -1.08, y: 0.55, z: 1.26, front: true, r: 0.55, w: 0.45 },
        { x: 1.08, y: 0.55, z: 1.26, front: true, r: 0.55, w: 0.45 },
        { x: -1.08, y: 0.55, z: -1.28, front: false, r: 0.55, w: 0.45 },
        { x: 1.08, y: 0.55, z: -1.28, front: false, r: 0.55, w: 0.45 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.56, 2.18);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.72, 0.94);
  } else if (vehicleId === 'fortuner') {
    // ── Toyota Fortuner Legender: Sleek wide stance, aggressive split grille, chrome beltline & sharp LEDs ──
    const blackCladMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.55, metalness: 0.3 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 4.25), steelMat);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    bodyTilt.add(chassis);

    const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.8, 4.4), paintMaterial);
    bodyLower.position.set(0, 1.1, 0);
    bodyLower.castShadow = true;
    bodyLower.receiveShadow = true;
    bodyTilt.add(bodyLower);

    // Sleek dual-tone black roof cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 2.75), blackCladMat);
    cabin.position.set(0, 1.84, -0.42);
    cabin.castShadow = true;
    bodyTilt.add(cabin);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 2.66), blackCladMat);
    roofCap.position.set(0, 2.24, -0.44);
    bodyTilt.add(roofCap);

    // Signature Chrome side beltline accent & wide step boards
    [-0.98, 0.98].forEach((sx) => {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.72), chromeMat);
      belt.position.set(sx, 1.5, -0.4);
      bodyTilt.add(belt);
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 2.28), glassMat);
      sw.position.set(sx, 1.82, -0.42);
      bodyTilt.add(sw);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.35), chromeMat);
      board.position.set(sx * 1.14, 0.6, -0.02);
      bodyTilt.add(board);
    });

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 0.08), glassMat);
    ws.position.set(0, 1.8, 0.96);
    ws.rotation.x = -0.38;
    bodyTilt.add(ws);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.48, 0.08), glassMat);
    rw.position.set(0, 1.82, -1.8);
    rw.rotation.x = 0.2;
    bodyTilt.add(rw);

    // Aggressive Legender split hourglass black grille + chrome whiskers
    const grilleUpper = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 0.14), blackCladMat);
    grilleUpper.position.set(0, 1.28, 2.18);
    bodyTilt.add(grilleUpper);
    const grilleLower = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.3, 0.14), blackCladMat);
    grilleLower.position.set(0, 0.92, 2.19);
    bodyTilt.add(grilleLower);
    const chromeWing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.18), chromeMat);
    chromeWing.position.set(0, 1.12, 2.18);
    bodyTilt.add(chromeWing);

    // Sharp slim twin-projector LED DRL blades
    [-0.74, 0.74].forEach((sx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.12), headlightMat);
      hl.position.set(sx, 1.32, 2.19);
      bodyTilt.add(hl);
    });

    // Sleek full-width rear LED tailbar + twin chrome exhaust tips
    const tailbar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.13, 0.09), brakeMat);
    tailbar.position.set(0, 1.28, -2.22);
    bodyTilt.add(tailbar);
    [-0.64, 0.64].forEach((sx) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10).rotateX(Math.PI / 2), chromeMat);
      tip.position.set(sx, 0.64, -2.26);
      bodyTilt.add(tip);
    });

    beaconPivot.position.set(0, 2.34, 0.1);
    beaconPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), beaconMat));
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.64, 0.64, -2.48);
    nitroFlameRight.position.set(0.64, 0.64, -2.48);
    exhaustTipLocal = new THREE.Vector3(0.64, 0.64, -2.28);

    const wh = attachWheels(
      root,
      [
        { x: -1.12, y: 0.56, z: 1.32, front: true, r: 0.56, w: 0.48 },
        { x: 1.12, y: 0.56, z: 1.32, front: true, r: 0.56, w: 0.48 },
        { x: -1.12, y: 0.56, z: -1.32, front: false, r: 0.56, w: 0.48 },
        { x: 1.12, y: 0.56, z: -1.32, front: false, r: 0.56, w: 0.48 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.56, 2.24);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.72, 0.94);
  } else if (vehicleId === 'rally') {
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.56, 3.85), paintMaterial);
    lowerHull.position.set(0, 0.68, 0);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    bodyTilt.add(lowerHull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 3.88), creamMat);
    stripe.position.set(0, 0.97, 0);
    bodyTilt.add(stripe);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.58, 1.72), paintMaterial);
    cabin.position.set(0, 1.2, -0.18);
    cabin.castShadow = true;
    bodyTilt.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.48), creamMat);
    roof.position.set(0, 1.52, -0.2);
    bodyTilt.add(roof);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.44, 0.08), glassMat);
    ws.position.set(0, 1.2, 0.68);
    ws.rotation.x = -0.45;
    bodyTilt.add(ws);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.4, 0.08), glassMat);
    rw.position.set(0, 1.2, -1.04);
    rw.rotation.x = 0.45;
    bodyTilt.add(rw);

    const wingStanchionGeo = new THREE.BoxGeometry(0.12, 0.42, 0.24);
    [-0.65, 0.65].forEach((sx) => {
      const st = new THREE.Mesh(wingStanchionGeo, steelMat);
      st.position.set(sx, 1.12, -1.68);
      bodyTilt.add(st);
    });
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.48), darkTrimMat);
    wingBlade.position.set(0, 1.34, -1.72);
    wingBlade.rotation.x = 0.15;
    wingBlade.castShadow = true;
    bodyTilt.add(wingBlade);

    const hlGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12);
    hlGeo.rotateX(Math.PI / 2);
    [-0.64, 0.64].forEach((sx) => {
      const h = new THREE.Mesh(hlGeo, headlightMat);
      h.position.set(sx, 0.72, 1.92);
      bodyTilt.add(h);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10).rotateX(Math.PI / 2), headlightMat);
      pod.position.set(sx * 0.42, 1.04, 1.48);
      bodyTilt.add(pod);
    });

    const tb = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 0.08), brakeMat);
    tb.position.set(0, 0.74, -1.94);
    bodyTilt.add(tb);

    beaconPivot.position.set(0, 1.62, -0.18);
    beaconPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 10), beaconMat));
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.48, 0.52, -2.35);
    nitroFlameRight.position.set(0.48, 0.52, -2.35);
    exhaustTipLocal = new THREE.Vector3(0.48, 0.54, -2.0);

    const wh = attachWheels(
      root,
      [
        { x: -0.96, y: 0.42, z: 1.18, front: true, r: 0.42, w: 0.36 },
        { x: 0.96, y: 0.42, z: 1.18, front: true, r: 0.42, w: 0.36 },
        { x: -0.98, y: 0.44, z: -1.18, front: false, r: 0.44, w: 0.42 },
        { x: 0.98, y: 0.44, z: -1.18, front: false, r: 0.44, w: 0.42 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.44, 1.82);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.65, 0.72);
  } else if (vehicleId === 'buggy') {
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.5, 2.95), paintMaterial);
    tub.position.set(0, 0.74, -0.08);
    tub.castShadow = true;
    bodyTilt.add(tub);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.38, 1.0), paintMaterial);
    nose.position.set(0, 0.78, 1.32);
    nose.rotation.x = 0.16;
    nose.castShadow = true;
    bodyTilt.add(nose);

    const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.18, 8);
    [
      [-0.64, 1.32, -0.82, 0.18],
      [0.64, 1.32, -0.82, 0.18],
      [-0.64, 1.34, 0.58, -0.35],
      [0.64, 1.34, 0.58, -0.35],
    ].forEach(([bx, by, bz, rx]) => {
      const p = new THREE.Mesh(barGeo, steelMat);
      p.position.set(bx, by, bz);
      p.rotation.x = rx;
      p.castShadow = true;
      bodyTilt.add(p);
    });
    const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 1.32), creamMat);
    roofPlate.position.set(0, 1.88, -0.14);
    roofPlate.castShadow = true;
    bodyTilt.add(roofPlate);

    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.75), chromeMat);
    eng.position.set(0, 1.08, -1.25);
    bodyTilt.add(eng);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12).rotateX(Math.PI / 2), rubberMat);
    spare.position.set(0, 1.18, -1.72);
    bodyTilt.add(spare);

    [-0.44, 0.44].forEach((sx) => {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10).rotateX(Math.PI / 2), headlightMat);
      h.position.set(sx, 0.88, 1.72);
      bodyTilt.add(h);
    });

    const bl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.08), brakeMat);
    bl.position.set(0, 0.9, -1.58);
    bodyTilt.add(bl);

    beaconPivot.position.set(0, 2.0, -0.14);
    beaconPivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.16), beaconMat));
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.34, 0.76, -2.05);
    nitroFlameRight.position.set(0.34, 0.76, -2.05);
    exhaustTipLocal = new THREE.Vector3(0.38, 1.32, -1.35);

    const wh = attachWheels(
      root,
      [
        { x: -1.04, y: 0.52, z: 1.15, front: true, r: 0.52, w: 0.46 },
        { x: 1.04, y: 0.52, z: 1.15, front: true, r: 0.52, w: 0.46 },
        { x: -1.08, y: 0.58, z: -1.12, front: false, r: 0.58, w: 0.54 },
        { x: 1.08, y: 0.58, z: -1.12, front: false, r: 0.58, w: 0.54 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.52, 1.62);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.68, 0.85);
  } else if (vehicleId === 'monster') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.46, 3.65), steelMat);
    frame.position.set(0, 1.08, 0);
    frame.castShadow = true;
    bodyTilt.add(frame);

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.78, 3.85), paintMaterial);
    lowerBody.position.set(0, 1.66, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    bodyTilt.add(lowerBody);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 2.02), paintMaterial);
    cab.position.set(0, 2.38, 0.25);
    cab.castShadow = true;
    bodyTilt.add(cab);

    const cabCap = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.14, 2.08), creamMat);
    cabCap.position.set(0, 2.82, 0.25);
    bodyTilt.add(cabCap);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.5, 0.08), glassMat);
    ws.position.set(0, 2.36, 1.28);
    ws.rotation.x = -0.14;
    bodyTilt.add(ws);

    [-0.98, 0.98].forEach((sx) => {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.35, 10), chromeMat);
      stack.position.set(sx, 2.55, -0.78);
      stack.castShadow = true;
      bodyTilt.add(stack);
    });

    [-0.68, 0.68].forEach((sx) => {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12).rotateX(Math.PI / 2), headlightMat);
      h.position.set(sx, 1.72, 1.94);
      bodyTilt.add(h);
    });

    const bl = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 0.1), brakeMat);
    bl.position.set(0, 1.68, -1.94);
    bodyTilt.add(bl);

    beaconPivot.position.set(0, 3.0, 0.25);
    const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), beaconMat);
    barL.position.x = -0.4;
    const barR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), beaconMat);
    barR.position.x = 0.4;
    beaconPivot.add(barL, barR);
    bodyTilt.add(beaconPivot);

    nitroFlameLeft.position.set(-0.5, 1.15, -2.35);
    nitroFlameRight.position.set(0.5, 1.15, -2.35);
    exhaustTipLocal = new THREE.Vector3(0.98, 3.25, -0.78);

    const wh = attachWheels(
      root,
      [
        { x: -1.32, y: 0.78, z: 1.24, front: true, r: 0.78, w: 0.68 },
        { x: 1.32, y: 0.78, z: 1.24, front: true, r: 0.78, w: 0.68 },
        { x: -1.32, y: 0.78, z: -1.24, front: false, r: 0.78, w: 0.68 },
        { x: 1.32, y: 0.78, z: -1.24, front: false, r: 0.78, w: 0.68 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.68, 1.88);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.85, 1.22);
  } else {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 3.65), steelMat);
    chassis.position.set(0, 0.62, -0.05);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyTilt.add(chassis);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 1.85), darkTrimMat);
    bed.position.set(0, 0.88, -0.92);
    bed.castShadow = true;
    bodyTilt.add(bed);

    const railGeo = new THREE.BoxGeometry(0.14, 0.55, 1.72);
    const leftRail = new THREE.Mesh(railGeo, paintMaterial);
    leftRail.position.set(-0.88, 1.24, -0.92);
    leftRail.castShadow = true;
    const rightRail = new THREE.Mesh(railGeo, paintMaterial);
    rightRail.position.set(0.88, 1.24, -0.92);
    rightRail.castShadow = true;
    bodyTilt.add(leftRail, rightRail);

    const saltHopper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 1.4), steelMat);
    saltHopper.position.set(0, 1.26, -0.92);
    saltHopper.castShadow = true;
    bodyTilt.add(saltHopper);
    const saltHeap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.88, 0.34, 8),
      new THREE.MeshStandardMaterial({
        color: 0xd8d5ce,
        roughness: 0.88,
        normalMap: textures.snowNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
      }),
    );
    saltHeap.position.set(0, 1.64, -0.92);
    saltHeap.rotation.y = Math.PI / 8;
    bodyTilt.add(saltHeap);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.22), steelMat);
    rearBumper.position.set(0, 0.62, -1.92);
    bodyTilt.add(rearBumper);

    const blGeo = new THREE.BoxGeometry(0.36, 0.16, 0.08);
    const brakeL = new THREE.Mesh(blGeo, brakeMat);
    brakeL.position.set(-0.66, 0.86, -1.86);
    const brakeR = new THREE.Mesh(blGeo, brakeMat);
    brakeR.position.set(0.66, 0.86, -1.86);
    bodyTilt.add(brakeL, brakeR);

    nitroFlameLeft.position.set(-0.42, 0.58, -2.35);
    nitroFlameRight.position.set(0.42, 0.58, -2.35);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.68, 1.05), paintMaterial);
    hood.position.set(0, 1.08, 1.15);
    hood.castShadow = true;
    hood.receiveShadow = true;
    bodyTilt.add(hood);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 0.1), steelMat);
    grille.position.set(0, 1.08, 1.67);
    bodyTilt.add(grille);

    const hlGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 12);
    hlGeo.rotateX(Math.PI / 2);
    [-0.68, 0.68].forEach((sx) => {
      const h = new THREE.Mesh(hlGeo, headlightMat);
      h.position.set(sx, 1.12, 1.68);
      bodyTilt.add(h);
    });

    const cabBase = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.92, 1.28), paintMaterial);
    cabBase.position.set(0, 1.38, 0.25);
    cabBase.castShadow = true;
    bodyTilt.add(cabBase);

    const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.68, 1.14), paintMaterial);
    cabTop.position.set(0, 2.02, 0.18);
    cabTop.castShadow = true;
    bodyTilt.add(cabTop);

    const cabCap = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 1.22), creamMat);
    cabCap.position.set(0, 2.4, 0.18);
    bodyTilt.add(cabCap);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.08), glassMat);
    windshield.position.set(0, 1.98, 0.74);
    windshield.rotation.x = -0.14;
    bodyTilt.add(windshield);

    const sideWinGeo = new THREE.BoxGeometry(0.08, 0.44, 0.82);
    const winL = new THREE.Mesh(sideWinGeo, glassMat);
    winL.position.set(-0.87, 1.98, 0.18);
    const winR = new THREE.Mesh(sideWinGeo, glassMat);
    winR.position.set(0.87, 1.98, 0.18);
    bodyTilt.add(winL, winR);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 10), chromeMat);
    exhaust.position.set(0.95, 2.02, -0.25);
    exhaust.castShadow = true;
    bodyTilt.add(exhaust);

    const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.26), steelMat);
    beaconBar.position.set(0, 2.52, 0.22);
    bodyTilt.add(beaconBar);

    beaconPivot.position.set(0, 2.66, 0.22);
    const domeL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), beaconMat);
    domeL.position.x = -0.36;
    const domeR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), beaconMat);
    domeR.position.x = 0.36;
    beaconPivot.add(domeL, domeR, new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.12), chromeMat));
    bodyTilt.add(beaconPivot);

    const wh = attachWheels(
      root,
      [
        { x: -0.96, y: 0.5, z: 1.05, front: true, r: 0.5, w: 0.42 },
        { x: 0.96, y: 0.5, z: 1.05, front: true, r: 0.5, w: 0.42 },
        { x: -0.96, y: 0.5, z: -1.15, front: false, r: 0.5, w: 0.42 },
        { x: 0.96, y: 0.5, z: -1.15, front: false, r: 0.5, w: 0.42 },
      ],
      rubberMat,
      rimAlloyMat,
      chromeMat,
    );
    // Heavy-duty black/chrome plow pickup truck (matching reference photo!)
    const frontChromeBumper = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.34, 0.34), chromeMat);
    frontChromeBumper.position.set(0, 0.72, 1.72);
    frontChromeBumper.castShadow = true;
    bodyTilt.add(frontChromeBumper);

    // 5 glowing amber cab roof clearance lights
    [-0.58, -0.29, 0, 0.29, 0.58].forEach((cx) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), beaconMat);
      m.position.set(cx, 2.5, 0.62);
      bodyTilt.add(m);
    });

    // Plow-mounted halogen work floodlights + amber corner blinkers
    const podBracket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.1), steelMat);
    podBracket.position.set(0, 1.56, 1.88);
    bodyTilt.add(podBracket);
    [-0.54, 0.54].forEach((px) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.14), headlightMat);
      pod.position.set(px, 1.62, 1.9);
      bodyTilt.add(pod);
      const amber = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.14), beaconMat);
      amber.position.set(px * 1.32, 1.62, 1.9);
      bodyTilt.add(amber);
    });

    frontWheels = wh.frontWheels;
    wheelRollMeshes = wh.wheelRollMeshes;
    applyWheelTune = wh.applyWheelTune;

    bladePivot.position.set(0, 0.56, 1.72);
    bodyTilt.add(bladePivot);
    bladeMeshGroup = makeCurvedBlade(bladePivot, textures, paintMaterial, steelMat, chromeMat, 0.78, 1.0);
  }

  const setBladeWidth = (widthMeters: number) => {
    bladeMeshGroup.scale.set(widthMeters, 1, 1);
  };
  const setPaintColor = (hex: number) => {
    paintMaterial.color.setHex(hex);
    darkTrimMat.color.setHex(hex).multiplyScalar(0.66);
  };
  setBladeWidth(3.2);

  const applyTune = (tune: CarTuneConfig) => {
    baseBodyY = tune.rideHeight;
    bodyTilt.position.y = tune.rideHeight;
    applyWheelTune(tune);
  };

  return {
    root,
    bodyTilt,
    bladePivot,
    bladeMeshGroup,
    frontWheels,
    wheelRollMeshes,
    beaconPivot,
    brakeMat,
    nitroFlameLeft,
    nitroFlameRight,
    headlightBeam,
    exhaustTipLocal,
    bladeTipLocal: new THREE.Vector3(0, 0.45, 2.5),
    paintMaterial,
    baseBodyY,
    setBladeWidth,
    setPaintColor,
    applyTune,
  };
}

// Sculpted Open-World 3D Island with micro-detail PBR roughness & normal maps
export function buildIslandTerrain(textures: ProceduralTextures): THREE.Mesh {
  const segs = 148;
  const geo = new THREE.PlaneGeometry(WORLD_HALF * 2 + 48, WORLD_HALF * 2 + 48, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  // Natural grounded photorealistic alpine-coastal palette (no oversaturated cartoon greens!)
  const deepWater = new THREE.Color(0x0d3654);
  const shallowTurq = new THREE.Color(0x1f6d7d);
  const sandCol = new THREE.Color(0xc7ad82);
  const desertCol = new THREE.Color(0xb2874b);
  const mudCol = new THREE.Color(0x5b442d);
  const mudWetCol = new THREE.Color(0x3a2b1d);
  const grassCol = new THREE.Color(0x4a5e35);
  const grassDry = new THREE.Color(0x696c3e);
  const snowCol = new THREE.Color(0xdbe3ee);
  const rockCol = new THREE.Color(0x4c535c);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const m = sampleIslandMask(x, z);
    const bio = getBiome(x, z);
    const onRoad = isOnRoad(x, z);

    let y = -1.6;
    if (m <= 0.14) {
      y = -1.5;
      c.copy(deepWater);
    } else if (m <= 0.24) {
      const t = (m - 0.14) / 0.1;
      y = THREE.MathUtils.lerp(-1.2, -0.18, t);
      c.copy(deepWater).lerp(shallowTurq, t);
    } else {
      const bump = Math.sin(x * 0.11) * Math.cos(z * 0.095) * 0.48 + Math.cos((x - z) * 0.065) * 0.36;
      if (bio === 'desert') {
        const duneH = Math.max(0, Math.sin(z * 0.09 + x * 0.06) * 2.1 + (Math.abs(x + 132) < 16 ? 2.2 : 0.7));
        y = onRoad ? -0.02 : 0.12 + duneH;
        c.copy(desertCol).lerp(sandCol, Math.min(1, Math.max(0, (y - 0.4) * 0.22)));
      } else if (bio === 'mud') {
        y = onRoad ? -0.02 : 0.08 + Math.max(0, bump * 0.28);
        c.copy(mudCol).lerp(mudWetCol, THREE.MathUtils.clamp(0.45 + Math.sin(x * 0.18 + z * 0.14) * 0.45, 0, 1));
      } else if (bio === 'sand') {
        y = onRoad ? -0.02 : 0.06;
        c.copy(sandCol);
      } else if (bio === 'snow') {
        y = onRoad ? -0.02 : 0.14 + Math.max(0, bump * 0.55);
        c.copy(snowCol);
      } else if (bio === 'mountain') {
        y = onRoad ? -0.02 : 1.4 + (m - 0.6) * 5.2;
        c.copy(rockCol).lerp(snowCol, y > 2.2 ? 0.62 : 0.08);
      } else {
        y = onRoad ? -0.02 : 0.08 + (Math.abs(x - 18) < 36 && Math.abs(z) < 26 ? 0 : Math.max(0, bump * 0.45));
        c.copy(grassCol).lerp(grassDry, THREE.MathUtils.clamp(0.45 + bump * 0.45, 0, 1));
      }
      // Subtle organic dirt speckle near coastlines
      if (!onRoad && m < 0.31) c.lerp(sandCol, (0.31 - m) * 5);
    }

    pos.setY(i, y);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.terrainRoughness,
    roughness: 0.94,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildBridgeMeshes(bridges: BridgeDef[], textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    normalMap: textures.roadAsphaltNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.roadAsphaltRoughness,
    roughness: 0.88,
    metalness: 0.08,
    envMapIntensity: 1.45,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xaab4bf,
    roughness: 0.42,
    roughnessMap: textures.metalBrushedRoughness,
    normalMap: textures.metalBrushedNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd96818,
    roughness: 0.48,
    metalness: 0.12,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0x586069,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.92,
  });

  for (const b of bridges) {
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const cx = (b.x1 + b.x2) * 0.5;
    const cz = (b.z1 + b.z2) * 0.5;

    const span = new THREE.Group();
    span.position.set(cx, 0, cz);
    span.rotation.y = angle;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(b.halfWidth * 2 + 1.0, 0.36, len + 2.0), deckMat);
    deck.position.y = -0.18;
    deck.receiveShadow = true;
    deck.castShadow = true;
    span.add(deck);

    [-1, 1].forEach((side) => {
      const rx = side * (b.halfWidth + 0.38);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, len), railMat);
      rail.position.set(rx, 0.36, 0);
      rail.castShadow = true;
      span.add(rail);

      const postCount = Math.max(3, Math.floor(len / 7));
      for (let i = 0; i <= postCount; i++) {
        const pz = -len * 0.5 + (i / postCount) * len;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.94, 0.36), accentMat);
        post.position.set(rx, 0.45, pz);
        span.add(post);
      }
    });

    const pierCount = Math.max(2, Math.floor(len / 12));
    for (let i = 1; i < pierCount; i++) {
      const pz = -len * 0.5 + (i / pierCount) * len;
      [-1, 1].forEach((side) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.2, 8), pierMat);
        pier.position.set(side * (b.halfWidth * 0.7), -1.35, pz);
        span.add(pier);
      });
    }

    g.add(span);
  }
  return g;
}

export function buildRoadFoundationMeshes(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  // Wet weathered asphalt catching low golden-hour reflections & headlights!
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    normalMap: textures.roadAsphaltNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.roadAsphaltRoughness,
    roughness: 0.92,
    metalness: 0.1,
    envMapIntensity: 1.55,
  });
  const sandTrackMat = new THREE.MeshStandardMaterial({
    color: 0xc29e65,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.95,
    metalness: 0.02,
  });
  const mudTrackMat = new THREE.MeshStandardMaterial({
    color: 0x4d3825,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.72,
    metalness: 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2aa,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe8e4dc,
    roughness: 0.75,
    metalness: 0.05,
  });
  const edgeLightMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });

  const addRoadRect = (cx: number, cz: number, widthX: number, lengthZ: number, withCurb = false) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(widthX, 0.24, lengthZ), roadMat);
    slab.position.set(cx, -0.1, cz);
    slab.receiveShadow = true;
    g.add(slab);
    if (withCurb) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(widthX + 0.55, 0.14, lengthZ + 0.55), curbMat);
      curb.position.set(cx, -0.17, cz);
      curb.receiveShadow = true;
      g.add(curb);
    }
  };

  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    halfWidth: number,
    surface: 'asphalt' | 'sand' | 'mud',
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) + halfWidth * 0.9;
    const angle = Math.atan2(dx, dz);
    const mat = surface === 'sand' ? sandTrackMat : surface === 'mud' ? mudTrackMat : roadMat;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2, 0.24, len), mat);
    slab.position.set((x1 + x2) * 0.5, -0.1, (z1 + z2) * 0.5);
    slab.rotation.y = angle;
    slab.receiveShadow = true;
    g.add(slab);
    if (surface === 'asphalt') {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 0.5, 0.14, len + 0.3), curbMat);
      curb.position.set((x1 + x2) * 0.5, -0.17, (z1 + z2) * 0.5);
      curb.rotation.y = angle;
      curb.receiveShadow = true;
      g.add(curb);
    }
  };

  // Continuous N-S Spine Road (-2, from North Peaks -96 to Harbor Bay 84)
  addRoadRect(-2, -6, 8.2, 182, true);
  // Central Town grid
  addRoadRect(18, 0, 7.4, 45, true);
  addRoadRect(40, 0, 7.2, 45, true);
  addRoadRect(19, -18, 50, 7.4, true);
  addRoadRect(19, 0, 50, 7.4, true);
  addRoadRect(19, 18, 50, 7.4, true);
  // Central -> East Village connector + East Village grid
  addRoadRect(63, 4, 52, 7.4, true);
  addRoadRect(64, 6, 6.8, 40, true);
  addRoadRect(84, 6, 7.2, 40, true);
  addRoadRect(74, -10, 28, 6.8, true);
  addRoadRect(74, 22, 28, 6.8, true);
  // West Coast long Desert Highway
  addRoadRect(-86, 2, 8.0, 222, true);
  addRoadRect(-90, -38, 16, 7.2, true);
  addRoadRect(-90, 36, 16, 7.2, true);
  // South Harbor Bay avenues
  addRoadRect(10, 82, 48, 8.0, true);
  addRoadRect(10, 100, 48, 7.0, true);
  addRoadRect(-6, 90, 7.6, 28, true);
  addRoadRect(18, 90, 7.2, 28, true);
  // North Peaks Alpine Village loop
  addRoadRect(18, -96, 56, 8.0, true);
  addRoadRect(18, -114, 56, 7.2, true);
  addRoadRect(20, -105, 7.2, 28, true);
  addRoadRect(42, -105, 7.2, 28, true);

  // Coastal Airstrip wide runway + connector apron
  const rW = AIRSTRIP_RECT.maxX - AIRSTRIP_RECT.minX;
  const rD = AIRSTRIP_RECT.maxZ - AIRSTRIP_RECT.minZ;
  const rCx = (AIRSTRIP_RECT.minX + AIRSTRIP_RECT.maxX) * 0.5;
  const rCz = (AIRSTRIP_RECT.minZ + AIRSTRIP_RECT.maxZ) * 0.5;
  addRoadRect(rCx, rCz, rW, rD, true);
  addRoadRect(98, 82, 56, 8.0, true);
  addRoadRect(76, 91, 8.0, 22, true);
  addRoadRect(122, 87, 7.6, 14, true);

  // Runway centerline dashes & threshold zebra markings
  for (let x = AIRSTRIP_RECT.minX + 7; x < AIRSTRIP_RECT.maxX - 7; x += 6) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.42), stripeMat);
    dash.position.set(x, 0.03, rCz);
    g.add(dash);
  }
  [AIRSTRIP_RECT.minX + 3, AIRSTRIP_RECT.maxX - 3].forEach((tx) => {
    for (let i = -2; i <= 2; i++) {
      const zBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.85), stripeMat);
      zBar.position.set(tx, 0.03, rCz + i * 2.1);
      g.add(zBar);
    }
  });
  // Runway edge guide lights
  for (let x = AIRSTRIP_RECT.minX + 6; x <= AIRSTRIP_RECT.maxX - 6; x += 14) {
    [-1, 1].forEach((side) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), edgeLightMat);
      lamp.position.set(x, 0.16, rCz + side * (rD * 0.5 + 0.35));
      g.add(lamp);
    });
  }

  // Angled Alpine Switchback Pass, Sunset Oasis Loop & Coastal Mud Trail segments
  for (const seg of CUSTOM_ROAD_SEGMENTS) {
    addRoadSegment(seg.x1, seg.z1, seg.x2, seg.z2, seg.halfWidth, seg.surface);
  }

  return g;
}

export function buildWindTurbine(x: number, z: number, rotY: number, textures: ProceduralTextures): TurbineRig {
  const root = new THREE.Group();
  root.position.set(x, 1.5, z);
  root.rotation.y = rotY;

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    roughness: 0.52,
    roughnessMap: textures.metalBrushedRoughness,
    metalness: 0.34,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd96818, roughness: 0.48, metalness: 0.14 });

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.58, 12, 12), whiteMat);
  tower.position.y = 6;
  tower.castShadow = true;
  tower.receiveShadow = true;
  root.add(tower);

  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 1.9), whiteMat);
  nacelle.position.set(0, 12.1, 0.2);
  root.add(nacelle);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 12).rotateX(Math.PI / 2), accentMat);
  nose.position.set(0, 12.1, 1.38);
  root.add(nose);

  const rotor = new THREE.Group();
  rotor.position.set(0, 12.1, 1.15);
  root.add(rotor);

  const bladeGeo = new THREE.BoxGeometry(0.32, 5.2, 0.1);
  bladeGeo.translate(0, 2.6, 0);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, whiteMat);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    blade.castShadow = true;
    rotor.add(blade);
  }

  return { root, rotor, speed: 1.1 + ((Math.abs(x + z) * 0.13) % 0.7) };
}

export function buildLighthouseIslet(x: number, z: number, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xdcd7cd,
    roughness: 0.78,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xc95a14, roughness: 0.65, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0be,
    emissive: 0xffb84d,
    emissiveIntensity: 3.4,
  });
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.8, 0.8, 12),
    new THREE.MeshStandardMaterial({
      color: 0x5c646d,
      roughness: 0.94,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
    }),
  );
  base.position.y = 0.4;
  g.add(base);

  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.25, 2.4, 12), whiteMat);
  t1.position.y = 2.0;
  t1.castShadow = true;
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.0, 1.8, 12), orangeMat);
  t2.position.y = 4.1;
  t2.castShadow = true;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.95, 12), glassMat);
  lantern.position.y = 5.45;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.95, 12), orangeMat);
  cap.position.y = 6.35;

  g.add(t1, t2, lantern, cap);
  return g;
}

export function buildAlpineMountains(mountains: MountainDef[], textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x4c555f,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.terrainRoughness,
    roughness: 0.95,
    metalness: 0.05,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe3e9f2,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: textures.snowRoughness,
    roughness: 0.78,
  });

  for (const m of mountains) {
    const peakGeo = new THREE.ConeGeometry(m.r, m.h, 11);
    const peak = new THREE.Mesh(peakGeo, rockMat);
    peak.position.set(m.x, m.h * 0.44 - 0.5, m.z);
    peak.rotation.y = m.rot;
    peak.castShadow = true;
    peak.receiveShadow = true;
    group.add(peak);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(m.r * 0.49, m.h * 0.49, 11), snowMat);
    cap.position.set(m.x, m.h * 0.7 - 0.5, m.z);
    cap.rotation.y = m.rot;
    cap.receiveShadow = true;
    group.add(cap);
  }
  return group;
}

export function buildChalet(
  def: BuildingDef,
  textures: ProceduralTextures,
): { group: THREE.Group; chimneyTop: THREE.Vector3 } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotY;

  // Ground contact AO shadow skirt so every building anchors firmly into the snow/ground
  const aoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(def.w + 3.4, def.d + 3.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.y = 0.03;
  group.add(aoPlane);

  // Weathered concrete/stone plinth foundation
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x8e9298,
    map: textures.concreteAlbedo,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.concreteRoughness,
    roughness: 0.94,
    metalness: 0.04,
  });

  // Style-specific ultra-realistic PBR facade materials
  const isWood = def.style === 'lodge' || def.style === 'cottage';
  const isBrick = def.style === 'bakery';
  const wallMat = isBrick
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(def.wallColor).lerp(new THREE.Color(0xc88d74), 0.35),
        map: textures.brickAlbedo,
        normalMap: textures.brickNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: textures.brickRoughness,
        roughness: 0.9,
        metalness: 0.02,
      })
    : isWood
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(def.wallColor).multiplyScalar(0.92),
          map: textures.chaletWood,
          normalMap: textures.chaletWoodNormal,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: textures.chaletWoodRoughness,
          roughness: 0.86,
          metalness: 0.03,
        })
      : new THREE.MeshStandardMaterial({
          color: new THREE.Color(def.wallColor).lerp(new THREE.Color(0xa6a8a5), 0.35),
          map: textures.concreteAlbedo,
          normalMap: textures.concreteNormal,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughnessMap: textures.concreteRoughness,
          roughness: 0.92,
          metalness: 0.05,
        });

  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xb8765e,
    map: textures.brickAlbedo,
    normalMap: textures.brickNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.brickRoughness,
    roughness: 0.91,
  });

  // Tiled pitched roof with normal/roughness relief
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.roofColor).lerp(new THREE.Color(0x6e6059), 0.25),
    map: textures.roofTileAlbedo,
    normalMap: textures.roofTileNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.roofTileRoughness,
    roughness: 0.78,
    metalness: 0.14,
  });

  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: textures.snowRoughness,
    roughness: 0.72,
    metalness: 0.04,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b281c,
    normalMap: textures.chaletWoodNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.84,
  });
  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5d3620,
    map: textures.chaletWood,
    normalMap: textures.chaletWoodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.chaletWoodRoughness,
    roughness: 0.72,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262d34,
    roughness: 0.44,
    roughnessMap: textures.metalBrushedRoughness,
    normalMap: textures.metalBrushedNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4d,
    roughness: 0.32,
    metalness: 0.9,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: def.awningColor,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.82,
  });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd58f,
    emissive: 0xff9226,
    emissiveIntensity: 1.85,
    roughness: 0.55,
  });
  // Reflective architectural window glass with clearcoat
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x344a5e,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.56,
    envMapIntensity: 1.9,
  });

  // Foundation plinth + chamfered drip sill
  const plinthH = 0.7;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.36, plinthH, def.d + 0.36), stoneMat);
  plinth.position.y = plinthH * 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const sillBand = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.46, 0.1, def.d + 0.46), stoneMat);
  sillBand.position.y = plinthH + 0.03;
  sillBand.castShadow = true;
  sillBand.receiveShadow = true;
  group.add(sillBand);

  // Main house wall volume
  const bodyH = def.h - plinthH;
  const body = new THREE.Mesh(new THREE.BoxGeometry(def.w, bodyH, def.d), wallMat);
  body.position.y = plinthH + bodyH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Lower brick wainscot trim on wood cottages/lodges for grounded architectural layering
  if (isWood) {
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.1, 0.85, def.d + 0.1), brickMat);
    wainscot.position.y = plinthH + 0.425;
    wainscot.receiveShadow = true;
    group.add(wainscot);
  }

  // Corner pilasters for clean edge definition
  const pilasterGeo = new THREE.BoxGeometry(0.26, bodyH + 0.04, 0.26);
  const pilMat = isWood ? trimMat : stoneMat;
  const cxOff = def.w * 0.5 - 0.04;
  const czOff = def.d * 0.5 - 0.04;
  [
    [-cxOff, -czOff],
    [cxOff, -czOff],
    [-cxOff, czOff],
    [cxOff, czOff],
  ].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(pilasterGeo, pilMat);
    pil.position.set(px, plinthH + bodyH * 0.5, pz);
    pil.castShadow = true;
    pil.receiveShadow = true;
    group.add(pil);
  });

  // Upper cornice / frieze belt beneath eaves
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.26, 0.18, def.d + 0.26), trimMat);
  cornice.position.y = def.h - 0.05;
  cornice.receiveShadow = true;
  group.add(cornice);

  // Gable triangle wall infills (front & back)
  const roofH = def.style === 'lodge' ? 2.5 : def.style === 'garage' ? 1.65 : 2.15;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-def.w * 0.5, 0);
  gableShape.lineTo(0, roofH - 0.06);
  gableShape.lineTo(def.w * 0.5, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: def.d, bevelEnabled: false });
  gableGeo.translate(0, 0, -def.d * 0.5);
  const gableMesh = new THREE.Mesh(gableGeo, wallMat);
  gableMesh.position.y = def.h - 0.02;
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  group.add(gableMesh);

  // Pitched tiled roof shell with proper overhang
  const overhangX = def.w * 0.63;
  const roofDepth = def.d + 1.05;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-overhangX, -0.08);
  roofShape.lineTo(0, roofH + 0.18);
  roofShape.lineTo(overhangX, -0.08);
  roofShape.lineTo(overhangX - 0.24, -0.22);
  roofShape.lineTo(0, roofH - 0.08);
  roofShape.lineTo(-overhangX + 0.24, -0.22);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: roofDepth, bevelEnabled: false });
  roofGeo.translate(0, 0, -roofDepth * 0.5);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = def.h + 0.02;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Roof ridge cap beam + metallic eaves gutters & downspouts
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, roofDepth + 0.12), darkMetalMat);
  ridgeCap.position.set(0, def.h + roofH + 0.22, 0);
  ridgeCap.castShadow = true;
  group.add(ridgeCap);

  [-1, 1].forEach((side) => {
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, roofDepth + 0.06), darkMetalMat);
    gutter.position.set(side * (overhangX + 0.02), def.h - 0.12, 0);
    group.add(gutter);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, def.h - 0.12, 8), darkMetalMat);
    pipe.position.set(side * (def.w * 0.5 + 0.12), (def.h - 0.12) * 0.5, def.d * 0.5 - 0.22);
    pipe.castShadow = true;
    group.add(pipe);
  });

  // Natural snow drift sitting on northern / alpine pitched roofs
  if (def.z < 36) {
    const sShape = new THREE.Shape();
    sShape.moveTo(-overhangX - 0.02, -0.02);
    sShape.lineTo(-overhangX - 0.02, 0.16);
    sShape.lineTo(0, roofH + 0.34);
    sShape.lineTo(overhangX + 0.02, 0.16);
    sShape.lineTo(overhangX + 0.02, -0.02);
    sShape.lineTo(0, roofH + 0.12);
    sShape.closePath();
    const sGeo = new THREE.ExtrudeGeometry(sShape, { depth: roofDepth + 0.08, bevelEnabled: false });
    sGeo.translate(0, 0, -(roofDepth + 0.08) * 0.5);
    const sCap = new THREE.Mesh(sGeo, snowRoofMat);
    sCap.position.y = def.h + 0.06;
    sCap.receiveShadow = true;
    group.add(sCap);
  }

  // Concrete front steps & timber stoop
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.3), stoneMat);
  step1.position.set(0, 0.12, def.d * 0.5 + 0.72);
  step1.castShadow = true;
  step1.receiveShadow = true;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 0.88), stoneMat);
  step2.position.set(0, 0.38, def.d * 0.5 + 0.48);
  step2.castShadow = true;
  step2.receiveShadow = true;
  group.add(step2);

  // Recessed paneled wooden door (or roll-up steel garage door for 'garage' style)
  if (def.style === 'garage') {
    const gFrame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.3, 0.22), trimMat);
    gFrame.position.set(0, plinthH + 1.12, def.d * 0.5 + 0.02);
    group.add(gFrame);
    const gPanel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.05, 0.12), darkMetalMat);
    gPanel.position.set(0, plinthH + 1.04, def.d * 0.5 + 0.06);
    group.add(gPanel);
    for (let r = 0; r < 4; r++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.06, 0.15), stoneMat);
      slat.position.set(0, plinthH + 0.36 + r * 0.45, def.d * 0.5 + 0.08);
      group.add(slat);
    }
  } else {
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.08, 0.2), trimMat);
    doorFrame.position.set(0, plinthH + 1.04, def.d * 0.5 + 0.03);
    group.add(doorFrame);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.94, 0.16), doorWoodMat);
    doorPanel.position.set(0, plinthH + 0.98, def.d * 0.5 + 0.05);
    group.add(doorPanel);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.18), glassMat);
    doorGlass.position.set(0, plinthH + 1.46, def.d * 0.5 + 0.06);
    group.add(doorGlass);
    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.06), winGlowMat);
    doorGlow.position.set(0, plinthH + 1.46, def.d * 0.5 + 0.03);
    group.add(doorGlow);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
    handle.position.set(0.36, plinthH + 0.94, def.d * 0.5 + 0.16);
    group.add(handle);
  }

  // Porch awning with timber support posts & warm wall sconces
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.18), awningMat);
  awning.position.set(0, plinthH + 2.32, def.d * 0.5 + 0.56);
  awning.rotation.x = 0.24;
  awning.castShadow = true;
  group.add(awning);

  [-1.08, 1.08].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, 0.14), trimMat);
    post.position.set(px, plinthH + 1.05, def.d * 0.5 + 0.96);
    post.castShadow = true;
    group.add(post);

    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), winGlowMat);
    sconce.position.set(px * 0.85, plinthH + 1.72, def.d * 0.5 + 0.14);
    group.add(sconce);
  });

  // Recessed PBR reflective glass windows with sills, casings, warm interior glow & mullions
  const addWindow = (x: number, y: number, z: number, ry: number, w = 1.12, h = 1.16) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = ry;

    // Outer casing
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.22, 0.16), trimMat));
    // Projecting stone sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.1, 0.28), stoneMat);
    sill.position.set(0, -h * 0.5 - 0.12, 0.08);
    wg.add(sill);
    // Warm interior room glow behind glass
    const interior = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.06), winGlowMat);
    interior.position.z = 0.03;
    wg.add(interior);
    // Reflective clearcoat glass pane
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), glassMat);
    pane.position.z = 0.095;
    wg.add(pane);
    // Vertical & horizontal mullions
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.02, 0.12), trimMat);
    mullV.position.z = 0.08;
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.06, 0.12), trimMat);
    mullH.position.set(0, 0.06, 0.08);
    wg.add(mullV, mullH);
    group.add(wg);
  };

  const winY = plinthH + Math.min(1.55, bodyH * 0.52);
  if (def.style !== 'garage') {
    addWindow(-def.w * 0.3, winY, def.d * 0.5 + 0.02, 0);
    addWindow(def.w * 0.3, winY, def.d * 0.5 + 0.02, 0);
  }
  addWindow(-def.w * 0.28, winY, -def.d * 0.5 - 0.02, Math.PI);
  addWindow(def.w * 0.28, winY, -def.d * 0.5 - 0.02, Math.PI);
  // Side facade windows
  addWindow(def.w * 0.5 + 0.02, winY, 0, Math.PI * 0.5, 1.06, 1.1);
  addWindow(-def.w * 0.5 - 0.02, winY, 0, -Math.PI * 0.5, 1.06, 1.1);
  // Cozy circular attic gable window on taller lodges & cottages
  if (roofH > 1.9) {
    addWindow(0, def.h + roofH * 0.42, def.d * 0.5 + 0.02, 0, 0.72, 0.76);
  }

  // Masonry brick chimney with concrete cap & metal flue pipe
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.76), brickMat);
  chim.position.set(def.w * 0.26, def.h + roofH * 0.58, -def.d * 0.15);
  chim.castShadow = true;
  chim.receiveShadow = true;
  group.add(chim);

  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), stoneMat);
  chimCap.position.set(def.w * 0.26, def.h + roofH * 0.58 + 1.0, -def.d * 0.15);
  chimCap.castShadow = true;
  group.add(chimCap);

  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.34, 10), darkMetalMat);
  flue.position.set(def.w * 0.26, def.h + roofH * 0.58 + 1.2, -def.d * 0.15);
  group.add(flue);

  const localChim = new THREE.Vector3(def.w * 0.26, def.h + roofH * 0.58 + 1.4, -def.d * 0.15);
  localChim.applyAxisAngle(new THREE.Vector3(0, 1, 0), def.rotY);
  localChim.add(new THREE.Vector3(def.x, 0, def.z));

  return { group, chimneyTop: localChim };
}

export function buildTownCenterGazebo(x: number, z: number, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x626b75,
    roughness: 0.9,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c26, roughness: 0.88 });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe3e9f2,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: textures.snowRoughness,
    roughness: 0.74,
  });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e4033, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc857,
    emissive: 0xff9b21,
    emissiveIntensity: 2.6,
    metalness: 0.7,
    roughness: 0.2,
  });

  const island = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 20), stoneMat);
  island.position.y = 0.15;
  island.receiveShadow = true;
  g.add(island);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.3, 8), woodMat);
  trunk.position.y = 0.9;
  g.add(trunk);

  [
    { y: 1.9, r: 1.9, h: 1.9 },
    { y: 3.1, r: 1.45, h: 1.65 },
    { y: 4.1, r: 0.95, h: 1.35 },
  ].forEach((t, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 10), pineMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.4;
    cone.castShadow = true;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.9, t.h * 0.4, 10), snowMat);
    cap.position.y = t.y + t.h * 0.28;
    g.add(cap);
  });

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
  star.position.y = 5.05;
  g.add(star);
  return g;
}

function mergeSimpleBufferGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    uvs.set(uv.array as Float32Array, vOffset * 2);
    if (g.index) {
      const idx = g.index.array;
      for (let k = 0; k < idx.length; k++) {
        indices[iOffset + k] = idx[k] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let k = 0; k < pos.count; k++) {
        indices[iOffset + k] = k + vOffset;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function applyFoliageWindShader(
  material: THREE.MeshStandardMaterial,
  windUniform: { value: number },
  swayAmp: number,
  cacheKey: string,
): void {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>\nuniform float uWindTime;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
      #ifdef USE_INSTANCING
        instOrigin = instanceMatrix * instOrigin;
      #endif
      float windPhase = instOrigin.x * 0.21 + instOrigin.z * 0.17;
      float tipWeight = clamp(length(position.xz) * 0.58, 0.0, 1.0);
      float gust = sin(uWindTime * 1.45 + windPhase) * 0.65
                 + sin(uWindTime * 2.85 + windPhase * 1.7 + position.x * 0.9) * 0.35;
      transformed.x += gust * ${swayAmp.toFixed(3)} * tipWeight;
      transformed.z += cos(uWindTime * 1.15 + windPhase * 1.3) * ${(swayAmp * 0.65).toFixed(3)} * tipWeight;
      transformed.y += sin(uWindTime * 2.25 + windPhase + position.z * 0.7) * ${(swayAmp * 0.22).toFixed(3)} * tipWeight;`,
    );
  };
}

function createPineBoughClusterGeo(radius: number, droop: number, cards: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < cards; i++) {
    const angle = (i / cards) * Math.PI * 2 + (i % 2) * 0.25;
    const cardW = radius * 0.92;
    const cardL = radius * 1.08;
    const p = new THREE.PlaneGeometry(cardW, cardL, 2, 3);
    // Lay card flat with attachment stem at (0,0,0) extending along +Z
    p.rotateX(-Math.PI / 2);
    p.translate(0, 0, cardL * 0.44);
    const pos = p.attributes.position as THREE.BufferAttribute;
    const norm = p.attributes.normal as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const z = pos.getZ(v);
      const t = Math.max(0, Math.min(1, z / cardL));
      const x = pos.getX(v);
      // Graceful downward conifer arch + slight cup
      const y = -t * t * droop + Math.abs(x) * 0.06;
      pos.setY(v, y);
      // Soft upward-wrapped normal so sunlight wraps naturally through pine needles
      norm.setXYZ(v, Math.sin(angle) * 0.25, 0.92, Math.cos(angle) * 0.25);
    }
    p.rotateX(0.08 + (i % 2) * 0.06);
    p.rotateY(angle);
    parts.push(p);
  }
  return mergeSimpleBufferGeometries(parts);
}

export function buildPineInstancedMeshes(
  positions: { x: number; z: number; scale: number; rot: number }[],
  textures: ProceduralTextures,
): WindFoliageHandle {
  const group = new THREE.Group();
  const windUniform = { value: 0 };
  const count = positions.length;
  if (count === 0) {
    return { group, updateWind: () => {} };
  }

  // Tapered bark trunk + flared root collar + inner radiating branch stubs (1 merged instanced draw call)
  const trunkParts: THREE.BufferGeometry[] = [];
  const mainTrunk = new THREE.CylinderGeometry(0.11, 0.34, 4.15, 9);
  mainTrunk.translate(0, 2.05, 0);
  trunkParts.push(mainTrunk);

  const rootFlare = new THREE.CylinderGeometry(0.32, 0.5, 0.55, 8);
  rootFlare.translate(0, 0.26, 0);
  trunkParts.push(rootFlare);

  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2;
    const limb = new THREE.CylinderGeometry(0.035, 0.075, 1.15, 6);
    limb.rotateZ(-1.05);
    limb.rotateY(ba);
    limb.translate(Math.cos(ba) * 0.48, 1.45 + (b % 3) * 0.65, -Math.sin(ba) * 0.48);
    trunkParts.push(limb);
  }
  const trunkGeo = mergeSimpleBufferGeometries(trunkParts);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkAlbedo,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.barkRoughness,
    roughness: 0.94,
    metalness: 0.02,
  });

  // Layered feathered alpha-tested pine branch cards with vertex wind sway
  const lowerGeo = createPineBoughClusterGeo(2.05, 0.72, 6);
  const midGeo = createPineBoughClusterGeo(1.58, 0.56, 6);
  const topGeo = createPineBoughClusterGeo(1.02, 0.38, 5);

  const boughMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pineBranchMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.02,
  });
  applyFoliageWindShader(boughMat, windUniform, 0.16, 'pine-bough-wind-v1');

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const boughsLower = new THREE.InstancedMesh(lowerGeo, boughMat, count);
  const boughsMid = new THREE.InstancedMesh(midGeo, boughMat, count);
  const boughsTop = new THREE.InstancedMesh(topGeo, boughMat, count);

  trunks.castShadow = true;
  trunks.receiveShadow = true;
  boughsLower.castShadow = true;
  boughsLower.receiveShadow = true;
  boughsMid.castShadow = true;
  boughsMid.receiveShadow = true;
  boughsTop.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const p = positions[i];
    const isSnowy = p.z < -38;

    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 1.85 * p.scale, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    boughsLower.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 2.85 * p.scale, p.z);
    dummy.rotation.set(0, p.rot + 0.52, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    boughsMid.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 3.78 * p.scale, p.z);
    dummy.rotation.set(0, p.rot + 1.05, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    boughsTop.setMatrixAt(i, dummy.matrix);

    const shade = 0.78 + ((i * 29) % 100) / 360;
    if (isSnowy) {
      color.setRGB(0.68 * shade, 0.79 * shade, 0.76 * shade);
      boughsLower.setColorAt(i, color);
      color.setRGB(0.78 * shade, 0.87 * shade, 0.85 * shade);
      boughsMid.setColorAt(i, color);
      color.setRGB(0.92, 0.96, 0.99);
      boughsTop.setColorAt(i, color);
    } else {
      color.setRGB(0.62 * shade, 0.74 * shade, 0.52 * shade);
      boughsLower.setColorAt(i, color);
      color.setRGB(0.72 * shade, 0.84 * shade, 0.58 * shade);
      boughsMid.setColorAt(i, color);
      color.setRGB(0.84 * shade, 0.92 * shade, 0.66 * shade);
      boughsTop.setColorAt(i, color);
    }
  }

  trunks.computeBoundingSphere();
  boughsLower.computeBoundingSphere();
  boughsMid.computeBoundingSphere();
  boughsTop.computeBoundingSphere();

  group.add(trunks, boughsLower, boughsMid, boughsTop);
  return {
    group,
    updateWind: (timeSec: number) => {
      windUniform.value = timeSec;
    },
  };
}

function createPalmCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 8;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2;
    const isUpper = i % 2 === 0;
    const len = isUpper ? 2.55 : 2.95;
    const wid = 1.05;
    const f = new THREE.PlaneGeometry(wid, len, 2, 5);
    f.rotateX(-Math.PI / 2);
    f.translate(0, 0, len * 0.48);
    const pos = f.attributes.position as THREE.BufferAttribute;
    const norm = f.attributes.normal as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const z = pos.getZ(v);
      const t = Math.max(0, Math.min(1, z / len));
      const arch = isUpper ? Math.sin(t * Math.PI * 0.88) * 0.68 - t * 0.3 : Math.sin(t * Math.PI * 0.72) * 0.48 - t * 0.88;
      pos.setY(v, arch);
      norm.setXYZ(v, 0, 0.94, 0.25);
    }
    f.rotateX(isUpper ? -0.22 : 0.08);
    f.rotateY(angle);
    parts.push(f);
  }
  return mergeSimpleBufferGeometries(parts);
}

export function buildPalmInstancedMeshes(
  positions: { x: number; z: number; scale: number; rot: number }[],
  textures: ProceduralTextures,
): WindFoliageHandle {
  const group = new THREE.Group();
  const windUniform = { value: 0 };
  const count = positions.length;
  if (count === 0) {
    return { group, updateWind: () => {} };
  }

  // Gently curving ringed palm trunk
  const segs = 5;
  const trunkParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < segs; s++) {
    const r0 = 0.25 - s * 0.025;
    const r1 = r0 - 0.022;
    const h = 0.82;
    const seg = new THREE.CylinderGeometry(r1, r0, h, 8);
    const lean = s * 0.085;
    seg.rotateZ(-0.04 * s);
    seg.translate(lean, s * 0.74 + 0.38, 0);
    trunkParts.push(seg);
  }
  const trunkGeo = mergeSimpleBufferGeometries(trunkParts);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xc2a88d,
    map: textures.barkAlbedo,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.barkRoughness,
    roughness: 0.93,
  });

  const crownGeo = createPalmCrownGeo();
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.palmFrondMap,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  applyFoliageWindShader(frondMat, windUniform, 0.26, 'palm-frond-wind-v1');

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const fronds = new THREE.InstancedMesh(crownGeo, frondMat, count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  fronds.castShadow = true;
  fronds.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tipLocal = new THREE.Vector3(0.42, 3.85, 0);

  for (let i = 0; i < count; i++) {
    const p = positions[i];
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const tip = tipLocal.clone().multiplyScalar(p.scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
    dummy.position.set(p.x + tip.x, tip.y, p.z + tip.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    fronds.setMatrixAt(i, dummy.matrix);

    const shade = 0.8 + ((i * 37) % 100) / 380;
    color.setRGB(0.84 * shade, 0.96 * shade, 0.72 * shade);
    fronds.setColorAt(i, color);
  }
  trunks.computeBoundingSphere();
  fronds.computeBoundingSphere();

  group.add(trunks, fronds);
  return {
    group,
    updateWind: (timeSec: number) => {
      windUniform.value = timeSec;
    },
  };
}

// Batched InstancedMesh streetlamps (4 draw calls total for the entire island!)
export function buildStreetLampsInstanced(
  positions: { x: number; z: number }[],
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  const count = positions.length;
  if (count === 0) return group;

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x242b33,
    roughness: 0.54,
    roughnessMap: textures.metalBrushedRoughness,
    metalness: 0.82,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffecc0,
    emissive: 0xffa73b,
    emissiveIntensity: 3.1,
    roughness: 0.14,
  });

  const baseGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8);
  baseGeo.translate(0, 0.225, 0);
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 3.1, 8);
  poleGeo.translate(0, 1.95, 0);
  const lanternGeo = new THREE.BoxGeometry(0.36, 0.42, 0.36);
  lanternGeo.translate(0, 3.65, 0);
  const capGeo = new THREE.ConeGeometry(0.36, 0.26, 4);
  capGeo.rotateY(Math.PI / 4);
  capGeo.translate(0, 3.98, 0);

  const bases = new THREE.InstancedMesh(baseGeo, ironMat, count);
  const poles = new THREE.InstancedMesh(poleGeo, ironMat, count);
  const lanterns = new THREE.InstancedMesh(lanternGeo, glowMat, count);
  const caps = new THREE.InstancedMesh(capGeo, ironMat, count);
  poles.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const l = positions[i];
    dummy.position.set(l.x, 0, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bases.setMatrixAt(i, dummy.matrix);
    poles.setMatrixAt(i, dummy.matrix);
    lanterns.setMatrixAt(i, dummy.matrix);
    caps.setMatrixAt(i, dummy.matrix);
  }
  bases.computeBoundingSphere();
  poles.computeBoundingSphere();
  lanterns.computeBoundingSphere();
  caps.computeBoundingSphere();

  group.add(bases, poles, lanterns, caps);
  return group;
}

export function buildFriendModel(def: FriendDef, textures: ProceduralTextures): FriendRig {
  const baseYaw = Math.atan2(def.lookAtX - def.x, def.lookAtZ - def.z);
  const root = new THREE.Group();
  root.position.set(def.x, 0, def.z);
  root.rotation.y = baseYaw;

  // Soft ground contact shadow anchor
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.25),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.56, depthWrite: false }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  root.add(sh);

  const body = new THREE.Group();
  root.add(body);

  // Realistic woven clothing & skin shaders (MeshPhysicalMaterial sheen for soft velvet skin / wool fabric)
  const skinTones = [0xe4b898, 0xd49d76, 0xebc6a8, 0xb87e58, 0xc9916d];
  const skinColor = skinTones[def.id % skinTones.length];
  const hairTones = [0x2a1f18, 0x4b3322, 0x1b1918, 0x6e4a2e, 0x3b2a1e];
  const hairColor = hairTones[(def.id * 3) % hairTones.length];

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.36,
    sheenColor: new THREE.Color(0xffbfa0),
    sheenRoughness: 0.65,
  });
  const orangeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe66c14,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffad66),
    sheenRoughness: 0.72,
    emissive: 0x3a1400,
    emissiveIntensity: 0.14,
  });
  const coatMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(def.coatColor).multiplyScalar(0.86),
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.88,
    sheen: 0.32,
    sheenColor: new THREE.Color(def.coatColor).lerp(new THREE.Color(0xffffff), 0.35),
    sheenRoughness: 0.78,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.9,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x2b2019,
    roughness: 0.66,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.84 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeee9e2, roughness: 0.2 });
  const eyeDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.14 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89d4e, metalness: 0.88, roughness: 0.3 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe3dacb, roughness: 0.82 });

  // Articulated Legs (hip pivots at y = 0.74 for natural stride swing)
  const buildLeg = (sideX: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.74, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.36, 5, 10), pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 4, 10), pantsMat);
    shin.position.y = -0.5;
    shin.castShadow = true;
    hip.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.28), bootMat);
    boot.position.set(0, -0.66, 0.05);
    boot.castShadow = true;
    hip.add(boot);

    return hip;
  };
  const legLeft = buildLeg(-0.13);
  const legRight = buildLeg(0.13);
  body.add(legLeft, legRight);

  // Sculpted Torso / Winter Parka Jacket
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.24, 12), pantsMat);
  hips.position.y = 0.78;
  hips.scale.set(1.06, 1, 0.78);
  hips.castShadow = true;
  body.add(hips);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.215, 0.56, 14), coatMat);
  torso.position.y = 1.1;
  torso.scale.set(1.12, 1, 0.78);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Waist belt with brushed brass buckle & front zipper placket
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.34), bootMat);
  belt.position.y = 0.89;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.04), brassMat);
  buckle.position.set(0, 0.89, 0.175);
  body.add(buckle);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.5, 0.03), bootMat);
  placket.position.set(0, 1.12, 0.18);
  body.add(placket);

  // Signature High-Visibility Orange Knit Scarf + fluttering tail
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.068, 10, 18), orangeMat);
  scarfRing.position.y = 1.38;
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.castShadow = true;
  body.add(scarfRing);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.42, 0.05), orangeMat);
  scarfTail.position.set(0.11, 1.18, 0.19);
  scarfTail.rotation.z = -0.18;
  scarfTail.castShadow = true;
  body.add(scarfTail);

  // Articulated Head Group (neck + oval head + nose + ears + eyes + brows + hair + knit orange beanie)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, 0);
  body.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.12, 10), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  head.position.y = 0.19;
  head.scale.set(0.92, 1.08, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.068, 6), skinMat);
  nose.rotation.x = Math.PI * 0.46;
  nose.position.set(0, 0.175, 0.16);
  headGroup.add(nose);

  [-0.145, 0.145].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.65, 1.1, 0.8);
    ear.position.set(ex, 0.185, 0.0);
    headGroup.add(ear);
  });

  // Eyes & eyebrows
  [-0.052, 0.052].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeWhiteMat);
    sclera.position.set(ex, 0.21, 0.13);
    headGroup.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeDarkMat);
    pupil.position.set(ex, 0.21, 0.149);
    headGroup.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.02), hairMat);
    brow.position.set(ex, 0.244, 0.136);
    headGroup.add(brow);
  });

  // Hair band visible beneath knit beanie cuff
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.156, 12, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.38), hairMat);
  hairBack.position.set(0, 0.2, -0.018);
  headGroup.add(hairBack);

  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 8, 18), orangeMat);
  beanieCuff.rotation.x = Math.PI / 2 - 0.12;
  beanieCuff.position.set(0, 0.275, -0.006);
  headGroup.add(beanieCuff);

  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), orangeMat);
  beanie.position.set(0, 0.265, -0.01);
  beanie.scale.set(0.98, 1.12, 1.0);
  beanie.castShadow = true;
  headGroup.add(beanie);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), creamMat);
  pom.position.set(0, 0.44, -0.03);
  headGroup.add(pom);

  // Articulated Arms (shoulder pivots at y = 1.32)
  const buildArm = (side: number): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 1.32, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 4, 10), coatMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 4, 10), coatMat);
    forearm.position.set(side * 0.01, -0.37, 0.04);
    forearm.rotation.x = -0.22;
    forearm.castShadow = true;
    shoulder.add(forearm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), orangeMat);
    glove.position.set(side * 0.01, -0.5, 0.075);
    glove.castShadow = true;
    shoulder.add(glove);

    return shoulder;
  };
  const armLeft = buildArm(-1);
  const armRight = buildArm(1);
  body.add(armLeft, armRight);

  // Overhead orange diamond waypoint beacon
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xff8c2b,
      emissive: 0xff6d00,
      emissiveIntensity: 2.1,
      roughness: 0.22,
    }),
  );
  marker.position.y = 2.65;
  root.add(marker);

  return {
    def,
    root,
    body,
    headGroup,
    armLeft,
    armRight,
    legLeft,
    legRight,
    scarfTail,
    marker,
    cheered: false,
    cheerTime: 0,
    jumpPhase: def.id * 0.7,
    progress: 0,
    homeX: def.x,
    homeZ: def.z,
    baseYaw,
    patrolPhase: def.id * 1.15,
    patrolRadius: 0.85 + (def.id % 3) * 0.35,
  };
}

export function buildStreetLamp(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const iron = new THREE.MeshStandardMaterial({ color: 0x242b33, roughness: 0.52, metalness: 0.8 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffb347,
    emissiveIntensity: 2.8,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8), iron);
  base.position.y = 0.225;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.1, 8), iron);
  pole.position.y = 1.95;
  pole.castShadow = true;
  g.add(pole);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), glow);
  lantern.position.y = 3.65;
  g.add(lantern);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 4), iron);
  cap.position.y = 3.98;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  return g;
}

export function buildSnowman(x: number, z: number, rot: number, textures: ProceduralTextures): SnowmanBody {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const snow = new THREE.MeshStandardMaterial({
    color: 0xe3e9f2,
    roughnessMap: textures.snowRoughness,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.82,
  });
  const orange = new THREE.MeshStandardMaterial({ color: 0xd96818, roughness: 0.65 });
  const coal = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.94 });

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  g.add(sh);

  const tilt = new THREE.Group();
  g.add(tilt);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), snow);
  s1.position.y = 0.52;
  s1.castShadow = true;
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), snow);
  s2.position.y = 1.24;
  s2.castShadow = true;
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), snow);
  s3.position.y = 1.78;
  s3.castShadow = true;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 8, 12), orange);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.56;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), orange);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.78, 0.35);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), coal);
  hatBrim.position.y = 2.02;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.34, 12), coal);
  hatTop.position.y = 2.22;
  tilt.add(s1, s2, s3, scarf, nose, hatBrim, hatTop);

  return { mesh: g, x, z, wobble: 0, wobbleVel: 0 };
}

export function buildTrafficCone(x: number, z: number): ConeBody {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const orange = new THREE.MeshStandardMaterial({ color: 0xe05d12, roughness: 0.58 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xded6c8, roughness: 0.44, metalness: 0.1 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.94 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.56), rubber);
  base.position.y = 0.045;
  base.castShadow = true;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 10), orange);
  cone.position.y = 0.42;
  cone.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.16, 10), stripe);
  band.position.y = 0.46;
  g.add(base, cone, band);

  return { mesh: g, x, z, y: 0, vx: 0, vy: 0, vz: 0, rotX: 0, rotZ: 0, vRotX: 0, vRotZ: 0, homeX: x, homeZ: z };
}

export interface TaskBeaconRig {
  root: THREE.Group;
  ring: THREE.Mesh;
  diamond: THREE.Mesh;
  pillar: THREE.Mesh;
}

export function buildTaskBeacon(colorHex: number): TaskBeaconRig {
  const root = new THREE.Group();

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  root.add(ring);

  const pillarMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 18, 16, 1, true), pillarMat);
  pillar.position.y = 9;
  root.add(pillar);

  const diamondMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.35,
  });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), diamondMat);
  diamond.position.y = 3.8;
  root.add(diamond);

  return { root, ring, diamond, pillar };
}

export function buildTaskGate(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x243140,
    roughness: 0.48,
    metalness: 0.55,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  [-4.4, 4.4].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 6.0, 10), postMat);
    post.position.set(px, 3.0, 0);
    post.castShadow = true;
    g.add(post);

    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.3, 10), glowMat);
    stripe.position.set(px, 4.6, 0);
    g.add(stripe);
  });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.65, 0.5), glowMat);
  bar.position.set(0, 6.0, 0);
  g.add(bar);

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.1, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.16;
  g.add(ring);

  return g;
}

export function buildWaypointArrow(): { root: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffad42,
    emissive: 0xff7a1a,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.3,
  });

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 1.35), mat);
  shaft.position.set(0, 0, -0.25);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 4), mat);
  head.rotation.x = Math.PI / 2;
  head.rotation.y = Math.PI / 4;
  head.position.set(0, 0, 0.9);
  root.add(shaft, head);

  return { root, mat };
}

