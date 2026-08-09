---
title: "Geocoding Quality & Address Standardization"
description: "How to turn a surveillance address file into coordinates you can defend — normalization before matching, match-type accounting, differential match-rate bias, and the audit record a geocoded case layer has to carry."
slug: "geocoding-quality-and-address-standardization"
type: "topic"
breadcrumb: "Geocoding Quality"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Geocoding Quality & Address Standardization

Geocoding is the step where a surveillance dataset stops being a list of text strings and starts being a map, and it is the step where the largest and least visible errors enter. This guide is part of [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/), and it covers how to normalize addresses before they reach a matcher, how to account for match type rather than match rate, how to detect the differential non-match that silently biases every downstream statistic, and what an auditable geocoding record has to contain.

## Concept & Epidemiological Alignment

A geocoder answers a question that has no single correct answer: given a text string that a human wrote, where on the earth is it? Every implementation resolves that question through a cascade of increasingly approximate strategies, and the strategy that succeeded is far more important than the fact that something succeeded. A rooftop match places a case at a parcel; a street-interpolated match places it at a position estimated along a block face; a ZIP centroid match places it at the population-weighted middle of an area that may be forty kilometres across. All three are reported as "geocoded" by default, and only the first is safe to analyse at tract scale.

Three assumptions have to hold before geocoded case data is epidemiologically usable:

- **Match type is retained per record**, not summarized. A file with a 94% match rate and no match-type column cannot be validated, because the 94% may be nine parts rooftop and one part ZIP centroid, or the reverse, and those are different datasets.
- **Non-match is not random.** Addresses fail to match for reasons that correlate with rurality, housing type, recency of construction, and the administrative quality of the source system. Dropping non-matches therefore drops a non-random subset of cases, which is a selection bias, not a data-cleaning step.
- **The reference layer has a vintage.** A geocoder is only as current as the address range file behind it. A 2026 case in a subdivision built in 2024 cannot match against a 2022 reference, no matter how well the address is written.

<svg viewBox="0 0 700 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A geocoding cascade showing how a batch of raw addresses divides into rooftop, street-interpolated, ZIP centroid and unmatched outcomes" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Where a Batch of Addresses Actually Ends Up</title>
  <desc>A cascade of 42,007 raw case addresses. Normalization repairs 3,180 of them and rejects 214 as unusable. Of the 41,793 sent to the matcher, 29,704 return a rooftop parcel match, 8,102 return a street-interpolated position, 2,611 fall back to a ZIP code centroid, and 1,376 fail entirely. The headline match rate is 96.7 percent, but only 71 percent of the file is precise enough to analyse at census-tract scale, and the two figures are routinely confused.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="gc-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">&#8220;96.7% matched&#8221; and &#8220;71% usable at tract scale&#8221; are the same file</text>
  <rect x="20" y="52" width="150" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="95" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Raw addresses</text>
  <text x="95" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">42,007</text>
  <line x1="170" y1="80" x2="202" y2="80" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#gc-arr)"/>
  <rect x="204" y="52" width="150" height="56" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="279" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Normalized</text>
  <text x="279" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">41,793 &#183; 214 rejected</text>
  <line x1="354" y1="80" x2="386" y2="80" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#gc-arr)"/>
  <rect x="388" y="52" width="150" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="463" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Matcher</text>
  <text x="463" y="94" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">four outcomes below</text>
  <path d="M463,108 L463,132 L110,132 L110,158" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#gc-arr)"/>
  <path d="M463,108 L463,132 L290,132 L290,158" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#gc-arr)"/>
  <path d="M463,108 L463,132 L470,132 L470,158" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#gc-arr)"/>
  <path d="M463,108 L463,132 L640,132 L640,158" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#gc-arr)"/>
  <rect x="24" y="160" width="172" height="80" rx="7" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="110" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Rooftop / parcel</text>
  <text x="110" y="204" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">29,704</text>
  <text x="110" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">~5 m &#183; tract-safe</text>
  <rect x="204" y="160" width="172" height="80" rx="7" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="290" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Street-interpolated</text>
  <text x="290" y="204" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">8,102</text>
  <text x="290" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">~40 m &#183; tract-safe</text>
  <rect x="384" y="160" width="172" height="80" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="470" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">ZIP centroid</text>
  <text x="470" y="204" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">2,611</text>
  <text x="470" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">~2 km &#183; county only</text>
  <rect x="564" y="160" width="112" height="80" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="620" y="184" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Unmatched</text>
  <text x="620" y="204" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1,376</text>
  <text x="620" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">not random</text>
  <text x="350" y="272" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">The two dashed boxes are 9.5% of the file and 100% of the argument</text>
  <text x="350" y="294" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">promote them into a tract analysis and the tract rates are wrong; drop them and the sample is biased</text>
  <text x="350" y="316" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Carry them through with a match-type column and decide per analysis, not once for the file</text>
