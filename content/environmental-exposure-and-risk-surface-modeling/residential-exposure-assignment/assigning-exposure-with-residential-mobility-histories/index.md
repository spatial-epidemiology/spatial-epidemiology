---
title: "Assigning Exposure With Residential Mobility Histories"
description: "For long-latency outcomes the address at diagnosis is the wrong one. Building a time-weighted exposure from a residential history, handling gaps and unknown periods, and quantifying what mobility does to a single-address estimate."
slug: "assigning-exposure-with-residential-mobility-histories"
type: "howto"
breadcrumb: "Mobility Histories"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Assigning Exposure With Residential Mobility Histories

This guide, part of [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/), handles the case where a single address cannot represent the exposure window: a cancer with a twenty-year latency, a birth outcome whose relevant window is one trimester, a chronic condition whose registry record holds only the address at diagnosis.

## Problem Context & Constraints

A surveillance record usually carries one address. For an acute outcome, that address is close enough to the exposure period to be defensible. For anything with a latency measured in years, it is the address where the person was living when they were diagnosed, which may be a retirement move hundreds of kilometres from where the exposure occurred. Roughly a third to a half of a population changes address within five years, so this is the common case rather than the exception.

The naive treatment — use the address on file and note the limitation — introduces error whose structure depends on why people moved. If moves are unrelated to exposure, the result is a diluted contrast and attenuation toward the null. If moves are related to exposure, as they are when people leave a neighbourhood because of a facility, the error is differential and the bias can go either way.

Building a time-weighted exposure from a residential history fixes the structure of the problem and introduces two of its own. **Histories are incomplete**, with gaps of unknown address covering months or years. **History sources are biased**: commercial address histories cover homeowners and people with credit records better than renters and young adults, so the people with the best histories are not a random sample.

The constraint that keeps the method honest is that a time-weighted exposure must carry a *coverage* measure — what fraction of the relevant window has a known address — and that coverage must enter the analysis rather than being averaged away.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="An exposure window covered by three residences and two gaps, with the time-weighted mean and the single-address estimate compared" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>A Residential History Across an Exposure Window</title>
  <desc>A timeline running from twenty years before diagnosis to diagnosis. Three residential periods are drawn as bars with different exposure levels, separated by two gaps where no address is known. The time-weighted mean is computed over the covered periods only and shown as a horizontal line. The value at the address on file at diagnosis is shown as a separate, much lower line, because the final residence has low exposure and covers only the last three years of the window. The gap periods are annotated with the coverage fraction, and a note states that a history covering half the window supports a weaker claim than one covering all of it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The address at diagnosis describes the last few years, not the window</text>
  <line x1="60" y1="222" x2="720" y2="222" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="60" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20 years before</text>
  <text x="390" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">10 years before</text>
  <text x="716" y="244" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">diagnosis</text>
  <rect x="60" y="84" width="196" height="30" fill="currentColor" fill-opacity="0.3"/>
  <text x="158" y="104" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">residence A — high</text>
  <rect x="256" y="84" width="72" height="30" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="292" y="104" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">gap</text>
  <rect x="328" y="84" width="204" height="30" fill="currentColor" fill-opacity="0.2"/>
  <text x="430" y="104" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">residence B — medium</text>
  <rect x="532" y="84" width="60" height="30" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="562" y="104" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">gap</text>
  <rect x="592" y="84" width="128" height="30" fill="currentColor" fill-opacity="0.09"/>
  <text x="656" y="104" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">residence C — low</text>
  <line x1="60" y1="150" x2="720" y2="150" stroke="currentColor" stroke-width="2.2" opacity="0.9"/>
  <text x="66" y="144" font-size="9.5" font-weight="700" fill="currentColor">time-weighted mean over covered periods</text>
  <line x1="60" y1="190" x2="720" y2="190" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="66" y="184" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">value at the address on file</text>
  <text x="390" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">coverage here is 80% of the window — record it, and let the analysis weight by it</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4, `geopandas` 0.14.4
- A residential history table with one row per address period: study identifier, start date, end date, geocode and match type
- Exposure surfaces for each year or period of the window, not a single surface
- An explicit definition of the exposure window relative to the outcome date

