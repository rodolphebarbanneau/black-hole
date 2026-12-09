# Mathematical Formulation & Exact Derivations

Every equation in this document is analytically derived from Einstein's General Relativity and numerically verified to machine precision ($\le 10^{-14}$). These exact formulas directly power `src/physics/` and the WebGL2 geodesic raytracer in `src/shaders/`.

---

## 1. Dimensionless Kottler / Schwarzschild–de Sitter Metric

Start from the exact static spherically symmetric solution of $G_{\mu\nu} + \Lambda g_{\mu\nu} = 0$ with $\Lambda = 3 H^2 / c^2$:

$$ds^2 = -f(r; H)\,c^2 dt^2 + \frac{dr^2}{f(r; H)} + r^2 d\Omega^2, \qquad f(r; H) = 1 - \frac{r_s}{r} - \frac{H^2 r^2}{c^2}$$

where $r_s = 2GM/c^2$. Define dimensionless radius $u \equiv r / r_s$, **critical Nariai Hubble rate** $H_{\text{crit}}$, and **convergence parameter** $\chi$:

$$H_{\text{crit}} = \frac{2c}{3\sqrt{3}\,r_s} = \frac{c^3}{3\sqrt{3}\,GM}, \qquad \chi \equiv \frac{H}{H_{\text{crit}}} = \sqrt{\frac{\Lambda}{\Lambda_{\text{Nariai}}}} \ge 0$$

$$f(u; \chi) = 1 - \frac{1}{u} - \frac{4}{27}\chi^2 u^2, \qquad f'(u; \chi) = \frac{1}{u^2} - \frac{8}{27}\chi^2 u$$

In a phantom Big Rip universe ($w < -1$, $\epsilon \equiv |1+w| > 0$, $H(t) = \frac{2}{3\epsilon(t_{\text{rip}}-t)}$) at fixed black hole mass $M$, $\chi$ reaches $1$ at remaining time:

$$\Delta t_{\text{crit}} = \frac{\sqrt{3}}{|1 + w|}\,\frac{r_s}{c} \quad \Longrightarrow \quad \chi(t) = \frac{\Delta t_{\text{crit}}}{t_{\text{rip}} - t}$$

The dimensionless adiabatic expansion rate at $\chi = 1$ is:

$$\frac{\dot{H}}{H^2} = \frac{3}{2}|1 + w|, \qquad \left.\frac{\dot{H}}{H}\,\frac{r_s}{c}\right|_{\chi = 1} = \frac{|1 + w|}{\sqrt{3}}$$

Hence for $|1 + w| \ll 1$ (e.g., $w = -1.03 \implies \frac{\dot{H}}{H}\frac{r_s}{c} \approx 1.7\%$), $H(t)$ varies slowly over a black-hole light-crossing time $r_s/c$ all the way to $\chi \approx 1$, making quasi-static Kottler/SdS a quantitatively controlled adiabatic approximation until the final $\Delta t \lesssim r_s/c$.

---

## 2. Exact Closed-Form Horizon Roots & Equilibrium Peak

Setting $f(u;\chi) = 0 \iff \frac{4}{27}\chi^2 u^3 - u + 1 = 0$ and substituting $u = \frac{3}{\chi}\sin\psi$ yields $\sin(3\psi) = \chi$, with $\psi(\chi) \equiv \frac{1}{3}\arcsin(\chi) \in (0, \frac{\pi}{6}]$ for $\chi \in (0, 1]$:

$$u_{\text{BH}}(\chi) = \frac{3}{\chi}\sin\psi, \qquad u_{\text{cosmo}}(\chi) = \frac{3}{\chi}\sin\!\left(\frac{\pi}{3} - \psi\right), \qquad u_-(\chi) = -(u_{\text{BH}} + u_{\text{cosmo}})$$

### Numerically Safe Asymptotics ($\chi < 10^{-5}$)
To eliminate $0/0$ floating-point cancellation near $\chi = 0$, use the exact Fuss–Catalan series with $x \equiv \frac{4}{27}\chi^2$:

