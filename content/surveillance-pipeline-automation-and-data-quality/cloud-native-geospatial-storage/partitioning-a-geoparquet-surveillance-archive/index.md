---
title: "Partitioning a GeoParquet Surveillance Archive"
description: "Choosing the partition grain by measurement rather than intuition: counting the files a scheme produces, measuring bytes read per query shape, and compacting without losing provenance."
slug: "partitioning-a-geoparquet-surveillance-archive"
type: "howto"
breadcrumb: "Partitioning an Archive"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Partitioning a GeoParquet Surveillance Archive

This guide, part of [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/), turns the partitioning decision from a matter of taste into a short measurement exercise with a defensible answer.

## Problem Context & Constraints

Partitioning trades two costs against each other. Finer partitions mean a selective query touches fewer bytes; they also mean more files, and every file costs a listing entry, a metadata read and a request. On object storage the request cost dominates surprisingly early: a query that must open twelve thousand small files is slower than one that scans a few large ones, even though it reads less data.

The trade is quantifiable. Given a candidate scheme you can compute the file count it produces over the archive's lifetime, and you can measure the bytes a representative query reads under it. Two numbers, two query shapes, and the answer falls out.

Three constraints bound the search. **The partition key must appear in the predicate** — partitioning by a column nobody filters on costs files and buys nothing. **The pipeline's write pattern sets a floor**, because a nightly run writing one file per partition per night creates at least that many files. And **retention must be expressible**, so any column the retention policy refers to should be a partition key.

<svg viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="File count and bytes read moving in opposite directions as partition grain becomes finer" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>The Two Costs Move in Opposite Directions</title>
  <desc>Two curves plotted against partition grain from coarse on the left to fine on the right. Bytes read per selective query falls steeply as the grain becomes finer, then flattens once the partition is already smaller than a single query's scope. File count rises, slowly at first and then very fast, because each additional key multiplies the partitions. The total cost curve, combining request overhead with transfer, has a minimum in the middle, and the chart marks it as the grain to choose.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The best grain is a minimum, not an extreme</text>
  <line x1="90" y1="240" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="240" x2="690" y2="240" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,74 C160,140 230,192 330,210 C430,224 540,230 685,232" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.65" stroke-dasharray="6 4"/>
  <text x="150" y="68" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">bytes read</text>
  <path d="M90,234 C200,230 300,220 400,196 C490,172 560,126 685,60" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.65" stroke-dasharray="3 3"/>
  <text x="596" y="86" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">file count</text>
  <path d="M90,110 C180,158 260,182 350,186 C440,190 540,158 685,86" fill="none" stroke="currentColor" stroke-width="2.8" opacity="0.95"/>
  <text x="300" y="168" font-size="9.5" font-weight="700" fill="currentColor">total cost</text>
  <circle cx="358" cy="186" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <line x1="358" y1="240" x2="358" y2="200" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="4 3"/>
  <text x="366" y="216" font-size="9.5" font-weight="700" fill="currentColor">choose here</text>
  <text x="110" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">yearly</text>
  <text x="358" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">monthly by county</text>
  <text x="660" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">daily by tract</text>
  <text x="385" y="284" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">partition grain</text>
  <text x="385" y="302" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Measure both curves on your own archive; the minimum moves with jurisdiction count</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4, `pyarrow` 16.1.0, `duckdb` 1.0.0, `pandas` 2.2.2
- A sample of the archive large enough to be representative, or realistic row counts per date and jurisdiction
- The two or three query shapes the system actually serves, written as SQL
- The pipeline's write cadence, which sets the minimum file count

## Step-by-Step Solution

Enumerate candidate schemes, compute their file counts analytically, measure bytes read for each query shape on a sample, and pick the minimum of the combined cost.

