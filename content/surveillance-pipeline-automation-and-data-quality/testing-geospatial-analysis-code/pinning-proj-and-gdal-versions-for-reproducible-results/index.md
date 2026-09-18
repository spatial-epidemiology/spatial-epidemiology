---
title: "Pinning PROJ and GDAL Versions for Reproducible Results"
description: "A projection engine upgrade can move coordinates by metres without an error — through a new transformation grid, a changed default pipeline or a datum realisation update. Pinning the library and its data together, and proving an upgrade changed nothing that matters."
slug: "pinning-proj-and-gdal-versions-for-reproducible-results"
type: "howto"
breadcrumb: "Pinning PROJ and GDAL"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Pinning PROJ and GDAL Versions for Reproducible Results

This guide, part of [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/), deals with the dependency that most often changes a surveillance pipeline's output without anyone changing the pipeline: the coordinate transformation engine and its data.

## Problem Context & Constraints

The projection engine underneath almost every Python geospatial stack does more than arithmetic. For a given pair of coordinate reference systems it chooses a *transformation pipeline* — which datum shift, which grid file, which method — from a database of candidates, based on what is available and what the area of use is. That choice depends on three things that change independently: the library version, the version of its database, and which grid files happen to be installed.

A change in any of them can move coordinates. Installing a new geodetic grid can switch a transformation from a ballistic approximation to a grid-based one and shift points by a metre or more. A database update can change the preferred transformation between two datums. A new library default can alter how an ambiguous request is resolved. None of these raise an error. All of them change which tract some addresses land in.

Three constraints follow. **Pin the library and its data together**, because pinning one without the other leaves the dominant source of variation free. **Record the transformation actually used**, not just the systems requested, because the same request can resolve differently on two machines. And **treat an upgrade as a change to the analysis**, validated by a differential comparison against the pinned version.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same coordinate transformation request resolving to different pipelines depending on library, database and installed grids" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Request, Several Possible Answers</title>
  <desc>A single request to transform coordinates from one datum to another enters a resolver. The resolver consults three independently versioned inputs: the library version, the transformation database version, and the set of installed grid files. Depending on those, it chooses one of several transformation pipelines — a grid-based shift, a fourteen-parameter Helmert, or a ballistic no-op — each producing coordinates that differ by up to a few metres. The note records that pinning the library alone leaves the database and grids free to change the answer.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The engine chooses the math; three versioned inputs decide what it chooses</text>
  <rect x="30" y="118" width="170" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="115" y="142" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Transform request</text>
  <text x="115" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">datum A to datum B</text>
  <line x1="200" y1="148" x2="250" y2="148" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="250" y="108" width="190" height="80" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="345" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Pipeline resolver</text>
  <text x="345" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">picks the best available</text>
  <rect x="250" y="44" width="190" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="345" y="66" text-anchor="middle" font-size="9.5" fill="currentColor">library version</text>
  <line x1="345" y1="80" x2="345" y2="108" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="250" y="216" width="92" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="296" y="238" text-anchor="middle" font-size="9" fill="currentColor">database</text>
  <rect x="348" y="216" width="92" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="394" y="238" text-anchor="middle" font-size="9" fill="currentColor">grid files</text>
  <line x1="296" y1="216" x2="296" y2="188" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="394" y1="216" x2="394" y2="188" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="440" y1="148" x2="490" y2="148" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="490" y="56" width="260" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="620" y="82" text-anchor="middle" font-size="9.5" fill="currentColor">grid-based shift</text>
  <rect x="490" y="126" width="260" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="620" y="152" text-anchor="middle" font-size="9.5" fill="currentColor">parameterised Helmert</text>
  <rect x="490" y="196" width="260" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="620" y="222" text-anchor="middle" font-size="9.5" fill="currentColor">ballistic approximation</text>
  <text x="620" y="268" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">answers differ by up to metres</text>
  <text x="390" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">Pin all three, and record which pipeline was actually used</text>
