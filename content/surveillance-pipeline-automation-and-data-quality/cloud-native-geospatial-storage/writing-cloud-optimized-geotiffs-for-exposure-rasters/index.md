---
title: "Writing Cloud-Optimized GeoTIFFs for Exposure Rasters"
description: "An exposure surface is read by window, thousands of times, from object storage. Internal tiling, overview levels, band layout for prediction and variance, nodata declaration, and the validation that proves the file is actually cloud-optimized."
slug: "writing-cloud-optimized-geotiffs-for-exposure-rasters"
type: "howto"
breadcrumb: "Writing COGs"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Writing Cloud-Optimized GeoTIFFs for Exposure Rasters

This guide, part of [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/), covers writing the raster products from the exposure section so that the thousands of small reads an assignment job performs are cheap rather than catastrophic.

## Problem Context & Constraints

An exposure surface has an unusual access profile. It is written once and read enormously: a cohort assignment samples it at a million points, a zonal statistic reads a few thousand windows, and a map viewer requests overview tiles. Every one of those is a small, scattered read.

A striped GeoTIFF — the historical default — stores data in full-width rows. Reading a 3-by-3 window at a point therefore requires reading three complete rows of the state, which at 30 m resolution is several megabytes for nine pixels. Over a million points that is the difference between minutes and days, and over network storage it is the difference between feasible and not.

Three properties make a raster cloud-optimized in practice. **Internal tiling**, so a window read fetches a block rather than a row. **Internal overviews**, so a viewer drawing a thumbnail reads a downsampled copy rather than the full resolution. And **a header layout that places all metadata at the front**, so a reader learns the file's structure in one request rather than seeking through it.

The fourth constraint is specific to exposure work: the prediction and its variance belong in the same file as separate bands, because separating them guarantees that somewhere downstream only one of the two gets carried.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A point sample reading three full-width stripes compared with reading one tile" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>What a Point Sample Costs in Each Layout</title>
  <desc>Two representations of the same raster. In the striped layout, data is stored as full-width rows, so sampling a small window near the centre requires reading three complete rows spanning the entire state, shown as three wide bands. In the tiled layout, the same sample reads a single square block containing the point, shown as one small square. The caption gives the byte cost of each for a thirty-metre state-wide raster, several megabytes against a few kilobytes, and multiplies both by a million sample points.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The same sample, two layouts, a thousandfold difference in bytes</text>
  <rect x="30" y="50" width="330" height="180" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="195" y="44" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Striped</text>
  <rect x="30" y="122" width="330" height="12" fill="currentColor" fill-opacity="0.3"/>
  <rect x="30" y="136" width="330" height="12" fill="currentColor" fill-opacity="0.3"/>
  <rect x="30" y="150" width="330" height="12" fill="currentColor" fill-opacity="0.3"/>
  <circle cx="196" cy="142" r="4" fill="currentColor"/>
  <text x="195" y="252" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">3 full rows read: about 4 MB</text>
  <text x="195" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">for 9 pixels of data</text>
  <rect x="420" y="50" width="330" height="180" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="585" y="44" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Tiled</text>
  <path fill="none" d="M420,95 h330 M420,140 h330 M420,185 h330 M475,50 v180 M530,50 v180 M585,50 v180 M640,50 v180 M695,50 v180" stroke="currentColor" stroke-width="0.9" opacity="0.35"/>
  <rect x="585" y="140" width="55" height="45" fill="currentColor" fill-opacity="0.3"/>
  <circle cx="612" cy="162" r="4" fill="currentColor"/>
  <text x="585" y="252" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1 block read: about 4 kB</text>
  <text x="585" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">for the same 9 pixels</text>
</svg>

## Prerequisites

- `python` 3.11
- `rasterio` 1.3.10, `numpy` 1.26.4
- The exposure surface and its prediction variance as arrays or an intermediate raster
- A declared projected coordinate reference system and a nodata value
- Object storage that supports ranged reads, which is where the layout pays off

