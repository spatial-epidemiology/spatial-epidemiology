---
title: "Bootstrapping Exposure Surfaces for Confidence Intervals"
description: "When the exposure model supplies no variance, resample the monitors and rebuild the surface. Block bootstrap for spatial data, refitting the whole pipeline inside each replicate, and reading the interval that results."
slug: "bootstrapping-exposure-surfaces-for-confidence-intervals"
type: "howto"
breadcrumb: "Bootstrapping Surfaces"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Bootstrapping Exposure Surfaces for Confidence Intervals

This guide, part of [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/), provides the fallback for exposure models that return no prediction variance — land-use regression, inverse distance weighting, machine-learned surfaces — by generating the uncertainty from resampling instead of from a covariance model.

## Problem Context & Constraints

Kriging hands you a variance because it assumes a covariance model. Land-use regression does not, and neither do the ensemble methods increasingly used for exposure surfaces. That leaves a study with a point prediction per location and nothing to say about how well determined it is, which blocks every correction in the parent guide.

The bootstrap replaces the missing model with resampling. Draw a resample of the monitoring sites, rebuild the entire surface from that resample, assign exposures, fit the health model, and repeat. The spread of the resulting effect estimates includes both the health model's sampling variation and the uncertainty in the exposure surface, because the surface was rebuilt every time.

Three constraints govern whether the result means anything. **The whole pipeline must be inside the loop.** Resampling monitors but reusing the variable selection, the fitted variogram or the chosen exponent from the full data leaks information and understates the spread — the same leakage that makes flat cross-validation optimistic. **The resample must respect spatial structure.** Independent resampling of sites breaks the spatial dependence between them; a block bootstrap that resamples spatial clusters of sites preserves it and gives a wider, more honest interval. **The monitor network is the population being resampled**, so the bootstrap describes uncertainty due to *which sites were measured*, not uncertainty due to the model form being wrong.

<svg viewBox="0 0 780 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Site-level resampling compared with block resampling of a monitor network" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Resample Blocks, Not Sites</title>
  <desc>Two resampling schemes over the same monitor network. Site-level resampling draws individual monitors with replacement, so a duplicated site sits beside its own copy and the spatial dependence between neighbouring sites is broken, producing replicates that are more alike than they should be. Block resampling divides the study area into spatial blocks and draws whole blocks with replacement, so an entire region is either over-represented or absent from a replicate. The block scheme produces a wider spread of surfaces and therefore a wider, more honest interval.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Independent site resampling produces replicates that are too similar</text>
  <rect x="30" y="46" width="330" height="188" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="195" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Site-level resample</text>
  <circle cx="82" cy="106" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="142" cy="96" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="148" cy="102" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="206" cy="120" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="268" cy="100" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="318" cy="128" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="102" cy="168" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="168" cy="182" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="234" cy="164" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="240" cy="170" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="300" cy="192" r="4" fill="currentColor" opacity="0.8"/>
  <text x="195" y="222" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">every region still represented in every replicate</text>
  <rect x="420" y="46" width="330" height="188" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="585" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Block resample</text>
  <rect x="440" y="82" width="98" height="132" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="546" y="82" width="98" height="132" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>
  <rect x="652" y="82" width="80" height="132" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <circle cx="470" cy="118" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="512" cy="146" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="486" cy="184" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="678" cy="120" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="710" cy="164" r="4" fill="currentColor" opacity="0.8"/>
  <circle cx="668" cy="192" r="4" fill="currentColor" opacity="0.8"/>
  <text x="595" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">block absent</text>
  <text x="585" y="222" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">a whole region can be missing, as in reality</text>
  <text x="390" y="264" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.8">The block bootstrap asks: what if this region had never been monitored?</text>
  <text x="390" y="292" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">which is the uncertainty the exposure surface actually carries</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4, `statsmodels` 0.14.2
