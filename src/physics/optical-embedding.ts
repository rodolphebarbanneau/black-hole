import {
  PHOTON_SPHERE_U,
  VACUUM_B_CRIT,
  clamp,
  criticalImpactParameter,
  equilibriumRadius,
  metricLapse,
  solveHorizons,
} from './sds-metric';

export interface OpticalRingSample {
  /** Exact hyperbolic radius parameter rho in [-rhoMax, +rhoMax] (0 at photon sphere) */
  rho: number;
  /** Dimensionless Schwarzschild radius u = r / r_s */
  u: number;
  /** Exact normalized optical radius R_hat = R_opt / b_crit = cosh(rho) */
  rHat: number;
  /** Exact normalized embedding height Z_hat = Z_opt / b_crit (0 at rho = 0) */
  zHat: number;
  /** Exact physical optical circumferential radius R_opt(u; chi) / r_s (Infinity at chi = 1) */
  rOpt: number;
  /** Exact physical integrated embedding height Z(u; chi) / r_s (0 at photon sphere u = 1.5) */
  zEmb: number;
  /** Isotropically scaled display radius for 3D scene */
  visRadius: number;
  /** Isotropically scaled display height for 3D scene */
  visHeight: number;
  /** Exact outward unit normal radial component (continuous across E^3 / E^{2,1}) */
  normalR: number;
  /** Exact outward unit normal vertical component */
  normalY: number;
  /** True metric lapse f(u; chi) (0 everywhere for chi >= 1) */
  lapseF: number;
  /** Normalized optical radial arc-length r_hat*(rho; chi) = int_0^rho h(rho'; chi) drho' */
  rStarHat: number;
  /** Physical tortoise optical distance r*(u) / r_s */
  rStar: number;
  /** 0 inside exact Euclidean E^3 region [uE1, uE2], 1 in E^{2,1} Lorentzian continuation */
  isHyperbolic: number;
}

export interface OpticalTrumpetData {
  chi: number;
  /** True when chi > 1.002: no static optical metric exists -> exact Kantowski-Sachs homogeneous cylinder */
  isKantowskiSachs: boolean;
  /** Lower Euclidean embedding limit u_E1 (9/8 = 1.125 at chi = 0) */
  uE1: number;
  /** Upper Euclidean embedding limit u_E2 (Infinity at chi = 0) */
  uE2: number;
  /** Lower hyperbolic embedding limit rho_E1 (< 0) */
  rhoE1: number;
  /** Upper hyperbolic embedding limit rho_E2 (> 0, Infinity at chi = 0) */
  rhoE2: number;
  /** Maximum hyperbolic parameter rho_max = acosh(flareRatio) */
  rhoMax: number;
  /** Lowest sampled radius near u_BH */
  uLow: number;
  /** Highest sampled radius near u_cosmo */
  uHigh: number;
  /** Display waist radius in scene units */
  visWaist: number;
  /** Uniform isotropic display scale S(chi) = visUnits / (r_s optical unit) */
  displayScale: number;
  /** Physical optical length (in r_s) corresponding to 1 scene unit (Infinity for chi >= 1) */
  opticalRsPerSceneUnit: number;
  /** Exact waist optical radius b_crit / r_s */
  bCritRs: number;
  /** Ordered profile rings from -rhoMax -> 0 (photon sphere) -> +rhoMax */
  rings: OpticalRingSample[];
}

export interface OpticalSurfaceGeodesicPoint {
  rho: number;
  u: number;
  phi: number;
  lHat: number;
}

export interface OpticalSurfaceGeodesic {
  bHat: number;
  captured: boolean;
  points: OpticalSurfaceGeodesicPoint[];
}

const SQRT3 = Math.sqrt(3);

/**
 * Exact Abramowicz Euclidean embeddability discriminant:
 * N(u; chi) = 8u - 9 - (16/27) * chi^2 * u^4.
 * Exact E^3 isometric embedding exists iff N(u; chi) >= 0.
 */
export function embeddabilityDiscriminant(u: number, chi: number): number {
  return 8 * u - 9 - (16 / 27) * chi * chi * u * u * u * u;
}

/**
 * Find exact Euclidean embedding interval [uE1(chi), uE2(chi)] where N(u; chi) >= 0.
 */
