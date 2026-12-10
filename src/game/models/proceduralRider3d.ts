import * as THREE from 'three';
import { BikeDef, EquippedLoadout, RiderDef } from '../types';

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

function makeFlannelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#18181b';
  for (let i = 0; i < 128; i += 32) {
    ctx.fillRect(i, 0, 14, 128);
    ctx.fillRect(0, i, 128, 14);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 16; i < 128; i += 32) {
    ctx.fillRect(i, 0, 3, 128);
    ctx.fillRect(0, i, 128, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStripeFurTexture(baseColor: string, stripeColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = stripeColor;
  for (let y = 6; y < 128; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 8);
    ctx.lineTo(128, y + 17);
    ctx.lineTo(0, y + 9);
    ctx.closePath();
    ctx.fill();
  }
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

function makeWingGroup(
  side: -1 | 1,
  span: number,
  height: number,
  color: number,
  accent: number,
  feathered: boolean,
): THREE.Group {
  const wg = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  if (feathered) {
    shape.lineTo(side * span * 0.55, height * 0.65);
    shape.lineTo(side * span, height * 0.25);
    shape.lineTo(side * span * 0.85, -height * 0.2);
    shape.lineTo(side * span * 0.65, -height * 0.45);
    shape.lineTo(side * span * 0.35, -height * 0.35);
    shape.lineTo(0, -height * 0.25);
  } else {
    // Bat / dragon scalloped wing
    shape.lineTo(side * span * 0.45, height * 0.85);
    shape.lineTo(side * span, height * 0.38);
    shape.quadraticCurveTo(side * span * 0.78, -height * 0.05, side * span * 0.72, -height * 0.45);
    shape.quadraticCurveTo(side * span * 0.45, -height * 0.18, side * span * 0.35, -height * 0.5);
    shape.quadraticCurveTo(side * span * 0.15, -height * 0.22, 0, -height * 0.3);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: feathered ? 0.72 : 0.55,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  wg.add(mesh);

  // Leading-edge wing rib / accent trim
  const rib = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.022, span * 0.92, 6),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.28,
      roughness: 0.4,
    }),
  );
  rib.rotation.z = -side * 1.1;
  rib.position.set(side * span * 0.42, height * 0.45, 0.03);
  wg.add(rib);

  return wg;
}

/**
 * Builds a unique, unmistakable 3D composite character sculpture tailored specifically
 * to each of the 44 non-flagship monsters (facing +Z local so back faces -Z camera when mounted).
 */
