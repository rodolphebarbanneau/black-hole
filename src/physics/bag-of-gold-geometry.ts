import {
  PHOTON_SPHERE_U,
  clamp,
  dilationContrast,
  metricLapse,
  solveHorizons,
} from './sds-metric';

export const BAG_OF_GOLD_CONSTANTS = {
  /** Outer radius of the flat exterior laboratory sheet (scene units) */
  OUTER_RADIUS: 13.5,
  /** Intrinsic radial parameter s of the narrow apparent mouth (photon sphere u = 1.5) */
  MOUTH_S: 0.52,
  /** Intrinsic radial parameter s of the event horizon throat neck */
  HORIZON_S: 0.46,
  /** Intrinsic radial parameter s of the widest interior pocket belly */
  BELLY_S: 0.26,
  /** Maximum vertical pocket depth at chi = 0 */
  BASE_DEPTH: 7.4,
} as const;

export interface BagProfilePoint {
  s: number;
  /** Cylindrical radius R(s; chi) */
  radius: number;
  /** Vertical elevation Z(s; chi) (mapped to Three.js Y axis; <= 0) */
  height: number;
  /** Exact analytical radial derivative dR/ds */
  dRds: number;
  /** Exact analytical vertical derivative dZ/ds */
  dZds: number;
  /** Unit upward/inward surface normal radial component */
  normalR: number;
  /** Unit upward/inward surface normal vertical component */
  normalY: number;
  /** Physical SdS coordinate u = r / r_s (mapped cleanly across exterior, clamping smoothly inside pocket) */
  physicalU: number;
  /** Effective local metric lapse f_eff in [0, 1] used for mineral heatmap & clock speeds */
  effectiveLapse: number;
  /** Continuous optical ruler coordinate xi(s; chi) for Poincaré tiling & Huygens wavefronts */
  opticalCoord: number;
}

export interface ClockStationSample {
  id: string;
  label: string;
  s: number;
  radius: number;
  height: number;
  normalR: number;
  normalY: number;
  physicalU: number;
  /** Effective metric lapse f_k (radial light speed c_rad / c) */
  lapseF: number;
  /** Local light-clock rate sqrt(f_k) */
  clockRate: number;
}

const SIGMOID_END = 1 / (1 + Math.exp((1 - 0.36) / 0.088));

/**
 * Exact C^infinity Wheeler "Bag of Gold" Pocket-to-Flat homotopy (zero self-intersection for all chi).
 * Driven directly by exact SdS dilation contrast gamma(chi) = sqrt(max(0, 1 - chi^(2/3))):
 *   - chi = 0 (gamma = 1): small circular mouth (R = 1.73) opening into a 4.7x-wider pocket chamber (R = 8.15)
 *   - chi -> 1 (gamma -> 0): pocket unfolds smoothly into ONE flat uniform plane Z = 0, R = 13.5 * s
 */
