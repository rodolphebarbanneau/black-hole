import * as THREE from 'three';
import {
  buildOpticalTrumpetData,
  solveHorizons,
  type OpticalTrumpetData,
} from '@/physics';
import {
  CUTAWAY_RIBBON_FRAGMENT,
  CUTAWAY_RIBBON_VERTEX,
  GR_MANIFOLD_FRAGMENT,
  GR_MANIFOLD_VERTEX,
} from '@/shaders/optical-manifold.glsl';

const HALF_RINGS = 112;
const TOTAL_RINGS = HALF_RINGS * 2 + 1;
const ANGULAR_SEGMENTS = 128;
const FLARE_RATIO = 18.0; // Reaches R_vis ~ 46-75 -> dissolves 100% into #050507 fog with zero rim!
const RIBBON_HALF_W = 0.026;

/**
 * Exact Abramowicz E^3 / E^{2,1} Optical Metric Isometric Embedding (180-deg cutaway on Z = 0):
 * - Singularity-free hyperbolic parametrization (rho, phi) across all chi in [0, 1] (including exact Nariai H^2 catenoid!).
 * - Switches cleanly to the exact Kantowski-Sachs homogeneous flat cylinder for chi > 1.002.
 * - Crisp Z = 0 alabaster cutaway silhouette ribbon fading identically with #050507 radial/vertical fog.
 * - Zero floating 360-deg wire hoops, zero fake heuristic slabs.
 */
export class OpticalTrumpetMesh {
  public readonly group = new THREE.Group();

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbonMesh: THREE.Mesh;

  private latestData: OpticalTrumpetData;