</svg>

## Prerequisites

- `python` 3.11
- `pyproj` 3.6.1 with its bundled or system projection library, `rasterio` 1.3.10, `pandas` 2.2.2
- A lock file or container image mechanism that pins native libraries as well as Python packages
- A regression fixture of coordinates spanning the jurisdiction, including its edges
- Access to the transformation grids the jurisdiction requires

## Step-by-Step Solution

Capture the full environment at runtime, record the resolved transformation for every pair the pipeline uses, and compare two environments on a fixture before accepting an upgrade.

```python
# Record the projection environment and the transformation actually used; diff upgrades.
# Pinned: pyproj==3.6.1, rasterio==1.3.10, pandas==2.2.2, numpy==1.26.4
import json
import logging

import numpy as np
import pandas as pd
import pyproj
from pyproj import CRS, Transformer
from pyproj.transformer import TransformerGroup

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("env.proj")


def projection_environment() -> dict:
    """Everything that can change a coordinate, captured at runtime."""
    import rasterio
    env = {
        "pyproj": pyproj.__version__,
        "proj": pyproj.proj_version_str,
        "proj_database": pyproj.database.get_database_metadata("DATABASE.LAYOUT.VERSION.MAJOR"),
        "epsg_version": pyproj.database.get_database_metadata("EPSG.VERSION"),
        "gdal": rasterio.__gdal_version__,
        "data_dir": pyproj.datadir.get_data_dir(),
        "network_enabled": pyproj.network.is_network_enabled(),
    }
    log.info("projection environment: %s", json.dumps(env, sort_keys=True))
    return env


def resolved_transformation(src: str, dst: str, area=None) -> dict:
    """Which pipeline the engine will actually use, and what it could have used."""
    group = TransformerGroup(CRS(src), CRS(dst), always_xy=True, area_of_interest=area)
    chosen = group.transformers[0]
    missing = [op.name for op in group.unavailable_operations]
    out = {"src": src, "dst": dst, "chosen": chosen.description,
           "accuracy_m": chosen.accuracy, "pipeline": chosen.to_proj4() if hasattr(
               chosen, "to_proj4") else str(chosen),
           "better_but_unavailable": missing}
    if missing:
        log.warning("%s -> %s: more accurate operations unavailable (grids missing): %s",
                    src, dst, missing[:3])
    log.info("%s -> %s resolved to '%s' (accuracy %s m)",
             src, dst, chosen.description, chosen.accuracy)
    return out


def transform_fixture(points: pd.DataFrame, src: str, dst: str) -> pd.DataFrame:
    t = Transformer.from_crs(src, dst, always_xy=True)
    x, y = t.transform(points["lon"].to_numpy(), points["lat"].to_numpy())
    return pd.DataFrame({"pid": points["pid"], "x": x, "y": y})


def compare_environments(before: pd.DataFrame, after: pd.DataFrame,
                         tolerance_m: float = 0.05) -> dict:
    """Differential check for an upgrade: did any fixture point move materially?"""
    m = before.merge(after, on="pid", suffixes=("_old", "_new"))
    d = np.hypot(m["x_new"] - m["x_old"], m["y_new"] - m["y_old"])
    out = {"n": int(len(m)), "max_shift_m": float(d.max()),
           "p99_shift_m": float(np.percentile(d, 99)),
           "n_over_tolerance": int((d > tolerance_m).sum()),
           "tolerance_m": tolerance_m}
    (log.info if out["n_over_tolerance"] == 0 else log.error)(
        "upgrade diff: max=%.4f m p99=%.4f m over_tol=%d of %d",
        out["max_shift_m"], out["p99_shift_m"], out["n_over_tolerance"], out["n"])
    return out
```

Recording the resolved transformation, not just the requested systems, is what makes a run reproducible in fact rather than in principle. Two runs that both asked for the same source and target systems may have used different operations; the provenance row that says which operation was chosen, with its stated accuracy, is the only evidence that they did or did not.