- A surface-building function that takes monitor sites and returns predictions at targets, performing any selection or tuning internally
- Monitor sites with coordinates in a projected metric system
- A block size, chosen from the spatial scale of dependence in the network

## Step-by-Step Solution

Resample blocks of sites, rebuild the surface from scratch inside each replicate, and pool the effect estimates into a percentile interval.

```python
# Block bootstrap of an exposure surface, propagated into a health effect estimate.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, statsmodels==0.14.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
import statsmodels.api as sm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.boot")

SEED = 20260918


def spatial_blocks(sites: gpd.GeoDataFrame, block_m: float) -> np.ndarray:
    """Assign each site to a square block of the given size."""
    x = sites.geometry.x.to_numpy()
    y = sites.geometry.y.to_numpy()
    bx = np.floor((x - x.min()) / block_m).astype(int)
    by = np.floor((y - y.min()) / block_m).astype(int)
    return bx * 100_000 + by


def block_bootstrap(sites: gpd.GeoDataFrame, value_col: str,
                    build_surface, health: pd.DataFrame, outcome: str,
                    covariates: list[str], target_geom: gpd.GeoDataFrame,
                    block_m: float, n_boot: int = 500, seed: int = SEED) -> dict:
    """Rebuild the whole surface in every replicate and collect effect estimates.

    build_surface(train_sites, value_col, targets) -> array of predictions.
    It MUST perform its own variable selection / tuning internally, or the
    interval will be too narrow.
    """
    rng = np.random.default_rng(seed)
    sites = sites.sort_values("site_id").reset_index(drop=True)
    blocks = spatial_blocks(sites, block_m)
    uniq = np.unique(blocks)
    log.info("bootstrap over %d sites in %d blocks of %.0f m", len(sites), len(uniq), block_m)

    betas, failures = [], 0
    for b in range(n_boot):
        pick = rng.choice(uniq, size=len(uniq), replace=True)
        idx = np.concatenate([np.flatnonzero(blocks == p) for p in pick])
        train = sites.iloc[idx].reset_index(drop=True)
        if train[value_col].nunique() < 5:
            failures += 1
            continue
        try:
            z = build_surface(train, value_col, target_geom)
        except Exception as exc:                # a replicate can be unfittable
            failures += 1
            log.debug("replicate %d failed: %s", b, exc)
            continue
        X = sm.add_constant(pd.DataFrame({"exposure": np.asarray(z, dtype=float),
                                          **{c: health[c].to_numpy() for c in covariates}}))
        betas.append(float(sm.OLS(health[outcome].to_numpy(float), X).fit().params["exposure"]))

    betas = np.asarray(betas)
    if len(betas) < 0.8 * n_boot:
        log.warning("%d/%d replicates failed — the interval rests on a biased subset "
                    "of resamples", failures, n_boot)
    out = {"beta_mean": float(betas.mean()), "beta_sd": float(betas.std(ddof=1)),
           "ci_low": float(np.percentile(betas, 2.5)),
           "ci_high": float(np.percentile(betas, 97.5)),
           "n_ok": int(len(betas)), "n_failed": failures, "block_m": block_m}
    log.info("block bootstrap: beta=%.5f 95%% CI [%.5f, %.5f] from %d replicates",
             out["beta_mean"], out["ci_low"], out["ci_high"], out["n_ok"])
    return out
```

The `build_surface` contract is the whole design. It must be a function that goes from a set of monitors to predictions, performing every data-dependent choice inside itself: the variable selection for a land-use regression, the exponent sweep for inverse distance weighting, the variogram fit for kriging. Passing a pre-selected model into the loop produces an interval that measures only the noise in the coefficients of a fixed specification, which is the smallest and least interesting part of the uncertainty.

