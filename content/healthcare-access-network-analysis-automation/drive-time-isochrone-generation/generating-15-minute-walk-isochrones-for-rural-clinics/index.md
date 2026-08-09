---
titleOverride: "15-Minute Walk Isochrones for Rural Clinics in Python"
---
# Generating 15-Minute Walk Isochrones for Rural Clinics

This guide solves one narrow but recurring problem: producing defensible 15-minute pedestrian service areas around rural clinics when the underlying walk network is sparse, fragmented, and unevenly tagged. It is part of [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/), within [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/).

## Problem Context & Constraints

The naive approach — pull a `network_type="walk"` graph, assume a uniform 5.0 km/h pace, and buffer reachable nodes — works acceptably in dense urban grids and fails predictably in rural jurisdictions. Three constraints break the default:

1. **Topological fragmentation.** OpenStreetMap (OSM) extracts in rural areas often omit explicit `footway` tags, routing pedestrians onto `highway=track`, `unclassified`, or `service` corridors. The walk graph splinters into many weakly connected components, so a clinic snapped to a 4-node stub returns a near-empty isochrone while the real reachable area sits in a neighbouring component.
2. **Heterogeneous edge friction.** A single 5.0 km/h baseline overestimates the population reachable on foot. Unpaved surfaces, drainage ditches, and elevation gradients depress actual walking velocity, and a fixed pace silently inflates accessible-population counts in exactly the terrain where access is hardest.
3. **Geographic-coordinate distance drift.** Summing edge `length` in WGS84 degrees produces nonsense thresholds. Distance and time math is only valid after projecting to a meter-based CRS — the same projection discipline enforced when you [align WGS84 and UTM for county health data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) before any distance calculation, drawn from the broader [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) method set.

The pipeline below addresses all three with explicit graph validation, terrain-adjusted friction weighting, deterministic node snapping, and audit-ready serialization for county-level clinic inventories.

<svg viewBox="0 0 940 286" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rural 15-minute walk isochrone pipeline, from boundary and clinic inputs through graph acquisition, projection, friction weighting, snapping, Dijkstra routing, convex-hull polygons, to GeoParquet output, with the friction and snap stages flagged as failure-prone gates" style="width:100%;max-width:940px;display:block;margin:1.5rem auto">
  <title>Rural Walk-Isochrone Pipeline with Failure-Prone Gates</title>
  <desc>Data flows left to right across two rows of stages. Inputs (jurisdiction boundary and clinic points) feed: acquire walk graph, project to UTM, apply rural friction with surface and incline penalties, snap and validate clinics, single-source Dijkstra at 900 seconds, convex-hull polygon, and GeoParquet output. The friction-weighting and snap-and-validate stages are marked with dashed outlines as the two failure-prone gates where rural networks most often break.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="iso-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- Inputs -->
  <rect x="8" y="44" width="150" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="83" y="68" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">boundary_gdf</text>
  <rect x="8" y="98" width="150" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="83" y="122" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">clinics_gdf</text>
  <text x="83" y="30" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">Inputs</text>
  <!-- Row 1 stages -->
  <rect x="196" y="44" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="269" y="74" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Acquire Graph</text>
  <text x="269" y="92" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">network_type="walk"</text>
  <text x="269" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">custom_filter</text>
  <rect x="380" y="44" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="453" y="74" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Project to UTM</text>
  <text x="453" y="92" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">metric CRS before</text>
  <text x="453" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">any length math</text>
  <!-- Gate 1: friction -->
  <rect x="564" y="44" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3" opacity="0.85"/>
  <text x="637" y="70" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Rural Friction</text>
  <text x="637" y="87" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">surface ×0.85</text>
  <text x="637" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">incline ×0.75</text>
  <text x="637" y="115" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.6">GATE</text>
  <!-- Gate 2: snap -->
  <rect x="748" y="44" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3" opacity="0.85"/>
  <text x="821" y="70" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Snap + Validate</text>
  <text x="821" y="87" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">nearest node,</text>
  <text x="821" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">500m radius, CCs</text>
  <text x="821" y="115" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.6">GATE</text>
  <!-- Row 1 arrows -->
  <line x1="158" y1="64" x2="194" y2="64" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="158" y1="118" x2="178" y2="118" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M178,118 L178,83 L194,83" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="342" y1="83" x2="378" y2="83" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="526" y1="83" x2="562" y2="83" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="710" y1="83" x2="746" y2="83" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <!-- Connector down to row 2 -->
  <path d="M821,122 L821,150 L453,150 L453,178" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <!-- Row 2 stages -->
  <rect x="196" y="178" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="269" y="208" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Dijkstra 900s</text>
  <text x="269" y="226" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">single-source</text>
  <text x="269" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">reachable frontier</text>
  <rect x="380" y="178" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="453" y="208" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Convex Hull</text>
  <text x="453" y="226" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">wrap reachable</text>
  <text x="453" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">nodes (&#8805;3)</text>
  <rect x="564" y="178" width="146" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="637" y="208" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">GeoParquet</text>
  <text x="637" y="226" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">clinic_id, geometry,</text>
  <text x="637" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">threshold_sec</text>
  <!-- Row 2 arrows -->
  <line x1="342" y1="217" x2="378" y2="217" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="526" y1="217" x2="562" y2="217" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <line x1="712" y1="217" x2="756" y2="217" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#iso-arr)"/>
  <text x="826" y="213" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">audit-ready</text>
  <text x="826" y="227" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">output</text>
  <text x="470" y="276" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Dashed stages are the failure-prone gates where sparse rural walk networks break</text>
