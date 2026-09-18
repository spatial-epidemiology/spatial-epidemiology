---
title: "Drive-Time Isochrone Generation for Public Health Network Analysis"
description: "Turn a raw road graph into validated, audit-ready drive-time isochrones for clinics and emergency facilities — topology cleaning, impedance calibration, Dijkstra travel-time matrices, polygon validation, and MAE/RMSE ground-truthing."
slug: "drive-time-isochrone-generation"
type: "guide"
breadcrumb: "Drive-Time Isochrone Generation"
datePublished: "2025-03-04"
dateModified: "2026-06-25"
titleOverride: "Drive-Time Isochrone Generation for Health Networks"
---
# Drive-Time Isochrone Generation for Public Health Network Analysis

This guide is part of the [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) section and covers how to turn a raw road graph into validated, audit-ready drive-time catchments for clinical and emergency-response facilities. Drive-time isochrone generation is the deterministic computational backbone for quantifying geographic accessibility to clinical services, emergency response infrastructure, and population health interventions: exploratory mapping must give way to version-controlled pipelines that withstand regulatory scrutiny and support high-stakes resource allocation.

At a glance, the generation pipeline proceeds through six deterministic stages:

<svg viewBox="0 0 938 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six-stage drive-time isochrone generation pipeline" style="width:100%;max-width:938px;display:block;margin:1.5rem auto">
  <title>Drive-Time Isochrone Generation Pipeline</title>
  <desc>Six stages connected left to right: Extract and project road network, Validate topology and snap facilities, Calibrate impedance (speeds, turn penalties), Compute travel-time matrix (Dijkstra), Extract and clean isochrone polygons, and Validate against ground truth (MAE / RMSE).</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Road Network</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">extract &amp;</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">project</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Topology</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">validate, snap</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">facilities</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Impedance</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">speeds, turn</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">penalties</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Travel Matrix</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">Dijkstra</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">shortest paths</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Isochrones</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">extract &amp; clean</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">polygons</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="798" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="864" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validate</text>
  <text x="864" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">ground truth</text>
  <text x="864" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">MAE / RMSE</text>
  <line x1="774" y1="73" x2="796" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="469" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Isochrone pipeline — a road graph becomes validated drive-time catchments for clinics</text>
</svg>

## Concept & Method Alignment

A drive-time isochrone is the set of all locations reachable from (or to) a facility within a fixed temporal budget — typically 15, 30, 45, or 60 minutes. Unlike a Euclidean buffer, which assumes straight-line travel and silently overstates access across rivers, ridgelines, and limited-access corridors, an isochrone measures impedance along the actual transport network. For public health surveillance it answers a single operational question: *which population is, or is not, within a clinically meaningful travel time of a given service?*

