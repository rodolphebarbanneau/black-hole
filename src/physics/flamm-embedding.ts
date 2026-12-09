import {
  PHOTON_SPHERE_U,
  clamp,
  equilibriumRadius,
  metricLapse,
  solveHorizons,
} from './sds-metric';

export interface FlammRingSample {
  /** Signed parameter theta in [-thetaMax, +thetaMax] (0 at BH horizon throat u_BH) */
  theta: number;
  /** Dimensionless Schwarzschild areal radius u = r / r_s */
  u: number;
  /** Exact proper cylindrical embedding height Z_prop(u; chi) / r_s (0 at BH horizon throat) */
  zProp: number;
  /** Exact signed proper radial distance l_prop(u; chi) / r_s from BH horizon throat */
  properDist: number;
  /** Isotropically scaled display radius for 3D scene */
  visRadius: number;
  /** Isotropically scaled display height for 3D scene */
  visHeight: number;
  /** Exact outward unit normal radial component */
  normalR: number;
  /** Exact outward unit normal vertical component */
  normalY: number;
  /** Exact metric lapse f(u; chi) (0 for chi >= 1) */
  lapseF: number;
}

export interface FlammKottlerData {
  chi: number;
  /** True for chi > 1.002: exact homogeneous Kantowski-Sachs spatial cylinder (K = 0) */
  isKantowskiSachs: boolean;
  /** True when the cosmological horizon u_cosmo sits inside the rendered patch */
  reachesCosmoHorizon: boolean;
  uBH: number;
  uCosmo: number;
  /** Total proper spatial distance L_proper / r_s across static patch (Infinity at chi=0, 3pi/2 at chi=1) */
  patchProperLengthRs: number;
  /** Uniform isotropic display scale (scene units per r_s) */
  displayScale: number;
  /** Physical r_s per scene unit */
  properRsPerSceneUnit: number;
  /** Ordered rings from Einstein-Rosen mirror (-thetaMax) -> u_BH throat (0) -> exterior (+thetaMax) */
  rings: FlammRingSample[];
}

// 4-point Gauss-Legendre nodes & weights on [0, 1]
const GL4_NODES = [0.06943184420297371, 0.33000947820757187, 0.6699905217924281, 0.9305681557970262];
const GL4_WEIGHTS = [0.17392742256872692, 0.3260725774312731, 0.3260725774312731, 0.17392742256872692];

const MAX_RENDER_U = 42.0;
const FLAMM_DISPLAY_SCALE = 2.0; // Clean unrescaled r_s framing: 1 scene unit = 0.5 r_s across ALL chi!

/**
 * Singularity-free proper-distance and Flamm-Kottler embedding derivatives with respect to
 * cosine-horizon angle theta in [0, pi], where u(theta) = uMid - uHalf * cos(theta).
 *
 * Uses Vieta's identity (4 chi^2 / 27) * (-u_neg) === 1 / (u_BH * u_cosmo) so there is zero
 * 0/0 cancellation at BOTH chi -> 0+ and chi -> 1-!
 */
function evalFlammThetaIntegrand(
  theta: number,
  chi: number,
  uBH: number,
  uCosmo: number,
): { u: number; dlDtheta: number; dZDtheta: number; f: number } {
  const uMid = 0.5 * (uBH + uCosmo);
  const uHalf = 0.5 * (uCosmo - uBH);
  const u = uMid - uHalf * Math.cos(theta);
  const denom = (4 / 27) * chi * chi * u + 1 / (uBH * uCosmo);
  const dlDtheta = Math.sqrt(u / Math.max(denom, 1e-14));
  const f = clamp(metricLapse(u, chi), 0, 1);
  const dZDtheta = Math.sqrt(Math.max(0, 1 - f)) * dlDtheta;
  return { u, dlDtheta, dZDtheta, f };
}

/**
 * Exact Flamm-Kottler Proper Spatial Embedding of the equatorial slice d(l_prop)^2 = du^2 / f(u; chi) + u^2 dphi^2:
 * - Globally E^3-embeddable everywhere on (u_BH, u_cosmo) since 0 < f(u; chi) < 1!
 * - chi = 0: exact closed-form Einstein-Rosen / Flamm paraboloid Z(u) = +/- 2 sqrt(u - 1).
 * - 0 < chi < 1: exact SdS spatial throat joining BH horizon (Z = 0) smoothly to cosmological horizon (vertical tangent at both!).
 * - chi = 1: exact uniform Nariai right circular cylinder (R = 1.5 r_s, patch height H = 3pi/2 r_s = 4.71239 r_s).
 * - chi > 1: exact continuous Kantowski-Sachs homogeneous spatial cylinder (R = u_eq(chi) = 1.5 chi^(-2/3), K === 0).
 */
