import * as THREE from 'three';
import {
  CONFORMAL_FUNNEL_CONSTANTS,
  buildConformalFunnelData,
  type ConformalFunnelData,
} from '@/physics';
import {
  CONFORMAL_FUNNEL_FRAGMENT,
  CONFORMAL_FUNNEL_VERTEX,
} from '@/shaders/optical-manifold.glsl';

const RADIAL_RINGS = 192;
const ANGULAR_SEGMENTS = 160;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Full 360-deg Distorted Polar Conformal Funnel:
 * - Concept: start with a flat 360-deg polar grid (concentric circles R_k = k * Delta_R + 24 radial spokes),
 *   then distort its center downward by the Einstein-SdS conformal potential Y(R; chi).
 * - Outside the horizon (R > R_H): flat polar cells expand 1:1 with the dashed brass horizon ring H (k = 3).
 * - Inside the black hole (R < R_H): every polar cell stretches progressively longer down the vertical funnel wall
 *   (sqrt(1 + (dY/dR)^2) -> infinity), transitioning to dashed ellipsis lines approaching the singularity dot S.
 * - Two-pass architectural translucency (BackSide interior pass + FrontSide crisp pass on ONE shared geometry)
 *   gives clear 3D depth perception and unobstructed visibility of S from every orbit angle, with ZERO cutaway
 *   and ZERO model-merging snap at chi -> 1!
 */
export class ConformalFunnelMesh {
  public readonly group = new THREE.Group();

  private readonly manifoldGeo: THREE.BufferGeometry;
  private readonly backMat: THREE.ShaderMaterial;
  private readonly frontMat: THREE.ShaderMaterial;
  private readonly backMesh: THREE.Mesh;
  private readonly frontMesh: THREE.Mesh;

  private readonly singularityGroup = new THREE.Group();
  private readonly singularityDotGeo: THREE.SphereGeometry;
  private readonly singularityDotMat: THREE.MeshBasicMaterial;
  private readonly singularityDotMesh: THREE.Mesh;
  private readonly singularityRingGeo: THREE.RingGeometry;
  private readonly singularityRingMat: THREE.MeshBasicMaterial;
  private readonly singularityRingMesh: THREE.Mesh;
  private readonly ellipsisDotGeo: THREE.SphereGeometry;
  private readonly ellipsisDotMat: THREE.MeshBasicMaterial;
  private readonly ellipsisDots: THREE.Mesh[] = [];

  private readonly singularityWorldPos = new THREE.Vector3(0, -6, 0);
  private readonly horizonRimWorldPos = new THREE.Vector3(2.6, 0, 0);
  private latestData: ConformalFunnelData;

  constructor(initialChi: number) {
    this.group.name = 'ConformalFunnelMesh';
    this.latestData = buildConformalFunnelData(initialChi, RADIAL_RINGS);

    // 1. Single Shared 360-deg Polar Manifold Geometry
    const vertCount = RADIAL_RINGS * (ANGULAR_SEGMENTS + 1);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < RADIAL_RINGS; i++) {
      const v = i / (RADIAL_RINGS - 1);
      for (let j = 0; j <= ANGULAR_SEGMENTS; j++) {
        const u = j / ANGULAR_SEGMENTS;
        const idx = i * (ANGULAR_SEGMENTS + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    for (let i = 0; i < RADIAL_RINGS - 1; i++) {
      for (let j = 0; j < ANGULAR_SEGMENTS; j++) {
        const a = i * (ANGULAR_SEGMENTS + 1) + j;
        const b = (i + 1) * (ANGULAR_SEGMENTS + 1) + j;
        const c = (i + 1) * (ANGULAR_SEGMENTS + 1) + (j + 1);
        const d = i * (ANGULAR_SEGMENTS + 1) + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    this.manifoldGeo = new THREE.BufferGeometry();
    this.manifoldGeo.setIndex(indices);
    this.manifoldGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3),
    );
    this.manifoldGeo.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3),
    );
    this.manifoldGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.manifoldGeo.setAttribute('aRadius', new THREE.BufferAttribute(new Float32Array(vertCount), 1));
    this.manifoldGeo.setAttribute(
      'aArcLength',
      new THREE.BufferAttribute(new Float32Array(vertCount), 1),
    );
    this.manifoldGeo.setAttribute(
      'aWallStretch',
      new THREE.BufferAttribute(new Float32Array(vertCount), 1),
    );

    const makeMaterial = (
      side: THREE.Side,
      surfAlpha: number,
      lineAlpha: number,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        side,
        transparent: true,
        depthWrite: false,
        vertexShader: CONFORMAL_FUNNEL_VERTEX,
        fragmentShader: CONFORMAL_FUNNEL_FRAGMENT,
        uniforms: {
          uChi: { value: initialChi },
          uKappaHat: { value: this.latestData.kappaHat },
          uHorizonR: { value: this.latestData.horizonRadiusRs },
          uRingStepOuter: { value: this.latestData.ringStepOuterRs },
          uRingSubBlend: { value: this.latestData.ringSubBlend },
          uDashStartRatio: { value: CONFORMAL_FUNNEL_CONSTANTS.DASH_START_RATIO },
          uPassSurfaceAlpha: { value: surfAlpha },
          uPassLineAlpha: { value: lineAlpha },
          uFogStartR: { value: 18.0 },
          uFogScaleR: { value: 22.0 },
        },
      });