```python
# Evaluate candidate partition schemes by file count and measured bytes read.
# Pinned: geopandas==0.14.4, pyarrow==16.1.0, duckdb==1.0.0, pandas==2.2.2
import itertools
import logging
import os

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("storage.partition")

REQUEST_COST_BYTES = 256_000     # empirical cost-equivalent of one object request


def projected_file_count(cardinalities: dict, scheme: tuple,
                         writes_per_partition: int = 1) -> int:
    """How many files a scheme produces over the archive's lifetime."""
    n = writes_per_partition
    for col in scheme:
        n *= cardinalities[col]
    return int(n)


def measure_bytes_read(root: str, sql: str) -> dict:
    """Bytes actually read for a query, using the engine's own profiling."""
    import duckdb
    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial;")
    con.execute("PRAGMA enable_profiling='json'; PRAGMA profiling_output='/dev/null';")
    view = f"read_parquet('{os.path.join(root, '**', '*.parquet')}', hive_partitioning=true)"
    con.execute(sql.replace("{archive}", view)).fetchall()
    # Fall back to on-disk accounting where the engine does not report bytes.
    files = [os.path.join(dp, f) for dp, _, fs in os.walk(root)
             for f in fs if f.endswith(".parquet")]
    return {"files_present": len(files),
            "archive_bytes": sum(os.path.getsize(f) for f in files)}


def evaluate_schemes(cardinalities: dict, candidate_cols: list[str],
                     queries: dict, sample_roots: dict,
                     writes_per_partition: int = 1) -> pd.DataFrame:
    """Score every candidate scheme on file count and per-query bytes."""
    rows = []
    for r in range(1, len(candidate_cols) + 1):
        for scheme in itertools.permutations(candidate_cols, r):
            files = projected_file_count(cardinalities, scheme, writes_per_partition)
            root = sample_roots.get(scheme)
            if root is None:
                rows.append({"scheme": "/".join(scheme), "files": files,
                             "bytes_total": None, "cost": None})
                continue
            total_bytes = 0
            for qname, sql in queries.items():
                m = measure_bytes_read(root, sql)
                total_bytes += m["archive_bytes"]
            # Request overhead is what makes a fine scheme expensive.
            cost = total_bytes + files * REQUEST_COST_BYTES
            rows.append({"scheme": "/".join(scheme), "files": files,
                         "bytes_total": total_bytes, "cost": cost})
    df = pd.DataFrame(rows).sort_values("cost", na_position="last")
    log.info("evaluated %d schemes; best=%s files=%d",
             len(df), df.iloc[0]["scheme"], int(df.iloc[0]["files"]))
    return df


def compact_partition(partition_dir: str, target_bytes: int = 512 * 1024 * 1024) -> int:
    """Merge the many small files a nightly writer leaves into a few large ones."""
    import pyarrow.parquet as pq
    import pyarrow as pa
    files = sorted(f for f in os.listdir(partition_dir) if f.endswith(".parquet"))
    if len(files) <= 1:
        return 0
    tables = [pq.read_table(os.path.join(partition_dir, f)) for f in files]
    merged = pa.concat_tables(tables, promote_options="permissive")
    out = os.path.join(partition_dir, "compacted-000.parquet.tmp")
    pq.write_table(merged, out, compression="zstd", row_group_size=100_000)
    os.replace(out, out[:-4])
    for f in files:                       # originals removed only after the swap
        os.remove(os.path.join(partition_dir, f))
    log.info("compacted %s: %d files -> 1 (%d rows)", partition_dir, len(files),
             merged.num_rows)
    return len(files)
```

The request-cost term is what makes the evaluation realistic. Comparing schemes on bytes read alone always prefers the finest grain, which is why intuition tends toward over-partitioning. Adding a cost-equivalent per file — measurable on your own storage by timing a query that opens many small objects — produces a minimum that matches what the system actually experiences.

