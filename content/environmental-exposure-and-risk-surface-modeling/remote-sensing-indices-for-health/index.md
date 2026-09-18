---
title: "Remote Sensing Indices for Health Studies"
description: "Greenness, land surface temperature and imperviousness derived from satellite imagery as health exposures — index choice, scale matching, cloud and seasonality handling, and the epidemiological interpretation each index will and will not support."
slug: "remote-sensing-indices-for-health"
type: "topic"
breadcrumb: "Remote Sensing Indices"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Remote Sensing Indices for Health Studies

This guide is part of the [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) section. Where air pollutants require a sparse network and a model, land-surface properties are measured everywhere by satellites — which moves the difficulty from prediction to interpretation.

## Concept & Epidemiological Alignment

A remote sensing index is an arithmetic combination of reflectance or radiance bands, designed so that the result correlates with a physical property of the surface. The normalized difference vegetation index contrasts near-infrared with red reflectance, exploiting the fact that living vegetation reflects strongly in the near-infrared and absorbs red. Land surface temperature is derived from thermal infrared radiance with an emissivity correction. Imperviousness is usually a classification product rather than a band ratio.

The critical epidemiological point is that each index measures the *surface*, not the human experience of it. Land surface temperature is the radiometric temperature of roofs, roads and canopy tops as seen from above; it is correlated with, but systematically different from, the near-surface air temperature a person experiences, often by several degrees and with a bias that depends on land cover. A greenness index counts photosynthetic activity within a cell, whether or not anyone can reach it — a golf course, a median strip and a public park contribute alike.

Three assumptions therefore travel with every index used as an exposure. That the measured surface property is a usable proxy for the human-relevant quantity; that the scale of the product matches the scale of the exposure; and that the compositing window matches the health-relevant window. Each is testable, and none is automatic.

Where these indices are strong is in gradient and ranking. Comparing the greenness of neighbourhoods, or identifying the hottest blocks in a city for a heat plan, is work these products do reliably at fine resolution and low cost. Where they are weak is absolute interpretation: a coefficient per index unit is difficult to interpret physically, and a study that reports a risk per 0.1 greenness units has said something hard for a reader to act on.

## Index Selection

| Index | Bands / product | Health use | Typical resolution | Caveat |
|---|---|---|---|---|
| Vegetation difference index | Near-infrared and red | Greenness, mental health, birth outcomes | 10–30 m | Saturates over dense canopy; seasonal |
| Enhanced vegetation index | Near-infrared, red, blue | Greenness in dense canopy | 10–250 m | Less comparable with older literature |
| Land surface temperature | Thermal infrared with emissivity | Heat exposure, heat vulnerability | 30–1000 m | Surface not air temperature; clear-sky only |
| Imperviousness | Classification product | Urban form, runoff, heat | 30 m | Class definitions change between vintages |
| Tree canopy cover | Classification product | Shade, usable greenness | 1–30 m | Expensive; irregular update cycle |
| Night-time lights | Low-light imaging | Urbanicity, electrification | 500 m | Saturates in city cores; sensor changes |

<svg viewBox="0 0 780 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Surface temperature and air temperature diverging across land cover types, and greenness counting vegetation regardless of access" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Two Gaps Between the Index and the Exposure</title>
  <desc>Two panels. The left panel plots surface temperature against air temperature for three land-cover types: over asphalt the surface reads far hotter than the air, over grass the two are close, and under canopy the surface reads cooler than the air. The gap is therefore not a constant offset and cannot be corrected by subtracting one number. The right panel shows three cells with identical greenness values arising from a public park, a golf course and a highway median, illustrating that the index counts photosynthetic activity without regard to whether anyone can reach it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The index is the surface; the exposure is the person</text>
  <rect x="26" y="44" width="350" height="238" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="201" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Surface temperature is not air temperature</text>
  <line x1="70" y1="248" x2="70" y2="86" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="70" y1="248" x2="350" y2="248" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <line x1="70" y1="248" x2="330" y2="96" stroke="currentColor" stroke-width="1.2" opacity="0.4" stroke-dasharray="4 3"/>
  <circle cx="264" cy="118" r="5" fill="currentColor"/>
  <text x="256" y="112" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">asphalt</text>
  <circle cx="204" cy="176" r="5" fill="currentColor"/>
  <text x="214" y="180" font-size="9" font-weight="700" fill="currentColor">grass</text>
  <circle cx="140" cy="222" r="5" fill="currentColor"/>
  <text x="150" y="226" font-size="9" font-weight="700" fill="currentColor">canopy</text>
  <text x="201" y="268" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">air temperature &#8594;</text>
  <text x="56" y="168" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72" transform="rotate(-90 56 168)">surface temperature</text>
  <rect x="396" y="44" width="358" height="238" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="575" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Identical greenness, different exposure</text>
  <rect x="420" y="88" width="96" height="76" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="468" y="132" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">park</text>
  <rect x="528" y="88" width="96" height="76" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="576" y="132" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">golf course</text>
  <rect x="636" y="88" width="96" height="76" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="684" y="126" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">highway</text>
  <text x="684" y="142" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">median</text>
  <text x="575" y="192" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">index value: 0.62 in all three cells</text>
  <text x="575" y="216" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">accessible, restricted and unreachable</text>
  <text x="575" y="244" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Pair greenness with an accessibility layer</text>
  <text x="575" y="262" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">where the hypothesis is about use</text>
  <text x="390" y="312" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Neither gap is a defect of the sensor — both are questions the study design has to answer</text>
