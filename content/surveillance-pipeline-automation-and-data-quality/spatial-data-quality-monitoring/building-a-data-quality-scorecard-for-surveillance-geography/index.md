---
title: "Building a Data Quality Scorecard for Surveillance Geography"
description: "Quality results that live only in logs are invisible to the people who decide whether to trust a map. A per-jurisdiction scorecard of geocoding, completeness, timeliness and reconciliation, built from run provenance and safe to share."
slug: "building-a-data-quality-scorecard-for-surveillance-geography"
type: "howto"
breadcrumb: "Quality Scorecard"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Building a Data Quality Scorecard for Surveillance Geography

This guide, part of [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/), turns the stream of check results into a surface that programme managers, epidemiologists and reporting partners actually look at.

## Problem Context & Constraints

A pipeline with good checks and no scorecard has quality information that only the engineers see. The epidemiologist interpreting a cluster alert does not know that the county it sits in had a 61% rooftop match rate this month against a state average of 88%. The programme manager does not know that one laboratory's reports now arrive four days late. The reporting partner does not know their feed has been truncating street numbers since March.

A scorecard fixes that by making quality a published property of the data rather than a private property of the pipeline. It also changes behaviour: a jurisdiction that can see its own match rate next to its neighbours' tends to fix its address capture.

Three constraints shape it. **It must be built from provenance, not recomputed**, so it reports exactly what the pipeline measured and cannot disagree with the gate decisions. **It must be per-jurisdiction**, because a state-level average hides the county whose feed has failed. And **it must be safe to share**, which means aggregate rates only — no small counts, no record-level detail — since its whole purpose is to leave the engineering team.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A scorecard grid of jurisdictions against four quality dimensions with graded cells" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Row Per Jurisdiction, One Column Per Dimension</title>
  <desc>A scorecard grid with five jurisdictions as rows and four quality dimensions as columns: geocode quality, completeness of required fields, timeliness of reporting, and reconciliation status. Each cell is graded into one of three levels. Most cells are at the good level. One county shows poor geocode quality and poor timeliness together, which points to a single upstream reporting system rather than two unrelated problems. The layout makes that co-occurrence visible at a glance, which a state-level average would conceal entirely.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A state average would hide the one county that matters</text>
  <text x="250" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">geocode</text>
  <text x="380" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">completeness</text>
  <text x="510" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">timeliness</text>
  <text x="640" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">reconciled</text>
  <text x="160" y="92" text-anchor="end" font-size="10" fill="currentColor">Alder County</text>
  <rect x="196" y="74" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="250" y="93" text-anchor="middle" font-size="9" fill="currentColor">good 94%</text>
  <rect x="326" y="74" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="380" y="93" text-anchor="middle" font-size="9" fill="currentColor">good 99%</text>
  <rect x="456" y="74" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="510" y="93" text-anchor="middle" font-size="9" fill="currentColor">good 1.2 d</text>
  <rect x="586" y="74" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="640" y="93" text-anchor="middle" font-size="9" fill="currentColor">yes</text>
  <text x="160" y="132" text-anchor="end" font-size="10" fill="currentColor">Birch County</text>
  <rect x="196" y="114" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="250" y="133" text-anchor="middle" font-size="9" fill="currentColor">good 91%</text>
  <rect x="326" y="114" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="380" y="133" text-anchor="middle" font-size="9" fill="currentColor">good 98%</text>
  <rect x="456" y="114" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <text x="510" y="133" text-anchor="middle" font-size="9" fill="currentColor">fair 2.6 d</text>
  <rect x="586" y="114" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="640" y="133" text-anchor="middle" font-size="9" fill="currentColor">yes</text>
  <text x="160" y="172" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">Cedar County</text>
  <rect x="196" y="154" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="250" y="173" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">poor 61%</text>
  <rect x="326" y="154" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="380" y="173" text-anchor="middle" font-size="9" fill="currentColor">good 97%</text>
  <rect x="456" y="154" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
  <text x="510" y="173" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">poor 4.4 d</text>
  <rect x="586" y="154" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="640" y="173" text-anchor="middle" font-size="9" fill="currentColor">yes</text>
  <text x="160" y="212" text-anchor="end" font-size="10" fill="currentColor">Dogwood County</text>
  <rect x="196" y="194" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="250" y="213" text-anchor="middle" font-size="9" fill="currentColor">good 89%</text>
  <rect x="326" y="194" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <text x="380" y="213" text-anchor="middle" font-size="9" fill="currentColor">fair 93%</text>
  <rect x="456" y="194" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="510" y="213" text-anchor="middle" font-size="9" fill="currentColor">good 1.4 d</text>
  <rect x="586" y="194" width="108" height="28" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1" opacity="0.5"/>
  <text x="640" y="213" text-anchor="middle" font-size="9" fill="currentColor">yes</text>
  <text x="390" y="258" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Cedar's two poor cells together point at one reporting system, not two problems</text>
  <text x="390" y="282" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Show every dimension side by side; co-occurrence is the diagnostic</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4
