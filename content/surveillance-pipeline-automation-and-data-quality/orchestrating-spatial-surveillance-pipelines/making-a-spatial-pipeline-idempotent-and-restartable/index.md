---
title: "Making a Spatial Pipeline Idempotent and Restartable"
description: "Idempotency is easy to claim and hard to hold. The operations that break it in spatial work — appends, external calls, random seeds, spatial indexes — and the patterns that restore it without giving up performance."
slug: "making-a-spatial-pipeline-idempotent-and-restartable"
type: "howto"
breadcrumb: "Idempotent Pipelines"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Making a Spatial Pipeline Idempotent and Restartable

This guide, part of [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/), takes the property the parent guide asks for and examines the places it quietly fails in real spatial pipelines.

## Problem Context & Constraints

Idempotency means running a stage twice leaves the system in the same state as running it once. It is the property that makes restart mechanical, makes an accidental double-trigger harmless, and makes a backfill predictable. Most stages are idempotent by accident when they are written as a read-transform-write of a whole output file, and most lose it as soon as someone optimises.

Five operations break it, all of them common in spatial work.

**Appending to a shared output.** Writing new rows into an existing table rather than replacing a partition means a second run doubles them. This is the most frequent cause and the easiest to introduce while making a stage "incremental".

**Unseeded randomness.** Geomasking, differential privacy noise, bootstrap resampling and any sampling step produce different output on a second run unless the seed is fixed and derived from the run context rather than from the clock.

**External service calls with side effects.** A geocoder that charges per call, a routing service with a quota, a notification that emails a partner — none of these are undone by a restart, and a naive re-run repeats them.

**Order-dependent results.** Spatial joins that break ties by input order, nearest-neighbour queries with equidistant candidates, and dissolve operations that depend on row order all produce different output from the same data in a different order.

**Accumulating auxiliary state.** A geocode cache that is written during the stage, a spatial index persisted between runs, a deduplication table — each is a store whose contents differ on the second run, which can change the result even when the main inputs did not.

<svg viewBox="0 0 780 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five operations that break idempotency and the pattern that restores each" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Five Breakers and Their Repairs</title>
  <desc>Five paired rows. Appending to a shared table is repaired by replacing a whole partition instead. Unseeded randomness is repaired by deriving the seed from the run identifier and stage name. External calls with side effects are repaired by an idempotency key that the service or a local ledger deduplicates on. Order-dependent results are repaired by an explicit deterministic sort before any operation whose output depends on order. Accumulating auxiliary state is repaired by treating the cache as an input whose version is recorded, not as mutable state.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each breaker has one repair, and none of them costs much</text>
  <line x1="390" y1="44" x2="390" y2="278" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <text x="200" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">breaks idempotency</text>
  <text x="586" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">repair</text>
  <text x="34" y="92" font-size="10" fill="currentColor">append to a shared table</text>
  <text x="404" y="92" font-size="10" font-weight="700" fill="currentColor">replace a whole partition</text>
  <line x1="30" y1="104" x2="750" y2="104" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <text x="34" y="132" font-size="10" fill="currentColor">unseeded randomness</text>
  <text x="404" y="132" font-size="10" font-weight="700" fill="currentColor">seed from run id and stage name</text>
  <line x1="30" y1="144" x2="750" y2="144" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <text x="34" y="172" font-size="10" fill="currentColor">external call with a side effect</text>
  <text x="404" y="172" font-size="10" font-weight="700" fill="currentColor">idempotency key plus a local ledger</text>
  <line x1="30" y1="184" x2="750" y2="184" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <text x="34" y="212" font-size="10" fill="currentColor">order-dependent tie-breaking</text>
  <text x="404" y="212" font-size="10" font-weight="700" fill="currentColor">explicit sort on a stable key first</text>
  <line x1="30" y1="224" x2="750" y2="224" stroke="currentColor" stroke-width="1" opacity="0.2"/>
  <text x="34" y="252" font-size="10" fill="currentColor">accumulating auxiliary state</text>
  <text x="404" y="252" font-size="10" font-weight="700" fill="currentColor">treat the cache as a versioned input</text>
  <text x="390" y="296" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">The repairs are cheap; discovering the breakage during an incident is not</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `geopandas` 0.14.4, `numpy` 1.26.4