</svg>

## Prerequisites

Pin the GIS stack so isochrone geometries are reproducible across agency machines:

```python
# requirements (pinned):
#   osmnx==1.9.3
#   networkx==3.2.1
#   geopandas==0.14.4
#   shapely==2.0.4
#   pyproj==3.6.1
#   pyarrow==15.0.2   # GeoParquet writer
```

Input requirements:

- **`boundary_gdf`** — a single-row (or dissolvable) `GeoDataFrame` of the study jurisdiction, with a defined CRS. Used both to bound the OSM query and as the canonical output CRS.
- **`clinics_gdf`** — point geometries with a stable `clinic_id` column. A stable identifier is mandatory for deterministic, auditable output ordering.
- A meter-based projected CRS (local UTM zone or state plane) is selected automatically by `osmnx`; do not run any of the routing steps in geographic coordinates.

## Step-by-Step Solution

### 1. Network acquisition and metric projection

Querying via `osmnx` requires explicit filter expansion to capture viable rural pedestrian corridors while excluding high-speed vehicular routes. Projection to a metric CRS happens immediately, before any edge-length is consumed.

```python
import osmnx as ox
import networkx as nx
import geopandas as gpd
from shapely.geometry import Point
import logging

# Deterministic caching; route OSMnx output through Python logging
ox.settings.use_cache = True
ox.settings.log_console = False

def acquire_rural_walk_graph(boundary_gdf: gpd.GeoDataFrame) -> nx.MultiDiGraph:
    boundary_geom = (
        boundary_gdf.union_all() if hasattr(boundary_gdf, "union_all")
        else boundary_gdf.unary_union
    )
    G = ox.graph_from_polygon(
        boundary_geom,
        network_type="walk",
        custom_filter='["highway"~"footway|path|track|unclassified|residential|service|pedestrian"]',
    )
    # Immediate projection to a local metric CRS is mandatory for distance/time math.
    # Operating in WGS84 accumulates distortion during edge-length summation and
    # invalidates the 15-minute threshold.
    G_proj = ox.project_graph(G)
    return G_proj
```