- Provenance rows with per-run check results, as produced by the monitoring and orchestration guides
- Per-jurisdiction summaries of match type, required-field completeness and report latency
- The disclosure policy's minimum count, since rates on tiny denominators must be withheld

## Step-by-Step Solution

Aggregate per-jurisdiction metrics over a reporting period from provenance, grade each against thresholds derived from state-wide history, withhold rates on small denominators, and emit a table and a trend.

```python
# Per-jurisdiction data quality scorecard built from pipeline provenance.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dq.scorecard")

MIN_DENOMINATOR = 20        # rates below this many records are withheld, not shown


def jurisdiction_metrics(runs: pd.DataFrame, period_start: str, period_end: str) -> pd.DataFrame:
    """Aggregate nightly per-jurisdiction counts into period rates.

    runs: run_id, as_of, jurisdiction, n_records, n_rooftop_parcel, n_required_complete,
          latency_days_median, reconciled (bool)
    """
    r = runs[(runs["as_of"] >= period_start) & (runs["as_of"] <= period_end)]
    g = r.groupby("jurisdiction").agg(
        n=("n_records", "sum"),
        good_geo=("n_rooftop_parcel", "sum"),
        complete=("n_required_complete", "sum"),
        latency=("latency_days_median", "median"),
        reconciled_share=("reconciled", "mean"),
        nights=("run_id", "nunique"))
    g["geocode_rate"] = g["good_geo"] / g["n"]
    g["completeness_rate"] = g["complete"] / g["n"]
    small = g["n"] < MIN_DENOMINATOR
    g.loc[small, ["geocode_rate", "completeness_rate"]] = np.nan
    log.info("scorecard period %s..%s: %d jurisdictions, %d withheld for small n",
             period_start, period_end, len(g), int(small.sum()))
    return g.reset_index()


def grade(value: float, good: float, fair: float, higher_is_better: bool = True) -> str:
    if pd.isna(value):
        return "withheld"
    if higher_is_better:
        return "good" if value >= good else "fair" if value >= fair else "poor"
    return "good" if value <= good else "fair" if value <= fair else "poor"


def thresholds_from_history(history: pd.DataFrame) -> dict:
    """Grade boundaries at state-wide historical percentiles, not round numbers."""
    return {
        "geocode": (history["geocode_rate"].quantile(0.25),
                    history["geocode_rate"].quantile(0.05)),
        "completeness": (history["completeness_rate"].quantile(0.25),
                         history["completeness_rate"].quantile(0.05)),
        "latency": (history["latency"].quantile(0.75),
                    history["latency"].quantile(0.95)),
    }


def build_scorecard(metrics: pd.DataFrame, th: dict) -> pd.DataFrame:
    sc = metrics[["jurisdiction", "n", "nights"]].copy()
    sc["geocode"] = [grade(v, *th["geocode"]) for v in metrics["geocode_rate"]]
    sc["completeness"] = [grade(v, *th["completeness"]) for v in metrics["completeness_rate"]]
    sc["timeliness"] = [grade(v, *th["latency"], higher_is_better=False)
                        for v in metrics["latency"]]
    sc["reconciled"] = np.where(metrics["reconciled_share"] == 1.0, "good", "poor")
    sc["geocode_rate"] = metrics["geocode_rate"].round(3)
    sc["latency_days"] = metrics["latency"].round(1)
    # Co-occurring poor grades usually share one upstream cause.
    dims = ["geocode", "completeness", "timeliness", "reconciled"]
    sc["n_poor"] = (sc[dims] == "poor").sum(axis=1)
    flagged = sc[sc["n_poor"] >= 2]["jurisdiction"].tolist()
    if flagged:
        log.warning("jurisdictions with two or more poor dimensions: %s", flagged)
    # Bin record counts before sharing: the scorecard leaves the engineering team.
    sc["n"] = pd.cut(sc["n"], [0, 50, 200, 1000, 10_000, np.inf],
                     labels=["<50", "50-199", "200-999", "1k-10k", "10k+"])
    return sc.sort_values(["n_poor", "jurisdiction"], ascending=[False, True])
```

