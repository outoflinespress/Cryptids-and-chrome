import * as THREE from 'three';

/**
 * Shared organic procedural 3D sculpting primitives for Cryptids & Chrome.
 * Produces stylized, graphic-novel dark-horror creature anatomy (tapered horns,
 * antlers, sculpted torsos, anatomical heads, articulated 2-segment limbs,
 * scalloped/feathered wings, draped cloaks) with mobile-friendly triangle budgets
 * and ZERO raw boxes, spheres, or bars as body parts.
 */

export interface SculptMaterials {
  body: THREE.MeshStandardMaterial;
  sec: THREE.MeshStandardMaterial;
  acc: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  eye: THREE.MeshBasicMaterial;
}

export interface TorsoSpec {
  height: number;
  hipW: number;
  waistW: number;
  chestW: number;
  shoulderW: number;
  depthRatio: number; // z/x aspect (e.g. 0.65..0.95)
  hunchZ?: number; // forward curve at top (+Z is forward)
  bellyBulge?: number; // extra front bulge (+Z) at mid-low torso
  ribPinch?: number; // gaunt concave ribcage sculpt (e.g. Wendigo, Lich, Nuckelavee)
  radialSegs?: number;
  heightSegs?: number;
}

export type HeadStyle =
  | 'deer_skull'
  | 'human_skull'
  | 'canine'
  | 'feline'
  | 'goat_demon'
  | 'avian'
  | 'frog'
  | 'catfish'
  | 'ape'
  | 'imp'
  | 'crone'
  | 'reptile'
  | 'koala'
  | 'squonk'
  | 'tanuki'
  | 'cyclops'
  | 'vampire'
  | 'humanoid'
  | 'alien';

/**
 * Generates a smooth, genuinely tapered organic tube along a 3D CatmullRomCurve3.
 * Used for curving stag antlers, ribbed horns, serpentine tails, muscular/gaunt
 * limbs, catfish barbels, exposed ribs, tusks, and wing spars.
 */