<svg viewBox="0 0 760 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of a Euclidean buffer and a drive-time isochrone around the same clinic, separated by a river barrier" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Euclidean Buffer vs. Drive-Time Isochrone</title>
  <desc>Two panels around the same clinic. Left: a Euclidean buffer is a perfect circle that reaches straight across a river with no bridge, falsely counting an unreachable settlement as covered. Right: a drive-time isochrone is an irregular boundary that follows the road network, bends around the river, excludes the same settlement, and reaches further along a fast corridor — a truthful catchment.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <pattern id="riverHatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" stroke-width="1.1" opacity="0.35"/>
    </pattern>
  </defs>
  <!-- Panel titles -->
  <text x="190" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Euclidean buffer</text>
  <text x="190" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">straight-line radius — overstates access</text>
  <text x="570" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Drive-time isochrone</text>
  <text x="570" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">network travel time — truthful catchment</text>
  <!-- divider -->
  <line x1="380" y1="56" x2="380" y2="340" stroke="currentColor" stroke-width="1" opacity="0.25" stroke-dasharray="4 4"/>
  <!-- ===== LEFT PANEL ===== -->
  <!-- river band (no bridge) -->
  <path d="M250,56 C238,150 262,210 246,340 L300,340 C284,210 308,150 296,56 Z" fill="url(#riverHatch)" stroke="currentColor" stroke-width="1" opacity="0.55"/>
  <text x="273" y="220" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7" transform="rotate(-90 273 220)">river — no bridge</text>
  <!-- buffer circle -->
  <circle cx="170" cy="200" r="118" fill="currentColor" opacity="0.07"/>
  <circle cx="170" cy="200" r="118" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <!-- clinic -->
  <circle cx="170" cy="200" r="6" fill="currentColor"/>
  <text x="170" y="224" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor">clinic</text>
  <!-- unreachable settlement falsely covered -->
  <circle cx="328" cy="168" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="334" y="158" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor">settlement</text>
  <text x="330" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">counted, but</text>
  <text x="330" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">unreachable</text>
  <!-- ===== RIGHT PANEL ===== -->
  <!-- river band (no bridge) -->
  <path d="M630,56 C618,150 642,210 626,340 L680,340 C664,210 688,150 676,56 Z" fill="url(#riverHatch)" stroke="currentColor" stroke-width="1" opacity="0.55"/>
  <text x="653" y="220" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7" transform="rotate(-90 653 220)">river — no bridge</text>
  <!-- isochrone: irregular, hugs roads, stops at river, stretches along fast corridor -->
  <path d="M550,98 C500,104 470,128 462,168 C456,206 470,250 506,280 C548,310 600,300 614,258 C604,250 600,236 606,224 C612,214 612,206 606,200 C616,182 614,150 596,128 C582,110 568,100 550,98 Z" fill="currentColor" opacity="0.10"/>
  <path d="M550,98 C500,104 470,128 462,168 C456,206 470,250 506,280 C548,310 600,300 614,258 C604,250 600,236 606,224 C612,214 612,206 606,200 C616,182 614,150 596,128 C582,110 568,100 550,98 Z" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <!-- road hints -->
  <path fill="none" d="M550,200 L500,150 M550,200 L500,256 M550,200 L600,170" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <!-- clinic -->
  <circle cx="550" cy="200" r="6" fill="currentColor"/>
  <text x="550" y="224" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor">clinic</text>
  <!-- same settlement, correctly excluded beyond river -->
  <circle cx="708" cy="168" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="714" y="158" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor">settlement</text>
  <text x="710" y="196" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">correctly</text>
  <text x="710" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">excluded</text>
</svg>

Choose drive-time isochrones over the alternatives when accessibility is genuinely travel-time-bound and the road graph dominates the access decision:

- **vs. Euclidean / fixed-radius buffers** — use isochrones whenever barriers or one-way restrictions distort straight-line distance; buffers are acceptable only for coarse first-pass screening.
- **vs. raster cost-distance surfaces** — prefer network isochrones where the movement is constrained to roads (vehicle access); cost-distance surfaces fit off-network or multimodal terrain better.
- **vs. gravity / floating-catchment models** — isochrones are the *geometric denominator*; supply-demand competition belongs downstream in the [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) and [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) stages, which consume the isochrone boundary as input.

Three assumptions must hold for the output to be defensible in a public health context. First, the network must be **strongly connected** between every facility and its candidate population — disconnected subgraphs silently yield infinite travel times that masquerade as "no access." Second, impedance must reflect **representative travel conditions** for the policy question (peak vs. off-peak, seasonal road state). Third, facility and population coordinates must be **snapped to routable nodes** without exceeding a tolerance that would relocate them across a barrier. Violations of any of these produce isochrones that are precise but wrong — the most dangerous failure mode in resource allocation.

## Method-Selection Table

| Scenario | Recommended impedance model | Graph algorithm | Notes |
|---|---|---|---|
| Single facility, all-population reachability | Static speed-limit weights | `single_source_dijkstra_path_length` | One-to-all; cheapest per origin |
| Many facilities, one population grid | Static or profile weights | Multi-source Dijkstra (super-source) | Avoids re-running per facility |
| Peak-hour congestion sensitivity | Time-of-day speed profiles | Time-dependent Dijkstra / contraction hierarchies | Requires temporal speed table |
| Rural / pedestrian access | Walk-speed network, no turn penalty | Dijkstra on `walk` network | See [Generating 15-Minute Walk Isochrones for Rural Clinics](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/generating-15-minute-walk-isochrones-for-rural-clinics/) |
| > 100k destination cells | Contracted graph / external router | OSRM / Valhalla matrix endpoint | NetworkX Dijkstra becomes memory-bound |

