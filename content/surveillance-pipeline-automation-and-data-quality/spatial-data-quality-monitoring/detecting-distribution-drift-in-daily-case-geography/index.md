---
title: "Detecting Distribution Drift in Daily Case Geography"
description: "A geocoder update or a feed change can move cases between areas without any error. Monitoring match-type mix, geographic share and centroid displacement against history, and separating a data drift from a genuine epidemiological shift."
slug: "detecting-distribution-drift-in-daily-case-geography"
type: "howto"
breadcrumb: "Detecting Drift"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Detecting Distribution Drift in Daily Case Geography

This guide, part of [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/), covers the distribution family of checks: detecting that the geography of today's data differs from recent history for a reason that is not epidemiological.

## Problem Context & Constraints

The failures this check exists for share a signature: every record is well-formed, every geometry is valid, every count reconciles, and the output is still wrong. A geocoder reference update shifts a few thousand addresses from street-segment matches to rooftop matches and moves them tens of metres — enough to cross tract boundaries. A laboratory switches its reporting system and begins sending the ordering provider's address instead of the patient's. A county's feed starts truncating the street number, so everything falls back to ZIP centroids.

Each produces a change in the *distribution* of case geography with no change in the underlying disease. A cluster statistic sees the change and cannot tell it from transmission.

Three constraints make detection hard. **Real epidemiological change also shifts the distribution** — an outbreak concentrates cases in one area by definition, so a drift detector that halts on concentration would suppress surveillance exactly when it matters. **Daily counts are small and noisy**, so a naive comparison of proportions fires constantly. And **the drift is often in a variable nobody analyses directly** — the match-type mix, the distance to the previous geocode of the same address — which is why it goes unnoticed.

The resolution is to monitor the variables that are informative about data quality and uninformative about disease: match-type mix, reporting-source mix, and displacement of recurring addresses between geocoder vintages. Disease does not change how addresses geocode.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three drift indicators that respond to data changes but not to disease, compared with a geographic share that responds to both" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Monitor What Disease Cannot Move</title>
  <desc>Four monitored quantities arranged by what moves them. Geographic share of cases by county moves under both a data change and a genuine outbreak, so it cannot distinguish them on its own. Match-type mix moves under a geocoder or feed change but not under an outbreak, because disease does not affect how an address matches. Reporting-source mix moves when a laboratory changes systems but not when transmission changes. Displacement of recurring addresses between geocoder vintages moves only when the reference data changes. The three disease-insensitive indicators are marked as the reliable drift detectors.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A drift detector should be blind to epidemiology</text>
  <line x1="370" y1="44" x2="370" y2="250" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <line x1="560" y1="44" x2="560" y2="250" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <text x="200" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">monitored quantity</text>
  <text x="465" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">moved by data change</text>
  <text x="660" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">moved by outbreak</text>
  <text x="40" y="96" font-size="10" fill="currentColor">county share of cases</text>
  <text x="465" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">yes</text>
  <text x="660" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">yes</text>
  <line x1="36" y1="108" x2="744" y2="108" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="138" font-size="10" font-weight="700" fill="currentColor">match-type mix</text>
  <text x="465" y="138" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">yes</text>
  <text x="660" y="138" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">no</text>
  <line x1="36" y1="150" x2="744" y2="150" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="180" font-size="10" font-weight="700" fill="currentColor">reporting-source mix</text>
  <text x="465" y="180" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">yes</text>
  <text x="660" y="180" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">no</text>
  <line x1="36" y1="192" x2="744" y2="192" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="222" font-size="10" font-weight="700" fill="currentColor">recurring-address displacement</text>
  <text x="465" y="222" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">yes</text>
  <text x="660" y="222" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">no</text>
  <text x="390" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">The bold rows can halt; the top row can only warn</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4, `scipy` 1.13.1, `geopandas` 0.14.4
- Per-record geocode match type and reporting source
- A stable address key, so recurring addresses can be compared across geocoder vintages
- At least several months of daily history of each monitored quantity

## Step-by-Step Solution

Compute three disease-insensitive indicators and one disease-sensitive one, compare each against a pooled historical baseline with a test that accounts for batch size, and escalate only the disease-insensitive ones.

