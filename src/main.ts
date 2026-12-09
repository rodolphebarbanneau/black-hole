import {
  PHOTON_SPHERE_U,
  computeObservatoryMetrics,
  conformalDilatationFactor,
  evaluateCurvatureInvariants,
  type ObservatoryMetrics,
  type ObservatoryParams,
} from '@/physics';
import {
  DEFAULT_OBSERVATORY_PARAMS,
  MAX_ASYMPTOTIC_CHI,
  chiToEta,
  etaToChi,
  formatSci,
  type WorkspaceTab,
} from '@/config/observatory-config';
import { ObservatoryEngine } from '@/scene/observatory-engine';
import { ConsoleController } from '@/ui/console-controller';
import { MathPenroseView } from '@/ui/math-penrose-view';
import { PaperView } from '@/ui/paper-view';

function formatFallbackRadius(u: number): string {
  if (!Number.isFinite(u)) return '∞';
  if (u >= 1000) return formatSci(u, 1);
  if (u >= 100) return u.toFixed(0);
  return u.toFixed(2);
}

function formatFallbackMinus(value: string): string {
  return value.replace(/-/g, '−');
}

function initWebGLFallback(error: unknown): void {
  const appRoot = document.getElementById('app');
  const paneObs = document.getElementById('pane-observatory');
  const webglHost = document.getElementById('webgl-host');
  const obsHud = document.getElementById('obs-hud');
  const hitOptical = document.getElementById('hit-optical');
  const hitGeometry = document.getElementById('hit-geometry');
  const viewModeGroup = document.getElementById('view-mode-group');
  const btnSnapshot = document.getElementById('btn-snapshot') as HTMLButtonElement | null;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement | null;
  const btnSweep = document.getElementById('btn-sweep') as HTMLButtonElement | null;
  const chiSlider = document.getElementById('slider-chi') as HTMLInputElement | null;
  const chiReadout = document.getElementById('readout-chi');

  if (appRoot) {
    appRoot.dataset.ready = 'true';
  }
  webglHost?.replaceChildren();
  obsHud?.classList.add('hidden');
  hitOptical?.classList.add('hidden');
  hitGeometry?.classList.add('hidden');
  viewModeGroup?.classList.add('hidden');

  if (btnPause) {
    btnPause.disabled = true;
    btnPause.title = 'Live simulation unavailable without WebGL2';
  }
  if (btnSweep) {
    btnSweep.disabled = true;
    btnSweep.title = 'Live sweep unavailable without WebGL2';
  }

  if (paneObs) {
    const fallback = document.createElement('div');
    fallback.className = 'webgl-fallback';
    fallback.setAttribute('role', 'status');

    const card = document.createElement('div');
    card.className = 'webgl-fallback-card';

    const badge = document.createElement('span');
    badge.className = 'ep-tag ep-interp';
    badge.textContent = 'WEBGL2 UNAVAILABLE';

    const title = document.createElement('h2');
    title.className = 'webgl-fallback-title';
    title.textContent = '3D Relativistic Observatory requires WebGL2';

    const body = document.createElement('p');
    body.className = 'webgl-fallback-body';
    body.textContent =
      'Unable to create a WebGL2 rendering context for the live Schwarzschild–de Sitter geodesic raytracer and 3D manifold embeddings. Enable WebGL2 / hardware acceleration in your browser, or continue exploring the interactive Penrose–Carter diagnostics and full theoretical documentation.';

    card.append(badge, title, body);

    const detailMsg = error instanceof Error ? error.message : String(error ?? '');
    if (detailMsg) {
      const detail = document.createElement('p');
      detail.className = 'webgl-fallback-detail';
      detail.textContent = detailMsg;
      card.appendChild(detail);
    }

    const actions = document.createElement('div');
    actions.className = 'webgl-fallback-actions';

    const btnMath = document.createElement('button');
    btnMath.type = 'button';
    btnMath.className = 'hdr-btn';
    btnMath.dataset.fallbackTab = 'math';
    btnMath.textContent = '02 · Math & Penrose →';

    const btnPaper = document.createElement('button');
    btnPaper.type = 'button';
    btnPaper.className = 'hdr-btn';
    btnPaper.dataset.fallbackTab = 'paper';
    btnPaper.textContent = '03 · Paper & Docs →';

    actions.append(btnMath, btnPaper);
    card.appendChild(actions);
    fallback.appendChild(card);
    paneObs.appendChild(fallback);
  }

  const params: ObservatoryParams = { ...DEFAULT_OBSERVATORY_PARAMS };
  let metrics: ObservatoryMetrics = computeObservatoryMetrics(params);
  let activeTab: WorkspaceTab = 'observatory';

  const mathView = new MathPenroseView();

  const tabBtns = new Map<WorkspaceTab, HTMLButtonElement>();
  document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((btn) => {
    const tab = btn.dataset.tabBtn as WorkspaceTab;
    tabBtns.set(tab, btn);
    btn.addEventListener('click', () => selectTab(tab));
  });

  const tabPanes = new Map<WorkspaceTab, HTMLElement>();
  document.querySelectorAll<HTMLElement>('[data-tab-pane]').forEach((pane) => {
    const tab = pane.dataset.tabPane as WorkspaceTab;
    tabPanes.set(tab, pane);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-fallback-tab]').forEach((btn) => {
    const tab = btn.dataset.fallbackTab as WorkspaceTab;
    btn.addEventListener('click', () => selectTab(tab));
  });

  const chiTickBtns: Array<{ btn: HTMLButtonElement; chi: number; eta: number }> = [];
  document.querySelectorAll<HTMLButtonElement>('[data-chi-jump]').forEach((btn) => {
    const chi = parseFloat(btn.dataset.chiJump ?? '0');
    chiTickBtns.push({ btn, chi, eta: chiToEta(chi) });
    btn.addEventListener('click', () => setChi(chi));
  });

  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const statusFormula = document.getElementById('status-formula');
  const kpiShadowLbl = document.getElementById('kpi-shadow-lbl');
  const kpiShadow = document.getElementById('kpi-shadow');
  const kpiShadowSub = document.getElementById('kpi-shadow-sub');
  const kpiContrast = document.getElementById('kpi-contrast');
  const kpiContrastFill = document.getElementById('kpi-contrast-fill');
  const kpiBcrit = document.getElementById('kpi-bcrit');
  const kpiBcritSub = document.getElementById('kpi-bcrit-sub');
  const kpiClock = document.getElementById('kpi-clock');
  const kpiClockSub = document.getElementById('kpi-clock-sub');

  function refreshMetrics(m: ObservatoryMetrics): void {
    if (chiReadout) chiReadout.textContent = m.chi.toFixed(4);

    const curEta = chiToEta(m.chi);
    for (const tick of chiTickBtns) {
      const isCurrent = tick.chi === 0 ? m.chi < 0.001 : Math.abs(curEta - tick.eta) < 0.015;
      tick.btn.classList.toggle('is-current', isCurrent);
    }

    const kOptPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi).opticalGaussianK;
    const bhPct = (m.bhSkyFraction * 100).toFixed(1);
    const cosmoPct = (m.cosmoSkyFraction * 100).toFixed(1);
    const uCosmoStr = formatFallbackRadius(m.horizons.uCosmo);

    if (statusBadge && statusText && statusFormula) {
      statusBadge.className = 'ep-tag';
      const kOptStr = formatFallbackMinus(
        Math.abs(kOptPh) < 1e-3 && kOptPh !== 0 ? kOptPh.toExponential(1) : kOptPh.toFixed(3),
      );
      if (m.chi >= 0.99) {
        statusBadge.classList.add('ep-interp');
        statusBadge.textContent = 'NARIAI ASYMPTOTE';
        statusText.textContent = `Approaching χ → 1⁻: r_BH (${m.horizons.uBH.toFixed(2)}) and r_c (${uCosmoStr} r_s) converge toward 1.50 r_s, BH/Cosmo sky nears 50/50 (${bhPct}% / ${cosmoPct}%), and b_crit → ∞.`;
        const fMaxStr =
          Math.abs(m.fMax) < 0.001 && m.fMax !== 0 ? m.fMax.toExponential(1) : m.fMax.toFixed(4);
        statusFormula.textContent = `f_max = ${formatFallbackMinus(fMaxStr)} · K_opt(1.5) = ${kOptStr}`;
      } else if (m.chi >= 0.005) {
        statusBadge.classList.add('ep-gr');
        statusBadge.textContent = 'KOTTLER / SdS';
        statusText.textContent = `Static patch bounded by BH horizon r_BH = ${m.horizons.uBH.toFixed(2)} r_s and cosmic horizon r_c = ${uCosmoStr} r_s; sky splits ${bhPct}% BH vs. ${cosmoPct}% Cosmo.`;
        statusFormula.textContent = `f(u) = 1 − 1/u − (4/27)χ²u² · K_opt(1.5) = ${kOptStr}`;
      } else {
        statusBadge.classList.add('ep-gr');
        statusBadge.textContent = 'SCHWARZSCHILD';
        statusText.textContent =
          'Vacuum static black hole: photon sphere at 1.50 r_s creates a 2.60 r_s apparent mouth while near-horizon optical geometry (r → r_BH⁺) diverges without bound.';
        statusFormula.textContent = 'f(u) = 1 − 1/u · K_opt(1.5) = −0.148';
      }
    }

    if (kpiShadowLbl) kpiShadowLbl.textContent = m.chi < 0.005 ? 'SKY (BH / EXT)' : 'SKY (BH / COSMO)';
    if (kpiShadow) kpiShadow.textContent = `${bhPct}% / ${cosmoPct}%`;
    if (kpiShadowSub) kpiShadowSub.textContent = `2α_BH ${m.shadowDiameterDeg.toFixed(1)}°`;

    if (kpiContrast) {
      const fStr =
        Math.abs(m.fMax) < 0.001 && m.fMax !== 0 ? m.fMax.toExponential(1) : m.fMax.toFixed(4);
      kpiContrast.textContent = formatFallbackMinus(fStr);
    }
    if (kpiContrastFill) {
      kpiContrastFill.style.width = `${Math.max(0, Math.min(1, m.fMax)) * 100}%`;
      kpiContrastFill.style.background =
        m.chi >= 0.99 ? '#e5534b' : m.chi >= 0.72 ? '#d4a24c' : '#f4f4f5';
    }

    const lam = conformalDilatationFactor(m.chi);
    const bCritStr = m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(2);
    const lamStr = !Number.isFinite(lam) ? '∞' : lam >= 100 ? `${lam.toFixed(1)}×` : `${lam.toFixed(2)}×`;
    if (kpiBcrit) kpiBcrit.textContent = `${bCritStr} r_s`;
    if (kpiBcritSub) kpiBcritSub.textContent = `λ = ${lamStr}`;

    if (kpiClock) kpiClock.textContent = `${m.horizons.uBH.toFixed(2)} / ${uCosmoStr}`;
    if (kpiClockSub) kpiClockSub.textContent = `clock √f ${m.localClockRate.toFixed(3)}`;

    if (activeTab === 'math') {
      mathView.render(m);
    }
  }

  function setChi(chi: number): void {
    const clamped = Math.max(0, Math.min(MAX_ASYMPTOTIC_CHI, chi));
    params.chi = clamped;
    if (chiSlider) chiSlider.value = chiToEta(clamped).toFixed(3);
    metrics = computeObservatoryMetrics(params);
    refreshMetrics(metrics);
  }

  function selectTab(tab: WorkspaceTab): void {
    activeTab = tab;
    if (appRoot) appRoot.dataset.tab = tab;

    for (const [k, btn] of tabBtns) {
      const isAct = k === tab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    }
    for (const [k, pane] of tabPanes) {
      pane.classList.toggle('active', k === tab);
    }

    btnSnapshot?.classList.toggle('hidden', tab !== 'math');
    mathView.setActive(tab === 'math', metrics);
  }

  new PaperView((chi) => {
    setChi(chi);
    selectTab('math');
  });

  chiSlider?.addEventListener('input', () => {
    setChi(etaToChi(parseFloat(chiSlider.value)));
  });

  btnSnapshot?.addEventListener('click', () => {
    if (activeTab === 'math') {
      mathView.exportCompositePng(metrics.chi);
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
    if (e.key === '1') selectTab('observatory');
    else if (e.key === '2') selectTab('math');
    else if (e.key === '3') selectTab('paper');
  });

  refreshMetrics(metrics);
  selectTab('observatory');
}

function bootstrap(): void {
  const webglHost = document.getElementById('webgl-host');
  const hitOptical = document.getElementById('hit-optical');
  const hitGeometry = document.getElementById('hit-geometry');

  if (!webglHost || !hitOptical || !hitGeometry) {
    throw new Error('Missing required observatory DOM containers in index.html.');
  }

  let controller: ConsoleController | null = null;
  let engine: ObservatoryEngine;

  try {
    engine = new ObservatoryEngine(webglHost, hitOptical, hitGeometry, {
      onFrame: (snapshot) => controller?.onFrame(snapshot),
      onParamsExternalChange: (params) => controller?.onParamsExternalChange(params),
      onManualGeometryOrbit: () => controller?.onManualGeometryOrbit(),
      onGeometryCameraReset: () => controller?.onGeometryCameraReset(),
    });
  } catch (error) {
    console.warn(
      'WebGL2 ObservatoryEngine initialization failed; starting analytical & docs fallback workspace.',
      error,
    );
    initWebGLFallback(error);
    return;
  }

  controller = new ConsoleController(engine);
  engine.start();

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      engine.dispose();
    });
  }
}

bootstrap();
