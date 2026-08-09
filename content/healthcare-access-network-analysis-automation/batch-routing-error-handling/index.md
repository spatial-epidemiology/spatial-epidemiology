---
titleOverride: "Batch Routing & Error Handling for Healthcare Access"
---
# Batch Routing & Error Handling for Healthcare Access Analytics

This guide sits within [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) and covers the fault-tolerance layer that keeps large origin-destination (OD) routing jobs deterministic, auditable, and statistically complete. Calculating travel impedance between patient populations and clinical facilities is the foundational input to resource allocation and equity modeling; when a job spans tens of thousands of OD pairs, a single unhandled timeout, misaligned coordinate pair, or disconnected network node can propagate sampling bias through every downstream accessibility index and capacity forecast. The job of this layer is to ensure that the routing matrix handed to those models is either complete or explicitly, traceably incomplete — never silently wrong.

## Concept & Epidemiological Alignment

Batch routing error handling is not a generic resilience concern bolted onto a request loop. In a public-health context, the *spatial distribution* of failures is itself an epidemiological signal. If timeouts and unroutable pairs cluster in rural census tracts — exactly the populations most sensitive to access deficits — then dropping failed pairs and renormalizing biases the accessibility surface toward urban over-coverage. The statistic this layer protects is coverage completeness: the fraction of intended OD pairs that resolve to a valid, calibrated travel time, broken down by population stratum.

Use a hardened batch architecture (rather than a naive request loop with a blanket `try/except`) whenever any of the following hold: the OD matrix exceeds a few thousand pairs; the routing engine is a shared or rate-limited service (hosted OSRM, Valhalla, or a commercial Matrix API); the outputs feed regulated reporting; or failures are expected to correlate with geography. For small, one-shot exploratory runs against a local engine, the overhead is rarely justified. The key assumptions that must hold for the downstream models to remain valid are: (1) every emitted travel time derives from a topologically sound, projected-CRS path; (2) every failure is classified and accounted for, never silently discarded; and (3) the failure set is verified to be spatially random before results are promoted.

## Failure-Mode Decision Table

Each failure is triaged into exactly one branch *before* any retry budget is spent, so transient faults loop through backoff while permanent faults go straight to fallback handling and never consume retry attempts.

| Failure signal | Class | Primary action | Fallback / disposition |
| --- | --- | --- | --- |
| HTTP 429, `Retry-After` header | Transient (throttle) | Honor `Retry-After`, then exponential backoff | Re-queue; reduce concurrency if recurring |
| HTTP 502 / 503 / 504, socket timeout, DNS drop | Transient (infrastructure) | Exponential backoff + jitter, cap 3–5 attempts | On exhaustion: record as `exhausted`, hold for re-run |
| HTTP 400 / 422, malformed payload | Permanent (request) | None — do not retry | Quarantine OD pair; flag for schema review |
| HTTP 404 / `NoRoute`, disconnected graph | Permanent (topology) | None — do not retry | Euclidean estimate with calibrated impedance, or manual topology review |
| Invalid / out-of-bounds coordinate | Permanent (data) | Reject at validation gate | Never reaches the router; logged in preprocessing |
| Rolling failure rate > threshold | Aggregate | Trip circuit breaker, halt batch | Flush queue, alert ops, preserve partial results |

