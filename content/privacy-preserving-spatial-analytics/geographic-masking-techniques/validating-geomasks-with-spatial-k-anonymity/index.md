---
title: "Validating Geomasks with Spatial K-Anonymity"
description: "A geomask is only defensible once you prove each masked point achieves spatial k-anonymity — at least k residents plausibly closer to the mask than the true location — by counting population within the displacement disc."
slug: "validating-geomasks-with-spatial-k-anonymity"
type: "article"
breadcrumb: "Validating Geomasks"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Validating Geomasks with Spatial K-Anonymity

Part of [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/), this guide covers the step most masking pipelines skip: proving the mask worked. A displacement radius is an *input* to privacy, not evidence of it. The defensible metric is spatial k-anonymity — the number of residents who are at least as close to the masked point as the true one — and it must be computed per point against a real population surface, then asserted against a target before any release.

## Problem Context & Constraints

Setting a minimum displacement radius feels like it guarantees privacy, but it does not, because privacy depends on *people*, not distance. Moving a point 500 metres in a dense apartment district places thousands of candidate households between the mask and the truth; the identical 500-metre move on a rural road may leave a single farmhouse as the obvious source. The parameter that protects one point under-protects the other, and the only way to tell them apart is to count who actually lives inside the displacement.

Spatial k-anonymity makes that count the definition. A masked location $x'$ provides k-anonymity for a true location $x$ if at least $k$ residents are as close to $x'$ as $x$ is — formally, if the disc centered on the masked point with radius equal to the mask distance contains at least $k$ people:

