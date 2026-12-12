import * as THREE from 'three';
import { BikeDef, EquippedLoadout, RiderDef } from '../types';
import { SculptMaterials } from './creatureSculpt';
import { buildAnatomicalBase, buildPool1Cryptid } from './cryptidAnatomyA';
import { buildPool2AndBossCryptid } from './cryptidAnatomyB';

export const BESPOKE_3D_RIDER_IDS = new Set<string>([
  'bigfoot',
  'mothman',
  'banshee',
  'pale_rider',
  'grim_reaper',
  'nessie',
  'krampus',
]);

export interface ProceduralMonsterAttachments {
  root: THREE.Group;
  wings: THREE.Group[];
  cape: THREE.Object3D | null;
  tails: THREE.Object3D[];
  spinRing: THREE.Object3D | null;
}

export interface ProceduralBikeChassisResult {
  frontWheel: THREE.Group;
  rearWheels: THREE.Group[];
  spinRing: THREE.Object3D | null;
  seatY: number;
  pipeX: number;
  pipeY: number;
  pipeZ: number;
}

function makeNameplateTexture(name: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#11141d';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 86);
  ctx.fillStyle = '#f4efe6';
  ctx.font = '900 32px "Big Shoulders Display", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = name.toUpperCase();
  ctx.fillText(label.length > 16 ? label.slice(0, 15) + '…' : label, 128, 40);
  ctx.fillStyle = accentHex;
  ctx.font = '700 16px monospace';
  ctx.fillText('SONS OF ANARCREEPY', 128, 72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWheelMesh(radius: number, width: number, rimColor: number): THREE.Group {
  const wheel = new THREE.Group();
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.22,
    metalness: 0.86,
  });

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 20),
    rubberMat,
  );
  tire.rotation.z = Math.PI / 2;
  wheel.add(tire);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.03, 14),
    rimMat,
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // Chunky tread lugs so tire spin is clearly readable from chase camera
  const lugMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.92,
    metalness: 0.04,
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const lug = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.86, 0.06, 0.14),
      lugMat,
    );
    lug.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
    lug.rotation.x = a;
    wheel.add(lug);
  }
  return wheel;
}

/**
 * Builds a composite 3D dark-chrome motorcycle facing +Z (because bikeRig.root has rotation.y = Math.PI,
 * making local +Z point straight down world -Z highway and local -Z face the chase camera).
 */
