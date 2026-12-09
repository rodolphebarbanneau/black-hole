import { describe, expect, it } from 'vitest';
import {
  PHOTON_SPHERE_U,
  criticalImpactParameter,
  equilibriumRadius,
  evaluateCurvatureInvariants,
  metricLapse,
  penroseCosmoExteriorPoint,
  penroseInteriorPoint,
  penroseStaticPatchPoint,
  solveHorizons,
  superCriticalConformalTime,
  weylRicciCrossoverRadius,
} from '@/physics';

function simpsonIntegral(fn: (x: number) => number, a: number, b: number, panels: number): number {
  const n = panels % 2 === 0 ? panels : panels + 1;
  const h = (b - a) / n;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
  }
  return (sum * h) / 3;
}

describe('Exact SdS Curvature Invariants (Kretschmann, Weyl/Ricci, Optical Gaussian K)', () => {
  it('satisfies exact orthogonal Weyl + Ricci = Kretschmann and Nariai value 128/81', () => {
    const nariai = evaluateCurvatureInvariants(PHOTON_SPHERE_U, 1.0);
    expect(nariai.weyl).toBeCloseTo(256 / 243, 12);
    expect(nariai.ricci).toBeCloseTo(128 / 243, 12);
    expect(nariai.kretschmann).toBeCloseTo(128 / 81, 12);
    expect(nariai.weyl + nariai.ricci).toBeCloseTo(nariai.kretschmann, 12);

    // Pure Schwarzschild: zero Ricci, infinite Weyl-Ricci crossover
    const schw = evaluateCurvatureInvariants(2.0, 0.0);
    expect(schw.ricci).toBe(0);
    expect(schw.weyl).toBeCloseTo(12 / 64, 12);
    expect(schw.weylRicciCrossoverU).toBe(Infinity);
  });

  it('matches exact Weyl-Ricci crossover radius u_WR and exact 2:1 ratio at u_eq', () => {
    for (const chi of [0.1, 0.35, 0.7, 0.95, 1.2]) {
      const uWR = weylRicciCrossoverRadius(chi);
      const atWR = evaluateCurvatureInvariants(uWR, chi);
      expect(atWR.weyl).toBeCloseTo(atWR.ricci, 10);

      // Exact identity: at u_eq = (3/2) chi^(-2/3), Weyl / Ricci === 2 identically!
      const uEq = equilibriumRadius(chi);
      const atEq = evaluateCurvatureInvariants(uEq, chi);
      expect(atEq.weyl / atEq.ricci).toBeCloseTo(2.0, 10);
    }
  });

  it('evaluates exact optical Gaussian curvature K_opt(1.5; chi) = -1/b_crit^2 and stays negative on static patch', () => {
    for (const chi of [0.0, 0.25, 0.55, 0.85, 0.98]) {
      const bCrit = criticalImpactParameter(chi);
      const atPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, chi);
      expect(atPh.opticalGaussianK).toBeCloseTo(-1 / (bCrit * bCrit), 12);

      // Strictly hyperbolic (K_opt < 0) across entire static patch (u_BH, u_cosmo)
      const { uBH, uCosmo } = solveHorizons(chi);
      const uMax = Number.isFinite(uCosmo) ? uCosmo : 40;
      for (let i = 1; i <= 25; i++) {
        const u = uBH + ((uMax - uBH) * i) / 26;
        expect(evaluateCurvatureInvariants(u, chi).opticalGaussianK).toBeLessThan(0);
      }
    }

    // Nariai saddle flattens to K_opt(1.5; 1) = 0
    expect(evaluateCurvatureInvariants(PHOTON_SPHERE_U, 1.0).opticalGaussianK).toBeCloseTo(0, 12);
  });
});

describe('Exact 4-Regime Penrose-Carter Conformal Coordinate Maps', () => {
  it('places the photon sphere u = 1.5 strictly on vertical centerline X = pi/4 in Region I', () => {
    for (const chi of [0.0, 0.35, 0.75, 0.95]) {
      for (const t of [-4, -1.5, 0, 1.5, 4]) {
        const pt = penroseStaticPatchPoint(PHOTON_SPHERE_U, t, chi);
        expect(pt.x).toBeCloseTo(Math.PI * 0.25, 11);
        expect(Math.abs(pt.t)).toBeLessThan(Math.PI * 0.25);
      }

      // Approaching horizons along t = 0 approaches diamond corners (0,0) and (pi/2,0)
      const { uBH, uCosmo } = solveHorizons(chi);
      const nearBH = penroseStaticPatchPoint(uBH + 1e-6, 0, chi);
      expect(nearBH.x).toBeLessThan(0.05);
      expect(Math.abs(nearBH.t)).toBeLessThan(1e-10);

      if (Number.isFinite(uCosmo)) {
        const nearCosmo = penroseStaticPatchPoint(uCosmo - 1e-6, 0, chi);
        expect(nearCosmo.x).toBeGreaterThan(Math.PI * 0.5 - 0.05);
        expect(Math.abs(nearCosmo.t)).toBeLessThan(1e-10);
      }
    }
  });

  it('maps the r = 0 spacelike singularity strictly to horizontal T = +pi/4 in Region II', () => {
    for (const chi of [0.0, 0.4, 0.85]) {
      for (const t of [-3, -0.8, 0, 0.8, 3]) {
        const sing = penroseInteriorPoint(1e-9, t, chi);
        expect(sing.t).toBeCloseTo(Math.PI * 0.25, 6);
        expect(sing.x).toBeGreaterThan(-Math.PI * 0.25);
        expect(sing.x).toBeLessThan(Math.PI * 0.25);
      }
    }
  });

  it('maps future cosmological infinity I+ strictly to horizontal T = +pi/4 in Region III', () => {
    for (const chi of [0.25, 0.65, 0.92]) {
      for (const t of [-3, -0.6, 0, 0.6, 3]) {
        const scriPlus = penroseCosmoExteriorPoint(1e6, t, chi);
        expect(scriPlus.t).toBeCloseTo(Math.PI * 0.25, 4);
        expect(scriPlus.x).toBeGreaterThan(Math.PI * 0.25);
        expect(scriPlus.x).toBeLessThan(Math.PI * 0.75);
      }
    }
  });

  it('matches closed-form super-critical conformal time eta(u; chi) to numerical Simpson quadrature', () => {
    for (const chi of [1.05, 1.2, 1.5]) {
      const atZero = superCriticalConformalTime(0, chi);
      const atInf = superCriticalConformalTime(Infinity, chi);
      expect(atZero.eta).toBeCloseTo(0, 12);
      expect(atZero.normalizedT).toBeCloseTo(-Math.PI * 0.25, 12);
      expect(atInf.eta).toBeCloseTo(atInf.etaTotal, 12);
      expect(atInf.normalizedT).toBeCloseTo(Math.PI * 0.25, 12);

      let prevEta = 0;
      for (const u of [0.4, 1.2, 2.5, 6.0, 15.0]) {
        const res = superCriticalConformalTime(u, chi);
        expect(res.eta).toBeGreaterThan(prevEta);
        expect(res.eta).toBeLessThan(res.etaTotal);
        prevEta = res.eta;

        // Avoid u=0 removable 0/0 in 1/|f(u)| by using exact u / (1 - u + (4/27) chi^2 u^3)
        const integrand = (x: number) =>
          x === 0 ? 0 : 1 / Math.abs(metricLapse(x, chi));
        const numEta = simpsonIntegral(integrand, 0, u, 2000);
        expect(res.eta).toBeCloseTo(numEta, 7);
      }
    }
  });
});
