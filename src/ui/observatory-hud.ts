import type { ObservatoryFrameSnapshot } from '@/scene/observatory-engine';

/**
 * Minimal edge-pinned typographic HUD for Tab 01 Observatory.
 * Zero floating cards, zero collisions, strictly mode-accurate physical captions.
 */
export class ObservatoryHud {
  private readonly appRoot: HTMLElement;
  private readonly seam: HTMLElement;
  private readonly figOptical: HTMLElement;
  private readonly figOpticalName: HTMLElement;
  private readonly footOptical: HTMLElement;
  private readonly figManifold: HTMLElement;
  private readonly figManifoldName: HTMLElement;
  private readonly markerSingularity: HTMLElement;
  private readonly markerHorizon: HTMLElement;
  private readonly obsLegend: HTMLElement;
  private readonly obsInlineCtrl: HTMLElement;

  private lastLegendKey = '';
  private markedReady = false;

  constructor() {
    this.appRoot = document.getElementById('app') as HTMLElement;
    this.seam = document.getElementById('obs-seam') as HTMLElement;
    this.figOptical = document.getElementById('fig-optical') as HTMLElement;
    this.figOpticalName = document.getElementById('fig-optical-name') as HTMLElement;
    this.footOptical = document.getElementById('foot-optical') as HTMLElement;
    this.figManifold = document.getElementById('fig-manifold') as HTMLElement;
    this.figManifoldName = document.getElementById('fig-manifold-name') as HTMLElement;
    this.markerSingularity = document.getElementById('marker-singularity') as HTMLElement;
    this.markerHorizon = document.getElementById('marker-horizon') as HTMLElement;
    this.obsLegend = document.getElementById('obs-legend') as HTMLElement;
    this.obsInlineCtrl = document.getElementById('obs-inline-ctrl') as HTMLElement;
  }

