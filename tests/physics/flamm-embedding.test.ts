import { describe, expect, it } from 'vitest';
import {
  PHOTON_SPHERE_U,
  buildFlammKottlerData,
  equilibriumRadius,
  metricLapse,
  sampleFlammExteriorAtU,
} from '@/physics';

describe('Exact Flamm-Kottler Proper Spatial Embedding & Nariai / KS Cylinder Limits', () => {
  it('matches exact closed-form Schwarzschild Flamm paraboloid Z = +/- 2 sqrt(u - 1) at chi = 0', () => {
    const data = buildFlammKottlerData(0, 64);
    expect(data.isKantowskiSachs).toBe(false);
    expect(data.uBH).toBe(1);
    expect(data.uCosmo).toBe(Infinity);
    expect(data.rings.length).toBe(129);

    const mid = 64;
    expect(data.rings[mid]!.u).toBeCloseTo(1, 12);
    expect(data.rings[mid]!.zProp).toBeCloseTo(0, 12);
    expect(data.rings[mid]!.normalR).toBeCloseTo(1, 12);

    for (let i = 0; i < data.rings.length; i++) {
      const r = data.rings[i]!;
      const sign = i < mid ? -1 : 1;
      const expectedZ = sign * 2 * Math.sqrt(Math.max(0, r.u - 1));
      const expectedL =
        sign * (Math.sqrt(r.u * Math.max(0, r.u - 1)) + Math.log(Math.sqrt(r.u) + Math.sqrt(Math.max(0, r.u - 1))));
      expect(r.zProp).toBeCloseTo(expectedZ, 11);
      expect(r.properDist).toBeCloseTo(expectedL, 11);
      expect(Math.hypot(r.normalR, r.normalY)).toBeCloseTo(1, 11);
    }
  });

  it('converges smoothly to exact Nariai right circular cylinder (R = 1.5 r_s, L = 3pi/2 r_s) as chi -> 1', () => {
    const nearNariai = buildFlammKottlerData(0.999, 96);
    expect(nearNariai.isKantowskiSachs).toBe(false);
    expect(nearNariai.reachesCosmoHorizon).toBe(true);
    expect(nearNariai.patchProperLengthRs).toBeCloseTo(1.5 * Math.PI, 2);

    const exactNariai = buildFlammKottlerData(1.0, 64);
    expect(exactNariai.isKantowskiSachs).toBe(false);
    expect(exactNariai.patchProperLengthRs).toBeCloseTo(1.5 * Math.PI, 12);
    for (const r of exactNariai.rings) {
      expect(r.u).toBeCloseTo(PHOTON_SPHERE_U, 12);
      expect(r.normalR).toBeCloseTo(1, 12);
      expect(r.normalY).toBeCloseTo(0, 12);
    }

    // Verified static-patch proper lengths at intermediate SdS chi benchmarks
    expect(buildFlammKottlerData(0.5, 96).rings[192]!.zProp).toBeCloseTo(8.1486, 3);
    expect(buildFlammKottlerData(0.85, 96).rings[192]!.zProp).toBeCloseTo(5.3496, 3);
    expect(buildFlammKottlerData(0.95, 96).rings[192]!.zProp).toBeCloseTo(4.9044, 3);
  });

  it('satisfies exact isometric relation (dR)^2 + (dZ)^2 = (dl_prop)^2 = du^2 / f(u; chi) on SdS', () => {
    const data = buildFlammKottlerData(0.7, 96);
    const half = 96;
    for (let i = half + 5; i < data.rings.length - 5; i++) {
      const a = data.rings[i - 1]!;
      const b = data.rings[i + 1]!;
      const du = b.u - a.u;
      const dz = b.zProp - a.zProp;
      const dl = b.properDist - a.properDist;
      const dsEmb = Math.hypot(du, dz);
      expect(dsEmb / dl).toBeCloseTo(1.0, 3);

      if (i >= half + 14 && i <= data.rings.length - 14) {
        const fMid = metricLapse(0.5 * (a.u + b.u), 0.7);
        expect(Math.abs(dl / du) * Math.sqrt(fMid)).toBeCloseTo(1.0, 2);
      }
    }
  });

  it('transitions continuously to exact Kantowski-Sachs homogeneous cylinder for chi > 1.002', () => {
    const ks = buildFlammKottlerData(1.15, 48);
    expect(ks.isKantowskiSachs).toBe(true);
    const expectedR = equilibriumRadius(1.15);
    for (const r of ks.rings) {
      expect(r.u).toBeCloseTo(expectedR, 12);
      expect(r.lapseF).toBe(0);
      expect(r.normalR).toBe(1);
      expect(r.normalY).toBe(0);
    }
    expect(sampleFlammExteriorAtU(ks, 1.5)).toBeNull();
  });
});
