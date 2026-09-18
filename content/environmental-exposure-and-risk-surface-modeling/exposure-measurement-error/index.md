---
title: "Exposure Measurement Error & Uncertainty"
description: "A predicted exposure used as if it were measured biases the health effect estimate. Distinguishing classical from Berkson error, quantifying attenuation, and carrying prediction variance into the model through imputation or regression calibration."
slug: "exposure-measurement-error"
type: "topic"
breadcrumb: "Measurement Error"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Exposure Measurement Error & Uncertainty

This guide is part of the [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) section. Everything upstream of it produces a *predicted* exposure. This page is about what happens when that prediction is handed to a health model as though it were a measurement, and what to do instead.

## Concept & Epidemiological Alignment

Let $X$ be the true personal exposure and $Z$ the value your pipeline assigned. The relationship between them determines what happens to the estimated health effect, and there are two canonical structures with opposite consequences.

**Classical error** has $Z = X + U$, where the assigned value scatters around the truth with independent noise. This is what a monitor reading with instrument error looks like, and what an address-level assignment from a noisy surface approximates. Its effect on a linear model is attenuation: the estimated slope shrinks toward zero by roughly the reliability ratio $\sigma^2_X / (\sigma^2_X + \sigma^2_U)$. A surface where a third of the assigned variance is error will shrink a true effect by about a third.

**Berkson error** has $X = Z + U$, where the true values scatter around the assigned one. This is what area-level assignment produces: everyone in a tract receives the tract mean, and their individual exposures vary around it. Its effect on a linear model is different and much friendlier — the slope estimate stays approximately unbiased, but the standard error grows, so the study loses precision rather than validity.

Most real exposure pipelines produce a mixture. A kriged surface assigned to a rooftop geocode is mostly classical, because the prediction error is independent noise around the truth at that point. A kriged surface averaged over a tract and assigned to everyone in it adds a Berkson component on top. Which dominates determines whether the honest correction is to inflate the effect estimate or only its interval.

Two further structures deserve naming because they break the friendly result. **Differential error** — assignment quality that differs between cases and non-cases — biases in an unpredictable direction and is a validity problem rather than a precision one. It arises whenever geocode quality correlates with the outcome, which it frequently does through rurality. **Spatially correlated error** — neighbouring people sharing the same prediction error because they share the same surface neighbourhood — inflates effective sample size if ignored, producing intervals that are too narrow.

## Error Structures and Their Consequences

| Structure | Where it comes from | Effect on the estimate | Effect on the interval | Correction |
|---|---|---|---|---|
| Classical | Point assignment from a noisy surface | Attenuates toward null | Slightly narrow | Regression calibration, SIMEX |
| Berkson | Area-level or buffer-mean assignment | Approximately unbiased | Widens | Multiple imputation from the predictive distribution |
| Differential | Geocode quality related to outcome | Bias of unknown direction | Unreliable | Restrict, or model the mechanism |
| Spatially correlated | Shared surface neighbourhood | Usually mild | Too narrow | Cluster-robust or spatial standard errors |
| Mixed, most common | Real pipelines | Attenuation, magnitude uncertain | Too narrow | Simulation from the full pipeline |

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Classical and Berkson error compared by how the true and assigned exposures scatter and what each does to the fitted slope" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Classical and Berkson Error Do Opposite Things</title>
  <desc>Two scatter panels of true exposure against assigned exposure. In the classical panel the assigned values scatter horizontally around each true value, so regressing the outcome on the assigned value flattens the fitted line and the estimated effect shrinks toward zero. In the Berkson panel the true values scatter vertically around each assigned value, which are discrete because everyone in an area shares one, so the fitted line keeps its slope while the residual spread grows and the confidence interval widens. The identity line is drawn in both panels for reference.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Which way the scatter runs decides whether your estimate or your interval suffers</text>
  <rect x="26" y="44" width="350" height="234" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="201" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Classical: assigned scatters around true</text>
  <line x1="70" y1="254" x2="70" y2="84" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="70" y1="254" x2="352" y2="254" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="70" y1="254" x2="330" y2="94" stroke="currentColor" stroke-width="1.3" opacity="0.4" stroke-dasharray="5 3"/>
  <circle cx="118" cy="226" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="166" cy="228" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="142" cy="196" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="214" cy="192" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="186" cy="164" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="258" cy="160" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="226" cy="132" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="300" cy="128" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="272" cy="104" r="3" fill="currentColor" opacity="0.7"/>
  <path d="M86,238 L336,124" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="201" y="276" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fitted slope flattens — effect shrinks</text>
  <rect x="404" y="44" width="350" height="234" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="579" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Berkson: true scatters around assigned</text>
  <line x1="448" y1="254" x2="448" y2="84" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="448" y1="254" x2="730" y2="254" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="448" y1="254" x2="708" y2="94" stroke="currentColor" stroke-width="1.3" opacity="0.4" stroke-dasharray="5 3"/>
  <circle cx="504" cy="234" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="504" cy="206" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="504" cy="182" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="588" cy="186" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="588" cy="160" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="588" cy="134" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="672" cy="142" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="672" cy="116" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="672" cy="92" r="3" fill="currentColor" opacity="0.7"/>
  <path d="M464,244 L714,98" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="579" y="276" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">slope holds — interval widens</text>