## Step-by-Step Solution

Intersect each residential period with the exposure window, assign the surface of the right vintage to each intersection, and take a duration-weighted mean over what is covered.

```python
# Time-weighted residential exposure from an address history.
# Pinned: pandas==2.2.2, numpy==1.26.4, geopandas==0.14.4
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.mobility")

MIN_COVERAGE = 0.5      # below this the time-weighted value is not reported


def exposure_window(outcome_date: pd.Series, lag_years: float,
                    duration_years: float) -> pd.DataFrame:
    """Window [outcome - lag - duration, outcome - lag] for each subject."""
    end = outcome_date - pd.to_timedelta(lag_years * 365.25, unit="D")
    start = end - pd.to_timedelta(duration_years * 365.25, unit="D")
    return pd.DataFrame({"win_start": start, "win_end": end})


def time_weighted_exposure(history: pd.DataFrame, window: pd.DataFrame,
                           annual_exposure: pd.DataFrame) -> pd.DataFrame:
    """Duration-weighted mean exposure over the covered part of the window.

    history: study_id, addr_start, addr_end, addr_id, geocode_match
    annual_exposure: addr_id, year, exposure  (surface of that year's vintage)
    """
    h = history.merge(window, left_on="study_id", right_index=True, how="inner")
    # Clip each residential period to the exposure window.
    h["seg_start"] = h[["addr_start", "win_start"]].max(axis=1)
    h["seg_end"] = h[["addr_end", "win_end"]].min(axis=1)
    h = h[h["seg_end"] > h["seg_start"]].copy()

    # Split each clipped period at year boundaries so the right surface applies.
    rows = []
    for rec in h.itertuples():
        y0, y1 = rec.seg_start.year, rec.seg_end.year
        for yr in range(y0, y1 + 1):
            s = max(rec.seg_start, pd.Timestamp(year=yr, month=1, day=1))
            e = min(rec.seg_end, pd.Timestamp(year=yr + 1, month=1, day=1))
            days = (e - s).days
            if days <= 0:
                continue
            rows.append({"study_id": rec.study_id, "addr_id": rec.addr_id,
                         "year": yr, "days": days,
                         "geocode_match": rec.geocode_match})
    seg = pd.DataFrame(rows)
    if seg.empty:
        log.warning("no residential period overlaps the exposure window")
        return pd.DataFrame(columns=["study_id", "exposure_twa", "coverage"])

    seg = seg.merge(annual_exposure, on=["addr_id", "year"], how="left")
    covered = seg.dropna(subset=["exposure"])

    win_days = (window["win_end"] - window["win_start"]).dt.days
    agg = covered.groupby("study_id").apply(
        lambda d: pd.Series({
            "exposure_twa": float(np.average(d["exposure"], weights=d["days"])),
            "covered_days": int(d["days"].sum()),
            "n_addresses": int(d["addr_id"].nunique()),
        }), include_groups=False).reset_index()
    agg = agg.merge(win_days.rename("window_days"), left_on="study_id",
                    right_index=True, how="left")
    agg["coverage"] = agg["covered_days"] / agg["window_days"]
    agg.loc[agg["coverage"] < MIN_COVERAGE, "exposure_twa"] = np.nan

    log.info("time-weighted exposure: n=%d median_coverage=%.2f "
             "below_min_coverage=%d median_addresses=%.1f",
             len(agg), agg["coverage"].median(),
             int((agg["coverage"] < MIN_COVERAGE).sum()),
             agg["n_addresses"].median())
    return agg[["study_id", "exposure_twa", "coverage", "n_addresses"]]
```

Splitting each residential period at year boundaries is what makes the surface vintage correct. Using a single surface for a twenty-year window assigns 2005 concentrations to a 2005 address and also to a 2020 one, which discards the secular trend that is often the largest source of variation in the whole calculation — roadside nitrogen dioxide in many cities has fallen by a third over such a period.