Counting failed replicates matters because failures are not random. A resample missing the only sites in a region will often be unfittable, and those are exactly the replicates that would have produced the most extreme estimates. An interval computed from the survivors is narrower than the truth, and the failure count is what lets a reader judge by how much.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interval width from three bootstrap designs compared with the naive interval" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>What Each Bootstrap Design Includes</title>
  <desc>Four intervals for the same effect estimate. The naive interval from a fixed exposure column is narrowest and includes only the health model's sampling variation. A site-level bootstrap that reuses the fitted model is slightly wider, adding coefficient noise. A site-level bootstrap that refits the whole pipeline is wider again, adding selection and tuning uncertainty. A block bootstrap that refits the whole pipeline is widest, additionally allowing whole regions to be unmonitored. Each interval is annotated with the source of uncertainty it newly includes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each design adds one more source of uncertainty that was previously hidden</text>
  <line x1="360" y1="52" x2="360" y2="238" stroke="currentColor" stroke-width="1.2" opacity="0.4" stroke-dasharray="6 4"/>
  <text x="196" y="80" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">naive</text>
  <line x1="318" y1="76" x2="402" y2="76" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="422" y="80" font-size="9" fill="currentColor" opacity="0.78">outcome sampling only</text>
  <text x="196" y="124" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">site boot, fixed model</text>
  <line x1="300" y1="120" x2="420" y2="120" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="440" y="124" font-size="9" fill="currentColor" opacity="0.78">plus coefficient noise</text>
  <text x="196" y="168" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">site boot, full refit</text>
  <line x1="278" y1="164" x2="442" y2="164" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="462" y="168" font-size="9" fill="currentColor" opacity="0.78">plus selection and tuning</text>
  <text x="196" y="212" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">block boot, full refit</text>
  <line x1="244" y1="208" x2="476" y2="208" stroke="currentColor" stroke-width="2.4" opacity="0.95"/>
  <text x="496" y="212" font-size="9" fill="currentColor" opacity="0.78">plus unmonitored regions</text>
  <text x="360" y="266" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Report which design produced the interval — the label changes what it means</text>
  <text x="360" y="286" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">None of them covers the possibility that the model form itself is wrong</text>
</svg>

## Validation & Edge Cases

**Block size chosen arbitrarily.** Blocks smaller than the spatial dependence in the network behave like site resampling. Size them from the fitted range where one exists, or from the typical distance over which monitor values correlate.

**Too few blocks.** A network in six blocks gives at most a coarse resampling distribution and a lumpy interval. Below about fifteen blocks, report the interval as approximate and say how many there were.

**Duplicated sites inside a replicate.** Resampling with replacement puts the same site in twice, which makes a kriging system singular. The surface builder must handle duplicates — by jittering, averaging or using a least-squares solve — rather than crashing every other replicate.

**Reusing the health model's own data.** The bootstrap here resamples monitors, not people. Uncertainty in the health outcome is captured by each replicate's own standard errors, and the percentile interval across replicates captures exposure uncertainty. Resampling both requires a nested design and considerably more computation.

**Computational cost that forces shortcuts.** Five hundred replicates of a full land-use regression
refit plus a health model can run for hours. The tempting economy is to rebuild the surface less
often than the health model, reusing one surface across several replicates. That halves the runtime
and removes most of what the bootstrap was measuring. If the budget is genuinely binding, reduce the
replicate count and report it rather than reducing what each replicate does.

**Intervals that are asymmetric.** Percentile intervals from a bootstrap of a nonlinear pipeline are
frequently asymmetric around the point estimate, and that asymmetry is information rather than an
artefact to be tidied away. Report the percentile bounds as they come out; forcing a symmetric
interval by doubling a standard deviation discards the shape the resampling revealed.

**Confusing this interval with a model-form interval.** The bootstrap describes uncertainty given the chosen model family. It cannot tell you that land-use regression was the wrong choice. That question needs a comparison across families, reported separately.

```text
INFO exposure.boot bootstrap over 58 sites in 22 blocks of 60000 m
WARNING exposure.boot 71/500 replicates failed — the interval rests on a biased subset of resamples
INFO exposure.boot block bootstrap: beta=0.01042 95% CI [0.00188, 0.01903] from 429 replicates
```