</svg>

The figure states the central discipline of the topic. There is no correct global decision about coarse matches, because the right answer depends on the geographic scale of the analysis about to be run. A county-level rate can absorb a ZIP centroid; a tract-level [Getis-Ord Gi\* hotspot detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) run cannot. Keeping the match type on every record is what lets the same geocoded file serve both analyses honestly.

## Match-Type Decision Table

| Match type | Typical positional error | Smallest defensible unit | Include in point-pattern work? |
|---|---|---|---|
| Parcel / rooftop | 5–15 m | Block group | Yes |
| Address-range interpolated | 30–80 m | Census tract | Yes, above ~200 m bands |
| Street-segment midpoint | 100–400 m | Census tract, with caution | No |
| ZIP / postal centroid | 1–8 km | County | No |
| Place or city centroid | 5–40 km | State | No |
| Unmatched | — | None | No — report, do not drop |

The right-hand column matters most for [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/), where a coarse match does not merely add noise. Centroid matches stack many cases at exactly the same coordinate, and a second-order estimator reads coincident points as extreme clustering at short distances — a manufactured signal that is indistinguishable from a real one without the match-type column.

## Spatial Data Prerequisites

- **A normalized address string, produced before matching, and retained.** The matcher's own parsing is a black box; a separately stored normalized form is what makes a non-match diagnosable.
- **A reference layer whose vintage is recorded** and whose coverage is known for the study extent. For US work this is usually a Census TIGER address-range file, a state or county parcel layer, or a commercial composite.
- **A declared coordinate reference on output.** Geocoders return WGS84 unless told otherwise; assert it rather than assume it, and reproject before any distance work per [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/).
- **A stable record identifier** that survives the round trip, so results can be joined back without matching on the address string a second time.
- **A defined handling rule for non-residential addresses** — correctional facilities, long-term care, shelters, hospitals — which are legitimate matches that must not be treated as residences.

## Production Implementation

The pipeline below separates normalization from matching, records the match type, and refuses to silently drop anything.

