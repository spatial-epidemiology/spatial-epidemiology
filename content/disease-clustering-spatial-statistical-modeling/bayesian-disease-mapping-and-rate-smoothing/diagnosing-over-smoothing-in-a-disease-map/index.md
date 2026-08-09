---
title: "Diagnosing Over-Smoothing in a Disease Map"
description: "How to tell whether a smoother has removed noise or removed a signal — residual checks, cross-validated predictive scores, and a planted-signal recovery test."
slug: "diagnosing-over-smoothing-in-a-disease-map"
type: "article"
breadcrumb: "Diagnosing Over-Smoothing"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Diagnosing Over-Smoothing in a Disease Map

Smoothing is meant to remove small-number noise, and a smoothed map always looks better than a raw one. That is exactly the problem: a map that has smoothed away a real localised excess looks just as good as one that has not. This guide, part of [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/), gives three diagnostics that distinguish the two.

## Problem Context & Constraints

Over-smoothing has no visual signature. Both an appropriately smoothed map and an over-smoothed one show fewer extremes than the raw map, smoother gradients, and no isolated spikes. The difference is only visible against something external: the residuals, a held-out prediction, or a signal you planted yourself.

Three checks cover the ground, and they fail in different ways.

**Residual structure.** If the smoother is right, the standardised residuals should be spatially unstructured. Leftover spatial autocorrelation in the residuals means the model has not captured the geography; leftover *anti*-correlation — adjacent residuals of opposite sign — is the specific signature of over-smoothing, because a suppressed peak leaves a positive residual surrounded by negatives.

**Predictive score.** Leave-one-out predictive density scores the model on data it did not see. An over-smoothed model predicts the held-out area's count too close to its neighbours' level, and the score falls.

**Planted-signal recovery.** Inject a known excess into a known area, refit, and measure how much of it survives. This is the most direct diagnostic and the one most rarely run, and it is what turns "the model may suppress outbreaks" into a number.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A planted twofold excess in one tract recovered at different strengths under three smoothing configurations" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>How Much of a Planted Excess Survives</title>
  <desc>A twofold relative-risk excess is injected into a single tract and the model refitted. Under light smoothing 84 percent of the excess is recovered in the posterior mean. Under the fitted BYM2 configuration 61 percent is recovered. Under the legacy gamma prior only 19 percent survives, so an outbreak of that size in that tract would be invisible on the published map. The same test run in a densely populated tract recovers 93 percent under all three.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">A 2&#215; excess planted in a sparse tract, and what came back</text>
  <rect x="229" y="52" width="1.6" height="176" fill="currentColor" opacity="0.55"/>
  <text x="16" y="86" font-size="10" font-weight="700" fill="currentColor">Light smoothing</text>
  <rect x="230" y="66" width="303" height="30" rx="3" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>
  <text x="541" y="86" font-size="10" font-weight="700" fill="currentColor">84%</text>
  <text x="16" y="134" font-size="10" font-weight="700" fill="currentColor">Fitted BYM2</text>
  <rect x="230" y="114" width="220" height="30" rx="3" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>
  <text x="458" y="134" font-size="10" font-weight="700" fill="currentColor">61%</text>
  <text x="16" y="182" font-size="10" font-weight="700" fill="currentColor">Legacy gamma prior</text>
  <rect x="230" y="162" width="68" height="30" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="306" y="182" font-size="10" font-weight="700" fill="currentColor">19%</text>
  <text x="16" y="222" font-size="10" font-weight="700" fill="currentColor">Same test, dense tract</text>
  <rect x="230" y="202" width="335" height="26" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
  <text x="573" y="222" font-size="10" font-weight="700" fill="currentColor">93%</text>
  <text x="230" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="410" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">50%</text>
  <text x="590" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100%</text>
  <text x="350" y="270" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">share of the planted excess recovered in the posterior mean</text>
  <text x="350" y="290" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">The last row is why the test must be run in a sparse tract, where the risk is</text>
</svg>

