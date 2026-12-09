import { VACUUM_B_CRIT, metricLapseDerivative, solveHorizons } from './sds-metric';

export const CONFORMAL_FUNNEL_CONSTANTS = {
  /** Exact vacuum Schwarzschild optical horizon / shadow radius: 3*sqrt(3)/2 r_s */
  R_H0_RS: VACUUM_B_CRIT,
  /** Number of primary flat polar ring steps from center R = 0 to Horizon Ring R_H (Horizon is ALWAYS ring 3 * 2^m) */
  HORIZON_RING_INDEX: 3,
  /** Self-similar dyadic octave floor (r_s): keeps on-screen grid inflating endlessly at exact lambda(chi) speed */
  OCTAVE_MIN_STEP_RS: 1.85,
  /** Single dimensionless finite-screen cutoff for the S -> -infinity singularity apex */
  CORE_CUTOFF_A0: 0.08,
  /** Uniform vertical display scale converting dimensionless log2(Psi(R_H)/Psi) into 3D world Y */
  Y_VISUAL_SCALE: 2.6,
  /** Outer radial mesh extent (extends smoothly past squared-Gaussian fog into obsidian void) */
  FAR_RADIUS_RS: 72.0,
  /** Radial fraction R / R_H below which spokes & rings transition to dashed infinite-continuation ellipsis */
  DASH_START_RATIO: 0.42,
} as const;

export interface ConformalFunnelRing {
  /** Horizontal Euclidean radius R in r_s units (exact flat polar sheet radius before central distortion) */
  radius: number;
  /** Vertical surface height Y(R; chi) (Y = 0 is ALWAYS the exact Horizon Plane) */
  height: number;
  /** Analytical slope dY/dR >= 0 */
  slope: number;
  /** Outward-upward unit normal radial component n_R */
  normalR: number;
  /** Outward-upward unit normal vertical component n_Y */
  normalY: number;
  /** Exact cumulative 3D wall arc length s(R) = int_0^R sqrt(1 + (dY/dr)^2) dr */
  arcLength: number;
  /** Exact local radial wall stretch factor sqrt(1 + (dY/dR)^2) >= 1 (>> 1 inside BH, -> 1 at chi -> 1) */
  wallStretch: number;
  /** Dimensionless Einstein conformal potential Psi(R; chi) = 1 + R_H / sqrt(R^2 + (a0*R_H)^2) */
  psi: number;
}

export interface ConformalFunnelData {
  chi: number;
  /** Exact optical dilatation factor lambda(chi) = 1 / sqrt(1 - chi^2) */
  lambdaScale: number;
  /** Exact optical horizon radius R_H(chi) = b_crit(chi) = R_H0 * lambda(chi) */
  horizonRadiusRs: number;
  /** Exact normalized Schwarzschild-de Sitter horizon surface gravity kappa_BH(chi)/kappa_BH(0) */
  kappaHat: number;
  /** Exact exterior light-speed lapse sqrt(1 - chi^(2/3)) */
  betaExt: number;
  /** Continuous outer polar ring step Delta_R (strictly R_H / 3 for lam <= 1.85 / (R_H0 / 3) ≈ 2.14, C^1 dyadic glide above) */
  ringStepOuterRs: number;
  /** Smooth dyadic child octave blend in [0, 1] (0 for lam <= 1.85 / (R_H0 / 3) ≈ 2.14, smoothsteps 0 -> 1 across each octave) */
  ringSubBlend: number;
  /** Exact cumulative 3D wall arc length from apex R = 0 up to horizon R = R_H */
  horizonArcLengthRs: number;
  /** Average radial stretching inside the black hole s(0..R_H) / R_H (3.0x at chi=0 -> 1.0x flat at chi=1) */
  interiorWallStretch: number;
  /** Apex height Y(0; chi) <= 0 (finite-screen proxy for S -> -infinity) */
  apexY: number;
  /** Far exterior height Y(FAR_RADIUS_RS; chi) (positive while b_crit < 72, slightly negative once b_crit > 72, sinking to 0 as chi -> 1) */
  exteriorY: number;
  /** True once chi >= 0.999999 (H = S = infinity, flat horizon plane Y === 0) */
  isConverged: boolean;
  /** Ordered radial rings from R = 0 to R = FAR_RADIUS_RS */
  rings: ConformalFunnelRing[];
}

