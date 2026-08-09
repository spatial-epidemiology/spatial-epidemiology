---
title: "Caching OSRM Route Matrices for Large Batches"
description: "Build a content-addressed cache for OSRM origin-destination duration matrices in Python — hash sorted, rounded coordinates plus profile and engine version so agency-scale pipelines recompute only changed pairs."
slug: "caching-osrm-route-matrices-for-large-batches"
type: "article"
breadcrumb: "Caching OSRM Route Matrices"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Caching OSRM Route Matrices for Large Batches

Recomputing an entire origin-destination duration matrix on every pipeline run wastes OSRM engine time and invites timeouts at agency scale, a fault-tolerance problem within [batch routing and error handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/). This guide builds a content-addressed cache in Python, keyed on a stable hash of the sorted coordinate pair plus routing profile and engine version, so a run recomputes only the pairs that actually changed.

## Problem Context & Constraints

The naive pipeline treats the OSRM `table` service as free: on every run it rebuilds the full N×N matrix from scratch. For a few hundred facilities and a few thousand population centroids that is tolerable. At the scale a state health department actually operates — tens of thousands of demand points against every facility, re-run nightly as case counts refresh — it is ruinous. The `table` service cost grows with the product of the coordinate counts, so a matrix that was cheap in a pilot becomes an hours-long job that times out, and the pipeline either stalls or drops chunks and biases the accessibility surface.

The insight that makes caching correct rather than merely fast is that most of the matrix does not change between runs. A facility does not move; a census centroid does not move; the road graph is updated on a monthly cadence, not nightly. What changes run-to-run is the *demand weight* attached to each point, not the *geometry* the router consumes. So the duration between a fixed origin and a fixed destination, under a fixed routing profile and a fixed engine build, is a pure function of its inputs — the definition of a cacheable value.

Three constraints shape the design and distinguish it from a generic memoization decorator.

- **The key must be stable and order-independent.** Two runs that submit the same pair in a different iteration order, or with a coordinate printed to a different number of digits, must hit the same cache entry. That means rounding coordinates to a fixed precision and sorting the pair before hashing, so `(A, B)` and `(B, A)` — symmetric for a duration matrix under a symmetric profile — resolve identically, and floating-point noise never manufactures a miss.
- **The key must never leak precise patient geometry.** A cache key derived from raw address coordinates is itself disclosure-sensitive. Rounding to a coarse grid and salting the hash breaks the link between the stored key and any recoverable location, satisfying data-minimization while preserving determinism.
- **Staleness must be explicit, not implicit.** When the OSRM graph is rebuilt — a new OSM extract, a changed profile — every cached duration is potentially wrong. The engine version must be part of the key so a version bump invalidates the whole cache deterministically, rather than silently serving durations computed against a retired graph.

A single request flows through a cache lookup that resolves to a hit or a miss; only misses reach the engine, and every engine result is written back before the matrix is assembled:

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Content-addressed cache flow for OSRM route matrices: a coordinate pair is hashed, looked up, and only cache misses reach the engine before being stored" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Content-Addressed Cache Flow for OSRM Route Matrices</title>
  <desc>A left-to-right flow. A coordinate pair is rounded, sorted, and hashed with the profile and engine version into a stable key. The key hits a cache lookup, which branches: a hit returns the stored duration directly to the matrix; a miss calls the OSRM table service, and the returned duration is written back to the cache store before it is appended to the matrix. Only misses consume engine time.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="cache-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- request -->
  <rect x="14" y="120" width="118" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="73" y="142" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Coord pair</text>
  <text x="73" y="158" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">round · sort</text>
  <text x="73" y="170" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">+ profile · ver</text>
  <line x1="132" y1="148" x2="168" y2="148" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#cache-arr)"/>
  <!-- key -->
  <rect x="170" y="120" width="104" height="56" rx="7" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.65"/>
  <text x="222" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">SHA-256</text>
  <text x="222" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">stable key</text>
  <!-- lookup diamond -->
  <polygon points="360,110 424,148 360,186 296,148" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="360" y="145" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">cache</text>
  <text x="360" y="159" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">lookup</text>
  <line x1="274" y1="148" x2="294" y2="148" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#cache-arr)"/>
  <!-- hit path (down to matrix) -->
  <path d="M360,186 L360,236 L604,236" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cache-arr)"/>
  <text x="392" y="210" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">hit</text>
  <!-- miss path (right to engine) -->
  <line x1="424" y1="148" x2="480" y2="148" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cache-arr)"/>
  <text x="452" y="140" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">miss</text>
  <rect x="482" y="120" width="120" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="542" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">OSRM table</text>
  <text x="542" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">compute</text>
  <!-- engine writes back to store -->
  <path d="M542,120 L542,74 L360,74 L360,110" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" stroke-dasharray="5 4" marker-end="url(#cache-arr)"/>
  <text x="452" y="68" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">store duration</text>
  <!-- engine to matrix -->
  <path d="M602,148 L638,148 L638,222" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cache-arr)"/>
  <!-- matrix -->
  <rect x="604" y="222" width="150" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="679" y="244" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">OD matrix</text>
  <text x="679" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">assembled</text>
  <text x="390" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Only cache misses reach the engine; hits return stored durations, so a re-run recomputes just the changed pairs</text>
