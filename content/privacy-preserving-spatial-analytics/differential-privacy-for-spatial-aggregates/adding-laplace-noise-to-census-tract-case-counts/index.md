---
title: "Adding Laplace Noise to Census-Tract Case Counts"
description: "A focused Python recipe for perturbing exact census-tract case counts with calibrated Laplace noise under epsilon-differential privacy — seeded draws, non-negativity clamping, integer rounding, and utility diagnostics."
slug: "adding-laplace-noise-to-census-tract-case-counts"
type: "article"
breadcrumb: "Adding Laplace Noise to Tract Counts"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Adding Laplace Noise to Census-Tract Case Counts"
---
# Adding Laplace Noise to Census-Tract Case Counts

Releasing exact case counts per census tract is disclosive: a small cell effectively announces individuals, and several such tables let an attacker reconstruct records. This guide, part of [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/), shows the focused mechanics of perturbing those counts with Laplace noise of scale $1/\varepsilon$ so each release carries a provable guarantee and a reproducible provenance trail.

## Problem Context & Constraints

The naive habit is to publish the count column as-is and rely on a suppression rule to blank out cells below some threshold. That approach fails on its own terms for two reasons. First, suppression leaks through arithmetic: if a county total is public and every tract but one is shown, the suppressed tract is recoverable by subtraction — the "complementary disclosure" problem. Second, even a fully shown table becomes a set of linear equations once you hold two overlapping tabulations of the same people, and solving that system reconstructs individuals. The Laplace mechanism sidesteps both by injecting calibrated randomness into every cell, so no exact equation survives and the residual risk is bounded by a number you set and record.

Three constraints shape the recipe and separate it from generic "add some noise" advice:

- **The noise magnitude is not a tuning knob you eyeball — it is fixed by the privacy math.** For a count query, one person changes the value by at most one, so the global sensitivity is $\Delta f = 1$, and the Laplace scale is pinned to $\Delta f / \varepsilon$. Choosing a smaller magnitude to make the map look cleaner silently voids the guarantee.
- **The draw must be reproducible for audit yet unpredictable to an attacker.** A regulator has to be able to re-run the release and obtain the identical private table, which means the pseudo-random draw is seeded and the seed is stored — but only in the access-controlled provenance record, never in the public artifact.
- **The output is a real number and must be repaired before release.** Laplace draws produce negatives and fractions; a case count of $-1.7$ is nonsensical to publish. Non-negativity and integer rounding are applied as post-processing, which the post-processing theorem makes free of additional privacy cost.

The central tension of this recipe is that the noise magnitude is *absolute*, so the same draw that is invisible against a tract of 400 cases can overwhelm a tract of 4:

<svg viewBox="0 0 720 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of identical Laplace noise against a small tract count and a large tract count" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Same Noise, Different Signal</title>
  <desc>Two panels compare the effect of identical Laplace noise. The left panel shows a small tract with a true count of four: the Laplace distribution centered on four is wide relative to the value, its left tail crosses zero, so the relative error is large and clamping introduces bias. The right panel shows a large tract with a true count of four hundred: the same-width noise distribution is negligible against the value, so the signal survives and relative error is tiny.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ln-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="360" y="22" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Laplace noise is absolute — its scale is 1/&#949; regardless of the true count</text>
  <line x1="360" y1="40" x2="360" y2="250" stroke="currentColor" stroke-width="1" opacity="0.22"/>
  <text x="190" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Small tract</text>
  <path d="M70,210 Q160,210 210,95 Q260,210 330,210 Z" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <line x1="50" y1="210" x2="335" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="210" y1="90" x2="210" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.6" stroke-dasharray="4 3" marker-end="url(#ln-arr)"/>
  <line x1="110" y1="204" x2="110" y2="216" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="110" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">0</text>
  <text x="210" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">true = 4</text>
  <text x="190" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">relative error &#8776; 35%</text>
  <text x="190" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">left tail &lt; 0 &#8594; clamped up (bias)</text>
  <text x="540" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Large tract</text>
  <path d="M525,210 Q548,210 560,112 Q572,210 595,210 Z" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <line x1="400" y1="210" x2="690" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="560" y1="107" x2="560" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.6" stroke-dasharray="4 3" marker-end="url(#ln-arr)"/>
  <line x1="410" y1="204" x2="410" y2="216" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="410" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">0</text>
  <text x="560" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">true = 400</text>
  <text x="545" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">relative error &#8776; 0.35%</text>
  <text x="545" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">signal survives</text>
  <text x="360" y="298" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">The identical noise band swamps a count of 4 but is negligible against 400 — so anchor &#949; to the smallest cell</text>
</svg>

Sensitivity is the input people get wrong, and getting it wrong invalidates the guarantee rather
than merely degrading it:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How the sensitivity of a count query changes when one individual can contribute to more than one cell" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Sensitivity Is Not Always One</title>
  <desc>Three query shapes with their true sensitivity. A single count of distinct people per tract has sensitivity one, because removing one person changes one cell by one. A count of episodes rather than people has sensitivity equal to the maximum episodes per person, here six. A set of counts across overlapping geographies — tract, ZIP and county — has sensitivity equal to the number of levels an individual appears in, here three, because one person's removal changes a cell at every level.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three query shapes, three different sensitivities</text>
  <rect x="20" y="56" width="206" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <rect x="246" y="56" width="206" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <rect x="472" y="56" width="206" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="123" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">distinct people per tract</text>
  <text x="349" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">episodes per tract</text>
  <text x="575" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">nested geographies</text>
  <circle cx="123" cy="122" r="12" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.5"/>
  <line x1="123" y1="134" x2="123" y2="158" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <rect x="88" y="158" width="70" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="123" y="176" text-anchor="middle" font-size="9" fill="currentColor">one cell</text>
  <circle cx="349" cy="122" r="12" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.5"/>
  <line x1="349" y1="134" x2="311" y2="158" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <line x1="349" y1="134" x2="349" y2="158" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <line x1="349" y1="134" x2="387" y2="158" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <rect x="290" y="158" width="118" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="349" y="176" text-anchor="middle" font-size="9" fill="currentColor">one cell, 6 times</text>
  <circle cx="575" cy="112" r="12" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.5"/>
  <rect x="514" y="140" width="52" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="540" y="155" text-anchor="middle" font-size="8.5" fill="currentColor">tract</text>
  <rect x="570" y="140" width="52" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="596" y="155" text-anchor="middle" font-size="8.5" fill="currentColor">ZIP</text>
  <rect x="542" y="170" width="66" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="575" y="185" text-anchor="middle" font-size="8.5" fill="currentColor">county</text>
  <line x1="569" y1="124" x2="546" y2="138" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <line x1="581" y1="124" x2="594" y2="138" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <line x1="575" y1="124" x2="575" y2="168" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="123" y="212" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">&#916;f = 1</text>
  <text x="349" y="212" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">&#916;f = 6</text>
  <text x="575" y="212" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">&#916;f = 3</text>
  <text x="350" y="254" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Using &#916;f = 1 on the middle or right query understates the noise sixfold and threefold</text>
  <text x="350" y="280" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">The guarantee is then simply false &#8212; not weaker, false &#8212; and the release cannot be defended</text>
</svg>

## Prerequisites

Pin the stack so seeded draws and hashes reproduce exactly for a reviewer:

- `python` 3.11
- `numpy` 1.26.4 — the Laplace generator and vectorized post-processing
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x) — the tract layer and its stable GEOIDs

Input state assumed by the code below:

- A `GeoDataFrame` of tracts with an integer `case_count` column and a stable, sorted `geoid` key, so a re-run hashes identically. The geometry should already be reprojected and validated per [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/); this recipe touches only the count column, but the frozen GEOID set is what the provenance hash binds to.
- A privacy-loss budget $\varepsilon$ decided by policy in advance. This recipe spends the full $\varepsilon$ on one single-level count release; splitting a budget across levels is covered in [allocating a privacy budget across nested geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/).

## Step-by-Step Solution

The Laplace scale is set directly by the sensitivity and the budget:

$$b = \frac{\Delta f}{\varepsilon} = \frac{1}{\varepsilon},$$

and the resulting per-cell noise has standard deviation $\sqrt{2}\,b = \sqrt{2}/\varepsilon$, which is the number to quote when you tell downstream users how much a released value may wobble. The routine below draws from a seeded generator, records $\varepsilon$ and the seed in a provenance block, clamps negatives, optionally rounds to integers, and returns a utility summary so the tradeoff is visible at release time.

```python
# Focused Laplace mechanism for a single-level tract count release.
# python 3.11
# numpy==1.26.4, geopandas==0.14.4
import hashlib
import json
import logging
import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dp.tract_laplace")

def private_tract_counts(
    gdf: gpd.GeoDataFrame,
    epsilon: float,
    *,
    count_col: str = "case_count",
    seed: int = 20260713,
    round_int: bool = True,
) -> gpd.GeoDataFrame:
    """Add Laplace(0, 1/epsilon) noise to tract counts (sensitivity = 1).

    Returns a copy with 'dp_count' plus a provenance dict in .attrs.
    """
    if epsilon <= 0:
        raise ValueError("epsilon must be > 0; it is the privacy-loss budget.")

    out = gdf.copy()
    true_counts = out[count_col].to_numpy(dtype=float)
    n = true_counts.size

    sensitivity = 1.0                      # add/remove-one count query
    scale_b = sensitivity / epsilon        # b = Δf / ε

    # Seeded draw: reproducible for audit, secret to attackers pre-release.
    rng = np.random.default_rng(seed)
    noise = rng.laplace(loc=0.0, scale=scale_b, size=n)
    noisy = true_counts + noise

    # ---- Post-processing (free under DP) ----
    neg_fraction = float(np.mean(noisy < 0))   # diagnostic BEFORE clamping
    dp = np.clip(noisy, a_min=0.0, a_max=None)
    if round_int:
        dp = np.rint(dp).astype(int)
    out["dp_count"] = dp

    provenance = {
        "mechanism": "laplace",
        "epsilon": epsilon,
        "sensitivity": sensitivity,
        "scale_b": scale_b,
        "noise_sd_theoretical": float(np.sqrt(2) * scale_b),
        "seed": seed,
        "n_tracts": n,
        "pre_clamp_negative_fraction": neg_fraction,
        "post_processing": ["clip_nonneg"] + (["round_int"] if round_int else []),
        "input_sha256": hashlib.sha256(
            json.dumps(true_counts.astype(int).tolist(), sort_keys=True).encode()
        ).hexdigest(),
    }
    out.attrs["dp_provenance"] = provenance
    log.info("release: %s", json.dumps({k: provenance[k] for k in
             ("epsilon", "scale_b", "noise_sd_theoretical", "seed",
              "pre_clamp_negative_fraction")}))
    return out
```

Utility degrades smoothly as $\varepsilon$ shrinks. Because the scale is $1/\varepsilon$, halving the budget doubles the noise. A quick sweep makes the tradeoff explicit before you commit to a value:

```python
def utility_vs_epsilon(gdf, epsilons, count_col="case_count"):
    """Mean absolute error of dp_count vs true count across a grid of epsilon."""
    truth = gdf[count_col].to_numpy(dtype=float)
    for eps in epsilons:
        rel = private_tract_counts(gdf, epsilon=eps, count_col=count_col)
        mae = float(np.mean(np.abs(rel["dp_count"].to_numpy(float) - truth)))
        log.info("epsilon=%.2f  scale_b=%.2f  mean_abs_error=%.2f", eps, 1.0 / eps, mae)
```

## Validation & Edge Cases

A private release still has to be checked — not against the true values a user will never see, but against the *mechanism's own promises*. Three concrete failure modes recur.

**1. The empirical noise scale does not match the theoretical one.** If a refactor accidentally passed a variance where a scale was expected, or reused a generator statefully across calls, the injected noise no longer matches $1/\varepsilon$ and the guarantee is wrong. Validate by drawing the noise alone and comparing its sample standard deviation to $\sqrt{2}/\varepsilon$:

```python
def check_noise_scale(epsilon, n=200_000, seed=20260713, tol=0.03):
    rng = np.random.default_rng(seed)
    noise = rng.laplace(loc=0.0, scale=1.0 / epsilon, size=n)
    empirical_sd = float(noise.std())
    theoretical_sd = float(np.sqrt(2) / epsilon)
    ok = abs(empirical_sd - theoretical_sd) / theoretical_sd < tol
    log.info("noise-scale check: empirical=%.3f theoretical=%.3f ok=%s",
             empirical_sd, theoretical_sd, ok)
    return ok
```

```text
INFO noise-scale check: empirical=1.412 theoretical=1.414 ok=True
```

**2. Noise swamps the smallest counts.** When a tract's true count is comparable to $\sqrt{2}/\varepsilon$, the released value is mostly noise. Quantify this directly so noise-dominated cells are flagged rather than published as if firm:

```python
def flag_noise_dominated(gdf, epsilon, count_col="case_count", ratio=1.0):
    noise_sd = np.sqrt(2) / epsilon
    small = gdf[count_col].to_numpy(float) <= ratio * noise_sd
    log.warning("noise-dominated tracts: %d of %d (count <= %.2f)",
                int(small.sum()), len(gdf), ratio * noise_sd)
    return small
```

At $\varepsilon = 1$ the noise SD is about 1.41, so every tract with four or fewer cases carries a relative error near or above a third. The fix is not a bigger $\varepsilon$ — that stops protecting anyone — but coarser geography, which is why rare-disease releases route through [adaptive areal aggregation for rare disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) before this mechanism runs.

**3. Clamping bias goes unreported.** Clamping negatives to zero is mandatory but not neutral: it folds the below-zero tail of the Laplace back up, adding a small positive bias to the smallest cells. The `pre_clamp_negative_fraction` in the provenance block is the diagnostic — a high value means many cells were pushed below zero and the released small-cell counts are biased upward. Surface that fraction in the release notes rather than letting a downstream analyst assume the private counts are unbiased.

Post-processing is where a defensible mechanism is most often broken by well-intentioned tidying:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Which post-processing operations preserve the differential privacy guarantee and which ones destroy it" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What You May and May Not Do to a Noisy Count</title>
  <desc>Two columns of post-processing operations. Safe operations, which depend only on the noisy output, include clamping negatives to zero, rounding to integers, aggregating noisy cells upward, and reconciling to a noisy total. Unsafe operations, which consult the raw data again, include re-running the mechanism when a result looks implausible, replacing a noisy cell with the true value because it was suppressed anyway, and choosing epsilon after seeing the output. The dividing rule is whether the operation touches the raw data a second time.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The line is simple: does it look at the raw data again?</text>
  <rect x="24" y="52" width="316" height="196" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.7"/>
  <text x="182" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Safe &#8212; touches only the noisy output</text>
  <text x="46" y="108" font-size="9.5" fill="currentColor">clamp negative counts to zero</text>
  <text x="46" y="134" font-size="9.5" fill="currentColor">round to integers</text>
  <text x="46" y="160" font-size="9.5" fill="currentColor">aggregate noisy tracts into a noisy county</text>
  <text x="46" y="186" font-size="9.5" fill="currentColor">reconcile children to a noisy parent total</text>
  <text x="46" y="212" font-size="9.5" fill="currentColor">suppress cells whose noisy value is small</text>
  <text x="182" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the guarantee survives all of these</text>
  <rect x="360" y="52" width="316" height="196" rx="8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="6 4" opacity="0.7"/>
  <text x="518" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Unsafe &#8212; consults the raw data</text>
  <text x="382" y="108" font-size="9.5" fill="currentColor">re-run when a result looks implausible</text>
  <text x="382" y="134" font-size="9.5" fill="currentColor">restore a true value &#8220;because it was tiny&#8221;</text>
  <text x="382" y="160" font-size="9.5" fill="currentColor">pick &#949; after seeing the output</text>
  <text x="382" y="186" font-size="9.5" fill="currentColor">reconcile children to the TRUE parent total</text>
  <text x="382" y="212" font-size="9.5" fill="currentColor">hand-correct an obviously wrong cell</text>
  <text x="518" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">each of these voids it entirely</text>
  <text x="350" y="276" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Note the fourth row of each column &#8212; the same word, and only one of the two is permitted</text>
</svg>

## Compliance Notes

Three artifacts make this release defensible under review, and each maps to a field the code already emits:

- **Epsilon and sensitivity, stated and justified.** Log the $\varepsilon$ spent and the sensitivity assumed ($\Delta f = 1$, from the add/remove-one neighbor definition). This is the binding privacy claim; it belongs in a version-controlled release record, not only in code.
- **The seed, held privately.** Store the seed in the access-controlled provenance record so a regulator can reproduce the exact private table, but keep it out of the public artifact — a published seed plus the mechanism lets an attacker back out the noise. This mirrors the payload-hash discipline that also underpins [enforcing spatial k-anonymity on case point releases](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/enforcing-spatial-k-anonymity-on-case-point-releases/): prove what was done without exposing what must stay secret.
- **The input hash.** The SHA-256 of the true counts ties the release to a specific dataset vintage and closes the audit loop, so a re-run on the same input and seed reproduces byte-identical private outputs.

## Related Topics

- [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/) — the parent guide on sensitivity, mechanisms, and budget composition this recipe implements.
- [Allocating a Privacy Budget Across Nested Geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/) — how to split a total epsilon when the same people are released at several levels.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the suppression alternative and why it leaks through complementary cells.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Add Laplace Noise to Census-Tract Case Counts",
  "description": "Perturb exact census-tract case counts with calibrated Laplace noise under epsilon-differential privacy, using a seeded draw, non-negativity clamping, integer rounding, and utility diagnostics.",
  "step": [
    { "@type": "HowToStep", "name": "Fix the budget and sensitivity", "text": "Choose epsilon by policy and set the Laplace scale to the count sensitivity of one divided by epsilon; the per-cell noise standard deviation is the square root of two over epsilon." },
    { "@type": "HowToStep", "name": "Draw seeded Laplace noise", "text": "Add noise from a seeded numpy generator to the count column and record epsilon, the scale, and the seed in a provenance block held under access control." },
    { "@type": "HowToStep", "name": "Post-process the output", "text": "Record the pre-clamp negative fraction as a diagnostic, clamp negatives to zero, and optionally round to integers, all as post-processing that costs no additional privacy." },
    { "@type": "HowToStep", "name": "Validate and report utility", "text": "Compare the empirical noise standard deviation to the theoretical value, flag tracts whose true count is comparable to the noise, and publish the resulting per-cell error band with the release." }
  ]
}
</script>
