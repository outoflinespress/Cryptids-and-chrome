import * as THREE from 'three';
import { getCutoutSpriteTexture, getOpaqueImageTexture, HORROR_ASSETS } from './cutoutTextures';
import { buildMonsterFromRiderDef } from './models/monsterBuilder';
import { buildSculptedWing, createTaperedTube, SculptMaterials } from './models/creatureSculpt';
import { buildPool2AndBossCryptid } from './models/cryptidAnatomyB';
import { HighwayBiomeId, RiderDef } from './types';

export type HumanVehicleKind = 'sedan' | 'muscle' | 'van' | 'bike' | 'police';

export interface BiomeDef {
  id: HighwayBiomeId;
  roadName: string;
  zoneName: string;
  accentHex: string;
  accentNum: number;
  skyBg: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  railColor: number;
  reflectorColor: number;
  mistColor: number;
  mistOpacity: number;
  lampBulb: number;
  lampCone: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  rimA: number;
  rimB: number;
  emberColor: number;
}

export const HIGHWAY_BIOMES: Record<HighwayBiomeId, BiomeDef> = {
  haunted_pines: {
    id: 'haunted_pines',
    roadName: 'Route 666',
    zoneName: 'Haunted Pines',
    accentHex: '#ff7a29',
    accentNum: 0xff7a29,
    skyBg: 0x0b0c15,
    fogColor: 0x10131e,
    fogDensity: 0.0046,
    groundColor: 0x0b1015,
    railColor: 0x5c6778,
    reflectorColor: 0xff5a14,
    mistColor: 0x3b445e,
    mistOpacity: 0.13,
    lampBulb: 0xffd27d,
    lampCone: 0xff9e3d,
    hemiSky: 0x9eaee8,
    hemiGround: 0x261530,
    keyColor: 0xffd29e,
    rimA: 0xff5a1f,
    rimB: 0x8cff2e,
    emberColor: 0xff8c38,
  },
  crimson_canyon: {
    id: 'crimson_canyon',
    roadName: "Devil's Mesa",
    zoneName: 'Crimson Canyon',
    accentHex: '#ff453a',
    accentNum: 0xff453a,
    skyBg: 0x220a0d,
    fogColor: 0x341215,
    fogDensity: 0.0042,
    groundColor: 0x451a12,
    railColor: 0x965838,
    reflectorColor: 0xffcf40,
    mistColor: 0x8c3020,
    mistOpacity: 0.16,
    lampBulb: 0xffae52,
    lampCone: 0xff4d2e,
    hemiSky: 0xff9e75,
    hemiGround: 0x471710,
    keyColor: 0xffbd80,
    rimA: 0xff3b30,
    rimB: 0xffd166,
    emberColor: 0xff5233,
  },
  toxic_bayou: {
    id: 'toxic_bayou',
    roadName: 'Banshee Causeway',
    zoneName: 'Toxic Bayou',
    accentHex: '#22ff88',
    accentNum: 0x22ff88,
    skyBg: 0x051512,
    fogColor: 0x0a261e,
    fogDensity: 0.0052,
    groundColor: 0x09241c,
    railColor: 0x4e3e2d,
    reflectorColor: 0x22ff88,
    mistColor: 0x1d8a5c,
    mistOpacity: 0.2,
    lampBulb: 0x8cff2e,
    lampCone: 0x22ff88,
    hemiSky: 0x6ee7b7,
    hemiGround: 0x09241b,
    keyColor: 0xbef264,
    rimA: 0x22ff88,
    rimB: 0xfacc15,
    emberColor: 0x4dff9e,
  },
  neon_graveyard: {
    id: 'neon_graveyard',
    roadName: 'Crypt Bypass',
    zoneName: 'Neon Graveyard',
    accentHex: '#d946ef',
    accentNum: 0xd946ef,
    skyBg: 0x140826,
    fogColor: 0x210e3d,
    fogDensity: 0.0048,
    groundColor: 0x170e29,
    railColor: 0x4b3a69,
    reflectorColor: 0xe879f9,
    mistColor: 0x7e22ce,
    mistOpacity: 0.18,
    lampBulb: 0xf0abfc,
    lampCone: 0xc026d3,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x260c40,
    keyColor: 0xf3d1ff,
    rimA: 0xe879f9,
    rimB: 0x38bdf8,
    emberColor: 0xe879f9,
  },
  frostbite_pass: {
    id: 'frostbite_pass',
    roadName: 'Krampus Ridge',
    zoneName: 'Frostbite Pass',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    skyBg: 0x081629,
    fogColor: 0x102944,
    fogDensity: 0.0043,
    groundColor: 0xc4dff5,
    railColor: 0x93c5fd,
    reflectorColor: 0x38bdf8,
    mistColor: 0x7dd3fc,
    mistOpacity: 0.17,
    lampBulb: 0xe0f2fe,
    lampCone: 0x38bdf8,
    hemiSky: 0xdbeafe,
    hemiGround: 0x1e3a5f,
    keyColor: 0xe0f2fe,
    rimA: 0x38bdf8,
    rimB: 0x6ee7b7,
    emberColor: 0xbae6fd,
  },
};

export const BIOME_ORDER: HighwayBiomeId[] = [
  'haunted_pines',
  'crimson_canyon',
  'toxic_bayou',
  'neon_graveyard',
  'frostbite_pass',
];

export interface HighwayOffRamp {
  group: THREE.Group;
  side: -1 | 1;
  targetBiome: HighwayBiomeId;
  z: number;
  taken: boolean;
  chevrons: THREE.Mesh[];
  beaconL: THREE.Mesh;
  beaconR: THREE.Mesh;
  portalGlow: THREE.Mesh;
  disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture>;
}

export interface HighwayVehicle {
  id: number;
  kind: HumanVehicleKind;
  group: THREE.Group;
  panicBarBg: THREE.Mesh;
  panicBarFill: THREE.Mesh;
  hijackRing: THREE.Mesh;
  shieldRing?: THREE.Mesh;
  spotlightCone?: THREE.Mesh;
  policeStrobeL?: THREE.Mesh;
  policeStrobeR?: THREE.Mesh;
  policeGlowPool?: THREE.Mesh;
  laneIndex: number; // 0..3
  x: number;
  z: number;
  speed: number;
  panic: number; // 0..100
  shieldActive: boolean;
  wrecking: boolean;
  wreckTimer: number;
  spinVel: number;
  driftVx: number;
  baseDread: number;
  active: boolean;
  isPolice?: boolean;
  pursuitTimer?: number;
  flankSide?: number;
  ramTimer?: number;
  nearMissed?: boolean;
}

export interface CaptiveTruck {
  group: THREE.Group;
  cageBars: THREE.Group;
  cageBarPieces: THREE.Mesh[];
  cageBarVels: THREE.Vector3[];
  cageBarRots: THREE.Vector3[];
  cageBroken: boolean;
  captiveSilhouette: THREE.Group;
  strobeL: THREE.Mesh;
  strobeR: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hijackRing: THREE.Mesh;
  rider: RiderDef;
  x: number;
  z: number;
  speed: number;
  hp: number;
  maxHp: number;
  freed: boolean;
  freedTimer: number;
}

export interface BossDemonEntity {
  group: THREE.Group;
  auraPool: THREE.Mesh;
  targetRing: THREE.Mesh;
  exhaustL: THREE.Mesh;
  exhaustR: THREE.Mesh;
  wingsGroup: THREE.Group;
  x: number;
  z: number;
  speed: number;
  weavePhase: number;
  timeRemaining: number;
  maxTime: number;
  sparkAccum: number;
  disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture>;
}

export interface RoadsideProp {
  kind: 'lamp' | 'barrel' | 'billboard';
  group: THREE.Group;
  effectMesh: THREE.Mesh;
  lampBulb?: THREE.Mesh;
  lampCone?: THREE.Mesh;
  x: number;
  z: number;
  triggered: boolean;
  activeTimer: number;
}

export interface HighwayWorld {
  root: THREE.Group;
  currentBiome: HighwayBiomeId;
  roadMesh: THREE.Mesh;
  roadMat: THREE.MeshStandardMaterial;
  roadTexture: THREE.CanvasTexture;
  skyBackdropMat: THREE.MeshBasicMaterial;
  groundMat: THREE.MeshStandardMaterial;
  railMat: THREE.MeshStandardMaterial;
  reflectorMat: THREE.MeshBasicMaterial;
  mistMat: THREE.MeshBasicMaterial;
  biomeSkyTextures: Record<HighwayBiomeId, THREE.Texture>;
  biomeRoadTextures: Record<HighwayBiomeId, THREE.CanvasTexture>;
  sceneryChunks: THREE.Group[];
  chunkBiomeGroups: Array<Record<HighwayBiomeId, THREE.Group>>;
  props: RoadsideProp[];
  moon: THREE.Mesh;
  laneXs: number[];
  roadHalfWidth: number;
  disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture>;
}

export const LANE_XS = [-6.6, -2.2, 2.2, 6.6];
export const ROAD_HALF_WIDTH = 10.2;

function makeWetForestRoadTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Dark rain-slicked mountain highway asphalt
  ctx.fillStyle = '#12151f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tire grooves along all 4 lanes
  for (const cx of [84, 192, 320, 428]) {
    const g = ctx.createLinearGradient(cx - 34, 0, cx + 34, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(4,5,10,0.52)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 34, 0, 68, 512);
  }

  // Ink-grit weathering & subtle asphalt cracks
  ctx.strokeStyle = 'rgba(244, 239, 230, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 18) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 40, 512);
    ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.24)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
  }

  // Outer autumn-orange weathered shoulder lines
  ctx.fillStyle = '#d95b16';
  ctx.fillRect(24, 0, 9, 512);
  ctx.fillRect(479, 0, 9, 512);

  // Double amber center highway divider
  ctx.fillStyle = '#e69f17';
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // Weathered white dashed lane dividers + eerie lime reflector studs
  for (let y = 14; y < 512; y += 84) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(137, y, 6, 44);
    ctx.fillRect(369, y, 6, 44);
    ctx.fillStyle = '#8cff2e';
    ctx.fillRect(136, y + 58, 7, 7);
    ctx.fillRect(369, y + 58, 7, 7);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 22);
  map.anisotropy = maxAniso;

  // Wet rain-puddle roughness map
  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#bdbdbd';
  rctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 18; i++) {
    const px = 26 + ((i * 53) % 204);
    const py = (i * 39) % 256;
    const rx = 18 + (i % 4) * 10;
    const ry = 28 + (i % 3) * 14;
    const pg = rctx.createRadialGradient(px, py, 2, px, py, ry);
    pg.addColorStop(0, '#1e1e1e');
    pg.addColorStop(0.65, '#464646');
    pg.addColorStop(1, 'rgba(189,189,189,0)');
    rctx.fillStyle = pg;
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rctx.fill();
  }

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 22);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

