import * as THREE from 'three';
import {
  integrateOpticalSurfaceGeodesic,
  sampleConformalFunnelAtR,
  sampleFlammExteriorAtU,
  sampleOpticalSurfaceAtRho,
  type ConformalFunnelData,
  type FlammKottlerData,
  type OpticalTrumpetData,
} from '@/physics';
import type { GeometryMode } from '@/config/observatory-config';

interface RaySpec {
  bHat: number;
  /** 0 = escaping (b > b_crit), 1 = critical grazing (b ~ b_crit), 2 = captured (b < b_crit) */
  kind: 0 | 1 | 2;
}

const RAY_SPECS: readonly RaySpec[] = [
  { bHat: -2.1, kind: 0 },
  { bHat: 2.1, kind: 0 },
  { bHat: -1.42, kind: 0 },
  { bHat: 1.42, kind: 0 },
  { bHat: -1.04, kind: 1 },
  { bHat: 1.04, kind: 1 },
  { bHat: -0.92, kind: 2 },
  { bHat: 0.92, kind: 2 },
  { bHat: -0.58, kind: 2 },
  { bHat: 0.58, kind: 2 },
  { bHat: 0.0, kind: 2 },
];

const STATIC_GEODESIC_VERTEX = /* glsl */ `
in float aRibbonV;
in float aRayKind;

out vec3  vWorldPos;
out float vRibbonV;
out float vRayKind;

void main() {
  vRibbonV = aRibbonV;
  vRayKind = aRayKind;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const STATIC_GEODESIC_FRAGMENT = /* glsl */ `
precision highp float;

in vec3  vWorldPos;
in float vRibbonV;
in float vRayKind;
out vec4 fragColor;

uniform float uFogStartR;
uniform float uFogScaleR;
uniform float uFogStartY;
uniform float uFogScaleY;