- The run context and atomic write helpers from the parent guide
- A storage layout that supports replacing a partition atomically
- A ledger table for external calls, keyed by an idempotency key

## Step-by-Step Solution

Apply the five repairs. Each is a small change to how a stage is written, and together they make restart a mechanical operation.

```python
# Idempotency helpers: partition replace, derived seeds, call ledger, stable ordering.
# Pinned: pandas==2.2.2, geopandas==0.14.4, numpy==1.26.4
import hashlib
import logging
import os
import shutil

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pipeline.idempotent")


def replace_partition(df: pd.DataFrame, partition_dir: str) -> None:
    """Write a partition by building it aside and swapping — never by appending."""
    staging = partition_dir + ".staging"
    if os.path.exists(staging):
        shutil.rmtree(staging)
    os.makedirs(staging, exist_ok=True)
    df.to_parquet(os.path.join(staging, "part-0.parquet"), index=False)
    if os.path.exists(partition_dir):
        shutil.rmtree(partition_dir)      # previous contents are fully discarded
    os.replace(staging, partition_dir)
    log.info("partition replaced: %s rows=%d", partition_dir, len(df))


def derived_seed(run_id: str, stage: str, extra: str = "") -> int:
    """Deterministic seed from the run context, so a re-run reproduces the draw.

    Never seed from the clock, and never share one seed across stages: two stages
    drawing from the same seeded generator become order-dependent on each other.
    """
    h = hashlib.sha256(f"{run_id}|{stage}|{extra}".encode()).digest()
    seed = int.from_bytes(h[:8], "big") % (2 ** 32 - 1)
    log.info("seed for stage=%s run=%s -> %d", stage, run_id, seed)
    return seed


def call_once(keys: pd.Series, ledger_path: str, call_fn) -> pd.DataFrame:
    """Call an external service only for keys not already in the ledger.

    The ledger is the record of side effects. A restart consults it and skips
    anything already done, which is what makes a paid or rate-limited call safe
    to re-run.
    """
    if os.path.exists(ledger_path):
        ledger = pd.read_parquet(ledger_path)
    else:
        ledger = pd.DataFrame({"key": pd.Series(dtype="string")})
    todo = pd.Index(keys.dropna().unique()).difference(pd.Index(ledger["key"]))
    log.info("external calls: %d keys, %d already in ledger, %d to call",
             len(keys.unique()), len(ledger), len(todo))
    if len(todo) == 0:
        return ledger
    fresh = call_fn(list(todo))
    out = pd.concat([ledger, fresh], ignore_index=True).drop_duplicates("key")
    tmp = ledger_path + ".tmp"
    out.to_parquet(tmp, index=False)
    os.replace(tmp, ledger_path)
    return out


def stable_sjoin_nearest(left: gpd.GeoDataFrame, right: gpd.GeoDataFrame,
                         left_key: str, right_key: str) -> gpd.GeoDataFrame:
    """Nearest join with deterministic tie-breaking.

    Equidistant candidates otherwise resolve by whatever order the spatial index
    yielded, which can differ between library versions and between runs.
    """
    left = left.sort_values(left_key).reset_index(drop=True)
    right = right.sort_values(right_key).reset_index(drop=True)
    joined = gpd.sjoin_nearest(left, right, how="left", distance_col="_d")
    joined = (joined.sort_values([left_key, "_d", right_key])
                    .groupby(left_key, as_index=False).first())
    return joined


def assert_idempotent(stage_fn, ctx, out_path: str) -> None:
    """Run a stage twice into separate paths and assert the outputs match."""
    a = stage_fn(ctx)
    first = pd.read_parquet(a)
    os.remove(a)
    b = stage_fn(ctx)
    second = pd.read_parquet(b)
    if not first.equals(second):
        raise AssertionError(f"stage output differs between runs: {out_path}")
    log.info("idempotency asserted for %s (%d rows)", out_path, len(first))
```