</svg>

## Spatial Data Prerequisites

- **Imagery or derived product** with documented sensor, processing level and calibration, covering the study period rather than a convenient year.
- **Coordinate reference system:** rasters reprojected once to the analysis system with bilinear resampling for continuous indices and nearest neighbour for classifications.
- **Cloud and quality masks** retained as their own band, never silently applied and discarded.
- **Scale match:** the product resolution must be finer than the geographic variation the study intends to estimate. A 1 km thermal product cannot describe block-level heat.
- **Seasonal definition:** which months compose the index, fixed before extraction and applied identically across years.
- **Sensor continuity:** where a study spans a sensor change, a documented cross-calibration or an explicit break in the series.

## Production Implementation

The routine below computes a vegetation index and a cloud-masked seasonal composite from a band stack, and extracts area summaries for a set of polygons — the common pattern behind a neighbourhood greenness exposure.

```python
# Vegetation index, cloud-masked seasonal composite, and area summaries.
# Pinned: rasterio==1.3.10, numpy==1.26.4, geopandas==0.14.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
import rasterio
from rasterio.mask import mask as rio_mask

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.rs")

MIN_CLEAR_FRACTION = 0.5     # a composite cell needs this share of clear observations


def vegetation_index(nir: np.ndarray, red: np.ndarray,
                     eps: float = 1e-6) -> np.ndarray:
    """Normalized difference of near-infrared and red reflectance.

    Inputs must be surface reflectance with scale factors ALREADY applied; using
    raw digital numbers silently changes the index because the ratio is not
    invariant to an additive offset.
    """
    nir = nir.astype("float32")
    red = red.astype("float32")
    denom = nir + red
    out = np.where(np.abs(denom) < eps, np.nan, (nir - red) / np.where(denom == 0, eps, denom))
    # Physically valid range; anything outside is a processing artefact.
    out[(out < -1.0) | (out > 1.0)] = np.nan
    return out


def seasonal_composite(scene_index: list[np.ndarray],
                       scene_clear: list[np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """Per-cell median over clear observations, plus the clear-observation count."""
    stack = np.stack([np.where(c, v, np.nan) for v, c in zip(scene_index, scene_clear)])
    clear_n = np.sum(~np.isnan(stack), axis=0)
    with np.errstate(all="ignore"):
        comp = np.nanmedian(stack, axis=0)
    enough = clear_n >= max(1, int(MIN_CLEAR_FRACTION * len(scene_index)))
    comp = np.where(enough, comp, np.nan)
    log.info("composite from %d scenes: median clear obs=%d, cells below threshold=%d",
             len(scene_index), int(np.median(clear_n)), int((~enough).sum()))
    return comp.astype("float32"), clear_n.astype("int16")


def area_summaries(raster_path: str, areas: gpd.GeoDataFrame,
                   id_col: str = "geoid", band: int = 1) -> pd.DataFrame:
    """Mean, median and valid-cell count of the index within each area."""
    rows = []
    with rasterio.open(raster_path) as src:
        ar = areas.to_crs(src.crs) if areas.crs != src.crs else areas
        for rec in ar.sort_values(id_col).itertuples():
            try:
                arr, _ = rio_mask(src, [rec.geometry.__geo_interface__],
                                  crop=True, filled=False, indexes=[band])
            except ValueError:            # polygon does not overlap the raster
                rows.append({id_col: getattr(rec, id_col), "mean": np.nan,
                             "median": np.nan, "n_cells": 0})
                continue
            layer = arr[0]
            valid = layer.compressed()
            valid = valid[np.isfinite(valid)]
            rows.append({id_col: getattr(rec, id_col),
                         "mean": float(valid.mean()) if valid.size else np.nan,
                         "median": float(np.median(valid)) if valid.size else np.nan,
                         "n_cells": int(valid.size)})
    df = pd.DataFrame(rows)
    log.info("area summaries: %d areas, %d with no valid cells",
             len(df), int((df["n_cells"] == 0).sum()))
    return df
```

