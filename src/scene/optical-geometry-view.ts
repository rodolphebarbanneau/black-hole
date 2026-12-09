import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ObservatoryMetrics } from '@/physics';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type GeometryMode,
  type OverlayFlags,
} from '@/config/observatory-config';
import { ConformalFunnelMesh } from './conformal-funnel-mesh';
import { OpticalTrumpetMesh } from './optical-trumpet-mesh';
import { FlammKottlerMesh } from './flamm-kottler-mesh';
import { GeodesicRayBundle } from './geodesic-ray-bundle';

export interface ProjectedMarker {
  x: number;
  y: number;
  visible: boolean;
}

export interface ManifoldProjectedMarkers {
  singularity: ProjectedMarker;
  horizon: ProjectedMarker;
}

export interface OpticalGeometryViewCallbacks {
  onManualOrbitStart?: () => void;
  onCameraReset?: () => void;
}

/**
 * Right Pane: High-Contrast Exact General Relativity 3D Manifold Viewer.
 * Supports 3 analytical surfaces derived from f(u; chi) = 1 - 1/u - (4/27) chi^2 u^2:
 *  1. 'conformal' (Default): 1:1 Horizon-Locked Conformal-Potential Funnel
 *     Y(R; chi) = Y_scale * kappa_hat(chi) * log2(Psi(b_crit) / Psi(R; chi)), Y = 0 fixed as Horizon Plane,
 *     flat dyadic polar rings locked to R_H = b_crit(chi), dashed core ellipsis & singularity dot S.
 *  2. 'optical': Exact Abramowicz E^3 / E^{2,1} Isometric Optical Embedding (+ Nariai H^2 catenoid & KS cylinder)
 *  3. 'flamm': Exact Flamm-Kottler E^3 Proper Spatial Embedding (+ Nariai R = 1.5 r_s & KS cylinder)
 *
 * Orbit & Zoom controls ALWAYS lock the view target to the black hole's symmetry axis (x = 0, z = 0).
 */
export class OpticalGeometryView {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly hitElement: HTMLElement;
  private readonly callbacks?: OpticalGeometryViewCallbacks;
  private readonly onDblClickBound: () => void;

  private readonly conformalMesh: ConformalFunnelMesh;
  private readonly trumpetMesh: OpticalTrumpetMesh;
  private readonly flammMesh: FlammKottlerMesh;
  private readonly geodesicRays: GeodesicRayBundle;

  private geometryMode: GeometryMode = 'conformal';
  private isTweening = false;
  private readonly tweenPos = new THREE.Vector3();
  private readonly tweenTarget = new THREE.Vector3();
  private readonly projScratch = new THREE.Vector3();

  private lastChi = -1;
  private lastUObs = -1;
  private lastMode: GeometryMode = 'conformal';

  constructor(
    hitElement: HTMLElement,
    initialChi: number,
    callbacks?: OpticalGeometryViewCallbacks,
  ) {
    this.hitElement = hitElement;
    this.callbacks = callbacks;
    // Exact 8-bit match to BG_SRGB (#06070a) -> zero fog seam!
    this.scene.background = new THREE.Color('#06070a');

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 420);
    const startPreset = CAMERA_PRESETS.find((p) => p.id === 'canonical') ?? CAMERA_PRESETS[0]!;
    this.camera.position.set(...startPreset.conformalCameraPos);

    this.conformalMesh = new ConformalFunnelMesh(initialChi);
    this.trumpetMesh = new OpticalTrumpetMesh(initialChi);
    this.flammMesh = new FlammKottlerMesh(initialChi);
    this.geodesicRays = new GeodesicRayBundle();

    this.trumpetMesh.group.visible = false;
    this.flammMesh.group.visible = false;
    this.geodesicRays.mesh.visible = false;

    this.scene.add(
      this.conformalMesh.group,
      this.trumpetMesh.group,
      this.flammMesh.group,
      this.geodesicRays.mesh,
    );

    this.controls = new OrbitControls(this.camera, hitElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = false; // Strictly keep view center snapped to the black hole center!
    this.controls.zoomSpeed = 0.95;
    this.controls.rotateSpeed = 0.85;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 76.0;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.86;
    this.controls.target.set(0, this.computeCenterTargetY(), 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isTweening = false;
      this.callbacks?.onManualOrbitStart?.();
    });

