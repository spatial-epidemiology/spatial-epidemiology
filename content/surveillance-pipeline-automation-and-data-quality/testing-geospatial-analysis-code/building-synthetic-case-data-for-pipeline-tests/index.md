---
title: "Building Synthetic Case Data for Pipeline Tests"
description: "Test fixtures that look like surveillance data, carry known answers, and contain no one. Generating a synthetic geography, a population surface, cases with planted structure and messy addresses — all from a seed, and all safe to commit."
slug: "building-synthetic-case-data-for-pipeline-tests"
type: "howto"
breadcrumb: "Synthetic Test Data"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Building Synthetic Case Data for Pipeline Tests

This guide, part of [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/), builds the fixture a surveillance pipeline needs to be testable by anyone: a complete, realistic-shaped dataset with known answers, generated from a seed, containing no real person.

## Problem Context & Constraints

The pipeline code that most needs testing — geocoding, exposure joins, suppression — handles addresses and case locations. That makes it the code most likely to be tested only inside the protected environment, by whoever has access, on real data, with no known right answer. The consequence is predictable: those stages accumulate bugs that nobody outside a small group can find.

The obvious shortcut — jittering real case locations to make a "de-identified" fixture — is a disclosure. A jittered point set is a geomasked release, and it will be committed to a repository with far broader access than the case file, copied into continuous integration logs, and forked by contractors. It is exactly the product the privacy section of this site describes how to review, created without review.

A synthetic fixture avoids both problems, provided it meets three constraints. **It must be realistic in the ways the code cares about** — irregular polygons with islands and slivers, a population surface with urban and rural contrast, addresses in messy formats — or the tests will pass on easy inputs. **It must carry known answers** — a planted cluster at a known place, a known true rate per area, a known number of unassignable records — so tests can assert correctness rather than only stability. And **it must be generated from a seed**, so it is reproducible and so any fixture can be regenerated rather than stored.

<svg viewBox="0 0 780 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Layers of a synthetic fixture generated from one seed, each carrying a known answer" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Seed, Five Layers, Every Answer Known</title>
  <desc>A stack of generated layers from a single seed. First a synthetic geography of irregular areas nested into larger districts, including an island and a sliver. Second a population surface with an urban core and rural periphery. Third background cases drawn in proportion to population, giving a known true rate per area. Fourth a planted cluster at a recorded centre and radius. Fifth an address layer in which a known share are deliberately malformed or unassignable. Beside each layer is the known answer it lets a test assert.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every layer is generated, so every correct answer is known</text>
  <rect x="40" y="46" width="340" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="210" y="71" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">1 · Geography with islands and slivers</text>
  <text x="400" y="71" font-size="9.5" fill="currentColor" opacity="0.8">known: nesting, neighbours, islands</text>
  <rect x="40" y="96" width="340" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="210" y="121" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">2 · Population surface</text>
  <text x="400" y="121" font-size="9.5" fill="currentColor" opacity="0.8">known: denominator per area</text>
  <rect x="40" y="146" width="340" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="210" y="171" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 · Background cases at a set rate</text>
  <text x="400" y="171" font-size="9.5" fill="currentColor" opacity="0.8">known: true rate everywhere</text>
  <rect x="40" y="196" width="340" height="40" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="210" y="221" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">4 · Planted cluster</text>
  <text x="400" y="221" font-size="9.5" fill="currentColor" opacity="0.8">known: centre, radius, excess</text>
  <rect x="40" y="246" width="340" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="210" y="271" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">5 · Messy addresses</text>
  <text x="400" y="271" font-size="9.5" fill="currentColor" opacity="0.8">known: share unassignable, by type</text>
  <text x="620" y="176" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">seed 20260918</text>
  <text x="620" y="194" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">regenerates all five</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `geopandas` 0.14.4, `shapely` 2.0.4, `pandas` 2.2.2, `scipy` 1.13.1
- The pipeline's working coordinate reference system
- A list of the address malformations the real feed produces, from the geocoding error log
- The detection effect sizes the pipeline is expected to find, so the planted cluster is realistic

## Step-by-Step Solution

Generate the layers in order from one seed, recording every known answer in a manifest that tests read.