The `assert_idempotent` helper is worth running in continuous integration on every stage. Idempotency is a property people believe they have and frequently do not, and the only reliable way to know is to execute the stage twice and compare. It is a cheap test that catches the appended row, the unseeded draw and the unstable tie in one go.

Deriving the seed from the run identifier and the stage name, rather than from a single pipeline-level seed, keeps stages independent. With one shared generator, adding a stage that consumes random numbers changes the draws every later stage receives, and the pipeline's output shifts for a reason that has nothing to do with the data.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A shared random generator coupling stages compared with per-stage derived seeds" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>One Seed Couples Every Stage to Every Other</title>
  <desc>Two pipeline layouts. In the first, a single seeded generator is passed through three stages in sequence, so inserting a new stage between the first and second changes every draw the later stages receive and their outputs shift for no data-related reason. In the second, each stage derives its own seed from the run identifier and its own name, so stages are independent and adding one leaves the others' draws untouched. A note records that the second layout also makes a single stage reproducible in isolation, which the first does not.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Per-stage seeds keep a change local</text>
  <text x="60" y="66" font-size="10" font-weight="700" fill="currentColor">Shared generator</text>
  <rect x="60" y="80" width="130" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="125" y="106" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">mask points</text>
  <line x1="190" y1="101" x2="230" y2="101" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="230" y="80" width="130" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="295" y="106" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">add noise</text>
  <line x1="360" y1="101" x2="400" y2="101" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="400" y="80" width="130" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="465" y="106" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">bootstrap</text>
  <text x="556" y="98" font-size="9" fill="currentColor" opacity="0.8">insert a stage here</text>
  <text x="556" y="114" font-size="9" fill="currentColor" opacity="0.8">and all three change</text>
  <text x="60" y="180" font-size="10" font-weight="700" fill="currentColor">Derived per stage</text>
  <rect x="60" y="194" width="130" height="42" rx="6" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="125" y="220" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">mask points</text>
  <rect x="230" y="194" width="130" height="42" rx="6" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="295" y="220" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">add noise</text>
  <rect x="400" y="194" width="130" height="42" rx="6" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="465" y="220" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">bootstrap</text>
  <text x="556" y="212" font-size="9" fill="currentColor" opacity="0.8">each seeded from</text>
  <text x="556" y="228" font-size="9" fill="currentColor" opacity="0.8">run id plus its name</text>
  <text x="360" y="274" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Independent seeds also let one stage be reproduced alone, which the shared generator forbids</text>
</svg>

## Validation & Edge Cases

**Incremental stages that must append.** Some outputs genuinely accumulate, such as a geocode cache. Make the accumulation itself idempotent by writing with a deduplicating key and treating the cache as an input whose version is recorded, so a re-run with the same inputs produces the same cache state.

**Floating-point non-determinism.** Parallel reductions can sum in different orders and produce results differing in the last bits. For most surveillance output this is irrelevant; for an equality assertion it fails the test. Compare with a tolerance, or force a deterministic reduction order where exact equality matters.

**Library-version-dependent geometry.** A projection library upgrade can shift coordinates slightly, so a stage that was idempotent across runs is not idempotent across an upgrade. Pin versions and treat an upgrade as a deliberate change with a regression comparison.

**Partial external calls.** A batch geocode that fails halfway has charged for the completed portion. Writing the ledger incrementally, rather than once at the end, means a restart resumes rather than repeats.

**Restart after a partial partition replace.** The staging-then-swap pattern leaves a `.staging` directory if the process dies mid-write. The next run must remove it rather than reusing it, or a half-built partition becomes the output.

```text
INFO pipeline.idempotent seed for stage=geomask run=20260918-4f2a1c8e -> 2381044917
INFO pipeline.idempotent external calls: 1102 keys, 1006 already in ledger, 96 to call
INFO pipeline.idempotent partition replaced: /data/runs/as_of=2026-09-17/geocoded rows=1184
INFO pipeline.idempotent idempotency asserted for geocoded (1184 rows)
```

