# Simulation Architecture — Relativistic Geodesic & Exact GR Embedding Observatory

This document describes the strictly physical, zero-gimmick WebGL2 + TypeScript simulation architecture implementing the exact Schwarzschild–de Sitter (Kottler) metric, exact Abramowicz optical and Flamm–Kottler spatial isometric embeddings, Fermat intrinsic null geodesics, and a minimalist Vercel/Geist Mono scientific workbench.

---

## 1. Visual & Engineering Principles

- **100% Exact General Relativity Geometry (Zero Heuristic Slabs or Arcade Overlays):** Every 3D vertex on the right pane is an exact analytical isometric embedding of Einstein's Kottler / Schwarzschild–de Sitter metric ($G_{\mu\nu} + \Lambda g_{\mu\nu} = 0$). Zero floating arrows, zero pulsing arcade laser bolts, zero forced sniper crosshairs, and zero sci-fi bloom.
- **Three-Tab Unobstructed Swiss Grid (`44px` Header | `1fr` Workspace | `~86px` Console):** Typography uses `@fontsource/geist-mono`, `@fontsource/geist-sans`, and KaTeX on a monochrome CERN/Vercel obsidian palette (`#000000`, `#050507`, `#09090b`, `#1f1f23`).
- **Dual Synchronized Split Observatory (Tab 01):**
  - **Left Pane (44%) — Apparent Optical Reality:** Pure photorealistic 3D SdS null-geodesic raytracer (clean by default; subtle sky grid and angular reticle are strictly opt-in), smoothly widening from a $48^\circ$ pinhole camera at $\chi = 0$ to a full $4\pi$ equidistant azimuthal dome as $\chi \to 1$, transitioning continuously through exact Bousso–Hawking Nariai ($\chi = 1$) into analytical front-back symmetric Kantowski–Sachs cosmology ($\chi > 1$).
  - **Right Pane (56%) — Exact GR Isometric Embedding:** Toggle between **Abramowicz Optical Embedding** ($d\ell_{\text{opt}}^2 = dr^2/f^2 + r^2/f\,d\phi^2$ in $\mathbb{E}^3 / \mathbb{E}^{2,1}$ via singularity-free hyperbolic parametrization $\rho$, extending to $18\times b_{\text{crit}}$ into `#050507` obsidian fog) and **Flamm–Kottler Proper Spatial Embedding** ($d\ell_{\text{prop}}^2 = dr^2/f + r^2\,d\phi^2$ in pure $\mathbb{E}^3$, straightening into the exact $R = 1.5\,r_s$ Nariai cylinder at $\chi = 1$), both continuing honestly into the exact homogeneous Kantowski–Sachs spatial cylinder ($\Sigma = \mathbb{R} \times S^2$, $K \equiv 0$) for $\chi > 1$.
- **Pure Verified Physics Core:** Every equation in `src/physics/` is pure TypeScript with zero Three.js/DOM dependencies, verified to machine precision by Vitest unit tests in `tests/physics/`.

---

## 2. Module Dependency Graph

```mermaid
flowchart TB
    subgraph Physics["src/physics/ (Pure, Deterministic, Verified)"]
        C[constants.ts<br/>CODATA SI constants]
        SDS[sds-metric.ts<br/>f(u;chi), exact trig roots, b_crit, alpha_shadow,<br/>ISCO/OSCO, Bousso-Hawking, CR volume]
        CP[curvature-and-penrose.ts<br/>Kretschmann Weyl vs Ricci, K_opt,<br/>4-Regime Penrose-Carter & super-critical eta]
        CF[conformal-funnel.ts<br/>Distorted polar conformal funnel,<br/>1:1 horizon-locked dyadic grid & wall stretch]
        OE[optical-embedding.ts<br/>Singularity-free (rho, phi) Abramowicz E^3/E^(2,1),<br/>Nariai H^2 catenoid, KS cylinder & Fermat RK4 ODE]
        FE[flamm-embedding.ts<br/>Exact Flamm-Kottler E^3 proper embedding,<br/>Nariai R=1.5 cylinder & KS cylinder]
        NG[null-geodesics.ts<br/>CPU RK4 mirror of GPU geodesic raytracer]
    end

    subgraph Shaders["src/shaders/ (WebGL2 GLSL3)"]
        RT[optical-raytracer.glsl.ts<br/>Monotonic 360-deg All-Sky RK4 Raytracer,<br/>Bolometric +EV Redshift & S^1 Accretion Disk]
        OM[optical-manifold.glsl.ts<br/>Two-Pass Translucent Conformal Funnel Shader,<br/>Self-Similar Polar Grid & Exact #06070a Fog]
    end

    subgraph Scene["src/scene/ (Single WebGL2 Scissor Renderer)"]
        ENG[observatory-engine.ts<br/>44%/56% Scissor Split, Adaptive RT, Tab Pause]
        OPT[optical-raytrace-view.ts<br/>Photorealistic Raytracer + Opt-in Scale/Sky Grid]
        GEO[optical-geometry-view.ts<br/>conformal-funnel-mesh.ts, optical-trumpet-mesh.ts,<br/>flamm-kottler-mesh.ts, geodesic-ray-bundle.ts]
    end

    subgraph UI["src/ui/ (Vercel / Geist Mono 3-Tab Workbench)"]
        HUD[observatory-hud.ts<br/>Edge-Pinned Figure Captions, 4pi Sky Split & 3D Pins]
        MP[math-penrose-view.ts<br/>Tab 02: 2x2 Swiss Grid Penrose-Carter + 3 Plots + KaTeX]
        PV[paper-view.ts<br/>Tab 03: Academic Monograph & Interactive chi Table]
        CC[console-controller.ts<br/>Tab Routing, Live Status Bar & Logarithmic chi Console]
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
    CP --> MP
    SDS --> MP
    SDS --> PV
    MP --> CC
    PV --> CC
```
