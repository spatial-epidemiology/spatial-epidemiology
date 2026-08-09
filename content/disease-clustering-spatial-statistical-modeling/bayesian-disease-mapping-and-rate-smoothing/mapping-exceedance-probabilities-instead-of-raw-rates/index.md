---
title: "Mapping Exceedance Probabilities Instead of Raw Rates"
description: "Why a posterior mean map hides its own uncertainty, how to compute and threshold exceedance probabilities, and how to choose a policy-relevant threshold before seeing the map."
slug: "mapping-exceedance-probabilities-instead-of-raw-rates"
type: "article"
breadcrumb: "Exceedance Probabilities"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Mapping Exceedance Probabilities Instead of Raw Rates

A map of posterior mean relative risks looks like a map of measured quantities and is not. Two counties shaded identically may have wildly different certainty behind them, and the reader has no way to tell. This guide, part of [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/), covers publishing exceedance probabilities instead — a quantity that carries the uncertainty inside the value being mapped.

## Problem Context & Constraints

An exceedance probability is $\Pr(\theta_i > c \mid y)$: the posterior probability that area $i$'s relative risk exceeds a stated threshold $c$. It is computed directly from the posterior draws, it is bounded between zero and one, and it answers the question a decision-maker actually has — how confident are we that this area is above the level that would trigger action.

Its advantage over the posterior mean is that certainty and magnitude are combined rather than separated. A county with a mean relative risk of 1.6 estimated from twelve cases and one with the same mean from six hundred cases receive very different exceedance probabilities, and on the map they look different, as they should.

Two constraints attach. The threshold $c$ **must be chosen for a reason**, not set to 1.0 by default: exceeding the study average is rarely the decision boundary, and the choice of $c$ changes which areas the map highlights more than the model does. And the resulting probabilities are **posterior probabilities under a model**, so they inherit every assumption in the expected counts and the priors — they are not p-values and must not be described as significance.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two counties with the same posterior mean relative risk but very different posterior spread, giving very different exceedance probabilities" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Same Mean, Different Certainty, Different Map</title>
  <desc>Two posterior distributions for relative risk, both centred at 1.6. The first, from a county with twelve expected cases, is wide and spills well below the threshold of 1.5, giving an exceedance probability of 0.58. The second, from a county with six hundred expected cases, is narrow and sits almost entirely above the threshold, giving 0.99. A posterior mean map shades both identically; an exceedance map does not.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Identical shading on a mean map, very different evidence</text>
  <rect x="329" y="52" width="1.6" height="176" fill="currentColor" opacity="0.6"/>
  <text x="338" y="66" font-size="9.5" font-weight="700" fill="currentColor">threshold c = 1.5</text>
  <path d="M70,140 C130,138 180,96 260,74 C300,64 350,64 400,74 C470,90 530,132 600,139 L600,142 L70,142 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="80" y="86" font-size="10" font-weight="700" fill="currentColor">12 expected cases</text>
  <text x="80" y="102" font-size="9.5" fill="currentColor" opacity="0.8">posterior mean RR 1.6</text>
  <text x="80" y="118" font-size="9.5" font-weight="700" fill="currentColor">P(RR &gt; 1.5) = 0.58</text>
  <path d="M300,226 C324,224 340,196 356,176 C368,162 382,162 394,176 C412,198 428,224 452,226 L452,228 L300,228 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2" opacity="0.9"/>
  <text x="470" y="180" font-size="10" font-weight="700" fill="currentColor">600 expected cases</text>
  <text x="470" y="196" font-size="9.5" fill="currentColor" opacity="0.8">posterior mean RR 1.6</text>
  <text x="470" y="212" font-size="9.5" font-weight="700" fill="currentColor">P(RR &gt; 1.5) = 0.99</text>
  <rect x="70" y="240" width="530" height="1.4" fill="currentColor" opacity="0.5"/>
  <text x="70" y="258" font-size="9" fill="currentColor" opacity="0.7">RR 0.5</text>
  <text x="335" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1.5</text>
  <text x="600" y="258" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">3.0</text>
  <text x="350" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The exceedance map separates them; the posterior-mean map cannot</text>
</svg>

## Prerequisites

- A fitted posterior with draws retained per area — from the BYM2 fit in [Fitting a BYM2 Model for County Disease Mapping](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/) or any comparable model
- A threshold $c$ justified from policy, guideline or a pre-registered analysis plan
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2, `arviz` 0.19.0

