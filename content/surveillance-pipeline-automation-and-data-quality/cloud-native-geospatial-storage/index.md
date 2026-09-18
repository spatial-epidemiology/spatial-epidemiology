---
title: "Cloud-Native Geospatial Storage for Surveillance"
description: "Where a growing surveillance archive lives: partitioned GeoParquet for case and area tables, cloud-optimized GeoTIFF for exposure rasters, query engines that read only what they need, and vintage management that keeps a decade queryable."
slug: "cloud-native-geospatial-storage"
type: "topic"
breadcrumb: "Cloud-Native Storage"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Cloud-Native Geospatial Storage for Surveillance

This guide is part of the [Surveillance Pipeline Automation & Spatial Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/) section. It extends the single-file format reasoning in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) to the case that actually occurs in a running system: an archive that grows nightly, is queried by date and area, and must still answer a question about 2019.

## Concept & Epidemiological Alignment

Cloud-native geospatial storage means formats whose internal layout allows a reader to fetch only the bytes it needs, over a network, without a server process in between. A columnar table with row-group statistics lets a query for one county in one month read a few megabytes of a multi-terabyte archive. A tiled, overviewed raster lets a zonal statistic over one city read one tile rather than the whole state.

For surveillance the relevant consequence is operational rather than architectural. The archive is queried in two shapes: *recent and everywhere*, for the nightly analysis, and *historical and local*, for an investigation into one area. A layout that serves the first and not the second produces a system where routine work is fast and every question anyone actually asks requires a full scan.

The second consequence is about governance. A columnar archive partitioned by date and area makes retention enforceable — a policy that deletes protected intermediates after 90 days is a partition drop, not a scan-and-delete across a billion rows. It also makes access control expressible at partition granularity, so an analyst authorised for one jurisdiction reads only its partitions.

The third is about the past. Boundaries and denominators change, and an archive that stores only current geography loses the ability to answer historical questions on the geography that was current then. Vintage becomes a first-class dimension of the layout rather than a property of whichever file somebody happened to keep.

## Format and Layout Choices

| Need | Format | Layout | Why |
|---|---|---|---|
| Case and area tables that grow nightly | GeoParquet | Partition by event date, then jurisdiction | Predicate pushdown on both query shapes |
| Boundary and reference geography | GeoParquet or GeoPackage | One file per vintage, never overwritten | Vintage is the identity of the file |
| Exposure and modelled rasters | Cloud-optimized GeoTIFF | Internal tiling plus overviews | Windowed reads and cheap previews |
| Very large multi-band time series | Zarr or a tiled raster set | Chunked on time and space | Time-series extraction without full reads |
| Ad hoc analyst queries | DuckDB over the Parquet archive | No copy, no server | Analysts query the archive in place |
| Web map delivery | Vector tiles | Pre-generated, from suppressed data only | Never serve raw geometry to a browser |

<svg viewBox="0 0 780 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A partitioned archive layout serving both the recent-and-everywhere query and the historical-and-local query" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Two Query Shapes, One Layout</title>
  <desc>A grid representing an archive partitioned by event date across the horizontal axis and by jurisdiction down the vertical axis. The nightly analysis query selects the most recent date column across every jurisdiction, reading one narrow slice. An investigation query selects one jurisdiction row across several historical years, reading a different narrow slice. Both are served by the same partitioning because the predicate pushes down on either dimension. A third pattern, an unpartitioned archive, is shown as requiring a full scan for the second query.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Partition on both axes the system is actually queried by</text>
  <text x="66" y="66" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">county A</text>
  <text x="66" y="102" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">county B</text>
  <text x="66" y="138" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">county C</text>
  <text x="66" y="174" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">county D</text>
  <text x="66" y="210" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">county E</text>
  <rect x="78" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="170" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="262" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="354" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="446" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="538" y="48" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <rect x="78" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="170" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="262" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="354" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="446" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="538" y="84" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <rect x="78" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="170" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="262" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="354" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="446" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="538" y="120" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <rect x="78" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="170" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="262" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="354" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="446" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="538" y="156" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <rect x="78" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="170" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="262" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="354" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="446" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.9" opacity="0.45"/>
  <rect x="538" y="192" width="86" height="24" rx="3" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="121" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2022</text>
  <text x="305" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2024</text>
  <text x="581" y="240" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">this week</text>
  <text x="662" y="66" font-size="9.5" font-weight="700" fill="currentColor">nightly query</text>
  <text x="662" y="82" font-size="9" fill="currentColor" opacity="0.75">latest date,</text>
  <text x="662" y="96" font-size="9" fill="currentColor" opacity="0.75">all jurisdictions</text>
  <text x="662" y="132" font-size="9.5" font-weight="700" fill="currentColor">investigation</text>
  <text x="662" y="148" font-size="9" fill="currentColor" opacity="0.75">one county,</text>
  <text x="662" y="162" font-size="9" fill="currentColor" opacity="0.75">several years</text>
  <text x="390" y="278" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Both slices are narrow; an unpartitioned archive makes the second a full scan</text>
  <text x="390" y="302" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">and retention becomes a partition drop rather than a delete across a billion rows</text>