export function createTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 12,
  radialSegs = 8,
  options?: {
    midBulge?: number; // >0 swells at middle, <0 pinches
    ridgeAmp?: number; // keratin/horn rings amplitude
    ridgeFreq?: number; // number of rings along length
    flattenX?: number; // cross-section X scale
    flattenY?: number; // cross-section Y scale
    capEnd?: boolean;
  },
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const midBulge = options?.midBulge ?? 0;
  const ridgeAmp = options?.ridgeAmp ?? 0;
  const ridgeFreq = options?.ridgeFreq ?? 8;
  const fx = options?.flattenX ?? 1;
  const fy = options?.flattenY ?? 1;
  const capEnd = options?.capEnd ?? true;

  const ringCount = tubularSegs + 1;
  const vertsPerRing = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i < ringCount; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    let r = THREE.MathUtils.lerp(rStart, rEnd, t);
    if (midBulge !== 0) {
      r += Math.sin(t * Math.PI) * midBulge;
    }
    if (ridgeAmp > 0) {
      r *= 1 + Math.sin(t * Math.PI * 2 * ridgeFreq) * ridgeAmp * (1 - t * 0.45);
    }
    r = Math.max(0.002, r);

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a) * fx;
      const sa = Math.sin(a) * fy;
      v.copy(pt)
        .addScaledVector(N, ca * r)
        .addScaledVector(B, sa * r);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegs, t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * vertsPerRing + j;
      const b = (i + 1) * vertsPerRing + j;
      const c = (i + 1) * vertsPerRing + (j + 1);
      const d = i * vertsPerRing + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap start and tip cleanly so tubes are watertight silhouettes
  if (capEnd) {
    const startPt = curve.getPointAt(0);
    const startCenterIdx = positions.length / 3;
    positions.push(startPt.x, startPt.y, startPt.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    const endPt = curve.getPointAt(1);
    const endCenterIdx = positions.length / 3;
    positions.push(endPt.x, endPt.y, endPt.z);
    uvs.push(0.5, 1);
    const lastRingStart = tubularSegs * vertsPerRing;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(endCenterIdx, lastRingStart + j, lastRingStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical sculpted torso mesh (broad shoulders, tapered waist,
 * curved spine/back, pectorals/belly/ribcage contour). Local origin is bottom-center (y = 0..height),
 * facing +Z forward (back is -Z).
 */
export function createSculptedTorsoGeo(spec: TorsoSpec): THREE.BufferGeometry {
  const rSegs = spec.radialSegs ?? 14;
  const hSegs = spec.heightSegs ?? 10;
  const h = spec.height;
  const dRatio = spec.depthRatio;
  const hunch = spec.hunchZ ?? 0.06;
  const belly = spec.bellyBulge ?? 0;
  const ribPinch = spec.ribPinch ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertsPerRing = rSegs + 1;

  for (let iy = 0; iy <= hSegs; iy++) {
    const t = iy / hSegs; // 0 = pelvis, 1 = neck base
    const y = t * h;

    // Smooth anatomical width curve: pelvis -> waist -> chest -> deltoid/shoulder -> trapezius neck
    let rx: number;
    if (t < 0.08) {
      const k = t / 0.08;
      rx = THREE.MathUtils.lerp(spec.hipW * 0.35, spec.hipW * 0.5, Math.sin(k * Math.PI * 0.5));
    } else if (t < 0.34) {
      const k = (t - 0.08) / 0.26;
      rx = THREE.MathUtils.lerp(spec.hipW * 0.5, spec.waistW * 0.5, k);
    } else if (t < 0.72) {
      const k = (t - 0.34) / 0.38;
      rx = THREE.MathUtils.lerp(spec.waistW * 0.5, spec.chestW * 0.5, Math.sin(k * Math.PI * 0.5));
    } else if (t < 0.9) {
      const k = (t - 0.72) / 0.18;
      rx = THREE.MathUtils.lerp(spec.chestW * 0.5, spec.shoulderW * 0.5, Math.sin(k * Math.PI * 0.5));
    } else {
      const k = (t - 0.9) / 0.1;
      rx = THREE.MathUtils.lerp(spec.shoulderW * 0.5, spec.shoulderW * 0.2, k * k);
    }

    let rz = rx * dRatio;
    // Spinal S-curve lean forward as you rise toward the shoulders
    const spineZ = Math.sin(t * Math.PI * 0.85) * hunch + (t > 0.65 ? (t - 0.65) * hunch * 0.9 : 0);

    for (let ir = 0; ir <= rSegs; ir++) {
      const u = ir / rSegs;
      const a = u * Math.PI * 2;
      const sx = Math.sin(a); // -1..1 (X)
      const cz = Math.cos(a); // +1 front (+Z), -1 back (-Z)

      let localX = sx * rx;
      let localZ = cz * rz;

      // Anatomical back groove along spine (-Z) + shoulder blade fullness
      if (cz < -0.25 && t > 0.25 && t < 0.9) {
        const spineGroove = Math.pow(Math.max(0, -cz - 0.55) / 0.45, 2) * 0.032;
        const scapulae = Math.sin(Math.abs(sx) * Math.PI) * Math.sin(((t - 0.3) / 0.6) * Math.PI) * 0.045;
        localZ += spineGroove - scapulae;
      }

      // Chest pectoral / belly contour (+Z)
      if (cz > 0.15) {
        if (belly > 0 && t > 0.1 && t < 0.65) {
          localZ += Math.sin(((t - 0.1) / 0.55) * Math.PI) * belly * cz;
        }
        if (t > 0.5 && t < 0.88) {
          localZ += Math.sin(((t - 0.5) / 0.38) * Math.PI) * 0.045 * cz;
        }
      }

      // Gaunt ribcage sculpting (hollow lower ribs, ridged upper ribs)
      if (ribPinch > 0 && t > 0.22 && t < 0.78) {
        const ribWave = Math.sin(t * Math.PI * 10) * 0.016 * ribPinch;
        const waistHollow = Math.exp(-Math.pow((t - 0.34) / 0.16, 2)) * 0.14 * ribPinch;
        localX *= 1 - waistHollow + ribWave;
        localZ *= 1 - waistHollow * 0.7 + ribWave;
      }

      positions.push(localX, y, localZ + spineZ);
      uvs.push(u, t);
    }
  }

  for (let iy = 0; iy < hSegs; iy++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = iy * vertsPerRing + ir;
      const b = (iy + 1) * vertsPerRing + ir;
      const c = (iy + 1) * vertsPerRing + (ir + 1);
      const d = iy * vertsPerRing + (ir + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted anatomical head mesh built by organically deforming a clean sphere grid
 * into cranium, brow ridge, cheekbones, tapered snout/jaw, and occiput.
 * Faces +Z forward, back of skull is -Z.
 */
export function buildSculptedHead(
  style: HeadStyle,
  scale: number,
  mats: SculptMaterials,
  headMatOverride?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = headMatOverride ?? mats.body;

  // Subdivided base cranium we sculpt per vertex into the exact anatomical head silhouette
  const geo = new THREE.SphereGeometry(0.24 * scale, 16, 12);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / (0.24 * scale);
    const ny = v.y / (0.24 * scale);
    const nz = v.z / (0.24 * scale);

    let x = v.x;
    let y = v.y;
    let z = v.z;

    switch (style) {
      case 'deer_skull': {
        // Elongated stag skull: narrow cranium, pronounced orbital ridge, long tapered nasal snout
        x *= 0.82 - Math.max(0, nz) * 0.34;
        y *= 0.94 - Math.max(0, nz) * 0.22;
        if (nz > 0.15) {
          z += Math.pow(nz - 0.15, 1.15) * 0.26 * scale;
          y -= Math.max(0, nz - 0.2) * 0.08 * scale;
        }
        // Hollow cheekbone indents
        if (nz > 0.05 && ny < 0.15 && Math.abs(nx) > 0.45) {
          x *= 0.84;
        }
        // Tapered chin / mandible
        if (ny < -0.35) {
          x *= 0.72;
          z *= 0.9;
        }
        // Occipital skull ridge at back
        if (nz < -0.3) {
          y += 0.03 * scale;
          x *= 0.9;
        }
        break;
      }

      case 'human_skull': {
        // High domed cranium, narrow hollowed jaw, sharp zygomatic cheekbones
        y *= 1.14;
        x *= 0.9;
        if (ny < -0.15) {
          const k = Math.min(1, (-ny - 0.15) / 0.85);
          x *= 1 - k * 0.38;
          if (nz < 0) z *= 1 - k * 0.32;
          if (nz > 0.2) z += k * 0.06 * scale;
        }
        // Brow ridge
        if (ny > 0.12 && ny < 0.42 && nz > 0.35) {
          z += 0.035 * scale;
        }
        break;
      }

      case 'canine': {
        // Wolf / jackal / hyena: broad muscular cranium + strong protruding canine muzzle
        y *= 0.92;
        x *= 0.95;
        if (nz > 0.1) {
          const m = Math.max(0, nz - 0.1);
          z += m * 0.28 * scale;
          x *= 1 - m * 0.42;
          y *= 1 - m * 0.25;
          y -= m * 0.05 * scale;
        }
        // Prominent cheek fur flare on sides
        if (Math.abs(nx) > 0.65 && ny < 0.15 && ny > -0.4 && nz < 0.25) {
          x *= 1.18;
        }
        break;
      }

      case 'feline': {
        // Lion / Nian / Manticore: wide powerful jaw, shorter blunt feline muzzle, flared mane-cheeks
        x *= 1.08;
        y *= 0.96;
        if (nz > 0.2) {
          const m = nz - 0.2;
          z += m * 0.18 * scale;
          x *= 1 - m * 0.28;
        }
        if (ny < -0.25 && nz > 0) {
          x *= 0.85;
          y -= 0.03 * scale;
        }
        break;
      }

      case 'goat_demon': {
        // Angular horned fiend / Baphomet / Demon / Pope Lick: sharp cheekbones, tapered goat/demon chin
        y *= 1.12;
        x *= 0.88;
        if (nz > 0.12) {
          const m = nz - 0.12;
          z += m * 0.2 * scale;
          x *= 1 - m * 0.32;
        }
        if (ny < -0.2) {
          const k = (-ny - 0.2) / 0.8;
          x *= 1 - k * 0.45;
          y -= k * 0.07 * scale;
        }
        // Strong angular brow
        if (ny > 0.15 && ny < 0.45 && nz > 0.2) {
          z += 0.045 * scale;
          x *= 1.08;
        }
        break;
      }

      case 'avian': {
        // Tengu / Harpy / Snallygaster: sleek swept aerodynamic cranium tapering forward to beak base
        x *= 0.86;
        y *= 0.94;
        z *= 1.14;
        if (nz < -0.25) {
          z -= 0.05 * scale;
          y += 0.03 * scale;
        }
        if (nz > 0.25) {
          x *= 1 - (nz - 0.25) * 0.42;
          y *= 1 - (nz - 0.25) * 0.3;
        }
        break;
      }

      case 'frog': {
        // Loveland Frog / Kappa: wide flattened amphibian head with broad jaw
        x *= 1.24;
        y *= 0.72;
        z *= 1.12;
        if (ny < -0.1 && nz > 0) {
          x *= 1.08;
          z += 0.05 * scale;
        }
        break;
      }

      case 'catfish': {
        // Namazu: very wide, flat, broad-snouted giant catfish head!
        x *= 1.48;
        y *= 0.64;
        z *= 1.32;
        if (nz > 0.1) {
          x *= 1.06;
          y *= 0.86;
        }
        break;
      }

      case 'ape': {
        // Skunk Ape / Bunyip: heavy brow ridge, wide prognathous jaw, domed sagittal crest
        x *= 1.06;
        y *= 1.05;
        z *= 1.04;
        if (ny > 0.45) {
          x *= 0.84;
          y += 0.04 * scale;
        }
        if (ny > 0.05 && ny < 0.35 && nz > 0.3) {
          z += 0.055 * scale;
        }
        if (ny < -0.1 && nz > 0.15) {
          z += 0.11 * scale;
          x *= 1.05;
        }
        break;
      }

      case 'koala': {
        // Drop Bear: broad round cheeks, muscular jaw, thick neck
        x *= 1.18;
        y *= 0.94;
        z *= 0.98;
        if (ny < -0.1 && Math.abs(nx) > 0.45) {
          x *= 1.1;
        }
        break;
      }

      case 'squonk': {
        // Droopy wrinkly jowls, sagging forehead, downturned chin
        x *= 1.12;
        y *= 1.02;
        z *= 1.06;
        const wrinkle = Math.sin(ny * 16) * 0.014 * scale;
        x += Math.sign(nx) * wrinkle;
        z += Math.sign(nz) * wrinkle;
        if (ny < -0.1) {
          x *= 1.16;
          y -= 0.04 * scale;
        }
        break;
      }

      case 'tanuki': {
        // Plump chubby cheeks, gentle tapered snout
        x *= 1.2;
        y *= 0.92;
        z *= 1.04;
        if (nz > 0.25) {
          z += (nz - 0.25) * 0.12 * scale;
          x *= 1 - (nz - 0.25) * 0.28;
        }
        break;
      }

      case 'cyclops': {
        // Massive heavy-browed brute skull with flat broad jaw
        x *= 1.14;
        y *= 1.12;
        z *= 1.04;
        if (ny > 0.25 && nz > 0.2) z += 0.06 * scale;
        if (ny < -0.25) x *= 1.08;
        break;
      }

      case 'imp': {
        // Gremlin / Pukwudgie / Chullachaqui: wide mischievous cheekbones, pointed chin, sloped brow
        x *= 1.1;
        y *= 0.9;
        z *= 1.02;
        if (ny < -0.15) {
          const k = (-ny - 0.15) / 0.85;
          x *= 1 - k * 0.44;
          z += k * 0.08 * scale;
        }
        break;
      }

      case 'crone': {
        // Baba Yaga: gaunt angular cheekbones, sharp chin, leaning forward
        x *= 0.86;
        y *= 1.12;
        z *= 1.02;
        if (ny < -0.25) {
          x *= 0.72;
          z += 0.07 * scale;
        }
        break;
      }

      case 'reptile': {
        // Hodag / Nuckelavee: broad horned reptilian/flayed skull with extended snout
        x *= 1.06;
        y *= 0.88;
        if (nz > 0.1) {
          z += (nz - 0.1) * 0.24 * scale;
          x *= 1 - (nz - 0.1) * 0.22;
        }
        break;
      }

      case 'vampire': {
        // Manananggal / Aswang: sharp gaunt aristocratic skull with swept cheekbones
        x *= 0.88;
        y *= 1.14;
        if (ny < -0.2) {
          x *= 1 - ((-ny - 0.2) / 0.8) * 0.42;
        }
        break;
      }

      case 'alien': {
        // Flatwoods Monster: tall narrow glowing-eyed alien cranium inside the spade cowl
        x *= 0.78;
        y *= 1.24;
        z *= 0.92;
        if (ny < -0.15) x *= 0.72;
        break;
      }

      default: {
        // Jiangshi / humanoid: refined cranium + jaw taper
        x *= 0.92;
        y *= 1.08;
        if (ny < -0.2) {
          x *= 1 - ((-ny - 0.2) / 0.8) * 0.3;
        }
        break;
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  const cranium = new THREE.Mesh(geo, baseMat);
  g.add(cranium);

  // Add distinct anatomical facial features visible on 3/4 turns & showcase camera!
  if (style === 'deer_skull' || style === 'human_skull') {
    // Deep recessed dark eye sockets + glowing eerie pupils inside
    const socketMat = mats.dark;
    for (const side of [-1, 1]) {
      const sock = new THREE.Mesh(new THREE.SphereGeometry(0.056 * scale, 8, 8), socketMat);
      sock.scale.set(1.1, 0.9, 0.65);
      sock.position.set(
        side * 0.09 * scale,
        0.03 * scale,
        (style === 'deer_skull' ? 0.2 : 0.19) * scale,
      );
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.026 * scale, 7, 7), mats.eye);
      glow.position.set(
        side * 0.09 * scale,
        0.03 * scale,
        (style === 'deer_skull' ? 0.225 : 0.215) * scale,
      );
      g.add(sock, glow);
    }
    // Sculpted bony jaw / teeth ridge
    const jaw = new THREE.Mesh(
      createTaperedTube(
        [
          new THREE.Vector3(-0.1 * scale, -0.1 * scale, 0.08 * scale),
          new THREE.Vector3(-0.07 * scale, -0.17 * scale, (style === 'deer_skull' ? 0.3 : 0.21) * scale),
          new THREE.Vector3(0.07 * scale, -0.17 * scale, (style === 'deer_skull' ? 0.3 : 0.21) * scale),
          new THREE.Vector3(0.1 * scale, -0.1 * scale, 0.08 * scale),
        ],
        0.032 * scale,
        0.032 * scale,
        8,
        6,
      ),
      baseMat,
    );
    g.add(jaw);
  } else if (style === 'avian') {
    // Curved hooked avian beak!
    const beak = new THREE.Mesh(
      createTaperedTube(
        [
          new THREE.Vector3(0, 0.02 * scale, 0.16 * scale),
          new THREE.Vector3(0, 0.01 * scale, 0.34 * scale),
          new THREE.Vector3(0, -0.09 * scale, 0.44 * scale),
        ],
        0.085 * scale,
        0.012 * scale,
        8,
        6,
        { flattenX: 0.72 },
      ),
      mats.bone,
    );
    g.add(beak);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038 * scale, 7, 7), mats.eye);
      eye.position.set(side * 0.14 * scale, 0.06 * scale, 0.16 * scale);
      g.add(eye);
    }
  } else if (style === 'cyclops') {
    // ONE giant recessed molten eye dead center in forehead!
    const socket = new THREE.Mesh(
      new THREE.TorusGeometry(0.105 * scale, 0.026 * scale, 7, 14),
      mats.dark,
    );
    socket.position.set(0, 0.04 * scale, 0.23 * scale);
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.09 * scale, 10, 10), mats.eye);
    eyeBall.scale.set(1, 0.85, 0.55);
    eyeBall.position.set(0, 0.04 * scale, 0.22 * scale);
    g.add(socket, eyeBall);
  } else if (style === 'canine' || style === 'feline' || style === 'goat_demon' || style === 'reptile' || style === 'koala' || style === 'tanuki') {
    // Sculpted nose tip + glowing angled predator eyes
    const noseZ = style === 'canine' || style === 'reptile' ? 0.42 : style === 'goat_demon' ? 0.35 : 0.3;
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry((style === 'koala' ? 0.07 : 0.042) * scale, 8, 7),
      mats.dark,
    );
    nose.scale.set(1.1, style === 'koala' ? 1.45 : 0.75, 0.7);
    nose.position.set(0, -0.02 * scale, noseZ * scale);
    g.add(nose);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 7, 7), mats.eye);
      eye.scale.set(1.2, 0.75, 0.65);
      eye.position.set(side * 0.115 * scale, 0.06 * scale, 0.21 * scale);
      eye.rotation.z = -side * 0.22;
      g.add(eye);
    }
  } else if (style === 'crone') {
    // Hooked witch nose + glowing eyes
    const nose = new THREE.Mesh(
      createTaperedTube(
        [
          new THREE.Vector3(0, 0.03 * scale, 0.19 * scale),
          new THREE.Vector3(0, 0.0 * scale, 0.31 * scale),
          new THREE.Vector3(0, -0.06 * scale, 0.33 * scale),
        ],
        0.04 * scale,
        0.015 * scale,
        6,
        6,
      ),
      baseMat,
    );
    g.add(nose);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032 * scale, 7, 7), mats.eye);
      eye.position.set(side * 0.095 * scale, 0.06 * scale, 0.19 * scale);
      g.add(eye);
    }
  } else if (style !== 'frog') {
    // Standard glowing cryptid eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038 * scale, 7, 7), mats.eye);
      eye.scale.set(1.2, 0.8, 0.6);
      eye.position.set(side * 0.105 * scale, 0.05 * scale, 0.21 * scale);
      g.add(eye);
    }
  }

  return g;
}