    this.onDblClickBound = () => {
      this.applyCameraPreset('canonical');
      this.callbacks?.onCameraReset?.();
    };
    this.hitElement.addEventListener('dblclick', this.onDblClickBound);
  }

  /** Vertical focal center on the black hole's exact symmetry axis (x = 0, z = 0). */
  private computeCenterTargetY(): number {
    if (this.geometryMode === 'conformal') {
      const data = this.conformalMesh.getData();
      return data.isConverged ? 0.0 : data.apexY * 0.30;
    }
    return 0.0;
  }

  public setGeometryMode(mode: GeometryMode, presetId?: CameraPresetId): void {
    this.geometryMode = mode;
    this.conformalMesh.group.visible = mode === 'conformal';
    this.trumpetMesh.group.visible = mode === 'optical';
    this.flammMesh.group.visible = mode === 'flamm';
    if (presetId) {
      this.applyCameraPreset(presetId);
    }
  }

  public getGeometryMode(): GeometryMode {
    return this.geometryMode;
  }

  public applyCameraPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (this.geometryMode === 'conformal') {
      this.tweenPos.set(...preset.conformalCameraPos);
      this.tweenTarget.set(0, this.computeCenterTargetY(), 0);
    } else if (this.geometryMode === 'optical') {
      this.tweenPos.set(...preset.opticalCameraPos);
      this.tweenTarget.set(0, 0, 0);
    } else {
      this.tweenPos.set(...preset.flammCameraPos);
      this.tweenTarget.set(0, 0, 0);
    }
    this.isTweening = true;
  }

  public update(dt: number, metrics: ObservatoryMetrics, overlays: OverlayFlags): void {
    const needsRebuild =
      Math.abs(metrics.chi - this.lastChi) > 1e-6 ||
      Math.abs(metrics.uObs - this.lastUObs) > 1e-5 ||
      this.geometryMode !== this.lastMode;

    if (needsRebuild) {
      const conformalData = this.conformalMesh.updateGeometry(metrics.chi);
      const optData = this.trumpetMesh.updateGeometry(metrics.chi, metrics.uObs);
      const flammData = this.flammMesh.updateGeometry(metrics.chi, metrics.uObs);
      const fog =
        this.geometryMode === 'conformal'
          ? this.conformalMesh.getFogParams()
          : this.geometryMode === 'optical'
            ? this.trumpetMesh.getFogParams()
            : this.flammMesh.getFogParams();
      this.geodesicRays.updateGeometry(
        metrics.chi,
        this.geometryMode,
        conformalData,
        optData,
        flammData,
        fog,
      );

      this.lastChi = metrics.chi;
      this.lastUObs = metrics.uObs;
      this.lastMode = this.geometryMode;
    }

    this.geodesicRays.mesh.visible =
      overlays.geodesics &&
      (this.geometryMode === 'conformal' ? metrics.chi <= 0.995 : metrics.chi <= 0.9999);

    const desiredTargetY = this.computeCenterTargetY();
    const alpha = 1 - Math.exp(-5.4 * Math.max(dt, 0.016));

    if (this.isTweening) {
      this.tweenTarget.set(0, desiredTargetY, 0);
      this.camera.position.lerp(this.tweenPos, alpha);
      this.controls.target.lerp(this.tweenTarget, alpha);
      if (
        this.camera.position.distanceTo(this.tweenPos) < 0.06 &&
        this.controls.target.distanceTo(this.tweenTarget) < 0.06
      ) {
        this.camera.position.copy(this.tweenPos);
        this.controls.target.copy(this.tweenTarget);
        this.isTweening = false;
      }
    } else {
      // Strictly snap horizontal orbit center to black hole axis (0, targetY, 0) every frame!
      this.controls.target.x = 0;
      this.controls.target.z = 0;
      this.controls.target.y += (desiredTargetY - this.controls.target.y) * Math.min(1, alpha * 1.4);
    }

    this.controls.update();
    this.conformalMesh.orientBillboards(this.camera);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    viewportX: number,
    viewportY: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    const aspect = viewportWidth / Math.max(viewportHeight, 1);
    if (Math.abs(this.camera.aspect - aspect) > 1e-4) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }

    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    renderer.setViewport(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.setScissor(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.render(this.scene, this.camera);
  }

  /** Project 3D singularity "S" and horizon rim "H" world positions into local pane pixel coordinates. */
  public getProjectedMarkers(viewportWidth: number, viewportHeight: number): ManifoldProjectedMarkers {
    const hidden: ProjectedMarker = { x: 0, y: 0, visible: false };
    if (this.geometryMode !== 'conformal' || viewportWidth <= 1 || viewportHeight <= 1) {
      return { singularity: hidden, horizon: hidden };
    }

    this.camera.updateMatrixWorld();

    const projectPt = (worldPt: THREE.Vector3): ProjectedMarker => {
      this.projScratch.copy(worldPt).project(this.camera);
      const x = (this.projScratch.x * 0.5 + 0.5) * viewportWidth;
      const y = (-this.projScratch.y * 0.5 + 0.5) * viewportHeight;
      const inFrustum =
        this.projScratch.z >= -1 &&
        this.projScratch.z <= 1 &&
        x >= 24 &&
        x <= viewportWidth - 96 &&
        y >= 46 &&
        y <= viewportHeight - 48;
      return {
        x,
        y,
        visible: inFrustum,
      };
    };

    const data = this.conformalMesh.getData();
    const singularity = projectPt(this.conformalMesh.getSingularityWorldPos());
    const horizon =
      !data.isConverged && data.horizonRadiusRs < 22.0
        ? projectPt(this.conformalMesh.getHorizonRimWorldPos())
        : hidden;

    return { singularity, horizon };
  }

  public getConformalTelemetry(): {
    lambdaScale: number;
    interiorWallStretch: number;
    isConverged: boolean;
  } {
    const d = this.conformalMesh.getData();
    return {
      lambdaScale: d.lambdaScale,
      interiorWallStretch: d.interiorWallStretch,
      isConverged: d.isConverged,
    };
  }

  public getScaleUnitRs(): number {
    if (this.geometryMode === 'conformal') return 1.0;
    return this.geometryMode === 'optical'
      ? this.trumpetMesh.getData().opticalRsPerSceneUnit
      : this.flammMesh.getData().properRsPerSceneUnit;
  }

  public getPatchProperLengthRs(): number {
    return this.flammMesh.getData().patchProperLengthRs;
  }

  public isKantowskiSachs(): boolean {
    if (this.geometryMode === 'conformal') return this.conformalMesh.getData().isConverged;
    return this.geometryMode === 'optical'
      ? this.trumpetMesh.getData().isKantowskiSachs
      : this.flammMesh.getData().isKantowskiSachs;
  }

  public dispose(): void {
    this.hitElement.removeEventListener('dblclick', this.onDblClickBound);
    this.controls.dispose();
    this.conformalMesh.dispose();
    this.trumpetMesh.dispose();
    this.flammMesh.dispose();
    this.geodesicRays.dispose();
  }
}
