import * as THREE from 'three';
import {
  OPTICAL_LAPSE_CONSTANTS,
  buildOpticalLapseManifoldData,
  solveHorizons,
  type OpticalLapseManifoldData,
} from '@/physics';
import {
  CUTAWAY_RIBBON_FRAGMENT,
  CUTAWAY_RIBBON_VERTEX,
  GR_MANIFOLD_FRAGMENT,
  GR_MANIFOLD_VERTEX,
  HORIZON_BASE_FRAGMENT,
  HORIZON_BASE_VERTEX,
} from '@/shaders/opticalManifold.glsl';

const HALF_RINGS = 96;
const TOTAL_RINGS = HALF_RINGS * 2 + 1;
const ANGULAR_SEGMENTS = 128;
const RIBBON_HALF_W = 0.032;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Exact Analytical Schwarzschild-de Sitter Optical-Lapse Manifold (180-deg cutaway on Z = 0):
 *   R(u; chi) = R_opt(u; chi) = u / sqrt(f(u; chi))
 *   Y(u; chi) = H_0 * sqrt(f(u; chi)) = H_0 * (d tau / dt)
 *
 * Paired with the exact trapped horizon plane Y = 0 (sqrt(max(0, f)) === 0):
 * - At chi = 0: infinite horizontal upper exterior sheet (Y -> H_0) curves smoothly through the narrow
 *   circular photon-sphere mouth (R = 2.598 r_s) into an infinite horizontal lower optical flare (Y -> 0, R -> inf).
 * - As chi -> 1: b_crit(chi) -> inf and Y_max = H_0 * sqrt(1 - chi^(2/3)) -> 0, settling the entire surface
 *   smoothly and completely flat onto the single infinite horizontal horizon plane Y === 0!
 */
export class OpticalLapseMesh {
  public readonly group = new THREE.Group();

  private readonly manifoldGeo: THREE.BufferGeometry;
  private readonly manifoldMat: THREE.ShaderMaterial;
  private readonly manifoldMesh: THREE.Mesh;

  private readonly baseGeo: THREE.BufferGeometry;
  private readonly baseMat: THREE.ShaderMaterial;
  private readonly baseMesh: THREE.Mesh;

  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbonMesh: THREE.Mesh;

  private latestData: OpticalLapseManifoldData;

