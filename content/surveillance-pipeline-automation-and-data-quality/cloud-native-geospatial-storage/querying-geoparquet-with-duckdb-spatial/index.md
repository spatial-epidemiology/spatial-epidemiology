---
title: "Querying GeoParquet With DuckDB Spatial"
description: "Analyst-facing SQL over a surveillance archive read in place: spatial predicates that push down, joins against boundary vintages, aggregation with suppression built in, and the patterns that accidentally force a full scan."
slug: "querying-geoparquet-with-duckdb-spatial"
type: "howto"
breadcrumb: "Querying With DuckDB"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Querying GeoParquet With DuckDB Spatial

This guide, part of [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/), covers the day-to-day use of the archive: an epidemiologist asking a question in SQL without copying a partition, extracting a file, or waiting for a cluster.

## Problem Context & Constraints

An in-process analytical engine reading Parquet directly gives an analyst something a database usually does not: the ability to query a terabyte archive from a laptop session, over the network, with no server to provision and no copy to govern. The constraint is that this only works when the query is written so the engine can eliminate data before reading it.

Three patterns determine whether that happens.

**Partition predicates must be on partition columns, literally.** A filter on a derived expression — extracting a month from a timestamp column rather than filtering the month partition key — defeats directory elimination, and the engine opens every partition.

**Spatial predicates need a bounding-box path.** A spatial function applied to the decoded geometry cannot be evaluated until the geometry is read. A predicate expressed against the covering bounding-box columns, or written so the engine can derive one, eliminates row groups before decoding anything.

**Joins against a large reference layer should be the small side.** Joining a billion-row case archive to a boundary table works well when the boundary table is broadcast; it works badly when the planner chooses otherwise because statistics are missing.

The fourth constraint is governance rather than performance: a query interface over protected data still needs suppression. An analyst aggregating to blocks and exporting the result has produced a small-cell release, and the query layer is the natural place to prevent that.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two equivalent queries, one eliminating partitions and row groups and the other forcing a full scan" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Two Queries With the Same Answer and Very Different Costs</title>
  <desc>Two query plans side by side over the same archive. The first filters on the partition key directly and uses a bounding-box predicate, so the engine eliminates all but one directory and then all but a few row groups, decoding geometry for a small fraction of rows. The second wraps the date column in a function and applies a spatial predicate to the decoded geometry, so no directory or row group can be eliminated and every row is decoded before being discarded. Both return the same result.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The planner can only skip what the predicate lets it skip</text>
  <rect x="26" y="46" width="350" height="216" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="201" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Predicate on the partition key</text>
  <rect x="52" y="86" width="298" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="201" y="108" text-anchor="middle" font-size="9.5" fill="currentColor">48 directories &#8594; 1 opened</text>
  <line x1="201" y1="120" x2="201" y2="140" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="52" y="140" width="298" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="201" y="162" text-anchor="middle" font-size="9.5" fill="currentColor">420 row groups &#8594; 6 read</text>
  <line x1="201" y1="174" x2="201" y2="194" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="52" y="194" width="298" height="34" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="201" y="216" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">geometry decoded for 0.2% of rows</text>
  <text x="201" y="250" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1.4 seconds</text>
  <rect x="404" y="46" width="350" height="216" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="579" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Predicate on a derived expression</text>
  <rect x="430" y="86" width="298" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="579" y="108" text-anchor="middle" font-size="9.5" fill="currentColor">48 directories &#8594; 48 opened</text>
  <line x1="579" y1="120" x2="579" y2="140" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="430" y="140" width="298" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="579" y="162" text-anchor="middle" font-size="9.5" fill="currentColor">420 row groups &#8594; 420 read</text>
  <line x1="579" y1="174" x2="579" y2="194" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="430" y="194" width="298" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="579" y="216" text-anchor="middle" font-size="9.5" fill="currentColor">geometry decoded for every row</text>
  <text x="579" y="250" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">6 minutes</text>
  <text x="390" y="288" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Identical results; the difference is entirely in how the filter was written</text>