/**
 * Builds a 2-segment organic sculpted arm with shoulder deltoid, elbow bend,
 * forearm taper, and hand/claw/talon gripping forward toward handlebars (mounted)
 * or swinging dynamically (on_foot).
 */
export function buildArticulatedArm(
  side: -1 | 1,
  shoulderPos: THREE.Vector3,
  handPos: THREE.Vector3,
  rShoulder: number,
  rWrist: number,
  mat: THREE.Material,
  handMat: THREE.Material,
  options?: {
    clawed?: boolean;
    pauldronMat?: THREE.Material;
    sleeveCuffMat?: THREE.Material;
  },
): THREE.Group {
  const g = new THREE.Group();

  // Natural anatomical elbow bow slightly outward and down
  const elbow = new THREE.Vector3().lerpVectors(shoulderPos, handPos, 0.48);
  elbow.x += side * 0.13;
  elbow.y -= 0.11;
  elbow.z -= 0.04;

  const armMesh = new THREE.Mesh(
    createTaperedTube([shoulderPos, elbow, handPos], rShoulder, rWrist, 10, 8, {
      midBulge: rShoulder * 0.12,
    }),
    mat,
  );
  g.add(armMesh);

  // Sculpted tapered shoulder deltoid cap (blends arm organically into torso — never a ball!)
  if (options?.pauldronMat) {
    const pauldronCurve = [
      new THREE.Vector3(shoulderPos.x - side * 0.08, shoulderPos.y + 0.1, shoulderPos.z - 0.04),
      new THREE.Vector3(shoulderPos.x + side * 0.07, shoulderPos.y + 0.04, shoulderPos.z),
      new THREE.Vector3(shoulderPos.x + side * 0.11, shoulderPos.y - 0.1, shoulderPos.z + 0.04),
    ];
    const pauldron = new THREE.Mesh(
      createTaperedTube(pauldronCurve, rShoulder * 1.18, rShoulder * 1.35, 6, 8, {
        flattenX: 0.72,
        flattenY: 1.2,
      }),
      options.pauldronMat,
    );
    g.add(pauldron);
  }

  if (options?.sleeveCuffMat) {
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(rWrist * 1.18, rWrist * 0.25, 6, 10),
      options.sleeveCuffMat,
    );
    cuff.position.copy(handPos).lerp(elbow, 0.16);
    cuff.lookAt(handPos);
    g.add(cuff);
  }

  // Hand / Fist / Clawed Paw
  const hand = new THREE.Mesh(
    createTaperedTube(
      [
        handPos.clone().lerp(elbow, 0.08),
        handPos.clone(),
        handPos.clone().add(new THREE.Vector3(-side * 0.02, -0.03, 0.09)),
      ],
      rWrist * 1.05,
      rWrist * 0.72,
      5,
      7,
    ),
    handMat,
  );
  g.add(hand);

  if (options?.clawed) {
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(
        createTaperedTube(
          [
            handPos.clone().add(new THREE.Vector3(c * 0.035, -0.02, 0.07)),
            handPos.clone().add(new THREE.Vector3(c * 0.04, -0.06, 0.16)),
          ],
          0.018,
          0.004,
          4,
          5,
        ),
        handMat,
      );
      g.add(claw);
    }
  }

  return g;
}

