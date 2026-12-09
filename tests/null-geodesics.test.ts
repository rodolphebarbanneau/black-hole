import { describe, expect, it } from 'vitest';
import {
  integrateOpticalSurfaceGeodesic,
  resolveObserverRadius,
  shadowHalfAngleRad,
  traceSdsNullGeodesic,
} from '@/physics';

describe('3D Cartesian Schwarzschild-de Sitter Null Geodesic Integrator (GPU Mirror)', () => {
  it('conserves angular momentum and matches the exact analytical shadow angle at chi = 0', () => {
    const uObs = 10.0;
    const chi = 0.0;
    const exactAlpha = shadowHalfAngleRad(uObs, chi);
    const margin = (0.45 * Math.PI) / 180; // 0.45 degree margin on each side

    const inside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha - margin });
    const outside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha + margin });

    expect(inside.outcome).toBe('captured');
    expect(outside.outcome).toBe('escaped');
    expect(inside.maxAngularMomentumDrift).toBeLessThan(1e-4);
    expect(outside.maxAngularMomentumDrift).toBeLessThan(1e-4);
  });

  it('reproduces the exact expanded Schwarzschild-de Sitter shadow angle at chi = 0.60', () => {
    const uObs = 2.2; // Inside static patch (u_BH ~ 1.064, u_cosmo ~ 3.685)
    const chi = 0.6;
    const exactAlpha = shadowHalfAngleRad(uObs, chi);
    const margin = (0.5 * Math.PI) / 180;

    const inside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha - margin });
    const outside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha + margin });

    expect(inside.outcome).toBe('captured');
    expect(outside.outcome).toBe('escaped');
    expect(inside.maxAngularMomentumDrift).toBeLessThan(1e-4);
    expect(outside.maxAngularMomentumDrift).toBeLessThan(1e-4);
  });

  it('integrates accurately across r_c to asymptotic infinity even at chi = 0.9999', () => {
    const chi = 0.9999;
    const uObs = resolveObserverRadius(10, chi, false);
    const exactAlpha = shadowHalfAngleRad(uObs, chi);
    const margin = (0.1 * Math.PI) / 180;

    const inside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha - margin, maxSteps: 256, escapeCapU: 34 });
    const outside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha + margin, maxSteps: 256, escapeCapU: 34 });

    expect(inside.outcome).toBe('captured');
    expect(outside.outcome).toBe('escaped');
    expect(outside.points[outside.points.length - 1]!.u).toBeGreaterThanOrEqual(34);
    expect(inside.maxAngularMomentumDrift).toBeLessThan(1e-4);
    expect(outside.maxAngularMomentumDrift).toBeLessThan(1e-4);
  });

  it('inflates the fixed conformal stereographic BH shadow radius ~8x across chi in [0, 0.9999]', () => {
    const chis = [0, 0.3, 0.7, 0.9, 0.99, 0.999, 0.9999];
    const radii = chis.map((chi) => {
      const uObs = resolveObserverRadius(10, chi, false);
      return Math.tan(shadowHalfAngleRad(uObs, chi) * 0.5);
    });
    for (let i = 1; i < radii.length; i++) {
      expect(radii[i]!).toBeGreaterThan(radii[i - 1]!);
    }
    expect(radii[0]!).toBeCloseTo(0.125, 2);
    expect(radii[radii.length - 1]!).toBeGreaterThan(0.99);
    expect(radii[radii.length - 1]! / radii[0]!).toBeGreaterThan(7.8);
  });

  it('matches the exact analytical shadow boundary even when observer hovers inside the photon sphere (u_obs < 1.5)', () => {
    for (const [uObs, chi] of [
      [1.15, 0.0],
      [1.3, 0.0],
      [1.2, 0.4],
    ] as const) {
      const exactAlpha = shadowHalfAngleRad(uObs, chi);
      expect(exactAlpha).toBeGreaterThan(Math.PI / 2);
      const margin = (0.35 * Math.PI) / 180;
      const inside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha - margin, maxSteps: 256, escapeCapU: 34 });
      const outside = traceSdsNullGeodesic({ uObs, chi, alphaRad: exactAlpha + margin, maxSteps: 256, escapeCapU: 34 });
      expect(inside.outcome).toBe('captured');
      expect(outside.outcome).toBe('escaped');
      expect(inside.maxAngularMomentumDrift).toBeLessThan(1e-4);
      expect(outside.maxAngularMomentumDrift).toBeLessThan(1e-4);
    }
  });

  it('launches optical-surface geodesic bundles as a genuine parallel beam along +Z (phiStart = 3pi/2 + asin(bHat/cosh(rhoStart)))', () => {
    const rhoStart = 3.0;
    const coshStart = Math.cosh(rhoStart);
    for (const bHat of [-2.1, -0.92, 0.92, 2.1]) {
      const sinInit = Math.max(-0.98, Math.min(0.98, bHat / coshStart));
      const phiStart = 1.5 * Math.PI + Math.asin(sinInit);
      const geo = integrateOpticalSurfaceGeodesic(bHat, rhoStart, 0.0, phiStart, 3.4, 0.01, 4);
      const p0 = geo.points[0]!;
      const p1 = geo.points[1]!;
      const x0 = Math.cosh(p0.rho) * Math.cos(p0.phi);
      const z0 = Math.cosh(p0.rho) * Math.sin(p0.phi);
      const x1 = Math.cosh(p1.rho) * Math.cos(p1.phi);
      const z1 = Math.cosh(p1.rho) * Math.sin(p1.phi);

      // Initial transverse offset matches exact impact parameter x0 = bHat and advances along +Z with dx/dz ~ 0
      expect(x0).toBeCloseTo(bHat, 6);
      expect(z1).toBeGreaterThan(z0);
      expect(Math.abs(x1 - x0) / (z1 - z0)).toBeLessThan(0.03);
    }
  });
});
