import * as THREE from 'three';
import {
  addExposedRibcage,
  addSculptedMane,
  buildDrapedCape,
  buildSculptedAntler,
  buildSculptedEar,
  buildSculptedHead,
  buildSculptedHorn,
  buildSculptedWing,
  createTaperedTube,
  makeCatrinaDressTexture,
  makeFlannelTexture,
  makeStripeFurTexture,
  makeWovenStrawTexture,
  SculptMaterials,
} from './creatureSculpt';
import {
  buildAnatomicalBase,
  CryptidBuildResult,
  CryptidVariant,
} from './cryptidAnatomyA';

/**
 * Builds sculpted, folklore- and garage-card-accurate 3D models for all 22 non-flagship
 * Pool 2 cryptids PLUS the Boss Chase reward rider `the_demon`.
 */
export function buildPool2AndBossCryptid(
  id: string,
  variant: CryptidVariant,
  mats: SculptMaterials,
): CryptidBuildResult | null {
  const wings: THREE.Group[] = [];
  const tails: THREE.Object3D[] = [];
  let cape: THREE.Object3D | null = null;
  const isBust = variant === 'bust';

  switch (id) {
    case 'lich': {
      // Undead skeletal archmage: bony skull, jagged iron-and-cyan crown, tattered indigo robes, exposed ribs, & orbiting cyan phylactery!
      const base = buildAnatomicalBase(
        {
          headStyle: 'human_skull',
          headScale: 1.04,
          headMat: mats.bone,
          torso: {
            height: 0.92,
            hipW: 0.56,
            waistW: 0.42,
            chestW: 0.68,
            shoulderW: 0.84,
            depthRatio: 0.68,
            hunchZ: 0.12,
            ribPinch: 0.85,
          },
          torsoMat: mats.body,
          armR: [0.078, 0.048],
          legR: [0.095, 0.064],
          armMat: mats.body,
          handMat: mats.bone,
          pauldronMat: mats.metal,
          clawed: true,
        },
        variant,
        mats,
      );

      // Exposed bone ribs gleaming down the chest & spine
      addExposedRibcage(base.bodyTilt, 0.24, 4, 0.62, 0.48, mats.bone, false);

      // Jagged iron necromancer crown with glowing arctic-cyan spire spikes
      const crownRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.036, 7, 16),
        mats.metal,
      );
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(0, 0.2, 0);
      base.headGroup.add(crownRing);

      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const h = i % 2 === 0 ? 0.34 : 0.22;
        const sp = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(Math.cos(a) * 0.21, 0.2, Math.sin(a) * 0.21),
              new THREE.Vector3(Math.cos(a) * 0.24, 0.2 + h, Math.sin(a) * 0.24),
            ],
            0.032,
            0.005,
            5,
            5,
          ),
          i % 2 === 0 ? mats.acc : mats.metal,
        );
        base.headGroup.add(sp);
      }

      // Floating arctic-cyan phylactery gem hovering above shoulder
      const phylactery = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      phylactery.position.set(0.54, base.shoulderY + 0.28, -0.14);
      base.bodyTilt.add(phylactery);
      tails.push(phylactery);

      // Tattered indigo necromancer cloak
      const cloak = buildDrapedCape(0.84, 1.32, 1.12, mats.body, true);
      cloak.position.set(0, base.shoulderY + 0.06, -0.16);
      base.bodyTilt.add(cloak);
      cape = cloak;

      return { root: base.root, wings, cape, tails };
    }

    case 'hodag': {
      // Burly green horned Wisconsin lumberjack beast in red-and-black flannel, dorsal crimson spikes, & spiked tail!
      const flannelMat = new THREE.MeshStandardMaterial({
        map: makeFlannelTexture(),
        roughness: 0.82,
        metalness: 0.04,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'reptile',
          headScale: 1.14,
          torso: {
            height: 0.92,
            hipW: 0.74,
            waistW: 0.7,
            chestW: 0.96,
            shoulderW: 1.06,
            depthRatio: 0.82,
            hunchZ: 0.14,
            bellyBulge: 0.12,
          },
          torsoMat: flannelMat,
          armR: [0.13, 0.088],
          legR: [0.145, 0.095],
          armMat: mats.body,
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
        },
        variant,
        mats,
      );

      // Curved ivory bull-reptile horns + white chin whiskers
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'hodag_curve', 1.08, mats.bone));
      }

      // Prominent jagged crimson dorsal ridge spines down head & back!
      for (let i = 0; i < 6; i++) {
        const sp = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, base.torsoH - 0.02 - i * 0.14, -base.torsoD * 0.44),
              new THREE.Vector3(0, base.torsoH + 0.06 - i * 0.14, -base.torsoD * 0.78),
            ],
            0.065,
            0.008,
            5,
            5,
          ),
          mats.sec,
        );
        base.bodyTilt.add(sp);
      }

      // Heavy spiked reptilian tail
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.5);
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.06, -0.42),
              new THREE.Vector3(0, 0.08, -0.84),
            ],
            0.12,
            0.024,
            9,
            7,
            { ridgeAmp: 0.15, ridgeFreq: 6 },
          ),
          mats.body,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'jackalope': {
      // Nimble desert hare in leather aviator helmet + goggles, tall swept rabbit ears, branching stag antlers, & cotton tail!
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 0.96,
          torso: {
            height: 0.74,
            hipW: 0.52,
            waistW: 0.44,
            chestW: 0.64,
            shoulderW: 0.7,
            depthRatio: 0.74,
            hunchZ: 0.16,
          },
          armR: [0.082, 0.055],
          legR: [0.11, 0.068],
          legMat: mats.body,
          vestTrim: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Leather aviator flight cap dome + brass goggles
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mats.leather,
      );
      cap.position.set(0, 0.03, -0.01);
      base.headGroup.add(cap);
      for (const side of [-1, 1]) {
        const gog = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.018, 6, 12), mats.metal);
        gog.position.set(side * 0.09, 0.11, 0.21);
        base.headGroup.add(gog);
      }

      // Tall sculpted rabbit ears + branching stag antlers!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'rabbit', 1.15, mats.body, mats.sec));
        base.headGroup.add(buildSculptedAntler(side, 0.62, mats.bone));
      }

      // Sculpted fluffy cotton tail tuft
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.18, -base.torsoD * 0.52);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const puff = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(Math.cos(a) * 0.09, Math.sin(a) * 0.08, -0.18),
            ],
            0.095,
            0.04,
            4,
            6,
          ),
          mats.bone,
        );
        tailPivot.add(puff);
      }
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'cyclops': {
      // Towering broad-shouldered one-eyed Greek blacksmith with iron pauldrons, heavy beard, & molten forged hammer across back!
      const base = buildAnatomicalBase(
        {
          headStyle: 'cyclops',
          headScale: 1.14,
          torso: {
            height: 1.0,
            hipW: 0.78,
            waistW: 0.72,
            chestW: 1.08,
            shoulderW: 1.2,
            depthRatio: 0.8,
            hunchZ: 0.1,
          },
          armR: [0.155, 0.105],
          legR: [0.16, 0.108],
          legMat: mats.leather,
          pauldronMat: mats.metal,
        },
        variant,
        mats,
      );

      // Shaggy dark blacksmith beard & long hair mane
      addSculptedMane(base.headGroup, 0.04, 0.24, 9, 0.22, mats.dark, 0.5);

      // Diagonal iron smithy strap across chest/back
      const strap = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(-0.42, base.shoulderY + 0.04, 0.06),
            new THREE.Vector3(0, base.torsoCenterY, -base.torsoD * 0.54),
            new THREE.Vector3(0.38, 0.14, 0.06),
          ],
          0.055,
          0.055,
          8,
          6,
        ),
        mats.leather,
      );
      base.bodyTilt.add(strap);

      // Giant forged molten blacksmith warhammer strapped diagonally across back!
      const hammer = new THREE.Group();
      const haft = new THREE.Mesh(
        createTaperedTube(
          [new THREE.Vector3(0, -0.78, 0), new THREE.Vector3(0, 0.76, 0)],
          0.048,
          0.058,
          7,
          7,
        ),
        mats.leather,
      );
      const forgeMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        emissive: 0xf97316,
        emissiveIntensity: 0.45,
        metalness: 0.82,
        roughness: 0.28,
      });
      // Beveled octagonal forged hammer head (not a plain raw box!)
      const hShape = new THREE.Shape();
      hShape.moveTo(-0.28, -0.14);
      hShape.lineTo(-0.32, 0);
      hShape.lineTo(-0.28, 0.14);
      hShape.lineTo(0.28, 0.14);
      hShape.lineTo(0.32, 0);
      hShape.lineTo(0.28, -0.14);
      hShape.closePath();
      const headMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(hShape, {
          depth: 0.26,
          bevelEnabled: true,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 2,
        }),
        forgeMat,
      );
      headMesh.position.set(0, 0.66, -0.13);
      hammer.add(haft, headMesh);
      hammer.position.set(0, base.torsoCenterY + 0.16, -base.torsoD * 0.66);
      hammer.rotation.z = -0.48;
      base.bodyTilt.add(hammer);

      return { root: base.root, wings, cape, tails };
    }

    case 'chimera': {
      // Three-headed Greek beast: roaring lion head & mane, horned goat head on left shoulder, & rearing emerald cobra-serpent tail on right!
      const base = buildAnatomicalBase(
        {
          headStyle: 'feline',
          headScale: 1.12,
          torso: {
            height: 0.94,
            hipW: 0.66,
            waistW: 0.58,
            chestW: 0.94,
            shoulderW: 1.06,
            depthRatio: 0.78,
            hunchZ: 0.12,
          },
          armR: [0.135, 0.088],
          legR: [0.145, 0.09],
          legMat: mats.body,
          clawed: true,
        },
        variant,
        mats,
      );

      // Thick roaring golden lion mane
      addSculptedMane(base.headGroup, 0.02, 0.25, 14, 0.28, mats.sec, 0.25);

      // Second head: Full sculpted horned goat head erupting organically from the left shoulder!
      const goatNeckPts = [
        new THREE.Vector3(0.28, base.shoulderY - 0.06, -0.06),
        new THREE.Vector3(0.46, base.shoulderY + 0.16, -0.08),
        new THREE.Vector3(0.54, base.shoulderY + 0.34, 0.02),
      ];
      base.bodyTilt.add(new THREE.Mesh(createTaperedTube(goatNeckPts, 0.12, 0.09, 7, 7), mats.bone));
      const goatHead = buildSculptedHead('goat_demon', 0.78, mats, mats.bone);
      goatHead.position.set(0.56, base.shoulderY + 0.38, 0.06);
      goatHead.rotation.y = 0.48;
      for (const s of [-1, 1] as const) {
        goatHead.add(buildSculptedHorn(s, 'goat_arch', 0.66, mats.dark));
      }
      base.bodyTilt.add(goatHead);

      // Third head: Rearing S-curved emerald cobra-serpent tail on the right!
      const serpTail = new THREE.Group();
      serpTail.position.set(-0.34, 0.22, -base.torsoD * 0.5);
      const serpMat = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        roughness: 0.38,
        metalness: 0.18,
      });
      const sPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.22, 0.32, -0.34),
        new THREE.Vector3(-0.04, 0.76, -0.44),
        new THREE.Vector3(-0.24, 1.18, -0.22),
        new THREE.Vector3(-0.18, 1.38, 0.06),
      ];
      serpTail.add(
        new THREE.Mesh(createTaperedTube(sPts, 0.11, 0.055, 13, 7, { ridgeAmp: 0.1, ridgeFreq: 10 }), serpMat),
      );
      const serpHead = buildSculptedHead('reptile', 0.62, mats, serpMat);
      serpHead.position.copy(sPts[4]);
      serpHead.rotation.y = -0.35;
      serpTail.add(serpHead);
      base.bodyTilt.add(serpTail);
      tails.push(serpTail);

      return { root: base.root, wings, cape, tails };
    }

    case 'squonk': {
      // Plump, wrinkly, droopy-jowled weeping Pennsylvania forest cryptid in a leather vest with glistening blue teardrops!
      const base = buildAnatomicalBase(
        {
          headStyle: 'squonk',
          headScale: 1.14,
          torso: {
            height: 0.72,
            hipW: 0.72,
            waistW: 0.74,
            chestW: 0.74,
            shoulderW: 0.68,
            depthRatio: 0.88,
            hunchZ: 0.14,
            bellyBulge: 0.16,
          },
          torsoMat: mats.leather,
          armR: [0.095, 0.068],
          legR: [0.12, 0.082],
          armMat: mats.body,
          legMat: mats.body,
          vestTrim: true,
        },
        variant,
        mats,
      );

      // Droopy hound-like ears & sad furrowed brow wrinkles
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.22, 0.06, -0.02),
              new THREE.Vector3(side * 0.3, -0.16, 0.02),
              new THREE.Vector3(side * 0.26, -0.3, 0.06),
            ],
            0.068,
            0.032,
            6,
            6,
            { flattenX: 0.55 },
          ),
          mats.body,
        );
        base.headGroup.add(ear);
      }

      // Glistening sculpted teardrop-shaped water droplets streaming from cheeks & floating behind
      const dropMat = new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        metalness: 0.1,
      });
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const drop = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, -0.05, 0),
              new THREE.Vector3(0, 0.03, 0),
              new THREE.Vector3(0, 0.11, 0),
            ],
            0.055,
            0.008,
            5,
            6,
          ),
          dropMat,
        );
        drop.position.set(
          side * (0.28 + (i % 3) * 0.12),
          base.shoulderY + 0.16 + (i % 2) * 0.14,
          -0.2 - (i % 3) * 0.08,
        );
        base.bodyTilt.add(drop);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'bake_danuki': {
      // Plump cheerful Japanese raccoon-dog with woven conical bamboo kasa hat, cream belly, & plump striped tanuki tail!
      const strawMat = new THREE.MeshStandardMaterial({
        map: makeWovenStrawTexture(),
        roughness: 0.88,
        metalness: 0.02,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'tanuki',
          headScale: 1.08,
          torso: {
            height: 0.72,
            hipW: 0.76,
            waistW: 0.8,
            chestW: 0.76,
            shoulderW: 0.68,
            depthRatio: 0.92,
            hunchZ: 0.06,
            bellyBulge: 0.22,
          },
          armR: [0.095, 0.068],
          legR: [0.125, 0.08],
          legMat: mats.body,
          bootMat: mats.dark,
        },
        variant,
        mats,
      );

      // Round tanuki ears peeking beneath the wide conical woven straw hat!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'koala', 0.62, mats.body, mats.dark));
      }

      // Sculpted wide curved woven straw kasa hat (lathe profile so it curves gracefully!)
      const hatPts = [
        new THREE.Vector2(0.0, 0.34),
        new THREE.Vector2(0.18, 0.28),
        new THREE.Vector2(0.45, 0.16),
        new THREE.Vector2(0.72, 0.04),
        new THREE.Vector2(0.7, 0.01),
        new THREE.Vector2(0.24, 0.18),
      ];
      const hat = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 18), strawMat);
      hat.position.set(0, 0.14, -0.02);
      hat.rotation.x = -0.14;
      base.headGroup.add(hat);

      // Plump ringed striped raccoon-dog tail bobbing behind!
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.2, -base.torsoD * 0.56);
      const stripedMat = new THREE.MeshStandardMaterial({
        map: makeStripeFurTexture('#8b6246', '#261b14'),
        roughness: 0.82,
      });
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, 0.08, -0.34),
              new THREE.Vector3(0, 0.3, -0.64),
            ],
            0.12,
            0.09,
            9,
            8,
            { midBulge: 0.08 },
          ),
          stripedMat,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'bunyip': {
      // Heavy Australian billabong swamp monster with curved ivory tusks, shaggy aquatic mane, & powerful clawed arms!
      const base = buildAnatomicalBase(
        {
          headStyle: 'ape',
          headScale: 1.14,
          torso: {
            height: 0.96,
            hipW: 0.74,
            waistW: 0.7,
            chestW: 1.0,
            shoulderW: 1.12,
            depthRatio: 0.84,
            hunchZ: 0.16,
            bellyBulge: 0.12,
          },
          armR: [0.14, 0.095],
          legR: [0.15, 0.1],
          legMat: mats.body,
          clawed: true,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // Huge curved ivory boar/walrus tusks arching outward from lower jaw!
      for (const side of [-1, 1] as const) {
        const tuskPts = [
          new THREE.Vector3(side * 0.14, -0.1, 0.2),
          new THREE.Vector3(side * 0.34, -0.06, 0.28),
          new THREE.Vector3(side * 0.42, 0.16, 0.26),
        ];
        base.headGroup.add(new THREE.Mesh(createTaperedTube(tuskPts, 0.055, 0.008, 8, 6), mats.bone));
      }

      // Shaggy swamp-reed mane running down back of neck & shoulders
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.04, 0.38, 12, 0.26, mats.sec, 0.36);

      // Thick swamp otter-reptile tail
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.5);
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.08, -0.45),
              new THREE.Vector3(0, -0.02, -0.84),
            ],
            0.13,
            0.035,
            8,
            7,
            { flattenY: 0.65 },
          ),
          mats.body,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'ozark_howler': {
      // Massive bear-sized obsidian stalker with sweeping crimson-tipped bull horns & shaggy dark mane!
      const base = buildAnatomicalBase(
        {
          headStyle: 'feline',
          headScale: 1.16,
          torso: {
            height: 0.98,
            hipW: 0.76,
            waistW: 0.7,
            chestW: 1.06,
            shoulderW: 1.18,
            depthRatio: 0.82,
            hunchZ: 0.16,
          },
          armR: [0.148, 0.095],
          legR: [0.155, 0.1],
          legMat: mats.body,
          clawed: true,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // Sweeping wide curved bull horns with glowing crimson tips!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedHorn(side, 'bull_wide', 1.16, mats.bone, mats.acc));
        base.headGroup.add(buildSculptedEar(side, 'wolf', 0.88, mats.body, mats.sec));
      }
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.06, 0.42, 12, 0.28, mats.body, 0.34);

      return { root: base.root, wings, cape, tails };
    }

    case 'fenrir': {
      // Giant ice-grey Norse dire-wolf with fierce lupine head, frosted mane, bushy tail, & shattered frost-blue mythic chains!
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.16,
          torso: {
            height: 0.98,
            hipW: 0.66,
            waistW: 0.58,
            chestW: 1.0,
            shoulderW: 1.14,
            depthRatio: 0.8,
            hunchZ: 0.16,
          },
          armR: [0.14, 0.09],
          legR: [0.148, 0.09],
          legMat: mats.body,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'wolf', 1.18, mats.body, mats.sec));

        // Broken glowing Norse Gleipnir chains trailing dramatically from both shoulders!
        const chainGrp = new THREE.Group();
        chainGrp.position.set(side * 0.52, base.shoulderY, -0.18);
        for (let k = 0; k < 5; k++) {
          const link = new THREE.Mesh(
            new THREE.TorusGeometry(0.085, 0.024, 6, 10),
            mats.acc,
          );
          link.position.set(side * k * 0.06, -k * 0.13, -k * 0.1);
          link.rotation.y = k % 2 === 0 ? 0 : Math.PI / 2;
          chainGrp.add(link);
        }
        base.bodyTilt.add(chainGrp);
        tails.push(chainGrp);
      }

      addSculptedMane(base.bodyTilt, base.shoulderY + 0.05, 0.4, 14, 0.28, mats.sec, 0.34);

      // Thick frosted dire-wolf tail
      const wolfTail = new THREE.Group();
      wolfTail.position.set(0, 0.18, -base.torsoD * 0.5);
      wolfTail.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.04, -0.44),
              new THREE.Vector3(0, 0.18, -0.9),
            ],
            0.1,
            0.026,
            9,
            7,
            { midBulge: 0.08 },
          ),
          mats.sec,
        ),
      );
      base.bodyTilt.add(wolfTail);
      tails.push(wolfTail);

      return { root: base.root, wings, cape, tails };
    }

    case 'drop_bear': {
      // Muscular slate-grey Australian fanged koala bruiser in biker vest with big tufted koala ears!
      const base = buildAnatomicalBase(
        {
          headStyle: 'koala',
          headScale: 1.12,
          torso: {
            height: 0.9,
            hipW: 0.68,
            waistW: 0.64,
            chestW: 0.94,
            shoulderW: 1.04,
            depthRatio: 0.82,
            hunchZ: 0.12,
          },
          armR: [0.138, 0.092],
          legR: [0.142, 0.09],
          legMat: mats.body,
          vestTrim: true,
          clawed: true,
        },
        variant,
        mats,
      );

      // Iconic big cupped tufted koala ears!
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'koala', 1.18, mats.body, mats.sec));
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'manananggal': {
      // Fierce Philippine bat-winged vampire with gaunt fanged skull, long wild black hair, & HUGE crimson-veined bat wings!
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.64,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'vampire',
          headScale: 1.0,
          headMat: skinMat,
          torso: {
            height: 0.86,
            hipW: 0.5,
            waistW: 0.4,
            chestW: 0.64,
            shoulderW: 0.74,
            depthRatio: 0.68,
            hunchZ: 0.14,
          },
          torsoMat: mats.body,
          armR: [0.078, 0.05],
          legR: [0.095, 0.065],
          armMat: skinMat,
          handMat: skinMat,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Pointed vampire ears + long streaming windblown dark hair locks
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'vampire', 0.9, skinMat, mats.sec));
      }
      for (let i = -3; i <= 3; i++) {
        const lock = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(i * 0.06, 0.16, -0.1),
              new THREE.Vector3(i * 0.12, -0.02, -0.44),
              new THREE.Vector3(i * 0.18, -0.34, -0.82),
            ],
            0.056,
            0.008,
            7,
            5,
          ),
          mats.dark,
        );
        base.headGroup.add(lock);
      }

      // Huge scalloped crimson-veined leathery bat wings!
      for (const side of [-1, 1] as const) {
        const w = buildSculptedWing(side, 1.72, 1.38, 0x3b1224, 0xfb7185, 'bat');
        w.position.set(side * 0.22, base.shoulderY - 0.04, -0.22);
        base.bodyTilt.add(w);
        wings.push(w);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'namazu': {
      // Giant whiskered slate-blue Japanese earthshaker catfish with broad flat head, TWO long sweeping glowing golden barbels, dorsal fin, & tail fin!
      const base = buildAnatomicalBase(
        {
          headStyle: 'catfish',
          headScale: 1.14,
          torso: {
            height: 0.86,
            hipW: 0.68,
            waistW: 0.66,
            chestW: 0.84,
            shoulderW: 0.88,
            depthRatio: 0.82,
            hunchZ: 0.14,
            bellyBulge: 0.16,
          },
          armR: [0.105, 0.072],
          legR: [0.125, 0.08],
          legMat: mats.body,
          bootMat: mats.sec,
          forwardLean: 0.22,
        },
        variant,
        mats,
      );

      // TWO iconic long gracefully sweeping golden catfish barbels (whiskers)!
      const whiskerMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      });
      for (const side of [-1, 1] as const) {
        const wPts = [
          new THREE.Vector3(side * 0.24, -0.05, 0.28),
          new THREE.Vector3(side * 0.66, 0.12, 0.14),
          new THREE.Vector3(side * 0.88, 0.48, -0.16),
          new THREE.Vector3(side * 0.72, 0.78, -0.44),
        ];
        const whisker = new THREE.Mesh(createTaperedTube(wPts, 0.042, 0.008, 11, 6), whiskerMat);
        base.headGroup.add(whisker);
        tails.push(whisker);
      }

      // Swept dorsal catfish fin running along the back
      const dorsalShape = new THREE.Shape();
      dorsalShape.moveTo(0, 0);
      dorsalShape.quadraticCurveTo(0.28, 0.34, 0.46, 0.56);
      dorsalShape.quadraticCurveTo(0.18, 0.42, 0, 0.52);
      dorsalShape.closePath();
      const dorsal = new THREE.Mesh(
        new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }),
        mats.acc,
      );
      dorsal.rotation.y = Math.PI / 2;
      dorsal.position.set(-0.025, base.torsoCenterY - 0.02, -base.torsoD * 0.45);
      base.bodyTilt.add(dorsal);

      // Powerful sweeping catfish caudal tail fin
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.48);
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.06, -0.42),
              new THREE.Vector3(0, 0.04, -0.78),
            ],
            0.13,
            0.045,
            8,
            7,
          ),
          mats.body,
        ),
      );
      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0);
      finShape.lineTo(0.45, 0.36);
      finShape.quadraticCurveTo(0.24, 0, 0.45, -0.34);
      finShape.closePath();
      const caudal = new THREE.Mesh(
        new THREE.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: false }),
        mats.acc,
      );
      caudal.rotation.y = Math.PI / 2;
      caudal.position.set(-0.02, 0.04, -0.72);
      tailPivot.add(caudal);
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'blemmyes': {
      // COMPLETELY HEADLESS broad classical warrior with sculpted steel pauldrons & a full sculpted grimacing FACE directly on his broad torso!
      const base = buildAnatomicalBase(
        {
          headStyle: 'humanoid',
          headScale: 1.0,
          headless: true,
          torso: {
            height: 1.02,
            hipW: 0.68,
            waistW: 0.66,
            chestW: 1.08,
            shoulderW: 1.2,
            depthRatio: 0.78,
            hunchZ: 0.06,
          },
          armR: [0.145, 0.092],
          legR: [0.145, 0.095],
          pauldronMat: mats.metal,
          legMat: mats.leather,
        },
        variant,
        mats,
      );

      // Sculpted face embedded on BOTH front chest (+Z) AND stylized iron-rimmed emblem face on back (-Z) so it reads unmistakably from rear chase & showcase!
      for (const dir of [-1, 1] as const) {
        const zFace = dir * (base.torsoD * 0.51);
        for (const side of [-1, 1]) {
          // Sculpted furrowed brow ridge
          const brow = new THREE.Mesh(
            createTaperedTube(
              [
                new THREE.Vector3(side * 0.06, base.torsoCenterY + 0.24, zFace),
                new THREE.Vector3(side * 0.28, base.torsoCenterY + 0.3, zFace - dir * 0.03),
              ],
              0.042,
              0.025,
              5,
              6,
            ),
            mats.dark,
          );
          // Recessed socket + blazing golden eye
          const sock = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 6, 12), mats.dark);
          sock.position.set(side * 0.19, base.torsoCenterY + 0.17, zFace);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.072, 9, 8), mats.eye);
          eye.scale.set(1.15, 0.82, 0.45);
          eye.position.set(side * 0.19, base.torsoCenterY + 0.17, zFace + dir * 0.01);
          base.bodyTilt.add(brow, sock, eye);
        }

        // Sculpted nose bridge + curved fanged mouth
        const nose = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, base.torsoCenterY + 0.18, zFace),
              new THREE.Vector3(0, base.torsoCenterY + 0.02, zFace + dir * 0.08),
            ],
            0.038,
            0.052,
            5,
            6,
          ),
          mats.body,
        );
        const mouthCurve = [
          new THREE.Vector3(-0.24, base.torsoCenterY - 0.1, zFace - dir * 0.02),
          new THREE.Vector3(-0.1, base.torsoCenterY - 0.16, zFace + dir * 0.02),
          new THREE.Vector3(0.1, base.torsoCenterY - 0.16, zFace + dir * 0.02),
          new THREE.Vector3(0.24, base.torsoCenterY - 0.1, zFace - dir * 0.02),
        ];
        const mouth = new THREE.Mesh(createTaperedTube(mouthCurve, 0.045, 0.045, 8, 6), mats.bone);
        base.bodyTilt.add(nose, mouth);
      }

      // Armored collar straps across the flat headless shoulder crest
      const harness = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(-0.46, base.torsoH - 0.02, 0),
            new THREE.Vector3(0, base.torsoH + 0.04, 0),
            new THREE.Vector3(0.46, base.torsoH - 0.02, 0),
          ],
          0.06,
          0.06,
          7,
          6,
        ),
        mats.metal,
      );
      base.bodyTilt.add(harness);

      return { root: base.root, wings, cape, tails };
    }

    case 'pukwudgie': {
      // Compact slate-grey Wampanoag forest imp with pointed ears & dramatic curved sunburst fan of porcupine quills!
      const base = buildAnatomicalBase(
        {
          headStyle: 'imp',
          headScale: 1.06,
          torso: {
            height: 0.7,
            hipW: 0.56,
            waistW: 0.5,
            chestW: 0.66,
            shoulderW: 0.72,
            depthRatio: 0.76,
            hunchZ: 0.14,
          },
          armR: [0.082, 0.055],
          legR: [0.102, 0.068],
          legMat: mats.body,
          clawed: true,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'vampire', 1.1, mats.body, mats.sec));
      }

      // Lush radial sunburst of curved sharp ivory & lime porcupine quills from head & upper back!
      for (let i = 0; i < 15; i++) {
        const ang = (i / 14 - 0.5) * Math.PI * 1.18;
        const len = 0.68 + (i % 3) * 0.16;
        const qPts = [
          new THREE.Vector3(Math.sin(ang) * 0.2, base.shoulderY + 0.08, -0.14),
          new THREE.Vector3(Math.sin(ang) * (0.2 + len * 0.55), base.shoulderY + 0.08 + Math.cos(ang) * len * 0.55, -0.34),
          new THREE.Vector3(Math.sin(ang) * (0.2 + len), base.shoulderY + 0.08 + Math.cos(ang) * len, -0.52),
        ];
        base.bodyTilt.add(
          new THREE.Mesh(
            createTaperedTube(qPts, 0.036, 0.005, 6, 5),
            i % 3 === 0 ? mats.acc : mats.bone,
          ),
        );
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'catrina': {
      // Elegant skeletal Mexican Day-of-the-Dead sovereign: calavera skull, embroidered marigold/crimson gown, draped shawl, & HUGE ornate wide-brimmed hat!
      const dressMat = new THREE.MeshStandardMaterial({
        map: makeCatrinaDressTexture(),
        roughness: 0.62,
      });
      const roseMat = new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0x881337,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'human_skull',
          headScale: 1.0,
          headMat: mats.bone,
          torso: {
            height: 0.88,
            hipW: 0.6,
            waistW: 0.4,
            chestW: 0.66,
            shoulderW: 0.74,
            depthRatio: 0.68,
            hunchZ: 0.05,
          },
          torsoMat: dressMat,
          armR: [0.072, 0.044],
          legR: [0.095, 0.062],
          armMat: dressMat,
          handMat: mats.bone,
          legMat: dressMat,
        },
        variant,
        mats,
      );

      // Iconic HUGE curved wide-brimmed ornate Catrina hat with gold trim, marigold roses & sweeping feather plumes!
      const brimPts = [
        new THREE.Vector2(0.24, 0.12),
        new THREE.Vector2(0.55, 0.08),
        new THREE.Vector2(0.86, 0.02),
        new THREE.Vector2(0.92, -0.02),
        new THREE.Vector2(0.88, -0.05),
        new THREE.Vector2(0.24, 0.07),
      ];
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, 24), mats.dark);
      brim.position.set(0, 0.14, -0.02);
      brim.rotation.x = -0.14;
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.33, 0.24, 16),
        mats.dark,
      );
      crown.position.set(0, 0.32, -0.04);
      crown.rotation.x = -0.14;
      const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.89, 0.028, 7, 24), mats.acc);
      goldRim.rotation.x = Math.PI / 2 - 0.14;
      goldRim.position.set(0, 0.14, -0.02);
      base.headGroup.add(brim, crown, goldRim);

      // Sculpted marigold & crimson rose garland + sweeping ostrich plumes!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const flower = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.095, 0),
          i % 2 === 0 ? mats.acc : roseMat,
        );
        flower.position.set(Math.cos(a) * 0.36, 0.26, Math.sin(a) * 0.36 - 0.04);
        base.headGroup.add(flower);
      }
      for (const side of [-1, 1]) {
        const plume = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.26, 0.34, -0.16),
              new THREE.Vector3(side * 0.62, 0.56, -0.44),
              new THREE.Vector3(side * 0.82, 0.44, -0.78),
            ],
            0.068,
            0.01,
            8,
            5,
            { flattenY: 0.4 },
          ),
          side < 0 ? mats.acc : roseMat,
        );
        base.headGroup.add(plume);
      }

      // Embroidered ruffled shawl flowing behind
      const shawl = buildDrapedCape(0.76, 1.24, 0.96, dressMat, false);
      shawl.position.set(0, base.shoulderY + 0.04, -0.14);
      base.bodyTilt.add(shawl);
      cape = shawl;

      return { root: base.root, wings, cape, tails };
    }

    case 'harpy': {
      // Fierce violet-and-silver Greek storm-harpy with hooked beak, swept violet head feather crest, talons, & wide feathered wings!
      const base = buildAnatomicalBase(
        {
          headStyle: 'avian',
          headScale: 1.04,
          torso: {
            height: 0.86,
            hipW: 0.54,
            waistW: 0.44,
            chestW: 0.68,
            shoulderW: 0.78,
            depthRatio: 0.7,
            hunchZ: 0.16,
          },
          armR: [0.085, 0.056],
          legR: [0.105, 0.064],
          legMat: mats.body,
          handMat: mats.sec,
          bootMat: mats.sec,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      // Swept wild violet & pink head feather crest streaming back
      for (let i = -3; i <= 3; i++) {
        const plume = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(i * 0.055, 0.18, -0.04),
              new THREE.Vector3(i * 0.11, 0.34 - Math.abs(i) * 0.03, -0.32),
              new THREE.Vector3(i * 0.16, 0.24 - Math.abs(i) * 0.04, -0.62),
            ],
            0.052,
            0.008,
            7,
            5,
          ),
          i % 2 === 0 ? mats.acc : mats.body,
        );
        base.headGroup.add(plume);
      }

      // Wide layered violet & rose feathered wings!
      for (const side of [-1, 1] as const) {
        const w = buildSculptedWing(side, 1.56, 1.24, 0x6d28d9, 0xf472b6, 'feathered');
        w.position.set(side * 0.22, base.shoulderY - 0.02, -0.22);
        base.bodyTilt.add(w);
        wings.push(w);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'tzitzimitl': {
      // Towering Aztec skeletal celestial demon: bony skull, exposed ribs, gold obsidian armor, & huge radial Aztec sunburst headdress!
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.28,
        metalness: 0.78,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'human_skull',
          headScale: 1.06,
          headMat: mats.bone,
          torso: {
            height: 0.94,
            hipW: 0.58,
            waistW: 0.44,
            chestW: 0.76,
            shoulderW: 0.88,
            depthRatio: 0.7,
            hunchZ: 0.08,
            ribPinch: 0.85,
          },
          torsoMat: mats.body,
          armR: [0.085, 0.054],
          legR: [0.105, 0.068],
          armMat: mats.body,
          handMat: mats.bone,
          pauldronMat: goldMat,
          clawed: true,
        },
        variant,
        mats,
      );

      addExposedRibcage(base.bodyTilt, 0.22, 5, 0.68, 0.5, mats.bone, true);

      // Ornate Aztec gold neck pectoral collar
      const pectoral = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.068, 7, 16), goldMat);
      pectoral.rotation.x = Math.PI / 2;
      pectoral.position.set(0, base.shoulderY + 0.04, 0.02);
      base.bodyTilt.add(pectoral);

      // Magnificent radial sunburst Aztec feathered headdress of gold & crimson plumes!
      const headband = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 7, 16), goldMat);
      headband.rotation.x = Math.PI / 2;
      headband.position.set(0, 0.16, 0);
      base.headGroup.add(headband);

      for (let i = 0; i < 13; i++) {
        const a = (i / 12 - 0.5) * Math.PI * 1.24;
        const len = 0.66 + (i % 2) * 0.18;
        const rayPts = [
          new THREE.Vector3(Math.sin(a) * 0.2, 0.18 + Math.cos(a) * 0.16, -0.06),
          new THREE.Vector3(Math.sin(a) * (0.2 + len * 0.55), 0.18 + Math.cos(a) * (0.16 + len * 0.55), -0.14),
          new THREE.Vector3(Math.sin(a) * (0.2 + len), 0.18 + Math.cos(a) * (0.16 + len), -0.22),
        ];
        base.headGroup.add(
          new THREE.Mesh(
            createTaperedTube(rayPts, 0.055, 0.008, 6, 5, { flattenY: 0.45 }),
            i % 2 === 0 ? goldMat : mats.acc,
          ),
        );
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'aswang': {
      // Sleek forward-crouched Philippine vampire superbike rider with gaunt pale skull, swept pointed ears, & tattered blood-crimson cape!
      const paleMat = new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.62,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'vampire',
          headScale: 1.0,
          headMat: paleMat,
          torso: {
            height: 0.86,
            hipW: 0.54,
            waistW: 0.46,
            chestW: 0.72,
            shoulderW: 0.82,
            depthRatio: 0.7,
            hunchZ: 0.2,
          },
          torsoMat: mats.leather,
          armR: [0.088, 0.058],
          legR: [0.105, 0.068],
          armMat: mats.leather,
          handMat: paleMat,
          vestTrim: true,
          clawed: true,
          forwardLean: 0.34,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'vampire', 1.14, paleMat, mats.sec));
      }

      // Billowing tattered blood-crimson shadow cape!
      const bloodMat = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0x450a0a,
        emissiveIntensity: 0.32,
        roughness: 0.62,
      });
      const bloodCape = buildDrapedCape(0.78, 1.28, 1.12, bloodMat, true);
      bloodCape.position.set(0, base.shoulderY + 0.04, -0.14);
      base.bodyTilt.add(bloodCape);
      cape = bloodCape;

      return { root: base.root, wings, cape, tails };
    }

    case 'gevaudan': {
      // Hulking tiger-striped French wolf-hyena beast with striped fur coat, bristling black spine mane ridge, & striped tail!
      const stripeMat = new THREE.MeshStandardMaterial({
        map: makeStripeFurTexture('#8c6239', '#141210'),
        roughness: 0.78,
        metalness: 0.04,
      });
      const base = buildAnatomicalBase(
        {
          headStyle: 'canine',
          headScale: 1.14,
          headMat: stripeMat,
          torso: {
            height: 0.96,
            hipW: 0.68,
            waistW: 0.6,
            chestW: 0.98,
            shoulderW: 1.1,
            depthRatio: 0.8,
            hunchZ: 0.16,
          },
          torsoMat: stripeMat,
          armR: [0.138, 0.088],
          legR: [0.145, 0.09],
          armMat: stripeMat,
          legMat: stripeMat,
          clawed: true,
          forwardLean: 0.24,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'wolf', 1.08, stripeMat, mats.dark));
      }

      // Bristling black hyena-wolf dorsal mane ridge along neck & spine!
      for (let i = 0; i < 6; i++) {
        const ridge = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, base.torsoH - i * 0.13, -base.torsoD * 0.42),
              new THREE.Vector3(0, base.torsoH + 0.1 - i * 0.13, -base.torsoD * 0.76),
            ],
            0.072,
            0.01,
            5,
            5,
          ),
          mats.dark,
        );
        base.bodyTilt.add(ridge);
      }

      // Striped hyena-wolf tail
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.5);
      tailPivot.add(
        new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.05, -0.4),
              new THREE.Vector3(0, 0.14, -0.82),
            ],
            0.095,
            0.025,
            9,
            7,
            { midBulge: 0.06 },
          ),
          stripeMat,
        ),
      );
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    case 'chullachaqui': {
      // Agile Amazonian jungle faun spirit with pointed ears, wild vine-and-leaf crown, layered leaf mantle cape, & one mismatched cloven deer hoof!
      const base = buildAnatomicalBase(
        {
          headStyle: 'imp',
          headScale: 1.02,
          torso: {
            height: 0.78,
            hipW: 0.54,
            waistW: 0.46,
            chestW: 0.66,
            shoulderW: 0.74,
            depthRatio: 0.72,
            hunchZ: 0.12,
          },
          armR: [0.082, 0.054],
          legR: [0.1, 0.068],
          legMat: mats.body,
          bootMat: mats.dark,
          clawed: true,
        },
        variant,
        mats,
      );

      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedEar(side, 'vampire', 1.05, mats.body, mats.acc));
      }

      // Lush emerald jungle leaf-and-vine crown
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(Math.cos(a) * 0.18, 0.18, Math.sin(a) * 0.18),
              new THREE.Vector3(Math.cos(a) * 0.34, 0.42, Math.sin(a) * 0.34),
              new THREE.Vector3(Math.cos(a) * 0.46, 0.36, Math.sin(a) * 0.46),
            ],
            0.062,
            0.008,
            6,
            5,
            { flattenY: 0.38 },
          ),
          i % 2 === 0 ? mats.acc : mats.sec,
        );
        base.headGroup.add(leaf);
      }

      // Layered draped jungle foliage cape
      const leafCape = buildDrapedCape(0.76, 1.18, 0.92, mats.body, true);
      leafCape.position.set(0, base.shoulderY + 0.04, -0.14);
      base.bodyTilt.add(leafCape);
      cape = leafCape;

      return { root: base.root, wings, cape, tails };
    }

    case 'wendigo': {
      // SHOWSTOPPER: Tall emaciated frost-woods stalker with elongated bleached DEER SKULL,
      // massive organic curving multi-tine branching STAG ANTLERS, exposed ribcage & spinal vertebrae,
      // ragged dark fur shoulder mantle, and long gaunt clawed limbs! (ZERO spheres, boxes, or bars!)
      const hideMat = new THREE.MeshStandardMaterial({
        color: 0x333942,
        roughness: 0.84,
        metalness: 0.06,
      });
      const furPeltMat = new THREE.MeshStandardMaterial({
        color: 0x1e222a,
        roughness: 0.92,
        metalness: 0.02,
      });
      const skullMat = new THREE.MeshStandardMaterial({
        color: 0xebe3d2,
        roughness: 0.54,
        metalness: 0.06,
      });
      const frostTipMat = new THREE.MeshStandardMaterial({
        color: 0x99f6e4,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.55,
        roughness: 0.24,
        metalness: 0.25,
      });

      const base = buildAnatomicalBase(
        {
          headStyle: 'deer_skull',
          headScale: 1.12,
          headMat: skullMat,
          torso: {
            height: 1.0,
            hipW: 0.5,
            waistW: 0.38,
            chestW: 0.72,
            shoulderW: 0.86,
            depthRatio: 0.68,
            hunchZ: 0.2,
            ribPinch: 1.1,
          },
          torsoMat: hideMat,
          armR: [0.082, 0.048],
          legR: [0.1, 0.062],
          armMat: hideMat,
          handMat: skullMat,
          legMat: hideMat,
          bootMat: mats.dark,
          clawed: true,
          forwardLean: 0.26,
        },
        variant,
        mats,
      );

      // Exposed curved bleached ribcage & protruding jagged spinal vertebrae down hunched back!
      addExposedRibcage(base.bodyTilt, 0.24, 5, 0.7, 0.52, skullMat, true);

      // Ragged winter fur mantle draped over gaunt hunched shoulders
      addSculptedMane(base.bodyTilt, base.shoulderY + 0.04, 0.34, 12, 0.26, furPeltMat, 0.42);
      const tatteredPelt = buildDrapedCape(0.72, 0.96, 0.78, furPeltMat, true);
      tatteredPelt.position.set(0, base.shoulderY + 0.02, -0.16);
      base.bodyTilt.add(tatteredPelt);
      cape = tatteredPelt;

      // MASSIVE organic curved multi-tine branching stag antlers (ZERO cylinder bars!)
      for (const side of [-1, 1] as const) {
        base.headGroup.add(buildSculptedAntler(side, 1.16, skullMat, frostTipMat));
      }

      // Eerie tattered frost-mist tail wisps drifting from hunched hips
      if (!isBust) {
        const wisp = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(0, 0.16, -0.26),
              new THREE.Vector3(0.05, 0.02, -0.58),
              new THREE.Vector3(-0.04, -0.14, -0.88),
            ],
            0.055,
            0.008,
            7,
            5,
          ),
          frostTipMat,
        );
        base.bodyTilt.add(wisp);
        tails.push(wisp);
      }

      return { root: base.root, wings, cape, tails };
    }

    case 'the_demon': {
      // BOSS CHASE REWARD RIDER: Towering obsidian-and-crimson Demon Sovereign matching MonsterArtwork.tsx!
      // Sculpted horned demon skull, blazing orange flame crest, sweeping gold-rimmed obsidian horns,
      // spiked obsidian armor pauldrons, sculpted crimson muscle torso, scalloped hellfire bat wings, & barbed demon tail!
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x16050a,
        roughness: 0.32,
        metalness: 0.76,
      });
      const demonSkinMat = new THREE.MeshStandardMaterial({
        color: 0x5c0c1c,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.42,
        roughness: 0.44,
        metalness: 0.24,
      });
      const goldHornMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xff5412,
        emissiveIntensity: 0.4,
        roughness: 0.28,
        metalness: 0.56,
      });

      const base = buildAnatomicalBase(
        {
          headStyle: 'goat_demon',
          headScale: 1.16,
          headMat: demonSkinMat,
          torso: {
            height: 1.0,
            hipW: 0.64,
            waistW: 0.54,
            chestW: 0.98,
            shoulderW: 1.14,
            depthRatio: 0.76,
            hunchZ: 0.14,
          },
          torsoMat: obsidianMat,
          armR: [0.135, 0.086],
          legR: [0.14, 0.09],
          armMat: demonSkinMat,
          handMat: obsidianMat,
          legMat: obsidianMat,
          pauldronMat: obsidianMat,
          clawed: true,
          forwardLean: 0.2,
        },
        variant,
        mats,
      );

      // Spiked obsidian-and-hellfire shoulder blades + glowing crimson spine ridge
      for (const side of [-1, 1] as const) {
        const spike = new THREE.Mesh(
          createTaperedTube(
            [
              new THREE.Vector3(side * 0.48, base.shoulderY + 0.04, -0.02),
              new THREE.Vector3(side * 0.72, base.shoulderY + 0.28, -0.12),
            ],
            0.075,
            0.01,
            6,
            6,
          ),
          mats.acc,
        );
        base.bodyTilt.add(spike);

        // Sweeping obsidian-and-gold curved demon horns!
        base.headGroup.add(buildSculptedHorn(side, 'demon_sweep', 1.24, obsidianMat, goldHornMat));
      }

      // Blazing orange-gold flame crown crest between the horns (exact match to card art!)
      const crownFlame = new THREE.Mesh(
        createTaperedTube(
          [
            new THREE.Vector3(0, 0.22, 0.04),
            new THREE.Vector3(0, 0.48, -0.04),
            new THREE.Vector3(0, 0.72, -0.14),
          ],
          0.11,
          0.008,
          7,
          6,
        ),
        new THREE.MeshBasicMaterial({ color: 0xff5412 }),
      );
      base.headGroup.add(crownFlame);

      // Scalloped hellfire bat-demon wings!
      for (const side of [-1, 1] as const) {
        const w = buildSculptedWing(side, 1.72, 1.38, 0x2b0711, 0xff2a54, 'demon');
        w.position.set(side * 0.26, base.shoulderY - 0.02, -0.24);
        base.bodyTilt.add(w);
        wings.push(w);
      }

      // Sinuous barbed spade-tipped demon tail!
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.16, -base.torsoD * 0.5);
      const tPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.16, 0.06, -0.45),
        new THREE.Vector3(-0.14, 0.34, -0.84),
        new THREE.Vector3(0.08, 0.66, -1.04),
      ];
      tailPivot.add(new THREE.Mesh(createTaperedTube(tPts, 0.085, 0.022, 11, 7), demonSkinMat));
      const spadeShape = new THREE.Shape();
      spadeShape.moveTo(0, 0.24);
      spadeShape.lineTo(0.14, -0.06);
      spadeShape.lineTo(0, 0.02);
      spadeShape.lineTo(-0.14, -0.06);
      spadeShape.closePath();
      const spadeTip = new THREE.Mesh(
        new THREE.ExtrudeGeometry(spadeShape, { depth: 0.04, bevelEnabled: false }),
        goldHornMat,
      );
      spadeTip.position.copy(tPts[3]);
      spadeTip.rotation.x = -0.6;
      tailPivot.add(spadeTip);
      base.bodyTilt.add(tailPivot);
      tails.push(tailPivot);

      return { root: base.root, wings, cape, tails };
    }

    default:
      return null;
  }
}
