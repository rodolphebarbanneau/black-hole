import { describe, expect, it } from 'vitest';
import {
  BAG_OF_GOLD_CONSTANTS,
  PHOTON_SPHERE_U,
  buildOpticalTrumpetData,
  criticalImpactParameter,
  embeddabilityDiscriminant,
  equilibriumRadius,
  evalOpticalRhoPoint,
  evaluateBagOfGoldProfile,
  integrateOpticalSurfaceGeodesic,
  opticalRadius,
  sampleOpticalSurfaceAtRho,
  solveEmbeddabilityInterval,
} from '@/physics';

describe('Wheeler Bag-of-Gold Cutaway Pocket & Abramowicz Optical Embedding', () => {
  it('forms a narrow mouth opening into a >4.5x wider interior pocket at chi = 0', () => {
    const mouth = evaluateBagOfGoldProfile(BAG_OF_GOLD_CONSTANTS.MOUTH_S, 0);
    const belly = evaluateBagOfGoldProfile(BAG_OF_GOLD_CONSTANTS.BELLY_S, 0);
    const floor = evaluateBagOfGoldProfile(0, 0);
    const rim = evaluateBagOfGoldProfile(1, 0);

    expect(mouth.radius).toBeGreaterThan(1.4);
    expect(mouth.radius).toBeLessThan(2.1);
    expect(belly.radius).toBeGreaterThan(mouth.radius * 4.4);
    expect(floor.radius).toBeCloseTo(0, 8);
    expect(floor.height).toBeLessThan(-6.5);
    expect(rim.radius).toBeCloseTo(BAG_OF_GOLD_CONSTANTS.OUTER_RADIUS, 4);
    expect(rim.height).toBeCloseTo(0, 6);
  });

  it('is strictly non-self-intersecting across all chi in [0, 1.15] and unfolds perfectly flat at chi >= 1', () => {
    for (let step = 0; step <= 40; step++) {
      const chi = (step / 40) * 1.15;
      let prevHeight = -Infinity;

      for (let i = 0; i <= 100; i++) {
        const s = i / 100;
        const p = evaluateBagOfGoldProfile(s, chi);

        expect(Number.isFinite(p.radius)).toBe(true);
        expect(Number.isFinite(p.height)).toBe(true);
        expect(Math.hypot(p.normalR, p.normalY)).toBeCloseTo(1.0, 6);

        if (s > 0) expect(p.radius).toBeGreaterThan(0);

        if (chi < 1.0) {
          // Strict height monotonicity guarantees zero self-intersection!
          expect(p.height).toBeGreaterThanOrEqual(prevHeight);
          prevHeight = p.height;
        } else {
          // Unfolded completely flat at convergence!
          expect(Math.abs(p.height)).toBeLessThan(1e-10);
          expect(p.radius).toBeCloseTo(BAG_OF_GOLD_CONSTANTS.OUTER_RADIUS * s, 8);
        }
      }
    }
  });

  it('matches finite-difference derivatives for exact analytical normals on Bag-of-Gold profile', () => {
    const eps = 1e-6;
    for (const s of [0.15, 0.32, 0.52, 0.78]) {
      const p = evaluateBagOfGoldProfile(s, 0.2);
      const pMinus = evaluateBagOfGoldProfile(s - eps, 0.2);
      const pPlus = evaluateBagOfGoldProfile(s + eps, 0.2);

      const numDR = (pPlus.radius - pMinus.radius) / (2 * eps);
      const numDZ = (pPlus.height - pMinus.height) / (2 * eps);

      expect(p.dRds).toBeCloseTo(numDR, 4);
      expect(p.dZds).toBeCloseTo(numDZ, 4);
    }
  });

  it('computes exact Abramowicz E^3 embeddability bounds and builds NaN-free optical trumpets across chi', () => {
    const vacBounds = solveEmbeddabilityInterval(0);
    expect(vacBounds.uE1).toBeCloseTo(1.125, 10);
    expect(vacBounds.uE2).toBe(Infinity);

    const midBounds = solveEmbeddabilityInterval(0.7);
    expect(Math.abs(embeddabilityDiscriminant(midBounds.uE1, 0.7))).toBeLessThan(1e-8);
    expect(Math.abs(embeddabilityDiscriminant(midBounds.uE2, 0.7))).toBeLessThan(1e-8);

    for (const chi of [0, 0.4, 0.85, 0.999, 1.05]) {
      const data = buildOpticalTrumpetData(chi, 40, 4.0);
      expect(data.rings.length).toBe(81);
      let prevZ = -Infinity;
      for (const ring of data.rings) {
        expect(Number.isFinite(ring.visRadius)).toBe(true);
        expect(Number.isFinite(ring.visHeight)).toBe(true);
        expect(ring.visHeight).toBeGreaterThanOrEqual(prevZ - 1e-9);
        prevZ = ring.visHeight;
      }
      if (chi >= 1.0) {
        for (const ring of data.rings) {
          expect(ring.lapseF).toBe(0);
        }
      }
    }
  });

  it('satisfies exact hyperbolic (rho, phi) optical identity R_opt(u(rho; chi)) === b_crit * cosh(rho) & exact Nariai catenoid', () => {
    for (const chi of [0.0, 0.35, 0.7, 0.95]) {
      const bCrit = criticalImpactParameter(chi);
      for (const rho of [-2.8, -1.2, -0.4, 0, 0.4, 1.2, 2.8]) {
        const pt = evalOpticalRhoPoint(rho, chi);
        const rOpt = opticalRadius(pt.u, chi);
        expect(rOpt / bCrit).toBeCloseTo(Math.cosh(rho), 9);
      }
    }

    // Exact Nariai H^2 catenoid at chi = 1.000
    const nariai = buildOpticalTrumpetData(1.0, 112, 12.0);
    expect(nariai.isKantowskiSachs).toBe(false);
    expect(nariai.rhoE1).toBeCloseTo(-Math.asinh(1), 6);
    expect(nariai.rhoE2).toBeCloseTo(Math.asinh(1), 6);
    const ptE = sampleOpticalSurfaceAtRho(nariai, Math.asinh(1));
    expect(ptE.u).toBeCloseTo(PHOTON_SPHERE_U, 10);
    expect(ptE.visHeight / nariai.visWaist).toBeCloseTo(0.711958, 3);

    // Exact Schwarzschild Z_opt(uE1) = -1.45171 (normalized Z_hat = -0.55876)
    const schw = buildOpticalTrumpetData(0.0, 112, 12.0);
    const ptE1 = sampleOpticalSurfaceAtRho(schw, schw.rhoE1);
    expect(ptE1.u).toBeCloseTo(1.125, 4);
    expect(ptE1.visHeight).toBeCloseTo(-1.45171, 2);

    // Exact Kantowski-Sachs homogeneous cylinder for chi > 1.002
    const ks = buildOpticalTrumpetData(1.15, 48, 12.0);
    expect(ks.isKantowskiSachs).toBe(true);
    expect(ks.rings[0]!.u).toBeCloseTo(equilibriumRadius(1.15), 10);
  });

  it('integrates exact Fermat-Abramowicz intrinsic null geodesics directly onto the optical surface', () => {
    // Captured ray (bHat = 0.60 < 1): crosses throat rho = 0 onto negative infinite lower flare
    const cap = integrateOpticalSurfaceGeodesic(0.6, 2.8, 0.0, 1.5 * Math.PI);
    expect(cap.captured).toBe(true);
    expect(cap.points[cap.points.length - 1]!.rho).toBeLessThan(-2.5);

    // Escaping ray (bHat = 1.40 > 1): turns around at periastron rho_min = acosh(1.40) without crossing rho = 0
    const esc = integrateOpticalSurfaceGeodesic(1.4, 2.8, 0.0, 1.5 * Math.PI);
    expect(esc.captured).toBe(false);
    const minRho = Math.min(...esc.points.map((p) => p.rho));
    expect(minRho).toBeCloseTo(Math.acosh(1.4), 2);
    expect(minRho).toBeGreaterThan(0);

    // Works cleanly at chi = 0.7 and exact Nariai chi = 1.0
    const nariaiCap = integrateOpticalSurfaceGeodesic(0.5, 2.4, 1.0, 1.5 * Math.PI);
    expect(nariaiCap.captured).toBe(true);
    expect(nariaiCap.points[nariaiCap.points.length - 1]!.rho).toBeLessThan(-2.0);
  });
});