void main() {
  float edgeAA = 1.0 - smoothstep(0.16, 0.50, abs(vRibbonV - 0.5));
  if (edgeAA < 0.01) discard;

  // Restrained static architectural ink curves (zero arcade pulses!)
  vec3 col = vRayKind < 0.5
    ? vec3(0.84, 0.87, 0.92) // escaping: crisp silver
    : vRayKind < 1.5
      ? vec3(0.910, 0.722, 0.361) // critical grazing: warm brass
      : vec3(0.92, 0.36, 0.33);   // captured: archival crimson

  float baseAlpha = vRayKind < 0.5 ? 0.62 : (vRayKind < 1.5 ? 0.88 : 0.76);

  float rH = length(vWorldPos.xz);
  float fR = max(0.0, rH - uFogStartR) / max(uFogScaleR, 0.1);
  float fY = max(0.0, abs(vWorldPos.y) - uFogStartY) / max(uFogScaleY, 0.1);
  float fog = 1.0 - exp(-(fR * fR + fY * fY));

  float alpha = edgeAA * baseAlpha * (1.0 - clamp(fog, 0.0, 1.0));
  if (alpha < 0.01) discard;
  fragColor = vec4(col, alpha);
}
`;

/**
 * Exact Stationary Fermat-Abramowicz Intrinsic Null-Geodesic Curves draped directly onto all 3 exact GR surfaces:
 * - Zero fake splines, zero animated laser bolts, zero glow!
 * - Captured rays (|b_hat| < 1) genuinely descend the upper sheet, cross the photon-sphere mouth (rho = 0),
 *   and wind smoothly out across the infinite lower optical flare (rho < 0).
 */
export class GeodesicRayBundle {
  public readonly mesh: THREE.Mesh;
  private geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: STATIC_GEODESIC_VERTEX,
      fragmentShader: STATIC_GEODESIC_FRAGMENT,
      uniforms: {
        uFogStartR: { value: 24.0 },
        uFogScaleR: { value: 34.0 },
        uFogStartY: { value: 24.0 },
        uFogScaleY: { value: 20.0 },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'ExactFermatGeodesicCurves';
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
  }

  public updateGeometry(
    chi: number,
    mode: GeometryMode,
    conformalData: ConformalFunnelData,
    opticalData: OpticalTrumpetData,
    flammData: FlammKottlerData,
    fogParams: { startR: number; scaleR: number; startY: number; scaleY: number },
  ): void {
    const u = this.material.uniforms;
    u.uFogStartR!.value = fogParams.startR;
    u.uFogScaleR!.value = fogParams.scaleR;
    u.uFogStartY!.value = fogParams.startY;
    u.uFogScaleY!.value = fogParams.scaleY;

    const positions: number[] = [];
    const ribbonVs: number[] = [];
    const rayKinds: number[] = [];
    const indices: number[] = [];

    if (
      chi > 0.99995 ||
      (mode === 'conformal' &&
        (chi > 0.995 || conformalData.isConverged || conformalData.horizonRadiusRs > 36))
    ) {
      this.swapGeometry(positions, ribbonVs, rayKinds, indices);
      return;
    }

    const halfWidth = 0.022;
    const normalOffset = 0.032;
    const activeRhoMax = mode === 'conformal' ? 3.0 : opticalData.rhoMax;
    const rhoStart = Math.min(activeRhoMax * 0.92, 3.0);
    const rhoLimit = Math.min(activeRhoMax * 0.97, 3.4);

    if (rhoStart <= 0.25) {
      this.swapGeometry(positions, ribbonVs, rayKinds, indices);
      return;
    }

    const flushSegment = (
      seg: Array<{ p: THREE.Vector3; n: THREE.Vector3 }>,
      kind: number,
    ): void => {
      if (seg.length < 2) return;
      const baseVert = positions.length / 3;
      const tangent = new THREE.Vector3();
      const side = new THREE.Vector3();

      for (let i = 0; i < seg.length; i++) {
        const cur = seg[i]!;
        const prev = seg[Math.max(0, i - 1)]!;
        const next = seg[Math.min(seg.length - 1, i + 1)]!;
        tangent.subVectors(next.p, prev.p);
        if (tangent.lengthSq() < 1e-10) tangent.set(1, 0, 0);
        else tangent.normalize();

        side.crossVectors(tangent, cur.n);
        if (side.lengthSq() < 1e-8) side.set(0, 0, 1);
        else side.normalize();

        positions.push(
          cur.p.x - side.x * halfWidth,
          cur.p.y - side.y * halfWidth,
          cur.p.z - side.z * halfWidth,
          cur.p.x + side.x * halfWidth,
          cur.p.y + side.y * halfWidth,
          cur.p.z + side.z * halfWidth,
        );
        ribbonVs.push(0, 1);
        rayKinds.push(kind, kind);
      }

      for (let i = 0; i < seg.length - 1; i++) {
        const a = baseVert + i * 2;
        const b = a + 1;
        const c = a + 3;
        const d = a + 2;
        indices.push(a, b, d, b, c, d);
      }
    };

    for (const spec of RAY_SPECS) {
      const sinInit = Math.max(-0.98, Math.min(0.98, spec.bHat / Math.cosh(rhoStart)));
      const phiStart = 1.5 * Math.PI + Math.asin(sinInit);

      const geo = integrateOpticalSurfaceGeodesic(
        spec.bHat,
        rhoStart,
        chi,
        phiStart,
        rhoLimit,
        0.032,
        640,
      );

      let activeSeg: Array<{ p: THREE.Vector3; n: THREE.Vector3 }> = [];

      for (const pt of geo.points) {
        const cP = Math.cos(pt.phi);
        const sP = Math.sin(pt.phi);

        // Clip to Z <= 0 cutaway half-space ONLY for cutaway modes (conformal mode is full 360 deg!)
        if (mode !== 'conformal' && sP > -0.008) {
          flushSegment(activeSeg, spec.kind);
          activeSeg = [];
          continue;
        }

        let rVis: number;
        let yVis: number;
        let nR: number;
        let nY: number;

        if (mode === 'conformal') {
          const rH = conformalData.horizonRadiusRs;
          const mappedR = pt.rho >= 0 ? rH * Math.cosh(pt.rho) : rH / Math.cosh(pt.rho);
          if (!Number.isFinite(mappedR) || mappedR > 42.0 || mappedR < 0.08 * rH) {
            flushSegment(activeSeg, spec.kind);
            activeSeg = [];
            continue;
          }
          const s = sampleConformalFunnelAtR(conformalData, mappedR);
          rVis = s.radius;
          yVis = s.height;
          nR = s.normalR;
          nY = s.normalY;
        } else if (mode === 'optical') {
          const s = sampleOpticalSurfaceAtRho(opticalData, pt.rho);
          rVis = s.visRadius;
          yVis = s.visHeight;
          nR = s.normalR;
          nY = s.normalY;
        } else {
          const s = sampleFlammExteriorAtU(flammData, pt.u);
          if (!s) {
            flushSegment(activeSeg, spec.kind);
            activeSeg = [];
            continue;
          }
          rVis = s.visRadius;
          yVis = s.visHeight;
          nR = s.normalR;
          nY = s.normalY;
        }

        const nx = nR * cP;
        const ny = nY;
        const nz = nR * sP;

        activeSeg.push({
          p: new THREE.Vector3(
            rVis * cP + nx * normalOffset,
            yVis + ny * normalOffset,
            rVis * sP + nz * normalOffset,
          ),
          n: new THREE.Vector3(nx, ny, nz).normalize(),
        });
      }
      flushSegment(activeSeg, spec.kind);
    }

    this.swapGeometry(positions, ribbonVs, rayKinds, indices);
  }

  private swapGeometry(
    positions: number[],
    ribbonVs: number[],
    rayKinds: number[],
    indices: number[],
  ): void {
    const nextGeo = new THREE.BufferGeometry();
    nextGeo.setIndex(indices);
    nextGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    nextGeo.setAttribute('aRibbonV', new THREE.Float32BufferAttribute(ribbonVs, 1));
    nextGeo.setAttribute('aRayKind', new THREE.Float32BufferAttribute(rayKinds, 1));
    if (positions.length > 0) nextGeo.computeBoundingSphere();

    this.geometry.dispose();
    this.geometry = nextGeo;
    this.mesh.geometry = nextGeo;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