```python
# Seeded synthetic surveillance fixture with a manifest of known answers.
# Pinned: numpy==1.26.4, geopandas==0.14.4, shapely==2.0.4, pandas==2.2.2, scipy==1.13.1
import json
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
from scipy.spatial import Voronoi
from shapely.geometry import Point, Polygon, box

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("fixtures.synthetic")

CRS = "EPSG:5070"
EXTENT = (0.0, 0.0, 60_000.0, 60_000.0)


def synthetic_areas(rng, n_areas=60, n_districts=6) -> gpd.GeoDataFrame:
    """Irregular areas from a clipped Voronoi tessellation, nested into districts."""
    minx, miny, maxx, maxy = EXTENT
    seeds = rng.uniform([minx, miny], [maxx, maxy], size=(n_areas, 2))
    pad = np.array([[minx - 1e5, miny - 1e5], [maxx + 1e5, miny - 1e5],
                    [minx - 1e5, maxy + 1e5], [maxx + 1e5, maxy + 1e5]])
    vor = Voronoi(np.vstack([seeds, pad]))
    frame = box(*EXTENT)
    polys = []
    for i in range(n_areas):
        region = vor.regions[vor.point_region[i]]
        if -1 in region or not region:
            continue
        polys.append(Polygon(vor.vertices[region]).intersection(frame))
    gdf = gpd.GeoDataFrame({"geoid": [f"A{i:03d}" for i in range(len(polys))]},
                           geometry=polys, crs=CRS)
    # Districts: group areas by k-means-like nearest seed, giving clean nesting.
    dseeds = rng.uniform([minx, miny], [maxx, maxy], size=(n_districts, 2))
    c = np.c_[gdf.geometry.centroid.x, gdf.geometry.centroid.y]
    gdf["district"] = [f"D{np.argmin(((dseeds - p) ** 2).sum(1))}" for p in c]
    # One offshore island and one sliver, deliberately.
    island = box(maxx + 2_000, maxy - 8_000, maxx + 6_000, maxy - 4_000)
    sliver = box(minx + 30_000, miny, minx + 30_004, miny + 5_000)
    extra = gpd.GeoDataFrame({"geoid": ["ISLAND", "SLIVER"],
                              "district": ["D0", "D1"]},
                             geometry=[island, sliver], crs=CRS)
    return pd.concat([gdf, extra], ignore_index=True)


def population(rng, areas: gpd.GeoDataFrame, core=(20_000.0, 35_000.0)) -> pd.Series:
    """Denser near an urban core; the known denominator per area."""
    c = areas.geometry.centroid
    d = np.hypot(c.x - core[0], c.y - core[1])
    base = 25_000 * np.exp(-d / 12_000) + 400
    return pd.Series(np.round(base * rng.uniform(0.8, 1.2, len(areas))).astype(int),
                     index=areas.index, name="population")


def cases(rng, areas, pop, rate=0.002, cluster=None) -> tuple[gpd.GeoDataFrame, dict]:
    """Background cases at a fixed rate plus an optional planted cluster."""
    pts, planted = [], []
    for idx, row in areas.iterrows():
        n = rng.poisson(rate * pop[idx])
        minx, miny, maxx, maxy = row.geometry.bounds
        while n > 0:
            p = Point(rng.uniform(minx, maxx), rng.uniform(miny, maxy))
            if row.geometry.contains(p):
                pts.append(p); planted.append(False); n -= 1
    truth = {"background_rate": rate}
    if cluster:
        cx, cy, r, k = cluster["x"], cluster["y"], cluster["radius"], cluster["n"]
        rr = r * np.sqrt(rng.uniform(0, 1, k)); tt = rng.uniform(0, 2 * np.pi, k)
        for a, b in zip(cx + rr * np.cos(tt), cy + rr * np.sin(tt)):
            pts.append(Point(a, b)); planted.append(True)
        truth["cluster"] = cluster
    gdf = gpd.GeoDataFrame({"case_id": [f"C{i:06d}" for i in range(len(pts))],
                            "planted": planted}, geometry=pts, crs=CRS)
    return gdf, truth


MALFORMATIONS = ("po_box", "rural_route", "missing_number", "zip_only", "clean")


def addresses(rng, n: int, shares=(0.03, 0.02, 0.05, 0.04, 0.86)) -> pd.DataFrame:
    """Synthetic address strings with a KNOWN share of each malformation."""
    kinds = rng.choice(MALFORMATIONS, size=n, p=shares)
    num = rng.integers(1, 9999, n)
    street = rng.choice(["OAK", "MAPLE", "RIVER", "HILL", "MAIN"], n)
    text = []
    for k, a, s in zip(kinds, num, street):
        text.append({"po_box": f"PO BOX {a}", "rural_route": f"RR {a % 9 + 1} BOX {a}",
                     "missing_number": f"{s} ST", "zip_only": "",
                     "clean": f"{a} {s} ST"}[k])
    return pd.DataFrame({"address": text, "kind": kinds})


def build_fixture(seed: int, out_dir: str) -> dict:
    rng = np.random.default_rng(seed)
    areas = synthetic_areas(rng)
    areas["population"] = population(rng, areas)
    cluster = {"x": 41_000.0, "y": 18_000.0, "radius": 1_500.0, "n": 90}
    pts, truth = cases(rng, areas, areas["population"], cluster=cluster)
    addr = addresses(rng, len(pts))
    pts = pts.join(addr)
    manifest = {"seed": seed, "crs": CRS, "n_areas": int(len(areas)),
                "n_cases": int(len(pts)), "truth": truth,
                "unassignable_kinds": ["po_box", "rural_route", "zip_only"],
                "expected_unassignable": int(addr["kind"].isin(
                    ["po_box", "rural_route", "zip_only"]).sum()),
                "islands": ["ISLAND"], "slivers": ["SLIVER"]}
    areas.to_parquet(f"{out_dir}/areas.parquet")
    pts.to_parquet(f"{out_dir}/cases.parquet")
    with open(f"{out_dir}/manifest.json", "w") as fh:
        json.dump(manifest, fh, indent=2)
    log.info("fixture seed=%d areas=%d cases=%d unassignable=%d",
             seed, manifest["n_areas"], manifest["n_cases"],
             manifest["expected_unassignable"])
    return manifest
```

