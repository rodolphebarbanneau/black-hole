# Folded Infinity: Light-Propagation Geometry, Wheeler's "Bag of Gold" Interior, and Horizon Convergence

> **Epistemic Standard:** Every claim below is tagged as `[PROVEN GR]` Proven General Relativity, `[INTERPRETATION]` Relational Interpretation, or `[CONJECTURE]` Conjectural Cosmological Extension.  
> **Companion Documents:** [02 — Mathematical Formulation](./02-mathematical-formulation.md) · [03 — Critical Review & Open Problems](./03-critical-review.md)

---

## Abstract

We formulate a rigorous General-Relativistic synthesis—**Folded Infinity**—re-examining black holes through three unified lenses:

1. **Time as Emergent Light Propagation:** Rather than treating coordinate time $t$ as a fundamental dimension, we ground spacetime geometry in its invariant null light-cone structure ($ds^2 = 0$) and exact **optical reference geometry** ($c\,dt = d\ell_{\text{opt}}$). What observers interpret as "time dilation" is directly measurable as the spatial dilation of light-propagation paths and the slowing of local light-clocks ($d\tau/dt = \sqrt{f(r)}$).
2. **Finite Apparent Mouth, Infinite True Room:** Although a black hole appears from outside to have a fixed finite diameter ($2 b_{\text{crit}} = 3\sqrt{3}\,r_s$ in vacuum Schwarzschild), this radius is strictly an optical bottleneck at the **photon sphere** ($r_{\text{ph}} = 1.5\,r_s$). Behind that narrow circular mouth, exact optical circumference ($R_{\text{opt}} \to \infty$), optical light-travel depth ($r^* \to -\infty$), and maximal proper interior 3-volume (**Wheeler 1964** "Bag of Gold"; **Christodoulou & Rovelli 2015**) expand without bound.
3. **Convergence — When Outside Dilation Equals Inside Dilation:** Embedding the black hole in an accelerating universe via Einstein's exact **Kottler / Schwarzschild–de Sitter** metric $f(r; H) = 1 - r_s/r - H^2 r^2/c^2$ reveals that local gravity and cosmic expansion suppress coordinate light propagation through the *same* metric lapse. As the dimensionless convergence ratio $\chi = H / H_{\text{crit}} \to 1^-$ (the exact **Nariai limit**), the external-to-internal contrast vanishes ($f_{\max} = 1 - \chi^{2/3} \to 0$), the black hole and cosmological horizons merge at $r = 1.5\,r_s$, the optical mouth $b_{\text{crit}}(\chi) \to \infty$ unfolds the pocket, and for $\chi > 1$ ($f < 0$ everywhere) no separate black hole horizon remains—all of spacetime enters the globally horizonless, interior-like Kantowski–Sachs causal regime.

---

## 1. The 10-Second Geometric Picture: Wheeler's "Bag of Gold"

Imagine a cloth pouch whose drawstring opening is only a few centimeters wide, yet reaching inside reveals an entire unbounded room. Far from being fantasy, **John Archibald Wheeler (1964)** [4] proved that Einstein's field equations admit exact spacetimes with precisely this geometry—which he named **"Bags of Gold"**—where a small, fixed horizon area $A = 4\pi r_s^2$ opens into an arbitrarily vast or infinite interior cosmological space.

Half a century later, **Christodoulou & Rovelli (2015)** [12] proved that even an ordinary black hole formed from collapsing starlight and matter naturally develops an ever-growing Bag-of-Gold interior volume ($V \propto M^2 v \to \infty$), while **Abramowicz, Carter & Lasota (1988)** [7] showed that in light's own **optical geometry**, the space around a black hole pinches to its narrowest waist at $r_{\text{ph}} = 1.5\,r_s$ and then **flares outward to infinity** toward the event horizon.

What keeps a black hole pinched off as a separate "bag" inside our universe? **Dilation contrast**—the gap between nearly unobstructed light propagation outside ($f \approx 1$) and stalled coordinate light propagation at the horizon ($f = 0$). Once cosmic expansion slows the exterior universe until its dilation matches the horizon ($f_{\max} \to 0$), that contrast disappears: the mouth widens, the pocket unfolds completely flat, and there is no longer an "outside" versus an "inside."

---

## 2. Pillar I — Light Propagation as the True Physical Dimension