## Step-by-Step Solution

Write the file tiled with a sensible block size, build overviews internally, declare nodata and band descriptions, and then validate that the result is genuinely cloud-optimized rather than merely tiled.

```python
# Write and validate a cloud-optimized exposure raster with prediction and variance.
# Pinned: rasterio==1.3.10, numpy==1.26.4
import logging

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.shutil import copy as rio_copy

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("storage.cog")

BLOCK = 512
NODATA = -9999.0


def write_exposure_cog(prediction: np.ndarray, variance: np.ndarray,
                       transform, crs, dst_path: str,
                       clear_count: np.ndarray | None = None,
                       tags: dict | None = None) -> None:
    """Write prediction, variance and an optional support band as one COG."""
    if prediction.shape != variance.shape:
        raise ValueError("prediction and variance grids differ")
    bands = [("prediction", prediction), ("prediction_variance", variance)]
    if clear_count is not None:
        bands.append(("support_count", clear_count.astype("float32")))

    profile = {
        "driver": "GTiff", "height": prediction.shape[0], "width": prediction.shape[1],
        "count": len(bands), "dtype": "float32", "crs": crs, "transform": transform,
        "nodata": NODATA, "tiled": True, "blockxsize": BLOCK, "blockysize": BLOCK,
        "compress": "deflate", "predictor": 2, "BIGTIFF": "IF_SAFER",
    }
    tmp = dst_path + ".tmp.tif"
    with rasterio.open(tmp, "w", **profile) as dst:
        for i, (name, arr) in enumerate(bands, start=1):
            a = np.where(np.isfinite(arr), arr, NODATA).astype("float32")
            dst.write(a, i)
            dst.set_band_description(i, name)
        dst.build_overviews([2, 4, 8, 16, 32], Resampling.average)
        dst.update_tags(ns="rio_overview", resampling="average")
        if tags:
            dst.update_tags(**{k: str(v) for k, v in tags.items()})

    # Rewrite through the COG driver so the header and overviews land in the
    # required order; a tiled file with overviews is NOT automatically a COG.
    rio_copy(tmp, dst_path, driver="COG", compress="DEFLATE", predictor="YES",
             blocksize=BLOCK, overview_resampling="average", BIGTIFF="IF_SAFER")
    log.info("wrote COG %s bands=%s block=%d", dst_path,
             [b[0] for b in bands], BLOCK)


def validate_cog(path: str) -> dict:
    """Assert the properties that actually make windowed reads cheap."""
    problems = []
    with rasterio.open(path) as src:
        prof = src.profile
        if not prof.get("tiled", False):
            problems.append("not tiled: every window read fetches full rows")
        bs = (prof.get("blockxsize"), prof.get("blockysize"))
        if bs[0] != bs[1] or not bs[0] or bs[0] < 128:
            problems.append(f"unsuitable block size {bs}")
        if not src.overviews(1):
            problems.append("no internal overviews: a thumbnail reads full resolution")
        if src.nodata is None:
            problems.append("nodata not declared")
        if src.crs is None:
            problems.append("no CRS")
        missing_desc = [i for i in range(1, src.count + 1)
                        if not src.descriptions[i - 1]]
        if missing_desc:
            problems.append(f"bands without descriptions: {missing_desc}")
        info = {"tiled": prof.get("tiled"), "block": bs,
                "overviews": src.overviews(1), "bands": src.count,
                "descriptions": list(src.descriptions), "nodata": src.nodata,
                "crs": src.crs.to_string() if src.crs else None}
    if problems:
        log.error("COG validation failed for %s: %s", path, "; ".join(problems))
    else:
        log.info("COG validated: %s", info)
    return {"ok": not problems, "problems": problems, "info": info}
```

The rewrite through the dedicated driver is the step most implementations skip. A file that is tiled and has overviews still is not cloud-optimized if its header and overview blocks are scattered through the file, because a reader then needs several round trips to discover the structure before reading any data. The driver lays them out so one ranged request at the start tells the reader everything it needs.

