---
title: "Hazard Proximity & Drinking Water Metrics"
description: "When there is no measurement network at all: distance-to-source metrics, public water system service area joins, private well reliance, and violation histories — the crudest exposure proxies in spatial epidemiology, and how to use them defensibly."
slug: "hazard-proximity-and-water-quality"
type: "topic"
breadcrumb: "Hazard Proximity"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Hazard Proximity & Drinking Water Metrics

This guide is part of the [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) section. For most environmental hazards there is no monitoring network, no satellite product and no model — only a list of facilities, a set of service area boundaries, and a regulatory compliance history. This page is about doing honest work with those.

## Concept & Epidemiological Alignment

A proximity metric substitutes geometry for measurement. Distance to the nearest landfill, presence within a facility's permitted radius, count of industrial sites within a kilometre — each encodes a hypothesis that exposure decreases with distance from a discrete source, without ever estimating a concentration. Drinking water metrics are a close relative: membership in a public water system's service area, the system's violation history, and reliance on a private well are all categorical or count proxies for what someone actually drank.

The epidemiological honesty required here is higher than elsewhere in this section, because the gap between the metric and the dose is wider. Distance is not dose. A residence 300 m downwind of a stack has a materially different exposure from one 300 m upwind, and a circular distance metric assigns them the same value. A household inside a water system's boundary may be on a well, may drink bottled water, and may receive water from a different intake than a neighbour on the same street.

What these metrics are genuinely good for is *comparison and screening*. They identify populations plausibly more exposed, support environmental justice analyses where the question is about the distribution of burden rather than a dose-response slope, and produce testable hypotheses. What they do not support is a quantitative risk estimate per unit of exposure, because there is no unit.

Three assumptions must be stated whenever one is used. That the source inventory is complete for the study period — permitted facility lists routinely omit unpermitted and historical sites. That the geocoded source location represents the emission point rather than an administrative address. And that the exposure pathway is plausibly isotropic, or, where it is not, that the metric has been given a direction.

## Metric Families

| Metric | Data needed | Supports | Fails when |
|---|---|---|---|
| Distance to nearest source | Source inventory with coordinates | Ranking, screening | Sources are unlisted, or coordinates are mailing addresses |
| Count within a radius | Inventory plus a declared radius | Cumulative burden | Sources differ greatly in size or emissions |
| Inverse-distance weighted sum | Inventory plus a decay assumption | Dose-like ranking | The decay exponent is unjustified |
| Directional or plume exposure | Inventory plus wind or flow direction | Realistic near-source contrast | Direction data are coarse or seasonal |
| Water system membership | Service area boundaries | Regulated-supply contrast | Boundaries are approximate or absent |
| Violation history | Compliance records by system | Regulatory exceedance exposure | Violations reflect monitoring effort, not just water quality |
| Private well reliance | Survey or modelled estimates | Unregulated-supply contrast | Reliance is estimated, not observed |

<svg viewBox="0 0 780 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A circular distance metric assigning equal exposure upwind and downwind of a source, compared with a directional metric" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Distance Is Not Dose When the Pathway Has a Direction</title>
  <desc>A facility with a prevailing wind direction running to the east. A circular five hundred metre buffer around it assigns identical exposure to a residence directly east and one directly west, although the eastern one lies in the plume and the western one does not. A directional wedge aligned with the wind rose captures the eastern residence and excludes the western one. Below, a note records that the circular metric averages exposed and unexposed directions together and therefore attenuates any true effect, and that the wedge requires wind data at a temporal resolution matching the exposure window.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A circular buffer averages the plume with the clean side</text>
  <rect x="26" y="44" width="350" height="230" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="201" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Circular buffer</text>
  <circle cx="201" cy="170" r="84" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="192" y="161" width="18" height="18" fill="currentColor" opacity="0.9"/>
  <text x="201" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">facility</text>
  <circle cx="268" cy="170" r="4.5" fill="currentColor"/>
  <text x="278" y="174" font-size="9" fill="currentColor" opacity="0.85">downwind</text>
  <circle cx="134" cy="170" r="4.5" fill="currentColor"/>
  <text x="124" y="174" text-anchor="end" font-size="9" fill="currentColor" opacity="0.85">upwind</text>
  <text x="201" y="268" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">both classified exposed</text>
  <rect x="404" y="44" width="350" height="230" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="579" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Directional wedge</text>
  <path d="M579,170 L679,122 L679,218 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <rect x="570" y="161" width="18" height="18" fill="currentColor" opacity="0.9"/>
  <text x="579" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">facility</text>
  <circle cx="646" cy="170" r="4.5" fill="currentColor"/>
  <text x="656" y="174" font-size="9" fill="currentColor" opacity="0.85">exposed</text>
  <circle cx="512" cy="170" r="4.5" fill="currentColor"/>
  <text x="502" y="174" text-anchor="end" font-size="9" fill="currentColor" opacity="0.85">not exposed</text>
  <path fill="none" d="M470,228 L530,228" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <path fill="none" d="M530,228 L522,224 M530,228 L522,232" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <text x="500" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">prevailing wind</text>
  <text x="579" y="268" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">contrast preserved</text>
  <text x="390" y="304" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">The wedge needs wind data at the temporal resolution of the exposure window, not an annual rose</text>
  <text x="390" y="322" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Where that is unavailable, use the circle and state that it attenuates</text>