  constructor(initialChi: number) {
    this.group.name = 'OpticalTrumpetMesh';
    this.latestData = buildOpticalTrumpetData(initialChi, HALF_RINGS, FLARE_RATIO);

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

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setIndex(indices);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setAttribute('aPhysicalU', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.geometry.setAttribute('aLapseF', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.geometry.setAttribute('aCoordDist', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.geometry.setAttribute('aIsHyperbolic', new THREE.BufferAttribute(new Float32Array(count), 1));

    this.material = new THREE.ShaderMaterial({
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
        uUE1: { value: this.latestData.uE1 },
        uUE2: { value: Number.isFinite(this.latestData.uE2) ? this.latestData.uE2 : 1e6 },
        uMode: { value: 1 },
        uIsKS: { value: 0 },
        uSurfaceAlpha: { value: 1.0 },
        uFogStartR: { value: 11.0 },
        uFogScaleR: { value: 11.5 },
        uFogStartY: { value: 8.5 },
        uFogScaleY: { value: 9.0 },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.group.add(this.mesh);

    // Merged Z = 0 alabaster cutaway silhouette ribbon (left phi = pi & right phi = 2*pi profiles)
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
        uFogStartR: { value: 11.0 },
        uFogScaleR: { value: 11.5 },
        uFogStartY: { value: 8.5 },
        uFogScaleY: { value: 9.0 },
      },
    });
    this.ribbonMesh = new THREE.Mesh(this.ribbonGeo, this.ribbonMat);
    this.ribbonMesh.renderOrder = 3;
    this.group.add(this.ribbonMesh);

    this.updateGeometry(initialChi, 10);
  }

  private allocateRibbonGeometry(): THREE.BufferGeometry {
    const totalPts = TOTAL_RINGS * 2;
    const totalVerts = totalPts * 2;
    const ribbonV = new Float32Array(totalVerts);
    const indices: number[] = [];

    for (let side = 0; side < 2; side++) {
      const startPt = side * TOTAL_RINGS;
      for (let i = 0; i < TOTAL_RINGS; i++) {
        const v0 = (startPt + i) * 2;
        ribbonV[v0] = 0;
        ribbonV[v0 + 1] = 1;
      }
      for (let i = 0; i < TOTAL_RINGS - 1; i++) {
        const a = (startPt + i) * 2;
        const b = a + 1;
        const c = a + 3;
        const d = a + 2;
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3));
    geo.setAttribute('aRibbonV', new THREE.BufferAttribute(ribbonV, 1));
    return geo;
  }

  public updateGeometry(chi: number, uObs: number): OpticalTrumpetData {
    this.latestData = buildOpticalTrumpetData(chi, HALF_RINGS, FLARE_RATIO);
    const { rings, visWaist, isKantowskiSachs } = this.latestData;

    const posAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = this.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const uAttr = this.geometry.getAttribute('aPhysicalU') as THREE.BufferAttribute;
    const fAttr = this.geometry.getAttribute('aLapseF') as THREE.BufferAttribute;
    const distAttr = this.geometry.getAttribute('aCoordDist') as THREE.BufferAttribute;
    const hypAttr = this.geometry.getAttribute('aIsHyperbolic') as THREE.BufferAttribute;

    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const uArr = uAttr.array as Float32Array;
    const fArr = fAttr.array as Float32Array;
    const distArr = distAttr.array as Float32Array;
    const hypArr = hypAttr.array as Float32Array;

    for (let i = 0; i < TOTAL_RINGS; i++) {
      const ring = rings[i]!;
      for (let j = 0; j <= ANGULAR_SEGMENTS; j++) {
        // 180-deg half-space cutaway (phi in [pi, 2*pi] -> Z <= 0)
        const phi = Math.PI + (j / ANGULAR_SEGMENTS) * Math.PI;
        const cP = Math.cos(phi);
        const sP = Math.sin(phi);
        const idx = i * (ANGULAR_SEGMENTS + 1) + j;
        const i3 = idx * 3;

        posArr[i3] = ring.visRadius * cP;
        posArr[i3 + 1] = ring.visHeight;
        posArr[i3 + 2] = ring.visRadius * sP;

        normArr[i3] = ring.normalR * cP;
        normArr[i3 + 1] = ring.normalY;
        normArr[i3 + 2] = ring.normalR * sP;

        uArr[idx] = ring.u;
        fArr[idx] = ring.lapseF;
        distArr[idx] = ring.rStarHat;
        hypArr[idx] = ring.isHyperbolic;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    uAttr.needsUpdate = true;
    fAttr.needsUpdate = true;
    distAttr.needsUpdate = true;
    hypAttr.needsUpdate = true;
    this.geometry.computeBoundingSphere();

    // Update Z = 0 alabaster silhouette ribbons
    const ribPos = this.ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
    const ribArr = ribPos.array as Float32Array;
    const zRib = 0.018;

    for (let i = 0; i < TOTAL_RINGS; i++) {
      const ring = rings[i]!;
      // Left wing (-X)
      const l0 = i * 2 * 3;
      const l1 = (i * 2 + 1) * 3;
      ribArr[l0] = -ring.visRadius + ring.normalR * RIBBON_HALF_W;
      ribArr[l0 + 1] = ring.visHeight - ring.normalY * RIBBON_HALF_W;
      ribArr[l0 + 2] = zRib;
      ribArr[l1] = -ring.visRadius - ring.normalR * RIBBON_HALF_W;
      ribArr[l1 + 1] = ring.visHeight + ring.normalY * RIBBON_HALF_W;
      ribArr[l1 + 2] = zRib;

      // Right wing (+X)
      const rIdx = TOTAL_RINGS + i;
      const r0 = rIdx * 2 * 3;
      const r1 = (rIdx * 2 + 1) * 3;
      ribArr[r0] = ring.visRadius - ring.normalR * RIBBON_HALF_W;
      ribArr[r0 + 1] = ring.visHeight - ring.normalY * RIBBON_HALF_W;
      ribArr[r0 + 2] = zRib;
      ribArr[r1] = ring.visRadius + ring.normalR * RIBBON_HALF_W;
      ribArr[r1 + 1] = ring.visHeight + ring.normalY * RIBBON_HALF_W;
      ribArr[r1 + 2] = zRib;
    }
    ribPos.needsUpdate = true;
    this.ribbonGeo.computeBoundingSphere();

    const { uBH, uCosmo } = solveHorizons(Math.min(chi, 1));
    const fogStartR = isKantowskiSachs ? 12.0 : Math.max(visWaist * 3.8, 10.5);
    const fogScaleR = isKantowskiSachs ? 10.0 : Math.max(visWaist * 4.2, 11.5);
    const fogStartY = isKantowskiSachs ? 8.0 : 8.5;
    const fogScaleY = isKantowskiSachs ? 7.5 : 8.5;

    const u = this.material.uniforms;
    u.uChi!.value = chi;
    u.uObsU!.value = uObs;
    u.uUBH!.value = uBH;
    u.uUCosmo!.value = Number.isFinite(uCosmo) ? uCosmo : 1e6;
    u.uUE1!.value = this.latestData.uE1;
    u.uUE2!.value = Number.isFinite(this.latestData.uE2) ? this.latestData.uE2 : 1e6;
    u.uIsKS!.value = isKantowskiSachs ? 1 : 0;
    u.uFogStartR!.value = fogStartR;
    u.uFogScaleR!.value = fogScaleR;
    u.uFogStartY!.value = fogStartY;
    u.uFogScaleY!.value = fogScaleY;

    const ru = this.ribbonMat.uniforms;
    ru.uFogStartR!.value = fogStartR;
    ru.uFogScaleR!.value = fogScaleR;
    ru.uFogStartY!.value = fogStartY;
    ru.uFogScaleY!.value = fogScaleY;

    return this.latestData;
  }

  public getData(): OpticalTrumpetData {
    return this.latestData;
  }

  public getFogParams(): { startR: number; scaleR: number; startY: number; scaleY: number } {
    const u = this.material.uniforms;
    return {
      startR: u.uFogStartR!.value as number,
      scaleR: u.uFogScaleR!.value as number,
      startY: u.uFogStartY!.value as number,
      scaleY: u.uFogScaleY!.value as number,
    };
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.ribbonGeo.dispose();
    this.ribbonMat.dispose();
  }
}