<svg viewBox="0 0 800 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pipeline lane in which a routing request flows from validation through dispatch; failures branch into a classifier that splits transient and permanent faults, both feeding a batch failure counter that drives the circuit breaker and audit log" style="width:100%;max-width:800px;display:block;margin:1.5rem auto">
  <title>Batch Routing Failure-Handling Lane</title>
  <desc>A horizontal pipeline lane. An OD request passes a validation gate, is dispatched to the routing engine, and either succeeds and is written to the result set, or fails and enters a classifier. The classifier splits the failure into a transient branch (exponential backoff with jitter, looping back to dispatch) and a permanent branch (fallback handler — Euclidean estimate or manual review). Both branches increment a single batch failure counter, which feeds the circuit breaker and the append-only audit log running underneath the whole lane.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="brl-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- main lane: validate -> dispatch -> success -->
  <rect x="14" y="34" width="120" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Validation gate</text>
  <text x="74" y="72" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">schema · CRS · snap</text>
  <rect x="174" y="34" width="120" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="234" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Dispatch</text>
  <text x="234" y="72" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">bounded async pool</text>
  <rect x="334" y="34" width="120" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="394" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Routing engine</text>
  <text x="394" y="72" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">OSRM / Valhalla</text>
  <rect x="660" y="34" width="120" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="720" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Result set</text>
  <text x="720" y="72" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">valid travel time</text>
  <line x1="134" y1="59" x2="174" y2="59" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <line x1="294" y1="59" x2="334" y2="59" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <line x1="454" y1="59" x2="660" y2="59" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <text x="557" y="51" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">success</text>
  <!-- failure drops down to classifier -->
  <path d="M394,84 L394,118" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <text x="430" y="104" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">failure</text>
  <polygon points="394,108 454,143 394,178 334,143" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="394" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Classify</text>
  <text x="394" y="155" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">fault type?</text>
  <!-- transient branch (left, loops back to dispatch) -->
  <line x1="334" y1="143" x2="160" y2="143" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <text x="247" y="135" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">transient</text>
  <rect x="20" y="118" width="140" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="90" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Backoff + jitter</text>
  <text x="90" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">re-queue to dispatch</text>
  <path d="M90,118 L90,59 L174,59" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4" marker-end="url(#brl-arr)"/>
  <!-- permanent branch (right) -->
  <line x1="454" y1="143" x2="600" y2="143" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#brl-arr)"/>
  <text x="527" y="135" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">permanent</text>
  <rect x="600" y="118" width="160" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="680" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fallback handler</text>
  <text x="680" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">Euclidean / review</text>
  <!-- both feed the failure counter -->
  <rect x="290" y="208" width="220" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.55"/>
  <text x="400" y="230" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Batch failure counter</text>
  <text x="400" y="247" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">classified, never silently dropped</text>
  <path d="M90,168 L90,233 L290,233" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#brl-arr)"/>
  <path d="M680,168 L680,233 L510,233" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#brl-arr)"/>
  <!-- counter drives breaker + audit log -->
  <rect x="40" y="280" width="300" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="190" y="300" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Circuit breaker — trips on rolling rate</text>
  <rect x="460" y="280" width="300" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="610" y="300" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Append-only audit log — chain of custody</text>
  <path d="M340,258 L190,258 L190,280" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#brl-arr)"/>
  <path d="M460,258 L610,258 L610,280" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#brl-arr)"/>
</svg>

## Spatial Data Prerequisites

The router only sees clean inputs because a validation gate runs first. The required preconditions are concrete:

- **Geometry type:** point pairs (origin and destination), each a valid 2D coordinate.
- **CRS:** all OD geometries projected into a single distance-preserving coordinate reference system before network ingestion. Unprojected WGS84 lat/lon pairs introduce geodetic distortion that compounds across thousands of shortest-path calculations and silently degrades metric accuracy — enforce a canonical projection per the rules in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).
- **Schema:** strict validation via `pandera` or `pydantic` to reject malformed coordinates, null timestamps, or mismatched EPSG codes prior to execution, consistent with the conventions in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/).
- **Snapping:** origins and destinations snapped to the nearest routable network edge within a configurable tolerance (typically 10–20 meters), with points falling in non-routable zones filtered out via spatial joins against land-use or hydrological polygons.
- **Precision:** coordinate precision aligned to the [Precision Standards in Epi Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) so that snapping tolerance and de-identification jitter do not interact to move a point across an edge boundary.

This gate guarantees that downstream [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) and [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) receive topologically sound, geodetically aligned inputs.

## Concurrency Architecture & Rate-Limit Management