</svg>

## Spatial Data Prerequisites

- **A declared partition scheme**, chosen from the two query shapes the system actually serves, and applied consistently across tables.
- **A single working coordinate reference system** for the archive, with the authority string written into every file's metadata.
- **Geometry encoded per the GeoParquet specification**, with the coordinate system recorded in the file metadata rather than assumed.
- **Vintage as a column and a partition key** for reference geography, never as a filename convention.
- **Raster tiling and overviews** present in every raster written, so windowed reads are possible.
- **A retention policy expressed in partitions**, so enforcement is a drop rather than a scan.

## Production Implementation

The routines below write a partitioned GeoParquet archive with sensible row-group sizing, write a properly tiled and overviewed raster, and query the archive without loading it.

```python
# Writing and querying a partitioned cloud-native surveillance archive.
# Pinned: geopandas==0.14.4, pyarrow==16.1.0, rasterio==1.3.10, duckdb==1.0.0
import logging
import os

import geopandas as gpd
import pyarrow as pa
import pyarrow.parquet as pq
import rasterio
from rasterio.enums import Resampling

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("storage.archive")

TARGET_ROWGROUP_ROWS = 100_000      # large enough for pushdown, small enough to skip


def write_partitioned(gdf: gpd.GeoDataFrame, root: str,
                      partition_cols=("event_date", "jurisdiction")) -> None:
    """Write GeoParquet partitioned on the columns the archive is queried by."""
    if gdf.crs is None:
        raise ValueError("refusing to write geometry with no CRS")
    missing = [c for c in partition_cols if c not in gdf.columns]
    if missing:
        raise KeyError(f"partition columns absent: {missing}")
    # Sort within partitions so row-group statistics are tight and skippable.
    gdf = gdf.sort_values(list(partition_cols) + ["geoid"])
    gdf.to_parquet(root, index=False, partition_cols=list(partition_cols),
                   row_group_size=TARGET_ROWGROUP_ROWS,
                   compression="zstd", geometry_encoding="WKB",
                   write_covering_bbox=True)     # bbox columns enable spatial pushdown
    log.info("wrote %d rows to %s partitioned by %s (crs=%s)",
             len(gdf), root, list(partition_cols), gdf.crs.to_string())


def write_cog(src_path: str, dst_path: str, blocksize: int = 512,
              overview_levels=(2, 4, 8, 16)) -> None:
    """Rewrite a raster as a tiled, overviewed cloud-optimized GeoTIFF."""
    with rasterio.open(src_path) as src:
        profile = src.profile.copy()
        profile.update(driver="GTiff", tiled=True, blockxsize=blocksize,
                       blockysize=blocksize, compress="deflate", predictor=2,
                       BIGTIFF="IF_SAFER")
        with rasterio.open(dst_path, "w", **profile) as dst:
            for i in range(1, src.count + 1):
                dst.write(src.read(i), i)
                dst.set_band_description(i, src.descriptions[i - 1] or f"band{i}")
            # Overviews must be built INSIDE the file, or a reader fetches full
            # resolution to draw a thumbnail.
            dst.build_overviews(list(overview_levels), Resampling.average)
            dst.update_tags(ns="rio_overview", resampling="average")
    log.info("wrote COG %s tiled=%d overviews=%s", dst_path, blocksize,
             list(overview_levels))


def query_archive(root: str, sql: str) -> "pa.Table":
    """Run SQL over the Parquet archive in place — no load, no server."""
    import duckdb
    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial;")
    view = f"read_parquet('{os.path.join(root, '**', '*.parquet')}', " \
           f"hive_partitioning=true)"
    full = sql.replace("{archive}", view)
    log.info("query: %s", " ".join(full.split())[:160])
    return con.execute(full).arrow()
```

