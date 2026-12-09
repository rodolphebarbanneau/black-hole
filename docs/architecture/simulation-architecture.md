# Simulation Architecture — Relativistic Geodesic & Exact GR Embedding Observatory

This document describes the strictly physical, zero-gimmick WebGL2 + TypeScript simulation architecture implementing the exact Schwarzschild–de Sitter (Kottler) metric, exact Abramowicz optical and Flamm–Kottler spatial isometric embeddings, Fermat intrinsic null geodesics, and a minimalist Vercel/Geist Mono scientific workbench.

---

## 1. Visual & Engineering Principles

- **Exact GR Core + Honest Visual Hierarchy:** Two of the three right-pane 3D views (**Abramowicz** Optical and **Flamm** Flamm–Kottler Proper Spatial) are 100% exact analytical isometric embeddings of Einstein's Kottler / Schwarzschild–de Sitter metric ($G_{\mu\nu} + \Lambda g_{\mu\nu} = 0$). The default **Funnel** (Conformal) view is an explicitly labeled phenomenological 360° conformal-potential visualization parameterized by exact SdS shadow radius $b_{\text{crit}}(\chi)$ and normalized coordinate surface gravity $\hat{\kappa}_{\text{BH}}(\chi)$ for intuitive horizon-inflation clarity. Zero floating arrows, zero pulsing arcade laser bolts, and zero sci-fi bloom.
- **Three-Tab Unobstructed Swiss Grid (`44px` Header | `1fr` Workspace | `~90px` Console, auto-hidden on Tab 03):** Typography uses `@fontsource/geist-mono`, `@fontsource/geist-sans`, and KaTeX on a monochrome CERN/Vercel obsidian palette (`#000000`, `#06070a`, `#09090b`, `#1f1f23`). Header controls provide the Tab 01 viewport layout switcher (`Split | Sky | 3D`) and `Export PNG` on Tabs `01 Observatory` and `02 Math & Penrose`. Tab `03 Paper & Docs` runs a full 3-column research reader directly importing `docs/**/*.md?raw` with KaTeX math, live scroll-spy table of contents, structured diagrams, and clickable $\chi$ benchmark rows.
- **Dual Synchronized Split Observatory (Tab 01):**
  - **Left Pane (`Sky`, 44%) — Apparent Optical Reality:** Pure photorealistic WebGL2 (`GLSL3`) exact 3D SdS null-geodesic RK4 raytracer with a pane-local toolbar (`Disk`, `Grid`, `Scale`, `180°`/`360°`, and camera reset; 15° celestial sky grid and calibrated angular scale are strictly opt-in) and **two fixed optical lenses** (zero dynamic zoom-out hiding inflation): **180° Penrose–Rindler conformal stereographic** ($\theta = 2\arctan\rho$) and **360° equidistant azimuthal all-sky dome** showing front black hole and rear cosmological hemispheres simultaneously. Integrates escaping geodesics past $r_c$ to asymptotic $\mathcal{I}^+$ with exact relativistic accretion-disk Doppler beaming and combined static gravitational/cosmological sky redshift.
  - **Right Pane (`3D`, 56%) — 3 Synchronized 3D GR Surfaces:** Driven by a pane-local toolbar (`Rays`, `3/4`/`Side`/`Top`, camera reset, and `Funnel` / `Abramowicz` / `Flamm`):
    1. **Funnel (Default — Phenomenological):** 360° distorted polar conformal funnel $Y(R;\chi) = Y_{\text{scale}}\,\hat{\kappa}_{\text{BH}}(\chi)\,\log_2(\Psi(b_{\text{crit}})/\Psi(R))$ with $Y(b_{\text{crit}}) \equiv 0$ locked 1:1 to a self-similar dyadic inflating polar grid ($b_{\text{crit}}/\Delta R = 3\cdot 2^m$).
    2. **Abramowicz (Exact GR Isometric Embedding):** Singularity-free hyperbolic $(\rho, \phi)$ **Abramowicz Optical Embedding** ($d\ell_{\text{opt}}^2 = dr^2/f^2 + r^2/f\,d\phi^2$ in $\mathbb{E}^3 / \mathbb{E}^{2,1}$), converging to the exact Nariai $\mathbb{H}^2$ catenoid at $\chi = 1$.
    3. **Flamm (Exact GR Isometric Embedding):** **Flamm–Kottler Proper Spatial Embedding** ($d\ell_{\text{prop}}^2 = dr^2/f + r^2\,d\phi^2$ in pure $\mathbb{E}^3$), converging to the exact $R = 1.5\,r_s$ Nariai cylinder ($L_{\text{prop}} = \frac{3\pi}{2}r_s$) at $\chi = 1$ (and an equatorial Kantowski–Sachs cylinder $K_{\text{2D}} \equiv 0$ in `src/physics/` for $\chi > 1$).