The manifest is what makes the fixture a test oracle rather than just test data. Every property a test might want to assert — the planted cluster's location, the expected number of unassignable records, which areas are islands — is written down at generation time, so a test compares the pipeline's output to a known answer instead of to "whatever it produced last time".

The deliberate island and sliver matter as much as the planted cluster. Real boundary files contain both, and the spatial weights and geometry checks that fail on them are exactly the code a clean, all-convex synthetic geography never exercises.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Real-data fixtures compared with synthetic fixtures on disclosure risk, known answers and who can run the tests" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Why Synthetic Beats Jittered Real Data</title>
  <desc>Three comparisons between a fixture made by jittering real case points and a fully synthetic fixture. On disclosure, the jittered fixture is a masked release requiring review and the synthetic one contains nobody. On known answers, the jittered fixture has none because the truth is the real data, while the synthetic one records every answer in its manifest. On reach, the jittered fixture can only be used by people with protected access, while the synthetic one can be committed, run in continuous integration and shared with contractors.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A jittered real dataset is a release, not a fixture</text>
  <line x1="260" y1="48" x2="260" y2="248" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <line x1="490" y1="48" x2="490" y2="248" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <text x="375" y="64" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">jittered real points</text>
  <text x="605" y="64" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">fully synthetic</text>
  <text x="40" y="104" font-size="10" font-weight="700" fill="currentColor">disclosure risk</text>
  <text x="375" y="104" text-anchor="middle" font-size="9.5" fill="currentColor">a masked release</text>
  <text x="605" y="104" text-anchor="middle" font-size="9.5" fill="currentColor">contains nobody</text>
  <line x1="36" y1="118" x2="700" y2="118" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="152" font-size="10" font-weight="700" fill="currentColor">known answers</text>
  <text x="375" y="152" text-anchor="middle" font-size="9.5" fill="currentColor">none recorded</text>
  <text x="605" y="152" text-anchor="middle" font-size="9.5" fill="currentColor">all in the manifest</text>
  <line x1="36" y1="166" x2="700" y2="166" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="200" font-size="10" font-weight="700" fill="currentColor">who can run tests</text>
  <text x="375" y="200" text-anchor="middle" font-size="9.5" fill="currentColor">protected users only</text>
  <text x="605" y="200" text-anchor="middle" font-size="9.5" fill="currentColor">anyone, in CI</text>
  <line x1="36" y1="214" x2="700" y2="214" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="40" y="240" font-size="10" font-weight="700" fill="currentColor">regenerable</text>
  <text x="375" y="240" text-anchor="middle" font-size="9.5" fill="currentColor">no, it must be stored</text>
  <text x="605" y="240" text-anchor="middle" font-size="9.5" fill="currentColor">yes, from the seed</text>
  <text x="360" y="282" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Every row favours synthetic; realism is the only thing it has to earn</text>
</svg>

## Validation & Edge Cases