The warning about better operations being unavailable is worth treating as a finding. It means the engine fell back to a less accurate transformation because a grid file was not installed — which is common in minimal container images and is exactly how two environments running the same code produce coordinates a metre apart.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of coordinate shifts across a fixture between two environments, with the tolerance marked" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>What an Upgrade Diff Looks Like</title>
  <desc>A histogram of the distance each fixture point moved between the pinned environment and a candidate upgrade. Most points moved by less than a millimetre, reflecting floating-point differences only. A distinct group in the south-east of the jurisdiction moved by about one point two metres, because the upgrade installed a newer geodetic grid covering that region. The tolerance of five centimetres is marked, and the moved group lies entirely beyond it, so the upgrade must be treated as a change to the analysis rather than accepted silently.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Most points did not move; a whole region moved by a metre</text>
  <line x1="80" y1="232" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="232" x2="660" y2="232" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="88" y="60" width="50" height="172" fill="currentColor" fill-opacity="0.3"/>
  <rect x="144" y="206" width="50" height="26" fill="currentColor" fill-opacity="0.2"/>
  <rect x="520" y="170" width="50" height="62" fill="currentColor" fill-opacity="0.34"/>
  <line x1="220" y1="232" x2="220" y2="60" stroke="currentColor" stroke-width="1.6" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="228" y="74" font-size="9.5" font-weight="700" fill="currentColor">5 cm tolerance</text>
  <text x="112" y="52" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">floating point</text>
  <text x="545" y="160" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">south-east region</text>
  <text x="545" y="146" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">new grid installed</text>
  <text x="112" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&lt;1 mm</text>
  <text x="220" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">5 cm</text>
  <text x="545" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">~1.2 m</text>
  <text x="370" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">distance each fixture point moved between environments</text>
</svg>

## Validation & Edge Cases

**Network-enabled grid fetching.** Some configurations download grids on demand, which means the transformation used depends on network availability at run time. Disable it for production and install the required grids explicitly.

**Pinning Python packages but not native libraries.** A lock file that pins the Python binding but lets the system library float leaves the most important component unpinned. Pin the container image or use wheels that bundle the library, and record the native version at runtime.

**Fixtures that do not cover the grid regions.** A fixture concentrated in one metropolitan area will miss a shift confined to a region covered by a newly installed grid. Spread fixture points across the whole jurisdiction, including its edges.

**Axis order.** A change in how an ambiguous system's axis order is interpreted swaps latitude and longitude for every point, which the differential comparison catches as an enormous shift. Always request an explicit axis order.

**Developer laptops that differ from production.** An analyst reproducing a result on a laptop
with a system-installed library of a different version will get slightly different coordinates and
may conclude the pipeline is wrong. Publish the container image used in production and make it the
supported way to reproduce any run, rather than documenting the version numbers and hoping.

**Raster reprojection and resampling defaults.** The raster library's resampling behaviour and its
handling of nodata at edges also change between versions, and an exposure surface reprojected under
two versions can differ at every cell boundary. Include a small raster in the regression fixture and
compare it cell by cell alongside the point transformations.

**Epoch-dependent coordinate systems.** Dynamic datums tie coordinates to an observation epoch, and a
transformation that ignores the epoch is only approximately right. Where the pipeline uses such a
system, record the epoch with the data, and include it in the environment check so an upgrade that
starts honouring epochs is detected rather than silently changing results.

**Accepting a real improvement.** Sometimes the upgrade is more correct — a better grid is genuinely more accurate. Accept it deliberately, rerun the regression fixture, update stored outputs in a reviewed change, and record the date so trend analyses can account for it.

```text
INFO env.proj projection environment: {"epsg_version": "v11.004", "gdal": "3.8.5", "network_enabled": false, "proj": "9.4.0", "pyproj": "3.6.1"}
WARNING env.proj EPSG:4269 -> EPSG:6318: more accurate operations unavailable (grids missing): ['NAD83 to NAD83(2011) (NADCON5)']
ERROR env.proj upgrade diff: max=1.2184 m p99=1.1702 m over_tol=318 of 4000
```

