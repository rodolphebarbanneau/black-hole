import {
  PHOTON_SPHERE_U,
  evaluateCurvatureInvariants,
  type ObservatoryMetrics,
  type ObservatoryParams,
} from '@/physics';
import {
  formatSci,
  type CameraPresetId,
  type GeometryMode,
  type OverlayFlags,
  type ViewMode,
  type WorkspaceTab,
} from '@/config/observatoryConfig';
import type { ObservatoryEngine, ObservatoryFrameSnapshot } from '@/scene/ObservatoryEngine';
import { ObservatoryHud } from './ObservatoryHud';
import { MathPenroseView } from './MathPenroseView';
import { PaperView } from './PaperView';

/**
 * Unified Vercel/Geist Mono controller across:
 * - Header tabs (01 Observatory, 02 Math & Penrose, 03 Paper) + layout segmented control + PNG export
 * - Live physical status bar (regime badge, exact GR summary, live formula)
 * - Strictly physical parameter console (chi, r_obs, Mass, opt-in layers, 4 tabular KPIs)
 */
export class ConsoleController {
  private readonly engine: ObservatoryEngine;
  private readonly obsHud: ObservatoryHud;
  private readonly mathView: MathPenroseView;

  private activeTab: WorkspaceTab = 'observatory';

  private readonly appRoot: HTMLElement;
  private readonly viewModeGroup: HTMLElement;
  private readonly hdrRegimePill: HTMLElement;
  private readonly btnSnapshot: HTMLButtonElement;

  private readonly statusBadge: HTMLElement;
  private readonly statusText: HTMLElement;
  private readonly statusFormula: HTMLElement;

  private readonly btnPause: HTMLButtonElement;
  private readonly btnSweep: HTMLButtonElement;
  private readonly chiSlider: HTMLInputElement;
  private readonly chiReadout: HTMLElement;
  private readonly chiRegime: HTMLElement;

  private readonly uObsSlider: HTMLInputElement;
  private readonly uObsReadout: HTMLElement;
  private readonly btnLockEq: HTMLButtonElement;
  private readonly massRsReadout: HTMLElement;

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
  private readonly massBtns = new Map<string, HTMLButtonElement>();
  private readonly layerBtns = new Map<string, HTMLButtonElement>();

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
    this.hdrRegimePill = document.getElementById('hdr-regime-pill') as HTMLElement;
    this.btnSnapshot = document.getElementById('btn-snapshot') as HTMLButtonElement;

    this.statusBadge = document.getElementById('status-badge') as HTMLElement;
    this.statusText = document.getElementById('status-text') as HTMLElement;
    this.statusFormula = document.getElementById('status-formula') as HTMLElement;

    this.btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
    this.btnSweep = document.getElementById('btn-sweep') as HTMLButtonElement;
    this.chiSlider = document.getElementById('slider-chi') as HTMLInputElement;
    this.chiReadout = document.getElementById('readout-chi') as HTMLElement;
    this.chiRegime = document.getElementById('chi-regime') as HTMLElement;

    this.uObsSlider = document.getElementById('slider-uobs') as HTMLInputElement;
    this.uObsReadout = document.getElementById('readout-uobs') as HTMLElement;
    this.btnLockEq = document.getElementById('btn-lock-eq') as HTMLButtonElement;
    this.massRsReadout = document.getElementById('readout-mass-rs') as HTMLElement;

    this.kpiShadow = document.getElementById('kpi-shadow') as HTMLElement;
    this.kpiShadowSub = document.getElementById('kpi-shadow-sub') as HTMLElement;
    this.kpiContrast = document.getElementById('kpi-contrast') as HTMLElement;
    this.kpiContrastFill = document.getElementById('kpi-contrast-fill') as HTMLElement;
    this.kpiBcrit = document.getElementById('kpi-bcrit') as HTMLElement;
    this.kpiBcritSub = document.getElementById('kpi-bcrit-sub') as HTMLElement;
    this.kpiClock = document.getElementById('kpi-clock') as HTMLElement;
    this.kpiClockSub = document.getElementById('kpi-clock-sub') as HTMLElement;

