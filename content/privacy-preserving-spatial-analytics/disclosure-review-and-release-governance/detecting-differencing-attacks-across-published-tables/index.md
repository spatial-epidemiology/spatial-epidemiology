---
title: "Detecting Differencing Attacks Across Published Tables"
description: "Tables that each pass suppression rules can reveal small counts when subtracted from one another across overlapping geographies, time periods or strata. Building a common geography from crosswalks, finding recoverable remainders, and fixing them before release."
slug: "detecting-differencing-attacks-across-published-tables"
type: "howto"
breadcrumb: "Detecting Differencing Attacks"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Detecting Differencing Attacks Across Published Tables

This guide, part of [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/), implements the check that catches the most common way suppressed counts leak: subtraction between tables that are safe on their own.

## Problem Context & Constraints

A differencing attack needs no special skill. If one table reports 42 cases in a county and another reports 39 cases in a health district that covers the county minus one small town, the town has 3 cases, even though no table shows a 3. The same arithmetic works across time (a year-to-date count published on 30 June and 1 July differs by the cases on 1 July), across strata (all ages minus ages 0–64 gives ages 65 and over), and across revisions (a revised table minus the original gives the late-reported cases).

Spatial releases are especially exposed because health programs publish at many overlapping geographies: counties, ZIP Code Tabulation Areas, tracts, health districts, hospital service areas, legislative districts. These nest imperfectly. A ZIP code crosses county lines; a district boundary follows neither. Every pair of geographies that partially overlaps creates slivers — the pieces of one that fall inside or outside the other — and each sliver's count may be recoverable.

Detection works on **atoms**: the smallest pieces formed by overlaying every published geography. Each published cell is a sum of atoms. A differencing attack succeeds when some combination of published cells, added and subtracted, isolates an atom or a small group of atoms whose count is below the threshold. The check builds the atom system and searches for such combinations.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overlaying two geographies produces atoms whose counts may be recoverable by subtraction" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Overlapping Geographies Create Atoms</title>
  <desc>On the left, a county and a ZIP code tabulation area overlap partially. On the right, their overlay forms three atoms: the part of the county outside the ZIP area, the part inside both, and the part of the ZIP area outside the county. The county count equals the first two atoms and the ZIP count equals the last two. If a third published table covers one of those combinations, the count of a small atom can be recovered by subtraction.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every published cell is a sum of atoms</text>
  <rect x="50" y="60" width="200" height="150" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6"/>
  <text x="110" y="140" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">County</text>
  <rect x="180" y="100" width="150" height="130" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="6 4"/>
  <text x="290" y="222" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">ZIP</text>
  <text x="380" y="150" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">→</text>
  <rect x="430" y="60" width="130" height="150" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.4"/>
  <text x="495" y="140" text-anchor="middle" font-size="10" fill="currentColor">atom 1</text>
  <rect x="562" y="100" width="68" height="110" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/>
  <text x="596" y="160" text-anchor="middle" font-size="10" fill="currentColor">atom 2</text>
  <rect x="632" y="100" width="80" height="130" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="672" y="170" text-anchor="middle" font-size="10" fill="currentColor">atom 3</text>
  <text x="390" y="258" text-anchor="middle" font-size="10" fill="currentColor">county = atoms 1 + 2; ZIP = atoms 2 + 3</text>
  <text x="390" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a third table covering atoms 1 + 2 + 3 would expose atom 2 and each remainder</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4, `scipy` 1.13.1
- Boundaries for every geography published for the measure, or block-level crosswalks between them
- Unsuppressed counts at the atom level, inside the secure environment
- The release register listing which cells have been or will be published, and which are suppressed
- The small-cell threshold from the program's policy file

## Step-by-Step Solution

Build atoms from blocks, express every published cell as a row of an incidence matrix over atoms, find atom groups whose counts are determined by published cells, and flag determined groups with small counts.