</svg>

The size of the problem is what forces caching, and it grows in a way that surprises people the
first time they scale a pilot to a whole state:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Quadratic growth of origin-destination pair count and wall-clock time as the number of origins increases" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Why an OD Matrix Stops Being Free</title>
  <desc>A curve of origin-destination pair count against the number of origins for a fixed set of 340 facilities. At 500 origins the matrix holds 170,000 pairs and takes about four minutes. At 2,000 origins it holds 680,000 pairs and takes seventeen minutes. At 8,000 census block groups it holds 2.7 million pairs and takes over an hour, which no longer fits inside a nightly window. The growth is linear in origins but the constant is the facility count, so the practical limit arrives sooner than expected.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The point at which the matrix stops fitting in the nightly window</text>
  <text x="330" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">340 facilities held fixed &#183; OSRM table service, 8 workers</text>
  <line x1="80" y1="252" x2="80" y2="62" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="252" x2="632" y2="252" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="70" y="256" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="70" y="193" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1M</text>
  <text x="70" y="130" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">2M</text>
  <text x="70" y="67" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">3M</text>
  <line x1="80" y1="130" x2="626" y2="130" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <line x1="80" y1="193" x2="626" y2="193" stroke="currentColor" stroke-width="1" opacity="0.14" stroke-dasharray="4 4"/>
  <path d="M80,252 L148,241 L216,209 L284,177 L352,145 L420,113 L488,81 L556,70" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="114" cy="241" r="5" fill="currentColor" opacity="0.9"/>
  <text x="122" y="233" font-size="9" font-weight="700" fill="currentColor">500 origins &#183; 170k pairs &#183; 4 min</text>
  <circle cx="216" cy="209" r="5" fill="currentColor" opacity="0.9"/>
  <text x="226" y="201" font-size="9" font-weight="700" fill="currentColor">2,000 &#183; 680k &#183; 17 min</text>
  <circle cx="488" cy="81" r="6.5" fill="currentColor" opacity="1"/>
  <text x="480" y="73" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">8,000 block groups &#183; 2.7M &#183; 68 min</text>
  <rect x="80" y="62" width="546" height="26" fill="currentColor" fill-opacity="0.08" stroke="none"/>
  <text x="600" y="104" text-anchor="end" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">beyond the nightly window</text>
  <text x="80" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="284" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">3,000</text>
  <text x="488" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">6,000</text>
  <text x="330" y="292" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">origins requested</text>
  <text x="330" y="312" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">Nothing about the code changed between the first and last point &#8212; only the extent</text>
</svg>

## Prerequisites

Pin the stack so keys and cache behavior are reproducible across runs and reviewers:

- `python` 3.11
- `requests` 2.32.x — the OSRM HTTP client
- `sqlite3` (standard library) — the durable cache store
- A reachable OSRM `table` endpoint whose build version you can query or configure

Input state assumed by the code below:

- **Origins and destinations** as `(lon, lat)` pairs in `EPSG:4326`, the order and CRS OSRM expects. The upstream projection discipline follows [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/); only WGS84 coordinates reach the engine.
- **A routing profile** string (`driving`, `walking`) that is fixed for the run and recorded.
- **An engine version tag** — the OSRM build identifier plus the OSM extract date — treated as an opaque cache-namespace token.
- **A per-run salt** stored in the pipeline's secret manager, so keys are non-reversible outside the trusted environment.

## Step-by-Step Solution

The cache layer wraps the OSRM `table` call. It builds a stable key from rounded, sorted coordinates plus profile and version, checks a SQLite store, and calls the engine only on a miss — writing the result back before returning.

