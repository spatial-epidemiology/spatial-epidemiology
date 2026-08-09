---
title: "GeoParquet vs GeoPackage for Surveillance Archives"
description: "Choosing an archival format for multi-year surveillance geometry — what each format guarantees about types, CRS and partitioning, and which one survives a decade of reads."
slug: "geoparquet-vs-geopackage-for-surveillance-archives"
type: "article"
breadcrumb: "GeoParquet vs GeoPackage"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# GeoParquet vs GeoPackage for Surveillance Archives

An archival format decision looks like an engineering preference and behaves like a data-governance one: it determines which metadata survives, whether a query five years from now can read a subset without loading everything, and whether the file can be opened at all by whatever tooling exists then. This guide, part of [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/), compares the two serious candidates for surveillance archives.

## Problem Context & Constraints

Both formats are open specifications with multiple independent implementations, both preserve a CRS properly, and both handle mixed geometry types. They differ on four axes that matter for an archive.

**Type fidelity.** GeoPackage is SQLite, so column types are SQLite's: five storage classes with dynamic typing. GeoParquet is Apache Parquet, with a rich logical type system including proper dates, timestamps with timezone, decimals and nested structures. For surveillance data carrying dates, categorical codes and nullable integers, that difference is substantial — a nullable integer count round-trips exactly in Parquet and becomes a float in many GeoPackage workflows.

**Partial reads.** Parquet is columnar and supports predicate pushdown and column projection, so reading one year and three columns from a twenty-year archive touches a fraction of the bytes. GeoPackage requires an index and a query, which works, but the file is a single object that must be present in full.

**Partitioning.** A Parquet dataset is naturally a directory partitioned by year or county, so a new period is a new file rather than a rewrite. A GeoPackage grows, and a growing SQLite file is a concurrency and backup liability.

**Editability and tooling breadth.** GeoPackage is a working format: desktop GIS opens it, edits it and writes it back. GeoParquet is read-mostly, and while support is now broad it is younger.

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of GeoPackage and GeoParquet across type fidelity, partial reads, partitioning, editability and archive size" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Where the Two Formats Actually Differ</title>
  <desc>Five criteria compared. Type fidelity favours GeoParquet strongly because SQLite's dynamic typing loses nullable integers and proper timestamps. Partial reads favour GeoParquet, which supports column projection and predicate pushdown. Partitioning favours GeoParquet, since a dataset is a directory rather than one growing file. Editability favours GeoPackage, which desktop GIS can open and write. Archive size favours GeoParquet by roughly a factor of two and a half after compression.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Four of five criteria point one way; the fifth is why both exist</text>
  <text x="290" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">GeoPackage</text>
  <text x="540" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">GeoParquet</text>
  <text x="16" y="94" font-size="10" font-weight="700" fill="currentColor">Type fidelity</text>
  <rect x="200" y="72" width="180" height="36" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="290" y="95" text-anchor="middle" font-size="9" fill="currentColor">dynamic typing; ints drift</text>
  <rect x="440" y="72" width="200" height="36" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="540" y="95" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">logical types preserved</text>
  <text x="16" y="144" font-size="10" font-weight="700" fill="currentColor">Partial reads</text>
  <rect x="200" y="122" width="180" height="36" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="290" y="145" text-anchor="middle" font-size="9" fill="currentColor">whole file must be present</text>
  <rect x="440" y="122" width="200" height="36" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="540" y="145" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">column + predicate pushdown</text>
  <text x="16" y="194" font-size="10" font-weight="700" fill="currentColor">Partitioning</text>
  <rect x="200" y="172" width="180" height="36" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="290" y="195" text-anchor="middle" font-size="9" fill="currentColor">one growing file</text>
  <rect x="440" y="172" width="200" height="36" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="540" y="195" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">directory partitioned by year</text>
  <text x="16" y="244" font-size="10" font-weight="700" fill="currentColor">Editability</text>
  <rect x="200" y="222" width="180" height="36" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="290" y="245" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">desktop GIS reads and writes</text>
  <rect x="440" y="222" width="200" height="36" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="540" y="245" text-anchor="middle" font-size="9" fill="currentColor">read-mostly</text>
  <text x="16" y="294" font-size="10" font-weight="700" fill="currentColor">Archive size</text>
  <rect x="200" y="272" width="180" height="36" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="290" y="295" text-anchor="middle" font-size="9" fill="currentColor">540 MB</text>
  <rect x="440" y="272" width="200" height="36" rx="5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="540" y="295" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">210 MB</text>