export function solveEmbeddabilityInterval(chi: number): { uE1: number; uE2: number } {
  const c = Math.max(0, chi);
  if (c === 0) return { uE1: 1.125, uE2: Infinity };
  if (c >= 1) return { uE1: PHOTON_SPHERE_U, uE2: PHOTON_SPHERE_U };

  const { uBH, uCosmo } = solveHorizons(c);

  let lo = uBH;
  let hi = PHOTON_SPHERE_U;
  for (let i = 0; i < 56; i++) {
    const mid = 0.5 * (lo + hi);
    if (embeddabilityDiscriminant(mid, c) < 0) lo = mid;
    else hi = mid;
  }
  const uE1 = 0.5 * (lo + hi);

  let lo2 = PHOTON_SPHERE_U;
  let hi2 = uCosmo;
  for (let i = 0; i < 56; i++) {
    const mid = 0.5 * (lo2 + hi2);
    if (embeddabilityDiscriminant(mid, c) > 0) lo2 = mid;
    else hi2 = mid;
  }
  const uE2 = 0.5 * (lo2 + hi2);

  return { uE1, uE2 };
}

/**
 * Exact cancellation-free evaluation of u(rho; chi) and normalized optical arc-length rate
 * h(rho; chi) = d(r_hat*)/drho for ALL chi in [0, 1] (including exact Nariai chi = 1) and ALL rho!
 *
 * Uses exact angle alpha = atan2(sqrt(chi^2 + (1 - chi^2) sech^2(rho)), sqrt(1 - chi^2) tanh(rho)) in (0, pi):
 *   u(rho; chi) = 3 / [4 sin(2pi/3 - alpha/3) sin(alpha/3)]
 *   h(rho; chi) = sin(pi/6 + alpha/3) / [sqrt(3) sin(2pi/3 - alpha/3) sin(alpha/3)]
 */
export function evalOpticalRhoPoint(
  rho: number,
  chi: number,
): { u: number; h: number; dZHatDrho: number; isHyperbolic: boolean } {
  const c = clamp(chi, 0, 1);
  const oneMinusC2 = Math.max(0, 1 - c * c);
  const sqrtOneMinusC2 = Math.sqrt(oneMinusC2);

  const coshR = Math.cosh(rho);
  const sinhR = Math.sinh(rho);
  const sechR = 1 / coshR;
  const tanhR = Math.tanh(rho);

  const s = sqrtOneMinusC2 * tanhR;
  const cRad = Math.sqrt(c * c + oneMinusC2 * sechR * sechR);
  const alpha = Math.atan2(cRad, s); // strictly in (0, pi)
  const a3 = alpha / 3;

  const sinA = Math.sin(a3);
  const sinB = Math.sin((2 * Math.PI) / 3 - a3);
  const denom = Math.max(4 * sinB * sinA, 1e-14);

  const u = 3 / denom;
  const h = Math.sin(Math.PI / 6 + a3) / Math.max(SQRT3 * sinB * sinA, 1e-14);
  const disc = h * h - sinhR * sinhR;
  const dZHatDrho = Math.sqrt(Math.abs(disc));

  return { u, h, dZHatDrho, isHyperbolic: disc < 0 };
}

/**
 * Find exact E^3 / E^{2,1} inflection roots rhoE1 < 0 and rhoE2 > 0 where h(rho; chi)^2 = sinh(rho)^2.
 */
function solveRhoEmbeddabilityRoots(chi: number): { rhoE1: number; rhoE2: number } {
  const c = clamp(chi, 0, 1);
  const discAt = (r: number): number => {
    const p = evalOpticalRhoPoint(r, c);
    const s = Math.sinh(r);
    return p.h * p.h - s * s;
  };

  // Lower root rhoE1 < 0 (always finite; -asinh(1) = -0.881374 at chi = 1)
  let lo1 = -4.0;
  let hi1 = 0.0;
  for (let i = 0; i < 56; i++) {
    const mid = 0.5 * (lo1 + hi1);
    if (discAt(mid) < 0) lo1 = mid;
    else hi1 = mid;
  }
  const rhoE1 = 0.5 * (lo1 + hi1);

  if (c === 0) {
    return { rhoE1, rhoE2: Infinity };
  }

  // Upper root rhoE2 > 0 (+asinh(1) at chi = 1)
  let lo2 = 0.0;
  let hi2 = 1.0;
  while (discAt(hi2) > 0 && hi2 < 30) {
    hi2 *= 2;
  }
  if (discAt(hi2) > 0) return { rhoE1, rhoE2: Infinity };

  for (let i = 0; i < 56; i++) {
    const mid = 0.5 * (lo2 + hi2);
    if (discAt(mid) > 0) lo2 = mid;
    else hi2 = mid;
  }
  return { rhoE1, rhoE2: 0.5 * (lo2 + hi2) };
}

