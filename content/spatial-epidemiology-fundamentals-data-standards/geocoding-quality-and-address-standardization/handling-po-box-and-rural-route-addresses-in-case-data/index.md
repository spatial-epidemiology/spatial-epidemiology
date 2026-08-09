---
title: "Handling PO Box and Rural Route Addresses in Case Data"
description: "Why postal-only addresses cannot be geocoded to a residence, how to classify them before they reach a matcher, and what to do with the cases they represent instead of silently dropping them."
slug: "handling-po-box-and-rural-route-addresses-in-case-data"
type: "article"
breadcrumb: "PO Box & Rural Route Addresses"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Handling PO Box and Rural Route Addresses in Case Data

A post office box is a mail destination, not a place anyone lives, and a rural route number identifies a carrier's path rather than a parcel. Both arrive constantly in surveillance intake, both will be "matched" by most geocoders, and both produce a coordinate that is wrong in a way no downstream check can see. This guide, part of [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/), covers classifying these forms before matching and handling the cases they carry without discarding them.

## Problem Context & Constraints

The failure is specific. A geocoder handed `PO BOX 417, MARSHALL, MN 56258` will usually return a coordinate — the post office, or the ZIP centroid, or the place centroid — with a match type that looks respectable. Nothing about the returned record announces that the coordinate describes a building the case has never lived in. If the post office happens to sit in a different census tract from the residence, the case has been assigned to the wrong tract, and the error is systematic rather than random: every PO box in that ZIP lands at the same point.

Rural routes behave differently and are worse. `RR 2 BOX 118` identifies a stop on a delivery route, and the route's geometry is not published in any address-range file. The matcher has nothing to interpolate against, so the record either fails or falls to a place centroid. Both outcomes concentrate in exactly the sparse areas where a single misassigned case moves a rate the most.

The scale of the problem is not marginal. In many US states, postal-only addresses are the norm rather than the exception across large rural areas, and the share is far higher for older residents and for households on tribal lands — populations for whom the resulting geographic error is least acceptable.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two panels contrasting the tracts where four PO box households live with the single tract the geocoder assigns all four to" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Where a PO Box Address Actually Lands</title>
  <desc>Two panels of the same three census tracts. In the first, four households with PO box addresses sit in tracts 9701 and 9702, two in each, and the post office building sits in tract 9703. In the second panel, showing what the geocoder produced, all four cases have been stacked on the post office in tract 9703, leaving tracts 9701 and 9702 with zero cases each. The result is two false zeros and one false cluster from four apparently successful matches.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Four households, one coordinate, three wrong tracts</text>
  <text x="170" y="50" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">where they live</text>
  <text x="520" y="50" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">where the geocoder put them</text>
  <rect x="20" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="120" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="220" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="70" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9701</text>
  <text x="170" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9702</text>
  <text x="270" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9703</text>
  <circle cx="52" cy="118" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
  <circle cx="92" cy="176" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
  <circle cx="152" cy="122" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
  <circle cx="196" cy="180" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.9"/>
  <rect x="260" y="126" width="20" height="16" rx="2" fill="currentColor" opacity="0.9"/>
  <text x="270" y="160" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">post office</text>
  <rect x="370" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="470" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="570" y="62" width="100" height="150" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="420" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9701</text>
  <text x="520" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9702</text>
  <text x="620" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">9703</text>
  <circle cx="620" cy="120" r="12" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="1.8"/>
  <text x="620" y="124" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#215;4</text>
  <rect x="610" y="146" width="20" height="16" rx="2" fill="currentColor" opacity="0.9"/>
  <text x="620" y="180" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">post office</text>
  <text x="70" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2</text>
  <text x="170" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2</text>
  <text x="270" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">0</text>
  <text x="420" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">0</text>
  <text x="520" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">0</text>
  <text x="620" y="232" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">4</text>
  <text x="170" y="250" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">cases per tract</text>
  <text x="520" y="250" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">cases per tract</text>
  <text x="350" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Two false zeros and one false cluster, from a geocoder that reported four successful matches</text>
  <text x="350" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">and every PO box in the ZIP lands on the same point, so the error is systematic, not random</text>
</svg>

## Prerequisites