The failure count earns its place in the report because failed replicates are not a random subset of the resamples:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of bootstrap estimates with the failed replicates concentrated in the tails" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Failed Replicates Come From the Tails</title>
  <desc>A distribution of effect estimates across bootstrap replicates. The successfully fitted replicates form the central body. Replicates that could not be fitted are shown as a separate shaded region concentrated at both extremes, because a resample missing every site in a region is both the most likely to fail and the most likely to produce an extreme estimate. An interval computed from the successful replicates alone is therefore narrower than the true bootstrap interval.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Dropping failures quietly trims the tails of the interval</text>
  <line x1="80" y1="210" x2="660" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M190,210 C250,208 300,80 370,76 C440,80 490,208 550,210 Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="370" y="66" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fitted replicates</text>
  <rect x="100" y="176" width="80" height="34" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
  <rect x="560" y="182" width="80" height="28" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="140" y="166" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">failed</text>
  <text x="600" y="172" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">failed</text>
  <line x1="214" y1="210" x2="214" y2="120" stroke="currentColor" stroke-width="1.3" opacity="0.6" stroke-dasharray="4 3"/>
  <line x1="526" y1="210" x2="526" y2="120" stroke="currentColor" stroke-width="1.3" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="370" y="132" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">interval from survivors only</text>
  <text x="370" y="236" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">effect estimate across replicates</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">report the failure count with the interval</text>
</svg>

## Compliance Notes

Record the resampling unit and block size with the reasoning behind it, the replicate count and seed, the surface-building function and confirmation that all data-dependent steps ran inside the loop, the number of failed replicates with their cause, and the resulting interval alongside the naive one.

State the design in the methods with enough specificity that a reader can tell which sources of uncertainty the interval includes. "Bootstrapped confidence interval" is not sufficient — a site-level bootstrap around a fixed model and a block bootstrap around a full refit differ by a factor that routinely exceeds two, and they answer different questions. Where replicates failed, report the count; an interval computed from the resamples that happened to be fittable is not the interval the method promises.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Bootstrap an Exposure Surface to Obtain an Honest Confidence Interval",
  "description": "Resample spatial blocks of monitors, rebuild the entire exposure model inside every replicate, and pool the effect estimates into an interval that includes exposure uncertainty.",
  "step": [
    { "@type": "HowToStep", "name": "Choose a spatial block size", "text": "Set the block size from the distance over which monitor values correlate, so replicates can lose whole regions the way a real network can." },
    { "@type": "HowToStep", "name": "Put the whole pipeline in the loop", "text": "Give the bootstrap a surface-building function that performs its own variable selection, tuning and fitting, so no data-dependent choice is carried in from outside." },
    { "@type": "HowToStep", "name": "Resample blocks with replacement", "text": "Draw blocks rather than individual sites, and handle duplicated sites inside the surface builder rather than letting replicates fail." },
    { "@type": "HowToStep", "name": "Refit the health model per replicate", "text": "Assign exposures from each rebuilt surface and record the effect estimate, accumulating the distribution across replicates." },
    { "@type": "HowToStep", "name": "Count the failures", "text": "Report how many replicates could not be fitted, since those are disproportionately the extreme ones and their absence narrows the interval." },
    { "@type": "HowToStep", "name": "Label the interval precisely", "text": "State the resampling unit, block size, replicate count and what was refitted, so a reader knows which sources of uncertainty the interval covers." }
  ]
}
</script>

## Related Topics

- [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) — the parent guide and the corrections available when a variance does exist.
- [Avoiding Overfitting in Land-Use Regression Variable Selection](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/avoiding-overfitting-in-lur-variable-selection/) — why the selection must run inside every replicate.
- [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/) — the blocked design this bootstrap borrows its geometry from.