// ================================================================
// PROCEDURAL PANORAMIC SKY & ROAD TEXTURES FOR ALTERNATE BIOMES
// ================================================================
function makeBiomeSkyPanorama(
  biomeId: Exclude<HighwayBiomeId, 'haunted_pines'>,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (biomeId === 'crimson_canyon') {
    // Blood-red desert twilight sky + giant eclipse sun/moon + mesas
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#140407');
    sky.addColorStop(0.32, '#3d0c12');
    sky.addColorStop(0.64, '#8a1e18');
    sky.addColorStop(0.84, '#d94816');
    sky.addColorStop(1, '#3b130e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Desert stars
    for (let i = 0; i < 110; i++) {
      const sx = (i * 197) % 1024;
      const sy = (i * 73) % 210;
      ctx.fillStyle = `rgba(255, 232, 200, ${0.25 + (i % 5) * 0.14})`;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
    }

    // Giant Burning Crimson Eclipse centered ahead of the highway
    const mx = 512;
    const my = 185;
    const halo = ctx.createRadialGradient(mx, my, 42, mx, my, 170);
    halo.addColorStop(0, 'rgba(255, 195, 70, 0.95)');
    halo.addColorStop(0.35, 'rgba(255, 72, 28, 0.65)');
    halo.addColorStop(0.75, 'rgba(180, 20, 18, 0.18)');
    halo.addColorStop(1, 'rgba(180, 20, 18, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 170, 0, Math.PI * 2);
    ctx.fill();

    // Glowing corona ring + pitch-black eclipsed moon core
    ctx.fillStyle = '#ffb74d';
    ctx.beginPath();
    ctx.arc(mx, my, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#180508';
    ctx.beginPath();
    ctx.arc(mx + 6, my + 2, 66, 0, Math.PI * 2);
    ctx.fill();

    // Distant Layered Red-Rock Mesas & Buttes
    ctx.fillStyle = '#5c1812';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 355);
    ctx.lineTo(110, 355);
    ctx.lineTo(140, 295);
    ctx.lineTo(250, 295);
    ctx.lineTo(285, 365);
    ctx.lineTo(410, 365);
    ctx.lineTo(435, 330);
    ctx.lineTo(590, 330);
    ctx.lineTo(620, 368);
    ctx.lineTo(740, 368);
    ctx.lineTo(775, 285);
    ctx.lineTo(905, 285);
    ctx.lineTo(940, 355);
    ctx.lineTo(1024, 355);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#290b09';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 395);
    ctx.lineTo(185, 395);
    ctx.lineTo(215, 352);
    ctx.lineTo(310, 352);
    ctx.lineTo(340, 415);
    ctx.lineTo(680, 415);
    ctx.lineTo(715, 350);
    ctx.lineTo(830, 350);
    ctx.lineTo(860, 400);
    ctx.lineTo(1024, 400);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();
  } else if (biomeId === 'toxic_bayou') {
    // Eerie emerald-green bayou aurora sky + glowing toxic moon + cypress skyline
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#030d0b');
    sky.addColorStop(0.35, '#07261e');
    sky.addColorStop(0.7, '#0f4c36');
    sky.addColorStop(0.88, '#1e7a48');
    sky.addColorStop(1, '#071d16');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Sickly glowing swamp moon
    const mx = 512;
    const my = 175;
    const halo = ctx.createRadialGradient(mx, my, 30, mx, my, 185);
    halo.addColorStop(0, 'rgba(180, 255, 110, 0.95)');
    halo.addColorStop(0.4, 'rgba(34, 255, 136, 0.42)');
    halo.addColorStop(1, 'rgba(15, 80, 50, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 185, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d9ff8c';
    ctx.beginPath();
    ctx.arc(mx, my, 64, 0, Math.PI * 2);
    ctx.fill();

    // Wispy toxic fog bands across the moon
    ctx.fillStyle = 'rgba(10, 38, 28, 0.52)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(200 + i * 145, 225 + (i % 2) * 32, 160, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing firefly specks
    for (let i = 0; i < 90; i++) {
      const fx = (i * 173) % 1024;
      const fy = 180 + ((i * 89) % 240);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(190, 255, 90, 0.78)' : 'rgba(40, 255, 150, 0.55)';
      ctx.beginPath();
      ctx.arc(fx, fy, i % 4 === 0 ? 3 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bayou cypress silhouette horizon
    ctx.fillStyle = '#051510';
    ctx.fillRect(0, 388, 1024, 124);
    for (let i = 0; i < 24; i++) {
      const tx = i * 44 + ((i % 3) * 7);
      const th = 75 + (i % 4) * 28;
      ctx.fillRect(tx - 6, 392 - th, 12, th);
      ctx.beginPath();
      ctx.ellipse(tx, 392 - th, 28 + (i % 3) * 10, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biomeId === 'neon_graveyard') {
    // Gothic violet storm sky + lightning forks + cathedral crypt skyline
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#0a0414');
    sky.addColorStop(0.38, '#230b42');
    sky.addColorStop(0.72, '#581c87');
    sky.addColorStop(0.9, '#86198f');
    sky.addColorStop(1, '#1a0a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Pale spectral lavender full moon
    const mx = 512;
    const my = 170;
    const halo = ctx.createRadialGradient(mx, my, 32, mx, my, 175);
    halo.addColorStop(0, 'rgba(245, 208, 254, 0.95)');
    halo.addColorStop(0.45, 'rgba(217, 70, 239, 0.48)');
    halo.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 175, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(mx, my, 62, 0, Math.PI * 2);
    ctx.fill();

    // Electric magenta/cyan storm lightning bolts in the sky
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
    ctx.lineWidth = 3;
    for (const bx of [210, 815]) {
      ctx.beginPath();
      ctx.moveTo(bx, 10);
      ctx.lineTo(bx - 18, 95);
      ctx.lineTo(bx + 14, 155);
      ctx.lineTo(bx - 22, 250);
      ctx.lineTo(bx + 8, 330);
      ctx.stroke();
    }

    // Gothic cathedral spires & hillside cemetery silhouette
    ctx.fillStyle = '#120721';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 380);
    for (let x = 0; x <= 1024; x += 64) {
      const hillY = 382 - Math.sin(x * 0.012) * 28;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    // Spires & gothic towers
    const spires = [130, 170, 280, 740, 850, 890];
    for (const sx of spires) {
      ctx.beginPath();
      ctx.moveTo(sx - 18, 400);
      ctx.lineTo(sx, 255);
      ctx.lineTo(sx + 18, 400);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // frostbite_pass: Arctic night sky + vibrant cyan/emerald northern aurora + jagged icy peaks
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#040b18');
    sky.addColorStop(0.35, '#0b2240');
    sky.addColorStop(0.72, '#14426b');
    sky.addColorStop(0.92, '#2d6c99');
    sky.addColorStop(1, '#0c243b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Stars
    for (let i = 0; i < 140; i++) {
      const sx = (i * 151) % 1024;
      const sy = (i * 67) % 260;
      ctx.fillStyle = `rgba(224, 242, 254, ${0.35 + (i % 4) * 0.16})`;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Sweeping Northern Lights Aurora Ribbons!
    for (let ribbon = 0; ribbon < 3; ribbon++) {
      const ag = ctx.createLinearGradient(0, 80 + ribbon * 40, 0, 260 + ribbon * 35);
      ag.addColorStop(0, 'rgba(56, 189, 248, 0)');
      ag.addColorStop(0.45, ribbon % 2 === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(52, 211, 153, 0.42)');
      ag.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(0, 230 + ribbon * 20);
      for (let x = 0; x <= 1024; x += 64) {
        const y = 145 + ribbon * 28 + Math.sin(x * 0.009 + ribbon * 1.4) * 48;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(1024, 310);
      ctx.lineTo(0, 310);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp Icy Crescent Moon
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(512, 165, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c2747';
    ctx.beginPath();
    ctx.arc(532, 154, 46, 0, Math.PI * 2);
    ctx.fill();

    // Towering Snow-Capped Glacial Peaks
    const peaks = [
      [0, 395],
      [95, 290],
      [195, 365],
      [310, 255],
      [420, 365],
      [512, 310],
      [615, 365],
      [735, 248],
      [845, 360],
      [940, 282],
      [1024, 385],
    ];
    ctx.fillStyle = '#1b3b5c';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (const [px, py] of peaks) ctx.lineTo(px, py);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    // Bright icy snow caps on peaks
    ctx.fillStyle = '#cfe8fa';
    for (let i = 1; i < peaks.length - 1; i += 2) {
      const [px, py] = peaks[i];
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 34, py + 44);
      ctx.lineTo(px - 8, py + 32);
      ctx.lineTo(px + 6, py + 48);
      ctx.lineTo(px + 34, py + 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeBiomeRoadTexture(
  biomeId: Exclude<HighwayBiomeId, 'haunted_pines'>,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (biomeId === 'crimson_canyon') {
    // Sun-baked cracked red-desert highway
    ctx.fillStyle = '#2d1c19';
    ctx.fillRect(0, 0, 512, 512);

    // Dusty ochre tire tracks
    for (const cx of [84, 192, 320, 428]) {
      const g = ctx.createLinearGradient(cx - 36, 0, cx + 36, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(20, 9, 7, 0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 36, 0, 72, 512);
    }

    // Red canyon dust blowing across edges
    ctx.fillStyle = '#8a331d';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(220, 100, 50, 0.08)' : 'rgba(18, 6, 5, 0.25)';
      ctx.fillRect((i * 83) % 512, (i * 47) % 512, 3, 3);
    }

    // Sun-bleached gold shoulder & center lines
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(28, 0, 8, 512);
    ctx.fillRect(476, 0, 8, 512);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);

    for (let y = 14; y < 512; y += 84) {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(137, y, 6, 44);
      ctx.fillRect(369, y, 6, 44);
      ctx.fillStyle = '#ff453a';
      ctx.fillRect(136, y + 58, 7, 7);
      ctx.fillRect(369, y + 58, 7, 7);
    }
  } else if (biomeId === 'toxic_bayou') {
    // Weathered swamp causeway bridge planks & moss-streaked concrete
    ctx.fillStyle = '#15221d';
    ctx.fillRect(0, 0, 512, 512);

    // Horizontal causeway deck plank seams
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(8, 16, 13, 0.55)' : 'rgba(38, 66, 52, 0.22)';
      ctx.fillRect(0, y, 512, 4);
    }

    // Glowing toxic algae & swamp puddles along edges
    ctx.fillStyle = '#114a32';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(34, 255, 136, 0.14)';
      ctx.beginPath();
      ctx.ellipse(
        i % 2 === 0 ? 48 + (i * 19) % 45 : 464 - (i * 19) % 45,
        (i * 37) % 512,
        24,
        14,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Radioactive neon-green shoulders & yellow-green dividers
    ctx.fillStyle = '#22ff88';
    ctx.fillRect(26, 0, 8, 512);
    ctx.fillRect(478, 0, 8, 512);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);

    for (let y = 14; y < 512; y += 84) {
      ctx.fillStyle = '#d9f99d';
      ctx.fillRect(137, y, 6, 44);
      ctx.fillRect(369, y, 6, 44);
      ctx.fillStyle = '#22ff88';
      ctx.fillRect(136, y + 58, 7, 7);
      ctx.fillRect(369, y + 58, 7, 7);
    }
  } else if (biomeId === 'neon_graveyard') {
    // Gothic obsidian cobblestone bypass road
    ctx.fillStyle = '#161126';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cobblestone brick pattern
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.12)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 24) % 2 === 0 ? 0 : 24;
      for (let x = offset; x < 512; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }

    // Electric magenta shoulders + cyan spectral divider
    ctx.fillStyle = '#d946ef';
    ctx.fillRect(24, 0, 9, 512);
    ctx.fillRect(479, 0, 9, 512);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);

    for (let y = 14; y < 512; y += 84) {
      ctx.fillStyle = '#e9d5ff';
      ctx.fillRect(137, y, 6, 44);
      ctx.fillRect(369, y, 6, 44);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(136, y + 58, 8, 8);
      ctx.fillRect(369, y + 58, 8, 8);
    }
  } else {
    // frostbite_pass: Snow-dusted glacial alpine highway
    ctx.fillStyle = '#1d2d40';
    ctx.fillRect(0, 0, 512, 512);

    // Crisp white snowdrifts piled along both shoulders
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(0, 0, 32, 512);
    ctx.fillRect(480, 0, 32, 512);

    // Icy tire ruts
    for (const cx of [84, 192, 320, 428]) {
      const g = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
      g.addColorStop(0, 'rgba(186, 230, 253, 0)');
      g.addColorStop(0.5, 'rgba(14, 24, 38, 0.58)');
      g.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 32, 0, 64, 512);
    }

    // Frost specks across asphalt
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.14)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect((i * 71) % 512, (i * 53) % 512, 3, 2);
    }

    // Ice-cyan shoulders & crisp white-blue center stripes
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(32, 0, 8, 512);
    ctx.fillRect(472, 0, 8, 512);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);

    for (let y = 14; y < 512; y += 84) {
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(137, y, 6, 44);
      ctx.fillRect(369, y, 6, 44);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(136, y + 58, 7, 7);
      ctx.fillRect(369, y + 58, 7, 7);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 22);
  map.anisotropy = maxAniso;
  return map;
}

function makeBillboardTexture(label: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#161321');
  bg.addColorStop(1, '#090b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = '#efe4cf';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 468, 212);

  ctx.fillStyle = '#07080d';
  ctx.font = 'bold 50px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 260, 108);
  ctx.fillStyle = '#efe4cf';
  ctx.fillText(label, 256, 104);

  ctx.fillStyle = accent;
  ctx.font = 'bold 25px monospace';
  ctx.fillText('HALLOWEEN IS EVERY DAY', 256, 174);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildHighwayWorld(renderer: THREE.WebGLRenderer): HighwayWorld {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const root = new THREE.Group();
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  // 1. Multi-Biome Panoramic Sky Textures (Original Haunted Pines + 4 Distinct Alternate Roads!)
  const pinesSkyTex = getOpaqueImageTexture(HORROR_ASSETS.sky, 1024, 512);
  pinesSkyTex.anisotropy = maxAniso;
  const biomeSkyTextures: Record<HighwayBiomeId, THREE.Texture> = {
    haunted_pines: pinesSkyTex,
    crimson_canyon: makeBiomeSkyPanorama('crimson_canyon', maxAniso),
    toxic_bayou: makeBiomeSkyPanorama('toxic_bayou', maxAniso),
    neon_graveyard: makeBiomeSkyPanorama('neon_graveyard', maxAniso),
    frostbite_pass: makeBiomeSkyPanorama('frostbite_pass', maxAniso),
  };
  disposables.push(
    biomeSkyTextures.haunted_pines,
    biomeSkyTextures.crimson_canyon,
    biomeSkyTextures.toxic_bayou,
    biomeSkyTextures.neon_graveyard,
    biomeSkyTextures.frostbite_pass,
  );

  // Curved wide panoramic canvas ahead of the highway
  const backdropGeo = new THREE.CylinderGeometry(
    245,
    245,
    145,
    36,
    1,
    true,
    Math.PI * 0.62,
    Math.PI * 0.76,
  );
  backdropGeo.scale(-1, 1, 1);
  const skyBackdropMat = new THREE.MeshBasicMaterial({
    map: biomeSkyTextures.haunted_pines,
    side: THREE.FrontSide,
    fog: false,
    depthWrite: false,
  });
  const skyBackdrop = new THREE.Mesh(backdropGeo, skyBackdropMat);
  skyBackdrop.position.set(0, 56, 20);
  root.add(skyBackdrop);
  disposables.push(backdropGeo, skyBackdropMat);

  // Dummy moon reference for interface compatibility
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 4, 4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  root.add(moon);

  // 2. Ground Plane extending far into horizon fog
  const groundMat = new THREE.MeshStandardMaterial({
    color: HIGHWAY_BIOMES.haunted_pines.groundColor,
    roughness: 0.96,
    metalness: 0.04,
  });
  const groundGeo = new THREE.PlaneGeometry(460, 540);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.05, -120);
  ground.receiveShadow = true;
  root.add(ground);
  disposables.push(groundGeo, groundMat);

  // 3. Wet Reflective 4-Lane Highway Strip with Swappable Per-Biome Road Surfaces!
  const { map: pinesRoadTex, roughnessMap: roadRoughness } =
    makeWetForestRoadTextures(maxAniso);
  const biomeRoadTextures: Record<HighwayBiomeId, THREE.CanvasTexture> = {
    haunted_pines: pinesRoadTex,
    crimson_canyon: makeBiomeRoadTexture('crimson_canyon', maxAniso),
    toxic_bayou: makeBiomeRoadTexture('toxic_bayou', maxAniso),
    neon_graveyard: makeBiomeRoadTexture('neon_graveyard', maxAniso),
    frostbite_pass: makeBiomeRoadTexture('frostbite_pass', maxAniso),
  };
  disposables.push(
    biomeRoadTextures.haunted_pines,
    biomeRoadTextures.crimson_canyon,
    biomeRoadTextures.toxic_bayou,
    biomeRoadTextures.neon_graveyard,
    biomeRoadTextures.frostbite_pass,
    roadRoughness,
  );

  const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2 + 2.6, 420);
  const roadMat = new THREE.MeshStandardMaterial({
    map: biomeRoadTextures.haunted_pines,
    roughnessMap: roadRoughness,
    roughness: 0.72,
    metalness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.01, -110);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // 4. Shared Materials & Geometries for All 5 Biomes (Zero GC when switching roads!)
  const sceneryChunks: THREE.Group[] = [];
  const chunkBiomeGroups: Array<Record<HighwayBiomeId, THREE.Group>> = [];
  const props: RoadsideProp[] = [];

  const pinesTex = getCutoutSpriteTexture(HORROR_ASSETS.pines, { maxDim: 640 });
  const pinesMatNear = new THREE.MeshBasicMaterial({
    map: pinesTex,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
  });
  const pinesMatFar = new THREE.MeshBasicMaterial({
    map: pinesTex,
    color: 0x7c869c,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
  });
  const pinePlaneGeo = new THREE.PlaneGeometry(14.5, 14.5);

  // Crimson Canyon shared assets
  const canyonRockMat = new THREE.MeshStandardMaterial({
    color: 0x8c2e1c,
    roughness: 0.9,
    metalness: 0.05,
  });
  const canyonRockDarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c1d14,
    roughness: 0.94,
    metalness: 0.04,
  });
  const cactusMat = new THREE.MeshStandardMaterial({
    color: 0x2a4d2c,
    roughness: 0.82,
    metalness: 0.05,
  });
  const canyonButteGeo = new THREE.CylinderGeometry(3.2, 5.8, 13.5, 7);
  const canyonSpireGeo = new THREE.ConeGeometry(2.6, 11.5, 6);
  const cactusTrunkGeo = new THREE.CylinderGeometry(0.42, 0.48, 5.2, 7);
  const cactusArmGeo = new THREE.CylinderGeometry(0.28, 0.3, 2.2, 6);

  // Toxic Bayou shared assets
  const cypressBarkMat = new THREE.MeshStandardMaterial({
    color: 0x26211a,
    roughness: 0.95,
    metalness: 0.04,
  });
  const bayouMossMat = new THREE.MeshStandardMaterial({
    color: 0x1b4f36,
    roughness: 0.9,
    metalness: 0.05,
  });
  const swampSludgeMat = new THREE.MeshBasicMaterial({
    color: 0x22ff88,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const swampLanternMat = new THREE.MeshBasicMaterial({ color: 0xa3ff4d });
  const cypressTrunkGeo = new THREE.CylinderGeometry(0.65, 1.85, 12.5, 7);
  const cypressCanopyGeo = new THREE.DodecahedronGeometry(4.2, 1);
  const mossDrapeGeo = new THREE.ConeGeometry(0.55, 3.8, 5);
  const sludgePoolGeo = new THREE.CircleGeometry(4.8, 14);
  const lanternGeo = new THREE.OctahedronGeometry(0.42, 0);

  // Neon Graveyard shared assets
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x564e6b,
    roughness: 0.86,
    metalness: 0.12,
  });
  const cryptDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2a223b,
    roughness: 0.82,
    metalness: 0.18,
  });
  const ironFenceMat = new THREE.MeshStandardMaterial({
    color: 0x151121,
    roughness: 0.45,
    metalness: 0.78,
  });
  const soulGlowMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
  const cyanSoulMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tombGeo = new THREE.BoxGeometry(1.4, 2.5, 0.38);
  const cryptBodyGeo = new THREE.BoxGeometry(5.8, 6.2, 5.2);
  const cryptRoofGeo = new THREE.ConeGeometry(4.6, 3.6, 4);
  const fenceBarGeo = new THREE.BoxGeometry(0.14, 2.3, 0.14);

  // Frostbite Pass shared assets
  const iceSpireMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.25,
  });
  const snowBankMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.88,
    metalness: 0.04,
  });
  const frozenPineMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.78,
    metalness: 0.06,
  });
  const iceSpireGeo = new THREE.ConeGeometry(2.4, 13.5, 5);
  const snowMoundGeo = new THREE.DodecahedronGeometry(4.6, 1);
  const frostPineGeo = new THREE.ConeGeometry(2.6, 8.8, 6);

  const railMat = new THREE.MeshStandardMaterial({
    color: HIGHWAY_BIOMES.haunted_pines.railColor,
    metalness: 0.78,
    roughness: 0.32,
  });
  const reflectorMat = new THREE.MeshBasicMaterial({
    color: HIGHWAY_BIOMES.haunted_pines.reflectorColor,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2330,
    metalness: 0.76,
    roughness: 0.34,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0xd9480f,
    roughness: 0.48,
    metalness: 0.2,
  });
  const barrelStripeMat = new THREE.MeshBasicMaterial({ color: 0xefe4cf });

  const bbTex1 = makeBillboardTexture('CRYPTIDS & CHROME', '#FF5412', maxAniso);
  const bbTex2 = makeBillboardTexture('OUT OF LINES PRESS', '#8CFF2E', maxAniso);
  const bbTex3 = makeBillboardTexture('WATCH FOR EXITS', '#38BDF8', maxAniso);
  disposables.push(
    bbTex1,
    bbTex2,
    bbTex3,
    pinePlaneGeo,
    pinesMatNear,
    pinesMatFar,
    canyonRockMat,
    canyonRockDarkMat,
    cactusMat,
    canyonButteGeo,
    canyonSpireGeo,
    cactusTrunkGeo,
    cactusArmGeo,
    cypressBarkMat,
    bayouMossMat,
    swampSludgeMat,
    swampLanternMat,
    cypressTrunkGeo,
    cypressCanopyGeo,
    mossDrapeGeo,
    sludgePoolGeo,
    lanternGeo,
    stoneMat,
    cryptDarkMat,
    ironFenceMat,
    soulGlowMat,
    cyanSoulMat,
    tombGeo,
    cryptBodyGeo,
    cryptRoofGeo,
    fenceBarGeo,
    iceSpireMat,
    snowBankMat,
    frozenPineMat,
    iceSpireGeo,
    snowMoundGeo,
    frostPineGeo,
    railMat,
    reflectorMat,
    poleMat,
    barrelMat,
    barrelStripeMat,
  );

  const bbMats = [
    new THREE.MeshBasicMaterial({ map: bbTex1 }),
    new THREE.MeshBasicMaterial({ map: bbTex2 }),
    new THREE.MeshBasicMaterial({ map: bbTex3 }),
  ];

  // Low rolling ground-mist strip material along the road shoulders
  const mistMat = new THREE.MeshBasicMaterial({
    color: HIGHWAY_BIOMES.haunted_pines.mistColor,
    transparent: true,
    opacity: HIGHWAY_BIOMES.haunted_pines.mistOpacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mistGeo = new THREE.PlaneGeometry(24, 5.2);
  disposables.push(mistGeo, mistMat);

  for (let i = 0; i < 8; i++) {
    const chunk = new THREE.Group();
    const zPos = 40 - i * 40;
    chunk.position.z = zPos;

    // 5 Biome-Specific Roadside Scenery Sub-Groups per Chunk!
    const biomeGroups: Record<HighwayBiomeId, THREE.Group> = {
      haunted_pines: new THREE.Group(),
      crimson_canyon: new THREE.Group(),
      toxic_bayou: new THREE.Group(),
      neon_graveyard: new THREE.Group(),
      frostbite_pass: new THREE.Group(),
    };
    biomeGroups.haunted_pines.visible = true;
    biomeGroups.crimson_canyon.visible = false;
    biomeGroups.toxic_bayou.visible = false;
    biomeGroups.neon_graveyard.visible = false;
    biomeGroups.frostbite_pass.visible = false;

    for (const side of [-1, 1]) {
      // Shared guardrails & posts (tinted dynamically per biome!)
      const rx = side * (ROAD_HALF_WIDTH + 1.15);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 40), railMat);
      rail.position.set(rx, 0.68, 0);
      chunk.add(rail);

      for (let p = -15; p <= 15; p += 10) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.88, 0.2), poleMat);
        post.position.set(rx, 0.44, p);
        const refl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.26), reflectorMat);
        refl.position.set(rx - side * 0.13, 0.74, p);
        chunk.add(post, refl);
      }

      // Ground mist ribbon along shoulder
      const mist = new THREE.Mesh(mistGeo, mistMat);
      mist.position.set(side * (ROAD_HALF_WIDTH + 9.5), 1.8, 0);
      chunk.add(mist);

      // --- BIOME 1: HAUNTED PINES (Original illustrated forest cutouts!) ---
      for (let t = 0; t < 2; t++) {
        const sc = 0.88 + ((i + t) % 3) * 0.2;
        const tree = new THREE.Mesh(pinePlaneGeo, pinesMatNear);
        const flip = (i + t + (side > 0 ? 1 : 0)) % 2 === 0 ? 1 : -1;
        tree.scale.set(flip * sc, sc, 1);
        tree.position.set(
          side * (ROAD_HALF_WIDTH + 7.2 + t * 2.2),
          6.8 * sc,
          -14 + t * 20,
        );
        tree.rotation.y = -side * 0.16;
        biomeGroups.haunted_pines.add(tree);
      }
      for (let t = 0; t < 2; t++) {
        const sc = 1.25 + ((i * 2 + t) % 3) * 0.22;
        const bgTree = new THREE.Mesh(pinePlaneGeo, pinesMatFar);
        const flip = (i + t) % 2 === 0 ? -1 : 1;
        bgTree.scale.set(flip * sc, sc, 1);
        bgTree.position.set(
          side * (ROAD_HALF_WIDTH + 16.5 + t * 5.5),
          8.6 * sc,
          -4 + t * 20,
        );
        biomeGroups.haunted_pines.add(bgTree);
      }

      // --- BIOME 2: CRIMSON CANYON (Red-Rock Mesas, Spires & Saguaro Cacti!) ---
      const butte = new THREE.Mesh(
        canyonButteGeo,
        (i + (side > 0 ? 1 : 0)) % 2 === 0 ? canyonRockMat : canyonRockDarkMat,
      );
      const bScale = 1.0 + ((i * 3 + (side > 0 ? 2 : 0)) % 3) * 0.35;
      butte.scale.set(bScale, bScale * 1.15, bScale);
      butte.position.set(side * (ROAD_HALF_WIDTH + 13.5), 6.2 * bScale, -8);
      butte.rotation.y = i * 0.8;
      biomeGroups.crimson_canyon.add(butte);

      const spire = new THREE.Mesh(canyonSpireGeo, canyonRockMat);
      spire.scale.set(1.1, 1.0 + (i % 3) * 0.28, 1.1);
      spire.position.set(side * (ROAD_HALF_WIDTH + 8.6), 5.6, 12);
      biomeGroups.crimson_canyon.add(spire);

      // Tall Saguaro Cactus near shoulder
      const cactus = new THREE.Group();
      cactus.position.set(side * (ROAD_HALF_WIDTH + 4.4), 0, -14 + (i % 2) * 18);
      const cTrunk = new THREE.Mesh(cactusTrunkGeo, cactusMat);
      cTrunk.position.y = 2.6;
      const cArmL = new THREE.Mesh(cactusArmGeo, cactusMat);
      cArmL.position.set(-0.75, 3.1, 0);
      cArmL.rotation.z = 0.45;
      const cArmR = new THREE.Mesh(cactusArmGeo, cactusMat);
      cArmR.position.set(0.75, 3.6, 0);
      cArmR.rotation.z = -0.45;
      cactus.add(cTrunk, cArmL, cArmR);
      biomeGroups.crimson_canyon.add(cactus);

      // --- BIOME 3: TOXIC BAYOU (Gnarled Cypress Trees, Spanish Moss, Swamp Lanterns & Toxic Pools!) ---
      for (let t = 0; t < 2; t++) {
        const cyp = new THREE.Group();
        const cz = -12 + t * 20;
        const cx = side * (ROAD_HALF_WIDTH + 7.2 + t * 4.5);
        cyp.position.set(cx, 0, cz);
        const trunk = new THREE.Mesh(cypressTrunkGeo, cypressBarkMat);
        trunk.position.y = 6.2;
        const canopy = new THREE.Mesh(cypressCanopyGeo, bayouMossMat);
        canopy.scale.set(1.3, 0.65, 1.3);
        canopy.position.y = 12.0;
        const moss1 = new THREE.Mesh(mossDrapeGeo, bayouMossMat);
        moss1.rotation.x = Math.PI;
        moss1.position.set(-1.6, 8.8, 0.8);
        const moss2 = new THREE.Mesh(mossDrapeGeo, bayouMossMat);
        moss2.rotation.x = Math.PI;
        moss2.position.set(1.5, 8.2, -0.7);
        cyp.add(trunk, canopy, moss1, moss2);
        if (t === 0) {
          const lantern = new THREE.Mesh(lanternGeo, swampLanternMat);
          lantern.position.set(-side * 1.9, 6.2, 0.4);
          cyp.add(lantern);
        }
        biomeGroups.toxic_bayou.add(cyp);
      }
      const sludge = new THREE.Mesh(sludgePoolGeo, swampSludgeMat);
      sludge.rotation.x = -Math.PI / 2;
      sludge.position.set(side * (ROAD_HALF_WIDTH + 6.5), 0.06, 4);
      biomeGroups.toxic_bayou.add(sludge);

      // --- BIOME 4: NEON GRAVEYARD (Iron Cemetery Fence, Leaning Tombstones & Gothic Crypts!) ---
      for (let f = -16; f <= 16; f += 4) {
        const spike = new THREE.Mesh(fenceBarGeo, ironFenceMat);
        spike.position.set(side * (ROAD_HALF_WIDTH + 3.2), 1.15, f);
        biomeGroups.neon_graveyard.add(spike);
      }
      for (let t = 0; t < 3; t++) {
        const tomb = new THREE.Mesh(tombGeo, stoneMat);
        tomb.position.set(
          side * (ROAD_HALF_WIDTH + 5.8 + (t % 2) * 2.4),
          1.2,
          -14 + t * 13,
        );
        tomb.rotation.z = (t % 2 === 0 ? 1 : -1) * 0.14;
        tomb.rotation.y = -side * 0.25;
        biomeGroups.neon_graveyard.add(tomb);
      }
      const crypt = new THREE.Group();
      crypt.position.set(side * (ROAD_HALF_WIDTH + 13.5), 0, -4);
      const cBody = new THREE.Mesh(cryptBodyGeo, cryptDarkMat);
      cBody.position.y = 3.1;
      const cRoof = new THREE.Mesh(cryptRoofGeo, ironFenceMat);
      cRoof.position.y = 8.0;
      cRoof.rotation.y = Math.PI / 4;
      const cArch = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 3.2),
        (i + (side > 0 ? 1 : 0)) % 2 === 0 ? soulGlowMat : cyanSoulMat,
      );
      cArch.position.set(-side * 2.95, 2.4, 0);
      cArch.rotation.y = -side * Math.PI / 2;
      crypt.add(cBody, cRoof, cArch);
      biomeGroups.neon_graveyard.add(crypt);

      // --- BIOME 5: FROSTBITE PASS (Jagged Glacial Ice Spires, Snowbanks & Frosted Pines!) ---
      for (let t = 0; t < 2; t++) {
        const spireIce = new THREE.Mesh(iceSpireGeo, iceSpireMat);
        const isc = 0.85 + ((i + t) % 3) * 0.28;
        spireIce.scale.set(isc, isc * 1.15, isc);
        spireIce.position.set(
          side * (ROAD_HALF_WIDTH + 10.5 + t * 4.5),
          6.4 * isc,
          -12 + t * 22,
        );
        spireIce.rotation.z = -side * 0.12;
        biomeGroups.frostbite_pass.add(spireIce);
      }
      const snowMound = new THREE.Mesh(snowMoundGeo, snowBankMat);
      snowMound.scale.set(1.5, 0.55, 2.2);
      snowMound.position.set(side * (ROAD_HALF_WIDTH + 6.0), 0.7, 2);
      biomeGroups.frostbite_pass.add(snowMound);

      const fPine = new THREE.Mesh(frostPineGeo, frozenPineMat);
      fPine.position.set(side * (ROAD_HALF_WIDTH + 6.4), 4.4, -14);
      biomeGroups.frostbite_pass.add(fPine);
    }

    chunk.add(
      biomeGroups.haunted_pines,
      biomeGroups.crimson_canyon,
      biomeGroups.toxic_bayou,
      biomeGroups.neon_graveyard,
      biomeGroups.frostbite_pass,
    );
    chunkBiomeGroups.push(biomeGroups);

    root.add(chunk);
    sceneryChunks.push(chunk);

    // Interactive Roadside Props:
    // 1. Moody Streetlamp with volumetric light cone
    const lampSide = i % 2 === 0 ? -1 : 1;
    const lampGroup = new THREE.Group();
    const lx = lampSide * (ROAD_HALF_WIDTH + 0.95);
    lampGroup.position.set(lx, 0, zPos - 8);
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.6, 8), poleMat);
    lPole.position.y = 4.3;
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.16), poleMat);
    lArm.position.set(-lampSide * 1.35, 8.45, 0);
    const lBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshBasicMaterial({ color: HIGHWAY_BIOMES.haunted_pines.lampBulb }),
    );
    lBulb.position.set(-lampSide * 2.65, 8.22, 0);

    const lampCone = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 8.4, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: HIGHWAY_BIOMES.haunted_pines.lampCone,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    lampCone.position.set(-lampSide * 2.65, 4.1, 0);

    const sparkFX = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.14, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.92 }),
    );
    sparkFX.position.set(-lampSide * 2.65, 7.9, 0);
    sparkFX.rotation.x = Math.PI / 2;
    sparkFX.visible = false;
    lampGroup.add(lPole, lArm, lBulb, lampCone, sparkFX);
    root.add(lampGroup);
    props.push({
      kind: 'lamp',
      group: lampGroup,
      effectMesh: sparkFX,
      lampBulb: lBulb,
      lampCone,
      x: lx,
      z: zPos - 8,
      triggered: false,
      activeTimer: 0,
    });

    // 2. Explosive Roadwork Barrel
    const barSide = -lampSide;
    const barGroup = new THREE.Group();
    const bx = barSide * (ROAD_HALF_WIDTH - 0.55);
    barGroup.position.set(bx, 0, zPos + 6);
    const barBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.28, 10), barrelMat);
    barBody.position.y = 0.64;
    const barStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.26, 10),
      barrelStripeMat,
    );
    barStripe.position.y = 0.78;
    const boomBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.3, 1),
      new THREE.MeshBasicMaterial({ color: 0xff5412, transparent: true, opacity: 0.88 }),
    );
    boomBall.position.y = 1.65;
    boomBall.visible = false;
    barGroup.add(barBody, barStripe, boomBall);
    root.add(barGroup);
    props.push({
      kind: 'barrel',
      group: barGroup,
      effectMesh: boomBall,
      x: bx,
      z: zPos + 6,
      triggered: false,
      activeTimer: 0,
    });

    // 3. Weathered Horror Highway Billboard every 3rd chunk
    if (i % 3 === 0) {
      const bbSide = i % 6 === 0 ? 1 : -1;
      const bbGroup = new THREE.Group();
      const bbx = bbSide * (ROAD_HALF_WIDTH + 4.8);
      bbGroup.position.set(bbx, 0, zPos - 20);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 6.2, 8), poleMat);
      leg.position.y = 3.1;
      const board = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.8, 0.32), [
        poleMat,
        poleMat,
        poleMat,
        poleMat,
        bbMats[i % bbMats.length],
        poleMat,
      ]);
      board.position.set(0, 6.8, 0);
      board.rotation.y = -bbSide * 0.26;
      const zapRing = new THREE.Mesh(
        new THREE.RingGeometry(3.0, 3.8, 22),
        new THREE.MeshBasicMaterial({
          color: 0x8cff2e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        }),
      );
      zapRing.position.set(0, 6.8, 0.35);
      zapRing.visible = false;
      bbGroup.add(leg, board, zapRing);
      root.add(bbGroup);
      props.push({
        kind: 'billboard',
        group: bbGroup,
        effectMesh: zapRing,
        x: bbx,
        z: zPos - 20,
        triggered: false,
        activeTimer: 0,
      });
    }
  }

  return {
    root,
    currentBiome: 'haunted_pines',
    roadMesh,
    roadMat,
    roadTexture: biomeRoadTextures.haunted_pines,
    skyBackdropMat,
    groundMat,
    railMat,
    reflectorMat,
    mistMat,
    biomeSkyTextures,
    biomeRoadTextures,
    sceneryChunks,
    chunkBiomeGroups,
    props,
    moon,
    laneXs: LANE_XS,
    roadHalfWidth: ROAD_HALF_WIDTH,
    disposables,
  };
}