</svg>

## Spatial Data Prerequisites

- **A prediction variance** for every assigned exposure, from the surface itself where the method supplies one.
- **A validation set**, ideally a subset with a better exposure measure — personal monitoring, a denser local network, a rooftop geocode where most are coarser.
- **Assignment metadata per record:** the method used and the positional error assumed, from [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/).
- **The surface's own cross-validated error**, from the design in [Cross-Validating an Exposure Surface With Held-Out Monitors](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/cross-validating-an-exposure-surface-with-held-out-monitors/).
- **A coordinate reference system** is not needed here — this topic operates on the assigned table, not on geometry — but the spatial structure of the error is, so retain an area identifier for clustering.

## Production Implementation

The routine below quantifies the attenuation implied by a known error variance and implements two corrections: regression calibration for classical error, and multiple imputation from the predictive distribution for the Berkson and mixed cases.

```python
# Attenuation diagnostics and two corrections for exposure measurement error.
# Pinned: numpy==1.26.4, pandas==2.2.2, statsmodels==0.14.2
import logging

import numpy as np
import pandas as pd
import statsmodels.api as sm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.error")

SEED = 20260918


def reliability_ratio(assigned: np.ndarray, error_var: np.ndarray | float) -> float:
    """Share of assigned-exposure variance that is signal rather than error.

    Under classical error the naive slope is attenuated by roughly this factor,
    so dividing the naive estimate by it gives a first-order correction.
    """
    var_z = float(np.nanvar(assigned, ddof=1))
    var_u = float(np.nanmean(error_var)) if np.ndim(error_var) else float(error_var)
    var_x = max(var_z - var_u, 1e-12)
    lam = var_x / (var_x + var_u)
    log.info("var(assigned)=%.4f var(error)=%.4f reliability=%.3f "
             "=> naive slope attenuated to ~%.0f%% of the truth",
             var_z, var_u, lam, 100.0 * lam)
    return lam


def regression_calibration(df: pd.DataFrame, outcome: str, exposure: str,
                           error_var_col: str, covariates: list[str]) -> dict:
    """First-order classical-error correction: divide the slope by the reliability."""
    d = df.dropna(subset=[outcome, exposure, error_var_col] + covariates)
    X = sm.add_constant(d[[exposure] + covariates])
    naive = sm.OLS(d[outcome], X).fit()
    lam = reliability_ratio(d[exposure].to_numpy(), d[error_var_col].to_numpy())
    beta = float(naive.params[exposure]) / lam
    se = float(naive.bse[exposure]) / lam       # first-order; ignores uncertainty in lam
    log.info("naive beta=%.4f corrected beta=%.4f (reliability=%.3f)",
             float(naive.params[exposure]), beta, lam)
    return {"naive_beta": float(naive.params[exposure]),
            "naive_se": float(naive.bse[exposure]),
            "corrected_beta": beta, "corrected_se": se, "reliability": lam,
            "n": int(len(d))}


def imputation_correction(df: pd.DataFrame, outcome: str, exposure: str,
                          error_var_col: str, covariates: list[str],
                          n_draws: int = 50, seed: int = SEED) -> dict:
    """Draw plausible exposures from the predictive distribution and pool."""
    rng = np.random.default_rng(seed)
    d = df.dropna(subset=[outcome, exposure, error_var_col] + covariates)
    sd = np.sqrt(np.clip(d[error_var_col].to_numpy(float), 0, None))
    betas, vars_ = [], []
    for _ in range(n_draws):
        z = d[exposure].to_numpy(float) + rng.normal(0.0, sd)
        X = sm.add_constant(pd.DataFrame({exposure: z, **{c: d[c] for c in covariates}}))
        fit = sm.OLS(d[outcome].to_numpy(float), X).fit()
        betas.append(float(fit.params[exposure]))
        vars_.append(float(fit.bse[exposure]) ** 2)
    b = float(np.mean(betas))
    within = float(np.mean(vars_))
    between = float(np.var(betas, ddof=1))
    # Rubin's rules: the between-draw variance is the exposure uncertainty.
    total = within + (1.0 + 1.0 / n_draws) * between
    log.info("imputation beta=%.4f se=%.4f (within=%.5f between=%.5f draws=%d)",
             b, np.sqrt(total), within, between, n_draws)
    return {"beta": b, "se": float(np.sqrt(total)), "within_var": within,
            "between_var": between, "n_draws": n_draws, "n": int(len(d))}
```