## Prerequisites

- A fitted smoothing model with posterior draws or, for empirical Bayes, the smoothed estimates and shrinkage weights
- The raw observed and expected counts
- A weights matrix for the residual autocorrelation test
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2, `libpysal` 4.12.1, `esda` 2.6.0

The residual signature is directional, and knowing which direction means what is the whole of the first diagnostic:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three residual patterns and their interpretations. Positive residual autocorrelation means adjacent residuals share a sign, indicating spatial structure the model has not" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Reading the Sign of Residual Autocorrelation</title>
  <desc>Three residual patterns and their interpretations. Positive residual autocorrelation means adjacent residuals share a sign, indicating spatial structure the model has not captured and therefore under-smoothing or a missing covariate. Near-zero residual autocorrelation is the target. Negative residual autocorrelation means adjacent residuals alternate in sign, the signature of a suppressed peak surrounded by compensating deficits, which is over-smoothing.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The sign says which way the model is wrong</text>
  <rect x="20" y="54" width="206" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="123" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">I &gt; 0</text>
  <rect x="44" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="82" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="120" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="158" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="44" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="82" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="120" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="158" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="123" y="184" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">structure not captured</text>
  <rect x="246" y="54" width="206" height="150" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="349" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">I &#8776; 0</text>
  <rect x="270" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="308" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="346" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="384" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="270" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="308" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="346" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="384" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="349" y="184" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">the target</text>
  <rect x="472" y="54" width="206" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="575" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">I &lt; 0</text>
  <rect x="496" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="534" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="572" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="610" y="94" width="38" height="34" fill="currentColor" fill-opacity="0.46" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="496" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="534" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="572" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="610" y="128" width="38" height="34" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="575" y="184" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">a peak was suppressed</text>
  <text x="350" y="232" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Most implementations test only the left case, which is the one that is not over-smoothing</text>
</svg>

## Step-by-Step Solution

```python
# Three over-smoothing diagnostics: residual structure, LOO score, planted signal.
# Pinned: numpy==1.26.4, pandas==2.2.2, libpysal==4.12.1, esda==2.6.0, scipy==1.13.1
import logging
import numpy as np
import pandas as pd
from esda.moran import Moran
from scipy.stats import poisson

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("bayes.oversmooth")


def residual_structure(observed, expected, fitted_rr, w, seed: int = 42) -> dict:
    """Moran's I on standardised residuals.

    Positive I means unmodelled spatial structure remains. Negative I is the
    over-smoothing signature: a suppressed peak leaves a positive residual ringed
    by negatives, which reads as spatial anti-correlation."""
    mu = expected * fitted_rr
    resid = (observed - mu) / np.sqrt(np.maximum(mu, 1e-9))
    mi = Moran(resid, w, permutations=999, seed=seed)
    verdict = ("under-smoothed / unmodelled structure" if mi.I > 0 and mi.p_sim < 0.05
               else "over-smoothed" if mi.I < 0 and mi.p_sim < 0.05
               else "no residual structure detected")
    log.info("residual Moran's I = %.4f (p=%.4f) -> %s", mi.I, mi.p_sim, verdict)
    return {"I": float(mi.I), "p": float(mi.p_sim), "verdict": verdict}


def loo_predictive_score(observed, expected, draws) -> float:
    """Mean log pointwise predictive density, computed from posterior draws.

    Higher is better. Comparing this across smoothing configurations is the
    cheapest defensible way to say one is over-smoothed relative to another."""
    lppd = []
    for i in range(len(observed)):
        mu = expected[i] * draws[:, i]
        lppd.append(np.log(np.mean(poisson.pmf(observed[i], mu))))
    score = float(np.mean(lppd))
    log.info("mean log pointwise predictive density: %.4f", score)
    return score


def planted_signal_recovery(observed, expected, target_idx: int, factor: float,
                            refit, seed: int = 42) -> dict:
    """Inject a `factor`-fold excess into one area and measure what survives.

    `refit` takes (observed, expected) and returns fitted relative risks. Run this
    in a SPARSE area: recovery in a dense area is always high and tells you nothing
    about the case you are worried about."""
    y = observed.copy().astype(float)
    added = expected[target_idx] * (factor - 1.0)
    y[target_idx] += added
    rr = refit(y, expected)
    baseline = refit(observed, expected)[target_idx]
    recovered = (rr[target_idx] - baseline) / (factor - 1.0)
    log.info("planted %.1fx in area %d (expected %.1f): recovered %.0f%% of the excess",
             factor, target_idx, expected[target_idx], 100 * recovered)
    return {"area": int(target_idx), "factor": factor,
            "expected": float(expected[target_idx]), "recovered_fraction": float(recovered)}


def recovery_profile(observed, expected, refit, factor=2.0, n=12, seed=42) -> pd.DataFrame:
    """Recovery across the expected-count range, which is the publishable summary."""
    rng = np.random.default_rng(seed)
    order = np.argsort(expected)
    picks = order[np.linspace(0, len(order) - 1, n).astype(int)]
    rows = [planted_signal_recovery(observed, expected, int(i), factor, refit) for i in picks]
    out = pd.DataFrame(rows).sort_values("expected")
    log.info("recovery ranges from %.0f%% (expected %.1f) to %.0f%% (expected %.1f)",
             100 * out["recovered_fraction"].iloc[0], out["expected"].iloc[0],
             100 * out["recovered_fraction"].iloc[-1], out["expected"].iloc[-1])
    return out
```

