---
title: "Parallelizing Route Matrix Computation Safely"
description: "Statewide travel time matrices take hours on one core and minutes on many — if the parallel version returns the same answer. Chunking origin–destination work, bounding concurrency against a routing server, making chunks idempotent and verifying the assembled matrix."
slug: "parallelizing-route-matrix-computation-safely"
type: "howto"
breadcrumb: "Parallel Route Matrices"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Parallelizing Route Matrix Computation Safely

This guide, part of [Batch Routing & Error Handling for Healthcare Access Analytics](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/), covers running large origin–destination travel time matrices in parallel without losing, duplicating or corrupting results.

## Problem Context & Constraints

A statewide access analysis might need travel times from 12,000 block groups to 2,400 clinics — nearly 29 million pairs. A self-hosted OSRM server answers a table request of a few hundred by a few hundred in well under a second, so the whole matrix is a matter of minutes if requests run in parallel, and hours if they run one at a time.

Parallelism brings its own failure modes. **Overloading the router**: too many concurrent requests exhaust its threads or memory, and it starts returning errors or timing out, which the client then retries, making things worse. **Partial results**: a worker that crashes halfway through leaves some chunks written and others not, and a naive restart either recomputes everything or silently assembles an incomplete matrix. **Nondeterminism**: results that arrive in completion order and are appended to one file end up in a different row order each run, so two runs cannot be compared by checksum. **Shared state**: several processes writing to the same output file or cache corrupt it.

The design principles that avoid these are simple: **chunk the work into independent units with deterministic identifiers**, **bound concurrency to what the router can sustain**, **write each chunk atomically to its own file**, and **assemble and verify only when every chunk is present**.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Chunked parallel routing pipeline with bounded workers, atomic chunk files and verified assembly" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Chunk, Bound, Write Atomically, Verify</title>
  <desc>Four stages. The origin–destination matrix is divided into a grid of chunks with deterministic identifiers derived from origin and destination block ranges. A bounded pool of workers, sized to the routing server's capacity, processes chunks. Each worker writes its chunk to a temporary file and renames it into place only when complete, so a crash never leaves a partial chunk. Assembly runs only when every chunk file exists, checks shapes and value ranges, and orders rows and columns deterministically before writing the final matrix with a checksum.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Parallel, restartable, and the same answer every time</text>
  <rect x="24" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="109" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Chunk</text>
  <text x="109" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">origin × destination</text>
  <text x="109" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">blocks, stable IDs</text>
  <line x1="194" y1="135" x2="214" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="214" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="299" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Bounded pool</text>
  <text x="299" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">workers ≤ router</text>
  <text x="299" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">capacity</text>
  <line x1="384" y1="135" x2="404" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="404" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="489" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Atomic write</text>
  <text x="489" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">temp file, then</text>
  <text x="489" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">rename into place</text>
  <line x1="574" y1="135" x2="594" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="594" y="60" width="162" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="675" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Assemble</text>
  <text x="675" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">all chunks present</text>
  <text x="675" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">checks + checksum</text>
  <text x="390" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a restart skips chunks whose files already exist</text>
</svg>

## Prerequisites

- `python` 3.11
- `httpx` 0.27.0, `numpy` 1.26.4, `pandas` 2.2.2
- A self-hosted OSRM 5.27 server with the table service enabled and `--max-table-size` set above the chunk size
- Origins and destinations with stable identifiers and coordinates in WGS84 longitude–latitude
- Error handling for individual requests as in [Handling API Timeouts in Batch OSM Routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/)

## Step-by-Step Solution

Sort inputs by identifier, split into origin and destination blocks, run chunks through a thread pool bounded by a semaphore, write each chunk atomically, and assemble with verification.