export interface ConformalSurfaceSample {
  radius: number;
  height: number;
  normalR: number;
  normalY: number;
  wallStretch: number;
}

/** Exact SdS optical dilatation factor lambda(chi) = 1 / sqrt(1 - chi^2). */
export function conformalDilatationFactor(chi: number): number {
  if (chi <= 0) return 1.0;
  if (chi >= 0.999999) return Number.POSITIVE_INFINITY;
  const eps = 1.0 - chi;
  return 1.0 / Math.sqrt(Math.max(1e-14, eps * (2.0 - eps)));
}

/** Exact SdS optical horizon radius R_H(chi) = b_crit(chi) = (3*sqrt(3)/2) / sqrt(1 - chi^2) r_s. */
export function conformalHorizonRadius(chi: number): number {
  if (chi <= 0) return CONFORMAL_FUNNEL_CONSTANTS.R_H0_RS;
  if (chi >= 0.999999) return Number.POSITIVE_INFINITY;
  return CONFORMAL_FUNNEL_CONSTANTS.R_H0_RS * conformalDilatationFactor(chi);
}

/** Exact normalized SdS black-hole surface gravity kappa_hat(chi) = kappa_BH(chi) / kappa_BH(0). */
export function normalizedSurfaceGravity(chi: number): number {
  if (chi <= 1e-9) return 1.0;
  if (chi >= 0.999999) return 0.0;
  const { uBH } = solveHorizons(chi);
  if (!Number.isFinite(uBH) || uBH <= 0) return 0.0;
  return Math.max(0.0, metricLapseDerivative(uBH, chi));
}

/** Regularized conformal-potential proxy Psi(R; chi) = 1 + R_H / sqrt(R^2 + (a0*R_H)^2), where R_H = b_crit(chi). */
export function conformalPotentialPsi(R: number, chi: number): number {
  const a0 = CONFORMAL_FUNNEL_CONSTANTS.CORE_CUTOFF_A0;
  if (chi >= 0.999999) return 1.0 + 1.0 / a0;
  const rH = conformalHorizonRadius(chi);
  return 1.0 + rH / Math.hypot(R, a0 * rH);
}

/** Exact conformal potential evaluated at R = R_H so Y(R_H; chi) === 0 identically regardless of a0. */
const PSI_AT_HORIZON = 1.0 + 1.0 / Math.hypot(1.0, CONFORMAL_FUNNEL_CONSTANTS.CORE_CUTOFF_A0);

/**
 * Phenomenological conformal-potential funnel height driven by exact SdS optical shadow radius b_crit(chi)
 * and exact normalized coordinate surface gravity kappa_hat(chi) = f'(u_BH; chi):
 *   Y(R; chi) = Y_scale * kappa_hat(chi) * log2(Psi(R_H) / Psi(R; chi))
 * - R -> infinity : Y -> +Y_scale * kappa_hat(chi) * log2(Psi(R_H)) (exterior sinks to 0 as chi -> 1)
 * - R = R_H(chi)  : Y === 0 identically to machine precision (optical shadow plane)
 * - R -> 0        : plunges to regularized singularity proxy apex S
 * - chi -> 1      : Y(R; 1) === 0 everywhere (flat converged horizon plane)
 */
export function conformalSurfaceHeight(R: number, chi: number): number {
  if (chi >= 0.999999) return 0.0;
  const kap = normalizedSurfaceGravity(chi);
  if (kap <= 1e-9) return 0.0;
  return (
    CONFORMAL_FUNNEL_CONSTANTS.Y_VISUAL_SCALE *
    kap *
    Math.log2(PSI_AT_HORIZON / conformalPotentialPsi(R, chi))
  );
}