The three-class presentation is a deliberate restriction, and its effect on the map is the reason for it:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same exceedance surface rendered two ways. A continuous probability ramp shades every area on a smooth scale and invites a reader to distinguish 0.62 from 0.71, a dis" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>A Continuous Ramp Against Three Classes</title>
  <desc>The same exceedance surface rendered two ways. A continuous probability ramp shades every area on a smooth scale and invites a reader to distinguish 0.62 from 0.71, a distinction the posterior does not support. A three-class rendering shows above, below and unresolved, and the unresolved class occupies a third of the map, which is an honest statement of what the evidence establishes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same posterior, two honesty levels</text>
  <text x="176" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">continuous ramp</text>
  <text x="524" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">three classes</text>
  <rect x="40" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="108" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="176" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="244" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="108" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="176" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="244" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="40" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="108" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="176" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="244" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="388" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="456" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="524" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="592" y="62" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="388" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="456" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="524" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="592" y="110" width="68" height="48" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <rect x="388" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="456" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="524" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="592" y="158" width="68" height="48" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>
  <text x="176" y="228" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">invites distinctions the posterior cannot support</text>
  <text x="524" y="228" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">above &#183; unresolved &#183; below</text>
</svg>

## Step-by-Step Solution

```python
# Exceedance probabilities and decision-threshold mapping from posterior draws.
# Pinned: numpy==1.26.4, pandas==2.2.2, arviz==0.19.0
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("bayes.exceed")


def exceedance(draws: np.ndarray, c: float) -> np.ndarray:
    """Posterior P(RR > c) per area. `draws` is (n_draws, n_areas) of relative risk."""
    if draws.ndim != 2:
        raise ValueError("draws must be (n_draws, n_areas)")
    p = (draws > c).mean(axis=0)
    log.info("threshold %.2f: median P=%.3f, %d areas above 0.95, %d below 0.05",
             c, float(np.median(p)), int((p > 0.95).sum()), int((p < 0.05).sum()))
    return p


def exceedance_table(draws: np.ndarray, area_ids, thresholds=(1.0, 1.25, 1.5, 2.0)) -> pd.DataFrame:
    """One column per threshold, so the reader can see how the map depends on c."""
    out = pd.DataFrame({"area_id": area_ids})
    out["rr_mean"] = draws.mean(axis=0)
    lo, hi = np.percentile(draws, [2.5, 97.5], axis=0)
    out["rr_lo"], out["rr_hi"] = lo, hi
    for c in thresholds:
        out[f"p_gt_{c:g}"] = exceedance(draws, c)
    return out


def decision_classes(p: np.ndarray, upper: float = 0.95, lower: float = 0.05) -> np.ndarray:
    """Three classes, not a continuous ramp.

    A continuous probability ramp invites a reader to distinguish 0.62 from 0.68,
    which the posterior does not support. Three classes state exactly what the
    evidence supports: above, below, or not resolved."""
    cls = np.full(len(p), "unresolved", dtype=object)
    cls[p >= upper] = "above"
    cls[p <= lower] = "below"
    counts = pd.Series(cls).value_counts().to_dict()
    log.info("decision classes: %s", counts)
    return cls
```

Publishing three classes rather than a continuous probability surface is a deliberate restriction. An exceedance probability of 0.62 and one of 0.71 are not meaningfully different for any decision, and a smooth colour ramp encourages exactly that comparison. The three-class map says what the posterior can support and no more.

## Validation & Edge Cases

**1. Show the threshold sensitivity.** The set of areas classed "above" changes with $c$, and a reader is entitled to see how much:

```text
INFO threshold 1.00: median P=0.512, 41 areas above 0.95, 38 below 0.05
INFO threshold 1.25: median P=0.271, 22 areas above 0.95, 96 below 0.05
INFO threshold 1.50: median P=0.118, 9 areas above 0.95, 168 below 0.05
INFO threshold 2.00: median P=0.021, 2 areas above 0.95, 231 below 0.05
INFO decision classes: {'unresolved': 77, 'below': 168, 'above': 9}
```

**2. Report the unresolved class prominently.** In the run above, 77 of 254 counties are unresolved at $c = 1.5$. That is the honest headline: nearly a third of the map cannot be classified either way, and a two-colour map would have assigned every one of them to a side.

**3. Do not choose $c$ after seeing the exceedance table.** The threshold is a policy quantity — a guideline level, a statutory trigger, a pre-registered effect size — and selecting it to produce a satisfying number of flagged areas is the same failure as tuning a smoothing parameter to sharpen a feature.

**4. Check the posterior is adequate for tail probabilities.** An exceedance probability of 0.99 estimated from 400 effective draws has a standard error of about 0.005, which is fine; one of 0.999 does not have four significant figures of support. Report probabilities to two decimal places and no more.

**5. Never describe exceedance probabilities as significance.** They are posterior probabilities conditional on the model. The distinction matters most in exactly the reporting context where it is most likely to be lost.

**6. Consider a two-sided presentation.** Public health decisions are sometimes about identifying
unusually *low* areas — under-screened populations, under-reported conditions — and the same
machinery answers that question with the inequality reversed. Publishing both tails, with the
unresolved middle, gives a three-class map in each direction and often reveals that the low tail is
better resolved than the high one, because a deficit against a large expectation is easier to
establish than an excess against a small one.

**7. Report how many areas moved class between releases.** For a series, the count of areas that
changed from unresolved to above, or above to unresolved, is a compact summary of what the new
period added. It is far more informative than a difference map of posterior means, which is
dominated by sampling noise in exactly the sparse areas the exceedance treatment was chosen to
handle.