/**
 * Builds an articulated 2-segment leg (thigh + knee + calf + boot/hoof/paw)
 * straddling the motorcycle tank & pegs (mounted) or mid-sprint (on_foot).
 */
export function buildArticulatedLeg(
  side: -1 | 1,
  hipPos: THREE.Vector3,
  kneePos: THREE.Vector3,
  footPos: THREE.Vector3,
  rThigh: number,
  rAnkle: number,
  legMat: THREE.Material,
  bootMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const legMesh = new THREE.Mesh(
    createTaperedTube([hipPos, kneePos, footPos], rThigh, rAnkle, 10, 8, {
      midBulge: rThigh * 0.08,
    }),
    legMat,
  );
  g.add(legMesh);

  // Sculpted boot / hoof / paw pointing forward
  const toe = footPos.clone().add(new THREE.Vector3(side * 0.03, -0.04, 0.2));
  const boot = new THREE.Mesh(
    createTaperedTube([footPos, toe], rAnkle * 1.18, rAnkle * 0.85, 5, 7, {
      flattenY: 0.72,
    }),
    bootMat,
  );
  g.add(boot);

  return g;
}

/**
 * Builds an organic branching stag antler with curving main beam + tapered curved tines.
 * Zero straight white cylinder bars!
 */
export function buildSculptedAntler(
  side: -1 | 1,
  scale: number,
  boneMat: THREE.Material,
  tipMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Main curved stag beam sweeping outward, up, and gently forward
  const beamPts = [
    new THREE.Vector3(side * 0.1 * scale, 0.16 * scale, 0.02 * scale),
    new THREE.Vector3(side * 0.34 * scale, 0.36 * scale, -0.05 * scale),
    new THREE.Vector3(side * 0.54 * scale, 0.68 * scale, -0.02 * scale),
    new THREE.Vector3(side * 0.66 * scale, 0.98 * scale, 0.12 * scale),
    new THREE.Vector3(side * 0.58 * scale, 1.18 * scale, 0.24 * scale),
  ];
  const beam = new THREE.Mesh(
    createTaperedTube(beamPts, 0.05 * scale, 0.011 * scale, 12, 7, { ridgeAmp: 0.06, ridgeFreq: 6 }),
    boneMat,
  );
  g.add(beam);

  // Brow tine sweeping forward & up
  const browPts = [
    beamPts[1].clone(),
    new THREE.Vector3(side * 0.38 * scale, 0.52 * scale, 0.14 * scale),
    new THREE.Vector3(side * 0.3 * scale, 0.72 * scale, 0.26 * scale),
  ];
  g.add(new THREE.Mesh(createTaperedTube(browPts, 0.028 * scale, 0.007 * scale, 7, 6), boneMat));

  // Inner crown tine curving upward
  const innerPts = [
    beamPts[2].clone(),
    new THREE.Vector3(side * 0.42 * scale, 0.92 * scale, 0.04 * scale),
    new THREE.Vector3(side * 0.34 * scale, 1.16 * scale, 0.1 * scale),
  ];
  g.add(new THREE.Mesh(createTaperedTube(innerPts, 0.026 * scale, 0.006 * scale, 7, 6), boneMat));

  // Outer sweeping tine
  const outerPts = [
    beamPts[2].clone(),
    new THREE.Vector3(side * 0.74 * scale, 0.78 * scale, -0.06 * scale),
    new THREE.Vector3(side * 0.88 * scale, 0.96 * scale, 0.02 * scale),
  ];
  g.add(
    new THREE.Mesh(
      createTaperedTube(outerPts, 0.026 * scale, 0.006 * scale, 7, 6),
      tipMat ?? boneMat,
    ),
  );

  // Upper fork tine
  const topPts = [
    beamPts[3].clone(),
    new THREE.Vector3(side * 0.76 * scale, 1.14 * scale, 0.14 * scale),
    new THREE.Vector3(side * 0.78 * scale, 1.3 * scale, 0.18 * scale),
  ];
  g.add(
    new THREE.Mesh(
      createTaperedTube(topPts, 0.02 * scale, 0.005 * scale, 6, 5),
      tipMat ?? boneMat,
    ),
  );

  return g;
}