/** Exact analytical derivative dY/dR >= 0 of conformalSurfaceHeight(R, chi). */
export function conformalSurfaceSlope(R: number, chi: number): number {
  if (chi >= 0.999999 || R <= 0) return 0.0;
  const kap = normalizedSurfaceGravity(chi);
  if (kap <= 1e-9) return 0.0;
  const rH = conformalHorizonRadius(chi);
  const a0 = CONFORMAL_FUNNEL_CONSTANTS.CORE_CUTOFF_A0;
  const denomSq = R * R + a0 * rH * (a0 * rH);
  const denom = Math.sqrt(denomSq);
  const psi = 1.0 + rH / denom;
  const dPsiDR = -(rH * R) / (denomSq * denom);
  return -(CONFORMAL_FUNNEL_CONSTANTS.Y_VISUAL_SCALE * kap * dPsiDR) / (Math.LN2 * psi);
}

/**
 * Compute exact self-similar, 1:1 horizon-locked dyadic polar ring octaves across ALL chi in [0, 1):
 * - True physical ring spacing is NEVER capped: Delta_R_true(chi) = R_H(chi) / 3 = R_H0 / (3 * sqrt(1 - chi^2)).
 * - Every time Delta_R_true doubles past OCTAVE_MIN_STEP_RS, a self-similar mid-ring (stepA / 2) blooms smoothly
 *   from 0 -> 1 via smoothstep so the grid inflates endlessly at the EXACT speed of the horizon H(chi).
 * - Invariant: R_H(chi) / stepA === 3 * 2^m (EXACT INTEGER for every chi!), so the dashed brass horizon H(chi)
 *   ALWAYS coincides dead-on with a polar grid circle—zero drift, zero freezing, zero boundary pop!
 */
export function computeContinuousPolarStep(chi: number): {
  ringStepOuterRs: number;
  ringSubBlend: number;
} {
  const baseDr =
    CONFORMAL_FUNNEL_CONSTANTS.R_H0_RS / CONFORMAL_FUNNEL_CONSTANTS.HORIZON_RING_INDEX;
  const minStep = CONFORMAL_FUNNEL_CONSTANTS.OCTAVE_MIN_STEP_RS;

  if (chi >= 0.999999) {
    return { ringStepOuterRs: minStep * 1.5, ringSubBlend: 0.0 };
  }

  const lam = conformalDilatationFactor(chi);
  const dRTrue = baseDr * lam;
  const octave = dRTrue >= minStep ? Math.max(0, Math.floor(Math.log2(dRTrue / minStep))) : 0;
  const stepA = dRTrue / Math.pow(2.0, octave);
  const t = Math.max(0.0, Math.min(1.0, (stepA - minStep) / minStep));
  const ringSubBlend = t * t * (3.0 - 2.0 * t);

  return {
    ringStepOuterRs: stepA,
    ringSubBlend,
  };
}

/** Compute exact cumulative 3D wall arc length int_{r0}^{r1} sqrt(1 + (dY/dR)^2) dR via 2-point Gauss-Legendre. */
function integrateWallArc(r0: number, r1: number, chi: number, subSteps = 6): number {
  if (r1 <= r0) return 0.0;
  if (chi >= 0.999999) return r1 - r0;
  const h = (r1 - r0) / subSteps;
  const g0 = 0.5 - 0.5 / Math.sqrt(3);
  const g1 = 0.5 + 0.5 / Math.sqrt(3);
  let sum = 0.0;
  for (let i = 0; i < subSteps; i++) {
    const base = r0 + i * h;
    const s0 = conformalSurfaceSlope(base + g0 * h, chi);
    const s1 = conformalSurfaceSlope(base + g1 * h, chi);
    sum += 0.5 * h * (Math.hypot(1.0, s0) + Math.hypot(1.0, s1));
  }
  return sum;
}

