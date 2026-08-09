---
title: "Interpreting Overlapping SaTScan Clusters"
description: "What secondary clusters mean, why the default overlap rule produces nested duplicates of one finding, and how to report a cluster list an investigator can act on."
slug: "interpreting-overlapping-satscan-clusters"
type: "article"
breadcrumb: "Overlapping Clusters"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Interpreting Overlapping SaTScan Clusters

A scan reports one most likely cluster and a list of secondary clusters, and the secondary list is where most misinterpretation happens. Under the default settings a large share of secondary clusters are nested variants of the primary one rather than separate findings, and a report that lists them as distinct locations overstates the number of events by a factor of several. This guide, part of [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/), covers reading the list correctly.

## Problem Context & Constraints

The scan evaluates a very large family of overlapping windows and ranks them by likelihood. The most likely cluster is the top of that ranking. Everything below it is also a window, and many of those windows share most of their area with the winner — a circle one unit larger, one unit smaller, or centred on the adjacent area.

The software's overlap criterion decides which of those are reported. The common default reports secondary clusters that do not contain the centre of a more likely cluster, which still permits substantial overlap, so the output contains several descriptions of one excess. A stricter criterion — no geographic overlap at all — reports fewer clusters and each is a distinct place.

Two consequences follow. A count of significant clusters is not a count of outbreaks unless the overlap criterion has been chosen to make it one. And the secondary clusters' p-values are conditional on the primary having been removed in the ranking, so they are not independent tests and should not be counted as such in any multiplicity argument.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five reported clusters under the default overlap rule collapsing to two distinct locations under a no-overlap rule" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Five Reported Clusters, Two Distinct Places</title>
  <desc>On the left, the default overlap criterion reports five significant clusters: three heavily overlapping circles around one excess in the north-west and two around a second excess in the south-east. On the right, a no-geographic-overlap criterion reports two clusters, one at each location. The underlying data are identical; only the reporting rule changed, and a summary quoting five clusters would double the apparent number of events.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same excesses, two reporting rules</text>
  <text x="175" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">default overlap criterion</text>
  <text x="525" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">no geographic overlap</text>
  <rect x="30" y="62" width="290" height="176" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <rect x="380" y="62" width="290" height="176" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <circle cx="110" cy="118" r="44" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <circle cx="122" cy="126" r="32" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
  <circle cx="98" cy="110" r="22" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
  <circle cx="240" cy="188" r="38" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <circle cx="250" cy="180" r="26" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
  <circle cx="460" cy="118" r="44" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="590" cy="188" r="38" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="86" cy="104" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="104" cy="112" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="118" cy="98" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="126" cy="132" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="98" cy="136" r="2.4" fill="currentColor" opacity="0.8"/>
  <circle cx="436" cy="104" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="454" cy="112" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="468" cy="98" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="476" cy="132" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="448" cy="136" r="2.4" fill="currentColor" opacity="0.8"/>
  <circle cx="232" cy="178" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="248" cy="192" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="258" cy="176" r="2.4" fill="currentColor" opacity="0.8"/>
  <circle cx="582" cy="178" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="598" cy="192" r="2.4" fill="currentColor" opacity="0.8"/><circle cx="608" cy="176" r="2.4" fill="currentColor" opacity="0.8"/>
  <text x="175" y="260" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">5 significant clusters reported</text>
  <text x="525" y="260" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2 significant clusters reported</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A count of clusters is a property of the reporting rule until you make it a property of the data</text>
</svg>

## Prerequisites

- A completed scan producing a cluster list with member areas, likelihood ratios and p-values
- The area geometry, to compute overlap
- `python` 3.11, `geopandas` 1.0.1, `pandas` 2.2.2, `shapely` 2.0.6

The relationship between reported and distinct clusters depends entirely on the overlap rule, and three rules are in common use:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cluster counts for the same scan output under three overlap criteria. Reporting every significant window gives 23 clusters. The common default, which excludes clusters co" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Reported Cluster Count Under Three Overlap Rules</title>
  <desc>Cluster counts for the same scan output under three overlap criteria. Reporting every significant window gives 23 clusters. The common default, which excludes clusters containing a more likely cluster's centre, gives 5. Requiring no geographic overlap at all gives 2. All three describe the same two excesses, and only the last count is a count of places.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same output, three counts, two excesses</text>
  <text x="16" y="79" font-size="10" font-weight="700" fill="currentColor">all significant windows</text>
  <rect x="230" y="56" width="379.5" height="32" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="617.5" y="79" font-size="10" font-weight="700" fill="currentColor">23</text>
  <text x="16" y="133" font-size="10" font-weight="700" fill="currentColor">default overlap rule</text>
  <rect x="230" y="110" width="82.5" height="32" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="320.5" y="133" font-size="10" font-weight="700" fill="currentColor">5</text>
  <text x="16" y="187" font-size="10" font-weight="700" fill="currentColor">no overlap at all</text>
  <rect x="230" y="164" width="33" height="32" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="271" y="187" font-size="10" font-weight="700" fill="currentColor">2 places</text>
  <rect x="229" y="50" width="1.6" height="140" fill="currentColor" opacity="0.55"/>
  <text x="330" y="216" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Only the bottom bar answers &#8220;how many places should we investigate&#8221;</text>
