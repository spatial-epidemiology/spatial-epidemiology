---
title: "Reconciling ESRI and OSRM CRS in Isochrone Generation"
description: "Align ESRI Network Analyst isochrones (WKID 102100 / state-plane) with open-source OSRM WGS84 polygons in Python — fix axis-order traps, the 102100↔3857 identity, and area-check the reconciled catchments."
slug: "reconciling-esri-and-osrm-crs-in-isochrones"
type: "article"
breadcrumb: "Reconciling ESRI & OSRM CRS"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Reconciling ESRI and OSRM CRS in Isochrone Generation

When you overlay an ESRI Network Analyst service area on an open-source OSRM isochrone during [drive-time isochrone generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/), the two polygons that should describe the same catchment can drift apart by tens to hundreds of metres, silently inflating or deflating the population a facility appears to cover. This guide resolves that misalignment in Python by normalizing both sources to one projected equal-area coordinate system, handling axis order explicitly, and area-checking the result.

## Problem Context & Constraints

The failure is subtle because both files often *look* correct in isolation. An ESRI Network Analyst polygon frequently arrives tagged as WKID 102100 (ESRI's label for Web Mercator) or in a State Plane zone measured in US survey feet, while a self-hosted OSRM isochrone comes back as WGS84 longitude/latitude, exactly the `EPSG:4326` the engine consumes. Load both without thinking and a GIS library reprojects each according to its declared authority — but three classic traps mean the declared authority is not always the effective one.

The first trap is the **102100↔3857 identity**. ESRI's WKID 102100 and the modern EPSG:3857 describe the same spherical Web Mercator, but older toolchains registered 102100 with slightly different WKT and, historically, a different treatment of the datum. If your `pyproj` install resolves 102100 through an ESRI WKT that pins a sphere while another layer resolves 3857 through the EPSG definition, a transformation *pipeline* can be inserted where none is needed, nudging vertices by a few metres. The safe move is to recognize 102100 as an alias and force both to a single authoritative code before any transform runs.

The second trap is **axis order**. `EPSG:4326` is formally defined as latitude, longitude — the opposite of the longitude, latitude ordering that OSRM emits and that most desktop GIS displays. If an isochrone's coordinates were serialized lon/lat but the file (or a downstream reader) asserts the CRS is `EPSG:4326` with authority-compliant axis order, the polygon lands with its X and Y swapped, dropping the catchment in the wrong hemisphere or, near 40°N, shearing it by hundreds of metres. A wall of implausible coordinates is the visible symptom; a modest shift that still plots "near" the facility is the dangerous one.

The third trap is **unit and datum mismatch on State Plane sources**. A Network Analyst output in a State Plane zone reported in US survey feet, reprojected by a reader that assumes international feet or metres, scales the whole polygon around the projection origin. Close to the facility the error is small; at the catchment edge — exactly where the coverage count is decided — it is largest.

The naive reconciliation, `gdf_b.to_crs(gdf_a.crs)`, trusts every one of those declarations. Because coverage counts feed resource allocation, an undetected shift is not a cosmetic bug: it moves the boundary between "served" and "underserved" populations. The constraint for public health work is therefore that reconciliation must be explicit, logged, and verified by an independent area check — never assumed from metadata alone.

The reconciliation flow below normalizes both sources to a common equal-area target, repairs axis order, and gates on an area-delta check before the polygons are allowed to merge:

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Reconciling a mis-registered ESRI isochrone and an OSRM isochrone into a common equal-area CRS with an area-delta gate" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Reconciling ESRI and OSRM Isochrones to a Common CRS</title>
  <desc>Three panels left to right. Panel one shows two mis-registered catchment blobs: an ESRI Network Analyst polygon tagged WKID 102100 and an OSRM polygon in WGS84 lon/lat, offset from each other. A reconcile stage in the middle normalizes authority codes, repairs lat/lon axis order, and reprojects both to EPSG:5070 equal-area. Panel three shows the two polygons aligned, passing an area-delta check before they merge.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="rc-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- Panel 1: mis-registered -->
  <text x="120" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Mis-registered</text>
  <text x="120" y="44" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">same catchment, two sources</text>
  <path d="M70,90 C50,110 52,150 78,166 C110,186 150,176 158,142 C164,116 140,86 108,84 C94,83 80,84 70,90 Z" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="96" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">ESRI 102100</text>
  <path d="M96,110 C76,130 78,170 104,186 C136,206 176,196 184,162 C190,136 166,106 134,104 C120,103 106,104 96,110 Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.6"/>
  <text x="150" y="204" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">OSRM WGS84</text>
  <text x="120" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">offset by tens–hundreds of m</text>
  <!-- arrow (tail anchored on the OSRM blob edge ~x=190) -->
  <line x1="192" y1="140" x2="268" y2="140" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#rc-arr)"/>
  <!-- Panel 2: reconcile -->
  <rect x="276" y="72" width="196" height="136" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <text x="374" y="96" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Reconcile</text>
  <text x="374" y="122" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">map 102100 → 3857</text>
  <text x="374" y="142" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">repair lat/lon axis order</text>
  <text x="374" y="162" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">to_crs(EPSG:5070)</text>
  <text x="374" y="188" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">equal-area, metres</text>
  <!-- arrow -->
  <line x1="480" y1="140" x2="530" y2="140" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#rc-arr)"/>
  <!-- Panel 3: aligned -->
  <text x="650" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Aligned</text>
  <text x="650" y="44" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">area-delta check passes</text>
  <path d="M600,96 C580,116 582,156 608,172 C640,192 680,182 688,148 C694,122 670,92 638,90 C624,89 610,90 600,96 Z" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="640" y="138" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">one boundary</text>
  <text x="650" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.65">|ΔA| / A &lt; tolerance</text>
  <text x="390" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">Explicit authority mapping and axis repair, then an area check, turn two drifting polygons into one catchment</text>
</svg>

The mismatch is easy to state and easy to miss: the two systems hand back geometry in different
coordinate references, and both look plausible when plotted on their own.

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two isochrone polygons for the same facility, one returned in Web Mercator and one in a state plane projection, overlaid to show the displacement" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Same Isochrone, Two Coordinate References</title>
  <desc>Two isochrone outlines for the same clinic overlaid on one another. The polygon returned by the ESRI network service in a state plane projection and the polygon returned by OSRM in Web Mercator have similar shapes but differ in area by about eighteen percent, because a shape measured in Web Mercator at this latitude is inflated. Points of interest that fall inside one polygon and outside the other are marked, and each of them is a population that either does or does not get counted as served.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Both polygons are &#8220;correct&#8221;; only one is measurable</text>
  <text x="350" y="42" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">same clinic, same 20-minute threshold, two coordinate references</text>
  <path d="M350,70 C440,84 494,130 486,182 C478,232 410,262 344,256 C270,250 218,206 224,156 C230,106 282,72 350,70 Z" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="2.2" opacity="0.85"/>
  <path d="M348,88 C424,100 468,138 462,180 C456,222 400,246 346,241 C286,236 244,200 249,159 C254,118 294,90 348,88 Z" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.65" stroke-dasharray="7 4"/>
  <circle cx="350" cy="164" r="5" fill="currentColor" opacity="0.9"/>
  <text x="350" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">clinic</text>
  <circle cx="238" cy="126" r="4" fill="currentColor" opacity="0.75"/>
  <circle cx="474" cy="212" r="4" fill="currentColor" opacity="0.75"/>
  <circle cx="300" cy="252" r="4" fill="currentColor" opacity="0.75"/>
  <text x="130" y="112" font-size="9.5" font-weight="700" fill="currentColor">Web Mercator (EPSG:3857)</text>
  <text x="130" y="128" font-size="9" fill="currentColor" opacity="0.75">area reads 18% larger</text>
  <line x1="212" y1="118" x2="234" y2="122" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="512" y="238" font-size="9.5" font-weight="700" fill="currentColor">State plane (EPSG:2264)</text>
  <text x="512" y="254" font-size="9" fill="currentColor" opacity="0.75">metres are metres here</text>
  <line x1="466" y1="216" x2="508" y2="232" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The three marked blocks fall inside one polygon and outside the other</text>
  <text x="350" y="306" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">Each is a population that is either served or unserved depending on which service answered</text>
</svg>

## Prerequisites

Pin the stack so the transformation pipeline is reproducible across analysts and reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x)
- `pyproj` 3.6.1 — the CRS authority resolver and transformer
- `numpy` 1.26.4