/**
 * Builds curved, organically tapered & ridged horns in multiple folklore styles.
 */
export function buildSculptedHorn(
  side: -1 | 1,
  style: 'ram_spiral' | 'demon_sweep' | 'goat_arch' | 'bull_wide' | 'ogre_spike' | 'hodag_curve',
  scale: number,
  mat: THREE.Material,
  tipMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  let pts: THREE.Vector3[];
  let r0 = 0.065 * scale;
  let r1 = 0.01 * scale;
  let ridge = 0.1;

  switch (style) {
    case 'ram_spiral':
      pts = [
        new THREE.Vector3(side * 0.12 * scale, 0.16 * scale, 0.02 * scale),
        new THREE.Vector3(side * 0.34 * scale, 0.24 * scale, -0.1 * scale),
        new THREE.Vector3(side * 0.44 * scale, 0.04 * scale, -0.18 * scale),
        new THREE.Vector3(side * 0.38 * scale, -0.16 * scale, -0.02 * scale),
        new THREE.Vector3(side * 0.32 * scale, -0.1 * scale, 0.18 * scale),
      ];
      r0 = 0.075 * scale;
      ridge = 0.14;
      break;

    case 'demon_sweep':
      pts = [
        new THREE.Vector3(side * 0.12 * scale, 0.16 * scale, 0.02 * scale),
        new THREE.Vector3(side * 0.36 * scale, 0.32 * scale, -0.08 * scale),
        new THREE.Vector3(side * 0.56 * scale, 0.56 * scale, -0.16 * scale),
        new THREE.Vector3(side * 0.48 * scale, 0.88 * scale, -0.02 * scale),
      ];
      r0 = 0.08 * scale;
      ridge = 0.12;
      break;

    case 'goat_arch':
      pts = [
        new THREE.Vector3(side * 0.09 * scale, 0.18 * scale, 0.02 * scale),
        new THREE.Vector3(side * 0.24 * scale, 0.44 * scale, -0.08 * scale),
        new THREE.Vector3(side * 0.36 * scale, 0.62 * scale, -0.26 * scale),
        new THREE.Vector3(side * 0.4 * scale, 0.54 * scale, -0.44 * scale),
      ];
      r0 = 0.064 * scale;
      ridge = 0.14;
      break;

    case 'bull_wide':
      pts = [
        new THREE.Vector3(side * 0.16 * scale, 0.14 * scale, 0.02 * scale),
        new THREE.Vector3(side * 0.42 * scale, 0.2 * scale, 0.02 * scale),
        new THREE.Vector3(side * 0.62 * scale, 0.4 * scale, 0.1 * scale),
        new THREE.Vector3(side * 0.58 * scale, 0.62 * scale, 0.16 * scale),
      ];
      r0 = 0.075 * scale;
      ridge = 0.08;
      break;

    case 'hodag_curve':
      pts = [
        new THREE.Vector3(side * 0.15 * scale, 0.15 * scale, 0.05 * scale),
        new THREE.Vector3(side * 0.36 * scale, 0.24 * scale, 0.08 * scale),
        new THREE.Vector3(side * 0.44 * scale, 0.48 * scale, 0.14 * scale),
      ];
      r0 = 0.068 * scale;
      ridge = 0.1;
      break;

    default: // ogre_spike
      pts = [
        new THREE.Vector3(side * 0.12 * scale, 0.18 * scale, 0.08 * scale),
        new THREE.Vector3(side * 0.22 * scale, 0.38 * scale, 0.12 * scale),
        new THREE.Vector3(side * 0.26 * scale, 0.56 * scale, 0.08 * scale),
      ];
      r0 = 0.062 * scale;
      ridge = 0.07;
      break;
  }

  g.add(
    new THREE.Mesh(
      createTaperedTube(pts, r0, r1, 11, 7, { ridgeAmp: ridge, ridgeFreq: 8 }),
      mat,
    ),
  );

  if (tipMat) {
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const tipPts = [prev.clone().lerp(last, 0.55), last.clone()];
    g.add(new THREE.Mesh(createTaperedTube(tipPts, r0 * 0.38, r1 * 0.9, 5, 6), tipMat));
  }

  return g;
}

