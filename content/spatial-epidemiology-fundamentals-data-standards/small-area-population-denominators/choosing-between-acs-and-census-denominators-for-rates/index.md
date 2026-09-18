---
title: "Choosing Between ACS and Census Denominators for Rates"
description: "A decision procedure for the denominator of a small-area rate: how far the analysis period sits from a census, how fast the area is changing, which strata are needed, and how large the survey's margin of error is at the chosen geography."
slug: "choosing-between-acs-and-census-denominators-for-rates"
type: "howto"
breadcrumb: "ACS or Census Denominator"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Choosing Between ACS and Census Denominators for Rates

This guide, part of [Small-Area Population Denominators](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/), turns the most common denominator question — decennial census count or American Community Survey estimate — into a procedure with a defensible answer for each area rather than one choice imposed on all of them.

## Problem Context & Constraints

Most analyses pick one denominator source for the whole study area and never revisit it. That is convenient and frequently wrong, because the right choice depends on properties that vary between areas: how much the area's population has changed since the census, and how large the survey's sampling error is at that area's size.

Consider a 2026 analysis at tract level. For a stable older neighbourhood, the 2020 census count is still close to the truth and exact on its reference date, while the five-year survey estimate carries a margin of error of perhaps 15%. The census is better. For a tract where a large subdivision was built in 2022, the census count is now badly stale — the population may have grown by a third — while the survey estimate reflects the growth with its usual error. The survey is better. A single choice for both tracts is wrong for one of them.

Three constraints shape a procedure. **The comparison needs an estimate of census staleness**, which means some indicator of change since the census: survey growth, housing unit counts, or building permits. **It needs the survey's own error**, from the published margins. And **strata matter**: if the analysis needs income or insurance status, only the survey has them, and the choice is made for you at whatever cost in precision.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two tracts with different growth since the census, where the better denominator source differs" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>The Better Source Differs by Tract</title>
  <desc>Two tracts compared in 2026. The stable tract's population barely changed since 2020, so the census count remains within about two per cent of the truth, while the survey estimate carries about fifteen per cent sampling error; the census wins. The growing tract added a subdivision in 2022 and gained a third of its population, so the census count is now thirty per cent too low while the survey estimate is current within its sampling error; the survey wins. A single source chosen for the whole study area is wrong for one of them.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">One source for every tract is wrong for some of them</text>
  <rect x="40" y="50" width="330" height="180" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="205" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Stable tract</text>
  <text x="205" y="102" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">census error by 2026: about 2%</text>
  <text x="205" y="124" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">survey error: about 15%</text>
  <rect x="120" y="150" width="170" height="44" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="205" y="177" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">use the census</text>
  <rect x="410" y="50" width="330" height="180" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="575" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Growing tract</text>
  <text x="575" y="102" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">census error by 2026: about 30%</text>
  <text x="575" y="124" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">survey error: about 15%</text>
  <rect x="490" y="150" width="170" height="44" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="575" y="177" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">use the survey</text>
  <text x="390" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">choose per area from staleness and sampling error, and record the choice per area</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4
- Census counts for the study geography at the most recent census, on harmonised boundaries
- Five-year survey estimates and margins of error for the same geography and strata
- An indicator of change since the census — survey trend, housing unit counts or permit data
- The list of strata the analysis requires

## Step-by-Step Solution

Estimate the census's error from growth, estimate the survey's error from its margin, choose per area, and record which source each area used.

```python
# Per-area choice between census count and survey estimate as the denominator.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("denominators.choose")

Z90 = 1.645


def choose_source(census: pd.DataFrame, survey: pd.DataFrame,
                  growth: pd.DataFrame, needs_survey_strata: bool = False) -> pd.DataFrame:
    """census: geoid, pop_census   survey: geoid, pop_survey, moe
    growth: geoid, growth_since_census (fraction, from housing units or permits)
    """
    df = census.merge(survey, on="geoid", how="outer").merge(growth, on="geoid", how="left")
    if needs_survey_strata:
        df["source"] = "survey"
        df["reason"] = "required strata exist only in the survey"
    else:
        # Census error grows with change since the census date.
        df["census_rel_error"] = df["growth_since_census"].abs().fillna(0.0)
        # Survey error is its relative standard error.
        df["survey_rel_error"] = (df["moe"] / Z90) / df["pop_survey"].replace(0, np.nan)
        pick_survey = df["survey_rel_error"] < df["census_rel_error"]
        df["source"] = np.where(pick_survey, "survey", "census")
        df["reason"] = np.where(pick_survey,
                                "census stale relative to survey sampling error",
                                "census within survey sampling error")
    df["denominator"] = np.where(df["source"] == "survey", df["pop_survey"], df["pop_census"])
    counts = df["source"].value_counts().to_dict()
    log.info("denominator source by area: %s", counts)
    missing = df["denominator"].isna().sum()
    if missing:
        log.warning("%d areas lack the chosen source and need a fallback", int(missing))
    keep = ["geoid", "source", "reason", "denominator", "pop_census", "pop_survey"]
    keep += [c for c in ("census_rel_error", "survey_rel_error") if c in df.columns]
    return df[keep]
```

