---
title: "Handling ACS Margins of Error in Small-Area Rates"
description: "A rate's interval must include the denominator's sampling error when the denominator is a survey estimate. Combining numerator and denominator uncertainty, deciding when a rate is too unstable to publish, and aggregating to restore reliability."
slug: "handling-acs-margins-of-error-in-small-area-rates"
type: "howto"
breadcrumb: "Survey Margins of Error"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Handling ACS Margins of Error in Small-Area Rates

This guide, part of [Small-Area Population Denominators](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/), covers what to do once the denominator of a rate is a survey estimate: carry its uncertainty into the rate, judge whether the result is stable enough to publish, and fix it by aggregation when it is not.

## Problem Context & Constraints

The standard interval for a small-area rate treats the case count as a Poisson variable and the denominator as a fixed, known number. When the denominator is a decennial census count, that is close to true. When it is a survey estimate, it is not: the denominator has its own sampling error, published as a margin of error, and at tract level for a demographic subgroup that error can be a quarter or a half of the estimate.

Ignoring it has a predictable effect. The rate's interval is too narrow, and it is too narrow by the most in exactly the areas where the denominator is least reliable — small tracts, small subgroups, rural areas. A rate map built on those intervals shows the least certain areas as though they were as well measured as the rest, and any ranking or cluster analysis built on the map inherits the false precision.

Three constraints shape the fix. **The two errors combine, but not additively**: for a ratio, relative errors add in quadrature, so a rate with a 20% relative error from the numerator and a 30% relative error from the denominator has roughly a 36% relative error overall. **Published margins are at 90% confidence**, so they must be converted before combination. And **the correct response to an unstable rate is usually aggregation, not a caveat** — a rate with a 60% relative error cannot be rescued by a footnote.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A rate interval computed with the denominator treated as exact compared with one including denominator error" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>The Interval That Ignores the Denominator Is Too Narrow</title>
  <desc>Two confidence intervals for the same tract rate. The narrow interval treats the survey denominator as exact and reflects only the Poisson uncertainty of the case count. The wider interval combines the numerator's relative error with the denominator's relative error in quadrature and is substantially wider. For a small subgroup in a small tract the difference is large enough that the narrow interval excludes the county rate while the honest interval includes it, so a finding of difference disappears.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Adding the denominator's error can erase an apparent difference</text>
  <line x1="410" y1="50" x2="410" y2="210" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="6 4"/>
  <text x="418" y="60" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">county rate</text>
  <text x="210" y="102" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">denominator as exact</text>
  <line x1="470" y1="98" x2="620" y2="98" stroke="currentColor" stroke-width="2.2" opacity="0.85"/>
  <circle cx="545" cy="98" r="5" fill="currentColor"/>
  <text x="640" y="102" font-size="9" fill="currentColor" opacity="0.8">excludes county</text>
  <text x="210" y="162" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">with denominator error</text>
  <line x1="380" y1="158" x2="710" y2="158" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <circle cx="545" cy="158" r="5.5" fill="currentColor"/>
  <text x="545" y="182" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">includes county</text>
  <text x="390" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">relative errors of numerator and denominator add in quadrature for a ratio</text>
  <text x="390" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">the smaller the tract and subgroup, the larger the denominator's share</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4, `scipy` 1.13.1
- Case counts per area and stratum, pooled over the same years as the survey product
- Survey estimates and 90% margins of error for the same areas and strata
- A declared reliability threshold on the combined relative error
- An aggregation geography to fall back to — block-group clusters, regionalised units, or county

## Step-by-Step Solution

Compute each component's relative error, combine them, build the interval on the log scale, flag unreliable rates, and aggregate those until they meet the threshold.