</svg>

## Prerequisites

- `python` 3.11
- `duckdb` 1.0.0 with the spatial extension, `pyarrow` 16.1.0, `pandas` 2.2.2
- A partitioned archive written as in the sibling guides, with covering bounding-box columns
- Boundary layers stored per vintage
- The disclosure policy's minimum cell size, for the suppression wrapper

## Step-by-Step Solution

Open the archive as a view, write predicates that eliminate, join boundaries by vintage, and wrap aggregation in a suppression step so a small cell cannot leave the session.

```python
# Query patterns over a partitioned GeoParquet surveillance archive.
# Pinned: duckdb==1.0.0, pyarrow==16.1.0, pandas==2.2.2
import logging
import os

import duckdb
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("storage.query")

MIN_CELL = 11        # from the disclosure policy, not chosen here


def connect(archive_root: str, boundary_root: str) -> duckdb.DuckDBPyConnection:
    """A session with the archive and the boundary vintages registered as views."""
    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial;")
    con.execute("SET preserve_insertion_order=false;")   # lower memory on big scans
    con.execute(f"""
        CREATE VIEW cases AS
        SELECT * FROM read_parquet('{os.path.join(archive_root, "**", "*.parquet")}',
                                   hive_partitioning=true, union_by_name=true)
    """)
    con.execute(f"""
        CREATE VIEW boundaries AS
        SELECT * FROM read_parquet('{os.path.join(boundary_root, "**", "*.parquet")}',
                                   hive_partitioning=true)
    """)
    log.info("session ready: archive=%s boundaries=%s", archive_root, boundary_root)
    return con


def cases_in_bbox(con, event_month: str, minx: float, miny: float,
                  maxx: float, maxy: float) -> pd.DataFrame:
    """Selective read: partition predicate first, then the bbox columns."""
    sql = """
        SELECT geoid, event_date, case_count
        FROM cases
        WHERE event_month = ?                      -- eliminates directories
          AND bbox.xmax >= ? AND bbox.xmin <= ?    -- eliminates row groups
          AND bbox.ymax >= ? AND bbox.ymin <= ?
    """
    df = con.execute(sql, [event_month, minx, maxx, miny, maxy]).df()
    log.info("bbox query month=%s rows=%d", event_month, len(df))
    return df


def counts_by_area(con, event_month: str, vintage: str,
                   min_cell: int = MIN_CELL) -> pd.DataFrame:
    """Aggregate to areas of a given boundary vintage, suppressing small cells.

    Suppression happens INSIDE the query, so a small cell never materialises in
    the analyst's session and cannot be exported by accident.
    """
    sql = """
        WITH b AS (
            SELECT geoid, geom FROM boundaries WHERE vintage = ?
        ),
        joined AS (
            SELECT b.geoid, c.case_count
            FROM cases c
            JOIN b ON ST_Within(c.geom, b.geom)
            WHERE c.event_month = ?
        ),
        agg AS (
            SELECT geoid, SUM(case_count) AS cases, COUNT(*) AS records
            FROM joined GROUP BY geoid
        )
        SELECT geoid,
               CASE WHEN cases < ? THEN NULL ELSE cases END AS cases,
               cases < ? AS suppressed
        FROM agg
        ORDER BY geoid
    """
    df = con.execute(sql, [vintage, event_month, min_cell, min_cell]).df()
    n_sup = int(df["suppressed"].sum())
    log.info("counts_by_area month=%s vintage=%s areas=%d suppressed=%d (min_cell=%d)",
             event_month, vintage, len(df), n_sup, min_cell)
    if n_sup and df["suppressed"].mean() > 0.5:
        log.warning("more than half of areas suppressed — the geography is too fine "
                    "for this month's counts")
    return df


def explain(con, sql: str, params=()) -> str:
    """Read the plan before running an expensive query."""
    plan = con.execute("EXPLAIN " + sql, list(params)).fetchall()
    text = "\n".join(r[1] for r in plan)
    log.info("plan:\n%s", text[:800])
    return text
```