The reliability ratio is worth computing even when no correction will be applied, because it converts an abstract concern into a number. A surface whose cross-validated error variance is half the variance of the assigned exposures has a reliability near 0.5, which means the naive estimate is roughly half the true one — a difference that changes whether a finding is reported as substantial or marginal.

The imputation correction is the more honest of the two for real pipelines, because the between-draw variance it produces is an actual propagation of exposure uncertainty rather than a first-order algebraic adjustment. Its assumption is that the predictive distribution is correctly specified, which for a kriged surface with a fitted variance is reasonable and for a land-use regression with no variance at all is impossible — one more reason to prefer methods that return an uncertainty.

## Parameter Selection & Tuning

**Which error variance to use.** The kriging variance describes prediction error at a point; it does not include the error from assigning a residential value to a person who spends eight hours elsewhere. A defensible total combines the surface's cross-validated error with an allowance for the residential proxy, and the allowance should be stated rather than omitted because it is hard to estimate.

**Number of imputation draws.** Fifty is generally sufficient for a stable pooled standard error; the between-draw variance is estimated from that many values, so twenty is too few when the exposure uncertainty is large.

**Whether to correct at all.** A correction that multiplies the estimate by two also multiplies any residual confounding by two. Where the study's main threat is confounding rather than measurement error, reporting the naive estimate with the reliability ratio stated may be more useful than a corrected number that invites over-interpretation.

**Clustering for spatially correlated error.** Where many subjects share a surface neighbourhood, standard errors should be clustered on an area identifier or computed with a spatial correction, following the diagnostics in [Diagnosing Spatial Autocorrelation in Regression Residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/).

**Non-linear models.** The attenuation results above are exact for linear models and approximate for logistic and Poisson ones. For a rare outcome the approximation is usually adequate; for a strong effect it is not, and simulation is the reliable route.

## Edge Cases & Failure Modes

**No variance available.** Land-use regression, inverse distance weighting and proximity metrics supply no per-location uncertainty. The options are to derive one from held-out validation error, treat the error as a fixed fraction with a stated sensitivity range, or acknowledge that no correction is possible.

**Error correlated with the exposure itself.** Surfaces are typically least accurate where concentrations are highest, because those places are near sources with steep gradients. That makes the error heteroscedastic, and a single reliability ratio understates the problem at the top of the exposure range where the dose-response matters most.

**Correcting the wrong direction.** Applying a classical-error correction to a Berkson-dominated assignment inflates an estimate that was already unbiased. Diagnose the structure before correcting: if everyone in an area shares a value, the dominant structure is Berkson.

**Validation sets that are not representative.** A subset with personal monitoring is usually volunteers, who differ. Use it to characterise the error structure, not to calibrate a correction factor applied to everyone, unless the representativeness can be argued.