### 2.1 Malament's Causal Theorem `[PROVEN GR]`
In General Relativity, arbitrary relabelings of coordinate time $t \mapsto t'(t, \mathbf{x})$ leave all physical predictions unchanged; in canonical quantum gravity (Wheeler–DeWitt equation $\hat{\mathcal{H}}\Psi = 0$), external coordinate time vanishes altogether. What *is* invariant is the **causal light-cone field** ($ds^2 = 0$).

**Hawking, King & McCarthy (1976)** [5] and **Malament (1977)** [6] proved that knowing only which spacetime events can be linked by light/causal paths fixes the full spacetime metric $g_{\mu\nu}$ up to a single local conformal scale factor $\Omega^2(x)$—that is, **9 of the 10** independent components of Einstein's metric are determined purely by light propagation.

### 2.2 Optical Metric & Light-Clocks `[PROVEN GR / INTERPRETATION]`
For any static spherically symmetric spacetime $ds^2 = -f(r)c^2 dt^2 + f(r)^{-1}dr^2 + r^2 d\Omega^2$, setting $ds^2 = 0$ for light rays yields Gordon's optical medium equivalence and the **exact 3D optical reference geometry** [3, 7]:

$$c^2 dt^2 = d\ell_{\text{opt}}^2 = \frac{dr^2}{f(r)^2} + \frac{r^2}{f(r)}\,d\Omega^2 \quad \Longrightarrow \quad dt = \frac{d\ell_{\text{opt}}}{c}$$

- **Coordinate time literally equals optical light-travel distance divided by $c$.**
- Locally, every inertial observer still measures light speed equal to $c$. Yet relative to an exterior coordinate grid, radial light speed slows strictly as $c_{\text{rad}}(r) = c\,f(r)$, tangential light speed slows as $c_{\text{tan}}(r) = c\sqrt{f(r)}$, and any physical clock built from bouncing light (an Einstein light-clock—and by equivalence, every electromagnetic/atomic process) ticks at rate:

$$\frac{d\tau}{dt} = \sqrt{f(r)}$$

At any horizon where $f(r) \to 0$, light takes an infinite exterior optical path ($\Delta r^* = \int dr/f \to \infty$) to cross—so exterior observers perceive clocks freezing.

---

## 3. Pillar II — Finite Apparent Mouth vs. Infinite Interior Geometry

### 3.1 The Apparent Diameter Is an Optical Bottleneck `[PROVEN GR]`
In the optical metric $d\ell_{\text{opt}}^2$, a circle of Schwarzschild coordinate radius $r$ has true optical circumference $2\pi R_{\text{opt}}(r)$, where:

$$R_{\text{opt}}(r) = \frac{r}{\sqrt{f(r)}}$$

Differentiating $R_{\text{opt}}(r)$ yields a unique strict minimum at the **photon sphere** $r_{\text{ph}} = \frac{3}{2}r_s$—independent of cosmic expansion!

$$b_{\text{crit}} \equiv R_{\text{opt}}\!\left(\frac{3}{2}r_s\right) = \frac{3\sqrt{3}}{2\sqrt{1 - \chi^2}}\,r_s$$

This exact minimum waist $b_{\text{crit}}$ sets the apparent black hole shadow silhouette observed by telescopes like the Event Horizon Telescope. Photons approaching closer than $b_{\text{crit}}$ are captured; photons skimming $r_{\text{ph}}$ orbit multiple times and trace the luminous photon ring.

### 3.2 Beyond the Mouth: Unbounded Extent `[PROVEN GR]`
Three distinct, exact results of General Relativity establish that the finite apparent silhouette conceals an unbounded geometry:

1. **Optical Flaring (Abramowicz 1988):** For $r_{\text{BH}} < r < 1.5\,r_s$ (just inside the photon sphere), $R_{\text{opt}}(r) = r/\sqrt{f(r)}$ does *not* shrink to zero—it **flares outward to $+\infty$** as $r \to r_{\text{BH}}^+$, and optical distance $r^* \to -\infty$.
2. **Wheeler's Bag of Gold (1964):** Matching an exterior Schwarzschild throat ($A = 4\pi r_s^2$) smoothly ($C^1$) onto an FLRW interior sphere produces an arbitrarily large—and in the open/flat limit, infinite—interior spatial room behind a fixed small mouth.
3. **Growing Interior Volume of Real Collapse Black Holes (Christodoulou & Rovelli 2015):** Even a real astrophysical black hole formed by gravitational collapse contains a maximal spacelike interior 3-volume growing linearly forever:

