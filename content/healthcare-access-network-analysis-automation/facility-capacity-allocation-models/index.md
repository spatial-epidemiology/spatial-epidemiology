---
titleOverride: "Facility Capacity Allocation Models for Health Networks"
---
# Facility Capacity Allocation Models

This guide sits within [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) and covers how to convert static facility inventories into demand-responsive, audit-ready service footprints. Facility capacity allocation models are the computational core that matches population demand to bounded facility throughput under real road-network accessibility — replacing one-off mapping with version-controlled pipelines that reconcile real-time patient demand, bed and staffing ceilings, and equity constraints while maintaining a defensible audit trail.

<svg viewBox="0 0 780 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five-stage facility capacity allocation modeling pipeline" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Facility Capacity Allocation Pipeline</title>
  <desc>Five stages connected left to right: Harmonize geospatial data and enforce schema, Build network-constrained service footprints, Apply constraint-based allocation algorithms, Validate statistics and audit equity, and Deploy the production pipeline with monitoring.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <rect x="8" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="74" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Harmonize</text>
  <text x="74" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">schema enforce,</text>
  <text x="74" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">CRS align</text>
  <rect x="166" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="232" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Service Footprints</text>
  <text x="232" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">network-</text>
  <text x="232" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">constrained</text>
  <line x1="142" y1="73" x2="164" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="324" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="390" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Allocate</text>
  <text x="390" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">constraint-based</text>
  <text x="390" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">optimization</text>
  <line x1="300" y1="73" x2="322" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="482" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="548" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Validate</text>
  <text x="548" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">statistics &amp;</text>
  <text x="548" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">equity audit</text>
  <line x1="458" y1="73" x2="480" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <rect x="640" y="34" width="132" height="78" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45"/>
  <text x="706" y="62" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Deploy</text>
  <text x="706" y="80" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">production</text>
  <text x="706" y="95" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">pipeline</text>
  <line x1="616" y1="73" x2="638" y2="73" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#arr)"/>
  <text x="390" y="168" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Capacity allocation — harmonized supply and demand are matched under network and capacity limits</text>
</svg>


## Concept & Epidemiological Alignment

A facility capacity allocation model answers a single surveillance-relevant question: given the demand surface of a population and the bounded throughput of each facility, which demand belongs to which facility once travel cost and saturation are both binding? The output is not a map of nearest facilities but an *assignment* — a set of demand-to-facility links whose total load never exceeds any facility's ceiling and whose aggregate weighted travel time is minimized. This distinguishes it from raw accessibility scoring, which assumes infinite capacity and silently overcounts access wherever a popular facility is already full.

Use a capacity-constrained allocation model when supply is genuinely scarce relative to demand and when the cost of misallocation is clinical — surge periods, mass-vaccination logistics, dialysis or oncology referral planning, or EMS receiving-hospital assignment. Where capacity is abundant and the question is purely "can people reach a facility within *t* minutes," a simpler two-step floating catchment or an [accessibility index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) is the right tool and a constrained optimizer is over-engineering. The allocation model earns its complexity precisely when the capacity constraint binds.

Three assumptions must hold for the results to be defensible in a public health context. First, the demand surface must be a credible estimate of *need*, not just population — age-standardized incidence or service-specific utilization rates, not raw census counts, or the allocation optimizes for the wrong objective. Second, the impedance surface must reflect realized travel, so the model consumes [drive-time isochrone generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) output rather than Euclidean distance. Third, capacity must be expressed in the same temporal unit as demand (beds-per-day, slots-per-clinic-session); mixing an annual demand figure with an instantaneous bed count produces a meaningless constraint.

## Method Selection

The right allocation formulation depends on whether capacity binds, whether assignment must be all-or-nothing, and how large the problem is. Pick the row that matches your operational constraints before writing any solver code.

| Method | Capacity ceiling | Assignment | Best when | Avoid when |
| --- | --- | --- | --- | --- |
| Two-step floating catchment (2SFCA) | Soft (ratio) | Fractional | Screening access deserts; capacity rarely binds | A facility's saturation must hard-block further demand |
| Gravity / Huff allocation | None | Probabilistic | Modeling realistic choice spillover across many sites | You need a guaranteed, auditable single assignment per zone |
| Capacitated p-median (LP/MILP) | Hard | Binary or fractional | Scarce supply, surge planning, referral routing | N is very large and a fractional answer is acceptable |
| Min-cost flow / transportation | Hard | Fractional | Tens of thousands of zones; divisible demand | Each zone must route to exactly one facility |

