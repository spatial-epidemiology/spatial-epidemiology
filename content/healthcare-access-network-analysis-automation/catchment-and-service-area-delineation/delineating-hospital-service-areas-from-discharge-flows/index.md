---
title: "Delineating Hospital Service Areas From Discharge Flows"
description: "Building hospital service areas from state discharge data: pooling patient origin flows by ZIP code, assigning areas by plurality, handling suppressed cells and small counts, and producing a versioned service-area file with the basis of every assignment."
slug: "delineating-hospital-service-areas-from-discharge-flows"
type: "howto"
breadcrumb: "Service Areas From Discharges"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Delineating Hospital Service Areas From Discharge Flows

This guide, part of [Catchment & Service Area Delineation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/), walks through building utilisation-based hospital service areas from a state inpatient discharge database.

## Problem Context & Constraints

A state health department wants hospital service areas for three purposes: to compute facility-level rates of preventable admissions, to supply nonprofit hospitals with a consistent community definition for their needs assessments, and to see where hospital markets overlap. The data are a state inpatient discharge database with patient ZIP code, facility identifier and discharge date for every stay.

The method is the one popularised by the Dartmouth Atlas: each ZIP code is assigned to the hospital that receives the most of its residents' discharges, and the hospital's service area is the set of ZIP codes assigned to it. Simple in principle, it runs into four practical problems. **Small counts**: rural ZIP codes with a few dozen discharges a year have unstable pluralities. **Non-residential ZIP codes**: post office boxes and unique ZIP codes have no area and must be mapped to the ZIP Code Tabulation Area that contains them. **Out-of-state and missing ZIP codes**: some records cannot be placed. **Suppression**: if the analyst works from a public-use file, cells below a threshold are already suppressed.

The constraint that shapes everything else is that the service-area file must be reproducible and explainable: a hospital that disputes its service area should be able to see exactly why each ZIP code was assigned where it was.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Discharge records flow into a ZIP by hospital matrix and then into service areas" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>From Discharge Records to Service Areas</title>
  <desc>Discharge records carrying patient ZIP code and hospital identifier are cleaned: post office box ZIP codes are mapped to their containing tabulation area, and out-of-state or missing codes are set aside and counted. The cleaned records are pooled into a matrix of ZIP code tabulation areas by hospitals. Each area is assigned to the hospital with the most discharges, and hospitals with their assigned areas form service areas, each area carrying the basis for its assignment.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Records, matrix, assignment, service areas</text>
  <rect x="24" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="109" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Discharges</text>
  <text x="109" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">patient ZIP</text>
  <text x="109" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">hospital ID, date</text>
  <line x1="194" y1="135" x2="214" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="214" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="299" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Clean</text>
  <text x="299" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">PO box ZIP to ZCTA</text>
  <text x="299" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">set aside unplaceable</text>
  <line x1="384" y1="135" x2="404" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="404" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="489" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Matrix</text>
  <text x="489" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">ZCTA × hospital</text>
  <text x="489" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">3 years pooled</text>
  <line x1="574" y1="135" x2="594" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="594" y="60" width="162" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="675" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Service areas</text>
  <text x="675" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">plurality assignment</text>
  <text x="675" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">basis per area</text>
  <text x="390" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">count every record set aside — the share that cannot be placed is part of the result</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4, `geopandas` 0.14.4
- A state inpatient discharge database with patient ZIP code, facility identifier and discharge date, under a data use agreement
- A ZIP code to ZCTA crosswalk for the relevant census vintage, including post office box and unique ZIP codes
- ZCTA boundaries and population for the same vintage
- Drive-time nearest-hospital assignments for fallback, from [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/)
- A hospital inventory with stable identifiers, merger history, and open and close dates

## Step-by-Step Solution

Clean and map ZIP codes to ZCTAs, pool three years, compute plurality with share and count, fall back to travel time for thin areas, and write a versioned file with the basis of every assignment.