Two details in that code are where remote-sensing exposures usually go wrong. The index is computed on surface reflectance with scale factors applied — a normalized difference is invariant to a multiplicative scale but not to an additive offset, so computing it from raw digital numbers gives a number that looks like an index and is not one. And the composite keeps a clear-observation count per cell, which is the only way to know later whether a low greenness value describes a genuinely sparse area or a cell that was cloudy all summer.

The area summary returns both mean and median. For a skewed index over a heterogeneous area — a tract containing a lake, or a large parking structure — the two differ materially, and which one the health model should use is a study design decision rather than a default.

## Parameter Selection & Tuning

**Compositing window.** A summer median is the usual choice for greenness because it captures peak canopy and avoids leaf-off confusion, but it is the wrong window for a study of winter exposure. Fix the window from the hypothesis and apply it identically in every year.

**Composite statistic.** A median is robust to residual cloud that survived the mask; a maximum-value composite is the traditional choice for vegetation indices and is biased upward by exactly that residual cloud edge brightness. Prefer the median unless comparability with older work forces otherwise.

**Buffer radius for a point exposure.** Greenness around a residence is usually summarised within 100 m to 1 km, and the choice changes the exposure substantially. It is a radius decision with the same status as any other, and belongs to the reasoning in [Choosing a Buffer Radius for Proximity Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/choosing-a-buffer-radius-for-proximity-exposure/).

**Clear-observation threshold.** Requiring half the scenes to be clear is a reasonable default in temperate regions and impossible in persistently cloudy ones. Set it from the actual distribution of clear counts and report the fraction of cells it nulls.

**Emissivity for land surface temperature.** Thermal products depend on an emissivity estimate that is usually derived from land cover. Using a constant emissivity across a city introduces a systematic difference between vegetated and built areas — which is exactly the contrast a heat study is measuring.

## Edge Cases & Failure Modes

**Cloud masks that under-mask.** Thin cirrus and cloud shadow frequently survive automatic masks and depress a vegetation index or a temperature. A composite median absorbs occasional contamination; a single-date extraction does not.

**Saturation.** Vegetation difference indices saturate over dense canopy, so a forest and a dense park both read near the maximum and the contrast between them vanishes. Where the study population lives in high-canopy areas, an enhanced index or canopy cover product discriminates better.

**Sensor and processing-collection changes.** A reprocessing collection can shift values across an entire archive. A study spanning such a change must cross-calibrate on overlapping dates or treat it as a break.

**Mixed pixels at 30 m.** A single cell containing a house, a garden and a road returns one blended value, which is the correct measurement and a poor description of any of the three. For within-parcel questions, the resolution is simply insufficient.

**Areas with no valid cells.** Small urban tracts after cloud masking can end up with none. They must be reported as missing, not filled with a city mean.

**Thermal products and clear-sky bias.** Land surface temperature is only retrievable under clear sky, so a summer composite systematically describes the hottest, clearest days. That is often the exposure of interest, but it is not the summer mean, and calling it one is wrong.

<svg viewBox="0 0 740 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Clear-observation counts varying across a study area, and the areas where a composite must be treated as missing" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Clear Observations Are Not Evenly Distributed</title>
  <desc>A schematic map of a study area divided into bands with different clear-observation counts over one summer. A coastal band has few clear scenes because of persistent marine layer, a central band has many, and a mountain band has few because of orographic cloud. A threshold requiring half the scenes to be clear nulls the coastal and mountain bands, which means the greenness exposure is missing in two specific and non-random parts of the study area. A note states that filling those areas with a regional mean would place the missing data exactly where the population differs most.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Cloud is geographic, so missing composite cells are too</text>
  <rect x="60" y="48" width="140" height="180" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="130" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">coastal</text>
  <text x="130" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">4 clear of 18</text>
  <rect x="200" y="48" width="260" height="180" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="330" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">interior valley</text>
  <text x="330" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">15 clear of 18</text>
  <rect x="460" y="48" width="180" height="180" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="550" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">mountain</text>
  <text x="550" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">6 clear of 18</text>
  <line x1="60" y1="244" x2="640" y2="244" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="130" y="262" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">nulled</text>
  <text x="330" y="262" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">retained</text>
  <text x="550" y="262" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">nulled</text>
  <text x="370" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">Report the clear-observation count per area; a filled value hides which places were never seen</text>