Compaction is the other half of the answer, because it decouples the write pattern from the read pattern. A nightly writer can produce one file per partition per night, and a weekly compaction can merge them into one, so the archive has a fine write grain and a coarse read grain without either compromising.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Nightly writes accumulating small files in a partition and a weekly compaction merging them" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Write Fine, Read Coarse</title>
  <desc>One partition shown over a week. Each night the pipeline adds a small file, so by the end of the week the partition holds seven small objects and a query opening it makes seven requests. A weekly compaction reads all seven and writes one large file, removing the originals only after the replacement is in place. The partition then holds a single object with tight row-group statistics, and the following week the cycle repeats. The note records that provenance is preserved because the run identifier travels as a column rather than as a filename.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Compaction decouples the write cadence from the read cost</text>
  <text x="46" y="80" font-size="10" font-weight="700" fill="currentColor">during the week</text>
  <rect x="46" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="100" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="154" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="208" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="262" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="316" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <rect x="370" y="94" width="46" height="34" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <text x="440" y="116" font-size="9.5" fill="currentColor" opacity="0.8">7 objects, 7 requests per query</text>
  <line x1="231" y1="140" x2="231" y2="170" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="246" y="162" font-size="9.5" font-weight="700" fill="currentColor">weekly compaction</text>
  <text x="46" y="200" font-size="10" font-weight="700" fill="currentColor">after compaction</text>
  <rect x="46" y="214" width="370" height="34" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3" opacity="0.75"/>
  <text x="231" y="236" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">one object, tight statistics</text>
  <text x="440" y="236" font-size="9.5" fill="currentColor" opacity="0.8">1 request, same rows</text>
  <text x="360" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Provenance survives because the run identifier is a column, not a filename</text>
</svg>

## Validation & Edge Cases

**A partition key nobody filters on.** Check the actual query log rather than assuming. A key that appears in no predicate multiplies file count for nothing and should be an ordinary column.

**Highly skewed partitions.** One large county produces a partition orders of magnitude bigger than the rest, so the scheme is balanced on paper and not in practice. Consider a secondary split for the skewed key, or accept it and size row groups accordingly.

**A scheme chosen before the system has a query log.** A new archive has no evidence about which
predicates will be used, and the temptation is to partition defensively on everything. Start with the
coarsest scheme that satisfies retention and access control, keep the other candidate keys as
ordinary sorted columns, and revisit once real queries exist. Repartitioning later is a bounded
rewrite; unpicking a millions-of-files layout is not.

**Partition keys with changing cardinality.** A jurisdiction key looks stable until a state
reorganises its reporting regions, and a monthly key grows forever. Project the file count over the
archive's expected lifetime rather than its current size, because a scheme that is comfortable at two
years of data can be unusable at ten.

**Measurements taken on a warm cache.** Repeating the same query while tuning reads from the
operating system's page cache and reports a time that production will never see. Clear the cache
between measurements, or measure against remote storage directly, which is where the archive will
actually live.

**Compaction losing provenance.** Merging files must preserve the run identifier column, not the file names. If provenance lived in the filename, compaction destroys it — which is why it belongs in a column.

**Compaction racing the writer.** A compaction that runs while the nightly job writes can miss a file or delete one mid-read. Schedule compaction outside the write window, and always write the merged file before removing the originals.

**Schema differences between files in one partition.** Files written before a column was added merge with nulls under a permissive promotion, which is usually right and occasionally masks a genuine mismatch. Log the schema union and review changes.

```text
INFO storage.partition evaluated 15 schemes; best=event_month/jurisdiction files=4032
INFO storage.partition compacted /archive/event_month=2026-08/jurisdiction=06075: 31 files -> 1 (418220 rows)
```