// ================================================================
// INSTANT ZERO-GC BIOME / ROAD SCENERY SWAP
// ================================================================
export function applyBiomeToWorld(world: HighwayWorld, biomeId: HighwayBiomeId): void {
  const def = HIGHWAY_BIOMES[biomeId];
  world.currentBiome = biomeId;

  // Swap sky panorama
  world.skyBackdropMat.map = world.biomeSkyTextures[biomeId];
  world.skyBackdropMat.needsUpdate = true;

  // Swap highway asphalt/bridge/cobblestone/snow road texture (preserving seamless scroll offset)
  const prevOffsetY = world.roadTexture.offset.y;
  const nextRoadTex = world.biomeRoadTextures[biomeId];
  nextRoadTex.offset.y = prevOffsetY;
  world.roadTexture = nextRoadTex;
  world.roadMat.map = nextRoadTex;
  world.roadMat.needsUpdate = true;

  // Retint ground, guardrails, reflectors, mist, and streetlamps
  world.groundMat.color.setHex(def.groundColor);
  world.railMat.color.setHex(def.railColor);
  world.reflectorMat.color.setHex(def.reflectorColor);
  world.mistMat.color.setHex(def.mistColor);
  world.mistMat.opacity = def.mistOpacity;

  for (const prop of world.props) {
    if (prop.lampBulb && !prop.triggered) {
      (prop.lampBulb.material as THREE.MeshBasicMaterial).color.setHex(def.lampBulb);
    }
    if (prop.lampCone) {
      (prop.lampCone.material as THREE.MeshBasicMaterial).color.setHex(def.lampCone);
    }
  }

  // Toggle 3D roadside scenery chunks cleanly
  for (const groupMap of world.chunkBiomeGroups) {
    for (const id of BIOME_ORDER) {
      groupMap[id].visible = id === biomeId;
    }
  }
}