```python
# Hospital service areas from state discharge data.
# Pinned: pandas==2.2.2, numpy==1.26.4, geopandas==0.14.4
import hashlib
import logging
from pathlib import Path

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("hsa")

YEARS = (2023, 2024, 2025)
MIN_DISCHARGES = 20
MIN_SHARE = 0.30


def clean(dis: pd.DataFrame, zip_to_zcta: pd.DataFrame, state_zctas: set) -> pd.DataFrame:
    d = dis[dis["year"].isin(YEARS)].copy()
    d["zip"] = d["patient_zip"].astype(str).str[:5]
    d = d.merge(zip_to_zcta[["zip", "zcta"]], on="zip", how="left")
    reasons = np.select(
        [d["patient_zip"].isna(), d["zcta"].isna(), ~d["zcta"].isin(state_zctas)],
        ["missing_zip", "unmapped_zip", "out_of_state"], default="ok")
    d["exclusion"] = reasons
    counts = d["exclusion"].value_counts()
    log.info("records=%d excluded=%s", len(d), counts.drop("ok", errors="ignore").to_dict())
    return d[d["exclusion"] == "ok"]


def merge_hospital_ids(d: pd.DataFrame, lineage: pd.DataFrame) -> pd.DataFrame:
    """Map historical facility IDs to current IDs so mergers do not split flows."""
    m = dict(zip(lineage["old_id"], lineage["current_id"]))
    d = d.copy()
    d["hospital"] = d["facility_id"].map(lambda x: m.get(x, x))
    return d


def assign(d: pd.DataFrame, nearest: pd.Series) -> pd.DataFrame:
    flows = d.groupby(["zcta", "hospital"]).size().unstack(fill_value=0)
    total = flows.sum(axis=1)
    top = flows.idxmax(axis=1)
    top_n = flows.max(axis=1)
    second = flows.apply(lambda r: r.nlargest(2).iloc[-1] if (r > 0).sum() > 1 else 0, axis=1)
    out = pd.DataFrame({"hospital": top, "discharges": total,
                        "top_share": top_n / total, "margin": (top_n - second) / total})
    out["basis"] = np.where(out["discharges"] < MIN_DISCHARGES, "travel_time",
                    np.where(out["top_share"] < MIN_SHARE, "split", "plurality"))
    thin = out["basis"] == "travel_time"
    out.loc[thin, "hospital"] = nearest.reindex(out.index[thin]).to_numpy()
    return out


def write(out: pd.DataFrame, path: Path, meta: dict) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(path, index_label="zcta")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
    pd.Series({**meta, "sha256_16": digest}).to_json(path.with_suffix(".meta.json"))
    log.info("wrote %s: zctas=%d hospitals=%d plurality=%d split=%d travel_time=%d",
             path.name, len(out), out["hospital"].nunique(),
             int((out.basis == "plurality").sum()), int((out.basis == "split").sum()),
             int((out.basis == "travel_time").sum()))
    return digest
```

The `margin` column — the lead of the top hospital over the second, as a share of discharges — is the best single indicator of how firmly a ZIP code belongs to its hospital. A 48 percent share with the second hospital at 44 percent is a close contest that could flip next year; a 45 percent share with no other hospital above 10 percent is a firm assignment despite the lower share.

Merging historical facility identifiers into current ones before pooling is essential in states with hospital consolidation. Without it, a hospital that changed identifier mid-period appears as two smaller hospitals, and each loses ZIP codes it would have won combined.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Top share versus margin for ZIP code assignments, distinguishing firm and contested assignments" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Share Is Not the Same as Firmness</title>
  <desc>A scatter of ZIP code tabulation areas with the top hospital's share on the horizontal axis and its margin over the second hospital on the vertical axis. Points in the upper region have large margins and are firm assignments. Points near the bottom have small margins even when the top share is high, because a second hospital is close behind; these contested areas are the ones likely to change next year. A shaded band marks margins below ten percentage points.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Margin over the runner-up tells you what will move</text>
  <rect x="80" y="196" width="600" height="34" fill="currentColor" fill-opacity="0.1"/>
  <text x="676" y="218" text-anchor="end" font-size="9" fill="currentColor">contested: margin under 10 points</text>
  <line x1="80" y1="230" x2="680" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="50" x2="80" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="380" y="256" text-anchor="middle" font-size="9.5" fill="currentColor">top hospital's share of discharges</text>
  <text x="90" y="62" font-size="9.5" fill="currentColor">margin over second</text>
  <circle cx="560" cy="80" r="4" fill="currentColor"/>
  <circle cx="610" cy="70" r="4" fill="currentColor"/>
  <circle cx="480" cy="110" r="4" fill="currentColor"/>
  <circle cx="400" cy="140" r="4" fill="currentColor"/>
  <circle cx="330" cy="160" r="4" fill="currentColor"/>
  <circle cx="420" cy="212" r="4" fill="currentColor" fill-opacity="0.5"/>
  <circle cx="300" cy="220" r="4" fill="currentColor" fill-opacity="0.5"/>
  <circle cx="520" cy="206" r="4" fill="currentColor" fill-opacity="0.5"/>
  <circle cx="220" cy="224" r="4" fill="currentColor" fill-opacity="0.5"/>
  <text x="380" y="274" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a 50% share can still be contested if the runner-up has 44%</text>
</svg>

## Validation & Edge Cases

**Unplaceable records.** Report the share of records excluded for missing, unmapped or out-of-state ZIP codes, by hospital. A hospital near the state line may lose a quarter of its records to out-of-state residence, which does not change its in-state service area but does change how its volumes should be read.

**Post office box ZIP codes.** In rural areas many residents use post office boxes with ZIP codes that have no tabulation area of their own. The crosswalk maps them to the containing ZCTA; without it, those discharges vanish and rural ZCTAs fall below the minimum count.

**Transfers.** A patient admitted to a community hospital and transferred to a tertiary centre generates two discharges. Counting both credits the tertiary centre with a flow that reflects referral, not choice. For service areas, keep the first admission of each episode, or exclude discharges with an admission source of transfer.