Three details in that code are the difference between an archive and a pile of files. Sorting within partitions before writing makes the row-group minimum and maximum statistics tight, which is what lets a reader skip groups; an unsorted write produces groups whose ranges all overlap and no skipping happens. The covering bounding-box columns enable spatial predicate pushdown, so a query for one county reads only the groups that intersect it. And overviews built inside the raster are what make a preview cheap — a file without them forces a full-resolution read for a thumbnail, which is the most common reason a map viewer over an archive feels slow.

The `hive_partitioning` flag matters because it exposes the partition columns as queryable fields derived from the directory names, so a date predicate eliminates whole directories before any file is opened.

## Parameter Selection & Tuning

**Partition grain.** Daily partitions per jurisdiction produce a very large number of small files in a state with many counties, and small files are the dominant cost in object storage. Monthly partitions with a date column inside are usually the better trade; the row-group statistics still allow date pushdown within the month.

**Row-group size.** Too small and metadata dominates; too large and skipping is coarse. Around 100,000 rows or 128 MB is a reasonable starting point, tuned by measuring how much of a typical query's bytes were actually needed.

**Compression.** Zstandard at a moderate level beats the older defaults on both size and decompression speed for this data. For rasters, deflate with a horizontal predictor suits continuous surfaces; lossless is not negotiable for anything analytic.

**Raster block size.** 512 pixels is a good default. Smaller blocks suit point sampling; larger blocks suit whole-area reads. The choice should follow the dominant access pattern, which for exposure assignment is point sampling.

**Overview levels.** Enough to reach a thumbnail in two or three steps. Missing overviews are the single most common defect in a raster archive.

## Edge Cases & Failure Modes

**Small-file proliferation.** A pipeline writing one file per run per partition accumulates thousands of tiny files, and query planning time exceeds read time. Compact partitions on a schedule, keeping the pre-compaction files only as long as the provenance requires.

**Coordinate system lost in translation.** Some writers drop the coordinate reference system into a non-standard key that other readers ignore. Assert on read that the system is present and is the expected one, rather than trusting the write.

**Schema drift across partitions.** A column added in 2024 does not exist in the 2019 partitions, and a naive scan fails or silently nulls. Maintain an explicit schema with defaults, and evolve it deliberately.

**Raster written without tiling.** A striped GeoTIFF forces a full-width read for any window, so a point sample reads an entire row of the state. Assert tiling on write.

**Vintage confusion.** A boundary file overwritten in place destroys the ability to reproduce anything computed with the previous version. Reference geography is append-only; this is covered in [Versioning Boundary Files Across Vintages](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/versioning-boundary-files-across-vintages/).

**Protected data in a convenient location.** A Parquet archive is easy to copy, and an analyst copying a partition to a laptop for a quick query is the most likely exfiltration route in the whole system. Partition-level access control and query-in-place tooling exist partly to remove the motive.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bytes read for a single-county query under three archive layouts" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What Layout Buys on a Real Query</title>
  <desc>Bytes read for a query selecting one county and one month, under three layouts. An unpartitioned, unsorted archive reads essentially the whole dataset because no statistics allow skipping. A partitioned but unsorted archive reads one partition, which is far less but still includes every row group in it. A partitioned and sorted archive with covering bounding boxes reads only the row groups whose statistics intersect the predicate, which is a small fraction again. The chart notes that sorting costs write time once and saves read time on every query.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Sorting costs once at write and pays back on every read</text>
  <line x1="240" y1="240" x2="700" y2="240" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="228" y="86" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">unpartitioned</text>
  <rect x="240" y="66" width="440" height="34" fill="currentColor" fill-opacity="0.3"/>
  <text x="460" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">full scan of every partition</text>
  <text x="228" y="150" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">partitioned only</text>
  <rect x="240" y="130" width="96" height="34" fill="currentColor" fill-opacity="0.24"/>
  <text x="348" y="152" font-size="9" font-weight="700" fill="currentColor">one whole partition</text>
  <text x="228" y="214" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">partitioned and sorted</text>
  <rect x="240" y="194" width="26" height="34" fill="currentColor" fill-opacity="0.34"/>
  <text x="278" y="216" font-size="9" font-weight="700" fill="currentColor">matching row groups only</text>
  <text x="370" y="268" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">bytes read for: one county, one month, from a multi-year archive</text>
  <text x="370" y="288" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">The third layout also makes the query affordable directly from object storage</text>
</svg>