Building the scorecard from provenance rather than recomputing it is the design constraint that keeps it trustworthy. The numbers on the scorecard are the numbers the pipeline's gates saw, so a manager reading "Cedar County reconciled every night" knows that the gate passed rather than that someone ran a separate query that might disagree with it.

Binning the record counts before the scorecard is shared is a small disclosure control with a real purpose. A jurisdiction with 23 records in a month is, for a rare condition, a statement about 23 people; a bin of "fewer than 50" answers the question a quality reader actually has — is this rate based on enough data to believe — without publishing the count.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A jurisdiction's geocode quality over twelve months, with the month a reporting system changed marked" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>The Trend Line Is What Gets a Feed Fixed</title>
  <desc>A monthly trend of the rooftop or parcel geocode rate for one county, alongside the state median as a reference line. The county tracks the state closely for seven months, then drops sharply in the month its main hospital changed its reporting system, and stays low for four months until a data-exchange correction restores it. The annotation records that the drop was visible on the scorecard in the first month, which is what prompted the reporting partner to investigate their address capture.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Visible in month one, fixed in month five</text>
  <line x1="80" y1="232" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="232" x2="660" y2="232" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,80 L128,78 L176,82 L224,79 L272,81 L320,78 L368,80 L416,79 L464,81 L512,78 L560,80 L608,79 L655,80" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5" stroke-dasharray="6 4"/>
  <text x="656" y="72" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">state median</text>
  <path d="M80,86 L128,84 L176,88 L224,85 L272,87 L320,84 L368,176 L416,180 L464,174 L512,178 L560,90 L608,86 L655,88" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <line x1="368" y1="232" x2="368" y2="110" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="4 3"/>
  <text x="376" y="128" font-size="9.5" font-weight="700" fill="currentColor">hospital reporting system changed</text>
  <line x1="560" y1="232" x2="560" y2="110" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="4 3"/>
  <text x="552" y="206" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">exchange corrected</text>
  <text x="80" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">Jan</text>
  <text x="368" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">Jul</text>
  <text x="655" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">Dec</text>
  <text x="370" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">Cedar County share of rooftop or parcel geocodes, by month</text>
</svg>

## Validation & Edge Cases

**Thresholds set as round numbers.** An 85% cut-off might sit in the middle of normal variation for one state and far below it for another. Derive the grade boundaries from state-wide history, as the code does.

**Jurisdictions with very few records.** A county with eight records in a month has a match rate that swings from 50% to 100% by chance. Withhold rather than grade; a "poor" grade on eight records is noise that will be read as a finding.

**A dimension graded on a different period.** Timeliness measured over the last week and geocode quality over the last month produce a row whose cells describe different times. Use one period for every dimension on a given scorecard.

**Grades that never change.** A scorecard where every cell is good every month is either describing an unusually clean system or has thresholds too loose to discriminate. Check that the lowest-performing jurisdiction is at least occasionally graded fair.

**Gaming the measure.** Once a scorecard is shared, a partner under pressure may improve the grade
without improving the data — for instance by filling a missing field with a placeholder that passes
the completeness check. Pair each completeness measure with a plausibility check on the values, and
treat a sudden jump to perfect completeness as worth a look rather than a celebration.

**Scorecards compared across different periods.** A partner comparing this month's grade with a
screenshot from last year may be comparing against different thresholds, because the grade
boundaries are re-derived as history accumulates. Print the thresholds on the scorecard itself and
keep the historical versions, so a change in grade can be attributed either to the data or to the
boundaries, never ambiguously to both.

**Dimensions that matter unequally.** Geocode quality at rooftop level barely affects a county-level
report and decides a tract-level cluster analysis. Rather than weighting dimensions into a single
overall score, which hides this, show the dimensions separately and state beside each which products
depend on it.

**Sharing with partners who cannot fix anything.** A scorecard sent to a jurisdiction without an explanation of what each dimension depends on produces concern and no action. Pair each dimension with the upstream step it reflects.

```text
INFO dq.scorecard scorecard period 2026-08-01..2026-08-31: 58 jurisdictions, 4 withheld for small n
WARNING dq.scorecard jurisdictions with two or more poor dimensions: ['Cedar']
```