**Newborns and obstetrics.** Births are a large share of discharges and concentrate in hospitals with obstetric units, pulling ZIP codes towards them. For general service areas, exclude normal newborn discharges; for obstetric service areas, use only those.

**Hospitals that win no ZIP code.** Small hospitals near large ones may be the plurality in no area. They still serve a population. Report them as having no service area under this method, and consider a secondary assignment by share threshold so they can be given a community definition.

**Validation against known markets.** Compare the resulting service areas with previous delineations, published Dartmouth hospital service areas if the geography matches, or local knowledge from hospital planners. Large disagreements usually trace to a data problem — an identifier change, a missing year — rather than to a real shift.

**Service lines hidden inside all-cause flows.** A hospital that dominates cardiac surgery across a region but is one of several choices for routine admissions will not show its cardiac reach in an all-cause delineation. Where a program needs service-line catchments — obstetrics, behavioural health, cardiac care — delineate each separately on discharges filtered by diagnosis-related group or service line, and publish them as distinct files rather than as variants of the general one.

**Military, veterans' and tribal facilities.** Federal facilities often do not report to state discharge databases. Their patients are missing from the flows, so the ZIP codes around a veterans' medical centre may be assigned to a community hospital that serves only part of their residents. Note these gaps where the facilities are known.

```text
INFO hsa records=1284310 excluded={'out_of_state': 38211, 'unmapped_zip': 4102, 'missing_zip': 917}
INFO hsa wrote hsa_2023_2025.csv: zctas=1068 hospitals=119 plurality=881 split=74 travel_time=113
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Breakdown of ZIP code tabulation areas by assignment basis" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>How the Areas Were Assigned</title>
  <desc>A stacked bar of one thousand and sixty-eight ZIP code tabulation areas. Eight hundred and eighty-one were assigned by clear plurality. Seventy-four were split, with no hospital receiving thirty percent of discharges. One hundred and thirteen fell back to their nearest hospital by drive time because they had fewer than twenty pooled discharges. The breakdown is published with the service-area file so users know which assignments rest on patient flows.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1,068 areas by basis of assignment</text>
  <rect x="60" y="70" width="495" height="60" fill="currentColor" fill-opacity="0.34"/>
  <text x="307" y="105" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">881 plurality</text>
  <rect x="555" y="70" width="42" height="60" fill="currentColor" fill-opacity="0.16"/>
  <text x="576" y="150" text-anchor="middle" font-size="9.5" fill="currentColor">74 split</text>
  <rect x="597" y="70" width="63" height="60" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3"/>
  <text x="640" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">113 travel time</text>
  <text x="370" y="214" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">published with the file so users know which assignments rest on patient flows</text>
</svg>

## Compliance Notes

Store the discharge years, inclusion and exclusion rules, the ZIP to ZCTA crosswalk version, the facility lineage table, thresholds, the fallback network and date, and the file hash. Publish the service-area file with its basis column and the assignment breakdown.

The discharge data are protected health information under the state's data use agreement. The service-area file, which lists areas, hospitals and bases, is generally releasable. The discharge counts, shares and margins by ZIP code and hospital are not, because a small ZIP code's count at a particular hospital can be identifying. Release the file without counts, or with counts subject to the program's suppression rules.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Delineate Hospital Service Areas From State Discharge Flows",
  "description": "Clean discharge ZIP codes, merge facility lineage, pool three years into a ZCTA by hospital matrix, assign by plurality with travel-time fallback, and publish a versioned file with the basis of each assignment.",
  "step": [
    { "@type": "HowToStep", "name": "Clean and map ZIP codes", "text": "Map patient ZIP codes, including post office box codes, to tabulation areas and count records that cannot be placed." },
    { "@type": "HowToStep", "name": "Merge facility lineage", "text": "Map historical facility identifiers to current ones so mergers and identifier changes do not split flows." },
    { "@type": "HowToStep", "name": "Filter episodes", "text": "Exclude transfer-in admissions and normal newborn discharges for general service areas." },
    { "@type": "HowToStep", "name": "Assign by plurality", "text": "Pool three years, assign each area to its top hospital, and record share, margin and whether the area is split." },
    { "@type": "HowToStep", "name": "Fall back for thin areas", "text": "Assign areas with fewer than the minimum discharges to their nearest hospital by drive time." },
    { "@type": "HowToStep", "name": "Version and publish", "text": "Write the file with its basis column and hash, and release counts only under suppression rules." }
  ]
}
</script>

## Related Topics

- [Catchment & Service Area Delineation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/) — the parent guide.
- [Stabilizing Catchment Boundaries Across Years](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/stabilizing-catchment-boundaries-across-years/) — damping year-to-year reassignment of contested areas.
- [Mapping State Small-Cell Rules Into a Policy File](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/mapping-state-small-cell-rules-into-a-policy-file/) — the suppression rules for any released flow table.