Schema drift across years of partitions is the failure that surfaces latest and most confusingly, so its shape is worth recognising:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Columns present in partitions across years, showing a column added later and one renamed" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Schema Drift Across Years of Partitions</title>
  <desc>A grid of four yearly partitions against five columns. The identifier, event date and case count columns are present in every year. A geocode match type column exists only from 2022 onward, so earlier partitions return null for it under a union-by-name read. A column named tract in 2019 and 2020 was renamed tract geoid in 2021, so a naive read returns two half-empty columns. An explicit schema with declared defaults and a rename map is what keeps a query over all four years correct.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A decade-long archive needs an explicit, evolving schema</text>
  <text x="250" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2019</text>
  <text x="360" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2020</text>
  <text x="470" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2022</text>
  <text x="580" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2024</text>
  <text x="180" y="88" text-anchor="end" font-size="9.5" fill="currentColor">record_id</text>
  <text x="180" y="116" text-anchor="end" font-size="9.5" fill="currentColor">event_date</text>
  <text x="180" y="144" text-anchor="end" font-size="9.5" fill="currentColor">cases</text>
  <text x="180" y="172" text-anchor="end" font-size="9.5" fill="currentColor">tract / tract_geoid</text>
  <text x="180" y="200" text-anchor="end" font-size="9.5" fill="currentColor">geocode_match</text>
  <rect x="210" y="76" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="320" y="76" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="430" y="76" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="540" y="76" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="210" y="104" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="320" y="104" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="430" y="104" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="540" y="104" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="210" y="132" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="320" y="132" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="430" y="132" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="540" y="132" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="210" y="160" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="250" y="173" text-anchor="middle" font-size="8" fill="currentColor">tract</text>
  <rect x="320" y="160" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="360" y="173" text-anchor="middle" font-size="8" fill="currentColor">tract</text>
  <rect x="430" y="160" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <text x="470" y="173" text-anchor="middle" font-size="8" fill="currentColor">tract_geoid</text>
  <rect x="540" y="160" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <text x="580" y="173" text-anchor="middle" font-size="8" fill="currentColor">tract_geoid</text>
  <rect x="210" y="188" width="80" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" opacity="0.6"/>
  <rect x="320" y="188" width="80" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" opacity="0.6"/>
  <rect x="430" y="188" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <rect x="540" y="188" width="80" height="18" rx="3" fill="currentColor" fill-opacity="0.26"/>
  <text x="370" y="238" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">rename map for tract, declared default for geocode_match</text>
  <text x="370" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">dashed cells are absent in that partition; outlined cells use the old column name</text>
</svg>

## Compliance & Audit Controls

Record the partition scheme and the reason for its grain, the coordinate reference system written into file metadata, the schema with its evolution history, the row-group and compression settings, the compaction schedule, and the retention policy expressed as partition lifetimes.

Access control belongs at partition granularity, and the layout should make it natural: a jurisdiction partition key lets a data-sharing agreement be enforced by the storage layer rather than by a query convention. Query-in-place tooling matters for the same reason — an analyst who can answer a question without copying a partition has no reason to create an uncontrolled copy, and uncontrolled copies are the most common way protected surveillance data leaves an agency.

Every file in the archive should carry, in its own metadata, the run identifier that produced it and the configuration digest of that run. That single convention means a file found in isolation — attached to an email, on a shared drive — can still be traced to its provenance row, which is what makes an audit of an unexpected copy possible rather than merely alarming.

## Production Implementation Checklist

- [ ] Partition scheme derived from the two query shapes the system actually serves
- [ ] Partition grain chosen to avoid small-file proliferation, with a compaction schedule
- [ ] Rows sorted within partitions so row-group statistics are tight and skippable
- [ ] Covering bounding-box columns written so spatial predicates push down
- [ ] Coordinate reference system written into file metadata and asserted on read
- [ ] Explicit schema maintained, with deliberate evolution and defaults for older partitions
- [ ] Rasters written tiled, with internal overviews sufficient for a cheap thumbnail
- [ ] Compression chosen for decompression speed as well as size, and lossless throughout
- [ ] Reference geography written append-only, with vintage as a partition key and a column
- [ ] Retention expressed as partition lifetimes and enforced by the storage layer
- [ ] Access control applied at partition granularity, aligned to data-sharing agreements
- [ ] Query-in-place tooling available so analysts need not copy partitions
- [ ] Run identifier and configuration digest written into every file's metadata

## Frequently Asked Questions

**GeoParquet or PostGIS?**
They answer different questions. A database is the right home for transactional work, row-level updates and concurrent editing. A partitioned columnar archive is the right home for an append-only analytical record that many readers scan. Most surveillance systems want both: a database for the operational case register, an archive for the analytic history.