export function buildProceduralBikeChassis(
  bike: BikeDef,
  rider: RiderDef,
  loadout: EquippedLoadout,
  bodyGroup: THREE.Group,
  steerGroup: THREE.Group,
): ProceduralBikeChassisResult {
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.9,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.42,
    metalness: 0.72,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bike.tankColor).lerp(new THREE.Color(rider.accentColor), 0.35),
    roughness: 0.26,
    metalness: 0.58,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rider.accentColor),
    emissive: new THREE.Color(rider.accentColor),
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.4,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1a1514,
    roughness: 0.78,
    metalness: 0.06,
  });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
  const rimHex =
    loadout.parts.wheels === 'wheels_spiked'
      ? 0xff5412
      : loadout.parts.wheels === 'wheels_whitewall'
        ? 0xf4efe6
        : 0xb8c4d4;

  const isTrike = Boolean(bike.isTrike);
  const isChopper = Boolean(bike.isChopper);
  const isSport = Boolean(bike.isSport);
  const isDragster = Boolean(bike.isDragster);

  const rearRadius = isDragster ? 0.52 : isTrike ? 0.48 : 0.46;
  const rearWidth = isDragster ? 0.62 : isSport ? 0.48 : 0.44;
  const rearZ = isDragster ? -0.92 : -0.76;
  const rearWheels: THREE.Group[] = [];

  if (isTrike) {
    for (const side of [-1, 1]) {
      const rw = buildWheelMesh(rearRadius, 0.38, rimHex);
      rw.position.set(side * 0.64, rearRadius, rearZ);
      bodyGroup.add(rw);
      rearWheels.push(rw);
    }
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 1.45, 10),
      chromeMat,
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, rearRadius, rearZ);
    bodyGroup.add(axle);

    const trikeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.28, 0.92),
      tankMat,
    );
    trikeDeck.position.set(0, 0.88, rearZ + 0.08);
    bodyGroup.add(trikeDeck);
  } else {
    const rw = buildWheelMesh(rearRadius, rearWidth, rimHex);
    rw.position.set(0, rearRadius, rearZ);
    bodyGroup.add(rw);
    rearWheels.push(rw);
  }

  // Front wheel & fork attached to steerGroup
  const frontWheel = buildWheelMesh(0.42, 0.24, rimHex);
  const frontZ = isChopper ? 1.18 : isDragster ? 1.25 : 0.96;
  frontWheel.position.set(0, 0.42, frontZ);
  steerGroup.add(frontWheel);

  for (const side of [-1, 1]) {
    const fork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.04, isChopper ? 1.25 : 0.98, 8),
      chromeMat,
    );
    fork.position.set(side * 0.2, 0.86, frontZ - 0.16);
    fork.rotation.x = isChopper ? -0.42 : -0.22;
    steerGroup.add(fork);
  }

  // Handlebars + mirrors + grips
  const barY = isChopper || rider.id === 'fresno_nightcrawler' ? 1.62 : isSport ? 1.18 : 1.38;
  const barZ = 0.56;
  const barWidth = isChopper ? 1.28 : 1.12;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, barWidth, 8),
    chromeMat,
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, barY, barZ);
  steerGroup.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.22, 8),
      leatherMat,
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * (barWidth * 0.5 - 0.05), barY, barZ);
    steerGroup.add(grip);

    const mirrorStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6),
      chromeMat,
    );
    mirrorStem.position.set(side * (barWidth * 0.36), barY + 0.11, barZ);
    mirrorStem.rotation.z = -side * 0.24;
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, 0.04),
      darkMetalMat,
    );
    mirror.position.set(side * (barWidth * 0.4), barY + 0.21, barZ);
    steerGroup.add(mirrorStem, mirror);
  }

  // Main chassis block, V-Twin engine cylinder heads & fuel tank
  const frameBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.54, 1.38),
    darkMetalMat,
  );
  frameBlock.position.set(0, 0.66, 0.04);
  bodyGroup.add(frameBlock);

  for (const side of [-1, 1]) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10),
      chromeMat,
    );
    cyl.position.set(side * 0.24, 0.68, 0.16);
    cyl.rotation.z = side * 0.4;
    bodyGroup.add(cyl);
  }

  const tank = new THREE.Mesh(
    new THREE.BoxGeometry(isSport ? 0.66 : 0.56, 0.34, 0.84),
    tankMat,
  );
  tank.position.set(0, 1.06, 0.28);
  bodyGroup.add(tank);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.36, 0.86),
    accentMat,
  );
  stripe.position.set(0, 1.07, 0.28);
  bodyGroup.add(stripe);

  // Saddle seat
  const seatY = isSport ? 1.04 : 0.96;
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.18, 0.72),
    leatherMat,
  );
  seat.position.set(0, seatY, -0.28);
  bodyGroup.add(seat);

  // Curved rear fender + glowing LED taillight + twin shocks
  const fender = new THREE.Mesh(
    new THREE.BoxGeometry(isTrike ? 1.38 : rearWidth + 0.14, 0.16, 0.76),
    tankMat,
  );
  fender.position.set(0, rearRadius * 2 + 0.04, rearZ + 0.04);
  bodyGroup.add(fender);

  const taillight = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.1),
    tailLightMat,
  );
  taillight.position.set(0, rearRadius * 2 + 0.06, rearZ - 0.36);
  bodyGroup.add(taillight);

  const tailHalo = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 14),
    new THREE.MeshBasicMaterial({
      color: 0xff1e38,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  tailHalo.position.set(0, rearRadius * 2 + 0.06, rearZ - 0.43);
  bodyGroup.add(tailHalo);

  for (const side of [-1, 1]) {
    const shock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.56, 8),
      chromeMat,
    );
    shock.position.set(side * (isTrike ? 0.36 : 0.31), 0.72, rearZ + 0.06);
    shock.rotation.x = 0.25;
    bodyGroup.add(shock);

    const blinker = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8c1a }),
    );
    blinker.position.set(side * 0.36, rearRadius * 2 + 0.02, rearZ - 0.32);
    bodyGroup.add(blinker);
  }

  // Twin swept chrome exhaust pipes facing back (-Z)
  const pipeX = isTrike ? 0.62 : 0.44;
  const pipeY = 0.64;
  const pipeZ = rearZ - 0.14;
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.075, 1.15, 10),
      chromeMat,
    );
    pipe.rotation.x = Math.PI / 2 - 0.24;
    pipe.position.set(side * pipeX, pipeY, pipeZ + 0.35);
    bodyGroup.add(pipe);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10),
      new THREE.MeshBasicMaterial({ color: 0x050608 }),
    );
    tip.rotation.x = Math.PI / 2 - 0.24;
    tip.position.set(side * pipeX, pipeY + 0.14, pipeZ - 0.21);
    bodyGroup.add(tip);
  }

  // Rear license / club nameplate right below taillight showing the exact chosen monster!
  const plateTex = makeNameplateTexture(rider.name, rider.accentColor);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.24),
    new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide }),
  );
  plate.position.set(0, rearRadius * 2 - 0.18, rearZ - 0.38);
  plate.rotation.y = Math.PI;
  bodyGroup.add(plate);

  // Special Monster-Specific Vehicle Mods!
  let spinRing: THREE.Object3D | null = null;
  if (rider.id === 'baba_yaga') {
    // Baba Yaga's wooden iron-banded mortar cauldron sidecar!
    const sidecar = new THREE.Group();
    sidecar.position.set(-0.98, 0.62, -0.15);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.85,
      metalness: 0.05,
    });
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.72, 12), woodMat);
    const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 16), darkMetalMat);
    band1.rotation.x = Math.PI / 2;
    band1.position.y = 0.2;
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.035, 6, 16), darkMetalMat);
    band2.rotation.x = Math.PI / 2;
    band2.position.y = -0.16;
    const cauldronGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 14),
      new THREE.MeshBasicMaterial({ color: 0xc5ff4a }),
    );
    cauldronGlow.rotation.x = -Math.PI / 2;
    cauldronGlow.position.y = 0.37;
    const sideWheel = buildWheelMesh(0.34, 0.18, rimHex);
    sideWheel.position.set(-0.5, -0.28, -0.1);
    sidecar.add(tub, band1, band2, cauldronGlow, sideWheel);
    bodyGroup.add(sidecar);
  } else if (rider.id === 'snallygaster') {
    // Snallygaster's signature giant armored monowheel ring encircling the bike!
    const wheelRing = new THREE.Group();
    wheelRing.position.set(0, 1.38, 0.02);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.12, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.82,
      }),
    );
    outerRing.rotation.y = Math.PI / 2;
    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.24, 0.04, 8, 28),
      accentMat,
    );
    trimRing.rotation.y = Math.PI / 2;
    wheelRing.add(outerRing, trimRing);
    bodyGroup.add(wheelRing);
    spinRing = wheelRing;
  } else if (rider.id === 'skunk_ape') {
    // Twin tall swamp mud-snorkel pipes rising high on both sides!
    for (const side of [-1, 1]) {
      const snorkel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.075, 1.85, 8),
        chromeMat,
      );
      snorkel.position.set(side * 0.56, 1.45, -0.46);
      const fumes = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({
          color: 0x84cc16,
          transparent: true,
          opacity: 0.72,
        }),
      );
      fumes.position.set(side * 0.56, 2.42, -0.46);
      bodyGroup.add(snorkel, fumes);
    }
  } else if (rider.id === 'bake_danuki') {
    // Vintage cream-and-amber scooter rear fairing!
    const scooterBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 10),
      new THREE.MeshStandardMaterial({
        color: 0xe5d3b3,
        roughness: 0.32,
        metalness: 0.3,
      }),
    );
    scooterBody.scale.set(1.15, 0.78, 1.45);
    scooterBody.position.set(0, 0.74, -0.52);
    bodyGroup.add(scooterBody);
  }

  return {
    frontWheel,
    rearWheels,
    spinRing,
    seatY,
    pipeX,
    pipeY: pipeY + 0.12,
    pipeZ: pipeZ - 0.24,
  };
}

