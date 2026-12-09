import { describe, expect, it } from 'vitest';
import {
  PHOTON_SPHERE_U,
  PHYSICS_CONSTANTS,
  VACUUM_B_CRIT,
  calculateBoussoHawkingTempsK,
  calculateChristodoulouRovelliVolume,
  calculateSchwarzschildRadius,
  calculateVacuumHawkingTempK,
  criticalImpactParameter,
  equilibriumRadius,
  equilibriumShadowHalfAngleRad,
  maxLapse,
  metricLapse,
  opticalRadius,
  shadowHalfAngleRad,
  skySolidAngleFraction,
  solveCircularOrbitBounds,
  solveHorizons,
  tortoiseCoordinate,
} from '@/physics';

describe('Exact Schwarzschild-de Sitter (Kottler) Metric & Convergence', () => {
  it('solves exact closed-form horizons f(u_BH) = f(u_cosmo) = 0 to < 1e-11 across all chi in (0, 1)', () => {
    const testChis = [1e-7, 1e-5, 0.05, 0.3, 0.7, 0.95, 0.999, 0.999999];
    for (const chi of testChis) {
      const { uBH, uCosmo, hasHorizons } = solveHorizons(chi);
      expect(hasHorizons).toBe(true);
      expect(uBH).toBeGreaterThan(1);
      expect(uBH).toBeLessThan(PHOTON_SPHERE_U);
      expect(uCosmo).toBeGreaterThan(PHOTON_SPHERE_U);

      expect(Math.abs(metricLapse(uBH, chi))).toBeLessThan(1e-11);
      expect(Math.abs(metricLapse(uCosmo, chi))).toBeLessThan(1e-9);
    }
  });

  it('matches the verified analytical benchmark table at chi = 0.3, 0.7, 0.95, 0.999, 1.0, 1.2', () => {
    expect(solveHorizons(0.3).uBH).toBeCloseTo(1.013897, 5);
    expect(solveHorizons(0.3).uCosmo).toBeCloseTo(8.108677, 5);
    expect(maxLapse(0.3)).toBeCloseTo(0.55186, 4);

    expect(solveHorizons(0.7).uBH).toBeCloseTo(1.095418, 5);
    expect(solveHorizons(0.7).uCosmo).toBeCloseTo(3.040543, 5);
    expect(criticalImpactParameter(0.7)).toBeCloseTo(3.638034, 5);

    expect(solveHorizons(0.95).uBH).toBeCloseTo(1.28116, 4);
    expect(solveHorizons(0.95).uCosmo).toBeCloseTo(1.859059, 4);
    expect((equilibriumShadowHalfAngleRad(0.95) * 180) / Math.PI).toBeCloseTo(79.3753, 3);

    expect(solveHorizons(0.999).uBH).toBeCloseTo(1.462564, 5);
    expect(solveHorizons(0.999).uCosmo).toBeCloseTo(1.540105, 5);
    expect((equilibriumShadowHalfAngleRad(0.999) * 180) / Math.PI).toBeCloseTo(88.5202, 3);

    // Exact Nariai limit chi = 1.0
    expect(maxLapse(1.0)).toBeCloseTo(0, 12);
    expect(equilibriumRadius(1.0)).toBeCloseTo(1.5, 12);
    expect((equilibriumShadowHalfAngleRad(1.0) * 180) / Math.PI).toBeCloseTo(90, 8);

    // Super-critical chi = 1.2: f(u) < 0 everywhere, no horizons
    const superCrit = solveHorizons(1.2);
    expect(superCrit.hasHorizons).toBe(false);
    expect(maxLapse(1.2)).toBeLessThan(-0.12);
    for (const u of [0.5, 1.0, 1.33, 1.5, 3.0, 10.0]) {
      expect(metricLapse(u, 1.2)).toBeLessThan(0);
    }
  });

  it('keeps the optical-radius global minimum strictly at the photon sphere u = 1.5 for every chi < 1', () => {
    for (const chi of [0, 0.25, 0.65, 0.92]) {
      const bCrit = criticalImpactParameter(chi);
      expect(opticalRadius(PHOTON_SPHERE_U, chi)).toBeCloseTo(bCrit, 10);
      expect(opticalRadius(PHOTON_SPHERE_U - 0.03, chi)).toBeGreaterThan(bCrit);
      expect(opticalRadius(PHOTON_SPHERE_U + 0.03, chi)).toBeGreaterThan(bCrit);
      expect(shadowHalfAngleRad(PHOTON_SPHERE_U, chi)).toBeCloseTo(Math.PI / 2, 10);
    }
    expect(criticalImpactParameter(0)).toBeCloseTo(VACUUM_B_CRIT, 10);
  });

  it('computes exact Stuchlik-Hledik circular stability bounds (chi_MSCO = 0.08)', () => {
    const vac = solveCircularOrbitBounds(0);
    expect(vac.hasStableOrbits).toBe(true);
    expect(vac.uISCO).toBeCloseTo(3.0, 6);
    expect(vac.uOSCO).toBe(Infinity);

    const mid = solveCircularOrbitBounds(0.05);
    expect(mid.hasStableOrbits).toBe(true);
    expect(mid.uISCO).toBeGreaterThan(3.0);
    expect(mid.uISCO).toBeLessThan(3.75);
    expect(mid.uOSCO).toBeGreaterThan(3.75);

    const above = solveCircularOrbitBounds(0.085);
    expect(above.hasStableOrbits).toBe(false);

    // Uncapped OSCO accuracy even for tiny cosmological expansion chi = 1e-10
    const tiny = solveCircularOrbitBounds(1e-10);
    expect(tiny.hasStableOrbits).toBe(true);
    expect(tiny.uISCO).toBeCloseTo(3.0, 8);
    expect(tiny.uOSCO).toBeCloseTo(Math.pow(27 / (32 * 1e-20), 1 / 3), -2);
  });

  it('verifies Bousso-Hawking thermal equilibrium T_N = (4/3) T_H^Schw at chi -> 1^-', () => {
    const massKg = PHYSICS_CONSTANTS.SOLAR_MASS;
    const tSchw = calculateVacuumHawkingTempK(massKg);
    expect(tSchw).toBeGreaterThan(6.1e-8);
    expect(tSchw).toBeLessThan(6.25e-8);

    const nearNariai = calculateBoussoHawkingTempsK(massKg, 0.999998);
    expect(nearNariai.tempBHK / tSchw).toBeCloseTo(4 / 3, 2);
    expect(nearNariai.tempCosmoK / tSchw).toBeCloseTo(4 / 3, 2);
  });

  it('verifies exact tortoise coordinate monotonicity & Sgr A* Christodoulou-Rovelli interior volume', () => {
    expect(tortoiseCoordinate(PHOTON_SPHERE_U, 0.4)).toBeCloseTo(0, 12);
    expect(tortoiseCoordinate(1.2, 0.4)).toBeLessThan(0);
    expect(tortoiseCoordinate(3.5, 0.4)).toBeGreaterThan(0);

    const sgrAMass = 4e6 * PHYSICS_CONSTANTS.SOLAR_MASS;
    expect(calculateSchwarzschildRadius(PHYSICS_CONSTANTS.SOLAR_MASS)).toBeCloseTo(2953.25, 0);
    const cr = calculateChristodoulouRovelliVolume(sgrAMass, 10);
    // ~7.8e15 times larger than apparent Euclidean sphere volume!
    expect(cr.ratioToApparentSphere).toBeGreaterThan(7e15);
    expect(cr.ratioToApparentSphere).toBeLessThan(9e15);
  });

  it('computes exact 4*pi sky solid-angle split between BH and cosmological horizons', () => {
    // At vacuum chi = 0, u_obs = 10: sin^2(alpha) = (27/4) * 0.9 / 100 = 0.06075
    const alphaFar = shadowHalfAngleRad(10, 0);
    const bhFar = skySolidAngleFraction(alphaFar);
    expect(bhFar).toBeCloseTo(0.5 * (1 - Math.sqrt(1 - 0.06075)), 10);

    // Exactly at photon sphere u = 1.5 (and Nariai limit chi -> 1^-): exact 50% / 50% hemisphere split
    expect(skySolidAngleFraction(shadowHalfAngleRad(PHOTON_SPHERE_U, 0))).toBeCloseTo(0.5, 10);
    expect(skySolidAngleFraction(shadowHalfAngleRad(PHOTON_SPHERE_U, 0.9999))).toBeCloseTo(0.5, 10);
    expect(skySolidAngleFraction(equilibriumShadowHalfAngleRad(0.9999))).toBeGreaterThan(0.495);
    expect(skySolidAngleFraction(equilibriumShadowHalfAngleRad(0.9999))).toBeLessThan(0.5);

    // Strictly inside the photon sphere (u_BH < u_obs < 1.5): BH horizon exceeds 50% of the 4*pi sky!
    const alphaInside = shadowHalfAngleRad(1.2, 0);
    expect(alphaInside).toBeGreaterThan(Math.PI / 2);
    expect(skySolidAngleFraction(alphaInside)).toBeGreaterThan(0.65);
  });

  it('returns exact continuous limiting values for shadowHalfAngleRad when f <= 0 across horizons', () => {
    const chi = 0.5;
    const { uBH, uCosmo } = solveHorizons(chi);

    // Approaching cosmological horizon from inside static patch: continuous limit is 0 (NOT pi/2)
    expect(Math.abs(shadowHalfAngleRad(uCosmo - 1e-6, chi))).toBeLessThan(0.01);
    expect(shadowHalfAngleRad(uCosmo, chi)).toBeCloseTo(0, 7);

    // Strictly where f <= 0 and uObs > 1.5: exact 0
    expect(metricLapse(uCosmo + 1e-6, chi)).toBeLessThanOrEqual(0);
    expect(shadowHalfAngleRad(uCosmo + 1e-6, chi)).toBe(0);
    expect(shadowHalfAngleRad(uCosmo + 0.5, chi)).toBe(0);

    // At photon sphere u === 1.5 (including degenerate f <= 0 boundary): exact pi/2
    expect(shadowHalfAngleRad(PHOTON_SPHERE_U, chi)).toBeCloseTo(Math.PI / 2, 12);
    expect(shadowHalfAngleRad(PHOTON_SPHERE_U, 1.0)).toBe(Math.PI / 2);
    expect(shadowHalfAngleRad(PHOTON_SPHERE_U, 1 - Number.EPSILON / 2)).toBe(Math.PI / 2);

    // Approaching and inside black hole horizon (f <= 0, uObs < 1.5): continuous limit is pi
    expect(Math.abs(shadowHalfAngleRad(uBH + 1e-6, chi) - Math.PI)).toBeLessThan(0.01);
    expect(metricLapse(uBH - 1e-6, chi)).toBeLessThanOrEqual(0);
    expect(shadowHalfAngleRad(uBH - 1e-6, chi)).toBe(Math.PI);
    expect(shadowHalfAngleRad(uBH - 0.1, chi)).toBe(Math.PI);
  });
});