/**
 * Builds sculpted curved ears (wolf/jackal/rabbit/gremlin/koala/fox).
 */
export function buildSculptedEar(
  side: -1 | 1,
  style: 'wolf' | 'jackal' | 'fox' | 'rabbit' | 'gremlin' | 'koala' | 'vampire',
  scale: number,
  outerMat: THREE.Material,
  innerMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (style === 'koala') {
    // Cupped tufted koala ear built from a sculpted extruded crescent + fur tufts (not a plain sphere)
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.14 * scale);
    shape.quadraticCurveTo(side * 0.26 * scale, -0.18 * scale, side * 0.28 * scale, 0.04 * scale);
    shape.quadraticCurveTo(side * 0.24 * scale, 0.24 * scale, 0, 0.16 * scale);
    shape.closePath();
    const outer = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.07 * scale,
        bevelEnabled: true,
        bevelSize: 0.025 * scale,
        bevelThickness: 0.025 * scale,
        bevelSegments: 2,
      }),
      outerMat,
    );
    outer.position.set(side * 0.18 * scale, 0.08 * scale, -0.04 * scale);
    const inner = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.04 * scale,
        bevelEnabled: true,
        bevelSize: 0.015 * scale,
        bevelThickness: 0.015 * scale,
        bevelSegments: 1,
      }),
      innerMat,
    );
    inner.scale.setScalar(0.65);
    inner.position.set(side * 0.22 * scale, 0.08 * scale, 0.01 * scale);
    g.add(outer, inner);
    return g;
  }

  let pts: THREE.Vector3[];
  let r0 = 0.075 * scale;
  let r1 = 0.01 * scale;
  let flatX = 1.1;
  let flatY = 0.55;

  if (style === 'jackal') {
    pts = [
      new THREE.Vector3(side * 0.12 * scale, 0.16 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.16 * scale, 0.44 * scale, -0.04 * scale),
      new THREE.Vector3(side * 0.17 * scale, 0.72 * scale, -0.02 * scale),
    ];
    r0 = 0.075 * scale;
  } else if (style === 'rabbit') {
    pts = [
      new THREE.Vector3(side * 0.1 * scale, 0.18 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.28 * scale, 0.44 * scale, -0.08 * scale),
      new THREE.Vector3(side * 0.48 * scale, 0.62 * scale, -0.14 * scale),
    ];
    r0 = 0.072 * scale;
    r1 = 0.026 * scale;
    flatY = 0.42;
  } else if (style === 'gremlin') {
    pts = [
      new THREE.Vector3(side * 0.18 * scale, 0.06 * scale, 0),
      new THREE.Vector3(side * 0.44 * scale, 0.16 * scale, -0.06 * scale),
      new THREE.Vector3(side * 0.72 * scale, 0.28 * scale, -0.12 * scale),
    ];
    r0 = 0.11 * scale;
    r1 = 0.012 * scale;
    flatY = 0.36;
  } else if (style === 'fox') {
    pts = [
      new THREE.Vector3(side * 0.13 * scale, 0.15 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.22 * scale, 0.34 * scale, -0.03 * scale),
      new THREE.Vector3(side * 0.26 * scale, 0.5 * scale, 0.0 * scale),
    ];
    r0 = 0.088 * scale;
  } else if (style === 'vampire') {
    pts = [
      new THREE.Vector3(side * 0.18 * scale, 0.04 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.34 * scale, 0.14 * scale, -0.08 * scale),
      new THREE.Vector3(side * 0.46 * scale, 0.22 * scale, -0.14 * scale),
    ];
    r0 = 0.052 * scale;
    flatY = 0.4;
  } else {
    // wolf
    pts = [
      new THREE.Vector3(side * 0.14 * scale, 0.16 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.22 * scale, 0.32 * scale, -0.02 * scale),
      new THREE.Vector3(side * 0.24 * scale, 0.44 * scale, 0.02 * scale),
    ];
    r0 = 0.082 * scale;
  }

  g.add(
    new THREE.Mesh(
      createTaperedTube(pts, r0, r1, 7, 6, { flattenX: flatX, flattenY: flatY }),
      outerMat,
    ),
  );
  // Inner ear pink/accent lining slightly offset forward
  const innerPts = pts.map((p, idx) =>
    p.clone().add(new THREE.Vector3(0, idx === 0 ? 0.02 * scale : 0, 0.025 * scale)),
  );
  g.add(
    new THREE.Mesh(
      createTaperedTube(innerPts, r0 * 0.56, r1 * 0.5, 6, 5, { flattenX: flatX * 0.8, flattenY: 0.3 }),
      innerMat,
    ),
  );

  return g;
}

