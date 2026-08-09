---
title: "Measuring Utility Loss After Geomasking"
description: "How to quantify what a geomask costs each downstream analysis, choose a displacement that preserves the analyses you need, and report the trade rather than asserting it."
slug: "measuring-utility-loss-after-geomasking"
type: "article"
breadcrumb: "Measuring Utility Loss"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Measuring Utility Loss After Geomasking

A geomask is chosen for its privacy guarantee and lived with for its analytic cost, and the second is usually estimated by intuition. This guide, part of [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/), sets out a measurement procedure that produces a number for each analysis a released file is meant to support.

## Problem Context & Constraints

Utility loss is not a single quantity. The same mask that leaves a county rate map essentially untouched can destroy a short-distance point-pattern estimate, and reporting "median displacement 500 m" tells a downstream analyst nothing about whether their specific question survives.

The measurement is straightforward in principle: run the intended analysis on the true data and on the masked data, and compare. Two constraints complicate it.

The comparison **must happen inside the trusted environment**, because it requires the true locations. That means utility measurement is a data-holder activity, and its output — the utility report — is what travels with the released file rather than the comparison itself.

And the mask is **stochastic**, so a single realisation is not the answer. Every mask draw produces a different displaced file and a different utility outcome, so the measurement is a distribution over draws, and reporting a single run understates the variability the analyst will experience.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Utility retained by five downstream analyses across three geomask radii" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>One Mask, Five Different Costs</title>
  <desc>Utility retained across three donut-mask radii for five analyses. County rate mapping retains essentially all utility at every radius. Tract rate mapping falls from 98 to 88 percent. Kernel density at a two-kilometre bandwidth falls from 96 to 74. Nearest-facility assignment falls from 93 to 61. Ripley's K below 500 metres falls from 71 to 14, and is unusable at the largest radius. The mask that is harmless for four analyses destroys the fifth.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same mask, harmless four times and fatal once</text>
  <text x="300" y="56" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">250 m</text>
  <text x="440" y="56" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">500 m</text>
  <text x="580" y="56" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">1000 m</text>
  <text x="16" y="90" font-size="10" font-weight="700" fill="currentColor">County rates</text>
  <rect x="250" y="70" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.1" opacity="0.85"/><text x="300" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">100%</text>
  <rect x="390" y="70" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.1" opacity="0.85"/><text x="440" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">100%</text>
  <rect x="530" y="70" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.1" opacity="0.85"/><text x="580" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">99%</text>
  <text x="16" y="130" font-size="10" font-weight="700" fill="currentColor">Tract rates</text>
  <rect x="250" y="110" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.1" opacity="0.85"/><text x="300" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">98%</text>
  <rect x="390" y="110" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.1" opacity="0.8"/><text x="440" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">94%</text>
  <rect x="530" y="110" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.8"/><text x="580" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">88%</text>
  <text x="16" y="170" font-size="10" font-weight="700" fill="currentColor">KDE, 2 km</text>
  <rect x="250" y="150" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.1" opacity="0.85"/><text x="300" y="168" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">96%</text>
  <rect x="390" y="150" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.1" opacity="0.8"/><text x="440" y="168" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">87%</text>
  <rect x="530" y="150" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="580" y="168" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">74%</text>
  <text x="16" y="210" font-size="10" font-weight="700" fill="currentColor">Nearest facility</text>
  <rect x="250" y="190" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.1" opacity="0.8"/><text x="300" y="208" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">93%</text>
  <rect x="390" y="190" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="440" y="208" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">79%</text>
  <rect x="530" y="190" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.7"/><text x="580" y="208" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">61%</text>
  <text x="16" y="250" font-size="10" font-weight="700" fill="currentColor">Ripley's K &lt; 500 m</text>
  <rect x="250" y="230" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="300" y="248" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">71%</text>
  <rect x="390" y="230" width="100" height="26" rx="4" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.1" opacity="0.7"/><text x="440" y="248" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">38%</text>
  <rect x="530" y="230" width="100" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.7"/><text x="580" y="248" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">14%</text>
  <text x="350" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Publish this table with the file, and the analyst knows which questions it can answer</text>
