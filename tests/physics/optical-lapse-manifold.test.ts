import { describe, expect, it } from 'vitest';
import {
  OPTICAL_LAPSE_CONSTANTS,
  PHOTON_SPHERE_U,
  buildOpticalLapseManifoldData,
  criticalImpactParameter,
  dilationContrast,
  evaluateOpticalLapsePoint,
  metricLapse,
  opticalRadius,
} from '@/physics';

describe('Exact Optical-Lapse Manifold M(chi): R = R_opt(u; chi) = u/sqrt(f), Y = H_0 * sqrt(f(u; chi))', () => {
  it('satisfies exact analytical coordinates R = R_opt(u; chi) and Y = H_0 * sqrt(f) across all chi < 1', () => {
    const H0 = OPTICAL_LAPSE_CONSTANTS.HEIGHT_SCALE;
    for (const chi of [0.0, 0.3, 0.7, 0.92, 0.98]) {
      const bCrit = criticalImpactParameter(chi);
      for (const rho of [-2.8, -1.2, -0.4, 0.0, 0.4, 1.2, 2.8]) {
        const pt = evaluateOpticalLapsePoint(rho, chi);
        expect(pt.radius).toBeCloseTo(bCrit * Math.cosh(rho), 10);
        expect(pt.radius).toBeCloseTo(opticalRadius(pt.u, chi), 8);
        expect(pt.sqrtF).toBeCloseTo(Math.sqrt(metricLapse(pt.u, chi)), 10);
        expect(pt.height).toBeCloseTo(H0 * pt.sqrtF, 10);
      }

      // Exact photon-sphere mouth at rho = 0: u = 1.5, R = b_crit, vertical tangent (normalR = -1, normalY = 0)
      const mouth = evaluateOpticalLapsePoint(0, chi);
      expect(mouth.u).toBeCloseTo(PHOTON_SPHERE_U, 12);
      expect(mouth.radius).toBeCloseTo(bCrit, 12);
      expect(mouth.normalR).toBeCloseTo(-1, 12);
      expect(mouth.normalY).toBeCloseTo(0, 12);
    }
  });

  it('proves strict non-self-intersection: Y_upper(R) - Y_lower(R) = (H_0 / R) * (u_2 - u_1) > 0 everywhere', () => {
    const H0 = OPTICAL_LAPSE_CONSTANTS.HEIGHT_SCALE;
    for (const chi of [0.0, 0.35, 0.75, 0.95]) {
      for (const rho of [0.15, 0.6, 1.4, 2.5, 3.2]) {
        const upper = evaluateOpticalLapsePoint(+rho, chi);
        const lower = evaluateOpticalLapsePoint(-rho, chi);
        expect(upper.radius).toBeCloseTo(lower.radius, 12);
        expect(upper.u).toBeGreaterThan(PHOTON_SPHERE_U);
        expect(lower.u).toBeLessThan(PHOTON_SPHERE_U);

        const diff = upper.height - lower.height;
        expect(diff).toBeGreaterThan(0);
        expect(diff).toBeCloseTo((H0 / upper.radius) * (upper.u - lower.u), 10);
      }
    }
  });

  it('matches finite-difference analytical derivatives dR/drho, dY/drho and exact orthogonal unit normals', () => {
    const eps = 1e-6;
    for (const chi of [0.0, 0.45, 0.85]) {
      for (const rho of [-2.2, -0.7, -0.1, 0.1, 0.7, 2.2]) {
        const p0 = evaluateOpticalLapsePoint(rho, chi);
        const pPlus = evaluateOpticalLapsePoint(rho + eps, chi);
        const pMinus = evaluateOpticalLapsePoint(rho - eps, chi);

        const fdR = (pPlus.radius - pMinus.radius) / (2 * eps);
        const fdY = (pPlus.height - pMinus.height) / (2 * eps);

        expect(p0.dRdrho).toBeCloseTo(fdR, 4);
        expect(p0.dYdrho).toBeCloseTo(fdY, 4);
        expect(Math.hypot(p0.normalR, p0.normalY)).toBeCloseTo(1.0, 11);
        expect(Math.abs(p0.normalR * p0.dRdrho + p0.normalY * p0.dYdrho)).toBeLessThan(1e-9);
      }
    }
  });

  it('collapses peak height strictly as H_0 * sqrt(1 - chi^(2/3)) -> 0 and unfolds completely flat at chi >= 1', () => {
    const H0 = OPTICAL_LAPSE_CONSTANTS.HEIGHT_SCALE;
    const chis = [0.0, 0.3, 0.6, 0.85, 0.96, 0.995];
    let prevMax = Infinity;
    for (const chi of chis) {
      const data = buildOpticalLapseManifoldData(chi, 64);
      expect(data.isFlatConverged).toBe(false);
      expect(data.maxHeight).toBeCloseTo(H0 * dilationContrast(chi), 12);
      expect(data.maxHeight).toBeLessThan(prevMax);
      prevMax = data.maxHeight;
    }

    for (const chi of [1.0, 1.15]) {
      const conv = buildOpticalLapseManifoldData(chi, 48);
      expect(conv.isFlatConverged).toBe(true);
      expect(conv.maxHeight).toBe(0);
      for (const r of conv.rings) {
        expect(r.height).toBe(0);
        expect(r.sqrtF).toBe(0);
      }
    }
  });
});
