import { describe, expect, it } from 'vitest';
import {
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
});