export function buildFlammKottlerData(chiRaw: number, halfSegments = 96): FlammKottlerData {
  const chi = clamp(chiRaw, 0, 1.15);
  const totalRings = halfSegments * 2 + 1;

  // 1. Super-critical Kantowski-Sachs (chi > 1.002): exact homogeneous spatial cylinder R = u_eq(chi)
  if (chi > 1.002) {
    const uEq = equilibriumRadius(chi);
    const zHalf = 14.0; // in r_s units (visHeight = +/- 28 -> dissolves into fog)
    const rings: FlammRingSample[] = [];
    for (let i = 0; i < totalRings; i++) {
      const t = (i - halfSegments) / halfSegments;
      const zProp = t * zHalf;
      rings.push({
        theta: t * Math.PI,
        u: uEq,
        zProp,
        properDist: zProp,
        visRadius: uEq * FLAMM_DISPLAY_SCALE,
        visHeight: zProp * FLAMM_DISPLAY_SCALE,
        normalR: 1,
        normalY: 0,
        lapseF: 0,
      });
    }
    return {
      chi,
      isKantowskiSachs: true,
      reachesCosmoHorizon: false,
      uBH: uEq,
      uCosmo: uEq,
      patchProperLengthRs: Infinity,
      displayScale: FLAMM_DISPLAY_SCALE,
      properRsPerSceneUnit: 1 / FLAMM_DISPLAY_SCALE,
      rings,
    };
  }

  // 2. Exact Schwarzschild closed-form Flamm / Einstein-Rosen paraboloid (chi < 1e-6)
  if (chi < 1e-6) {
    const rings: FlammRingSample[] = [];
    const maxS = Math.sqrt(MAX_RENDER_U - 1);
    for (let i = 0; i < totalRings; i++) {
      const t = (i - halfSegments) / halfSegments; // -1 .. +1
      const sign = t < 0 ? -1 : 1;
      // Smoothly cluster near throat u = 1 so paraboloid curvature has razor-sharp resolution
      const s = maxS * Math.pow(Math.abs(t), 1.35);
      const u = 1 + s * s;
      const zProp = sign * 2 * s;
      const sqrtU = Math.sqrt(u);
      const properDist = sign * (sqrtU * s + Math.log(sqrtU + s));

      // Tangent (du/ds, dZ/ds) = (2s, 2) -> outward normal (1, -s) / sqrt(1 + s^2) for upper, (1, +s) for lower
      const nLen = Math.hypot(1, s);
      const normalR = 1 / nLen;
      const normalY = (-sign * s) / nLen;

      rings.push({
        theta: t * Math.PI,
        u,
        zProp,
        properDist,
        visRadius: u * FLAMM_DISPLAY_SCALE,
        visHeight: zProp * FLAMM_DISPLAY_SCALE,
        normalR,
        normalY,
        lapseF: clamp(1 - 1 / u, 0, 1),
      });
    }
    return {
      chi,
      isKantowskiSachs: false,
      reachesCosmoHorizon: false,
      uBH: 1,
      uCosmo: Infinity,
      patchProperLengthRs: Infinity,
      displayScale: FLAMM_DISPLAY_SCALE,
      properRsPerSceneUnit: 1 / FLAMM_DISPLAY_SCALE,
      rings,
    };
  }

  // 3. Exact Nariai cylinder (0.99995 <= chi <= 1.002): R = 1.5 r_s, H_patch = 3pi/2 r_s
  if (chi >= 0.99995) {
    const rings: FlammRingSample[] = [];
    const patchH = 1.5 * Math.PI;
    for (let i = 0; i < totalRings; i++) {
      const t = (i - halfSegments) / halfSegments;
      const theta = t * Math.PI;
      const zProp = 1.5 * theta; // [-3pi/2, +3pi/2]
      rings.push({
        theta,
        u: PHOTON_SPHERE_U,
        zProp,
        properDist: zProp,
        visRadius: PHOTON_SPHERE_U * FLAMM_DISPLAY_SCALE,
        visHeight: zProp * FLAMM_DISPLAY_SCALE,
        normalR: 1,
        normalY: 0,
        lapseF: 0,
      });
    }
    return {
      chi,
      isKantowskiSachs: false,
      reachesCosmoHorizon: true,
      uBH: PHOTON_SPHERE_U,
      uCosmo: PHOTON_SPHERE_U,
      patchProperLengthRs: patchH,
      displayScale: FLAMM_DISPLAY_SCALE,
      properRsPerSceneUnit: 1 / FLAMM_DISPLAY_SCALE,
      rings,
    };
  }

  // 4. Exact Sub-Critical Schwarzschild-de Sitter (1e-6 <= chi < 0.99995)
  const { uBH, uCosmo } = solveHorizons(chi);
  const reachesCosmoHorizon = uCosmo <= MAX_RENDER_U;
  const uMid = 0.5 * (uBH + uCosmo);
  const uHalf = 0.5 * (uCosmo - uBH);
  const thetaMax = reachesCosmoHorizon
    ? Math.PI
    : Math.acos(clamp((uMid - MAX_RENDER_U) / uHalf, -1, 1));

  // Integrate positive branch [0, thetaMax] with 4-point Gauss-Legendre per segment
  const posTheta = new Float64Array(halfSegments + 1);
  const posU = new Float64Array(halfSegments + 1);
  const posZ = new Float64Array(halfSegments + 1);
  const posL = new Float64Array(halfSegments + 1);

  for (let i = 0; i <= halfSegments; i++) {
    const t = i / halfSegments;
    // Slight throat clustering when uCosmo is large, uniform when compact
    const powExp = reachesCosmoHorizon ? 1.0 : 1.25;
    const th = thetaMax * Math.pow(t, powExp);
    posTheta[i] = th;
    posU[i] = uMid - uHalf * Math.cos(th);
  }

  posZ[0] = 0;
  posL[0] = 0;
  for (let i = 1; i <= halfSegments; i++) {
    const a = posTheta[i - 1]!;
    const b = posTheta[i]!;
    const len = b - a;
    let dz = 0;
    let dl = 0;
    for (let k = 0; k < 4; k++) {
      const th = a + len * GL4_NODES[k]!;
      const ev = evalFlammThetaIntegrand(th, chi, uBH, uCosmo);
      const w = len * GL4_WEIGHTS[k]!;
      dz += w * ev.dZDtheta;
      dl += w * ev.dlDtheta;
    }
    posZ[i] = posZ[i - 1]! + dz;
    posL[i] = posL[i - 1]! + dl;
  }

  // Compute exact total static-patch proper length L_proper = int_0^pi dl/dtheta dtheta
  let patchProperLengthRs = posL[halfSegments]!;
  if (!reachesCosmoHorizon) {
    let totalL = 0;
    const panels = 64;
    const dTh = Math.PI / panels;
    for (let p = 0; p < panels; p++) {
      const a = p * dTh;
      for (let k = 0; k < 4; k++) {
        const th = a + dTh * GL4_NODES[k]!;
        totalL += dTh * GL4_WEIGHTS[k]! * evalFlammThetaIntegrand(th, chi, uBH, uCosmo).dlDtheta;
      }
    }
    patchProperLengthRs = totalL;
  }

  const rings: FlammRingSample[] = [];
  for (let i = 0; i < totalRings; i++) {
    const idx = Math.abs(i - halfSegments);
    const sign = i < halfSegments ? -1 : 1;
    const th = posTheta[idx]!;
    const ev = evalFlammThetaIntegrand(th, chi, uBH, uCosmo);

    // Exact outward normal on surface of revolution (R = u(th), Z = sign * Z(th)):
    // Tangent along increasing signed theta: dR = sign * uHalf * sin(th), dZ = dZDtheta (> 0)
    const dR = sign * uHalf * Math.sin(th);
    const dZ = ev.dZDtheta;
    const nLen = Math.hypot(dZ, dR) || 1;

    rings.push({
      theta: sign * th,
      u: ev.u,
      zProp: sign * posZ[idx]!,
      properDist: sign * posL[idx]!,
      visRadius: ev.u * FLAMM_DISPLAY_SCALE,
      visHeight: sign * posZ[idx]! * FLAMM_DISPLAY_SCALE,
      normalR: dZ / nLen,
      normalY: -dR / nLen,
      lapseF: ev.f,
    });
  }

  return {
    chi,
    isKantowskiSachs: false,
    reachesCosmoHorizon,
    uBH,
    uCosmo,
    patchProperLengthRs,
    displayScale: FLAMM_DISPLAY_SCALE,
    properRsPerSceneUnit: 1 / FLAMM_DISPLAY_SCALE,
    rings,
  };
}