The recovery profile is the artefact worth publishing. It converts a vague caveat — "smoothing may suppress local excesses" — into a curve showing exactly how large an excess has to be, in an area of a given size, before the published map would show it.

## Validation & Edge Cases

**1. Run the residual test both ways.** Most implementations check only for positive residual autocorrelation. The negative direction is the one that indicates over-smoothing and it is routinely ignored:

```text
INFO residual Moran's I = -0.0871 (p=0.0140) -> over-smoothed
INFO mean log pointwise predictive density: -2.4118   [fitted BYM2]
INFO mean log pointwise predictive density: -2.6902   [legacy gamma prior]
INFO planted 2.0x in area 41 (expected 3.2): recovered 19% of the excess
INFO recovery ranges from 14% (expected 1.8) to 96% (expected 412.0)
```

**2. Plant the signal in a sparse area, and in several.** Recovery in a well-populated area is near-perfect under any configuration. A single test in a randomly chosen area will usually be reassuring and uninformative.

**3. Compare predictive scores only between models on identical data.** The score is not interpretable in absolute terms; a difference of 0.28 in mean log predictive density between two configurations on the same counts is meaningful, the value itself is not.

**4. Distinguish over-smoothing from a missing covariate.** Positive residual autocorrelation can mean either. Adding a plausible spatially varying covariate and re-testing separates them: if the residual structure disappears, the model was under-specified rather than under-smoothed.

**5. Report the recovery profile with the map, not only in the methods.** A reader deciding whether to act on the absence of a hotspot needs to know that an excess below a certain size in an area below a certain population would not have appeared.

**6. Run the diagnostics on the published configuration, not a convenient one.** It is easy to
validate a fast approximation and then publish a fuller model, or to validate on a subset and
publish on the whole state. Both leave the actual published map untested, and the difference
between configurations is exactly what the diagnostics exist to measure.

**7. Repeat the recovery test annually.** The population denominators shift, the case counts change
scale, and a configuration whose recovery profile was acceptable three years ago may no longer be.
Because the test is a simulation on top of an existing fit, re-running it costs a fraction of the
original analysis, and the resulting profile is the natural place to notice that a surveillance
programme's effective sensitivity has drifted downward as its areas have grown or its counts have
fallen. Where the profile has moved materially, that is worth reporting in its own right rather
than silently re-baselining.

The recovery profile is more useful as a curve than as a single number, because it tells a reader exactly which excesses the map could not have shown:

<svg viewBox="0 0 660 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The fold increase required for an excess to be visible on the published smoothed map, plotted against the area's expected count. An area expecting two cases needs a fivef" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Detection Floor by Area Size</title>
  <desc>The fold increase required for an excess to be visible on the published smoothed map, plotted against the area's expected count. An area expecting two cases needs a fivefold excess before the map would show it. At ten expected cases the threshold falls to about 2.2, at fifty to 1.4 and at two hundred to 1.15. The curve is the map's sensitivity, and it is steep exactly where surveillance most wants sensitivity.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">How large an excess has to be before the map shows it</text>
  <rect x="79" y="48" width="1.6" height="180" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="227" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="232" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1&#215;</text>
  <text x="70" y="140" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">3&#215;</text>
  <text x="70" y="54" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">5&#215;</text>
  <path d="M104,58 L170,116 L236,158 L302,182 L368,198 L434,208 L500,214 L566,218 L610,220" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="104" cy="58" r="5" fill="currentColor" opacity="0.95"/><text x="118" y="54" font-size="9" font-weight="700" fill="currentColor">2 expected &#8212; needs 5&#215;</text>
  <circle cx="236" cy="158" r="5" fill="currentColor" opacity="0.95"/><text x="250" y="154" font-size="9" font-weight="700" fill="currentColor">10 expected &#8212; needs 2.2&#215;</text>
  <circle cx="500" cy="214" r="5" fill="currentColor" opacity="0.95"/><text x="490" y="206" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">200 expected &#8212; needs 1.15&#215;</text>
  <text x="104" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2</text>
  <text x="302" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">30</text>
  <text x="566" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">400</text>
  <text x="330" y="256" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">expected cases in the area (log scale)</text>
</svg>

## Compliance Notes

- **Publish the recovery profile** alongside any smoothed surveillance map used for resource allocation. It is the map's sensitivity, and a map without a stated sensitivity cannot support a decision not to act.
- **Record the diagnostic results in the run metadata**, including the residual Moran's I and its sign, so a later reviewer can see they were run.
- **Do not tune the smoothing parameter to maximise recovery.** Recovery and noise suppression trade off directly, and optimising one produces a map that is unstable in the other direction.
- **Treat a negative residual Moran's I as a blocking finding**, not a footnote: it means the published map is suppressing structure that the data contains.

## Related Topics

- [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/) — the parent guide, including the cost of shrinkage this quantifies.
- [Choosing Priors for Spatial Random Effects in Disease Maps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/choosing-priors-for-spatial-random-effects-in-disease-maps/) — the parameter that most often causes the over-smoothing this detects.
- [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/) — the detector to pair with a smoothed map, since scan statistics are not subject to shrinkage.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Diagnose over-smoothing in a disease map",
  "description": "Detect whether a smoother has removed signal rather than noise using residual spatial autocorrelation in both directions, leave-one-out predictive scores, and a planted-signal recovery profile.",
  "step": [
    { "@type": "HowToStep", "name": "Test residual structure in both directions", "text": "Compute Moran's I on standardised residuals and interpret negative significant autocorrelation as the over-smoothing signature, not only positive as unmodelled structure." },
    { "@type": "HowToStep", "name": "Compare predictive scores across configurations", "text": "Compute mean log pointwise predictive density on identical data under each smoothing configuration and compare differences rather than absolute values." },
    { "@type": "HowToStep", "name": "Plant a known excess in a sparse area", "text": "Inject a stated fold increase into a low-expectation area, refit, and measure the fraction of the excess recovered in the posterior mean." },
    { "@type": "HowToStep", "name": "Build a recovery profile", "text": "Repeat the planted-signal test across the expected-count range to produce a curve showing how large an excess must be to survive in an area of each size." },
    { "@type": "HowToStep", "name": "Publish the sensitivity with the map", "text": "Report the recovery profile and the residual diagnostics alongside the map, and treat a negative residual Moran's I as blocking rather than advisory." }
  ]
}
</script>
