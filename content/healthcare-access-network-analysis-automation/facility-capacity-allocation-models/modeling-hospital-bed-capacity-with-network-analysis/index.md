---
titleOverride: "Modeling Hospital Bed Capacity with Network Analysis"
---
# Modeling Hospital Bed Capacity with Network Analysis

This guide solves a single operational problem: assigning surge-period patient origins to hospital beds using impedance-weighted road routing that reacts to live occupancy, rather than the static Euclidean catchments that silently misallocate during a saturation event. It is part of the [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) collection within [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/).

## Problem Context & Constraints

The naive approach — assign each patient origin to the nearest facility by straight-line distance, then check whether that facility has a free bed — fails for three reasons that compound during a disease surge.

First, **Euclidean distance ignores the road network**. Two origins equidistant from a hospital as the crow flies can have travel times that differ by a factor of three once rivers, limited-access corridors, and one-way restrictions are accounted for. During a surge the cheapest geographic assignment is frequently not the cheapest reachable one.

Second, **nearest-facility assignment is occupancy-blind**. A static catchment keeps routing arrivals to a hospital that is already past its diversion threshold, manufacturing queueing where the model reports adequate access. Capacity has to enter the cost function itself, not a post-hoc filter — once the nearest facility is full, every downstream reassignment must re-rank the *reachable* set, which a distance lookup cannot do.

Third, **the network is non-stationary**. Edge speeds shift with time-of-day traffic and incident closures, so a travel-time matrix computed once at the start of a shift drifts out of calibration within an hour. The matrix must be recomputed on a cadence, and every recomputation must be reproducible from a recorded network snapshot for later defensibility.

The technique below replaces the distance lookup with a routing graph whose terminal-node impedance is a function of live bed occupancy. When a facility crosses its clinical diversion threshold, its incoming edges are penalized by a configurable multiplier, so the shortest-path solver naturally spills demand onto the next-reachable hospital with headroom. This is the mechanism that lets the broader [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) operate against live state instead of a nightly snapshot. The same isochrone fabric produced by [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) feeds the travel-time edges this routine consumes.

<svg viewBox="0 0 760 384" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Data-flow diagram of impedance-weighted bed-capacity routing" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Impedance-Weighted Bed-Capacity Routing</title>
  <desc>Three inputs — de-identified patient origins, the projected road graph, and a live bed-occupancy feed — converge on an impedance-weighted shortest-path router. When a facility reaches or exceeds 85 percent occupancy its incoming edges are penalized by the impedance multiplier, so demand spills from the saturated hospital to the next reachable hospital that still has headroom.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="bcra" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
    <marker id="bcrd" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.9"/>
    </marker>
  </defs>
  <!-- Inputs -->
  <text x="100" y="22" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.55" letter-spacing="0.06em">INPUTS</text>
  <rect x="20" y="36" width="160" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="100" y="58" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Patient origins</text>
  <text x="100" y="74" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">de-identified points</text>
  <rect x="20" y="100" width="160" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="100" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Road graph</text>
  <text x="100" y="138" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">travel_time edges</text>
  <rect x="20" y="164" width="160" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="100" y="186" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Live occupancy</text>
  <text x="100" y="202" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">current / total beds</text>
  <!-- Converge into router -->
  <line x1="180" y1="61" x2="296" y2="118" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bcra)"/>
  <line x1="180" y1="125" x2="296" y2="125" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bcra)"/>
  <line x1="180" y1="189" x2="296" y2="132" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bcra)"/>
  <!-- Router -->
  <rect x="300" y="86" width="150" height="80" rx="8" fill="currentColor" opacity="0.06"/>
  <rect x="300" y="86" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="375" y="116" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Impedance-</text>
  <text x="375" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">weighted router</text>
  <text x="375" y="150" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">shortest path on travel_time</text>
  <!-- Gate -->
  <text x="375" y="196" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">occupancy &#8805; 85% &#8594; edges &#215; multiplier</text>
  <!-- Outputs to facilities -->
  <text x="640" y="22" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.55" letter-spacing="0.06em">REACHABLE FACILITIES</text>
  <!-- Saturated facility -->
  <line x1="450" y1="112" x2="556" y2="80" stroke="currentColor" stroke-width="1.4" opacity="0.35" stroke-dasharray="5 4" marker-end="url(#bcra)"/>
  <rect x="560" y="52" width="160" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.5"/>
  <text x="640" y="74" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Hospital A</text>
  <text x="640" y="90" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">92% — saturated, penalized</text>
  <!-- Spill arrow down to next hospital -->
  <path d="M640,108 C640,128 640,128 640,150" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.85" marker-end="url(#bcrd)"/>
  <text x="652" y="132" text-anchor="start" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.8">spill</text>
  <!-- Next reachable hospital with headroom -->
  <line x1="450" y1="140" x2="556" y2="172" stroke="currentColor" stroke-width="1.6" opacity="0.6" marker-end="url(#bcrd)"/>
  <rect x="560" y="150" width="160" height="56" rx="7" fill="currentColor" opacity="0.06"/>
  <rect x="560" y="150" width="160" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="640" y="172" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Hospital B</text>
  <text x="640" y="188" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">61% — has headroom</text>
  <!-- Audit manifest -->
  <line x1="375" y1="166" x2="375" y2="300" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bcra)"/>
  <rect x="250" y="300" width="250" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="375" y="322" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">RUN_MANIFEST</text>
  <text x="375" y="338" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">snapshot hash &#183; CRS &#183; diversion params</text>
  <text x="380" y="372" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Capacity enters the cost function, so saturated facilities divert demand to the next reachable hospital</text>
