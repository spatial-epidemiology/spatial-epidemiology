---
title: "Interpreting Moran Scatterplot Quadrants for Surveillance"
description: "High-high, low-low, high-low and low-high labels each call for a different surveillance response. Reading the Moran scatterplot, turning quadrant labels into action categories, and avoiding the misreadings that send investigators to the wrong places."
slug: "interpreting-moran-scatterplot-quadrants-for-surveillance"
type: "howto"
breadcrumb: "Moran Scatterplot Quadrants"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Interpreting Moran Scatterplot Quadrants for Surveillance

This guide, part of [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/), is about the step after the statistics: turning the four Local Moran's I quadrant labels into decisions an epidemiologist can act on.

## Problem Context & Constraints

The Moran scatterplot places every area on two axes. The horizontal axis is the area's own standardised value — its rate, relative to the mean, in standard deviations. The vertical axis is the spatial lag: the weighted average of its neighbours' standardised values. The four quadrants that result are the source of the familiar labels. **High-high** areas are high and surrounded by high; **low-low** are low among low; **high-low** are high among low neighbours; **low-high** are low among high neighbours.

The labels are easy to generate and easy to misread. A high-high cluster is often read as "the hotspot", when it may be a broad region of moderately elevated risk with no single focus. A high-low outlier is often ignored as noise, when it may be the earliest sign of a new point-source outbreak — a single area with sudden excess, before cases spread to its neighbours. A low-high area is often read as protective, when it may be an area where cases are under-ascertained because the local clinic closed.