**Reporting only the corrected number.** The naive estimate, the reliability ratio and the corrected estimate belong together. A corrected figure alone hides a large and assumption-laden adjustment.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The naive estimate, the regression-calibrated estimate and the imputation estimate with their intervals" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Report All Three, Not Just the One You Prefer</title>
  <desc>Three effect estimates with confidence intervals from the same data. The naive estimate using the assigned exposure directly is the smallest, with the narrowest interval. The regression-calibrated estimate is larger, scaled up by the inverse reliability ratio, with an interval scaled by the same factor. The multiple imputation estimate is similar in magnitude but has a visibly wider interval because the between-draw variance from the exposure uncertainty has entered the standard error. A note states that the widest interval is the one that has accounted for the most, not the weakest result.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The correction moves the estimate and the interval, and both matter</text>
  <line x1="200" y1="54" x2="200" y2="226" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="6 4"/>
  <text x="200" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no effect</text>
  <text x="176" y="88" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">naive</text>
  <line x1="286" y1="84" x2="392" y2="84" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="339" cy="84" r="5" fill="currentColor"/>
  <text x="412" y="88" font-size="9" fill="currentColor" opacity="0.75">reliability 0.58</text>
  <text x="176" y="144" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">regression calibration</text>
  <line x1="348" y1="140" x2="534" y2="140" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="441" cy="140" r="5" fill="currentColor"/>
  <text x="554" y="144" font-size="9" fill="currentColor" opacity="0.75">scaled by 1/0.58</text>
  <text x="176" y="200" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">multiple imputation</text>
  <line x1="316" y1="196" x2="568" y2="196" stroke="currentColor" stroke-width="2.4" opacity="0.95"/>
  <circle cx="436" cy="196" r="5.5" fill="currentColor"/>
  <text x="588" y="200" font-size="9" fill="currentColor" opacity="0.75">50 draws</text>
  <text x="360" y="274" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">The widest interval has accounted for the most, not concluded the least</text>
</svg>

The reliability ratio converts all of this into one number that bounds how far a naive estimate could be from the truth:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Naive estimate as a share of the true effect plotted against the reliability ratio of the exposure" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>How Far a Naive Estimate Can Fall</title>
  <desc>Under classical error, the naive slope is the true slope multiplied by the reliability ratio, so the relationship is a straight diagonal line. At a reliability of ninety per cent the naive estimate retains ninety per cent of the true effect. At fifty per cent it retains half. At thirty per cent it retains under a third, enough to turn a meaningful effect into an apparent null. Three typical exposure pipelines are marked along the line to show where they usually fall.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Reliability is the share of the effect a naive estimate keeps</text>
  <line x1="90" y1="226" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="226" x2="650" y2="226" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,226 L650,56" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <circle cx="594" cy="73" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="586" y="94" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">dense network, rooftop geocodes</text>
  <circle cx="370" cy="141" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="382" y="160" font-size="9.5" font-weight="700" fill="currentColor">typical state kriging</text>
  <circle cx="258" cy="175" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="270" y="196" font-size="9.5" font-weight="700" fill="currentColor">sparse network, street-level geocodes</text>
  <text x="90" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="370" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.5</text>
  <text x="650" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1.0</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">reliability ratio of the assigned exposure</text>
  <text x="74" y="138" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 138)">share of true effect kept</text>
</svg>

## Compliance & Audit Controls

Record the error variance source and how it was derived, whether the dominant structure was judged classical, Berkson or mixed and on what evidence, the reliability ratio, the correction method with its parameters and seed, the naive and corrected estimates with intervals, and the clustering used for spatially correlated error.

Two reporting practices make the analysis defensible. State the assumed error structure explicitly in the methods, because a reader cannot evaluate a correction without it. And publish the naive estimate alongside the corrected one, so the size of the adjustment is visible. A study reporting only a corrected effect has combined a measurement and a modelling assumption into one number without showing the split.

## Production Implementation Checklist

- [ ] Prediction variance obtained for every assigned exposure, or its absence documented
- [ ] Surface cross-validated error incorporated into the assumed error variance
- [ ] Allowance for the residential proxy stated, even where it can only be approximated
- [ ] Dominant error structure diagnosed from the assignment method rather than assumed
- [ ] Reliability ratio computed and reported whether or not a correction is applied
- [ ] Correction method matched to the diagnosed structure, not applied by default
- [ ] Imputation draws sufficient for a stable between-draw variance, with a fixed seed
- [ ] Heteroscedastic error at high exposures checked rather than summarised by one ratio
- [ ] Differential error assessed by comparing assignment quality between cases and non-cases
- [ ] Standard errors clustered or spatially corrected where subjects share surface neighbourhoods
- [ ] Naive and corrected estimates reported together with the reliability ratio
- [ ] Error structure and correction assumptions stated in the methods text, not a supplement

## Frequently Asked Questions

**How do I know whether my error is classical or Berkson?**
Look at how the value was assigned. If each person got the surface value at their own location, the error is mostly classical — the assigned value scatters around their truth. If everyone in an area got the area's value, it is mostly Berkson — their truths scatter around the shared assignment. Buffer means sit between the two, and the buffer radius relative to the exposure's spatial scale determines where.

**Is it always right to correct for attenuation?**
No. Correction scales up the estimate and everything correlated with it, including uncontrolled confounding. Where confounding is the dominant threat, reporting the naive estimate with an explicit reliability ratio is often more informative than a corrected number that reads as more certain than it is.

