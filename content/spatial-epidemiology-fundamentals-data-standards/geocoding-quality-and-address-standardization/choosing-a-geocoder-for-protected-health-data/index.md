---
title: "Choosing a Geocoder for Protected Health Data"
description: "How to evaluate in-house, hosted and hybrid geocoding against the constraint that matters most for surveillance work — that a street address plus a diagnosis is protected health information the moment it leaves your network."
slug: "choosing-a-geocoder-for-protected-health-data"
type: "article"
breadcrumb: "Choosing a Geocoder"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Choosing a Geocoder for Protected Health Data

Geocoder selection is usually argued on match rate and cost, and for surveillance work both are secondary. The binding constraint is that an address paired with a reportable condition is protected health information, so the question of which service sees it comes before the question of how well it performs. This guide, part of [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/), sets out how to evaluate the three deployment models against that constraint and how to run a comparison that produces a defensible decision.

## Problem Context & Constraints

Three deployment models cover almost every real option. An **in-house geocoder** runs inside the agency network against a reference layer the agency holds; nothing leaves. A **hosted service** accepts addresses over the network and returns coordinates. A **hybrid** matches locally against a parcel or address-point file and sends only the residue — typically the hardest ten to twenty percent — to a hosted service.

The compliance analysis differs sharply across the three, and it does not reduce to whether a vendor will sign a business associate agreement. A signed agreement makes disclosure permissible; it does not make it invisible. Every hosted call creates a record of an address at a third party, usually with a timestamp, often with an IP address identifying the submitting agency, and sometimes retained in logs for a period the agency does not control. For a reportable condition with stigma attached, that is a meaningful exposure even where it is lawful.

Against that sits a real analytic cost. Public reference layers are less complete than commercial composites, and the gap concentrates in new construction and in rural addressing — exactly the strata whose under-representation the [match-rate bias diagnostic](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) is designed to catch. Choosing the in-house option to avoid disclosure can therefore introduce a selection bias, and that trade has to be made explicitly rather than by default.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three geocoder deployment models compared by what leaves the network, match performance and operating burden" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Each Deployment Model Costs You</title>
  <desc>Three deployment models compared across three dimensions. In-house geocoding sends nothing outside the network, achieves a rooftop-or-better rate near eighty-two percent, and carries a high operating burden because the reference layer must be maintained. A hosted service sends every address to a third party, achieves ninety-three percent, and carries almost no operating burden. The hybrid model sends only the local-match residue, about fourteen percent of records, achieves ninety-one percent, and carries a moderate burden.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three models, and the trade is not subtle</text>
  <text x="300" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">addresses leaving the network</text>
  <text x="480" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">rooftop or better</text>
  <text x="620" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">operating burden</text>
  <text x="16" y="100" font-size="10.5" font-weight="700" fill="currentColor">In-house</text>
  <rect x="212" y="76" width="176" height="42" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="300" y="102" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">none</text>
  <rect x="404" y="76" width="152" height="42" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="480" y="102" text-anchor="middle" font-size="10" fill="currentColor">82%</text>
  <rect x="566" y="76" width="118" height="42" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="625" y="102" text-anchor="middle" font-size="10" fill="currentColor">high</text>
  <text x="16" y="158" font-size="10.5" font-weight="700" fill="currentColor">Hosted</text>
  <rect x="212" y="134" width="176" height="42" rx="5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="300" y="160" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">every record</text>
  <rect x="404" y="134" width="152" height="42" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="480" y="160" text-anchor="middle" font-size="10" fill="currentColor">93%</text>
  <rect x="566" y="134" width="118" height="42" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="625" y="160" text-anchor="middle" font-size="10" fill="currentColor">low</text>
  <text x="16" y="216" font-size="10.5" font-weight="700" fill="currentColor">Hybrid</text>
  <rect x="212" y="192" width="176" height="42" rx="5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="300" y="218" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">14% residue only</text>
  <rect x="404" y="192" width="152" height="42" rx="5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="480" y="218" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">91%</text>
  <rect x="566" y="192" width="118" height="42" rx="5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="625" y="218" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">moderate</text>
  <text x="350" y="266" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The hybrid row buys most of the hosted match rate for a seventh of the exposure</text>
  <text x="350" y="286" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">which is why it is the default for reportable-condition surveillance in most agencies</text>
</svg>

## Prerequisites

- A written statement of which conditions in scope are considered sensitive, since the answer changes the acceptable exposure
- An **evaluation sample** of 2,000–5,000 real addresses from the surveillance stream, stratified by county and by rurality, with a hand-verified subset of 200 for positional truth
- Legal review capacity to read a candidate vendor's data-retention and sub-processor terms, not only their agreement willingness
- `python` 3.11, `pandas` 2.2.2, `geopandas` 1.0.1, `pyproj` 3.6.1 for the positional comparison

## Step-by-Step Solution

Run the candidates against the same sample and score them on the three axes that decide the question. The comparison below reports positional error against the hand-verified subset rather than against each other, because two geocoders agreeing does not make either correct.