Input state assumed by the code below:

- **ESRI isochrone**: a polygon layer exported from Network Analyst, commonly tagged WKID 102100 or a State Plane zone (e.g. `EPSG:2229`, California Zone V in US survey feet). Confirm the declared authority in the layer metadata, not by eye.
- **OSRM isochrone**: a polygon in `EPSG:4326`, coordinates serialized in `(longitude, latitude)` order as OSRM emits them.
- A single **target CRS** chosen for metric, equal-area comparison. For a multi-state or national footprint, use `EPSG:5070` (CONUS Albers Equal Area); for a single metropolitan study area a local UTM zone is acceptable. The canonical selection rules live in [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/), and getting the WGS84-to-projected step exactly right is covered in [how to align WGS84 and UTM for county health data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/).

## Step-by-Step Solution

The routine below resolves each source's authority code explicitly (mapping the 102100 alias), detects and repairs a swapped-axis WGS84 layer, reprojects both to the equal-area target, and returns the reconciled pair with the authority codes logged for audit.

```python
# python 3.11
# geopandas==0.14.4  shapely==2.0.4  pyproj==3.6.1  numpy==1.26.4
import logging
import numpy as np
import geopandas as gpd
from pyproj import CRS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("crs_reconcile")

# ESRI WKID 102100 is a documented alias of EPSG:3857 (spherical Web Mercator).
ESRI_ALIAS = {102100: 3857, 102113: 3857}

def canonical_crs(gdf: gpd.GeoDataFrame) -> CRS:
    """Resolve a layer's declared CRS to an authoritative EPSG code, mapping ESRI aliases."""
    if gdf.crs is None:
        raise ValueError("Layer has no CRS; refusing to guess. Set the source authority explicitly.")
    auth = gdf.crs.to_authority()          # e.g. ('ESRI', '102100') or ('EPSG', '4326')
    if auth and auth[0] == "ESRI" and int(auth[1]) in ESRI_ALIAS:
        code = ESRI_ALIAS[int(auth[1])]
        log.info("mapped ESRI:%s -> EPSG:%d (Web Mercator identity)", auth[1], code)
        return CRS.from_epsg(code)
    return gdf.crs

def looks_axis_swapped(gdf: gpd.GeoDataFrame) -> bool:
    """Heuristic: a lon/lat layer mislabeled as lat/lon lands with |X| <= 90 and |Y| > 90."""
    b = gdf.total_bounds  # (minx, miny, maxx, maxy)
    x_in_lat_range = np.abs([b[0], b[2]]).max() <= 90.0
    y_out_of_lat_range = np.abs([b[1], b[3]]).max() > 90.0
    return bool(x_in_lat_range and y_out_of_lat_range)

def reconcile_isochrones(esri: gpd.GeoDataFrame, osrm: gpd.GeoDataFrame,
                         target_epsg: int = 5070) -> tuple[gpd.GeoDataFrame, gpd.GeoDataFrame]:
    """Normalize two isochrone sources to one projected equal-area CRS with explicit handling."""
    esri = esri.set_crs(canonical_crs(esri), allow_override=True)
    osrm = osrm.set_crs(canonical_crs(osrm), allow_override=True)

    # Axis-order repair: OSRM serializes (lon, lat); a reader asserting authority-compliant
    # EPSG:4326 axis order can swap them. Detect and flip before any reprojection.
    if osrm.crs.to_epsg() == 4326 and looks_axis_swapped(osrm):
        log.warning("OSRM layer appears axis-swapped (lat/lon); flipping to (lon, lat)")
        osrm = osrm.set_geometry(osrm.geometry.apply(_swap_xy))

    target = CRS.from_epsg(target_epsg)
    esri_p = esri.to_crs(target)   # equal-area, metres
    osrm_p = osrm.to_crs(target)
    log.info("reconciled: esri=%s osrm=%s -> EPSG:%d",
             esri.crs.to_authority(), osrm.crs.to_authority(), target_epsg)
    return esri_p, osrm_p

def _swap_xy(geom):
    """Swap X/Y ordinates of a (Multi)Polygon using shapely's transform."""
    from shapely.ops import transform
    return transform(lambda x, y, z=None: (y, x), geom)
```