```python
# Find small counts recoverable by adding and subtracting published cells.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, scipy==1.13.1
import logging

import numpy as np
import pandas as pd
from scipy.linalg import null_space

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("differencing")


def build_atoms(block_xwalk: pd.DataFrame, geo_cols: list[str]) -> pd.DataFrame:
    """block_xwalk: one row per census block with its id in every published geography.
    Atoms are unique combinations of those ids."""
    atoms = block_xwalk.groupby(geo_cols, dropna=False).size().reset_index(name="n_blocks")
    atoms["atom_id"] = np.arange(len(atoms))
    return atoms


def incidence(atoms: pd.DataFrame, published: pd.DataFrame) -> tuple[np.ndarray, list]:
    """published: rows (geo_col, geo_id) for every cell shown unsuppressed."""
    rows, labels = [], []
    for geo_col, geo_id in published[["geo_col", "geo_id"]].itertuples(index=False):
        rows.append((atoms[geo_col] == geo_id).to_numpy(dtype=float))
        labels.append(f"{geo_col}={geo_id}")
    return np.vstack(rows), labels


def determined_atoms(A: np.ndarray, tol: float = 1e-9) -> np.ndarray:
    """An atom's count is determined by published cells iff its unit vector lies in
    the row space of A, i.e. it is orthogonal to the null space of A."""
    N = null_space(A)
    if N.size == 0:
        return np.ones(A.shape[1], dtype=bool)
    return np.all(np.abs(N) < tol, axis=1)


def check(block_xwalk, geo_cols, published, atom_counts: pd.Series, k: int) -> pd.DataFrame:
    atoms = build_atoms(block_xwalk, geo_cols)
    A, labels = incidence(atoms, published)
    det = determined_atoms(A)
    atoms["count"] = atom_counts.reindex(atoms.set_index(geo_cols).index).to_numpy()
    atoms["determined"] = det
    risky = atoms[det & (atoms["count"] > 0) & (atoms["count"] < k)]
    log.info("atoms=%d published_cells=%d determined=%d risky=%d",
             len(atoms), len(labels), int(det.sum()), len(risky))
    return risky
```

The null-space test is the core. Published cells give a system of linear equations whose unknowns are atom counts. An atom's count is fully recoverable exactly when its indicator vector can be written as a combination of published rows, which is equivalent to every null-space vector having a zero in that atom's position. The same test applied to sums of atoms — any small group that shares an identifying feature — extends the check to groups rather than single atoms.

This finds exact recovery. Attackers can also bound a count using non-negativity: if published cells imply an atom has between 0 and 4 cases, that may be disclosive even though the exact value is unknown. For those cases, solve two small linear programs per atom — minimise and maximise its count subject to the published totals and non-negativity — and flag atoms whose upper bound falls below the threshold. The linear programs are small and fast with any standard solver, and they catch the attacks that the exact test misses, such as a sliver whose count is not fixed but is squeezed into a narrow range by several overlapping totals.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three kinds of differencing: geographic, temporal and stratum" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Three Ways Tables Difference</title>
  <desc>Three boxes. Geographic differencing subtracts overlapping areas, such as a county minus a district, to reveal a sliver. Temporal differencing subtracts cumulative counts published on consecutive dates, revealing the cases in the interval. Stratum differencing subtracts a published subgroup from a total, such as all ages minus under sixty-five, revealing the remaining group. The same atom method handles all three by treating time slices and strata as additional dimensions of the atom.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Space, time and strata are all dimensions of an atom</text>
  <rect x="30" y="50" width="210" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="135" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Geographic</text>
  <text x="135" y="108" text-anchor="middle" font-size="9.5" fill="currentColor">county − district</text>
  <text x="135" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">= small town</text>
  <rect x="265" y="50" width="210" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="370" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Temporal</text>
  <text x="370" y="108" text-anchor="middle" font-size="9.5" fill="currentColor">YTD 1 July − YTD 30 June</text>
  <text x="370" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">= cases on 1 July</text>
  <rect x="500" y="50" width="210" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="605" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Stratum</text>
  <text x="605" y="108" text-anchor="middle" font-size="9.5" fill="currentColor">all ages − under 65</text>
  <text x="605" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">= 65 and over</text>
  <text x="370" y="226" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">add time slice and stratum to the atom key to check all three at once</text>
</svg>

## Validation & Edge Cases

**Scale.** Overlaying five geographies for a state can produce tens of thousands of atoms, and the null space of a large matrix is expensive. Partition the problem: atoms in different counties interact only through geographies that span counties, so solve per connected component of the overlap graph.

**Blocks as the finest unit.** Atoms built from blocks assume every published geography is an exact union of blocks. ZIP Code Tabulation Areas and census geographies are; health districts and hospital service areas usually are too, if defined from blocks or tracts. A geography defined by a hand-drawn boundary must first be assigned to blocks.

**Suppressed cells.** Suppressed cells are not in the published matrix, which is the point, but complementary suppression must be applied consistently across all tables. A cell suppressed in one table and shown in another is simply published.

**Revisions.** Include earlier versions of a revised table as separate published rows over a time dimension reflecting the reporting date. Their difference is late-reported cases, often few.