The small-denominator rule is visible in the raw rates, where the counties with the fewest records swing the most from month to month:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Monthly match rate against record count, with small counties scattering widely and large ones stable" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Small Denominators Produce Noise That Looks Like Findings</title>
  <desc>Monthly geocode match rates for many jurisdictions plotted against the number of records each contributed. Jurisdictions with many records cluster tightly around the state rate. Jurisdictions with few records scatter from very low to perfect by chance alone, forming a funnel shape. A vertical line marks the minimum denominator below which rates are withheld from the scorecard, removing the part of the funnel where a poor grade would be noise rather than a finding.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Withhold the rates in the wide end of the funnel</text>
  <line x1="90" y1="224" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="224" x2="650" y2="224" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,60 C200,110 320,118 645,122" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4" stroke-dasharray="4 3"/>
  <path d="M90,200 C200,150 320,142 645,138" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4" stroke-dasharray="4 3"/>
  <circle cx="104" cy="70" r="3.2" fill="currentColor" opacity="0.7"/><circle cx="112" cy="190" r="3.2" fill="currentColor" opacity="0.7"/>
  <circle cx="126" cy="96" r="3.2" fill="currentColor" opacity="0.7"/><circle cx="138" cy="170" r="3.2" fill="currentColor" opacity="0.7"/>
  <circle cx="150" cy="120" r="3.2" fill="currentColor" opacity="0.7"/><circle cx="162" cy="152" r="3.2" fill="currentColor" opacity="0.7"/>
  <circle cx="230" cy="124" r="3.2" fill="currentColor"/><circle cx="260" cy="136" r="3.2" fill="currentColor"/>
  <circle cx="320" cy="128" r="3.2" fill="currentColor"/><circle cx="380" cy="132" r="3.2" fill="currentColor"/>
  <circle cx="450" cy="129" r="3.2" fill="currentColor"/><circle cx="540" cy="131" r="3.2" fill="currentColor"/>
  <circle cx="620" cy="130" r="3.2" fill="currentColor"/>
  <line x1="190" y1="224" x2="190" y2="56" stroke="currentColor" stroke-width="1.6" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="198" y="62" font-size="9.5" font-weight="700" fill="currentColor">minimum denominator</text>
  <text x="140" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">withheld</text>
  <text x="420" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">graded</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">records contributed in the month</text>
  <text x="74" y="137" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 137)">match rate</text>
</svg>

## Compliance Notes

Record the reporting period, the grade thresholds and the history they were derived from, the minimum denominator for showing a rate, the bins used for record counts, and the provenance runs aggregated. The scorecard is intended to be shared outside the engineering team, so it contains rates and bins only; the underlying per-run metrics stay with the provenance store.

Two uses of the scorecard carry governance weight. When a published product is questioned, the scorecard for its period is the fastest evidence of whether the data behind it were sound. And when a reporting partner's data quality falls, the scorecard is a neutral, consistently computed basis for the conversation — more persuasive than an anecdote, and less likely to be received as an accusation, because every partner sees the same measures applied to everyone.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a Shareable Data Quality Scorecard for Surveillance Geography",
  "description": "Aggregate per-jurisdiction geocode quality, completeness, timeliness and reconciliation from pipeline provenance, grade against historical thresholds, and withhold rates on small denominators before sharing.",
  "step": [
    { "@type": "HowToStep", "name": "Build from provenance", "text": "Aggregate the metrics the pipeline's gates actually measured rather than recomputing them, so the scorecard cannot disagree with the gate decisions." },
    { "@type": "HowToStep", "name": "Report per jurisdiction", "text": "Compute every dimension separately for each reporting jurisdiction over one common period, since a state average hides a failing feed." },
    { "@type": "HowToStep", "name": "Grade from history", "text": "Set grade boundaries at percentiles of state-wide historical values rather than round numbers." },
    { "@type": "HowToStep", "name": "Withhold small denominators", "text": "Show no rate for jurisdictions below a minimum record count, and bin record counts before the scorecard leaves the team." },
    { "@type": "HowToStep", "name": "Surface co-occurrence", "text": "Flag jurisdictions with poor grades on two or more dimensions, which usually share a single upstream cause." },
    { "@type": "HowToStep", "name": "Explain each dimension", "text": "Pair every dimension with the upstream step it reflects so a reporting partner knows what to fix." }
  ]
}
</script>

## Related Topics

- [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/) — the parent guide and the checks whose results this surfaces.
- [Alerting on Pipeline Failures Without Leaking Protected Data](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/alerting-on-pipeline-failures-without-leaking-phi/) — the interrupting channel, for everything too urgent to wait for the scorecard.
- [Measuring Geocoder Match Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) — why the geocode dimension matters analytically, not only operationally.