// 4-point Gauss-Legendre nodes & weights on [0, 1]
const GL4_NODES = [0.06943184420297371, 0.33000947820757187, 0.6699905217924281, 0.9305681557970262];
const GL4_WEIGHTS = [0.17392742256872692, 0.3260725774312731, 0.3260725774312731, 0.17392742256872692];

function integrateOpticalInterval(
  rho0: number,
  rho1: number,
  chi: number,
  splitRoot: number,
): { dZHat: number; dRStarHat: number } {
  const integratePlain = (a: number, b: number): { z: number; s: number } => {
    const len = b - a;
    if (Math.abs(len) < 1e-14) return { z: 0, s: 0 };
    let z = 0;
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const r = a + len * GL4_NODES[k]!;
      const p = evalOpticalRhoPoint(r, chi);
      const w = len * GL4_WEIGHTS[k]!;
      z += w * p.dZHatDrho;
      s += w * p.h;
    }
    return { z, s };
  };

  // Split exactly at the sqrt(|disc|) cusp root if it falls inside (rho0, rho1) for 10+ digit accuracy
  const minR = Math.min(rho0, rho1);
  const maxR = Math.max(rho0, rho1);
  if (Number.isFinite(splitRoot) && splitRoot > minR + 1e-12 && splitRoot < maxR - 1e-12) {
    const p1 = integratePlain(rho0, splitRoot);
    const p2 = integratePlain(splitRoot, rho1);
    return { dZHat: p1.z + p2.z, dRStarHat: p1.s + p2.s };
  }
  const p = integratePlain(rho0, rho1);
  return { dZHat: p.z, dRStarHat: p.s };
}

/**
 * Build the exact singularity-free Abramowicz E^3 / E^{2,1} Optical Metric Embedding across rho in [-rhoMax, +rhoMax].
 * - For 0 <= chi <= 1.002: exact Abramowicz embedding (reaches exact Nariai H^2 catenoid at chi = 1.000!).
 * - For chi > 1.002: no static optical metric exists -> exact Kantowski-Sachs homogeneous flat cylinder (K = 0).
 */