**Future releases.** Run the check on the planned release schedule, not only what has been published, so a table that is safe today does not become unsafe when next month's is added. Where the schedule creates risk, change the schedule: publish cumulative counts less often, or at coarser geography.

**Other agencies' tables.** A county that publishes its own ZIP code counts, or a hospital that publishes its service-area figures, adds rows to the attacker's matrix that the state never released. Where such tables are known, add them to the published set for the check even though the state does not control them; the arithmetic does not care who published a cell. Where they are not known, treat determined atoms near the threshold with extra caution.

**Fixing a failure.** When a risky atom is found, options include suppressing an additional published cell that breaks the determining combination, publishing one of the geographies at a coarser level, or rounding or perturbing the counts. Choose the fix that loses the least information and re-run the check, since a fix can create new determined atoms elsewhere.

**Zero counts.** A determined atom with zero cases is usually excluded from the risky list, but a published zero can still disclose — that nobody in a small facility or community has a condition may itself be sensitive. Decide under the program's policy whether determined zeros are acceptable, and apply the rule consistently.

```text
INFO differencing atoms=18342 published_cells=4127 determined=6211 risky=14
INFO differencing risky atoms by source: geographic=9 temporal=4 stratum=1
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fix options for a risky atom and re-running the check" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Fixing a Recoverable Count</title>
  <desc>A risky atom leads to three fix options: suppress one more published cell to break the combination that determines it, publish one of the overlapping geographies at a coarser level, or round or perturb the affected counts. Whichever fix is chosen, the check is run again, because a fix can make other atoms determined. The loop ends when no risky atoms remain.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Fix, then check again</text>
  <rect x="30" y="80" width="140" height="80" rx="8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
  <text x="100" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Risky atom</text>
  <text x="100" y="136" text-anchor="middle" font-size="9" fill="currentColor">count &lt; k, determined</text>
  <line x1="170" y1="120" x2="200" y2="120" stroke="currentColor" stroke-width="1.5"/>
  <rect x="200" y="40" width="200" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="300" y="70" text-anchor="middle" font-size="9.5" fill="currentColor">suppress one more cell</text>
  <rect x="200" y="96" width="200" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="300" y="126" text-anchor="middle" font-size="9.5" fill="currentColor">coarsen a geography</text>
  <rect x="200" y="152" width="200" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="300" y="182" text-anchor="middle" font-size="9.5" fill="currentColor">round or perturb</text>
  <line x1="400" y1="120" x2="440" y2="120" stroke="currentColor" stroke-width="1.5"/>
  <rect x="440" y="80" width="140" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="510" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Re-run check</text>
  <text x="510" y="136" text-anchor="middle" font-size="9" fill="currentColor">fixes can shift risk</text>
  <line x1="580" y1="120" x2="610" y2="120" stroke="currentColor" stroke-width="1.5"/>
  <rect x="610" y="80" width="110" height="80" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="665" y="124" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Release</text>
  <text x="370" y="228" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">choose the fix that loses least information</text>
</svg>

## Compliance Notes

Record the geographies, time slices and strata included, the atom count, the threshold, the risky atoms found, the fix applied to each and the re-check result. Store the check output with the release's decision record.

The atom-level counts and the list of risky atoms are themselves disclosive — they point directly at small populations with small counts. Keep them inside the secure environment, and describe findings in the decision record by category and number rather than by location.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Detect Differencing Attacks Across Published Spatial Tables",
  "description": "Build atoms from overlapping geographies, time slices and strata, test which atom counts published cells determine, flag small determined counts and fix them before release.",
  "step": [
    { "@type": "HowToStep", "name": "Build atoms", "text": "Overlay every published geography at block level, adding time slice and stratum, and treat each unique combination as an atom." },
    { "@type": "HowToStep", "name": "Build the incidence matrix", "text": "Express every unsuppressed published cell as a row indicating which atoms it sums." },
    { "@type": "HowToStep", "name": "Find determined atoms", "text": "Use the null space of the incidence matrix to identify atoms whose counts published cells fully determine." },
    { "@type": "HowToStep", "name": "Check bounds", "text": "For remaining atoms, compute count bounds under non-negativity and flag those with small upper bounds." },
    { "@type": "HowToStep", "name": "Fix and re-check", "text": "Suppress, coarsen or perturb to break risky combinations, then run the check again before release." }
  ]
}
</script>

## Related Topics

- [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/) — the parent guide.
- [Complementary Suppression to Defeat Back-Calculation](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/complementary-suppression-to-defeat-back-calculation/) — the within-table counterpart of this check.
- [Allocating a Privacy Budget Across Nested Geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/) — an alternative that bounds differencing risk by design.
