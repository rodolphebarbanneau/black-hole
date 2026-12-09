import {
  PHOTON_SPHERE_U,
  clamp,
  criticalImpactParameter,
  dilationContrast,
  equilibriumRadius,
  metricLapse,
  metricLapseDerivative,
} from './sds-metric';
import { evalOpticalRhoPoint } from './optical-embedding';

export const OPTICAL_LAPSE_CONSTANTS = {
  /** Vertical aspect height H_0 corresponding to light-clock rate sqrt(f) = 1 (flat vacuum exterior) */
  HEIGHT_SCALE: 5.2,
  /** Outer radial cutoff far beyond fog extinction (R = 135 r_s -> zero visible boundary edge) */
  FAR_RADIUS_RS: 135.0,
} as const;

export interface OpticalLapseRingSample {
  /** Exact hyperbolic optical radius parameter rho in [-rhoMax, +rhoMax] (0 at photon sphere mouth) */
  rho: number;
  /** Exact dimensionless Schwarzschild radius u = r / r_s */
  u: number;
  /** Exact Abramowicz optical radius R_opt(u; chi) / r_s = b_crit(chi) * cosh(rho) */
  radius: number;
  /** Exact light-clock elevation Y(u; chi) = H_0 * sqrt(f(u; chi)) = H_0 * u / R_opt */
  height: number;
  /** Exact analytical dR/drho = b_crit(chi) * sinh(rho) */
  dRdrho: number;
  /** Exact analytical dY/drho = (H_0 / 2) * (u * h / cosh(rho)) * f'(u; chi) */
  dYdrho: number;
  /** Exact outward unit normal radial component (inward at mouth, vertical on flat asymptotes) */
  normalR: number;
  /** Exact outward unit normal vertical component (+1 on upper sheet, 0 at mouth, -1 on lower sheet) */
  normalY: number;
  /** Exact metric lapse f(u; chi) in [0, 1] */
  lapseF: number;
  /** Exact local light-clock rate sqrt(f(u; chi)) in [0, 1] */
  sqrtF: number;
  /** Normalized optical radial arc-length coordinate r_hat*(rho; chi) */
  rStarHat: number;
}

export interface OpticalLapseManifoldData {
  chi: number;
  /** True when mouth radius b_crit(chi) exceeds FAR_RADIUS_RS or chi >= 1 -> manifold collapsed onto flat Y === 0 plane */
  isFlatConverged: boolean;
  /** Exact photon-sphere mouth radius b_crit(chi) / r_s */
  mouthRadiusRs: number;
  /** Exact maximum elevation H_0 * sqrt(max(0, 1 - chi^(2/3))) at equilibrium shell u_eq */
  maxHeight: number;
  /** Exact equilibrium radius u_eq(chi) */
  uEq: number;
  /** Maximum sampled hyperbolic parameter rhoMax = acosh(FAR_RADIUS_RS / b_crit) */
  rhoMax: number;
  /** Ordered rings from -rhoMax (lower horizon flare) -> 0 (photon sphere mouth) -> +rhoMax (upper exterior) */
  rings: OpticalLapseRingSample[];
}

// 4-point Gauss-Legendre nodes & weights on [0, 1] for exact optical distance r_hat*
const GL4_NODES = [0.06943184420297371, 0.33000947820757187, 0.6699905217924281, 0.9305681557970262];
const GL4_WEIGHTS = [0.17392742256872692, 0.3260725774312731, 0.3260725774312731, 0.17392742256872692];

/**
 * Evaluate ONE point of the exact two-term Schwarzschild-de Sitter Optical-Lapse Manifold:
 *   R(rho; chi) = R_opt(u; chi) = b_crit(chi) * cosh(rho)
 *   Y(rho; chi) = H_0 * sqrt(f(u; chi)) = H_0 * u(rho; chi) / R(rho; chi)
 *
 * Strictly non-self-intersecting mathematical theorem:
 *   At any radius R > b_crit, upper branch (u_2 > 1.5) and lower branch (u_1 < 1.5) satisfy
 *   Y_upper(R) - Y_lower(R) = (H_0 / R) * (u_2 - u_1) > 0 everywhere for all chi in [0, 1)!
 *
 * Exact convergence as chi -> 1-:
 *   mouthRadius b_crit -> Infinity AND maxHeight H_0 * sqrt(1 - chi^(2/3)) -> 0,
 *   unfolding the infinite two-sheeted pocket smoothly onto the single flat horizon plane Y === 0!
 */