- `python` 3.11, `pandas` 2.2.2, `re` from the standard library
- The raw address strings, before any matcher call — classification must happen upstream of matching, because after matching the evidence has been replaced by a coordinate
- A field indicating whether a separate **physical or residential address** was collected at intake. Many intake systems have one and never use it; finding out is usually the highest-value hour in this whole workflow
- The reporting ZIP or county from intake, so classified records still carry a coarse geography

Before writing the classifier it is worth knowing how much of the file it will touch, and where:

<svg viewBox="0 0 660 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of case addresses that are postal-only, by community type. Urban addresses are 2 percent postal-only, suburban 4 percent, small town 17 percent, rural 38 percent and tribal l" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Postal Share by Community Type</title>
  <desc>Share of case addresses that are postal-only, by community type. Urban addresses are 2 percent postal-only, suburban 4 percent, small town 17 percent, rural 38 percent and tribal land 54 percent. The gradient means an analysis that silently drops postal-only records is dropping half of some communities and almost none of others.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Postal-only share, by community type</text>
  <rect x="70" y="48" width="1.6" height="164" fill="currentColor" opacity="0.55"/>
  <rect x="70" y="211" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <rect x="96" y="201" width="60" height="10" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="126" y="194" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">2%</text>
  <text x="126" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">urban</text>
  <rect x="196" y="191" width="60" height="20" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="226" y="184" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">4%</text>
  <text x="226" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">suburban</text>
  <rect x="296" y="126" width="60" height="85" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="326" y="119" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">17%</text>
  <text x="326" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">small town</text>
  <rect x="396" y="86" width="60" height="125" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>
  <text x="426" y="79" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">38%</text>
  <text x="426" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">rural</text>
  <rect x="496" y="56" width="60" height="155" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>
  <text x="526" y="49" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">54%</text>
  <text x="526" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">tribal land</text>
  <text x="330" y="252" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Dropping postal-only records removes half of some communities and almost none of others</text>
</svg>

## Step-by-Step Solution

Classify first, route second. The classifier below is deliberately conservative: anything it is unsure about is flagged for review rather than passed through.

```python
# Classify postal-only address forms before they reach a geocoder.
# Pinned: python 3.11, pandas==2.2.2
import logging
import re
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("geocode.postal")

# Anchored on word boundaries so "BOXWOOD LANE" and "GENERAL STORE RD" do not match.
PO_BOX = re.compile(r"\b(P\.?\s?O\.?\s?BOX|POST\s+OFFICE\s+BOX|POB)\b\s*\d+", re.I)
RURAL_ROUTE = re.compile(r"\b(R\.?\s?R\.?|RURAL\s+ROUTE|HC|HIGHWAY\s+CONTRACT)\b\s*\d+", re.I)
GENERAL_DELIVERY = re.compile(r"\bGENERAL\s+DELIVERY\b", re.I)
# A street address that ALSO carries a box is common and is usually geocodable:
# "1420 N MAPLE ST PO BOX 12" is a residence with a mailbox.
HAS_STREET_NUMBER = re.compile(r"^\s*\d+\s+\S")


def classify_postal(addr: str) -> str:
    """Return one of: street, po_box, rural_route, general_delivery, review."""
    s = (addr or "").strip()
    if not s:
        return "review"
    has_street = bool(HAS_STREET_NUMBER.match(s))
    if GENERAL_DELIVERY.search(s):
        return "general_delivery"
    if PO_BOX.search(s):
        # A leading house number means the box is supplementary, not the whole address.
        return "street" if has_street else "po_box"
    if RURAL_ROUTE.search(s):
        return "rural_route"
    if has_street:
        return "street"
    return "review"


def route_postal_records(df: pd.DataFrame, addr_col: str,
                         physical_col: str | None = None) -> pd.DataFrame:
    """Classify, then substitute a physical address where one exists.

    The substitution is the whole point: a PO box case with a recorded physical
    address is an ordinary geocodable record, and finding those first shrinks the
    problem before any modelling decision has to be made."""
    d = df.copy()
    d["postal_class"] = d[addr_col].map(classify_postal)
    d["geocode_input"] = d[addr_col]
    d["address_source"] = "mailing"

    if physical_col and physical_col in d.columns:
        has_physical = d[physical_col].notna() & (d[physical_col].str.strip() != "")
        substitute = has_physical & d["postal_class"].isin(
            ["po_box", "rural_route", "general_delivery"])
        d.loc[substitute, "geocode_input"] = d.loc[substitute, physical_col]
        d.loc[substitute, "address_source"] = "physical"
        d.loc[substitute, "postal_class"] = d.loc[substitute, physical_col].map(classify_postal)
        log.info("substituted a physical address for %d postal-only records", int(substitute.sum()))

    counts = d["postal_class"].value_counts().to_dict()
    log.info("postal classification: %s", counts)

    # Anything still postal-only must NOT go to the matcher as a residence.
    d["geocodable"] = d["postal_class"] == "street"
    log.info("%d records withheld from residence-level geocoding",
             int((~d["geocodable"]).sum()))
    return d
```