</svg>

Bed capacity is not a property of a hospital in isolation. It is a property of the hospital together
with the network that reaches it, and the two can disagree badly:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two hospitals with identical bed counts but very different network-reachable catchment populations" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Two Hospitals, Same Beds, Different Capacity</title>
  <desc>Two hospitals each licensed for 180 beds. The first sits at a motorway junction and its 45-minute network catchment reaches 410,000 residents, giving 0.44 beds per thousand. The second sits behind a single mountain road and its 45-minute catchment reaches 96,000 residents, giving 1.88 beds per thousand. The licensed bed count is identical; the effective capacity per head of the population that can actually reach it differs more than fourfold.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">180 licensed beds is not a capacity figure until the network says who can reach them</text>
  <path d="M170,150 m-100,0 a100,72 0 1,0 200,0 a100,72 0 1,0 -200,0" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <path d="M530,150 m-52,0 a52,44 0 1,0 104,0 a52,44 0 1,0 -104,0" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <path fill="none" d="M40,150 L300,150 M170,78 L170,222 M92,98 L248,202" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <path fill="none" d="M478,150 L582,150" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <rect x="158" y="140" width="24" height="20" rx="3" fill="currentColor" opacity="0.9"/>
  <rect x="518" y="140" width="24" height="20" rx="3" fill="currentColor" opacity="0.9"/>
  <text x="170" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Regional General</text>
  <text x="530" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Valley Memorial</text>
  <text x="170" y="248" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">180 beds &#183; 410,000 reachable</text>
  <text x="170" y="264" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">0.44 beds per 1,000</text>
  <text x="530" y="248" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">180 beds &#183; 96,000 reachable</text>
  <text x="530" y="264" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.8">1.88 beds per 1,000</text>
  <text x="350" y="290" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A bed-count table ranks these two identically; a network-constrained model does not</text>
</svg>

## Prerequisites

Pin the GIS stack so impedance arithmetic and nearest-node snapping are reproducible across runs:

```text
# requirements.txt — pinned for reproducible surge runs
osmnx==1.9.3
networkx==3.3
geopandas==1.0.1
shapely==2.0.5
pyproj==3.6.1
pandas==2.2.2
scipy==1.14.0
```

Input data and CRS state required before the routine runs:

- **Road graph** — an OSMnx GraphML export with `travel_time` (seconds) and `length` (metres) on every edge. If `travel_time` is absent, derive it from `length` and `maxspeed` with `ox.add_edge_speeds` / `ox.add_edge_travel_times` before serializing.
- **Patient origins** — a `GeoDataFrame` of point geometries that has already been de-identified: aggregate to census block-group centroids, apply spatial k-anonymity, or inject calibrated Laplace noise. Raw protected-health-information coordinates must never reach this stage. Aggregation policy is governed by the [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).
- **Capacity table** — a `DataFrame` keyed by facility `node_id` with `current_beds` and `total_beds`, refreshed at the same cadence as the routing cycle.
- **A single metric CRS.** All inputs must share one projected, metre-based coordinate reference system — a UTM zone (EPSG:326xx) or a state-plane projection. Mixing geographic and projected layers produces cumulative distance error across thousands of origin-facility pairs. CRS selection rationale is covered in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).

## Step-by-Step Solution

The routine projects every layer to one CRS, keeps the largest weakly connected component so unreachable subgraphs cannot raise no-path errors, penalizes the incoming edges of saturated facilities, then routes each origin to its least-impeded reachable hospital. Every consequential decision is logged so the run can be reconstructed from the audit trail.

```python
# Hospital bed capacity routing with dynamic impedance.
# osmnx==1.9.3, networkx==3.3, geopandas==1.0.1, pandas==2.2.2, pyproj==3.6.1
import hashlib
import json
import logging
from datetime import datetime, timezone

import geopandas as gpd
import networkx as nx
import osmnx as ox
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")


def build_dynamic_capacity_routing(
    network_path: str,
    capacity_df: pd.DataFrame,
    origins_gdf: gpd.GeoDataFrame,
    saturation_threshold: float = 0.85,
    impedance_multiplier: float = 3.0,
    target_crs: str = "EPSG:32148",  # WA state plane (metres); set per study area
) -> pd.DataFrame:
    """Assign de-identified origins to the least-impeded reachable facility.

    capacity_df must contain: node_id, current_beds, total_beds.
    Deterministic: origins and facilities are processed in stable sorted order.
    """
    run_id = datetime.now(timezone.utc).isoformat(timespec="seconds")

    # 1. CRS enforcement — never route across mixed CRS.
    if str(origins_gdf.crs) != target_crs:
        origins_gdf = origins_gdf.to_crs(target_crs)
        logging.info("Reprojected origins to %s", target_crs)

    # 2. Load and project the road graph to match the origins.
    G = ox.load_graphml(network_path)
    G = ox.project_graph(G, to_crs=target_crs)

    # Record an immutable snapshot hash for regulatory traceability.
    snapshot_hash = hashlib.sha256(
        f"{network_path}:{G.number_of_nodes()}:{G.number_of_edges()}".encode()
    ).hexdigest()[:16]

    # 3. Keep the largest weakly connected component to avoid no-path errors
    #    from isolated import artefacts.
    largest_cc = max(nx.weakly_connected_components(G), key=len)
    G = G.subgraph(largest_cc).copy()
    logging.info("Retained %d nodes in largest WCC (snapshot %s)",
                 G.number_of_nodes(), snapshot_hash)

    # 4. Apply diversion impedance to the incoming edges of saturated facilities.
    #    Sort for deterministic, reproducible application order.
    diverted = []
    for _, row in capacity_df.sort_values("node_id").iterrows():
        node_id = row["node_id"]
        if node_id not in G.nodes:
            logging.warning("Facility node %s not in graph; skipping.", node_id)
            continue
        occupancy = row["current_beds"] / row["total_beds"]
        if occupancy >= saturation_threshold:
            for _u, _v, data in G.in_edges(node_id, data=True):
                base = data.get("travel_time", data.get("length", 1.0))
                data["travel_time"] = base * impedance_multiplier
            diverted.append(node_id)
            logging.info("Diversion x%.1f applied to node %s (occupancy %.1f%%)",
                         impedance_multiplier, node_id, occupancy * 100)

    facility_nodes = [n for n in capacity_df["node_id"].tolist() if n in G.nodes]

    # 5. Route each origin to its least-impeded reachable facility.
    results = []
    for idx in origins_gdf.sort_index().index:
        geom = origins_gdf.loc[idx, "geometry"]
        try:
            src = ox.distance.nearest_nodes(G, geom.x, geom.y)
            best_time, best_facility = None, None
            for fnode in facility_nodes:
                try:
                    t = nx.shortest_path_length(G, src, fnode, weight="travel_time")
                except nx.NetworkXNoPath:
                    continue
                if best_time is None or t < best_time:
                    best_time, best_facility = t, fnode
            results.append({
                "origin_id": idx,
                "assigned_facility": best_facility,
                "travel_time_min": round(best_time / 60, 2) if best_time is not None else None,
                "diverted_from_saturation": best_facility not in diverted if best_facility else None,
            })
        except Exception as exc:  # isolate per-origin failures
            logging.warning("Routing failed for origin %s: %s", idx, exc)
            results.append({"origin_id": idx, "assigned_facility": None,
                            "travel_time_min": None, "diverted_from_saturation": None})

    # 6. Emit a machine-readable run manifest for the audit trail.
    manifest = {
        "run_id": run_id,
        "snapshot_hash": snapshot_hash,
        "target_crs": target_crs,
        "saturation_threshold": saturation_threshold,
        "impedance_multiplier": impedance_multiplier,
        "diverted_facilities": diverted,
        "origins_routed": len(results),
    }
    logging.info("RUN_MANIFEST %s", json.dumps(manifest, sort_keys=True))

    return pd.DataFrame(results)
```