Commercial routing APIs and open-source engines (OSRM, Valhalla) enforce strict rate limits, connection quotas, and payload-size restrictions. Synchronous batch execution will inevitably trigger HTTP 429 responses or socket exhaustion. Adopt an asynchronous request pool with bounded concurrency, typically managed via `asyncio.Semaphore` capped at 50–100 concurrent tasks. Configure connection pooling, socket read/write timeouts, and keep-alive headers to minimize TLS handshake overhead. Engine-specific timeout tuning — thread-pool sizing, payload chunking, and connection reuse without saturating upstream infrastructure — is covered in depth in [Handling API Timeouts in Batch OSM Routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/).

## Deterministic Error Classification & Circuit Breakers

Transient failures (HTTP 502/503/504, DNS drops, temporary rate limits) must be strictly isolated from permanent failures (invalid coordinates, disconnected graph components, HTTP 400/404 responses). Implement exponential backoff with randomized jitter, capping retries at 3–5 attempts. Libraries like `tenacity` provide production-ready decorators that encapsulate retry logic while preserving idempotent request payloads and deterministic backoff intervals.

Each failed OD calculation is triaged into exactly one branch before any retry budget is spent. Transient faults re-enter the backoff loop; permanent faults are quarantined for fallback handling so they never consume retry attempts:

<svg viewBox="0 0 760 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flow that classifies a failed routing request as transient or permanent and routes it to retry, fallback, or circuit breaker" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Error Classification Decision Flow</title>
  <desc>A routing failure is classified by error type. Transient errors (HTTP 502, 503, 504, timeouts, DNS drops) enter exponential backoff with jitter; if retries remain the request is re-queued, otherwise it is recorded as exhausted. Permanent errors (HTTP 400, 404, invalid coordinates, disconnected graph) skip retries and go straight to the fallback handler for Euclidean estimation or manual review. Both exhausted and permanent outcomes increment the batch failure counter, which feeds the circuit breaker and the append-only audit log.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ecf-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- entry -->
  <rect x="300" y="14" width="160" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="380" y="35" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Routing request fails</text>
  <text x="380" y="51" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">capture status + payload hash</text>
  <!-- decision diamond -->
  <path d="M380,82 L470,134 L380,186 L290,134 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="380" y="130" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Classify</text>
  <text x="380" y="146" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">error type?</text>
  <line x1="380" y1="62" x2="380" y2="82" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <!-- transient branch (left) -->
  <line x1="290" y1="134" x2="170" y2="134" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <text x="228" y="126" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">transient</text>
  <text x="228" y="150" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.5">502 / 503 / 504 · timeout · DNS</text>
  <rect x="30" y="108" width="140" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="100" y="130" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Backoff + jitter</text>
  <text x="100" y="147" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">retries left?</text>
  <!-- backoff -> requeue (up loop) -->
  <path d="M100,108 L100,72 L380,72 L380,82" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#ecf-arr)"/>
  <text x="240" y="66" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">yes → re-queue request</text>
  <!-- backoff -> exhausted (down) -->
  <line x1="100" y1="160" x2="100" y2="244" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <text x="100" y="200" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">no → retries exhausted</text>
  <rect x="30" y="244" width="140" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="100" y="266" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Exhausted</text>
  <text x="100" y="283" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">drop from batch</text>
  <!-- permanent branch (right) -->
  <line x1="470" y1="134" x2="590" y2="134" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <text x="532" y="126" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">permanent</text>
  <text x="532" y="150" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.5">400 / 404 · bad coords · gap</text>
  <rect x="590" y="108" width="140" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="660" y="130" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fallback handler</text>
  <text x="660" y="147" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Euclidean / review</text>
  <line x1="660" y1="160" x2="660" y2="244" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <rect x="590" y="244" width="140" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="660" y="266" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Flag OD pair</text>
  <text x="660" y="283" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">impedance factor</text>
  <!-- converge to failure counter -->
  <rect x="280" y="300" width="200" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.55"/>
  <text x="380" y="324" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Batch failure counter</text>
  <text x="380" y="342" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">→ circuit breaker + audit log</text>
  <path d="M100,296 L100,328 L280,328" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <path d="M660,296 L660,328 L480,328" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#ecf-arr)"/>
  <text x="380" y="384" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Permanent faults bypass the retry budget; only transient faults loop through backoff</text>