**8. Do not aggregate exceedance probabilities.** The probability that a region contains at least
one elevated area is not the average of its areas' exceedance probabilities, and computing it
requires the joint posterior rather than the marginals. Where a regional statement is needed,
compute it from the draws directly.

**9. Keep the colour scheme diverging around the unresolved class.** A sequential ramp implies an
ordering from low to high, but the three classes are not a single ordered scale — "below" and
"above" are opposite findings and "unresolved" is an absence of finding, not a middle value. A
diverging scheme with a neutral centre reads correctly at a glance, and it stops a reader
interpreting the unresolved class as moderate risk.

The class sizes across thresholds are the table a reader needs in order to judge how much the choice of threshold decided:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Class composition of 254 counties at four thresholds. At a relative risk threshold of 1.0, 41 counties are above, 175 unresolved and 38 below. At 1.25, 22 are above, 136 " style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>How the Three Classes Shift With the Threshold</title>
  <desc>Class composition of 254 counties at four thresholds. At a relative risk threshold of 1.0, 41 counties are above, 175 unresolved and 38 below. At 1.25, 22 are above, 136 unresolved and 96 below. At 1.5, 9 are above, 77 unresolved and 168 below. At 2.0, 2 are above, 21 unresolved and 231 below. The unresolved class shrinks as the threshold rises because a large deficit is easier to establish than a large excess.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Class composition at four thresholds</text>
  <text x="16" y="76" font-size="10" font-weight="700" fill="currentColor">c = 1.0</text>
  <rect x="90" y="56" width="88" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="134" y="76" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">41</text>
  <rect x="178" y="56" width="376" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="366" y="76" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">175 unresolved</text>
  <rect x="554" y="56" width="82" height="30" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/><text x="595" y="76" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">38</text>
  <text x="16" y="126" font-size="10" font-weight="700" fill="currentColor">c = 1.25</text>
  <rect x="90" y="106" width="47" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="113" y="126" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">22</text>
  <rect x="137" y="106" width="292" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="283" y="126" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">136 unresolved</text>
  <rect x="429" y="106" width="207" height="30" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/><text x="532" y="126" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">96</text>
  <text x="16" y="176" font-size="10" font-weight="700" fill="currentColor">c = 1.5</text>
  <rect x="90" y="156" width="20" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="100" y="176" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">9</text>
  <rect x="110" y="156" width="165" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="192" y="176" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">77 unresolved</text>
  <rect x="275" y="156" width="361" height="30" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/><text x="455" y="176" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">168</text>
  <text x="16" y="226" font-size="10" font-weight="700" fill="currentColor">c = 2.0</text>
  <rect x="90" y="206" width="6" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/>
  <rect x="96" y="206" width="45" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="118" y="226" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">21</text>
  <rect x="141" y="206" width="495" height="30" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/><text x="388" y="226" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">231 below</text>
</svg>

## Compliance Notes

- **Publish the threshold and its source** in the legend, not the methods appendix. A map of $\Pr(\text{RR} > 1.5)$ is uninterpretable without knowing why 1.5.
- **Keep the posterior draws**, or at least the per-area quantiles, so exceedance at another threshold can be computed later without refitting.
- **State the model** on the map. Exceedance probabilities inherit every assumption in the expected counts, the priors and the neighbour graph.
- **Apply disclosure review to the classification**, since an "above" class on a small-population area is an assertion about a small group of people even though no count is shown.

## Related Topics

- [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/) — the parent guide and the reason posterior means need this treatment.
- [Fitting a BYM2 Model for County Disease Mapping](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/) — where the posterior draws come from.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — the frequentist alternative, and the one whose p-values these probabilities are most often confused with.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Map exceedance probabilities instead of raw rates",
  "description": "Compute posterior exceedance probabilities from a fitted disease-mapping model, classify areas into above, below and unresolved, and publish the threshold and its justification.",
  "step": [
    { "@type": "HowToStep", "name": "Choose the threshold from policy", "text": "Select the relative-risk threshold from a guideline, statutory trigger or pre-registered plan before computing anything, and record its source." },
    { "@type": "HowToStep", "name": "Compute exceedance from the draws", "text": "For each area, take the proportion of posterior draws whose relative risk exceeds the threshold, reporting to two decimal places." },
    { "@type": "HowToStep", "name": "Produce a threshold sensitivity table", "text": "Repeat the calculation at several thresholds so a reader can see how the flagged set depends on the choice." },
    { "@type": "HowToStep", "name": "Classify into three states", "text": "Map above, below and unresolved rather than a continuous probability ramp, and report the size of the unresolved class prominently." },
    { "@type": "HowToStep", "name": "Publish with the model and threshold", "text": "State the threshold, its source and the underlying model in the legend, and retain the posterior draws so other thresholds can be evaluated without refitting." }
  ]
}
</script>