Carrying prediction, variance and a support band together is what keeps the downstream analysis honest. The assignment code in [Zonal Statistics for Raster Exposure at Address Points](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/zonal-statistics-for-raster-exposure-at-address-points/) reads band descriptions rather than positions, so a file without them is a file whose bands will eventually be swapped by somebody.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="File layout with header and overviews at the front compared with a scattered layout" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Header Placement Decides How Many Round Trips a Read Costs</title>
  <desc>Two file layouts drawn as horizontal bars. In the cloud-optimized layout, the header and the internal overviews sit at the front of the file followed by full-resolution tiles, so a reader learns the structure and can fetch a thumbnail in one or two ranged requests. In the scattered layout, the header is at the front but overviews are appended at the end and tile offsets are interleaved, so a reader makes several round trips before any pixel arrives. The note records that both files are tiled and have overviews, which is why tiling alone is not the test.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Tiled with overviews is necessary, not sufficient</text>
  <text x="40" y="76" font-size="10" font-weight="700" fill="currentColor">Cloud-optimized layout</text>
  <rect x="40" y="88" width="70" height="36" rx="4" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="75" y="111" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">header</text>
  <rect x="112" y="88" width="90" height="36" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="157" y="111" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">overviews</text>
  <rect x="204" y="88" width="496" height="36" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="452" y="111" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">full-resolution tiles</text>
  <text x="40" y="150" font-size="9.5" fill="currentColor" opacity="0.8">thumbnail: 2 ranged requests</text>
  <text x="40" y="196" font-size="10" font-weight="700" fill="currentColor">Scattered layout</text>
  <rect x="40" y="208" width="70" height="36" rx="4" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="75" y="231" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">header</text>
  <rect x="112" y="208" width="240" height="36" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="232" y="231" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">tiles</text>
  <rect x="354" y="208" width="90" height="36" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="399" y="231" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">overviews</text>
  <rect x="446" y="208" width="254" height="36" rx="4" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="573" y="231" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">more tiles</text>
  <text x="40" y="270" font-size="9.5" fill="currentColor" opacity="0.8">thumbnail: 5 or more round trips before the first pixel</text>
</svg>

## Validation & Edge Cases

**Validation that only checks tiling.** A file can be tiled, have overviews, and still require many round trips. Validate the layout with a dedicated checker, and confirm by timing a windowed read over the network rather than locally.

**Nodata confused with a real value.** A sentinel of −9999 in a float band is fine when declared and dangerous when not. Declare it, and additionally range-check the band on write so a genuine value cannot collide with the sentinel.

**Compression that costs more than it saves.** A high compression level slows every read for a modest size reduction. Deflate with a horizontal predictor suits continuous surfaces; measure decompression time before choosing something more aggressive.

**Overviews built with the wrong resampling.** Nearest-neighbour overviews of a continuous surface produce visibly wrong thumbnails; average resampling is right for exposure values and wrong for a categorical band. Where a file mixes both, build separate products.

**Very large rasters and the classic format limit.** A state-wide 10 m multi-band float raster can exceed the four-gigabyte offset limit. Setting the big-file flag conditionally avoids both the failure and the incompatibility of forcing it unnecessarily.

**Band order assumed downstream.** Always set band descriptions, and read by description rather than index in every consumer.

```text
INFO storage.cog wrote COG /archive/exposure/pm25_2026.tif bands=['prediction', 'prediction_variance', 'support_count'] block=512
ERROR storage.cog COG validation failed for /archive/exposure/ndvi_2026.tif: no internal overviews: a thumbnail reads full resolution; bands without descriptions: [2]
```