```python
# Parallel, restartable OSRM table computation with atomic chunk files.
# Pinned: httpx==0.27.0, numpy==1.26.4, pandas==2.2.2
import hashlib
import logging
import os
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import httpx
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("par_matrix")

OSRM = "http://osrm.internal:5000"
BLOCK = 250               # origins or destinations per chunk side
WORKERS = 8               # sized to the router's --threads, not the client's cores
RETRIES = 4


def chunks(origins: pd.DataFrame, dests: pd.DataFrame):
    o = origins.sort_values("id").reset_index(drop=True)
    d = dests.sort_values("id").reset_index(drop=True)
    for oi in range(0, len(o), BLOCK):
        for di in range(0, len(d), BLOCK):
            yield f"o{oi:07d}_d{di:07d}", o.iloc[oi:oi + BLOCK], d.iloc[di:di + BLOCK]


def fetch(client: httpx.Client, o: pd.DataFrame, d: pd.DataFrame) -> np.ndarray:
    coords = ";".join(f"{x:.6f},{y:.6f}" for x, y in pd.concat([o, d])[["lon", "lat"]].to_numpy())
    src = ";".join(map(str, range(len(o))))
    dst = ";".join(map(str, range(len(o), len(o) + len(d))))
    url = f"{OSRM}/table/v1/driving/{coords}?sources={src}&destinations={dst}&annotations=duration"
    for attempt in range(RETRIES):
        try:
            r = client.get(url, timeout=60)
            r.raise_for_status()
            body = r.json()
            if body.get("code") != "Ok":
                raise RuntimeError(body.get("code"))
            return np.array(body["durations"], dtype=float) / 60.0      # minutes; None -> nan
        except (httpx.HTTPError, RuntimeError) as e:
            wait = 2 ** attempt
            log.warning("retry %d after %s (%ss)", attempt + 1, e, wait)
            time.sleep(wait)
    raise RuntimeError("chunk failed after retries")


def run_chunk(client, out_dir: Path, cid: str, o, d) -> str:
    final = out_dir / f"{cid}.npz"
    if final.exists():
        return "skipped"
    m = fetch(client, o, d)
    tmp = out_dir / f".{cid}.{os.getpid()}.tmp.npz"
    np.savez(tmp, minutes=m, o=o["id"].to_numpy(), d=d["id"].to_numpy())
    os.replace(tmp, final)                       # atomic on the same filesystem
    return "done"


def compute(origins, dests, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    work = list(chunks(origins, dests))
    limits = httpx.Limits(max_connections=WORKERS, max_keepalive_connections=WORKERS)
    with httpx.Client(limits=limits) as client, ThreadPoolExecutor(WORKERS) as pool:
        futs = {pool.submit(run_chunk, client, out_dir, cid, o, d): cid for cid, o, d in work}
        status = {"done": 0, "skipped": 0, "failed": 0}
        for f in as_completed(futs):
            try:
                status[f.result()] += 1
            except Exception as e:
                status["failed"] += 1
                log.error("chunk %s failed: %s", futs[f], e)
    log.info("chunks=%d %s", len(work), status)


def assemble(origins, dests, out_dir: Path) -> pd.DataFrame:
    expected = {cid for cid, _, _ in chunks(origins, dests)}
    present = {p.stem for p in out_dir.glob("o*_d*.npz")}
    missing = expected - present
    if missing:
        raise RuntimeError(f"{len(missing)} chunks missing; rerun compute before assembling")
    parts = []
    for cid in sorted(expected):
        z = np.load(out_dir / f"{cid}.npz", allow_pickle=True)
        parts.append(pd.DataFrame(z["minutes"], index=z["o"], columns=z["d"]).stack(dropna=False))
    M = pd.concat(parts).unstack().sort_index().sort_index(axis=1)
    if M.shape != (len(origins), len(dests)):
        raise RuntimeError(f"shape {M.shape} != expected")
    digest = hashlib.sha256(np.ascontiguousarray(M.to_numpy()).tobytes()).hexdigest()[:16]
    log.info("assembled %s, unreachable=%.2f%%, sha256_16=%s",
             M.shape, 100 * M.isna().to_numpy().mean(), digest)
    return M
```

The pool size is set by the router, not the client. OSRM processes each table request on one of its worker threads; sending more concurrent requests than it has threads only builds a queue on the server, raises latency and triggers client timeouts. Match `WORKERS` to the server's `--threads` setting, then tune down if the server shares a machine with other work.

Because each chunk's file name comes from its origin and destination offsets in sorted order, a rerun produces the same chunk boundaries and skips completed ones. The rename from a temporary file is what makes a chunk either fully present or absent: a crash mid-write leaves only a temporary file, which the next run ignores. The rename is only atomic within one filesystem, so keep temporary and final files in the same directory rather than writing temporaries to a system temp location on a different mount.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Throughput against worker count, rising then falling as the router saturates" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>More Workers Is Not Always Faster</title>
  <desc>A curve of pairs computed per second against the number of concurrent workers. Throughput rises almost linearly up to eight workers, which matches the routing server's thread count, then flattens, and beyond sixteen workers it falls as requests queue, time out and are retried. The recommended setting sits at the knee of the curve.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Throughput peaks at the router's thread count</text>
  <line x1="90" y1="210" x2="670" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="50" x2="90" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,200 L180,150 L270,96 L330,78 L420,74 L510,88 L600,128 L670,158" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <line x1="330" y1="60" x2="330" y2="210" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="336" y="64" font-size="9.5" font-weight="700" fill="currentColor">8 workers = router threads</text>
  <text x="600" y="116" text-anchor="middle" font-size="9" fill="currentColor">timeouts and retries</text>
  <text x="98" y="48" font-size="9" fill="currentColor">pairs per second</text>
  <text x="380" y="232" text-anchor="middle" font-size="9.5" fill="currentColor">concurrent workers</text>
  <text x="380" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">measure the curve once per server configuration</text>
</svg>

## Validation & Edge Cases

**Unreachable pairs.** OSRM returns null for pairs it cannot route, such as islands without ferries or points snapped to disconnected road fragments. These become NaN, not zero. Report the unreachable share, and investigate origins with many unreachable destinations — usually a bad snap.

**Snapping differences across chunks.** OSRM snaps each coordinate to the nearest road. The same origin snaps identically in every chunk, so results are consistent, but a point snapped to a service road or a divided highway on the wrong side produces long detours. Snap origins once ahead of time with the nearest service, review the snap distances, and use the snapped coordinates in every chunk.