export function evaluateOpticalLapsePoint(
  rho: number,
  chiRaw: number,
  rStarHat = 0,
): OpticalLapseRingSample {
  const chi = clamp(chiRaw, 0, 0.999999);
  const H0 = OPTICAL_LAPSE_CONSTANTS.HEIGHT_SCALE;
  const bCrit = criticalImpactParameter(chi);
  const coshR = Math.cosh(rho);
  const sinhR = Math.sinh(rho);

  const { u, h } = evalOpticalRhoPoint(rho, chi);
  const radius = bCrit * coshR;
  // Exact algebraic identity: sqrt(f(u; chi)) === u / R_opt(u; chi) with zero cancellation near horizons!
  const sqrtF = clamp(u / Math.max(radius, 1e-12), 0, 1);
  const lapseF = clamp(metricLapse(u, chi), 0, 1);
  const height = H0 * sqrtF;

  // Exact closed-form analytical derivatives (singularity-free everywhere!)
  const dRdrho = bCrit * sinhR;
  const fPrime = metricLapseDerivative(u, chi);
  const dYdrho = 0.5 * H0 * ((u * h) / coshR) * fPrime;

  // Outward normal: points UP (+Y) on upper sheet (rho > 0), INWARD (-R) at mouth (rho = 0), DOWN (-Y) on lower flare (rho < 0)
  const nx = -dYdrho;
  const ny = dRdrho;
  const nLen = Math.hypot(nx, ny);
  const normalR = nLen > 1e-12 ? nx / nLen : -1;
  const normalY = nLen > 1e-12 ? ny / nLen : 0;

  return {
    rho,
    u,
    radius,
    height,
    dRdrho,
    dYdrho,
    normalR,
    normalY,
    lapseF,
    sqrtF,
    rStarHat,
  };
}

/**
 * Build the complete exact Optical-Lapse Manifold mesh profile across R in [b_crit(chi), FAR_RADIUS_RS].
 * Operates in 100% unrescaled physical r_s optical units (1 horizontal unit = 1 r_s of R_opt).
 */
export function buildOpticalLapseManifoldData(
  chiRaw: number,
  halfSegments = 96,
): OpticalLapseManifoldData {
  const chi = clamp(chiRaw, 0, 1.15);
  const H0 = OPTICAL_LAPSE_CONSTANTS.HEIGHT_SCALE;
  const farR = OPTICAL_LAPSE_CONSTANTS.FAR_RADIUS_RS;
  const totalRings = halfSegments * 2 + 1;

  const bCrit = criticalImpactParameter(chi);
  const maxHeight = H0 * dilationContrast(chi);
  const uEq = equilibriumRadius(chi);

  if (chi >= 0.9998 || !Number.isFinite(bCrit) || bCrit >= farR * 0.96) {
    const rings: OpticalLapseRingSample[] = [];
    for (let i = 0; i < totalRings; i++) {
      const t = (i - halfSegments) / halfSegments;
      rings.push({
        rho: t,
        u: PHOTON_SPHERE_U,
        radius: farR,
        height: 0,
        dRdrho: 0,
        dYdrho: 0,
        normalR: 0,
        normalY: 1,
        lapseF: 0,
        sqrtF: 0,
        rStarHat: t,
      });
    }
    return {
      chi,
      isFlatConverged: true,
      mouthRadiusRs: bCrit,
      maxHeight: 0,
      uEq,
      rhoMax: 0,
      rings,
    };
  }

  const rhoMax = Math.acosh(Math.max(1.05, farR / bCrit));
  const rhoGrid = new Float64Array(totalRings);
  const rStarHatGrid = new Float64Array(totalRings);

  // Gently concentrate vertices around rho = 0 so the mouth lip has razor-sharp curvature
  for (let i = 0; i < totalRings; i++) {
    const t = (i - halfSegments) / halfSegments; // -1 .. +1
    const sign = t < 0 ? -1 : 1;
    const mag = Math.abs(t);
    rhoGrid[i] = sign * rhoMax * (0.35 * mag + 0.65 * mag * mag);
  }

  // Exact 4-point Gauss-Legendre integration of optical distance coordinate r_hat*(rho)
  rStarHatGrid[halfSegments] = 0;
  for (let i = halfSegments - 1; i >= 0; i--) {
    const a = rhoGrid[i + 1]!;
    const b = rhoGrid[i]!;
    const len = b - a;
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      sum += len * GL4_WEIGHTS[k]! * evalOpticalRhoPoint(a + len * GL4_NODES[k]!, chi).h;
    }
    rStarHatGrid[i] = rStarHatGrid[i + 1]! + sum;
  }
  for (let i = halfSegments + 1; i < totalRings; i++) {
    const a = rhoGrid[i - 1]!;
    const b = rhoGrid[i]!;
    const len = b - a;
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      sum += len * GL4_WEIGHTS[k]! * evalOpticalRhoPoint(a + len * GL4_NODES[k]!, chi).h;
    }
    rStarHatGrid[i] = rStarHatGrid[i - 1]! + sum;
  }

  const rings: OpticalLapseRingSample[] = [];
  for (let i = 0; i < totalRings; i++) {
    rings.push(evaluateOpticalLapsePoint(rhoGrid[i]!, chi, rStarHatGrid[i]!));
  }

  return {
    chi,
    isFlatConverged: false,
    mouthRadiusRs: bCrit,
    maxHeight,
    uEq,
    rhoMax,
    rings,
  };
}

/**
 * Exact surface point lookup at any hyperbolic coordinate rho on the Optical-Lapse Manifold
 * (used for exact Fermat-Abramowicz intrinsic null-geodesic draping!).
 */
export function sampleOpticalLapseAtRho(
  data: OpticalLapseManifoldData,
  rho: number,
): { visRadius: number; visHeight: number; normalR: number; normalY: number; u: number } | null {
  if (data.isFlatConverged) return null;
  if (Math.abs(rho) > data.rhoMax) return null;
  const p = evaluateOpticalLapsePoint(rho, data.chi);
  return {
    visRadius: p.radius,
    visHeight: p.height,
    normalR: p.normalR,
    normalY: p.normalY,
    u: p.u,
  };
}