export function evaluateBagOfGoldProfile(sRaw: number, chi: number): BagProfilePoint {
  const s = clamp(sRaw, 0, 1);
  const gamma = dilationContrast(chi);
  const rMax = BAG_OF_GOLD_CONSTANTS.OUTER_RADIUS;

  // Belly bulge term: +4.9 * exp(-(s - 0.25)^2 / (2 * 0.115^2)) * (1 - exp(-(s / 0.09)^2))
  const d1 = (s - 0.25) / 0.115;
  const e1 = Math.exp(-0.5 * d1 * d1);
  const de1 = e1 * (-d1 / 0.115);

  const w1Arg = s / 0.09;
  const w1Exp = Math.exp(-w1Arg * w1Arg);
  const w1 = 1 - w1Exp;
  const dw1 = w1Exp * ((2 * w1Arg) / 0.09);

  const belly = 4.9 * e1 * w1;
  const dBelly = 4.9 * (de1 * w1 + e1 * dw1);

  // Mouth pinch term: -5.60 * exp(-(s - 0.52)^2 / (2 * 0.095^2)) * (1 - exp(-(s / 0.15)^2))
  const d2 = (s - 0.52) / 0.095;
  const e2 = Math.exp(-0.5 * d2 * d2);
  const de2 = e2 * (-d2 / 0.095);

  const w2Arg = s / 0.15;
  const w2Exp = Math.exp(-w2Arg * w2Arg);
  const w2 = 1 - w2Exp;
  const dw2 = w2Exp * ((2 * w2Arg) / 0.15);

  const pinch = -5.6 * e2 * w2;
  const dPinch = -5.6 * (de2 * w2 + e2 * dw2);

  const rBag = rMax * s + belly + pinch;
  const dRBag = rMax + dBelly + dPinch;

  // Strictly monotonic height Z_bag(s) (guarantees zero self-intersection for every gamma > 0!)
  const sigArg = (s - 0.36) / 0.088;
  const sig = 1 / (1 + Math.exp(sigArg));
  const dSig = -sig * (1 - sig) / 0.088;
  const zBag = -BAG_OF_GOLD_CONSTANTS.BASE_DEPTH * (sig - SIGMOID_END);
  const dZBag = -BAG_OF_GOLD_CONSTANTS.BASE_DEPTH * dSig; // strictly > 0 everywhere!

  const radius = (1 - gamma) * (rMax * s) + gamma * rBag;
  const dRds = (1 - gamma) * rMax + gamma * dRBag;
  const height = gamma * zBag;
  const dZds = gamma * dZBag;

  // Upward/inward unit normal in (R, Y) plane: n_+ = (-dZds, dRds) / len
  // Verify: on flat exterior (dRds > 0, dZds = 0) -> (0, +1) straight up!
  // On pocket floor (dRds > 0, dZds ~ 0) -> (0, +1) straight up into chamber!
  // On overhanging ceiling (dRds < 0, dZds > 0) -> (-, -) pointing inward toward room center!
  const nx = -dZds;
  const ny = dRds;
  const len = Math.hypot(nx, ny);
  const normalR = len > 1e-8 ? nx / len : 0;
  const normalY = len > 1e-8 ? ny / len : 1;

  // Physical SdS coordinate mapping across the exterior sheet s in [MOUTH_S, 1]
  const sNeck = BAG_OF_GOLD_CONSTANTS.MOUTH_S;
  const { uBH, uCosmo, hasHorizons } = solveHorizons(chi);
  const uExtMax = hasHorizons ? Math.min(11.5, uCosmo - 0.04 * (uCosmo - PHOTON_SPHERE_U)) : PHOTON_SPHERE_U;

  let physicalU: number;
  let effectiveLapse: number;

  if (s >= sNeck) {
    const q = (s - sNeck) / (1 - sNeck);
    physicalU = PHOTON_SPHERE_U + Math.max(0, uExtMax - PHOTON_SPHERE_U) * Math.pow(q, 1.45);
    effectiveLapse = chi >= 1 ? 0 : clamp(metricLapse(physicalU, chi), 0, 1);
  } else {
    // Inside the mouth (s < MOUTH_S): smoothly drop through horizon toward deep horizon-dilated interior
    const innerT = s / sNeck; // 0 at deep center, 1 at mouth
    physicalU = uBH * (0.25 + 0.75 * innerT) + (PHOTON_SPHERE_U - uBH) * Math.pow(innerT, 3);
    const mouthF = chi >= 1 ? 0 : Math.max(0, metricLapse(PHOTON_SPHERE_U, chi));
    // Steep physical transition from photon sphere (f = 1/3*(1-chi^2)) down to horizon dilation (~0) inside pocket
    effectiveLapse = mouthF * Math.pow(innerT, 3.2);
  }

  // Optical coordinate xi(s; chi) for Poincaré-style packed interior tiles & Huygens wavefront propagation:
  // At chi = 0 (gamma = 1): tiles pack logarithmically denser inside the small mouth -> visually proves infinite interior room!
  // At chi -> 1 (gamma -> 0): exterior tiles condense and excess interior packing relaxes -> completely uniform flat grid!
  const flatScale = 14.0;
  const neckCoord = flatScale * sNeck;
  let opticalCoord: number;

  if (s >= sNeck) {
    const extSpan = s - sNeck;
    // As gamma -> 0, exterior optical length dilates smoothly to match the horizon-dilated interior density
    const extDensityBoost = 1 + (1 - gamma) * 1.45;
    opticalCoord = neckCoord + flatScale * extSpan * extDensityBoost;
  } else {
    const depth = sNeck - s;
    const packedLog = 4.6 * Math.log(1 + (7.5 * depth) / (s + 0.065));
    const uniformInterior = flatScale * depth * 2.45;
    opticalCoord = neckCoord - (gamma * packedLog + (1 - gamma) * uniformInterior);
  }

  return {
    s,
    radius,
    height,
    dRds,
    dZds,
    normalR,
    normalY,
    physicalU,
    effectiveLapse,
    opticalCoord,
  };
}

/**
 * Sample the 5 precision Einstein light-clock / light-cone stations along the cutaway profile rim.
 */
export function sampleBagClockStations(chi: number): ClockStationSample[] {
  const gamma = dilationContrast(chi);
  const gamma2 = gamma * gamma;

  const specs: Array<{ id: string; label: string; s: number; interiorLapseScale?: number }> = [
    { id: 'far-exterior', label: 'Outer Space', s: 0.90 },
    { id: 'approach', label: 'Gravity Well', s: 0.65 },
    { id: 'mouth', label: 'Mouth (1.5 r_s)', s: BAG_OF_GOLD_CONSTANTS.MOUTH_S },
    { id: 'belly', label: 'Pocket Wall', s: 0.28, interiorLapseScale: 0.045 },
    { id: 'floor', label: 'Deep Room', s: 0.11, interiorLapseScale: 0.008 },
  ];

  return specs.map((spec) => {
    const p = evaluateBagOfGoldProfile(spec.s, chi);
    const lapseF =
      spec.interiorLapseScale !== undefined
        ? spec.interiorLapseScale * gamma2
        : p.effectiveLapse;

    return {
      id: spec.id,
      label: spec.label,
      s: spec.s,
      radius: p.radius,
      height: p.height,
      normalR: p.normalR,
      normalY: p.normalY,
      physicalU: p.physicalU,
      lapseF,
      clockRate: Math.sqrt(Math.max(0, lapseF)),
    };
  });
}