Comparing two relative errors on the same scale is what makes the choice defensible. The census's error is not zero after the reference date — it grows with every household that moves in or out — and treating it as exact because it is an enumeration is the most common reason a fast-growing area's rate is overstated. Expressing the staleness as a fraction lets it be set against the survey's relative standard error directly.

The growth indicator is the weakest input and deserves scrutiny. Housing unit counts from assessor records are usually the best available; building permits overcount because not everything permitted is built; survey growth is noisy at tract level. Whichever is used, record it, because it drives every census-versus-survey decision.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Areas plotted by census staleness and survey error, with the diagonal separating census-preferred from survey-preferred" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Diagonal Decides</title>
  <desc>Each tract plotted by the estimated relative error of its stale census count on the horizontal axis and the relative standard error of its survey estimate on the vertical axis. Tracts above the diagonal have a survey error larger than their census staleness and use the census; tracts below it use the survey. Most tracts cluster in the upper left and use the census. A smaller group of fast-growing tracts sits to the right, below the diagonal, and switches to the survey.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Above the diagonal, the census; below it, the survey</text>
  <line x1="90" y1="230" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="230" x2="650" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,230 L270,50" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7" stroke-dasharray="6 4"/>
  <circle cx="110" cy="140" r="3.4" fill="currentColor"/><circle cx="124" cy="110" r="3.4" fill="currentColor"/>
  <circle cx="132" cy="160" r="3.4" fill="currentColor"/><circle cx="146" cy="126" r="3.4" fill="currentColor"/>
  <circle cx="118" cy="94" r="3.4" fill="currentColor"/><circle cx="154" cy="150" r="3.4" fill="currentColor"/>
  <circle cx="330" cy="150" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="400" cy="130" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="470" cy="160" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="560" cy="140" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <text x="140" y="74" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">stable: census</text>
  <text x="450" y="112" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fast-growing: survey</text>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">estimated error of the stale census count</text>
  <text x="74" y="140" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 140)">survey relative error</text>
</svg>

## Validation & Edge Cases

**Mixed sources in one map.** Using different sources in adjacent tracts is legitimate but must be visible. A rate map should carry the source as an attribute, and the methods should state how many areas used each.

**Strata that exist only in the survey.** If the analysis stratifies by income or insurance, the survey is mandatory, and its margins at that stratification may be too large at tract level. Aggregate to a geography where they are tolerable before choosing.

**Growth indicators that lag.** Assessor housing counts can trail occupancy by a year. A subdivision whose homes are built but not yet occupied appears as growth before the population arrives, and the survey may not yet reflect it either.

**Population decline.** The procedure uses the absolute value of growth, because a shrinking area's census count is stale in the other direction and inflates the denominator, depressing the rate.

**Areas split or merged between vintages.** A tract that the census split in two has a census count
for each half but, if the survey product is still on the older geography, a single survey estimate
for the whole. Comparing them requires harmonising one to the other first, and the harmonisation
adds its own error to whichever side was moved. Do the comparison on the geography the analysis will
use, and add the allocation error to the moved source's relative error before choosing.

**Institutional populations that changed.** A dormitory that opened or a correctional facility that
closed moves the population substantially without any change in housing units, so a housing-based
growth indicator misses it entirely. Check group-quarters counts separately for the tracts where
large institutions exist, and override the indicator where they changed.

**Choosing once and never revisiting.** The comparison depends on the years elapsed since the census,
so the right answer for a tract changes through the decade: a tract correctly on the census in 2022
may belong on the survey by 2027. Re-run the choice with every new survey vintage rather than
freezing the first result.

**Tracts with no survey estimate.** Some small areas have suppressed or missing survey values. Fall back to the census with an explicit reason rather than dropping the area.