/**
 * Build exact adaptive radial ring table for the full 360-deg distorted polar surface.
 * Concentric rings of the flat polar sheet (R = k * Delta_R) stretch vertically down the funnel wall
 * by exact sqrt(1 + (dY/dR)^2) inside the black hole, while expanding 1:1 with R_H outside!
 */
export function buildConformalFunnelData(chiRaw: number, ringCount = 192): ConformalFunnelData {
  const chi = Math.max(0, Math.min(1.15, chiRaw));
  const isConverged = chi >= 0.999999;
  const farR = CONFORMAL_FUNNEL_CONSTANTS.FAR_RADIUS_RS;

  const lam = isConverged ? Number.POSITIVE_INFINITY : conformalDilatationFactor(chi);
  const rH = isConverged ? Number.POSITIVE_INFINITY : conformalHorizonRadius(chi);
  const kap = isConverged ? 0.0 : normalizedSurfaceGravity(chi);
  const betaExt = isConverged ? 0.0 : Math.sqrt(Math.max(0.0, 1.0 - Math.pow(chi, 2 / 3)));

  const { ringStepOuterRs, ringSubBlend } = computeContinuousPolarStep(chi);

  // Smooth adaptive radial sampling (uses continuous rScale so mesh vertices NEVER jump around chi = 1!)
  const rScale = Math.min(Number.isFinite(rH) ? rH : 24.0, 24.0);
  const uMax = Math.asinh(farR / (0.35 * rScale));

  const radii = new Float64Array(ringCount);
  for (let i = 0; i < ringCount; i++) {
    const t = i / (ringCount - 1);
    radii[i] = 0.35 * rScale * Math.sinh(t * uMax);
  }
  radii[0] = 0.0;
  radii[ringCount - 1] = farR;

  const horizonArcLengthRs = isConverged
    ? Number.POSITIVE_INFINITY
    : integrateWallArc(0.0, rH, chi, 64);

  const interiorWallStretch = isConverged ? 1.0 : horizonArcLengthRs / rH;

  const rings: ConformalFunnelRing[] = new Array(ringCount);
  let cumArc = 0.0;
  for (let i = 0; i < ringCount; i++) {
    const r = radii[i]!;
    if (i > 0) {
      cumArc += integrateWallArc(radii[i - 1]!, r, chi, 4);
    }
    const y = conformalSurfaceHeight(r, chi);
    const slope = conformalSurfaceSlope(r, chi);
    const wallStretch = Math.hypot(1.0, slope);
    const invLen = 1.0 / wallStretch;

    rings[i] = {
      radius: r,
      height: y,
      slope,
      normalR: -slope * invLen,
      normalY: invLen,
      arcLength: cumArc,
      wallStretch,
      psi: conformalPotentialPsi(r, chi),
    };
  }

  return {
    chi,
    lambdaScale: lam,
    horizonRadiusRs: rH,
    kappaHat: kap,
    betaExt,
    ringStepOuterRs,
    ringSubBlend,
    horizonArcLengthRs,
    interiorWallStretch,
    apexY: rings[0]!.height,
    exteriorY: rings[ringCount - 1]!.height,
    isConverged,
    rings,
  };
}

/** Exact analytical point + normal sample on the conformal funnel at any radius R >= 0. */
export function sampleConformalFunnelAtR(
  data: ConformalFunnelData,
  R: number,
): ConformalSurfaceSample {
  const clampedR = Math.max(0, R);
  const slope = conformalSurfaceSlope(clampedR, data.chi);
  const wallStretch = Math.hypot(1.0, slope);
  const invLen = 1.0 / wallStretch;

  return {
    radius: clampedR,
    height: conformalSurfaceHeight(clampedR, data.chi),
    normalR: -slope * invLen,
    normalY: invLen,
    wallStretch,
  };
}
