---
title: "Propagating Kriging Variance Into Health Effect Estimates"
description: "Kriging returns a prediction variance that almost every study discards. Carrying it into a rate model by conditional simulation, why independent per-point draws understate the uncertainty, and what the corrected interval actually changes."
slug: "propagating-kriging-variance-into-health-effect-estimates"
type: "howto"
breadcrumb: "Propagating Kriging Variance"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Propagating Kriging Variance Into Health Effect Estimates

This guide, part of [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/), takes the one input family that hands you an uncertainty for free — geostatistical prediction — and carries that uncertainty all the way into the health model instead of dropping it at the join.

## Problem Context & Constraints

Kriging produces $\hat{Z}(s)$ and $\sigma^2(s)$ at every location. The second quantity is discarded in the overwhelming majority of applied studies, which then report a confidence interval that describes sampling variation in the health outcome and nothing at all about how well the exposure was known. In a study area where half the population lives beyond the monitor network, that omission is not a rounding detail.

The naive fix is to add independent noise to each person's exposure, drawn with their own prediction standard deviation, and repeat. It is better than nothing and it understates the uncertainty, for a specific reason: kriging errors are *spatially correlated*. If the surface is too high in one county, it is too high for everyone in that county at once. Independent per-point draws let those errors cancel across the cohort, producing a between-draw variance far smaller than the truth. The effect estimate, which depends on contrasts across the study area, is sensitive to exactly the correlated component that independent draws destroy.

The correct instrument is **conditional simulation**: generate whole realisations of the exposure field that honour the observed monitor values and reproduce the fitted covariance. Each realisation is a plausible version of reality, complete with its spatial structure. Assign exposures from each realisation, fit the health model, and pool.

Two constraints follow. Conditional simulation is expensive on a fine grid, so it is usually run at the resolution the study actually uses rather than the surface's native one. And it requires a fitted covariance model, which means it is available for kriging and not for methods that return no variance.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Independent per-point noise compared with conditional simulation realisations across a study area" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Independent Noise Destroys the Structure That Matters</title>
  <desc>Two panels showing exposure error across a study area. In the independent-noise panel each location receives its own unrelated perturbation, so the errors form a speckled pattern that cancels when averaged across any group of people. In the conditional-simulation panel the error is spatially coherent, with whole regions shifted up or down together, because the realisation honours the fitted covariance. A note records that the health effect estimate depends on contrasts between regions, which the coherent error moves and the speckled error does not.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Kriging error is regional, not speckled — and the estimate cares about regions</text>
  <rect x="30" y="46" width="330" height="196" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="195" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Independent per-point noise</text>
  <rect x="54" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.3"/>
  <rect x="98" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.07"/>
  <rect x="142" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.24"/>
  <rect x="186" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.1"/>
  <rect x="230" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.28"/>
  <rect x="274" y="84" width="40" height="40" fill="currentColor" fill-opacity="0.09"/>
  <rect x="54" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.08"/>
  <rect x="98" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.29"/>
  <rect x="142" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.11"/>
  <rect x="186" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.31"/>
  <rect x="230" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.07"/>
  <rect x="274" y="128" width="40" height="40" fill="currentColor" fill-opacity="0.26"/>
  <rect x="54" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.27"/>
  <rect x="98" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.09"/>
  <rect x="142" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.3"/>
  <rect x="186" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.08"/>
  <rect x="230" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.25"/>
  <rect x="274" y="172" width="40" height="40" fill="currentColor" fill-opacity="0.12"/>
  <text x="195" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">errors cancel across any group</text>
  <rect x="420" y="46" width="330" height="196" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="585" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">One conditional realisation</text>
  <rect x="444" y="84" width="128" height="128" fill="currentColor" fill-opacity="0.3"/>
  <rect x="572" y="84" width="84" height="128" fill="currentColor" fill-opacity="0.17"/>
  <rect x="656" y="84" width="72" height="128" fill="currentColor" fill-opacity="0.07"/>
  <text x="508" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">too high here</text>
  <text x="692" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">too low</text>
  <text x="585" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">whole regions move together</text>
  <text x="390" y="272" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.8">Independent draws give a reassuringly narrow interval that is simply wrong</text>
  <text x="390" y="298" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Each realisation must honour the monitors and reproduce the fitted covariance</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `scipy` 1.13.1, `statsmodels` 0.14.2
- A fitted variogram with nugget, sill and range from [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/)
- Monitor sites with values, and the analysis locations — usually area centroids or population-weighted points
- A health model that can be refitted cheaply, since it will run once per realisation

## Step-by-Step Solution

Generate unconditional realisations from the covariance model, condition them on the observed monitors by kriging the simulated residuals, assign, refit and pool.