</svg>

## Spatial Data Prerequisites

- **A source inventory** with coordinates, operating dates and, ideally, an emissions or capacity attribute. Permit databases, hazardous site registries and discharge monitoring reports are the usual sources.
- **Coordinate reference system:** one projected metric system, since every metric here is a distance.
- **Source coordinate provenance:** whether each coordinate is a stack, a parcel centroid or a mailing address, because the three differ by hundreds of metres.
- **Operating dates:** a facility that closed in 2009 should not contribute to a 2020 exposure, and one that opened in 2015 should not contribute to a 2010 one.
- **Water system service areas** where available; many states publish approximate boundaries and some publish none, in which case system membership must be inferred from billing geography or modelled.
- **Study-area padding:** the inventory must extend beyond the study boundary by at least the largest radius so edge residences are not undercounted.

## Production Implementation

The routine below computes distance, count and inverse-distance-weighted metrics in one pass with a spatial index, respecting operating dates and returning the provenance of each source that contributed.

```python
# Proximity metrics with date filtering and source provenance retained.
# Pinned: geopandas==0.14.4, numpy==1.26.4, pandas==2.2.2, scipy==1.13.1
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.proximity")

RADII_M = (500, 1000, 2000, 5000)


def active_sources(sources: gpd.GeoDataFrame, as_of: pd.Timestamp) -> gpd.GeoDataFrame:
    """Sources operating on a given date. Closed and future facilities are excluded."""
    opened = pd.to_datetime(sources["open_date"], errors="coerce")
    closed = pd.to_datetime(sources["close_date"], errors="coerce")
    live = (opened.isna() | (opened <= as_of)) & (closed.isna() | (closed >= as_of))
    dropped = int((~live).sum())
    log.info("sources active at %s: %d of %d (%d excluded by operating dates)",
             as_of.date(), int(live.sum()), len(sources), dropped)
    return sources[live].reset_index(drop=True)


def proximity_metrics(residences: gpd.GeoDataFrame, sources: gpd.GeoDataFrame,
                      radii=RADII_M, idw_power: float = 1.0,
                      idw_floor_m: float = 50.0) -> pd.DataFrame:
    """Nearest distance, counts within radii, and an inverse-distance-weighted sum."""
    if residences.crs != sources.crs or residences.crs.is_geographic:
        raise ValueError("both layers must share one projected metric CRS")
    residences = residences.sort_values("study_id").reset_index(drop=True)
    sxy = np.c_[sources.geometry.x.values, sources.geometry.y.values]
    rxy = np.c_[residences.geometry.x.values, residences.geometry.y.values]
    tree = cKDTree(sxy)

    nearest_d, nearest_i = tree.query(rxy, k=1)
    out = pd.DataFrame({"study_id": residences["study_id"].to_numpy(),
                        "dist_nearest_m": nearest_d,
                        "nearest_source_id": sources.iloc[nearest_i]["source_id"].to_numpy()})

    for r in sorted(radii):
        idx = tree.query_ball_point(rxy, r)
        out[f"count_{int(r)}m"] = [len(i) for i in idx]

    # Inverse-distance sum over the widest radius, floored so a co-located source
    # does not produce an infinite score.
    widest = max(radii)
    idx = tree.query_ball_point(rxy, widest)
    idw = np.zeros(len(rxy))
    for i, js in enumerate(idx):
        if not js:
            continue
        d = np.maximum(np.linalg.norm(sxy[js] - rxy[i], axis=1), idw_floor_m)
        idw[i] = float(np.sum(d ** (-idw_power)))
    out[f"idw_p{idw_power:g}_{widest}m"] = idw

    log.info("proximity metrics for %d residences against %d sources; "
             "median nearest distance=%.0f m, %d with none within %d m",
             len(out), len(sources), float(np.median(nearest_d)),
             int((out[f"count_{int(widest)}m"] == 0).sum()), widest)
    return out
```