The staging-then-swap pattern is what makes the partition replace safe to interrupt, and its states are worth laying out:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Partition replace states from staging through swap, and what an interrupted run leaves behind" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Staging Then Swap, and What an Interruption Leaves</title>
  <desc>Three states of a partition replace. First, the new data is written to a staging directory beside the live partition, while readers continue to see the old partition. Second, the old partition is removed and the staging directory is renamed into its place in one step. Third, readers see the new partition. If the process dies during the first state, the live partition is untouched and a stale staging directory remains, which the next run must delete rather than reuse. There is no state in which readers see a half-written partition.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Readers never see a half-written partition</text>
  <rect x="30" y="56" width="210" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="135" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">1 · Write staging</text>
  <text x="135" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">live partition unchanged</text>
  <text x="135" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">new data beside it</text>
  <text x="135" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">readers: old data</text>
  <rect x="265" y="56" width="210" height="110" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="370" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">2 · Swap</text>
  <text x="370" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">remove old, rename</text>
  <text x="370" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">staging into place</text>
  <text x="370" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">a single step</text>
  <rect x="500" y="56" width="210" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="605" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 · Done</text>
  <text x="605" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">partition fully replaced</text>
  <text x="605" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">no rows appended</text>
  <text x="605" y="150" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">readers: new data</text>
  <line x1="240" y1="111" x2="265" y2="111" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="475" y1="111" x2="500" y2="111" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="30" y="190" width="210" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="135" y="212" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">killed here: stale staging</text>
  <text x="135" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">next run deletes, never reuses</text>
  <line x1="135" y1="166" x2="135" y2="190" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <text x="480" y="222" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">every interruption point leaves either the old or the new partition intact</text>
</svg>

## Compliance Notes

Record the derived seed for every stochastic stage alongside the run identifier, because a disclosure control step's reproducibility depends on it — a reviewer regenerating a geomasked release needs the exact seed the run used, and a seed derived from the run identifier and stage name is reconstructable from the provenance row alone.

The external-call ledger deserves attention as a disclosure surface: a geocode ledger keyed by normalised address is a table of addresses, which belongs inside the protected environment under the case file's controls and retention schedule. Where a ledger must be shared between environments — a cache reused across projects, for instance — it should be keyed by a salted hash of the address rather than the address itself, with the salt held with the same care as any other key.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Make Spatial Pipeline Stages Idempotent and Safe to Restart",
  "description": "Replace partitions instead of appending, derive seeds from the run context, deduplicate external calls through a ledger, sort before order-dependent operations, and assert the property in continuous integration.",
  "step": [
    { "@type": "HowToStep", "name": "Replace, never append", "text": "Build each output partition aside and swap it into place so a second run cannot double its rows." },
    { "@type": "HowToStep", "name": "Derive seeds from the run", "text": "Seed every stochastic stage from a hash of the run identifier and the stage name, so draws reproduce and stages stay independent." },
    { "@type": "HowToStep", "name": "Ledger external calls", "text": "Record every completed external call under an idempotency key and consult the ledger before calling, writing it incrementally so a partial batch resumes." },
    { "@type": "HowToStep", "name": "Sort before ordering matters", "text": "Apply an explicit stable sort before joins, nearest queries and dissolves whose tie-breaking would otherwise follow index order." },
    { "@type": "HowToStep", "name": "Treat caches as versioned inputs", "text": "Give accumulating auxiliary state a deduplicating key and record its version, so it behaves as an input rather than as mutable state." },
    { "@type": "HowToStep", "name": "Assert the property", "text": "Run each stage twice in continuous integration and compare outputs, since idempotency is frequently believed and rarely verified." }
  ]
}
</script>

## Related Topics

- [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/) — the parent guide and the run context these helpers consume.
- [Backfilling Historical Case Geographies Safely](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/backfilling-historical-case-geographies-safely/) — where idempotency is the difference between a safe backfill and a corrupted archive.
- [Property-Based Tests for Spatial Transforms](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/property-based-tests-for-spatial-transforms/) — the testing style that catches order-dependence before deployment.