```python
# Drift detection on case geography with disease-insensitive indicators.
# Pinned: pandas==2.2.2, numpy==1.26.4, scipy==1.13.1, geopandas==0.14.4
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from scipy.stats import chi2_contingency

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dq.drift")


def categorical_drift(today: pd.Series, history: pd.Series, name: str,
                      alpha: float = 0.001, min_expected: float = 5.0) -> dict:
    """Chi-square of today's category counts against pooled history.

    Categories with tiny expected counts are merged into 'other' so the test is
    not dominated by a rare category appearing once.
    """
    cats = history.index.union(today.index)
    h = history.reindex(cats).fillna(0)
    t = today.reindex(cats).fillna(0)
    expected = h / h.sum() * t.sum()
    rare = expected < min_expected
    if rare.any():
        h = pd.concat([h[~rare], pd.Series({"_other": h[rare].sum()})])
        t = pd.concat([t[~rare], pd.Series({"_other": t[rare].sum()})])
    chi2, p, dof, _ = chi2_contingency(np.vstack([t.values, h.values]) + 0.5)
    shift = (t / t.sum() - h / h.sum()).sort_values(key=abs, ascending=False)
    out = {"indicator": name, "chi2": float(chi2), "p": float(p), "dof": int(dof),
           "drifted": bool(p < alpha), "largest_shift": shift.head(3).round(4).to_dict(),
           "n_today": int(t.sum())}
    (log.warning if out["drifted"] else log.info)(
        "%-24s p=%.2e drifted=%s largest=%s", name, p, out["drifted"],
        out["largest_shift"])
    return out


def recurring_address_displacement(today: gpd.GeoDataFrame, prior: gpd.GeoDataFrame,
                                   key: str = "addr_key",
                                   tolerance_m: float = 30.0) -> dict:
    """How far did addresses seen before move when geocoded again today?

    Disease cannot move an address. A distribution of displacements that grows
    means the reference data or the geocoder changed.
    """
    m = today[[key, "geometry"]].merge(prior[[key, "geometry"]], on=key,
                                       suffixes=("_t", "_p"))
    if m.empty:
        return {"indicator": "address_displacement", "n_recurring": 0, "drifted": False}
    d = gpd.GeoSeries(m["geometry_t"], crs=today.crs).distance(
        gpd.GeoSeries(m["geometry_p"], crs=today.crs))
    moved = d > tolerance_m
    out = {"indicator": "address_displacement", "n_recurring": int(len(m)),
           "share_moved": float(moved.mean()), "p95_move_m": float(np.percentile(d, 95)),
           "drifted": bool(moved.mean() > 0.02)}
    (log.warning if out["drifted"] else log.info)(
        "address_displacement     recurring=%d moved>%.0fm=%.2f%% p95=%.0fm drifted=%s",
        out["n_recurring"], tolerance_m, 100 * out["share_moved"],
        out["p95_move_m"], out["drifted"])
    return out


def classify_drift(results: list[dict]) -> str:
    """Escalate only on disease-insensitive indicators."""
    insensitive = {"match_type_mix", "reporting_source_mix", "address_displacement"}
    data_drift = [r for r in results if r["indicator"] in insensitive and r["drifted"]]
    geo_shift = [r for r in results if r["indicator"] == "county_share" and r["drifted"]]
    if data_drift:
        verdict = "DATA_DRIFT"
    elif geo_shift:
        verdict = "GEOGRAPHIC_SHIFT_ONLY"   # could be disease; warn, do not halt
    else:
        verdict = "STABLE"
    log.info("drift verdict: %s", verdict)
    return verdict
```

The classification rule is the point of the whole design. A shift in the county share with no movement in the disease-insensitive indicators is a candidate epidemiological signal and should go to the analysts, not halt the pipeline. A shift in the match-type mix is a data problem regardless of what the county share does, and should halt or at least block publication until someone looks.

The recurring-address check is the most specific instrument available. An address geocoded last month and again today should land in the same place. When the share of recurring addresses that moved rises from its usual fraction of a per cent to several per cent, the geocoder or its reference data changed, and nothing about disease could have produced that.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Daily share of recurring addresses that moved, with a spike on the night the geocoder reference data updated" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>The Night the Reference Data Changed</title>
  <desc>A time series of the daily share of recurring addresses that moved more than thirty metres when geocoded again. For weeks the share stays well under one per cent, reflecting occasional corrections. On one night it jumps to about eleven per cent, then returns to baseline the following night once the new reference data is the comparison point. The spike coincides with a geocoder reference update that was not announced, and it is the only indicator that pinpointed the date, because case counts and county shares that night looked unremarkable.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Nothing else in the run looked unusual that night</text>
  <line x1="80" y1="236" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="236" x2="660" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,230 L120,229 L160,231 L200,228 L240,230 L280,229 L320,231 L360,229 L400,230 L420,76 L440,229 L480,230 L520,228 L560,230 L600,229 L655,230" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="80" y1="210" x2="660" y2="210" stroke="currentColor" stroke-width="1.2" opacity="0.5" stroke-dasharray="5 3"/>
  <text x="656" y="204" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">2% drift threshold</text>
  <circle cx="420" cy="76" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="430" y="72" font-size="9.5" font-weight="700" fill="currentColor">unannounced reference update</text>
  <text x="430" y="88" font-size="9" fill="currentColor" opacity="0.75">11% of recurring addresses moved</text>
  <text x="370" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">eight weeks of nightly runs</text>
  <text x="370" y="280" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">share of recurring addresses that moved more than 30 m</text>
</svg>

## Validation & Edge Cases

**Small batches.** A Sunday with forty records has little power to detect a mix change and a high chance of a spurious one. Merging rare categories and using a strict significance level handles most of it; alternatively, run the categorical tests on a rolling multi-day window.

**Baseline contamination.** If the history window contains a previous drift incident, the baseline absorbs it. Exclude known incident periods from the baseline and record the exclusions.

