---
title: "Catchment & Service Area Delineation"
description: "Hospital and clinic catchments decide which population a facility is accountable for, which denominators its rates use and where outreach is planned. Delineating service areas from patient flows, travel time or fixed radii, choosing between them, and keeping boundaries stable across years."
slug: "catchment-and-service-area-delineation"
type: "topic"
breadcrumb: "Catchments & Service Areas"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Catchment & Service Area Delineation

This guide is part of the [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) section. It covers how to draw the boundary of the population a facility serves — a question that sits underneath community health needs assessments, facility-level rates, outreach planning and every access metric that divides supply by a population.

## Concept & Epidemiological Alignment

A catchment is the geographic population attributed to a facility. It is a modelling decision, not a fact of nature: patients do not carry a label saying which hospital is theirs, and most areas send patients to several facilities. The catchment converts that messy reality into a set of areas — ZIP codes, tracts or block groups — assigned to each facility, so that the facility can have a denominator.

Three families of method are in common use, and they answer different questions.

**Utilisation-based catchments** use where patients actually go. Discharge records, visit records or claims show, for each residential area, how many patients used each facility. An area is assigned to the facility that receives the plurality of its patients, or the facility's catchment is defined as the areas that together supply a set share of its patients. The Dartmouth hospital service areas are the classic example. These catchments describe revealed behaviour, including the effects of insurance networks, referral patterns and reputation.

**Travel-time catchments** use geography. An area belongs to the nearest facility by drive time, or to every facility within a threshold. These describe potential access: who could reach the facility, whether or not they do. They are simpler to compute, need no patient data and can be drawn for facilities that do not yet exist.

**Fixed-radius catchments** draw a circle around each facility. They are easy to explain and easy to criticise, since a 10-mile circle crosses rivers without bridges and ignores road networks. They survive because some regulations and grant programs define service areas this way.

The choice matters epidemiologically because the catchment becomes a denominator. A facility's readmission rate, its screening coverage or its share of community need all divide by the catchment population. A catchment drawn too wide dilutes a facility's rates; one drawn too narrow inflates them. And catchments that change from year to year break every trend computed on them — a rate that rises because the catchment shrank is not a change in health.

Catchments also carry equity consequences. A utilisation-based catchment reflects who currently uses the facility. If a population avoids a hospital because of cost, language or past experience, a utilisation catchment excludes them, and the hospital's community health needs assessment will never count them. A travel-time catchment includes them, and so shows the gap between who could be served and who is served — often the most useful single comparison the method produces.

## Method Choices

| Approach | Input | Describes | Main weakness |
|---|---|---|---|
| Plurality of discharges | Patient origin by area | Revealed use | Excludes non-users; unstable in small areas |
| Share-of-volume threshold | Patient origin by area | Core service population | Overlapping catchments |
| Nearest by travel time | Road or transit network | Potential access | Ignores choice and insurance |
| Travel-time threshold | Road or transit network | Reachable population | Overlap; threshold choice |
| Fixed radius | Facility point | Regulatory service area | Ignores networks and barriers |

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three catchments for the same hospital: from patient flows, from drive time and from a fixed radius" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>One Hospital, Three Catchments</title>
  <desc>Three panels showing the catchment of the same hospital. The utilisation-based catchment follows the areas that send most of their patients to the hospital; it extends along a highway corridor and excludes a nearby neighbourhood whose residents mostly use another system. The drive-time catchment follows the road network within thirty minutes and includes that neighbourhood. The fixed-radius catchment is a circle that crosses a river into areas with no bridge and no practical access. Each gives a different population and a different denominator.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Three defensible boundaries, three different denominators</text>
  <rect x="20" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="138" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Patient flows</text>
  <path d="M70,110 L150,96 L230,130 L200,200 L120,210 L90,170 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="138" cy="150" r="5" fill="currentColor"/>
  <rect x="90" y="120" width="30" height="24" fill="var(--surface)" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2"/>
  <text x="138" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">pop. 412,000 — excludes non-users</text>
  <rect x="272" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="390" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">30-minute drive</text>
  <path d="M310,120 L370,90 L460,110 L480,170 L420,214 L330,196 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="390" cy="150" r="5" fill="currentColor"/>
  <text x="390" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">pop. 538,000 — potential access</text>
  <rect x="524" y="46" width="236" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="642" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">10-mile radius</text>
  <circle cx="642" cy="150" r="64" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/>
  <circle cx="642" cy="150" r="5" fill="currentColor"/>
  <path d="M690,76 C676,120 700,170 686,226" fill="none" stroke="currentColor" stroke-width="3" opacity="0.4"/>
  <text x="642" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">pop. 601,000 — crosses river</text>
  <text x="390" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the gap between the first two panels is the population that could use the hospital but does not</text>