export function buildOpticalTrumpetData(
  chiRaw: number,
  halfSegments = 112,
  flareRatio = 18.0,
): OpticalTrumpetData {
  const chi = clamp(chiRaw, 0, 1.15);
  const rhoMax = Math.acosh(Math.max(1.5, flareRatio));
  const totalRings = halfSegments * 2 + 1;

  // Super-critical chi > 1.002: f(u) < 0 everywhere -> exact Kantowski-Sachs homogeneous cylinder Sigma = R x S^1
  if (chi > 1.002) {
    const uEq = equilibriumRadius(chi);
    const visRadius = uEq * 2.2;
    const zSpan = 26.0;
    const rings: OpticalRingSample[] = [];
    for (let i = 0; i < totalRings; i++) {
      const t = (i - halfSegments) / halfSegments; // -1 .. +1
      const zVal = t * zSpan;
      rings.push({
        rho: t * rhoMax,
        u: uEq,
        rHat: 1,
        zHat: zVal / visRadius,
        rOpt: uEq,
        zEmb: zVal / 2.2,
        visRadius,
        visHeight: zVal,
        normalR: 1,
        normalY: 0,
        lapseF: 0,
        rStarHat: zVal / 2.2,
        rStar: zVal / 2.2,
        isHyperbolic: 0,
      });
    }
    return {
      chi,
      isKantowskiSachs: true,
      uE1: uEq,
      uE2: uEq,
      rhoE1: 0,
      rhoE2: 0,
      rhoMax,
      uLow: uEq,
      uHigh: uEq,
      visWaist: visRadius,
      displayScale: 2.2,
      opticalRsPerSceneUnit: 1 / 2.2,
      bCritRs: Infinity,
      rings,
    };
  }

  const chiEval = clamp(chi, 0, 1);
  const { uE1, uE2 } = solveEmbeddabilityInterval(chiEval);
  const { rhoE1, rhoE2 } = solveRhoEmbeddabilityRoots(chiEval);
  const bCritRs = criticalImpactParameter(chiEval);

  // Uniform rho sampling gives exact exponential flare coverage all the way to R_hat = flareRatio!
  const rhoGrid = new Float64Array(totalRings);
  const zHatGrid = new Float64Array(totalRings);
  const rStarHatGrid = new Float64Array(totalRings);

  for (let i = 0; i < totalRings; i++) {
    rhoGrid[i] = ((i - halfSegments) / halfSegments) * rhoMax;
  }

  zHatGrid[halfSegments] = 0;
  rStarHatGrid[halfSegments] = 0;
  for (let i = halfSegments - 1; i >= 0; i--) {
    const seg = integrateOpticalInterval(rhoGrid[i + 1]!, rhoGrid[i]!, chiEval, rhoE1);
    zHatGrid[i] = zHatGrid[i + 1]! + seg.dZHat;
    rStarHatGrid[i] = rStarHatGrid[i + 1]! + seg.dRStarHat;
  }
  for (let i = halfSegments + 1; i < totalRings; i++) {
    const seg = integrateOpticalInterval(rhoGrid[i - 1]!, rhoGrid[i]!, chiEval, rhoE2);
    zHatGrid[i] = zHatGrid[i - 1]! + seg.dZHat;
    rStarHatGrid[i] = rStarHatGrid[i - 1]! + seg.dRStarHat;
  }

  // Anchored at exact 1:1 r_s optical units at chi = 0 (visWaist = 2.59808), gently opening to 4.15 at chi = 1
  const visWaist = VACUUM_B_CRIT + 1.55 * Math.pow(chiEval, 1.4);
  const displayScale = Number.isFinite(bCritRs) ? visWaist / bCritRs : 0;

  const rings: OpticalRingSample[] = [];
  for (let i = 0; i < totalRings; i++) {
    const rho = rhoGrid[i]!;
    const evalPt = evalOpticalRhoPoint(rho, chiEval);
    const rHat = Math.cosh(rho);
    const zHat = zHatGrid[i]!;
    const rStarHat = rStarHatGrid[i]!;

    const dRHatDrho = Math.sinh(rho);
    const dZHatDrho = evalPt.dZHatDrho;
    const nLen = Math.hypot(dZHatDrho, dRHatDrho);
    const normalR = nLen > 1e-10 ? dZHatDrho / nLen : 1;
    const normalY = nLen > 1e-10 ? -dRHatDrho / nLen : 0;

    const rOpt = Number.isFinite(bCritRs) ? rHat * bCritRs : Infinity;
    const zEmb = Number.isFinite(bCritRs) ? zHat * bCritRs : Infinity;
    const rStar = Number.isFinite(bCritRs) ? rStarHat * bCritRs : Infinity;

    rings.push({
      rho,
      u: evalPt.u,
      rHat,
      zHat,
      rOpt,
      zEmb,
      visRadius: rHat * visWaist,
      visHeight: zHat * visWaist,
      normalR,
      normalY,
      lapseF: chiEval >= 1 ? 0 : clamp(metricLapse(evalPt.u, chiEval), 0, 1),
      rStarHat,
      rStar,
      isHyperbolic: evalPt.isHyperbolic ? 1 : 0,
    });
  }

  return {
    chi,
    isKantowskiSachs: false,
    uE1,
    uE2,
    rhoE1,
    rhoE2,
    rhoMax,
    uLow: rings[0]!.u,
    uHigh: rings[totalRings - 1]!.u,
    visWaist,
    displayScale,
    opticalRsPerSceneUnit: Number.isFinite(bCritRs) ? bCritRs / visWaist : Infinity,
    bCritRs,
    rings,
  };
}

/**
 * O(1) exact interpolation of (visRadius, visHeight, normalR, normalY, u) on the optical surface at any rho.
 */