```python
# Conditional simulation of a kriged exposure field, propagated into a health model.
# Pinned: numpy==1.26.4, pandas==2.2.2, scipy==1.13.1, statsmodels==0.14.2
import logging

import numpy as np
import pandas as pd
import statsmodels.api as sm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.condsim")

SEED = 20260918


def exponential_cov(h: np.ndarray, nugget: float, sill: float, rng_m: float) -> np.ndarray:
    """Covariance implied by the fitted exponential semivariogram."""
    partial = sill - nugget
    c = partial * np.exp(-h / rng_m)
    c = np.where(h == 0.0, sill, c)
    return c


def conditional_realisations(sites_xy: np.ndarray, sites_z: np.ndarray,
                             target_xy: np.ndarray, krige_fn,
                             nugget: float, sill: float, rng_m: float,
                             n_real: int = 100, seed: int = SEED) -> np.ndarray:
    """Return an (n_real, n_target) array of plausible exposure fields.

    Method: simulate an UNCONDITIONAL field with the right covariance at both the
    sites and the targets, krige the simulated site values, and add the difference
    between the simulated field and its own kriging to the real kriged surface.
    The result honours the observed monitors exactly and carries the fitted
    spatial structure — which independent per-point noise does not.
    """
    rng = np.random.default_rng(seed)
    all_xy = np.vstack([sites_xy, target_xy])
    n_s = len(sites_xy)
    d = np.sqrt(((all_xy[:, None, :] - all_xy[None, :, :]) ** 2).sum(-1))
    C = exponential_cov(d, nugget, sill, rng_m)
    C[np.diag_indices_from(C)] += 1e-8 * sill          # numerical jitter
    L = np.linalg.cholesky(C)

    base, _ = krige_fn(sites_xy, sites_z, target_xy)    # the kriged surface itself
    out = np.empty((n_real, len(target_xy)), dtype=float)
    for r in range(n_real):
        field = L @ rng.standard_normal(len(all_xy))
        sim_at_sites, sim_at_targets = field[:n_s], field[n_s:]
        sim_krige, _ = krige_fn(sites_xy, sim_at_sites, target_xy)
        out[r] = base + (sim_at_targets - sim_krige)
    log.info("conditional simulation: %d realisations, %d targets, "
             "mean between-realisation sd=%.4f",
             n_real, len(target_xy), float(out.std(axis=0).mean()))
    return out


def pool_over_realisations(realisations: np.ndarray, health: pd.DataFrame,
                           target_index: np.ndarray, outcome: str,
                           covariates: list[str]) -> dict:
    """Fit the health model once per realisation and pool with Rubin's rules."""
    betas, vars_ = [], []
    for r in range(realisations.shape[0]):
        z = realisations[r][target_index]
        X = sm.add_constant(pd.DataFrame({"exposure": z,
                                          **{c: health[c].to_numpy() for c in covariates}}))
        fit = sm.OLS(health[outcome].to_numpy(float), X).fit()
        betas.append(float(fit.params["exposure"]))
        vars_.append(float(fit.bse["exposure"]) ** 2)
    m = realisations.shape[0]
    b = float(np.mean(betas))
    within = float(np.mean(vars_))
    between = float(np.var(betas, ddof=1))
    total = within + (1.0 + 1.0 / m) * between
    frac_exposure = (1.0 + 1.0 / m) * between / total
    log.info("pooled beta=%.5f se=%.5f; %.0f%% of the variance comes from "
             "exposure uncertainty", b, np.sqrt(total), 100.0 * frac_exposure)
    return {"beta": b, "se": float(np.sqrt(total)), "within_var": within,
            "between_var": between, "exposure_variance_share": frac_exposure,
            "n_realisations": m}
```

The conditioning step — adding the difference between a simulated field and the kriging of its own site values — is what makes each realisation pass exactly through the observed monitors while varying freely in between. Without it, the realisations would be unconstrained fields that ignore the data entirely.

The reported share of variance coming from exposure uncertainty is the number to lead with. A study where 5% of the standard error is exposure uncertainty can reasonably present the naive interval with a footnote; one where it is 40% cannot, and the difference is visible only if the propagation is done.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Between-realisation spread of the effect estimate compared for independent noise and conditional simulation" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>How Much the Interval Actually Widens</title>
  <desc>Two distributions of the effect estimate across draws. Under independent per-point noise the estimates cluster tightly around the naive value, because the added errors cancel across the cohort and the contrasts barely move. Under conditional simulation the distribution is much wider, because each realisation shifts whole regions together and therefore changes the exposure contrast the model is fitted to. The naive point estimate is marked and sits near the centre of both, showing that the correction is about the interval rather than the estimate.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Both are centred correctly; only one reports the right uncertainty</text>
  <line x1="80" y1="232" x2="660" y2="232" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="370" y1="232" x2="370" y2="56" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="5 3"/>
  <text x="378" y="52" font-size="9.5" font-weight="700" fill="currentColor">naive estimate</text>
  <path d="M290,232 C320,232 340,102 370,102 C400,102 420,232 450,232 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="262" y="122" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">independent noise</text>
  <path d="M150,232 C240,232 290,142 370,142 C450,142 500,232 590,232 Z" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="530" y="166" font-size="9.5" font-weight="700" fill="currentColor">conditional simulation</text>
  <text x="370" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">effect estimate across draws</text>
  <text x="360" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">The wide distribution is the honest one, and it is the one that decides whether the finding holds</text>