Two constraints decide how much a label can support. **Significance**: only labels that survive multiple-testing correction — see [Applying FDR Correction to Local Moran's I Results](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/applying-fdr-correction-to-local-morans-i-results/) — should drive action. **Magnitude**: a statistically significant high-high area can still have a rate barely above average, and investigators need to know the excess cases involved, not only the label.

<svg viewBox="0 0 740 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The Moran scatterplot with its four quadrants and the surveillance reading of each" style="width:100%;max-width:740px;display:block;margin:1.5rem auto">
  <title>Four Quadrants, Four Readings</title>
  <desc>A Moran scatterplot with the area's own standardised rate on the horizontal axis and the neighbours' average on the vertical axis. The upper right quadrant is high-high, read as a regional excess needing a coordinated response. The lower left is low-low, read as a region of low rates to check for under-reporting. The lower right is high-low, a local spike that may be an emerging point source. The upper left is low-high, a low area among high ones that may reflect under-ascertainment. The slope of the fitted line through the points equals global Moran's I.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each quadrant implies a different response</text>
  <line x1="130" y1="190" x2="610" y2="190" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <line x1="370" y1="46" x2="370" y2="320" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="600" y="210" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">own rate (z)</text>
  <text x="378" y="58" font-size="9" fill="currentColor" opacity="0.8">neighbours' average</text>
  <path d="M170,290 L570,90" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="566" y="84" text-anchor="end" font-size="8.5" fill="currentColor" opacity="0.8">slope = global I</text>
  <circle cx="450" cy="140" r="3.5" fill="currentColor"/>
  <circle cx="500" cy="120" r="3.5" fill="currentColor"/>
  <circle cx="530" cy="150" r="3.5" fill="currentColor"/>
  <circle cx="250" cy="240" r="3.5" fill="currentColor"/>
  <circle cx="290" cy="260" r="3.5" fill="currentColor"/>
  <circle cx="520" cy="250" r="3.5" fill="currentColor"/>
  <circle cx="260" cy="130" r="3.5" fill="currentColor"/>
  <text x="600" y="106" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">High-high</text>
  <text x="600" y="176" text-anchor="end" font-size="9" fill="currentColor">regional excess</text>
  <text x="140" y="106" font-size="10" font-weight="700" fill="currentColor">Low-high</text>
  <text x="140" y="176" font-size="9" fill="currentColor">check ascertainment</text>
  <text x="140" y="290" font-size="10" font-weight="700" fill="currentColor">Low-low</text>
  <text x="140" y="306" font-size="9" fill="currentColor">low region</text>
  <text x="600" y="290" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">High-low</text>
  <text x="600" y="306" text-anchor="end" font-size="9" fill="currentColor">local spike</text>
  <text x="370" y="346" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">labels only matter for areas that survive multiple-testing correction</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4
- `libpysal` 4.10, `esda` 2.5.1, `scipy` 1.13.1
- A Local Moran's I result with FDR-corrected labels
- Case counts, expected counts and populations for each area, so excess cases can be reported alongside labels
- Supporting context per area: reporting facility counts, testing volumes or completeness indicators where available

## Step-by-Step Solution

Translate each significant label into an action category, attach the magnitude of the excess, group contiguous areas with the same label into clusters, and add the context flags that change the reading.

```python
# Turn Local Moran's I quadrant labels into surveillance action categories.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, libpysal==4.10, scipy==1.13.1
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from libpysal.weights import Queen, w_subset
from scipy.sparse.csgraph import connected_components

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("quadrants")

ACTION = {
    "HH": "regional excess - coordinate response across areas",
    "HL": "local spike - investigate for point source",
    "LH": "low among high - check ascertainment before reading as protective",
    "LL": "low region - check completeness; no outbreak action",
}


def excess(gdf: gpd.GeoDataFrame) -> pd.Series:
    """Observed minus expected cases; expected from the reference rate."""
    return gdf["cases"] - gdf["expected"]


def group_clusters(gdf: gpd.GeoDataFrame, label_col: str = "label_fdr") -> pd.Series:
    """Give contiguous areas sharing a significant label a common cluster id."""
    w = Queen.from_dataframe(gdf, use_index=False)
    cluster = pd.Series(pd.NA, index=gdf.index, dtype="object")
    for lab in ("HH", "LL", "HL", "LH"):
        idx = np.flatnonzero(gdf[label_col].to_numpy() == lab)
        if idx.size == 0:
            continue
        sub = w_subset(w, list(idx))
        n, comp = connected_components(sub.sparse, directed=False)
        for pos, c in zip(sub.id_order, comp):
            cluster.iloc[pos] = f"{lab}-{c + 1}"
    return cluster


def interpret(gdf: gpd.GeoDataFrame, completeness_col: str = "completeness") -> pd.DataFrame:
    out = gdf.copy()
    out["excess_cases"] = excess(out)
    out["cluster"] = group_clusters(out)
    sig = out[out["label_fdr"] != "ns"].copy()
    sig["action"] = sig["label_fdr"].map(ACTION)

    low_complete = sig[completeness_col] < 0.8
    sig["caution"] = np.where(
        sig["label_fdr"].isin(["LH", "LL"]) & low_complete,
        "low reporting completeness - low rate may be an artefact", "")

    summary = (sig.groupby("cluster")
                  .agg(label=("label_fdr", "first"), areas=("geoid", "count"),
                       excess_cases=("excess_cases", "sum"), action=("action", "first"))
                  .sort_values("excess_cases", ascending=False))
    log.info("significant areas=%d in %d clusters; HL spikes=%d",
             len(sig), len(summary), int((sig["label_fdr"] == "HL").sum()))
    return summary
```

Ranking clusters by excess cases, not by the Local Moran's I value, puts investigator attention where the public health burden is. A large local statistic in a small area can involve three extra cases; a modest statistic across a dozen populous tracts can involve two hundred.

Grouping contiguous same-label areas turns a scatter of labels into a small list of clusters, each with one action and one excess count. That list is what the weekly surveillance meeting needs, not a map with 40 separately labelled tracts. It also gives each cluster a stable identifier that later periods can refer back to, so the team can say whether the cluster it discussed last week has grown, shrunk or gone, and can close out investigations with a record of which cluster prompted them.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A surveillance cluster table ranked by excess cases with action categories" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>From Labels to a Ranked Action List</title>
  <desc>A table of four clusters ranked by excess cases. A high-high cluster of twelve tracts with one hundred and eighty excess cases tops the list, marked for a coordinated regional response. A single high-low tract with fourteen excess cases is second, marked for point-source investigation. A low-high tract is third with a caution about low reporting completeness. A low-low cluster is last, marked for a completeness check only.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">What the surveillance meeting sees</text>
  <text x="90" y="58" font-size="10" font-weight="700" fill="currentColor">Cluster</text>
  <text x="230" y="58" font-size="10" font-weight="700" fill="currentColor">Areas</text>
  <text x="310" y="58" font-size="10" font-weight="700" fill="currentColor">Excess</text>
  <text x="410" y="58" font-size="10" font-weight="700" fill="currentColor">Action</text>
  <line x1="80" y1="68" x2="680" y2="68" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="90" y="94" font-size="10" fill="currentColor">HH-1</text>
  <text x="230" y="94" font-size="10" fill="currentColor">12</text>
  <text x="310" y="94" font-size="10" font-weight="700" fill="currentColor">+180</text>
  <text x="410" y="94" font-size="10" fill="currentColor">coordinated regional response</text>
  <text x="90" y="128" font-size="10" fill="currentColor">HL-1</text>
  <text x="230" y="128" font-size="10" fill="currentColor">1</text>
  <text x="310" y="128" font-size="10" font-weight="700" fill="currentColor">+14</text>
  <text x="410" y="128" font-size="10" fill="currentColor">investigate point source</text>
  <text x="90" y="162" font-size="10" fill="currentColor">LH-1</text>
  <text x="230" y="162" font-size="10" fill="currentColor">1</text>
  <text x="310" y="162" font-size="10" fill="currentColor">−9</text>
  <text x="410" y="162" font-size="10" fill="currentColor">check ascertainment (completeness 62%)</text>
  <text x="90" y="196" font-size="10" fill="currentColor">LL-1</text>
  <text x="230" y="196" font-size="10" fill="currentColor">7</text>
  <text x="310" y="196" font-size="10" fill="currentColor">−41</text>
  <text x="410" y="196" font-size="10" fill="currentColor">completeness check only</text>
  <line x1="80" y1="210" x2="680" y2="210" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">ranked by excess cases, not by the size of the local statistic</text>
</svg>

## Validation & Edge Cases

**High-high as a halo.** A single area with a very high rate raises its neighbours' spatial lag, so neighbours with ordinary rates can be pulled into the high-high quadrant. Check each high-high area's own rate: members of a cluster whose own z-score is near zero are being carried by the core, and the cluster's true extent is smaller than the label map suggests.

**High-low outliers dismissed as noise.** Small-population areas produce high-low outliers from random variation, which is why raw rates should be smoothed first. After smoothing and correction, a surviving high-low area deserves a look, because that is the pattern a new point-source outbreak produces in its first days.

**Low-high read as protective.** A low rate among high neighbours can be real — a vaccinated community, a population with less exposure — or an artefact of under-reporting. Attach reporting completeness, laboratory testing volume or the number of reporting providers; the code flags low-high and low-low areas with completeness below 80 percent.

**Weights that cross barriers.** Contiguity across a river, a state line or a large park makes areas neighbours that share little. Quadrant labels computed with such weights can pair a high area with an unrelated low one. Review the weights on the geography, especially along natural barriers.

**Standardisation choice.** The scatterplot uses z-scores of the variable. If the variable is a raw rate with heavy skew, a few extreme areas dominate the standardisation and push everything else towards the centre. Use a smoothed rate or a log-transformed rate, and state which.

**Clusters that straddle a jurisdiction line.** A high-high cluster whose edge sits on the county or state boundary is often only part of a larger cluster whose remainder lies in data the program does not hold. The label map shows a crescent against the border when the real pattern is a circle centred across it. Flag clusters that touch the study-area edge, and treat them as a prompt to contact the neighbouring health department rather than as a complete description of the event.

**Quadrant labels on counts instead of rates.** Running Local Moran's I on raw case counts produces high-high clusters wherever population is dense, because counts track population. The resulting map shows where people live. Always label rates or ratios of observed to expected, never counts, and check the input column name in the configuration before a new analyst runs the workflow for the first time.

**Labels without trend.** A high-high cluster that has been present for five years is an endemic disparity; one that appeared this month is an outbreak signal. Keep last period's cluster table and mark each cluster new, persistent or resolved, since the response differs.

```text
INFO quadrants significant areas=21 in 4 clusters; HL spikes=1
INFO quadrants HH-1: 12 areas, 3 with own z < 0.5 (halo members)
```

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Halo effect: neighbours labelled high-high because of one very high core area" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Halo Effect in High-High Clusters</title>
  <desc>A row of five areas. The centre area has a very high rate. Its two immediate neighbours have ordinary rates but are labelled high-high because the centre raises their neighbourhood average. The outer two areas are not labelled. Checking each labelled area's own rate shows the true excess is confined to the centre, so the investigation should focus there rather than across all three labelled areas.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Three labelled areas, one real excess</text>
  <rect x="80" y="70" width="110" height="80" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="135" y="116" text-anchor="middle" font-size="10" fill="currentColor">z = 0.1</text>
  <rect x="200" y="70" width="110" height="80" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4"/>
  <text x="255" y="108" text-anchor="middle" font-size="10" fill="currentColor">z = 0.3</text>
  <text x="255" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">HH</text>
  <rect x="320" y="70" width="110" height="80" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.4"/>
  <text x="375" y="108" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">z = 3.8</text>
  <text x="375" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">HH core</text>
  <rect x="440" y="70" width="110" height="80" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4"/>
  <text x="495" y="108" text-anchor="middle" font-size="10" fill="currentColor">z = 0.2</text>
  <text x="495" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">HH</text>
  <rect x="560" y="70" width="110" height="80" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="615" y="116" text-anchor="middle" font-size="10" fill="currentColor">z = −0.2</text>
  <text x="370" y="190" text-anchor="middle" font-size="10" fill="currentColor">the neighbours are labelled because of the core, not because of their own cases</text>
  <text x="370" y="222" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">check each labelled area's own z-score before drawing the investigation boundary</text>
</svg>

## Compliance Notes

Record the label set used (corrected or raw), the weights specification, the variable and its transformation, the completeness threshold for caution flags, and the cluster table with excess cases for each reporting period.

Action categories that name specific small areas can themselves be disclosive when cases are few — a single high-low tract with fourteen excess cases in a small town may identify an institution or a family. Keep the full cluster table internal, and apply the program's small-cell rules before any area-level list leaves the surveillance team.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Interpret Moran Scatterplot Quadrants for Surveillance Action",
  "description": "Turn corrected Local Moran's I quadrant labels into ranked, actionable surveillance clusters with excess cases and context flags.",
  "step": [
    { "@type": "HowToStep", "name": "Use corrected labels only", "text": "Start from quadrant labels that survived false discovery rate correction." },
    { "@type": "HowToStep", "name": "Map labels to actions", "text": "Assign regional response to high-high, point-source investigation to high-low, ascertainment checks to low-high and completeness checks to low-low." },
    { "@type": "HowToStep", "name": "Attach magnitude", "text": "Compute observed minus expected cases for each area so action is weighted by burden." },
    { "@type": "HowToStep", "name": "Group contiguous areas", "text": "Merge adjacent areas with the same label into clusters and rank clusters by excess cases." },
    { "@type": "HowToStep", "name": "Flag context and halos", "text": "Mark low areas with poor reporting completeness and high-high members whose own rate is ordinary." },
    { "@type": "HowToStep", "name": "Track persistence", "text": "Compare with the previous period and mark each cluster new, persistent or resolved." }
  ]
}
</script>

## Related Topics

- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — the parent guide.
- [Applying FDR Correction to Local Moran's I Results](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/applying-fdr-correction-to-local-morans-i-results/) — producing the labels this guide interprets.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — a hot/cold statistic without outlier quadrants.