```python
# Compare geocoder candidates on match type, positional error and stratum coverage.
# Pinned: pandas==2.2.2, geopandas==1.0.1, numpy==1.26.4, pyproj==3.6.1
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("geocode.bakeoff")

METRIC_CRS = "EPSG:5070"   # CONUS Albers equal area — metres, so errors are metres


def positional_error(candidate: gpd.GeoDataFrame, truth: gpd.GeoDataFrame,
                     id_col: str = "record_id") -> pd.Series:
    """Distance in metres from each candidate coordinate to the verified location.

    Both frames are reprojected to a metric CRS first; comparing in degrees would
    make the same error look smaller at higher latitude."""
    a = candidate.set_index(id_col).to_crs(METRIC_CRS)
    b = truth.set_index(id_col).to_crs(METRIC_CRS)
    common = a.index.intersection(b.index)
    d = a.loc[common].geometry.distance(b.loc[common].geometry)
    log.info("positional error on %d verified records: median %.1f m, p90 %.1f m, max %.1f m",
             len(d), d.median(), d.quantile(0.9), d.max())
    return d


def score_candidate(name: str, gdf: gpd.GeoDataFrame, truth: gpd.GeoDataFrame,
                    stratum: str = "rurality") -> dict:
    """One row of the comparison table."""
    precise = gdf["match_rank"] <= 1
    by_stratum = gdf.assign(ok=precise).groupby(stratum)["ok"].mean()
    spread = float(by_stratum.max() - by_stratum.min())
    err = positional_error(gdf, truth)
    row = {
        "candidate": name,
        "precise_rate": float(precise.mean()),
        "stratum_spread": spread,          # the equity number, not the headline number
        "median_error_m": float(err.median()),
        "p90_error_m": float(err.quantile(0.9)),
        "worst_stratum": by_stratum.idxmin(),
    }
    log.info("%s: precise %.1f%%, spread %.1f pp, median err %.1f m",
             name, 100 * row["precise_rate"], 100 * spread, row["median_error_m"])
    return row


def residue_share(local: gpd.GeoDataFrame) -> float:
    """Fraction of records a hybrid design would have to send outside.

    This is the number the compliance conversation actually turns on: it is the
    exposure the agency is buying the extra match rate with."""
    share = float((local["match_rank"] > 1).mean())
    log.info("hybrid residue: %.1f%% of records would leave the network", 100 * share)
    return share
```

Report `stratum_spread` beside `precise_rate` in every comparison. A candidate that matches 93% overall with a 20-point spread across rurality strata is worse for equity analysis than one that matches 88% with a 6-point spread, and the headline rate hides that completely.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A hybrid geocoding pipeline matching locally first and sending only the residue to a hosted service under an executed agreement" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Hybrid Pipeline and Its Single Exposure Point</title>
  <desc>Normalized addresses enter a local matcher running against an agency parcel and address-point file. Records that match locally never leave the network. The residue, about fourteen percent, passes through a single audited egress point to a hosted service under an executed agreement, and only the normalized street address is sent — no name, no diagnosis, no record identifier that could be linked back without the agency key. Returned coordinates rejoin the local file by a surrogate key.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="hy-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One egress point, carrying one field</text>
  <rect x="16" y="52" width="404" height="196" rx="9" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="218" y="74" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.8">inside the agency network</text>
  <rect x="36" y="92" width="150" height="52" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="111" y="114" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Normalized file</text>
  <text x="111" y="130" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">41,793 records</text>
  <line x1="186" y1="118" x2="216" y2="118" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#hy-arr)"/>
  <rect x="218" y="92" width="184" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="310" y="114" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Local matcher</text>
  <text x="310" y="130" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">parcel + address points</text>
  <rect x="36" y="170" width="184" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="128" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">matched locally</text>
  <text x="128" y="210" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">86% &#183; never leaves</text>
  <rect x="240" y="170" width="162" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="321" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">residue</text>
  <text x="321" y="210" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">14% &#183; 5,851 records</text>
  <line x1="402" y1="198" x2="444" y2="198" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#hy-arr)"/>
  <rect x="446" y="160" width="238" height="76" rx="8" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.9" opacity="0.8"/>
  <text x="565" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Audited egress</text>
  <text x="565" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">normalized street address only</text>
  <text x="565" y="218" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">surrogate key, no diagnosis</text>
  <rect x="446" y="70" width="238" height="66" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="565" y="94" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Hosted service</text>
  <text x="565" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">under an executed agreement</text>
  <line x1="565" y1="158" x2="565" y2="138" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#hy-arr)"/>
  <text x="350" y="272" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The surrogate key is what makes the returned coordinates rejoinable without the vendor holding a link</text>
  <text x="350" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">and the egress point is what makes the exposure countable in an audit</text>
</svg>

## Validation & Edge Cases

**1. Verify the truth set independently.** Two hundred hand-verified locations is a small sample and it must not be built by asking a geocoder. Use parcel records, aerial imagery, or field verification, and record the method — a truth set derived from one candidate silently declares that candidate correct.

**2. Test the residue, not the whole file, for the hosted candidate.** A hosted service's headline match rate is measured on all addresses, and the ones that reach it in a hybrid design are the hard ones. Its performance on the residue is typically far below its published figure, and that is the number the hybrid decision depends on.