**Fixtures that are too clean.** A synthetic geography of Voronoi cells with no islands, slivers or multipart features lets the weights and overlay code pass untested. Add the awkward cases deliberately, and add a new one each time a real defect is found.

**Addresses that do not resemble the feed.** The malformation list should come from the geocoding stage's actual error log, not from imagination. When the real feed develops a new failure pattern, add it to the generator.

**Planted effects that are trivially strong.** A cluster of 500 extra cases on a background of 100 tests nothing. Size the planted excess at the effect the pipeline is expected to detect, and add one below the limit to confirm the null behaviour.

**Real place names and street names.** Synthetic addresses using a real street name and a real house-number range in a real town are closer to a real address than they look. Use invented names, or a coordinate system that does not correspond to any real place.

**Fixture drift.** If the generator changes, the fixture changes, and stored regression outputs become invalid. Version the generator and record its version in the manifest.

```text
INFO fixtures.synthetic fixture seed=20260918 areas=62 cases=1184 unassignable=108
```

Sizing the planted cluster is a calibration exercise in its own right, and the useful sizes bracket the method's detection limit:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Detection probability against planted excess, with test fixtures placed above and below the detection limit" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Plant Effects on Both Sides of the Detection Limit</title>
  <desc>An S-shaped curve of detection probability against the size of the planted excess. Very small excesses are almost never detected and very large ones almost always are. The useful fixtures sit on either side of the steep middle: one planted comfortably above the limit, which the method must find, and one just below it, which the method should usually miss. A trivially large planted cluster in the flat upper region tests nothing, because any method would pass.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A trivially strong planted cluster tests nothing</text>
  <line x1="90" y1="224" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="224" x2="650" y2="224" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,220 C200,218 260,210 320,170 C370,130 400,80 470,64 C540,58 600,56 645,56" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <circle cx="300" cy="184" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="290" y="206" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">just below: should miss</text>
  <circle cx="440" cy="70" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="450" y="96" font-size="9.5" font-weight="700" fill="currentColor">above: must find</text>
  <rect x="540" y="50" width="110" height="174" fill="currentColor" fill-opacity="0.06"/>
  <text x="595" y="130" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">trivial:</text>
  <text x="595" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">tests nothing</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">size of the planted excess</text>
  <text x="74" y="137" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 137)">detection probability</text>
</svg>

## Compliance Notes

Record the generator version, the seed, the manifest and the source of the malformation list for every fixture. The fixture itself contains no protected information and can be committed, shared with contractors and run in any continuous integration service.

State in the repository that fixtures are fully synthetic and must remain so. The erosion happens gradually — someone adds "a few real problem addresses to make the test realistic" — and it converts a safe repository into a disclosure. A review rule that any fixture change must regenerate from the seeded generator, rather than hand-editing the data files, prevents it structurally.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a Seeded Synthetic Surveillance Fixture With Known Answers",
  "description": "Generate a synthetic geography, population, background cases, a planted cluster and messy addresses from one seed, and record every correct answer in a manifest the tests read.",
  "step": [
    { "@type": "HowToStep", "name": "Generate awkward geography", "text": "Build irregular nested areas from a clipped tessellation and add a deliberate island and sliver so weights and overlay code are exercised." },
    { "@type": "HowToStep", "name": "Add a population surface", "text": "Create an urban-to-rural population gradient that serves as the known denominator for every area." },
    { "@type": "HowToStep", "name": "Draw background cases at a set rate", "text": "Place cases in proportion to population at a fixed rate so the true rate in every area is known." },
    { "@type": "HowToStep", "name": "Plant a realistic cluster", "text": "Add excess cases at a recorded centre and radius sized to the effect the pipeline is expected to detect." },
    { "@type": "HowToStep", "name": "Generate messy addresses", "text": "Produce address strings with a known share of each malformation taken from the real geocoding error log, using invented names." },
    { "@type": "HowToStep", "name": "Write the manifest", "text": "Record the seed, generator version and every known answer so tests compare pipeline output to ground truth rather than to a previous run." }
  ]
}
</script>

## Related Topics

- [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/) — the parent guide and the test layers these fixtures feed.
- [Simulating Outbreaks to Measure Detection Power](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/simulating-outbreaks-to-measure-detection-power/) — the same planted-signal idea used to quantify a method's sensitivity.
- [Handling PO Box and Rural Route Addresses in Case Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/handling-po-box-and-rural-route-addresses-in-case-data/) — the real address problems the malformation list reproduces.