Two design choices make the routine auditable. First, `canonical_crs` never guesses a missing CRS — it raises — so a layer with no declared authority cannot slip through with a silent default. Second, the axis-swap repair is a logged, conditional branch keyed on an objective bounds test, not a blanket flip that would corrupt an already-correct layer.

## Validation & Edge Cases

A reprojected pair is not yet a reconciled pair. Validate the geometry with an independent area check before merging, and watch for these three failure modes.

**1. Area delta between the two sources.** After both isochrones sit in the same equal-area CRS, the same catchment should enclose nearly the same area. A large relative delta is the signature of an unresolved CRS problem — a missed unit conversion or a residual axis swap — not a genuine modeling difference:

```python
def area_delta(esri_p, osrm_p):
    """Relative area difference in the shared equal-area CRS. Flag > 5%."""
    a_esri = float(esri_p.geometry.area.sum())
    a_osrm = float(osrm_p.geometry.area.sum())
    rel = abs(a_esri - a_osrm) / max(a_esri, a_osrm)
    log.info("area_check esri=%.1f m2 osrm=%.1f m2 rel_delta=%.4f", a_esri, a_osrm, rel)
    if rel > 0.05:
        log.warning("area delta %.1f%% exceeds tolerance; suspect CRS/unit/axis error", rel * 100)
    return rel
```

