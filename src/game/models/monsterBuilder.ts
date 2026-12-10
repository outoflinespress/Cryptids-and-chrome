import * as THREE from 'three';
import { getRider } from '../catalog';
import { getExactMonsterStandeeTexture, getRider3DRenderTexture } from '../cutoutTextures';
import { EquippedLoadout, RiderDef } from '../types';
import {
  BESPOKE_3D_RIDER_IDS,
  buildUniqueProceduralMonster,
} from './proceduralRider3d';

export interface MonsterRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  wings: THREE.Group[];
  cape: THREE.Object3D | null;
  tails: THREE.Object3D[];
  eyeballOrbit: THREE.Group | null;
  contactShadow: THREE.Mesh;
}

export function buildMonsterRig(loadout: EquippedLoadout): MonsterRig {
  const rider = getRider(loadout.rider);
  return buildMonsterFromRiderDef(rider, loadout.cosmetics);
}

/**
 * Builds the Monster Rig used when:
 * 1) Leaping On Foot onto the highway (dedicated 3D render for the 7 flagships; unique 3D sculpture for all 44 others!)
 * 2) Riding atop a Hijacked Human Car, Patrol Van, or Streetbike
 * 3) Trapped inside an Armored Captive Containment Truck (shows the exact coloring-book card behind bars!)
 */
export function buildMonsterFromRiderDef(
  rider: RiderDef,
  cosmetics: string[] = [],
  mode: 'on_foot' | 'captive' | 'hijack_bust' = 'on_foot',
): MonsterRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  root.add(torsoGroup);
  torsoGroup.add(headGroup, armL, armR, legL, legR);

  let cardH = 1.85;
  let cardW = 1.5;
  let wings: THREE.Group[] = [];
  let cape: THREE.Object3D | null = null;
  let tails: THREE.Object3D[] = [];

  const useProcedural3D = mode !== 'captive' && !BESPOKE_3D_RIDER_IDS.has(rider.id);

  if (useProcedural3D) {
    const proc = buildUniqueProceduralMonster(
      rider,
      mode === 'hijack_bust' ? 'bust' : 'on_foot',
    );
    // monsterRig / hijackBustRig roots stay at rotation.y = 0 in world space;
    // rotate procedural monster by PI so local +Z faces straight down world -Z highway!
    proc.root.rotation.y = Math.PI;
    if (mode === 'hijack_bust') {
      proc.root.scale.setScalar(1.12);
      cardH = 1.25;
      cardW = 1.15;
    } else {
      proc.root.scale.setScalar(0.98);
      cardH = 2.05;
      cardW = 1.45;
    }
    torsoGroup.add(proc.root);
    wings = proc.wings;
    cape = proc.cape;
    tails = proc.tails;
  } else {
    let texture: THREE.CanvasTexture;
    let aspect: number;

    if (mode === 'captive') {
      // Inside the Captive Truck cage: show the exact coloring-book monster artwork & name!
      const exact = getExactMonsterStandeeTexture(rider, 'captive');
      texture = exact.texture;
      aspect = exact.aspect;
      cardH = 2.58;
    } else if (mode === 'hijack_bust') {
      // Head & upper shoulders only (zero handlebars/motorcycle) peeking from a hijacked car roof!
      const render = getRider3DRenderTexture(rider, 'head');
      texture = render.texture;
      aspect = render.aspect;
      cardH = 1.15;
    } else {
      // On foot: clean alpha-cutout 3D rear-chase monster facing forward!
      const render = getRider3DRenderTexture(rider, 'upper');
      texture = render.texture;
      aspect = render.aspect;
      cardH = 1.85;
    }
    cardW = cardH * aspect;

    const cutoutMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardH),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide,
      }),
    );
    cutoutMesh.position.set(0, cardH * 0.5 + 0.08, 0);
    torsoGroup.add(cutoutMesh);
  }

  // Ground contact shadow + amber vulnerability ring when running on foot!
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(Math.min(1.15, cardW * 0.42), 20),
    new THREE.MeshBasicMaterial({
      color: 0x050609,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;

  if (mode === 'on_foot') {
    const dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(cardW * 0.52, cardW * 0.64, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    dangerRing.position.z = 0.01;
    contactShadow.add(dangerRing);
  }
  root.add(contactShadow);

  // Cosmetic: Orbiting Cursed Eyeballs
  let eyeballOrbit: THREE.Group | null = null;
  if (cosmetics.includes('cursed_eyeballs')) {
    eyeballOrbit = new THREE.Group();
    eyeballOrbit.position.y = cardH * 0.88;
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe6,
      emissive: 0x65a30d,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x8cff2e });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const eyeBall = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), scleraMat);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), pupilMat);
      pupil.position.z = 0.12;
      eyeBall.add(sphere, pupil);
      eyeBall.position.set(
        Math.cos(a) * (cardW * 0.65),
        Math.sin(a * 2) * 0.18,
        Math.sin(a) * 0.8,
      );
      eyeballOrbit.add(eyeBall);
    }
    torsoGroup.add(eyeballOrbit);
  }

  return {
    root,
    torsoGroup,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    wings,
    cape,
    tails,
    eyeballOrbit,
    contactShadow,
  };
}