$$V_{\max}(v) \simeq \frac{3\sqrt{3}\pi}{4}\,r_s^2\,c v \longrightarrow \infty$$

For Sagittarius A* ($M \approx 4\times 10^6\,M_\odot$, age $\sim 10\text{ Gyr}$), its event horizon spans $2 r_s \approx 2.4\times 10^7\text{ km}$ (apparent shadow diameter $2 b_{\text{crit}} = 3\sqrt{3}\,r_s \approx 6.1\times 10^7\text{ km}$), yet its Christodoulou–Rovelli internal 3-volume already exceeds a Euclidean sphere of radius $r_s$ ($\frac{4}{3}\pi r_s^3$) by a factor of **$\sim 7.8 \times 10^{15}$**.

---

## 4. Pillar III — Convergence: "No Black Holes, Everything Is a Black Hole"

### 4.1 One Metric Governs Both Gravity and Cosmic Expansion `[PROVEN GR]`
In Einstein's exact **Kottler / Schwarzschild–de Sitter (SdS)** spacetime [1], local black hole mass $M$ and cosmic dark-energy expansion rate $H$ enter the **exact same lapse function**:

$$f(u; \chi) = 1 - \frac{1}{u} - \frac{4}{27}\chi^2 u^2, \qquad u \equiv \frac{r}{r_s}, \qquad \chi \equiv \frac{H}{H_{\text{crit}}}, \qquad H_{\text{crit}} = \frac{2c}{3\sqrt{3}\,r_s}$$

For $0 < \chi < 1$, $f(u; \chi) = 0$ has two positive horizon roots:
- **Inner Black Hole Horizon $u_{\text{BH}}(\chi) \in [1, 1.5)$** — where gravitational curvature stalls coordinate light speed ($f \to 0$).
- **Outer Cosmological Horizon $u_{\text{cosmo}}(\chi) \in (1.5, \infty)$** — where cosmic expansion stalls coordinate light speed ($f \to 0$).

Between them lies a unique zero-acceleration equilibrium shell $u_{\text{eq}}(\chi) = \frac{3}{2}\chi^{-2/3}$ where external light propagation reaches its peak value:

$$f_{\max}(\chi) = 1 - \chi^{2/3}$$

### 4.2 Exact Nariai Convergence ($\chi \to 1^-$) `[PROVEN GR]`
As cosmic expansion intensifies ($\chi \to 1^-$):
1. **Dilation Contrast Collapses to Zero:** $f_{\max}(\chi) = 1 - \chi^{2/3} \to 0$. The exterior light-clock rate $\sqrt{f_{\max}}$ drops until outside dilation matches inside horizon dilation identically.
2. **Horizons Merge at the Photon Sphere:** $u_{\text{BH}}(\chi) \to \frac{3}{2}^-$ and $u_{\text{cosmo}}(\chi) \to \frac{3}{2}^+$, forming the exact **Nariai spacetime** ($dS_2 \times S^2$) [2].
3. **Thermal Equilibrium:** The Bousso–Hawking physical temperatures of the black hole and cosmological horizon converge to the exact same value $T_N = \frac{4}{3}T_H^{\text{Schw}}$ [8].
4. **Full-Hemisphere Shadow:** An equilibrium observer sees the black hole shadow expand monotonically until $\alpha_{\text{shadow}} \to 90^\circ$ (filling half the sky) while the redshifting cosmological horizon closes symmetrically across the other $90^\circ$ [13].
5. **Optical Flattening & Unfolding Picture** `[INTERPRETATION]`: As $\chi \to 1^-$, the exterior-to-interior lapse contrast $\beta(\chi) = \sqrt{1 - \chi^{2/3}} \to 0$ and the 2D *optical* Gaussian curvature at the photon sphere $\tilde{K}_{\text{opt}}(1.5;\chi) = -\frac{4}{27}(1 - \chi^2) \to 0$ both vanish, so in optical-lapse geometry the folded pocket smoothly unfolds flat with no separating mouth—while the 4D spacetime Nariai Kretschmann curvature remains strictly finite and nonzero ($r_s^4 K = 128/81$).