</svg>

## Prerequisites

- `python` 3.11, `geopandas` 1.0.1, `pyarrow` 16.1.0, `shapely` 2.0.6
- A declared archival CRS, chosen per [Choosing an Equal-Area Projection for Rate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/choosing-an-equal-area-projection-for-rate-mapping/) where areas matter
- A schema for the archive — column names, types and nullability — written down before the first write

The operational difference between the two formats shows up most clearly in the question an archive is actually asked:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Time to answer a three-year, four-column question from a twenty-year archive. A single GeoPackage must open the whole file and takes about 41 seconds. An unpartitioned GeoParquet f" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Read Time for a Three-Year Slice of a Twenty-Year Archive</title>
  <desc>Time to answer a three-year, four-column question from a twenty-year archive. A single GeoPackage must open the whole file and takes about 41 seconds. An unpartitioned GeoParquet file uses column projection and takes 12 seconds. A GeoParquet dataset partitioned by year touches only three files and four columns and takes 1.8 seconds. The difference is not compression; it is how much of the archive has to be read at all.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Answering a 3-year, 4-column question</text>
  <rect x="229" y="48" width="1.6" height="152" fill="currentColor" opacity="0.55"/>
  <text x="16" y="82" font-size="10" font-weight="700" fill="currentColor">GeoPackage</text>
  <rect x="230" y="60" width="380" height="34" rx="4" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="400" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">41 s &#8212; whole file opened</text>
  <text x="16" y="134" font-size="10" font-weight="700" fill="currentColor">GeoParquet, one file</text>
  <rect x="230" y="112" width="112" height="34" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>
  <text x="352" y="134" font-size="10" font-weight="700" fill="currentColor">12 s &#8212; columns only</text>
  <text x="16" y="186" font-size="10" font-weight="700" fill="currentColor">GeoParquet, by year</text>
  <rect x="230" y="164" width="18" height="34" rx="4" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.4" opacity="0.9"/>
  <text x="258" y="186" font-size="10" font-weight="700" fill="currentColor">1.8 s &#8212; three files, four columns</text>
  <text x="330" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Partitioning is what makes a twenty-year archive queryable rather than merely stored</text>
</svg>

## Step-by-Step Solution

```python
# Write a partitioned GeoParquet surveillance archive with a checked schema.
# Pinned: geopandas==1.0.1, pyarrow==16.1.0, pandas==2.2.2
import logging
import pandas as pd
import geopandas as gpd
import pyarrow as pa

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("format.archive")

# The schema is the contract. Declaring it means a column whose type drifts
# between years fails on write rather than being discovered on read in 2031.
ARCHIVE_SCHEMA = {
    "geoid": "string",
    "period": "date32[day][pyarrow]",
    "observed": "int32",
    "expected": "float64",
    "suppressed": "bool",
    "method_version": "string",
}


def check_schema(gdf: gpd.GeoDataFrame) -> None:
    missing = set(ARCHIVE_SCHEMA) - set(gdf.columns)
    if missing:
        raise ValueError(f"archive schema requires {sorted(missing)}")
    for col, want in ARCHIVE_SCHEMA.items():
        got = str(gdf[col].dtype)
        if got != want:
            raise TypeError(f"column {col!r} is {got}, archive requires {want}. "
                            "Cast explicitly rather than letting the writer guess.")
    log.info("schema check passed on %d rows", len(gdf))


def write_partition(gdf: gpd.GeoDataFrame, root: str, year: int,
                    archive_crs: str = "EPSG:5070") -> str:
    """One file per year. A new period never rewrites an existing one."""
    check_schema(gdf)
    if gdf.crs is None:
        raise ValueError("refusing to archive geometry with no CRS")
    out = gdf.to_crs(archive_crs)
    path = f"{root}/year={year}/part-0.parquet"
    out.to_parquet(path, compression="zstd", write_covering_bbox=True, index=False)
    log.info("wrote %s (%d rows, CRS %s)", path, len(out), archive_crs)
    return path


def read_slice(root: str, years: list[int], columns: list[str]) -> gpd.GeoDataFrame:
    """Read only the years and columns needed.

    This is the operational payoff: a twenty-year archive answers a three-year,
    four-column question without decompressing the other seventeen years."""
    cols = list(dict.fromkeys(columns + ["geometry"]))
    gdf = gpd.read_parquet(root, columns=cols,
                           filters=[("year", "in", years)])
    log.info("read %d rows from %d year(s), %d column(s)", len(gdf), len(years), len(cols))
    return gdf
```