$$u_{\text{BH}}(\chi) = 1 + x + 3x^2 + 12x^3 + \mathcal{O}(x^4), \qquad u_{\text{cosmo}}(\chi) = \frac{3\sqrt{3}}{2\chi} - \frac{1}{2} - \frac{\sqrt{3}}{12}\chi + \mathcal{O}(\chi^2)$$

### Exact Static Equilibrium Shell & Dilation Contrast
Setting $f'(u_{\text{eq}}; \chi) = 0$ gives the unique turnaround sphere where black hole attraction balances cosmic repulsion:

$$u_{\text{eq}}(\chi) = \frac{3}{2}\,\chi^{-2/3}, \qquad f_{\max}(\chi) = f\big(u_{\text{eq}}(\chi); \chi\big) = 1 - \chi^{2/3}$$

Define the **exterior-to-interior dilation contrast** (maximum local light-clock rate):

$$\beta(\chi) \equiv \sqrt{\max\!\left(0,\; 1 - \chi^{2/3}\right)} = \left.\frac{d\tau}{dt}\right|_{u_{\text{eq}}} = \frac{c_{\text{tan,max}}(\chi)}{c}$$

- At $\chi = 0$: $\beta = 1$ ($f_{\max} = 1$, sharp dilation contrast).
- At $\chi \to 1^-$: $u_{\text{BH}}, u_{\text{cosmo}} = \frac{3}{2} \mp \sqrt{\frac{3}{2}(1-\chi)}$, $f_{\max} \to 0$, $\beta \to 0$.
- For $\chi > 1$: $f(u;\chi) < 0$ for **all** $u > 0$ (no horizons, no static patch).

---

## 3. Exact Optical Metric, Light Speeds & Tortoise Distance

Setting $ds^2 = 0$ isolates light-propagation time as an exact 3D Riemannian **optical metric** (Abramowicz, Carter & Lasota 1988):

$$c^2 dt^2 = d\ell_{\text{opt}}^2 = \frac{dr^2}{f(r)^2} + \frac{r^2}{f(r)}\,d\Omega^2 \quad \Longleftrightarrow \quad dt = \frac{d\ell_{\text{opt}}}{c}$$

- **Local proper light speed** (orthonormal frame): $v_{\text{local}} = d\ell_{\text{prop}}/d\tau \equiv c$ everywhere.
- **Radial coordinate light speed:** $c_{\text{rad}}(u;\chi) = c\,f(u;\chi)$.
- **Tangential coordinate light speed & light-clock tick rate:** $c_{\text{tan}}(u;\chi) = c\sqrt{f(u;\chi)}$, $d\tau/dt = \sqrt{f(u;\chi)}$.
- **Exact optical circumferential radius:**

$$\tilde{R}_{\text{opt}}(u;\chi) \equiv \frac{R_{\text{opt}}(r;\chi)}{r_s} = \frac{u}{\sqrt{f(u;\chi)}}$$

- **Exact tortoise / radial optical distance $r^*(u)/r_s = \int \frac{du}{f(u)}$:**
  For $\chi = 0$: $r^*(u)/r_s = u + \ln|u - 1|$.  
  For $0 < \chi < 1$, partial fractions over the three simple roots $\{u_{\text{BH}}, u_{\text{cosmo}}, u_-\}$ give:

