# Folded Infinity — Relativistic Black Hole & Optical-Geometry Observatory

A physically grounded, real-time WebGL2 relativistic simulation and mathematical research repository examining three unified ideas in General Relativity and cosmology:

1. **Time Is Emergent from Light Propagation:** In General Relativity, causal light cones ($ds^2 = 0$) fix 9 of the 10 components of spacetime geometry (**Malament 1977**), and in static/quasi-static spacetimes coordinate time equals exact optical light-travel length divided by $c$: $dt = d\ell_{\text{opt}}/c$ (**Abramowicz et al. 1988**).
2. **A Finite Apparent Mouth Hides an Infinite Room ("Bag of Gold"):** The circular shadow we see is strictly an optical bottleneck at the photon sphere ($r_{\text{ph}} = 1.5\,r_s$). Behind that finite opening, both exact optical circumference ($R_{\text{opt}} \to \infty$) and proper spatial interior volume (**Wheeler 1964**; **Christodoulou & Rovelli 2015**) expand without bound.
3. **Convergence — No Black Holes, Everything Is a Black Hole:** In Einstein's exact **Kottler / Schwarzschild–de Sitter** metric $f(r; H) = 1 - r_s/r - H^2 r^2/c^2$, gravity and cosmic expansion enter the exact same light-speed lapse function. As cosmic dilation approaches the Nariai threshold $\chi = H/H_{\text{crit}} \to 1$, external dilation matches internal dilation ($f_{\max} = 1 - \chi^{2/3} \to 0$), both horizons merge, the "bag" unfolds completely flat, and for $\chi > 1$ ($f < 0$ everywhere) no separate black hole boundary remains.

---

## Observatory Features

- **Three-Tab Vercel / Geist Mono Workbench (`44px` Header | Full Viewport | `~86px` Console):** Zero overlapping floating panels, zero sci-fi neon/bloom, zero floating arrows or arcade overlays—strictly Geist Mono + Geist Sans + KaTeX typography on an obsidian monochrome stage.
- **Tab `01 · Observatory` — Dual Synchronized Split View (44% Optical | 56% Exact GR Manifold):**
  - **Left Pane — Optical View:** Pure photorealistic WebGL2 (`GLSL3`) exact 3D Schwarzschild–de Sitter RK4 null-geodesic raytracer (clean by default; sky grid and angular scale are strictly opt-in). Monotonically widens into a full $360^\circ$ ($4\pi$) equidistant all-sky projection as $\chi \to 1^-$ with live exact $4\pi$ sky solid-angle balance (`BH %` vs `Cosmo %`) and bolometric `+EV` redshift tracking.
  - **Right Pane — 3 Exact Analytical GR Surfaces (1-Click Switch, High-Contrast Architectural Monochrome):**
    - **Conformal (Default):** Full $360^\circ$ distorted polar conformal funnel $Y(R;\chi) = Y_{\text{scale}}\,\hat{\kappa}(\chi)\,\log_2(2/\Psi(R;\chi))$ with horizon plane $Y = 0$ locked 1:1 to a self-similar inflating polar grid ($R_H/\Delta R = 3\cdot 2^m$), stretched interior rings, dashed core ellipsis descending to singularity `S (→ ∞)`, and center-locked orbit/zoom.
    - **Optical:** Exact singularity-free $(\rho, \phi)$ **Abramowicz $\mathbb{E}^3 / \mathbb{E}^{2,1}$ Optical Embedding** ($d\ell_{\text{opt}}^2 = dr^2/f^2 + r^2/f\,d\phi^2$).
    - **Flamm:** Exact **Flamm–Kottler Proper Spatial Slice** ($d\ell_{\text{prop}}^2 = dr^2/f + r^2\,d\phi^2$, 100% $\mathbb{E}^3$) showing both black hole horizon $r_{\text{BH}}$ and cosmic horizon $r_c$ converging toward $1.50\,r_s$.
    - **Geodesics (Opt-In):** Exact stationary **Fermat–Abramowicz intrinsic null-geodesic curves** solved directly on the active manifold.
- **Tab `02 · Math & Penrose` — Live Relativistic Diagnostics:** Full-bleed 2×2 Swiss grid with the exact **4-Regime Penrose–Carter Conformal Diagram**, $f(u)$ & $\sqrt{f}$ lapse curves, optical radius $\tilde{R}_{\text{opt}}(u)$, Kretschmann **Weyl vs. Ricci curvature** with crossover $u_{\text{WR}}$, live hover coordinate readouts, and KaTeX equations.
- **Tab `03 · Paper` — Academic Monograph:** Full derivation with explicit `[PROVEN GR]`, `[INTERPRETATION]`, and `[CONJECTURE]` demarcation and clickable $\chi$ benchmark rows.

---

## Documentation (`docs/`)

- [Documentation Index](./docs/README.md)
- [01 — Folded Infinity Paper](./docs/theory/01-folded-infinity-paper.md)
- [02 — Mathematical Formulation & Verified Numerical Tables](./docs/theory/02-mathematical-formulation.md)
- [03 — Critical Review: Proven GR vs. Open Conjecture](./docs/theory/03-critical-review.md)
- [Simulation Architecture](./docs/architecture/simulation-architecture.md)

---

## Quick Start

Requires **Node.js 20+**.

```bash
# Install dependencies
npm install

# Launch the interactive observatory in your browser
npm start

# Run dev server without opening browser
npm run dev

# Run exact General Relativity & geometry unit tests
npm test

# Type-check & build production bundle
npm run build
```

---

## Project Structure

```text
black-hole/
├── docs/
│   ├── README.md
│   ├── theory/
│   │   ├── 01-folded-infinity-paper.md
│   │   ├── 02-mathematical-formulation.md
│   │   └── 03-critical-review.md
│   └── architecture/
│       └── simulation-architecture.md
├── src/
│   ├── config/          # Observatory defaults, camera presets, clean 4-layer overlay contract
│   ├── physics/         # Pure verified SdS metric, Kretschmann/Penrose, Abramowicz optical + Fermat ODE, Flamm-Kottler, RK4 geodesics
│   ├── shaders/         # WebGL2 GLSL3 all-sky geodesic raytracer & monochrome ceramic GR manifold shaders
│   ├── scene/           # 44%/56% scissor split engine, raytrace view, Abramowicz & Flamm-Kottler meshes, static Fermat curves
│   ├── ui/              # Vercel/Geist Mono HUD, Tab 02 Math & Penrose, Tab 03 Paper, live status bar & console
│   ├── styles/          # Vercel Geist Mono + Geist Sans Swiss grid dark CSS (zero sci-fi neon)
│   └── main.ts
└── tests/
    └── physics/         # Machine-precision Vitest verification suite
```

---

## License

MIT