</svg>

Saturation is the edge case most likely to mislead a greenness study in a well-treed city, and the two index families diverge exactly where it matters:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Normalized difference index saturating at high canopy density while an enhanced index keeps discriminating" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Where the Common Index Stops Discriminating</title>
  <desc>Index value plotted against true leaf area for two vegetation indices. The normalized difference index rises quickly at low vegetation and flattens near its maximum as canopy becomes dense, so a dense park and a forest read almost identically. The enhanced index rises more slowly and keeps increasing through the dense range. A shaded band marks the dense-canopy range typical of leafy residential neighbourhoods, where only the enhanced index still separates them.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">In leafy neighbourhoods the common index has already flattened out</text>
  <line x1="80" y1="224" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="224" x2="660" y2="224" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="440" y="50" width="220" height="174" fill="currentColor" fill-opacity="0.07"/>
  <text x="550" y="66" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">dense canopy range</text>
  <path d="M80,220 C140,140 220,90 320,76 C420,68 540,66 655,65" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.7" stroke-dasharray="6 4"/>
  <text x="250" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">normalized difference</text>
  <path d="M80,222 C170,196 270,164 370,136 C470,110 560,94 655,82" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="330" y="166" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">enhanced index</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">true leaf area</text>
  <text x="64" y="137" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 64 137)">index value</text>
  <text x="370" y="268" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Choose the index from where your study population actually lives on this curve</text>
</svg>

## Compliance & Audit Controls

Remote-sensing inputs are public, so the audit burden is about reproducibility rather than disclosure until the index meets an address. Store the sensor and collection identifier, the scene list with acquisition dates, the processing level and whether scale factors were applied, the cloud-mask algorithm and its version, the compositing window and statistic, the clear-observation threshold and the fraction of cells it nulled, the reprojection and resampling method, and the emissivity treatment for any thermal product.

Publish the derived index raster where policy allows, with the clear-observation count as a band. It is a public-good artifact that other agencies can validate and reuse, and reuse is cheaper than re-derivation for everyone. The protected step remains the join to residences, under the controls in [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/).

## Production Implementation Checklist

- [ ] Sensor, collection and processing level recorded, with the full scene list and acquisition dates
- [ ] Scale factors and offsets applied before any index arithmetic
- [ ] Index values outside the physically valid range treated as artefacts rather than data
- [ ] Cloud and quality masks retained as their own band and applied explicitly
- [ ] Compositing window fixed from the health hypothesis and applied identically across years
- [ ] Composite statistic chosen deliberately, with the median preferred over a maximum-value composite
- [ ] Clear-observation count kept per cell and carried into the output as a band
- [ ] Clear-observation threshold set from the observed distribution and its nulling effect reported
- [ ] Rasters reprojected once, with bilinear resampling for continuous indices and nearest neighbour for classifications
- [ ] Product resolution confirmed finer than the geographic variation the study will estimate
- [ ] Sensor or collection changes within the study period cross-calibrated or declared as a break
- [ ] Areas with no valid cells reported as missing rather than filled with a regional mean
- [ ] Thermal exposures described as clear-sky surface temperature, not as air temperature or a period mean

## Frequently Asked Questions

**Is a vegetation index a good measure of greenspace exposure?**
It is a good measure of photosynthetic activity within a cell, which is a useful proxy for neighbourhood greenness and a poor one for usable greenspace. If the hypothesis concerns physical activity or restorative use, pair the index with a park accessibility layer, because a golf course and a public park have the same index value and very different meanings.

**Can I use land surface temperature as a heat exposure?**
Yes, with the right framing. It is the clear-sky radiometric temperature of the surface, which correlates strongly with heat vulnerability at neighbourhood scale and differs from near-surface air temperature by an amount that varies with land cover. Report it as what it is rather than converting it to air temperature with a single offset.