<svg viewBox="0 0 940 506" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flowchart for selecting an impedance model and graph algorithm" style="width:100%;max-width:940px;display:block;margin:1.5rem auto">
  <title>Impedance Model &amp; Graph Algorithm Selection</title>
  <desc>A top-down decision tree. Starting from the routing requirement, branch on travel mode (pedestrian uses a walk-speed network with Dijkstra), then on destination cardinality (over 100k cells offloads to an OSRM or Valhalla matrix), then on congestion sensitivity (peak-hour needs time-of-day speed profiles with time-dependent Dijkstra or contraction hierarchies), then on facility count (many facilities use a multi-source super-source Dijkstra, a single facility uses single-source Dijkstra with static speed-limit weights).</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr2" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <!-- start -->
  <rect x="362" y="10" width="216" height="44" rx="22" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="470" y="32" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Routing requirement</text>
  <text x="470" y="47" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">define the access question</text>
  <!-- Q1 mode -->
  <path fill="none" d="M470,54 L470,78" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr2)"/>
  <polygon points="470,82 596,116 470,150 344,116" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="470" y="112" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Travel mode?</text>
  <text x="470" y="127" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">vehicle vs. walk</text>
  <!-- walk leaf -->
  <path d="M344,116 L150,116 L150,150" stroke="currentColor" stroke-width="1.4" opacity="0.5" fill="none" marker-end="url(#arr2)"/>
  <text x="247" y="110" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">pedestrian</text>
  <rect x="44" y="154" width="212" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="150" y="178" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Walk-speed network</text>
  <text x="150" y="194" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Dijkstra, no turn penalty</text>
  <text x="150" y="208" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">→ walk-isochrone guide</text>
  <!-- Q2 cardinality -->
  <path fill="none" d="M470,150 L470,176" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr2)"/>
  <text x="540" y="168" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">vehicle</text>
  <polygon points="470,180 596,214 470,248 344,214" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="470" y="210" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&gt; 100k cells?</text>
  <text x="470" y="225" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">destination count</text>
  <!-- external router leaf -->
  <path d="M596,214 L790,214 L790,250" stroke="currentColor" stroke-width="1.4" opacity="0.5" fill="none" marker-end="url(#arr2)"/>
  <text x="700" y="208" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">yes</text>
  <rect x="684" y="254" width="212" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="790" y="278" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Contracted graph</text>
  <text x="790" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">OSRM / Valhalla matrix</text>
  <text x="790" y="308" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">NetworkX is memory-bound</text>
  <!-- Q3 congestion -->
  <path fill="none" d="M470,248 L470,274" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr2)"/>
  <text x="510" y="266" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">no</text>
  <polygon points="470,278 596,312 470,346 344,312" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="470" y="308" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Peak-hour</text>
  <text x="470" y="323" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">congestion sensitive?</text>
  <!-- time-dependent leaf -->
  <path d="M344,312 L150,312 L150,348" stroke="currentColor" stroke-width="1.4" opacity="0.5" fill="none" marker-end="url(#arr2)"/>
  <text x="247" y="306" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">yes</text>
  <rect x="44" y="352" width="212" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="150" y="376" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Time-of-day profiles</text>
  <text x="150" y="392" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">time-dependent Dijkstra /</text>
  <text x="150" y="406" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">contraction hierarchies</text>
  <!-- Q4 facility count -->
  <path fill="none" d="M470,346 L470,372" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr2)"/>
  <text x="505" y="364" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">no</text>
  <polygon points="470,376 596,410 470,444 344,410" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="470" y="406" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Facility count?</text>
  <text x="470" y="421" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">one vs. many origins</text>
  <!-- many leaf -->
  <path d="M596,410 L790,410 L790,420" stroke="currentColor" stroke-width="1.4" opacity="0.5" fill="none" marker-end="url(#arr2)"/>
  <text x="700" y="404" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">many</text>
  <rect x="684" y="424" width="212" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="790" y="448" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Multi-source Dijkstra</text>
  <text x="790" y="464" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">super-source, static or</text>
  <text x="790" y="478" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">profile weights</text>
  <!-- single leaf -->
  <path d="M344,410 L150,410 L150,420" stroke="currentColor" stroke-width="1.4" opacity="0.5" fill="none" marker-end="url(#arr2)"/>
  <text x="310" y="404" text-anchor="middle" font-size="9" font-weight="600" fill="currentColor" opacity="0.75">single</text>
  <rect x="44" y="424" width="212" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="150" y="448" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Single-source Dijkstra</text>
  <text x="150" y="464" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">static speed-limit weights</text>
  <text x="150" y="478" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">one-to-all, cheapest per origin</text>