**Changing data between runs.** A restart after the router's map data was updated mixes chunks from two network versions. Record the OSRM data timestamp in each chunk file and refuse to assemble chunks from different versions.

**Memory at assembly.** A 12,000 × 2,400 matrix of float64 values is about 230 MB, manageable, but the stacked intermediate in the code above is larger. For bigger matrices, write chunks into a preallocated memory-mapped array by offset rather than stacking.

**Idempotence of reruns.** Deleting one chunk file and rerunning must recompute only that chunk and produce the same assembled checksum. Make that a test: remove a random chunk, rerun, compare checksums.

**Rate limits on hosted services.** Against a commercial routing API, the bound is the provider's rate limit rather than server threads. Implement a token bucket across workers rather than a pool size alone, since several workers can burst together and exceed a per-second limit.

**Orphaned temporary files.** A crash leaves temporary chunk files behind. They do no harm to correctness, since assembly reads only final names, but they accumulate. Clean files matching the temporary pattern that are older than the longest plausible chunk time at the start of each run.

```text
INFO par_matrix chunks=480 {'done': 473, 'skipped': 7, 'failed': 0}
INFO par_matrix assembled (12004, 2398), unreachable=0.31%, sha256_16=5e1c0a9b44f2d7a3
```

<svg viewBox="98 0 496 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Restart behaviour after a crash with completed, missing and temporary chunk files" style="width:100%;max-width:496px;display:block;margin:1.75rem auto">
  <title>What a Restart Sees</title>
  <desc>A grid of chunk cells after a crash. Most cells hold completed chunk files and are skipped on restart. A few cells are empty because their workers had not started, and are computed. Two cells contain only temporary files from workers that crashed mid-write; those are ignored and their chunks recomputed. After the restart every cell holds a completed file and assembly proceeds.</desc>
  <rect class="svg-bg" x="98" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">After a crash: skip, compute, ignore temporaries</text>
  <rect x="120" y="50" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="180" y="50" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="240" y="50" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="300" y="50" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="120" y="90" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="180" y="90" width="56" height="36" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>
  <text x="208" y="112" text-anchor="middle" font-size="8.5" fill="currentColor">tmp</text>
  <rect x="240" y="90" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="300" y="90" width="56" height="36" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <rect x="120" y="130" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="180" y="130" width="56" height="36" fill="currentColor" fill-opacity="0.34"/>
  <rect x="240" y="130" width="56" height="36" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <rect x="300" y="130" width="56" height="36" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>
  <text x="328" y="152" text-anchor="middle" font-size="8.5" fill="currentColor">tmp</text>
  <rect x="420" y="56" width="16" height="14" fill="currentColor" fill-opacity="0.34"/>
  <text x="444" y="67" font-size="9.5" fill="currentColor">complete: skipped</text>
  <rect x="420" y="96" width="16" height="14" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <text x="444" y="107" font-size="9.5" fill="currentColor">empty: computed</text>
  <rect x="420" y="136" width="16" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>
  <text x="444" y="147" font-size="9.5" fill="currentColor">temporary only: recomputed</text>
  <text x="370" y="206" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">assembly waits until every cell is complete</text>
</svg>

## Compliance Notes

Record the routing engine version and data timestamp, the profile, chunk size and worker count, retry policy, snap review results, the unreachable share, and the assembled matrix checksum. Keep chunk files until the matrix has been used and archived, so any cell can be traced to the request that produced it.

Origins are usually population-weighted block or block-group points, not addresses, and carry no personal data. If a matrix is ever computed from patient addresses, the request URLs contain those coordinates: send them only to a self-hosted router inside the secure environment, never to a public routing API, and exclude request logs from shared storage.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Parallelize Route Matrix Computation Safely",
  "description": "Chunk an origin–destination matrix deterministically, run chunks with a worker pool bounded by router capacity, write chunks atomically, and assemble with verification.",
  "step": [
    { "@type": "HowToStep", "name": "Sort and chunk", "text": "Sort origins and destinations by identifier and split them into blocks with deterministic chunk identifiers." },
    { "@type": "HowToStep", "name": "Bound concurrency", "text": "Size the worker pool and connection limit to the routing server's thread count." },
    { "@type": "HowToStep", "name": "Retry with backoff", "text": "Retry failed table requests with exponential backoff and a fixed maximum." },
    { "@type": "HowToStep", "name": "Write atomically", "text": "Write each chunk to a temporary file and rename it into place, skipping chunks whose final files exist." },
    { "@type": "HowToStep", "name": "Assemble and verify", "text": "Assemble only when all chunks exist, check shape and unreachable share, sort deterministically and record a checksum." }
  ]
}
</script>

## Related Topics

- [Batch Routing & Error Handling for Healthcare Access Analytics](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — the parent guide.
- [Caching OSRM Route Matrices for Large Batches](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/caching-osrm-route-matrices-for-large-batches/) — reusing computed chunks across analyses.
- [Making a Spatial Pipeline Idempotent and Restartable](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/making-a-spatial-pipeline-idempotent-and-restartable/) — the same principles applied to whole pipelines.
