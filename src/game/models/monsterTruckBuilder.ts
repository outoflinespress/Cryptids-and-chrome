import * as THREE from 'three';
import { EquippedLoadout } from '../types';
import type { BikeRig } from './bikeBuilder';

let cachedTailgateTexture: THREE.CanvasTexture | null = null;
let cachedSideDecalTexture: THREE.CanvasTexture | null = null;

function getTailgateTexture(): THREE.CanvasTexture {
  if (cachedTailgateTexture) return cachedTailgateTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Dark brushed midnight-cobalt steel tailgate base
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#1e3a5f');
  grad.addColorStop(0.5, '#13253e');
  grad.addColorStop(1, '#0b1526');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal metallic rib lines
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(14, 18, canvas.width - 28, 6);
  ctx.fillRect(14, canvas.height - 24, canvas.width - 28, 6);

  // Outer industrial hazard pinstripe frame
  ctx.strokeStyle = '#ff7a29';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  // Stenciled "BIGFOOT'S RIDE" kicker
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText("BIGFOOT'S MONSTER TRUCK", canvas.width / 2, 46);

  // Bold metallic-chrome & orange lettering: SNITCHES GET STITCHES
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#070a10';
  ctx.font = '900 44px "Big Shoulders Display", Impact, sans-serif';
  ctx.strokeText('SNITCHES GET STITCHES', canvas.width / 2, 108);

  const textGrad = ctx.createLinearGradient(0, 82, 0, 134);
  textGrad.addColorStop(0, '#fff7e8');
  textGrad.addColorStop(0.55, '#ff9f54');
  textGrad.addColorStop(1, '#ff4d12');
  ctx.fillStyle = textGrad;
  ctx.fillText('SNITCHES GET STITCHES', canvas.width / 2, 108);

  // Stitched-scar graphic detail below text
  ctx.strokeStyle = '#ff5412';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 152);
  ctx.lineTo(canvas.width - 96, 152);
  ctx.stroke();
  for (let x = 112; x <= canvas.width - 112; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x - 4, 144);
    ctx.lineTo(x + 4, 160);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedTailgateTexture = tex;
  return tex;
}

function getSideDecalTexture(): THREE.CanvasTexture {
  if (cachedSideDecalTexture) return cachedSideDecalTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Fiery orange & lime racing slash
  ctx.fillStyle = '#ff5412';
  ctx.beginPath();
  ctx.moveTo(20, 96);
  ctx.lineTo(492, 30);
  ctx.lineTo(492, 54);
  ctx.lineTo(20, 114);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(20, 78);
  ctx.lineTo(492, 16);
  ctx.lineTo(492, 26);
  ctx.lineTo(20, 88);
  ctx.closePath();
  ctx.fill();

  ctx.font = '900 34px "Big Shoulders Display", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#090d14';
  ctx.strokeText('SNITCHES GET STITCHES', 256, 66);
  ctx.fillStyle = '#f4efe6';
  ctx.fillText('SNITCHES GET STITCHES', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedSideDecalTexture = tex;
  return tex;
}

function buildMonsterTire(
  tireMat: THREE.Material,
  treadMat: THREE.Material,
  chromeMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const wheel = new THREE.Group();
  const radius = 0.84;
  const width = 0.66;

  // Main rubber carcass (cylinder aligned along X axis)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const carcass = new THREE.Mesh(tireGeo, tireMat);
  carcass.castShadow = true;
  wheel.add(carcass);

  // Sculpted chunky off-road tread lugs around the tire circumference
  const lugCount = 12;
  const lugGeo = new THREE.BoxGeometry(width * 0.96, 0.12, 0.18);
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, treadMat);
    lug.position.set(0, Math.sin(a) * (radius - 0.02), Math.cos(a) * (radius - 0.02));
    lug.rotation.x = -a;
    wheel.add(lug);
  }

  // Deep-dish chrome beadlock rim + hub cap
  const rimGeo = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.04, 14);
  rimGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(rimGeo, chromeMat));

  const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.1, 10);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, accentMat));

  return wheel;
}

/**
 * Builds Bigfoot's secret 100% completion monster truck ("SNITCHES GET STITCHES")
 * conforming cleanly to the BikeRig interface so steering, wheel spin, flames,
 * headlights, Nitro, Scares, and Cryptid Signature all integrate seamlessly.
 *
 * Coordinate convention:
 * - Local +Z = Front of truck (points down -Z highway because engine rotates root.y = PI)
 * - Local -Z = Rear tailgate facing the player's chase camera!
 */