**What resolution do I need?**
Finer than the variation you are testing. Block-level heat analysis needs a 30 m thermal product or a downscaled one; a county-level comparison is well served by 1 km. Using a coarse product for a fine question produces a null result that says nothing about the hypothesis.

**How do I handle a study period that spans a sensor change?**
Cross-calibrate on dates where both sensors observed the same area, and report the adjustment. Where no overlap exists, treat the change as a break in the series and do not estimate a trend across it — a step change in the sensor is indistinguishable from a step change in the world.

**Should I use a single date or a composite?**
A composite, in almost every case. A single date carries whatever cloud, haze and phenological state happened to exist that day, and those vary systematically across a large study area. The exception is an acute event — a heat wave, a fire — where the date is the exposure.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Derive a Remote Sensing Index as a Health Exposure",
  "description": "Compute a vegetation or thermal index from calibrated imagery, build a cloud-masked seasonal composite with clear-observation counts, and summarise it to the geography a health study uses.",
  "step": [
    { "@type": "HowToStep", "name": "Fix the product and window", "text": "Choose the sensor, collection and compositing window from the health hypothesis and record the full scene list with acquisition dates." },
    { "@type": "HowToStep", "name": "Apply calibration first", "text": "Apply scale factors and offsets to reach surface reflectance or radiance before computing any index, and discard values outside the physically valid range." },
    { "@type": "HowToStep", "name": "Mask and composite", "text": "Apply cloud and quality masks explicitly, take a per-cell median over clear observations, and retain the clear-observation count as its own band." },
    { "@type": "HowToStep", "name": "Threshold on clear observations", "text": "Null cells with too few clear observations rather than compositing them, and report the fraction and geographic pattern of nulled cells." },
    { "@type": "HowToStep", "name": "Summarise to study geography", "text": "Compute area means and medians with valid-cell counts, reporting areas with no valid cells as missing rather than filling them." },
    { "@type": "HowToStep", "name": "Describe the index honestly", "text": "Report thermal products as clear-sky surface temperature and greenness as photosynthetic activity, pairing with accessibility layers where the hypothesis concerns use." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Is a vegetation index a good measure of greenspace exposure?", "acceptedAnswer": { "@type": "Answer", "text": "It measures photosynthetic activity within a cell, a useful proxy for neighbourhood greenness and a poor one for usable greenspace. Where the hypothesis concerns physical activity or restorative use, pair it with a park accessibility layer, since a golf course and a public park share an index value." } },
    { "@type": "Question", "name": "Can I use land surface temperature as a heat exposure?", "acceptedAnswer": { "@type": "Answer", "text": "Yes, framed correctly. It is clear-sky radiometric surface temperature, strongly correlated with neighbourhood heat vulnerability and different from near-surface air temperature by an amount that varies with land cover, so it should not be converted with a single offset." } },
    { "@type": "Question", "name": "What resolution does a remote sensing exposure need?", "acceptedAnswer": { "@type": "Answer", "text": "Finer than the variation being tested. Block-level heat analysis needs a thirty-metre or downscaled thermal product, while a county comparison is well served by one kilometre. A coarse product on a fine question yields a null that says nothing about the hypothesis." } },
    { "@type": "Question", "name": "How do I handle a study period spanning a sensor change?", "acceptedAnswer": { "@type": "Answer", "text": "Cross-calibrate on dates where both sensors observed the same area and report the adjustment. Without overlap, treat the change as a break and do not estimate a trend across it, because a sensor step is indistinguishable from a real one." } },
    { "@type": "Question", "name": "Should I use a single date or a composite?", "acceptedAnswer": { "@type": "Answer", "text": "A composite in almost every case, because a single date carries whatever cloud, haze and phenological state existed that day and those vary systematically across a large area. The exception is an acute event such as a heat wave, where the date is the exposure." } }
  ]
}
</script>

## Related Topics

- [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) — the parent section and where land-surface indices sit among the modeling families.
- [Deriving Land Surface Temperature for Heat Vulnerability](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/deriving-land-surface-temperature-for-heat-vulnerability/) — the thermal pathway in full, including emissivity.
- [Cloud Masking and Compositing for Exposure Rasters](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/cloud-masking-and-compositing-for-exposure-rasters/) — the masking and thresholding decisions behind every composite here.
- [Zonal Statistics for Raster Exposure at Address Points](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/zonal-statistics-for-raster-exposure-at-address-points/) — getting these values onto individual records at scale.