**Legitimate change in the reporting-source mix.** A new laboratory joining the feed shifts the source mix permanently. That is correct to flag, and once confirmed the baseline must be reset from the change date rather than letting the alert fire for months.

**Displacement from genuine address correction.** A small fraction of recurring addresses move because the original geocode was wrong and has been fixed. That is the baseline level and should be quiet; the check measures departures from it.

**Drift that arrives gradually.** A feed that degrades by a percentage point a week never trips a
test against a rolling baseline, because the baseline moves with it. Keep one comparison against a
fixed reference period alongside the rolling one; the fixed comparison catches slow degradation and
the rolling one catches abrupt changes, and neither does both.

**Drift confined to one jurisdiction.** A state-level test of the match-type mix can pass while one
county's feed has collapsed to ZIP centroids, because that county is a small share of the total.
Run the categorical tests per reporting jurisdiction as well as pooled, correcting for the number of
jurisdictions tested so the per-county checks do not produce a false alarm most nights.

**Coordinate reference system mismatch between runs.** Comparing today's projected coordinates with a prior run's geographic coordinates produces enormous "displacements" for every address. Assert both are in the working system before measuring distance.

```text
WARNING dq.drift match_type_mix           p=3.14e-21 drifted=True largest={'street_interpolated': -0.1822, 'rooftop': 0.1706}
WARNING dq.drift address_displacement     recurring=842 moved>30m=11.16% p95=64m drifted=True
INFO dq.drift county_share             p=4.02e-01 drifted=False largest={'06075': 0.0121}
INFO dq.drift drift verdict: DATA_DRIFT
```

The per-jurisdiction test in that list needs a multiple-comparison correction, and the arithmetic of testing many counties every night explains why:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Expected false alarms per night when testing many jurisdictions with and without correction" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Many Counties, Many Chances for a False Alarm</title>
  <desc>Expected number of false drift alarms per night against the number of jurisdictions tested separately. Without correction, testing each county at a fixed significance level produces a false alarm count that grows linearly with the number of counties, reaching several per night for a large state. With a correction that controls the family-wise or false discovery rate, the expected number stays near zero regardless of how many counties are tested, so per-county drift checks remain usable.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Per-county checks are only usable with a correction</text>
  <line x1="90" y1="224" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="224" x2="650" y2="224" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,222 L645,68" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="560" y="84" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">uncorrected</text>
  <path d="M90,220 L250,218 L400,217 L645,216" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="560" y="206" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">corrected</text>
  <text x="90" y="242" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1</text>
  <text x="370" y="242" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">50</text>
  <text x="645" y="242" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">number of jurisdictions tested each night</text>
  <text x="74" y="137" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 137)">false alarms per night</text>
</svg>

## Compliance Notes

Record, per run, each indicator with its test statistic, p-value and largest category shifts; the baseline window and any excluded incident periods; the displacement tolerance and the share of recurring addresses that moved; and the drift verdict with the action taken.

A data drift that reaches publication has a disclosure dimension as well as an accuracy one: if a geocoder change moved cases across a suppression boundary, a cell that was safely above the minimum may now be below it, or the reverse. Where a drift verdict is raised, the suppression stage should be re-run against the corrected data before anything is released, and the incident belongs in the product's lineage record.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Detect Data Drift in Daily Case Geography Without Suppressing Real Signals",
  "description": "Monitor match-type mix, reporting-source mix and recurring-address displacement against history, and escalate only on these disease-insensitive indicators.",
  "step": [
    { "@type": "HowToStep", "name": "Choose disease-insensitive indicators", "text": "Monitor quantities that data changes move and disease cannot: geocode match-type mix, reporting-source mix and displacement of recurring addresses." },
    { "@type": "HowToStep", "name": "Build a clean baseline", "text": "Pool several months of history excluding known incident periods, and record the exclusions with the baseline." },
    { "@type": "HowToStep", "name": "Test with batch size in mind", "text": "Compare today's category counts to the baseline with a contingency test, merging rare categories and using a strict significance level." },
    { "@type": "HowToStep", "name": "Measure recurring-address movement", "text": "Compare today's coordinates for addresses seen before with their prior coordinates in the same projected system, and track the share moving beyond a tolerance." },
    { "@type": "HowToStep", "name": "Classify before escalating", "text": "Treat drift in a disease-insensitive indicator as a data problem that blocks publication, and a geographic shift alone as a candidate signal that only warns." },
    { "@type": "HowToStep", "name": "Re-run suppression after drift", "text": "Where a drift is confirmed, re-apply disclosure control to corrected data before release, since moved cases can cross a suppression threshold." }
  ]
}
</script>

## Related Topics

- [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/) — the parent guide and where drift checks sit among the families.
- [Detecting Coordinate Drift Between Geocoding Vintages](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/detecting-coordinate-drift-between-geocoding-vintages/) — the one-off analysis this nightly check automates.
- [Controlling False Alarms in Daily Prospective Surveillance](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/controlling-false-alarms-in-daily-prospective-surveillance/) — the downstream statistic a data drift would otherwise fool.
