import {
  PHOTON_SPHERE_U,
  conformalDilatationFactor,
  evaluateCurvatureInvariants,
  type ObservatoryMetrics,
  type ObservatoryParams,
} from '@/physics';
import {
  MAX_ASYMPTOTIC_CHI,
  chiToEta,
  etaToChi,
  formatSci,
  type CameraPresetId,
  type GeometryMode,
  type OpticalLensMode,
  type OverlayFlags,
  type ViewMode,
  type WorkspaceTab,
} from '@/config/observatory-config';
import type { ObservatoryEngine, ObservatoryFrameSnapshot } from '@/scene/observatory-engine';
import { ObservatoryHud } from './observatory-hud';
import { MathPenroseView } from './math-penrose-view';
import { PaperView } from './paper-view';

const DISK_DEFAULT_TITLE = 'Toggle relativistic Keplerian accretion disk';
const DISK_UNAVAILABLE_TITLE =
  'Accretion disk unbound for χ ≥ 0.48 (no stable orbits — click to pre-toggle)';
const RAYS_DEFAULT_TITLE = 'Toggle stationary Fermat–Abramowicz null geodesics';
const RAYS_UNAVAILABLE_TITLE =
  'Geodesics hidden on flattened funnel for χ > 0.995 (switch to Abramowicz or Flamm to view)';

function toTypoMinus(text: string): string {
  return text.replace(/-/g, '−');
}

function formatFMax(fMax: number): string {
  if (!Number.isFinite(fMax)) return '—';
  const raw = Math.abs(fMax) < 0.001 && fMax !== 0 ? fMax.toExponential(1) : fMax.toFixed(4);
  return toTypoMinus(raw);
}

function formatKOpt(kOpt: number): string {
  if (!Number.isFinite(kOpt)) return '—';
  const raw = Math.abs(kOpt) < 1e-3 && kOpt !== 0 ? kOpt.toExponential(1) : kOpt.toFixed(3);
  return toTypoMinus(raw);
}

function formatHorizonRadius(u: number): string {
  if (!Number.isFinite(u)) return '∞';
  if (u >= 1000) return formatSci(u, 1);
  if (u >= 100) return u.toFixed(0);
  return u.toFixed(2);
}

/**
 * Unified Vercel/Geist Mono controller across:
 * - Header tabs (01 Observatory, 02 Math & Penrose, 03 Paper & Docs) + Split|Sky|3D + Export PNG
 * - Pane-local toolbars (Overlays, 180°/360° Lens, Camera Presets, Funnel/Abramowicz/Flamm, Reset buttons)
 * - Live physical status bar & streamlined 3-module bottom scientific console
 */
export class ConsoleController {
  private readonly engine: ObservatoryEngine;
  private readonly obsHud: ObservatoryHud;
  private readonly mathView: MathPenroseView;

  private activeTab: WorkspaceTab = 'observatory';
  private currentGeometryMode: GeometryMode = 'conformal';

  private readonly appRoot: HTMLElement;
  private readonly viewModeGroup: HTMLElement;
  private readonly btnSnapshot: HTMLButtonElement;
  private readonly btnResetOptical: HTMLButtonElement;
  private readonly btnResetGeometry: HTMLButtonElement;

  private readonly statusBadge: HTMLElement;
  private readonly statusText: HTMLElement;
  private readonly statusFormula: HTMLElement;

  private readonly btnPause: HTMLButtonElement;
  private readonly btnSweep: HTMLButtonElement;
  private readonly chiSlider: HTMLInputElement;
  private readonly chiReadout: HTMLElement;

  private readonly kpiShadowLbl: HTMLElement;
  private readonly kpiShadow: HTMLElement;
  private readonly kpiShadowSub: HTMLElement;
  private readonly kpiContrast: HTMLElement;
  private readonly kpiContrastFill: HTMLElement;
  private readonly kpiBcrit: HTMLElement;
  private readonly kpiBcritSub: HTMLElement;
  private readonly kpiClock: HTMLElement;
  private readonly kpiClockSub: HTMLElement;