</svg>

## Step-by-Step Solution

```python
# Collapse an overlapping cluster list into distinct findings.
# Pinned: geopandas==1.0.1, pandas==2.2.2, shapely==2.0.6
import logging
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("scan.overlap")


def cluster_geometries(clusters: pd.DataFrame, areas: gpd.GeoDataFrame,
                       id_col: str = "geoid") -> gpd.GeoDataFrame:
    """Dissolve each cluster's member areas into one polygon."""
    geoms, rows = [], []
    lookup = areas.set_index(id_col).geometry
    for _, c in clusters.iterrows():
        members = list(c["member_ids"])
        geoms.append(lookup.loc[members].union_all())
        rows.append({k: c[k] for k in ("cluster_id", "llr", "p_value", "observed", "expected")})
    return gpd.GeoDataFrame(rows, geometry=geoms, crs=areas.crs)


def collapse_overlapping(cg: gpd.GeoDataFrame, max_jaccard: float = 0.0) -> gpd.GeoDataFrame:
    """Greedy selection by likelihood, rejecting anything overlapping a kept cluster.

    max_jaccard=0.0 means no shared area at all, which is the strictest and the
    most interpretable rule: every reported cluster is a distinct place. Relaxing
    it is defensible for genuinely adjacent outbreaks and must be stated."""
    kept = []
    for _, cand in cg.sort_values("llr", ascending=False).iterrows():
        clash = False
        for k in kept:
            inter = cand.geometry.intersection(k.geometry).area
            union = cand.geometry.union(k.geometry).area
            if union > 0 and inter / union > max_jaccard:
                clash = True
                break
        if not clash:
            kept.append(cand)
    out = gpd.GeoDataFrame(kept, crs=cg.crs)
    log.info("collapsed %d reported clusters to %d distinct findings at jaccard <= %.2f",
             len(cg), len(out), max_jaccard)
    return out


def describe_for_investigation(collapsed: gpd.GeoDataFrame, areas: gpd.GeoDataFrame,
                               id_col: str = "geoid") -> pd.DataFrame:
    """The fields an investigator needs, rather than the fields the scan emits."""
    rows = []
    for _, c in collapsed.iterrows():
        members = areas.loc[areas.geometry.intersects(c.geometry), id_col].tolist()
        rows.append({
            "cluster_id": c["cluster_id"],
            "n_areas": len(members),
            "areas": ", ".join(sorted(members)[:8]) + ("&#8230;" if len(members) > 8 else ""),
            "observed": int(c["observed"]),
            "expected": round(float(c["expected"]), 1),
            "relative_risk": round(float(c["observed"]) / max(float(c["expected"]), 1e-9), 2),
            "p_value": float(c["p_value"]),
        })
    df = pd.DataFrame(rows)
    log.info("investigation table:\n%s", df.to_string(index=False))
    return df
```

The `describe_for_investigation` step matters as much as the collapse. A scan's native output identifies a cluster by a centroid and a radius, which is not how anyone works: an investigator needs the list of areas, the observed and expected counts, and the relative risk. Producing that table is a few lines and it is the difference between a result and a report.

## Validation & Edge Cases

**1. Check whether the collapsed clusters are adjacent.** Two distinct clusters sharing a boundary may be one excess split by the scan's circular window, particularly when the true cluster is elongated along a road or river. Where that is plausible, note it rather than reporting two independent findings:

```text
INFO collapsed 5 reported clusters to 2 distinct findings at jaccard <= 0.00
INFO investigation table:
 cluster_id  n_areas               areas  observed  expected  relative_risk  p_value
          1        9  36001,36003,36007&#8230;        84      31.2           2.69   0.0010
          4        4  36041,36042,36045          29      12.7           2.28   0.0270
```

**2. Do not re-test the collapsed set.** The p-values come from the scan's own permutation procedure and already account for the multiplicity of the window search. Applying a further correction across the reported clusters double-counts.

**3. Treat a cluster whose relative risk is near one with suspicion regardless of its p-value.** A very large cluster can reach significance with a small relative risk simply because it contains many cases, and such a cluster rarely corresponds to anything an investigation can act on. Report the relative risk beside the p-value so the reader can weigh both.

**4. Watch for clusters bounded by the maximum window size.** A cluster whose size equals the configured maximum is a truncated cluster: the scan wanted to grow it further and was not allowed. That is a configuration finding, and it should prompt a re-run at a larger maximum rather than a report of a cluster of exactly that size.

**5. Keep the full list, publish the collapsed one.** The secondary clusters are useful evidence about the shape and stability of an excess, and discarding them loses that. Store the complete output and report the collapsed set.