The coverage threshold nulls the value rather than reporting a time-weighted mean based on a fifth of the window. A mean over 18% of the exposure period is not a summary of that period; it is a summary of whichever part of it the address history happened to capture, and those two are only the same thing if the missing part was missing at random.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Attenuation of an effect estimate as the share of movers in the cohort rises, with and without a residential history" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What Mobility Costs a Single-Address Analysis</title>
  <desc>Two curves showing the magnitude of an estimated exposure effect against the share of the cohort that moved during the exposure window. Using only the address at diagnosis, the estimate shrinks steadily toward the null as the mover share grows, because more of the cohort is assigned an exposure unrelated to their window. Using a time-weighted history, the estimate stays close to its true value until the mover share is very high, where incomplete coverage begins to matter. A note records that the two curves coincide when nobody moves, which is why single-address analyses look adequate in short-latency studies.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Mobility attenuates a single-address estimate in proportion to itself</text>
  <line x1="88" y1="236" x2="88" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="88" y1="236" x2="660" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="88" y1="72" x2="660" y2="72" stroke="currentColor" stroke-width="1.2" opacity="0.4" stroke-dasharray="6 4"/>
  <text x="656" y="64" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">true effect</text>
  <path d="M88,74 L180,80 L280,86 L390,94 L500,106 L600,122 L655,134" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="300" y="80" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">time-weighted history</text>
  <path d="M88,74 L180,102 L280,132 L390,162 L500,186 L600,204 L655,212" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.7" stroke-dasharray="6 4"/>
  <text x="470" y="204" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">address at diagnosis only</text>
  <text x="88" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="370" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">40%</text>
  <text x="655" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">80%</text>
  <text x="375" y="278" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">share of the cohort that moved during the exposure window</text>
  <text x="375" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Report the mover share: it bounds how much a single-address result could be understating</text>
  <text x="72" y="145" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 72 145)">estimated effect</text>
</svg>

## Validation & Edge Cases

**Overlapping or contradictory address periods.** Commercial histories routinely report two addresses simultaneously. Resolve with an explicit rule — longest period wins, or most recent source wins — and record how many records needed it.

**Gaps that are not missing at random.** People are hardest to track during periods of housing instability, which correlate with both exposure and outcome. Report coverage by case status; a systematic difference is a limitation that must be stated.

**Histories that begin at the wrong end.** Many sources start at the first credit record, so childhood addresses are absent. For an outcome with a childhood-exposure hypothesis the history is structurally uninformative, whatever its coverage number says.

**Moves within the same exposure level.** Not every move changes exposure. A household that
relocates three streets away in the same neighbourhood contributes an address change and no
exposure change, while a cross-state move changes everything. Summarising mobility as a count of
addresses therefore overstates its importance. Report instead the within-subject standard deviation
of assigned exposure across the window — that is the quantity that determines how much a
single-address analysis could have lost, and it is frequently near zero for a large share of a
cohort.

**Reconstructing periods from an employer or insurer file.** Administrative sources sometimes carry
an address effective date but no end date, and the naive reconstruction assumes each address runs
until the next one appears. That is usually right and occasionally very wrong, when a record was
simply not updated for years. Cap the inferred duration at a stated maximum, count how many periods
were capped, and treat a record dominated by capped periods as low coverage regardless of what the
raw arithmetic says.

**Deciding the lag and duration after seeing results.** The exposure window has two free parameters,
and sweeping them produces as many estimates as a buffer ladder does. Declare the primary window
from the disease's biology, report alternatives as a pre-listed sensitivity set, and keep the
primary result the headline.

**Geocode quality varying across the history.** Older addresses geocode worse. The per-period assignment must carry its own match type and positional error rather than inheriting the most recent one.

**No annual surfaces available.** Where only one surface vintage exists, say so and report the analysis as assuming a stationary exposure field, with the secular trend quantified separately if any monitor record allows it.

```text
INFO exposure.mobility time-weighted exposure: n=18422 median_coverage=0.78 below_min_coverage=3104 median_addresses=2.0
```