  constructor(initialChi: number) {
    this.group.name = 'OpticalLapseMesh';
    this.latestData = buildOpticalLapseManifoldData(initialChi, HALF_RINGS);

    // 1. Primary Exact Curved Manifold M(chi) (180-deg cutaway Z <= 0)
    const count = TOTAL_RINGS * (ANGULAR_SEGMENTS + 1);
    const uvs = new Float32Array(count * 2);
    const indices: number[] = [];

    for (let i = 0; i < TOTAL_RINGS; i++) {
      const v = i / (TOTAL_RINGS - 1);
      for (let j = 0; j <= ANGULAR_SEGMENTS; j++) {
        const u = j / ANGULAR_SEGMENTS;
        const idx = i * (ANGULAR_SEGMENTS + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    for (let i = 0; i < TOTAL_RINGS - 1; i++) {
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
    this.manifoldGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.manifoldGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.manifoldGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.manifoldGeo.setAttribute('aPhysicalU', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.manifoldGeo.setAttribute('aLapseF', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.manifoldGeo.setAttribute('aCoordDist', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.manifoldGeo.setAttribute('aIsHyperbolic', new THREE.BufferAttribute(new Float32Array(count), 1));

    this.manifoldMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      vertexShader: GR_MANIFOLD_VERTEX,
      fragmentShader: GR_MANIFOLD_FRAGMENT,
      uniforms: {
        uChi: { value: initialChi },
        uObsU: { value: 10 },
        uUEq: { value: 1e6 },
        uUBH: { value: 1 },
        uUCosmo: { value: 1e6 },
        uUE1: { value: 1.125 },
        uUE2: { value: 1e6 },
        uMode: { value: 0 },
        uIsKS: { value: 0 },
        uSurfaceAlpha: { value: 1.0 },
        uFogStartR: { value: 24.0 },
        uFogScaleR: { value: 34.0 },
        uFogStartY: { value: 24.0 },
        uFogScaleY: { value: 20.0 },
      },
    });
    this.manifoldMesh = new THREE.Mesh(this.manifoldGeo, this.manifoldMat);
    this.group.add(this.manifoldMesh);

    // 2. Exact Horizon Base Plane Y = 0 (sqrt(max(0, f)) === 0) spanning R in [0, 135]
    const farR = OPTICAL_LAPSE_CONSTANTS.FAR_RADIUS_RS;
    this.baseGeo = new THREE.PlaneGeometry(farR * 2, farR * 2, 1, 1);
    this.baseGeo.rotateX(-Math.PI * 0.5);
    this.baseMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      vertexShader: HORIZON_BASE_VERTEX,
      fragmentShader: HORIZON_BASE_FRAGMENT,
      uniforms: {
        uFrontAlpha: { value: 0.0 },
        uMouthR: { value: 2.598 },
        uChi: { value: initialChi },
        uFogStartR: { value: 24.0 },
        uFogScaleR: { value: 34.0 },
      },
    });
    this.baseMesh = new THREE.Mesh(this.baseGeo, this.baseMat);
    this.baseMesh.position.y = -0.025;
    this.group.add(this.baseMesh);

    // 3. Razor-Sharp Z = 0 White Alabaster Cross-Section Silhouette Ribbon
    this.ribbonGeo = this.allocateRibbonGeometry();
    this.ribbonMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: CUTAWAY_RIBBON_VERTEX,
      fragmentShader: CUTAWAY_RIBBON_FRAGMENT,
      uniforms: {
        uSurfaceAlpha: { value: 1.0 },
        uFogStartR: { value: 24.0 },
        uFogScaleR: { value: 34.0 },
        uFogStartY: { value: 24.0 },
        uFogScaleY: { value: 20.0 },
      },
    });
    this.ribbonMesh = new THREE.Mesh(this.ribbonGeo, this.ribbonMat);
    this.ribbonMesh.renderOrder = 3;
    this.group.add(this.ribbonMesh);

    this.updateGeometry(initialChi, 10);
  }

  private allocateRibbonGeometry(): THREE.BufferGeometry {
    // 2 curved profiles (left -X, right +X) + 1 straight Z=0 horizon baseline across [-farR, +farR]
    const curvePts = TOTAL_RINGS;
    const basePts = 96;
    const totalPts = curvePts * 2 + basePts;
    const totalVerts = totalPts * 2;
    const ribbonV = new Float32Array(totalVerts);
    const indices: number[] = [];

    const addStrip = (startPt: number, ptCount: number): void => {
      for (let i = 0; i < ptCount; i++) {
        const v0 = (startPt + i) * 2;
        ribbonV[v0] = 0;
        ribbonV[v0 + 1] = 1;
      }
      for (let i = 0; i < ptCount - 1; i++) {
        const a = (startPt + i) * 2;
        const b = a + 1;
        const c = a + 3;
        const d = a + 2;
        indices.push(a, b, d, b, c, d);
      }
    };

    addStrip(0, curvePts);
    addStrip(curvePts, curvePts);
    addStrip(curvePts * 2, basePts);

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3));
    geo.setAttribute('aRibbonV', new THREE.BufferAttribute(ribbonV, 1));
    return geo;
  }

  public updateGeometry(chi: number, uObs: number): OpticalLapseManifoldData {
    this.latestData = buildOpticalLapseManifoldData(chi, HALF_RINGS);
    const { rings, isFlatConverged, mouthRadiusRs, uEq } = this.latestData;

    const surfaceAlpha = isFlatConverged ? 0.0 : 1.0 - smoothstep(0.985, 0.999, chi);
    const frontAlpha = smoothstep(0.92, 0.996, chi);

    const posAttr = this.manifoldGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = this.manifoldGeo.getAttribute('normal') as THREE.BufferAttribute;
    const uAttr = this.manifoldGeo.getAttribute('aPhysicalU') as THREE.BufferAttribute;
    const fAttr = this.manifoldGeo.getAttribute('aLapseF') as THREE.BufferAttribute;
    const distAttr = this.manifoldGeo.getAttribute('aCoordDist') as THREE.BufferAttribute;

    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const uArr = uAttr.array as Float32Array;
    const fArr = fAttr.array as Float32Array;
    const distArr = distAttr.array as Float32Array;

    for (let i = 0; i < TOTAL_RINGS; i++) {
      const ring = rings[i]!;
      for (let j = 0; j <= ANGULAR_SEGMENTS; j++) {
        const phi = Math.PI + (j / ANGULAR_SEGMENTS) * Math.PI; // Z <= 0 exact 180-deg cutaway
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

        uArr[idx] = ring.u;
        fArr[idx] = ring.lapseF;
        distArr[idx] = ring.rStarHat;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    uAttr.needsUpdate = true;
    fAttr.needsUpdate = true;
    distAttr.needsUpdate = true;
    this.manifoldGeo.computeBoundingSphere();

    // Update Z = 0 alabaster silhouette ribbons
    const ribPos = this.ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
    const ribArr = ribPos.array as Float32Array;
    const zRib = 0.02;

    for (let i = 0; i < TOTAL_RINGS; i++) {
      const ring = rings[i]!;
      // Left profile (-X)
      const l0 = i * 2 * 3;
      const l1 = (i * 2 + 1) * 3;
      ribArr[l0] = -ring.radius - -ring.normalR * RIBBON_HALF_W;
      ribArr[l0 + 1] = ring.height - ring.normalY * RIBBON_HALF_W;
      ribArr[l0 + 2] = zRib;
      ribArr[l1] = -ring.radius + -ring.normalR * RIBBON_HALF_W;
      ribArr[l1 + 1] = ring.height + ring.normalY * RIBBON_HALF_W;
      ribArr[l1 + 2] = zRib;

      // Right profile (+X)
      const rIdx = TOTAL_RINGS + i;
      const r0 = rIdx * 2 * 3;
      const r1 = (rIdx * 2 + 1) * 3;
      ribArr[r0] = ring.radius - ring.normalR * RIBBON_HALF_W;
      ribArr[r0 + 1] = ring.height - ring.normalY * RIBBON_HALF_W;
      ribArr[r0 + 2] = zRib;
      ribArr[r1] = ring.radius + ring.normalR * RIBBON_HALF_W;
      ribArr[r1 + 1] = ring.height + ring.normalY * RIBBON_HALF_W;
      ribArr[r1 + 2] = zRib;
    }

    // Horizon baseline on Z = 0 (cleanly hides as front plane unfolds to 360 deg at chi -> 1)
    const baseStart = TOTAL_RINGS * 2;
    const basePts = 96;
    const farR = OPTICAL_LAPSE_CONSTANTS.FAR_RADIUS_RS;
    const baseRibY = -0.015;
    for (let i = 0; i < basePts; i++) {
      const x = -farR + (i / (basePts - 1)) * (2 * farR);
      const b0 = (baseStart + i) * 2 * 3;
      const b1 = ((baseStart + i) * 2 + 1) * 3;
      ribArr[b0] = x;
      ribArr[b0 + 1] = baseRibY - RIBBON_HALF_W * 0.75;
      ribArr[b0 + 2] = zRib;
      ribArr[b1] = x;
      ribArr[b1 + 1] = baseRibY + RIBBON_HALF_W * 0.75;
      ribArr[b1 + 2] = zRib;
    }
    ribPos.needsUpdate = true;
    this.ribbonGeo.computeBoundingSphere();

    // Gently lift base plane to exact Y = 0 as curved surface settles onto it
    this.baseMesh.position.y = -0.025 * (1 - frontAlpha);

    const { uBH, uCosmo } = solveHorizons(Math.min(chi, 1));
    const u = this.manifoldMat.uniforms;
    u.uChi!.value = chi;
    u.uObsU!.value = uObs;
    u.uUEq!.value = Number.isFinite(uEq) ? uEq : 1e6;
    u.uUBH!.value = uBH;
    u.uUCosmo!.value = Number.isFinite(uCosmo) ? uCosmo : 1e6;
    u.uSurfaceAlpha!.value = surfaceAlpha;

    const bu = this.baseMat.uniforms;
    bu.uFrontAlpha!.value = frontAlpha;
    bu.uMouthR!.value = Number.isFinite(mouthRadiusRs) ? mouthRadiusRs : 1e6;
    bu.uChi!.value = chi;

    this.ribbonMat.uniforms.uSurfaceAlpha!.value = surfaceAlpha;

    return this.latestData;
  }

  public getData(): OpticalLapseManifoldData {
    return this.latestData;
  }

  public getFogParams(): { startR: number; scaleR: number; startY: number; scaleY: number } {
    return { startR: 24.0, scaleR: 34.0, startY: 24.0, scaleY: 20.0 };
  }

  public dispose(): void {
    this.manifoldGeo.dispose();
    this.manifoldMat.dispose();
    this.baseGeo.dispose();
    this.baseMat.dispose();
    this.ribbonGeo.dispose();
    this.ribbonMat.dispose();
  }
}