**6. Look at the cluster's shape before believing its extent.** The circular scan reports circles,
and a real excess along a river valley or a commuting corridor will be covered by a circle that
includes a great deal of unaffected territory. The collapsed cluster's area list is what reveals
this: if the elevated areas within the reported circle form a line and the rest are ordinary, the
finding is a corridor and the circle is the scan's best approximation to it. Saying so in the report
prevents an investigation being scoped to the whole circle.

**7. Compare the cluster against the previous period's clusters.** In a repeated retrospective
programme, the same location appearing period after period usually indicates a stable baseline
difference that the expected counts have not captured — a demographic composition effect, a
reporting-practice difference, a facility catchment. That is a specification finding rather than an
outbreak, and it is only visible by keeping the cluster history.

**8. Report clusters that fell just short.** A cluster with a p-value of 0.06 is not evidence of
nothing, and in a programme that will re-run next period it is worth carrying forward as a watch
item. Publishing the near-misses alongside the significant clusters gives the next period's analyst
context that a bare list of significant results does not.

**9. Say how many clusters were evaluated, not only how many were reported.** The scan searched
thousands of windows and the reported list is the tip of that search. Quoting the number of windows
evaluated alongside the number of clusters reported gives a reader the scale of the multiplicity the
permutation procedure had to absorb, which is otherwise invisible and is the usual source of the
question "how do we know these are not chance".

The fields an investigator needs are not the fields the scan emits, and the translation is worth making once:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two record shapes for the same cluster. The scan emits a centre coordinate, a radius in kilometres, a log likelihood ratio and a p-value. The investigation record carries" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Scan Output Against Investigation Record</title>
  <desc>Two record shapes for the same cluster. The scan emits a centre coordinate, a radius in kilometres, a log likelihood ratio and a p-value. The investigation record carries the list of member areas, the observed and expected counts, the relative risk and the p-value. The second can be acted on by a field team; the first requires the recipient to reconstruct the geography before they can begin.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The scan emits the left column; the investigation needs the right</text>
  <rect x="24" y="54" width="312" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="180" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">what the scan emits</text>
  <text x="48" y="106" font-size="9.5" fill="currentColor" opacity="0.85">centre: 42.3712, &#8722;71.0589</text>
  <text x="48" y="128" font-size="9.5" fill="currentColor" opacity="0.85">radius: 8.4 km</text>
  <text x="48" y="150" font-size="9.5" fill="currentColor" opacity="0.85">log likelihood ratio: 14.72</text>
  <text x="48" y="172" font-size="9.5" fill="currentColor" opacity="0.85">p = 0.001</text>
  <rect x="360" y="54" width="316" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <text x="518" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">what an investigation needs</text>
  <text x="384" y="106" font-size="9.5" fill="currentColor" opacity="0.85">areas: 36001, 36003, 36007, +6</text>
  <text x="384" y="128" font-size="9.5" fill="currentColor" opacity="0.85">observed 84, expected 31.2</text>
  <text x="384" y="150" font-size="9.5" fill="currentColor" opacity="0.85">relative risk 2.69</text>
  <text x="384" y="172" font-size="9.5" fill="currentColor" opacity="0.85">p = 0.001</text>
  <text x="350" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Producing the right-hand record is a few lines, and it is the difference between a result and a report</text>
</svg>

## Compliance Notes

- **State the overlap criterion** in the methods and in any table of cluster counts, because the count is meaningless without it.
- **Publish observed, expected and relative risk** for every reported cluster, not only the p-value.
- **Flag clusters at the maximum window size**, since they indicate the configuration constrained the result.
- **Apply disclosure review to the area lists**, which name small geographies with elevated counts and are among the more sensitive outputs a surveillance programme produces.

## Related Topics

- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — the parent guide, including maximum cluster size and model choice.
- [Configuring SaTScan for Retrospective Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/configuring-satscan-for-retrospective-cluster-detection/) — the run that produces the list this guide reads.
- [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/) — the prospective setting, where overlapping reports compound across days.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Interpret overlapping spatial scan clusters",
  "description": "Collapse a scan's overlapping secondary clusters into distinct findings, build an investigation-ready table, and report cluster counts that are properties of the data rather than of the overlap rule.",
  "step": [
    { "@type": "HowToStep", "name": "Dissolve each cluster to a polygon", "text": "Union the member areas of every reported cluster so overlap can be measured geometrically rather than by centroid and radius." },
    { "@type": "HowToStep", "name": "Collapse greedily by likelihood", "text": "Walk the clusters in descending likelihood order and reject any candidate sharing area with a cluster already kept, using a stated overlap threshold." },
    { "@type": "HowToStep", "name": "Build an investigation table", "text": "Report the area list, observed and expected counts, relative risk and p-value for each retained cluster rather than a centroid and radius." },
    { "@type": "HowToStep", "name": "Flag configuration artefacts", "text": "Mark clusters whose extent equals the configured maximum window size, since the scan was constrained rather than converged." },
    { "@type": "HowToStep", "name": "Keep the full list, publish the collapsed one", "text": "Retain all secondary clusters as evidence about cluster shape and stability while reporting only the distinct findings." }
  ]
}
</script>