`write_covering_bbox=True` is worth calling out: it stores a bounding-box column that lets a reader do spatial predicate pushdown, so a county-level question does not read the state. Without it, GeoParquet's spatial querying is no better than a full scan.

## Validation & Edge Cases

**1. Round-trip the schema before committing to a format.** Write a representative frame, read it back, and compare dtypes exactly. This is where GeoPackage's dynamic typing shows up:

```text
INFO schema check passed on 18,204 rows
INFO wrote archive/year=2026/part-0.parquet (18204 rows, CRS EPSG:5070)
INFO read 54,612 rows from 3 year(s), 5 column(s)
WARNING gpkg round trip: 'observed' int32 -> int64, 'suppressed' bool -> int64, 'period' date32 -> object
```

**2. Keep a GeoPackage export for distribution, not for archive.** The two roles are different. Archive in GeoParquet and generate a GeoPackage on demand for partners whose tooling needs it, recording which archive version each export came from.

**3. Do not partition too finely.** A partition per county per month produces tens of thousands of tiny files and reads slower than one file per year. Year, or year and state, is usually right.

**4. Store the CRS in the file, not in a README.** Both formats carry it properly; the failure is a pipeline that writes without setting it, which is why the code above refuses geometry with no CRS.

**5. Plan for the format outliving its library.** Both are open specifications with independent implementations, which is the property that matters. Verify that at least two independent readers can open the archive, and record the specification version in the archive metadata.

**6. Decide the geometry encoding explicitly.** GeoParquet supports well-known binary and, in newer
versions, native nested coordinate encodings. The choice affects which readers can open the file and
how efficiently a bounding-box filter runs, and it is easy to leave to a library default that
changes between versions. Pin the encoding in the write call and record it with the schema version.

**7. Keep an integrity manifest.** An archive spanning a decade will be copied between storage
systems several times, and silent corruption in one partition is invisible until somebody reads it.
A manifest of per-file checksums, verified on a schedule, turns that from a discovery into an alert.

**8. Test the read path, not only the write path.** An archive is written once and read for years,
so the check that matters is that a fresh environment with only the pinned dependencies can open a
partition, resolve its CRS and reproduce a known summary statistic. Running that check quarterly is
inexpensive and is the only thing that actually establishes the archive is still usable.

**9. Write the archive from a single code path.** Where several pipelines contribute to one archive,
each will drift toward its own conventions for nullability, string encoding and column order, and the
schema check will start failing for reasons nobody wants to debug. A single writer module that every
pipeline calls is a small amount of shared code that keeps the archive coherent for its whole life.

**10. Decide the retention rule before the archive is large.** An archive with no stated retention
policy grows until somebody deletes something under pressure, which is the worst moment to be making
that decision. Write the rule down at the same time as the schema, and make it specific about which
partitions are permanent and which may be aggregated after a stated period.