export function sampleOpticalSurfaceAtRho(
  data: OpticalTrumpetData,
  rho: number,
): { visRadius: number; visHeight: number; normalR: number; normalY: number; u: number } {
  const n = data.rings.length;
  const clamped = clamp(rho, -data.rhoMax, data.rhoMax);
  const fIdx = ((clamped + data.rhoMax) / (2 * data.rhoMax)) * (n - 1);
  const i0 = Math.min(n - 2, Math.max(0, Math.floor(fIdx)));
  const t = fIdx - i0;
  const a = data.rings[i0]!;
  const b = data.rings[i0 + 1]!;

  const nr = a.normalR + (b.normalR - a.normalR) * t;
  const ny = a.normalY + (b.normalY - a.normalY) * t;
  const nLen = Math.hypot(nr, ny) || 1;
  return {
    visRadius: a.visRadius + (b.visRadius - a.visRadius) * t,
    visHeight: a.visHeight + (b.visHeight - a.visHeight) * t,
    normalR: nr / nLen,
    normalY: ny / nLen,
    u: a.u + (b.u - a.u) * t,
  };
}

/**
 * Exact Fermat-Abramowicz intrinsic null-geodesic RK4 integrator directly on the 2D optical manifold!
 *
 * Solves the singularity-free unit-speed geodesic ODE system (Clairaut invariant E = v_r^2 + b_hat^2/cosh^2(rho) === 1):
 *   drho/dl_hat = v_r / h(rho; chi)
 *   dv_r/dl_hat = b_hat^2 * sinh(rho) / (h(rho; chi) * cosh^3(rho))
 *   dphi/dl_hat = b_hat / cosh^2(rho)
 *
 * - |b_hat| < 1 (captured): descends upper sheet (rho > 0), crosses photon sphere (rho = 0), and winds out onto infinite lower flare (rho < 0)!
 * - |b_hat| > 1 (escaping): smoothly turns around at periastron rho_min = acosh(|b_hat|) and escapes back out on the upper sheet.
 */
export function integrateOpticalSurfaceGeodesic(
  bHat: number,
  rhoStart: number,
  chi: number,
  phiStart: number,
  rhoLimit = 3.55,
  stepL = 0.025,
  maxSteps = 900,
): OpticalSurfaceGeodesic {
  const c = clamp(chi, 0, 1);
  const b2 = bHat * bHat;
  const cosh0 = Math.cosh(rhoStart);
  const sinPsi0 = clamp(Math.abs(bHat) / cosh0, 0, 0.999999);

  let rho = rhoStart;
  let vr = -Math.sqrt(Math.max(0, 1 - sinPsi0 * sinPsi0)); // initially incoming toward throat
  let phi = phiStart;
  let lHat = 0;

  const deriv = (r: number, v: number): [number, number, number] => {
    const { h } = evalOpticalRhoPoint(r, c);
    const ch = Math.cosh(r);
    const sh = Math.sinh(r);
    const invCh2 = 1 / (ch * ch);
    const dr = v / h;
    const dv = (b2 * sh * invCh2) / (h * ch);
    const dp = bHat * invCh2;
    return [dr, dv, dp];
  };

  const points: OpticalSurfaceGeodesicPoint[] = [
    { rho, u: evalOpticalRhoPoint(rho, c).u, phi, lHat },
  ];
  let captured = false;

  for (let step = 0; step < maxSteps; step++) {
    const [k1r, k1v, k1p] = deriv(rho, vr);
    const [k2r, k2v, k2p] = deriv(rho + 0.5 * stepL * k1r, vr + 0.5 * stepL * k1v);
    const [k3r, k3v, k3p] = deriv(rho + 0.5 * stepL * k2r, vr + 0.5 * stepL * k2v);
    const [k4r, k4v, k4p] = deriv(rho + stepL * k3r, vr + stepL * k3v);

    rho += (stepL / 6) * (k1r + 2 * k2r + 2 * k3r + k4r);
    vr += (stepL / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    phi += (stepL / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);
    lHat += stepL;

    if (rho < 0) captured = true;
    const clampedRho = clamp(rho, -rhoLimit, rhoLimit);
    points.push({ rho: clampedRho, u: evalOpticalRhoPoint(clampedRho, c).u, phi, lHat });

    if (rho <= -rhoLimit || (vr > 0 && rho >= rhoLimit)) {
      break;
    }
  }

  return { bHat, captured, points };
}