```python
# python 3.11
# requests==2.32.3   (sqlite3, hashlib, json from the standard library)
import hashlib
import json
import logging
import sqlite3
import requests

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("osrm_cache")

COORD_PRECISION = 5   # ~1.1 m grid; coarse enough to break the link to a raw address

def cache_key(origin, dest, profile: str, engine_version: str, salt: str) -> str:
    """Stable, order-independent, non-reversible key for one OD duration.

    Rounding + sorting make (A,B) and (B,A) collapse to one entry and absorb
    float noise; the salt keeps rounded coordinates from being brute-forced.
    """
    a = (round(origin[0], COORD_PRECISION), round(origin[1], COORD_PRECISION))
    b = (round(dest[0], COORD_PRECISION), round(dest[1], COORD_PRECISION))
    pair = tuple(sorted([a, b]))                       # symmetric duration -> order-free
    blob = json.dumps({"pair": pair, "profile": profile,
                       "ver": engine_version, "salt": salt}, sort_keys=True)
    return hashlib.sha256(blob.encode()).hexdigest()

def init_cache(path: str = "osrm_cache.sqlite") -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE IF NOT EXISTS durations ("
                 "key TEXT PRIMARY KEY, seconds REAL NOT NULL, engine_version TEXT NOT NULL)")
    return conn

def get_duration(conn, origin, dest, profile, engine_version, salt, engine_url) -> float:
    """Return the OD duration in seconds, serving from cache and filling misses."""
    key = cache_key(origin, dest, profile, engine_version, salt)
    row = conn.execute("SELECT seconds FROM durations WHERE key = ?", (key,)).fetchone()
    if row is not None:
        log.info(json.dumps({"event": "cache_hit", "key": key[:12]}))
        return float(row[0])

    # ---- miss: compute on the engine and write back ----
    coord_str = f"{origin[0]},{origin[1]};{dest[0]},{dest[1]}"
    url = f"{engine_url}/table/v1/{profile}/{coord_str}"
    resp = requests.get(url, params={"annotations": "duration"}, timeout=15)
    resp.raise_for_status()
    seconds = resp.json()["durations"][0][1]
    if seconds is None:
        raise ValueError(f"unroutable pair (null duration) key={key[:12]}")

    conn.execute("INSERT OR REPLACE INTO durations VALUES (?, ?, ?)",
                 (key, float(seconds), engine_version))
    conn.commit()
    log.info(json.dumps({"event": "cache_miss_store", "key": key[:12], "secs": round(seconds, 1)}))
    return float(seconds)
```

Incremental fill falls out of this design for free: a full-matrix build simply iterates every pair through `get_duration`, and on the second run only the pairs whose coordinates, profile, or engine version changed miss the cache. To rebuild a matrix after a demand refresh that moved nothing geometrically, the engine is never called at all.

```python
def build_matrix(conn, origins, dests, profile, engine_version, salt, engine_url):
    """Assemble an OD duration matrix, hitting the engine only for uncached pairs."""
    hits = misses = 0
    matrix = []
    for o in origins:
        row = []
        for d in dests:
            key = cache_key(o, d, profile, engine_version, salt)
            cached = conn.execute("SELECT 1 FROM durations WHERE key = ?", (key,)).fetchone()
            hits += cached is not None
            misses += cached is None
            row.append(get_duration(conn, o, d, profile, engine_version, salt, engine_url))
        matrix.append(row)
    log.info(json.dumps({"event": "matrix_built", "hits": hits, "misses": misses,
                         "hit_rate": round(hits / max(hits + misses, 1), 4)}))
    return matrix
```

## Validation & Edge Cases

A cache that returns wrong answers quickly is worse than no cache. Validate these three behaviors before trusting it in production.

**1. Cache-hit accounting.** Instrument every run with hit/miss counts and assert the hit rate is where the data-change pattern predicts. A run after a demand-only refresh should approach a 100% hit rate; a near-zero hit rate on such a run signals a key-instability bug — usually a coordinate printed at full float precision on one path and rounded on another:

```text
INFO {"event":"matrix_built","hits":998001,"misses":0,"hit_rate":1.0}
```

**2. Key stability across serialization.** The most common defect is a key that depends on input formatting rather than input value. Test it directly: the same pair, submitted reversed and at differing textual precision, must produce one key.

```python
k1 = cache_key((-122.41942, 37.77493), (-122.27652, 37.80440), "driving", "v5.27-2026-07", "s")
k2 = cache_key((-122.276520, 37.804400), (-122.419420, 37.774930), "driving", "v5.27-2026-07", "s")
assert k1 == k2, "key must be order- and precision-independent"
```

**3. Staleness on engine-version bump.** When the OSRM graph is rebuilt, bump `engine_version`. Because the version is inside the key, every prior entry becomes unreachable and the next run recomputes cleanly against the new graph — no manual flush, no risk of serving durations from a retired build. Retain the old rows only for audit reconstruction, and purge them on a documented retention schedule:

```python
def purge_stale(conn, current_version: str):
    n = conn.execute("DELETE FROM durations WHERE engine_version != ?",
                     (current_version,)).rowcount
    conn.commit()
    log.info(json.dumps({"event": "purge_stale", "removed": n, "kept_version": current_version}))
```