The overview resampling choice in that list is visible in a thumbnail, which is exactly where users first judge whether a surface looks right:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overview thumbnails of a continuous surface built with nearest-neighbour and with average resampling" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Overview Resampling Changes What Users See First</title>
  <desc>Two thumbnails of the same continuous exposure surface at a coarse overview level. Built with nearest-neighbour resampling, the thumbnail picks one source pixel per block and shows speckle and false hot spots where an isolated high cell happened to be chosen. Built with average resampling, the thumbnail shows the smooth gradient the full-resolution surface actually has. Average suits continuous exposure bands; nearest neighbour suits only categorical bands such as land cover.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Average for continuous bands; nearest only for categories</text>
  <text x="195" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Nearest neighbour</text>
  <rect x="80" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.1"/>
  <rect x="126" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.34"/>
  <rect x="172" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.12"/>
  <rect x="218" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.3"/>
  <rect x="264" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.08"/>
  <rect x="80" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.28"/>
  <rect x="126" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.1"/>
  <rect x="172" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.36"/>
  <rect x="218" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.12"/>
  <rect x="264" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.26"/>
  <text x="195" y="186" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">speckle and false hot spots</text>
  <text x="545" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Average</text>
  <rect x="430" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.08"/>
  <rect x="476" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.12"/>
  <rect x="522" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.16"/>
  <rect x="568" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.2"/>
  <rect x="614" y="68" width="46" height="46" fill="currentColor" fill-opacity="0.24"/>
  <rect x="430" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.12"/>
  <rect x="476" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.16"/>
  <rect x="522" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.2"/>
  <rect x="568" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.26"/>
  <rect x="614" y="114" width="46" height="46" fill="currentColor" fill-opacity="0.3"/>
  <text x="545" y="186" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">the gradient the surface actually has</text>
  <text x="370" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">same surface, same overview level, different resampling</text>
  <text x="370" y="256" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">mixing continuous and categorical bands needs separate products</text>
</svg>

## Compliance Notes

Write provenance into the file's own tags: the run identifier, the configuration digest, the source dataset vintages, the model parameters and the validation statistics. A raster is the artifact most likely to be copied out of a system and sent to a partner, and tags travel with it while a sidecar metadata file does not.

Exposure rasters themselves contain no protected data and should be published where policy allows, which makes them the easiest part of the system to share and the most useful to other agencies. The one caution is resolution: a very fine surface published alongside an areal release can help an adversary narrow a residence to a contour band, so the publication decision belongs with the disclosure review for the products built on it rather than being automatic.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Write and Validate a Cloud-Optimized Exposure Raster",
  "description": "Produce a tiled, overviewed GeoTIFF carrying prediction, variance and support bands, laid out so windowed reads and thumbnails are cheap, and prove it with validation.",
  "step": [
    { "@type": "HowToStep", "name": "Write tiled with a sensible block", "text": "Use square internal tiles of a few hundred pixels so a point sample reads one block rather than full-width rows." },
    { "@type": "HowToStep", "name": "Carry variance and support", "text": "Write prediction, prediction variance and any support count as separate bands of one file with explicit descriptions." },
    { "@type": "HowToStep", "name": "Build internal overviews", "text": "Generate downsampled levels inside the file with resampling appropriate to the data so a thumbnail does not read full resolution." },
    { "@type": "HowToStep", "name": "Rewrite through the COG driver", "text": "Produce the final file with the dedicated driver so header and overview blocks are ordered for a single discovery request." },
    { "@type": "HowToStep", "name": "Declare nodata and the coordinate system", "text": "Set an explicit nodata value that cannot collide with real data, and record the coordinate reference system in the file." },
    { "@type": "HowToStep", "name": "Validate the result", "text": "Check tiling, block size, overview presence, nodata, coordinate system and band descriptions, and time a windowed read over the network." }
  ]
}
</script>

## Related Topics

- [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/) — the parent guide and the archive these rasters live in.
- [Zonal Statistics for Raster Exposure at Address Points](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/zonal-statistics-for-raster-exposure-at-address-points/) — the reader whose access pattern this layout serves.
- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — where the prediction and variance bands come from.