    // Pass 1: BackSide (outer throat wall & underside, cleanly legible from Profile & underneath views)
    this.backMat = makeMaterial(THREE.BackSide, 0.34, 0.58);
    this.backMesh = new THREE.Mesh(this.manifoldGeo, this.backMat);
    this.backMesh.renderOrder = 1;

    // Pass 2: FrontSide (crisp top polar surface & inner throat cavity)
    this.frontMat = makeMaterial(THREE.FrontSide, 0.56, 0.96);
    this.frontMesh = new THREE.Mesh(this.manifoldGeo, this.frontMat);
    this.frontMesh.renderOrder = 2;

    this.group.add(this.backMesh, this.frontMesh);

    // 2. Singularity Point Dot "S" + 3 Vertical Ellipsis Continuation Dots (representing -> -infinity)
    this.singularityDotGeo = new THREE.SphereGeometry(0.115, 20, 16);
    this.singularityDotMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f6e5c0'),
      transparent: true,
      opacity: 0.98,
    });
    this.singularityDotMesh = new THREE.Mesh(this.singularityDotGeo, this.singularityDotMat);
    this.singularityDotMesh.renderOrder = 4;
    this.singularityGroup.add(this.singularityDotMesh);

    this.singularityRingGeo = new THREE.RingGeometry(0.19, 0.23, 32);
    this.singularityRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e8b85c'),
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    this.singularityRingMesh = new THREE.Mesh(this.singularityRingGeo, this.singularityRingMat);
    this.singularityRingMesh.renderOrder = 4;
    this.singularityGroup.add(this.singularityRingMesh);

    this.ellipsisDotGeo = new THREE.SphereGeometry(0.048, 12, 10);
    this.ellipsisDotMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#d7dceb'),
      transparent: true,
      opacity: 0.86,
    });
    for (let k = 0; k < 3; k++) {
      const dot = new THREE.Mesh(this.ellipsisDotGeo, this.ellipsisDotMat);
      dot.renderOrder = 4;
      this.ellipsisDots.push(dot);
      this.singularityGroup.add(dot);
    }
    this.group.add(this.singularityGroup);

    this.updateGeometry(initialChi);
  }

  public updateGeometry(chi: number): ConformalFunnelData {
    this.latestData = buildConformalFunnelData(chi, RADIAL_RINGS);
    const {
      rings,
      horizonRadiusRs,
      ringStepOuterRs,
      ringSubBlend,
      kappaHat,
      apexY,
      isConverged,
    } = this.latestData;

    const posAttr = this.manifoldGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = this.manifoldGeo.getAttribute('normal') as THREE.BufferAttribute;
    const radAttr = this.manifoldGeo.getAttribute('aRadius') as THREE.BufferAttribute;
    const arcAttr = this.manifoldGeo.getAttribute('aArcLength') as THREE.BufferAttribute;
    const stretchAttr = this.manifoldGeo.getAttribute('aWallStretch') as THREE.BufferAttribute;

    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const radArr = radAttr.array as Float32Array;
    const arcArr = arcAttr.array as Float32Array;
    const stretchArr = stretchAttr.array as Float32Array;

    for (let i = 0; i < RADIAL_RINGS; i++) {
      const ring = rings[i]!;
      for (let j = 0; j <= ANGULAR_SEGMENTS; j++) {
        const phi = (j / ANGULAR_SEGMENTS) * Math.PI * 2;
        const cP = Math.cos(phi);
        const sP = Math.sin(phi);
        const idx = i * (ANGULAR_SEGMENTS + 1) + j;
        const i3 = idx * 3;

        posArr[i3] = ring.radius * cP;
        posArr[i3 + 1] = ring.height;
        posArr[i3 + 2] = ring.radius * sP;

        normArr[i3] = ring.normalR * cP;
        normArr[i3 + 1] = ring.normalY;
        normArr[i3 + 2] = ring.normalR * sP;

        radArr[idx] = ring.radius;
        arcArr[idx] = ring.arcLength;
        stretchArr[idx] = ring.wallStretch;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    radAttr.needsUpdate = true;
    arcAttr.needsUpdate = true;
    stretchAttr.needsUpdate = true;
    this.manifoldGeo.computeBoundingSphere();

    // Position Singularity Dot "S" & Vertical Ellipsis Ticks beneath the dashed throat apex
    // Smoothly contracts all the way into Y -> 0 as kappa_hat -> 0 (chi -> 0.9999 without abrupt cut!)
    const ellipScale = Math.pow(Math.max(0, kappaHat), 0.7);
    const sVis = smoothstep(0.004, 0.055, kappaHat);
    const sDrop = 1.38 * ellipScale;
    const sY = apexY - sDrop;
    this.singularityWorldPos.set(0, isConverged ? 0 : sY, 0);
    this.horizonRimWorldPos.set(
      Number.isFinite(horizonRadiusRs) ? Math.min(horizonRadiusRs, 22) : 0,
      0,
      0,
    );

    this.singularityGroup.visible = sVis > 0.01;
    this.singularityDotMesh.position.set(0, sY, 0);
    this.singularityRingMesh.position.set(0, sY, 0);
    this.singularityDotMat.opacity = 0.98 * sVis;
    this.singularityRingMat.opacity = 0.84 * sVis;
    this.ellipsisDotMat.opacity = 0.86 * sVis;

    for (let k = 0; k < this.ellipsisDots.length; k++) {
      const frac = (k + 1) / 4;
      const dot = this.ellipsisDots[k]!;
      dot.position.set(0, apexY - frac * sDrop, 0);
      dot.scale.setScalar(Math.max(0.001, ellipScale));
    }

    const rHUniform = Number.isFinite(horizonRadiusRs) ? horizonRadiusRs : 1e6;
    for (const mat of [this.backMat, this.frontMat]) {
      const u = mat.uniforms;
      u.uChi!.value = chi;
      u.uKappaHat!.value = kappaHat;
      u.uHorizonR!.value = rHUniform;
      u.uRingStepOuter!.value = ringStepOuterRs;
      u.uRingSubBlend!.value = ringSubBlend;
    }

    return this.latestData;
  }

  /** Keep the hairline brass halo around singularity S facing the camera cleanly. */
  public orientBillboards(camera: THREE.Camera): void {
    this.singularityRingMesh.quaternion.copy(camera.quaternion);
  }

  public getSingularityWorldPos(): THREE.Vector3 {
    return this.singularityWorldPos;
  }

  public getHorizonRimWorldPos(): THREE.Vector3 {
    return this.horizonRimWorldPos;
  }

  public getData(): ConformalFunnelData {
    return this.latestData;
  }

  public getFogParams(): { startR: number; scaleR: number; startY: number; scaleY: number } {
    return { startR: 18.0, scaleR: 22.0, startY: 28.0, scaleY: 22.0 };
  }

  public dispose(): void {
    this.manifoldGeo.dispose();
    this.backMat.dispose();
    this.frontMat.dispose();
    this.singularityDotGeo.dispose();
    this.singularityDotMat.dispose();
    this.singularityRingGeo.dispose();
    this.singularityRingMat.dispose();
    this.ellipsisDotGeo.dispose();
    this.ellipsisDotMat.dispose();
  }
}