```python
# Normalize, geocode, and account for every record by match type.
# Pinned: python 3.11, pandas==2.2.2, geopandas==1.0.1, usaddress==0.5.10,
#         pyproj==3.6.1, requests==2.32.3
import hashlib
import json
import logging
import re
import pandas as pd
import geopandas as gpd
import usaddress

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("geocode.pipeline")

# Match types ordered from most to least precise. The ordinal is what downstream
# analyses filter on, so it is part of the published schema, not a debug field.
MATCH_RANK = {
    "parcel": 0, "rooftop": 0, "range_interpolated": 1,
    "street_center": 2, "zip_centroid": 3, "place_centroid": 4, "unmatched": 9,
}

DIRECTIONALS = {"N": "NORTH", "S": "SOUTH", "E": "EAST", "W": "WEST",
                "NE": "NORTHEAST", "NW": "NORTHWEST", "SE": "SOUTHEAST", "SW": "SOUTHWEST"}


def normalize(raw: str) -> dict:
    """Parse and canonicalize one address. Returns the parts plus a normalized string.

    Normalization is deliberately separate from matching: when a record fails to
    match, the stored normalized form is what tells you whether the address was
    malformed or the reference layer simply lacks it."""
    s = re.sub(r"\s+", " ", (raw or "").upper()).strip()
    s = s.replace(".", "").replace(",", " ")
    try:
        parts, _ = usaddress.tag(s)
    except usaddress.RepeatedLabelError:
        return {"ok": False, "reason": "unparseable", "normalized": s}

    number = parts.get("AddressNumber")
    street = parts.get("StreetName")
    if not number or not street:
        # No house number or no street name -> the matcher can only fall back to a
        # centroid, so reject here and route to manual review rather than accept a
        # ZIP-centroid "match" that will be indistinguishable later.
        return {"ok": False, "reason": "missing_number_or_street", "normalized": s}

    pre = DIRECTIONALS.get(parts.get("StreetNamePreDirectional", ""), parts.get("StreetNamePreDirectional", ""))
    post = DIRECTIONALS.get(parts.get("StreetNamePostDirectional", ""), parts.get("StreetNamePostDirectional", ""))
    stype = parts.get("StreetNamePostType", "")
    unit = parts.get("OccupancyIdentifier", "")

    normalized = " ".join(x for x in [number, pre, street, stype, post] if x)
    return {
        "ok": True, "normalized": normalized, "unit": unit,
        "city": parts.get("PlaceName", ""), "state": parts.get("StateName", ""),
        "zip": (parts.get("ZipCode", "") or "")[:5],
    }


def geocode_frame(df: pd.DataFrame, addr_col: str, id_col: str, geocode_batch) -> gpd.GeoDataFrame:
    """Normalize, submit to `geocode_batch`, and return every input row with a
    match_type. `geocode_batch` is any callable taking a list of normalized
    addresses and returning dicts with lon, lat and match_type."""
    df = df.sort_values(id_col).reset_index(drop=True)     # stable order => reproducible run
    parsed = df[addr_col].map(normalize)
    df["normalized_address"] = parsed.map(lambda p: p["normalized"])
    df["parse_ok"] = parsed.map(lambda p: p["ok"])
    df["reject_reason"] = parsed.map(lambda p: p.get("reason"))

    sendable = df.loc[df["parse_ok"]]
    log.info("normalized: %d parsed, %d rejected pre-match", len(sendable), len(df) - len(sendable))

    results = geocode_batch(sendable["normalized_address"].tolist())
    res = pd.DataFrame(results, index=sendable.index)
    df = df.join(res[["lon", "lat", "match_type"]])
    df["match_type"] = df["match_type"].fillna("unmatched")
    df["match_rank"] = df["match_type"].map(MATCH_RANK).fillna(9).astype(int)

    counts = df["match_type"].value_counts().to_dict()
    log.info("match-type counts: %s", json.dumps(counts, sort_keys=True))
    log.info("matched at tract-safe precision: %.1f%%",
             100.0 * (df["match_rank"] <= 1).mean())

    gdf = gpd.GeoDataFrame(
        df, geometry=gpd.points_from_xy(df["lon"], df["lat"]), crs="EPSG:4326")
    # Unmatched rows keep a null geometry on purpose: they stay in the file so the
    # denominator is reconstructable, and any spatial op must exclude them explicitly.
    gdf.loc[gdf["match_rank"] == 9, "geometry"] = None
    return gdf


def run_signature(config: dict) -> str:
    """Stable hash of everything that could move a coordinate."""
    return hashlib.sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()
```

Three details in that code carry most of the value. Rejecting a record *before* the matcher when it has no house number prevents the single most common quality failure, which is a partial address silently resolving to a postal centroid and entering the analysis as a match. Retaining unmatched rows with null geometry keeps the file's row count reconcilable against its source, which is the control that catches silent loss. And `match_rank` as an integer, rather than a free-text label, is what makes a downstream filter expressible as `match_rank <= 1` and auditable as a number.