</svg>

## Prerequisites

- The true point locations, inside the trusted environment
- A masking implementation with a settable radius and a seed
- A written list of the analyses the released file is meant to support
- `python` 3.11, `geopandas` 1.0.1, `numpy` 1.26.4, `pandas` 2.2.2, `esda` 2.6.0

Utility measurement is a data-holder activity, and being explicit about what crosses the boundary is part of the design:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A trusted environment containing the true locations, the mask realisations and the per-analysis comparisons. Only two things leave it: the masked point file itself, and a" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Stays Inside and What Is Released</title>
  <desc>A trusted environment containing the true locations, the mask realisations and the per-analysis comparisons. Only two things leave it: the masked point file itself, and a summary utility table naming the analyses tested and the retention achieved. The comparisons that produced the table require the true locations and therefore never leave, which is why the utility report is a deliverable rather than something a recipient can reproduce.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two things leave; everything that produced them stays</text>
  <rect x="24" y="52" width="366" height="150" rx="9" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.9" opacity="0.85"/>
  <text x="207" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">trusted environment</text>
  <text x="207" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">true locations</text>
  <text x="207" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">20 mask realisations</text>
  <text x="207" y="150" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">per-analysis comparisons</text>
  <text x="207" y="178" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">none of this is reproducible outside</text>
  <rect x="430" y="52" width="246" height="66" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="553" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">masked point file</text>
  <text x="553" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">one realisation, with its seed</text>
  <rect x="430" y="136" width="246" height="66" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="553" y="162" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">utility table</text>
  <text x="553" y="184" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">analyses tested and retention</text>
  <text x="350" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The recipient cannot compute the second, which is exactly why it has to be supplied</text>
</svg>

## Step-by-Step Solution

```python
# Measure utility retention across mask draws, per analysis.
# Pinned: geopandas==1.0.1, numpy==1.26.4, pandas==2.2.2, scipy==1.13.1
import logging
import numpy as np
import pandas as pd
import geopandas as gpd
from scipy.stats import spearmanr

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("mask.utility")


def areal_utility(truth: gpd.GeoDataFrame, masked: gpd.GeoDataFrame,
                  areas: gpd.GeoDataFrame, id_col: str = "geoid") -> float:
    """Spearman correlation of per-area counts. 1.0 = the map is unchanged."""
    def counts(pts):
        j = gpd.sjoin(pts, areas[[id_col, "geometry"]], how="inner", predicate="within")
        return j.groupby(id_col).size()
    a, b = counts(truth), counts(masked)
    idx = a.index.union(b.index)
    rho, _ = spearmanr(a.reindex(idx, fill_value=0), b.reindex(idx, fill_value=0))
    return float(rho)


def assignment_utility(truth: gpd.GeoDataFrame, masked: gpd.GeoDataFrame,
                       facilities: gpd.GeoDataFrame) -> float:
    """Share of cases assigned to the same nearest facility before and after."""
    t = gpd.sjoin_nearest(truth, facilities[["fac_id", "geometry"]], how="left")["fac_id"]
    m = gpd.sjoin_nearest(masked, facilities[["fac_id", "geometry"]], how="left")["fac_id"]
    return float((t.to_numpy() == m.to_numpy()).mean())


def utility_over_draws(truth: gpd.GeoDataFrame, mask_fn, analyses: dict,
                       radii, n_draws: int = 20, seed: int = 42) -> pd.DataFrame:
    """Utility per analysis per radius, across independent mask realisations.

    Reporting the mean across draws AND the spread matters: an analyst receives
    one realisation, not the mean, so the lower quantile is what they should
    plan against."""
    rng = np.random.default_rng(seed)
    rows = []
    for r in radii:
        for d in range(n_draws):
            masked = mask_fn(truth, radius=r, seed=int(rng.integers(1 << 31)))
            for name, fn in analyses.items():
                rows.append({"radius": r, "draw": d, "analysis": name,
                             "utility": float(fn(truth, masked))})
    df = pd.DataFrame(rows)
    summ = (df.groupby(["analysis", "radius"])["utility"]
              .agg(mean="mean", p10=lambda s: float(np.percentile(s, 10))).reset_index())
    log.info("utility summary:\n%s", summ.to_string(index=False))
    return summ


def choose_radius(summary: pd.DataFrame, requirements: dict) -> dict:
    """Largest radius meeting every stated utility requirement.

    Larger radius means stronger privacy, so the correct choice is the largest
    that still satisfies the analyses the file must support."""
    ok = None
    for r in sorted(summary["radius"].unique()):
        at_r = summary.loc[summary["radius"] == r].set_index("analysis")["p10"]
        if all(at_r.get(a, 0.0) >= need for a, need in requirements.items()):
            ok = r
    if ok is None:
        raise ValueError("no radius in the sweep meets every requirement; relax a "
                         "requirement or release an areal product instead")
    log.info("selected radius %g m", ok)
    return {"radius": ok}
```