The layout itself carries much of the governance, so it is worth drawing:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="An archive laid out as a directory partitioned by year, each partition holding one Parquet file, alongside a schema document, an integrity manifest of per-file checksums, and a REA" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Archive Layout on Disk</title>
  <desc>An archive laid out as a directory partitioned by year, each partition holding one Parquet file, alongside a schema document, an integrity manifest of per-file checksums, and a README recording the archival coordinate reference and the retention rule. Adding a year adds a directory and a manifest line; nothing existing is rewritten, so a published figure computed from an earlier partition stays reproducible.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Adding a year adds a directory, and rewrites nothing</text>
  <rect x="30" y="52" width="640" height="34" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="46" y="74" font-size="10.5" font-weight="700" fill="currentColor">surveillance-archive/</text>
  <rect x="60" y="94" width="130" height="46" rx="5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <text x="125" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">year=2024/</text>
  <text x="125" y="130" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">part-0.parquet</text>
  <rect x="200" y="94" width="130" height="46" rx="5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.2" opacity="0.8"/>
  <text x="265" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">year=2025/</text>
  <text x="265" y="130" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">part-0.parquet</text>
  <rect x="340" y="94" width="130" height="46" rx="5" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1.5" opacity="0.9"/>
  <text x="405" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">year=2026/</text>
  <text x="405" y="130" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">added this release</text>
  <rect x="480" y="94" width="190" height="46" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.65"/>
  <text x="575" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">&#8230; seventeen more</text>
  <text x="575" y="130" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">untouched</text>
  <rect x="60" y="152" width="190" height="42" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="155" y="170" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">schema.json</text>
  <text x="155" y="186" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">types + version</text>
  <rect x="260" y="152" width="190" height="42" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="355" y="170" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">manifest.csv</text>
  <text x="355" y="186" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">per-file checksums</text>
  <rect x="460" y="152" width="210" height="42" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="565" y="170" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">README</text>
  <text x="565" y="186" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">archival CRS + retention rule</text>
  <text x="350" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Everything a reader in 2036 needs sits beside the data, not in a wiki</text>
</svg>

## Compliance Notes

- **Version the archive, never overwrite a period.** A corrected year is a new file with a new version, and the superseded one stays retrievable, since published figures were computed from it.
- **Record the schema and its version in the archive metadata**, so a reader in five years knows what the columns meant.
- **Keep the archival CRS fixed for the life of the archive.** Changing it mid-series makes areas incomparable across years even though every file is individually correct.
- **Treat the archive as restricted where it holds unsuppressed counts**, and generate suppressed derivatives for distribution rather than suppressing in place.

## Related Topics

- [Spatial Data Types & Formats in Production Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) — the parent guide, including the format-capability matrix.
- [Converting Shapefiles to GeoJSON for Epi Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/converting-shapefiles-to-geojson-for-epi-pipelines/) — the interchange path, and what it costs.
- [Choosing an Equal-Area Projection for Rate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/choosing-an-equal-area-projection-for-rate-mapping/) — fixing the archival CRS before the first write.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose between GeoParquet and GeoPackage for a surveillance archive",
  "description": "Compare the two formats on type fidelity, partial reads, partitioning and editability, then write a partitioned GeoParquet archive with an enforced schema and a fixed CRS.",
  "step": [
    { "@type": "HowToStep", "name": "Write the schema down first", "text": "Declare column names, types and nullability before the first write, so a type that drifts between years fails on write rather than on a read years later." },
    { "@type": "HowToStep", "name": "Round-trip a representative frame", "text": "Write and read back a sample in each candidate format and compare dtypes exactly, which exposes dynamic-typing losses." },
    { "@type": "HowToStep", "name": "Partition by period, not more finely", "text": "Write one file per year so a new period never rewrites an existing one, avoiding tens of thousands of tiny partitions." },
    { "@type": "HowToStep", "name": "Enable spatial pushdown", "text": "Write a covering bounding-box column so a county-level query does not scan the whole state, and refuse to archive geometry with no CRS." },
    { "@type": "HowToStep", "name": "Keep distribution separate from archive", "text": "Archive in GeoParquet and generate GeoPackage exports on demand, recording which archive version each export came from." }
  ]
}
</script>