The normalization step is worth spelling out field by field, because every one of its decisions is
reversible only if it was recorded. What reaches the matcher is a canonical string assembled from
parsed components, and what stays behind in the record is the evidence a reviewer needs when the
match later turns out to be wrong:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="One raw address parsed into components and reassembled into a canonical matcher string, with the unit and raw form retained separately" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Normalization Keeps, Drops and Rebuilds</title>
  <desc>A raw address string is parsed into components: house number, pre-directional, street name, street type, occupancy identifier, city, state and ZIP. The canonical matcher string is rebuilt from the house number, expanded directional, street name and street type only. The unit identifier is retained on the record but withheld from the matcher because it breaks matching without changing the coordinate. The raw string stays in the restricted source system, and the canonical string is what the analytic store holds.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="nz-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Parse, then rebuild &#8212; never hand the matcher what the clerk typed</text>
  <rect x="30" y="50" width="640" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="350" y="74" text-anchor="middle" font-size="10.5" fill="currentColor">&#8220;1420 n. maple st apt 3b, springfield, il 62704&#8221;</text>
  <line x1="350" y1="88" x2="350" y2="106" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#nz-arr)"/>
  <rect x="30" y="108" width="88" height="46" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="74" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">number</text>
  <text x="74" y="145" text-anchor="middle" font-size="9" fill="currentColor">1420</text>
  <rect x="122" y="108" width="88" height="46" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="166" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">directional</text>
  <text x="166" y="145" text-anchor="middle" font-size="9" fill="currentColor">N &#8594; NORTH</text>
  <rect x="214" y="108" width="88" height="46" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="258" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">street</text>
  <text x="258" y="145" text-anchor="middle" font-size="9" fill="currentColor">MAPLE</text>
  <rect x="306" y="108" width="88" height="46" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="350" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">type</text>
  <text x="350" y="145" text-anchor="middle" font-size="9" fill="currentColor">ST</text>
  <rect x="398" y="108" width="88" height="46" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.6"/>
  <text x="442" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">unit</text>
  <text x="442" y="145" text-anchor="middle" font-size="9" fill="currentColor">APT 3B</text>
  <rect x="490" y="108" width="180" height="46" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <text x="580" y="130" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">city / state / ZIP</text>
  <text x="580" y="145" text-anchor="middle" font-size="9" fill="currentColor">SPRINGFIELD IL 62704</text>
  <line x1="250" y1="154" x2="250" y2="184" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#nz-arr)"/>
  <line x1="442" y1="154" x2="442" y2="216" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="4 3" marker-end="url(#nz-arr)"/>
  <rect x="30" y="186" width="380" height="44" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="220" y="204" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">sent to the matcher</text>
  <text x="220" y="221" text-anchor="middle" font-size="9.5" fill="currentColor">1420 NORTH MAPLE ST</text>
  <rect x="424" y="218" width="246" height="44" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="547" y="236" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">kept on the record, withheld</text>
  <text x="547" y="253" text-anchor="middle" font-size="9.5" fill="currentColor">from the matcher</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The raw string stays in the restricted store; the canonical string is what the analytic store holds</text>
</svg>

Two of those decisions are worth defending explicitly. Expanding the directional rather than
abbreviating it is arbitrary in itself — what matters is that the same convention is applied to the
case file and to any reference data joined against it, so a single constant governs both. Withholding
the unit identifier is not arbitrary: a unit number rarely moves the coordinate and frequently breaks
the match, and it is precisely the field that turns a building-level location into a household-level
one, which is a disclosure concern rather than a matching one.

## Parameter Selection & Tuning

- **The precision cut-off is per analysis, not per file.** Set it from the geographic unit: `match_rank <= 1` for tract or block-group work, `<= 2` for county work, and no cut-off for a state total. Record the cut-off used with each output.
- **Batch size** trades throughput against retry cost. Batches of 1,000–5,000 records are typical; on failure the whole batch is retried, so very large batches turn a transient error into an expensive one. The retry discipline is the same one described in [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/).
- **Tie-break policy** when a matcher returns several candidates: prefer the highest-precision type first, then the candidate inside the expected jurisdiction, then fail. Never take the first candidate silently.
- **Re-geocoding cadence.** Reference layers gain addresses continuously, so unmatched records are worth resubmitting on a schedule — quarterly is common — and any record that changes match type on a later run must be flagged rather than quietly overwritten.

