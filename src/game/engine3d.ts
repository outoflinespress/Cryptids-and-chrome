import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine, type SpatialSirenSource } from './audio';
import { gamepadManager, type GamepadFrameState } from './gamepad';
import {
  computeLoadoutStats,
  getBike,
  getRider,
  getScareMechanic,
  RIDERS,
  SCARE_MECHANICS,
  SECRET_MONSTER_TRUCK,
} from './catalog';
import {
  applyBiomeToWorld,
  BIOME_ORDER,
  BossDemonEntity,
  buildBossDemonMesh,
  buildCaptiveTruckMesh,
  buildHighwayWorld,
  buildHumanVehicleMesh,
  buildOffRampMesh,
  CaptiveTruck,
  disposeBossDemon,
  disposeOffRamp,
  HIGHWAY_BIOMES,
  HighwayOffRamp,
  HighwayVehicle,
  HighwayWorld,
  HumanVehicleKind,
  LANE_XS,
  ROAD_HALF_WIDTH,
} from './highwayWorld';
import { getExactMonsterStandeeTexture } from './cutoutTextures';
import { BikeRig, buildMotorcycleRig } from './models/bikeBuilder';
import { buildMonsterFromRiderDef, buildMonsterRig, MonsterRig } from './models/monsterBuilder';
import {
  BossChaseHudInfo,
  CaptiveHudInfo,
  ComputedStats,
  DREAD_SPEND_COSTS,
  DreadSpendId,
  FloatingCallout,
  GameScreen,
  HighwayBiomeId,
  HudSnapshot,
  OffRampHudInfo,
  PlayerSave,
  RiderDef,
  RiderId,
  RunSummaryData,
  ScareMechanicId,
  ScareSlotState,
  VehicleControlMode,
} from './types';

// Reusable scratch math objects (Zero GC in tick loop)
const _v1 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLookGoal = new THREE.Vector3();
const _camLookCurr = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _leapTarget = new THREE.Vector3();
const CALLOUT_DURATION = 1.0;
const CALLOUT_MAX_QUEUE = 6;
const HIJACK_RANGE_AHEAD = 26;
const HIJACK_RANGE_BEHIND = 9;
const HIJACK_MAX_DX = 7.5;
const HIJACK_COOLDOWN_SEC = 20; // ~3 hijacks per minute max
const RESCUE_RANGE_AHEAD = 28;
const RESCUE_RANGE_BEHIND = 11;
const RESCUE_MAX_DX = 11.5;

interface ShockWaveFX {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
  isCone: boolean;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  active: boolean;
  age: number;
  maxAge: number;
}

interface ThrownDriverFX {
  group: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  screamSprite: THREE.Sprite;
  grabArm: THREE.Group;
  throwSide: number;
  startY: number;
  age: number;
  grabDuration: number;
  maxAge: number;
  released: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  bounces: number;
  hitVehicleIds: Set<number>;
  sparkAccum: number;
}

interface FreedMonsterLeapFX {
  group: THREE.Group;
  cardMesh: THREE.Mesh;
  cardMat: THREE.MeshBasicMaterial;
  auraMesh: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  startPos: THREE.Vector3;
  age: number;
  duration: number;
  accentColor: string;
  screenFlashFired: boolean;
  sparkAccum: number;
}

export type TouchControlId = 'left' | 'right' | 'throttle' | 'brake';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummaryData) => void;
  onMonsterRescued: (riderId: RiderId) => void;
  onSpendDread?: (amount: number) => void;
  onPauseRequest: () => void;
  onToggleDock?: () => void;
  onRadioNext?: () => void;
  onRadioToggle?: () => void;
  onGamepadMenu?: (gp: GamepadFrameState) => void;
}

const HUMAN_CAR_COLORS = [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x06b6d4];
const WANTED_THRESHOLDS = [0, 15, 42, 76, 118, 165];

