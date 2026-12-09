import type { ObservatoryParams } from '@/physics';

export type WorkspaceTab = 'observatory' | 'math' | 'paper';
export type ViewMode = 'split' | 'optical' | 'geometry';
export type GeometryMode = 'lapse' | 'optical' | 'flamm';
export type CameraPresetId = 'canonical' | 'profile' | 'polar';

export interface OverlayFlags {
  /** Relativistic Planckian accretion disk (left optical pane) */
  accretionDisk: boolean;
  /** Exact stationary Fermat-Abramowicz intrinsic null geodesics (right 3D manifold) */
  geodesics: boolean;
  /** 15-deg celestial coordinate sphere (left optical pane) */
  skyGrid: boolean;
  /** Subtle calibrated angular scale & alpha_BH rim (left optical pane) */
  reticle: boolean;
}

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  lapseCameraPos: [number, number, number];
  lapseCameraTarget: [number, number, number];
  opticalCameraPos: [number, number, number];
  opticalCameraTarget: [number, number, number];
  flammCameraPos: [number, number, number];
  flammCameraTarget: [number, number, number];
}

export const DEFAULT_OBSERVATORY_PARAMS: ObservatoryParams = {
  chi: 0.0,
  uObsUser: 10.0,
  lockToEquilibrium: false,
  log10SolarMasses: 6.6, // ~4 million M_sun (Sagittarius A*)
};

export const DEFAULT_OVERLAY_FLAGS: OverlayFlags = {
  accretionDisk: true,
  geodesics: false,
  skyGrid: false,
  reticle: false,
};

export const CAMERA_PRESETS: readonly CameraPresetSpec[] = [
  {
    id: 'canonical',
    label: '3/4 View',
    lapseCameraPos: [5.2, 7.4, 22.8],
    lapseCameraTarget: [0.0, 2.1, -2.2],
    opticalCameraPos: [13.0, 8.2, 18.2],
    opticalCameraTarget: [0.0, 0.2, -1.2],
    flammCameraPos: [11.5, 8.5, 17.2],
    flammCameraTarget: [0.0, 0.0, -1.0],
  },
  {
    id: 'profile',
    label: 'Profile',
    lapseCameraPos: [0.0, 2.8, 22.4],
    lapseCameraTarget: [0.0, 2.3, -1.0],
    opticalCameraPos: [0.0, 1.2, 23.0],
    opticalCameraTarget: [0.0, 0.0, 0.0],
    flammCameraPos: [0.0, 1.5, 21.5],
    flammCameraTarget: [0.0, 0.0, 0.0],
  },
  {
    id: 'polar',
    label: 'Polar',
    lapseCameraPos: [0.0, 25.0, 6.2],
    lapseCameraTarget: [0.0, 1.8, -1.6],
    opticalCameraPos: [0.0, 23.5, 5.8],
    opticalCameraTarget: [0.0, 0.0, -0.8],
    flammCameraPos: [0.0, 22.5, 5.4],
    flammCameraTarget: [0.0, 0.0, -0.8],
  },
] as const;

export function formatSci(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '∞';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 0.01 && abs < 1e4) return value.toFixed(digits);
  const exp = Math.floor(Math.log10(abs));
  const mantissa = value / Math.pow(10, exp);
  return `${mantissa.toFixed(digits)}e${exp}`;
}
