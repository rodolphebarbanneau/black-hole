import * as THREE from 'three';
import {
  computeObservatoryMetrics,
  type ObservatoryMetrics,
  type ObservatoryParams,
} from '@/physics';
import {
  DEFAULT_OBSERVATORY_PARAMS,
  DEFAULT_OVERLAY_FLAGS,
  MAX_CONVERGENCE_ETA,
  chiToEta,
  etaToChi,
  type CameraPresetId,
  type GeometryMode,
  type OpticalLensMode,
  type OverlayFlags,
  type ViewMode,
} from '@/config/observatory-config';
import { OpticalRaytraceView } from './optical-raytrace-view';
import { OpticalGeometryView, type ManifoldProjectedMarkers } from './optical-geometry-view';

export interface PaneRect {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface ObservatoryFrameSnapshot {
  metrics: ObservatoryMetrics;
  opticalPane: PaneRect;
  geometryPane: PaneRect;
  scaleUnitRs: number;
  patchProperLengthRs: number;
  isKantowskiSachs: boolean;
  geometryMode: GeometryMode;
  opticalLensMode: OpticalLensMode;
  viewMode: ViewMode;
  totalWidth: number;
  totalHeight: number;
  conformalTelemetry: {
    lambdaScale: number;
    interiorWallStretch: number;
    isConverged: boolean;
  };
  markers: ManifoldProjectedMarkers;
}

export interface ObservatoryEngineCallbacks {
  onFrame?: (snapshot: ObservatoryFrameSnapshot) => void;
  onParamsExternalChange?: (params: ObservatoryParams) => void;
  onManualGeometryOrbit?: () => void;
  onGeometryCameraReset?: () => void;
}

/**
 * Single WebGL2 renderer orchestrating the synchronized 44% / 56% dual-pane Swiss-grid observatory:
 * - Left Pane (44%): Fixed-lens Schwarzschild-de Sitter geodesic raytracer (180-deg stereographic or 360-deg 4*pi dome)
 * - Right Pane (56%): Exact 3D General Relativity manifolds (Conformal Funnel, Abramowicz Optical Trumpet, or Flamm-Kottler Spatial)
 */
export class ObservatoryEngine {
  private readonly hostElement: HTMLElement;
  private readonly hitOptical: HTMLElement;
  private readonly hitGeometry: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;

  private readonly opticalView: OpticalRaytraceView;
  private readonly geometryView: OpticalGeometryView;

  private params: ObservatoryParams;
  private overlays: OverlayFlags;
  private viewMode: ViewMode = 'split';
  private metrics: ObservatoryMetrics;

  private active = true;
  private paused = false;
  private contextLost = false;
  private sweepingChi = false;
  private sweepDwellSec = 0;
  private elapsedTime = 0;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private avgFrameMs = 12;
  private lastUiEmitMs = -1000;

  private opticalRect: PaneRect = { x: 0, y: 0, width: 1, height: 1, visible: true };
  private geometryRect: PaneRect = { x: 0, y: 0, width: 1, height: 1, visible: true };

  private readonly callbacks: ObservatoryEngineCallbacks;
  private readonly onResizeBound: () => void;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;

  constructor(
    hostElement: HTMLElement,
    hitOptical: HTMLElement,
    hitGeometry: HTMLElement,
    callbacks: ObservatoryEngineCallbacks = {},
  ) {
    this.hostElement = hostElement;
    this.hitOptical = hitOptical;
    this.hitGeometry = hitGeometry;
    this.callbacks = callbacks;

    this.params = { ...DEFAULT_OBSERVATORY_PARAMS };
    this.overlays = { ...DEFAULT_OVERLAY_FLAGS };
    this.metrics = computeObservatoryMetrics(this.params);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor('#06070a', 1);
    hostElement.appendChild(this.renderer.domElement);

    const supportsHalfFloat = Boolean(
      this.renderer.extensions.has('EXT_color_buffer_float') ||
        this.renderer.extensions.has('EXT_color_buffer_half_float'),
    );

    this.opticalView = new OpticalRaytraceView(
      hitOptical,
      (deltaU) => {
        const baseU =
          deltaU < 0 ? Math.min(this.params.uObsUser, this.metrics.uObs) : this.metrics.uObs;
        const stepScale = baseU < 2.6 ? 0.25 : 1.0;
        const nextU = Math.max(1.08, Math.min(20, baseU + deltaU * stepScale));
        this.params.uObsUser = nextU;
        this.params.lockToEquilibrium = false;
        this.metrics = computeObservatoryMetrics(this.params);
        this.callbacks.onParamsExternalChange?.({ ...this.params });
      },
      () => {
        this.params.uObsUser = DEFAULT_OBSERVATORY_PARAMS.uObsUser;
        this.params.lockToEquilibrium = false;
        this.metrics = computeObservatoryMetrics(this.params);
        this.callbacks.onParamsExternalChange?.({ ...this.params });
      },
      supportsHalfFloat,
    );

    this.geometryView = new OpticalGeometryView(hitGeometry, this.params.chi, {
      onManualOrbitStart: () => this.callbacks.onManualGeometryOrbit?.(),
      onCameraReset: () => this.callbacks.onGeometryCameraReset?.(),
    });

    this.onResizeBound = this.handleResize.bind(this);
    this.onContextLostBound = (event: Event) => {
      event.preventDefault();
      this.contextLost = true;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.handleResize();
      this.start();
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
      false,
    );
    this.handleResize();
  }