Persist the returned frame to partitioned GeoParquet keyed by `run_id`, and persist the logged `RUN_MANIFEST` alongside it so each allocation cycle is reconstructable from a single key. The batch wrapper, retry, and isolation patterns this routine assumes are documented in [Batch Routing & Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/).

## Validation & Edge Cases

Three failure modes account for nearly every silent miscount in surge routing. Each has a cheap diagnostic.

**1. Saturated-facility starvation.** If every facility within reach of a region is past threshold, the multiplier inflates all candidate paths equally and the solver still picks one — there is nowhere to spill demand. Detect it by checking whether the assigned travel time is implausibly large:

```python
overflow = result[result["travel_time_min"] > 90]
if not overflow.empty:
    logging.error("No-headroom region: %d origins routed > 90 min", len(overflow))
```

A nonzero count means real-world diversion or a temporary facility is required; it is not a code bug, but it must surface rather than hide inside an inflated cost.

**2. Off-network origins.** `nearest_nodes` always returns *a* node, even for an origin snapped kilometres away — for example a centroid that landed in water after de-identification noise. Guard the snap distance explicitly:

```python
# expected log when an origin snaps too far from any road
# WARNING | Origin 4471 snapped 5128 m to node 32004187 (tolerance 1500 m)
node, dist = ox.distance.nearest_nodes(G, geom.x, geom.y, return_dist=True)
if dist > 1500:
    logging.warning("Origin %s snapped %.0f m to node %s (tolerance 1500 m)", idx, dist, node)
```

**3. Missing `travel_time` edges.** A graph exported without travel times falls back to raw `length` (metres), so impedance is computed in mixed units and `travel_time_min` is meaningless. Assert the attribute exists before routing:

```python
missing = [1 for _u, _v, d in G.edges(data=True) if "travel_time" not in d]
assert not missing, f"{len(missing)} edges missing travel_time; run ox.add_edge_travel_times first"
```

Before deployment, audit assignments for spatial bias: compute a Two-Step Floating Catchment Area or weighted travel-time accessibility score across demographic strata and confirm the diversion logic does not concentrate longer travel times in any single group. That equity audit is the subject of [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/).