- **Pure Verified Physics Core & UI Regression Suite:** Every equation in `src/physics/` is pure TypeScript with zero Three.js/DOM dependencies (including the verified analytical reference library modules `bag-of-gold-geometry.ts` and `optical-lapse-manifold.ts`), verified to machine precision by Vitest unit tests in `tests/physics/`, alongside Markdown/KaTeX/diagram corpus regression tests in `tests/ui/`. The interactive console sweeps $\chi \in [0, 0.9999]$ logarithmically ($\eta = -\log_{10}(1-\chi) \in [0, 4]$), while `src/physics/` and unit tests verify the full domain $\chi \in [0, 1.2]$ including exact Nariai ($\chi = 1$) and super-critical Kantowski–Sachs ($\chi > 1$).

---

## 2. Module Dependency Graph

```mermaid
flowchart TB
    subgraph Physics["src/physics/ (Pure, Deterministic, Verified)"]
        C["constants.ts<br/>CODATA SI constants"]
        SDS["sds-metric.ts<br/>f(u; χ), exact trig roots, b_crit, α_shadow,<br/>ISCO/OSCO, Bousso–Hawking, CR volume"]
        CP["curvature-and-penrose.ts<br/>Kretschmann Weyl vs Ricci, K_opt,<br/>4-Regime Penrose–Carter & super-critical η"]
        CF["conformal-funnel.ts<br/>Distorted polar conformal funnel,<br/>1:1 horizon-locked dyadic grid & wall stretch"]
        OE["optical-embedding.ts<br/>Singularity-free (ρ, φ) Abramowicz E³ / E²·¹,<br/>Nariai H² catenoid, KS cylinder & Fermat RK4 ODE"]
        FE["flamm-embedding.ts<br/>Exact Flamm–Kottler E³ proper embedding,<br/>Nariai R = 1.5 cylinder & KS cylinder"]
        NG["null-geodesics.ts<br/>CPU RK4 mirror of GPU geodesic raytracer"]
    end

    subgraph Shaders["src/shaders/ (WebGL2 GLSL3)"]
        RT["optical-raytracer.glsl.ts<br/>Fixed 180° Stereographic & 360° All-Sky RK4 Raytracer,<br/>Relativistic Sky/Disk Redshift & Trailing S¹ Accretion Disk"]
        OM["optical-manifold.glsl.ts<br/>Two-Pass Translucent Conformal Funnel & Ceramic GR Shaders,<br/>Self-Similar Polar Grid & Exact #06070a Fog"]
    end

    subgraph Scene["src/scene/ (Single WebGL2 Scissor Renderer)"]
        ENG["observatory-engine.ts<br/>44%/56% Scissor Split, Adaptive RT, Tab Pause"]
        OPT["optical-raytrace-view.ts<br/>Photorealistic Raytracer + Opt-in Scale/Sky Grid"]
        GEO["optical-geometry-view.ts<br/>conformal-funnel-mesh.ts, optical-trumpet-mesh.ts,<br/>flamm-kottler-mesh.ts, geodesic-ray-bundle.ts"]
    end

    subgraph UI["src/ui/ (Vercel / Geist Mono 3-Tab Workbench)"]
        HUD["observatory-hud.ts<br/>Edge-Pinned Figure Captions, 4π Sky Split & 3D Pins"]
        MP["math-penrose-view.ts<br/>Tab 02: 2×2 Swiss Grid Penrose–Carter + 3 Plots + KaTeX"]
        MR["markdown-renderer.ts<br/>KaTeX, GFM Tables, Epistemic Badges & Diagrams"]
        PV["paper-view.ts<br/>Tab 03: 3-Column Research Reader & Interactive χ Table"]
        CC["console-controller.ts<br/>Tab Routing, Live Status Bar & Logarithmic χ Console"]
    end

    C --> SDS
    SDS --> CP
    SDS --> CF
    SDS --> OE
    SDS --> FE
    SDS --> NG
    SDS --> ENG
    CF --> GEO
    OE --> GEO
    FE --> GEO
    RT --> OPT
    OM --> GEO
    OPT --> ENG
    GEO --> ENG
    ENG --> HUD
    ENG --> CC
    HUD --> CC
    SDS --> CC
    CF --> CC
    CP --> CC
    CP --> MP
    SDS --> MP
    MR --> PV
    MP --> CC
    PV --> CC
```