/**
 * Interpolate the primary exterior branch (Z >= 0) of the Flamm-Kottler surface at radius u in [uBH, uMax].
 */
export function sampleFlammExteriorAtU(
  data: FlammKottlerData,
  uQuery: number,
): { visRadius: number; visHeight: number; normalR: number; normalY: number } | null {
  if (data.isKantowskiSachs) return null;
  const half = (data.rings.length - 1) >> 1;
  const first = data.rings[half]!;
  const last = data.rings[data.rings.length - 1]!;
  if (uQuery < first.u - 1e-4 || uQuery > last.u + 1e-4) return null;

  let lo = half;
  let hi = data.rings.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (data.rings[mid]!.u <= uQuery) lo = mid;
    else hi = mid;
  }
  const a = data.rings[lo]!;
  const b = data.rings[hi]!;
  const denom = Math.max(b.u - a.u, 1e-12);
  const t = clamp((uQuery - a.u) / denom, 0, 1);
  const nr = a.normalR + (b.normalR - a.normalR) * t;
  const ny = a.normalY + (b.normalY - a.normalY) * t;
  const nLen = Math.hypot(nr, ny) || 1;
  return {
    visRadius: a.visRadius + (b.visRadius - a.visRadius) * t,
    visHeight: a.visHeight + (b.visHeight - a.visHeight) * t,
    normalR: nr / nLen,
    normalY: ny / nLen,
  };
}