  public start(): void {
    if (this.rafId !== null || this.contextLost) return;
    this.lastFrameMs = performance.now();
    // Synchronously render & emit frame 0 so HUD captions position immediately with zero flash.
    this.step(0, this.lastFrameMs);

    const loop = (now: number): void => {
      this.rafId = requestAnimationFrame(loop);
      const rawDtMs = Math.min(now - this.lastFrameMs, 60);
      this.lastFrameMs = now;
      const dt = rawDtMs * 0.001;

      if (this.active && this.opticalRect.visible) {
        this.avgFrameMs = this.avgFrameMs * 0.92 + rawDtMs * 0.08;
        this.opticalView.adjustAdaptiveQuality(this.avgFrameMs);
      }

      this.step(dt, now);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  private step(dt: number, nowMs: number): void {
    if (!this.paused) {
      this.elapsedTime += dt;

      if (this.sweepingChi) {
        // Sweep linearly in logarithmic rapidity eta = -log10(1 - chi) in [0, 4] (0 -> 0.9 -> 0.99 -> 0.999 -> 0.9999)
        const currentEta = chiToEta(this.params.chi);
        if (currentEta >= MAX_CONVERGENCE_ETA - 1e-6) {
          this.sweepDwellSec += dt;
          if (this.sweepDwellSec >= 1.2) {
            this.sweepDwellSec = 0;
            this.params.chi = 0.0;
            this.metrics = computeObservatoryMetrics(this.params);
            this.callbacks.onParamsExternalChange?.({ ...this.params });
          }
        } else {
          const nextEta = currentEta + dt * 0.34;
          if (nextEta >= MAX_CONVERGENCE_ETA) {
            this.sweepDwellSec = 0;
            this.params.chi = etaToChi(MAX_CONVERGENCE_ETA);
          } else {
            this.params.chi = etaToChi(nextEta);
          }
          this.metrics = computeObservatoryMetrics(this.params);
          this.callbacks.onParamsExternalChange?.({ ...this.params });
        }
      }
    }

    if (this.active) {
      if (this.opticalRect.visible) {
        this.opticalView.updateUniforms(dt, this.elapsedTime, this.metrics, this.overlays);
      }

      if (this.geometryRect.visible) {
        this.geometryView.update(dt, this.metrics, this.overlays);
      }

      this.renderFrame();
    }

    if (nowMs - this.lastUiEmitMs >= 16) {
      this.lastUiEmitMs = nowMs;
      const markers = this.geometryRect.visible
        ? this.geometryView.getProjectedMarkers(this.geometryRect.width, this.geometryRect.height)
        : {
            singularity: { x: 0, y: 0, visible: false },
            horizon: { x: 0, y: 0, visible: false },
          };
      this.callbacks.onFrame?.({
        metrics: this.metrics,
        opticalPane: { ...this.opticalRect },
        geometryPane: { ...this.geometryRect },
        scaleUnitRs: this.geometryView.getScaleUnitRs(),
        patchProperLengthRs: this.geometryView.getPatchProperLengthRs(),
        isKantowskiSachs: this.geometryView.isKantowskiSachs(),
        geometryMode: this.geometryView.getGeometryMode(),
        opticalLensMode: this.opticalView.getLensMode(),
        viewMode: this.viewMode,
        totalWidth: Math.max(1, this.hostElement.clientWidth),
        totalHeight: Math.max(1, this.hostElement.clientHeight),
        conformalTelemetry: this.geometryView.getConformalTelemetry(),
        markers,
      });
    }
  }

  private renderFrame(): void {
    if (this.contextLost) return;
    const totalH = Math.max(1, this.hostElement.clientHeight);
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.clear();

    if (this.opticalRect.visible && this.opticalRect.width > 0 && this.opticalRect.height > 0) {
      const glY = totalH - (this.opticalRect.y + this.opticalRect.height);
      this.opticalView.render(
        this.renderer,
        this.opticalRect.x,
        glY,
        this.opticalRect.width,
        this.opticalRect.height,
      );
    }

    if (this.geometryRect.visible && this.geometryRect.width > 0 && this.geometryRect.height > 0) {
      const glY = totalH - (this.geometryRect.y + this.geometryRect.height);
      this.geometryView.render(
        this.renderer,
        this.geometryRect.x,
        glY,
        this.geometryRect.width,
        this.geometryRect.height,
      );
    }
  }

  public handleResize(): void {
    const w = Math.max(1, this.hostElement.clientWidth);
    const h = Math.max(1, this.hostElement.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    if (this.viewMode === 'optical') {
      this.opticalRect = { x: 0, y: 0, width: w, height: h, visible: true };
      this.geometryRect = { x: 0, y: 0, width: 0, height: 0, visible: false };
    } else if (this.viewMode === 'geometry') {
      this.opticalRect = { x: 0, y: 0, width: 0, height: 0, visible: false };
      this.geometryRect = { x: 0, y: 0, width: w, height: h, visible: true };
    } else if (w >= 900) {
      const leftW = Math.floor(w * 0.44);
      this.opticalRect = { x: 0, y: 0, width: leftW, height: h, visible: true };
      this.geometryRect = { x: leftW + 1, y: 0, width: Math.max(1, w - leftW - 1), height: h, visible: true };
    } else {
      const topH = Math.floor(h * 0.45);
      this.opticalRect = { x: 0, y: 0, width: w, height: topH, visible: true };
      this.geometryRect = { x: 0, y: topH + 1, width: w, height: Math.max(1, h - topH - 1), visible: true };
    }

    this.syncHitElement(this.hitOptical, this.opticalRect);
    this.syncHitElement(this.hitGeometry, this.geometryRect);
  }

  private syncHitElement(el: HTMLElement, rect: PaneRect): void {
    el.style.display = rect.visible ? 'block' : 'none';
    el.style.left = `${rect.x}px`;
    el.style.top = `${rect.y}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.handleResize();
    }
  }

  public updateParams(patch: Partial<ObservatoryParams>): void {
    this.sweepDwellSec = 0;
    this.params = { ...this.params, ...patch };
    this.metrics = computeObservatoryMetrics(this.params);
  }

  public getParams(): ObservatoryParams {
    return { ...this.params };
  }

  public getMetrics(): ObservatoryMetrics {
    return this.metrics;
  }

  public updateOverlays(patch: Partial<OverlayFlags>): void {
    this.overlays = { ...this.overlays, ...patch };
  }

  public getOverlays(): OverlayFlags {
    return { ...this.overlays };
  }

  public setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
    this.handleResize();
  }

  public setGeometryMode(mode: GeometryMode, presetId?: CameraPresetId): void {
    this.geometryView.setGeometryMode(mode, presetId);
  }

  public setOpticalLensMode(mode: OpticalLensMode): void {
    this.opticalView.setLensMode(mode);
  }

  public applyCameraPreset(presetId: CameraPresetId): void {
    // Strictly adjusts the right-pane 3D GR manifold camera (never hijacks the left optical raytracer!)
    this.geometryView.applyCameraPreset(presetId);
  }

  public resetOpticalView(): void {
    this.opticalView.resetView();
  }

  public resetGeometryView(): void {
    this.geometryView.applyCameraPreset('canonical');
    this.callbacks.onGeometryCameraReset?.();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setSweepingChi(enabled: boolean): void {
    this.sweepingChi = enabled;
    this.sweepDwellSec = 0;
  }

  public isSweepingChi(): boolean {
    return this.sweepingChi;
  }

  public captureSnapshot(): void {
    if (this.contextLost) return;
    this.renderFrame();
    const glCanvas = this.renderer.domElement;
    const width = glCanvas.width;
    const height = glCanvas.height;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext('2d');

    let dataUrl: string;
    if (ctx) {
      ctx.drawImage(glCanvas, 0, 0, width, height);
      if (this.viewMode === 'split' && this.opticalRect.visible && this.geometryRect.visible) {
        const dpr = this.renderer.getPixelRatio();
        const seamPx = Math.max(1, Math.round(dpr));
        ctx.fillStyle = '#1f1f23';
        if (this.geometryRect.x > 0) {
          const seamX = Math.floor(this.opticalRect.width * dpr);
          ctx.fillRect(seamX, 0, seamPx, height);
        } else if (this.geometryRect.y > 0) {
          const seamY = Math.floor(this.opticalRect.height * dpr);
          ctx.fillRect(0, seamY, width, seamPx);
        }
      }
      dataUrl = outCanvas.toDataURL('image/png');
    } else {
      dataUrl = glCanvas.toDataURL('image/png');
    }

    const link = document.createElement('a');
    link.download = `folded-infinity-chi-${this.params.chi.toFixed(4)}.png`;
    link.href = dataUrl;
    link.click();
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
      false,
    );
    this.opticalView.dispose();
    this.geometryView.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.hostElement) {
      this.hostElement.removeChild(this.renderer.domElement);
    }
  }
}