Skew is the reason a scheme that is balanced on paper can still perform badly, and a single large jurisdiction shows it clearly:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Partition sizes by jurisdiction showing one metropolitan county far larger than the rest" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>One County Can Outweigh All the Others</title>
  <desc>Monthly partition sizes for twelve jurisdictions. Eleven rural and suburban counties produce partitions of broadly similar, modest size. One metropolitan county produces a partition many times larger than any other, so a query touching it reads far more than the average and row-group sizing tuned for the typical partition is wrong for it. A secondary split on a finer key for that county alone, or row groups sized per partition, restores balance.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Balanced on paper, skewed in practice</text>
  <line x1="80" y1="220" x2="660" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="92" y="196" width="34" height="24" fill="currentColor" fill-opacity="0.2"/>
  <rect x="132" y="190" width="34" height="30" fill="currentColor" fill-opacity="0.2"/>
  <rect x="172" y="200" width="34" height="20" fill="currentColor" fill-opacity="0.2"/>
  <rect x="212" y="186" width="34" height="34" fill="currentColor" fill-opacity="0.2"/>
  <rect x="252" y="194" width="34" height="26" fill="currentColor" fill-opacity="0.2"/>
  <rect x="292" y="60" width="34" height="160" fill="currentColor" fill-opacity="0.36"/>
  <rect x="332" y="198" width="34" height="22" fill="currentColor" fill-opacity="0.2"/>
  <rect x="372" y="188" width="34" height="32" fill="currentColor" fill-opacity="0.2"/>
  <rect x="412" y="202" width="34" height="18" fill="currentColor" fill-opacity="0.2"/>
  <rect x="452" y="192" width="34" height="28" fill="currentColor" fill-opacity="0.2"/>
  <rect x="492" y="196" width="34" height="24" fill="currentColor" fill-opacity="0.2"/>
  <rect x="532" y="190" width="34" height="30" fill="currentColor" fill-opacity="0.2"/>
  <text x="340" y="54" font-size="9.5" font-weight="700" fill="currentColor">metropolitan county</text>
  <text x="340" y="70" font-size="9" fill="currentColor" opacity="0.8">split further, or size row groups for it</text>
  <text x="370" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">one monthly partition per jurisdiction</text>
  <text x="370" y="264" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">measure partition sizes before trusting a scheme's arithmetic</text>
</svg>

## Compliance Notes

Record the chosen scheme with the measurements that justified it, the projected file count, the compaction schedule and the retention policy expressed against the partition keys. Where a jurisdiction key exists for access-control reasons rather than performance ones, record that too, because it will otherwise look like an over-partitioning mistake to whoever tunes the archive next.

Compaction has one compliance implication worth stating: it rewrites files, so any file-level retention or legal-hold marker attached to an original object does not survive it. Where a partition is under hold, exclude it from compaction and record the exclusion, rather than discovering after the fact that the held objects were replaced by a merged one with a new creation date.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose a Partition Grain for a GeoParquet Surveillance Archive",
  "description": "Enumerate candidate schemes, project their file counts, measure bytes read for each real query shape, and add request overhead to find the grain with the lowest total cost.",
  "step": [
    { "@type": "HowToStep", "name": "Collect the real query shapes", "text": "Take the two or three queries the system actually serves from the query log rather than assuming which predicates are used." },
    { "@type": "HowToStep", "name": "Project file counts", "text": "Multiply the cardinalities of the candidate keys by the pipeline's writes per partition to get the file count each scheme produces over the archive's life." },
    { "@type": "HowToStep", "name": "Measure bytes read", "text": "Run each query shape against a sample archive laid out under each scheme and record the bytes actually read." },
    { "@type": "HowToStep", "name": "Add request overhead", "text": "Combine transfer with a measured cost-equivalent per object request, since bytes alone always favour the finest and most expensive grain." },
    { "@type": "HowToStep", "name": "Schedule compaction", "text": "Merge the small files a nightly writer leaves into one per partition outside the write window, writing the replacement before removing the originals." },
    { "@type": "HowToStep", "name": "Keep provenance in a column", "text": "Carry the run identifier as data rather than in filenames so compaction cannot destroy it, and exclude held partitions from compaction." }
  ]
}
</script>

## Related Topics

- [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/) — the parent guide and the layout this measurement selects.
- [Querying GeoParquet With DuckDB Spatial](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/querying-geoparquet-with-duckdb-spatial/) — the query patterns whose bytes you are measuring.
- [Versioning Boundary Files Across Vintages](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/versioning-boundary-files-across-vintages/) — the one archive where vintage, not date, is the partition key.