/**
 * Builds a unique, organically sculpted 3D composite character tailored specifically
 * to each of the 45 non-flagship cryptids (44 Pool cryptids + The Demon),
 * facing +Z local so the back faces the -Z chase camera when mounted on a bike
 * or facing forward down world -Z when rotated PI on foot / hijack bust.
 */
export function buildUniqueProceduralMonster(
  rider: RiderDef,
  variant: 'mounted' | 'on_foot' | 'bust',
): ProceduralMonsterAttachments {
  const bodyCol = new THREE.Color(rider.bodyColor);
  const secCol = new THREE.Color(rider.secondaryColor);
  const accCol = new THREE.Color(rider.accentColor);
  const eyeCol = new THREE.Color(rider.eyeColor);

  const mats: SculptMaterials = {
    body: new THREE.MeshStandardMaterial({
      color: bodyCol,
      roughness: 0.74,
      metalness: 0.08,
    }),
    sec: new THREE.MeshStandardMaterial({
      color: secCol,
      roughness: 0.54,
      metalness: 0.22,
    }),
    acc: new THREE.MeshStandardMaterial({
      color: accCol,
      emissive: accCol,
      emissiveIntensity: 0.48,
      roughness: 0.34,
      metalness: 0.28,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.62,
      metalness: 0.16,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.86,
    }),
    bone: new THREE.MeshStandardMaterial({
      color: 0xebe5d5,
      roughness: 0.48,
      metalness: 0.06,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x0d1017,
      roughness: 0.78,
      metalness: 0.1,
    }),
    eye: new THREE.MeshBasicMaterial({ color: eyeCol }),
  };

  const built =
    buildPool1Cryptid(rider.id, variant, mats) ??
    buildPool2AndBossCryptid(rider.id, variant, mats);

  if (built) {
    return {
      root: built.root,
      wings: built.wings,
      cape: built.cape,
      tails: built.tails,
      spinRing: null,
    };
  }

  // Fallback sculpted anatomical silhouette (never raw boxes or spheres)
  const fallback = buildAnatomicalBase(
    {
      headStyle: 'goat_demon',
      headScale: 1.0,
      torso: {
        height: 0.88,
        hipW: 0.58,
        waistW: 0.5,
        chestW: 0.78,
        shoulderW: 0.88,
        depthRatio: 0.74,
        hunchZ: 0.1,
      },
      armR: [0.1, 0.068],
      legR: [0.115, 0.075],
      vestTrim: true,
    },
    variant,
    mats,
  );

  return {
    root: fallback.root,
    wings: [],
    cape: null,
    tails: [],
    spinRing: null,
  };
}