## Edge Cases & Failure Modes

**Apartment and unit numbers.** A unit identifier rarely changes the coordinate but frequently breaks the match when passed through. Strip it for matching, keep it in the record, and never use it to disambiguate a household in a released file — it is an identifier in the sense that matters for [privacy-preserving spatial analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/).

**Highway and rural-route addresses.** These often carry no street name a matcher recognises and fall through to centroids, which is why the rural end of a study area loses precision first. Handle them explicitly rather than letting them fail.

**Institutional addresses.** A nursing home with two hundred residents produces two hundred cases at one coordinate. That is a true coincidence, not a geocoding error, and it will still break a point-pattern estimator. Flag institutional matches with a separate column so they can be excluded from second-order analysis and retained for rate work.

**Cross-border addresses.** A case whose address resolves outside the reporting jurisdiction is either a data-entry error, a recent mover, or a genuine out-of-area resident treated locally. All three need a rule, and the rule must be applied before rates are computed, since the denominator does not include them.

**Silent geocoder upgrades.** A vendor improving their reference layer will change coordinates for records that previously matched. Without the reference vintage in the run signature, a year-over-year trend can move for reasons that have nothing to do with disease.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Geocoding match rate by neighbourhood characteristic, showing systematically lower match rates in rural and recently built areas" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Non-Match Is Not Random</title>
  <desc>Rooftop-or-better match rates broken out by neighbourhood characteristic. Urban established housing reaches ninety-four percent, suburban established ninety-one, urban multi-family eighty-three, rural established seventy-two, and recently built subdivisions sixty-one. Because incidence differs across these strata for many conditions, dropping unmatched records changes the composition of the analysed sample and therefore changes the rate, without any change in the underlying disease.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Who is missing from a &#8220;96.7% matched&#8221; file</text>
  <line x1="250" y1="52" x2="250" y2="240" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="16" y="76" font-size="9.5" font-weight="700" fill="currentColor">Urban, established</text>
  <rect x="250" y="60" width="329" height="26" rx="3" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="587" y="78" font-size="9.5" font-weight="700" fill="currentColor">94%</text>
  <text x="16" y="114" font-size="9.5" font-weight="700" fill="currentColor">Suburban, established</text>
  <rect x="250" y="98" width="318" height="26" rx="3" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="576" y="116" font-size="9.5" font-weight="700" fill="currentColor">91%</text>
  <text x="16" y="152" font-size="9.5" font-weight="700" fill="currentColor">Urban multi-family</text>
  <rect x="250" y="136" width="290" height="26" rx="3" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="548" y="154" font-size="9.5" font-weight="700" fill="currentColor">83%</text>
  <text x="16" y="190" font-size="9.5" font-weight="700" fill="currentColor">Rural, established</text>
  <rect x="250" y="174" width="252" height="26" rx="3" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>
  <text x="510" y="192" font-size="9.5" font-weight="700" fill="currentColor">72%</text>
  <text x="16" y="228" font-size="9.5" font-weight="700" fill="currentColor">Recently built</text>
  <rect x="250" y="212" width="214" height="26" rx="3" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>
  <text x="472" y="230" font-size="9.5" font-weight="700" fill="currentColor">61%</text>
  <text x="250" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="425" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">50%</text>
  <text x="600" y="258" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100%</text>
  <text x="350" y="282" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A 33-point spread across strata is a selection effect, and it survives every downstream statistic</text>
</svg>

The remedy is not a better geocoder — the spread persists across vendors — but an explicit accounting. Compute the match rate within each stratum you care about, report it beside the results, and where the spread is large, weight or model the non-match rather than ignoring it. A rate map built from a file whose rural stratum matched at 61% is understating rural incidence by construction, and no amount of spatial smoothing repairs that.

## Compliance & Audit Controls