$$\frac{r^*(u)}{r_s} = \frac{\ln(u - u_{\text{BH}})}{f'(u_{\text{BH}})} - \frac{\ln(u_{\text{cosmo}} - u)}{|f'(u_{\text{cosmo}})|} + \frac{\ln(u + |u_-|)}{f'(u_-)} + C$$

Thus $r^* \to -\infty$ as $u \to u_{\text{BH}}^+$ and $r^* \to +\infty$ as $u \to u_{\text{cosmo}}^-$: **both horizons sit at infinite optical distance**.

---

## 4. Photon Sphere, Exact Shadow Angle & Real-Time Geodesic Raytracing ODE

### 4.1 Invariant Photon Sphere & Apparent Shadow Angle
Differentiating $f(u;\chi)/u^2 = u^{-2} - u^{-3} - \frac{4}{27}\chi^2$ annihilates the $\chi^2$ term identically:

$$\frac{d}{du}\!\left(\frac{f}{u^2}\right) = \frac{3 - 2u}{u^4} = 0 \iff u_{\text{ph}} = \frac{3}{2} \quad \forall \chi \in [0, 1)$$

Hence $\tilde{R}_{\text{opt}}$ attains its global minimum waist at $u_{\text{ph}} = 1.5$ for every $\chi \in [0,1)$, giving the exact critical shadow impact parameter:

$$\tilde{b}_{\text{crit}}(\chi) = \tilde{R}_{\text{opt}}\!\left(\frac{3}{2};\chi\right) = \frac{3\sqrt{3}}{2\sqrt{1 - \chi^2}}$$

For a static observer at $u_{\text{obs}} \in (u_{\text{BH}}, u_{\text{cosmo}})$ (Perlick, Tsupko & Bisnovatyi-Kogan 2018):

$$\sin\alpha_{\text{shadow}}(u_{\text{obs}};\chi) = \frac{\tilde{b}_{\text{crit}}(\chi)}{\tilde{R}_{\text{opt}}(u_{\text{obs}};\chi)} = \sqrt{\frac{27}{4}\,\frac{f(u_{\text{obs}};\chi)}{u_{\text{obs}}^2 (1 - \chi^2)}}$$

At the static equilibrium shell $u_{\text{obs}} = u_{\text{eq}}(\chi) = \frac{3}{2}\chi^{-2/3}$, the $(1 - \chi^{2/3})$ factor cancels **algebraically**:

$$\sin\alpha_{\text{eq}}(\chi) = \frac{\sqrt{3}\,\chi^{2/3}}{\sqrt{1 + \chi^{2/3} + \chi^{4/3}}} \;\xrightarrow{\;\chi \to 1^-\;}\; 1 \implies \alpha_{\text{eq}} \longrightarrow 90^\circ$$

### 4.2 Singularity-Free 3D Cartesian Null-Geodesic ODE (GPU Raytracer)
Rescaling the null affine parameter by $\tilde{\lambda} = \lambda / \sqrt{f(u_{\text{obs}};\chi)}$, an observer at $\vec{x}_0 = u_{\text{obs}}\hat{e}_r$ looking along local unit ray $\hat{d}$ (with $\cos\alpha = -\hat{d}\cdot\hat{e}_r$ and $\vec{t} = \hat{d} + (\cos\alpha)\hat{e}_r$) launches a photon with bounded initial velocity ($|\tilde{\vec{v}}_0| \le 1$ everywhere):

$$\tilde{\vec{v}}_0 = \left(-\sqrt{f(u_{\text{obs}};\chi)}\,\cos\alpha\right)\hat{e}_r + \vec{t}, \qquad \tilde{\vec{L}} = \vec{x}_0 \times \tilde{\vec{v}}_0 = \text{const}$$

Because the cosmological $\frac{4}{27}\chi^2$ term is constant in the radial effective potential, differentiating gives the **exact** 3D Schwarzschild–de Sitter null-geodesic ODE:

$$\frac{d^2 \vec{x}}{d\tilde{\lambda}^2} = -\frac{3}{2}\,\frac{|\tilde{\vec{L}}|^2}{|\vec{x}|^5}\,\vec{x}$$

For equatorial circular accretion disk emission at radius $u$ with counterclockwise angular velocity $\vec{\Omega} = +\tilde{\Omega}(u;\chi)\,\hat{e}_y$, $\tilde{\Omega}(u;\chi) = \sqrt{\frac{1}{2u^3} - \frac{4}{27}\chi^2}$ (stable orbits exist for $\chi < \chi_{\text{MSCO}} = \frac{2}{25} = 0.08$, satisfying $u - 3 + \frac{20}{9}\chi^2 u^3 - \frac{32}{27}\chi^2 u^4 \ge 0$), the exact gravitational + Doppler frequency shift for a backward-traced ray with $\tilde{L}_y = (\vec{x}\times\tilde{\vec{v}})_y$ is:

$$g = \frac{\nu_{\text{obs}}}{\nu_{\text{emit}}} = \frac{\sqrt{1 - \frac{3}{2u}}}{\sqrt{f(u_{\text{obs}};\chi)} + \tilde{L}_y\,\tilde{\Omega}(u;\chi)}$$

---

## 5. Nariai Geometry, Interior Volume & Exact Embeddings

### 5.1 Exact Nariai Limit ($\chi \to 1^-$)
- **Proper spatial distance between horizons:**
  $$\lim_{\chi \to 1^-} L_{\text{proper}}(\chi) = r_s \lim_{\chi \to 1^-} \int_{u_{\text{BH}}}^{u_{\text{cosmo}}}\frac{du}{\sqrt{f(u;\chi)}} = \frac{3\pi}{2}\,r_s \approx 4.712389\,r_s$$
- **Bousso–Hawking Horizon Thermal Equilibrium:**
  $$\kappa_i^{\text{BH}} = \frac{c^2 |f'(u_i)|}{2 r_s \sqrt{f_{\max}(\chi)}} \;\xrightarrow{\;\chi \to 1^-\;}\; \frac{2}{3}\frac{c^2}{r_s} \implies T_{\text{BH}}^{\text{BH}} = T_{\text{cosmo}}^{\text{BH}} = \frac{4}{3}\,T_H^{\text{Schw}}$$

### 5.2 Wheeler's Bag of Gold (1964) & Christodoulou–Rovelli Volume (2015)
- **Wheeler $C^1$ Bag of Gold** (Schwarzschild mouth $4\pi r_s^2$ matched to $S^3$ FLRW interior at polar angle $\psi_0 \to 0^+$):
  $$a_B = \frac{r_s}{\sin^3\psi_0}, \qquad r_0 = \frac{r_s}{\sin^2\psi_0}, \qquad V_{\text{bag}}(\psi_0) = \frac{2\pi r_s^3}{\sin^9\psi_0}\left(\pi - \psi_0 + \frac{1}{2}\sin 2\psi_0\right) \xrightarrow{\psi_0 \to 0^+} \infty$$
- **Christodoulou–Rovelli Interior Volume** (real collapse black hole at Eddington–Finkelstein age $v$):
  $$V_{\max}(v) \simeq \frac{3\sqrt{3}\pi}{4}\,r_s^2\,c v \longrightarrow \infty$$

### 5.3 Exact Singularity-Free Abramowicz Optical Isometric Embedding ($\mathbb{E}^3 / \mathbb{E}^{2,1}$)
Embedding $d\tilde{\ell}_{\text{opt}}^2 = f^{-2}du^2 + \tilde{R}_{\text{opt}}^2 d\phi^2$ in $\mathbb{E}^3$ ($N \ge 0$) and Lorentzian $\mathbb{E}^{2,1}$ ($N < 0$) (Kristiansson, Sonego & Abramowicz 1998) gives:

$$\left(\frac{d\tilde{Z}}{du}\right)^2 = \frac{|N(u;\chi)|}{4u^2 f(u;\chi)^3}, \qquad N(u;\chi) \equiv 8u - 9 - \frac{16}{27}\chi^2 u^4$$

To eliminate every $0/0$ throat cancellation and $f^{-3/2}$ horizon blowup across $\chi \in [0, 1]$ (including exact $\chi = 1$), `src/physics/optical-embedding.ts` introduces the exact hyperbolic radius coordinate $\rho \in (-\infty, +\infty)$ defined by $\tilde{R}_{\text{opt}}(\rho;\chi) = \tilde{b}_{\text{crit}}(\chi)\cosh\rho$:

$$\alpha(\rho;\chi) = \operatorname{atan2}\!\left(\sqrt{\chi^2 + (1-\chi^2)\operatorname{sech}^2\rho},\;\sqrt{1-\chi^2}\tanh\rho\right) \in (0, \pi)$$

$$u(\rho;\chi) = \frac{3}{4\sin\!\left(\frac{2\pi}{3}-\frac{\alpha}{3}\right)\sin\!\left(\frac{\alpha}{3}\right)}, \qquad h(\rho;\chi) \equiv \frac{d\hat{r}^*}{d\rho} = \frac{\sin\!\left(\frac{\pi}{6}+\frac{\alpha}{3}\right)}{\sqrt{3}\sin\!\left(\frac{2\pi}{3}-\frac{\alpha}{3}\right)\sin\!\left(\frac{\alpha}{3}\right)}$$

$$\frac{d\hat{Z}}{d\rho} = \sqrt{\left|h(\rho;\chi)^2 - \sinh^2\rho\right|} \ge 0$$

- At $\chi = 0$, the upper exterior ($\rho > 0$) is asymptotically flat while the lower horizon sheet ($\rho < 0$) flares outward to $\tilde{R}_{\text{opt}} \to \infty$ behind the narrow photon-sphere throat ($\tilde{b}_{\text{crit}} = 2.598$).
- At exact Nariai ($\chi = 1$), $\alpha \equiv \pi/2$ and $h \equiv 1$, yielding the exact symmetric $\mathbb{H}^2$ hyperbolic catenoid $d\hat{\ell}_{\text{opt}}^2 = d\rho^2 + \cosh^2\rho\,d\phi^2$ with vanishing physical curvature $\tilde{K}_{\text{opt}} = -\frac{4}{27}(1-\chi^2) \to 0$.
- By Fermat's Principle in static spacetimes, spatial paths of null geodesics are exact unit-speed geodesics of this surface satisfying the singularity-free ODE system $\dot{\rho} = v_r/h$, $\dot{v}_r = \hat{b}^2\sinh\rho/(h\cosh^3\rho)$, $\dot{\phi} = \hat{b}/\cosh^2\rho$ with Clairaut invariant $v_r^2 + \hat{b}^2/\cosh^2\rho \equiv 1$.

### 5.4 Exact Flamm–Kottler Proper Spatial Embedding & Kantowski–Sachs Cylinder ($\chi > 1$)
On a $t = \text{const}$ slice of the static patch ($0 \le \chi < 1$), ruler geometry $d\tilde{\ell}_{\text{prop}}^2 = f(u;\chi)^{-1}du^2 + u^2 d\phi^2$ satisfies $1 - f(u;\chi) = u^{-1} + \frac{4}{27}\chi^2 u^2 > 0$ **everywhere**, embedding 100% isometrically in pure Euclidean $\mathbb{E}^3$ (`src/physics/flamm-embedding.ts`):

- At $\chi = 0$: exact Einstein–Rosen / Flamm paraboloid $Z(u) = \pm 2\sqrt{u - 1}$.
- For $0 < \chi < 1$: cosine-horizon parametrization $u(\theta) = \frac{u_{\text{BH}} + u_{\text{cosmo}}}{2} - \frac{u_{\text{cosmo}} - u_{\text{BH}}}{2}\cos\theta$ cancels both horizon singularities identically via Vieta's identity $\frac{4\chi^2}{27}(-u_-) = (u_{\text{BH}} u_{\text{cosmo}})^{-1}$.
- At $\chi = 1$: smoothly straightens into the exact right circular Nariai cylinder ($R = 1.5\,r_s$, static-patch height $H_{\text{patch}} = \frac{3\pi}{2}\,r_s$).
- For $\chi > 1$: $f(u;\chi) < 0$ everywhere; no static observer or optical metric exists. The metric becomes homogeneous **Kantowski–Sachs** cosmology whose constant-time 3D spatial slice is $\Sigma = \mathbb{R} \times S^2$ (with 3D Ricci scalar ${}^{(3)}R = 2/r^2$ and an exact **2D equatorial cylinder** $\mathbb{R} \times S^1$ of vanishing Gaussian curvature $K_{\text{2D}} \equiv 0$, displayed at reference slice $R = u_{\text{eq}}(\chi) = \frac{3}{2}\chi^{-2/3}$).

### 5.5 Phenomenological 360° Conformal-Potential Funnel (`src/physics/conformal-funnel.ts`)
Unlike the two exact GR isometric embeddings above (Sections 5.3 and 5.4), the default interactive **Funnel** (Conformal) view is an **illustrative 360° potential-well visualization** parameterized by two exact SdS quantities—the critical shadow radius $b_{\text{crit}}(\chi) = \frac{3\sqrt{3}}{2\sqrt{1-\chi^2}} r_s$ and the normalized coordinate surface gravity $\hat{\kappa}_{\text{BH}}(\chi) = f'(u_{\text{BH}};\chi)$:

$$\Psi(R;\chi) = 1 + \frac{b_{\text{crit}}(\chi)}{\sqrt{R^2 + (a_0\,b_{\text{crit}}(\chi))^2}}, \qquad Y(R;\chi) = Y_{\text{scale}}\,\hat{\kappa}_{\text{BH}}(\chi)\,\log_2\!\left(\frac{\Psi(b_{\text{crit}};\chi)}{\Psi(R;\chi)}\right)$$

It is normalized so $Y(b_{\text{crit}};\chi) \equiv 0$ identically, flattens smoothly to $Y \equiv 0$ as $\chi \to 1^-$ ($\hat{\kappa}_{\text{BH}} \to 0$), and locks a self-similar dyadic polar ring grid ($b_{\text{crit}}/\Delta R = 3\cdot 2^m$) directly to the optical dilatation rate $\lambda(\chi) = (1-\chi^2)^{-1/2}$. Switch to **Abramowicz** or **Flamm** for strict isometric GR embeddings.

### 5.6 Exact Optical-Lapse Manifold $\mathcal{M}(\chi)$ (Analytical Reference Module)
Implemented as a verified analytical reference module in `src/physics/optical-lapse-manifold.ts`, plotting exact Abramowicz optical radius horizontally against exact local light-clock rate vertically defines the surface (with dimensionless height $Y/H_0 = \sqrt{f}$ completely free of tunable parameters):

$$R(u;\chi) = \tilde{R}_{\text{opt}}(u;\chi) = \frac{u}{\sqrt{f(u;\chi)}} = \tilde{b}_{\text{crit}}(\chi)\cosh\rho, \qquad \frac{Y(u;\chi)}{H_0} = \sqrt{f(u;\chi)} = \frac{u}{\tilde{R}_{\text{opt}}(u;\chi)}$$

- **Exact Non-Self-Intersection Proof:** At every $R > \tilde{b}_{\text{crit}}(\chi)$, the upper exterior branch ($u_2 > 1.5$) and lower horizon branch ($u_1 < 1.5$) satisfy $Y_{\text{upper}}(R) - Y_{\text{lower}}(R) = \frac{H_0}{R}(u_2 - u_1) > 0$ identically for all $\chi \in [0, 1)$.
- **Exact Infinite Pocket at $\chi = 0$:** Upper sheet approaches the flat horizontal exterior plane $Y = H_0$ as $R \to \infty$, curves vertically through the narrow circular photon-sphere mouth ($R = \tilde{b}_{\text{crit}} = 2.598$ at $u = 1.5$), and flares horizontally outward to $R \to \infty$ as $Y \to 0^+$ above the $Y = 0$ horizon base plane.
- **Exact Unfolding to Flatness as $\chi \to 1^-$:** Both $\tilde{b}_{\text{crit}}(\chi) \to \infty$ and $Y_{\max}(\chi) = H_0\sqrt{1 - \chi^{2/3}} \to 0$, smoothly collapsing the entire curved manifold onto the single uniform flat horizon plane $Y \equiv 0$ ($\sqrt{\max(0, f)} \equiv 0$ everywhere for $\chi \ge 1$).

---

## 6. Exact Curvature Invariants & 4-Regime Penrose–Carter Conformal Maps

Implemented in `src/physics/curvature-and-penrose.ts` and plotted live in Tab **02 · Math & Penrose**:

### 6.1 Exact Kretschmann Scalar & Orthogonal Weyl–Ricci Decomposition
In any 4D Einstein spacetime ($R_{\mu\nu} = \Lambda g_{\mu\nu}$), the Kretschmann invariant decomposes orthogonally into pure black-hole tidal (Weyl) curvature plus pure cosmological (Ricci) curvature:

$$r_s^4 K(u;\chi) = r_s^4 C_{\mu\nu\rho\sigma}C^{\mu\nu\rho\sigma} + r_s^4\!\left(2 R_{\mu\nu}R^{\mu\nu} - \frac{1}{3}R^2\right) = \frac{12}{u^6} + \frac{128}{243}\,\chi^4$$

- **Exact Weyl–Ricci crossover radius** ($K_{\text{Weyl}} = K_{\text{Ricci}}$):
  $$u_{\text{WR}}(\chi) = \frac{3}{2^{5/6}}\,\chi^{-2/3} \approx 1.68369\,\chi^{-2/3}$$
- **Exact Nariai limit** ($\chi = 1$, $u = 1.5$): $K_{\text{Weyl}} = \frac{256}{243}$, $K_{\text{Ricci}} = \frac{128}{243}$ (exact $2:1$ tidal-to-cosmological ratio at every equilibrium radius $u_{\text{eq}}(\chi)$!), giving total $r_s^4 K_{\text{Nariai}} = \frac{128}{81} \approx 1.580247$ — everywhere finite and singularity-free.

### 6.2 Exact 2D Abramowicz Optical Gaussian Curvature
The equatorial optical metric $d\tilde{\ell}_{\text{opt}}^2 = f^{-2}du^2 + \tilde{R}_{\text{opt}}^2 d\phi^2$ has exact dimensionless Gaussian curvature:

$$\tilde{K}_{\text{opt}}(u;\chi) \equiv r_s^2 K_{\text{opt}}(u;\chi) = -\frac{4u - 3}{4u^4} - \frac{4}{27}\chi^2\!\left(1 - \frac{3}{u}\right)$$

Across the entire static patch $u \in (u_{\text{BH}}, u_{\text{cosmo}})$, $\tilde{K}_{\text{opt}}(u;\chi) < 0$ (strictly hyperbolic / saddle-like negative curvature), evaluating at the invariant photon sphere $u = 1.5$ to the exact identity:

$$\tilde{K}_{\text{opt}}\!\left(\frac{3}{2};\chi\right) = -\frac{4}{27}(1 - \chi^2) = -\frac{1}{\tilde{b}_{\text{crit}}(\chi)^2}$$

### 6.3 Exact Penrose–Carter Conformal Diagrams Across All Four Regimes
Using the canonical tortoise coordinate $r^*(u;\chi)$ normalized so $r^*(\infty) = 0$ for $0 < \chi < 1$ and surface gravities $\kappa_{\text{BH}} = \frac{1}{2}f'(u_{\text{BH}})$, $\kappa_{\text{cosmo}} = -\frac{1}{2}f'(u_{\text{cosmo}})$:

- **Region I (Static Patch Diamond, $u_{\text{BH}} < u < u_{\text{cosmo}}$):** Centered at $r^*_{\text{ph}} = r^*(1.5;\chi)$ via $v = e^{\kappa_{\text{BH}}(t + r^* - r^*_{\text{ph}})}$, $u_{\text{null}} = -e^{-\kappa_{\text{BH}}(t - r^* + r^*_{\text{ph}})}$, $X = \frac{1}{2}(\arctan v - \arctan u_{\text{null}})$, $T = \frac{1}{2}(\arctan v + \arctan u_{\text{null}})$. Every null ray runs at exact $\pm 45^\circ$ and the photon sphere $u = 1.5$ lies strictly on the vertical centerline $X = \pi/4$.
- **Region II (Black Hole Interior Triangle, $0 < u < u_{\text{BH}}$):** Shifted by $\Delta r^* = r^*(u;\chi) - r^*(0;\chi)$ so the spacelike singularity $r = 0$ maps strictly to the horizontal line $T = +\pi/4$ across $X \in [-\pi/4, +\pi/4]$.
- **Region III (Cosmological de Sitter Exterior Triangle, $u > u_{\text{cosmo}}$):** Maps future spacelike infinity $\mathcal{I}^+$ strictly to the horizontal line $T = +\pi/4$ across $X \in [\pi/4, 3\pi/4]$.
- **Nariai Limit ($\chi = 1$):** $dS_2 \times S^2$ conformal strip with horizons at $45^\circ$ and uniform $S^2$ radius $r = 1.5\,r_s$.
- **Super-Critical Regime ($\chi > 1$, $f < 0$ everywhere):** Global Kantowski–Sachs cosmology from Big Bang ($r = 0$, $T = -\pi/4$) to future infinity $\mathcal{I}^+$ ($r = \infty$, $T = +\pi/4$) with exact closed-form conformal time $\eta(u;\chi) = \int_0^u \frac{du'}{|f(u';\chi)|}$ solved algebraically from the single real root $u_0 = -(3/\chi)\cosh(\frac{1}{3}\operatorname{arccosh}\chi)$ and complex conjugate pair $a \pm ib$.

---

## 7. Machine-Precision Verified Numerical Table

| $\chi$ | $u_{\text{BH}}$ | $u_{\text{eq}}$ | $u_{\text{cosmo}}$ | $f_{\max}$ | $\sqrt{f_{\max}}$ | $\tilde{b}_{\text{crit}}$ | $\alpha_{\text{eq}}$ | Abramowicz $[u_{\text{in}}, u_{\text{out}}]$ | $L_{\text{proper}}/r_s$ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **0.000** | $1.000000$ | $\infty$ | $\infty$ | $1.000000$ | $1.000000$ | $2.598076$ | $0.00^\circ$ | $[1.12500, \infty)$ | $\infty$ |
| **0.300** | $1.013897$ | $3.347165$ | $8.108677$ | $0.551860$ | $0.742872$ | $2.723524$ | $37.19^\circ$ | $[1.13611, 4.86762]$ | $14.746262$ |
| **0.700** | $1.095418$ | $1.902651$ | $3.040543$ | $0.211626$ | $0.460029$ | $3.638034$ | $61.60^\circ$ | $[1.20035, 2.46493]$ | $6.600126$ |
| **0.950** | $1.281160$ | $1.552180$ | $1.859059$ | $0.033617$ | $0.183351$ | $8.320503$ | $79.38^\circ$ | $[1.34153, 1.74533]$ | $4.946286$ |
| **0.999** | $1.462564$ | $1.501001$ | $1.540105$ | $0.000667$ | $0.025822$ | $58.109279$ | $88.52^\circ$ | $[1.47343, 1.52824]$ | $4.716844$ |
| **0.9999** | $1.487885$ | $1.500100$ | $1.512382$ | $0.000067$ | $0.008165$ | $183.716324$ | $89.53^\circ$ | $[1.49142, 1.50874]$ | $4.712834$ |
| **1.000** | $1.500000$ | $1.500000$ | $1.500000$ | $0.000000$ | $0.000000$ | $\infty$ | $90.00^\circ$ | $[1.50000, 1.50000]$ | $4.712389$ ($3\pi/2$) |
| **1.200** | None | $1.328323^\dagger$ | None | $-0.129243$ | N/A ($f<0$) | None | None | None | None |

*($^\dagger$Local maximum of $f(u) < 0$; no horizons exist anywhere for $\chi > 1$.)*
