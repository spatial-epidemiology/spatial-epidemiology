---
title: "Stabilizing Catchment Boundaries Across Years"
description: "Re-delineating catchments every year moves boundaries on noise and breaks every trend computed on them. Hysteresis rules, rolling pooling windows and change reports that keep service areas stable until patient behaviour has genuinely shifted."
slug: "stabilizing-catchment-boundaries-across-years"
type: "howto"
breadcrumb: "Stabilizing Catchments"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Stabilizing Catchment Boundaries Across Years

This guide, part of [Catchment & Service Area Delineation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/), addresses what happens after the first delineation: keeping boundaries steady enough that facility rates can be compared from one year to the next.

## Problem Context & Constraints

A hospital's preventable admission rate for 2025 divides its admissions by its service-area population. If the service area gained three ZIP codes between 2024 and 2025, the denominator rose, and the rate may fall even though nothing about care changed. Multiply that across a hundred hospitals re-delineated every year and trend analysis becomes an analysis of boundary changes.

Most year-to-year reassignments are noise. A rural ZIP code with 45 discharges, split 21 to 19 between two hospitals, will flip whenever a handful of patients choose differently. Some reassignments are real: a hospital closes its obstetric unit, a new facility opens, an insurer changes its network. The task is to let real changes through and hold back noise.

Three tools work together. **Rolling pooling windows** — a three-year window advanced one year at a time — smooth the flow matrix so that one unusual year cannot move an area on its own. **Hysteresis** — an area changes assignment only if the challenger's lead exceeds a margin, and the lead persists for more than one window — stops areas that are near a tie from flipping back and forth. **Event overrides** — forced re-evaluation when a facility opens, closes or merges — make sure the rules do not hold back changes that are known to be real.

<svg viewBox="0 0 780 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Assignment of a contested ZIP code over six years with and without hysteresis" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Hysteresis Stops Flip-Flopping</title>
  <desc>Two rows showing a contested ZIP code's assignment each year from 2020 to 2025. Without hysteresis, the plurality switches between hospital A and hospital B four times as small patient counts vary. With hysteresis, requiring a challenger to lead by more than ten points for two consecutive windows, the area stays with hospital A until 2024, when hospital B's lead has persisted, and then switches once.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">One contested area, six annual delineations</text>
  <text x="140" y="80" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">plurality only</text>
  <rect x="160" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="205" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="252" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.12"/>
  <text x="297" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">B</text>
  <rect x="344" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="389" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="436" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.12"/>
  <text x="481" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">B</text>
  <rect x="528" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="573" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="620" y="60" width="90" height="34" fill="currentColor" fill-opacity="0.12"/>
  <text x="665" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">B</text>
  <text x="140" y="150" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">with hysteresis</text>
  <rect x="160" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="205" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="252" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="297" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="344" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="389" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="436" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="481" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>
  <rect x="528" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.12"/>
  <text x="573" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">B</text>
  <rect x="620" y="130" width="90" height="34" fill="currentColor" fill-opacity="0.12"/>
  <text x="665" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">B</text>
  <text x="205" y="190" text-anchor="middle" font-size="9" fill="currentColor">2020</text>
  <text x="297" y="190" text-anchor="middle" font-size="9" fill="currentColor">2021</text>
  <text x="389" y="190" text-anchor="middle" font-size="9" fill="currentColor">2022</text>
  <text x="481" y="190" text-anchor="middle" font-size="9" fill="currentColor">2023</text>
  <text x="573" y="190" text-anchor="middle" font-size="9" fill="currentColor">2024</text>
  <text x="665" y="190" text-anchor="middle" font-size="9" fill="currentColor">2025</text>
  <text x="390" y="230" text-anchor="middle" font-size="10" fill="currentColor">five switches become one — at the point B's lead has persisted</text>
  <text x="390" y="258" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">challenger must lead by more than 10 points in two consecutive windows</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4
- Annual flow matrices of residential area by facility, built as in [Delineating Hospital Service Areas From Discharge Flows](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/delineating-hospital-service-areas-from-discharge-flows/)
- The previous year's published catchment file with its basis column
- A facility event log: openings, closures, mergers and service-line changes, with dates
- A consistent geography across years, or a crosswalk between vintages

## Step-by-Step Solution

Compute the current window's flows, compare each area's current assignment with its strongest challenger, change only when the lead passes the margin for the required number of windows or when a facility event forces re-evaluation, and emit a change report.