Filtering by operating date is the step most often omitted and the one that most often invalidates a study. A hazardous site inventory is a snapshot of *today*, and using it for a cohort exposed in the 1990s assigns exposure from facilities that had not been built and misses ones that closed. Where operating dates are absent from the inventory — which is common — that limitation must be stated rather than quietly ignored.

The inverse-distance floor prevents an infinite score for a residence at a facility's coordinates, which happens more often than expected because some inventories geocode a facility to the centroid of the parcel it shares with housing. The floor value should be reported, because it caps the maximum score and therefore the top of the exposure distribution.

## Parameter Selection & Tuning

**The radius set** should be declared before the outcome is examined, with one primary radius and the rest as a sensitivity ladder, following [Choosing a Buffer Radius for Proximity Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/choosing-a-buffer-radius-for-proximity-exposure/).

**The inverse-distance exponent** has the same status as the exponent in a spatial interpolation: it is the model. A value of 1 corresponds to a plume-like decay, 2 to a point-source dilution; neither is universally right, and the choice should be stated and varied in sensitivity analysis.

**Source weighting.** Where an emissions or capacity attribute exists, weighting sources by it is far more informative than counting them equally. A large refinery and a small dry cleaner are not the same source, and an unweighted count treats them as such.

**Water system assignment method.** Where service area boundaries exist, a point-in-polygon join is direct. Where they do not, assignment by ZIP code or by the nearest system's centroid introduces error that is large and structured, and a sensitivity analysis restricted to residences with a confident boundary match is worth running.

**Violation windows.** A violation history should be summarised over the exposure window, not over the whole record. A system with a lead exceedance in 1998 and none since is not currently exposing anyone to a 1998 violation.

## Edge Cases & Failure Modes

**Facility coordinates that are mailing addresses.** A corporate headquarters geocode can be hundreds of kilometres from the emitting site. Screen for sources whose coordinates fall in an implausible land-use context, and check any facility that many residences are close to.

**An incomplete inventory.** Regulatory lists cover permitted, current facilities. Historical, unpermitted and small sources are systematically missing, and their absence biases toward the null in a way that cannot be quantified without a better inventory.

**Water systems that purchase water.** A system's own compliance record does not describe the water it buys from a wholesaler. Trace the purchase relationships or state that they were not traced.

**Boundary files that are approximate.** Many published service area boundaries are drawn from billing ZIP codes rather than from pipe networks. A point-in-polygon join against them is more precise than the input justifies.

**Private well reliance as a modelled quantity.** Where well use is estimated from housing age and system boundaries rather than observed, it carries the errors of that model, and treating it as an observed exposure overstates precision.

**Edge effects.** Residences near the study boundary have sources outside it that the inventory omits, producing systematically low counts. Extend the inventory beyond the boundary by the widest radius.

<svg viewBox="0 0 740 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A water supply chain from source through wholesaler and retail system to a household, showing where the compliance record does and does not describe the water" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Whose Violation Record Describes This Household's Water</title>
  <desc>A supply chain from a surface water intake through a treatment plant operated by a wholesale system, then to two retail systems that purchase from it, and finally to households. The wholesale system holds its own compliance record covering treatment, while each retail system holds a separate record covering distribution, including lead and copper. A household served by a retail purchaser is therefore described by two records, and using only the retail system's record misses treatment violations while using only the wholesaler's misses distribution ones. A separate branch shows a household on a private well, covered by no record at all.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Two compliance records describe one glass of water, and a well has none</text>
  <rect x="24" y="52" width="150" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="99" y="74" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Surface intake</text>
  <text x="99" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">source water quality</text>
  <line x1="174" y1="78" x2="212" y2="78" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <rect x="212" y="52" width="170" height="52" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="297" y="74" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Wholesale system</text>
  <text x="297" y="92" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">treatment violations here</text>
  <line x1="297" y1="104" x2="297" y2="136" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M297,136 L180,136 L180,162" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M297,136 L418,136 L418,162" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="100" y="162" width="160" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="180" y="184" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Retail system A</text>
  <text x="180" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">distribution, lead</text>
  <rect x="338" y="162" width="160" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="418" y="184" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Retail system B</text>
  <text x="418" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">distribution, lead</text>
  <line x1="180" y1="214" x2="180" y2="246" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="418" y1="214" x2="418" y2="246" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="100" y="246" width="160" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="180" y="273" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Household on A</text>
  <rect x="338" y="246" width="160" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="418" y="273" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Household on B</text>
  <rect x="558" y="162" width="160" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="638" y="184" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Private well</text>
  <text x="638" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">no compliance record</text>
  <line x1="638" y1="214" x2="638" y2="246" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="5 3"/>
  <rect x="558" y="246" width="160" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.5"/>
  <text x="638" y="273" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Household on well</text>