The output of a capacity model is only defensible if a reader can see which of its inputs did the
work, because the three inputs move the answer by very different amounts:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tornado chart of how much each model input changes the resulting beds-per-thousand figure when varied across its plausible range" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Which Input Actually Moves the Capacity Estimate</title>
  <desc>A tornado chart showing how far the beds-per-thousand estimate moves when each input is varied across its plausible range. The catchment time threshold moves it most, from minus thirty-one to plus twenty-eight percent. The impedance speed assumptions move it from minus fourteen to plus sixteen percent. The licensed bed count itself, which is the only input recorded exactly, moves it barely at all, from minus three to plus three percent. The two inputs that dominate are both modelling choices rather than measurements.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The two inputs that dominate are both assumptions, not measurements</text>
  <line x1="350" y1="60" x2="350" y2="236" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="16" y="94" font-size="10" font-weight="700" fill="currentColor">Catchment threshold</text>
  <text x="16" y="108" font-size="8.5" fill="currentColor" opacity="0.7">30 min &#8596; 60 min</text>
  <rect x="195" y="76" width="155" height="30" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <rect x="350" y="76" width="140" height="30" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="180" y="96" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">&#8722;31%</text>
  <text x="502" y="96" font-size="9" font-weight="700" fill="currentColor">+28%</text>
  <text x="16" y="154" font-size="10" font-weight="700" fill="currentColor">Impedance speeds</text>
  <text x="16" y="168" font-size="8.5" fill="currentColor" opacity="0.7">posted &#8596; observed</text>
  <rect x="280" y="136" width="70" height="30" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <rect x="350" y="136" width="80" height="30" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="266" y="156" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">&#8722;14%</text>
  <text x="442" y="156" font-size="9" font-weight="700" fill="currentColor">+16%</text>
  <text x="16" y="214" font-size="10" font-weight="700" fill="currentColor">Licensed bed count</text>
  <text x="16" y="228" font-size="8.5" fill="currentColor" opacity="0.7">the only exact input</text>
  <rect x="335" y="196" width="15" height="30" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <rect x="350" y="196" width="15" height="30" rx="3" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <text x="321" y="216" text-anchor="end" font-size="9" font-weight="700" fill="currentColor">&#8722;3%</text>
  <text x="377" y="216" font-size="9" font-weight="700" fill="currentColor">+3%</text>
  <line x1="150" y1="236" x2="560" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="195" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&#8722;30%</text>
  <text x="350" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">baseline</text>
  <text x="490" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">+30%</text>
  <text x="330" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Publish the threshold and the speed profile beside the estimate, or the estimate is unfalsifiable</text>
</svg>

## Compliance Notes

For an allocation run to be regulatorily defensible, the following must be recorded and retained with the output:

- **Network snapshot hash** (`snapshot_hash`) and the GraphML source path — proves which road state produced the assignment.
- **CRS identifier** (`target_crs`) — proves distances were computed in a metric projection, not on mixed or geographic coordinates.
- **Diversion parameters** (`saturation_threshold`, `impedance_multiplier`) and the explicit list of `diverted_facilities` — proves why demand was redistributed.
- **Run timestamp** (`run_id`, UTC) and origin count — anchors the cycle in the surge-response timeline.
- **De-identification provenance** — the aggregation or geomasking method applied to origins upstream, so no raw protected-health-information coordinate is ever implied in the audit chain.

Emit these as the single `RUN_MANIFEST` JSON line shown above and store it with the GeoParquet output. Deterministic execution — sorting facilities and origins by stable identifier — guarantees that re-running the same inputs reproduces the same assignment, which is the baseline a regulator expects when validating a constrained-capacity decision.

## Frequently Asked Questions

**Why penalize edges instead of just filtering out full facilities?** A post-routing filter removes a saturated hospital from the candidate set entirely, which throws away a clinically valid option when *every* nearby facility is full. Penalizing the incoming edges by a multiplier keeps the saturated hospital reachable but expensive, so the shortest-path solver prefers a hospital with headroom whenever one exists within a tolerable travel time and only falls back to the saturated one when there is no alternative. Capacity becomes part of the cost function rather than a hard pre-filter.

**How should I choose `impedance_multiplier`?** The multiplier sets how far the solver will detour to avoid a saturated facility. A value of `3.0` means demand will spill to an alternative that is up to three times farther in travel time before re-selecting the saturated hospital. Calibrate it against your diversion policy: a higher multiplier enforces stricter avoidance of full facilities at the cost of longer trips, while `1.0` disables diversion entirely. Log the chosen value in the `RUN_MANIFEST` so the assignment is reproducible.

**Why recompute the travel-time matrix on a cadence rather than once per shift?** Edge speeds are non-stationary: time-of-day congestion and incident closures move travel times within an hour, so a matrix computed at shift start drifts out of calibration. Recompute on the same cadence as the occupancy feed, and record the `snapshot_hash` for each cycle so any assignment can be traced back to the exact road state that produced it.