```python
# Stable year-over-year catchment updates with hysteresis and event overrides.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("stable_catchments")

WINDOW = 3            # years pooled per delineation
MARGIN = 0.10         # challenger must lead the incumbent by this share
PERSIST = 2           # ...in this many consecutive windows


def window_flows(annual: dict[int, pd.DataFrame], end_year: int) -> pd.DataFrame:
    years = range(end_year - WINDOW + 1, end_year + 1)
    return sum(annual[y] for y in years).fillna(0)


def challenger_lead(flows: pd.DataFrame, incumbent: pd.Series) -> pd.DataFrame:
    shares = flows.div(flows.sum(axis=1), axis=0)
    inc_share = pd.Series([shares.at[a, h] if h in shares.columns else 0.0
                           for a, h in incumbent.reindex(shares.index).items()], index=shares.index)
    top = shares.idxmax(axis=1)
    return pd.DataFrame({"incumbent": incumbent.reindex(shares.index), "challenger": top,
                         "lead": shares.max(axis=1) - inc_share})


def update(prev: pd.DataFrame, flows: pd.DataFrame, events: pd.DataFrame, year: int) -> pd.DataFrame:
    """prev: index area; columns hospital, pending_challenger, pending_count."""
    c = challenger_lead(flows, prev["hospital"])
    evented = set(events.loc[events["year"] == year, "facility_id"])
    rows = {}
    for area, r in c.iterrows():
        old = prev.loc[area] if area in prev.index else None
        hospital = old["hospital"] if old is not None else r["challenger"]
        pend = old["pending_challenger"] if old is not None else None
        count = int(old["pending_count"]) if old is not None else 0
        reason = "new_area" if old is None else ""

        if hospital in evented or r["challenger"] in evented:
            # Facility events force re-evaluation without hysteresis.
            if r["challenger"] != hospital:
                hospital, reason = r["challenger"], "facility_event"
            pend, count = None, 0
        elif r["challenger"] != hospital and r["lead"] > MARGIN:
            count = count + 1 if pend == r["challenger"] else 1
            pend = r["challenger"]
            if count >= PERSIST:
                hospital, reason, pend, count = r["challenger"], "persistent_lead", None, 0
        else:
            pend, count = None, 0
        rows[area] = {"hospital": hospital, "pending_challenger": pend,
                      "pending_count": count, "change_reason": reason}

    out = pd.DataFrame.from_dict(rows, orient="index")
    log.info("year=%d areas=%d persistent_switches=%d event_switches=%d pending=%d",
             year, len(out), int((out.change_reason == "persistent_lead").sum()),
             int((out.change_reason == "facility_event").sum()),
             int((out.pending_count > 0).sum()))
    return out
```

Pending challengers are the useful middle state. An area whose challenger has led once is not yet reassigned, but it is flagged, and planners know it may move next year. Publishing the pending list with each release gives hospitals notice before a boundary change affects their rates. It also gives analysts a way to test sensitivity: recomputing facility rates as if every pending area had already moved shows the largest boundary effect the next release could bring.

Facility events bypass hysteresis because the reason for waiting — uncertainty about whether a change is real — does not apply. When a hospital closes, its areas must move this year; when one opens, its early flows are an understatement, so re-evaluate in the year it opens and again two years later.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Annual reassignments with plurality-only updates versus stabilised updates" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Fewer Changes, and the Ones That Remain Are Real</title>
  <desc>Paired bars for five update years show the number of areas reassigned. Plurality-only updates reassign between seventy and ninety areas each year. Stabilised updates reassign between eight and fifteen, except in 2023, when a hospital closure forces thirty-four areas to move. The stabilised series shows spikes only where facility events occurred, so each spike has an explanation.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Areas reassigned per year</text>
  <line x1="80" y1="220" x2="680" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="110" y="70" width="34" height="150" fill="currentColor" fill-opacity="0.16"/>
  <rect x="146" y="196" width="34" height="24" fill="currentColor" fill-opacity="0.45"/>
  <text x="145" y="240" text-anchor="middle" font-size="9" fill="currentColor">2021</text>
  <rect x="226" y="86" width="34" height="134" fill="currentColor" fill-opacity="0.16"/>
  <rect x="262" y="200" width="34" height="20" fill="currentColor" fill-opacity="0.45"/>
  <text x="261" y="240" text-anchor="middle" font-size="9" fill="currentColor">2022</text>
  <rect x="342" y="62" width="34" height="158" fill="currentColor" fill-opacity="0.16"/>
  <rect x="378" y="152" width="34" height="68" fill="currentColor" fill-opacity="0.45"/>
  <text x="377" y="240" text-anchor="middle" font-size="9" fill="currentColor">2023</text>
  <text x="395" y="146" text-anchor="middle" font-size="8.5" fill="currentColor">closure</text>
  <rect x="458" y="80" width="34" height="140" fill="currentColor" fill-opacity="0.16"/>
  <rect x="494" y="190" width="34" height="30" fill="currentColor" fill-opacity="0.45"/>
  <text x="493" y="240" text-anchor="middle" font-size="9" fill="currentColor">2024</text>
  <rect x="574" y="92" width="34" height="128" fill="currentColor" fill-opacity="0.16"/>
  <rect x="610" y="204" width="34" height="16" fill="currentColor" fill-opacity="0.45"/>
  <text x="609" y="240" text-anchor="middle" font-size="9" fill="currentColor">2025</text>
  <rect x="200" y="40" width="14" height="10" fill="currentColor" fill-opacity="0.16"/>
  <text x="220" y="49" font-size="9" fill="currentColor">plurality only</text>
  <rect x="340" y="40" width="14" height="10" fill="currentColor" fill-opacity="0.45"/>
  <text x="360" y="49" font-size="9" fill="currentColor">stabilised</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">every spike in the stabilised series has a facility event behind it</text>
</svg>