```python
# Rates with combined numerator (Poisson) and denominator (survey) uncertainty.
# Pinned: pandas==2.2.2, numpy==1.26.4, scipy==1.13.1
import logging

import numpy as np
import pandas as pd
from scipy import stats

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("rates.moe")

Z90 = 1.645
RSE_MAX = 0.30          # combined relative standard error above this is unreliable
PER = 100_000


def rate_with_denominator_error(df: pd.DataFrame, cases: str = "cases",
                                pop: str = "pop_est", moe: str = "pop_moe",
                                conf: float = 0.95) -> pd.DataFrame:
    """Rate, combined relative standard error, and a log-scale interval."""
    out = df.copy()
    c = out[cases].astype(float)
    p = out[pop].astype(float)
    out["rate"] = np.where(p > 0, c / p * PER, np.nan)
    # Poisson relative SE of the count; undefined at zero cases.
    rse_num = np.where(c > 0, 1.0 / np.sqrt(c), np.inf)
    # Survey relative SE of the denominator, from a 90% margin.
    rse_den = np.where(p > 0, (out[moe].astype(float) / Z90) / p, np.inf)
    out["rse_numerator"] = rse_num
    out["rse_denominator"] = rse_den
    out["rse_rate"] = np.sqrt(rse_num ** 2 + rse_den ** 2)
    z = stats.norm.ppf(0.5 + conf / 2.0)
    # Log-scale interval keeps the lower bound positive and is better behaved.
    with np.errstate(divide="ignore", invalid="ignore"):
        out["lo"] = out["rate"] * np.exp(-z * out["rse_rate"])
        out["hi"] = out["rate"] * np.exp(z * out["rse_rate"])
    out["reliable"] = out["rse_rate"] <= RSE_MAX
    share_den = np.nanmedian(np.where(np.isfinite(out["rse_rate"]),
                                      (rse_den ** 2) / (out["rse_rate"] ** 2), np.nan))
    log.info("rates: %d areas, %d reliable (rse<=%.2f); denominator contributes a "
             "median %.0f%% of the rate variance", len(out), int(out["reliable"].sum()),
             RSE_MAX, 100 * share_den)
    return out


def aggregate_unreliable(rates: pd.DataFrame, parent: str,
                         cases: str = "cases", pop: str = "pop_est",
                         moe: str = "pop_moe") -> pd.DataFrame:
    """Roll unreliable areas up to their parent unit and recompute."""
    bad = rates[~rates["reliable"]]
    if bad.empty:
        return rates.assign(level="original")
    g = bad.groupby(parent, as_index=False).agg(
        cases=(cases, "sum"), pop_est=(pop, "sum"),
        pop_moe=(moe, lambda m: float(np.sqrt((m.astype(float) ** 2).sum()))))
    rolled = rate_with_denominator_error(g, cases="cases", pop="pop_est", moe="pop_moe")
    rolled["level"] = "aggregated"
    log.info("aggregated %d unreliable areas into %d %s units; %d now reliable",
             len(bad), len(rolled), parent, int(rolled["reliable"].sum()))
    good = rates[rates["reliable"]].assign(level="original")
    return pd.concat([good, rolled], ignore_index=True)
```

The log line reporting the denominator's median share of the rate variance is the number worth reading first. When it is small, the survey error is a minor refinement and the conventional Poisson interval was nearly right. When it is large — often above half for subgroup rates at tract level — the conventional interval was substantially wrong, and every downstream use of those rates needs to know.

Aggregating unreliable areas to a parent unit, rather than suppressing them, keeps the information in the published product. The aggregated rate is less spatially specific and much more trustworthy, and it answers the question a reader actually has about that part of the map rather than leaving a hole.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of rate variance contributed by the denominator as area population and subgroup size fall" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>When the Denominator Dominates the Uncertainty</title>
  <desc>The share of a rate's total variance contributed by the survey denominator, plotted against the population of the stratum. For a whole county the denominator's share is negligible and the Poisson interval is essentially correct. For all-ages tract populations the share is modest. For a single age-sex stratum within a tract it rises steeply, and for small subgroups the denominator contributes most of the uncertainty. Three example strata are marked along the curve.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">For small subgroups the denominator is most of the uncertainty</text>
  <line x1="90" y1="226" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="226" x2="650" y2="226" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M95,70 C170,90 240,130 330,170 C420,200 520,216 645,220" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <circle cx="130" cy="78" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="142" y="70" font-size="9.5" font-weight="700" fill="currentColor">one age-sex stratum, one tract</text>
  <circle cx="350" cy="176" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="362" y="168" font-size="9.5" font-weight="700" fill="currentColor">all ages, one tract</text>
  <circle cx="600" cy="219" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="590" y="206" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">whole county</text>
  <text x="95" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">small</text>
  <text x="645" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">large</text>
  <text x="370" y="264" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">population of the stratum the rate is computed for</text>
  <text x="74" y="138" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 138)">denominator share of variance</text>
</svg>

## Validation & Edge Cases

**Zero cases.** The Poisson relative error is undefined at a zero count and the log interval collapses. Use an exact Poisson interval for the numerator in that case, or aggregate; do not report a zero rate with a zero-width interval.

**Margins that exceed the estimate.** A survey estimate of 40 with a margin of 55 has a relative error well above one, and any rate built on it is meaningless. The reliability flag catches it; the aggregation step should run before such a rate reaches any output.

**Derived denominators.** A denominator computed by summing several survey cells — ages 65 and over from five published age groups — needs its margin combined in quadrature from the components, not taken from any single cell.

**Covariance between numerator and denominator.** When both come from the same survey, their errors are correlated and quadrature overstates the combined error slightly. For surveillance numerators from a separate reporting system, the two are independent and quadrature is correct.

