---
title: "Differential Privacy for Spatial Aggregates"
description: "Apply formal (epsilon, delta)-differential privacy to released small-area disease counts and rates — Laplace and Gaussian mechanisms, query sensitivity, budget composition, post-processing, and audit-ready provenance in Python."
slug: "differential-privacy-for-spatial-aggregates"
type: "guide"
breadcrumb: "Differential Privacy for Spatial Aggregates"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Differential Privacy for Spatial Aggregates"
---
# Differential Privacy for Spatial Aggregates

This guide is part of [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) and covers how to release small-area disease counts and rates under a formal, mathematically provable privacy guarantee rather than an ad-hoc suppression rule. Differential privacy replaces the question "does this table look safe?" with a bounded, auditable promise: the presence or absence of any single person changes the probability of any released map by at most a factor you choose in advance and record. For a public health analyst that promise is the difference between a defensible open-data release and one that a reconstruction attack can unwind.

Every stage of a differentially private release follows the same short, deterministic path — define the query, bound its sensitivity, draw calibrated noise, repair the noisy output, and release it while debiting a privacy-loss budget:

<svg viewBox="0 0 860 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Differential privacy release pipeline from query to sensitivity to noise draw to post-processing to release with budget accounting" style="width:100%;max-width:860px;display:block;margin:1.5rem auto">
  <title>Differentially Private Spatial Release Pipeline</title>
  <desc>A left-to-right pipeline with five stages. Stage one defines the aggregate query, a count or rate per tract. Stage two bounds the query's global sensitivity, which equals one for a count. Stage three draws Laplace noise calibrated to sensitivity divided by epsilon. Stage four post-processes the noisy output, clamping negatives, rounding to integers, and enforcing hierarchical consistency. Stage five releases the private map. A privacy-loss budget band runs underneath all stages, debiting epsilon at the noise-draw step and recording the mechanism, sensitivity, epsilon, and seed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="dp-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <text x="430" y="22" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Differentially private release — a query becomes a provable privacy guarantee, one budget debit at a time</text>
  <rect x="14" y="40" width="150" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="89" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1 · Query</text>
  <text x="89" y="82" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">count or rate</text>
  <text x="89" y="95" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">per tract</text>
  <rect x="182" y="40" width="150" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="257" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2 · Sensitivity</text>
  <text x="257" y="82" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">count: &#916;f = 1</text>
  <text x="257" y="95" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">bound the query</text>
  <rect x="350" y="40" width="150" height="66" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="425" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3 · Noise draw</text>
  <text x="425" y="82" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">Lap(0, &#916;f / &#949;)</text>
  <text x="425" y="95" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">seeded &amp; logged</text>
  <rect x="518" y="40" width="150" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="593" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4 · Post-process</text>
  <text x="593" y="82" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">clamp · round</text>
  <text x="593" y="95" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">consistency</text>
  <rect x="686" y="40" width="150" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="761" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5 · Release</text>
  <text x="761" y="82" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">private map</text>
  <text x="761" y="95" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">+ provenance</text>
  <line x1="164" y1="73" x2="182" y2="73" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dp-arr)"/>
  <line x1="332" y1="73" x2="350" y2="73" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dp-arr)"/>
  <line x1="500" y1="73" x2="518" y2="73" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dp-arr)"/>
  <line x1="668" y1="73" x2="686" y2="73" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dp-arr)"/>
  <line x1="425" y1="106" x2="425" y2="150" stroke="currentColor" stroke-width="1.3" opacity="0.4" stroke-dasharray="4 4" marker-end="url(#dp-arr)"/>
  <rect x="14" y="152" width="822" height="46" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="425" y="172" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Privacy-loss budget ledger</text>
  <text x="425" y="187" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">each noise draw debits &#949; · records mechanism, sensitivity, seed — total spend must not exceed the budget</text>
  <text x="430" y="228" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">Sensitivity sets the noise scale; the budget bounds how many questions the same people can answer</text>
</svg>

The five stages share one contract: the noise scale is a deterministic function of the sensitivity and the budget you allocate, and every debit against that budget is written to an immutable ledger. A differentially private release that cannot state its epsilon, its mechanism, its sensitivity assumption, and its random seed is not private in any provable sense — it is merely noisy, and noise without accounting protects no one.