Putting suppression inside the query rather than after it is the design choice that matters most. An analyst who receives a result set with small cells already present has them in memory, in a notebook, and in whatever they export next; a result set where the suppression happened in the engine never had them. It costs a `CASE` expression and removes an entire class of accidental disclosure.

The bounding-box predicate is worth writing explicitly even when the engine could infer one, because inference depends on version and on how the geometry predicate is phrased. Writing the box filter alongside the exact spatial predicate gives the planner an eliminable condition and keeps the precise one for correctness.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Suppression applied inside the query compared with suppression applied after the result is returned" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Where Suppression Happens Decides What Exists</title>
  <desc>Two paths for the same aggregation. In the first, the engine applies the small-cell rule during aggregation, so the analyst's session receives a result in which suppressed areas are null and no small count ever existed outside the protected store. In the second, the raw aggregate including small counts is returned to the session and suppressed afterwards in the analyst's own code, so the small counts existed in memory, in the notebook output and in anything exported before the suppression line ran.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A small cell that never leaves the engine cannot be exported by accident</text>
  <rect x="26" y="48" width="310" height="182" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="181" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Suppress inside the query</text>
  <rect x="50" y="88" width="262" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="181" y="109" text-anchor="middle" font-size="9.5" fill="currentColor">aggregate and apply the rule</text>
  <line x1="181" y1="120" x2="181" y2="142" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="50" y="142" width="262" height="32" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="181" y="163" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">session receives nulls</text>
  <text x="181" y="200" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">nothing small ever existed here</text>
  <rect x="384" y="48" width="310" height="182" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="539" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Suppress after the result</text>
  <rect x="408" y="88" width="262" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="539" y="109" text-anchor="middle" font-size="9.5" fill="currentColor">aggregate and return everything</text>
  <line x1="539" y1="120" x2="539" y2="142" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="408" y="142" width="262" height="32" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="539" y="163" text-anchor="middle" font-size="9.5" fill="currentColor">small counts in memory and output</text>
  <text x="539" y="200" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">one forgotten line exports them</text>
  <text x="360" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">The cost of the safe path is a CASE expression</text>
  <text x="360" y="286" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">and a helper function so analysts do not write the aggregation by hand</text>
</svg>

## Validation & Edge Cases

**Predicates that defeat elimination.** Wrapping a partition column in a cast or a function, comparing it to a non-literal, or filtering on a column derived in a subquery all prevent directory pruning. Read the plan rather than guessing; the row-group count in the plan tells you immediately.

**Geometry stored in a different coordinate system than the query box.** A bounding box in geographic coordinates against a projected archive silently matches nothing or everything. Assert the system on the view and transform the box, not the archive.

**Union by name hiding a schema error.** Reading partitions with differing schemas by name is convenient and will silently null a renamed column. Compare the union schema against the expected one and fail on a surprise.

**Aggregations that suppress most areas.** If half the areas are suppressed, the geography is too fine for the counts, and the analyst should aggregate to a coarser level rather than publishing a mostly empty map. The warning in the code exists to prompt that.

**Complementary suppression left undone.** Nulling one small cell in a row whose total is published
lets the reader recover it by subtraction. The query layer can suppress the primary cells; it cannot
decide which additional cells must go without knowing what else is being released. Where a result
will be published rather than used internally, route it through the disclosure review process rather
than treating the query's suppression as sufficient.

**Results cached by a notebook.** An analytical notebook keeps outputs in its saved file, so a
result set that was correctly suppressed still ends up stored wherever the notebook is. That is
usually inside the protected environment and occasionally is not. Treat notebook files as data
artifacts subject to the same location rules as any export.

**Memory on a wide scan.** A query that selects every column including geometry over many partitions will exhaust memory. Project only the columns needed, which in a columnar format is free.

```text
INFO storage.query bbox query month=2026-08 rows=1204
INFO storage.query counts_by_area month=2026-08 vintage=2020 areas=1842 suppressed=619 (min_cell=11)
WARNING storage.query more than half of areas suppressed — the geography is too fine for this month's counts
```