**Period mismatch.** A five-year survey denominator paired with a one-year case count produces a rate for no real period. Pool cases over the same five years.

```text
INFO rates.moe rates: 1842 areas, 1204 reliable (rse<=0.30); denominator contributes a median 58% of the rate variance
INFO rates.moe aggregated 638 unreliable areas into 212 regionalised units; 201 now reliable
```

**Aggregation that still fails.** Some regionalised units remain unreliable even after aggregation, typically because the subgroup is genuinely rare throughout the region. Those need a coarser level again or suppression under the disclosure rules; the aggregation should iterate until every unit either meets the threshold or reaches the coarsest permitted level, and the remaining failures should be counted and reported rather than quietly dropped.

**Maps that mix levels.** After aggregation, a single map shows tracts in some places and regionalised units in others. That is correct, and it needs a visual cue — a heavier boundary around aggregated units, a legend note — so a reader does not assume a regionalised rate applies uniformly to every tract inside it.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Iterative aggregation of unreliable tracts until each unit meets the reliability threshold" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Aggregate Until Reliable, Then Stop</title>
  <desc>A three-step sequence. In the first step, twelve tracts are shown with five of them flagged unreliable. In the second step, the unreliable tracts are merged with neighbours into three regionalised units, two of which now meet the threshold. In the third step, the one remaining unreliable unit is merged again into a larger unit that meets it. Reliable tracts are never merged, so the map keeps the finest geography that the data can support everywhere.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Keep the finest geography the data can support, area by area</text>
  <rect x="30" y="50" width="210" height="170" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="135" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">1 · flag</text>
  <text x="135" y="120" text-anchor="middle" font-size="9.5" fill="currentColor">12 tracts</text>
  <text x="135" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">5 unreliable</text>
  <rect x="265" y="50" width="210" height="170" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="370" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">2 · merge with neighbours</text>
  <text x="370" y="120" text-anchor="middle" font-size="9.5" fill="currentColor">7 tracts + 3 units</text>
  <text x="370" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1 still unreliable</text>
  <rect x="500" y="50" width="210" height="170" rx="7" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="605" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 · merge again</text>
  <text x="605" y="120" text-anchor="middle" font-size="9.5" fill="currentColor">7 tracts + 2 units</text>
  <text x="605" y="140" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">all reliable</text>
  <line x1="240" y1="135" x2="265" y2="135" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="475" y1="135" x2="500" y2="135" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">reliable tracts are never merged, so precision is only given up where it is missing</text>
</svg>

## Compliance Notes

Record the reliability threshold, the conversion from published margins, the combination rule, the interval method, the aggregation geography and iteration rule, and the counts of areas that were reliable, aggregated, or still unreliable after aggregation.

State in any published product that intervals include the survey denominator's sampling error, because that is not the default a reader will assume. The aggregation step also serves disclosure control: a rate stable enough to publish is usually built on enough cases and population to be safe as well. Where the two rules disagree — stable but disclosive, or safe but unstable — apply whichever is stricter, and record which rule decided each area.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Include Survey Denominator Error in Small-Area Rates",
  "description": "Combine Poisson numerator error with the survey denominator's sampling error, build log-scale intervals, flag unreliable rates and aggregate them until they meet a declared threshold.",
  "step": [
    { "@type": "HowToStep", "name": "Align the periods", "text": "Pool case counts over the same years as the survey product so numerator and denominator describe the same period." },
    { "@type": "HowToStep", "name": "Convert the margins", "text": "Divide published 90 per cent margins of error by 1.645 to obtain standard errors, combining component margins in quadrature for derived denominators." },
    { "@type": "HowToStep", "name": "Combine relative errors", "text": "Add the numerator's Poisson relative error and the denominator's relative error in quadrature to get the rate's relative standard error." },
    { "@type": "HowToStep", "name": "Build the interval", "text": "Construct the confidence interval on the log scale so the lower bound stays positive, using an exact interval where the case count is zero." },
    { "@type": "HowToStep", "name": "Flag reliability", "text": "Mark rates whose combined relative standard error exceeds the declared threshold as unreliable." },
    { "@type": "HowToStep", "name": "Aggregate iteratively", "text": "Merge unreliable areas with neighbours into larger units and recompute until each unit meets the threshold or reaches the coarsest permitted level." }
  ]
}
</script>

## Related Topics

- [Small-Area Population Denominators](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/) — the parent guide on denominator sources and reliability.
- [Choosing Between ACS and Census Denominators for Rates](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/choosing-between-acs-and-census-denominators-for-rates/) — deciding when the survey is the right source at all.
- [Fitting a BYM2 Model for County Disease Mapping](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/) — the modelling alternative to aggregation for stabilising small-area rates.