## Concept & Epidemiological Alignment

Differential privacy is a property of the *release mechanism*, not of the released table. Formally, a randomized mechanism $\mathcal{M}$ satisfies $(\varepsilon, \delta)$-differential privacy if, for every pair of neighboring datasets $D$ and $D'$ that differ in the record of a single individual, and for every measurable set of outputs $S$,

$$\Pr[\mathcal{M}(D) \in S] \le e^{\varepsilon}\,\Pr[\mathcal{M}(D') \in S] + \delta.$$

The parameter $\varepsilon$ (the privacy-loss budget) caps how much any one person can shift the distribution of outputs: small $\varepsilon$ means the released map looks nearly identical whether or not you are in the data, which is exactly the guarantee a patient needs. The additive $\delta$ is a small failure probability — set it well below $1/N$ (typically $10^{-6}$ or smaller for population data) so the pure-$\varepsilon$ guarantee holds except on a negligible event. When $\delta = 0$ the mechanism satisfies *pure* $\varepsilon$-differential privacy, which is what the Laplace mechanism delivers.

The mechanism achieves this by adding noise calibrated to the *global sensitivity* of the query — the largest change one person can force in the output. For a small-area case count $f(D) = \#\{\text{cases in tract}\}$, adding or removing one person changes the count by at most one, so $\Delta f = 1$. This single fact is why counts are the friendliest spatial query to privatize. A crude *rate* $f(D) = c / n$ (cases over a fixed, publicly known denominator $n$) has sensitivity $1/n$, but a rate whose denominator is *also* sensitive to the individual is far more delicate: the safe pattern is to privatize the numerator count and divide by a public or independently released denominator, never to add noise directly to a ratio whose bottom moves. Where the older disclosure-control toolkit — suppression and [k-anonymity for spatial microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — protects individuals by *withholding or coarsening* small cells, differential privacy protects them by *perturbing every cell* and publishing a formal bound on the residual risk.

That distinction matters most against a modern threat model. A determined analyst holding several overlapping tabulations of the same population can solve a system of equations to reconstruct individual records — the attack the US Census Bureau demonstrated against its own 2010 tables, and the reason its 2020 Disclosure Avoidance System (the "TopDown" algorithm, or DAS) moved the entire decennial product onto a differentially private footing. That decision is what pushed differential privacy from a research curiosity into a mainstream requirement for anyone releasing small-area demographic or disease data, because it established both a reference implementation and a regulatory expectation. The epidemiological alignment is direct: a surveillance program that publishes tract-level case counts is publishing exactly the kind of correlated small-area table that reconstruction attacks feed on, and the same [geographic masking techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) that protect point locations do nothing for an aggregate count. Noise calibrated to sensitivity does.

## When Differential Privacy Beats Suppression — and When It Doesn't

Differential privacy is not a universal replacement for the disclosure-control methods that preceded it. The choice depends on how the data will be consumed, how many correlated queries the same population must answer, and whether downstream users can tolerate perturbed values.

| Scenario | Preferred method | Why |
|---|---|---|
| One-off release of a single count/rate map, few queries | Small-count [cell suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) or k-anonymity | Simpler, no utility loss on large cells, no budget accounting needed when correlated re-releases are not a threat |
| Open microdata or many overlapping tabulations of the same people | Differential privacy | Only formal defense against reconstruction from correlated releases; suppression leaks through complementary cells |
| Nationally consistent hierarchy (state → county → tract) | Differential privacy with budget split + consistency | Composition and post-processing give a provable, additive guarantee across levels; suppression cannot bound cross-level risk |
| Rare-disease counts where every cell is tiny | Adaptive aggregation, then differential privacy | Noise swamps single-digit counts; coarsen geography first so the signal survives the noise |
| Internal analysis behind strict access controls | Neither may be required | Formal release protection is for *published* aggregates; access control handles the internal case |

The honest failure mode of differential privacy is small counts: when a tract holds three cases, Laplace noise with scale $1/\varepsilon$ routinely flips the value to zero or a negative number before post-processing, destroying the very signal a surveillance analyst needs. In that regime, aggregating to a coarser geography — the subject of [adaptive areal aggregation for rare disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) — before privatizing is not optional; it is what keeps the release both private and useful.

## Spatial Data Prerequisites

A differentially private spatial release is only as trustworthy as the boundary set and the sensitivity assumption it rests on. Before any noise is drawn, three things must be fixed and recorded.

- **A frozen geography.** The tract (or block-group) boundaries, their stable identifiers (GEOIDs), and the CRS must be locked and hashed. If the geography changes between releases, the noise you added last cycle no longer composes cleanly with this cycle's — you are effectively answering new queries about the same people. Reproject and validate exactly as the [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) guide requires, so areal computations and joins are deterministic.
- **A declared neighbor relation.** "Neighboring datasets" must be defined precisely: does adding one person change one cell (bounded, add-one) or move a person between cells (unbounded)? The count sensitivity $\Delta f = 1$ assumes the add/remove-one definition. Write the definition down; it determines the sensitivity constant.
- **A public denominator for rates.** If you will publish rates, the denominator population must come from an independent, non-sensitive source (or its own separate private release with its own budget). Never let a single individual influence both the numerator and the denominator of a released ratio.

```python
# Freeze and attest the tract geography before any noise is drawn.
# Pinned: geopandas==0.14.4, pyproj==3.6.1, shapely==2.0.4
import hashlib
import json
import logging
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dp.prereq")

def freeze_geography(path: str, target_crs: str = "EPSG:5070") -> gpd.GeoDataFrame:
    """Load, validate, and hash the tract layer that the DP release is bound to."""
    gdf = gpd.read_file(path)
    if gdf.crs is None:
        raise ValueError("Input has no CRS; refusing to guess.")
    gdf = gdf.to_crs(target_crs)                      # equal-area for stable areas
    if (~gdf.is_valid).any():
        raise ValueError("Invalid geometry; heal before releasing.")
    gdf = gdf.sort_values("geoid").reset_index(drop=True)  # deterministic order
    geo_hash = hashlib.sha256(
        json.dumps(gdf["geoid"].tolist(), sort_keys=True).encode()
    ).hexdigest()
    log.info("geography frozen: n_tracts=%d geoid_sha256=%s", len(gdf), geo_hash[:12])
    return gdf
```

## Production Implementation: Calibrated Laplace Noise on a Tract Layer

The Laplace mechanism adds noise drawn from a zero-mean Laplace distribution whose scale is the sensitivity divided by the budget. The Laplace density with scale $b$ is

$$\text{Lap}(x \mid b) = \frac{1}{2b}\exp\!\left(-\frac{|x|}{b}\right),$$

and to achieve $\varepsilon$-differential privacy for a query with global sensitivity $\Delta f$ you set the scale to

$$b = \frac{\Delta f}{\varepsilon}.$$

For a tract count, $\Delta f = 1$, so the scale is simply $1/\varepsilon$: smaller $\varepsilon$ means a wider Laplace and more protection. The implementation below adds calibrated noise to a count column, logs the epsilon, mechanism, sensitivity, and seed into a provenance block, and then applies non-negativity post-processing. The single most important discipline here is the seed: a differentially private release must be reproducible for audit, so the random draw is seeded and the seed is recorded — the noise is secret to an attacker but reconstructable by a regulator holding the provenance record. For the focused, single-tract version of this routine with utility diagnostics, see [adding Laplace noise to census-tract case counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/adding-laplace-noise-to-census-tract-case-counts/).

```python
# Calibrated Laplace mechanism on a tract count layer, with logged epsilon + seed.
# Pinned: numpy==1.26.4, geopandas==0.14.4
import hashlib
import json
import logging
import numpy as np
import geopandas as gpd

log = logging.getLogger("dp.laplace")

def laplace_private_counts(
    gdf: gpd.GeoDataFrame,
    count_col: str = "case_count",
    epsilon: float = 1.0,
    sensitivity: float = 1.0,   # add/remove-one count query => 1
    seed: int = 20260713,
) -> gpd.GeoDataFrame:
    """
    Release differentially private tract counts via the Laplace mechanism.
    Returns a copy with a 'dp_count' column and an attached provenance dict.
    """
    if epsilon <= 0:
        raise ValueError("epsilon must be positive; it is the privacy-loss budget.")
    out = gdf.copy()
    n = len(out)
    scale = sensitivity / epsilon                      # b = Δf / ε

    # Seeded generator: secret to attackers, reproducible for auditors.
    rng = np.random.default_rng(seed)
    noise = rng.laplace(loc=0.0, scale=scale, size=n)
    noisy = out[count_col].to_numpy(dtype=float) + noise

    # ---- Post-processing (free under DP: no extra privacy cost) ----
    dp = np.clip(noisy, a_min=0.0, a_max=None)         # non-negativity
    dp = np.rint(dp).astype(int)                       # integer counts
    out["dp_count"] = dp

    provenance = {
        "mechanism": "laplace",
        "epsilon": epsilon,
        "delta": 0.0,                                  # pure epsilon-DP
        "sensitivity": sensitivity,
        "scale_b": scale,
        "seed": seed,
        "n_tracts": n,
        "post_processing": ["clip_nonneg", "round_int"],
        "input_hash": hashlib.sha256(
            json.dumps(out[count_col].tolist(), sort_keys=True).encode()
        ).hexdigest(),
    }
    log.info("dp release: %s", json.dumps({k: provenance[k] for k in
             ("mechanism", "epsilon", "sensitivity", "scale_b", "seed")}))
    out.attrs["dp_provenance"] = provenance
    return out
```

Post-processing is a first-class part of the mechanism, and the differential-privacy *post-processing theorem* is what makes it safe: any function applied to a differentially private output that does not re-touch the raw data preserves the same $\varepsilon$ guarantee for free. Clamping negatives to zero, rounding to integers, and — across a hierarchy — forcing children to sum to their parent all cost nothing in additional privacy. They are not free in *bias*, however: clamping negatives introduces a small positive bias into the smallest cells, because the symmetric Laplace draws that would have pushed a near-zero count below zero are folded back up to zero. That bias is acceptable and documentable, but it must be acknowledged in the release notes, not hidden.

For the Gaussian mechanism — the alternative used when many queries compose and $(\varepsilon, \delta)$ accounting with $\delta > 0$ is preferable — the noise is drawn from $\mathcal{N}(0, \sigma^2)$ with $\sigma$ calibrated to the *L2* sensitivity: $\sigma \ge \Delta_2 f \cdot \sqrt{2 \ln(1.25/\delta)} / \varepsilon$. Gaussian noise has thinner tails than Laplace and composes more gracefully under advanced composition, which is why the Census DAS leans on Gaussian-family mechanisms for its high-dimensional histograms; for a single low-dimensional count query, Laplace is simpler and gives pure $\varepsilon$-DP with no $\delta$.

## Parameter Selection & Tuning: Choosing Epsilon

Epsilon is a policy decision dressed as a number, and it must be justified in writing before a release, never reverse-engineered to make a map look clean. The practical range for published population statistics runs from roughly $\varepsilon = 0.1$ (very strong protection, heavy noise) to $\varepsilon = 10$ (weak protection, light noise); the Census 2020 person-level product used a total budget in the low single digits spread across the entire hierarchy of tables. Three tuning principles keep the choice defensible.

- **Anchor epsilon to the smallest cell you must publish, not the largest.** The noise scale $1/\varepsilon$ is absolute, so a tract of 4 cases and a tract of 4,000 cases receive the *same* Laplace draw. Set $\varepsilon$ so the noise is tolerable relative to your smallest reportable count; if that forces $\varepsilon$ so high it stops protecting anyone, the real fix is coarser geography, not a bigger budget.
- **Budget is a total, not a per-query allowance.** Every additional query answered from the same individuals spends more budget under composition (below). Decide up front how many statistics the release must support and divide, rather than spending a full $\varepsilon$ per table and discovering later that the cumulative guarantee has evaporated.
- **Report the signal-to-noise consequence.** For a count $c$, the noise standard deviation is $\sqrt{2}\,b = \sqrt{2}/\varepsilon$. Publish the expected relative error per cell alongside the map so downstream users know a value of 5 carries a noise band of the same order — otherwise an analyst treats a privatized 5 as if it were exact.

Composition is the governing constraint on any multi-query release. Under **sequential composition**, running mechanisms with budgets $\varepsilon_1, \varepsilon_2, \dots, \varepsilon_k$ on the same data yields a combined guarantee of

$$\varepsilon_{\text{total}} = \sum_{i=1}^{k} \varepsilon_i.$$

Answering the same population's data at multiple geographic levels is exactly this situation, and dividing a fixed total across levels without over-spending is the subject of [allocating a privacy budget across nested geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/). By contrast, **parallel composition** — mechanisms applied to *disjoint* partitions of the data, such as one Laplace draw per non-overlapping tract in a single map — costs only the *maximum* $\varepsilon$, not the sum, which is why a single-level tract release is far cheaper than a full nested hierarchy.

Epsilon is the whole of the privacy claim, and its effect on a small-area count is best read as a
noise-to-signal ratio rather than as an abstract parameter:

<svg viewBox="0 0 660 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The width of the Laplace noise distribution relative to true case counts at three values of epsilon" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>What Epsilon Costs a Small Tract</title>
  <desc>Three Laplace noise distributions drawn at the same scale, for epsilon values of 0.1, 0.5 and 2.0 with sensitivity one. At epsilon 0.1 the noise routinely reaches plus or minus twenty cases, which swamps a true count of four. At epsilon 0.5 it reaches about plus or minus five. At epsilon 2.0 it is within plus or minus two, small enough that a count of four survives, but the privacy guarantee is correspondingly weak. A marker shows a true count of four in each panel.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The noise a tract with 4 cases has to survive</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Laplace(&#916;f / &#949;), &#916;f = 1 &#183; same horizontal scale in all three</text>
  <line x1="70" y1="112" x2="620" y2="112" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <line x1="70" y1="182" x2="620" y2="182" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <line x1="70" y1="252" x2="620" y2="252" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <line x1="345" y1="62" x2="345" y2="262" stroke="currentColor" stroke-width="1.2" opacity="0.35" stroke-dasharray="4 3"/>
  <path d="M78,110 C160,104 260,88 345,62 C430,88 530,104 612,110" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <text x="16" y="100" font-size="10" font-weight="700" fill="currentColor">&#949; = 0.1</text>
  <text x="16" y="114" font-size="8.5" fill="currentColor" opacity="0.75">&#177;20 cases</text>
  <path d="M240,180 C288,172 320,148 345,132 C372,148 404,172 452,180" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <text x="16" y="170" font-size="10" font-weight="700" fill="currentColor">&#949; = 0.5</text>
  <text x="16" y="184" font-size="8.5" fill="currentColor" opacity="0.75">&#177;5 cases</text>
  <path d="M310,250 C328,242 338,222 345,202 C354,222 364,242 382,250" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <text x="16" y="240" font-size="10" font-weight="700" fill="currentColor">&#949; = 2.0</text>
  <text x="16" y="254" font-size="8.5" fill="currentColor" opacity="0.75">&#177;2 cases</text>
  <circle cx="369" cy="252" r="5" fill="currentColor" opacity="0.95"/>
  <text x="382" y="270" font-size="9" font-weight="700" fill="currentColor">true count = 4</text>
  <text x="140" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&#8722;20</text>
  <text x="345" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="550" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">+20</text>
  <text x="330" y="304" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">&#949; is not a tuning knob &#8212; it is the number the release is defended with, so it is chosen first</text>
</svg>

## Edge Cases & Failure Modes

- **Tiny counts dominated by noise.** When a cell's true count is comparable to $\sqrt{2}/\varepsilon$, the released value carries no reliable signal. Detect these cells before publishing and either coarsen their geography (adaptive aggregation) or explicitly flag them as noise-dominated so an allocator does not act on a spurious hotspot.
- **Negative or non-integer raw outputs.** The Laplace mechanism returns real numbers, including negatives. Never publish them raw: clamp to zero and round as post-processing. But log the *pre-clamp* fraction of negative cells — a high fraction is a symptom that $\varepsilon$ is too small for the count scale.
- **Budget exhaustion across many queries.** Each new tabulation debits the ledger. A team that publishes counts today and rates next month from the same people has *composed* two mechanisms; if the ledger is not enforced programmatically, the cumulative $\varepsilon$ silently exceeds the policy limit and the formal guarantee is void.
- **Sensitivity misdeclaration.** If a query is not actually a simple count — for example a maximum, a count with a per-person weight, or an unbounded contribution where one person can appear in many cells — then $\Delta f \ne 1$ and calibrating to 1 under-noises the release. Every mechanism must state and justify its sensitivity, and cap per-person contributions where they are unbounded.
- **Post-processing that re-touches raw data.** Consistency repair is only free if it operates on the *noisy* outputs. If a "cleanup" step reads the original counts again — say, to snap a noisy value back toward its true value — it breaks the post-processing theorem and destroys the guarantee.

Noisy counts do not stay noisy in isolation; they propagate into every rate, ratio and map built on
top of them, and the propagation is not symmetric:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How Laplace noise on a numerator propagates into a rate, showing the relative error exploding as the denominator shrinks" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Noise on the Count, Chaos in the Rate</title>
  <desc>A curve of the relative error in a computed rate against the size of the tract population, holding epsilon fixed. For a tract of forty thousand residents the added noise changes the rate by under two percent. At four thousand residents the error is about fifteen percent. At four hundred residents the rate can more than double or fall to zero. The same absolute noise becomes a catastrophic relative error as the denominator shrinks, so the small tracts differential privacy was meant to protect are the ones whose rates it destroys.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same absolute noise, very different relative damage</text>
  <line x1="80" y1="238" x2="80" y2="54" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="238" x2="640" y2="238" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="70" y="242" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="70" y="177" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">40%</text>
  <text x="70" y="112" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">80%</text>
  <text x="44" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 44 146)">rate error</text>
  <path d="M110,60 C150,120 190,176 250,204 C320,224 420,232 620,236" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="118" cy="72" r="5" fill="currentColor" opacity="0.95"/>
  <text x="132" y="70" font-size="9" font-weight="700" fill="currentColor">400 residents &#183; rate can double</text>
  <circle cx="252" cy="205" r="5" fill="currentColor" opacity="0.95"/>
  <text x="266" y="200" font-size="9" font-weight="700" fill="currentColor">4,000 &#183; ~15% error</text>
  <circle cx="560" cy="235" r="5" fill="currentColor" opacity="0.95"/>
  <text x="548" y="228" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">40,000 &#183; under 2%</text>
  <text x="118" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">400</text>
  <text x="252" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">4,000</text>
  <text x="560" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">40,000</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">tract population (log scale)</text>
  <text x="350" y="294" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">The tracts most in need of protection are the tracts whose rates the mechanism ruins</text>
</svg>

## Compliance & Audit Controls

A differentially private release is defensible only if a reviewer can reconstruct exactly what was promised and what was spent. Four artifacts are mandatory, and they map one-to-one onto the provenance dict the implementation emits.

- **The mechanism and sensitivity.** Record that the release used the Laplace (or Gaussian) mechanism and the sensitivity constant assumed, with a one-line justification of the neighbor definition. This is what lets an auditor confirm the noise was calibrated correctly.
- **The epsilon (and delta) actually spent.** Log the per-query $\varepsilon$ and the running total against the policy budget. The ledger — not a design document — is the binding record; enforce it so a query that would overrun the budget is refused, not merely warned about.
- **The random seed.** The seed makes the release reproducible for audit while remaining secret to attackers before publication. Store it in the access-controlled provenance record, never in the public artifact.
- **The input hash and frozen geography.** A SHA-256 of the input counts and of the GEOID set ties the release to a specific dataset and boundary vintage, so a re-run reproduces byte-identical private outputs. This closes the loop with the broader [compliance mapping frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) that govern which fields may leave the enclave at all, and it pairs naturally with a released [dasymetric population suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) layer when a denominator surface must accompany the private counts.

## Implementation Checklist

- [ ] Neighbor definition (add/remove-one vs. move-one) written down and sensitivity derived from it
- [ ] Geography frozen, reprojected to an equal-area CRS, validated, and GEOID set hashed
- [ ] Total epsilon budget set by policy in advance and justified in writing
- [ ] Noise drawn from a seeded generator; seed stored in the access-controlled provenance record
- [ ] Rates built from an independent/public denominator, never noised as a ratio with a sensitive bottom
- [ ] Non-negativity clamp and integer rounding applied as post-processing only (no re-touch of raw data)
- [ ] Pre-clamp negative fraction logged as a noise-vs-signal diagnostic
- [ ] Per-query epsilon debited against a programmatically enforced ledger under sequential composition
- [ ] Noise-dominated small cells flagged or coarsened before release
- [ ] Provenance block (mechanism, epsilon, delta, sensitivity, seed, input hash) attached to every artifact

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Release Differentially Private Spatial Aggregates",
  "description": "Take small-area disease counts through sensitivity analysis, calibrated Laplace noise, non-negativity post-processing, and budget-accounted release under formal differential privacy.",
  "step": [
    { "@type": "HowToStep", "name": "Freeze the geography and define neighbors", "text": "Reproject the tract layer to an equal-area CRS, validate and hash the GEOID set, and write down whether neighboring datasets differ by adding, removing, or moving one person." },
    { "@type": "HowToStep", "name": "Bound the query sensitivity", "text": "Derive the global sensitivity from the neighbor definition: a simple count query has sensitivity one; a rate over a public denominator has sensitivity one over that denominator." },
    { "@type": "HowToStep", "name": "Draw calibrated noise", "text": "Add Laplace noise with scale equal to sensitivity divided by epsilon using a seeded generator, and log the mechanism, epsilon, sensitivity, and seed to a provenance record." },
    { "@type": "HowToStep", "name": "Post-process the noisy output", "text": "Clamp negatives to zero, round to integers, and enforce hierarchical consistency on the noisy values only, so the post-processing theorem preserves the guarantee." },
    { "@type": "HowToStep", "name": "Release and debit the budget", "text": "Publish the private map with its provenance block and debit the per-query epsilon against a programmatically enforced total budget under sequential composition." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "What is the global sensitivity of a small-area case count?", "acceptedAnswer": { "@type": "Answer", "text": "Under the add-or-remove-one neighbor definition, one person changes a count by at most one, so the global sensitivity is one. The Laplace scale is therefore one over epsilon. A rate over a fixed public denominator n has sensitivity one over n; never add noise directly to a ratio whose denominator is itself sensitive to the individual." } },
    { "@type": "Question", "name": "How do I choose epsilon for a disease-count release?", "acceptedAnswer": { "@type": "Answer", "text": "Anchor epsilon to your smallest reportable count, since the noise scale is absolute and hits small and large cells identically. Published population statistics typically use a total budget between about 0.1 and a few units. Treat epsilon as a total spread across all queries under composition, not a per-table allowance, and publish the resulting per-cell noise band." } },
    { "@type": "Question", "name": "Is clamping negative counts to zero allowed under differential privacy?", "acceptedAnswer": { "@type": "Answer", "text": "Yes. The post-processing theorem says any function of a differentially private output that does not re-read the raw data preserves the same guarantee, so clamping negatives, rounding to integers, and enforcing hierarchical consistency are all free in privacy. They do introduce a small positive bias in the smallest cells, which should be documented in the release notes." } },
    { "@type": "Question", "name": "When should I prefer differential privacy over suppression or k-anonymity?", "acceptedAnswer": { "@type": "Answer", "text": "Prefer differential privacy when the same population is released in many overlapping tabulations or as open microdata, because it is the only formal defense against reconstruction from correlated releases. Suppression or k-anonymity can suffice for a single one-off map with few queries, and for rare-disease data you should coarsen geography before privatizing so noise does not swamp single-digit counts." } }
  ]
}
</script>

## Related Topics

- [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) — the parent section tying masking, k-anonymity, suppression, and formal privacy together.
- [Adding Laplace Noise to Census-Tract Case Counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/adding-laplace-noise-to-census-tract-case-counts/) — the focused mechanism with utility diagnostics and validation of the noise scale.
- [Allocating a Privacy Budget Across Nested Geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/) — splitting a total epsilon across state, county, and tract under sequential composition.
- [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — the denominator and suppression layer that pairs with private counts in rate mapping.
- [K-Anonymity for Spatial Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the coarsening-based alternative and how it differs from noise-based release.
