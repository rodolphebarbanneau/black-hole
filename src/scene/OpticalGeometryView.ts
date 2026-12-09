import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ObservatoryMetrics } from '@/physics';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type GeometryMode,
  type OverlayFlags,
} from '@/config/observatoryConfig';
import { OpticalLapseMesh } from './OpticalLapseMesh';
import { OpticalTrumpetMesh } from './OpticalTrumpetMesh';
import { FlammKottlerMesh } from './FlammKottlerMesh';
import { GeodesicRayBundle } from './GeodesicRayBundle';

/**
 * Right Pane: High-Contrast Exact General Relativity 3D Manifold Viewer.
 * Supports 3 100%-exact analytical surfaces derived directly from f(u; chi) = 1 - 1/u - (4/27) chi^2 u^2:
 *  1. 'lapse' (Default): Exact Optical-Lapse Manifold (R = R_opt(u; chi), Y = H_0 * sqrt(f(u; chi))) + Y = 0 Horizon Plane
 *     -> infinite upper exterior sheet curving through narrow circular mouth into infinite horizontal lower flare,
 *        unfolding smoothly and completely flat onto Y === 0 as chi -> 1!
 *  2. 'optical': Exact Abramowicz E^3 / E^{2,1} Isometric Optical Embedding (+ Nariai H^2 catenoid & KS cylinder)
 *  3. 'flamm': Exact Flamm-Kottler E^3 Proper Spatial Embedding (+ Nariai R = 1.5 r_s & KS cylinder)
 */
export class OpticalGeometryView {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly lapseMesh: OpticalLapseMesh;
  private readonly trumpetMesh: OpticalTrumpetMesh;
  private readonly flammMesh: FlammKottlerMesh;
  private readonly geodesicRays: GeodesicRayBundle;

  private geometryMode: GeometryMode = 'lapse';
  private isTweening = false;
  private readonly tweenPos = new THREE.Vector3();
  private readonly tweenTarget = new THREE.Vector3();

  private lastChi = -1;
  private lastUObs = -1;
  private lastMode: GeometryMode = 'lapse';

  constructor(hitElement: HTMLElement, initialChi: number) {
    // Exact 8-bit match to BG_SRGB (#06070a) -> zero fog seam!
    this.scene.background = new THREE.Color('#06070a');

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 420);
    const startPreset = CAMERA_PRESETS.find((p) => p.id === 'canonical') ?? CAMERA_PRESETS[0]!;
    this.camera.position.set(...startPreset.lapseCameraPos);

    this.lapseMesh = new OpticalLapseMesh(initialChi);
    this.trumpetMesh = new OpticalTrumpetMesh(initialChi);
    this.flammMesh = new FlammKottlerMesh(initialChi);
    this.geodesicRays = new GeodesicRayBundle();

    this.trumpetMesh.group.visible = false;
    this.flammMesh.group.visible = false;
    this.geodesicRays.mesh.visible = false;

    this.scene.add(
      this.lapseMesh.group,
      this.trumpetMesh.group,
      this.flammMesh.group,
      this.geodesicRays.mesh,
    );

    this.controls = new OrbitControls(this.camera, hitElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 68;
    this.controls.maxPolarAngle = Math.PI * 0.80;
    this.controls.target.set(...startPreset.lapseCameraTarget);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isTweening = false;
    });
  }

  public setGeometryMode(mode: GeometryMode, presetId?: CameraPresetId): void {
    this.geometryMode = mode;
    this.lapseMesh.group.visible = mode === 'lapse';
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
    if (this.geometryMode === 'lapse') {
      this.tweenPos.set(...preset.lapseCameraPos);
      this.tweenTarget.set(...preset.lapseCameraTarget);
    } else if (this.geometryMode === 'optical') {
      this.tweenPos.set(...preset.opticalCameraPos);
      this.tweenTarget.set(...preset.opticalCameraTarget);
    } else {
      this.tweenPos.set(...preset.flammCameraPos);
      this.tweenTarget.set(...preset.flammCameraTarget);
    }
    this.isTweening = true;
  }

  public update(dt: number, metrics: ObservatoryMetrics, overlays: OverlayFlags): void {
    const needsRebuild =
      Math.abs(metrics.chi - this.lastChi) > 1e-6 ||
      Math.abs(metrics.uObs - this.lastUObs) > 1e-5 ||
      this.geometryMode !== this.lastMode;

    if (needsRebuild) {
      const lapseData = this.lapseMesh.updateGeometry(metrics.chi, metrics.uObs);
      const optData = this.trumpetMesh.updateGeometry(metrics.chi, metrics.uObs);
      const flammData = this.flammMesh.updateGeometry(metrics.chi, metrics.uObs);
      const fog =
        this.geometryMode === 'lapse'
          ? this.lapseMesh.getFogParams()
          : this.geometryMode === 'optical'
            ? this.trumpetMesh.getFogParams()
            : this.flammMesh.getFogParams();
      this.geodesicRays.updateGeometry(
        metrics.chi,
        this.geometryMode,
        lapseData,
        optData,
        flammData,
        fog,
      );

      this.lastChi = metrics.chi;
      this.lastUObs = metrics.uObs;
      this.lastMode = this.geometryMode;
    }

    this.geodesicRays.mesh.visible = overlays.geodesics && metrics.chi <= 0.996;

    if (this.isTweening) {
      const alpha = 1 - Math.exp(-5.4 * Math.max(dt, 0.016));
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
    }

    this.controls.update();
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

  public getScaleUnitRs(): number {
    if (this.geometryMode === 'lapse') return 1.0; // Strictly unrescaled 1:1 r_s optical units!
    return this.geometryMode === 'optical'
      ? this.trumpetMesh.getData().opticalRsPerSceneUnit
      : this.flammMesh.getData().properRsPerSceneUnit;
  }

  public getPatchProperLengthRs(): number {
    return this.flammMesh.getData().patchProperLengthRs;
  }

  public isKantowskiSachs(): boolean {
    if (this.geometryMode === 'lapse') return this.lapseMesh.getData().isFlatConverged;
    return this.geometryMode === 'optical'
      ? this.trumpetMesh.getData().isKantowskiSachs
      : this.flammMesh.getData().isKantowskiSachs;
  }

  public dispose(): void {
    this.controls.dispose();
    this.lapseMesh.dispose();
    this.trumpetMesh.dispose();
    this.flammMesh.dispose();
    this.geodesicRays.dispose();
  }
}