```text
WARNING area delta 41.3% exceeds tolerance; suspect CRS/unit/axis error
```

A ~40% delta is the classic US-survey-foot-read-as-metre scaling error; a delta that resolves only after `_swap_xy` confirms an axis problem.

**2. The 102100 pipeline that shifts by metres.** If `canonical_crs` did not fire — because the layer was tagged EPSG-side but carried an ESRI WKT internally — a transformation pipeline can insert a null datum shift that displaces vertices by 2–5 m. Diagnose by comparing `pyproj`'s chosen transform explicitly:

```python
from pyproj import Transformer
t = Transformer.from_crs(esri.crs, CRS.from_epsg(5070), always_xy=True)
log.info("pipeline=%s", t.description)   # inspect for an unexpected datum step
```

Force both Web Mercator variants to `EPSG:3857` before the projected transform so the pipeline is a clean planar reprojection, not a datum hop.

**3. Snap tolerance after alignment.** Even correctly reconciled polygons carry sub-metre vertex drift from independent routing engines. A light `snap` to a common grid removes spurious slivers when you later intersect the two boundaries, so an overlay does not fracture a shared edge into thousands of micro-polygons:

```python
from shapely import set_precision
osrm_p["geometry"] = set_precision(osrm_p.geometry.values, grid_size=0.5)  # 0.5 m grid
esri_p["geometry"] = set_precision(esri_p.geometry.values, grid_size=0.5)
```