**3. Check retention terms, not only the agreement.** Ask specifically how long submitted addresses are retained, whether they are used to improve the vendor's reference layer, which sub-processors receive them, and in which jurisdictions they are stored. A willingness to sign is compatible with all of those being unacceptable.

**4. Confirm the egress carries one field.** The most common implementation defect in a hybrid design is sending the whole record because it was convenient. Assert the outbound payload's schema in code, so the constraint is enforced rather than remembered:

```text
INFO hybrid residue: 14.0% of records would leave the network
ERROR egress schema violation: payload contains ['address','dob','condition'] — expected ['address','surrogate_key']
```

**5. Re-run the comparison annually.** Reference layers and services both change, and a decision made three years ago against a then-current comparison is not evidence about today's options.

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Match rate against stratum spread for four geocoder candidates, showing that the highest overall rate has the worst equity profile" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Headline Rate Against Stratum Spread</title>
  <desc>Four candidate geocoders plotted by overall precise-match rate against the spread in that rate across rurality strata. The commercial composite has the highest overall rate at ninety-three percent but a nineteen-point spread. The hybrid design reaches ninety-one percent with an eight-point spread. The public reference layer reaches eighty-two percent with a six-point spread. A second commercial candidate reaches eighty-nine percent with a twenty-two point spread. The best headline number has the worst equity profile.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The best headline number has the worst equity profile</text>
  <rect x="79" y="56" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="239" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="244" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">80%</text>
  <text x="70" y="152" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">88%</text>
  <text x="70" y="62" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">96%</text>
  <text x="40" y="150" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 40 150)">overall rate</text>
  <circle cx="146" cy="216" r="12" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.7"/>
  <text x="146" y="194" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">public layer</text>
  <text x="146" y="240" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">82% &#183; spread 6</text>
  <circle cx="256" cy="112" r="14" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="2"/>
  <text x="256" y="88" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">hybrid</text>
  <text x="256" y="140" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">91% &#183; spread 8</text>
  <circle cx="466" cy="135" r="12" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.7"/>
  <text x="466" y="113" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">commercial B</text>
  <text x="466" y="160" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">89% &#183; spread 22</text>
  <circle cx="410" cy="89" r="12" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.7"/>
  <text x="410" y="67" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">commercial A</text>
  <text x="404" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">93% &#183; spread 19</text>
  <text x="146" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">5</text>
  <text x="330" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">13</text>
  <text x="530" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">22</text>
  <text x="330" y="282" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">spread across rurality strata (percentage points) &#8212; lower is fairer</text>
</svg>

**6. Ask what happens to the residue on the vendor's side over time.** A vendor that retains
submitted addresses to improve its reference layer is, in effect, accumulating a partial register of
the addresses your surveillance system has seen. Even without diagnoses attached, the pattern of
submissions can be informative, and the question of retention deserves an answer in writing rather
than an assurance in a sales call.

## Compliance Notes

- **Record the decision and its basis**, including the residue share the hybrid design implies and the strata each candidate serves worst. A geocoder choice is a design decision with epidemiological consequences and belongs in the same registry as the disclosure controls described in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).
- **Count the egress.** A hybrid design's compliance claim is that only the residue leaves; make that auditable by logging the outbound record count per run and reconciling it against the residue count.
- **Never send a condition code or a case identifier with an address.** The surrogate key exists so the vendor holds an address and a meaningless token, which is a materially different disclosure from an address and a diagnosis.
- **Re-evaluate after any vendor acquisition.** Sub-processor lists and storage jurisdictions change on acquisition, and an agreement that survives the change may cover a materially different data flow.

## Related Topics

- [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) — the parent guide covering match types, normalization and the audit record.
- [Measuring Geocoder Match-Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) — the diagnostic that turns stratum spread into a published number.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — where the vendor decision and its lawful basis are recorded.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose a geocoder for protected health data",
  "description": "Evaluate in-house, hosted and hybrid geocoding against disclosure exposure, overall match performance and equity across population strata, and record the decision defensibly.",
  "step": [
    { "@type": "HowToStep", "name": "State the exposure constraint first", "text": "Write down which conditions are in scope and what disclosure of an address paired with them would mean, before comparing match rates." },
    { "@type": "HowToStep", "name": "Build an independent truth set", "text": "Hand-verify 200 locations from parcel records or imagery rather than from any candidate geocoder, and record the verification method." },
    { "@type": "HowToStep", "name": "Score each candidate on three axes", "text": "Compute precise-match rate, the spread of that rate across rurality strata, and median and ninetieth-percentile positional error against the truth set in a metric CRS." },
    { "@type": "HowToStep", "name": "Measure the hybrid residue", "text": "Match locally first and compute the share of records that would have to leave the network, then test the hosted candidate on that residue rather than on the whole file." },
    { "@type": "HowToStep", "name": "Enforce and audit the egress schema", "text": "Assert in code that the outbound payload contains only a normalized address and a surrogate key, and reconcile the logged egress count against the residue count on every run." }
  ]
}
</script>