Choosing the *largest* radius that still meets the requirements inverts the usual habit. Displacement is the privacy protection, so the goal is to give away as much location precision as the analyses can tolerate, not as little as the analyst will accept.

## Validation & Edge Cases

**1. Use the tenth percentile across draws, not the mean.** The analyst receives one realisation. Planning against the mean means half of released files perform worse than the stated utility:

```text
INFO utility summary:
        analysis  radius  mean   p10
     county_rate     250 0.998 0.996
     county_rate    1000 0.991 0.986
      tract_rate     250 0.981 0.972
      tract_rate    1000 0.884 0.851
nearest_facility    1000 0.612 0.579
INFO selected radius 500 m
```

**2. Include an analysis you expect to fail.** A utility table where everything passes is not informative about where the limit is. Including a short-distance point-pattern estimate shows the boundary and pre-empts a user attempting it.

**3. Re-measure per release, not once.** Utility depends on the point density and the geography, so a radius validated on an urban county is not validated for a rural one, and the same programme may need different radii in different areas — which is itself an argument for the density-adaptive masking described in the parent guide.

**4. Do not let the analyst choose the radius.** The utility table is theirs to read; the radius is a disclosure-control decision belonging to the data holder, informed by the spatial k-anonymity validation rather than by analytic convenience.

**5. Publish the table even when it is unflattering.** A file that supports county rates and nothing else is useful if that is stated, and actively harmful if the recipient assumes otherwise.

**6. Measure utility on the population that matters, not the average.** A mask that preserves 90% of
utility overall can preserve 98% in dense areas and 40% in sparse ones, and the sparse areas are
usually the ones an equity analysis is about. Break the utility scores down by the same strata used
for the privacy validation, so the two halves of the trade-off are reported on the same partition of
the map.

**7. Include the analyses the recipient will actually run, not the ones you would run.** Ask. A
research partner planning a case-control study with distance-to-source exposure has a very different
utility requirement from a programme office producing a county rate table, and a utility report built
around the wrong analyses is reassuring about the wrong thing.

**8. Re-measure when the facility layer changes.** Nearest-facility utility depends on where the
facilities are, so a clinic opening or closing changes the assignment agreement without any change
to the mask. Where a released file supports assignment analyses, its utility statement is tied to the
facility layer that was current when it was measured, and that layer's vintage belongs in the report.

**9. Treat the utility table as part of the release, not as documentation.** It has a version, it is
tied to a specific mask seed and facility layer, and it becomes wrong when either changes. Giving it
the same version identifier as the data file, and updating both together, keeps the pair coherent in
a way that a separate methods note reliably does not.