    this.wireHeader();
    this.wireInlineManifoldControls();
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
        this.appRoot.dataset.view = mode;
        for (const [k, b] of this.viewBtns) b.classList.toggle('active', k === mode);
      });
    });

    this.btnSnapshot.addEventListener('click', () => this.engine.captureSnapshot());

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1') this.selectTab('observatory');
      if (e.key === '2') this.selectTab('math');
      if (e.key === '3') this.selectTab('paper');
      if (e.key === ' ') {
        e.preventDefault();
        this.btnPause.click();
      }
    });
  }

  private wireInlineManifoldControls(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((btn) => {
      const id = btn.dataset.camPreset as CameraPresetId;
      this.camBtns.set(id, btn);
      btn.addEventListener('click', () => {
        this.engine.applyCameraPreset(id);
        for (const [k, b] of this.camBtns) b.classList.toggle('active', k === id);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-geom-mode]').forEach((btn) => {
      const mode = btn.dataset.geomMode as GeometryMode;
      this.geomBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.engine.setGeometryMode(mode, 'canonical');
        for (const [k, b] of this.geomBtns) b.classList.toggle('active', k === mode);
        for (const [k, b] of this.camBtns) b.classList.toggle('active', k === 'canonical');
      });
    });
  }

  private wireConsole(): void {
    this.btnPause.addEventListener('click', () => {
      const next = !this.engine.isPaused();
      this.engine.setPaused(next);
      this.btnPause.classList.toggle('active', next);
      this.btnPause.textContent = next ? 'PLAY' : 'PAUSE';
    });

    this.btnSweep.addEventListener('click', () => {
      const next = !this.engine.isSweepingChi();
      this.engine.setSweepingChi(next);
      this.btnSweep.classList.toggle('active', next);
      this.btnSweep.textContent = next ? 'STOP' : 'SWEEP';
      if (next && this.engine.isPaused()) {
        this.engine.setPaused(false);
        this.btnPause.classList.remove('active');
        this.btnPause.textContent = 'PAUSE';
      }
    });

    this.chiSlider.addEventListener('input', () => {
      this.setChiFromUi(parseFloat(this.chiSlider.value));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-chi-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setChiFromUi(parseFloat(btn.dataset.chiJump ?? '0'));
      });
    });

    this.uObsSlider.addEventListener('input', () => {
      this.btnLockEq.classList.remove('active');
      this.btnLockEq.setAttribute('aria-pressed', 'false');
      this.engine.updateParams({
        uObsUser: parseFloat(this.uObsSlider.value),
        lockToEquilibrium: false,
      });
      this.refreshMetrics(this.engine.getMetrics());
    });

    this.btnLockEq.addEventListener('click', () => {
      const next = !this.engine.getParams().lockToEquilibrium;
      this.btnLockEq.classList.toggle('active', next);
      this.btnLockEq.setAttribute('aria-pressed', String(next));
      this.engine.updateParams({ lockToEquilibrium: next });
      this.refreshMetrics(this.engine.getMetrics());
    });

    document.querySelectorAll<HTMLButtonElement>('[data-mass-preset]').forEach((btn) => {
      const val = btn.dataset.massPreset ?? '6.6';
      this.massBtns.set(val, btn);
      btn.addEventListener('click', () => {
        this.engine.updateParams({ log10SolarMasses: parseFloat(val) });
        for (const [k, b] of this.massBtns) b.classList.toggle('active', k === val);
        this.refreshMetrics(this.engine.getMetrics());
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
    this.viewModeGroup.classList.toggle('hidden', !isObs);
    this.btnSnapshot.classList.toggle('hidden', !isObs);
    this.hdrRegimePill.classList.toggle('hidden', isObs);

    this.engine.setActive(isObs);
    this.mathView.setActive(tab === 'math', this.engine.getMetrics());
  }

  private setChiFromUi(chi: number): void {
    if (this.engine.isSweepingChi()) {
      this.engine.setSweepingChi(false);
      this.btnSweep.classList.remove('active');
      this.btnSweep.textContent = 'SWEEP';
    }
    const clamped = Math.max(0, Math.min(1.15, chi));
    this.chiSlider.value = clamped.toFixed(3);
    this.engine.updateParams({ chi: clamped });
    this.refreshMetrics(this.engine.getMetrics());
  }

  private syncControlsFromParams(params: ObservatoryParams): void {
    this.chiSlider.value = params.chi.toFixed(3);
    this.uObsSlider.value = params.uObsUser.toFixed(2);
    this.btnLockEq.classList.toggle('active', params.lockToEquilibrium);
    this.btnLockEq.setAttribute('aria-pressed', String(params.lockToEquilibrium));
    for (const [k, b] of this.massBtns) {
      b.classList.toggle('active', Math.abs(parseFloat(k) - params.log10SolarMasses) < 0.05);
    }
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

  private refreshMetrics(m: ObservatoryMetrics): void {
    this.chiReadout.textContent = m.chi.toFixed(3);
    this.uObsReadout.textContent = m.chi > 1.002 ? 'NONE' : `${m.uObs.toFixed(2)} r_s`;
    this.massRsReadout.textContent = `r_s ${formatSci(m.schwarzschildRadiusKm, 1)} km`;

    // Regime label, status bar text & exact equation
    const kOptPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi).opticalGaussianK;
    let regime = 'SCHWARZSCHILD';
    this.chiRegime.classList.remove('is-warn', 'is-crit');
    this.statusBadge.className = 'ep-tag';

    if (m.chi > 1.002) {
      regime = 'SUPER-CRITICAL';
      this.chiRegime.classList.add('is-crit');
      this.statusBadge.classList.add('ep-conj');
      this.statusBadge.textContent = 'KANTOWSKI–SACHS';
      this.statusText.textContent =
        'f(u) < 0 everywhere: no event horizon and no static observer exist; spacetime becomes a homogeneous spatial cylinder (Σ = ℝ × S², K = 0).';
      this.statusFormula.textContent = `f_max = ${m.fMax.toFixed(3)} < 0 · u_eq = ${m.uEq.toFixed(2)} r_s`;
    } else if (m.chi >= 0.994) {
      regime = 'NARIAI LIMIT';
      this.chiRegime.classList.add('is-crit');
      this.statusBadge.classList.add('ep-interp');
      this.statusBadge.textContent = 'NARIAI dS₂×S²';
      this.statusText.textContent =
        'Exact degenerate limit: BH and cosmological horizons coalesce at u = 1.50 r_s with identical thermal temperature (T_N = 4/3 T_H) and flat optical curvature.';
      this.statusFormula.textContent = 'f_max = 0 · L_prop = 3π/2 r_s · K_opt = 0';
    } else if (m.chi >= 0.005) {
      regime = 'SdS STATIC PATCH';
      if (m.chi >= 0.72) this.chiRegime.classList.add('is-warn');
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'KOTTLER / SdS';
      this.statusText.textContent =
        `Dual horizons at u_BH = ${m.horizons.uBH.toFixed(2)} and u_c = ${m.horizons.uCosmo.toFixed(2)} r_s bound the static patch; optical circumference diverges toward both horizons.`;
      this.statusFormula.textContent = `f(u) = 1 − 1/u − (4/27)χ²u² · K_opt(1.5) = ${kOptPh.toFixed(3)}`;
    } else {
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'SCHWARZSCHILD';
      this.statusText.textContent =
        'Asymptotically flat static vacuum: photon-sphere throat (u = 1.50, b_crit = 2.60 r_s) opens into an infinite optical flare (R_opt → ∞ as u → 1⁺).';
      this.statusFormula.textContent = 'f(u) = 1 − 1/u · K_opt(1.5) = −0.148';
    }

    this.chiRegime.textContent = regime;
    this.hdrRegimePill.textContent = `${regime} · χ=${m.chi.toFixed(3)}`;

    // 4 Crisp Tabular Physical KPIs
    if (m.chi > 1.002) {
      this.kpiShadow.textContent = 'NONE';
      this.kpiShadowSub.textContent = 'no BH shadow';
    } else if (m.chi >= 0.994) {
      this.kpiShadow.textContent = '180.0°';
      this.kpiShadowSub.textContent = 'α_eq 90.0°';
    } else {
      this.kpiShadow.textContent = `${m.shadowDiameterDeg.toFixed(1)}°`;
      this.kpiShadowSub.textContent = `α_eq ${m.eqShadowHalfAngleDeg.toFixed(1)}°`;
    }

    this.kpiContrast.textContent = m.fMax >= 0 ? m.fMax.toFixed(3) : `−${Math.abs(m.fMax).toFixed(3)}`;
    this.kpiContrastFill.style.width = `${Math.max(0, Math.min(1, m.fMax)) * 100}%`;
    this.kpiContrastFill.style.background =
      m.chi >= 0.994 ? '#e5534b' : m.chi >= 0.72 ? '#d4a24c' : '#f4f4f5';

    if (m.chi > 1.002) {
      this.kpiBcrit.textContent = 'N/A';
      this.kpiBcritSub.textContent = 'f < 0 ∀u';
    } else if (!Number.isFinite(m.bCritRs)) {
      this.kpiBcrit.textContent = '∞';
      this.kpiBcritSub.textContent = 'K_opt → 0';
    } else {
      this.kpiBcrit.textContent = m.bCritRs.toFixed(3);
      this.kpiBcritSub.textContent = 'R_opt(1.5)';
    }

    if (m.chi > 1.002) {
      this.kpiClock.textContent = 'f < 0';
      this.kpiClockSub.textContent = 'non-static';
    } else {
      this.kpiClock.textContent = m.localClockRate.toFixed(3);
      this.kpiClockSub.textContent = `u_obs ${m.uObs.toFixed(2)}`;
    }

    if (this.activeTab === 'math') {
      this.mathView.render(m);
    }
  }

  public onFrame(snapshot: ObservatoryFrameSnapshot): void {
    if (this.activeTab === 'observatory') {
      this.obsHud.update(snapshot);
    }
  }

  public onParamsExternalChange(params: ObservatoryParams): void {
    this.syncControlsFromParams(params);
    this.refreshMetrics(this.engine.getMetrics());
  }
}