/**
 * Builds sculpted curved multi-feathered avian wings or ribbed scalloped bat/demon wings
 * with tapered bone spars and wing claws.
 */
export function buildSculptedWing(
  side: -1 | 1,
  span: number,
  height: number,
  primaryColor: number,
  accentColor: number,
  style: 'feathered' | 'bat' | 'demon',
): THREE.Group {
  const wg = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08);

  if (style === 'feathered') {
    shape.quadraticCurveTo(side * span * 0.38, height * 0.72, side * span * 0.96, height * 0.45);
    // Scalloped primary feather tips!
    shape.lineTo(side * span * 0.86, height * 0.14);
    shape.lineTo(side * span * 0.92, height * 0.06);
    shape.lineTo(side * span * 0.74, -height * 0.16);
    shape.lineTo(side * span * 0.76, -height * 0.24);
    shape.lineTo(side * span * 0.52, -height * 0.42);
    shape.lineTo(side * span * 0.32, -height * 0.34);
    shape.lineTo(side * span * 0.16, -height * 0.4);
    shape.lineTo(0, -height * 0.24);
  } else {
    // Deep scalloped leathery bat / dragon / demon membrane
    shape.quadraticCurveTo(side * span * 0.42, height * 0.92, side * span, height * 0.42);
    shape.quadraticCurveTo(side * span * 0.78, height * 0.04, side * span * 0.76, -height * 0.42);
    shape.quadraticCurveTo(side * span * 0.52, -height * 0.12, side * span * 0.42, -height * 0.52);
    shape.quadraticCurveTo(side * span * 0.22, -height * 0.16, side * span * 0.12, -height * 0.42);
    shape.quadraticCurveTo(side * span * 0.05, -height * 0.22, 0, -height * 0.26);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    bevelSegments: 2,
  });
  const mat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    emissive: style === 'demon' ? accentColor : 0x000000,
    emissiveIntensity: style === 'demon' ? 0.28 : 0,
    roughness: style === 'feathered' ? 0.74 : 0.48,
    metalness: style === 'demon' ? 0.22 : 0.08,
    side: THREE.DoubleSide,
  });
  wg.add(new THREE.Mesh(geo, mat));

  const sparMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: style === 'demon' ? 0.52 : 0.22,
    roughness: 0.36,
    metalness: 0.25,
  });

  // Curved anatomical wing-arm leading spar
  const leadPts = [
    new THREE.Vector3(0, 0.04, 0.03),
    new THREE.Vector3(side * span * 0.42, height * 0.68, 0.05),
    new THREE.Vector3(side * span * 0.96, height * 0.44, 0.02),
  ];
  wg.add(new THREE.Mesh(createTaperedTube(leadPts, 0.05, 0.014, 9, 6), sparMat));

  // Secondary finger ribs radiating from wing wrist
  const wrist = leadPts[1];
  const ribTargets =
    style === 'feathered'
      ? [
          new THREE.Vector3(side * span * 0.74, -height * 0.16, 0.03),
          new THREE.Vector3(side * span * 0.5, -height * 0.38, 0.03),
        ]
      : [
          new THREE.Vector3(side * span * 0.74, -height * 0.4, 0.03),
          new THREE.Vector3(side * span * 0.42, -height * 0.5, 0.03),
          new THREE.Vector3(side * span * 0.14, -height * 0.38, 0.03),
        ];
  for (const tgt of ribTargets) {
    wg.add(
      new THREE.Mesh(
        createTaperedTube([wrist, wrist.clone().lerp(tgt, 0.5).setZ(0.05), tgt], 0.026, 0.008, 6, 5),
        sparMat,
      ),
    );
  }

  return wg;
}

/**
 * Builds a curved draped cloak / cape / shawl (NEVER a flat box slab!).
 * Pivots cleanly at top-center (y = 0) so engine3d.ts's cape.rotation.x flutter animates from the shoulders!
 */
export function buildDrapedCape(
  topW: number,
  bottomW: number,
  length: number,
  mat: THREE.Material,
  tattered = false,
): THREE.Group {
  const g = new THREE.Group();
  const cols = 10;
  const rows = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = shoulders, 1 = hem
    const w = THREE.MathUtils.lerp(topW, bottomW, Math.pow(v, 0.8));
    for (let c = 0; c <= cols; c++) {
      const u = c / cols; // 0..1 across width
      const s = (u - 0.5) * 2; // -1..1
      const x = s * w * 0.5;
      // Gentle U-curve wrapping around shoulders + cloth folds rippling down length
      const wrapZ = (1 - s * s) * (-0.12 - v * 0.14);
      const foldZ = Math.sin(u * Math.PI * 5) * 0.045 * v;
      const tatterDrop = tattered && r === rows ? ((c % 2 === 0 ? 0.14 : -0.08) * length) : 0;
      const y = -v * length - tatterDrop;
      const z = wrapZ + foldZ - v * 0.16;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = (r + 1) * stride + c;
      const d = (r + 1) * stride + (c + 1);
      const e = r * stride + (c + 1);
      indices.push(a, b, e);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Ensure cape renders crisply from both sides
  const capeMat = mat.clone();
  capeMat.side = THREE.DoubleSide;
  g.add(new THREE.Mesh(geo, capeMat));
  return g;
}

/**
 * Adds a sculpted fur mane / ruff collar around neck & shoulders using layered tapered tufts.
 */
export function addSculptedMane(
  parent: THREE.Object3D,
  centerY: number,
  radius: number,
  count: number,
  tuftLen: number,
  mat: THREE.Material,
  tiltBack = 0.32,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    const base = new THREE.Vector3(sx * radius * 0.72, centerY, cz * radius * 0.65);
    const mid = new THREE.Vector3(
      sx * (radius + tuftLen * 0.45),
      centerY + (cz < 0 ? 0.04 : -0.02),
      cz * (radius + tuftLen * 0.35) - tiltBack * 0.08,
    );
    const tip = new THREE.Vector3(
      sx * (radius + tuftLen),
      centerY - 0.08 + Math.sin(i * 1.9) * 0.05,
      cz * (radius + tuftLen * 0.65) - tiltBack * 0.18,
    );
    parent.add(
      new THREE.Mesh(createTaperedTube([base, mid, tip], 0.085, 0.014, 5, 5), mat),
    );
  }
}