</svg>

The operating-date filter is the single most consequential line in a proximity study with a historical exposure window, and its effect is easy to show:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Facility operating periods against a cohort exposure window, showing which facilities should and should not count" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Today's Inventory Describes Today, Not 2005</title>
  <desc>Five facilities drawn as operating-period bars on a timeline, with a cohort exposure window shaded from 2004 to 2009. Two facilities operated through the window and should count. One opened in 2015 and appears in today's inventory but did not exist during the window. One closed in 2007 and is missing from today's inventory but did operate during part of the window. One has no recorded dates. Using today's inventory unfiltered counts the wrong facilities in both directions.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Filter the inventory to what was operating in the exposure window</text>
  <rect x="200" y="44" width="170" height="190" fill="currentColor" fill-opacity="0.07"/>
  <text x="285" y="60" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">exposure window</text>
  <rect x="100" y="76" width="520" height="18" rx="3" fill="currentColor" fill-opacity="0.3"/>
  <text x="630" y="89" font-size="9" fill="currentColor">counts</text>
  <rect x="150" y="106" width="420" height="18" rx="3" fill="currentColor" fill-opacity="0.3"/>
  <text x="580" y="119" font-size="9" fill="currentColor">counts</text>
  <rect x="460" y="136" width="200" height="18" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="452" y="149" text-anchor="end" font-size="9" fill="currentColor">opened 2015: exclude</text>
  <rect x="120" y="166" width="190" height="18" rx="3" fill="currentColor" fill-opacity="0.3"/>
  <text x="320" y="179" font-size="9" fill="currentColor">closed 2007, not in today's list</text>
  <rect x="100" y="196" width="560" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>
  <text x="380" y="209" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">no dates recorded: flag, run with and without</text>
  <text x="100" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2000</text>
  <text x="370" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2010</text>
  <text x="660" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2024</text>
  <text x="370" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">facility operating periods against a 2004 to 2009 exposure window</text>
</svg>

## Compliance & Audit Controls

Record the source inventory identifier and extract date, which attributes were used for weighting, the coordinate provenance for each source class, the operating-date filter and how many sources it excluded, the radii and exponent with their justification, the inverse-distance floor, the study-area padding, and the count of residences with no source within the widest radius.

For water metrics, record the service area boundary source and its construction method, the assignment method for residences outside any boundary, whether purchase relationships were traced, the violation window, and which violation categories were counted.

Proximity metrics are frequently used in environmental justice analyses, which are read closely by the communities they describe. Two practices matter there. Publish the source inventory used, so a resident can see whether the facility they are concerned about was included. And state the metric's limitations in the same document as the result, because a distance metric presented without them invites an interpretation it cannot support.

## Production Implementation Checklist

- [ ] All layers in one projected metric coordinate reference system before any distance is computed
- [ ] Source inventory extract date recorded, with coordinate provenance by source class
- [ ] Sources filtered to those operating during the exposure window, with exclusions counted
- [ ] Facility coordinates screened for mailing-address geocodes in implausible land-use contexts
- [ ] Source inventory extended beyond the study boundary by at least the widest radius
- [ ] Primary radius declared before the outcome is examined, with the ladder listed
- [ ] Inverse-distance exponent stated and varied in sensitivity analysis
- [ ] Sources weighted by emissions or capacity where such an attribute exists
- [ ] Inverse-distance floor set and reported, since it caps the top of the exposure distribution
- [ ] Water service area boundary source and construction method recorded
- [ ] Residences outside any service area assigned by a stated method or left unassigned
- [ ] Wholesale purchase relationships traced, or their omission declared
- [ ] Violation history summarised over the exposure window rather than the whole record
- [ ] Inventory incompleteness stated explicitly as a bias toward the null

## Frequently Asked Questions

**Is distance to a facility a legitimate exposure measure?**
It is a legitimate *proxy* for ranking and screening, and it is not a dose. It supports statements about which populations are plausibly more exposed and about the distribution of burden; it does not support a risk estimate per unit exposure, because there is no unit. Describe it as proximity, not as exposure concentration.