  private readonly tabBtns = new Map<WorkspaceTab, HTMLButtonElement>();
  private readonly tabPanes = new Map<WorkspaceTab, HTMLElement>();
  private readonly viewBtns = new Map<ViewMode, HTMLButtonElement>();
  private readonly camBtns = new Map<CameraPresetId, HTMLButtonElement>();
  private readonly geomBtns = new Map<GeometryMode, HTMLButtonElement>();
  private readonly lensBtns = new Map<OpticalLensMode, HTMLButtonElement>();
  private readonly layerBtns = new Map<string, HTMLButtonElement>();
  private readonly chiTickBtns: Array<{ btn: HTMLButtonElement; chi: number; eta: number }> = [];

  constructor(engine: ObservatoryEngine) {
    this.engine = engine;
    this.obsHud = new ObservatoryHud();
    this.mathView = new MathPenroseView();
    new PaperView((chi) => {
      this.setChiFromUi(chi);
      this.selectTab('observatory');
    });

    this.appRoot = document.getElementById('app') as HTMLElement;
    this.viewModeGroup = document.getElementById('view-mode-group') as HTMLElement;
    this.btnSnapshot = document.getElementById('btn-snapshot') as HTMLButtonElement;
    this.btnResetOptical = document.getElementById('btn-reset-optical') as HTMLButtonElement;
    this.btnResetGeometry = document.getElementById('btn-reset-geometry') as HTMLButtonElement;

    this.statusBadge = document.getElementById('status-badge') as HTMLElement;
    this.statusText = document.getElementById('status-text') as HTMLElement;
    this.statusFormula = document.getElementById('status-formula') as HTMLElement;

    this.btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
    this.btnSweep = document.getElementById('btn-sweep') as HTMLButtonElement;
    this.chiSlider = document.getElementById('slider-chi') as HTMLInputElement;
    this.chiReadout = document.getElementById('readout-chi') as HTMLElement;

    this.kpiShadowLbl = document.getElementById('kpi-shadow-lbl') as HTMLElement;
    this.kpiShadow = document.getElementById('kpi-shadow') as HTMLElement;
    this.kpiShadowSub = document.getElementById('kpi-shadow-sub') as HTMLElement;
    this.kpiContrast = document.getElementById('kpi-contrast') as HTMLElement;
    this.kpiContrastFill = document.getElementById('kpi-contrast-fill') as HTMLElement;
    this.kpiBcrit = document.getElementById('kpi-bcrit') as HTMLElement;
    this.kpiBcritSub = document.getElementById('kpi-bcrit-sub') as HTMLElement;
    this.kpiClock = document.getElementById('kpi-clock') as HTMLElement;
    this.kpiClockSub = document.getElementById('kpi-clock-sub') as HTMLElement;

    this.wireHeader();
    this.wirePaneToolbars();
    this.wireConsole();
    this.syncControlsFromParams(this.engine.getParams());
    this.syncOverlayButtons(this.engine.getOverlays());
    this.refreshMetrics(this.engine.getMetrics());
  }