// ================================================================
// BUILD 3D HIGHWAY OFF-RAMP INTERCHANGE WITH OVERHEAD EXIT GANTRY
// ================================================================
function makeExitSignTexture(
  side: -1 | 1,
  targetBiome: HighwayBiomeId,
  maxAniso: number,
): THREE.CanvasTexture {
  const def = HIGHWAY_BIOMES[targetBiome];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Classic illuminated highway green sign with glowing destination accent border
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#09452c');
  bg.addColorStop(1, '#05291a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = def.accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, 468, 212);

  // Top EXIT badge strip
  ctx.fillStyle = def.accentHex;
  ctx.fillRect(28, 28, 456, 52);
  ctx.fillStyle = '#080a10';
  ctx.font = '900 34px "Big Shoulders Display", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arrowStr = side < 0 ? '◄  OFF-RAMP LEFT' : 'OFF-RAMP RIGHT  ►';
  ctx.fillText(arrowStr, 256, 55);

  // Destination Road Name
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Big Shoulders Display", Impact, sans-serif';
  ctx.fillText(def.roadName.toUpperCase(), 256, 134);

  // Destination Scenery Zone
  ctx.fillStyle = '#d1fae5';
  ctx.font = '700 28px monospace';
  ctx.fillText(def.zoneName.toUpperCase(), 256, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildOffRampMesh(
  side: -1 | 1,
  targetBiome: HighwayBiomeId,
  maxAniso: number,
): HighwayOffRamp {
  const def = HIGHWAY_BIOMES[targetBiome];
  const group = new THREE.Group();
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  // 1. Angled Off-Ramp Exit Road Deck branching off left or right edge of highway!
  const deckGeo = new THREE.PlaneGeometry(11.5, 48);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f2d,
    roughness: 0.72,
    metalness: 0.22,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.rotation.x = -Math.PI / 2;
  deck.rotation.z = -side * 0.44;
  deck.position.set(side * (ROAD_HALF_WIDTH + 8.8), 0.04, -14);
  group.add(deck);
  disposables.push(deckGeo, deckMat);

  // Glowing exit ramp edge curbs in the target biome's color!
  const curbGeo = new THREE.BoxGeometry(0.45, 0.35, 48);
  const curbMat = new THREE.MeshBasicMaterial({ color: def.accentNum });
  for (const offset of [-5.5, 5.5]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.rotation.y = -side * 0.44;
    curb.position.set(
      side * (ROAD_HALF_WIDTH + 8.8) + offset * Math.cos(0.44),
      0.22,
      -14 + offset * Math.sin(0.44) * side,
    );
    group.add(curb);
  }
  disposables.push(curbGeo, curbMat);

  // 2. Exit-Lane Glowing Ground Guide Strip + 5 Pulsing Directional Chevrons in Outer Lane!
  const laneStripGeo = new THREE.PlaneGeometry(5.6, 36);
  const laneStripMat = new THREE.MeshBasicMaterial({
    color: def.accentNum,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const laneStrip = new THREE.Mesh(laneStripGeo, laneStripMat);
  laneStrip.rotation.x = -Math.PI / 2;
  laneStrip.position.set(side * 6.8, 0.05, 4);
  group.add(laneStrip);
  disposables.push(laneStripGeo, laneStripMat);

  const chevrons: THREE.Mesh[] = [];
  const chevGeo = new THREE.ConeGeometry(1.55, 2.5, 3);
  chevGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const cMat = new THREE.MeshBasicMaterial({
      color: def.accentNum,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const chev = new THREE.Mesh(chevGeo, cMat);
    chev.position.set(side * (6.6 + i * 0.42), 0.14, 18 - i * 7.2);
    chev.rotation.y = -side * (0.28 + i * 0.05);
    group.add(chev);
    chevrons.push(chev);
    disposables.push(cMat);
  }
  disposables.push(chevGeo);

  // 3. Massive Overhead Highway Exit Gantry Tower + Illuminated Destination Sign!
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x3b4457,
    metalness: 0.82,
    roughness: 0.3,
  });
  const postGeo = new THREE.CylinderGeometry(0.28, 0.36, 9.6, 8);
  const beamGeo = new THREE.BoxGeometry(10.8, 0.45, 0.45);
  const post = new THREE.Mesh(postGeo, trussMat);
  post.position.set(side * (ROAD_HALF_WIDTH + 1.5), 4.8, 2);
  const beam = new THREE.Mesh(beamGeo, trussMat);
  beam.position.set(side * (ROAD_HALF_WIDTH - 3.6), 9.2, 2);
  group.add(post, beam);
  disposables.push(trussMat, postGeo, beamGeo);

  const signTex = makeExitSignTexture(side, targetBiome, maxAniso);
  const signFaceMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signGeo = new THREE.BoxGeometry(8.2, 4.1, 0.32);
  const sign = new THREE.Mesh(signGeo, [
    trussMat,
    trussMat,
    trussMat,
    trussMat,
    signFaceMat,
    trussMat,
  ]);
  sign.position.set(side * (ROAD_HALF_WIDTH - 4.2), 7.6, 2.1);
  group.add(sign);
  disposables.push(signTex, signFaceMat, signGeo);

  // Flashing Gantry Beacon Flares above the exit sign
  const beaconGeo = new THREE.CircleGeometry(0.75, 16);
  const beaconLMat = new THREE.MeshBasicMaterial({
    color: def.accentNum,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconRMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconL = new THREE.Mesh(beaconGeo, beaconLMat);
  beaconL.position.set(side * (ROAD_HALF_WIDTH - 4.2) - 3.2, 10.1, 2.35);
  const beaconR = new THREE.Mesh(beaconGeo, beaconRMat);
  beaconR.position.set(side * (ROAD_HALF_WIDTH - 4.2) + 3.2, 10.1, 2.35);
  group.add(beaconL, beaconR);
  disposables.push(beaconGeo, beaconLMat, beaconRMat);

  // 4. Destination Atmosphere Glow Gate at the mouth of the off-ramp!
  const portalGeo = new THREE.RingGeometry(4.4, 5.4, 24, 1, 0, Math.PI);
  const portalMat = new THREE.MeshBasicMaterial({
    color: def.accentNum,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const portalGlow = new THREE.Mesh(portalGeo, portalMat);
  portalGlow.position.set(side * (ROAD_HALF_WIDTH + 3.6), 0.1, -6.5);
  portalGlow.rotation.y = -side * 0.44;
  group.add(portalGlow);
  disposables.push(portalGeo, portalMat);

  return {
    group,
    side,
    targetBiome,
    z: -175,
    taken: false,
    chevrons,
    beaconL,
    beaconR,
    portalGlow,
    disposables,
  };
}

export function disposeOffRamp(ramp: HighwayOffRamp): void {
  for (const d of ramp.disposables) {
    d.dispose();
  }
}

// ================================================================
// BUILD DETAILED DARK GRITTY HORROR 2.5D ILLUSTRATED HUMAN VEHICLES
// ================================================================
export function buildHumanVehicleMesh(
  kind: HumanVehicleKind,
  colorHex: number,
): {
  group: THREE.Group;
  panicBarBg: THREE.Mesh;
  panicBarFill: THREE.Mesh;
  hijackRing: THREE.Mesh;
  shieldRing?: THREE.Mesh;
  spotlightCone?: THREE.Mesh;
  policeStrobeL?: THREE.Mesh;
  policeStrobeR?: THREE.Mesh;
  policeGlowPool?: THREE.Mesh;
} {
  const group = new THREE.Group();
  let shieldRing: THREE.Mesh | undefined;
  let spotlightCone: THREE.Mesh | undefined;
  let policeStrobeL: THREE.Mesh | undefined;
  let policeStrobeR: THREE.Mesh | undefined;
  let policeGlowPool: THREE.Mesh | undefined;

  let assetUrl: string = HORROR_ASSETS.muscleCar;
  let spriteW = 3.85;
  let spriteH = 2.88;
  let spriteY = spriteH * 0.42;
  let barY = 2.95;
  let tintHex: number | undefined;
  let tintStrength = 0;
  let bgThreshold = 212;

  if (kind === 'bike') {
    assetUrl = HORROR_ASSETS.streetbike;
    spriteW = 2.35;
    spriteH = 2.35;
    spriteY = spriteH * 0.47;
    barY = 2.65;
    bgThreshold = 216;
  } else if (kind === 'van') {
    assetUrl = HORROR_ASSETS.patrolVan;
    spriteW = 4.45;
    spriteH = 3.34;
    spriteY = spriteH * 0.47;
    barY = 3.7;
    bgThreshold = 218;
  } else if (kind === 'police') {
    // High-speed Highway Patrol Police Interceptor Cruiser
    assetUrl = HORROR_ASSETS.muscleCar;
    spriteW = 4.05;
    spriteH = 3.04;
    spriteY = spriteH * 0.42;
    barY = 3.35;
    tintHex = 0x0f172a;
    tintStrength = 0.24;
    bgThreshold = 212;
  } else if (kind === 'sedan') {
    assetUrl = HORROR_ASSETS.muscleCar;
    spriteW = 3.65;
    spriteH = 2.74;
    spriteY = spriteH * 0.42;
    barY = 2.85;
    tintHex = colorHex;
    tintStrength = 0.28;
    bgThreshold = 212;
  } else {
    // Straight-rear matte-black GHOST 70 muscle car
    assetUrl = HORROR_ASSETS.muscleCar;
    spriteW = 3.95;
    spriteH = 2.96;
    spriteY = spriteH * 0.42;
    barY = 3.05;
    bgThreshold = 212;
  }

  const tex = getCutoutSpriteTexture(assetUrl, {
    tintHex,
    tintStrength,
    maxDim: 640,
    bgThreshold,
    satThreshold: 26,
  });

  const vehicleSprite = new THREE.Mesh(
    new THREE.PlaneGeometry(spriteW, spriteH),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  vehicleSprite.position.set(0, spriteY, 0);
  group.add(vehicleSprite);

  // Ground contact shadow + subtle crimson taillight reflection pool on the wet road!
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(spriteW * 0.46, 20),
    new THREE.MeshBasicMaterial({
      color: 0x040508,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.0, 0.85, 1);
  shadow.position.y = 0.03;
  group.add(shadow);

  const tailGlowPool = new THREE.Mesh(
    new THREE.CircleGeometry(spriteW * 0.42, 16),
    new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  tailGlowPool.rotation.x = -Math.PI / 2;
  tailGlowPool.position.set(0, 0.04, 1.35);
  group.add(tailGlowPool);

  // Skeptic Patrol Van 3D Energy Shield Ring + Searchlight Warning Cone
  if (kind === 'van') {
    shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.12, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    shieldRing.rotation.x = Math.PI / 2;
    shieldRing.position.y = 1.2;
    group.add(shieldRing);

    const coneGeo = new THREE.CircleGeometry(11.0, 18, -0.35, 0.7);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.rotateY(Math.PI / 2);
    spotlightCone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    spotlightCone.position.set(0, 0.14, -2.2);
    group.add(spotlightCone);
  }

  // Police Interceptor 3D Roof Lightbar, Flashing Red/Blue Strobes, Wet-Road Glow & POLICE Badge
  if (kind === 'police') {
    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.16, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7, roughness: 0.3 }),
    );
    barBase.position.set(0, 1.98, 0.08);
    group.add(barBase);

    const redLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.22, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xff1e42 }),
    );
    redLens.position.set(-0.42, 2.08, 0.1);
    const blueLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.22, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x2563eb }),
    );
    blueLens.position.set(0.42, 2.08, 0.1);
    group.add(redLens, blueLens);

    policeStrobeL = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 18),
      new THREE.MeshBasicMaterial({
        color: 0xff1e42,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    policeStrobeL.position.set(-0.46, 2.1, 0.28);

    policeStrobeR = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 18),
      new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    policeStrobeR.position.set(0.46, 2.1, 0.28);
    group.add(policeStrobeL, policeStrobeR);

    // Wide flashing Red/Blue reflection pool on the midnight wet highway!
    policeGlowPool = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff1e42,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    policeGlowPool.rotation.x = -Math.PI / 2;
    policeGlowPool.position.set(0, 0.05, 0.2);
    group.add(policeGlowPool);

    // Bold white & navy POLICE trunk stripe plate
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 256;
    plateCanvas.height = 64;
    const pg = plateCanvas.getContext('2d');
    if (pg) {
      pg.fillStyle = '#0f172a';
      pg.fillRect(0, 0, 256, 64);
      pg.strokeStyle = '#f8fafc';
      pg.lineWidth = 6;
      pg.strokeRect(4, 4, 248, 56);
      pg.fillStyle = '#f8fafc';
      pg.font = '900 40px "Big Shoulders Display", Impact, sans-serif';
      pg.textAlign = 'center';
      pg.textBaseline = 'middle';
      pg.fillText('POLICE', 128, 35);
    }
    const plateTex = new THREE.CanvasTexture(plateCanvas);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    const policePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.36),
      new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide }),
    );
    policePlate.position.set(0, 0.92, 0.14);
    group.add(policePlate);
  }

  // Floating 3D Panic Bar above vehicle
  const panicBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.32),
    new THREE.MeshBasicMaterial({ color: 0x0b0e16, side: THREE.DoubleSide }),
  );
  panicBarBg.position.set(0, barY, 0.08);
  panicBarBg.visible = false;

  const panicBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xff5412, side: THREE.DoubleSide }),
  );
  panicBarFill.position.set(0, barY, 0.1);
  panicBarFill.visible = false;

  // Hijack Target Ring around vehicle
  const hijackRing = new THREE.Mesh(
    new THREE.RingGeometry(kind === 'bike' ? 1.5 : 2.45, kind === 'bike' ? 1.85 : 2.85, 28),
    new THREE.MeshBasicMaterial({
      color: 0x8cff2e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  hijackRing.rotation.x = -Math.PI / 2;
  hijackRing.position.y = 0.09;
  hijackRing.visible = false;

  group.add(panicBarBg, panicBarFill, hijackRing);
  return {
    group,
    panicBarBg,
    panicBarFill,
    hijackRing,
    shieldRing,
    spotlightCone,
    policeStrobeL,
    policeStrobeR,
    policeGlowPool,
  };
}

// ================================================================
// BUILD MASSIVE ILLUSTRATED ARMORED CAPTIVE CONTAINMENT TRUCK
// (Displays Your EXACT Trapped Coloring-Book Monster Behind 3D Cage Bars!)
// ================================================================
export function buildCaptiveTruckMesh(rider: RiderDef): CaptiveTruck {
  const group = new THREE.Group();

  // 1. Detailed Dark Gritty Horror Armored Prison Semi-Truck Cutout (Dead-Straight Rear View!)
  const truckTex = getCutoutSpriteTexture(HORROR_ASSETS.prisonTruck, {
    maxDim: 768,
    bgThreshold: 215,
    satThreshold: 26,
  });
  const truckSprite = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 5.7),
    new THREE.MeshBasicMaterial({
      map: truckTex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  truckSprite.position.set(0, 2.8, 0);
  group.add(truckSprite);

  // Heavy grounded truck shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 24),
    new THREE.MeshBasicMaterial({
      color: 0x040508,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.05, 1.35, 1);
  shadow.position.y = 0.03;
  group.add(shadow);

  // 2. Your EXACT Coloring-Book Monster prominently visible across the back of the truck!
  const captiveSilhouette = new THREE.Group();
  captiveSilhouette.position.set(0, 1.54, 0.22);
  const captiveRig = buildMonsterFromRiderDef(rider, [], 'captive');
  captiveRig.root.scale.setScalar(1.0);
  captiveRig.contactShadow.visible = false;
  captiveSilhouette.add(captiveRig.root);
  group.add(captiveSilhouette);

  // 3. Slim 3D Steel Cage Bars overlaid cleanly across the rear window (never covering the face!)
  //    plus a right-side latch padlock — all shatter & fly outward when you break the cage!
  const cageBars = new THREE.Group();
  const cageBarPieces: THREE.Mesh[] = [];
  const cageBarVels: THREE.Vector3[] = [];
  const cageBarRots: THREE.Vector3[] = [];

  const barMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce5,
    emissive: 0xff5412,
    emissiveIntensity: 0.28,
    metalness: 0.9,
    roughness: 0.22,
  });
  const vBarGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.58, 8);
  const vBarXs = [-0.96, -0.34, 0.34, 0.96];
  for (let i = 0; i < vBarXs.length; i++) {
    const bx = vBarXs[i];
    const bar = new THREE.Mesh(vBarGeo, barMat);
    bar.position.set(bx, 2.86, 0.36);
    cageBars.add(bar);
    cageBarPieces.push(bar);
    const side = bx < 0 ? -1 : 1;
    cageBarVels.push(
      new THREE.Vector3(
        side * (4.5 + Math.abs(bx) * 3.8),
        3.2 + (i % 2) * 1.8,
        5.5 + Math.abs(bx) * 2.5,
      ),
    );
    cageBarRots.push(new THREE.Vector3(side * 6, side * 9, side * 7));
  }

  const hBarGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.32, 8);
  for (const by of [1.66, 4.06]) {
    const hBar = new THREE.Mesh(hBarGeo, barMat);
    hBar.rotation.z = Math.PI / 2;
    hBar.position.set(0, by, 0.37);
    cageBars.add(hBar);
    cageBarPieces.push(hBar);
    const up = by > 2.8 ? 1 : -1;
    cageBarVels.push(new THREE.Vector3(up * 2.2, up * 5.2 + 2.0, 6.2));
    cageBarRots.push(new THREE.Vector3(up * 8, 4, -up * 6));
  }

  // Glowing padlock mounted cleanly on the right-side latch (like the truck door lock!)
  const lockPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.42, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xff2a54 }),
  );
  lockPad.position.set(1.08, 2.78, 0.4);
  cageBars.add(lockPad);
  cageBarPieces.push(lockPad);
  cageBarVels.push(new THREE.Vector3(8.5, 4.8, 7.2));
  cageBarRots.push(new THREE.Vector3(10, 12, -9));
  group.add(cageBars);

  // 4. Flashing Orange & Toxic-Green Roof Emergency Beacon Flares!
  const strobeL = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({
      color: 0xff5412,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  strobeL.position.set(-1.32, 4.92, 0.22);
  const strobeR = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({
      color: 0x8cff2e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  strobeR.position.set(1.32, 4.92, 0.22);
  group.add(strobeL, strobeR);

  // 5. Floating Cage Lock HP Bar
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x0b0e16, side: THREE.DoubleSide }),
  );
  hpBg.position.set(0, 5.85, 0.25);
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(3.42, 0.26),
    new THREE.MeshBasicMaterial({ color: 0x8cff2e, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, 5.85, 0.28);
  group.add(hpBg, hpBarFill);

  // 6. Break-In Target Ring behind the cage
  const hijackRing = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.35, 28),
    new THREE.MeshBasicMaterial({
      color: 0x8cff2e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  hijackRing.rotation.x = -Math.PI / 2;
  hijackRing.position.set(0, 0.12, 1.8);
  hijackRing.visible = false;
  group.add(hijackRing);

  return {
    group,
    cageBars,
    cageBarPieces,
    cageBarVels,
    cageBarRots,
    cageBroken: false,
    captiveSilhouette,
    strobeL,
    strobeR,
    hpBarFill,
    hijackRing,
    rider,
    x: 0,
    z: -110,
    speed: 24,
    hp: 100,
    maxHp: 100,
    freed: false,
    freedTimer: 0,
  };
}

export function disposeBossDemon(boss: BossDemonEntity): void {
  for (const d of boss.disposables) d.dispose();
}

/**
 * Builds the menacing 3D Boss Demon tearing down the highway ahead:
 * armored obsidian hell-chopper + towering horned crimson demon silhouette +
 * blazing wings, twin lava exhaust cones, ground fire pool, and overhead target sign.
 */
export function buildBossDemonMesh(): BossDemonEntity {
  const group = new THREE.Group();
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  const trackedSet = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(item: T): T => {
    if (!trackedSet.has(item)) {
      trackedSet.add(item);
      disposables.push(item);
    }
    return item;
  };
  const trackSubtree = (rootObj: THREE.Object3D) => {
    rootObj.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        if (node.geometry) track(node.geometry);
        const matsArr = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of matsArr) {
          if (m) track(m);
        }
      }
    });
  };

  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16070c,
      roughness: 0.32,
      metalness: 0.76,
    }),
  );
  const crimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.65,
      roughness: 0.4,
      metalness: 0.35,
    }),
  );
  const hornMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff5412,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
    }),
  );
  const emberMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // 1. Sculpted Hellfire Chopper fairing, raked front fork & glowing molten tires
  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(-2.15, -0.25);
  fairingShape.quadraticCurveTo(-1.85, 0.55, -0.75, 0.62);
  fairingShape.lineTo(0.85, 0.44);
  fairingShape.quadraticCurveTo(1.85, 0.4, 2.2, 0.02);
  fairingShape.lineTo(1.85, -0.45);
  fairingShape.lineTo(-1.85, -0.42);
  fairingShape.closePath();

  const fairingGeo = track(
    new THREE.ExtrudeGeometry(fairingShape, {
      depth: 1.38,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 3,
    }),
  );
  fairingGeo.center();
  fairingGeo.rotateY(Math.PI / 2);
  const chassis = new THREE.Mesh(fairingGeo, obsidianMat);
  chassis.position.set(0, 1.05, 0);
  group.add(chassis);

  // Glowing crimson trim ribs flanking the hell-chopper engine cowl
  for (const side of [-1, 1] as const) {
    const ribTube = new THREE.Mesh(
      track(
        createTaperedTube(
          [
            new THREE.Vector3(side * 0.82, 0.78, 1.55),
            new THREE.Vector3(side * 0.92, 1.12, 0.1),
            new THREE.Vector3(side * 0.72, 1.36, -1.65),
          ],
          0.075,
          0.045,
          10,
          6,
        ),
      ),
      crimsonMat,
    );
    group.add(ribTube);
  }

  const rearTire = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.82, 0.82, 1.0, 18)),
    obsidianMat,
  );
  rearTire.rotation.z = Math.PI / 2;
  rearTire.position.set(0, 0.82, 1.65);
  group.add(rearTire);

  const frontTire = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.72, 0.72, 0.56, 16)),
    obsidianMat,
  );
  frontTire.rotation.z = Math.PI / 2;
  frontTire.position.set(0, 0.72, -1.95);
  group.add(frontTire);

  const rimGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xff2a54 }));
  const rearRimGlow = new THREE.Mesh(track(new THREE.TorusGeometry(0.58, 0.1, 8, 18)), rimGlowMat);
  rearRimGlow.rotation.y = Math.PI / 2;
  rearRimGlow.position.set(0, 0.82, 1.65);
  group.add(rearRimGlow);

  // Raked hell-chopper forks & bullhorn handlebars
  for (const side of [-1, 1] as const) {
    const fork = new THREE.Mesh(
      track(
        createTaperedTube(
          [
            new THREE.Vector3(side * 0.34, 0.74, -1.95),
            new THREE.Vector3(side * 0.34, 2.25, -1.12),
          ],
          0.065,
          0.055,
          6,
          6,
        ),
      ),
      hornMat,
    );
    group.add(fork);
  }
  const handlebar = new THREE.Mesh(
    track(
      createTaperedTube(
        [
          new THREE.Vector3(-0.98, 2.38, -0.92),
          new THREE.Vector3(0, 2.24, -1.12),
          new THREE.Vector3(0.98, 2.38, -0.92),
        ],
        0.055,
        0.055,
        8,
        6,
      ),
    ),
    hornMat,
  );
  group.add(handlebar);

  // Twin blazing exhaust flame cones roaring backward toward the player!
  const exhaustGeo = track(new THREE.ConeGeometry(0.32, 2.2, 10));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustL = new THREE.Mesh(exhaustGeo, emberMat);
  exhaustL.position.set(-0.78, 0.86, 2.8);
  const exhaustR = new THREE.Mesh(exhaustGeo, emberMat);
  exhaustR.position.set(0.78, 0.86, 2.8);
  group.add(exhaustL, exhaustR);

  // 2. Towering Sculpted Horned Demon Sovereign Rider (same organic sculpture as the unlockable rider, scaled up for Boss presence)
  const demonSculptMats: SculptMaterials = {
    body: crimsonMat,
    sec: hornMat,
    acc: track(
      new THREE.MeshStandardMaterial({
        color: 0xff2a54,
        emissive: 0xff2a54,
        emissiveIntensity: 0.72,
        roughness: 0.3,
        metalness: 0.32,
      }),
    ),
    leather: obsidianMat,
    metal: hornMat,
    bone: track(
      new THREE.MeshStandardMaterial({
        color: 0xebe5d5,
        roughness: 0.46,
        metalness: 0.08,
      }),
    ),
    dark: obsidianMat,
    eye: track(new THREE.MeshBasicMaterial({ color: 0xffd166 })),
  };

  const demonBuilt = buildPool2AndBossCryptid('the_demon', 'mounted', demonSculptMats);
  const demonRiderHolder = new THREE.Group();
  // Procedural riders face +Z local; rotate PI so Boss Demon faces -Z down the highway ahead of the player
  demonRiderHolder.rotation.y = Math.PI;
  demonRiderHolder.position.set(0, 1.44, 0.18);
  demonRiderHolder.scale.setScalar(1.92);
  if (demonBuilt) {
    // Detach rider's own smaller wings so the giant articulated Boss wingsGroup handles flapping without duplication
    for (const w of demonBuilt.wings) {
      w.parent?.remove(w);
    }
    demonRiderHolder.add(demonBuilt.root);
    trackSubtree(demonRiderHolder);
  }
  group.add(demonRiderHolder);

  // Flapping scalloped fiery bat-demon wings for unmistakable silhouette from 110m away!
  const wingsGroup = new THREE.Group();
  wingsGroup.position.set(0, 2.95, 0.52);
  for (const side of [-1, 1] as const) {
    const wing = buildSculptedWing(side, 2.85, 2.25, 0x2b0711, 0xff2a54, 'demon');
    // Slight sweep backward (+Z toward the chasing player) while extending outward along ±X
    wing.rotation.y = -side * 0.24;
    wing.position.set(side * 0.42, 0, 0);
    wingsGroup.add(wing);
  }
  trackSubtree(wingsGroup);
  group.add(wingsGroup);

  // 3. Blazing Hellfire Ground Aura Pool & Catch Lock-On Ring
  const auraPool = new THREE.Mesh(
    track(new THREE.CircleGeometry(3.8, 24)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xff2a54,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  auraPool.rotation.x = -Math.PI / 2;
  auraPool.position.set(0, 0.08, 0.2);
  group.add(auraPool);

  const targetRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.7, 3.3, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.set(0, 0.14, 0.2);
  group.add(targetRing);

  // 4. Floating Graphic-Novel Overhead Boss Tag ("BOSS · THE DEMON")
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d')!;
  ctx.fillStyle = '#1b050b';
  ctx.fillRect(6, 6, 500, 116);
  ctx.strokeStyle = '#ff2a54';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px "Big Shoulders Display", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOSS · THE DEMON', 256, 66);

  const signTex = track(new THREE.CanvasTexture(signCanvas));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.6, 1.4)),
    track(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })),
  );
  signMesh.position.set(0, 6.25, 0);
  group.add(signMesh);

  return {
    group,
    auraPool,
    targetRing,
    exhaustL,
    exhaustR,
    wingsGroup,
    x: 0,
    z: -108,
    speed: 34,
    weavePhase: 0,
    timeRemaining: 24,
    maxTime: 24,
    sparkAccum: 0,
    disposables,
  };
}