Reporting the mean across mask draws flatters the file the recipient actually gets, and the gap is worth showing:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Utility retained for four analyses at a five hundred metre radius, reported as the mean across twenty mask draws and as the tenth percentile. County rates are 100 percent" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Mean Utility Against the Tenth Percentile</title>
  <desc>Utility retained for four analyses at a five hundred metre radius, reported as the mean across twenty mask draws and as the tenth percentile. County rates are 100 percent at the mean and 100 at the tenth percentile. Tract rates are 94 and 89. Kernel density is 87 and 79. Nearest-facility assignment is 79 and 68. The gap widens as the analysis becomes more sensitive, and the recipient receives one draw rather than the mean.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The recipient gets one draw, not the mean</text>
  <rect x="366" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="386" y="51" font-size="9.5" fill="currentColor" opacity="0.8">mean</text>
  <rect x="456" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="476" y="51" font-size="9.5" fill="currentColor" opacity="0.8">10th percentile</text>
  <rect x="179" y="62" width="1.6" height="152" fill="currentColor" opacity="0.55"/>
  <text x="16" y="86" font-size="10" font-weight="700" fill="currentColor">County rates</text>
  <rect x="180" y="68" width="430" height="18" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="618" y="83" font-size="9" font-weight="700" fill="currentColor">100</text>
  <rect x="180" y="90" width="430" height="18" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/>
  <text x="16" y="140" font-size="10" font-weight="700" fill="currentColor">Tract rates</text>
  <rect x="180" y="122" width="404" height="18" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="592" y="137" font-size="9" font-weight="700" fill="currentColor">94</text>
  <rect x="180" y="144" width="383" height="18" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="571" y="159" font-size="9" font-weight="700" fill="currentColor">89</text>
  <text x="16" y="194" font-size="10" font-weight="700" fill="currentColor">Nearest facility</text>
  <rect x="180" y="176" width="340" height="18" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="528" y="191" font-size="9" font-weight="700" fill="currentColor">79</text>
  <rect x="180" y="198" width="292" height="18" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="480" y="213" font-size="9" font-weight="700" fill="currentColor">68</text>
</svg>

## Compliance Notes

- **The utility measurement runs on true data** and its intermediate outputs are as sensitive as the source file. Only the summary table leaves the trusted environment.
- **Record the mask seed with the release**, since a re-run must reproduce the released file exactly for any later audit.
- **Publish the utility table alongside the file**, naming the analyses tested and the retention achieved, so the recipient does not have to guess.
- **Re-run the spatial k-anonymity validation whenever the radius changes**, because utility and privacy move in opposite directions and only one of them is being optimised here.

## Related Topics

- [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) — the parent guide, covering the masking methods this measures.
- [Validating Geomasks With Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/) — the privacy half of the same trade-off.
- [Donut Geomasking for Patient Address Points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/) — the implementation whose radius this procedure selects.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Measure utility loss after geomasking",
  "description": "Quantify what a geomask costs each intended downstream analysis across multiple mask realisations, and select the largest displacement radius that still meets every stated utility requirement.",
  "step": [
    { "@type": "HowToStep", "name": "List the analyses the file must support", "text": "Write down the specific downstream analyses the released file is intended for, including at least one expected to fail, so the limit is visible." },
    { "@type": "HowToStep", "name": "Run each analysis on true and masked data", "text": "Inside the trusted environment, compute each analysis on the true locations and on masked locations, scoring agreement with a measure appropriate to that analysis." },
    { "@type": "HowToStep", "name": "Repeat across mask realisations", "text": "Draw many independent masks at each candidate radius and summarise utility by its mean and tenth percentile, since the analyst receives one realisation rather than the mean." },
    { "@type": "HowToStep", "name": "Select the largest acceptable radius", "text": "Choose the largest displacement that still meets every stated utility requirement at the tenth percentile, because displacement is the privacy protection." },
    { "@type": "HowToStep", "name": "Publish the utility table with the file", "text": "Release only the summary table, naming the analyses tested and the retention achieved, and re-run the spatial k-anonymity validation whenever the radius changes." }
  ]
}
</script>