```text
INFO denominators.choose denominator source by area: {'census': 1512, 'survey': 330}
WARNING denominators.choose 6 areas lack the chosen source and need a fallback
```

A final validation is to compare the two choices at an aggregate level where both are reliable. The county totals implied by the per-tract choices should sit within the county-level survey's margin of error. A mixed-source county total that falls outside that margin suggests the growth indicator is systematically wrong somewhere, and the tracts driving the discrepancy are usually easy to find by sorting on the difference between their two candidate denominators.

<svg viewBox="129 0 555 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="County totals from mixed per-tract sources compared with the county survey estimate and its margin" style="width:100%;max-width:555px;display:block;margin:1.75rem auto">
  <title>Check the Mixed Total Against a Reliable Aggregate</title>
  <desc>For four counties, the total population implied by summing each tract's chosen denominator is plotted as a point, and the county-level survey estimate is drawn with its margin of error as a bar. Three counties' mixed totals fall inside the margin, confirming the per-tract choices are consistent. One county's mixed total falls outside, pointing to a systematically wrong growth indicator in some of its tracts, which should be investigated before the rates are used.</desc>
  <rect class="svg-bg" x="129" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A county total outside the margin means a growth indicator is off</text>
  <line x1="170" y1="56" x2="170" y2="96" stroke="currentColor" stroke-width="6" opacity="0.2"/>
  <circle cx="170" cy="76" r="5" fill="currentColor"/>
  <text x="170" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">county A</text>
  <line x1="320" y1="60" x2="320" y2="104" stroke="currentColor" stroke-width="6" opacity="0.2"/>
  <circle cx="320" cy="84" r="5" fill="currentColor"/>
  <text x="320" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">county B</text>
  <line x1="470" y1="58" x2="470" y2="98" stroke="currentColor" stroke-width="6" opacity="0.2"/>
  <circle cx="470" cy="74" r="5" fill="currentColor"/>
  <text x="470" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">county C</text>
  <line x1="620" y1="70" x2="620" y2="104" stroke="currentColor" stroke-width="6" opacity="0.2"/>
  <circle cx="620" cy="52" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="620" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">county D: outside</text>
  <text x="370" y="170" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">bar: county survey estimate with its margin · point: sum of per-tract choices</text>
  <text x="370" y="206" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">sort county D's tracts by the gap between census and survey to find the culprit</text>
</svg>

## Compliance Notes

Record per area the source chosen, the reason, both candidate denominators and their estimated errors, and the growth indicator used with its own source and vintage. Record the rule itself — the comparison of relative errors — as configuration, so it can be reapplied identically when a new vintage arrives.

State the mixed-source approach in the methods of any product built on it. A reader comparing your tract rates with another agency's will otherwise see small unexplained differences in the fast-growing areas, which are exactly the areas where the choice of denominator matters and where a single-source analysis is most likely to be wrong.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose Between Census and Survey Denominators Area by Area",
  "description": "Estimate how stale the census count is from growth since the census, compare it with the survey estimate's sampling error, and choose the denominator source per area with the reason recorded.",
  "step": [
    { "@type": "HowToStep", "name": "Check the strata requirement", "text": "Use the survey wherever the analysis needs strata that exist only in it, aggregating geography first if its margins are too large." },
    { "@type": "HowToStep", "name": "Estimate census staleness", "text": "Express change since the census date as a relative error using housing unit counts, permits or survey growth, and record the indicator used." },
    { "@type": "HowToStep", "name": "Estimate survey error", "text": "Convert the published margin of error to a relative standard error on the same scale as the census staleness." },
    { "@type": "HowToStep", "name": "Choose per area", "text": "Use the census where its staleness is smaller than the survey error and the survey otherwise, falling back explicitly where a source is missing." },
    { "@type": "HowToStep", "name": "Validate against an aggregate", "text": "Check that county totals implied by the per-area choices fall within the county survey estimate's margin of error." },
    { "@type": "HowToStep", "name": "Record and disclose", "text": "Store the source, reason and both candidate values per area, and state the mixed-source approach in the methods." }
  ]
}
</script>

## Related Topics

- [Small-Area Population Denominators](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/) — the parent guide and the wider source comparison.
- [Handling ACS Margins of Error in Small-Area Rates](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/handling-acs-margins-of-error-in-small-area-rates/) — carrying the survey error into the rate once the survey is chosen.
- [Estimating Intercensal Population for Trend Analysis](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/small-area-population-denominators/estimating-intercensal-population-for-trend-analysis/) — the modelled alternative when neither source fits a multi-year trend.