The reconciliation rule is short, and it is worth writing into the pipeline rather than into a
README, because the failure it prevents is silent:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A gate that normalises every routing service response to one declared analysis CRS before any measurement" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Normalise at the Boundary, Measure Only Afterwards</title>
  <desc>Two service responses enter from the left: an ESRI network analyst polygon in a state plane projection, and an OSRM isochrone in Web Mercator. Both pass through a single normalisation gate that reprojects to the declared analysis coordinate reference and records the source authority code. Only after that gate do area, intersection and population overlay run. A crossed-out path shows the alternative in which measurement happens before normalisation, which is where the eighteen percent error enters.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="cr2-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One gate, before any number is computed</text>
  <rect x="16" y="64" width="146" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="89" y="84" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">ESRI service</text>
  <text x="89" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">EPSG:2264</text>
  <rect x="16" y="130" width="146" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="89" y="150" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">OSRM service</text>
  <text x="89" y="166" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">EPSG:3857</text>
  <path d="M162,88 L196,88 L196,110 L228,110" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cr2-arr)"/>
  <path d="M162,154 L196,154 L196,132 L228,132" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cr2-arr)"/>
  <rect x="230" y="84" width="176" height="76" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.9" opacity="0.8"/>
  <text x="318" y="110" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Normalisation gate</text>
  <text x="318" y="128" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">to_crs(ANALYSIS_CRS)</text>
  <text x="318" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">log source authority code</text>
  <line x1="406" y1="122" x2="446" y2="122" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cr2-arr)"/>
  <rect x="448" y="84" width="236" height="76" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="566" y="108" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Measurement</text>
  <text x="566" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">area &#183; intersection &#183; population overlay</text>
  <text x="566" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">every unit now means the same thing</text>
  <path d="M162,178 L318,206 L448,192" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4" stroke-dasharray="5 3"/>
  <line x1="300" y1="188" x2="336" y2="216" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <line x1="336" y1="188" x2="300" y2="216" stroke="currentColor" stroke-width="2.4" opacity="0.85"/>
  <text x="318" y="240" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">measuring before normalising</text>
  <text x="350" y="272" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The gate is four lines of code and it is the whole of the fix</text>
  <text x="350" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">refusing an undeclared CRS is what makes it a gate rather than a convenience</text>
</svg>

## Compliance Notes

Three artifacts make a reconciled isochrone defensible in a public health review:

- **Explicit authority provenance.** Log the resolved authority code of every input layer and the target EPSG, including any ESRI-to-EPSG alias mapping applied. The record proves which CRS each catchment actually used, so a reviewer can distinguish a genuine coverage difference from a projection artifact.
- **The area-delta metric.** Persist the relative area check with each reconciled pair. Because coverage counts drive allocation, the area check is the auditable evidence that the two sources describe the same catchment rather than two silently misregistered ones.
- **Deterministic ordering and pinned versions.** `pyproj` transformation pipelines can change between grid-shift releases; record the `pyproj` and PROJ versions alongside the output so a re-run reproduces the same vertices. Combined with a stable feature sort, this makes the reconciled catchment byte-reproducible for interagency handoff.

## Related Topics

- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — the parent guide that produces the catchments this page reconciles.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the CRS selection and enforcement rules the reconciliation depends on.
- [How to Align WGS84 and UTM for County Health Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/) — getting the WGS84-to-projected transform exactly right before any overlay.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Reconcile ESRI and OSRM Isochrones into a Common CRS",
  "description": "Normalize an ESRI Network Analyst isochrone and an OSRM WGS84 isochrone to one projected equal-area CRS in Python, repairing axis order and the 102100/3857 identity, then area-check the result.",
  "step": [
    { "@type": "HowToStep", "name": "Resolve authority codes", "text": "Read each layer's declared CRS and map the ESRI WKID 102100 alias to EPSG:3857 so both Web Mercator variants resolve to one authoritative code." },
    { "@type": "HowToStep", "name": "Repair axis order", "text": "Detect an OSRM layer mislabeled as authority-compliant lat/lon EPSG:4326 with a bounds heuristic and swap X/Y back to lon/lat before reprojection." },
    { "@type": "HowToStep", "name": "Reproject to a common equal-area CRS", "text": "Transform both sources to EPSG:5070 CONUS Albers so distances and areas are metric and comparable." },
    { "@type": "HowToStep", "name": "Area-check the reconciliation", "text": "Compute the relative area delta between the two sources in the shared CRS and flag any difference above five percent as a suspected CRS, unit, or axis error." },
    { "@type": "HowToStep", "name": "Snap and log provenance", "text": "Snap both boundaries to a common precision grid, then log resolved authority codes, the area delta, and pinned pyproj/PROJ versions for reproducibility." }
  ]
}
</script>