$$k(x') = \big|\{\,p : d(p, x') \le d(x, x')\,\}\big| \ge k_{\text{target}}.$$

The disc radius is not a free parameter here; it is exactly the realized displacement of that point. Every resident inside the disc is at least as plausible a source as the true patient, so if the disc holds $k$ people, the true patient is one of $k$ equally-consistent candidates. If it holds one, the mask names them. The broader treatment of this guarantee for microdata releases is in [Spatial K-Anonymity for Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/); here it is applied narrowly as a mask validator.

Three constraints shape a correct validation:

- **The disc radius is the mask distance, per point.** You need both the true and masked coordinates to compute it — validation is an internal, privileged step that reads true locations but must never log them.
- **Population comes from a real surface.** A census block/block-group layer with counts, or a gridded population raster, supplies the residents to count; a uniform assumption defeats the purpose.
- **The gate is a hard minimum, not an average.** A mean achieved $k$ of 500 is worthless if one point achieves $k=2$. The release must be gated on the *minimum* achieved $k$ across all points.

Counting residents inside the displacement disc is the whole validation, and the picture makes the definition concrete.

<svg viewBox="0 0 560 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Spatial k-anonymity of a geomask: a disc centered on the masked point with radius equal to the distance to the true location, counting the residents inside" style="width:100%;max-width:560px;display:block;margin:1.5rem auto">
  <title>Counting Population Within the Displacement Disc</title>
  <desc>A masked point sits at the center of a disc whose radius equals the distance to the true location, which lies on the disc boundary. Resident dots fall inside and outside the disc. The residents inside the disc are the ones at least as close to the masked point as the true patient, and their count is the achieved spatial k-anonymity. Here seven residents fall inside, so k equals seven, which must meet or exceed the target.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ka-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.7"/>
    </marker>
  </defs>
  <circle cx="240" cy="220" r="140" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <circle cx="200" cy="180" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="270" cy="160" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="180" cy="240" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="300" cy="235" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="225" cy="275" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="320" cy="195" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="165" cy="205" r="4.5" fill="currentColor" opacity="0.8"/>
  <circle cx="445" cy="140" r="4.5" fill="currentColor" opacity="0.3"/>
  <circle cx="485" cy="300" r="4.5" fill="currentColor" opacity="0.3"/>
  <circle cx="130" cy="350" r="4.5" fill="currentColor" opacity="0.3"/>
  <rect x="234" y="214" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="240" y="205" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">masked point x'</text>
  <line x1="240" y1="220" x2="355" y2="300" stroke="currentColor" stroke-width="1.6" opacity="0.8" marker-end="url(#ka-arr)"/>
  <text x="352" y="253" text-anchor="start" font-size="9.5" fill="currentColor" opacity="0.75">r = d(x', true)</text>
  <circle cx="355" cy="300" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="368" y="312" text-anchor="start" font-size="10" font-weight="700" fill="currentColor">true location</text>
  <text x="240" y="392" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">residents inside the disc = achieved k (here 7) — must be &#8805; target</text>
  <rect x="150" y="406" width="14" height="10" fill="currentColor" opacity="0.8"/>
  <text x="172" y="415" text-anchor="start" font-size="9.5" fill="currentColor" opacity="0.75">inside disc (counted)</text>
  <circle cx="360" cy="411" r="4.5" fill="currentColor" opacity="0.3"/>
  <text x="372" y="415" text-anchor="start" font-size="9.5" fill="currentColor" opacity="0.75">outside (not counted)</text>
</svg>

Spatial k-anonymity is measured, not assumed, and the measurement is a count of plausible
households rather than a distance:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same displacement distance yielding very different spatial k values in an urban block and a rural area" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Same 400 m Displacement, Two Very Different k Values</title>
  <desc>Two panels with an identical four-hundred-metre displacement circle drawn around a masked point. In the dense urban panel the circle encloses about 180 households, so spatial k is 180 and the case is well hidden. In the rural panel the same circle encloses three households, so spatial k is 3 and the case is nearly identified despite having moved exactly as far. Distance is not the guarantee; the household count inside the displacement region is.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Distance moved is not the guarantee &#8212; households enclosed is</text>
  <text x="175" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">urban block</text>
  <text x="525" y="54" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">rural township</text>
  <circle cx="175" cy="150" r="64" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <circle cx="525" cy="150" r="64" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <g opacity="0.8">
  <circle cx="132" cy="118" r="2" fill="currentColor"/><circle cx="146" cy="118" r="2" fill="currentColor"/><circle cx="160" cy="118" r="2" fill="currentColor"/><circle cx="174" cy="118" r="2" fill="currentColor"/><circle cx="188" cy="118" r="2" fill="currentColor"/><circle cx="202" cy="118" r="2" fill="currentColor"/><circle cx="216" cy="118" r="2" fill="currentColor"/>
  <circle cx="132" cy="132" r="2" fill="currentColor"/><circle cx="146" cy="132" r="2" fill="currentColor"/><circle cx="160" cy="132" r="2" fill="currentColor"/><circle cx="174" cy="132" r="2" fill="currentColor"/><circle cx="188" cy="132" r="2" fill="currentColor"/><circle cx="202" cy="132" r="2" fill="currentColor"/><circle cx="216" cy="132" r="2" fill="currentColor"/>
  <circle cx="132" cy="146" r="2" fill="currentColor"/><circle cx="146" cy="146" r="2" fill="currentColor"/><circle cx="160" cy="146" r="2" fill="currentColor"/><circle cx="188" cy="146" r="2" fill="currentColor"/><circle cx="202" cy="146" r="2" fill="currentColor"/><circle cx="216" cy="146" r="2" fill="currentColor"/>
  <circle cx="132" cy="160" r="2" fill="currentColor"/><circle cx="146" cy="160" r="2" fill="currentColor"/><circle cx="160" cy="160" r="2" fill="currentColor"/><circle cx="174" cy="160" r="2" fill="currentColor"/><circle cx="188" cy="160" r="2" fill="currentColor"/><circle cx="202" cy="160" r="2" fill="currentColor"/><circle cx="216" cy="160" r="2" fill="currentColor"/>
  <circle cx="132" cy="174" r="2" fill="currentColor"/><circle cx="146" cy="174" r="2" fill="currentColor"/><circle cx="160" cy="174" r="2" fill="currentColor"/><circle cx="174" cy="174" r="2" fill="currentColor"/><circle cx="188" cy="174" r="2" fill="currentColor"/><circle cx="202" cy="174" r="2" fill="currentColor"/><circle cx="216" cy="174" r="2" fill="currentColor"/>
  <circle cx="146" cy="188" r="2" fill="currentColor"/><circle cx="160" cy="188" r="2" fill="currentColor"/><circle cx="174" cy="188" r="2" fill="currentColor"/><circle cx="188" cy="188" r="2" fill="currentColor"/><circle cx="202" cy="188" r="2" fill="currentColor"/>
  </g>
  <circle cx="490" cy="120" r="2.6" fill="currentColor" opacity="0.85"/>
  <circle cx="556" cy="168" r="2.6" fill="currentColor" opacity="0.85"/>
  <circle cx="512" cy="192" r="2.6" fill="currentColor" opacity="0.85"/>
  <circle cx="175" cy="150" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <circle cx="525" cy="150" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <text x="175" y="240" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">spatial k = 180</text>
  <text x="525" y="240" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">spatial k = 3</text>
  <text x="175" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">displacement 400 m</text>
  <text x="525" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">displacement 400 m</text>
  <text x="350" y="286" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Validate on the minimum k across all released points, never on the mean</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `numpy` 1.26.4

Input state assumed by the code:

- **Masked points** from the masking step, in a projected metric CRS, each row carrying its masked `geometry`, the true coordinates `true_x`/`true_y` in the same CRS (privileged, never logged), and a stable `record_key`.
- **A population layer** in the *same* CRS: census blocks or block groups as polygons with a population count column, or a gridded raster. The examples below use a polygon layer with area-weighted apportionment; when finer realism is needed, refine the population surface with land use as in [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/).

## Step-by-Step Solution

For each masked point, the validator computes the mask distance, builds the displacement disc, and sums the population it contains by area-weighting each intersecting block. It then asserts the per-point minimum meets the target and reports the achieved distribution — logging only counts, never a true coordinate.

```python
# Per-point spatial k-anonymity validation of a geomask.
# Pinned: geopandas==0.14.4, numpy==1.26.4, shapely==2.0.4, pyproj==3.6.1
import logging
import numpy as np
import geopandas as gpd
from shapely import STRtree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("geomask_kanon")

def population_in_disc(disc, blocks, tree, block_pop, block_area):
    """Area-weighted population inside a disc, assuming within-block homogeneity."""
    # STRtree gives candidate blocks whose bbox intersects the disc.
    candidates = tree.query(disc)
    total = 0.0
    for idx in candidates:
        inter = disc.intersection(blocks.geometry.iloc[idx])
        if inter.is_empty:
            continue
        # fraction of the block covered by the disc -> that fraction of its people
        total += block_pop[idx] * (inter.area / block_area[idx])
    return total

def validate_geomask(masked: gpd.GeoDataFrame, blocks: gpd.GeoDataFrame,
                     *, target_k: int, pop_col: str = "pop") -> gpd.GeoDataFrame:
    """Compute achieved spatial k per masked point and gate on the minimum."""
    if masked.crs != blocks.crs:
        raise ValueError("Masked points and population layer must share a CRS.")

    block_pop = blocks[pop_col].to_numpy(float)
    block_area = blocks.geometry.area.to_numpy(float)
    tree = STRtree(blocks.geometry.values)

    achieved = np.empty(len(masked))
    for i, row in enumerate(masked.itertuples()):
        # radius = realized mask distance (uses true coords; never logged)
        r = float(np.hypot(row.geometry.x - row.true_x,
                           row.geometry.y - row.true_y))
        disc = row.geometry.buffer(r)
        achieved[i] = population_in_disc(disc, blocks, tree, block_pop, block_area)

    out = masked.copy()
    out["achieved_k"] = achieved
    out["k_pass"] = achieved >= target_k

    n_fail = int((~out["k_pass"]).sum())
    log.info("k-anon validation n=%d target_k=%d min_k=%.1f median_k=%.1f fails=%d",
             len(out), target_k, float(achieved.min()),
             float(np.median(achieved)), n_fail)
    if n_fail:
        # Do NOT release: some points are under-protected. Re-mask the failures
        # with a larger radius, or aggregate them, before publishing.
        log.warning("%d points below target_k — release blocked", n_fail)
    return out
```

The release gate is the `min_k` line, not the median. A point whose disc holds fewer than `target_k` residents must be re-masked with a larger radius (see [Donut Geomasking for Patient Address Points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/)) or dropped to an aggregate, and only after every point passes may the layer be published.

## Validation & Edge Cases

**1. Points that fail the floor in low density.** The most common failure is a sparse-rural point whose disc, however large, still contains fewer than `target_k` people. Enlarging the radius helps up to a point, but a genuinely isolated household cannot be made k-anonymous by displacement alone:

```text
INFO k-anon validation n=4820 target_k=25 min_k=3.0 median_k=488.2 fails=11
WARNING 11 points below target_k — release blocked
```

Eleven points cannot be safely masked at this radius. The correct response is to re-mask those records with a density-adaptive radius or aggregate them to an areal unit — never to lower `target_k` to make the batch pass, which is fitting the guarantee to the data instead of the data to the guarantee.

**2. Within-block homogeneity is an assumption.** Area-weighting spreads a block's population uniformly across its polygon, which overcounts residents in the uninhabited half of a block that is mostly parkland or water. This *inflates* achieved $k$ and can pass a point that is really under-protected. Where blocks are large or heterogeneous, refine the population surface with a dasymetric land-use step before validating, so residents are counted where they actually live.

**3. Edge-of-study-area truncation.** A disc that extends beyond the population layer's extent counts only the residents inside the frame, under-estimating $k$ near the boundary. That direction is conservative — it fails safe — but it can block otherwise-fine points, so pad the population layer at least one maximum-mask-radius beyond the reporting boundary before validating.

**4. Determinism of the check.** Validation must be reproducible alongside the mask. Because it reads the masked layer and a fixed population layer with no randomness, re-running it reproduces the same achieved-$k$ vector exactly — record the population layer's version hash so a reviewer validates against the identical surface.

The validation report is what a reviewer reads, and one distributional summary answers the question
they will actually ask:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The distribution of achieved spatial k across a released case file, with a threshold line and a tail of failing records" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Achieved-k Distribution Is the Validation Report</title>
  <desc>A histogram of achieved spatial k across all released case points. The bulk of the distribution sits well above the declared threshold of twenty-five, but a tail of fourteen records falls below it and four fall below five. Those eighteen records are the entire finding: they must be re-masked with a larger radius, aggregated, or withheld, and the mean k of 96 tells a reviewer nothing about them.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The mean is 96. The eighteen records below the line are the report.</text>
  <line x1="70" y1="230" x2="70" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="70" y1="230" x2="626" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="80" y="212" width="30" height="18" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.2" opacity="0.9"/>
  <rect x="112" y="200" width="30" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.2" opacity="0.9"/>
  <rect x="144" y="188" width="30" height="42" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="176" y="150" width="30" height="80" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="208" y="108" width="30" height="122" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="240" y="74" width="30" height="156" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="272" y="62" width="30" height="168" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="304" y="80" width="30" height="150" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="336" y="106" width="30" height="124" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="368" y="134" width="30" height="96" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="400" y="160" width="30" height="70" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="432" y="182" width="30" height="48" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="464" y="198" width="30" height="32" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="496" y="210" width="30" height="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="528" y="218" width="30" height="12" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="560" y="224" width="30" height="6" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <line x1="144" y1="230" x2="144" y2="52" stroke="currentColor" stroke-width="1.6" opacity="0.75" stroke-dasharray="6 4"/>
  <text x="152" y="66" font-size="9.5" font-weight="700" fill="currentColor">declared threshold k = 25</text>
  <text x="112" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">18 records</text>
  <text x="112" y="102" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">below it</text>
  <line x1="112" y1="108" x2="112" y2="192" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="80" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1</text>
  <text x="272" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100</text>
  <text x="464" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">400</text>
  <text x="330" y="268" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">achieved spatial k per released point (log scale)</text>
  <text x="330" y="290" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">Report the minimum, the count below threshold, and what was done with them</text>
</svg>

## Compliance Notes

- **Log counts, not coordinates.** The validator reads true locations to compute each disc radius, but only the achieved $k$, the target, the minimum, and the fail count may be written to any log. The true coordinate is used and discarded in memory.
- **Gate on the minimum, and keep the evidence.** Persist the per-point `achieved_k` (or at least the batch minimum) as the auditable proof the guarantee held, alongside the population layer version and the target. This is the counterpart to the mask's logged seed: together they show both *what* mask was applied and *that* it was sufficient.
- **Block, don't downgrade.** A failing batch must halt the release. Lowering `target_k` to clear the gate converts a documented under-protection into a silent one and is the single most damaging shortcut in a disclosure workflow.

Validation closes the loop opened by masking: the seed and radii prove the mask is reproducible, and the achieved $k$ proves it is private. Only with both in the audit record is a point-level health release defensible.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Validate a Geomask With Spatial K-Anonymity",
  "description": "Prove each masked health point achieves spatial k-anonymity by counting the population within its displacement disc against a real population surface and gating the release on the minimum achieved k.",
  "step": [
    { "@type": "HowToStep", "name": "Align inputs", "text": "Put the masked points, their privileged true coordinates, and the population layer in one projected metric CRS." },
    { "@type": "HowToStep", "name": "Build each displacement disc", "text": "For every point compute the mask distance from true to masked location and buffer the masked point by that radius." },
    { "@type": "HowToStep", "name": "Count population in the disc", "text": "Area-weight each intersecting census block by the fraction the disc covers and sum to get the achieved k, using an STRtree to find candidate blocks." },
    { "@type": "HowToStep", "name": "Gate on the minimum", "text": "Assert the minimum achieved k across all points meets the target, and block the release if any point fails." },
    { "@type": "HowToStep", "name": "Remediate failures", "text": "Re-mask under-protected points with a larger or density-adaptive radius or aggregate them, and never lower the target k to force a pass." }
  ]
}
</script>

## Related Topics

- [Spatial K-Anonymity for Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the general guarantee this page applies specifically as a mask validator.
- [Donut Geomasking for Patient Address Points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/) — produces the masked points and the radii this validation checks.
- [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) — the parent guide on displacement families and the privacy-utility tradeoff.