export class CryptidGame3DEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private world: HighwayWorld;

  private save: PlayerSave;
  private stats: ComputedStats;
  private screen: GameScreen = 'TITLE';

  private bikeRig!: BikeRig;
  private monsterRig!: MonsterRig;
  private hijackBustRig!: MonsterRig;
  private builtVisualKey = '';
  private stolenVehicleGroup: THREE.Group | null = null;
  private stolenPoliceStrobes: {
    l?: THREE.Mesh;
    r?: THREE.Mesh;
    pool?: THREE.Mesh;
  } | null = null;
  private actorRoot = new THREE.Group();
  private trafficRoot = new THREE.Group();

  // Loop & timing
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudThrottle = 0;

  // Player highway state (player stays near z = 0; world & traffic move relative to playerSpeed)
  private playerX = 2.2;
  private playerVx = 0;
  private playerSpeed = 30;
  private bikeLean = 0;
  private wheelieTimer = 0;
  private loomTimer = 0;
  private leapAnimTimer = 0;
  private hijackThrowTimer = 0;
  private hijackThrowSide = 1;
  private footRunCycle = 0;
  private controlMode: VehicleControlMode = 'own_bike';
  private hijackTarget: HighwayVehicle | null = null;
  private thrownDrivers: ThrownDriverFX[] = [];
  private driverFaceTex: THREE.CanvasTexture | null = null;
  private screamTagTextures = new Map<string, THREE.CanvasTexture>();

  // Traffic, Police Pursuit & Captive Truck
  private vehicles: HighwayVehicle[] = [];
  private nextVehicleId = 1;
  private vehicleSpawnTimer = 0;
  private policeSpawnTimer = 0;
  private wantedHeat = 0;
  private wantedStars = 0;
  private wantedCoolTimer = 0;
  private policeChasingCount = 0;
  private runElapsed = 0;
  private captiveTruck: CaptiveTruck | null = null;
  private captiveSpawnTimer = 10; // First Captive Truck appears quickly!
  private bossDemon: BossDemonEntity | null = null;
  private bossSpawnTimer = 22;
  private freedMonsterLeaps: FreedMonsterLeapFX[] = [];

  // Dynamic Highway Biomes & Random Off-Ramps
  private currentBiome: HighwayBiomeId = 'haunted_pines';
  private prevBiome: HighwayBiomeId | null = null;
  private offRamp: HighwayOffRamp | null = null;
  private offRampSpawnTimer = 13.5;
  private biomeTransitionFlash = 0;
  private biomeTransitionColor = '#ff7a29';
  private offRampBankTimer = 0;
  private offRampBankSide: -1 | 1 = 1;

  // Run telemetry
  private hp = 4;
  private maxHp = 4;
  private invulnTimer = 0;
  private barrierImpactCooldown = 0;
  private damageFlash = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private distanceMeters = 0;
  private dreadThisRun = 0;
  private wreckedCount = 0;
  private hijackedCount = 0;
  private propsTriggered = 0;
  private rescuedThisRun: RiderId[] = [];
  private combo = 0;
  private bestCombo = 0;
  private comboTimer = 0;
  private nearMissStreak = 0;
  private bestNearMissStreak = 0;
  private maxMph = 0;
  private nitroFrac = 0.55;
  private nitroActive = false;
  private nitroTimer = 0;
  private crashShieldActive = false;
  private speedBurstTimer = 0;
  private readonly speedBurstDuration = 3.2;
  private playerShieldMesh: THREE.Mesh | null = null;
  private darknessTimer = 0;
  private spotlightExposure = 0;
  private inSpotlightWarning = false;

  // Cooldowns
  private scareCooldowns: Record<ScareMechanicId, number> = {
    thunder_rev: 0,
    highbeam_loom: 0,
    prop_havoc: 0,
    banshee_wail: 0,
    hellfire_scorch: 0,
  };
  private signatureCooldown = 0;
  private hijackCooldown = 0;
  private selectedScare: ScareMechanicId = 'thunder_rev';
  private statusToast: string | null = null;
  private statusToastTimer = 0;

  // Callouts & VFX
  private callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;
  private shockwaves: ShockWaveFX[] = [];
  private sparks: SparkParticle[] = [];
  private neonTrailTimer = 0;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimOrangeLight!: THREE.DirectionalLight;
  private rimLimeLight!: THREE.DirectionalLight;
  private headlightPointLight!: THREE.PointLight;
  private underglowPointLight!: THREE.PointLight;
  private emberPoints!: THREE.Points;
  private speedStreaks: THREE.Mesh[] = [];

  // Inputs (Keyboard + Multi-touch On-Screen Controls + Canvas Drag-to-Steer)
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private touchHeld: Record<TouchControlId, boolean> = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
  };
  private dragPointerId: number | null = null;
  private dragSteerActive = false;
  private dragStartX = 0;
  private dragPlayerStartX = 0;
  private dragTargetX = 0;
  private showcaseAngle = 0.62;

  constructor(container: HTMLElement, initialSave: PlayerSave, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;
    this.stats = computeLoadoutStats(initialSave.equipped);
    this.selectedScare = initialSave.equipped.activeScare;

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Dark Gritty Haunted Pine Forest Atmosphere + RoomEnvironment reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0c15);
    this.scene.fog = new THREE.FogExp2(0x10131e, 0.0046);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 4. Camera (wider far plane so full panoramic haunted pine harvest moon renders crisply)
    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      500,
    );
    this.camera.position.set(-0.9, 1.85, 5.2);
    _camLookCurr.set(-0.7, 1.5, -2.0);

    // 5. Dramatic Graphic-Novel Lighting: Moon Key + Indigo Fill + Orange/Lime Dual Rims
    this.hemiLight = new THREE.HemisphereLight(0x9eaee8, 0x261530, 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffd29e, 1.85);
    this.keyLight.position.set(-22, 36, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 35;
    this.keyLight.shadow.camera.bottom = -35;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 110;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimOrangeLight = new THREE.DirectionalLight(0xff5a1f, 1.15);
    this.rimOrangeLight.position.set(22, 12, -24);
    this.scene.add(this.rimOrangeLight);

    this.rimLimeLight = new THREE.DirectionalLight(0x8cff2e, 0.55);
    this.rimLimeLight.position.set(-18, 8, -16);
    this.scene.add(this.rimLimeLight);

    // Dynamic Player Headlight & Chassis Underglow Lights (illuminate wet asphalt!)
    this.headlightPointLight = new THREE.PointLight(0xffdfa0, 8, 26, 1.6);
    this.headlightPointLight.position.set(0, 1.4, -3.5);
    this.scene.add(this.headlightPointLight);

    this.underglowPointLight = new THREE.PointLight(0xff5412, 6, 12, 1.5);
    this.underglowPointLight.position.set(0, 0.65, 0);
    this.scene.add(this.underglowPointLight);

    // 6. Build Highway World + VFX + Atmosphere + Player Rig
    this.world = buildHighwayWorld(this.renderer);
    this.scene.add(this.world.root);
    this.scene.add(this.trafficRoot);
    this.scene.add(this.actorRoot);

    this.initVfxPools();
    this.initAtmosphereParticles();
    this.rebuildPlayerMeshes();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Listeners (Keyboard + Pointer Drag-to-Steer on 3D Canvas)
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initVfxPools(): void {
    for (let i = 0; i < 14; i++) {
      const isCone = i >= 12;
      const geo = isCone
        ? new THREE.CircleGeometry(1, 20, -0.38, 0.76)
        : new THREE.TorusGeometry(1, 0.1, 8, 32);
      if (isCone) {
        geo.rotateX(-Math.PI / 2);
        geo.rotateY(Math.PI / 2);
      } else {
        geo.rotateX(Math.PI / 2);
      }
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff7a29,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        mesh,
        active: false,
        age: 0,
        maxAge: 0.52,
        maxScale: 14,
        isCone,
      });
    }

    const pGeo = new THREE.OctahedronGeometry(0.22, 0);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff5412,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(),
        active: false,
        age: 0,
        maxAge: 0.75,
      });
    }

    // Translucent cyan 1-hit Crash Shield aura dome around the player vehicle
    const shieldGeo = new THREE.SphereGeometry(2.35, 20, 14);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      wireframe: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.scale.set(0.85, 0.78, 1.35);
    shieldMesh.visible = false;
    this.scene.add(shieldMesh);
    this.playerShieldMesh = shieldMesh;
  }

  private initAtmosphereParticles(): void {
    // Drifting glowing Halloween embers / fireflies across the midnight highway
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 46;
      positions[i * 3 + 1] = 0.6 + Math.random() * 14;
      positions[i * 3 + 2] = -140 + Math.random() * 165;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xff8c38,
      size: 0.34,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(geo, mat);
    this.scene.add(this.emberPoints);

    // High-speed neon wind streaks whipping past during highway chase & Nitro!
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 5.5);
    for (let i = 0; i < 18; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x8cff2e : i % 3 === 1 ? 0xff7a29 : 0x38bdf8,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(streakGeo, sMat);
      mesh.position.set(
        (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 14),
        0.8 + Math.random() * 7.5,
        -120 + Math.random() * 145,
      );
      this.scene.add(mesh);
      this.speedStreaks.push(mesh);
    }
  }

  private stepAtmosphere(dt: number, speed: number): void {
    if (this.emberPoints) {
      const posAttr = this.emberPoints.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let z = posAttr.getZ(i) + (speed * 0.55 + 4) * dt;
        let y = posAttr.getY(i) + Math.sin(this.elapsed * 2 + i) * 0.4 * dt;
        if (z > 24) {
          z = -135 - Math.random() * 25;
          y = 0.6 + Math.random() * 13;
        }
        posAttr.setY(i, y);
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }

    const boosting = this.nitroActive || this.speedBurstTimer > 0;
    const showStreaks = this.screen === 'PLAYING' && speed > 26;
    const streakOpacity = boosting ? 0.65 : 0.24;
    for (const s of this.speedStreaks) {
      s.visible = showStreaks;
      if (!showStreaks) continue;
      s.position.z += speed * 2.1 * dt;
      s.scale.z = boosting ? 2.25 : 1.0;
      (s.material as THREE.MeshBasicMaterial).opacity = streakOpacity;
      if (s.position.z > 20) {
        s.position.z = -110 - Math.random() * 45;
        s.position.x = (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 12);
        s.position.y = 0.7 + Math.random() * 6.8;
      }
    }

    // Update 3D Crash Shield aura dome
    if (this.playerShieldMesh) {
      const showShield = this.screen === 'PLAYING' && this.crashShieldActive;
      this.playerShieldMesh.visible = showShield;
      if (showShield) {
        const pulse = 1 + Math.sin(this.elapsed * 7.5) * 0.055;
        this.playerShieldMesh.position.set(this.playerX, 1.35, 0);
        this.playerShieldMesh.rotation.y += dt * 1.4;
        this.playerShieldMesh.scale.set(0.86 * pulse, 0.78 * pulse, 1.36 * pulse);
        (this.playerShieldMesh.material as THREE.MeshBasicMaterial).opacity =
          0.19 + Math.sin(this.elapsed * 9) * 0.06;
      }
    }

    // Keep player dynamic lights synced to active vehicle & rider accent
    const rider = getRider(this.save.equipped.rider);
    const px = this.screen === 'PLAYING' ? this.playerX : 0;
    this.headlightPointLight.position.set(px, 1.5, -4.8);
    this.headlightPointLight.intensity = this.controlMode === 'on_foot' ? 2.5 : 10;
    this.underglowPointLight.position.set(px, 0.65, 0);
    this.underglowPointLight.color.set(
      this.crashShieldActive
        ? '#38bdf8'
        : this.controlMode === 'stolen_bike'
          ? '#38bdf8'
          : this.controlMode.startsWith('stolen_')
            ? '#8cff2e'
            : rider.accentColor,
    );
    this.underglowPointLight.intensity = boosting ? 12.5 : 7.5;
  }

  private isSecretTruckRun(): boolean {
    return Boolean(this.save.unlockedSecretTruck && this.save.equipped.driveSecretTruck);
  }

  private isDrivingSecretTruck(): boolean {
    return this.isSecretTruckRun() && this.controlMode === 'own_bike';
  }

  private getVisualBuildKey(eq: PlayerSave['equipped']): string {
    return `${eq.driveSecretTruck ? 'TRUCK' : eq.rider}|${eq.bike}|${eq.parts.exhaust}|${eq.parts.wheels}|${eq.parts.headlight}|${eq.parts.nitro}|${eq.cosmetics.join(',')}`;
  }

  public syncSave(newSave: PlayerSave): void {
    this.save = newSave;
    this.stats = computeLoadoutStats(newSave.equipped);
    this.selectedScare = newSave.equipped.activeScare;

    const nextKey = this.getVisualBuildKey(newSave.equipped);
    if (nextKey !== this.builtVisualKey) {
      this.rebuildPlayerMeshes();
    }
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.trafficRoot.visible =
      screen === 'PLAYING' || screen === 'PAUSED' || screen === 'SUMMARY';
    if (screen === 'PLAYING') {
      soundEngine.startEngine();
    } else {
      soundEngine.stopEngine();
      this.held.clear();
      this.justPressed.clear();
      this.clearTouchInputs();
    }
  }

  public setTouchInput(control: TouchControlId, active: boolean): void {
    this.touchHeld[control] = active;
  }

  public clearTouchInputs(): void {
    this.touchHeld.left = false;
    this.touchHeld.right = false;
    this.touchHeld.throttle = false;
    this.touchHeld.brake = false;
    this.dragPointerId = null;
    this.dragSteerActive = false;
  }

  public startNewRun(): void {
    this.clearTouchInputs();
    this.stats = computeLoadoutStats(this.save.equipped);
    const nextKey = this.getVisualBuildKey(this.save.equipped);
    if (nextKey !== this.builtVisualKey) {
      this.rebuildPlayerMeshes();
    }
    this.playerX = 2.2;
    this.playerVx = 0;
    this.playerSpeed = this.stats.topSpeed * 0.72;
    this.bikeLean = 0;
    this.wheelieTimer = 0;
    this.loomTimer = 0;
    this.leapAnimTimer = 0;
    this.controlMode = 'own_bike';
    this.clearStolenVehicleMesh();
    this.attachMonsterForMode('own_bike');
    this.bikeRig.root.position.set(this.playerX, 0, 0);
    this.bikeRig.root.rotation.set(0, Math.PI, 0);

    this.maxHp = this.stats.maxHp;
    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.barrierImpactCooldown = 0;
    this.damageFlash = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.distanceMeters = 0;
    this.dreadThisRun = 0;
    this.wreckedCount = 0;
    this.hijackedCount = 0;
    this.propsTriggered = 0;
    this.rescuedThisRun = [];
    this.combo = 0;
    this.bestCombo = 0;
    this.comboTimer = 0;
    this.nearMissStreak = 0;
    this.bestNearMissStreak = 0;
    this.maxMph = 0;
    this.nitroFrac = 0.6;
    this.nitroActive = false;
    this.nitroTimer = 0;
    this.crashShieldActive = false;
    this.speedBurstTimer = 0;
    if (this.playerShieldMesh) this.playerShieldMesh.visible = false;
    this.darknessTimer = 0;
    this.spotlightExposure = 0;
    this.inSpotlightWarning = false;

    for (const m of SCARE_MECHANICS) this.scareCooldowns[m.id] = 0;
    this.signatureCooldown = 0;
    this.hijackCooldown = 0;
    this.callouts = [];

    // Clear existing traffic, captive truck & any flying drivers
    for (const v of this.vehicles) this.trafficRoot.remove(v.group);
    this.vehicles = [];
    for (const td of this.thrownDrivers) {
      this.scene.remove(td.group);
      this.scene.remove(td.grabArm);
    }
    this.thrownDrivers = [];
    this.hijackThrowTimer = 0;
    if (this.captiveTruck) {
      this.trafficRoot.remove(this.captiveTruck.group);
      this.captiveTruck = null;
    }
    this.clearBossDemon();
    this.bossSpawnTimer = 22 + Math.random() * 8;
    this.clearFreedMonsterLeaps();
    this.clearOffRamp();
    this.prevBiome = null;
    this.applySceneBiome('haunted_pines');
    this.offRampSpawnTimer = 12.5; // First random off-ramp appears quickly so you can try switching roads!
    this.biomeTransitionFlash = 0;
    this.offRampBankTimer = 0;
    this.vehicleSpawnTimer = 0.25;
    this.policeSpawnTimer = 0.9;
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedCoolTimer = 0;
    this.policeChasingCount = 0;
    soundEngine.clearSpatialSirens();
    this.runElapsed = 0;
    this.captiveSpawnTimer = 10.5; // First captive rescue truck rolls in ~10s!

    // Populate the opening highway stretch with 6 well-spaced civilian vehicles
    // so there are immediate targets ahead with clean lanes to weave through
    const openingZs = [-28, -48, -68, -90, -112, -134];
    for (let i = 0; i < openingZs.length; i++) {
      this.spawnHumanVehicle(openingZs[i], i < 4);
    }

    this.setToast('Scare drivers to 100% Panic to wreck them — press F beside cars to HIJACK!', 4.2);
    this.trafficRoot.visible = true;
    this.screen = 'PLAYING';
    soundEngine.startEngine();
    this.emitHud();
  }

  public bankAndExitRun(): void {
    if (this.screen !== 'PLAYING' && this.screen !== 'PAUSED') return;
    this.finishRun(false);
  }

  public spendDreadOn(action: DreadSpendId): boolean {
    if (this.screen !== 'PLAYING') return false;
    const cost = DREAD_SPEND_COSTS[action];
    const available = this.save.dread + this.dreadThisRun;
    if (available < cost) return false;

    if (action === 'crash_shield' && (this.crashShieldActive || this.isDrivingSecretTruck())) {
      return false;
    }
    if (action === 'speed_burst' && this.speedBurstTimer > 0.25) return false;
    if (action === 'cage_break' && (!this.captiveTruck || this.captiveTruck.freed)) {
      return false;
    }

    // Deduct from saved Dread Bank first, then from current run Dread if needed
    const fromSaved = Math.min(this.save.dread, cost);
    const fromRun = cost - fromSaved;
    if (fromSaved > 0) {
      this.save = {
        ...this.save,
        dread: Math.max(0, this.save.dread - fromSaved),
      };
      this.callbacks.onSpendDread?.(fromSaved);
    }
    if (fromRun > 0) {
      this.dreadThisRun = Math.max(0, this.dreadThisRun - fromRun);
    }

    if (action === 'crash_shield') {
      this.crashShieldActive = true;
      soundEngine.playGarageClick();
      gamepadManager.rumble(0.3, 0.5, 110);
      this.spawnShockwave(new THREE.Vector3(this.playerX, 1.1, 0), 5.5, '#38BDF8', false, 0.42);
      this.pushCallout('CRASH SHIELD ARMED', `BLOCKS NEXT HIT · -${cost} DREAD`, '#38BDF8', 50, 34);
      this.setToast('Crash Shield armed! Your next highway crash will be blocked.', 2.6);
    } else if (action === 'speed_burst') {
      this.speedBurstTimer = this.speedBurstDuration;
      this.wheelieTimer = Math.max(this.wheelieTimer, 0.55);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      soundEngine.playNitro();
      gamepadManager.rumble(0.6, 0.85, 220);
      this.spawnShockwave(new THREE.Vector3(this.playerX, 0.9, 1.2), 6.5, '#FFD166', false, 0.4);
      this.pushCallout('OVERDRIVE BURST!', `HIGH-SPEED RAM · -${cost} DREAD`, '#FFD166', 50, 34);
    } else if (action === 'cage_break' && this.captiveTruck && !this.captiveTruck.freed) {
      this.damageCaptiveTruck(this.captiveTruck.hp, `DREAD BREAK! (-${cost})`);
    }

    this.emitHud();
    return true;
  }

  private rebuildPlayerMeshes(): void {
    while (this.actorRoot.children.length > 0) {
      this.actorRoot.remove(this.actorRoot.children[0]);
    }
    this.builtVisualKey = this.getVisualBuildKey(this.save.equipped);
    this.bikeRig = buildMotorcycleRig(this.save.equipped);
    this.monsterRig = buildMonsterRig(this.save.equipped);
    this.hijackBustRig = buildMonsterFromRiderDef(
      getRider(this.save.equipped.rider),
      [],
      'hijack_bust',
    );
    this.hijackBustRig.contactShadow.visible = false;
    // Rotate bike so front faces -Z down the highway!
    this.bikeRig.root.rotation.y = Math.PI;
    this.actorRoot.add(this.bikeRig.root);
    this.stolenVehicleGroup = null;
    this.attachMonsterForMode(this.controlMode);
  }

  private clearStolenVehicleMesh(): void {
    if (this.stolenVehicleGroup) {
      this.actorRoot.remove(this.stolenVehicleGroup);
      this.stolenVehicleGroup = null;
    }
    this.stolenPoliceStrobes = null;
  }

  private attachMonsterForMode(mode: VehicleControlMode): void {
    if (!this.bikeRig || !this.monsterRig || !this.hijackBustRig) return;
    this.bikeRig.bodyGroup.remove(this.monsterRig.root);
    this.actorRoot.remove(this.monsterRig.root);
    this.hijackBustRig.root.parent?.remove(this.hijackBustRig.root);
    if (this.stolenVehicleGroup) {
      this.stolenVehicleGroup.remove(this.monsterRig.root);
    }

    if (mode === 'own_bike' || mode === 'stolen_bike') {
      // Single clean motorcycle — never stack two bikes on top of each other!
      this.bikeRig.root.visible = true;
      this.monsterRig.root.visible = false;
      this.hijackBustRig.root.visible = false;
      this.monsterRig.root.scale.setScalar(1);
      if (this.monsterRig.eyeballOrbit) {
        this.bikeRig.bodyGroup.add(this.monsterRig.eyeballOrbit);
        this.monsterRig.eyeballOrbit.position.set(0, 2.55, 0);
      }
    } else if (mode === 'on_foot') {
      this.bikeRig.root.visible = false;
      this.monsterRig.root.visible = true;
      this.hijackBustRig.root.visible = false;
      this.monsterRig.root.scale.setScalar(1);
      this.actorRoot.add(this.monsterRig.root);
      this.monsterRig.root.position.set(this.playerX, 0, 0);
      this.monsterRig.root.rotation.set(0, 0, 0);
      this.monsterRig.contactShadow.visible = true;
      if (this.monsterRig.eyeballOrbit) {
        this.monsterRig.torsoGroup.add(this.monsterRig.eyeballOrbit);
      }
    } else if (this.stolenVehicleGroup) {
      // Single stolen car/van with ONLY the monster's head & shoulders tucked cleanly inside the roofline!
      this.bikeRig.root.visible = false;
      this.monsterRig.root.visible = false;
      this.hijackBustRig.root.visible = true;
      this.stolenVehicleGroup.add(this.hijackBustRig.root);
      const roofY = mode === 'stolen_van' ? 2.45 : 1.72;
      this.hijackBustRig.root.scale.setScalar(mode === 'stolen_van' ? 0.68 : 0.6);
      // Place slightly AHEAD (-Z) of the car's rear plane so the roof cleanly masks the waist
      this.hijackBustRig.root.position.set(0, roofY, -0.14);
      this.hijackBustRig.root.rotation.set(0, 0, 0);
      this.hijackBustRig.contactShadow.visible = false;
    }
  }

  // ================================================================
  // PUBLIC CONTROLS (Hotkeys & HUD Dock Buttons)
  // ================================================================
  public selectAndTriggerScare(id: ScareMechanicId): void {
    if (this.screen !== 'PLAYING') return;
    if ((this.save.scareLevels[id] ?? 0) <= 0) {
      this.setToast('Unlock this Scare Mechanic in the Garage!', 1.8);
      return;
    }
    this.selectedScare = id;
    this.triggerScareMechanic(id);
  }

  public cycleScare(dir: -1 | 1): void {
    if (this.screen !== 'PLAYING') return;
    const unlocked = SCARE_MECHANICS.filter(
      (m) => (this.save.scareLevels[m.id] ?? 0) > 0,
    );
    if (unlocked.length === 0) return;
    if (unlocked.length === 1) {
      this.selectedScare = unlocked[0].id;
      this.triggerScareMechanic(this.selectedScare);
      return;
    }
    const idx = Math.max(
      0,
      unlocked.findIndex((m) => m.id === this.selectedScare),
    );
    const next = unlocked[(idx + dir + unlocked.length) % unlocked.length];
    this.selectedScare = next.id;
    soundEngine.playGarageClick();
    this.emitHud();
  }

  public triggerPrimaryScare(): void {
    if (this.screen !== 'PLAYING') return;
    this.triggerScareMechanic(this.selectedScare);
  }

  public triggerSignaturePower(): void {
    if (this.screen !== 'PLAYING') return;
    if (this.signatureCooldown > 0) return;

    const drivingTruck = this.isDrivingSecretTruck();
    const rider = getRider(this.save.equipped.rider);
    const sigName = drivingTruck ? SECRET_MONSTER_TRUCK.signatureName : rider.signatureName;
    const sigColor = drivingTruck ? SECRET_MONSTER_TRUCK.signatureColor : rider.signatureColor;
    const sigBaseCd = drivingTruck
      ? SECRET_MONSTER_TRUCK.signatureCooldown
      : rider.signatureCooldown;

    const darkCd = this.darknessTimer > 0 && this.stats.darkSpeedBonus > 0 ? 0.75 : 1;
    this.signatureCooldown = sigBaseCd * this.stats.scareCooldownMult * darkCd;

    soundEngine.playScare('signature', this.controlMode === 'on_foot');
    gamepadManager.rumble(0.85, 0.65, 240);
    _v1.set(this.playerX, 0.3, 0);
    const radius = (22 + this.stats.scareRadiusBonus) * this.stats.scareRadiusMult;

    this.spawnShockwave(_v1, radius, sigColor, false, 0.72);
    this.spawnShockwave(_v1, radius * 0.65, '#F4EFE6', false, 0.48);
    this.spawnSparkBurst(_v1, sigColor, 20);

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.68);
    this.hitstopTimer = 0.045;
    if (this.controlMode === 'on_foot') this.loomTimer = 0.7;
    else this.wheelieTimer = 0.7;

    this.pushCallout(
      sigName.toUpperCase() + '!',
      drivingTruck ? 'MONSTER TRUCK SIGNATURE' : 'CRYPTID SIGNATURE',
      sigColor,
      50,
      34,
    );

    this.applyHighwayScarePulse(
      radius,
      3 + this.stats.scarePowerBonus,
      95,
      1.55,
      true,
      undefined,
      sigColor,
    );
    this.nitroFrac = Math.min(1, this.nitroFrac + 0.25);
  }

  private advanceCombo(amount = 1): number {
    this.combo += amount;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    this.comboTimer = this.stats.comboWindow;
    return 1 + Math.min(3.5, (this.combo - 1) * 0.22);
  }

  private isCaptiveTruckInRange(truck: CaptiveTruck): boolean {
    return (
      !truck.freed &&
      truck.z >= -RESCUE_RANGE_AHEAD &&
      truck.z <= RESCUE_RANGE_BEHIND &&
      Math.abs(truck.x - this.playerX) <= RESCUE_MAX_DX
    );
  }

  private isVehicleHijackable(v: HighwayVehicle): boolean {
    return (
      v.active &&
      !v.wrecking &&
      v.z >= -HIJACK_RANGE_AHEAD &&
      v.z <= HIJACK_RANGE_BEHIND &&
      Math.abs(v.x - this.playerX) <= HIJACK_MAX_DX
    );
  }

  private findBestHijackTarget(): HighwayVehicle | null {
    let best: HighwayVehicle | null = null;
    let bestDist = Infinity;
    for (const v of this.vehicles) {
      if (!this.isVehicleHijackable(v)) continue;
      const dist = Math.hypot(v.x - this.playerX, v.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = v;
      }
    }
    return best;
  }

  public triggerLeapOrHijack(): void {
    if (this.screen !== 'PLAYING') return;

    // 1. Always prioritize breaking the Captive Containment Truck cage when in range!
    if (this.captiveTruck && this.isCaptiveTruckInRange(this.captiveTruck)) {
      this.leapAnimTimer = 0.45;
      soundEngine.playHijackLeap();
      this.damageCaptiveTruck(55, 'CAGE BREAK-IN LEAP!');
      this.hudThrottle = 0.065;
      return;
    }

    // 2. Otherwise prioritize hijacking any vehicle in range (subject to ~3/min hijack cooldown!)
    const target =
      this.hijackTarget && this.isVehicleHijackable(this.hijackTarget)
        ? this.hijackTarget
        : this.findBestHijackTarget();
    if (target) {
      if (this.hijackCooldown > 0) {
        if (this.controlMode !== 'on_foot') {
          const secs = Math.ceil(this.hijackCooldown);
          soundEngine.playGarageClick();
          this.setToast(`Hijack recharging — ready in ${secs}s!`, 1.8);
          this.hudThrottle = 0.065;
          return;
        }
        // If on foot while hijack is cooling down, fall through so player can recall their bike safely!
      } else {
        this.performVehicleHijack(target);
        this.hudThrottle = 0.065;
        return;
      }
    }

    // 3. Only toggle Own Custom Bike <-> On-Foot when NO rescue or hijack target is in range!
    if (this.controlMode === 'on_foot') {
      // Recall & vault back onto your custom motorcycle or Bigfoot's monster truck!
      this.controlMode = 'own_bike';
      this.clearStolenVehicleMesh();
      this.attachMonsterForMode('own_bike');
      this.leapAnimTimer = 0.38;
      this.playerSpeed = Math.max(this.playerSpeed, this.stats.topSpeed * 0.75);
      soundEngine.playHijackLeap();
      if (this.isSecretTruckRun()) {
        this.pushCallout("BACK IN BIGFOOT'S TRUCK!", 'INVINCIBLE MONSTER RIG', '#FF7A29', 50, 42);
        this.setToast('Back behind the wheel of SNITCHES GET STITCHES — Invincible!', 2.0);
      } else {
        this.pushCallout('BACK ON CHROME!', 'ARMORED & FAST', '#8CFF2E', 50, 42);
        this.setToast('Back in your custom saddle — Armored & Ready!', 1.8);
      }
    } else {
      // Leap OFF vehicle onto the highway on foot!
      this.controlMode = 'on_foot';
      this.clearStolenVehicleMesh();
      this.attachMonsterForMode('on_foot');
      this.leapAnimTimer = 0.42;
      soundEngine.playHijackLeap();
      this.pushCallout('LEAPED ON FOOT!', 'VULNERABLE · 2.2× AMBUSH SCARE', '#FFD166', 50, 42);
      this.setToast('ON FOOT: 2× Damage Taken · 2.2× Ambush Scare · Press F to Hijack or Recall Bike!', 3.2);
    }
    this.hudThrottle = 0.065;
  }

  private performVehicleHijack(target: HighwayVehicle): void {
    const modeMap: Record<HumanVehicleKind, VehicleControlMode> = {
      sedan: 'stolen_sedan',
      muscle: 'stolen_muscle',
      van: 'stolen_van',
      police: 'stolen_police',
      bike: 'stolen_bike',
    };
    const labelMap: Record<HumanVehicleKind, string> = {
      sedan: 'STOLEN SEDAN',
      muscle: 'STOLEN MUSCLE CAR',
      van: 'STOLEN SKEPTIC VAN',
      police: 'STOLEN POLICE CRUISER',
      bike: 'STOLEN STREETBIKE',
    };

    // Move player cleanly onto the stolen vehicle's lane & remove AI vehicle
    this.playerX = target.x;
    this.hijackedCount++;
    gamepadManager.rumble(0.7, 0.85, 190);
    const comboMult = this.advanceCombo(1);
    const baseHijackBonus = target.kind === 'police' ? 150 : 90;
    const bonus = Math.round(
      baseHijackBonus *
        this.getEffectiveDreadMult() *
        (1 + Math.min(1.5, (comboMult - 1) * 0.5)),
    );
    this.dreadThisRun += bonus;
    this.nitroFrac = Math.min(1, this.nitroFrac + 0.25);

    // Replace player's vehicle cleanly (never leave two vehicles stacked!)
    this.clearStolenVehicleMesh();
    this.controlMode = modeMap[target.kind];

    if (target.kind !== 'bike') {
      const stolenColor =
        target.kind === 'police'
          ? 0x0f172a
          : target.kind === 'van'
            ? 0xfacc15
            : target.kind === 'muscle'
              ? 0xff2a54
              : 0x6366f1;
      const built = buildHumanVehicleMesh(target.kind, stolenColor);
      built.panicBarBg.visible = false;
      built.panicBarFill.visible = false;
      built.hijackRing.visible = false;
      if (built.shieldRing) built.shieldRing.visible = false;
      if (built.spotlightCone) built.spotlightCone.visible = false;

      if (target.kind === 'police') {
        this.stolenPoliceStrobes = {
          l: built.policeStrobeL,
          r: built.policeStrobeR,
          pool: built.policeGlowPool,
        };
      }

      // Subtle hijacked underglow ring so the player's stolen ride pops cleanly
      const hijackGlow = new THREE.Mesh(
        new THREE.CircleGeometry(target.kind === 'van' ? 2.4 : 2.1, 24),
        new THREE.MeshBasicMaterial({
          color: target.kind === 'police' ? 0x3b82f6 : 0x8cff2e,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      hijackGlow.rotation.x = -Math.PI / 2;
      hijackGlow.position.y = 0.04;
      built.group.add(hijackGlow);

      this.stolenVehicleGroup = built.group;
      this.stolenVehicleGroup.position.set(this.playerX, 0, 0);
      this.actorRoot.add(this.stolenVehicleGroup);
    }

    this.attachMonsterForMode(this.controlMode);

    // Immediately remove the hijacked AI target from scene AND vehicles array
    target.active = false;
    this.trafficRoot.remove(target.group);
    const targetIdx = this.vehicles.indexOf(target);
    if (targetIdx !== -1) this.vehicles.splice(targetIdx, 1);
    this.hijackTarget = null;

    this.hijackCooldown = HIJACK_COOLDOWN_SEC;
    this.leapAnimTimer = 0.42;
    this.shakeIntensity = 0.38;
    this.hitstopTimer = 0.035;
    soundEngine.playHijackLeap();

    // Visibly grab and hurl the terrified human driver forward into highway traffic!
    this.spawnThrownDriver(target.kind);

    _v1.set(this.playerX, 1.0, 0);
    this.spawnSparkBurst(_v1, target.kind === 'police' ? '#3B82F6' : '#8CFF2E', 14);
    this.pushCallout(
      `HIJACKED ${labelMap[target.kind]}!`,
      `+${bonus} DREAD · DRIVER TOSSED INTO TRAFFIC!`,
      target.kind === 'police' ? '#3B82F6' : '#8CFF2E',
      50,
      38,
    );
    this.setToast(`Driving ${labelMap[target.kind]} — Next hijack ready in ${HIJACK_COOLDOWN_SEC}s!`, 2.8);

    // Raise Wanted Level & dispatch police pursuit!
    this.addWantedHeat(
      target.kind === 'police' ? 36 : 26,
      target.kind === 'police' ? 'GRAND THEFT CRUISER!' : 'VEHICLE HIJACKED!',
    );
  }

  public triggerNitro(): void {
    if (this.screen !== 'PLAYING') return;
    if (this.nitroActive || this.nitroFrac < 0.22) return;
    this.nitroActive = true;
    this.nitroTimer = this.stats.nitroDuration * this.nitroFrac;
    soundEngine.playNitro();
    gamepadManager.rumble(0.45, 0.75, 220);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
    this.pushCallout(
      this.controlMode === 'on_foot' ? 'CRYPTID SPRINT!' : 'NITRO OVERDRIVE!',
      undefined,
      '#FF5412',
      50,
      54,
    );
  }

  private triggerScareMechanic(id: ScareMechanicId): void {
    const level = this.save.scareLevels[id] ?? 0;
    if (level <= 0) return;
    if (this.scareCooldowns[id] > 0) return;

    const def = getScareMechanic(id);
    const darkCd = this.darknessTimer > 0 && this.stats.darkSpeedBonus > 0 ? 0.75 : 1;
    this.scareCooldowns[id] = def.cooldown * this.stats.scareCooldownMult * darkCd;

    _v1.set(this.playerX, 0.32, 0);
    const radius =
      (def.baseRadius + (level - 1) * def.radiusPerLevel + this.stats.scareRadiusBonus) *
      this.stats.scareRadiusMult;
    const power = def.basePower + (level >= 3 ? 1 : 0) + this.stats.scarePowerBonus;
    const panicAmt = def.panicDamage * (1 + (level - 1) * 0.25);
    const mult = def.dreadMultiplier * (1 + (level - 1) * 0.22);

    soundEngine.playScare(id, this.controlMode === 'on_foot');
    gamepadManager.rumble(0.3, 0.45, 110);

    if (id === 'highbeam_loom') {
      if (this.controlMode === 'on_foot') this.loomTimer = 0.72;
      else this.wheelieTimer = 0.72;
      this.spawnShockwave(_v1, radius, def.color, true, 0.52);
      this.spawnSparkBurst(_v1, def.color, 10);
    } else if (id === 'banshee_wail') {
      this.spawnShockwave(_v1, radius, def.color, false, 0.65);
      this.spawnShockwave(_v1, radius * 0.68, '#F4EFE6', false, 0.45);
      this.spawnSparkBurst(_v1, def.color, 16);
    } else if (id === 'hellfire_scorch') {
      this.spawnShockwave(_v1, radius, '#FF4500', false, 0.68);
      this.spawnShockwave(_v1, radius * 0.8, '#FFD166', false, 0.5);
      this.spawnSparkBurst(_v1, '#FF5412', 22);
    } else {
      this.spawnShockwave(_v1, radius, def.color, false, 0.5);
      this.spawnSparkBurst(_v1, def.color, 12);
    }

    this.shakeIntensity = Math.max(this.shakeIntensity, id === 'hellfire_scorch' ? 0.52 : 0.32);

    const shout = def.shoutWords[Math.floor(Math.random() * def.shoutWords.length)];
    this.pushCallout(
      shout,
      this.controlMode === 'on_foot' ? 'AMBUSH 2.2×' : def.category.toUpperCase(),
      def.color,
      48,
      40,
    );

    const wrecks = this.applyHighwayScarePulse(
      radius,
      power,
      panicAmt,
      mult,
      Boolean(def.triggersProps) || this.controlMode === 'on_foot',
      def.coneAngle,
      def.color,
    );
    if (wrecks > 0) this.hitstopTimer = 0.045;
  }

  private applyHighwayScarePulse(
    radius: number,
    power: number,
    panicDamage: number,
    dreadMult: number,
    canTriggerProps: boolean,
    coneAngle: number | undefined,
    fxColor: string,
  ): number {
    const ambushMult = this.controlMode === 'on_foot' ? 2.2 : 1.0;
    let wrecksTriggered = 0;
    let scaredDrivers = 0;
    let scaredDread = 0;

    // 1. Trigger Roadside Environmental Props (Streetlamps -> Darkness, Barrels -> Explosion, Billboards -> Sparks!)
    if (canTriggerProps) {
      for (const prop of this.world.props) {
        if (prop.triggered) continue;
        const dist = Math.hypot(prop.x - this.playerX, prop.z);
        if (dist <= radius + 4.5) {
          this.triggerRoadsideProp(prop, ambushMult);
        }
      }
    }

    // 2. Hit Captive Containment Truck locks!
    if (this.captiveTruck && !this.captiveTruck.freed) {
      const dist = Math.hypot(this.captiveTruck.x - this.playerX, this.captiveTruck.z);
      if (dist <= radius + 4.2) {
        const lockDmg = Math.round((24 + power * 10) * ambushMult);
        this.damageCaptiveTruck(lockDmg, 'CAGE LOCK CRACKED!');
      }
    }

    // 3. Spike Panic on all human vehicles in range!
    for (const v of this.vehicles) {
      if (!v.active || v.wrecking) continue;
      const dx = v.x - this.playerX;
      const dz = v.z; // ahead is negative Z!
      const dist = Math.hypot(dx, dz);
      if (dist > radius) continue;

      if (coneAngle !== undefined && dist > 2.5) {
        // Forward vector is (0, -1) in (x, z)
        const dot = -dz / dist;
        if (dot < Math.cos(coneAngle)) continue;
      }

      // Skeptic Patrol Van shield check
      if (v.shieldActive) {
        if (power >= 2 || this.controlMode === 'on_foot') {
          v.shieldActive = false;
          if (v.shieldRing) v.shieldRing.visible = false;
          if (v.spotlightCone) v.spotlightCone.visible = false;
          this.advanceCombo(1);
          const shieldBonus = Math.round(20 * this.getEffectiveDreadMult());
          this.dreadThisRun += shieldBonus;
          this.pushCallout('PATROL SHIELD BROKEN!', `SKEPTIC EXPOSED · +${shieldBonus}`, '#FACC15', 52, 34);
        } else {
          this.pushCallout('SHIELDED VAN!', 'USE LOOM / WAIL / AMBUSH', '#94A3B8', 52, 36);
          continue;
        }
      }

      const addedPanic = panicDamage * ambushMult;
      v.panic = Math.min(100, v.panic + addedPanic);
      v.driftVx += (dx >= 0 ? 1 : -1) * 4.5;
      _v1.set(v.x, 1.1, v.z);
      this.spawnSparkBurst(_v1, fxColor, 6);

      if (v.panic >= 100) {
        this.wreckVehicle(v, dreadMult * ambushMult);
        wrecksTriggered++;
      } else {
        const comboMult = this.advanceCombo(1);
        const rattleDread = Math.round(28 * dreadMult * this.getEffectiveDreadMult() * comboMult);
        this.dreadThisRun += rattleDread;
        scaredDrivers++;
        scaredDread += rattleDread;
        this.nitroFrac = Math.min(1, this.nitroFrac + 0.07);
      }
    }

    if (scaredDrivers > 0 && wrecksTriggered === 0) {
      this.pushCallout(
        `SCARED${scaredDrivers > 1 ? ` ×${scaredDrivers}` : ''}! +${scaredDread}`,
        this.combo >= 2 ? `${this.combo}× SCARE COMBO` : 'DREAD EARNED',
        fxColor,
        50,
        42,
      );
    }

    return wrecksTriggered;
  }

  private triggerRoadsideProp(prop: HighwayWorld['props'][number], ambushMult: number): void {
    prop.triggered = true;
    prop.activeTimer = 4.5;
    prop.effectMesh.visible = true;
    this.propsTriggered++;
    soundEngine.playPropTrigger();

    let title = 'ROADSIDE HAVOC!';
    let color = '#2EC4B6';
    if (prop.kind === 'lamp') {
      if (prop.lampBulb) {
        (prop.lampBulb.material as THREE.MeshBasicMaterial).color.setHex(0x1f2937);
      }
      this.darknessTimer = Math.max(this.darknessTimer, 6.5);
      title = 'HIGHWAY BLACKOUT!';
      color = '#67E8F9';
    } else if (prop.kind === 'barrel') {
      title = 'BARREL DETONATION!';
      color = '#FF5412';
    } else {
      title = 'BILLBOARD SHORT-OUT!';
      color = '#8CFF2E';
    }

    const comboMult = this.advanceCombo(1);
    const bonus = Math.round(
      45 * ambushMult * this.stats.propDreadMultiplier * this.getEffectiveDreadMult() * comboMult,
    );
    this.dreadThisRun += bonus;
    _v1.set(prop.x, 1.2, prop.z);
    this.spawnShockwave(_v1, 14, color, false, 0.55);
    this.spawnSparkBurst(_v1, color, 10);
    this.pushCallout(
      title,
      this.combo >= 2 ? `+${bonus} CHAIN DREAD · ${this.combo}× COMBO` : `+${bonus} CHAIN DREAD`,
      color,
      42,
      32,
    );

    // Chain-panic nearby cars!
    for (const v of this.vehicles) {
      if (!v.active || v.wrecking) continue;
      if (Math.hypot(v.x - prop.x, v.z - prop.z) < 15.5) {
        v.shieldActive = false;
        if (v.shieldRing) v.shieldRing.visible = false;
        if (v.spotlightCone) v.spotlightCone.visible = false;
        v.panic = Math.min(100, v.panic + 72);
        if (v.panic >= 100) {
          this.wreckVehicle(v, 1.5 * this.stats.propDreadMultiplier);
        } else {
          const chainComboMult = this.advanceCombo(1);
          const chainRattleDread = Math.round(24 * this.getEffectiveDreadMult() * chainComboMult);
          this.dreadThisRun += chainRattleDread;
          this.nitroFrac = Math.min(1, this.nitroFrac + 0.05);
        }
      }
    }
  }

  private getNearMissMultiplier(): number {
    return Number((1 + Math.min(2.0, this.nearMissStreak * 0.15)).toFixed(2));
  }

  private getEffectiveDreadMult(): number {
    return this.stats.dreadMultiplier * this.getNearMissMultiplier();
  }

  private wreckVehicle(v: HighwayVehicle, bonusMult: number): void {
    if (v.wrecking) return;
    v.wrecking = true;
    v.wreckTimer = 1.1;
    v.spinVel = (Math.random() < 0.5 ? -1 : 1) * (6.5 + Math.random() * 4);
    v.driftVx = (v.x >= this.playerX ? 1 : -1) * (11 + Math.random() * 6);
    v.panicBarBg.visible = false;
    v.panicBarFill.visible = false;
    v.hijackRing.visible = false;

    this.wreckedCount++;
    const comboMult = this.advanceCombo(1);
    const earned = Math.round(v.baseDread * bonusMult * this.getEffectiveDreadMult() * comboMult);
    this.dreadThisRun += earned;
    this.nitroFrac = Math.min(1, this.nitroFrac + 0.16);

    _v1.set(v.x, 1.0, v.z);
    this.spawnShockwave(_v1, 9.5, '#FF5412', false, 0.45);
    this.spawnSparkBurst(_v1, '#FF5412', 16);
    this.spawnSparkBurst(_v1, '#FFD166', 10);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
    soundEngine.playWreckExplosion(this.combo);
    gamepadManager.rumble(0.6, 0.5, 170);

    this.pushCallout(
      v.isPolice ? `COP WRECKED! +${earned}` : `WRECKED! +${earned}`,
      this.combo >= 2
        ? `${this.combo}× PANIC COMBO`
        : v.isPolice
          ? 'INTERCEPTOR SMASHED!'
          : 'DRIVER LOST CONTROL!',
      v.isPolice ? '#3B82F6' : '#FF5412',
      54,
      46,
    );

    // Wrecking vehicles raises Wanted Heat & brings Police Interceptors after you!
    this.addWantedHeat(
      v.isPolice ? 28 : 18,
      v.isPolice ? 'OFFICER DOWN — BACKUP CALLED!' : 'HIGHWAY WRECK!',
    );
  }

  private damageCaptiveTruck(amount: number, label: string): void {
    const truck = this.captiveTruck;
    if (!truck || truck.freed) return;
    truck.hp = Math.max(0, truck.hp - amount);
    this.advanceCombo(1);

    _v1.set(truck.x, 2.2, truck.z + 3.2);
    this.spawnSparkBurst(_v1, '#8CFF2E', 14);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.48);
    this.hitstopTimer = 0.04;

    if (truck.hp <= 0) {
      // CAPTIVE RESCUED!! Shatter cage bars & launch monster straight toward the screen!
      truck.freed = true;
      truck.cageBroken = true;
      truck.freedTimer = 2.6;
      truck.captiveSilhouette.visible = false;
      truck.hijackRing.visible = false;

      this.spawnFreedMonsterLeap(truck.rider, truck.x, 2.86, truck.z + 0.35);

      const rescuedId = truck.rider.id;
      if (!this.rescuedThisRun.includes(rescuedId)) {
        this.rescuedThisRun.push(rescuedId);
      }
      const rescueDread = Math.round(250 * this.getEffectiveDreadMult());
      this.dreadThisRun += rescueDread;
      this.hp = Math.min(this.maxHp, this.hp + 1); // Bonus repair on rescue!
      this.nitroFrac = 1.0;

      this.spawnShockwave(_v1, 22, truck.rider.accentColor, false, 0.8);
      this.spawnSparkBurst(_v1, truck.rider.accentColor, 26);
      this.spawnSparkBurst(_v1, '#8CFF2E', 18);
      soundEngine.playRescueFanfare();
      gamepadManager.rumble(0.85, 0.9, 250);

      this.pushCallout(
        `${truck.rider.name.toUpperCase()} RESCUED!`,
        `UNLOCKED IN GARAGE · +${rescueDread} DREAD`,
        '#8CFF2E',
        50,
        30,
      );
      this.setToast(`RESCUED ${truck.rider.name} (${truck.rider.poolNumber})! Permanently unlocked!`, 4.5);
      this.callbacks.onMonsterRescued(rescuedId);
      this.addWantedHeat(32, 'PRISON BREAK — ALL UNITS!');
    } else {
      const lockBonus = Math.round(25 * this.getEffectiveDreadMult());
      this.dreadThisRun += lockBonus;
      soundEngine.playHit(false);
      this.pushCallout(
        label,
        `CAGE ${Math.round((truck.hp / truck.maxHp) * 100)}% · +${lockBonus} DREAD`,
        '#FFD166',
        50,
        34,
      );
    }
  }

  private spawnHumanVehicle(zStart = -120, civilianOnly = false): boolean {
    // Keep at least 2 lanes clear in any 15m longitudinal band so the player can always weave cleanly
    let bandCount = 0;
    for (const other of this.vehicles) {
      if (other.active && !other.wrecking && Math.abs(other.z - zStart) < 22) {
        bandCount++;
      }
    }
    // Keep at most 2 vehicles in any 22m slice so open weaving lanes always exist
    if (bandCount >= 2) return false;

    // Shuffle all 4 highway lanes and pick the first one with safe longitudinal & side clearance
    const laneOrder = [0, 1, 2, 3];
    for (let i = laneOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = laneOrder[i];
      laneOrder[i] = laneOrder[j];
      laneOrder[j] = tmp;
    }

    let chosenLane = -1;
    for (const li of laneOrder) {
      const lx = LANE_XS[li];
      let blocked = false;
      // Leave generous clearance around the wide captive containment truck
      if (
        this.captiveTruck &&
        Math.abs(this.captiveTruck.z - zStart) < 26 &&
        Math.abs(this.captiveTruck.x - lx) < 4.2
      ) {
        blocked = true;
      }
      if (!blocked) {
        for (const other of this.vehicles) {
          if (!other.active || other.wrecking) continue;
          const dx = Math.abs(other.x - lx);
          const dz = Math.abs(other.z - zStart);
          // Same-lane clearance (30m) + prevent tight side-by-side walls in adjacent lanes (14m)
          if ((dx < 2.6 && dz < 30) || (dx < 5.6 && dz < 14)) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        chosenLane = li;
        break;
      }
    }
    if (chosenLane < 0) return false;

    const x = LANE_XS[chosenLane];
    const inOpening = this.runElapsed < 30;
    const roll = Math.random();
    let kind: HumanVehicleKind;
    if (civilianOnly) {
      kind = roll < 0.45 ? 'sedan' : roll < 0.78 ? 'muscle' : 'bike';
    } else if (inOpening) {
      // Heavy civilian traffic in the first 30s (only ~8% patrol vans)
      kind =
        roll < 0.4 ? 'sedan' : roll < 0.7 ? 'muscle' : roll < 0.92 ? 'bike' : 'van';
    } else {
      kind =
        roll < 0.35 ? 'sedan' : roll < 0.64 ? 'muscle' : roll < 0.85 ? 'bike' : 'van';
    }

    const color =
      kind === 'van'
        ? 0x1e293b
        : HUMAN_CAR_COLORS[this.nextVehicleId % HUMAN_CAR_COLORS.length];

    const built = buildHumanVehicleMesh(kind, color);
    built.group.position.set(x, 0, zStart);
    this.trafficRoot.add(built.group);

    // Scale civilian speed comfortably below player cruise speed (0.76 * topSpeed)
    // so traffic steadily flows toward the player for constant scare & hijack opportunities!
    const speedRatio =
      kind === 'muscle'
        ? 0.48
        : kind === 'bike'
          ? 0.45
          : kind === 'van'
            ? 0.38
            : 0.4;
    const vehicleSpeed =
      this.stats.topSpeed * (speedRatio + Math.random() * 0.08);

    this.vehicles.push({
      id: this.nextVehicleId++,
      kind,
      group: built.group,
      panicBarBg: built.panicBarBg,
      panicBarFill: built.panicBarFill,
      hijackRing: built.hijackRing,
      shieldRing: built.shieldRing,
      spotlightCone: built.spotlightCone,
      laneIndex: chosenLane,
      x,
      z: zStart,
      speed: vehicleSpeed,
      panic: 0,
      shieldActive: kind === 'van',
      wrecking: false,
      wreckTimer: 0,
      spinVel: 0,
      driftVx: 0,
      baseDread: kind === 'van' ? 120 : kind === 'muscle' ? 85 : kind === 'bike' ? 75 : 65,
      active: true,
    });
    return true;
  }

  private addWantedHeat(amount: number, reason: string): void {
    this.wantedHeat = Math.min(195, this.wantedHeat + amount);
    this.wantedCoolTimer = 22;

    let newStars = 0;
    for (let s = 1; s <= 5; s++) {
      if (this.wantedHeat >= WANTED_THRESHOLDS[s]) newStars = s;
    }

    if (newStars > this.wantedStars) {
      this.wantedStars = newStars;
      // Dispatch police immediately when a new wanted star lights up!
      this.policeSpawnTimer = Math.min(this.policeSpawnTimer, 0.65);
      soundEngine.playPoliceSirenBurst();

      const starStr = '★'.repeat(newStars) + '☆'.repeat(5 - newStars);
      const sub =
        newStars >= 5
          ? 'MAX HEAT · CRYPTID MANHUNT!'
          : newStars >= 3
            ? `${reason} · INTERCEPTOR SQUAD INBOUND!`
            : `${reason} · POLICE CHASING!`;

      this.pushCallout(`${starStr} WANTED`, sub, '#FF2A54', 50, 32);
      this.setToast(`WANTED LEVEL ${newStars}: Police Interceptors are pursuing you!`, 3.2);
      this.hudThrottle = 0.065;
    }
  }

  private spawnPoliceCruiser(): boolean {
    // Alternate between roaring up from behind (+Z) and intercepting from ahead (-Z)
    const fromBehind = this.nextVehicleId % 2 === 0;
    const zStart = fromBehind ? 19 : -62;

    // Pick a lane clear of other cars and close to player's flank
    let chosenLane = 0;
    let bestScore = Infinity;
    for (let li = 0; li < LANE_XS.length; li++) {
      const lx = LANE_XS[li];
      let blocked = false;
      for (const other of this.vehicles) {
        if (!other.active || other.wrecking) continue;
        if (Math.abs(other.x - lx) < 2.6 && Math.abs(other.z - zStart) < 18) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      // Prefer a neighboring lane rather than spawning dead-center on top of the player
      const distToPlayer = Math.abs(lx - this.playerX);
      const score = Math.abs(distToPlayer - 3.2);
      if (score < bestScore) {
        bestScore = score;
        chosenLane = li;
      }
    }

    const x = LANE_XS[chosenLane];
    const built = buildHumanVehicleMesh('police', 0x0f172a);
    built.group.position.set(x, 0, zStart);
    this.trafficRoot.add(built.group);

    const flankSide = x >= this.playerX ? 1 : -1;
    const initSpeed = fromBehind
      ? this.playerSpeed + 14 + this.wantedStars * 2
      : Math.max(18, this.playerSpeed - 10);

    this.vehicles.push({
      id: this.nextVehicleId++,
      kind: 'police',
      group: built.group,
      panicBarBg: built.panicBarBg,
      panicBarFill: built.panicBarFill,
      hijackRing: built.hijackRing,
      policeStrobeL: built.policeStrobeL,
      policeStrobeR: built.policeStrobeR,
      policeGlowPool: built.policeGlowPool,
      laneIndex: chosenLane,
      x,
      z: zStart,
      speed: initSpeed,
      panic: 0,
      shieldActive: false,
      wrecking: false,
      wreckTimer: 0,
      spinVel: 0,
      driftVx: 0,
      baseDread: 165,
      active: true,
      isPolice: true,
      pursuitTimer: 0,
      flankSide,
      ramTimer: Math.max(1.8, 3.6 - this.wantedStars * 0.35),
    });

    soundEngine.playPoliceSirenBurst();
    return true;
  }

  private spawnCaptiveTruck(): void {
    // Pick a locked cryptid eligible for the current highway route (route-exclusives ONLY spawn on their own route, boss-exclusives never spawn in trucks!)
    const eligible = RIDERS.filter(
      (r) =>
        !r.bossExclusive &&
        !this.save.unlockedRiders.includes(r.id) &&
        !this.rescuedThisRun.includes(r.id) &&
        (!r.exclusiveRoute || r.exclusiveRoute === this.currentBiome),
    );
    if (eligible.length === 0) return;

    const routeExclusives = eligible.filter(
      (r) => r.exclusiveRoute === this.currentBiome,
    );
    const pool =
      routeExclusives.length > 0 && Math.random() < 0.65
        ? routeExclusives
        : eligible;

    const captive = pool[Math.floor(Math.random() * pool.length)];
    const truck = buildCaptiveTruckMesh(captive);
    truck.x = Math.random() < 0.5 ? -2.2 : 2.2;
    truck.z = -125;
    truck.speed = Math.max(24, this.stats.topSpeed * 0.64);
    truck.group.position.set(truck.x, 0, truck.z);
    this.trafficRoot.add(truck.group);
    this.captiveTruck = truck;

    const routeInfo = captive.exclusiveRoute
      ? HIGHWAY_BIOMES[captive.exclusiveRoute]
      : null;

    this.setToast(
      routeInfo
        ? `${routeInfo.zoneName.toUpperCase()} EXCLUSIVE! Free ${captive.name} (${captive.poolNumber}) from the Captive Truck!`
        : `CAPTIVE TRUCK AHEAD! Free ${captive.name} (${captive.poolNumber}) with Scares or Leap On [F]!`,
      4.5,
    );
    this.pushCallout(
      `CAPTIVE: ${captive.name.toUpperCase()}`,
      routeInfo
        ? `${routeInfo.zoneName.toUpperCase()} EXCLUSIVE · BREAK CAGE!`
        : 'BREAK THE CAGE TO UNLOCK!',
      routeInfo ? routeInfo.accentHex : '#8CFF2E',
      50,
      26,
    );
  }

  private takeDamage(baseAmount: number, reason: string): void {
    // Bigfoot's secret monster truck is completely invincible — Integrity never drops!
    if (this.isDrivingSecretTruck()) return;
    if (this.invulnTimer > 0) return;

    // Dread Bank Crash Shield absorbs 1 full crash with zero HP loss & preserves streaks!
    if (this.crashShieldActive) {
      this.crashShieldActive = false;
      this.invulnTimer = 0.95;
      this.shakeIntensity = 0.45;
      this.hitstopTimer = 0.035;
      soundEngine.playHit(false);
      gamepadManager.rumble(0.45, 0.7, 160);
      this.spawnShockwave(new THREE.Vector3(this.playerX, 1.2, 0), 7.5, '#38BDF8', false, 0.45);
      this.spawnSparkBurst(new THREE.Vector3(this.playerX, 1.2, 0), '#38BDF8', 22);
      this.pushCallout('SHIELD BLOCKED CRASH!', `${reason} ABSORBED`, '#38BDF8', 50, 34);
      this.emitHud();
      return;
    }

    const bike = getBike(this.save.equipped.bike);
    const modeMult =
      this.controlMode === 'on_foot'
        ? this.stats.footDamageMult
        : this.controlMode === 'stolen_van'
          ? 0.55
          : this.controlMode === 'stolen_police'
            ? 0.68
            : bike.armorScale;

    const dmg = Math.max(1, Math.round(baseAmount * modeMult));
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.95;
    this.damageFlash = 1.0;
    const hadNearMiss = this.nearMissStreak > 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.nearMissStreak = 0;
    this.shakeIntensity = 0.85;
    this.hitstopTimer = 0.055;
    soundEngine.playHit(this.controlMode === 'on_foot');
    gamepadManager.rumble(0.95, 0.75, 260);
    this.spawnShockwave(new THREE.Vector3(this.playerX, 0.95, 0), 3.6, '#FF2A54', false, 0.34);

    this.pushCallout(
      `-${dmg} INTEGRITY`,
      this.controlMode === 'on_foot'
        ? `${reason} · VULNERABLE ON FOOT!`
        : hadNearMiss
          ? `${reason} · STREAK RESET!`
          : reason,
      '#FF2A54',
      50,
      36,
    );

    if (this.hp <= 0) {
      this.finishRun(true);
    } else {
      this.emitHud();
    }
  }

  private finishRun(endedByDefeat: boolean): void {
    this.screen = 'SUMMARY';
    soundEngine.stopEngine();
    this.held.clear();
    this.justPressed.clear();
    this.clearTouchInputs();
    this.callbacks.onRunComplete({
      dreadEarned: this.dreadThisRun,
      wreckedCount: this.wreckedCount,
      hijackedCount: this.hijackedCount,
      propsTriggered: this.propsTriggered,
      rescuedRiders: [...this.rescuedThisRun],
      bestCombo: this.bestCombo,
      bestNearMissStreak: this.bestNearMissStreak,
      maxMph: this.maxMph,
      distanceMiles: Number((this.distanceMeters / 1609).toFixed(2)),
      endedByDefeat,
      isNewRecord: this.dreadThisRun > this.save.bestRunDread,
    });
  }

  // ================================================================
  // MAIN SIMULATION & RENDER LOOP (GPU rAF / Software WebGL afterDraw)
  // ================================================================
  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Poll PlayStation / Xbox / standard Gamepad once per frame (never double-fires across screens)
    const gp = gamepadManager.poll();

    if (this.screen === 'PLAYING') {
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
      }
      if (this.biomeTransitionFlash > 0) {
        this.biomeTransitionFlash = Math.max(0, this.biomeTransitionFlash - dt * 1.65);
      }
      if (this.offRampBankTimer > 0) {
        this.offRampBankTimer = Math.max(0, this.offRampBankTimer - dt);
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepGameplay(dt, gp);
      }
      this.stepVfx(dt);
      this.stepAtmosphere(dt, this.playerSpeed);
      this.updateChaseCamera(dt);
      this.stepFreedMonsterLeaps(dt);
    } else {
      if (gp.connected) {
        this.callbacks.onGamepadMenu?.(gp);
      }
      if (this.screen === 'TITLE' || this.screen === 'GARAGE') {
        this.stepShowcase(dt);
        this.stepAtmosphere(dt, 14);
        this.stepVfx(dt);
      }
    }

    this.justPressed.clear();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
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
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepShowcase(dt: number): void {
    this.showcaseAngle += dt * (this.screen === 'GARAGE' ? 0.65 : 0.28);

    // Roll road gently under idling hero motorcycle!
    this.world.roadTexture.offset.y -= dt * 0.45;
    this.scrollScenery(dt, 14);

    if (this.controlMode !== 'own_bike') {
      this.controlMode = 'own_bike';
      this.clearStolenVehicleMesh();
      this.attachMonsterForMode('own_bike');
    }

    this.bikeRig.bodyGroup.rotation.set(0, 0, 0);
    this.bikeRig.bodyGroup.position.y = Math.sin(this.elapsed * 22) * 0.016;
    this.bikeRig.frontWheel.rotation.x += dt * 7;
    for (const rw of this.bikeRig.rearWheels) rw.rotation.x += dt * 7;
    this.animateMonsterDetails(dt, 0.35);

    const isTruckShowcase = this.isSecretTruckRun();
    if (this.screen === 'GARAGE') {
      // Dynamically frame the selected rider & bike dead-center in the open LEFT viewport
      // beside the right-anchored Garage panel across all desktop widths!
      const sway = Math.sin(this.elapsed * 0.9) * 0.14;
      this.bikeRig.root.visible = true;
      this.bikeRig.root.position.set(0, 0, 0);
      this.bikeRig.root.rotation.set(0, Math.PI + sway, 0);
      this.bikeRig.bodyGroup.rotation.z = Math.sin(this.elapsed * 1.3) * 0.04;

      const viewW = this.container.clientWidth || window.innerWidth;
      const panelW = viewW >= 1280 ? 740 : viewW >= 1024 ? 680 : 0;
      const dist = isTruckShowcase ? 7.1 : 5.6;
      const targetFov = 54;
      const halfW =
        dist * Math.tan(THREE.MathUtils.degToRad(targetFov / 2)) * this.camera.aspect;
      // Place rider at the horizontal center of the open left window (NDC = -panelW / viewW)
      const camOffsetX = panelW > 0 ? (panelW / Math.max(1, viewW)) * halfW : 0;

      _camGoal.set(camOffsetX, isTruckShowcase ? 2.45 : 1.85, dist);
      _camLookGoal.set(camOffsetX, isTruckShowcase ? 1.85 : 1.62, 0);
    } else {
      // Heroic Title cover shot: your 3D monster roaring down the haunted pine highway
      // framed right against the giant illustrated harvest moon!
      const sway = Math.sin(this.elapsed * 0.65) * 0.09;
      this.bikeRig.root.visible = true;
      this.bikeRig.root.rotation.set(0, Math.PI + sway, 0);
      this.bikeRig.bodyGroup.rotation.z = Math.sin(this.elapsed * 1.1) * 0.035;

      if (this.camera.aspect < 1.0) {
        // Portrait layout: center rider cleanly in frame and pull back so nothing crops off edges
        const aspectScale = 1 / Math.max(0.45, Math.min(1.0, this.camera.aspect));
        const portraitDist = Math.min(
          isTruckShowcase ? 12.2 : 9.4,
          (isTruckShowcase ? 6.6 : 5.1) * Math.pow(aspectScale, 0.65),
        );
        this.bikeRig.root.position.set(0, 0, 0.1);
        _camGoal.set(0, isTruckShowcase ? 2.55 : 1.98, portraitDist);
        _camLookGoal.set(0, isTruckShowcase ? 1.55 : 1.28, -0.4);
      } else {
        this.bikeRig.root.position.set(0.85, 0, 0.1);
        _camGoal.set(
          isTruckShowcase ? -1.15 : -0.85,
          isTruckShowcase ? 2.55 : 1.95,
          isTruckShowcase ? 6.9 : 5.4,
        );
        _camLookGoal.set(-0.55, isTruckShowcase ? 1.85 : 1.55, -2.0);
      }
    }

    // Flicker exhaust flames subtly on Title/Garage idle so the bike feels alive!
    for (const fl of this.bikeRig.exhaustFlames) {
      fl.visible = true;
      const flick = 0.55 + Math.sin(this.elapsed * 28) * 0.25;
      fl.scale.set(0.85, flick, 0.85);
    }

    const showcaseFov = this.screen === 'GARAGE' ? 54 : 58;
    if (Math.abs(this.camera.fov - showcaseFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, showcaseFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 5.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 5.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 5.5, dt);
    _camLookCurr.lerp(_camLookGoal, 1 - Math.exp(-6 * dt));
    this.camera.lookAt(_camLookCurr);
  }

  private scrollScenery(dt: number, speed: number): void {
    const dz = speed * dt;
    for (const chunk of this.world.sceneryChunks) {
      chunk.position.z += dz;
      if (chunk.position.z > 65) {
        chunk.position.z -= 320;
      }
    }
    for (const prop of this.world.props) {
      prop.z += dz;
      if (prop.z > 45) {
        prop.z -= 320;
        prop.triggered = false;
        prop.activeTimer = 0;
        prop.effectMesh.visible = false;
        if (prop.lampBulb) {
          (prop.lampBulb.material as THREE.MeshBasicMaterial).color.setHex(
            HIGHWAY_BIOMES[this.currentBiome].lampBulb,
          );
        }
      }
      prop.group.position.z = prop.z;
      if (prop.activeTimer > 0) {
        prop.activeTimer -= dt;
        prop.effectMesh.rotation.z += dt * 8;
        if (prop.kind === 'barrel') {
          const s = 1 + Math.sin(this.elapsed * 20) * 0.25;
          prop.effectMesh.scale.setScalar(s);
        }
        if (prop.activeTimer <= 0) prop.effectMesh.visible = false;
      }
    }
  }

  private stepGameplay(dt: number, gp: GamepadFrameState): void {
    // Edge-triggered actions (Keyboard + PlayStation/Standard Gamepad)
    if (this.justPressed.has('Escape') || this.justPressed.has('KeyP') || gp.justPressed.pause) {
      this.callbacks.onPauseRequest();
      return;
    }
    if (this.justPressed.has('KeyF') || gp.justPressed.hijack) this.triggerLeapOrHijack();
    if (this.justPressed.has('Space') || gp.justPressed.scare) this.triggerPrimaryScare();
    if (this.justPressed.has('KeyQ') || gp.justPressed.signature) this.triggerSignaturePower();
    if (
      this.justPressed.has('ShiftLeft') ||
      this.justPressed.has('ShiftRight') ||
      gp.justPressed.nitro
    ) {
      this.triggerNitro();
    }
    if (gp.justPressed.prevScare) this.cycleScare(-1);
    if (gp.justPressed.nextScare) this.cycleScare(1);
    if (gp.justPressed.radioNext) this.callbacks.onRadioNext?.();
    if (gp.justPressed.radioToggle) this.callbacks.onRadioToggle?.();
    if (gp.justPressed.toggleDock) this.callbacks.onToggleDock?.();

    if (this.justPressed.has('Digit1')) this.selectAndTriggerScare('thunder_rev');
    if (this.justPressed.has('Digit2')) this.selectAndTriggerScare('highbeam_loom');
    if (this.justPressed.has('Digit3')) this.selectAndTriggerScare('prop_havoc');
    if (this.justPressed.has('Digit4')) this.selectAndTriggerScare('banshee_wail');
    if (this.justPressed.has('Digit5')) this.selectAndTriggerScare('hellfire_scorch');

    // Dread Bank spending hotkeys (Z = Crash Shield, X = Speed Burst, C = Free Cage Break)
    if (this.justPressed.has('KeyZ')) this.spendDreadOn('crash_shield');
    if (this.justPressed.has('KeyX')) this.spendDreadOn('speed_burst');
    if (this.justPressed.has('KeyC')) this.spendDreadOn('cage_break');

    // Timers
    this.runElapsed += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.wheelieTimer > 0) this.wheelieTimer -= dt;
    if (this.loomTimer > 0) this.loomTimer -= dt;
    if (this.leapAnimTimer > 0) this.leapAnimTimer = Math.max(0, this.leapAnimTimer - dt);
    if (this.hijackThrowTimer > 0) this.hijackThrowTimer = Math.max(0, this.hijackThrowTimer - dt);
    if (this.darknessTimer > 0) this.darknessTimer = Math.max(0, this.darknessTimer - dt);
    if (this.speedBurstTimer > 0) this.speedBurstTimer = Math.max(0, this.speedBurstTimer - dt);
    if (this.statusToastTimer > 0) {
      this.statusToastTimer -= dt;
      if (this.statusToastTimer <= 0) this.statusToast = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    for (const m of SCARE_MECHANICS) {
      if (this.scareCooldowns[m.id] > 0) {
        this.scareCooldowns[m.id] = Math.max(0, this.scareCooldowns[m.id] - dt);
      }
    }
    if (this.signatureCooldown > 0) {
      this.signatureCooldown = Math.max(0, this.signatureCooldown - dt);
    }
    if (this.hijackCooldown > 0) {
      this.hijackCooldown = Math.max(0, this.hijackCooldown - dt);
    }
    if (this.nitroActive) {
      this.nitroTimer -= dt;
      this.nitroFrac = Math.max(0, this.nitroTimer / Math.max(0.5, this.stats.nitroDuration));
      if (this.nitroTimer <= 0) {
        this.nitroActive = false;
        this.nitroFrac = 0;
      }
    }

    // Inputs (Keyboard + On-Screen Touch Pads + 3D Canvas Drag-to-Steer + PlayStation/Gamepad)
    const kbThrottle =
      (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0) -
      (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0);
    const touchThrottle =
      (this.touchHeld.throttle ? 1 : 0) - (this.touchHeld.brake ? 1 : 0);
    const throttle = THREE.MathUtils.clamp(kbThrottle + touchThrottle + gp.throttle, -1, 1);

    const kbSteer =
      (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0) -
      (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0);
    const touchBtnSteer =
      (this.touchHeld.right ? 1 : 0) - (this.touchHeld.left ? 1 : 0);

    let steer = THREE.MathUtils.clamp(kbSteer + touchBtnSteer + gp.steer, -1, 1);
    if (steer === 0 && this.dragSteerActive) {
      steer = THREE.MathUtils.clamp((this.dragTargetX - this.playerX) * 0.9, -1, 1);
    }

    // Determine top & cruise speed based on active vehicle / on-foot mode!
    const darkBoost = this.darknessTimer > 0 ? 1 + this.stats.darkSpeedBonus : 1;
    let modeTop = this.stats.topSpeed;
    let modeSteer = this.stats.turnRate;
    if (this.controlMode === 'on_foot') {
      modeTop = 23; // Vulnerable slower highway sprint
      modeSteer = 14.5;
    } else if (this.controlMode === 'stolen_muscle') {
      modeTop = this.stats.topSpeed * 1.15;
      modeSteer = 15.5;
    } else if (this.controlMode === 'stolen_police') {
      modeTop = this.stats.topSpeed * 1.18;
      modeSteer = 16.0;
    } else if (this.controlMode === 'stolen_van') {
      modeTop = this.stats.topSpeed * 0.94;
      modeSteer = 11.5;
    } else if (this.controlMode === 'stolen_sedan') {
      modeTop = this.stats.topSpeed * 0.98;
      modeSteer = 13.5;
    } else if (this.controlMode === 'stolen_bike') {
      modeTop = this.stats.topSpeed * 1.06;
      modeSteer = 17.5;
    }

    const speedBurstActive = this.speedBurstTimer > 0;
    const maxSpd =
      (modeTop +
        (this.nitroActive ? this.stats.nitroSpeedBonus : 0) +
        (speedBurstActive ? 26 : 0)) *
      darkBoost;
    const minCruise = this.controlMode === 'on_foot' ? 14 : maxSpd * 0.48;
    const targetSpeed =
      this.nitroActive || speedBurstActive
        ? maxSpd
        : throttle > 0
          ? maxSpd
          : throttle < 0
            ? minCruise
            : maxSpd * 0.76;

    this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 3.2, dt);
    this.playerVx = THREE.MathUtils.damp(this.playerVx, steer * modeSteer, 11, dt);
    if (this.barrierImpactCooldown > 0) {
      this.barrierImpactCooldown = Math.max(0, this.barrierImpactCooldown - dt);
    }
    const drivingTruck = this.isDrivingSecretTruck();
    const edgeMargin = drivingTruck ? 1.35 : 0.85;
    const rawNextX = this.playerX + this.playerVx * dt;
    if (
      drivingTruck &&
      Math.abs(rawNextX) >= ROAD_HALF_WIDTH - edgeMargin &&
      Math.abs(this.playerVx) > 2.2 &&
      this.barrierImpactCooldown <= 0
    ) {
      // Monster truck scrapes & shoves off highway guardrails with brief slowdown & zero damage!
      const railSide = Math.sign(rawNextX) || 1;
      this.barrierImpactCooldown = 0.5;
      this.playerSpeed = Math.max(16, this.playerSpeed * 0.88);
      this.playerVx = -railSide * 6.5;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
      soundEngine.playHit(false);
      gamepadManager.rumble(0.45, 0.65, 120);
      _v1.set(railSide * (ROAD_HALF_WIDTH - 0.4), 1.0, -0.6);
      this.spawnSparkBurst(_v1, '#FF9F1C', 14);
    }
    this.playerX = THREE.MathUtils.clamp(
      rawNextX,
      -ROAD_HALF_WIDTH + edgeMargin,
      ROAD_HALF_WIDTH - edgeMargin,
    );

    // Distance & highway scrolling
    this.distanceMeters += this.playerSpeed * dt;
    this.world.roadTexture.offset.y -= (this.playerSpeed * dt) / 19.2;
    this.scrollScenery(dt, this.playerSpeed);

    // Monster truck plows straight through roadside barrels / obstacles with brief slowdown & zero damage!
    if (drivingTruck) {
      for (const prop of this.world.props) {
        if (prop.triggered || prop.kind !== 'barrel') continue;
        if (Math.abs(prop.x - this.playerX) < 2.8 && Math.abs(prop.z) < 3.4) {
          this.triggerRoadsideProp(prop, 1.0);
          this.playerSpeed = Math.max(16, this.playerSpeed * 0.86);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
          gamepadManager.rumble(0.5, 0.7, 130);
        }
      }
    }

    const mph = Math.round(this.playerSpeed * 2.15);
    if (mph > this.maxMph) this.maxMph = mph;

    // Animate player rig (leap arc, bike lean into corners, wheelie, monster heave throw, on-foot sprint!)
    const leapY = this.leapAnimTimer > 0 ? Math.sin((this.leapAnimTimer / 0.45) * Math.PI) * 2.5 : 0;
    const throwWhip =
      this.hijackThrowTimer > 0
        ? Math.sin((this.hijackThrowTimer / 0.52) * Math.PI * 1.35) * this.hijackThrowSide
        : 0;
    const targetLean = steer * (drivingTruck ? 0.1 : 0.22);
    this.bikeLean = THREE.MathUtils.damp(this.bikeLean, targetLean, 10, dt);

    if (this.controlMode === 'own_bike' || this.controlMode === 'stolen_bike') {
      this.bikeRig.root.position.set(this.playerX, leapY, 0);
      this.bikeRig.bodyGroup.rotation.z = this.bikeLean - throwWhip * 0.24;
      const wPitch = this.wheelieTimer > 0 ? (drivingTruck ? -0.18 : -0.34) : 0;
      this.bikeRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.bikeRig.bodyGroup.rotation.x,
        wPitch,
        10,
        dt,
      );
      this.bikeRig.steerGroup.rotation.y = THREE.MathUtils.damp(
        this.bikeRig.steerGroup.rotation.y,
        -steer * (drivingTruck ? 0.18 : 0.3),
        12,
        dt,
      );
      const wheelSpin = this.playerSpeed * dt * 1.1;
      this.bikeRig.frontWheel.rotation.x += wheelSpin;
      for (const rw of this.bikeRig.rearWheels) rw.rotation.x += wheelSpin;

      const showFlame = this.nitroActive || speedBurstActive || throttle > 0;
      for (const f of this.bikeRig.exhaustFlames) {
        f.visible = showFlame;
        if (showFlame) {
          f.scale.set(
            1,
            (this.nitroActive || speedBurstActive ? 2.0 : 0.9) + Math.sin(this.elapsed * 45) * 0.25,
            1,
          );
        }
      }
      const hlMat = this.bikeRig.headlightCone.material as THREE.MeshBasicMaterial;
      hlMat.opacity = this.wheelieTimer > 0 ? 0.42 : 0.14;
    } else if (this.controlMode === 'on_foot') {
      this.footRunCycle += dt * (this.nitroActive ? 18 : 13);
      const stride = Math.sin(this.footRunCycle);
      this.monsterRig.root.position.set(
        this.playerX,
        leapY + Math.abs(stride) * 0.26,
        0,
      );
      this.monsterRig.root.rotation.set(0, 0, -steer * 0.18 + stride * 0.06);
      const loomScale = this.loomTimer > 0 ? 1.42 : 1.0;
      this.monsterRig.root.scale.setScalar(
        THREE.MathUtils.damp(this.monsterRig.root.scale.x, loomScale, 12, dt),
      );
    } else if (this.stolenVehicleGroup) {
      this.stolenVehicleGroup.position.set(this.playerX, leapY, 0);
      this.stolenVehicleGroup.rotation.z = this.bikeLean * 0.28 - throwWhip * 0.09;
      this.stolenVehicleGroup.rotation.y = 0;
      // Monster visibly lunges & whips sideways while slinging the driver out of the cab!
      if (this.hijackBustRig) {
        this.hijackBustRig.root.rotation.z = -throwWhip * 0.42;
        this.hijackBustRig.root.position.x = throwWhip * 0.34;
      }
      // Keep the stolen Police Interceptor's red/blue lightbars strobing!
      if (this.stolenPoliceStrobes) {
        const flashRed = Math.floor(this.elapsed * 9.5) % 2 === 0;
        if (this.stolenPoliceStrobes.l) {
          (this.stolenPoliceStrobes.l.material as THREE.MeshBasicMaterial).opacity = flashRed ? 0.95 : 0.14;
        }
        if (this.stolenPoliceStrobes.r) {
          (this.stolenPoliceStrobes.r.material as THREE.MeshBasicMaterial).opacity = flashRed ? 0.14 : 0.95;
        }
        if (this.stolenPoliceStrobes.pool) {
          (this.stolenPoliceStrobes.pool.material as THREE.MeshBasicMaterial).color.setHex(
            flashRed ? 0xff1e42 : 0x2563eb,
          );
        }
      }
    }

    // Cosmetic Out of Lines Neon Trail
    if (this.save.equipped.cosmetics.includes('out_of_lines_aura')) {
      this.neonTrailTimer -= dt;
      if (this.neonTrailTimer <= 0) {
        this.neonTrailTimer = 0.055;
        const colors = ['#FF5412', '#8CFF2E', '#67E8F9', '#FF2A54'];
        _v1.set(this.playerX, 0.35, 1.4);
        this.spawnSparkBurst(_v1, colors[Math.floor(this.elapsed * 7) % colors.length], 1);
      }
    }

    this.animateMonsterDetails(dt, Math.min(1, this.playerSpeed / 50));
    soundEngine.updateEngine(
      Math.min(1, this.playerSpeed / Math.max(1, this.stats.topSpeed)),
      this.controlMode === 'on_foot',
      this.nitroActive,
      this.controlMode,
      throttle,
    );

    // Step Highway Traffic, Captive Containment Truck, Boss Demon Chase & Random Off-Ramps
    this.stepTrafficAndCaptive(dt);
    this.stepBossChase(dt);
    this.stepOffRamps(dt);

    // Advance only the active front announcement in the FIFO queue (~1s each)
    if (this.callouts.length > 0) {
      this.callouts[0].age += dt;
      if (this.callouts[0].age >= CALLOUT_DURATION) {
        this.callouts.shift();
        this.hudThrottle = 0.065;
      }
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private stepTrafficAndCaptive(dt: number): void {
    // Count live non-wrecking cars currently ahead in the visible highway chase zone
    let aheadVisibleCount = 0;
    for (const v of this.vehicles) {
      if (v.active && !v.wrecking && v.z < 4 && v.z > -105) {
        aheadVisibleCount++;
      }
    }

    const inOpening = this.runElapsed < 30;
    const maxTraffic = inOpening ? 12 : 11;
    const minAheadVisible = inOpening ? 3 : 2;

    // Keep the highway steadily populated with civilian targets ahead, spaced for clean weaving
    this.vehicleSpawnTimer -= dt;
    if (this.vehicles.length < maxTraffic && (this.vehicleSpawnTimer <= 0 || aheadVisibleCount < minAheadVisible)) {
      const zSpawn =
        aheadVisibleCount < minAheadVisible
          ? -82 - Math.random() * 28
          : -112 - Math.random() * 34;
      const spawned = this.spawnHumanVehicle(zSpawn, inOpening && Math.random() < 0.65);
      if (spawned) {
        this.vehicleSpawnTimer = inOpening
          ? 0.78 + Math.random() * 0.42
          : 0.92 + Math.random() * 0.48;
      } else {
        this.vehicleSpawnTimer = 0.24;
      }
    }

    // Count active pursuing police cruisers & handle Police Interceptor dispatching
    let activePoliceCount = 0;
    let closestPoliceDist = Infinity;
    for (const v of this.vehicles) {
      if (v.active && !v.wrecking && v.isPolice) {
        activePoliceCount++;
        const pd = Math.hypot(v.x - this.playerX, v.z);
        if (pd < closestPoliceDist) closestPoliceDist = pd;
      }
    }
    this.policeChasingCount = activePoliceCount;

    const targetPolice =
      this.wantedStars <= 0
        ? 0
        : this.wantedStars === 1
          ? 1
          : this.wantedStars <= 3
            ? 2
            : this.wantedStars === 4
              ? 3
              : 4;

    if (this.wantedStars >= 1 && activePoliceCount < targetPolice) {
      this.policeSpawnTimer -= dt;
      if (this.policeSpawnTimer <= 0) {
        if (this.spawnPoliceCruiser()) {
          this.policeSpawnTimer = Math.max(1.4, 4.0 - this.wantedStars * 0.5);
        } else {
          this.policeSpawnTimer = 0.5;
        }
      }
    }

    // Slow heat cooldown only when no crimes committed recently & no cops close
    if (this.wantedCoolTimer > 0) {
      this.wantedCoolTimer -= dt;
    } else if (this.wantedHeat > 0 && closestPoliceDist > 34) {
      this.wantedHeat = Math.max(0, this.wantedHeat - dt * 3.5);
      let sNow = 0;
      for (let s = 1; s <= 5; s++) {
        if (this.wantedHeat >= WANTED_THRESHOLDS[s]) sNow = s;
      }
      if (sNow < this.wantedStars) {
        this.wantedStars = sNow;
        if (sNow === 0) {
          this.pushCallout('HEAT EVADED!', 'POLICE LOST YOUR TRAIL', '#8CFF2E', 50, 36);
        }
      }
    }

    // Spawn Captive Containment Truck periodically if locked monsters remain
    if (!this.captiveTruck) {
      this.captiveSpawnTimer -= dt;
      if (this.captiveSpawnTimer <= 0) {
        this.spawnCaptiveTruck();
        this.captiveSpawnTimer = 22;
      }
    }

    let bestHijack: HighwayVehicle | null = null;
    let bestHijackDist = Infinity;
    let exposedToSpotlight = false;
    const sirenSources: SpatialSirenSource[] = [];

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (!v.active) {
        this.vehicles.splice(i, 1);
        continue;
      }

      if (v.wrecking) {
        v.wreckTimer -= dt;
        v.z += (this.playerSpeed - v.speed * 0.25) * dt;
        v.x += v.driftVx * dt;
        v.group.position.set(v.x, Math.max(0, Math.sin(v.wreckTimer * 6) * 0.9), v.z);
        v.group.rotation.y += v.spinVel * dt;
        v.group.rotation.z += v.spinVel * 0.4 * dt;
        if (v.wreckTimer <= 0 || v.z > 32) {
          this.trafficRoot.remove(v.group);
          this.vehicles.splice(i, 1);
        }
        continue;
      }

      // Active Police Interceptor Pursuit AI vs. Passive Civilian Traffic
      let policeLatVel = 0;
      if (v.isPolice) {
        v.pursuitTimer = (v.pursuitTimer ?? 0) + dt;
        v.ramTimer = (v.ramTimer ?? 2.6) - dt;

        const isRamming =
          (v.ramTimer ?? 1) <= 0 &&
          (v.ramTimer ?? 1) > -1.15 &&
          Math.abs(v.z) < 14;
        if ((v.ramTimer ?? 1) <= -1.15) {
          v.ramTimer = Math.max(1.6, 3.6 - this.wantedStars * 0.4) + Math.random() * 0.8;
        }

        // Pull right alongside z=0 when executing a PIT-ram; otherwise flank close in combat!
        const baseSlotZ = -2.0 - (v.id % 3) * 3.5;
        const slotZ = isRamming ? -0.4 : baseSlotZ;
        let desiredSpeed = this.playerSpeed;
        if (v.z > slotZ + 1.4) {
          // Surge forward faster than player to pull up alongside!
          desiredSpeed = this.playerSpeed + 13 + this.wantedStars * 2.4;
        } else if (v.z < slotZ - 2.0) {
          // Drop back onto player's quarter-panel to slam in
          desiredSpeed = Math.max(14, this.playerSpeed - (isRamming ? 14 : 10));
        } else {
          desiredSpeed = this.playerSpeed + Math.sin(this.elapsed * 2.2 + v.id) * 2.0;
        }
        v.speed = THREE.MathUtils.damp(v.speed, desiredSpeed, isRamming ? 6.0 : 4.2, dt);

        // Lateral flanking + periodic PIT-maneuver ram attempt!
        let flankSide = v.flankSide ?? 1;
        if (this.playerX + flankSide * 3.1 > ROAD_HALF_WIDTH - 1.3) flankSide = -1;
        if (this.playerX + flankSide * 3.1 < -ROAD_HALF_WIDTH + 1.3) flankSide = 1;
        v.flankSide = flankSide;

        const targetX = isRamming
          ? this.playerX
          : THREE.MathUtils.clamp(
              this.playerX + flankSide * 3.05,
              -ROAD_HALF_WIDTH + 1.25,
              ROAD_HALF_WIDTH - 1.25,
            );
        const lateralSpeed = isRamming ? 8.6 + this.wantedStars * 0.8 : 5.4;
        const steerStep = THREE.MathUtils.clamp((targetX - v.x) * 3.0, -lateralSpeed, lateralSpeed);
        policeLatVel = steerStep + v.driftVx;
        v.x = THREE.MathUtils.clamp(
          v.x + policeLatVel * dt,
          -ROAD_HALF_WIDTH + 1.15,
          ROAD_HALF_WIDTH - 1.15,
        );
        v.driftVx = THREE.MathUtils.damp(v.driftVx, 0, 3.8, dt);

        // Flash Red & Blue Roof Strobes + wet highway glow pool!
        const flashRed = Math.floor(this.elapsed * 10 + v.id) % 2 === 0;
        if (v.policeStrobeL) {
          (v.policeStrobeL.material as THREE.MeshBasicMaterial).opacity = flashRed ? 0.96 : 0.14;
          v.policeStrobeL.scale.setScalar(flashRed ? 1.18 : 0.85);
        }
        if (v.policeStrobeR) {
          (v.policeStrobeR.material as THREE.MeshBasicMaterial).opacity = flashRed ? 0.14 : 0.96;
          v.policeStrobeR.scale.setScalar(flashRed ? 0.85 : 1.18);
        }
        if (v.policeGlowPool) {
          const pm = v.policeGlowPool.material as THREE.MeshBasicMaterial;
          pm.color.setHex(flashRed ? 0xff1e42 : 0x2563eb);
          pm.opacity = isRamming ? 0.42 : 0.28;
        }
      } else {
        v.x = THREE.MathUtils.clamp(v.x + v.driftVx * dt, -ROAD_HALF_WIDTH + 1.1, ROAD_HALF_WIDTH - 1.1);
        v.driftVx = THREE.MathUtils.damp(v.driftVx, 0, 3.5, dt);
      }

      // Relative movement along highway (positive z moves behind player)
      const prevZ = v.z;
      const relSpeed = this.playerSpeed - v.speed;
      v.z += relSpeed * dt;

      // Feed 3D position & relative velocity of every active Police Cruiser into Doppler spatial audio
      if (v.isPolice) {
        sirenSources.push({
          id: v.id,
          x: v.x,
          y: 2.05,
          z: v.z,
          vx: policeLatVel - this.playerVx,
          vz: relSpeed,
        });
      }

      // Subtle panicked swerving when Panic > 30%
      if (v.panic > 30) {
        v.group.rotation.y = Math.sin(this.elapsed * 14 + v.id) * 0.14;
      } else {
        v.group.rotation.y = 0;
      }
      v.group.position.set(v.x, 0, v.z);

      // Update floating Panic Bar
      if (v.panic > 0) {
        v.panicBarBg.visible = true;
        v.panicBarFill.visible = true;
        const frac = THREE.MathUtils.clamp(v.panic / 100, 0.05, 1);
        v.panicBarFill.scale.x = frac;
        v.panicBarFill.position.x = -(1 - frac) * 1.04;
      }

      // Check hijack proximity (~25m ahead through ~9m passing alongside) when hijack is off cooldown
      const dx = Math.abs(v.x - this.playerX);
      const dz = Math.abs(v.z);
      const dist = Math.hypot(dx, dz);
      v.hijackRing.visible = false;
      if (this.hijackCooldown <= 0 && this.isVehicleHijackable(v) && dist < bestHijackDist) {
        bestHijackDist = dist;
        bestHijack = v;
      }

      // Skeptic Patrol Van Spotlight check!
      if (v.kind === 'van' && v.shieldActive && v.z > -1.5 && v.z < 12 && dx < 3.6) {
        exposedToSpotlight = true;
      }

      // Collision check with player (combined player + vehicle widths & swept Z so fast passes never tunnel)
      const drivingSecretTruck = this.isDrivingSecretTruck();
      const playerHalfW = drivingSecretTruck
        ? 1.5
        : this.controlMode === 'on_foot'
          ? 0.55
          : this.controlMode === 'own_bike' || this.controlMode === 'stolen_bike'
            ? 0.65
            : this.controlMode === 'stolen_van'
              ? 1.45
              : 1.3;
      const vehHalfW =
        v.kind === 'bike'
          ? 0.85
          : v.kind === 'sedan'
            ? 1.45
            : v.kind === 'muscle'
              ? 1.55
              : v.kind === 'police'
                ? 1.6
                : 1.75;
      const hitW = playerHalfW + vehHalfW;
      const hitL = v.kind === 'bike' ? 2.2 : v.kind === 'van' ? 3.8 : 3.5;
      const zOverlap = Math.max(prevZ, v.z) >= -hitL && Math.min(prevZ, v.z) <= hitL;
      if (dx < hitW && zOverlap && this.leapAnimTimer <= 0.05) {
        if (drivingSecretTruck) {
          // Bigfoot's monster truck plows straight through traffic, shoving vehicles aside with brief slowdown & zero damage!
          const pushDir = v.x >= this.playerX ? 1 : -1;
          v.shieldActive = false;
          if (v.shieldRing) v.shieldRing.visible = false;
          if (v.spotlightCone) v.spotlightCone.visible = false;
          v.x = THREE.MathUtils.clamp(
            v.x + pushDir * 1.5,
            -ROAD_HALF_WIDTH + 1.0,
            ROAD_HALF_WIDTH - 1.0,
          );
          this.wreckVehicle(v, 1.15);
          v.driftVx = pushDir * 24;
          v.spinVel = pushDir * 11;
          this.nearMissStreak = 0;
          this.playerSpeed = Math.max(16, this.playerSpeed * 0.78);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
          soundEngine.playHit(false);
          gamepadManager.rumble(0.75, 0.85, 190);
          _v1.set((v.x + this.playerX) * 0.5, 1.2, 0);
          this.spawnSparkBurst(_v1, '#FF7A29', 18);
        } else if ((this.nitroActive || this.speedBurstTimer > 0) && this.controlMode !== 'on_foot' && !v.isPolice) {
          // Active Nitro or Dread Speed Burst plows straight through civilian vehicles into a wreck!
          this.wreckVehicle(v, 1.25);
        } else {
          this.takeDamage(
            1,
            v.isPolice
              ? 'POLICE PIT RAM'
              : v.kind === 'bike'
                ? 'BIKER CLIP'
                : 'HIGHWAY CRASH',
          );
          const pushDir = v.x >= this.playerX ? 1 : -1;
          v.driftVx = pushDir * 9.5;
          this.playerVx = -pushDir * 9.5;
          if (relSpeed > 4) {
            this.playerSpeed = Math.max(12, this.playerSpeed * 0.86);
          }
          if (v.isPolice) {
            v.ramTimer = Math.max(1.8, 3.6 - this.wantedStars * 0.4);
          }
        }
      } else if (
        !v.nearMissed &&
        !v.wrecking &&
        prevZ < 0 &&
        v.z >= 0 &&
        dx >= hitW &&
        dx <= hitW + 2.45 &&
        this.playerSpeed >= 18
      ) {
        // Near-Miss! Player threaded cleanly past traffic without crashing!
        v.nearMissed = true;
        this.nearMissStreak++;
        if (this.nearMissStreak > this.bestNearMissStreak) {
          this.bestNearMissStreak = this.nearMissStreak;
        }
        const nmMult = this.getNearMissMultiplier();
        const nmBonus = Math.round(15 * this.getEffectiveDreadMult());
        this.dreadThisRun += nmBonus;
        this.nitroFrac = Math.min(1, this.nitroFrac + 0.05);
        const streakColor =
          this.nearMissStreak >= 10
            ? '#FFD166'
            : this.nearMissStreak >= 5
              ? '#8CFF2E'
              : '#38BDF8';
        _v1.set(this.playerX + (v.x >= this.playerX ? 1.0 : -1.0), 1.0, 0);
        this.spawnSparkBurst(_v1, streakColor, 7);
        soundEngine.playGarageClick();
        this.pushCallout(
          `NEAR MISS ${this.nearMissStreak}×`,
          `×${nmMult.toFixed(2)} DREAD MULT · +${nmBonus}`,
          streakColor,
          50,
          40,
        );
      }

      // Despawn cleanly once behind camera or far beyond horizon (give pursuing cops extra rear margin!)
      const rearDespawnZ = v.isPolice ? 34 : 22;
      if (v.z > rearDespawnZ || v.z < -195) {
        this.trafficRoot.remove(v.group);
        this.vehicles.splice(i, 1);
      }
    }

    // Distant incoming patrol wail while Wanted Stars are active & cruisers are inbound
    if (this.wantedStars >= 1 && sirenSources.length === 0) {
      sirenSources.push({
        id: -1,
        x: this.playerX > 0 ? -4.2 : 4.2,
        y: 2.05,
        z: -54,
        vx: 0,
        vz: 16,
      });
    }
    if (this.controlMode === 'stolen_police') {
      sirenSources.push({
        id: -99,
        x: this.playerX,
        y: 2.05,
        z: 0,
        vx: 0,
        vz: 0,
        isPlayerOwned: true,
      });
    }
    soundEngine.updateSpatialPoliceSirens(sirenSources, this.wantedStars);

    this.hijackTarget = bestHijack;
    if (bestHijack) {
      bestHijack.hijackRing.visible = true;
      bestHijack.hijackRing.rotation.z += dt * 3;
    }

    // Spotlight danger (extra punishing when vulnerable on foot!)
    this.inSpotlightWarning = exposedToSpotlight;
    if (exposedToSpotlight && !this.stats.immuneToFlash) {
      this.spotlightExposure += dt * (this.controlMode === 'on_foot' ? 1.9 : 0.75);
      if (this.spotlightExposure >= 0.85) {
        this.spotlightExposure = 0;
        this.takeDamage(1, 'SKEPTIC SPOTLIGHT');
      }
    } else {
      this.spotlightExposure = Math.max(0, this.spotlightExposure - dt * 1.4);
    }

    // Update Captive Containment Truck!
    if (this.captiveTruck) {
      const truck = this.captiveTruck;
      // Keep truck hovering around playable range (-65..+14) while active so player can catch & battle it!
      let truckSpeed = truck.speed;
      if (!truck.freed) {
        if (truck.z < -26) truckSpeed = Math.max(16, this.playerSpeed - 12);
        else if (truck.z > -8) truckSpeed = Math.min(this.playerSpeed + 6, this.stats.topSpeed * 0.92);
        else truckSpeed = this.playerSpeed * 0.94;
      } else {
        truckSpeed = 12;
        truck.freedTimer -= dt;
        // Shattered steel cage bars & padlock blast outward off the back of the truck!
        if (truck.cageBroken) {
          for (let bi = 0; bi < truck.cageBarPieces.length; bi++) {
            const piece = truck.cageBarPieces[bi];
            const vel = truck.cageBarVels[bi];
            const rot = truck.cageBarRots[bi];
            vel.y -= 18 * dt;
            piece.position.x += vel.x * dt;
            piece.position.y += vel.y * dt;
            piece.position.z += vel.z * dt;
            piece.rotation.x += rot.x * dt;
            piece.rotation.y += rot.y * dt;
            piece.rotation.z += rot.z * dt;
          }
          if (truck.freedTimer < 1.5) {
            truck.cageBars.visible = false;
          }
        }
      }

      const prevTruckZ = truck.z;
      truck.z += (this.playerSpeed - truckSpeed) * dt;
      truck.group.position.set(truck.x, 0, truck.z);

      // Flash strobes
      const flash = Math.sin(this.elapsed * 18) > 0;
      (truck.strobeL.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0xff5412 : 0x222836);
      (truck.strobeR.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0x222836 : 0x8cff2e);

      // Update Cage HP bar
      const hpFrac = THREE.MathUtils.clamp(truck.hp / truck.maxHp, 0.02, 1);
      truck.hpBarFill.scale.x = hpFrac;
      truck.hpBarFill.position.x = -(1 - hpFrac) * 1.52;

      const nearTruck = this.isCaptiveTruckInRange(truck);
      truck.hijackRing.visible = nearTruck;
      if (nearTruck) truck.hijackRing.rotation.z += dt * 3;

      // Solid bumper collision with armored prison truck body (matches 7.6m wide truck sprite)
      const truckPlayerHalfW = this.isDrivingSecretTruck()
        ? 1.5
        : this.controlMode === 'on_foot'
          ? 0.55
          : this.controlMode === 'own_bike' || this.controlMode === 'stolen_bike'
            ? 0.65
            : 1.35;
      const truckHitW = truckPlayerHalfW + 2.8;
      const truckZOverlap = Math.max(prevTruckZ, truck.z) >= -5.0 && Math.min(prevTruckZ, truck.z) <= 5.0;
      if (!truck.freed && Math.abs(truck.x - this.playerX) < truckHitW && truckZOverlap && this.leapAnimTimer <= 0.05) {
        const pushDir = this.playerX >= truck.x ? 1 : -1;
        this.playerX = THREE.MathUtils.clamp(
          this.playerX + pushDir * 1.65,
          -ROAD_HALF_WIDTH + 0.85,
          ROAD_HALF_WIDTH - 0.85,
        );
        this.playerVx = pushDir * 9.0;
        if (this.isDrivingSecretTruck()) {
          // Shove against armored captive truck: briefly slow down & crack the cage lock with zero damage!
          this.playerSpeed = Math.max(16, this.playerSpeed * 0.82);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
          soundEngine.playHit(false);
          gamepadManager.rumble(0.7, 0.85, 180);
          _v1.set((truck.x + this.playerX) * 0.5, 1.4, 0);
          this.spawnSparkBurst(_v1, '#FF7A29', 16);
          if (this.invulnTimer <= 0) {
            this.invulnTimer = 0.65;
            this.damageCaptiveTruck(28, 'MONSTER TRUCK RAM!');
          }
        } else {
          this.takeDamage(1, 'ARMORED TRUCK');
        }
      }

      if ((truck.freed && truck.freedTimer <= 0) || truck.z > 42) {
        this.trafficRoot.remove(truck.group);
        this.captiveTruck = null;
        this.captiveSpawnTimer = 20;
      }
    }
  }

  private animateMonsterDetails(dt: number, speedNorm: number): void {
    const animateParts = (
      wings: THREE.Group[],
      cape: THREE.Object3D | null,
      tails: THREE.Object3D[],
    ) => {
      for (let i = 0; i < wings.length; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const phase = Math.floor(i / 2) * 0.7;
        wings[i].rotation.y =
          side * (0.28 + Math.sin(this.elapsed * (6 + speedNorm * 9) + phase) * 0.25);
      }
      if (cape) {
        cape.rotation.x =
          0.32 + speedNorm * 0.55 + Math.sin(this.elapsed * (10 + speedNorm * 6)) * 0.14;
      }
      for (let i = 0; i < tails.length; i++) {
        const phase = i * 0.65;
        tails[i].rotation.z =
          Math.sin(this.elapsed * (4.5 + speedNorm * 5) + phase) * (0.12 + speedNorm * 0.12);
      }
    };

    if (this.bikeRig) {
      animateParts(this.bikeRig.wings, this.bikeRig.cape, this.bikeRig.tails);
      if (this.bikeRig.spinRing) {
        this.bikeRig.spinRing.rotation.x += dt * (4 + speedNorm * 14);
      }
    }
    if (this.monsterRig) {
      animateParts(this.monsterRig.wings, this.monsterRig.cape, this.monsterRig.tails);
      if (this.monsterRig.eyeballOrbit) {
        this.monsterRig.eyeballOrbit.rotation.y += dt * 2.4;
      }
    }
    if (this.hijackBustRig) {
      animateParts(
        this.hijackBustRig.wings,
        this.hijackBustRig.cape,
        this.hijackBustRig.tails,
      );
    }
  }

  private spawnShockwave(
    pos: THREE.Vector3,
    maxScale: number,
    hexColor: string,
    isCone: boolean,
    maxAge: number,
  ): void {
    const slot = this.shockwaves.find((s) => !s.active && s.isCone === isCone);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.maxScale = maxScale;
    slot.mesh.position.set(pos.x, 0.32, pos.z);
    slot.mesh.scale.setScalar(1);
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(hexColor);
    mat.opacity = isCone ? 0.48 : 0.92;
    slot.mesh.visible = true;
  }

  private spawnSparkBurst(pos: THREE.Vector3, hexColor: string, count: number): void {
    let spawned = 0;
    for (const sp of this.sparks) {
      if (sp.active) continue;
      sp.active = true;
      sp.age = 0;
      sp.maxAge = 0.45 + Math.random() * 0.35;
      sp.mesh.position.set(pos.x, pos.y + Math.random() * 0.7, pos.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 9;
      sp.vel.set(Math.cos(ang) * spd, 4 + Math.random() * 6, Math.sin(ang) * spd + 8);
      (sp.mesh.material as THREE.MeshBasicMaterial).color.set(hexColor);
      sp.mesh.scale.setScalar(0.8 + Math.random() * 0.8);
      sp.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private stepVfx(dt: number): void {
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.maxAge);
      const ease = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(1 + ease * (sw.maxScale - 1));
      const mat = sw.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (sw.isCone ? 0.45 : 0.92) * (1 - t);
      if (sw.age >= sw.maxAge) {
        sw.active = false;
        sw.mesh.visible = false;
      }
    }

    for (const sp of this.sparks) {
      if (!sp.active) continue;
      sp.age += dt;
      sp.vel.y -= 15 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += dt * 7;
      sp.mesh.rotation.y += dt * 5;
      const t = Math.min(1, sp.age / sp.maxAge);
      sp.mesh.scale.setScalar(Math.max(0.01, 1 - t));
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sp.mesh.visible = false;
      }
    }

    this.stepThrownDrivers(dt);
  }

  private getDriverFaceTexture(): THREE.CanvasTexture {
    if (this.driverFaceTex) return this.driverFaceTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#f6cfa9';
      g.fillRect(0, 0, 128, 128);
      // Terrified raised eyebrows
      g.strokeStyle = '#18141c';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(22, 30);
      g.lineTo(50, 22);
      g.moveTo(78, 22);
      g.lineTo(106, 30);
      g.stroke();
      // Wide cartoon eyes
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(38, 52, 16, 19, 0, 0, Math.PI * 2);
      g.ellipse(90, 52, 16, 19, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Tiny panicked pupils
      g.fillStyle = '#111111';
      g.beginPath();
      g.arc(38, 52, 5, 0, Math.PI * 2);
      g.arc(90, 52, 5, 0, Math.PI * 2);
      g.fill();
      // Screaming open "O" mouth
      g.fillStyle = '#7f1d1d';
      g.beginPath();
      g.ellipse(64, 96, 19, 23, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Top teeth glint
      g.fillStyle = '#ffffff';
      g.fillRect(52, 77, 24, 7);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.driverFaceTex = tex;
    return tex;
  }

  private getScreamTagTexture(label: string): THREE.CanvasTexture {
    const existing = this.screamTagTextures.get(label);
    if (existing) return existing;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d');
    if (g) {
      g.clearRect(0, 0, 256, 96);
      // Jagged comic-ink speech card
      g.fillStyle = '#ffd166';
      g.strokeStyle = '#0b0e18';
      g.lineWidth = 8;
      g.fillRect(10, 12, 236, 62);
      g.strokeRect(10, 12, 236, 62);
      // Speech tail
      g.beginPath();
      g.moveTo(116, 74);
      g.lineTo(128, 92);
      g.lineTo(144, 74);
      g.closePath();
      g.fill();
      g.stroke();
      // Comic shout text
      g.fillStyle = '#0b0e18';
      g.font = '900 38px "Big Shoulders Display", Impact, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 128, 45);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.screamTagTextures.set(label, tex);
    return tex;
  }

  private spawnFreedMonsterLeap(rider: RiderDef, startX: number, startY: number, startZ: number): void {
    const { texture, aspect } = getExactMonsterStandeeTexture(rider, 'captive');
    const cardH = 2.45;
    const cardW = cardH * aspect;

    const group = new THREE.Group();
    const startPos = new THREE.Vector3(startX, startY, startZ);
    group.position.copy(startPos);

    // Supernatural radiant burst aura behind the leaping monster
    const auraGeo = new THREE.RingGeometry(cardW * 0.45, cardW * 0.88, 28);
    const auraMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(rider.accentColor),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    auraMesh.position.z = -0.06;
    auraMesh.renderOrder = 19;
    group.add(auraMesh);

    const cardGeo = new THREE.PlaneGeometry(cardW, cardH);
    const cardMat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
    });
    const cardMesh = new THREE.Mesh(cardGeo, cardMat);
    cardMesh.renderOrder = 20;
    group.add(cardMesh);

    this.scene.add(group);
    this.freedMonsterLeaps.push({
      group,
      cardMesh,
      cardMat,
      auraMesh,
      auraMat,
      startPos,
      age: 0,
      duration: 1.48,
      accentColor: rider.accentColor,
      screenFlashFired: false,
      sparkAccum: 0,
    });
  }

  private clearFreedMonsterLeaps(): void {
    for (const fx of this.freedMonsterLeaps) {
      this.scene.remove(fx.group);
      fx.cardMesh.geometry.dispose();
      fx.cardMat.dispose();
      fx.auraMesh.geometry.dispose();
      fx.auraMat.dispose();
    }
    this.freedMonsterLeaps = [];
  }

  private stepFreedMonsterLeaps(dt: number): void {
    if (this.freedMonsterLeaps.length === 0) return;

    this.camera.getWorldDirection(_camForward);

    for (let i = this.freedMonsterLeaps.length - 1; i >= 0; i--) {
      const fx = this.freedMonsterLeaps[i];
      fx.age += dt;

      const phase1End = 0.56; // Explosive jump out of truck straight toward screen
      const phase2End = 1.04; // Dramatic hero lunge right in front of the screen

      if (fx.age < phase1End) {
        const t = fx.age / phase1End;
        const easeOut = 1 - Math.pow(1 - t, 2.4);

        // Live screen-front anchor 2.65m straight ahead of the camera lens
        _leapTarget
          .copy(this.camera.position)
          .addScaledVector(_camForward, 2.65);
        _leapTarget.y -= 0.12;

        fx.group.position.lerpVectors(fx.startPos, _leapTarget, easeOut);
        // Dramatic high jump arc out of the truck cage toward the camera!
        fx.group.position.y += Math.sin(t * Math.PI) * 1.95;

        const scale = THREE.MathUtils.lerp(0.95, 1.24, easeOut);
        fx.group.scale.setScalar(scale);

        // Once clear of the truck, draw over highway/player so it never clips into the bike!
        if (t > 0.32 && fx.cardMat.depthTest) {
          fx.cardMat.depthTest = false;
          fx.auraMat.depthTest = false;
        }

        fx.group.quaternion.copy(this.camera.quaternion);
        fx.group.rotateZ(Math.sin(t * Math.PI * 3) * 0.14);
        fx.auraMesh.rotation.z += dt * 4.5;
        fx.auraMat.opacity = 0.72 + Math.sin(t * Math.PI * 4) * 0.2;

        fx.sparkAccum += dt;
        if (fx.sparkAccum >= 0.045) {
          fx.sparkAccum = 0;
          this.spawnSparkBurst(fx.group.position, fx.accentColor, 3);
        }
      } else if (fx.age < phase2End) {
        const u = (fx.age - phase1End) / (phase2End - phase1End);

        if (!fx.screenFlashFired) {
          fx.screenFlashFired = true;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
          gamepadManager.rumble(0.55, 0.75, 160);
          this.spawnSparkBurst(fx.group.position, '#8CFF2E', 14);
        }

        // Creep closer to the lens with a triumphant roaring hover!
        const depth = THREE.MathUtils.lerp(2.65, 1.88, u);
        _leapTarget
          .copy(this.camera.position)
          .addScaledVector(_camForward, depth);
        _leapTarget.y -= 0.08 - Math.sin(u * Math.PI) * 0.14;
        fx.group.position.copy(_leapTarget);

        const pulse = Math.sin(u * Math.PI * 6) * 0.045;
        fx.group.scale.setScalar(THREE.MathUtils.lerp(1.24, 1.52, u) + pulse);

        fx.group.quaternion.copy(this.camera.quaternion);
        fx.group.rotateZ(Math.sin(u * Math.PI * 5) * 0.075);
        fx.auraMesh.rotation.z += dt * 7.5;
        fx.auraMat.opacity = 0.85;
      } else if (fx.age < fx.duration) {
        const v = (fx.age - phase2End) / (fx.duration - phase2End);
        const easeIn = v * v;

        // Final surge past the screen before vanishing!
        const depth = THREE.MathUtils.lerp(1.88, 0.72, easeIn);
        _leapTarget
          .copy(this.camera.position)
          .addScaledVector(_camForward, depth);
        _leapTarget.y += easeIn * 0.55;
        fx.group.position.copy(_leapTarget);

        fx.group.scale.setScalar(THREE.MathUtils.lerp(1.52, 2.45, easeIn));
        fx.group.quaternion.copy(this.camera.quaternion);
        fx.group.rotateZ(easeIn * 0.18);

        const alpha = Math.max(0, 1 - easeIn * 1.15);
        fx.cardMat.opacity = alpha;
        fx.auraMat.opacity = alpha * 0.85;
        fx.auraMesh.rotation.z += dt * 11;
      } else {
        this.scene.remove(fx.group);
        fx.cardMesh.geometry.dispose();
        fx.cardMat.dispose();
        fx.auraMesh.geometry.dispose();
        fx.auraMat.dispose();
        this.freedMonsterLeaps.splice(i, 1);
      }
    }
  }

  private spawnThrownDriver(vehicleKind: HumanVehicleKind): void {
    const rider = getRider(this.save.equipped.rider);
    const startY = vehicleKind === 'van' ? 2.55 : vehicleKind === 'bike' ? 1.95 : 2.1;

    // Aim toward the nearest live traffic car ahead (or across the middle lanes into traffic!)
    let targetCar: HighwayVehicle | null = null;
    let bestScore = Infinity;
    for (const v of this.vehicles) {
      if (!v.active || v.wrecking) continue;
      if (v.z < -5 && v.z > -38) {
        const score = Math.abs(v.z) + Math.abs(v.x - this.playerX) * 0.7;
        if (score < bestScore) {
          bestScore = score;
          targetCar = v;
        }
      }
    }

    let throwSide: number;
    if (targetCar) {
      const dx = targetCar.x - this.playerX;
      throwSide = Math.abs(dx) > 0.6 ? Math.sign(dx) : this.playerX > 0 ? -1 : 1;
    } else {
      throwSide = this.playerX > 0 ? -1 : 1;
    }

    this.hijackThrowSide = throwSide;
    this.hijackThrowTimer = 0.68;

    // Bright, high-visibility self-lit comic wardrobe so the flying driver pops vividly at night!
    const jacketColor =
      vehicleKind === 'police'
        ? 0x3b82f6
        : vehicleKind === 'van'
          ? 0xfde047
          : vehicleKind === 'muscle'
            ? 0xff3b5c
            : vehicleKind === 'bike'
              ? 0xff7a29
              : 0x38bdf8;
    const pantsColor =
      vehicleKind === 'police'
        ? 0x93c5fd
        : vehicleKind === 'van'
          ? 0xfef08a
          : 0xf8fafc;
    const hairColor = vehicleKind === 'police' || vehicleKind === 'bike' ? 0x1f2937 : 0x78350f;

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    // Bright glowing comic spotlight halo behind the flailing driver so they stand out unmistakably!
    const driverGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    driverGlow.position.set(0, 0.25, -0.35);
    root.add(driverGlow);

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xffdfc2,
      emissive: 0xffc896,
      emissiveIntensity: 0.45,
      roughness: 0.55,
    });
    const faceMat = new THREE.MeshBasicMaterial({ map: this.getDriverFaceTexture() });
    const jacketMat = new THREE.MeshStandardMaterial({
      color: jacketColor,
      roughness: 0.35,
      emissive: jacketColor,
      emissiveIntensity: 0.65,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: pantsColor,
      emissive: pantsColor,
      emissiveIntensity: 0.42,
      roughness: 0.55,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.6 });

    // Chunky, comic-readable torso + contrasting vest stripe
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.42), jacketMat);
    body.add(torso);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.71, 0.16, 0.44),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    stripe.position.y = 0.08;
    body.add(stripe);

    // Larger head with terrified face on ALL 4 vertical sides so camera always sees the screaming panic!
    const headMats = [faceMat, faceMat, hairMat, skinMat, faceMat, faceMat];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), headMats);
    head.position.y = 0.72;
    body.add(head);

    // Articulated oversized flailing limbs
    const makeLimb = (w: number, h: number, mat: THREE.Material, endMat: THREE.Material, yOff: number) => {
      const pivot = new THREE.Group();
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
      seg.position.y = yOff;
      pivot.add(seg);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(w * 1.18, w * 1.05, w * 1.18), endMat);
      tip.position.y = yOff * 2;
      pivot.add(tip);
      return pivot;
    };

    const leftArm = makeLimb(0.24, 0.64, jacketMat, skinMat, -0.29);
    leftArm.position.set(-0.46, 0.34, 0);
    body.add(leftArm);

    const rightArm = makeLimb(0.24, 0.64, jacketMat, skinMat, -0.29);
    rightArm.position.set(0.46, 0.34, 0);
    body.add(rightArm);

    const leftLeg = makeLimb(0.27, 0.68, pantsMat, shoeMat, -0.32);
    leftLeg.position.set(-0.2, -0.42, 0);
    body.add(leftLeg);

    const rightLeg = makeLimb(0.27, 0.68, pantsMat, shoeMat, -0.32);
    rightLeg.position.set(0.2, -0.42, 0);
    body.add(rightLeg);

    // Bold heroic scale (1.78x) so the thrown driver reads HUGE and hilarious across the whole highway!
    body.scale.setScalar(1.78);

    // Big bold comic shout bubble floating high above the flailing driver
    const shouts =
      vehicleKind === 'police'
        ? ['BACKUP!!', 'STOP!!', 'MY CRUISER!']
        : vehicleKind === 'van'
          ? ['MY VAN!!', 'AAAHH!!', 'MONSTER!!']
          : vehicleKind === 'bike'
            ? ['MY BIKE!!', 'WHOA!!', 'AAAHH!!']
            : ['MY CAR!!', 'AAAHH!!', 'HELP!!'];
    const screamLabel = shouts[Math.floor(Math.random() * shouts.length)];
    const screamMat = new THREE.SpriteMaterial({
      map: this.getScreamTagTexture(screamLabel),
      transparent: true,
      depthTest: false,
    });
    const screamSprite = new THREE.Sprite(screamMat);
    screamSprite.scale.set(3.5, 1.35, 1);
    screamSprite.position.set(0, 2.45, 0);
    screamSprite.renderOrder = 16;
    root.add(screamSprite);

    // Chunky glowing monster-colored grab arm + claws that visibly hoists & slings the driver overhead!
    const grabArm = new THREE.Group();
    const armMat = new THREE.MeshStandardMaterial({
      color: rider.bodyColor,
      emissive: rider.accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.42,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: rider.accentColor,
      emissive: rider.accentColor,
      emissiveIntensity: 0.78,
      roughness: 0.25,
    });
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.0, 8), armMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.z = 0.5;
    grabArm.add(forearm);
    for (let ci = -1; ci <= 1; ci++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), clawMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(ci * 0.17, 0.06, 1.12);
      grabArm.add(claw);
    }

    // Sweeping high, close foreground throw arc so the player watches them soar & cartwheel into traffic!
    let vx = throwSide * (7.2 + Math.random() * 2.8);
    let vz = -(14.5 + Math.random() * 5.5);
    const vy = 11.4 + Math.random() * 1.4;
    if (targetCar) {
      const flightT = 0.85;
      const relSpeed = Math.max(4, this.playerSpeed - targetCar.speed);
      const predictedZ = Math.min(-6, targetCar.z + relSpeed * flightT);
      vx = THREE.MathUtils.clamp((targetCar.x - this.playerX) / flightT, -12, 12);
      vz = THREE.MathUtils.clamp(predictedZ / flightT, -24, -12);
    }

    const startPos = new THREE.Vector3(this.playerX - throwSide * 0.45, startY + 0.55, -0.15);
    root.position.copy(startPos);
    grabArm.position.set(this.playerX, startY + 0.1, -0.1);

    this.scene.add(root);
    this.scene.add(grabArm);

    this.thrownDrivers.push({
      group: root,
      body,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      screamSprite,
      grabArm,
      throwSide,
      startY,
      age: 0,
      grabDuration: 0.42,
      maxAge: 2.85,
      released: false,
      pos: startPos,
      vel: new THREE.Vector3(vx, vy, vz),
      rotVel: new THREE.Vector3(
        -5.2 - Math.random() * 2.0,
        throwSide * (4.2 + Math.random() * 2.4),
        -throwSide * (6.0 + Math.random() * 2.5),
      ),
      bounces: 0,
      hitVehicleIds: new Set<number>(),
      sparkAccum: 0,
    });
  }

  private stepThrownDrivers(dt: number): void {
    for (let i = this.thrownDrivers.length - 1; i >= 0; i--) {
      const td = this.thrownDrivers[i];
      td.age += dt;

      // Wildly flailing panic limbs the entire time!
      const flail = Math.sin(td.age * 30);
      const flail2 = Math.cos(td.age * 26);
      td.leftArm.rotation.z = -2.35 + flail * 0.95;
      td.rightArm.rotation.z = 2.35 - flail * 0.95;
      td.leftArm.rotation.x = flail2 * 0.85;
      td.rightArm.rotation.x = -flail2 * 0.85;
      td.leftLeg.rotation.x = flail * 1.15;
      td.rightLeg.rotation.x = -flail * 1.15;

      if (td.age < td.grabDuration) {
        // PHASE 1: Monster hoists driver HIGH ABOVE the vehicle roof & winds up the throw!
        const t = td.age / td.grabDuration;
        const arc = Math.sin(t * Math.PI);
        const swingX = THREE.MathUtils.lerp(-td.throwSide * 0.75, td.throwSide * 1.65, t);
        const liftY = td.startY + 1.15 + arc * 1.55;
        const fwdZ = -0.15 - t * 1.6;
        td.pos.set(this.playerX + swingX, liftY, fwdZ);
        td.group.position.copy(td.pos);
        td.body.rotation.set(t * 0.45, 0, -td.throwSide * t * 1.1);

        // Stretch monster grab-arm from the cab roof straight up to the hoisted driver!
        const shoulderX = this.playerX + td.throwSide * 0.22;
        const shoulderY = td.startY + 0.1;
        const shoulderZ = -0.12;
        td.grabArm.visible = true;
        td.grabArm.position.set(shoulderX, shoulderY, shoulderZ);
        td.grabArm.lookAt(td.pos);
        const reach = Math.max(0.5, td.grabArm.position.distanceTo(td.pos));
        td.grabArm.scale.set(1, 1, reach);
      } else {
        // PHASE 2: RELEASE — Hurl the driver soaring & cartwheeling high across traffic!
        if (!td.released) {
          td.released = true;
          soundEngine.playDriverThrow();
          this.spawnSparkBurst(td.pos, '#FFD166', 14);
        }

        // Retract monster grab-arm swiftly after release
        const sinceRelease = td.age - td.grabDuration;
        if (sinceRelease < 0.18) {
          const retract = 1 - sinceRelease / 0.18;
          td.grabArm.scale.set(retract, retract, Math.max(0.1, retract * 1.35));
          td.grabArm.position.set(this.playerX, td.startY + 0.1, -0.12);
        } else {
          td.grabArm.visible = false;
        }

        // High, buoyant parabolic flight physics so the driver stays super visible in mid-air!
        td.vel.y -= 17.2 * dt;
        // Air drag gradually slows forward throw speed so driver eventually tumbles back through oncoming lanes
        td.vel.z = THREE.MathUtils.damp(td.vel.z, this.playerSpeed * 0.36, 0.72, dt);

        td.pos.x += td.vel.x * dt;
        td.pos.y += td.vel.y * dt;
        td.pos.z += td.vel.z * dt;

        // Keep within road guardrails (ricochet off barriers!)
        if (Math.abs(td.pos.x) > ROAD_HALF_WIDTH - 0.7) {
          td.pos.x = Math.sign(td.pos.x) * (ROAD_HALF_WIDTH - 0.7);
          td.vel.x = -td.vel.x * 0.7;
          this.spawnSparkBurst(td.pos, '#FFD166', 8);
        }

        // Bounce high off midnight asphalt
        if (td.pos.y <= 0.72 && td.vel.y < 0) {
          td.pos.y = 0.72;
          if (td.bounces < 2) {
            td.bounces++;
            td.vel.y = Math.max(5.5, Math.abs(td.vel.y) * 0.62);
            td.vel.x *= 0.85;
            this.spawnSparkBurst(td.pos, '#FF7A29', 10);
          } else {
            td.vel.y = 0;
            td.vel.x *= 0.9;
          }
        }

        td.group.position.copy(td.pos);
        td.body.rotation.x += td.rotVel.x * dt;
        td.body.rotation.y += td.rotVel.y * dt;
        td.body.rotation.z += td.rotVel.z * dt;

        // Bright golden spark trail while soaring through the air so your eye locks onto them!
        td.sparkAccum += dt;
        if (td.sparkAccum >= 0.048 && td.pos.y > 0.85 && td.age < 1.85) {
          td.sparkAccum = 0;
          this.spawnSparkBurst(td.pos, '#FFD166', 3);
        }

        // Check if thrown driver smacks into any car in highway traffic!
        for (const v of this.vehicles) {
          if (!v.active || v.wrecking || td.hitVehicleIds.has(v.id)) continue;
          if (
            Math.abs(td.pos.x - v.x) < 2.25 &&
            Math.abs(td.pos.z - v.z) < 3.1 &&
            td.pos.y < 3.4
          ) {
            td.hitVehicleIds.add(v.id);
            soundEngine.playDriverSmack();

            // Pinball the driver high off the car's hood/windshield!
            td.vel.y = 8.6;
            td.vel.x = (td.pos.x >= v.x ? 1 : -1) * (6 + Math.random() * 4);
            td.vel.z = Math.max(td.vel.z, 6);
            td.rotVel.multiplyScalar(1.35);

            // Startled traffic car takes massive panic, swerves, and awards bonus Dread!
            v.driftVx += (v.x >= td.pos.x ? 1 : -1) * 7.5;
            const comboMult = this.advanceCombo(1);
            const bowlingBonus = Math.round(45 * this.getEffectiveDreadMult() * comboMult);
            this.dreadThisRun += bowlingBonus;
            this.spawnSparkBurst(td.pos, '#FF5412', 14);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
            this.addWantedHeat(12, 'RECKLESS DRIVER TOSS!');

            if (v.shieldActive) {
              v.shieldActive = false;
              if (v.shieldRing) v.shieldRing.visible = false;
              this.pushCallout(
                `DRIVER SMASHED SHIELD! +${bowlingBonus}`,
                'SKEPTIC VAN EXPOSED!',
                '#FFD166',
                50,
                40,
              );
            } else {
              v.panic += 65;
              if (v.panic >= 100) {
                this.wreckVehicle(v, 1.25);
              } else {
                this.pushCallout(
                  `THROWN INTO TRAFFIC! +${bowlingBonus}`,
                  'CAR SWERVING IN PANIC!',
                  '#FFD166',
                  50,
                  40,
                );
              }
            }
            break;
          }
        }
      }

      // Fade comic shout tag smoothly
      const shoutAlpha =
        td.age < 1.15 ? 1 : Math.max(0, 1 - (td.age - 1.15) / 0.55);
      (td.screamSprite.material as THREE.SpriteMaterial).opacity = shoutAlpha;
      td.screamSprite.visible = shoutAlpha > 0.02;

      // Shrink & clean up after flight finishes or tumbles past camera
      if (td.age >= td.maxAge || td.pos.z > 14) {
        this.scene.remove(td.group);
        this.scene.remove(td.grabArm);
        this.thrownDrivers.splice(i, 1);
      }
    }
  }

  private clearBossDemon(): void {
    if (!this.bossDemon) return;
    this.trafficRoot.remove(this.bossDemon.group);
    disposeBossDemon(this.bossDemon);
    this.bossDemon = null;
  }

  private stepBossChase(dt: number): void {
    if (!this.bossDemon) {
      this.bossSpawnTimer -= dt;
      if (this.bossSpawnTimer <= 0) {
        const boss = buildBossDemonMesh();
        boss.x = this.playerX >= 0 ? -2.2 : 2.2;
        boss.z = -108;
        boss.speed = Math.max(28, this.stats.topSpeed * 0.88);
        boss.weavePhase = Math.random() * Math.PI * 2;
        boss.group.position.set(boss.x, 0, boss.z);
        this.trafficRoot.add(boss.group);
        this.bossDemon = boss;

        soundEngine.playPoliceSirenBurst();
        soundEngine.playScare('hellfire_scorch', false);
        gamepadManager.rumble(0.7, 0.85, 240);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);

        const alreadyUnlocked = this.save.unlockedRiders.includes('the_demon');
        this.pushCallout(
          'BOSS CHASE: THE DEMON!',
          alreadyUnlocked ? 'CATCH IT FOR MASSIVE DREAD!' : 'KEEP UP & CATCH IT TO UNLOCK!',
          '#FF2A54',
          50,
          28,
        );
        this.setToast(
          alreadyUnlocked
            ? 'WARNING: The Demon appeared ahead! Catch it for a +400 Dread Boss Bounty!'
            : 'WARNING: The Demon appeared far ahead! Hold Gas / Nitro to catch and unlock it!',
          4.5,
        );
        this.emitHud();
      }
      return;
    }

    const boss = this.bossDemon;
    boss.timeRemaining -= dt;
    boss.weavePhase += dt * 1.15;

    // Smooth menacing weave across lanes while roaring down the midnight highway
    const targetX = Math.sin(boss.weavePhase) * 5.2;
    const prevX = boss.x;
    boss.x = THREE.MathUtils.damp(boss.x, targetX, 2.2, dt);
    const bossLean = THREE.MathUtils.clamp((boss.x - prevX) * 0.35, -0.25, 0.25);

    // Keep speed brisk so coasting loses ground, while holding Gas / Nitro / Speed Burst closes the gap!
    const targetSpeed = Math.max(28, this.stats.topSpeed * 0.88);
    boss.speed = THREE.MathUtils.damp(boss.speed, targetSpeed, 2.5, dt);
    boss.z += (this.playerSpeed - boss.speed) * dt;
    boss.group.position.set(boss.x, 0, boss.z);
    boss.group.rotation.z = -bossLean;

    // Animate flapping hell-wings, pulsing twin exhaust cones, rotating catch ring & ember trail
    const wingFlap = Math.sin(this.elapsed * 9.5) * 0.16;
    boss.wingsGroup.rotation.z = wingFlap;
    const flamePulse = 0.85 + Math.sin(this.elapsed * 42) * 0.32;
    boss.exhaustL.scale.set(1, 1, flamePulse);
    boss.exhaustR.scale.set(1, 1, flamePulse);
    boss.targetRing.rotation.z += dt * 3.6;
    (boss.auraPool.material as THREE.MeshBasicMaterial).opacity =
      0.34 + Math.sin(this.elapsed * 10) * 0.14;

    boss.sparkAccum += dt;
    if (boss.sparkAccum >= 0.08) {
      boss.sparkAccum = 0;
      _v1.set(boss.x + (Math.random() - 0.5) * 1.6, 0.75, boss.z + 2.8);
      this.spawnSparkBurst(_v1, Math.random() < 0.5 ? '#FF2A54' : '#FFD166', 2);
    }

    // CATCH CHECK: Player caught up to The Demon on the highway!
    const dx = Math.abs(boss.x - this.playerX);
    const caught =
      (boss.z >= -8.8 && boss.z <= 8.5 && dx <= 4.6) ||
      (boss.z > 0 && boss.z <= 12 && dx <= 5.4);

    if (caught) {
      const demonRider = getRider('the_demon');
      const newlyUnlocked = !this.save.unlockedRiders.includes('the_demon');
      const bossDread = Math.round(400 * this.getEffectiveDreadMult());
      this.dreadThisRun += bossDread;
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this.nitroFrac = 1.0;

      if (!this.rescuedThisRun.includes('the_demon')) {
        this.rescuedThisRun.push('the_demon');
      }

      _v1.set(boss.x, 2.2, boss.z);
      this.spawnShockwave(_v1, 24, '#FF2A54', false, 0.85);
      this.spawnSparkBurst(_v1, '#FF2A54', 30);
      this.spawnSparkBurst(_v1, '#FFD166', 22);
      this.spawnFreedMonsterLeap(demonRider, boss.x, 2.6, Math.min(-3, boss.z));

      soundEngine.playRescueFanfare();
      gamepadManager.rumble(0.95, 0.95, 300);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
      this.hitstopTimer = 0.05;

      this.pushCallout(
        'THE DEMON CAUGHT!',
        newlyUnlocked
          ? `BOSS UNLOCKED IN GARAGE · +${bossDread} DREAD`
          : `BOSS BOUNTY CLAIMED · +${bossDread} DREAD`,
        '#FF2A54',
        50,
        28,
      );
      this.setToast(
        newlyUnlocked
          ? 'BOSS DEFEATED! The Demon is now permanently unlocked in your Garage!'
          : `Caught The Demon again! +${bossDread} Boss Bounty Dread!`,
        4.6,
      );
      this.callbacks.onMonsterRescued('the_demon');
      this.addWantedHeat(36, 'INFERNAL BOSS TAKEDOWN!');

      this.clearBossDemon();
      this.bossSpawnTimer = 50 + Math.random() * 18;
      this.emitHud();
      return;
    }

    // ESCAPE CHECK: Ran out of time or fell too far behind — disappears and can return later!
    if (boss.timeRemaining <= 0 || boss.z < -178) {
      _v1.set(boss.x, 2.0, Math.max(-130, boss.z));
      this.spawnShockwave(_v1, 16, '#FF2A54', false, 0.55);
      this.spawnSparkBurst(_v1, '#FF2A54', 18);
      this.pushCallout(
        'THE DEMON GOT AWAY!',
        'IT VANISHED — IT WILL APPEAR AGAIN LATER',
        '#FF7A29',
        50,
        30,
      );
      this.setToast('The Demon got away into the midnight fog — it can appear again later!', 3.6);

      this.clearBossDemon();
      this.bossSpawnTimer = 34 + Math.random() * 14;
      this.emitHud();
    }
  }

  private clearOffRamp(): void {
    if (!this.offRamp) return;
    this.world.root.remove(this.offRamp.group);
    disposeOffRamp(this.offRamp);
    this.offRamp = null;
  }

  private applySceneBiome(biomeId: HighwayBiomeId): void {
    const def = HIGHWAY_BIOMES[biomeId];
    this.currentBiome = biomeId;
    applyBiomeToWorld(this.world, biomeId);

    this.scene.background = new THREE.Color(def.skyBg);
    this.scene.fog = new THREE.FogExp2(def.fogColor, def.fogDensity);
    this.hemiLight.color.setHex(def.hemiSky);
    this.hemiLight.groundColor.setHex(def.hemiGround);
    this.keyLight.color.setHex(def.keyColor);
    this.rimOrangeLight.color.setHex(def.rimA);
    this.rimLimeLight.color.setHex(def.rimB);

    if (this.emberPoints) {
      (this.emberPoints.material as THREE.PointsMaterial).color.setHex(def.emberColor);
    }
  }

  private switchHighwayBiome(targetBiome: HighwayBiomeId, side: -1 | 1): void {
    const def = HIGHWAY_BIOMES[targetBiome];
    this.prevBiome = this.currentBiome;
    this.applySceneBiome(targetBiome);

    // Dramatic road-switch bank, luminous flash & smooth merge onto the new highway!
    this.offRampBankSide = side;
    this.offRampBankTimer = 0.72;
    this.biomeTransitionFlash = 0.95;
    this.biomeTransitionColor = def.accentHex;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);

    // Smoothly merge the rider onto the inner lane of the brand-new road
    this.playerX = -side * 2.2;
    this.playerVx = 0;

    // Clear far-ahead civilian traffic so the brand-new road opens up cleanly
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (!v.isPolice && v.z < -22) {
        this.trafficRoot.remove(v.group);
        this.vehicles.splice(i, 1);
      }
    }

    const bonus = Math.round(150 * this.getEffectiveDreadMult());
    this.dreadThisRun += bonus;
    this.nitroFrac = Math.min(1, this.nitroFrac + 0.3);
    this.spawnSparkBurst(new THREE.Vector3(this.playerX, 1.4, -2), def.accentHex, 24);
    soundEngine.playNitro();
    soundEngine.playRescueFanfare();
    gamepadManager.rumble(260, 0.55, 0.8);

    this.pushCallout(
      `EXIT TAKEN · ${def.roadName.toUpperCase()}`,
      `NOW ENTERING ${def.zoneName.toUpperCase()} · +${bonus} DREAD`,
      def.accentHex,
      50,
      36,
    );
    this.setToast(`Route Changed: ${def.roadName} (${def.zoneName})`, 3.2);
  }

  private stepOffRamps(dt: number): void {
    if (!this.offRamp) {
      this.offRampSpawnTimer -= dt;
      if (this.offRampSpawnTimer <= 0) {
        // Pick a random different biome (preferring not to immediately return to the previous road)
        const candidates = BIOME_ORDER.filter(
          (b) => b !== this.currentBiome && b !== this.prevBiome,
        );
        const pool =
          candidates.length > 0
            ? candidates
            : BIOME_ORDER.filter((b) => b !== this.currentBiome);
        const targetBiome = pool[Math.floor(Math.random() * pool.length)];
        const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1;

        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
        const ramp = buildOffRampMesh(side, targetBiome, maxAniso);
        ramp.z = -175;
        ramp.group.position.z = ramp.z;
        this.world.root.add(ramp.group);
        this.offRamp = ramp;

        const def = HIGHWAY_BIOMES[targetBiome];
        this.setToast(
          `Off-Ramp Ahead (${side < 0 ? 'LEFT' : 'RIGHT'}): ${def.roadName} — ${def.zoneName}`,
          3.4,
        );
      }
      return;
    }

    const ramp = this.offRamp;
    ramp.z += this.playerSpeed * dt;
    ramp.group.position.z = ramp.z;

    // Sequential pulsing exit chevrons & alternating gantry beacons
    const pulsePhase = this.elapsed * 7.5;
    for (let i = 0; i < ramp.chevrons.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(pulsePhase - i * 0.9);
      const mat = ramp.chevrons[i].material as THREE.MeshBasicMaterial;
      mat.opacity = 0.25 + wave * 0.72;
      ramp.chevrons[i].scale.setScalar(0.92 + wave * 0.22);
    }
    const blinkA = Math.floor(this.elapsed * 5) % 2 === 0;
    (ramp.beaconL.material as THREE.MeshBasicMaterial).opacity = blinkA ? 0.95 : 0.2;
    (ramp.beaconR.material as THREE.MeshBasicMaterial).opacity = blinkA ? 0.2 : 0.95;
    (ramp.portalGlow.material as THREE.MeshBasicMaterial).opacity =
      0.48 + Math.sin(this.elapsed * 6) * 0.22;

    // Check if the player steered into the exit-side lane as they reach the off-ramp throat!
    const aligned = ramp.side === 1 ? this.playerX >= 3.4 : this.playerX <= -3.4;
    if (!ramp.taken && aligned && ramp.z >= -8.0 && ramp.z <= 5.5) {
      ramp.taken = true;
      const target = ramp.targetBiome;
      const side = ramp.side;
      this.clearOffRamp();
      this.switchHighwayBiome(target, side);
      this.offRampSpawnTimer = 18 + Math.random() * 10;
      return;
    }

    // Passed the off-ramp without taking it
    if (ramp.z > 28) {
      this.clearOffRamp();
      this.offRampSpawnTimer = 15 + Math.random() * 10;
    }
  }

  private updateChaseCamera(dt: number): void {
    const isFoot = this.controlMode === 'on_foot';
    const isMonsterTruck = this.isDrivingSecretTruck();
    const isFourWheeler =
      this.controlMode === 'stolen_sedan' ||
      this.controlMode === 'stolen_muscle' ||
      this.controlMode === 'stolen_police' ||
      this.controlMode === 'stolen_van';
    const zBack = isMonsterTruck
      ? this.nitroActive
        ? 9.2
        : 8.2
      : this.nitroActive
        ? 7.2
        : isFoot
          ? 5.4
          : isFourWheeler
            ? 6.8
            : 6.2;
    const height = isMonsterTruck
      ? 4.65
      : isFoot
        ? 2.85
        : isFourWheeler
          ? 3.55
          : 3.15;

    _camGoal.set(this.playerX * 0.88, height, zBack);
    _camLookGoal.set(this.playerX * 0.92, isMonsterTruck ? 1.95 : 1.45, -28);

    if (this.shakeIntensity > 0.01) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.5);
      _camGoal.x += (Math.random() - 0.5) * this.shakeIntensity * 0.9;
      _camGoal.y += (Math.random() - 0.5) * this.shakeIntensity * 0.65;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 7.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 7.5, dt);

    _camLookCurr.x = THREE.MathUtils.damp(_camLookCurr.x, _camLookGoal.x, 9, dt);
    _camLookCurr.y = THREE.MathUtils.damp(_camLookCurr.y, _camLookGoal.y, 9, dt);
    _camLookCurr.z = THREE.MathUtils.damp(_camLookCurr.z, _camLookGoal.z, 9, dt);
    this.camera.lookAt(_camLookCurr);

    // Subtle dramatic curve-banking roll while sweeping off an exit ramp onto a new road!
    if (this.offRampBankTimer > 0) {
      const bankPulse = Math.sin((this.offRampBankTimer / 0.72) * Math.PI);
      this.camera.rotation.z += -this.offRampBankSide * bankPulse * 0.16;
    }

    // Sync Web Audio 3D AudioListener with the live chase camera for accurate HRTF spatialization
    const fx = _camLookCurr.x - this.camera.position.x;
    const fy = _camLookCurr.y - this.camera.position.y;
    const fz = _camLookCurr.z - this.camera.position.z;
    const fLen = Math.max(0.001, Math.hypot(fx, fy, fz));
    soundEngine.updateSpatialListener(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      fx / fLen,
      fy / fLen,
      fz / fLen,
    );

    const targetFov =
      this.offRampBankTimer > 0
        ? 73
        : this.speedBurstTimer > 0
          ? 72
          : this.nitroActive
            ? 70
            : isFoot
              ? 55
              : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private pushCallout(
    text: string,
    subtext: string | undefined,
    color: string,
    _xPct: number,
    _yPct: number,
  ): void {
    const tail = this.callouts[this.callouts.length - 1];
    if (tail && tail.text === text && tail.subtext === subtext) return;

    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      color,
      xPct: 50,
      yPct: 38,
      age: 0,
    });
    // Keep queue fresh without cutting off the currently showing announcement
    if (this.callouts.length > CALLOUT_MAX_QUEUE) {
      this.callouts.splice(1, 1);
    }
    if (this.callouts.length === 1) {
      this.hudThrottle = 0.065;
    }
  }

  private setToast(msg: string, duration = 2.4): void {
    this.statusToast = msg;
    this.statusToastTimer = duration;
  }

  private getVehicleLabel(): string {
    switch (this.controlMode) {
      case 'own_bike':
        return this.isSecretTruckRun()
          ? SECRET_MONSTER_TRUCK.name
          : getBike(this.save.equipped.bike).name;
      case 'stolen_sedan':
        return 'Stolen Sedan';
      case 'stolen_muscle':
        return 'Stolen Muscle Car';
      case 'stolen_police':
        return 'Stolen Police Cruiser';
      case 'stolen_van':
        return 'Stolen Skeptic Van';
      case 'stolen_bike':
        return 'Stolen Streetbike';
      case 'on_foot':
        return 'On Foot · Vulnerable';
    }
  }

  private emitHud(): void {
    const drivingSecretTruck = this.isDrivingSecretTruck();
    const rider = getRider(this.save.equipped.rider);
    const scareSlots: ScareSlotState[] = SCARE_MECHANICS.map((m) => {
      const level = this.save.scareLevels[m.id] ?? 0;
      const cd = this.scareCooldowns[m.id] ?? 0;
      const maxCd = Math.max(0.2, m.cooldown * this.stats.scareCooldownMult);
      return {
        id: m.id,
        hotkey: m.hotkey,
        name: m.name,
        category: m.category,
        level,
        readyFrac: level <= 0 ? 0 : THREE.MathUtils.clamp(1 - cd / maxCd, 0, 1),
        color: m.color,
        selected: this.selectedScare === m.id,
      };
    });

    const activeSigCooldown = drivingSecretTruck
      ? SECRET_MONSTER_TRUCK.signatureCooldown
      : rider.signatureCooldown;
    const sigMax = Math.max(0.5, activeSigCooldown * this.stats.scareCooldownMult);

    let captiveInfo: CaptiveHudInfo | null = null;
    if (this.captiveTruck && !this.captiveTruck.freed) {
      captiveInfo = {
        riderId: this.captiveTruck.rider.id,
        riderName: this.captiveTruck.rider.name,
        poolNumber: this.captiveTruck.rider.poolNumber,
        exclusiveRoute: this.captiveTruck.rider.exclusiveRoute,
        hpFrac: THREE.MathUtils.clamp(this.captiveTruck.hp / this.captiveTruck.maxHp, 0, 1),
        distanceAhead: Math.round(-this.captiveTruck.z),
        canLeapToBreak: this.isCaptiveTruckInRange(this.captiveTruck),
      };
    }

    const hijackTargetLabel = this.hijackTarget
      ? this.hijackTarget.kind === 'police'
        ? 'Hijack Police Cruiser'
        : this.hijackTarget.kind === 'van'
          ? 'Hijack Patrol Van'
          : this.hijackTarget.kind === 'muscle'
            ? 'Hijack Muscle Car'
            : this.hijackTarget.kind === 'bike'
              ? 'Hijack Bike'
              : 'Hijack Sedan'
      : null;

    const prevThresh = WANTED_THRESHOLDS[this.wantedStars] ?? 0;
    const nextThresh = WANTED_THRESHOLDS[Math.min(5, this.wantedStars + 1)] ?? 165;
    const wantedHeatFrac =
      this.wantedStars >= 5
        ? 1
        : THREE.MathUtils.clamp(
            (this.wantedHeat - prevThresh) / Math.max(1, nextThresh - prevThresh),
            0,
            1,
          );

    const activeBiome = HIGHWAY_BIOMES[this.currentBiome];
    let offRampAhead: OffRampHudInfo | null = null;
    if (this.offRamp && !this.offRamp.taken && this.offRamp.z < 10) {
      const targetDef = HIGHWAY_BIOMES[this.offRamp.targetBiome];
      const aligned =
        this.offRamp.side === 1 ? this.playerX >= 3.4 : this.playerX <= -3.4;
      offRampAhead = {
        side: this.offRamp.side,
        targetBiome: this.offRamp.targetBiome,
        targetRoadName: targetDef.roadName,
        targetZoneName: targetDef.zoneName,
        targetColor: targetDef.accentHex,
        distanceAhead: Math.max(0, Math.round(-this.offRamp.z)),
        aligned,
      };
    }

    this.callbacks.onHudUpdate({
      dreadThisRun: this.dreadThisRun,
      bankDread: this.save.dread + this.dreadThisRun,
      wreckedCount: this.wreckedCount,
      hijackedCount: this.hijackedCount,
      propsTriggered: this.propsTriggered,
      distanceMiles: Number((this.distanceMeters / 1609).toFixed(2)),
      combo: this.combo,
      bestCombo: this.bestCombo,
      comboTimerFrac:
        this.combo > 0 ? THREE.MathUtils.clamp(this.comboTimer / this.stats.comboWindow, 0, 1) : 0,
      nearMissStreak: this.nearMissStreak,
      bestNearMissStreak: this.bestNearMissStreak,
      nearMissMultiplier: this.getNearMissMultiplier(),
      hp: this.hp,
      maxHp: this.maxHp,
      crashShieldActive: this.crashShieldActive,
      speedBurstActive: this.speedBurstTimer > 0,
      speedBurstFrac: THREE.MathUtils.clamp(
        this.speedBurstTimer / this.speedBurstDuration,
        0,
        1,
      ),
      damageFlash: this.damageFlash,
      mph: Math.round(this.playerSpeed * 2.15),
      nitroFrac: this.nitroFrac,
      nitroActive: this.nitroActive,
      controlMode: this.controlMode,
      drivingSecretTruck,
      vehicleLabel: this.getVehicleLabel(),
      hijackTargetLabel,
      hijackCooldownSec: this.hijackCooldown,
      hijackCooldownFrac: THREE.MathUtils.clamp(
        1 - this.hijackCooldown / HIJACK_COOLDOWN_SEC,
        0,
        1,
      ),
      inDarkness: this.darknessTimer > 0,
      inSpotlightWarning: this.inSpotlightWarning,
      captiveTruck: captiveInfo,
      bossChase: this.bossDemon
        ? ({
            name: 'The Demon',
            distanceAhead: Math.max(0, Math.round(-this.bossDemon.z)),
            timeRemainingSec: Math.max(0, Math.ceil(this.bossDemon.timeRemaining)),
            timeRemainingFrac: THREE.MathUtils.clamp(
              this.bossDemon.timeRemaining / this.bossDemon.maxTime,
              0,
              1,
            ),
            alreadyUnlocked: this.save.unlockedRiders.includes('the_demon'),
          } satisfies BossChaseHudInfo)
        : null,
      rescuedThisRun: [...this.rescuedThisRun],
      signatureName: drivingSecretTruck
        ? SECRET_MONSTER_TRUCK.signatureName
        : rider.signatureName,
      signatureReadyFrac: THREE.MathUtils.clamp(1 - this.signatureCooldown / sigMax, 0, 1),
      signatureColor: drivingSecretTruck
        ? SECRET_MONSTER_TRUCK.signatureColor
        : rider.signatureColor,
      scareSlots,
      wantedStars: this.wantedStars,
      wantedHeatFrac,
      policeChasingCount: this.policeChasingCount,
      currentRoadName: activeBiome.roadName,
      currentZoneName: activeBiome.zoneName,
      currentRoadColor: activeBiome.accentHex,
      offRampAhead,
      biomeTransitionFlash: this.biomeTransitionFlash,
      biomeTransitionColor: this.biomeTransitionColor,
      statusToast: this.statusToast,
      callouts: this.callouts.length > 0 ? [{ ...this.callouts[0] }] : [],
    });
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      this.screen === 'PLAYING' &&
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault();
    }
    if (!this.held.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.held.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private handleBlur = (): void => {
    this.held.clear();
    this.justPressed.clear();
    this.clearTouchInputs();
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'PLAYING') return;
    if (e.target !== this.renderer.domElement) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    this.dragPointerId = e.pointerId;
    this.dragSteerActive = true;
    this.dragStartX = e.clientX;
    this.dragPlayerStartX = this.playerX;
    this.dragTargetX = this.playerX;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent): void => {
    if (!this.dragSteerActive || e.pointerId !== this.dragPointerId) return;
    if (this.screen !== 'PLAYING') {
      this.dragSteerActive = false;
      this.dragPointerId = null;
      return;
    }

    const viewportW = Math.max(260, this.container.clientWidth || window.innerWidth);
    const roadSpan = (ROAD_HALF_WIDTH - 0.85) * 2;
    const dxPx = e.clientX - this.dragStartX;
    const sensitivity = roadSpan / (viewportW * 0.65);
    this.dragTargetX = THREE.MathUtils.clamp(
      this.dragPlayerStartX + dxPx * sensitivity,
      -ROAD_HALF_WIDTH + 0.85,
      ROAD_HALF_WIDTH - 0.85,
    );
  };

  private handleCanvasPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.dragPointerId) return;
    this.dragSteerActive = false;
    this.dragPointerId = null;
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEngine();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    for (const td of this.thrownDrivers) {
      this.scene.remove(td.group);
      this.scene.remove(td.grabArm);
    }
    this.thrownDrivers = [];
    this.clearBossDemon();
    this.clearFreedMonsterLeaps();
    this.clearOffRamp();
    this.driverFaceTex?.dispose();
    for (const tex of this.screamTagTextures.values()) tex.dispose();
    this.screamTagTextures.clear();
    if (this.playerShieldMesh) {
      this.playerShieldMesh.geometry.dispose();
      (this.playerShieldMesh.material as THREE.Material).dispose();
      this.scene.remove(this.playerShieldMesh);
      this.playerShieldMesh = null;
    }

    for (const d of this.world.disposables) d.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