The recommended practice — one published container image as the supported way to reproduce a run — replaces a set of version numbers that drift independently:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Independently drifting environments compared with one pinned image shared by production and reproduction" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>One Image, Every Environment</title>
  <desc>On the left, three environments each assembled independently: production, an analyst's laptop and a reviewer's workstation, each with a slightly different projection library, database and grid set, so the same code yields coordinates that differ between them. On the right, one pinned container image containing the library, its database and the required grids is used by all three, so the coordinates agree everywhere and a reproduction is a true reproduction.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Reproduce with the production image, not with a version list</text>
  <rect x="30" y="50" width="320" height="190" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="190" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Assembled separately</text>
  <rect x="50" y="88" width="280" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="190" y="111" text-anchor="middle" font-size="9" fill="currentColor">production: library 9.4, grids A+B</text>
  <rect x="50" y="132" width="280" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="190" y="155" text-anchor="middle" font-size="9" fill="currentColor">laptop: library 9.2, grid A only</text>
  <rect x="50" y="176" width="280" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="190" y="199" text-anchor="middle" font-size="9" fill="currentColor">reviewer: library 9.5, network grids</text>
  <text x="190" y="230" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">three sets of coordinates</text>
  <rect x="390" y="50" width="320" height="190" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="550" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">One pinned image</text>
  <rect x="440" y="96" width="220" height="60" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="550" y="120" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">library + database + grids</text>
  <text x="550" y="140" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">one digest</text>
  <text x="550" y="186" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">production, laptop, reviewer</text>
  <text x="550" y="230" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">one set of coordinates</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">record the image digest in every run's provenance</text>
</svg>

## Compliance Notes

Write the projection environment and every resolved transformation into the run's provenance row. For a published product, include the transformation description and its stated accuracy in the metadata, because a recipient reprojecting your data needs to know which operation you used to reproduce your coordinates.

Treat an engine upgrade with the same governance as a method change. It can move case locations across area boundaries, which can move counts across suppression thresholds and change cluster membership. The differential comparison report, the decision to accept or reject, and the reviewer belong in the change record — and where the upgrade is accepted mid-series, the date belongs in the metadata of every trend product that spans it.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Pin and Validate the Coordinate Transformation Environment",
  "description": "Pin the projection library, its database and transformation grids together, record the transformation actually used, and accept upgrades only after a differential comparison on a jurisdiction-wide fixture.",
  "step": [
    { "@type": "HowToStep", "name": "Pin library and data together", "text": "Fix the projection library, its database version and the installed grid files in one container image or lock mechanism, including native libraries." },
    { "@type": "HowToStep", "name": "Disable on-demand grid fetching", "text": "Turn off network grid downloading in production and install required grids explicitly so the chosen transformation does not depend on connectivity." },
    { "@type": "HowToStep", "name": "Record the environment at runtime", "text": "Capture library, database and data directory versions in every run's provenance rather than trusting the lock file." },
    { "@type": "HowToStep", "name": "Record the resolved transformation", "text": "Log which operation the engine chose for each coordinate system pair, its stated accuracy, and any better operation that was unavailable." },
    { "@type": "HowToStep", "name": "Diff before upgrading", "text": "Transform a fixture spread across the whole jurisdiction in both environments and report the maximum and high-percentile shifts against a declared tolerance." },
    { "@type": "HowToStep", "name": "Govern accepted changes", "text": "Treat a material shift as a method change, update stored regression output in a reviewed change, and record the date in trend product metadata." }
  ]
}
</script>

## Related Topics

- [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/) — the parent guide and the regression layer this protects.
- [Handling Datum Shifts Between NAD83 Realizations](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/handling-datum-shifts-between-nad83-realizations/) — the geodetic change most likely to surface in an upgrade.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — choosing the systems whose transformations this pins.
