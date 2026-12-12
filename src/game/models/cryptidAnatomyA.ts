import * as THREE from 'three';
import {
  addBikerVestTrim,
  addExposedRibcage,
  addSculptedMane,
  buildArticulatedArm,
  buildArticulatedLeg,
  buildDrapedCape,
  buildSculptedEar,
  buildSculptedHead,
  buildSculptedHorn,
  buildSculptedWing,
  createSculptedTorsoGeo,
  createTaperedTube,
  HeadStyle,
  makeTurtleShellTexture,
  SculptMaterials,
  TorsoSpec,
} from './creatureSculpt';

export interface CryptidBuildResult {
  root: THREE.Group;
  wings: THREE.Group[];
  cape: THREE.Object3D | null;
  tails: THREE.Object3D[];
}

export type CryptidVariant = 'mounted' | 'on_foot' | 'bust';

export interface AnatomyConfig {
  headStyle: HeadStyle;
  headScale: number;
  headMat?: THREE.Material;
  torso: TorsoSpec;
  torsoMat?: THREE.Material;
  armR: [number, number];
  legR: [number, number];
  armMat?: THREE.Material;
  legMat?: THREE.Material;
  handMat?: THREE.Material;
  bootMat?: THREE.Material;
  pauldronMat?: THREE.Material;
  clawed?: boolean;
  headless?: boolean;
  armless?: boolean;
  vestTrim?: boolean;
  forwardLean?: number;
}

/**
 * Shared base anatomical rig builder used by both Pool 1 and Pool 2 cryptids.
 * Places pelvis at y = baseY, torso rising to neck, articulated arms reaching forward
 * onto motorcycle grips (when mounted) or swinging cleanly (when on_foot),
 * and legs straddling the bike saddle (mounted) or mid-sprint (on_foot).
 */
export function buildAnatomicalBase(
  cfg: AnatomyConfig,
  variant: CryptidVariant,
  mats: SculptMaterials,
): {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  headGroup: THREE.Group;
  torsoH: number;
  torsoW: number;
  torsoD: number;
  baseY: number;
  torsoCenterY: number;
  shoulderY: number;
} {
  const root = new THREE.Group();
  const isBust = variant === 'bust';
  const isOnFoot = variant === 'on_foot';
  const baseY = isBust ? 0.0 : isOnFoot ? 0.8 : 0.02;

  const torsoH = cfg.torso.height;
  const torsoW = cfg.torso.shoulderW;
  const torsoD = cfg.torso.chestW * cfg.torso.depthRatio;

  const bodyTilt = new THREE.Group();
  bodyTilt.position.set(0, baseY, 0);
  if (!isBust && !isOnFoot) {
    bodyTilt.rotation.x = cfg.forwardLean ?? 0.14;
  } else if (isOnFoot) {
    bodyTilt.rotation.x = 0.08;
  }
  root.add(bodyTilt);

  // 1. Sculpted anatomical torso (NO boxes!)
  const torsoGeo = createSculptedTorsoGeo(cfg.torso);
  const torsoMesh = new THREE.Mesh(torsoGeo, cfg.torsoMat ?? mats.body);
  bodyTilt.add(torsoMesh);

  const torsoCenterY = torsoH * 0.5;
  const shoulderY = torsoH * 0.84;

  if (cfg.vestTrim) {
    addBikerVestTrim(bodyTilt, torsoCenterY, torsoH, torsoW, torsoD, mats.leather, mats.acc);
  }

  // 2. Articulated 2-segment arms gripping handlebars (mounted) or dynamic pose (on_foot)
  if (!cfg.armless && !isBust) {
    for (const side of [-1, 1] as const) {
      const sh = new THREE.Vector3(side * (torsoW * 0.44), shoulderY, 0.02);
      const hand = isOnFoot
        ? new THREE.Vector3(
            side * (torsoW * 0.62),
            torsoH * 0.28 + side * 0.06,
            0.22 + side * 0.12,
          )
        : new THREE.Vector3(side * 0.5, torsoH * 0.46, 0.72);
      bodyTilt.add(
        buildArticulatedArm(
          side,
          sh,
          hand,
          cfg.armR[0],
          cfg.armR[1],
          cfg.armMat ?? mats.body,
          cfg.handMat ?? mats.body,
          {
            clawed: cfg.clawed,
            pauldronMat: cfg.pauldronMat,
          },
        ),
      );
    }
  } else if (!cfg.armless && isBust) {
    // Upper shoulders/biceps visible in hijack bust
    for (const side of [-1, 1] as const) {
      const sh = new THREE.Vector3(side * (torsoW * 0.44), shoulderY, 0.02);
      const elbow = new THREE.Vector3(side * (torsoW * 0.56), torsoH * 0.44, 0.24);
      bodyTilt.add(
        buildArticulatedArm(
          side,
          sh,
          elbow,
          cfg.armR[0],
          cfg.armR[1] * 1.1,
          cfg.armMat ?? mats.body,
          cfg.handMat ?? mats.body,
          { pauldronMat: cfg.pauldronMat },
        ),
      );
    }
  }

  // 3. Articulated 2-segment legs straddling saddle (mounted) or sprinting (on_foot)
  if (!isBust) {
    for (const side of [-1, 1] as const) {
      const hip = new THREE.Vector3(side * (cfg.torso.hipW * 0.34), baseY + 0.06, 0.02);
      const knee = isOnFoot
        ? new THREE.Vector3(side * 0.22, baseY * 0.54, side * 0.16)
        : new THREE.Vector3(side * 0.42, baseY - 0.12, 0.36);
      const foot = isOnFoot
        ? new THREE.Vector3(side * 0.22, 0.07, -side * 0.14)
        : new THREE.Vector3(side * 0.36, baseY - 0.52, 0.12);
      root.add(
        buildArticulatedLeg(
          side,
          hip,
          knee,
          foot,
          cfg.legR[0],
          cfg.legR[1],
          cfg.legMat ?? mats.leather,
          cfg.bootMat ?? mats.dark,
        ),
      );
    }
  }

  // 4. Sculpted neck & anatomical head (unless headless!)
  const headGroup = new THREE.Group();
  const neckTopZ = (cfg.torso.hunchZ ?? 0.06) + 0.05;
  headGroup.position.set(0, torsoH + 0.2 * cfg.headScale, neckTopZ);
  bodyTilt.add(headGroup);

  if (!cfg.headless) {
    const neckPts = [
      new THREE.Vector3(0, torsoH * 0.88, (cfg.torso.hunchZ ?? 0.06) * 0.65),
      new THREE.Vector3(0, torsoH + 0.1 * cfg.headScale, neckTopZ),
    ];
    bodyTilt.add(
      new THREE.Mesh(
        createTaperedTube(neckPts, cfg.torso.shoulderW * 0.16, cfg.headScale * 0.12, 5, 8),
        cfg.headMat ?? mats.body,
      ),
    );
    headGroup.add(buildSculptedHead(cfg.headStyle, cfg.headScale, mats, cfg.headMat));
  }

  return {
    root,
    bodyTilt,
    headGroup,
    torsoH,
    torsoW,
    torsoD,
    baseY,
    torsoCenterY,
    shoulderY,
  };
}