export function buildMonsterTruckRig(loadout: EquippedLoadout): BikeRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const steerGroup = new THREE.Group();
  root.add(bodyGroup);
  bodyGroup.add(steerGroup);

  // Calibrated PBR materials with clear roughness/metalness separation
  const bodyPaintMat = new THREE.MeshStandardMaterial({
    color: 0x1b3a63, // Classic Bigfoot midnight cobalt steel
    metalness: 0.68,
    roughness: 0.26,
  });
  const bodyDarkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x11151f,
    metalness: 0.35,
    roughness: 0.65,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x181c26,
    metalness: 0.5,
    roughness: 0.55,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf7,
    metalness: 0.94,
    roughness: 0.14,
  });
  const orangeMetalMat = new THREE.MeshStandardMaterial({
    color: 0xff5412,
    metalness: 0.52,
    roughness: 0.32,
    emissive: 0x3b1000,
    emissiveIntensity: 0.45,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161c,
    metalness: 0.05,
    roughness: 0.92,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    color: 0x1d212b,
    metalness: 0.06,
    roughness: 0.88,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    metalness: 0.4,
    roughness: 0.1,
  });
  const furMat = new THREE.MeshStandardMaterial({
    color: 0x4b2e1e,
    metalness: 0.04,
    roughness: 0.92,
  });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  const floodLightMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });

  // 1. Colossal 66-inch Front & Rear Monster Axles (rest flush on y = 0!)
  const wheelY = 0.84;
  const frontZ = 1.46;
  const rearZ = -1.46;
  const trackHalfX = 1.38;

  const frontWheel = new THREE.Group();
  frontWheel.position.set(0, wheelY, frontZ);
  const fTireL = buildMonsterTire(tireMat, treadMat, chromeMat, orangeMetalMat);
  fTireL.position.x = -trackHalfX;
  const fTireR = buildMonsterTire(tireMat, treadMat, chromeMat, orangeMetalMat);
  fTireR.position.x = trackHalfX;
  const frontAxleTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, trackHalfX * 2, 10),
    chromeMat,
  );
  frontAxleTube.rotation.z = Math.PI / 2;
  const frontDiff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), orangeMetalMat);
  frontWheel.add(fTireL, fTireR, frontAxleTube, frontDiff);
  bodyGroup.add(frontWheel);

  const rearAxleGroup = new THREE.Group();
  rearAxleGroup.position.set(0, wheelY, rearZ);
  const rTireL = buildMonsterTire(tireMat, treadMat, chromeMat, orangeMetalMat);
  rTireL.position.x = -trackHalfX;
  const rTireR = buildMonsterTire(tireMat, treadMat, chromeMat, orangeMetalMat);
  rTireR.position.x = trackHalfX;
  const rearAxleTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, trackHalfX * 2, 10),
    chromeMat,
  );
  rearAxleTube.rotation.z = Math.PI / 2;
  const rearDiff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), orangeMetalMat);
  rearAxleGroup.add(rTireL, rTireR, rearAxleTube, rearDiff);
  bodyGroup.add(rearAxleGroup);

  const rearWheels: THREE.Group[] = [rearAxleGroup];

  // 2. Lifted 4-Link Suspension Frame, Coilover Shocks & Underbody Skid Plate
  const chassisRailGeo = new THREE.BoxGeometry(0.18, 0.22, 3.85);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(chassisRailGeo, chassisMat);
    rail.position.set(side * 0.62, 1.38, 0);
    bodyGroup.add(rail);

    // 4-Link suspension struts & bright orange coilover shocks
    for (const zEnd of [frontZ, rearZ]) {
      const shock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.92, 8),
        orangeMetalMat,
      );
      shock.position.set(side * 0.88, 1.24, zEnd * 0.92);
      shock.rotation.z = side * 0.22;
      bodyGroup.add(shock);

      const linkBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 1.38, 6),
        chromeMat,
      );
      linkBar.rotation.x = Math.PI / 2 - (zEnd > 0 ? 0.34 : -0.34);
      linkBar.position.set(side * 0.56, 1.06, zEnd * 0.52);
      bodyGroup.add(linkBar);
    }
  }

  // Front chrome bash skid plate
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 0.85), chromeMat);
  skidPlate.position.set(0, 1.28, 2.02);
  skidPlate.rotation.x = -0.52;
  bodyGroup.add(skidPlate);

  // 3. Lifted Classic Pickup Truck Body (Primary Silhouette)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.78, 4.46), bodyPaintMat);
  lowerBody.position.set(0, 1.92, 0.02);
  lowerBody.castShadow = true;
  bodyGroup.add(lowerBody);

  // Side racing decals ("SNITCHES GET STITCHES")
  const sideDecalMat = new THREE.MeshBasicMaterial({
    map: getSideDecalTexture(),
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.72), sideDecalMat);
    decal.position.set(side * 1.08, 1.94, 0);
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(decal);
  }

  // Aggressive matte-black flared fender arches over all 4 giant wheels
  const flareGeo = new THREE.BoxGeometry(0.24, 0.24, 1.5);
  for (const side of [-1, 1]) {
    for (const zPos of [frontZ, rearZ]) {
      const flare = new THREE.Mesh(flareGeo, bodyDarkTrimMat);
      flare.position.set(side * 1.12, 2.04, zPos);
      bodyGroup.add(flare);
    }
  }

  // Sculpted Cab & Roofline
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.9, 1.72), bodyPaintMat);
  cab.position.set(0, 2.74, 0.24);
  cab.castShadow = true;
  bodyGroup.add(cab);

  // Windshield, Rear Window & Side Windows
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.66), glassMat);
  frontGlass.position.set(0, 2.76, 1.11);
  frontGlass.rotation.x = -0.14;
  bodyGroup.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.62), glassMat);
  rearGlass.position.set(0, 2.76, -0.63);
  rearGlass.rotation.y = Math.PI;
  bodyGroup.add(rearGlass);

  // Subtle Bigfoot silhouette glimpsed in the driver's seat through the rear glass
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), furMat);
  driverHead.position.set(-0.28, 2.76, -0.18);
  const driverShoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.42), furMat);
  driverShoulders.position.set(-0.28, 2.46, -0.18);
  bodyGroup.add(driverHead, driverShoulders);

  // Recessed Truck Bed Floor + Side Rails
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 1.65), bodyDarkTrimMat);
  bedFloor.position.set(0, 2.26, -1.36);
  bodyGroup.add(bedFloor);

  // 4. Giant Chrome Supercharger Blower Poking Through the Hood!
  const blowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.84), chromeMat);
  blowerBase.position.set(0, 2.48, 1.56);
  const blowerScoop = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.72), chromeMat);
  blowerScoop.position.set(0, 2.8, 1.58);
  const scoopIntake = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.12), orangeMetalMat);
  scoopIntake.position.set(0, 2.8, 1.94);
  bodyGroup.add(blowerBase, blowerScoop, scoopIntake);

  // 5. Heavy Spiked Steel Front Bullbar & Chrome Grille
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 0.14), chromeMat);
  frontGrille.position.set(0, 1.92, 2.26);
  const bullbarMain = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.24, 0.26), bodyDarkTrimMat);
  bullbarMain.position.set(0, 1.68, 2.38);
  const bullbarTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 0.16), chromeMat);
  bullbarTop.position.set(0, 2.18, 2.42);
  bodyGroup.add(frontGrille, bullbarMain, bullbarTop);
  for (const side of [-1, 1]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.22), chromeMat);
    upright.position.set(side * 0.92, 1.92, 2.4);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), chromeMat);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(side * 1.12, 1.68, 2.66);
    bodyGroup.add(upright, spike);
  }

  // 6. Tailgate with "SNITCHES GET STITCHES" Lettering Facing the Chase Camera!
  const tailgatePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 0.74),
    new THREE.MeshBasicMaterial({
      map: getTailgateTexture(),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  // Facing local -Z (toward chase camera) and reading left-to-right!
  tailgatePlane.position.set(0, 1.92, -2.23);
  tailgatePlane.rotation.y = Math.PI;
  bodyGroup.add(tailgatePlane);

  // Rear chrome bumper + glowing crimson dual taillights
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 0.28), chromeMat);
  rearBumper.position.set(0, 1.48, -2.28);
  bodyGroup.add(rearBumper);
  for (const side of [-1, 1]) {
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.12), tailLightMat);
    tailLamp.position.set(side * 1.0, 1.94, -2.24);
    bodyGroup.add(tailLamp);
  }

  // 7. Heavy Steel Rollbar, Roof Off-Road Lightbar & Twin Vertical Chrome Exhaust Stacks
  const rollbarCross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.88, 8), bodyDarkTrimMat);
  rollbarCross.rotation.z = Math.PI / 2;
  rollbarCross.position.set(0, 3.26, -0.78);
  bodyGroup.add(rollbarCross);

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.04, 8), bodyDarkTrimMat);
    post.position.set(side * 0.88, 2.76, -0.78);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.38, 8), bodyDarkTrimMat);
    brace.position.set(side * 0.88, 2.74, -1.36);
    brace.rotation.x = -0.68;
    bodyGroup.add(post, brace);

    // Tall vertical chrome exhaust stack rising behind the cab
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.56, 10), chromeMat);
    stack.position.set(side * 0.98, 2.86, -0.58);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.24, 10), orangeMetalMat);
    tip.position.set(side * 0.98, 3.64, -0.62);
    tip.rotation.x = -0.35;
    bodyGroup.add(stack, tip);
  }

  // 4 Roof Off-Road Floodlights
  const lightPositions = [-0.66, -0.22, 0.22, 0.66];
  for (const lx of lightPositions) {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 0.18, 10),
      bodyDarkTrimMat,
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(lx, 3.38, -0.72);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), floodLightMat);
    bulb.position.set(lx, 3.38, -0.62);
    bodyGroup.add(housing, bulb);
  }

  // 8. Ground Contact Shadow & Fiery Orange Underglow Pool
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 24),
    new THREE.MeshBasicMaterial({
      color: 0x040508,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.scale.set(0.95, 1.35, 1);
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const neonGlowPool = new THREE.Mesh(
    new THREE.CircleGeometry(2.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff6a1a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  neonGlowPool.rotation.x = -Math.PI / 2;
  neonGlowPool.scale.set(1.0, 1.38, 1);
  neonGlowPool.position.y = 0.04;
  root.add(neonGlowPool);

  // 9. Twin Volumetric Headlight Beams Shooting Ahead Down the Highway
  const hlId = loadout.parts.headlight;
  const hlColor =
    hlId === 'headlight_demon_halo'
      ? 0xff2a54
      : hlId === 'headlight_skull_grille'
        ? 0x8cff2e
        : hlId === 'headlight_cursed_beacon'
          ? 0x67e8f9
          : 0xffe49e;

  const headlightGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 16),
    new THREE.MeshBasicMaterial({
      color: hlColor,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  headlightGlow.position.set(0, 1.94, 2.34);
  steerGroup.add(headlightGlow);

  const coneLen = 19.5;
  const coneRad = 4.6;
  const coneGeo = new THREE.ConeGeometry(coneRad, coneLen, 18, 1, true);
  coneGeo.translate(0, -coneLen * 0.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const headlightCone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: hlColor,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  headlightCone.position.set(0, 1.85, 2.35);
  headlightCone.rotation.x = 0.1;
  steerGroup.add(headlightCone);

  // 10. Roaring Twin Exhaust Stack Flames
  const exhaustFlames: THREE.Mesh[] = [];
  const exhaustId = loadout.parts.exhaust;
  const flameColor =
    exhaustId === 'exhaust_ectoplasm'
      ? 0x8cff2e
      : exhaustId === 'exhaust_hellfire'
        ? 0xff3b12
        : 0xff9f1c;
  const flameMat = new THREE.MeshBasicMaterial({
    color: flameColor,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8cc,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 8), flameMat);
    flame.rotation.x = -0.35;
    flame.position.set(side * 0.98, 4.18, -0.78);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.78, 6), flameCoreMat);
    core.position.y = -0.18;
    flame.add(core);
    flame.visible = false;
    bodyGroup.add(flame);
    exhaustFlames.push(flame);
  }

  // Locator Beacon (hidden while driving)
  const locatorBeacon = new THREE.Group();
  locatorBeacon.visible = false;
  root.add(locatorBeacon);

  return {
    root,
    bodyGroup,
    steerGroup,
    frontWheel,
    rearWheels,
    exhaustFlames,
    headlightCone,
    headlightGlow,
    locatorBeacon,
    seatAnchor: new THREE.Vector3(0, 2.3, 0),
    wings: [],
    cape: null,
    tails: [],
    spinRing: null,
  };
}