/**
 * Adds sculpted exposed curved ribs & spine vertebrae (Wendigo, Nuckelavee, Lich, Tzitzimitl).
 */
export function addExposedRibcage(
  parent: THREE.Object3D,
  startY: number,
  ribCount: number,
  width: number,
  depth: number,
  boneMat: THREE.Material,
  spineSpikes = true,
): void {
  // Curved spine column down the back (-Z)
  const spinePts: THREE.Vector3[] = [];
  for (let i = 0; i <= ribCount; i++) {
    const t = i / ribCount;
    spinePts.push(new THREE.Vector3(0, startY + t * 0.66, -depth * 0.56 + Math.sin(t * Math.PI) * 0.05));
  }
  parent.add(new THREE.Mesh(createTaperedTube(spinePts, 0.042, 0.036, 10, 6, { ridgeAmp: 0.24, ridgeFreq: ribCount * 2 }), boneMat));

  for (let i = 0; i < ribCount; i++) {
    const t = i / Math.max(1, ribCount - 1);
    const y = startY + 0.08 + t * 0.5;
    const w = width * (0.76 + Math.sin(t * Math.PI * 0.85) * 0.28);
    const d = depth * (0.78 + Math.sin(t * Math.PI * 0.85) * 0.24);
    for (const side of [-1, 1]) {
      const ribPts = [
        new THREE.Vector3(side * 0.03, y + 0.02, -d * 0.54),
        new THREE.Vector3(side * w * 0.54, y - 0.01, -d * 0.08),
        new THREE.Vector3(side * w * 0.42, y - 0.05, d * 0.44),
        new THREE.Vector3(side * 0.06, y - 0.04, d * 0.54),
      ];
      parent.add(new THREE.Mesh(createTaperedTube(ribPts, 0.024, 0.014, 7, 5), boneMat));
    }

    if (spineSpikes) {
      const sp = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(0, y + 0.02, -d * 0.54),
            new THREE.Vector3(0, y + 0.05, -d * 0.72),
          ],
          0.024,
          0.006,
          4,
          5,
        ),
        boneMat,
      );
      parent.add(sp);
    }
  }
}

/**
 * Adds a sculpted biker leather vest cut over a torso with lapels & back stitching (no ugly plain circles!).
 */
export function addBikerVestTrim(
  parent: THREE.Object3D,
  torsoY: number,
  torsoH: number,
  torsoW: number,
  torsoD: number,
  vestMat: THREE.Material,
  accentMat: THREE.Material,
): void {
  // Sculpted collar + shoulder harness straps + stitched chevron patch on back
  const collar = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(-torsoW * 0.24, torsoY + torsoH * 0.44, torsoD * 0.28),
        new THREE.Vector3(-torsoW * 0.28, torsoY + torsoH * 0.48, -torsoD * 0.14),
        new THREE.Vector3(0, torsoY + torsoH * 0.47, -torsoD * 0.34),
        new THREE.Vector3(torsoW * 0.28, torsoY + torsoH * 0.48, -torsoD * 0.14),
        new THREE.Vector3(torsoW * 0.24, torsoY + torsoH * 0.44, torsoD * 0.28),
      ],
      0.045,
      0.045,
      10,
      6,
    ),
    vestMat,
  );
  parent.add(collar);

  // Back V-chevron seam / outlaw club rocker bar on upper back
  const rockerPts = [
    new THREE.Vector3(-torsoW * 0.32, torsoY + torsoH * 0.18, -torsoD * 0.48),
    new THREE.Vector3(0, torsoY + torsoH * 0.26, -torsoD * 0.54),
    new THREE.Vector3(torsoW * 0.32, torsoY + torsoH * 0.18, -torsoD * 0.48),
  ];
  parent.add(new THREE.Mesh(createTaperedTube(rockerPts, 0.028, 0.028, 6, 5), accentMat));

  // Belt & metallic buckle around waist
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(torsoW * 0.42, 0.034, 6, 16),
    vestMat,
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, torsoD / Math.max(0.1, torsoW) * 1.12, 1);
  belt.position.set(0, torsoY - torsoH * 0.34, 0.01);
  parent.add(belt);
}

// --- PROCEDURAL TEXTURES ---

export function makeFlannelTexture(): THREE.CanvasTexture {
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
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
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

export function makeStripeFurTexture(baseColor: string, stripeColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = stripeColor;
  for (let y = 4; y < 128; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 6);
    ctx.lineTo(128, y + 14);
    ctx.lineTo(0, y + 8);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeCatrinaDressTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1a1120';
  ctx.fillRect(0, 0, 128, 128);
  // Marigold & crimson Day-of-the-Dead embroidery bands
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  for (let y = 18; y < 128; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#e11d48';
  for (let y = 32; y < 128; y += 30) {
    for (let x = 12; x < 128; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeTurtleShellTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#84cc16';
  ctx.lineWidth = 4;
  const hexR = 24;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 36 + (row % 2 ? 18 : 0);
      const cy = row * 30;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * hexR * 0.72;
        const py = cy + Math.sin(a) * hexR * 0.72;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = (row + col) % 2 === 0 ? '#166534' : '#15803d';
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWovenStrawTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e2c99b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#a3824d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 128; i += 8) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(92, 66, 30, 0.35)';
  for (let i = 0; i < 128; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