**What if my exposure model gives no uncertainty at all?**
Derive one from held-out validation error — the cross-validated root mean squared error squared is a usable estimate of the error variance, though it describes an average rather than a per-location value. Failing that, run the analysis across a stated range of assumed reliabilities and report how the conclusion changes.

**Does measurement error explain a null result?**
It can, and the reliability ratio bounds how much. If reliability is 0.9, attenuation cannot turn a large effect into a null one; if it is 0.3, it easily can. Compute the number before attributing a null to anything.

**Why does the corrected interval get wider under imputation but not under regression calibration?**
Because they account for different things. The first-order calibration scales both estimate and standard error by the same factor and does not add the uncertainty of the exposure itself. Imputation samples the exposure repeatedly, so the variation between draws — the genuine uncertainty about what each person was exposed to — enters the pooled standard error.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Account for Exposure Measurement Error in a Health Effect Estimate",
  "description": "Diagnose whether assignment error is classical or Berkson, quantify attenuation with a reliability ratio, and carry exposure uncertainty into the model through calibration or multiple imputation.",
  "step": [
    { "@type": "HowToStep", "name": "Assemble the error variance", "text": "Combine the surface's cross-validated error with an explicit allowance for the residential proxy, using per-location prediction variance where the method supplies one." },
    { "@type": "HowToStep", "name": "Diagnose the structure", "text": "Judge the dominant error structure from how the value was assigned: point assignment is mostly classical, area assignment mostly Berkson, buffer means between them." },
    { "@type": "HowToStep", "name": "Compute the reliability ratio", "text": "Report the share of assigned-exposure variance that is signal, which bounds how much attenuation could be shrinking the estimate." },
    { "@type": "HowToStep", "name": "Apply a matched correction", "text": "Use regression calibration for classical error and multiple imputation from the predictive distribution for Berkson and mixed cases, never the reverse." },
    { "@type": "HowToStep", "name": "Check differential and correlated error", "text": "Compare assignment quality between cases and non-cases, and cluster or spatially correct standard errors where subjects share surface neighbourhoods." },
    { "@type": "HowToStep", "name": "Report naive and corrected together", "text": "Publish the naive estimate, the reliability ratio and the corrected estimate with its interval so the size and basis of the adjustment are visible." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "How do I know whether my exposure error is classical or Berkson?", "acceptedAnswer": { "@type": "Answer", "text": "Look at how the value was assigned. Per-location assignment gives mostly classical error, where the assigned value scatters around the individual truth. Area-level assignment gives mostly Berkson error, where individual truths scatter around a shared value. Buffer means fall between the two." } },
    { "@type": "Question", "name": "Is it always right to correct for attenuation?", "acceptedAnswer": { "@type": "Answer", "text": "No. Correction scales up the estimate and anything correlated with it, including uncontrolled confounding. Where confounding dominates, reporting the naive estimate with an explicit reliability ratio is often more informative than a corrected number." } },
    { "@type": "Question", "name": "What if my exposure model gives no uncertainty at all?", "acceptedAnswer": { "@type": "Answer", "text": "Derive one from held-out validation error, using the squared cross-validated root mean squared error as an average error variance, or run the analysis across a stated range of assumed reliabilities and report how the conclusion changes." } },
    { "@type": "Question", "name": "Can measurement error explain a null result?", "acceptedAnswer": { "@type": "Answer", "text": "It can, and the reliability ratio bounds how much. A reliability near nine tenths cannot turn a large effect into a null one, while a reliability near a third easily can, so compute the number before attributing a null to anything." } },
    { "@type": "Question", "name": "Why does multiple imputation widen the interval when regression calibration does not?", "acceptedAnswer": { "@type": "Answer", "text": "They account for different things. First-order calibration scales estimate and standard error by the same factor without adding exposure uncertainty, while imputation samples the exposure repeatedly so the between-draw variation enters the pooled standard error." } }
  ]
}
</script>

## Related Topics

- [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) — the parent section and the chain that produces the predicted exposure.
- [Propagating Kriging Variance Into Health Effect Estimates](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/propagating-kriging-variance-into-health-effect-estimates/) — the geostatistical case worked end to end.
- [Separating Berkson and Classical Error in Area Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/separating-berkson-and-classical-error-in-area-exposure/) — diagnosing a mixture rather than assuming one structure.
- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — where the error structure is actually decided.