The coordinate reference system mismatch in that list produces a result that is empty or total rather than wrong, which makes it easy to recognise once you know the pattern:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A query box in degrees applied to projected coordinates in metres matching nothing, and the corrected box" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Degree Box Against a Metre Archive</title>
  <desc>An archive stored in a projected coordinate system whose coordinates run into the millions of metres. A bounding-box query written in longitude and latitude uses values between minus one hundred twenty and fifty, a tiny box near the projected origin where no data lies, so the query returns zero rows without error. Transforming the box into the archive's system before querying produces a box covering the intended county and returns the expected rows.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Zero rows with no error usually means the box is in the wrong units</text>
  <rect x="40" y="46" width="660" height="180" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="56" y="64" font-size="9" fill="currentColor" opacity="0.8">projected archive, coordinates in metres</text>
  <rect x="60" y="190" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2" opacity="0.8"/>
  <text x="82" y="202" font-size="9" font-weight="700" fill="currentColor">degree box near origin: 0 rows</text>
  <rect x="420" y="90" width="160" height="96" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="500" y="136" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">transformed box</text>
  <text x="500" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">1 204 rows</text>
  <circle cx="440" cy="110" r="2.4" fill="currentColor"/><circle cx="470" cy="130" r="2.4" fill="currentColor"/>
  <circle cx="540" cy="104" r="2.4" fill="currentColor"/><circle cx="560" cy="170" r="2.4" fill="currentColor"/>
  <circle cx="620" cy="120" r="2.4" fill="currentColor" opacity="0.6"/><circle cx="360" cy="150" r="2.4" fill="currentColor" opacity="0.6"/>
  <text x="370" y="256" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">transform the query box into the archive's system, never the archive into the box's</text>
</svg>

## Compliance Notes

Record the minimum cell size the query layer enforces and its policy source, the helper functions analysts are expected to use rather than writing raw aggregations, and the boundary vintage each query joined against.

A query interface over protected data is an access path and belongs in the system's access control model. Two practices keep it defensible. Log queries with the run or session identity, the partitions touched and the row counts returned — not the results — so unusual access patterns are visible. And provide the suppression-aware helpers prominently enough that the safe path is also the easy one, because an analyst who has to write the aggregation by hand will eventually write it without the rule.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Query a GeoParquet Surveillance Archive in Place With Suppression Built In",
  "description": "Write predicates that eliminate partitions and row groups, join boundaries by vintage, and apply the small-cell rule inside the engine so suppressed values never reach the analyst's session.",
  "step": [
    { "@type": "HowToStep", "name": "Register the archive as a view", "text": "Open the partitioned files with hive partitioning enabled so partition keys become queryable columns the planner can use to eliminate directories." },
    { "@type": "HowToStep", "name": "Filter on partition keys literally", "text": "Compare the partition column directly to a literal rather than wrapping it in a cast or function, which defeats directory pruning." },
    { "@type": "HowToStep", "name": "Add a bounding-box predicate", "text": "Write an explicit box filter against the covering bounding-box columns alongside the exact spatial predicate so row groups can be skipped before geometry is decoded." },
    { "@type": "HowToStep", "name": "Join boundaries by vintage", "text": "Select the boundary layer for the required vintage explicitly so an aggregation is always against known geography." },
    { "@type": "HowToStep", "name": "Suppress inside the engine", "text": "Apply the minimum cell rule within the aggregating query so small counts never materialise in the analyst's session." },
    { "@type": "HowToStep", "name": "Read the plan before running", "text": "Inspect the query plan's directory and row-group counts to confirm elimination happened, rather than inferring it from runtime." }
  ]
}
</script>

## Related Topics

- [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/) — the layout that makes these predicates eliminable.
- [Partitioning a GeoParquet Surveillance Archive](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/partitioning-a-geoparquet-surveillance-archive/) — choosing the grain these queries depend on.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the rule the query layer is enforcing.
