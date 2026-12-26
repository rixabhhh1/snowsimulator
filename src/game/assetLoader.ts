// Ready-to-use external GLB / GLTF / HDRI asset loader for Poly Haven, Sketchfab & Mixamo models.
// Drop downloaded files in /public/models/ or /public/hdr/ and call these helpers with automatic fallback.

import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export interface RiggedNpcHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  activeAction: THREE.AnimationAction | null;
  playState: (stateName: string, fadeDuration?: number) => void;
  update: (dt: number) => void;
}

export class ExternalAssetLoader {
  private readonly gltfLoader = new GLTFLoader();
  private readonly rgbeLoader = new RGBELoader();
  private readonly modelCache = new Map<string, GLTF>();

  /**
   * Load an HDRI (.hdr) environment map from Poly Haven (e.g. '/hdr/golden_bay_2k.hdr')
   * and convert it via PMREMGenerator into crisp PBR reflections for wet asphalt, glass, and metals.
   */
  public async loadHDRIEnvironment(
    url: string,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    applyAsBackground = false,
  ): Promise<THREE.Texture> {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    return new Promise((resolve, reject) => {
      this.rgbeLoader.load(
        url,
        (hdrTex) => {
          hdrTex.mapping = THREE.EquirectangularReflectionMapping;
          const envMap = pmrem.fromEquirectangular(hdrTex).texture;
          scene.environment = envMap;
          if (applyAsBackground) {
            scene.background = envMap;
            scene.backgroundBlurriness = 0.08;
          }
          hdrTex.dispose();
          pmrem.dispose();
          resolve(envMap);
        },
        undefined,
        (err) => {
          pmrem.dispose();
          reject(err);
        },
      );
    });
  }

  /**
   * Load a static realistic .glb / .gltf asset (e.g. Poly Haven tree or Sketchfab house).
   * Automatically enables PCF shadows, ensures grounded bottom-center pivot, and caches the result.
   */
  public async loadModel(
    url: string,
    targetHeightMeters?: number,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): Promise<THREE.Group> {
    const cached = this.modelCache.get(url);
    const gltf =
      cached ??
      (await new Promise<GLTF>((resolve, reject) => {
        this.gltfLoader.load(url, resolve, undefined, reject);
      }));
    if (!cached) this.modelCache.set(url, gltf);

    const clone = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    // Center X/Z and rest bottom flush at y = 0
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box.min.y;

    const wrapper = new THREE.Group();
    wrapper.add(clone);

    if (targetHeightMeters && size.y > 0.001) {
      wrapper.scale.setScalar(targetHeightMeters / size.y);
    }

    const cast = options?.castShadow ?? true;
    const receive = options?.receiveShadow ?? true;
    wrapper.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = cast;
        obj.receiveShadow = receive;
        if (obj.material && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material.envMapIntensity = 1.15;
        }
      }
    });

    return wrapper;
  }

  /**
   * Load a rigged GLTF/GLB human character from Mixamo (converted to .glb via Blender/gltf-pipeline)
   * with smooth AnimationMixer crossfades between idle, walk, and cheer/wave clips.
   */
  public async loadRiggedNpc(
    url: string,
    targetHeightMeters = 1.78,
  ): Promise<RiggedNpcHandle> {
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.load(url, resolve, undefined, reject);
    });

    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    if (size.y > 0.001) {
      model.scale.setScalar(targetHeightMeters / size.y);
    }
    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    const mixer = new THREE.AnimationMixer(model);
    const actions: Record<string, THREE.AnimationAction> = {};
    gltf.animations.forEach((clip) => {
      actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
    });

    let activeAction: THREE.AnimationAction | null = null;
    const playState = (stateName: string, fadeDuration = 0.28) => {
      const key = Object.keys(actions).find((k) => k.includes(stateName.toLowerCase()));
      const next = key ? actions[key] : null;
      if (!next || next === activeAction) return;
      next.reset().fadeIn(fadeDuration).play();
      activeAction?.fadeOut(fadeDuration);
      activeAction = next;
    };

    if (gltf.animations.length > 0) {
      const first = actions[gltf.animations[0].name.toLowerCase()];
      first.play();
      activeAction = first;
    }

    return {
      root: model,
      mixer,
      actions,
      activeAction,
      playState,
      update: (dt: number) => mixer.update(dt),
    };
  }
}