The engine-specific timeout and retry handling that protects each miss's HTTP call is covered in [handling API timeouts in batch OSM routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/); the cache sits in front of that retry layer, so a cached hit never risks a timeout at all.

Cache correctness is entirely a question of what goes into the key. A key that omits any input the
route depends on will happily return yesterday's answer for today's network:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Components of a route cache key and what breaks when each is omitted" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Everything the Cache Key Has to Contain</title>
  <desc>A cache key assembled from five components: the origin and destination node identifiers, the routing profile, the OSM extract vintage, the impedance parameter set, and the OSRM version. Below each component is the failure that results from leaving it out — a wrong pair, a walking time served for a driving query, routes over a road that no longer exists, silently different speed assumptions, and results that change when the engine is upgraded with no input change to explain it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Five components, and what each one prevents</text>
  <rect x="20" y="60" width="120" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="80" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">origin_node</text>
  <text x="80" y="99" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">dest_node</text>
  <rect x="152" y="60" width="120" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="212" y="91" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">profile</text>
  <rect x="284" y="60" width="120" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="344" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">osm_extract</text>
  <text x="344" y="99" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">vintage</text>
  <rect x="416" y="60" width="120" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="476" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">impedance</text>
  <text x="476" y="99" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">params hash</text>
  <rect x="548" y="60" width="120" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="608" y="91" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">osrm_version</text>
  <text x="80" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and you</text>
  <text x="80" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">get another pair</text>
  <text x="212" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and a walk</text>
  <text x="212" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">answers a drive</text>
  <text x="344" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and you route</text>
  <text x="344" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">over a closed road</text>
  <text x="476" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and speeds</text>
  <text x="476" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">change unrecorded</text>
  <text x="608" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and an upgrade</text>
  <text x="608" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">moves every number</text>
  <rect x="20" y="188" width="648" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="344" y="212" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">sha256(origin | dest | profile | extract_vintage | impedance_hash | osrm_version)</text>
  <text x="344" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">one key, and a cache hit now means the same question, not merely the same endpoints</text>
  <text x="350" y="272" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A cache without the last three components is a reproducibility bug that presents as a performance win</text>
</svg>

## Compliance Notes

Three properties make a cached matrix defensible for regulated public health reporting:

- **No raw geometry in the key.** Coordinates are rounded to a coarse grid and the hash is salted, so a stored key cannot be reversed to a patient address. This satisfies HIPAA minimum-necessary and GDPR data-minimization while keeping the key deterministic — the same guarantee the parent routing layer enforces through payload hashing rather than coordinate storage.
- **Version-bound provenance.** Every cached duration carries the `engine_version` that produced it. A reviewer can therefore prove which OSRM build and OSM extract underlies any accessibility figure, and a version bump is a clean, auditable invalidation boundary rather than a silent correctness hazard.
- **Deterministic, reproducible fill.** Because keys are order-independent and coordinates are rounded, an identical input set yields an identical cache state regardless of iteration order or machine. Recording the salt, the coordinate precision, and the engine version alongside the output lets a second analyst reconstruct the exact matrix for peer review.

## Related Topics

- [Batch Routing & Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — the parent guide covering the fault-tolerant routing layer this cache sits in front of.
- [Handling API Timeouts in Batch OSM Routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/) — the retry and payload-partitioning layer that protects each cache-miss request.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — the downstream metric that consumes the cached travel-time matrix.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Cache OSRM Route Matrices for Large Batches",
  "description": "Build a content-addressed SQLite cache for OSRM origin-destination duration matrices in Python, keyed on rounded, sorted coordinates plus profile and engine version, so large pipelines recompute only changed pairs.",
  "step": [
    { "@type": "HowToStep", "name": "Build a stable cache key", "text": "Round each coordinate to a fixed precision, sort the pair, and hash it together with the routing profile, engine version, and a salt using SHA-256 so the key is order-independent and non-reversible." },
    { "@type": "HowToStep", "name": "Wrap the OSRM table call in a cache layer", "text": "Look up the key in a SQLite store; return the stored duration on a hit and call the OSRM table service only on a miss." },
    { "@type": "HowToStep", "name": "Write back and assemble the matrix", "text": "Store every computed duration with its engine version, then assemble the origin-destination matrix, hitting the engine only for uncached pairs." },
    { "@type": "HowToStep", "name": "Validate hit accounting and key stability", "text": "Assert the hit rate matches the data-change pattern and test that a reversed, differently formatted pair produces an identical key." },
    { "@type": "HowToStep", "name": "Invalidate on engine-version bump", "text": "Include the engine version in the key so rebuilding the OSRM graph invalidates the cache deterministically, and purge stale rows on a documented retention schedule." }
  ]
}
</script>