### 4.3 Super-Critical Regime ($\chi > 1$) & the Folded Infinity Conjecture `[PROVEN GR + CONJECTURE]`
When $\chi > 1$, $f(u; \chi) < 0$ for **all $u > 0$**:
- `[PROVEN GR]` Both horizons vanish completely. No static observers exist anywhere. The radial coordinate $r$ turns timelike across the entire manifold, placing **all of spacetime** into a single dynamical Kantowski–Sachs causal state identical in signature to a black hole interior.
- `[CONJECTURE]` Reaching $\chi \ge 1$ dynamically in our universe cannot happen under a constant cosmological constant $\Lambda$ (where $\chi_0 \sim 10^{-16}$ for Sgr A* today). Folded Infinity's cosmological thesis is that our universe ends in a **Big Rip** driven by persistent phantom dark energy ($w < -1$, $H(t) \to \infty$) [9]—or a combined phantom / cosmological mass-coupling mechanism ($M \propto a^k$) [14]—driving cosmic dilation into this unified $\chi \ge 1$ regime so individual black holes dissolve back into one globally horizon-dominated universe. See [03 — Critical Review](./03-critical-review.md) for the exact theoretical and observational constraints (including the Babichev et al. 2004 [10] vs. Gao–Faraoni et al. 2008 [11] backreaction debate and DESI DR2 dark-energy bounds).

---

## 5. References

1. Kottler, F. (1918). Über die physikalischen Grundlagen der Einsteinschen Gravitationstheorie. *Annalen der Physik*, 361(14), 401–462.
2. Nariai, H. (1950 / 1951). On some static solutions of Einstein's gravitational field equations in a spherically symmetric case / On a new cosmological solution. *Sci. Rep. Tohoku Univ.*, 34(3), 160 & 35(1), 62.
3. Gordon, W. (1923). Zur Lichtfortpflanzung nach der Relativitätstheorie. *Annalen der Physik*, 377(22), 421–456.
4. Wheeler, J. A. (1964). Geometrodynamics and the Issue of the Final State. In *Relativity, Groups and Topology* (Les Houches 1963), Gordon & Breach, pp. 317–520.
5. Hawking, S. W., King, A. R., & McCarthy, P. J. (1976). A new topology for curved space-time which incorporates the causal, differential, and conformal structures. *J. Math. Phys.*, 17(2), 174–181.
6. Malament, D. B. (1977). The class of continuous timelike curves determines the topology of spacetime. *J. Math. Phys.*, 18(7), 1399–1404.
7. Abramowicz, M. A., Carter, B., & Lasota, J.-P. (1988). Optical reference geometry for stationary and static dynamics. *Gen. Rel. Grav.*, 20(11), 1173–1183.
8. Bousso, R., & Hawking, S. W. (1997). Trace anomaly of dilaton coupled scalars in two dimensions / (Anti-)evaporation of Schwarzschild–de Sitter black holes. *Phys. Rev. D*, 57, 2436 (`hep-th/9709224`).
9. Caldwell, R. R., Kamionkowski, M., & Weinberg, N. N. (2003). Phantom energy and cosmic doomsday. *Phys. Rev. Lett.*, 91(7), 071301 (`astro-ph/0302506`).
10. Babichev, E., Dokuchaev, V., & Eroshenko, Yu. (2004). Black hole mass decreasing due to phantom energy accretion. *Phys. Rev. Lett.*, 93(2), 021102 (`gr-qc/0402089`).
11. Gao, C., Chen, X., Faraoni, V., & Shen, Y.-G. (2008). Does the mass of a black hole decrease due to the accretion of phantom energy? *Phys. Rev. D*, 78(2), 024008 (`arXiv:0802.1298`).
12. Christodoulou, M., & Rovelli, C. (2015). How big is a black hole? *Phys. Rev. D*, 91(6), 064046 (`arXiv:1411.2854`).
13. Perlick, V., Tsupko, O. Yu., & Bisnovatyi-Kogan, G. S. (2018). Black hole shadow in an expanding universe with a cosmological constant. *Phys. Rev. D*, 97(10), 104062 (`arXiv:1804.04898`).
14. Farrah, D., et al. (2023). Observational evidence for cosmological coupling of black holes and its implications for an astrophysical source of dark energy. *ApJ Letters*, 944(2), L31.