Records that remain postal-only after substitution are not geocoded to a point at all. They are assigned to the coarsest geography that is actually supported by the evidence — the ZIP code area, or the county — and carried forward with `address_source = "mailing"` so every downstream analysis can decide whether to include them.

## Validation & Edge Cases

**1. Confirm the classifier against a hand-labelled sample.** Two hundred records read by a person is enough to estimate precision and recall for each class, and it is the only way to catch the local conventions that regex misses. Log the confusion counts:

```text
INFO postal classification: {'street': 38104, 'po_box': 2871, 'rural_route': 806, 'general_delivery': 41, 'review': 185}
INFO substituted a physical address for 1943 postal-only records
INFO 1775 records withheld from residence-level geocoding
```

**2. Beware the street that is also a box.** `RR 3 BOX 44, 1420 COUNTY ROAD 8` occurs and is geocodable. The `HAS_STREET_NUMBER` guard handles the common ordering; anything ambiguous goes to `review` rather than being guessed.

**3. Check whether the physical-address field is trustworthy.** Intake systems frequently carry a physical-address column that is populated by copying the mailing address. Compare the two columns: if they are identical for more than a small fraction of PO box records, the field is not a second observation and substituting from it achieves nothing.

**4. Track the postal share by geography.** A county where 40% of cases are postal-only cannot support tract-level analysis at all, regardless of how the remaining 60% are handled. That is a finding about the data, and it belongs in the output rather than being discovered by a reader who wonders why one county's map looks sparse.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four routing outcomes for a postal-only address, from physical-address substitution through areal assignment to withheld" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Four Routes Out, and Only One of Them Is a Point</title>
  <desc>A postal-only record is tested for a recorded physical address. If one exists it is geocoded normally as a residence. If not, the record is assigned to the ZIP code tabulation area when the analysis is at county scale or coarser. If the analysis is at tract scale, the record is excluded from the numerator and counted in a reported exclusion tally. Only if none of those is possible is the record withheld entirely, and that outcome is logged rather than silent.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pr-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Every postal-only record leaves by a named route</text>
  <rect x="270" y="44" width="160" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="350" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">postal-only record</text>
  <line x1="350" y1="88" x2="350" y2="112" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#pr-arr)"/>
  <path d="M350,114 L470,152 L350,190 L230,152 Z" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="350" y="148" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">physical address</text>
  <text x="350" y="163" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">on file?</text>
  <line x1="470" y1="152" x2="536" y2="152" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#pr-arr)"/>
  <text x="503" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.75">YES</text>
  <rect x="538" y="126" width="146" height="52" rx="7" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="611" y="148" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">geocode normally</text>
  <text x="611" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">source = physical</text>
  <line x1="230" y1="152" x2="164" y2="152" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#pr-arr)"/>
  <text x="197" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.75">NO</text>
  <rect x="16" y="126" width="146" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="89" y="148" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">assign to ZCTA</text>
  <text x="89" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">county scale or coarser</text>
  <path d="M350,190 L350,216 L200,216 L200,232" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#pr-arr)"/>
  <path d="M350,190 L350,216 L500,216 L500,232" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" marker-end="url(#pr-arr)"/>
  <rect x="110" y="234" width="180" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="200" y="254" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">excluded from tract work</text>
  <text x="200" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">counted in the exclusion tally</text>
  <rect x="410" y="234" width="180" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="500" y="254" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">withheld entirely</text>
  <text x="500" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">logged, never silent</text>
</svg>

**5. Do not let the exclusion tally live only in a log file.** The count of records excluded for postal-only addressing belongs in the published metadata next to the case count, because it is the difference between the cases the programme knows about and the cases the map shows.

The output of the routing step is a ledger rather than a filtered file, and the ledger is what a reviewer checks:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A reconciliation ledger for one run. Of 42,007 submitted records, 38,104 were street addresses, 1,943 postal-only records had a physical address substituted, 1,775 were withheld fr" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Reconciliation Every Run Must Produce</title>
  <desc>A reconciliation ledger for one run. Of 42,007 submitted records, 38,104 were street addresses, 1,943 postal-only records had a physical address substituted, 1,775 were withheld from point geocoding and assigned to a ZIP area, and 185 went to manual review. The four categories sum exactly to the submitted total, and that identity is the control that catches silent loss.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Four categories that must sum to the input</text>
  <rect x="30" y="52" width="640" height="34" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <text x="350" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">submitted: 42,007</text>
  <rect x="30" y="102" width="580" height="30" rx="5" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="46" y="122" font-size="9.5" font-weight="700" fill="currentColor">street addresses &#8212; geocoded normally</text>
  <text x="626" y="122" font-size="9.5" font-weight="700" fill="currentColor">38,104</text>
  <rect x="30" y="138" width="90" height="30" rx="5" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="136" y="158" font-size="9.5" font-weight="700" fill="currentColor">physical address substituted</text>
  <text x="626" y="158" font-size="9.5" font-weight="700" fill="currentColor">1,943</text>
  <rect x="30" y="174" width="82" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="128" y="194" font-size="9.5" font-weight="700" fill="currentColor">withheld, assigned to ZIP area</text>
  <text x="626" y="194" font-size="9.5" font-weight="700" fill="currentColor">1,775</text>
  <rect x="30" y="210" width="20" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="66" y="230" font-size="9.5" font-weight="700" fill="currentColor">manual review queue</text>
  <text x="626" y="230" font-size="9.5" font-weight="700" fill="currentColor">185</text>
</svg>

## Compliance Notes

- **A PO box is still an identifier.** It maps to a named renter at the post office, and in a small town the mapping is public knowledge. Treat postal-only addresses with the same care as street addresses in any release, and do not assume that "it is only a box number" reduces disclosure risk.
- **Record the substitution.** When a physical address replaces a mailing address, the record's `address_source` must say so, because the two are collected under different assumptions and may have different accuracy and different consent context.
- **Report the postal share by stratum**, since it is one of the largest drivers of the differential non-match measured in [Measuring Geocoder Match-Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/).
- **Never publish the post-office coordinate as a case location.** If postal-only cases are mapped at all, map them as an areal count on the ZIP area, which is honest about what is known, rather than as a point, which is not.

## Related Topics

- [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) — the parent guide, covering match types and the audit record these classifications feed.
- [Measuring Geocoder Match-Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) — quantifying what the withheld records do to a published rate.
- [Areal Interpolation & Boundary Harmonization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/) — how to move a ZIP-level count onto tracts when an analysis needs it there.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Handle PO box and rural route addresses in surveillance case data",
  "description": "Classify postal-only address forms before geocoding, substitute a physical address where one was collected, and route the remainder to an honest areal assignment rather than a false point.",
  "step": [
    { "@type": "HowToStep", "name": "Classify before matching", "text": "Apply anchored patterns for PO box, rural route and general delivery to the raw address string, sending ambiguous records to manual review rather than guessing." },
    { "@type": "HowToStep", "name": "Substitute a physical address", "text": "Where the intake system recorded a separate physical or residential address, use it as the geocoding input and record address_source as physical." },
    { "@type": "HowToStep", "name": "Withhold the remainder from point geocoding", "text": "Mark records that are still postal-only as not geocodable to a residence, so no matcher returns a post office or centroid coordinate for them." },
    { "@type": "HowToStep", "name": "Assign an honest areal geography", "text": "Attach the ZIP code tabulation area or county from intake so the case still contributes to analyses at scales the evidence supports." },
    { "@type": "HowToStep", "name": "Publish the exclusion tally", "text": "Report the number of records excluded from fine-geography analysis alongside the case count, and break the postal share out by stratum." }
  ]
}
</script>