</svg>

## Spatial Data Prerequisites

Before any routing computation runs, four prerequisites must be enforced as hard validation gates:

- **Geometry type.** Facilities and population centroids must be `Point` geometries; the road network must be a directed multigraph (`MultiDiGraph`) preserving one-way semantics. Mixed or `MultiPoint` inputs must be exploded first.
- **Projected CRS.** All spatial operations must execute in a projected CRS optimized for metric preservation within the study region (a UTM zone or state-plane equivalent). Geographic coordinates (`EPSG:4326`) introduce angular distortion that compounds through impedance calculations and polygon buffering — enforce a canonical projection per the fundamentals guidance on [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before computing any distance or travel time.
- **Topology.** Raw extracts from OpenStreetMap, state DOT feeds, or commercial routing databases routinely contain dangling edges, disconnected subgraphs, unmodeled turn restrictions, and mixed geometry types. Retain only the largest connected component and log the edge-retention ratio.
- **Snap tolerance & sample size.** Facilities must snap to a routable node within a documented threshold (commonly 150 m urban, 500 m rural). Validation samples for accuracy testing should contain at least 30 stratified origin-destination pairs per density class to make MAE/RMSE estimates stable.

The following pattern demonstrates topology validation, CRS enforcement, and facility snapping using `osmnx`, `networkx`, and `geopandas`:

```python
# pinned: osmnx==1.9.3  networkx==3.3  geopandas==0.14.4  pyproj==3.6.1  shapely==2.0.4
import osmnx as ox
import geopandas as gpd
import networkx as nx
import logging
import pyproj

# Configure audit logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("isochrone_pipeline")

TARGET_CRS = pyproj.CRS.from_epsg(32610)  # UTM Zone 10N (adjust to study area)
SNAP_THRESHOLD_M = 150.0

def prepare_network_and_facilities(place: str, facility_path: str):
    # 1. Extract and project network
    G = ox.graph_from_place(place, network_type="drive")
    G_proj = ox.project_graph(G, to_crs=TARGET_CRS)

    # 2. Topology validation: retain only the largest weakly connected component
    undirected = G_proj.to_undirected()
    largest_cc = max(nx.connected_components(undirected), key=len)
    G_clean = G_proj.subgraph(largest_cc).copy()

    edge_retention = len(G_clean.edges) / len(G_proj.edges) * 100
    logger.info(f"Network cleaned. Edges retained: {edge_retention:.2f}% | Nodes: {G_clean.number_of_nodes()}")

    # 3. Load and snap facilities (sorted by stable ID for deterministic output)
    facilities = gpd.read_file(facility_path).to_crs(TARGET_CRS).sort_values("facility_id").reset_index(drop=True)
    xs = [geom.x for geom in facilities.geometry]
    ys = [geom.y for geom in facilities.geometry]
    nearest_nodes, distances = ox.distance.nearest_nodes(G_clean, xs, ys, return_dist=True)

    # Filter by snap tolerance
    valid_mask = [d <= SNAP_THRESHOLD_M for d in distances]
    facilities_snapped = facilities[valid_mask].copy()
    facilities_snapped["network_node"] = [n for n, v in zip(nearest_nodes, valid_mask) if v]
    facilities_snapped["snap_distance_m"] = [d for d, v in zip(distances, valid_mask) if v]

    max_snap = facilities_snapped["snap_distance_m"].max() if not facilities_snapped.empty else 0.0
    logger.info(f"Facilities snapped. Valid: {len(facilities_snapped)}/{len(facilities)} | Max snap: {max_snap:.1f}m")

    return G_clean, facilities_snapped
```

Topology metrics must be serialized to an audit manifest: edge-retention ratio, maximum snap distance, the CRS authority code, and data-source timestamps. These fields are mandatory for reproducibility and regulatory review.

## Production Implementation: Impedance & Travel-Time Matrix

Drive-time isochrones require a routing engine that models temporal impedance rather than pure Euclidean or network distance. Calibration must account for posted speed limits, turn penalties, intersection delays, and — where the policy question demands it — temporal traffic profiles. Static speed assumptions introduce systematic bias that distorts accessibility metrics, particularly in urban corridors and in rural networks with seasonal degradation.

The edge travel time is derived from segment length and an effective speed:

$$ t_{uv} = \frac{L_{uv}}{v_{uv}\,\cdot\,\frac{1000}{3600}} + \tau $$

where $L_{uv}$ is the segment length in metres, $v_{uv}$ the effective speed in km/h, and $\tau$ a fixed turn/intersection penalty in seconds. The following pattern assigns time-based edge weights and computes travel-time matrices from facility nodes to population-grid centroids:

```python
# pinned: numpy==1.26.4  pandas==2.2.2  scipy==1.13.1  networkx==3.3  geopandas==0.14.4
import numpy as np
import pandas as pd
from scipy.spatial import cKDTree
import networkx as nx
import geopandas as gpd

def compute_travel_time_matrix(G: nx.MultiDiGraph, origins: list, grid_points: gpd.GeoDataFrame,
                               base_speed_kph: float = 50.0, turn_penalty_sec: float = 5.0):
    # 1. Assign time-based weights (seconds)
    for u, v, key, data in G.edges(data=True, keys=True):
        length_m = data.get("length", 0)
        speed_kph = data.get("maxspeed", base_speed_kph)
        if isinstance(speed_kph, list):
            speed_kph = float(np.mean([float(s) for s in speed_kph if str(s).isdigit()]))
        elif isinstance(speed_kph, str) and speed_kph.isdigit():
            speed_kph = float(speed_kph)
        else:
            speed_kph = base_speed_kph
        time_sec = (length_m / (speed_kph * 1000 / 3600)) + turn_penalty_sec
        data["travel_time_sec"] = time_sec

    # 2. Compute shortest paths (Dijkstra) from each origin
    origin_nodes = [n for n in origins if n in G.nodes]
    travel_times = {}
    for origin in origin_nodes:
        lengths = nx.single_source_dijkstra_path_length(G, origin, weight="travel_time_sec")
        travel_times[origin] = lengths

    # 3. Map grid points to nearest network node and extract times
    grid_coords = [(p.x, p.y) for p in grid_points.geometry]
    node_list = list(G.nodes)
    node_coords = [(G.nodes[n]["x"], G.nodes[n]["y"]) for n in node_list]
    tree = cKDTree(node_coords)
    _, indices = tree.query(grid_coords)

    mapped_times = []
    for idx, node_idx in enumerate(indices):
        node = node_list[node_idx]
        times = [travel_times[orig].get(node, np.inf) for orig in origin_nodes]
        mapped_times.append(times)

    return pd.DataFrame(mapped_times, columns=[f"origin_{i}" for i in range(len(origin_nodes))])
```

Impedance parameters must be documented alongside the routing configuration. Maintain a parameter registry specifying base speeds, turn penalties, traffic multipliers, and data provenance — this registry is what makes the downstream [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) workflows methodologically transparent and reproducible.

## Contour Extraction & Polygon Topology Validation

Converting discrete travel-time values to continuous isochrone polygons requires spatial interpolation, contour extraction, and rigorous topology cleaning. Raw contour outputs frequently contain self-intersections, sliver polygons, and disconnected fragments that violate the integrity requirements for regulatory reporting. Apply a structured polygonization workflow:

```python
# pinned: shapely==2.0.4  geopandas==0.14.4  pandas==2.2.2
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
import geopandas as gpd
import pandas as pd

def generate_and_clean_isochrones(grid_points: gpd.GeoDataFrame, travel_times_df: pd.DataFrame,
                                  threshold_minutes: int, origin_idx: int = 0):
    # 1. Filter reachable points within the travel-time threshold
    threshold_sec = threshold_minutes * 60
    reachable = grid_points[travel_times_df.iloc[:, origin_idx] <= threshold_sec].copy()

    if reachable.empty:
        return gpd.GeoDataFrame(geometry=[], crs=grid_points.crs)

    # 2. Generate isochrone polygon via buffered union of reachable node points
    # buffer_radius should be calibrated to the grid spacing (meters when CRS is projected)
    buffer_radius = 250.0  # meters; adjust to match grid point density
    buffered = reachable.geometry.buffer(buffer_radius)
    isochrone_poly = unary_union(buffered)

    # 3. Topology validation and sliver removal
    if isochrone_poly.is_empty:
        return gpd.GeoDataFrame(geometry=[], crs=grid_points.crs)

    if isinstance(isochrone_poly, MultiPolygon):
        # Remove slivers (< 1000 sq meters)
        valid_polys = [p for p in isochrone_poly.geoms if p.area > 1000.0]
        isochrone_poly = MultiPolygon(valid_polys) if valid_polys else Polygon()

    result = gpd.GeoDataFrame({"threshold_min": [threshold_minutes]}, geometry=[isochrone_poly], crs=grid_points.crs)
    result = result[result.geometry.is_valid]
    return result
```

For high-resolution applications, replace the buffered union with `scipy.interpolate.griddata` plus `skimage.measure.find_contours` to generate precise isolines. Regardless of method, every output must pass `shapely.is_valid` checks and undergo area/overlap validation; invalid geometries should halt the pipeline and emit an exception log for QA review.

## Parameter Selection & Tuning

The isochrone's fidelity is governed by four interacting parameters, each of which must be tuned deliberately and recorded:

- **Effective speed model.** Default `maxspeed` tags are missing on 20-40% of OSM edges in many regions; the fallback `base_speed_kph` therefore dominates the result and must be set per road class, not globally. For peak-hour policy questions, replace the static speed with a time-of-day multiplier.
- **Turn penalty $\tau$.** Set from observed intersection delay (typically 3-8 s for signalized urban junctions). Setting $\tau = 0$ systematically *under*-estimates travel time in dense grids.
- **Grid spacing & buffer radius.** The polygon `buffer_radius` must be calibrated to grid-point density — roughly half the inter-point spacing. Too small and the isochrone develops holes; too large and it bleeds across barriers.
- **Threshold set.** Select clinically meaningful budgets (15/30/60 min). Compute nested thresholds in a single Dijkstra pass and filter at each level rather than re-routing.

Tune by sweeping the speed and turn-penalty parameters against the ground-truth sample and selecting the combination that minimizes bias, not just MAE — a model can have low MAE while being systematically optimistic.

## Statistical Validation & Audit Compliance

Isochrone accuracy must be quantified before deployment. Ground-truth validation compares modeled drive-times against an independent reference — a commercial routing API (HERE, TomTom) or state DOT routing service, or GPS telemetry from fleet vehicles — across a stratified origin-destination sample. Report Mean Absolute Error and Root Mean Square Error:

$$ \mathrm{MAE} = \frac{1}{n}\sum_{i=1}^{n}\bigl|\hat{t}_i - t_i\bigr|, \qquad \mathrm{RMSE} = \sqrt{\frac{1}{n}\sum_{i=1}^{n}\bigl(\hat{t}_i - t_i\bigr)^2} $$

```python
# pinned: numpy==1.26.4
import numpy as np

def validate_isochrone_accuracy(modeled_times: np.ndarray, ground_truth_times: np.ndarray):
    mask = np.isfinite(modeled_times) & np.isfinite(ground_truth_times)
    mae = np.mean(np.abs(modeled_times[mask] - ground_truth_times[mask]))
    rmse = np.sqrt(np.mean((modeled_times[mask] - ground_truth_times[mask]) ** 2))
    bias = np.mean(modeled_times[mask] - ground_truth_times[mask])  # signed: + = model too slow
    return {"MAE_sec": float(mae), "RMSE_sec": float(rmse), "Bias_sec": float(bias)}
```

Acceptable thresholds vary by jurisdiction but typically require MAE ≤ 120 s and RMSE ≤ 180 s for urban networks, with relaxed tolerances for rural or low-density corridors. Validation reports must be archived with the isochrone outputs, including parameter snapshots, validation metrics, and CRS metadata, to satisfy reproducible-research mandates.

## Edge Cases & Failure Modes

- **Disconnected subgraphs (island polygons).** A facility stranded on a small connected component reaches almost nothing. Detect by logging component membership of every facility node; route only within the largest component or explicitly model the ferry/bridge link.
- **Missing `maxspeed` tags.** Sparse speed data collapses to the global fallback, flattening the isochrone. Impute per highway class (`motorway`, `residential`, …) before routing and log imputation rates.
- **Transboundary CRS drift.** Study areas spanning two UTM zones distort metric distance near the boundary. Pick a single equal-area or local projection for the whole extent rather than the "correct" zone per side.
- **Snap-across-barrier errors.** A facility on a cul-de-sac may snap to a node on the far side of a freeway. Cap the snap threshold and flag any snap distance above the median plus three MADs for manual review.
- **Memory constraints for N > 50k destinations.** One-to-all Dijkstra in NetworkX becomes memory-bound; switch to a super-source multi-origin run, or offload to an external contracted-graph router and consume its matrix — see [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) for timeout and retry handling.

## Compliance & Audit Controls

Production deployment requires deterministic, defensible execution:

- **Deterministic order.** Sort facilities and grid cells by a stable ID (as in the snapping function above) so repeated runs yield byte-identical geometry.
- **Configuration hashing.** Serialize the full parameter set (speeds, turn penalty, thresholds, CRS code, source timestamps) and record its SHA-256 alongside every output so any isochrone can be traced to its exact configuration.
- **Output schema.** Emit GeoParquet/GeoJSON with stable columns — `facility_id`, `threshold_min`, `geometry`, `config_sha256`, `crs_epsg`, `generated_at` — and attach ISO 19115 lineage metadata describing source, projection, and validation status.
- **Immutable logging.** Write the audit manifest to append-only storage; topology metrics, snap distances, and validation results must never be overwritten in place.

```python
import hashlib, json

def config_fingerprint(params: dict) -> str:
    canonical = json.dumps(params, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
```

## Production Implementation Checklist

- [ ] Network cleaned to largest connected component; edge-retention ratio logged
- [ ] All inputs reprojected to a single documented projected CRS
- [ ] Facilities snapped within tolerance; over-tolerance snaps flagged, not silently dropped
- [ ] Speed tags (maxspeed) imputed per highway class; imputation rate recorded
- [ ] Turn penalty calibrated to observed intersection delay
- [ ] Nested thresholds computed in one Dijkstra pass per origin
- [ ] All polygons pass shapely.is_valid checks; slivers removed
- [ ] MAE / RMSE / bias computed against an independent ground-truth sample
- [ ] Parameter set hashed (SHA-256) and attached to every output
- [ ] Output written with ISO 19115 lineage metadata to append-only storage

## Frequently Asked Questions

**When should I use a drive-time isochrone instead of a Euclidean buffer?**
Whenever physical barriers, one-way restrictions, or limited-access corridors make straight-line distance a poor proxy for travel time. Buffers are acceptable only for coarse first-pass screening; any access metric that drives resource allocation should use network-based isochrones.

**Why must everything run in a projected CRS?**
Geographic coordinates (`EPSG:4326`) measure angles, not metres. Distance and buffer operations on lat/long introduce distortion that compounds through impedance and polygon generation. Enforce a single projected CRS for the whole study area before any distance computation.

**How do I validate that my isochrones are accurate?**
Compare modeled travel times against an independent reference (a commercial routing API or GPS telemetry) over a stratified origin-destination sample, then report MAE, RMSE, and signed bias. Urban networks typically target MAE ≤ 120 s and RMSE ≤ 180 s.

**What breaks first at scale?**
One-to-all Dijkstra in NetworkX becomes memory-bound past roughly 50k destination cells. Switch to a multi-origin super-source run or offload to an external contracted-graph router and consume its travel-time matrix.

## Related Topics

- [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) — the parent guide tying isochrones to capacity and equity workflows.
- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — consumes isochrone catchments to drive staffing and resource distribution.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — overlays isochrones with socioeconomic layers to measure structural access disparities.
- [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — timeout, retry, and partial-result handling when routing at scale.
- [Generating 15-Minute Walk Isochrones for Rural Clinics](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/generating-15-minute-walk-isochrones-for-rural-clinics/) — the pedestrian-mode variant for multimodal access.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "Drive-Time Isochrone Generation for Public Health Network Analysis",
  "description": "Build validated, audit-ready drive-time isochrones from a road network to quantify healthcare accessibility, with topology cleaning, impedance calibration, Dijkstra travel-time matrices, polygon validation, and MAE/RMSE ground-truthing.",
  "datePublished": "2025-03-04",
  "dateModified": "2026-06-25",
  "author": { "@type": "Organization", "name": "spatial-epidemiology.org" },
  "publisher": { "@type": "Organization", "name": "spatial-epidemiology.org" },
  "articleSection": "Healthcare Access & Network Analysis Automation",
  "about": ["drive-time isochrones", "network analysis", "healthcare accessibility", "spatial epidemiology"]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://spatial-epidemiology.org/" },
    { "@type": "ListItem", "position": 2, "name": "Healthcare Access & Network Analysis", "item": "https://spatial-epidemiology.org/healthcare-access-network-analysis-automation/" },
    { "@type": "ListItem", "position": 3, "name": "Drive-Time Isochrone Generation", "item": "https://spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/" }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Drive-Time Isochrone Generation for Public Health Network Analysis",
  "description": "Build validated, audit-ready drive-time isochrones from a road network to quantify healthcare accessibility.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare network and facilities", "text": "Extract and project the road network to a projected CRS, retain the largest connected component, and snap facilities to routable nodes within tolerance." },
    { "@type": "HowToStep", "name": "Calibrate impedance and compute travel times", "text": "Assign time-based edge weights from speed limits and turn penalties, then run Dijkstra to build a facility-to-grid travel-time matrix." },
    { "@type": "HowToStep", "name": "Extract and clean isochrone polygons", "text": "Filter reachable points at each threshold, polygonize via buffered union or contour extraction, and remove slivers and invalid geometries." },
    { "@type": "HowToStep", "name": "Validate against ground truth", "text": "Compare modeled times to an independent reference and report MAE, RMSE, and bias against jurisdictional thresholds." },
    { "@type": "HowToStep", "name": "Record audit controls", "text": "Hash the parameter configuration, attach ISO 19115 lineage metadata, and write outputs to append-only storage." }
  ]
}
</script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "When should I use a drive-time isochrone instead of a Euclidean buffer?", "acceptedAnswer": { "@type": "Answer", "text": "Whenever barriers, one-way restrictions, or limited-access corridors make straight-line distance a poor proxy for travel time. Buffers suit only coarse screening; allocation-driving access metrics should use network-based isochrones." } },
    { "@type": "Question", "name": "Why must everything run in a projected CRS?", "acceptedAnswer": { "@type": "Answer", "text": "Geographic coordinates measure angles, not metres. Distance and buffer operations on lat/long distort results that compound through impedance and polygon generation, so enforce a single projected CRS for the whole study area before any distance computation." } },
    { "@type": "Question", "name": "How do I validate that my isochrones are accurate?", "acceptedAnswer": { "@type": "Answer", "text": "Compare modeled travel times against an independent reference over a stratified origin-destination sample and report MAE, RMSE, and signed bias. Urban networks typically target MAE under 120 seconds and RMSE under 180 seconds." } },
    { "@type": "Question", "name": "What breaks first at scale?", "acceptedAnswer": { "@type": "Answer", "text": "One-to-all Dijkstra in NetworkX becomes memory-bound past roughly 50,000 destination cells. Switch to a multi-origin super-source run or offload to an external contracted-graph router and consume its travel-time matrix." } }
  ]
}
</script>