</svg>

## Spatial Data Prerequisites

Utilisation-based delineation needs **patient origin data**: counts of discharges or visits by residential area and facility, over a period long enough to be stable — usually two to three years pooled. State hospital discharge databases supply this at ZIP code level for inpatient care; outpatient and emergency department databases do so in some states. Counts below the small-cell threshold are often suppressed in public extracts, so delineation from public data must work with suppressed cells, while delineation from restricted data must handle the output as potentially disclosive.

Travel-time delineation needs a **routable network** — road for drive time, GTFS feeds for transit, as covered in [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — and **population-weighted origins** for each area, since a tract centroid in a large rural tract can sit far from where its residents live.

All methods need a **facility inventory** with stable identifiers, service lines and open and close dates, and a **geography that is consistent across years**. ZIP Code Tabulation Areas change between census vintages, and a catchment defined on 2010 ZCTAs cannot be applied to 2020 counts without a crosswalk, as described in [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/).

Work in a projected metric coordinate reference system for any distance calculation, and keep population denominators on the same geography and vintage as the catchment areas.

## Production Implementation

The core of a utilisation-based delineation is a flow matrix — residential areas by facilities — from which each area is assigned by plurality, with rules for areas that are too small or too split to assign reliably.

```python
# Plurality-based service areas from patient origin flows, with stability rules.
# Pinned: pandas==2.2.2, numpy==1.26.4, geopandas==0.14.4
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("catchments")

MIN_PATIENTS = 20        # areas with fewer pooled discharges are assigned by travel time
MIN_SHARE = 0.30         # plurality must reach this share to count as a clear assignment


def flow_matrix(discharges: pd.DataFrame) -> pd.DataFrame:
    """Rows: residential area; columns: facility; values: pooled discharge counts."""
    return (discharges.groupby(["origin_area", "facility_id"]).size()
                      .unstack(fill_value=0))


def assign_plurality(flows: pd.DataFrame) -> pd.DataFrame:
    total = flows.sum(axis=1)
    top = flows.idxmax(axis=1)
    share = flows.max(axis=1) / total.replace(0, np.nan)
    out = pd.DataFrame({"facility_id": top, "share": share, "patients": total})
    out["basis"] = np.where(total < MIN_PATIENTS, "too_few",
                    np.where(share < MIN_SHARE, "split", "plurality"))
    return out


def fill_by_travel_time(assign: pd.DataFrame, nearest: pd.Series) -> pd.DataFrame:
    """Areas with too few patients take their nearest facility by drive time."""
    a = assign.copy()
    weak = a["basis"] == "too_few"
    a.loc[weak, "facility_id"] = nearest.reindex(a.index[weak]).to_numpy()
    a.loc[weak, "basis"] = "travel_time"
    return a


def contiguity_check(areas: gpd.GeoDataFrame, assign: pd.DataFrame) -> pd.Series:
    """Count separate pieces per catchment; many pieces signal unstable assignment."""
    g = areas.join(assign, on="area_id").dissolve(by="facility_id")
    pieces = g.geometry.apply(lambda geom: len(getattr(geom, "geoms", [geom])))
    fragmented = pieces[pieces > 3]
    if len(fragmented):
        log.warning("%d catchments have more than 3 separate pieces", len(fragmented))
    return pieces


def delineate(discharges, areas, nearest_by_time) -> pd.DataFrame:
    flows = flow_matrix(discharges)
    assign = fill_by_travel_time(assign_plurality(flows), nearest_by_time)
    pieces = contiguity_check(areas, assign)
    log.info("areas=%d plurality=%d split=%d travel_time=%d catchments=%d",
             len(assign), int((assign.basis == "plurality").sum()),
             int((assign.basis == "split").sum()),
             int((assign.basis == "travel_time").sum()), len(pieces))
    return assign
```

Keeping the `basis` column is what makes the delineation auditable. A reviewer can see which areas were assigned by clear plurality, which were split between facilities, and which fell back to travel time because too few patients came from them. Split areas are often the most interesting: they mark the frontier between competing systems, and they are where catchment assignments change most from year to year.

The step-by-step construction is covered in [Delineating Hospital Service Areas From Discharge Flows](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/delineating-hospital-service-areas-from-discharge-flows/). The comparison with travel-time and fixed-radius approaches, including when a regulatory radius has to be used anyway, is in [Comparing Fixed-Radius and Network Catchments](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/comparing-fixed-radius-and-network-catchments/).

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Flow matrix to catchment assignment pipeline with plurality, split and travel-time fallback" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>From Patient Flows to Assigned Areas</title>
  <desc>Four stages left to right. Pool discharges over two to three years into a matrix of residential areas by facilities. Assign each area to the facility with the most patients. Areas where the leading facility has under thirty percent of patients are marked split. Areas with fewer than twenty patients fall back to their nearest facility by drive time. The final stage checks that each catchment is mostly contiguous and records the basis of every assignment.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every assignment carries its basis</text>
  <rect x="24" y="56" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="109" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Pool flows</text>
  <text x="109" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">2–3 years</text>
  <text x="109" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">area × facility</text>
  <line x1="194" y1="131" x2="214" y2="131" stroke="currentColor" stroke-width="1.5"/>
  <rect x="214" y="56" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="299" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Plurality</text>
  <text x="299" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">top facility per area</text>
  <text x="299" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">share under 30%: split</text>
  <line x1="384" y1="131" x2="404" y2="131" stroke="currentColor" stroke-width="1.5"/>
  <rect x="404" y="56" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="489" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fallback</text>
  <text x="489" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">under 20 patients:</text>
  <text x="489" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">nearest by drive time</text>
  <line x1="574" y1="131" x2="594" y2="131" stroke="currentColor" stroke-width="1.5"/>
  <rect x="594" y="56" width="162" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="675" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Check</text>
  <text x="675" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">contiguity</text>
  <text x="675" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">basis recorded</text>
  <text x="390" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">split areas mark the frontier between systems and change most between years</text>
</svg>

## Parameter Selection & Tuning

**Pooling period.** One year of discharges leaves many rural areas with too few patients to assign; five years mixes in facilities that opened or closed. Two to three years is a common compromise. Pool longer for rare service lines such as obstetrics or trauma, and shorter where the facility landscape is changing fast.

**Minimum patient count.** The threshold below which an area falls back to travel time trades coverage for stability. At 20 pooled discharges, a plurality share can still swing by several percentage points on a handful of patients. Raise it if year-to-year assignments flip for many small areas.

**Plurality share.** Areas where the top facility receives under about 30 percent of patients have no meaningful single assignment. Rather than force them, report them as shared, or split their population across facilities in proportion to flows — a fractional assignment that makes denominators more honest and boundaries less crisp.

**Travel-time thresholds.** For travel-time catchments, thresholds should follow the service line: 30 minutes for primary care in urban areas, 60 minutes for hospital care in rural areas, and specific standards where regulations set them, such as network adequacy rules. Report population coverage at several thresholds rather than one.

**Geography.** ZIP codes are the usual unit because discharge data are coded that way, but they are large and irregular in rural areas. Where addresses allow, tracts or block groups give catchments that follow settlement more closely — at the cost of more areas with small counts.

## Edge Cases & Failure Modes

**Facilities in the same system.** Two hospitals under one owner often share patients through transfers and referrals. Treat them separately and their catchments interleave; treat them together and the system has one large catchment. Decide by purpose: facility-level quality measures need facility catchments; community needs assessments are often filed at system level.

**Specialty and tertiary centres.** A children's hospital or a trauma centre draws from a whole state, and its plurality will be won in almost no area because community hospitals handle routine care nearby. Delineate specialty catchments on the relevant service line only, not on all discharges.

**Border areas.** Areas near a state line send patients to facilities in the neighbouring state, which may not appear in the state's discharge data. These areas look like they have few patients and fall back to travel time, or are assigned to the in-state facility with the most of the few patients recorded. Obtain cross-border data where agreements allow, or flag border areas explicitly.

**Facility openings and closures.** A new hospital takes patients gradually. Using pooled data that include years before it opened understates its catchment. Split the pooling period at the opening date, or weight recent years more heavily.

**Year-to-year instability.** Re-delineating each year moves boundaries and changes denominators even when patient behaviour is stable. Methods for damping those changes are in [Stabilizing Catchment Boundaries Across Years](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/stabilizing-catchment-boundaries-across-years/).

**Non-contiguous catchments.** Utilisation catchments are often fragmented — a few distant areas assigned to a hospital because of a specialist or an insurer. Some fragmentation is real; a great deal of it is noise in small areas. The contiguity check flags catchments with many pieces for review.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Year-to-year assignment changes concentrated in split and small areas" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Where Boundaries Move Between Years</title>
  <desc>Horizontal bars show the share of areas whose catchment assignment changed between two consecutive annual delineations, by assignment basis. Areas with a clear plurality above fifty percent changed about two percent of the time. Areas with a plurality between thirty and fifty percent changed about eighteen percent of the time. Split areas below thirty percent changed about forty-one percent of the time. Instability is concentrated in the frontier areas, which is where stabilisation rules should apply.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Share of areas reassigned between consecutive years</text>
  <text x="200" y="72" text-anchor="end" font-size="10" fill="currentColor">plurality above 50%</text>
  <rect x="210" y="56" width="20" height="26" fill="currentColor" fill-opacity="0.3"/>
  <text x="238" y="74" font-size="10" font-weight="700" fill="currentColor">2%</text>
  <text x="200" y="122" text-anchor="end" font-size="10" fill="currentColor">plurality 30–50%</text>
  <rect x="210" y="106" width="180" height="26" fill="currentColor" fill-opacity="0.3"/>
  <text x="398" y="124" font-size="10" font-weight="700" fill="currentColor">18%</text>
  <text x="200" y="172" text-anchor="end" font-size="10" fill="currentColor">split below 30%</text>
  <rect x="210" y="156" width="410" height="26" fill="currentColor" fill-opacity="0.3"/>
  <text x="628" y="174" font-size="10" font-weight="700" fill="currentColor">41%</text>
  <text x="370" y="226" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">stabilisation rules belong in the frontier, not across the whole map</text>
</svg>

## Compliance & Audit Controls

Record the method, the data source and pooling period, the geography and its vintage, thresholds for minimum patients and plurality share, the travel-time network and date for fallback assignments, and the basis for every area's assignment. Version catchment files, and keep every version used for a published rate, so the rate can be reproduced after the catchment is revised.

Patient origin data at small-area level are protected health information when counts are small. A catchment file itself is usually safe to publish, since it lists areas and facilities, not counts. The flow matrix behind it is not, and neither is a published table of plurality shares for small areas, which can reveal how many patients from a small ZIP code used a particular facility. Apply small-cell rules to any flow table that leaves the analysis environment.

Nonprofit hospitals in the United States must define their community for community health needs assessments. Where a catchment produced this way is used for that purpose, document how the definition relates to the populations the hospital does not currently serve, since a utilisation-only definition can exclude exactly those populations.

## Production Implementation Checklist

- [ ] Patient origin data pooled over a documented period
- [ ] Geography and census vintage consistent with denominators
- [ ] Facility inventory with stable identifiers and open and close dates
- [ ] Minimum patient count and plurality share thresholds set and recorded
- [ ] Travel-time fallback computed from a dated network with population-weighted origins
- [ ] Basis of every area assignment stored with the catchment file
- [ ] Contiguity check run and fragmented catchments reviewed
- [ ] Border areas flagged where out-of-state flows are missing
- [ ] Catchment file versioned and linked to every rate computed on it
- [ ] Flow tables screened for small cells before leaving the analysis environment

## Frequently Asked Questions

**Should I use patient flows or travel time?**
Use patient flows to describe who a facility serves and travel time to describe who it could serve. For community health needs assessments and equity work, compute both, because the difference between them is the population that could use the facility and does not.

**What geography should catchments use?**
The one your patient data are coded in, usually ZIP codes for discharges. If addresses are available, tracts or block groups give catchments closer to settlement patterns, at the cost of more small counts.

**How often should catchments be redrawn?**
Annually is common, but apply stabilisation rules so that boundaries only move when patient behaviour has clearly changed, and keep past versions for reproducing earlier rates.

**Can a fixed radius ever be the right choice?**
When a regulation or grant program defines the service area that way, yes. Compute it as required, and report a network-based catchment alongside it so readers can see what the radius includes that is not reachable, and what it misses.

**What about areas split between several hospitals?**
Mark them as shared rather than forcing an assignment, or allocate their population fractionally in proportion to patient flows. Forcing a single assignment makes denominators look more certain than they are.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Delineate Healthcare Facility Catchments and Service Areas",
  "description": "Build facility catchments from patient flows with travel-time fallback, record the basis of each assignment, and keep boundaries auditable and stable.",
  "step": [
    { "@type": "HowToStep", "name": "Pool patient origin data", "text": "Aggregate discharges or visits by residential area and facility over two to three years on a consistent geography." },
    { "@type": "HowToStep", "name": "Assign by plurality", "text": "Assign each area to the facility with the most patients, marking areas whose leading share is below a threshold as split." },
    { "@type": "HowToStep", "name": "Fall back to travel time", "text": "Assign areas with too few patients to their nearest facility by drive time from population-weighted origins." },
    { "@type": "HowToStep", "name": "Check contiguity", "text": "Dissolve areas by facility and review catchments with many separate pieces." },
    { "@type": "HowToStep", "name": "Compare with potential access", "text": "Compute a travel-time catchment for the same facility and report the population difference." },
    { "@type": "HowToStep", "name": "Version and protect", "text": "Version catchment files, link them to rates computed on them, and screen flow tables for small cells." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Should I use patient flows or travel time?", "acceptedAnswer": { "@type": "Answer", "text": "Patient flows describe who a facility serves and travel time describes who it could serve. For needs assessments and equity work, compute both and report the difference." } },
    { "@type": "Question", "name": "What geography should catchments use?", "acceptedAnswer": { "@type": "Answer", "text": "The geography patient data are coded in, usually ZIP codes. Tracts or block groups follow settlement more closely when addresses are available, at the cost of more small counts." } },
    { "@type": "Question", "name": "How often should catchments be redrawn?", "acceptedAnswer": { "@type": "Answer", "text": "Annually is common, with stabilisation rules so boundaries move only when behaviour clearly changes, and past versions kept for reproducing earlier rates." } },
    { "@type": "Question", "name": "Can a fixed radius ever be the right choice?", "acceptedAnswer": { "@type": "Answer", "text": "Yes, when a regulation or grant program defines the service area that way; report a network-based catchment alongside it." } },
    { "@type": "Question", "name": "What about areas split between several hospitals?", "acceptedAnswer": { "@type": "Answer", "text": "Mark them as shared or allocate their population fractionally by patient flows, rather than forcing a single assignment." } }
  ]
}
</script>

## Related Topics

- [Delineating Hospital Service Areas From Discharge Flows](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/delineating-hospital-service-areas-from-discharge-flows/) — the flow-based method step by step.
- [Comparing Fixed-Radius and Network Catchments](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/comparing-fixed-radius-and-network-catchments/) — what circles include and miss.
- [Stabilizing Catchment Boundaries Across Years](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/catchment-and-service-area-delineation/stabilizing-catchment-boundaries-across-years/) — keeping denominators comparable over time.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — the travel-time surfaces used for fallback and comparison.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — access measures that avoid hard catchment boundaries altogether.