**How do I query this without setting up a cluster?**
An in-process engine reading Parquet directly handles archives into the terabytes on a single machine, because the layout means a selective query reads a small fraction. Reach for distributed compute when a query genuinely needs most of the archive, which for surveillance work is rare.

**Does partitioning by jurisdiction break cross-boundary analysis?**
Not if the partition is a physical layout rather than an analytical boundary. A query that spans jurisdictions reads several partitions, which is exactly what the engine is for. The problem to avoid is partitioning so finely that a cross-boundary query opens tens of thousands of files.

**What about the geometry column itself?**
Store it as well-known binary in the projected working system, with the coordinate reference system in the file metadata per the GeoParquet specification. Storing geographic coordinates and projecting on read is slower and invites the mismatch errors that this layout otherwise prevents.

**How long should protected partitions be retained?**
As long as the governing policy requires and no longer, with the lifetime enforced by the storage layer. The value of the partition layout here is that the policy becomes a mechanical drop rather than a project, which is what makes it actually happen.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Lay Out a Cloud-Native Surveillance Geospatial Archive",
  "description": "Partition and sort a GeoParquet archive for both routine and investigative queries, write tiled and overviewed rasters, and express retention and access control in the layout itself.",
  "step": [
    { "@type": "HowToStep", "name": "Choose the partition scheme", "text": "Derive partitioning from the recent-and-everywhere and historical-and-local query shapes, at a grain coarse enough to avoid small-file proliferation." },
    { "@type": "HowToStep", "name": "Sort within partitions", "text": "Order rows before writing so row-group statistics are tight, and write covering bounding-box columns so spatial predicates push down." },
    { "@type": "HowToStep", "name": "Record the coordinate system", "text": "Write the coordinate reference system into file metadata per the specification and assert it on read rather than trusting the writer." },
    { "@type": "HowToStep", "name": "Write rasters cloud-optimized", "text": "Tile every raster and build internal overviews so windowed reads and thumbnails do not require a full-resolution fetch." },
    { "@type": "HowToStep", "name": "Make reference geography append-only", "text": "Treat vintage as a partition key and a column so a historical computation remains reproducible on the geography current at the time." },
    { "@type": "HowToStep", "name": "Express governance in the layout", "text": "Enforce retention as partition lifetimes and access control at partition granularity, and stamp every file with its run identifier and configuration digest." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Should a surveillance archive use GeoParquet or a spatial database?", "acceptedAnswer": { "@type": "Answer", "text": "They answer different questions. A database suits transactional work, row-level updates and concurrent editing; a partitioned columnar archive suits an append-only analytical record that many readers scan. Most systems want both." } },
    { "@type": "Question", "name": "How do I query a large archive without setting up a cluster?", "acceptedAnswer": { "@type": "Answer", "text": "An in-process engine reading Parquet directly handles archives into the terabytes on one machine, because a selective query reads a small fraction of the bytes. Distributed compute is for queries that genuinely need most of the archive." } },
    { "@type": "Question", "name": "Does partitioning by jurisdiction break cross-boundary analysis?", "acceptedAnswer": { "@type": "Answer", "text": "No, provided the partition is a physical layout rather than an analytical boundary. A cross-jurisdiction query simply reads several partitions. The failure to avoid is partitioning so finely that such a query opens tens of thousands of files." } },
    { "@type": "Question", "name": "How should the geometry column be stored?", "acceptedAnswer": { "@type": "Answer", "text": "As well-known binary in the projected working coordinate system, with that system recorded in the file metadata. Storing geographic coordinates and projecting on read is slower and reintroduces the mismatch errors the layout prevents." } },
    { "@type": "Question", "name": "How long should protected partitions be retained?", "acceptedAnswer": { "@type": "Answer", "text": "As long as the governing policy requires and no longer, with the lifetime enforced by the storage layer, so deletion is a mechanical partition drop rather than a project that keeps being deferred." } }
  ]
}
</script>

## Related Topics

- [Surveillance Pipeline Automation & Spatial Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/) — the parent section and the pipeline this archive serves.
- [Partitioning a GeoParquet Surveillance Archive](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/partitioning-a-geoparquet-surveillance-archive/) — choosing the grain with measurements rather than intuition.
- [Querying GeoParquet With DuckDB Spatial](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/querying-geoparquet-with-duckdb-spatial/) — analyst-facing query patterns over the archive in place.
- [GeoParquet vs GeoPackage for Surveillance Archives](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/geoparquet-vs-geopackage-for-surveillance-archives/) — the single-file comparison this layout builds on.