/**
 * Builds sculpted, folklore-accurate 3D models for all 22 non-flagship Pool 1 cryptids.
 * Returns null if id is not handled in Pool 1.
 */
export function buildPool1Cryptid(
  id: string,
  variant: CryptidVariant,
  mats: SculptMaterials,
): CryptidBuildResult | null {
  const wings: THREE.Group[] = [];
  const tails: THREE.Object3D[] = [];
  let cape: THREE.Object3D | null = null;
  const isBust = variant === 'bust';
  const isOnFoot = variant === 'on_foot';

  switch (id) {
    case 'flatwoods_monster': {
      // Tall alien figure in pleated metallic emerald robe + iconic huge spade-shaped cowl hood!
      const robeMat = new THREE.MeshStandardMaterial({
        color: 0x365314,
        roughness: 0.42,
        metalness: 0.36,
      });
      const cowlMat = new THREE.MeshStandardMaterial({
        color: 0x3f6212,
        roughness: 0.36,
        metalness: 0.44,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'alien',
          headScale: 1.0,
          headMat: mats.dark,
          torso: {
            height: 0.94,
            hipW: 0.68,
            waistW: 0.42,
            chestW: 0.64,
            shoulderW: 0.76,
            depthRatio: 0.72,
            hunchZ: 0.04,
          },
          torsoMat: robeMat,
          armR: [0.078, 0.048],
          legR: [0.1, 0.07],
          armMat: mats.sec,
          handMat: mats.acc,
          legMat: robeMat,
          clawed: true,
        },
        variant,
        mats,
      );

      // Pleated mechanical lower alien skirt flares over saddle
      if (!isBust) {
        const skirtGeo = new THREE.ConeGeometry(0.58, 0.78, 12, 1, true);
        const skirt = new THREE.Mesh(skirtGeo, robeMat);
        skirt.position.set(0, 0.05, -0.02);
        base.bodyTilt.add(skirt);
      }

      // Segmented alien brass/lime chest ribs
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.24 + i * 0.04, 0.022, 6, 16),
          mats.sec,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.42 + i * 0.14, 0.02);
        base.bodyTilt.add(ring);
      }

      // Iconic towering spade-shaped alien cowl framing head
      const spade = new THREE.Shape();
      spade.moveTo(0, 0.92);
      spade.quadraticCurveTo(0.88, 0.24, 0.56, -0.32);
      spade.lineTo(0.24, -0.44);
      spade.lineTo(-0.24, -0.44);
      spade.lineTo(-0.56, -0.32);
      spade.quadraticCurveTo(-0.88, 0.24, 0, 0.92);
      const cowl = new THREE.Mesh(
        new THREE.ExtrudeGeometry(spade, {
          depth: 0.24,
          bevelEnabled: true,
          bevelSize: 0.035,
          bevelThickness: 0.035,
          bevelSegments: 2,
        }),
        cowlMat,
      );
      cowl.position.set(0, 0.12, -0.18);
      base.headGroup.add(cowl);

      // Glowing spade-ridge accent spine on back of hood (unmistakable from chase cam!)
      const spineRib = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(0, -0.36, -0.2),
            new THREE.Vector3(0, 0.3, -0.24),
            new THREE.Vector3(0, 0.96, -0.14),
          ],
          0.045,
          0.015,
          8,
          6,
        ),
        mats.acc,
      );
      base.headGroup.add(spineRib);

      // Glowing saucer rim trim around face opening
      const faceHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.028, 7, 18),
        mats.acc,
      );
      faceHalo.position.set(0, 0.04, 0.06);
      base.headGroup.add(faceHalo);

      return { root: base.root, wings, cape, tails };
    }

    case 'baba_yaga': {
      // Hunched Slavic crone with draped quilted shawl, headscarf, streaming wild silver hair!
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.72,
        metalness: 0.04,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xb8a898,
        roughness: 0.82,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'crone',
          headScale: 0.96,
          headMat: skinMat,
          torso: {
            height: 0.84,
            hipW: 0.62,
            waistW: 0.52,
            chestW: 0.66,
            shoulderW: 0.72,
            depthRatio: 0.76,
            hunchZ: 0.16,
          },
          torsoMat: mats.body,
          armR: [0.075, 0.048],
          legR: [0.1, 0.07],
          armMat: mats.body,
          handMat: skinMat,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Traditional Slavic babushka headscarf knotted under chin
      const scarf = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(-0.22, -0.14, 0.06),
            new THREE.Vector3(-0.24, 0.18, -0.02),
            new THREE.Vector3(0, 0.28, -0.08),
            new THREE.Vector3(0.24, 0.18, -0.02),
            new THREE.Vector3(0.22, -0.14, 0.06),
          ],
          0.075,
          0.075,
          10,
          7,
        ),
        mats.sec,
      );
      base.headGroup.add(scarf);

      // Wild wind-whipped silver hair locks streaming backward
      for (let i = -3; i <= 3; i++) {
        const lockPts = [
          new THREE.Vector3(i * 0.065, 0.14 - Math.abs(i) * 0.02, -0.12),
          new THREE.Vector3(i * 0.13, 0.04 - Math.abs(i) * 0.03, -0.44),
          new THREE.Vector3(i * 0.19, -0.18 - Math.abs(i) * 0.04, -0.76),
        ];
        const lock = new THREE.Mesh(createTaperedTube(lockPts, 0.062, 0.01, 7, 5), hairMat);
        base.headGroup.add(lock);
        if (i === -2 || i === 0 || i === 2) tails.push(lock);
      }

      // Draped witch shawl flowing behind her back
      const shawl = buildDrapedCape(0.76, 1.18, 0.92, mats.sec, true);
      shawl.position.set(0, base.shoulderY + 0.04, -0.14);
      base.bodyTilt.add(shawl);
      cape = shawl;

      return { root: base.root, wings, cape, tails };
    }

    case 'dullahan': {
      // Truly headless dark-armored knight with blazing orange neck-flame, tucked grinning skull & billowing cape!
      const armorMat = new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        roughness: 0.32,
        metalness: 0.78,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'human_skull',
          headScale: 1.0,
          headless: true,
          torso: {
            height: 0.9,
            hipW: 0.6,
            waistW: 0.54,
            chestW: 0.8,
            shoulderW: 0.94,
            depthRatio: 0.72,
            hunchZ: 0.08,
          },
          torsoMat: armorMat,
          armR: [0.105, 0.075],
          legR: [0.12, 0.085],
          armMat: armorMat,
          handMat: mats.metal,
          pauldronMat: mats.metal,
          forwardLean: 0.18,
        },
        variant,
        mats,
      );

      // High armored steel gorget collar around empty headless neck
      const gorget = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.055, 7, 14),
        mats.metal,
      );
      gorget.rotation.x = Math.PI / 2;
      gorget.position.set(0, base.torsoH + 0.02, 0.05);
      base.bodyTilt.add(gorget);

      // Flickering spectral orange flame rising from headless collar
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const flamePts = [
        new THREE.Vector3(0, base.torsoH, 0.04),
        new THREE.Vector3(-0.04, base.torsoH + 0.22, -0.02),
        new THREE.Vector3(0.02, base.torsoH + 0.44, -0.14),
      ];
      base.bodyTilt.add(new THREE.Mesh(createTaperedTube(flamePts, 0.13, 0.01, 7, 7), flameMat));
      base.bodyTilt.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, base.torsoH + 0.02, 0.04),
              new THREE.Vector3(0, base.torsoH + 0.26, -0.04),
            ],
            0.07,
            0.008,
            5,
            6,
          ),
          coreMat,
        ),
      );

      // Sculpted glowing lantern skull tucked cleanly under left arm!
      const skullMat = new THREE.MeshStandardMaterial({
        color: 0xffedd5,
        emissive: 0xf97316,
        emissiveIntensity: 0.95,
        roughness: 0.34,
      });
      const heldSkull = buildSculptedHead('human_skull', 0.96, mats, skullMat);
      heldSkull.position.set(0.56, base.torsoCenterY + 0.08, 0.04);
      heldSkull.rotation.y = 0.55;
      base.bodyTilt.add(heldSkull);

      // Flowing tattered highwayman cloak
      const cloakMat = new THREE.MeshStandardMaterial({
        color: 0x161a24,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.24,
        roughness: 0.72,
      });
      const cloak = buildDrapedCape(0.84, 1.32, 1.08, cloakMat, true);
      cloak.position.set(0, base.shoulderY + 0.06, -0.18);
      base.bodyTilt.add(cloak);
      cape = cloak;

      return { root: base.root, wings, cape, tails };
    }

    case 'loveland_frog': {
      // Compact crouched amphibious frogman with huge perched eyes, spotted green back, & strapped sparking wand!
      const bellyMat = new THREE.MeshStandardMaterial({
        color: 0x95d5b2,
        roughness: 0.62,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'frog',
          headScale: 1.08,
          torso: {
            height: 0.7,
            hipW: 0.68,
            waistW: 0.66,
            chestW: 0.72,
            shoulderW: 0.72,
            depthRatio: 0.86,
            hunchZ: 0.14,
            bellyBulge: 0.14,
          },
          armR: [0.088, 0.062],
          legR: [0.13, 0.075],
          legMat: mats.body,
          bootMat: mats.sec,
          handMat: mats.sec,
          clawed: true,
          forwardLean: 0.28,
        },
        variant,
        mats,
      );

      // Amphibious cream belly patch & dorsal warts/spots along back
      const dorsalSpots = [
        [-0.16, 0.46, -0.27],
        [0.18, 0.42, -0.26],
        [0.0, 0.3, -0.29],
        [-0.14, 0.2, -0.26],
        [0.16, 0.22, -0.25],
      ];
      for (const [sx, sy, sz] of dorsalSpots) {
        const spot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, 0.03, 7),
          bellyMat,
        );
        spot.rotation.x = Math.PI / 2;
        spot.position.set(sx, sy, sz);
        base.bodyTilt.add(spot);
      }

      // Huge perched bulbous frog eyes with golden irises & dark horizontal pupils!
      for (const side of [-1, 1]) {
        const socket = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.16, 0.08, 0.04),
              new THREE.Vector3(side * 0.2, 0.22, 0.06),
            ],
            0.125,
            0.105,
            5,
            8,
          ),
          mats.body,
        );
        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.082, 9, 8), mats.eye);
        iris.position.set(side * 0.21, 0.21, 0.11);
        const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.04), mats.dark);
        pupil.position.set(side * 0.21, 0.21, 0.18);
        base.headGroup.add(socket, iris, pupil);
      }

      // Sparking magic wand strapped diagonally across frogman's back!
      const wand = new THREE.Group();
      const shaft = new THREE.Mesh(
        createTaperedTube(
          [new THREE.Vector3(0, -0.55, 0), new THREE.Vector3(0, 0.58, 0)],
          0.028,
          0.022,
          6,
          7,
        ),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.72, roughness: 0.24 }),
      );
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15, 0),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      star.position.y = 0.64;
      wand.add(shaft, star);
      wand.position.set(0, base.torsoCenterY + 0.12, -base.torsoD * 0.62);
      wand.rotation.z = -0.55;
      base.bodyTilt.add(wand);

      return { root: base.root, wings, cape, tails };
    }

    case 'fresno_nightcrawler': {
      // Iconic surreal all-white armless "walking trousers" — sculpted flowing pleated legs seamlessly rising into a domed head!
      const root = new THREE.Group();
      const clothMat = new THREE.MeshStandardMaterial({
        color: 0xf4f7fb,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.12,
        roughness: 0.62,
        metalness: 0.04,
      });

      const baseY = isBust ? 0.0 : isOnFoot ? 0.86 : 0.0;
      const bodyTilt = new THREE.Group();
      bodyTilt.position.set(0, baseY, 0);
      if (!isBust && !isOnFoot) bodyTilt.rotation.x = 0.12;
      root.add(bodyTilt);

      // Seamless sculpted arched trouser-body (no boxes, no spheres!)
      const ncTorso = createSculptedTorsoGeo({
        height: 0.92,
        hipW: 0.56,
        waistW: 0.46,
        chestW: 0.44,
        shoulderW: 0.36,
        depthRatio: 0.85,
        hunchZ: 0.05,
      });
      bodyTilt.add(new THREE.Mesh(ncTorso, clothMat));

      // Graceful domed head rising smoothly from upper torso
      const ncHead = buildSculptedHead('alien', 0.94, mats, clothMat);
      ncHead.position.set(0, 0.96, 0.04);
      bodyTilt.add(ncHead);

      // Two haunting long flowing white trouser legs
      if (!isBust) {
        for (const side of [-1, 1] as const) {
          const legPts = isOnFoot
            ? [
                new THREE.Vector3(side * 0.16, baseY + 0.12, 0),
                new THREE.Vector3(side * 0.2, baseY * 0.52, side * 0.18),
                new THREE.Vector3(side * 0.22, 0.04, -side * 0.12),
              ]
            : [
                new THREE.Vector3(side * 0.18, baseY + 0.14, 0.02),
                new THREE.Vector3(side * 0.36, baseY - 0.02, 0.34),
                new THREE.Vector3(side * 0.32, baseY - 0.52, 0.16),
              ];
          root.add(
            new THREE.Mesh(
              createTaperedTube(legPts, 0.145, 0.085, 11, 9, { flattenX: 0.95, flattenY: 1.15 }),
              clothMat,
            ),
          );
        }
      }

      // Eerie surveillance-cam blue halo behind head
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.024, 7, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      halo.position.set(0, 0.96, -0.18);
      bodyTilt.add(halo);

      return { root, wings, cape, tails };
    }

    case 'nuckelavee': {
      // Skinless crimson muscle-bound demon fused with exposed bone ribcage & skeletal equine mane!
      const sinewMat = new THREE.MeshStandardMaterial({
        color: 0x881337,
        emissive: 0x450a0a,
        emissiveIntensity: 0.25,
        roughness: 0.42,
        metalness: 0.14,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'reptile',
          headScale: 1.06,
          headMat: sinewMat,
          torso: {
            height: 0.92,
            hipW: 0.54,
            waistW: 0.44,
            chestW: 0.74,
            shoulderW: 0.86,
            depthRatio: 0.72,
            hunchZ: 0.16,
            ribPinch: 0.95,
          },
          torsoMat: sinewMat,
          armR: [0.095, 0.06],
          legR: [0.11, 0.072],
          armMat: sinewMat,
          handMat: mats.bone,
          legMat: sinewMat,
          bootMat: mats.bone,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Exposed ivory ribcage wrapping around flayed crimson torso + jagged bone spine!
      addExposedRibcage(base.bodyTilt, 0.2, 5, 0.72, 0.54, mats.bone, true);

      // Sweeping bony crest ridges & tattered seaweed/mane tendrils from skull
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'hodag_curve', 0.88, mats.bone));
      }
      for (let i = -2; i <= 2; i++) {
        const strand = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(i * 0.06, 0.16, -0.14),
              new THREE.Vector3(i * 0.1, 0.02, -0.42),
              new THREE.Vector3(i * 0.12, -0.22, -0.62),
            ],
            0.042,
            0.008,
            6,
            5,
          ),
          mats.bone,
        );
        base.headGroup.add(strand);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'pope_lick': {
      // Shaggy bearded Kentucky Goatman with massive curled ribbed ram horns & hooved legs!
      const base = buildAnatomicalBase(
        {
          headStyle: 'goat_demon',
          headScale: 1.06,
          torso: {
            height: 0.9,
            hipW: 0.62,
            waistW: 0.54,
            chestW: 0.82,
            shoulderW: 0.92,
            depthRatio: 0.76,
            hunchZ: 0.12,
          },
          armR: [0.11, 0.072],
          legR: [0.125, 0.072],
          legMat: mats.body,
          bootMat: mats.dark,
          vestTrim: true,
          clawed: true,
        },
        variant,
        mats,
      );

      // Massive spiral curved ribbed ram horns!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'ram_spiral', 1.12, mats.sec));
        // Pointed drooping goat ears below the horns
        const ear = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.18, 0.02, 0),
              new THREE.Vector3(side * 0.38, -0.06, -0.04),
            ],
            0.055,
            0.015,
            5,
            6,
            { flattenY: 0.45 },
          ),
          mats.body,
        );
        base.headGroup.add(ear);
      }

      // Shaggy chin beard + shoulder fur ruff
      const beard = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(0, -0.16, 0.22),
            new THREE.Vector3(0, -0.34, 0.24),
            new THREE.Vector3(0, -0.46, 0.18),
          ],
          0.07,
          0.012,
          6,
          6,
        ),
        mats.sec,
      );
      base.headGroup.add(beard);
      addSculptedMane(base.bodyTilt, base.shoulderY, 0.36, 10, 0.22, mats.sec, 0.28);

      return { root: base.root, wings, cape, tails };
    }

    case 'tengu': {
      // Mountain wind demon in white yamabushi tunic, crimson avian head with hooked beak, black tokin cap, & huge feathered wings!
      const robeMat = new THREE.MeshStandardMaterial({
        color: 0xe7e5e4,
        roughness: 0.76,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'avian',
          headScale: 1.04,
          headMat: mats.body,
          torso: {
            height: 0.86,
            hipW: 0.56,
            waistW: 0.48,
            chestW: 0.72,
            shoulderW: 0.84,
            depthRatio: 0.72,
            hunchZ: 0.16,
          },
          torsoMat: robeMat,
          armR: [0.09, 0.062],
          legR: [0.11, 0.072],
          armMat: robeMat,
          handMat: mats.body,
          legMat: mats.sec,
          clawed: true,
          forwardLean: 0.28,
        },
        variant,
        mats,
      );

      // Gold yamabushi diagonal sash across torso
      const sash = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(-0.34, base.shoulderY, 0.08),
            new THREE.Vector3(0, base.torsoCenterY + 0.04, -0.26),
            new THREE.Vector3(0.32, 0.14, 0.08),
          ],
          0.048,
          0.048,
          8,
          6,
        ),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 }),
      );
      base.bodyTilt.add(sash);

      // Traditional hexagonal black tokin cap strapped to Tengu's crown
      const tokin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.125, 0.16, 6),
        mats.dark,
      );
      tokin.position.set(0, 0.27, 0.06);
      tokin.rotation.x = 0.22;
      base.headGroup.add(tokin);

      // Swept crimson head feather crest
      for (let i = -2; i <= 2; i++) {
        const plume = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(i * 0.055, 0.16, -0.06),
              new THREE.Vector3(i * 0.1, 0.28, -0.34),
            ],
            0.048,
            0.008,
            5,
            5,
          ),
          mats.body,
        );
        base.headGroup.add(plume);
      }

      // Massive layered crimson & gold feathered wings!
      for (const side of [-1, 1] as const) {
        const w = buildSculptedWing(side, 1.62, 1.28, 0x991b1b, 0xfde047, 'feathered');
        w.position.set(side * 0.24, base.shoulderY - 0.04, -0.24);
        base.bodyTilt.add(w);
        wings.push(w);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'kappa': {
      // Compact river imp with textured hexagonal domed turtle shell, webbed claws, bowl-cut hair, & glowing aqua crown water-dish!
      const shellMat = new THREE.MeshStandardMaterial({
        map: makeTurtleShellTexture(),
        roughness: 0.48,
        metalness: 0.12,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'frog',
          headScale: 1.06,
          torso: {
            height: 0.68,
            hipW: 0.6,
            waistW: 0.56,
            chestW: 0.68,
            shoulderW: 0.68,
            depthRatio: 0.84,
            hunchZ: 0.14,
          },
          armR: [0.082, 0.058],
          legR: [0.11, 0.072],
          legMat: mats.body,
          bootMat: mats.sec,
          handMat: mats.body,
          clawed: true,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // Sculpted domed hexagonal turtle carapace over back!
      const shellGeo = new THREE.SphereGeometry(0.52, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      shellGeo.rotateX(-Math.PI / 2);
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.scale.set(1.06, 1.24, 0.72);
      shell.position.set(0, base.torsoCenterY + 0.02, -0.12);
      base.bodyTilt.add(shell);

      const shellRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.065, 7, 16),
        mats.sec,
      );
      shellRim.scale.set(1.05, 1.22, 0.75);
      shellRim.position.set(0, base.torsoCenterY + 0.02, -0.18);
      base.bodyTilt.add(shellRim);

      // Short turtle beak on front of face + dark shaggy bowl-cut fringe around glowing water saucer
      const beak = new THREE.Mesh(
        createTaperedTube(
          [new THREE.Vector3(0, -0.04, 0.2), new THREE.Vector3(0, -0.06, 0.34)],
          0.075,
          0.02,
          5,
          6,
        ),
        mats.sec,
      );
      base.headGroup.add(beak);

      const hairRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.055, 7, 14),
        mats.dark,
      );
      hairRing.rotation.x = Math.PI / 2;
      hairRing.position.set(0, 0.14, 0);
      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.19, 0.05, 14),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      dish.position.set(0, 0.2, 0);
      base.headGroup.add(hairRing, dish);

      return { root: base.root, wings, cape, tails };
    }

    case 'oni': {
      // Towering crimson muscular ogre with curved ivory horns, wild dark mane, & spiked iron kanabo club across back!
      const base = buildAnatomicalBase(
        {
          headStyle: 'goat_demon',
          headScale: 1.12,
          torso: {
            height: 0.98,
            hipW: 0.74,
            waistW: 0.68,
            chestW: 1.04,
            shoulderW: 1.16,
            depthRatio: 0.78,
            hunchZ: 0.1,
            bellyBulge: 0.12,
          },
          armR: [0.145, 0.095],
          legR: [0.155, 0.1],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
        },
        variant,
        mats,
      );

      // Twin curved ogre horns + wild black ogre hair mane
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'ogre_spike', 1.1, mats.bone));
        // Lower jutting tusks
        const tusk = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.11, -0.14, 0.22),
              new THREE.Vector3(side * 0.13, -0.03, 0.29),
            ],
            0.028,
            0.006,
            4,
            5,
          ),
          mats.bone,
        );
        base.headGroup.add(tusk);
      }
      addSculptedMane(base.headGroup, 0.08, 0.22, 10, 0.24, mats.dark, 0.45);

      // Spiked beaded ogre necklace / shoulder rope
      const rope = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 7, 14),
        mats.bone,
      );
      rope.rotation.x = Math.PI / 2 + 0.25;
      rope.position.set(0, base.torsoH - 0.06, 0.02);
      base.bodyTilt.add(rope);

      // Massive tapered iron Kanabo war-club strapped diagonally across back!
      const kanabo = new THREE.Group();
      const clubGeo = createTaperedTube(
        [new THREE.Vector3(0, -0.82, 0), new THREE.Vector3(0, 0.88, 0)],
        0.055,
        0.135,
        10,
        8,
      );
      kanabo.add(
        new THREE.Mesh(
          clubGeo,
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 }),
        ),
      );
      for (let i = 0; i < 12; i++) {
        const ang = i * 1.45;
        const y = -0.15 + i * 0.085;
        const r = THREE.MathUtils.lerp(0.08, 0.13, i / 12);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 5), mats.bone);
        sp.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        sp.rotation.z = -Math.cos(ang) * 1.45;
        sp.rotation.x = Math.sin(ang) * 1.45;
        kanabo.add(sp);
      }
      kanabo.position.set(0.06, base.torsoCenterY + 0.14, -base.torsoD * 0.62);
      kanabo.rotation.z = -0.52;
      base.bodyTilt.add(kanabo);

      return { root: base.root, wings, cape, tails };
    }

    case 'jiangshi': {
      // Qing-dynasty hopping vampire in embroidered indigo mandarin robes, pillbox cap with crimson finial, & cursed yellow talisman!
      const paleMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.72,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'humanoid',
          headScale: 1.0,
          headMat: paleMat,
          torso: {
            height: 0.88,
            hipW: 0.68,
            waistW: 0.58,
            chestW: 0.72,
            shoulderW: 0.82,
            depthRatio: 0.74,
            hunchZ: 0.04,
          },
          torsoMat: mats.body,
          armR: [0.1, 0.082],
          legR: [0.11, 0.082],
          armMat: mats.body,
          handMat: paleMat,
          legMat: mats.body,
          clawed: true,
        },
        variant,
        mats,
      );

      // Embroidered gold mandarin rank-badge collar & flared robe hem
      const goldCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.055, 7, 16),
        mats.sec,
      );
      goldCollar.rotation.x = Math.PI / 2;
      goldCollar.position.set(0, base.shoulderY + 0.06, 0.02);
      base.bodyTilt.add(goldCollar);

      // Qing mandarin domed cap + crimson silk tassel + braided queue tail
      const capBrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.06, 7, 16),
        mats.dark,
      );
      capBrim.rotation.x = Math.PI / 2;
      capBrim.position.set(0, 0.14, 0);
      const capDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mats.body,
      );
      capDome.position.set(0, 0.14, 0);
      const redButton = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      redButton.position.set(0, 0.4, 0);
      base.headGroup.add(capBrim, capDome, redButton);

      // Long braided Qing queue hair swinging behind back
      const queuePts = [
        new THREE.Vector3(0, 0.02, -0.2),
        new THREE.Vector3(0, -0.32, -0.36),
        new THREE.Vector3(0, -0.72, -0.44),
      ];
      const queue = new THREE.Mesh(
        createTaperedTube(queuePts, 0.045, 0.018, 9, 6, { ridgeAmp: 0.16, ridgeFreq: 10 }),
        mats.dark,
      );
      base.headGroup.add(queue);
      tails.push(queue);

      // Fluttering cursed yellow talisman ribbon on forehead & back
      const talisman = buildDrapedCape(0.16, 0.18, 0.44, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), false);
      talisman.position.set(0, 0.12, 0.24);
      talisman.rotation.y = Math.PI;
      base.headGroup.add(talisman);

      const backRibbon = buildDrapedCape(0.24, 0.28, 0.62, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), true);
      backRibbon.position.set(0, base.shoulderY, -0.26);
      base.bodyTilt.add(backRibbon);
      cape = backRibbon;

      return { root: base.root, wings, cape, tails };
    }

    case 'manticore': {
      // Massive tawny lion-maned beast + HUGE arching segmented armored scorpion tail with venomous stinger!
      const base = buildAnatomicalBase(
        {
          headStyle: 'feline',
          headScale: 1.12,
          torso: {
            height: 0.94,
            hipW: 0.66,
            waistW: 0.56,
            chestW: 0.92,
            shoulderW: 1.04,
            depthRatio: 0.78,
            hunchZ: 0.12,
          },
          armR: [0.13, 0.088],
          legR: [0.14, 0.09],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
        },
        variant,
        mats,
      );

      // Lush roaring double-layer lion mane framing head & upper shoulders
      addSculptedMane(base.headGroup, 0.02, 0.24, 14, 0.28, mats.sec, 0.22);
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.04, 0.36, 12, 0.24, mats.sec, 0.3);

      // HUGE arching chitinous segmented scorpion tail curving dramatically high over the rider's head!
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.22, -base.torsoD * 0.48);
      const tailPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.28, -0.46),
        new THREE.Vector3(0, 0.92, -0.62),
        new THREE.Vector3(0, 1.48, -0.34),
        new THREE.Vector3(0, 1.56, 0.06),
      ];
      tailGroup.add(
        new THREE.Mesh(
          createTaperedTube(tailPts, 0.12, 0.055, 14, 7, { ridgeAmp: 0.22, ridgeFreq: 9 }),
          mats.body,
        ),
      );
      // Curved venomous glowing amber stinger barb at the tip!
      const stingerPts = [
        new THREE.Vector3(0, 1.56, 0.06),
        new THREE.Vector3(0, 1.66, 0.24),
        new THREE.Vector3(0, 1.46, 0.34),
      ];
      tailGroup.add(new THREE.Mesh(createTaperedTube(stingerPts, 0.075, 0.008, 7, 6), mats.acc));
      base.bodyTilt.add(tailGroup);
      tails.push(tailGroup);

      return { root: base.root, wings, cape, tails };
    }

    case 'pazuzu': {
      // Lean Mesopotamian desert wind demon with snarling canine-demon skull, curved horns, & FOUR layered feathered wings!
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.06,
          torso: {
            height: 0.9,
            hipW: 0.56,
            waistW: 0.48,
            chestW: 0.78,
            shoulderW: 0.88,
            depthRatio: 0.72,
            hunchZ: 0.12,
          },
          armR: [0.095, 0.062],
          legR: [0.115, 0.074],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'goat_arch', 0.82, mats.sec));
        base.headGroup.add(buildSculptedEar(side, 'wolf', 0.9, mats.body, mats.sec));
      }

      // FOUR (2 upper + 2 lower) dramatic desert-storm feathered wings!
      for (const side of [-1, 1] as const) {
        const wTop = buildSculptedWing(side, 1.56, 1.05, 0x92400e, 0xf59e0b, 'feathered');
        wTop.position.set(side * 0.22, base.shoulderY + 0.04, -0.22);
        const wBot = buildSculptedWing(side, 1.18, 0.74, 0x78350f, 0xd97706, 'feathered');
        wBot.position.set(side * 0.2, base.torsoCenterY - 0.04, -0.25);
        base.bodyTilt.add(wTop, wBot);
        wings.push(wTop, wBot);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'kitsune': {
      // Sleek white Japanese fox spirit in dark outlaw cut with tall pointed fox ears & NINE lush curved foxfire tails!
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 0.98,
          headMat: mats.body,
          torso: {
            height: 0.84,
            hipW: 0.54,
            waistW: 0.44,
            chestW: 0.66,
            shoulderW: 0.76,
            depthRatio: 0.7,
            hunchZ: 0.14,
          },
          torsoMat: mats.leather,
          armR: [0.082, 0.055],
          legR: [0.102, 0.068],
          armMat: mats.leather,
          handMat: mats.body,
          vestTrim: true,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // Tall white-and-orange pointed fox ears + white neck fur ruff
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'fox', 1.14, mats.body, mats.sec));
      }
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.04, 0.24, 8, 0.14, mats.body, 0.18);

      // NINE lush curved bushy white fox tails with blazing orange foxfire tips fanning dramatically!
      for (let i = 0; i < 9; i++) {
        const frac = (i - 4) / 4; // -1..+1
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.18, -base.torsoD * 0.48);

        const spreadX = frac * 1.15;
        const archY = 1.28 - Math.abs(frac) * 0.28;
        const sweepZ = -0.58 - (1 - Math.abs(frac)) * 0.22;
        const tailPts = [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(spreadX * 0.42, archY * 0.5, sweepZ * 0.65),
          new THREE.Vector3(spreadX * 0.88, archY * 0.88, sweepZ),
          new THREE.Vector3(spreadX, archY, sweepZ * 0.84),
        ];
        pivot.add(
          new THREE.Mesh(
            createTaperedTube(tailPts, 0.075, 0.025, 10, 7, { midBulge: 0.07 }),
            mats.body,
          ),
        );
        // Glowing foxfire orange tip
        const tipPts = [tailPts[2].clone().lerp(tailPts[3], 0.35), tailPts[3].clone().add(new THREE.Vector3(frac * 0.12, 0.14, 0.04))];
        pivot.add(new THREE.Mesh(createTaperedTube(tipPts, 0.068, 0.01, 5, 6), mats.acc));

        base.bodyTilt.add(pivot);
        tails.push(pivot);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'baphomet': {
      // Regal occult goat-sovereign with sweeping ribbed horns, blazing crimson sabbath torch, draped dark cloak, & feathered/occult aura!
      const goatMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        roughness: 0.68,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'goat_demon',
          headScale: 1.06,
          headMat: goatMat,
          torso: {
            height: 0.92,
            hipW: 0.6,
            waistW: 0.52,
            chestW: 0.8,
            shoulderW: 0.9,
            depthRatio: 0.72,
            hunchZ: 0.08,
          },
          torsoMat: mats.body,
          armR: [0.1, 0.068],
          legR: [0.12, 0.078],
          armMat: mats.body,
          handMat: goatMat,
          legMat: mats.body,
          bootMat: mats.dark,
        },
        variant,
        mats,
      );

      // Sweeping tall arched goat horns + goat ears
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'goat_arch', 1.22, mats.dark));
        const ear = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.18, 0.02, 0),
              new THREE.Vector3(side * 0.38, -0.05, -0.02),
            ],
            0.052,
            0.014,
            5,
            6,
            { flattenY: 0.45 },
          ),
          goatMat,
        );
        base.headGroup.add(ear);
      }

      // Blazing crimson Sabbath Torch between the horns
      const sconce = new THREE.Mesh(
        createTaperedTube(
          [new THREE.Vector3(0, 0.2, 0.02), new THREE.Vector3(0, 0.46, 0.02)],
          0.036,
          0.055,
          5,
          7,
        ),
        mats.metal,
      );
      const flame = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(0, 0.46, 0.02),
            new THREE.Vector3(0.02, 0.64, -0.03),
            new THREE.Vector3(0, 0.82, -0.08),
          ],
          0.1,
          0.008,
          7,
          7,
        ),
        new THREE.MeshBasicMaterial({ color: 0xe11d48 }),
      );
      base.headGroup.add(sconce, flame);

      // Flowing hooded dark occult mantle cloak
      const cloak = buildDrapedCape(0.84, 1.28, 1.06, mats.leather, false);
      cloak.position.set(0, base.shoulderY + 0.06, -0.16);
      base.bodyTilt.add(cloak);
      cape = cloak;

      return { root: base.root, wings, cape, tails };
    }

    case 'nian': {
      // Ornate crimson-and-gold Chinese festival dragon-lion with roaring golden mane, curved dragon horns, armored plates, & sinuous tufted tail!
      const base = buildAnatomicalBase(
        {
          headStyle: 'feline',
          headScale: 1.12,
          torso: {
            height: 0.9,
            hipW: 0.66,
            waistW: 0.58,
            chestW: 0.86,
            shoulderW: 0.96,
            depthRatio: 0.78,
            hunchZ: 0.1,
          },
          armR: [0.115, 0.078],
          legR: [0.13, 0.085],
          pauldronMat: mats.sec,
          clawed: true,
        },
        variant,
        mats,
      );

      // Festival golden flare mane + sweeping dragon whiskers + curved gold horns
      addSculptedMane(base.headGroup, 0.04, 0.25, 14, 0.28, mats.sec, 0.24);
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'demon_sweep', 0.76, mats.sec));
      }

      // Sinuous curving crimson dragon tail with golden flame tuft
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.18, -base.torsoD * 0.5);
      const tPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.14, 0.14, -0.42),
        new THREE.Vector3(-0.12, 0.44, -0.78),
        new THREE.Vector3(0.06, 0.84, -0.92),
      ];
      tailPivot.add(new THREE.Mesh(createTaperedTube(tPts, 0.11, 0.032, 11, 7, { ridgeAmp: 0.14, ridgeFreq: 8 }), mats.body));
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [tPts[3], new THREE.Vector3(0.12, 1.06, -0.96)],
            0.095,
            0.012,
            5,
            6,
          ),
          mats.sec,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'bray_road': {
      // Hulking muscular Wisconsin werewolf leaning forward — fierce canine muzzle, tall wolf ears, thick fur ruff, & bushy wolf tail!
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.14,
          torso: {
            height: 0.96,
            hipW: 0.64,
            waistW: 0.56,
            chestW: 0.98,
            shoulderW: 1.12,
            depthRatio: 0.8,
            hunchZ: 0.16,
          },
          armR: [0.14, 0.088],
          legR: [0.145, 0.088],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'wolf', 1.14, mats.body, mats.sec));
      }
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.04, 0.38, 12, 0.26, mats.sec, 0.32);

      // Bushy sculpted werewolf tail curving out behind
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.48);
      const tPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.06, -0.4),
        new THREE.Vector3(0, 0.14, -0.82),
      ];
      tailPivot.add(new THREE.Mesh(createTaperedTube(tPts, 0.09, 0.025, 9, 7, { midBulge: 0.075 }), mats.sec));
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'snallygaster': {
      // Sleek Maryland dragon-bird terror with hooked metallic beak, dorsal head crest, ribbed dragon wings, & forked reptilian tail!
      const base = buildAnatomicalBase(
        {
          headStyle: 'avian',
          headScale: 1.06,
          torso: {
            height: 0.86,
            hipW: 0.56,
            waistW: 0.46,
            chestW: 0.72,
            shoulderW: 0.84,
            depthRatio: 0.72,
            hunchZ: 0.18,
          },
          armR: [0.09, 0.058],
          legR: [0.11, 0.07],
          legMat: mats.body,
          clawed: true,
          forwardLean: 0.26,
        },
        variant,
        mats,
      );

      // Swept jagged reptilian head crest fins
      for (let i = 0; i < 3; i++) {
        const fin = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0.2 - i * 0.06, -0.02 - i * 0.07),
              new THREE.Vector3(0, 0.44 - i * 0.08, -0.34 - i * 0.08),
            ],
            0.048,
            0.008,
            5,
            5,
          ),
          mats.acc,
        );
        base.headGroup.add(fin);
      }

      // Ribbed reptilian bat-dragon wings
      for (const side of [-1, 1] as const) {
        const w = buildSculptedWing(side, 1.38, 1.0, 0x334155, 0x38bdf8, 'bat');
        w.position.set(side * 0.24, base.shoulderY - 0.04, -0.22);
        base.bodyTilt.add(w);
        wings.push(w);
      }

      // Long tapering reptilian tail
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.14, -base.torsoD * 0.48);
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.08, -0.45),
              new THREE.Vector3(0, 0.12, -0.92),
            ],
            0.095,
            0.016,
            9,
            6,
          ),
          mats.body,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'skunk_ape': {
      // Massive hunched moss-draped Everglades swamp sasquatch with heavy ape brow & hanging green swamp-moss clumps!
      const base = buildAnatomicalBase(
        {
          headStyle: 'ape',
          headScale: 1.12,
          torso: {
            height: 0.98,
            hipW: 0.78,
            waistW: 0.74,
            chestW: 1.06,
            shoulderW: 1.18,
            depthRatio: 0.84,
            hunchZ: 0.18,
            bellyBulge: 0.14,
          },
          armR: [0.15, 0.105],
          legR: [0.16, 0.11],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // Thick shaggy hair shoulders + hanging trailing lime swamp moss vines
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.02, 0.42, 12, 0.24, mats.body, 0.3);
      for (let i = -3; i <= 3; i++) {
        const vine = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(i * 0.14, base.shoulderY + 0.04 - Math.abs(i) * 0.03, -0.34),
              new THREE.Vector3(i * 0.16, base.torsoCenterY - 0.04, -0.44),
              new THREE.Vector3(i * 0.15, 0.06 - (Math.abs(i) % 2) * 0.14, -0.42),
            ],
            0.068,
            0.016,
            7,
            5,
          ),
          i % 2 === 0 ? mats.sec : mats.acc,
        );
        base.bodyTilt.add(vine);
        if (Math.abs(i) === 2) tails.push(vine);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'anubis': {
      // Regal obsidian-black Egyptian jackal god with tall upright golden-lined ears, pleated gold nemes headdress, & gilded usekh collar!
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.26,
        metalness: 0.78,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.04,
          torso: {
            height: 0.94,
            hipW: 0.56,
            waistW: 0.48,
            chestW: 0.8,
            shoulderW: 0.9,
            depthRatio: 0.7,
            hunchZ: 0.06,
          },
          armR: [0.1, 0.068],
          legR: [0.115, 0.075],
          legMat: mats.body,
          bootMat: goldMat,
          pauldronMat: goldMat,
        },
        variant,
        mats,
      );

      // Towering upright Egyptian jackal ears with gleaming gold inner lining
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'jackal', 1.12, mats.body, goldMat));
        // Pleated royal nemes headdress side-flaps draping down over chest & shoulders
        const flap = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.16, 0.2, -0.04),
              new THREE.Vector3(side * 0.32, 0.02, -0.06),
              new THREE.Vector3(side * 0.28, -0.34, 0.04),
            ],
            0.095,
            0.065,
            8,
            6,
            { flattenX: 0.6, flattenY: 1.25, ridgeAmp: 0.12, ridgeFreq: 7 },
          ),
          goldMat,
        );
        base.headGroup.add(flap);
      }

      // Broad royal Egyptian gold & turquoise collar (usekh)
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.08, 7, 18),
        goldMat,
      );
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(1.06, 0.85, 0.55);
      collar.position.set(0, base.shoulderY + 0.04, 0.02);
      base.bodyTilt.add(collar);

      // Draped ceremonial back tabard with cyan underworld glow trim
      const tabard = buildDrapedCape(0.42, 0.56, 0.88, goldMat, false);
      tabard.position.set(0, base.shoulderY, -0.18);
      base.bodyTilt.add(tabard);
      cape = tabard;

      return { root: base.root, wings, cape, tails };
    }

    case 'kelpie': {
      // Graceful teal Scottish water-horse spirit with sculpted equine head, flowing glowing aqua kelp mane, & water-weed tail!
      const kelpMat = new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.45,
        roughness: 0.34,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.08,
          torso: {
            height: 0.9,
            hipW: 0.58,
            waistW: 0.5,
            chestW: 0.76,
            shoulderW: 0.84,
            depthRatio: 0.74,
            hunchZ: 0.12,
          },
          armR: [0.095, 0.064],
          legR: [0.115, 0.072],
          legMat: mats.body,
          bootMat: mats.dark,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'wolf', 0.95, mats.body, kelpMat));
      }

      // Flowing aqua seafoam & dripping kelp mane streaming down the spine
      for (let i = 0; i < 7; i++) {
        const frond = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3((i - 3) * 0.06, 0.24 - Math.abs(i - 3) * 0.03, -0.1),
              new THREE.Vector3((i - 3) * 0.14, 0.04, -0.45),
              new THREE.Vector3((i - 3) * 0.18, -0.38 - (i % 2) * 0.14, -0.78),
            ],
            0.062,
            0.01,
            8,
            5,
          ),
          i % 2 === 0 ? kelpMat : mats.sec,
        );
        base.headGroup.add(frond);
        if (i % 2 === 0) tails.push(frond);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'gremlin': {
      // Hunched lime-green mechanical saboteur with huge flared jagged ears, aviator goggles, & sculpted gleaming chrome wrench!
      const base = buildAnatomicalBase(
        {
          headStyle: 'imp',
          headScale: 1.12,
          torso: {
            height: 0.68,
            hipW: 0.54,
            waistW: 0.48,
            chestW: 0.64,
            shoulderW: 0.7,
            depthRatio: 0.76,
            hunchZ: 0.14,
          },
          armR: [0.082, 0.055],
          legR: [0.1, 0.068],
          legMat: mats.body,
          clawed: true,
          vestTrim: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Huge wide flared pointed goblin ears!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'gremlin', 1.15, mats.body, mats.sec));
      }

      // Brass aviator goggles strapped across forehead
      for (const side of [-1, 1]) {
        const gog = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 12), mats.metal);
        gog.position.set(side * 0.095, 0.14, 0.22);
        const lens = new THREE.Mesh(
          new THREE.CircleGeometry(0.06, 10),
          new THREE.MeshBasicMaterial({ color: 0xfde047 }),
        );
        lens.position.set(side * 0.095, 0.14, 0.225);
        base.headGroup.add(gog, lens);
      }

      // Sculpted open-jaw chrome mechanic's wrench strapped diagonally across back!
      const wrench = new THREE.Group();
      const handle = new THREE.Mesh(
        createTaperedTube(
          [new THREE.Vector3(0, -0.62, 0), new THREE.Vector3(0, 0.62, 0)],
          0.055,
          0.062,
          6,
          6,
          { flattenX: 1.3, flattenY: 0.48 },
        ),
        mats.metal,
      );
      const jawTop = new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.055, 6, 12, Math.PI * 1.45),
        mats.metal,
      );
      jawTop.position.y = 0.7;
      jawTop.rotation.z = 0.85;
      const jawBot = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.048, 6, 12, Math.PI * 1.45),
        mats.metal,
      );
      jawBot.position.y = -0.68;
      jawBot.rotation.z = -2.3;
      wrench.add(handle, jawTop, jawBot);
      wrench.position.set(0, base.torsoCenterY + 0.12, -base.torsoD * 0.62);
      wrench.rotation.z = -0.62;
      base.bodyTilt.add(wrench);

      return { root: base.root, wings, cape, tails };
    }

    default:
      return null;
  }
}