  public update(frame: ObservatoryFrameSnapshot): void {
    const { opticalPane, geometryPane, viewMode, geometryMode, metrics } = frame;

    // 1px Swiss seam divider
    if (viewMode === 'split') {
      this.seam.style.display = 'block';
      if (geometryPane.x > 0) {
        this.seam.style.left = `${opticalPane.width}px`;
        this.seam.style.top = '0px';
        this.seam.style.width = '1px';
        this.seam.style.height = '100%';
      } else {
        this.seam.style.left = '0px';
        this.seam.style.top = `${opticalPane.height}px`;
        this.seam.style.width = '100%';
        this.seam.style.height = '1px';
      }
    } else {
      this.seam.style.display = 'none';
    }

    // Left Pane (Apparent Optical View)
    if (opticalPane.visible) {
      const optMaxW = Math.max(120, opticalPane.width - 28);
      this.figOptical.style.display = 'flex';
      this.figOptical.style.left = `${opticalPane.x + 14}px`;
      this.figOptical.style.top = `${opticalPane.y + 12}px`;
      this.figOptical.style.maxWidth = `${optMaxW}px`;

      this.figOpticalName.textContent = frame.isFullSkyDome
        ? '360° All-Sky View · Outer Rim = 180° Behind Observer (r_c)'
        : `Optical View · 2α_BH ${metrics.shadowDiameterDeg.toFixed(1)}°`;

      this.footOptical.style.display = 'block';
      this.footOptical.style.left = `${opticalPane.x + 14}px`;
      this.footOptical.style.top = `${opticalPane.y + opticalPane.height - 24}px`;
      this.footOptical.style.maxWidth = `${optMaxW}px`;

      const bhPct = (metrics.bhSkyFraction * 100).toFixed(1);
      const cosmoPct = (metrics.cosmoSkyFraction * 100).toFixed(1);
      const uCosmoStr = Number.isFinite(metrics.horizons.uCosmo)
        ? `${metrics.horizons.uCosmo.toFixed(2)} r_s`
        : '∞';
      const expPart = frame.exposureEv > 0.2 ? ` · +${frame.exposureEv.toFixed(1)} EV` : '';
      const obsPart =
        metrics.chi < 0.06 ? ` · r_obs ${metrics.uObs.toFixed(2)} r_s` : '';
      this.footOptical.textContent =
        `BH ${bhPct}% · Cosmo ${cosmoPct}% of 4π sky · r_BH ${metrics.horizons.uBH.toFixed(2)} · r_c ${uCosmoStr}${obsPart}${expPart}`;
    } else {
      this.figOptical.style.display = 'none';
      this.footOptical.style.display = 'none';
    }

    // Right Pane (Exact GR 3D Manifold)
    if (geometryPane.visible) {
      const geoMaxW = Math.max(120, geometryPane.width - 28);
      this.figManifold.style.display = 'flex';
      this.figManifold.style.left = `${geometryPane.x + 14}px`;
      this.figManifold.style.top = `${geometryPane.y + 12}px`;
      this.figManifold.style.maxWidth = `${geoMaxW}px`;

      if (geometryMode === 'conformal') {
        const ct = frame.conformalTelemetry;
        if (ct.isConverged) {
          this.figManifoldName.textContent =
            'Converged Horizon Plane · H = S = ∞ · Flat Y = 0';
        } else {
          const rHStr = metrics.bCritRs >= 100 ? metrics.bCritRs.toFixed(1) : metrics.bCritRs.toFixed(2);
          const lamStr = ct.lambdaScale >= 100 ? ct.lambdaScale.toFixed(1) : ct.lambdaScale.toFixed(2);
          this.figManifoldName.textContent =
            `Conformal Funnel · λ = ${lamStr}× · R_H = ${rHStr} r_s`;
        }
      } else if (frame.isKantowskiSachs) {
        this.figManifoldName.textContent =
          `Kantowski–Sachs Cylinder (R = ${metrics.uEq.toFixed(2)} r_s · K = 0)`;
      } else if (geometryMode === 'optical') {
        const scaleStr = Number.isFinite(frame.scaleUnitRs)
          ? `1 unit = ${frame.scaleUnitRs.toFixed(2)} r_s`
          : 'Nariai H² Catenoid';
        this.figManifoldName.textContent = `Abramowicz Optical Embedding (${scaleStr})`;
      } else {
        const lenStr = Number.isFinite(frame.patchProperLengthRs)
          ? `L_prop = ${frame.patchProperLengthRs.toFixed(2)} r_s`
          : 'L_prop = ∞';
        this.figManifoldName.textContent = `Flamm–Kottler Proper Spatial Slice (${lenStr})`;
      }

      // 3D-projected vector annotations for Singularity "S" and Horizon "H"
      const { singularity, horizon } = frame.markers;
      if (geometryMode === 'conformal' && singularity.visible) {
        const isAsympFlat = frame.conformalTelemetry.isConverged || metrics.chi >= 0.9995;
        this.markerSingularity.style.display = 'inline-flex';
        this.markerSingularity.textContent = isAsympFlat ? 'H, S → ∞' : 'S (→ ∞)';
        this.markerSingularity.classList.toggle('is-converged', isAsympFlat);
        this.markerSingularity.style.transform = `translate3d(${(geometryPane.x + singularity.x + (isAsympFlat ? 0 : 12)).toFixed(1)}px, ${(geometryPane.y + singularity.y + (isAsympFlat ? -14 : 0)).toFixed(1)}px, 0) translate(${isAsympFlat ? '-50%' : '0%'}, -50%)`;
      } else {
        this.markerSingularity.style.display = 'none';
      }

      if (geometryMode === 'conformal' && horizon.visible) {
        this.markerHorizon.style.display = 'inline-flex';
        this.markerHorizon.textContent = `H · ${metrics.bCritRs.toFixed(2)} r_s`;
        this.markerHorizon.style.transform = `translate3d(${(geometryPane.x + horizon.x + 10).toFixed(1)}px, ${(geometryPane.y + horizon.y - 10).toFixed(1)}px, 0) translate(0%, -50%)`;
      } else {
        this.markerHorizon.style.display = 'none';
      }

      const legendKey =
        geometryMode === 'conformal'
          ? frame.conformalTelemetry.isConverged || metrics.chi >= 0.9995
            ? 'conformal-flat'
            : 'conformal'
          : frame.isKantowskiSachs
            ? 'ks'
            : geometryMode;
      if (legendKey !== this.lastLegendKey) {
        this.lastLegendKey = legendKey;
        this.renderLegend(legendKey);
      }

      this.obsLegend.style.display = 'flex';
      if (geometryPane.width >= 580) {
        this.obsLegend.style.left = `${geometryPane.x + 14}px`;
        this.obsLegend.style.top = `${geometryPane.y + geometryPane.height - 24}px`;
      } else {
        this.obsLegend.style.left = `${geometryPane.x + 14}px`;
        this.obsLegend.style.top = `${geometryPane.y + 30}px`;
      }

      this.obsInlineCtrl.style.display = 'inline-flex';
      const rightEdgeInset = Math.max(
        12,
        frame.totalWidth - (geometryPane.x + geometryPane.width) + 12,
      );
      const bottomEdgeInset = Math.max(
        10,
        frame.totalHeight - (geometryPane.y + geometryPane.height) + 10,
      );
      this.obsInlineCtrl.style.right = `${rightEdgeInset}px`;
      this.obsInlineCtrl.style.bottom = `${bottomEdgeInset}px`;
    } else {
      this.figManifold.style.display = 'none';
      this.markerSingularity.style.display = 'none';
      this.markerHorizon.style.display = 'none';
      this.obsLegend.style.display = 'none';
      this.obsInlineCtrl.style.display = 'none';
    }

    if (!this.markedReady) {
      this.markedReady = true;
      this.appRoot.dataset.ready = 'true';
    }
  }

  private renderLegend(mode: string): void {
    if (mode === 'conformal') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon-dashed"></i><span class="leg-full">Horizon H(χ) (Y = 0)</span><span class="leg-short">H(χ)</span></span>
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Stretched Interior (R &lt; R_H)</span><span class="leg-short">R &lt; R_H</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">Dashed Core → S (−∞)</span><span class="leg-short">→ S</span></span>
      `;
      return;
    }

    if (mode === 'conformal-flat') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span>Asymptotic Horizon Plane (H, S → ∞ · Y → 0)</span></span>
      `;
      return;
    }

    if (mode === 'ks') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-light"></i><span>Z = 0 Section</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span>u_eq Slice (K = 0)</span></span>
      `;
      return;
    }

    if (mode === 'optical') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Waist (1.5 r_s)</span><span class="leg-short">1.5 r_s</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">E³ / E²·¹ Rim</span><span class="leg-short">Rim</span></span>
        <span class="leg-item"><i class="leg-line leg-light"></i><span class="leg-full">Observer r_obs</span><span class="leg-short">r_obs</span></span>
      `;
      return;
    }

    this.obsLegend.innerHTML = `
      <span class="leg-item"><i class="leg-line leg-horizon"></i><span class="leg-full">BH Horizon (r_BH)</span><span class="leg-short">r_BH</span></span>
      <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Sphere (1.5 r_s)</span><span class="leg-short">1.5 r_s</span></span>
      <span class="leg-item"><i class="leg-line leg-cosmo"></i><span class="leg-full">Cosmic Horizon (r_c)</span><span class="leg-short">r_c</span></span>
    `;
  }
}