## Validation & Edge Cases

**Backtesting the rules.** Run the stabilised procedure over past years and compare against plurality-only delineation. Check that areas that moved under plurality-only and stayed under the rules were genuinely contested — near-ties in the flows — and that real shifts, such as those after a known closure, were let through within one or two windows.

**Margins that are too wide.** A margin of 25 points will hold back genuine changes for years. Set the margin from observed noise: compute the year-to-year standard deviation of the top share in areas with no facility events, and set the margin at about twice that.

**Geography changes.** A new census vintage changes ZCTA boundaries, which is a forced re-delineation of its own. Crosswalk flows to the new geography, re-delineate from scratch with the rolling window, and publish a bridge showing how old areas map to new ones.

**Mergers.** When two hospitals merge under one identifier, areas split between them become firm assignments to the merged entity. Treat a merger as a facility event for both identifiers, and backfill the lineage table so past windows are recomputed on the merged identifier for comparison.

**Trend analysis across a boundary change.** Where a change is unavoidable, compute rates for the change year on both the old and new catchment, and report both. Analysts can then separate the effect of the boundary from the change in the outcome.

**Small-count areas that fall back to travel time.** Areas assigned by travel time because they have too few patients should not flip between travel-time and flow-based assignment as their counts hover around the minimum. Apply the same persistence rule to the switch between bases: an area moves to a flow-based assignment only after it has cleared the minimum count in two consecutive windows.

**Pending lists that never resolve.** Some areas keep a challenger that leads once, falls back, then leads again, resetting the counter every time. Log areas that have entered the pending state three or more times in five years; they are structurally shared and are better labelled as shared than held with one hospital indefinitely.

**Service-line catchments on a different cycle.** Obstetric or behavioural health catchments built from much smaller flows are noisier than general ones. Use a longer window or a wider margin for them rather than the general settings, and document the difference so that no one compares the two sets of boundaries as if they were built the same way.

```text
INFO stable_catchments year=2025 areas=1068 persistent_switches=9 event_switches=0 pending=23
INFO stable_catchments bridge: 2020->2030 ZCTA crosswalk not yet required
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The contents of an annual catchment change report" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Annual Change Report</title>
  <desc>Three boxes describe what each annual release includes alongside the catchment file. Changed areas lists each reassigned area with old and new facility and the reason, either persistent lead or facility event. Pending areas lists areas whose challenger has led once and may change next year. Denominator impact shows, per facility, the change in catchment population caused by reassignments, so rate users can separate boundary effects from outcome changes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Published with every catchment release</text>
  <rect x="30" y="50" width="210" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="135" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Changed areas</text>
  <text x="135" y="106" text-anchor="middle" font-size="9.5" fill="currentColor">old and new facility</text>
  <text x="135" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">reason for change</text>
  <rect x="265" y="50" width="210" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="370" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Pending areas</text>
  <text x="370" y="106" text-anchor="middle" font-size="9.5" fill="currentColor">challenger has led once</text>
  <text x="370" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">may change next year</text>
  <rect x="500" y="50" width="210" height="130" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="605" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Denominator impact</text>
  <text x="605" y="106" text-anchor="middle" font-size="9.5" fill="currentColor">population change</text>
  <text x="605" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">per facility</text>
  <text x="370" y="218" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">lets rate users separate boundary effects from real change</text>
</svg>

## Compliance Notes

Record the window length, margin and persistence settings, the facility event log used, each year's change report, pending list and denominator impact table, and the version lineage linking every catchment file to its predecessor.

Hospitals subject to community health needs assessment requirements rely on these boundaries, and a change can alter which populations a hospital is expected to serve. Give affected facilities advance notice through the pending list, provide a route to query an assignment, and keep a record of queries and outcomes alongside the release.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Stabilize Healthcare Catchment Boundaries Across Years",
  "description": "Use rolling pooling windows, hysteresis and facility event overrides to keep catchment boundaries stable, and publish a change report with each release.",
  "step": [
    { "@type": "HowToStep", "name": "Pool a rolling window", "text": "Sum annual flow matrices over a three-year window advanced one year at a time." },
    { "@type": "HowToStep", "name": "Identify challengers", "text": "For each area, compare the incumbent facility's share with the leading facility's share." },
    { "@type": "HowToStep", "name": "Apply hysteresis", "text": "Reassign only when a challenger leads by more than the margin in the required number of consecutive windows." },
    { "@type": "HowToStep", "name": "Override on facility events", "text": "Re-evaluate areas immediately when a facility opens, closes, merges or changes service lines." },
    { "@type": "HowToStep", "name": "Publish the change report", "text": "Release changed areas with reasons, pending areas and per-facility denominator impact with each catchment file." }
  ]
}
</script>

## Related Topics

- [Catchment & Service Area Delineation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/) — the parent guide.
- [Comparing Fixed-Radius and Network Catchments](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/comparing-fixed-radius-and-network-catchments/) — an alternative definition that is stable by construction.
- [Crosswalking 2010 to 2020 Census Tracts for Trend Analysis](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/crosswalking-2010-to-2020-census-tracts-for-trend-analysis/) — handling geography changes between vintages.