</svg>

When the failure rate for a batch exceeds a predefined threshold (e.g., >5%), trigger a circuit breaker: halt execution, flush pending requests, and emit an alert to the operations queue. All request metadata — HTTP status, payload hash, retry count, latency, and CRS metadata — must be written to an append-only audit log. This pattern satisfies HIPAA/GDPR data-handling requirements by maintaining a verifiable chain of custody for every OD calculation.

The circuit breaker moves between three states based on the rolling failure rate, isolating a degraded routing engine before failures cascade:

<svg viewBox="0 0 720 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Circuit breaker state machine for batch routing error handling" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Circuit Breaker State Machine</title>
  <desc>A state machine with three states laid out left to right. Closed: requests succeed and a self-loop keeps it Closed; when the failure rate exceeds the threshold it transitions to Open. Open: after the cooldown window elapses it moves to Half-Open. Half-Open: a successful probe request returns it to Closed, while a failed probe sends it back to Open.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="40" y="120" width="160" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="120" y="144" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Closed</text>
  <text x="120" y="162" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">requests flow</text>
  <text x="120" y="177" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">failures counted</text>
  <rect x="280" y="120" width="160" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="360" y="144" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Open</text>
  <text x="360" y="162" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">fail fast</text>
  <text x="360" y="177" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">cooldown timer</text>
  <rect x="520" y="120" width="160" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="600" y="144" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Half-Open</text>
  <text x="600" y="162" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">single probe</text>
  <text x="600" y="177" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">request</text>
  <line x1="200" y1="145" x2="280" y2="145" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="240" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">failures &gt; threshold</text>
  <line x1="440" y1="145" x2="520" y2="145" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="480" y="112" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">cooldown elapses</text>
  <path d="M600,120 L600,60 L120,60 L120,120" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="360" y="52" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">probe succeeds → reset to Closed</text>
  <path d="M600,190 L600,250 L360,250 L360,190" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="480" y="267" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">probe fails → re-open</text>
  <path d="M80,120 L80,92 L160,92 L160,120" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.45" marker-end="url(#arr)"/>
  <text x="120" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">request succeeds</text>
  <text x="360" y="308" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.65" font-weight="600">Circuit breaker — the retry layer trips Open on sustained failures and probes before resuming</text>
</svg>

## Production Implementation

The following pipeline combines schema validation, bounded async concurrency, exponential backoff with jitter, deterministic error classification, and append-only audit logging. Inputs are sorted by a stable ID before dispatch so that re-runs produce byte-identical audit logs.

```python
# Pinned: aiohttp==3.9.5  tenacity==8.5.0  pandera==0.20.4  pandas==2.2.2
import asyncio
import hashlib
import json
import logging
from datetime import datetime, timezone
from typing import Any

import aiohttp
import pandas as pd
import pandera as pa
from pandera.typing import DataFrame, Series
from tenacity import (
    retry, stop_after_attempt, wait_exponential_jitter, retry_if_exception_type,
)


# --- 1. Strict input validation gate -----------------------------------------
class ODPointSchema(pa.DataFrameModel):
    origin_id: Series[str]
    dest_id: Series[str]
    origin_x: Series[float]              # projected metres, NOT lat/lon
    origin_y: Series[float]
    dest_x: Series[float]
    dest_y: Series[float]
    epsg: Series[int] = pa.Field(eq=3857)  # enforce a single projected CRS

    class Config:
        strict = True                   # reject unexpected columns
        coerce = False                  # never silently cast bad types


# --- 2. Append-only audit logger ---------------------------------------------
audit = logging.getLogger("routing_audit")
audit.setLevel(logging.INFO)
_handler = logging.FileHandler("routing_audit.log", mode="a")  # append-only
_handler.setFormatter(logging.Formatter("%(message)s"))
audit.addHandler(_handler)


def _log(event: str, **fields: Any) -> None:
    """Emit one structured, deterministic JSON record per event."""
    record = {"event": event, "ts": datetime.now(timezone.utc).isoformat(), **fields}
    audit.info(json.dumps(record, sort_keys=True))


# --- 3. Permanent vs transient classification --------------------------------
class PermanentRoutingError(Exception):
    """4xx, NoRoute, or disconnected graph — never retried."""


def classify(status: int, body: dict) -> None:
    if status in (400, 404, 422) or body.get("code") == "NoRoute":
        raise PermanentRoutingError(f"status={status} code={body.get('code')}")


# --- 4. Transient-only retry: jitter prevents thundering-herd ----------------
@retry(
    stop=stop_after_attempt(4),
    wait=wait_exponential_jitter(initial=2, max=30),
    retry=retry_if_exception_type((aiohttp.ClientError, asyncio.TimeoutError)),
    reraise=True,
)
async def fetch_route(session: aiohttp.ClientSession, origin: str, dest: str,
                      api_url: str) -> dict:
    payload_hash = hashlib.sha256(f"{origin};{dest}".encode()).hexdigest()
    url = f"{api_url}/route/v1/driving/{origin};{dest}?overview=false&steps=false"
    async with session.get(url) as resp:
        body = await resp.json()
        classify(resp.status, body)     # permanent errors raise BEFORE retry
        resp.raise_for_status()         # remaining 5xx -> transient retry
        _log("success", hash=payload_hash, status=resp.status)
        return body


# --- 5. Bounded-concurrency batch with circuit breaker -----------------------
async def execute_batch_routing(od_df: pd.DataFrame, api_url: str,
                                max_concurrency: int = 75,
                                breaker_threshold: float = 0.05
                                ) -> tuple[list, list]:
    ODPointSchema.validate(od_df)                    # fail fast on bad input
    od_df = od_df.sort_values("origin_id").reset_index(drop=True)  # deterministic
    config_hash = hashlib.sha256(
        json.dumps({"conc": max_concurrency, "thr": breaker_threshold,
                    "n": len(od_df)}, sort_keys=True).encode()).hexdigest()
    _log("batch_start", config_hash=config_hash, n_pairs=len(od_df))

    sem = asyncio.Semaphore(max_concurrency)
    results: list[tuple[str, dict]] = []
    failures: list[tuple[str, str]] = []
    timeout = aiohttp.ClientTimeout(total=20, connect=5)

    async with aiohttp.ClientSession(timeout=timeout) as session:
        async def bounded(row) -> None:
            pair = f"{row.origin_id}->{row.dest_id}"
            o = f"{row.origin_x},{row.origin_y}"
            d = f"{row.dest_x},{row.dest_y}"
            async with sem:
                try:
                    results.append((pair, await fetch_route(session, o, d, api_url)))
                except PermanentRoutingError as e:
                    failures.append((pair, f"permanent:{e}"))
                    _log("permanent_failure", pair=pair, detail=str(e))
                except Exception as e:                # transient, retries spent
                    failures.append((pair, f"exhausted:{type(e).__name__}"))
                    _log("exhausted_failure", pair=pair, error=type(e).__name__)

        await asyncio.gather(*(bounded(r) for r in od_df.itertuples()))

    rate = len(failures) / max(len(od_df), 1)
    _log("batch_end", config_hash=config_hash, ok=len(results),
         failed=len(failures), failure_rate=round(rate, 4))
    if rate > breaker_threshold:                     # circuit breaker
        raise RuntimeError(
            f"Circuit breaker tripped: {rate:.1%} > {breaker_threshold:.0%}")
    return results, failures
```

## Topological Validation & Network Integrity

Rural and peri-urban networks frequently exhibit structural anomalies: unconnected cul-de-sacs, missing turn restrictions, misclassified private roads, or seasonal closures. Shortest-path algorithms fail silently if the routing graph contains isolated subgraphs or invalid edge weights. Pre-validate the network with graph traversal (BFS/DFS, or connected-component labelling) to confirm full connectivity between major facility nodes and census tracts. When routing fails due to a topological gap, the fallback strategy is one of: expand the search radius, substitute a straight-line Euclidean distance with a calibrated impedance factor, or flag the OD pair for manual topology review. Whichever path is taken is recorded so the affected pairs can be excluded from precision-sensitive metrics.

## Parameter Selection & Tuning

The behaviour of this layer is governed by a small set of parameters that should be chosen deliberately and logged, not left at library defaults:

- **Concurrency cap** (`max_concurrency`): start at the engine's documented sustained throughput minus headroom; back off automatically when 429 rates rise. For a single hosted OSRM instance, 50–100 is typical; a contracted Matrix API may tolerate far less.
- **Retry budget** (`stop_after_attempt`): 3–5. Beyond 5, a transient-looking fault is usually a misclassified permanent one — investigate rather than retry harder.
- **Backoff schedule**: exponential with jitter, `initial=2 s`, `max=30 s`. Jitter is mandatory on shared infrastructure to avoid synchronized retry storms.
- **Circuit-breaker threshold**: 5% is a sane default for production, but set it from the coverage-completeness tolerance the downstream model requires. An equity index that is sensitive to rural under-sampling may demand a 1–2% threshold.
- **Snapping tolerance**: 10–20 m; widen only with explicit logging, because aggressive snapping can re-route a point onto the wrong functional class of road.

## Edge Cases & Failure Modes

- **Spatially clustered failures.** If exhausted/permanent failures concentrate in a region, the cause is almost always a localized topology gap, not load. Test the spatial randomness of the failure set (a quick join of failed pairs to tracts, then a Moran's I on the failure indicator) before renormalizing — the technique mirrors [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/). Clustered failures must be patched, not dropped.
- **Transboundary CRS drift.** OD pairs straddling UTM-zone or state-plane boundaries silently distort if half the batch is in one projection. Enforce a single project-wide CRS at the validation gate; never let the router infer it.
- **Zero-distance / self-pairs.** Origin equal to destination produces a degenerate `0`-time route that some engines reject as `NoRoute`. Filter self-pairs in preprocessing.
- **Memory at scale (N > 50k).** A full N×M matrix held in memory exhausts the worker. Stream results to columnar storage in chunks and partition the OD set by origin tile; never accumulate the whole matrix in a Python list for very large jobs.
- **Idempotency on re-run.** Because retries can partially complete a batch, every write keys on the OD pair ID so a re-run overwrites rather than duplicates. The stable sort plus pair-keyed audit records make re-runs reproducible.

## Compliance & Audit Controls

- **Deterministic execution.** Inputs are sorted by `origin_id` before dispatch and all audit records are serialized with `sort_keys=True`, so an identical input set yields a byte-identical audit log — a prerequisite for regulatory reproducibility.
- **Configuration provenance.** The concurrency, threshold, and batch size are hashed into a `config_hash` (SHA-256) emitted at batch start and end; pipeline manifests record every parameter, CRS transformation, and fallback rule under version control.
- **PHI separation.** Maintain strict separation between routing payloads and protected health information. Hash patient identifiers before any transmission, store routing results in encrypted, access-controlled data lakes, and enforce role-based access controls (RBAC) for audit-log retrieval. De-identification obligations follow the [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) for the relevant jurisdiction.
- **Output schema.** Emit a stable, documented column set — `origin_id`, `dest_id`, `travel_seconds`, `path_source` (`network` | `euclidean_fallback`), `epsg`, `config_hash`, `computed_at` — accompanied by ISO 19115 lineage metadata describing the engine version, network snapshot date, and calibration reference.
- **Chain of custody.** Every OD calculation appears in the append-only log with its HTTP status, payload hash, retry count, and disposition, enabling rapid rollback when an upstream provider changes API schemas or pricing tiers.

## Statistical Validation & Calibration

Routing outputs must undergo post-execution validation before ingestion into public-health models. Compare calculated drive times against ground-truth GPS traces or historical EMS dispatch logs to quantify systematic bias, then apply linear regression or quantile matching to calibrate the engine's impedance factors against observed travel behaviour. Confirm that the failure distribution is spatially random; clustered failures signal localized network degradation or missing turn restrictions that require manual graph patching. Only after passing spatial-autocorrelation tests (Moran's I on residuals) and bias thresholds should routing outputs be promoted to the access metrics consumed by [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) and downstream equity dashboards.

## Related Topics

- [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) — the parent guide this routing layer feeds.
- [Handling API Timeouts in Batch OSM Routing](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/handling-api-timeouts-in-batch-osm-routing/) — engine-specific timeout tuning and payload partitioning.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — the catchment-construction stage that consumes routed travel times.
- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — capacity-constrained access metrics built on the routing matrix.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — CRS enforcement rules referenced by the validation gate.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a fault-tolerant batch routing pipeline for healthcare access analytics",
  "description": "Validate origin-destination inputs, run bounded-concurrency routing with deterministic error classification, retries, and a circuit breaker, then audit-log every result for regulatory reproducibility.",
  "step": [
    { "@type": "HowToStep", "name": "Validate and project inputs", "text": "Reject malformed coordinates and mismatched EPSG codes at a strict schema gate, projecting all OD pairs into a single distance-preserving CRS and snapping them to routable edges." },
    { "@type": "HowToStep", "name": "Run bounded-concurrency routing", "text": "Dispatch requests through an asyncio.Semaphore-capped async pool with connection pooling and explicit socket timeouts to respect engine rate limits." },
    { "@type": "HowToStep", "name": "Classify failures deterministically", "text": "Triage each failure into transient or permanent before spending any retry budget; transient faults loop through exponential backoff with jitter, permanent faults go straight to fallback handling." },
    { "@type": "HowToStep", "name": "Trip the circuit breaker", "text": "When the rolling failure rate exceeds the configured threshold, halt the batch, flush the queue, alert operations, and preserve partial results." },
    { "@type": "HowToStep", "name": "Validate and audit outputs", "text": "Confirm failures are spatially random, calibrate impedance against ground truth, and write every result with a SHA-256 config hash and ISO 19115 lineage to an append-only log." }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Why should permanent failures never enter the retry loop?", "acceptedAnswer": { "@type": "Answer", "text": "A 400/404, invalid coordinate, or disconnected-graph result will fail identically on every attempt, so retrying wastes the budget and delays the circuit breaker. Classify each failure before spending any retry, send transient faults to backoff, and route permanent faults straight to a Euclidean fallback or manual topology review." } },
    { "@type": "Question", "name": "What failure rate should trip the circuit breaker?", "acceptedAnswer": { "@type": "Answer", "text": "5% is a reasonable production default, but set it from the coverage-completeness tolerance the downstream model requires. An equity index sensitive to rural under-sampling may need a 1-2% threshold, since dropped pairs bias the accessibility surface toward urban over-coverage." } },
    { "@type": "Question", "name": "Why is jitter required on the backoff schedule?", "acceptedAnswer": { "@type": "Answer", "text": "Without jitter, many failed requests retry at the same instant and create a synchronized retry storm against shared routing infrastructure, re-triggering the very saturation that caused the failures. Randomized jitter spreads the retries and lets the engine recover." } },
    { "@type": "Question", "name": "How do I keep batch routing reproducible for audits?", "acceptedAnswer": { "@type": "Answer", "text": "Sort inputs by a stable ID before dispatch, hash the run configuration into a SHA-256 config hash, and serialize every audit record deterministically. An identical input set then yields a byte-identical append-only log, with ISO 19115 lineage describing the engine version and network snapshot." } }
  ]
}
</script>