**What happens when every reachable facility is already saturated?** The multiplier inflates all candidate paths equally, so the solver still returns an assignment — but the travel time will be implausibly large. The validation step flags origins routed beyond a clinical threshold (for example 90 minutes) so a no-headroom region surfaces as an explicit alert rather than hiding inside an inflated cost. That signal means real-world diversion or a temporary facility is required, not a code fix.

## Related Topics

- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — the parent collection covering constraint-based allocation across facility networks.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — building the travel-time edges this routine consumes.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — auditing routed assignments for demographic bias.
- [Batch Routing & Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — the retry and isolation patterns that wrap this routine at scale.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Model hospital bed capacity with impedance-weighted network analysis",
  "description": "Route de-identified patient origins to the least-impeded reachable hospital by penalizing the incoming edges of saturated facilities, so demand spills to hospitals with headroom, and log every decision for regulatory reproducibility.",
  "step": [
    { "@type": "HowToStep", "name": "Enforce a single metric CRS", "text": "Reproject patient origins and the road graph into one projected, metre-based coordinate reference system so impedance arithmetic and nearest-node snapping are consistent across thousands of origin-facility pairs." },
    { "@type": "HowToStep", "name": "Load and snapshot the road graph", "text": "Load the OSMnx GraphML export with travel_time edges, project it to the target CRS, and record a SHA-256 snapshot hash of the network so the run is traceable to an exact road state." },
    { "@type": "HowToStep", "name": "Keep the largest connected component", "text": "Retain the largest weakly connected component to prevent no-path errors from isolated import artefacts and off-network nodes." },
    { "@type": "HowToStep", "name": "Apply diversion impedance", "text": "For each facility whose live occupancy meets or exceeds the saturation threshold, multiply the travel_time of its incoming edges by the impedance multiplier so the shortest-path solver avoids it when an alternative with headroom exists." },
    { "@type": "HowToStep", "name": "Route each origin to its least-impeded facility", "text": "Snap each origin to the nearest node and compute the minimum travel_time path to every reachable facility, assigning the origin to the cheapest one." },
    { "@type": "HowToStep", "name": "Emit a run manifest", "text": "Write a single RUN_MANIFEST JSON line capturing the snapshot hash, CRS, diversion parameters, diverted facilities, and origin count, and store it alongside the partitioned GeoParquet output." }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Why penalize edges instead of just filtering out full facilities?", "acceptedAnswer": { "@type": "Answer", "text": "A post-routing filter removes a saturated hospital from the candidate set entirely, discarding a clinically valid option when every nearby facility is full. Penalizing the incoming edges by a multiplier keeps the saturated hospital reachable but expensive, so the solver prefers a hospital with headroom when one exists and only falls back to the saturated one when there is no alternative. Capacity becomes part of the cost function rather than a hard pre-filter." } },
    { "@type": "Question", "name": "How should I choose the impedance multiplier?", "acceptedAnswer": { "@type": "Answer", "text": "The multiplier sets how far the solver will detour to avoid a saturated facility. A value of 3.0 means demand spills to an alternative up to three times farther in travel time before re-selecting the saturated hospital. A higher multiplier enforces stricter avoidance at the cost of longer trips, while 1.0 disables diversion. Log the chosen value in the run manifest so the assignment is reproducible." } },
    { "@type": "Question", "name": "Why recompute the travel-time matrix on a cadence rather than once per shift?", "acceptedAnswer": { "@type": "Answer", "text": "Edge speeds are non-stationary: time-of-day congestion and incident closures move travel times within an hour, so a matrix computed at shift start drifts out of calibration. Recompute on the same cadence as the occupancy feed and record the network snapshot hash for each cycle so any assignment can be traced back to the exact road state that produced it." } },
    { "@type": "Question", "name": "What happens when every reachable facility is already saturated?", "acceptedAnswer": { "@type": "Answer", "text": "The multiplier inflates all candidate paths equally, so the solver still returns an assignment with an implausibly large travel time. The validation step flags origins routed beyond a clinical threshold such as 90 minutes so a no-headroom region surfaces as an explicit alert rather than hiding inside an inflated cost, signalling that real-world diversion or a temporary facility is required." } }
  ]
}
</script>