Refer to the [OSMnx documentation](https://osmnx.readthedocs.io/en/stable/) for the projection and coordinate-transformation contract.

### 2. Terrain-adjusted friction weighting

Friction is applied at the edge level, before any routing computation, producing a `travel_time_sec` attribute that `networkx` consumes directly. Penalties are conservative by design, biasing toward *under*-counting reachable population in degraded terrain.

<svg viewBox="0 0 940 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Per-edge friction decision tree: each walk edge starts at a 5.0 km/h base pace, branches on surface and incline tests that each multiply the pace (surface x0.85, incline x0.75), and the compounded effective pace plus edge length yields travel_time_sec" style="width:100%;max-width:940px;display:block;margin:1.5rem auto">
  <title>Per-Edge Friction Decision Tree</title>
  <desc>For every walk edge the pace starts at the 5.0 km/h base. A surface test asks whether the surface is unpaved, gravel, dirt, or earth, or the tracktype is grade3 or grade4: if yes the pace is multiplied by 0.85, otherwise it is unchanged. An incline test then asks whether the absolute incline exceeds 0.08: if yes the pace is multiplied by a further 0.75, otherwise unchanged. The penalties compound, so a degraded uphill edge runs at 5.0 times 0.85 times 0.75, which is about 3.19 km/h, and the effective pace divided into the edge length in meters gives travel_time_sec, the weight Dijkstra consumes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="fric-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- Base node -->
  <rect x="32" y="150" width="150" height="58" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="107" y="174" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Edge base pace</text>
  <text x="107" y="192" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.78">5.0 km/h</text>
  <!-- Surface test (diamond) -->
  <polygon points="320,179 392,143 464,179 392,215" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="392" y="171" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">surface test</text>
  <text x="392" y="184" text-anchor="middle" font-size="8" fill="currentColor" opacity="0.72">unpaved/gravel/dirt</text>
  <text x="392" y="195" text-anchor="middle" font-size="8" fill="currentColor" opacity="0.72">or tracktype grade3/4?</text>
  <!-- Surface yes: penalty -->
  <rect x="332" y="44" width="120" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="392" y="64" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">x 0.85</text>
  <text x="392" y="80" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.72">surface penalty</text>
  <!-- Incline test (diamond) -->
  <polygon points="560,179 632,143 704,179 632,215" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="632" y="174" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">incline test</text>
  <text x="632" y="187" text-anchor="middle" font-size="8" fill="currentColor" opacity="0.72">|incline| &gt; 0.08?</text>
  <!-- Incline yes: penalty -->
  <rect x="572" y="44" width="120" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="632" y="64" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">x 0.75</text>
  <text x="632" y="80" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.72">incline penalty</text>
  <!-- Output -->
  <rect x="772" y="146" width="150" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="847" y="168" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">travel_time_sec</text>
  <text x="847" y="185" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.72">length_m ÷</text>
  <text x="847" y="197" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.72">effective pace (m/s)</text>
  <!-- Arrows: base -> surface -->
  <line x1="182" y1="179" x2="318" y2="179" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#fric-arr)"/>
  <!-- surface yes (up) -->
  <path d="M392,143 L392,94" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#fric-arr)"/>
  <text x="403" y="120" text-anchor="start" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">yes</text>
  <!-- surface penalty rejoins toward incline -->
  <path d="M452,68 L500,68 L500,179 L558,179" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#fric-arr)"/>
  <!-- surface no (straight through) -->
  <line x1="464" y1="179" x2="558" y2="179" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="4 3" marker-end="url(#fric-arr)"/>
  <text x="511" y="172" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no</text>
  <!-- incline yes (up) -->
  <path d="M632,143 L632,94" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#fric-arr)"/>
  <text x="643" y="120" text-anchor="start" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">yes</text>
  <!-- incline penalty rejoins toward output -->
  <path d="M692,68 L740,68 L740,179 L770,179" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#fric-arr)"/>
  <!-- incline no (straight to output) -->
  <line x1="704" y1="179" x2="770" y2="179" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="4 3" marker-end="url(#fric-arr)"/>
  <text x="737" y="172" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no</text>
  <!-- Worst-case annotation -->
  <text x="470" y="266" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">Penalties compound. A degraded uphill edge: 5.0 × 0.85 × 0.75 ≈ 3.19 km/h.</text>
  <text x="470" y="284" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">Penalties never raise pace, so reachable population is biased toward under-counting.</text>
  <text x="470" y="320" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Friction lives on the edge weight, not the 900-second policy threshold</text>
</svg>


```python
def apply_rural_friction(G: nx.MultiDiGraph) -> nx.MultiDiGraph:
    for u, v, key, data in G.edges(data=True, keys=True):
        base_speed_kmh = 5.0

        surface = data.get("surface", "paved")
        if isinstance(surface, str):
            surface = surface.lower()

        track_type = data.get("tracktype", "")
        if isinstance(track_type, str):
            track_type = track_type.lower()

        incline = data.get("incline", 0.0)
        try:
            incline = float(incline)
        except (ValueError, TypeError):
            incline = 0.0

        # Surface degradation penalty
        if surface in ("unpaved", "gravel", "dirt", "earth") or "grade3" in track_type or "grade4" in track_type:
            base_speed_kmh *= 0.85

        # Elevation gradient penalty (Tobler's hiking function approximation)
        if abs(incline) > 0.08:
            base_speed_kmh *= 0.75

        length_m = data.get("length", 0.0)
        speed_ms = base_speed_kmh * 1000 / 3600
        data["travel_time_sec"] = length_m / speed_ms if speed_ms > 0 else float("inf")

    return G
```

### 3. Topology validation and clinic node snapping

Disconnected components and isolated clinic coordinates are the primary failure vectors in rural isochrone generation; unvalidated inputs trigger `NetworkXNoPath` during batch execution. Snapping is deterministic, distances are logged, and clinics outside the fallback radius are flagged rather than silently dropped.

```python
def validate_and_snap_clinics(
    G: nx.MultiDiGraph,
    clinics_gdf: gpd.GeoDataFrame,
    max_snap_m: float = 500.0,
) -> dict:
    snapped_nodes = {}
    logging.info("Validating clinic network connectivity...")

    # Align clinics with the projected graph CRS so snap distances are in meters
    graph_crs = G.graph.get("crs", None)
    if graph_crs:
        clinics_gdf = clinics_gdf.to_crs(graph_crs)

    # Deterministic iteration order by stable clinic_id for audit reproducibility
    clinics_gdf = clinics_gdf.sort_values("clinic_id")

    for idx, row in clinics_gdf.iterrows():
        clinic_id = row.get("clinic_id", idx)
        clinic_x, clinic_y = row.geometry.x, row.geometry.y

        nearest_node = ox.distance.nearest_nodes(G, clinic_x, clinic_y, return_dist=False)
        node_data = G.nodes[nearest_node]
        dist_to_node = ((clinic_x - node_data["x"]) ** 2 + (clinic_y - node_data["y"]) ** 2) ** 0.5

        if dist_to_node > max_snap_m:
            logging.warning(
                f"Clinic {clinic_id} exceeds {max_snap_m}m snap radius "
                f"({dist_to_node:.1f}m). Flagged for manual review."
            )
            continue

        snapped_nodes[clinic_id] = nearest_node

    components = list(nx.weakly_connected_components(G))
    largest_cc = max(components, key=len)
    logging.info(f"Graph: {len(components)} components. Largest CC: {len(largest_cc)} nodes.")

    return snapped_nodes
```

### 4. Isochrone computation and polygon construction

With validated nodes and calibrated weights, the 15-minute (900-second) service area is a single-source shortest-path frontier. Reachable nodes are wrapped in a convex hull as a conservative, batch-efficient approximation.

```python
def generate_walk_isochrones(
    G: nx.MultiDiGraph,
    snapped_nodes: dict,
    threshold_sec: float = 900.0,
) -> gpd.GeoDataFrame:
    isochrones = []
    graph_crs = G.graph.get("crs", None)

    for clinic_id, source_node in snapped_nodes.items():
        reachable_lengths = nx.single_source_dijkstra_path_length(
            G, source_node, weight="travel_time_sec", cutoff=threshold_sec
        )
        reachable_nodes = set(reachable_lengths.keys())

        if not reachable_nodes:
            logging.warning(f"No reachable nodes for clinic {clinic_id} within {threshold_sec}s.")
            continue

        coords = [(G.nodes[n]["x"], G.nodes[n]["y"]) for n in reachable_nodes]
        if len(coords) < 3:
            logging.warning(f"Clinic {clinic_id} reached <3 nodes; cannot form a polygon.")
            continue

        poly = gpd.GeoSeries([Point(c) for c in coords]).union_all().convex_hull
        isochrones.append(
            {"clinic_id": clinic_id, "geometry": poly, "threshold_sec": threshold_sec}
        )

    if not isochrones:
        return gpd.GeoDataFrame(
            {"clinic_id": [], "geometry": [], "threshold_sec": []}, crs=graph_crs
        )

    return gpd.GeoDataFrame(isochrones, crs=graph_crs)
```

The convex hull suits county-scale health-equity assessments. For higher precision, swap the hull for alpha shapes or network-constrained buffering — both increase per-clinic runtime substantially in batch workflows.

### 5. Batch wrapper and audit logging

The wrapper enforces CRS consistency, captures routing failures without aborting the inventory, and serializes audit-ready GeoParquet.

```python
def run_rural_isochrone_pipeline(
    boundary_gdf: gpd.GeoDataFrame,
    clinics_gdf: gpd.GeoDataFrame,
    output_path: str,
):
    logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")

    try:
        G = acquire_rural_walk_graph(boundary_gdf)
        G = apply_rural_friction(G)
        snapped = validate_and_snap_clinics(G, clinics_gdf)
        isochrones_gdf = generate_walk_isochrones(G, snapped)

        # Enforce output CRS alignment with the input boundary
        if isochrones_gdf.crs and boundary_gdf.crs and isochrones_gdf.crs != boundary_gdf.crs:
            isochrones_gdf = isochrones_gdf.to_crs(boundary_gdf.crs)

        # GeoParquet (geopandas >= 0.12 + pyarrow)
        isochrones_gdf.to_parquet(output_path, compression="snappy")
        logging.info(
            f"Pipeline complete. {len(isochrones_gdf)} isochrones exported to {output_path}"
        )

    except Exception as e:
        logging.error(f"Pipeline aborted: {e}", exc_info=True)
        raise
```

## Validation & Edge Cases

Three failure modes account for nearly every bad rural isochrone. Each surfaces in the structured log, so QA can triage from the log file alone.

**1. Component fragmentation — a clinic returns a tiny or empty isochrone.** When the largest connected component holds a small fraction of total nodes, clinics snapped to isolated stubs reach almost nothing. Watch the component summary line:

```
2026-06-25 09:14:02 | INFO | Graph: 47 components. Largest CC: 311 nodes.
2026-06-25 09:14:03 | WARNING | No reachable nodes for clinic RC-0188 within 900.0s.
```

A high component count relative to node count signals a missing or mistagged corridor in OSM. Diagnose with a per-component node count and confirm the clinic sits in the largest component:

```python
sizes = sorted((len(c) for c in nx.weakly_connected_components(G)), reverse=True)
logging.info(f"Top-5 component sizes: {sizes[:5]} of {G.number_of_nodes()} nodes")
```

If fragmentation is an OSM artifact rather than real impassability, extend the `custom_filter` or stitch components with a short snapping tolerance before routing.

**2. Snap radius exceeded — clinic excluded.** A clinic more than `max_snap_m` from any node is flagged, not dropped silently:

```
2026-06-25 09:14:02 | WARNING | Clinic RC-0204 exceeds
    500.0m snap radius (842.6m). Flagged for review.
```

Seeing many of these warnings together usually means the clinic coordinates and the graph are in mismatched units or CRS — verify `clinics_gdf.crs` and that the projected graph CRS reports meters.

**3. Degenerate polygon — fewer than three reachable nodes.** Clinics on dead-end spurs reach one or two nodes and cannot form a hull; these emit a warning and are skipped rather than crashing the batch. Persistent cases indicate the clinic should be re-snapped to the nearest through-corridor.

The polygon-building step is where two reasonable-looking choices produce very different clinics'
catchments from the identical reachable node set:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same reachable nodes wrapped by a convex hull, an alpha shape, and a buffered network trace" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Ways to Turn Reachable Nodes Into a Polygon</title>
  <desc>Three panels showing the same scatter of reachable street nodes around a clinic. The convex hull wraps them in a single taut outline that also encloses a large area with no streets in it. The alpha shape follows the concave outline of the reachable set and excludes the empty interior. The buffered network trace draws a corridor around the reachable edges themselves and is the most conservative, covering only land within a short walk of a real street.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same reachable nodes, three defensible polygons</text>
  <text x="118" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">convex hull</text>
  <text x="350" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">alpha shape</text>
  <text x="582" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">buffered network</text>
  <path d="M60,110 L128,74 L188,116 L182,192 L104,214 L54,168 Z" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <path d="M292,110 L360,74 L420,116 L414,192 L336,214 L286,168 L322,150 L302,124 Z" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <path d="M524,140 L556,96 L604,110 L640,146 L618,186 L570,198 L540,176 Z" fill="none" stroke="currentColor" stroke-width="14" opacity="0.14" stroke-linejoin="round"/>
  <path d="M524,140 L556,96 L604,110 L640,146 L618,186 L570,198 L540,176 Z" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <circle cx="60" cy="110" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="128" cy="74" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="188" cy="116" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="182" cy="192" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="104" cy="214" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="54" cy="168" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="90" cy="150" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="140" cy="132" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="150" cy="178" r="2.8" fill="currentColor" opacity="0.85"/>
  <circle cx="292" cy="110" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="360" cy="74" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="420" cy="116" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="414" cy="192" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="336" cy="214" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="286" cy="168" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="322" cy="150" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="372" cy="132" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="382" cy="178" r="2.8" fill="currentColor" opacity="0.85"/>
  <circle cx="524" cy="140" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="556" cy="96" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="604" cy="110" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="640" cy="146" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="618" cy="186" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="570" cy="198" r="2.8" fill="currentColor" opacity="0.85"/><circle cx="540" cy="176" r="2.8" fill="currentColor" opacity="0.85"/>
  <text x="118" y="244" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">4.1 km&#178; &#183; over-counts</text>
  <text x="350" y="244" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2.8 km&#178; &#183; follows the reach</text>
  <text x="582" y="244" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1.9 km&#178; &#183; most conservative</text>
  <text x="118" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">encloses land with no streets</text>
  <text x="350" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">alpha must be justified</text>
  <text x="582" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">buffer width must be justified</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A 2&#215; difference in served area from a choice that is never mentioned in the method section</text>
</svg>

## Compliance Notes

For regulatory defensibility, the following must be captured in the run log or output schema so any isochrone can be reconstructed and defended:

- **Parameters:** `threshold_sec` (900), `max_snap_m`, the friction penalty factors (0.85 surface, 0.75 incline), and the resolved projected CRS / EPSG code.
- **Determinism:** clinics are processed in stable `clinic_id` order, and `ox.settings.use_cache = True` pins the OSM extract for a given run — record the cache timestamp or the OSM extract date alongside outputs.
- **Transparency over silent loss:** every excluded clinic (snap radius, no reachable nodes, degenerate polygon) is logged with its `clinic_id`. Excluding clinics silently would bias downstream access metrics; the warnings are the audit trail.
- **Output schema:** GeoParquet columns `clinic_id`, `geometry`, `threshold_sec`, serialized in the input boundary CRS so the isochrones overlay cleanly on the source jurisdiction.

These outputs feed directly into downstream [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) modules for disparity mapping and resource-allocation modeling — for example, the pedestrian catchments produced here become a supply-side service area inside a [Two-Step Floating Catchment Area index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/).

## FAQ

### Why a convex hull instead of buffering the reachable nodes?

A convex hull wraps the reachable frontier in a single deterministic polygon with no tunable radius, which is exactly what a batch county-level run needs: it is fast, parameter-free, and conservative. Buffering individual nodes reintroduces a distance parameter and can fuse or over-extend the area across gaps the network does not actually connect. When you need the polygon to hug the network rather than over-claim, swap the hull for alpha shapes or network-constrained buffering and accept the higher per-clinic runtime.

### Why penalize speed instead of just shrinking the time threshold?

The 900-second threshold is the policy definition of a "15-minute walk" and must stay fixed for the result to be comparable and defensible across jurisdictions. Terrain difficulty is a property of the *edges*, not of the policy, so it belongs in the per-edge `travel_time_sec`. Applying the 0.85 surface and 0.75 incline penalties at the edge level lets a paved corridor and an unpaved grade-4 track both be measured against the same 900-second budget while reaching different distances.

### A clinic returns an empty isochrone but sits on a visible footpath — what happened?

Almost always topological fragmentation: the clinic snapped to a small connected component that is severed from the corridor you can see on the map, usually because of a missing or mistagged `highway` segment in the OpenStreetMap extract. Confirm with the per-component node-count diagnostic, check that the clinic node is inside the largest component, and either extend the `custom_filter` or stitch the components with a short snapping tolerance before re-routing.

### Do I have to project the graph, or can I route in WGS84 degrees?

You must project. Summing edge `length` in WGS84 degrees mixes units and distorts distance with latitude, which silently invalidates the 900-second threshold. `ox.project_graph` resolves a local metric CRS (UTM or state plane) so every length is in meters and the time math is correct; record the resolved EPSG code in the run log for reproducibility.

## Related Topics

- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — parent method set for vehicular and multimodal service areas.
- [Calculating the Two-Step Floating Catchment Area Index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/) — the access metric that consumes these pedestrian catchments.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — broader disparity scoring built on these isochrones.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — the projection discipline that keeps the 15-minute threshold valid.