</svg>

## Validation & Edge Cases

**Realisations that do not reproduce the variogram.** Compute the empirical variogram of a few realisations and compare it with the fitted model. A mismatch means the covariance matrix or the conditioning step is wrong, and everything downstream inherits it.

**Cholesky failure on a large target set.** The covariance matrix is dense and its factorisation is cubic. Simulate on a coarser grid and sample the analysis locations from it, or use a sequential or spectral simulation method; do not silently drop to independent noise.

**Realisations at the wrong resolution.** Simulating at 1 km and assigning to addresses assumes exposure is constant within the cell, which reintroduces a Berkson component that the simulation does not represent. State the simulation resolution.

**Too few realisations.** The between-realisation variance is estimated from the realisation count. Below about fifty it is itself noisy; a hundred is a comfortable default for a study that will be published.

**A health model too slow to refit a hundred times.** Reduce the realisation count and report it, or fit on a summarised design. Do not substitute a single "mean plus variance" adjustment and describe it as propagation.

```text
INFO exposure.condsim conditional simulation: 100 realisations, 4218 targets, mean between-realisation sd=1.3402
INFO exposure.condsim pooled beta=0.01184 se=0.00412; 38% of the variance comes from exposure uncertainty
```

The verification step in that list compares each realisation's own variogram with the one it was simulated from, and a correct run looks like this:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Empirical variograms of several realisations scattered around the fitted model" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Realisations Should Reproduce the Model</title>
  <desc>The fitted exponential variogram drawn as a solid curve, with the empirical variograms of five conditional realisations drawn as thin lines around it. The realisations scatter on either side of the model and follow its shape, rising from the nugget and levelling at the sill near the fitted range. A realisation whose empirical variogram sat consistently above or below the model, or failed to level off, would indicate an error in the covariance matrix or the conditioning step.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Scatter around the model is correct; a systematic offset is a bug</text>
  <line x1="90" y1="226" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="226" x2="650" y2="226" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,194 C160,140 250,104 360,88 C460,78 560,74 645,73" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <path d="M90,190 C160,130 250,98 360,84 C460,76 560,70 645,68" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <path d="M90,198 C160,146 250,112 360,96 C460,86 560,82 645,80" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <path d="M90,192 C160,136 250,100 360,90 C460,82 560,78 645,76" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/>
  <path d="M90,196 C160,142 250,108 360,92 C460,80 560,76 645,74" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="520" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fitted model</text>
  <text x="520" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">five realisations</text>
  <text x="370" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">separation distance</text>
  <text x="74" y="138" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 138)">semivariance</text>
  <text x="370" y="268" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">check a handful before trusting a hundred</text>
</svg>

## Compliance Notes

Record the variogram parameters used for simulation, the simulation method, the resolution and target set, the realisation count and the seed, the health model specification, and the pooled estimate with its within- and between-realisation variance components and the exposure share of the total.

Report the exposure variance share wherever the effect estimate appears. It is the single most useful number this procedure produces: it tells a reader how much of the reported uncertainty comes from not knowing the exposure, which is information no conventionally reported interval contains. Where the share is large, it also tells the agency something actionable — that the cheapest route to a more precise finding is more monitors, not more cases.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Propagate Kriging Prediction Variance Into a Health Effect Estimate",
  "description": "Generate conditional simulations of the exposure field that honour the monitors and the fitted covariance, refit the health model on each, and pool so exposure uncertainty enters the interval.",
  "step": [
    { "@type": "HowToStep", "name": "Start from a fitted covariance", "text": "Take the nugget, sill and range from the variogram fitted for the kriged surface, since conditional simulation requires an explicit covariance model." },
    { "@type": "HowToStep", "name": "Simulate unconditional fields", "text": "Factor the covariance matrix over sites and targets together and draw correlated Gaussian fields, keeping the spatial structure that independent noise would destroy." },
    { "@type": "HowToStep", "name": "Condition on the monitors", "text": "Krige each simulated field's site values and add the difference between the simulated field and its own kriging to the real kriged surface." },
    { "@type": "HowToStep", "name": "Verify the realisations", "text": "Compute the empirical variogram of several realisations and confirm it reproduces the fitted model before using them." },
    { "@type": "HowToStep", "name": "Refit and pool", "text": "Fit the health model once per realisation and combine with Rubin's rules so the between-realisation variance enters the standard error." },
    { "@type": "HowToStep", "name": "Report the exposure share", "text": "Publish the fraction of total variance contributed by exposure uncertainty alongside the estimate, since it tells a reader and the agency what would improve the study." }
  ]
}
</script>

## Related Topics

- [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) — the parent guide on error structures and simpler corrections.
- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — producing the variogram and kriging variance this method consumes.
- [Bootstrapping Exposure Surfaces for Confidence Intervals](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/bootstrapping-exposure-surfaces-for-confidence-intervals/) — the resampling alternative when a covariance model is unavailable.