export function buildUniqueProceduralMonster(
  rider: RiderDef,
  variant: 'mounted' | 'on_foot' | 'bust',
): ProceduralMonsterAttachments {
  const root = new THREE.Group();
  const wings: THREE.Group[] = [];
  const tails: THREE.Object3D[] = [];
  let cape: THREE.Object3D | null = null;

  const bodyCol = new THREE.Color(rider.bodyColor);
  const secCol = new THREE.Color(rider.secondaryColor);
  const accCol = new THREE.Color(rider.accentColor);
  const eyeCol = new THREE.Color(rider.eyeColor);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyCol,
    roughness: 0.74,
    metalness: 0.08,
  });
  const secMat = new THREE.MeshStandardMaterial({
    color: secCol,
    roughness: 0.56,
    metalness: 0.22,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: accCol,
    emissive: accCol,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.3,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.62,
    metalness: 0.16,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.86,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xebe5d5,
    roughness: 0.48,
    metalness: 0.06,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeCol });

  const id = rider.id;
  const isBust = variant === 'bust';
  const isOnFoot = variant === 'on_foot';

  // Determine torso proportions per specific monster
  const isBulky = [
    'oni',
    'cyclops',
    'skunk_ape',
    'bunyip',
    'ozark_howler',
    'hodag',
    'drop_bear',
    'blemmyes',
    'gevaudan',
    'manticore',
    'chimera',
    'fenrir',
    'bray_road',
  ].includes(id);
  const isCompact = [
    'loveland_frog',
    'kappa',
    'gremlin',
    'squonk',
    'bake_danuki',
    'pukwudgie',
    'chullachaqui',
    'jackalope',
  ].includes(id);
  const isHeadless = id === 'dullahan' || id === 'blemmyes';
  const isNightcrawler = id === 'fresno_nightcrawler';

  const torsoW = isBulky ? 0.96 : isCompact ? 0.68 : 0.78;
  const torsoH = isBulky ? 0.94 : isCompact ? 0.66 : 0.82;
  const torsoD = isBulky ? 0.56 : 0.44;
  const baseY = isBust ? 0.0 : isOnFoot ? 0.82 : 0.0;

  // Special torso material overrides (flannel for Hodag, stripes for Gévaudan!)
  let torsoMat: THREE.Material = bodyMat;
  if (id === 'hodag') {
    torsoMat = new THREE.MeshStandardMaterial({
      map: makeFlannelTexture(),
      roughness: 0.82,
      metalness: 0.04,
    });
  } else if (id === 'gevaudan') {
    torsoMat = new THREE.MeshStandardMaterial({
      map: makeStripeFurTexture('#8c6239', '#141210'),
      roughness: 0.78,
      metalness: 0.05,
    });
  } else if (['jiangshi', 'lich', 'baba_yaga', 'catrina', 'tengu', 'aswang', 'baphomet'].includes(id)) {
    torsoMat = bodyMat;
  }

  // 1. LEGS (when on_foot or mounted)
  if (!isBust) {
    if (isNightcrawler) {
      // Fresno Nightcrawler: iconic long pure-white armless trousers!
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.14, isOnFoot ? 0.92 : 0.62, 6, 12),
          bodyMat,
        );
        leg.position.set(side * 0.24, isOnFoot ? 0.55 : 0.28, isOnFoot ? 0 : 0.14);
        leg.rotation.x = isOnFoot ? 0 : 0.42;
        root.add(leg);
      }
    } else {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CapsuleGeometry(isBulky ? 0.15 : 0.12, isOnFoot ? 0.55 : 0.42, 6, 10),
          isBulky ? bodyMat : leatherMat,
        );
        if (isOnFoot) {
          leg.position.set(side * 0.22, 0.36, 0);
        } else {
          leg.position.set(side * 0.34, 0.05, 0.16);
          leg.rotation.x = 0.52;
          leg.rotation.z = side * 0.14;
        }
        root.add(leg);
      }
    }
  }

  // 2. TORSO & BIKER CUT / ROBE / ARMOR
  const torsoY = baseY + (isBust ? 0.25 : torsoH * 0.52);
  if (isNightcrawler) {
    // Nightcrawler has one seamless tall pale oval body flowing directly from the trousers
    const ncBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.62, 8, 14),
      bodyMat,
    );
    ncBody.position.set(0, torsoY + 0.28, 0);
    root.add(ncBody);
    const glowHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.035, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    glowHalo.position.set(0, torsoY + 0.52, -0.18);
    root.add(glowHalo);
  } else {
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(torsoW, torsoH, torsoD),
      torsoMat,
    );
    torso.position.set(0, torsoY, 0);
    root.add(torso);

    // Rounded shoulder caps for organic silhouette
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(
        new THREE.SphereGeometry(torsoW * 0.28, 10, 10),
        id === 'dullahan' || id === 'cyclops' || id === 'blemmyes' ? metalMat : torsoMat,
      );
      sh.position.set(side * (torsoW * 0.48), torsoY + torsoH * 0.34, 0);
      root.add(sh);
    }

    // Back insignia patch / accent badge on upper back (-Z facing camera)
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(torsoW * 0.24, 12),
      accMat,
    );
    patch.position.set(0, torsoY + 0.06, -torsoD * 0.52);
    patch.rotation.y = Math.PI;
    root.add(patch);
  }

  // 3. ARMS (reaching forward toward handlebars when mounted, or swinging when on_foot)
  if (!isNightcrawler && !isBust) {
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.CapsuleGeometry(isBulky ? 0.13 : 0.1, 0.54, 6, 10),
        bodyMat,
      );
      if (isOnFoot) {
        arm.position.set(side * (torsoW * 0.58), torsoY + 0.05, 0.08);
        arm.rotation.z = side * 0.24;
      } else {
        arm.position.set(side * (torsoW * 0.52), torsoY + 0.16, 0.32);
        arm.rotation.x = 1.08;
        arm.rotation.z = -side * 0.12;
      }
      root.add(arm);
    }
  }

  // 4. HEAD (unless Headless Dullahan or Blemmyes!)
  const headY = torsoY + torsoH * 0.5 + 0.26;
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0.04);
  root.add(headGroup);

  if (!isHeadless && !isNightcrawler) {
    const headRadius = isCompact ? 0.28 : isBulky ? 0.31 : 0.26;
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(headRadius, 14, 12),
      id === 'lich' || id === 'catrina' || id === 'tzitzimitl' ? boneMat : bodyMat,
    );
    headGroup.add(headMesh);
  }

  // 5. ICONIC PER-MONSTER 3D SIGNATURE ANATOMY (ALL 44 MONSTERS INDIVIDUALLY CRAFTED!)
  switch (id) {
    case 'flatwoods_monster': {
      // Giant emerald spade-shaped alien cowl hood!
      const spade = new THREE.Shape();
      spade.moveTo(0, 0.88);
      spade.quadraticCurveTo(0.88, 0.22, 0.52, -0.35);
      spade.lineTo(0.24, -0.45);
      spade.lineTo(-0.24, -0.45);
      spade.lineTo(-0.52, -0.35);
      spade.quadraticCurveTo(-0.88, 0.22, 0, 0.88);
      const cowl = new THREE.Mesh(
        new THREE.ExtrudeGeometry(spade, {
          depth: 0.28,
          bevelEnabled: true,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 2,
        }),
        new THREE.MeshStandardMaterial({
          color: 0x3f6212,
          roughness: 0.42,
          metalness: 0.38,
        }),
      );
      cowl.position.set(0, 0.14, -0.16);
      headGroup.add(cowl);
      const alienTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.035, 8, 20),
        accMat,
      );
      alienTrim.position.set(0, 0.16, -0.18);
      headGroup.add(alienTrim);
      break;
    }

    case 'baba_yaga': {
      // Wild streaming silver-white witch hair + witch kerchief shawl!
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.72,
      });
      for (let i = -3; i <= 3; i++) {
        const strand = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.78, 7),
          hairMat,
        );
        strand.position.set(i * 0.11, -0.05 + Math.abs(i) * 0.04, -0.26);
        strand.rotation.x = -0.85;
        strand.rotation.z = -i * 0.18;
        headGroup.add(strand);
      }
      const shawl = new THREE.Mesh(
        new THREE.ConeGeometry(0.66, 0.75, 10, 1, true),
        secMat,
      );
      shawl.position.set(0, torsoY + 0.08, -0.06);
      root.add(shawl);
      cape = shawl;
      break;
    }

    case 'dullahan': {
      // Headless black armor collar + blazing orange lantern skull tucked under left arm + cape!
      const neckFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.38, 10),
        new THREE.MeshBasicMaterial({ color: 0xf97316 }),
      );
      neckFlame.position.set(0, torsoY + torsoH * 0.56, 0);
      root.add(neckFlame);

      const lanternSkull = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xf97316,
          emissiveIntensity: 0.9,
          roughness: 0.35,
        }),
      );
      lanternSkull.position.set(0.58, torsoY + 0.08, -0.05);
      root.add(lanternSkull);

      const capeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.05, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x1e2430,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.25,
          roughness: 0.7,
        }),
      );
      capeMesh.position.set(0, torsoY - 0.12, -0.34);
      capeMesh.rotation.x = 0.28;
      root.add(capeMesh);
      cape = capeMesh;
      break;
    }

    case 'loveland_frog': {
      // Huge bulging yellow-green frog eyes perched high on head + sparking wand across back!
      for (const side of [-1, 1]) {
        const bulge = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 10, 10),
          bodyMat,
        );
        bulge.position.set(side * 0.21, 0.22, 0.04);
        const pupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 8, 8),
          eyeMat,
        );
        pupil.position.set(side * 0.22, 0.24, -0.06);
        headGroup.add(bulge, pupil);
      }
      // Sparking magic wand strapped diagonally across frog's back!
      const wand = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 1.25, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.7, roughness: 0.25 }),
      );
      const starTip = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      starTip.position.y = 0.66;
      wand.add(shaft, starTip);
      wand.position.set(0, torsoY + 0.12, -torsoD * 0.62);
      wand.rotation.z = -0.55;
      root.add(wand);
      break;
    }

    case 'nuckelavee': {
      // Skinless crimson demon fused with exposed ivory ribcage & skeletal horse mane!
      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.036, 6, 14, Math.PI * 1.4),
          boneMat,
        );
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = -0.7;
        rib.position.set(0, torsoY - 0.2 + i * 0.16, -0.02);
        root.add(rib);
      }
      const spine = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.06, 0.92, 8),
        boneMat,
      );
      spine.position.set(0, torsoY + 0.06, -torsoD * 0.56);
      root.add(spine);
      // Curved skeletal crest horns
      for (const side of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 7), boneMat);
        h.position.set(side * 0.22, 0.34, 0);
        h.rotation.z = -side * 0.42;
        headGroup.add(h);
      }
      break;
    }

    case 'pope_lick': {
      // Massive spiral curved ram horns on shaggy goatman!
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(
          new THREE.TorusGeometry(0.26, 0.068, 8, 16, Math.PI * 1.35),
          secMat,
        );
        horn.position.set(side * 0.28, 0.18, -0.04);
        horn.rotation.y = side * 0.5;
        horn.rotation.z = side * 0.2;
        headGroup.add(horn);
      }
      break;
    }

    case 'tengu': {
      // Massive layered crimson & black feathered wings + Tengu white robe + tiny black tokin cap!
      for (const side of [-1, 1] as const) {
        const w = makeWingGroup(side, 1.55, 1.25, 0x991b1b, 0xfde047, true);
        w.position.set(side * 0.28, torsoY + 0.22, -torsoD * 0.55);
        root.add(w);
        wings.push(w);
      }
      const tokin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.18, 6),
        leatherMat,
      );
      tokin.position.set(0, 0.32, 0);
      headGroup.add(tokin);
      break;
    }

    case 'kappa': {
      // Domed spiked hexagonal green turtle shell on back + glowing aqua water-dish head!
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0x166534,
          roughness: 0.45,
          metalness: 0.15,
        }),
      );
      shell.scale.set(1.05, 1.18, 0.62);
      shell.position.set(0, torsoY + 0.04, -torsoD * 0.65);
      root.add(shell);

      const shellRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.06, 8, 16),
        secMat,
      );
      shellRim.scale.set(1.04, 1.16, 1);
      shellRim.position.set(0, torsoY + 0.04, -torsoD * 0.52);
      root.add(shellRim);

      // Glowing water saucer on crown of head
      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.08, 14),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      dish.position.set(0, 0.28, 0);
      headGroup.add(dish);
      break;
    }

    case 'oni': {
      // Twin ivory ogre horns + giant spiked iron kanabo club strapped diagonally across back!
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 8), boneMat);
        horn.position.set(side * 0.18, 0.36, 0.02);
        horn.rotation.z = -side * 0.28;
        headGroup.add(horn);
      }
      const kanabo = new THREE.Group();
      const clubShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.06, 1.65, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.32 }),
      );
      kanabo.add(clubShaft);
      for (let i = 0; i < 10; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), boneMat);
        const ang = i * 1.25;
        sp.position.set(Math.cos(ang) * 0.12, -0.25 + i * 0.11, Math.sin(ang) * 0.12);
        sp.rotation.z = Math.cos(ang) * 1.4;
        kanabo.add(sp);
      }
      kanabo.position.set(0.06, torsoY + 0.18, -torsoD * 0.66);
      kanabo.rotation.z = -0.52;
      root.add(kanabo);
      break;
    }

    case 'jiangshi': {
      // Qing dynasty mandarin cap with red tassel + golden talisman ribbon!
      const capBrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.14, 14),
        leatherMat,
      );
      capBrim.position.set(0, 0.18, 0);
      const capTop = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 0.22, 14),
        secMat,
      );
      capTop.position.set(0, 0.34, 0);
      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      finial.position.set(0, 0.48, 0);
      headGroup.add(capBrim, capTop, finial);

      const talisman = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.42, 0.03),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      );
      talisman.position.set(0, torsoY + 0.25, -torsoD * 0.56);
      root.add(talisman);
      break;
    }

    case 'manticore': {
      // Shaggy golden lion mane + HUGE arching segmented scorpion tail over the back!
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 6), secMat);
        tuft.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, -0.06);
        tuft.rotation.z = a - Math.PI / 2;
        headGroup.add(tuft);
      }
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, torsoY - 0.25, -torsoD * 0.55);
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(0.12 - t * 0.04, 8, 8),
          bodyMat,
        );
        seg.position.set(0, t * 1.45, -Math.sin(t * Math.PI) * 0.65);
        tailGroup.add(seg);
      }
      const stinger = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.34, 7),
        accMat,
      );
      stinger.position.set(0, 1.56, -0.05);
      stinger.rotation.x = 0.65;
      tailGroup.add(stinger);
      root.add(tailGroup);
      tails.push(tailGroup);
      break;
    }

    case 'pazuzu': {
      // FOUR (4!) layered desert storm wings + curved horned crown!
      for (const side of [-1, 1] as const) {
        const wTop = makeWingGroup(side, 1.45, 0.95, 0x92400e, 0xf59e0b, true);
        wTop.position.set(side * 0.26, torsoY + 0.32, -torsoD * 0.52);
        const wBot = makeWingGroup(side, 1.12, 0.68, 0x78350f, 0xd97706, true);
        wBot.position.set(side * 0.24, torsoY - 0.06, -torsoD * 0.56);
        root.add(wTop, wBot);
        wings.push(wTop, wBot);
      }
      for (const side of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 7), secMat);
        h.position.set(side * 0.16, 0.32, 0);
        h.rotation.z = -side * 0.32;
        headGroup.add(h);
      }
      break;
    }

    case 'kitsune': {
      // Tall white-and-orange fox ears + NINE glowing orange-tipped foxfire tails fanning out!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 6), bodyMat);
        ear.position.set(side * 0.17, 0.36, 0);
        ear.rotation.z = -side * 0.22;
        headGroup.add(ear);
      }
      for (let i = 0; i < 9; i++) {
        const frac = (i - 4) / 4; // -1..+1
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, torsoY - 0.12, -torsoD * 0.55);
        const tailMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 1.25, 8),
          bodyMat,
        );
        tailMesh.position.set(0, 0.55, -0.18);
        tailMesh.rotation.x = -0.35;
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.42, 8),
          accMat,
        );
        tip.position.set(0, 1.12, -0.36);
        tip.rotation.x = -0.35;
        tailPivot.add(tailMesh, tip);
        tailPivot.rotation.z = frac * 1.18;
        root.add(tailPivot);
        tails.push(tailPivot);
      }
      break;
    }

    case 'baphomet': {
      // Curved black-and-bone goat horns + BLAZING CRIMSON TORCH between horns + occult cloak!
      for (const side of [-1, 1]) {
        const h = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.06, 8, 16, Math.PI * 1.15),
          boneMat,
        );
        h.position.set(side * 0.26, 0.24, 0);
        h.rotation.z = side * 0.35;
        headGroup.add(h);
      }
      const torchPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8),
        metalMat,
      );
      torchPole.position.set(0, 0.38, 0);
      const torchFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.32, 8),
        new THREE.MeshBasicMaterial({ color: 0xe11d48 }),
      );
      torchFlame.position.set(0, 0.64, 0);
      headGroup.add(torchPole, torchFlame);

      const capeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 1.0, 0.08),
        leatherMat,
      );
      capeMesh.position.set(0, torsoY - 0.14, -0.34);
      capeMesh.rotation.x = 0.26;
      root.add(capeMesh);
      cape = capeMesh;
      break;
    }

    case 'nian': {
      // Flared golden-and-crimson Chinese festival dragon mane + curled horns + dragon tail!
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const flare = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), secMat);
        flare.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.05);
        flare.rotation.z = a - Math.PI / 2;
        headGroup.add(flare);
      }
      const dragonTail = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 1.15, 8),
        bodyMat,
      );
      dragonTail.position.set(0, torsoY - 0.12, -0.64);
      dragonTail.rotation.x = -0.85;
      root.add(dragonTail);
      tails.push(dragonTail);
      break;
    }

    case 'bray_road': {
      // Tall pointed werewolf ears + shaggy dark wolf ruff + bushy tail!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 6), bodyMat);
        ear.position.set(side * 0.2, 0.34, 0);
        ear.rotation.z = -side * 0.18;
        headGroup.add(ear);
      }
      const ruff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.46, 0),
        secMat,
      );
      ruff.scale.set(1.25, 0.72, 0.8);
      ruff.position.set(0, torsoY + 0.34, -0.1);
      root.add(ruff);
      const wolfTail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.78, 8), secMat);
      wolfTail.position.set(0, torsoY - 0.26, -0.52);
      wolfTail.rotation.x = -1.1;
      root.add(wolfTail);
      tails.push(wolfTail);
      break;
    }

    case 'snallygaster': {
      // Reptilian wings inside the monowheel ring + crested dragon head!
      for (const side of [-1, 1] as const) {
        const w = makeWingGroup(side, 1.25, 0.92, 0x334155, 0x38bdf8, false);
        w.position.set(side * 0.26, torsoY + 0.22, -torsoD * 0.5);
        root.add(w);
        wings.push(w);
      }
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 6), accMat);
      crest.position.set(0, 0.34, -0.06);
      crest.rotation.x = -0.45;
      headGroup.add(crest);
      break;
    }

    case 'skunk_ape': {
      // Moss-draped hulking swamp sasquatch with glowing lime swamp clumps!
      for (let i = 0; i < 6; i++) {
        const moss = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.16, 0),
          secMat,
        );
        moss.position.set(
          (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.08),
          torsoY + 0.28 - Math.floor(i / 2) * 0.22,
          -torsoD * 0.52,
        );
        root.add(moss);
      }
      break;
    }

    case 'anubis': {
      // Towering upright Egyptian black-and-gold jackal ears + gold nemes headdress + cyan ankh!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.62, 6), bodyMat);
        ear.position.set(side * 0.16, 0.48, 0);
        ear.rotation.z = -side * 0.08;
        const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.48, 6), secMat);
        innerEar.position.set(side * 0.16, 0.46, -0.04);
        innerEar.rotation.z = -side * 0.08;
        headGroup.add(ear, innerEar);
      }
      const nemes = new THREE.Mesh(
        new THREE.ConeGeometry(0.46, 0.58, 6),
        new THREE.MeshStandardMaterial({
          color: 0xeab308,
          roughness: 0.28,
          metalness: 0.72,
        }),
      );
      nemes.position.set(0, -0.02, -0.08);
      headGroup.add(nemes);
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.075, 8, 18),
        secMat,
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, torsoY + torsoH * 0.45, 0);
      root.add(collar);
      break;
    }

    case 'kelpie': {
      // Flowing aqua seafoam water-horse mane & dripping glowing kelp tendrils!
      const kelpMat = new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.5,
        roughness: 0.35,
      });
      for (let i = 0; i < 6; i++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 6), kelpMat);
        frond.position.set((i - 2.5) * 0.14, torsoY + 0.36 - (i % 2) * 0.12, -0.34);
        frond.rotation.x = -0.62;
        root.add(frond);
        tails.push(frond);
      }
      break;
    }

    case 'gremlin': {
      // Huge flared pointed lime goblin ears + oversized gleaming chrome wrench across back!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.58, 6), secMat);
        ear.position.set(side * 0.44, 0.08, 0);
        ear.rotation.z = -side * 1.32;
        headGroup.add(ear);
      }
      const wrench = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, 0.06), metalMat);
      const jawTop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 12, Math.PI * 1.4), metalMat);
      jawTop.position.y = 0.72;
      jawTop.rotation.z = 0.8;
      wrench.add(handle, jawTop);
      wrench.position.set(0, torsoY + 0.15, -torsoD * 0.65);
      wrench.rotation.z = -0.62;
      root.add(wrench);
      break;
    }

    case 'lich': {
      // Jagged iron crown + arctic-cyan glowing spine + floating phylactery + tattered indigo cloak!
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 14), metalMat);
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(0, 0.24, 0);
      headGroup.add(crownRing);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 5), accMat);
        spike.position.set(Math.cos(a) * 0.23, 0.36, Math.sin(a) * 0.23);
        headGroup.add(spike);
      }
      const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.08), bodyMat);
      cloak.position.set(0, torsoY - 0.12, -0.34);
      cloak.rotation.x = 0.28;
      root.add(cloak);
      cape = cloak;
      break;
    }

    case 'hodag': {
      // Curved green-horned flannel beast + crimson dorsal spikes running down spine!
      for (const side of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.44, 7), boneMat);
        h.position.set(side * 0.24, 0.32, 0);
        h.rotation.z = -side * 0.45;
        headGroup.add(h);
      }
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), secMat);
        sp.position.set(0, torsoY + 0.42 - i * 0.18, -torsoD * 0.62);
        sp.rotation.x = -1.2;
        root.add(sp);
      }
      break;
    }

    case 'jackalope': {
      // Tall rabbit ears + branching ivory stag antlers + leather aviator cap + cotton tail!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 5, 8), bodyMat);
        ear.position.set(side * 0.16, 0.46, -0.02);
        ear.rotation.z = -side * 0.26;
        headGroup.add(ear);

        const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.56, 6), boneMat);
        antler.position.set(side * 0.24, 0.42, 0.06);
        antler.rotation.z = -side * 0.55;
        const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.26, 5), boneMat);
        tine.position.set(side * 0.36, 0.56, 0.06);
        tine.rotation.z = -side * 0.12;
        headGroup.add(antler, tine);
      }
      const puffTail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), boneMat);
      puffTail.position.set(0, torsoY - 0.26, -torsoD * 0.64);
      root.add(puffTail);
      break;
    }

    case 'cyclops': {
      // Massive iron forge shoulder pauldrons + giant glowing molten blacksmith hammer across back!
      const hammer = new THREE.Group();
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.55, 8), leatherMat);
      const headBlk = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.34, 0.32),
        new THREE.MeshStandardMaterial({
          color: 0x475569,
          emissive: 0xf97316,
          emissiveIntensity: 0.42,
          metalness: 0.82,
          roughness: 0.3,
        }),
      );
      headBlk.position.y = 0.68;
      hammer.add(haft, headBlk);
      hammer.position.set(0, torsoY + 0.18, -torsoD * 0.68);
      hammer.rotation.z = -0.48;
      root.add(hammer);
      break;
    }

    case 'chimera': {
      // Golden lion mane + goat horns on left shoulder + coiled emerald serpent tail on right!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 6), secMat);
        tuft.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, -0.04);
        tuft.rotation.z = a - Math.PI / 2;
        headGroup.add(tuft);
      }
      // Goat head & horns on left shoulder
      const goatHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), boneMat);
      goatHead.position.set(0.46, torsoY + 0.44, -0.05);
      for (const s of [-1, 1]) {
        const gh = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 6), leatherMat);
        gh.position.set(0.46 + s * 0.09, torsoY + 0.66, -0.05);
        gh.rotation.z = -s * 0.3;
        root.add(gh);
      }
      root.add(goatHead);
      // Coiled serpent tail rearing up on right
      const serpTail = new THREE.Group();
      serpTail.position.set(-0.36, torsoY - 0.15, -torsoD * 0.6);
      const serpMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.42 });
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), serpMat);
        s.position.set(Math.sin(i * 0.9) * 0.14, i * 0.2, -0.12);
        serpTail.add(s);
      }
      root.add(serpTail);
      tails.push(serpTail);
      break;
    }

    case 'squonk': {
      // Wrinkly round taupe blob + spiked biker vest + shimmering blue water-droplet halo!
      const vest = new THREE.Mesh(
        new THREE.BoxGeometry(torsoW + 0.06, torsoH * 0.92, torsoD + 0.05),
        leatherMat,
      );
      vest.position.set(0, torsoY, 0);
      root.add(vest);
      const dropMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
      for (let i = 0; i < 5; i++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), dropMat);
        drop.position.set((i - 2) * 0.24, torsoY + 0.56 + (i % 2) * 0.14, -0.22);
        root.add(drop);
      }
      break;
    }

    case 'bake_danuki': {
      // Wide conical woven bamboo straw hat + plump ringed raccoon tail!
      const hat = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 0.32, 16),
        new THREE.MeshStandardMaterial({
          color: 0xe5d3b3,
          roughness: 0.85,
          metalness: 0.02,
        }),
      );
      hat.position.set(0, 0.26, 0);
      headGroup.add(hat);
      const tanukiTail = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.42, 6, 10),
        new THREE.MeshStandardMaterial({
          map: makeStripeFurTexture('#8b6246', '#261b14'),
          roughness: 0.82,
        }),
      );
      tanukiTail.position.set(0, torsoY - 0.22, -torsoD * 0.72);
      tanukiTail.rotation.x = -0.85;
      root.add(tanukiTail);
      tails.push(tanukiTail);
      break;
    }

    case 'bunyip': {
      // Heavy swamp-slate beast with wide curved ivory tusks & bone shoulder guard!
      for (const side of [-1, 1]) {
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.44, 7), boneMat);
        tusk.position.set(side * 0.32, -0.02, 0.12);
        tusk.rotation.z = -side * 0.9;
        headGroup.add(tusk);
      }
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.26), secMat);
      mane.position.set(0, torsoY + 0.3, -torsoD * 0.48);
      root.add(mane);
      break;
    }

    case 'ozark_howler': {
      // Bear-massive obsidian stalker with huge sweeping crimson-tipped bull horns!
      for (const side of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.62, 8), boneMat);
        h.position.set(side * 0.34, 0.28, 0);
        h.rotation.z = -side * 0.72;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 7), accMat);
        tip.position.set(side * 0.56, 0.48, 0);
        tip.rotation.z = -side * 0.4;
        headGroup.add(h, tip);
      }
      break;
    }

    case 'fenrir': {
      // Giant ice-grey Norse dire-wolf with tall pointed wolf ears + glowing frost broken chains!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 6), secMat);
        ear.position.set(side * 0.2, 0.36, 0);
        ear.rotation.z = -side * 0.16;
        headGroup.add(ear);

        // Trailing frost-blue mythic broken chains from shoulders
        const chainGrp = new THREE.Group();
        chainGrp.position.set(side * 0.52, torsoY + 0.25, -0.22);
        for (let k = 0; k < 5; k++) {
          const link = new THREE.Mesh(
            new THREE.TorusGeometry(0.085, 0.025, 6, 10),
            accMat,
          );
          link.position.set(side * k * 0.06, -k * 0.13, -k * 0.08);
          link.rotation.y = k % 2 === 0 ? 0 : Math.PI / 2;
          chainGrp.add(link);
        }
        root.add(chainGrp);
        tails.push(chainGrp);
      }
      break;
    }

    case 'drop_bear': {
      // Muscular slate-grey koala bruiser with unmistakable BIG ROUND FLUFFY KOALA EARS!
      for (const side of [-1, 1]) {
        const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), bodyMat);
        outerEar.scale.set(1, 1, 0.55);
        outerEar.position.set(side * 0.34, 0.16, 0);
        const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), secMat);
        fluff.scale.set(1, 1, 0.55);
        fluff.position.set(side * 0.35, 0.16, -0.05);
        headGroup.add(outerEar, fluff);
      }
      break;
    }

    case 'manananggal': {
      // Massive crimson-veined leathery bat wings + dark flowing hair + burgundy tattered cloak!
      for (const side of [-1, 1] as const) {
        const w = makeWingGroup(side, 1.65, 1.32, 0x3b1224, 0xfb7185, false);
        w.position.set(side * 0.26, torsoY + 0.22, -torsoD * 0.52);
        root.add(w);
        wings.push(w);
      }
      const hair = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), leatherMat);
      hair.position.set(0, -0.14, -0.2);
      hair.rotation.x = -0.35;
      headGroup.add(hair);
      break;
    }

    case 'namazu': {
      // Giant whiskered slate-blue catfish head + TWO LONG CURVED GLOWING YELLOW BARBELS + dorsal fin!
      for (const side of [-1, 1]) {
        const whisker = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.036, 6, 14, Math.PI * 0.9),
          eyeMat,
        );
        whisker.position.set(side * 0.44, -0.02, -0.06);
        whisker.rotation.z = side * 0.8;
        headGroup.add(whisker);
      }
      const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 4), accMat);
      dorsalFin.scale.set(0.35, 1, 1.4);
      dorsalFin.position.set(0, torsoY + 0.32, -torsoD * 0.6);
      dorsalFin.rotation.x = -0.65;
      root.add(dorsalFin);

      const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 4), accMat);
      fishTail.scale.set(0.3, 1, 1.3);
      fishTail.position.set(0, torsoY - 0.28, -torsoD * 0.68);
      fishTail.rotation.x = -1.1;
      root.add(fishTail);
      tails.push(fishTail);
      break;
    }

    case 'blemmyes': {
      // COMPLETELY HEADLESS broad torso with giant glowing golden eyes & fanged grin across upper back/shoulders!
      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), metalMat);
        pauldron.position.set(side * 0.54, torsoY + 0.38, 0);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), eyeMat);
        eye.position.set(side * 0.22, torsoY + 0.18, -torsoD * 0.52);
        root.add(pauldron, eye);
      }
      const grin = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 0.06),
        boneMat,
      );
      grin.position.set(0, torsoY - 0.08, -torsoD * 0.53);
      root.add(grin);
      break;
    }

    case 'pukwudgie': {
      // Huge dramatic sunburst fan of sharp ivory-tipped porcupine quills erupting from back & head!
      for (let i = 0; i < 15; i++) {
        const ang = ((i / 14) - 0.5) * Math.PI * 1.15;
        const quill = new THREE.Mesh(
          new THREE.ConeGeometry(0.04, 0.72 + (i % 2) * 0.18, 5),
          i % 2 === 0 ? boneMat : accMat,
        );
        quill.position.set(
          Math.sin(ang) * 0.36,
          torsoY + 0.38 + Math.cos(ang) * 0.24,
          -torsoD * 0.55,
        );
        quill.rotation.z = -ang;
        quill.rotation.x = -0.35;
        root.add(quill);
      }
      break;
    }

    case 'catrina': {
      // Iconic HUGE ornate wide-brimmed marigold-gold & crimson feathered Day-of-the-Dead hat!
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.88, 0.07, 20),
        leatherMat,
      );
      brim.position.set(0, 0.22, 0);
      const brimGold = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.04, 6, 22),
        accMat,
      );
      brimGold.rotation.x = Math.PI / 2;
      brimGold.position.set(0, 0.23, 0);
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.28, 16),
        leatherMat,
      );
      crown.position.set(0, 0.38, 0);
      headGroup.add(brim, brimGold, crown);
      // Marigold & crimson rose plumes around the hatband
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rose = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          i % 2 === 0 ? accMat : new THREE.MeshBasicMaterial({ color: 0xe11d48 }),
        );
        rose.position.set(Math.cos(a) * 0.38, 0.32, Math.sin(a) * 0.38);
        headGroup.add(rose);
      }
      break;
    }

    case 'harpy': {
      // Wild swept violet feather crest + wide layered purple-and-silver wings!
      for (const side of [-1, 1] as const) {
        const w = makeWingGroup(side, 1.5, 1.18, 0x6d28d9, 0xf472b6, true);
        w.position.set(side * 0.26, torsoY + 0.24, -torsoD * 0.52);
        root.add(w);
        wings.push(w);
      }
      for (let i = -2; i <= 2; i++) {
        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 5), accMat);
        plume.position.set(i * 0.09, 0.32, -0.08);
        plume.rotation.x = -0.5;
        plume.rotation.z = -i * 0.22;
        headGroup.add(plume);
      }
      break;
    }

    case 'tzitzimitl': {
      // Towering golden-and-crimson Aztec sun-ray feathered headdress!
      for (let i = 0; i < 11; i++) {
        const a = ((i / 10) - 0.5) * Math.PI * 1.15;
        const ray = new THREE.Mesh(
          new THREE.ConeGeometry(0.065, 0.72, 5),
          i % 2 === 0 ? secMat : accMat,
        );
        ray.position.set(Math.sin(a) * 0.42, 0.26 + Math.cos(a) * 0.38, -0.06);
        ray.rotation.z = -a;
        headGroup.add(ray);
      }
      break;
    }

    case 'aswang': {
      // Sleek forward-crouched vampire with pointed ears & billowing blood-crimson shadow cape!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 5), bodyMat);
        ear.position.set(side * 0.24, 0.16, 0);
        ear.rotation.z = -side * 0.75;
        headGroup.add(ear);
      }
      const bloodCape = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.08, 0.07),
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          emissive: 0x450a0a,
          roughness: 0.65,
        }),
      );
      bloodCape.position.set(0, torsoY - 0.14, -0.34);
      bloodCape.rotation.x = 0.35;
      root.add(bloodCape);
      cape = bloodCape;
      break;
    }

    case 'gevaudan': {
      // Tiger-striped black & ochre wolf-hyena beast with spiked mane ridge & striped tail!
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), bodyMat);
        ear.position.set(side * 0.2, 0.34, 0);
        ear.rotation.z = -side * 0.2;
        headGroup.add(ear);
      }
      for (let i = 0; i < 4; i++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), leatherMat);
        ridge.position.set(0, torsoY + 0.42 - i * 0.18, -torsoD * 0.56);
        ridge.rotation.x = -1.1;
        root.add(ridge);
      }
      const hyenaTail = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.78, 8),
        new THREE.MeshStandardMaterial({
          map: makeStripeFurTexture('#8c6239', '#141210'),
          roughness: 0.8,
        }),
      );
      hyenaTail.position.set(0, torsoY - 0.24, -torsoD * 0.66);
      hyenaTail.rotation.x = -1.0;
      root.add(hyenaTail);
      tails.push(hyenaTail);
      break;
    }

    case 'chullachaqui': {
      // Wild glowing emerald jungle leaf-and-vine crown + layered foliage cape!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 5), accMat);
        leaf.position.set(Math.cos(a) * 0.24, 0.32, Math.sin(a) * 0.24);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        headGroup.add(leaf);
      }
      const leafCape = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 0.88, 7, 1, true),
        bodyMat,
      );
      leafCape.position.set(0, torsoY, -0.1);
      root.add(leafCape);
      cape = leafCape;
      break;
    }

    case 'wendigo': {
      // MASSIVE towering ice-white multi-tine branching stag antlers + frost aura!
      for (const side of [-1, 1]) {
        const mainBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.055, 0.96, 7),
          boneMat,
        );
        mainBeam.position.set(side * 0.36, 0.56, 0);
        mainBeam.rotation.z = -side * 0.52;
        const tine1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.032, 0.44, 6),
          boneMat,
        );
        tine1.position.set(side * 0.56, 0.88, 0);
        tine1.rotation.z = -side * 0.14;
        const tine2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.028, 0.38, 6),
          boneMat,
        );
        tine2.position.set(side * 0.28, 0.72, 0);
        tine2.rotation.z = side * 0.12;
        const tine3 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.024, 0.32, 6),
          accMat,
        );
        tine3.position.set(side * 0.72, 0.74, 0);
        tine3.rotation.z = -side * 0.78;
        headGroup.add(mainBeam, tine1, tine2, tine3);
      }
      break;
    }

    default:
      break;
  }

  return {
    root,
    wings,
    cape,
    tails,
    spinRing: null,
  };
}