**Should I use a binary buffer or a continuous distance?**
Continuous distance retains more information and avoids an arbitrary cut point, so it is the better default. A binary buffer is easier to communicate and suits a policy question framed as "who lives within X". Report both where the audience includes both analysts and decision-makers.

**How do I handle facilities with no operating dates?**
Include them with a flag, run the analysis with and without them, and report the difference. Excluding them assumes they were never operating; including them assumes they always were. The sensitivity between those two is the honest range.

**What if no water service area boundaries exist for my state?**
Assignment by billing geography or by system service population is the usual fallback, and it is substantially less accurate. Report the fraction of residences assigned by each method and run the primary analysis restricted to confident matches as a sensitivity check.

**Do violations measure water quality or monitoring effort?**
Both, and they cannot be fully separated. A system that monitors diligently records more violations than one that does not, so a violation count partly measures compliance behaviour. Where possible, use measured contaminant levels rather than violation counts, and where not, say that the metric conflates the two.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build Defensible Hazard Proximity and Drinking Water Exposure Metrics",
  "description": "Compute distance, count and weighted proximity metrics from a dated source inventory, and assign water system membership and violation history, with the limitations stated.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare the inventory", "text": "Project all layers to one metric coordinate reference system, record coordinate provenance by source class and extend the inventory beyond the study boundary." },
    { "@type": "HowToStep", "name": "Filter by operating dates", "text": "Restrict sources to those operating during the exposure window, counting exclusions and flagging facilities with no dates for a sensitivity analysis." },
    { "@type": "HowToStep", "name": "Compute the metrics in one pass", "text": "Use a spatial index to derive nearest distance, counts within declared radii and an inverse-distance weighted sum with an explicit distance floor." },
    { "@type": "HowToStep", "name": "Weight sources where possible", "text": "Weight by emissions or capacity rather than counting facilities equally, since source size varies by orders of magnitude." },
    { "@type": "HowToStep", "name": "Assign water supply", "text": "Join residences to service area boundaries where they exist, record the assignment method for those outside, and trace wholesale purchase relationships or declare that they were not traced." },
    { "@type": "HowToStep", "name": "Summarise violations over the window", "text": "Count violations within the exposure window only, and state that violation counts conflate water quality with monitoring effort." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Is distance to a facility a legitimate exposure measure?", "acceptedAnswer": { "@type": "Answer", "text": "It is a legitimate proxy for ranking and screening, not a dose. It supports statements about which populations are plausibly more exposed and about the distribution of burden, but not a risk estimate per unit exposure, because there is no unit." } },
    { "@type": "Question", "name": "Should I use a binary buffer or a continuous distance?", "acceptedAnswer": { "@type": "Answer", "text": "Continuous distance retains more information and avoids an arbitrary cut point, so it is the better default. A binary buffer suits a policy question framed as who lives within a given distance, and reporting both serves a mixed audience." } },
    { "@type": "Question", "name": "How do I handle facilities with no operating dates?", "acceptedAnswer": { "@type": "Answer", "text": "Include them with a flag and run the analysis both with and without them. Excluding assumes they never operated and including assumes they always did, so the sensitivity between the two is the honest range." } },
    { "@type": "Question", "name": "What if no water service area boundaries exist for my state?", "acceptedAnswer": { "@type": "Answer", "text": "Assignment by billing geography or service population is the usual fallback and is substantially less accurate. Report the fraction assigned by each method and run the primary analysis restricted to confident matches as a sensitivity check." } },
    { "@type": "Question", "name": "Do drinking water violations measure quality or monitoring effort?", "acceptedAnswer": { "@type": "Answer", "text": "Both, and they cannot be fully separated, because a diligently monitored system records more violations. Prefer measured contaminant levels where available, and otherwise state that the metric conflates water quality with compliance behaviour." } }
  ]
}
</script>

## Related Topics

- [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) — the parent section and where proximity sits among the modeling families.
- [Computing Distance to the Nearest Hazard Site at Scale](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/computing-distance-to-nearest-hazard-site-at-scale/) — the computation for millions of residences against a national inventory.
- [Linking Case Addresses to Public Water System Boundaries](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/linking-case-addresses-to-public-water-system-boundaries/) — the service area join and what to do where boundaries do not exist.
- [Choosing a Buffer Radius for Proximity Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/choosing-a-buffer-radius-for-proximity-exposure/) — justifying the radius that every metric here depends on.