- **Log the reference vintage and the geocoder version** in the run signature, alongside the configuration hash. Two runs of identical code against different reference layers are different analyses.
- **Publish the match-type distribution with every derived product.** A rate map's metadata should carry the counts behind the figure in the cascade above, not merely a percentage.
- **Never transmit addresses to a third-party service without an executed agreement.** A full street address plus a diagnosis is protected health information in transit; the choice between an in-house and a hosted matcher is a compliance decision governed by [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/), not a performance one.
- **Retain the normalized string, not the raw one, in the analytic store**, and keep the raw address in the restricted source system. The normalized form is what a reviewer needs to diagnose a non-match; the raw form is the identifier.
- **Reconcile row counts at every stage.** Input rows must equal matched plus unmatched plus pre-match rejects, and that identity belongs in the run log as a number, not an assertion.

## Production Implementation Checklist

- [ ] Addresses normalized in a separate, logged step before any matcher call
- [ ] Records without a house number or street name rejected pre-match, not centroid-matched
- [ ] `match_type` and integer `match_rank` retained on every record, including unmatched
- [ ] Unmatched rows kept with null geometry so the row count reconciles to the source
- [ ] Precision cut-off chosen per analysis and recorded with the output
- [ ] Match rate computed and reported by rurality and housing-type stratum
- [ ] Institutional and non-residential matches flagged in their own column
- [ ] Reference-layer vintage, geocoder version and configuration hash in the run signature
- [ ] Output CRS asserted as EPSG:4326 and reprojected before any distance computation

## FAQ

**Is a 95% match rate good?**
It is not interpretable on its own. A 95% rate that is 90% rooftop is excellent; a 95% rate that is 60% rooftop and 35% ZIP centroid is a county-scale dataset being presented as a tract-scale one. Ask for the match-type distribution, not the rate.

**Should unmatched records be dropped?**
Not from the file. They can be excluded from a specific analysis, with the exclusion counted and reported, but removing them from the dataset destroys the only evidence that the analysed sample is incomplete.

**Can I improve the match rate by loosening the matcher's tolerance?**
Loosening tolerance converts non-matches into low-precision or incorrect matches. That improves the headline number and degrades the data. Prefer better normalization, a more current reference layer, and manual review of a sampled subset.

**Does geocoding count as de-identification?**
No — the opposite. A rooftop coordinate is at least as identifying as the address it came from. De-identification happens afterwards, using the methods in [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/).

## Related Topics

- [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) — the parent section, covering the full preparation pipeline this step sits in.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — what to do with the coordinates a matcher returns.
- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — how many decimal places a match type entitles you to store.
- [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/) — what to do when the geography a case lands in changes between vintages.
- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — the method most damaged by coarse matches stacking at centroids.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Is a 95% geocoding match rate good?", "acceptedAnswer": { "@type": "Answer", "text": "Not on its own. A 95% rate that is 90% rooftop matches is excellent; a 95% rate that is 35% ZIP-centroid matches is a county-scale dataset presented as a tract-scale one. Request the match-type distribution rather than the aggregate rate." } },
    { "@type": "Question", "name": "Should unmatched records be dropped from a geocoded case file?", "acceptedAnswer": { "@type": "Answer", "text": "No. They may be excluded from a specific analysis with the exclusion counted and reported, but removing them from the dataset destroys the only evidence that the analysed sample is incomplete and non-random." } },
    { "@type": "Question", "name": "Can loosening matcher tolerance improve geocoding quality?", "acceptedAnswer": { "@type": "Answer", "text": "No. Loosening tolerance converts non-matches into low-precision or incorrect matches, improving the headline rate while degrading the data. Better normalization, a more current reference layer, and sampled manual review are the real remedies." } },
    { "@type": "Question", "name": "Does geocoding an address de-identify it?", "acceptedAnswer": { "@type": "Answer", "text": "No. A rooftop coordinate is at least as identifying as the address it was derived from. De-identification is a separate downstream step using geomasking, k-anonymity, suppression or differential privacy." } }
  ]
}
</script>