The coverage distribution is what decides how much of a cohort the time-weighted exposure actually describes, and it should be inspected before any model is fitted:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of exposure-window coverage across a cohort, with the minimum coverage threshold marked" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>How Much of the Window the Histories Cover</title>
  <desc>A histogram of the fraction of each subject's exposure window covered by a known address. Most subjects have high coverage, clustered above eighty per cent. A long tail of subjects has low coverage, concentrated among younger subjects and renters whose address histories are thinner. A vertical line at the fifty per cent minimum marks where time-weighted values are nulled rather than reported, and the tail to its left is the group whose exclusion must be reported by case status.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Check who falls below the coverage threshold before modelling</text>
  <line x1="80" y1="220" x2="660" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="96" y="204" width="46" height="16" fill="currentColor" fill-opacity="0.14"/>
  <rect x="148" y="198" width="46" height="22" fill="currentColor" fill-opacity="0.14"/>
  <rect x="200" y="192" width="46" height="28" fill="currentColor" fill-opacity="0.14"/>
  <rect x="252" y="186" width="46" height="34" fill="currentColor" fill-opacity="0.14"/>
  <rect x="304" y="176" width="46" height="44" fill="currentColor" fill-opacity="0.2"/>
  <rect x="356" y="160" width="46" height="60" fill="currentColor" fill-opacity="0.2"/>
  <rect x="408" y="136" width="46" height="84" fill="currentColor" fill-opacity="0.24"/>
  <rect x="460" y="104" width="46" height="116" fill="currentColor" fill-opacity="0.28"/>
  <rect x="512" y="72" width="46" height="148" fill="currentColor" fill-opacity="0.32"/>
  <rect x="564" y="58" width="46" height="162" fill="currentColor" fill-opacity="0.34"/>
  <line x1="302" y1="220" x2="302" y2="60" stroke="currentColor" stroke-width="1.6" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="294" y="66" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">50% minimum</text>
  <text x="190" y="176" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">nulled, reported</text>
  <text x="190" y="190" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">by case status</text>
  <text x="96" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="610" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100%</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">share of each subject's exposure window with a known address</text>
</svg>

## Compliance Notes

A residential history is substantially more disclosive than a single address: a sequence of addresses with dates identifies a household almost uniquely and is difficult to de-identify meaningfully. It must live inside the protected environment, be accessed under the same controls as the case file, and never appear in an output, a log line or an intermediate written to shared storage.

The record for the assignment needs the history source and its coverage characteristics, the exposure window definition with lag and duration, the rule used to resolve overlapping periods, the minimum coverage threshold, the surface vintages used per year, and the distributions of coverage and address count — including by case status, since a coverage difference between cases and non-cases is a bias that must be reported rather than discovered later.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a Time-Weighted Residential Exposure From an Address History",
  "description": "Clip residential periods to the exposure window, apply the surface of each year's vintage, and report a duration-weighted mean alongside the coverage fraction it rests on.",
  "step": [
    { "@type": "HowToStep", "name": "Define the window", "text": "Fix the exposure window from the outcome date with an explicit lag and duration appropriate to the disease, before any assignment." },
    { "@type": "HowToStep", "name": "Clip the history", "text": "Intersect each residential period with the window and discard periods that fall entirely outside it." },
    { "@type": "HowToStep", "name": "Split at year boundaries", "text": "Divide each clipped period at calendar year boundaries so the exposure surface of the correct vintage applies to each fragment." },
    { "@type": "HowToStep", "name": "Weight by duration", "text": "Take the duration-weighted mean of the assigned values across the covered fragments, carrying each period's own geocode match type." },
    { "@type": "HowToStep", "name": "Report coverage", "text": "Compute the fraction of the window with a known address and null the time-weighted value below a declared minimum rather than reporting a partial summary." },
    { "@type": "HowToStep", "name": "Check coverage by case status", "text": "Compare coverage and address counts between cases and non-cases, and state any difference as a limitation of the analysis." }
  ]
}
</script>

## Related Topics

- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — the parent guide and the single-address case.
- [Handling Missing Geocodes in Exposure Assignment](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/handling-missing-geocodes-in-exposure-assignment/) — the same missing-not-at-random reasoning applied to failed geocodes.
- [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) — quantifying the attenuation that mobility introduces.