  private wireHeader(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((btn) => {
      const tab = btn.dataset.tabBtn as WorkspaceTab;
      this.tabBtns.set(tab, btn);
      btn.addEventListener('click', () => this.selectTab(tab));
    });

    document.querySelectorAll<HTMLElement>('[data-tab-pane]').forEach((pane) => {
      const tab = pane.dataset.tabPane as WorkspaceTab;
      this.tabPanes.set(tab, pane);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-view-mode]').forEach((btn) => {
      const mode = btn.dataset.viewMode as ViewMode;
      this.viewBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.engine.setViewMode(mode);
        for (const [k, b] of this.viewBtns) {
          const isAct = k === mode;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-pressed', String(isAct));
        }
      });
    });

    this.btnSnapshot.addEventListener('click', () => {
      if (this.activeTab === 'observatory') {
        this.engine.captureSnapshot();
      } else if (this.activeTab === 'math') {
        this.mathView.exportCompositePng(this.engine.getMetrics().chi);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '1') {
        this.selectTab('observatory');
        return;
      }
      if (e.key === '2') {
        this.selectTab('math');
        return;
      }
      if (e.key === '3') {
        this.selectTab('paper');
        return;
      }

      if (e.key === ' ') {
        if (this.activeTab === 'paper') return;
        if (
          target instanceof HTMLButtonElement ||
          target instanceof HTMLAnchorElement ||
          (target instanceof HTMLElement && target.closest('button, a, summary, [role="button"], [tabindex]'))
        ) {
          return;
        }
        e.preventDefault();
        this.btnPause.click();
      }
    });
  }

  private wirePaneToolbars(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((btn) => {
      const id = btn.dataset.camPreset as CameraPresetId;
      this.camBtns.set(id, btn);
      btn.addEventListener('click', () => {
        this.engine.applyCameraPreset(id);
        this.setActiveCameraPreset(id);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-geom-mode]').forEach((btn) => {
      const mode = btn.dataset.geomMode as GeometryMode;
      this.geomBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.currentGeometryMode = mode;
        this.engine.setGeometryMode(mode, 'canonical');
        for (const [k, b] of this.geomBtns) {
          const isAct = k === mode;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-pressed', String(isAct));
        }
        this.setActiveCameraPreset('canonical');
        this.syncLayerAvailability(this.engine.getMetrics());
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-lens-mode]').forEach((btn) => {
      const mode = btn.dataset.lensMode as OpticalLensMode;
      this.lensBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.engine.setOpticalLensMode(mode);
        for (const [k, b] of this.lensBtns) {
          const isAct = k === mode;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-pressed', String(isAct));
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((btn) => {
      const key = btn.dataset.layer ?? '';
      this.layerBtns.set(key, btn);
      btn.addEventListener('click', () => {
        const cur = this.engine.getOverlays();
        if (key === 'disk') {
          this.engine.updateOverlays({ accretionDisk: !cur.accretionDisk });
        } else if (key === 'geodesics') {
          this.engine.updateOverlays({ geodesics: !cur.geodesics });
        } else if (key === 'grid') {
          this.engine.updateOverlays({ skyGrid: !cur.skyGrid });
        } else if (key === 'reticle') {
          this.engine.updateOverlays({ reticle: !cur.reticle });
        }
        this.syncOverlayButtons(this.engine.getOverlays());
      });
    });

    this.btnResetOptical.addEventListener('click', () => {
      this.engine.resetOpticalView();
    });

    this.btnResetGeometry.addEventListener('click', () => {
      this.engine.resetGeometryView();
      this.onGeometryCameraReset();
    });
  }

  private wireConsole(): void {
    this.btnPause.addEventListener('click', () => {
      const next = !this.engine.isPaused();
      this.engine.setPaused(next);
      this.btnPause.classList.toggle('active', next);
      this.btnPause.setAttribute('aria-pressed', String(next));
      this.btnPause.textContent = next ? 'PLAY' : 'PAUSE';
    });

    this.btnSweep.addEventListener('click', () => {
      const next = !this.engine.isSweepingChi();
      this.engine.setSweepingChi(next);
      this.btnSweep.classList.toggle('active', next);
      this.btnSweep.setAttribute('aria-pressed', String(next));
      this.btnSweep.textContent = next ? 'STOP' : 'SWEEP';
      if (next && this.engine.isPaused()) {
        this.engine.setPaused(false);
        this.btnPause.classList.remove('active');
        this.btnPause.setAttribute('aria-pressed', 'false');
        this.btnPause.textContent = 'PAUSE';
      }
    });

    this.chiSlider.addEventListener('input', () => {
      const eta = parseFloat(this.chiSlider.value);
      this.setChiFromUi(etaToChi(eta));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-chi-jump]').forEach((btn) => {
      const chi = parseFloat(btn.dataset.chiJump ?? '0');
      this.chiTickBtns.push({ btn, chi, eta: chiToEta(chi) });
      btn.addEventListener('click', () => {
        this.setChiFromUi(chi);
      });
    });
  }

  private setActiveCameraPreset(activeId: CameraPresetId | null): void {
    for (const [k, b] of this.camBtns) {
      const isAct = activeId !== null && k === activeId;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', String(isAct));
    }
  }

  public onManualGeometryOrbit(): void {
    this.setActiveCameraPreset(null);
  }

  public onGeometryCameraReset(): void {
    this.setActiveCameraPreset('canonical');
  }

  public selectTab(tab: WorkspaceTab): void {
    this.activeTab = tab;
    this.appRoot.dataset.tab = tab;

    for (const [k, btn] of this.tabBtns) {
      const isAct = k === tab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    }
    for (const [k, pane] of this.tabPanes) {
      pane.classList.toggle('active', k === tab);
    }

    const isObs = tab === 'observatory';
    const isMath = tab === 'math';
    this.viewModeGroup.classList.toggle('hidden', !isObs);
    this.btnSnapshot.classList.toggle('hidden', tab === 'paper');

    this.engine.setActive(isObs);
    this.mathView.setActive(isMath, this.engine.getMetrics());
  }

  private setChiFromUi(chi: number): void {
    if (this.engine.isSweepingChi()) {
      this.engine.setSweepingChi(false);
      this.btnSweep.classList.remove('active');
      this.btnSweep.setAttribute('aria-pressed', 'false');
      this.btnSweep.textContent = 'SWEEP';
    }
    const clamped = Math.max(0, Math.min(MAX_ASYMPTOTIC_CHI, chi));
    this.chiSlider.value = chiToEta(clamped).toFixed(3);
    this.engine.updateParams({ chi: clamped });
    this.refreshMetrics(this.engine.getMetrics());
  }

  private syncControlsFromParams(params: ObservatoryParams): void {
    this.chiSlider.value = chiToEta(params.chi).toFixed(3);
  }

  private syncOverlayButtons(ov: OverlayFlags): void {
    const map: Record<string, boolean> = {
      disk: ov.accretionDisk,
      geodesics: ov.geodesics,
      grid: ov.skyGrid,
      reticle: ov.reticle,
    };
    for (const [k, btn] of this.layerBtns) {
      const on = Boolean(map[k]);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  private syncLayerAvailability(m: ObservatoryMetrics): void {
    const diskBtn = this.layerBtns.get('disk');
    if (diskBtn) {
      const diskUnavailable = m.chi >= 0.48;
      diskBtn.classList.toggle('is-unavailable', diskUnavailable);
      diskBtn.title = diskUnavailable ? DISK_UNAVAILABLE_TITLE : DISK_DEFAULT_TITLE;
    }

    const raysBtn = this.layerBtns.get('geodesics');
    if (raysBtn) {
      const raysUnavailable = this.currentGeometryMode === 'conformal' && m.chi > 0.995;
      raysBtn.classList.toggle('is-unavailable', raysUnavailable);
      raysBtn.title = raysUnavailable ? RAYS_UNAVAILABLE_TITLE : RAYS_DEFAULT_TITLE;
    }
  }

  private syncActiveChiTick(chi: number): void {
    const curEta = chiToEta(chi);
    for (const tick of this.chiTickBtns) {
      const isCurrent = tick.chi === 0 ? chi < 0.001 : Math.abs(curEta - tick.eta) < 0.015;
      tick.btn.classList.toggle('is-current', isCurrent);
    }
  }

  private refreshMetrics(m: ObservatoryMetrics): void {
    this.chiReadout.textContent = m.chi.toFixed(4);
    this.syncActiveChiTick(m.chi);
    this.syncLayerAvailability(m);

    // Regime badge, plain-English physical status sentence & exact formula
    const kOptPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi).opticalGaussianK;
    const bhPct = (m.bhSkyFraction * 100).toFixed(1);
    const cosmoPct = (m.cosmoSkyFraction * 100).toFixed(1);
    const uCosmoStr = formatHorizonRadius(m.horizons.uCosmo);

    this.statusBadge.className = 'ep-tag';

    if (m.chi >= 0.99) {
      this.statusBadge.classList.add('ep-interp');
      this.statusBadge.textContent = 'NARIAI ASYMPTOTE';
      this.statusText.textContent =
        m.uObs < PHOTON_SPHERE_U
          ? `Approaching χ → 1⁻ inside photon sphere (r_obs = ${m.uObs.toFixed(2)} r_s < 1.50 r_s): BH wraps past 90° and covers ${bhPct}% of the sky while the equilibrium shell nears 50/50.`
          : `Approaching χ → 1⁻: r_BH (${m.horizons.uBH.toFixed(2)}) and r_c (${uCosmoStr} r_s) converge toward 1.50 r_s, BH/Cosmo sky nears 50/50 (${bhPct}% / ${cosmoPct}%), and b_crit → ∞.`;
      this.statusFormula.textContent = `f_max = ${formatFMax(m.fMax)} · K_opt(1.5) = ${formatKOpt(kOptPh)}`;
    } else if (m.chi >= 0.005) {
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'KOTTLER / SdS';
      this.statusText.textContent =
        m.uObs < PHOTON_SPHERE_U
          ? `Static patch (r_BH = ${m.horizons.uBH.toFixed(2)}, r_c = ${uCosmoStr} r_s) inside photon sphere: BH horizon wraps past 90° and covers ${bhPct}% of the 4π sky.`
          : `Static patch bounded by BH horizon r_BH = ${m.horizons.uBH.toFixed(2)} r_s and cosmic horizon r_c = ${uCosmoStr} r_s; sky splits ${bhPct}% BH vs. ${cosmoPct}% Cosmo.`;
      this.statusFormula.textContent = `f(u) = 1 − 1/u − (4/27)χ²u² · K_opt(1.5) = ${formatKOpt(kOptPh)}`;
    } else {
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'SCHWARZSCHILD';
      this.statusText.textContent =
        m.uObs < PHOTON_SPHERE_U
          ? `Inside photon sphere (r_obs = ${m.uObs.toFixed(2)} r_s < 1.50 r_s): BH horizon wraps past 90° and covers ${bhPct}% of the 4π sky (larger than the exterior sky).`
          : 'Vacuum static black hole: photon sphere at 1.50 r_s creates a 2.60 r_s apparent mouth while near-horizon optical geometry (r → r_BH⁺) diverges without bound.';
      this.statusFormula.textContent = 'f(u) = 1 − 1/u · K_opt(1.5) = −0.148';
    }

    // 4 Baseline-Aligned, Zero-Truncation Physical Readouts
    this.kpiShadowLbl.textContent = m.chi < 0.005 ? 'SKY (BH / EXT)' : 'SKY (BH / COSMO)';
    this.kpiShadow.textContent = `${bhPct}% / ${cosmoPct}%`;
    this.kpiShadowSub.textContent = `2α_BH ${m.shadowDiameterDeg.toFixed(1)}°`;

    this.kpiContrast.textContent = formatFMax(m.fMax);
    this.kpiContrastFill.style.width = `${Math.max(0, Math.min(1, m.fMax)) * 100}%`;
    this.kpiContrastFill.style.background =
      m.chi >= 0.99 ? '#e5534b' : m.chi >= 0.72 ? '#d4a24c' : '#f4f4f5';

    const lam = conformalDilatationFactor(m.chi);
    const bCritStr = m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(2);
    const lamStr = !Number.isFinite(lam) ? '∞' : lam >= 100 ? `${lam.toFixed(1)}×` : `${lam.toFixed(2)}×`;
    this.kpiBcrit.textContent = `${bCritStr} r_s`;
    this.kpiBcritSub.textContent = `λ = ${lamStr}`;

    this.kpiClock.textContent = `${m.horizons.uBH.toFixed(2)} / ${uCosmoStr}`;
    this.kpiClockSub.textContent = `clock √f ${m.localClockRate.toFixed(3)}`;

    if (this.activeTab === 'math') {
      this.mathView.render(m);
    }
  }

  public onFrame(snapshot: ObservatoryFrameSnapshot): void {
    if (snapshot.geometryMode !== this.currentGeometryMode) {
      this.currentGeometryMode = snapshot.geometryMode;
      this.syncLayerAvailability(snapshot.metrics);
    }
    if (this.activeTab === 'observatory') {
      this.obsHud.update(snapshot);
    }
  }

  public onParamsExternalChange(params: ObservatoryParams): void {
    this.syncControlsFromParams(params);
    this.refreshMetrics(this.engine.getMetrics());
  }
}