For the production walkthrough below the working assumption is a binding hard ceiling with a near-single assignment per demand zone, which lands on the capacitated p-median formulation solved as a mixed-integer program; the [hospital bed capacity model](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/modeling-hospital-bed-capacity-with-network-analysis/) is the surge-specialized instance of exactly this formulation.

## Spatial Data Prerequisites

Allocation is only as trustworthy as the geometry and attributes feeding it. Three input layers must be prepared and gated before optimization:

- **Facility points** — a point geometry per facility carrying a stable `facility_id`, a `capacity` value in the same temporal unit as demand, and a `service_type`. Snap each point to the routable road graph; an unsnapped facility silently drops out of every catchment.
- **Demand zones** — polygon geometries (census tracts, hex bins, or service areas) with a `demand` attribute derived from need, not raw population, plus the socioeconomic covariates needed for the later equity audit.
- **Impedance surface** — the network travel-time matrix or isochrone polygons that quantify reachable cost between each demand zone centroid and each facility.

Before any distance calculation, enforce a canonical projected [coordinate reference system for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — an equal-area projection such as EPSG:5070 (CONUS Albers) so areas and network distances are metric and undistorted. Run topology cleaning (`buffer(0)` to repair self-intersections, drop zero-area slivers and invalid multipart features) and verify a minimum viable problem size: at least one reachable facility per demand zone within the impedance ceiling, or the LP is infeasible. Validate input attributes against an explicit schema so a missing `capacity` or a negative `demand` is caught at ingestion rather than surfacing as a silent solver failure. These data-type and format expectations follow the site's [spatial data types and formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) conventions.

The ingestion gate harmonizes CRS, repairs geometry, and validates the schema deterministically, logging provenance for HIPAA and GDPR audit:

```python
# pinned: geopandas==0.14.4, shapely==2.0.4, pyproj==3.6.1, pydantic==2.7.1
import geopandas as gpd
from pydantic import BaseModel, ValidationError, field_validator
import logging, json

log = logging.getLogger("alloc.ingest")

class FacilitySchema(BaseModel):
    facility_id: str
    capacity: int            # same temporal unit as demand (e.g. beds/day)
    service_type: str
    operational_status: str

    @field_validator("capacity")
    @classmethod
    def _positive(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("capacity must be positive")
        return v

def harmonize_and_validate(gdf: gpd.GeoDataFrame, target_crs: str = "EPSG:5070") -> gpd.GeoDataFrame:
    gdf = gdf.to_crs(target_crs)                      # equal-area, metric distances
    gdf["geometry"] = gdf.geometry.buffer(0)         # repair self-intersections
    gdf = gdf[gdf.geometry.is_valid & ~gdf.geometry.is_empty].copy()

    valid = []
    for _, row in gdf.sort_values("facility_id").iterrows():   # deterministic order
        try:
            FacilitySchema(**row.drop("geometry").to_dict())
            valid.append(row)
        except ValidationError as e:
            log.warning(json.dumps({"facility_id": row.get("facility_id"),
                                     "event": "schema_reject", "errors": e.errors()}))
    out = gpd.GeoDataFrame(valid, crs=target_crs)
    log.info(json.dumps({"event": "ingest_summary",
                         "input_rows": len(gdf), "valid_rows": len(out)}))
    return out
```

## Network-Constrained Service Footprints

Capacity allocation cannot rely on Euclidean distance: real accessibility depends on road-network topology, time-of-day speed profiles, and modality-specific routing. The allocation pipeline consumes the isochrone output described under [drive-time isochrone generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) to establish service boundaries from actual travel time rather than straight-line proximity. In production this means interfacing with OSRM, Valhalla, or ArcGIS Network Analyst via REST or local Docker containers, caching the network graph, applying time-dependent speed profiles, and handling seasonal closures and detours as explicit edge cases.

Containerized Valhalla instances give deterministic, auditable results without external rate limits. Generate isochrone polygons at standardized intervals (10, 20, 30 minutes), intersect them with the population demand surface to compute reachable catchment volumes, and persist the resulting zone-to-facility travel-time matrix as the cost input for the optimizer. That matrix — not the geometry — is what the allocation solver actually reads.

## Production Implementation: Constraint-Based Allocation

Once network accessibility is quantified, allocation becomes a mathematical optimization. The standard formulation is a capacitated p-median assignment that distributes demand across facilities while respecting throughput ceilings: every demand zone is matched to a facility under that facility's capacity limit, so the optimizer trades nearest-facility preference against saturation — the moment a facility fills, surrounding demand spills to the next-reachable site.

<svg viewBox="0 0 760 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Capacitated p-median assignment matching demand zones to capacity-limited facilities" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Capacitated Allocation: Demand-to-Facility Assignment Under Throughput Limits</title>
  <desc>Four demand zones on the left, each with a demand volume, are assigned by minimum network travel time to three facilities on the right, each with a bed capacity. Zone A and Zone B route to Facility 1; Zone C routes to Facility 2; Zone D would prefer Facility 2 but it is saturated, so its demand spills to Facility 3 — illustrating how the capacity constraint overrides nearest-facility preference.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="alloc-arr" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="120" y="22" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Demand zones (dᵢ)</text>
  <text x="630" y="22" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Facilities (capacity cⱼ)</text>
  <!-- demand zones -->
  <rect x="36" y="44" width="168" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="56" y="64" font-size="11.5" font-weight="700" fill="currentColor">Zone A</text>
  <text x="56" y="80" font-size="10" fill="currentColor" opacity="0.72">demand 80</text>
  <rect x="36" y="108" width="168" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="56" y="128" font-size="11.5" font-weight="700" fill="currentColor">Zone B</text>
  <text x="56" y="144" font-size="10" fill="currentColor" opacity="0.72">demand 60</text>
  <rect x="36" y="172" width="168" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="56" y="192" font-size="11.5" font-weight="700" fill="currentColor">Zone C</text>
  <text x="56" y="208" font-size="10" fill="currentColor" opacity="0.72">demand 90</text>
  <rect x="36" y="236" width="168" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="56" y="256" font-size="11.5" font-weight="700" fill="currentColor">Zone D</text>
  <text x="56" y="272" font-size="10" fill="currentColor" opacity="0.72">demand 70</text>
  <!-- facilities -->
  <rect x="556" y="60" width="168" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="576" y="82" font-size="11.5" font-weight="700" fill="currentColor">Facility 1</text>
  <text x="576" y="98" font-size="10" fill="currentColor" opacity="0.72">cap 160 · load 140</text>
  <rect x="556" y="142" width="168" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="576" y="164" font-size="11.5" font-weight="700" fill="currentColor">Facility 2</text>
  <text x="576" y="180" font-size="10" fill="currentColor" opacity="0.72">cap 90 · load 90 (full)</text>
  <rect x="556" y="224" width="168" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6"/>
  <text x="576" y="246" font-size="11.5" font-weight="700" fill="currentColor">Facility 3</text>
  <text x="576" y="262" font-size="10" fill="currentColor" opacity="0.72">cap 120 · load 70</text>
  <!-- assignment edges (xᵢⱼ) -->
  <line x1="204" y1="66" x2="555" y2="80" stroke="currentColor" stroke-width="1.6" opacity="0.55" marker-end="url(#alloc-arr)"/>
  <line x1="204" y1="130" x2="555" y2="90" stroke="currentColor" stroke-width="1.6" opacity="0.55" marker-end="url(#alloc-arr)"/>
  <line x1="204" y1="194" x2="555" y2="164" stroke="currentColor" stroke-width="1.6" opacity="0.55" marker-end="url(#alloc-arr)"/>
  <!-- D's preferred (shortest) edge to saturated Facility 2, blocked -->
  <line x1="204" y1="256" x2="555" y2="172" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.32"/>
  <text x="372" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.55">nearest, but cⱼ exhausted</text>
  <!-- D spills to Facility 3 -->
  <line x1="204" y1="262" x2="555" y2="244" stroke="currentColor" stroke-width="1.8" opacity="0.7" marker-end="url(#alloc-arr)"/>
  <text x="372" y="285" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">spill assignment</text>
  <text x="380" y="312" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Capacity constraint Σ dᵢ·xᵢⱼ ≤ cⱼ overrides minimum-travel-time preference, redirecting saturated demand</text>
</svg>

The objective minimizes total weighted travel time while enforcing each facility's capacity ceiling and assigning every demand zone exactly once:

$$
\begin{aligned}
\text{Minimize:} \quad & \sum_{i}\sum_{j} \text{demand}_i \cdot \text{distance}_{ij} \cdot x_{ij} \\
\text{Subject to:} \quad & \sum_{j} x_{ij} = 1, \quad \forall\, i \\
& \sum_{i} \text{demand}_i \cdot x_{ij} \le \text{capacity}_j, \quad \forall\, j \\
& x_{ij} \in \{0, 1\}
\end{aligned}
$$

The implementation below builds the assignment in `PuLP` over the network travel-time matrix, sorts every index by a stable ID so the model is deterministic, and logs the solver's convergence status and objective value for the audit trail:

```python
# pinned: pulp==2.8.0, pandas==2.2.2, numpy==1.26.4
import pulp, pandas as pd, hashlib, json, logging

log = logging.getLogger("alloc.solve")

def allocate(demand: pd.Series, capacity: pd.Series, tt: pd.DataFrame,
             penalty: float | None = None) -> pd.DataFrame:
    """
    demand  : zone_id -> demand units
    capacity: facility_id -> ceiling (same temporal unit as demand)
    tt      : DataFrame [zone_id x facility_id] of network travel time (minutes)
    penalty : per-unit cost for soft over-capacity (None = hard constraint)
    """
    zones = sorted(demand.index)          # deterministic ordering
    facs  = sorted(capacity.index)

    prob = pulp.LpProblem("capacitated_allocation", pulp.LpMinimize)
    x = {(i, j): pulp.LpVariable(f"x_{i}_{j}", cat="Binary") for i in zones for j in facs}

    over = {}
    if penalty is not None:               # soft-constraint surge slack
        over = {j: pulp.LpVariable(f"over_{j}", lowBound=0) for j in facs}

    prob += pulp.lpSum(demand[i] * tt.at[i, j] * x[(i, j)] for i in zones for j in facs) \
            + pulp.lpSum(penalty * over[j] for j in over)

    for i in zones:                       # each zone assigned exactly once
        prob += pulp.lpSum(x[(i, j)] for j in facs) == 1
    for j in facs:                        # capacity ceiling (hard or soft)
        load = pulp.lpSum(demand[i] * x[(i, j)] for i in zones)
        prob += load <= capacity[j] + (over[j] if j in over else 0)

    status = prob.solve(pulp.PULP_CBC_CMD(msg=False))
    rows = [{"zone_id": i, "facility_id": j,
             "demand": demand[i], "travel_min": tt.at[i, j]}
            for i in zones for j in facs if x[(i, j)].value() == 1]
    result = pd.DataFrame(rows).sort_values(["zone_id", "facility_id"])

    cfg = json.dumps({"zones": zones, "facilities": facs, "penalty": penalty}, sort_keys=True)
    log.info(json.dumps({"event": "solve_complete",
                         "status": pulp.LpStatus[status],
                         "objective": pulp.value(prob.objective),
                         "config_sha256": hashlib.sha256(cfg.encode()).hexdigest()}))
    return result
```

## Parameter Selection & Tuning

Three parameter families govern allocation behavior and each must be set deliberately, not left at defaults. The **capacity ceiling per facility** should be expressed at the same temporal granularity as demand and discounted for realistic occupancy — a hospital's licensed bed count is not its usable surge capacity once diversion thresholds and staffing ratios are applied. Encode the effective ceiling, not the nameplate figure, and log which discount was used.

The **impedance ceiling** (the maximum travel time at which a zone-facility pair is even eligible) is the lever that controls feasibility versus equity. Set it too tight and rural zones become infeasible; too loose and the optimizer routes patients past clinically reasonable limits. Service-specific thresholds matter: ICU and trauma assignments warrant stricter ceilings than general medical-surgical, and pediatric or stroke-ready routing carries its own weights.

The **soft-constraint penalty** governs surge behavior. With a hard ceiling the LP is infeasible the instant aggregate demand exceeds aggregate capacity; introduce the `over_j` slack variable with a per-unit `penalty` to let the model overflow gracefully and report *where* and *by how much* capacity is breached. Tune the penalty and the impedance ceiling together with an automated grid or Bayesian sweep, scoring each combination on total weighted travel time, the count of over-capacity facilities, and the equity spread, so the chosen configuration trades efficiency against resilience explicitly rather than by accident.

## Statistical Validation & Equity Auditing

Allocation outputs require statistical validation before operational deployment. Compute spatial autocorrelation (Global and Local Moran's I) on assignment residuals to detect clustering of underserved zones, and run residual analysis between predicted and observed utilization to confirm calibration. For distributional fairness across socioeconomic strata, integrate the [spatial equity index calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — Gini coefficients and Lorenz curves quantify whether the allocation concentrates burden on already-disadvantaged populations.

Validation pipelines should execute automated hypothesis testing:

- **Kolmogorov–Smirnov tests** for travel-time distribution alignment against the prior period
- **Chi-square goodness-of-fit** for facility utilization patterns versus expected load
- **Monte Carlo simulation** to stress-test the assignment under stochastic demand shocks

Version-control every validation metric alongside the model parameters that produced it, so a regulatory reviewer can reproduce both the allocation and the evidence that it passed.

## Allocation Is a Policy Statement in Arithmetic Form

Every allocation model embeds an objective, and the objective is a value judgement that the code
makes look like a technical default. Three objectives are common, they are mutually incompatible,
and they place clinics in different towns:

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three allocation objectives and the very different siting decisions each produces on identical demand data" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Objectives, Three Different Clinics</title>
  <desc>The same demand surface solved under three objectives. Minimising total travel time places the facility in the population centre and leaves the sparse periphery with the longest trips. Minimising the worst-case trip places it toward the periphery, raising the average for everyone to lower the maximum for a few. Maximising coverage within a thirty-minute threshold places it where the most people fall inside the threshold, which is a third location again. Each is defensible; none is neutral.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same demand, three objectives, three sites</text>
  <rect x="20" y="58" width="200" height="164" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <rect x="250" y="58" width="200" height="164" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <rect x="480" y="58" width="200" height="164" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.4"/>
  <circle cx="86" cy="110" r="14" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="112" cy="130" r="19" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="92" cy="152" r="12" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="176" cy="96" r="7" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="192" cy="188" r="6" fill="currentColor" fill-opacity="0.16" stroke="none"/>
  <circle cx="316" cy="110" r="14" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="342" cy="130" r="19" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="322" cy="152" r="12" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="406" cy="96" r="7" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="422" cy="188" r="6" fill="currentColor" fill-opacity="0.16" stroke="none"/>
  <circle cx="546" cy="110" r="14" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="572" cy="130" r="19" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="552" cy="152" r="12" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="636" cy="96" r="7" fill="currentColor" fill-opacity="0.16" stroke="none"/><circle cx="652" cy="188" r="6" fill="currentColor" fill-opacity="0.16" stroke="none"/>
  <path d="M104,124 L114,144 L94,144 Z" fill="currentColor" opacity="0.95"/>
  <path d="M382,146 L392,166 L372,166 Z" fill="currentColor" opacity="0.95"/>
  <path d="M576,124 L586,144 L566,144 Z" fill="currentColor" opacity="0.95"/>
  <circle cx="576" cy="134" r="34" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="5 3"/>
  <text x="120" y="244" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">min total travel</text>
  <text x="350" y="244" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">min worst-case trip</text>
  <text x="580" y="244" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">max coverage &#8804; 30 min</text>
  <text x="120" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">efficient; abandons the edge</text>
  <text x="350" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">fairer tail; worse average</text>
  <text x="580" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">threshold decides everything</text>
  <text x="350" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The triangle moves because the objective moved, not because the data did</text>
  <text x="350" y="310" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">Name the objective in the report, next to the map, in the words a commissioner would use</text>
</svg>

The third panel deserves particular care because its threshold does double duty. A coverage
objective at thirty minutes and the same objective at forty-five minutes are different policies, not
different tunings, and the second will often site the facility somewhere the first would never
consider. Whenever a coverage model is used, the threshold has to be sourced from a standard — a
statutory access requirement, an accreditation rule, a published clinical guideline — rather than
chosen because it produced a defensible-looking map.

The audit consequence is that an allocation run's provenance record must carry the objective
function name, the threshold if one applies, and the capacity constraints as supplied, because those
three items determine the answer more than the road network does. A reviewer handed only the
resulting site list cannot reconstruct any of them.

## Edge Cases & Failure Modes

Production allocation pipelines fail in characteristic ways, and each needs an explicit guard:

- **Infeasible LP (demand exceeds capacity).** A hard-constraint model returns `Infeasible` the moment Σ demand > Σ reachable capacity. Detect the status, fall back to the soft-penalty formulation, and surface the over-capacity facilities rather than emitting an empty assignment.
- **Island zones with no reachable facility.** A demand zone whose nearest facility lies beyond the impedance ceiling makes the `Σ_j x_ij = 1` constraint impossible. Pre-screen for orphan zones, log them as access gaps, and relax the ceiling for those zones only — never silently drop them.
- **Transboundary CRS drift.** Facilities and demand zones ingested in different projections produce nonsense travel distances. Enforce one canonical projected CRS at ingestion and assert it on every layer before the solver runs.
- **Zero or null demand zones.** Zones with zero demand inflate the variable count without affecting the objective; filter them before building the model. Null demand must error at the schema gate, never default to zero.
- **Memory and runtime for large N.** A binary p-median has |zones| × |facilities| variables; past roughly 50,000 zones the MILP becomes intractable. Switch to a min-cost-flow / transportation formulation with fractional assignment, or pre-cluster demand into representative bins, and cap the solver wall-clock with a logged time limit so a runaway solve cannot stall the pipeline.

## Compliance & Audit Controls

Operational deployment requires a fault-tolerant, audit-ready architecture. Orchestrate batch runs via Apache Airflow or Prefect with explicit retry logic and exponential backoff for routing-API failures, and run every spatial operation in isolated Docker containers with pinned dependency versions to prevent environment drift.

Determinism is a compliance requirement, not a convenience: sort zones and facilities by stable IDs before building the model (as the code above does) so re-running identical inputs reproduces an identical assignment bit-for-bit. Hash the full configuration — zone set, facility set, capacity ceilings, impedance ceiling, penalty — with SHA-256 and record the digest with every run, so any allocation decision can be tied back to the exact parameters that produced it.

Emit structured JSON logs at every stage capturing input dataset checksums and row counts, CRS transformation and validation flags, routing-engine version and graph build timestamp, solver convergence status and objective value, and equity-metric outputs with any threshold violations. Persist the assignment output with an explicit, documented schema — `zone_id`, `facility_id`, `demand`, `travel_min`, `run_sha256`, `model_version` — and attach ISO 19115 lineage metadata (source, transformation steps, parameter configuration) so the data product is self-describing. Ship logs to a centralized SIEM or object store with immutable retention to satisfy both internal governance and external HIPAA / GDPR audit.

### Capacity that changes by hour and by day

Every model on this page treats capacity as a single number per facility, and that simplification
is usually acceptable for planning and never acceptable for operational response. A clinic with
forty appointment slots has none of them available on a Sunday, and an emergency department's
effective capacity varies more within a week than it does between quarters. When the question is
strategic — where should the next facility go — a single annualized capacity figure is the right
input. When the question is operational — where should today's overflow be directed — the model
needs a capacity vector indexed by time, and the allocation has to be re-solved on the same cadence
as the decision it supports.

Record which of the two questions a given run answers in the output metadata. A planning allocation
reused as an operational one is a specific and recurring failure, and the two are indistinguishable
once the numbers are in a spreadsheet.

## Related Topics

- [Healthcare Access & Network Analysis Automation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/) — the parent collection this method belongs to.
- [Modeling Hospital Bed Capacity with Network Analysis](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/modeling-hospital-bed-capacity-with-network-analysis/) — the surge-specialized instance of this allocation formulation.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — produces the network impedance surface the allocator consumes.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — audits the distributional fairness of an allocation.
- [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — hardens the routing calls that feed the travel-time matrix.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the projection enforcement every distance calculation depends on.
