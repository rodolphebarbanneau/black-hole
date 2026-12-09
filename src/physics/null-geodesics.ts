import { metricLapse, solveHorizons } from './sds-metric';

export interface GeodesicTraceResult {
  points: Array<{ x: number; y: number; z: number; u: number }>;
  outcome: 'captured' | 'escaped' | 'orbiting';
  /** Conserved angular momentum magnitude |L| */
  angularMomentum: number;
  /** Initial |L| drift relative error across the trajectory */
  maxAngularMomentumDrift: number;
}

/**
 * Exact 3D Cartesian RK4 integrator for null geodesics in Schwarzschild-de Sitter:
 *   d^2 x / dlambda_tilde^2 = -(3/2) * (L^2 / |x|^5) * x
 *
 * Mirrors the WebGL2 GLSL3 raytracer identically so automated unit tests verify
 * both angular-momentum conservation and the exact critical shadow angle!
 */
export function traceSdsNullGeodesic(options: {
  uObs: number;
  chi: number;
  /** Local viewing angle alpha from direct line to black hole center (0 = straight at BH) */
  alphaRad: number;
  maxSteps?: number;
  escapeCapU?: number;
}): GeodesicTraceResult {
  const { uObs, chi, alphaRad, maxSteps = 320, escapeCapU = 36 } = options;
  const fObs = metricLapse(uObs, chi);
  if (chi >= 1 || fObs <= 0) {
    return {
      points: [{ x: uObs, y: 0, z: 0, u: uObs }],
      outcome: 'captured',
      angularMomentum: 0,
      maxAngularMomentumDrift: 0,
    };
  }

  const { uBH, uCosmo } = solveHorizons(chi);
  const patchWidth = Math.max(Math.min(uCosmo - uBH, 40), 1e-4);
  const bhStopU = uBH + Math.min(0.008 * uBH, 0.015 * patchWidth);
  const escapeU = Math.max(uObs * 2.4, escapeCapU);

  // Place observer on +X axis: e_r = (1, 0, 0), transverse direction along +Z
  let px = uObs;
  let py = 0;
  let pz = 0;

  const sqrtFobs = Math.sqrt(fObs);
  let vx = -sqrtFobs * Math.cos(alphaRad);
  let vy = 0;
  let vz = Math.sin(alphaRad);

  // Conserved L = pos x vel = (0, -uObs * vz, 0)
  const initLy = pz * vx - px * vz;
  const L2 = initLy * initLy;
  const initL = Math.abs(initLy);

  const acc = (x: number, y: number, z: number): [number, number, number] => {
    const r2 = x * x + y * y + z * z;
    const invR = 1 / Math.sqrt(r2);
    const factor = -1.5 * L2 * invR * invR * invR * invR * invR;
    return [factor * x, factor * y, factor * z];
  };

  const points: Array<{ x: number; y: number; z: number; u: number }> = [
    { x: px, y: py, z: pz, u: uObs },
  ];

  let outcome: GeodesicTraceResult['outcome'] = 'orbiting';
  let maxDrift = 0;

  for (let step = 0; step < maxSteps; step++) {
    const r = Math.hypot(px, py, pz);
    if (r <= bhStopU) {
      outcome = 'captured';
      break;
    }
    if (r >= escapeU) {
      outcome = 'escaped';
      break;
    }

    const speed = Math.max(Math.hypot(vx, vy, vz), 1e-5);
    const vr = Math.abs(px * vx + py * vy + pz * vz) / Math.max(r, 1e-5);
    const inPatch = r < uCosmo + 0.04 * patchWidth;
    const angCoeff = r < 2.2 ? 0.065 : 0.18;
    const hAng = (angCoeff * r) / speed;
    const hRad = inPatch
      ? (0.28 * patchWidth) / Math.max(vr, 1e-6)
      : (0.40 * r) / Math.max(vr, 1e-6);
    const h = Math.max(0.0015, Math.min(hAng, hRad));

    const [a1x, a1y, a1z] = acc(px, py, pz);

    const p2x = px + 0.5 * h * vx;
    const p2y = py + 0.5 * h * vy;
    const p2z = pz + 0.5 * h * vz;
    const v2x = vx + 0.5 * h * a1x;
    const v2y = vy + 0.5 * h * a1y;
    const v2z = vz + 0.5 * h * a1z;
    const [a2x, a2y, a2z] = acc(p2x, p2y, p2z);

    const p3x = px + 0.5 * h * v2x;
    const p3y = py + 0.5 * h * v2y;
    const p3z = pz + 0.5 * h * v2z;
    const v3x = vx + 0.5 * h * a2x;
    const v3y = vy + 0.5 * h * a2y;
    const v3z = vz + 0.5 * h * a2z;
    const [a3x, a3y, a3z] = acc(p3x, p3y, p3z);

    const p4x = px + h * v3x;
    const p4y = py + h * v3y;
    const p4z = pz + h * v3z;
    const v4x = vx + h * a3x;
    const v4y = vy + h * a3y;
    const v4z = vz + h * a3z;
    const [a4x, a4y, a4z] = acc(p4x, p4y, p4z);

    px += (h / 6) * (vx + 2 * v2x + 2 * v3x + v4x);
    py += (h / 6) * (vy + 2 * v2y + 2 * v3y + v4y);
    pz += (h / 6) * (vz + 2 * v2z + 2 * v3z + v4z);

    vx += (h / 6) * (a1x + 2 * a2x + 2 * a3x + a4x);
    vy += (h / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
    vz += (h / 6) * (a1z + 2 * a2z + 2 * a3z + a4z);

    const curR = Math.hypot(px, py, pz);
    points.push({ x: px, y: py, z: pz, u: curR });

    if (initL > 1e-8) {
      const curLy = pz * vx - px * vz;
      const drift = Math.abs(Math.abs(curLy) - initL) / initL;
      if (drift > maxDrift) maxDrift = drift;
    }
  }

  return {
    points,
    outcome,
    angularMomentum: initL,
    maxAngularMomentumDrift: maxDrift,
  };
}
