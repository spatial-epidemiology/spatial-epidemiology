---
title: "Siting New Clinics With P-Median Optimization"
description: "The p-median model picks facility sites that minimise total population-weighted travel time. Formulating it as an integer program in Python, adding existing clinics and coverage constraints, and checking that the optimal answer is also a fair and defensible one."
slug: "siting-new-clinics-with-p-median-optimization"
type: "howto"
breadcrumb: "P-Median Clinic Siting"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Siting New Clinics With P-Median Optimization

This guide, part of [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/), covers location–allocation for a common public health decision: where to put a small number of new clinics.

## Problem Context & Constraints

A county has funding for three new community health clinics and a shortlist of 40 candidate sites — county-owned buildings, leased storefronts, school-based options. Planners want the sites that bring the most people closest to care. Picking by intuition tends to favour visible neighbourhoods and politically active ones; picking by optimisation makes the objective explicit and the trade-offs visible.

The **p-median problem** chooses p sites from the candidates to minimise the total demand-weighted travel time from every demand point to its nearest open site. With demand weighted by the population in need — uninsured residents, Medicaid enrollees, or a composite need index — the solution puts clinics where they shorten the most need-weighted trips. It is a classic integer program: a binary variable for each candidate (open or not) and a binary variable for each demand–site assignment.

Three constraints shape a usable model. **Existing facilities** must be included as fixed open sites, or the model will re-site them. **Coverage floors** — no one in need more than a set time from a clinic — express equity goals that minimising the average alone will not guarantee. And **capacity**, where a single site cannot absorb unlimited demand, turns the problem into a capacitated p-median, which assigns demand to sites under their capacity rather than simply to the nearest.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Candidate sites, existing clinics and the p-median solution choosing three new sites" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Choosing Three Sites From Forty</title>
  <desc>A county map with demand areas shaded by need, two existing clinics shown as filled squares and forty candidate sites shown as small open circles. The p-median solution opens three candidates, shown as large filled circles: one in a high-need area far from existing clinics, one on the edge of a dense neighbourhood, and one serving a rural corridor. Each demand area is assigned to its nearest open clinic, reducing total need-weighted travel time by thirty-eight percent.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Existing clinics fixed, three new sites chosen</text>
  <rect x="60" y="44" width="660" height="200" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <circle cx="200" cy="120" r="60" fill="currentColor" fill-opacity="0.1"/>
  <circle cx="480" cy="170" r="54" fill="currentColor" fill-opacity="0.14"/>
  <circle cx="620" cy="100" r="40" fill="currentColor" fill-opacity="0.08"/>
  <rect x="330" y="90" width="12" height="12" fill="currentColor"/>
  <rect x="560" y="200" width="12" height="12" fill="currentColor"/>
  <circle cx="120" cy="80" r="3" fill="none" stroke="currentColor"/>
  <circle cx="160" cy="200" r="3" fill="none" stroke="currentColor"/>
  <circle cx="260" cy="90" r="3" fill="none" stroke="currentColor"/>
  <circle cx="300" cy="210" r="3" fill="none" stroke="currentColor"/>
  <circle cx="400" cy="70" r="3" fill="none" stroke="currentColor"/>
  <circle cx="420" cy="220" r="3" fill="none" stroke="currentColor"/>
  <circle cx="540" cy="80" r="3" fill="none" stroke="currentColor"/>
  <circle cx="680" cy="170" r="3" fill="none" stroke="currentColor"/>
  <circle cx="205" cy="125" r="8" fill="currentColor"/>
  <circle cx="470" cy="160" r="8" fill="currentColor"/>
  <circle cx="630" cy="104" r="8" fill="currentColor"/>
  <text x="205" y="160" text-anchor="middle" font-size="9" fill="currentColor">high need, far</text>
  <text x="470" y="194" text-anchor="middle" font-size="9" fill="currentColor">dense edge</text>
  <text x="630" y="136" text-anchor="middle" font-size="9" fill="currentColor">rural corridor</text>
  <text x="390" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">squares: existing clinics; large dots: new sites; shading: need-weighted demand</text>
</svg>

## Prerequisites

- `python` 3.11
- `pulp` 2.8.0 with the bundled CBC solver, `numpy` 1.26.4, `pandas` 2.2.2
- Demand points — block groups or tracts — with a need weight such as uninsured population
- Candidate sites vetted for feasibility: zoning, lease availability, transit access
- Existing clinic locations
- A travel time matrix from every demand point to every candidate and existing site, built as in [Caching OSRM Route Matrices for Large Batches](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/caching-osrm-route-matrices-for-large-batches/)

## Step-by-Step Solution

Formulate the p-median with existing sites fixed open, add an optional maximum travel time constraint, solve with CBC, and compare the result against the status quo and against simple heuristics.

```python
# P-median clinic siting with fixed existing sites and a coverage floor.
# Pinned: pulp==2.8.0, numpy==1.26.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import pulp

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pmedian")


def solve_pmedian(T: pd.DataFrame, weight: pd.Series, existing: list[str], p_new: int,
                  max_minutes: float | None = None, time_limit: int = 600) -> dict:
    """T: minutes, rows = demand ids, columns = site ids (candidates + existing)."""
    I, J = list(T.index), list(T.columns)
    candidates = [j for j in J if j not in existing]

    # Prune assignments that can never be optimal or are forbidden by the floor.
    allowed = {(i, j) for i in I for j in J
               if max_minutes is None or T.at[i, j] <= max_minutes}
    uncoverable = [i for i in I if not any((i, j) in allowed for j in J)]
    if uncoverable:
        raise ValueError(f"{len(uncoverable)} demand points have no site within {max_minutes} min")

    m = pulp.LpProblem("p_median", pulp.LpMinimize)
    y = pulp.LpVariable.dicts("open", J, cat="Binary")
    x = pulp.LpVariable.dicts("assign", list(allowed), lowBound=0, upBound=1)

    m += pulp.lpSum(weight[i] * T.at[i, j] * x[(i, j)] for (i, j) in allowed)
    for i in I:
        m += pulp.lpSum(x[(i, j)] for j in J if (i, j) in allowed) == 1
    for (i, j) in allowed:
        m += x[(i, j)] <= y[j]
    for j in existing:
        m += y[j] == 1
    m += pulp.lpSum(y[j] for j in candidates) == p_new

    status = m.solve(pulp.PULP_CBC_CMD(msg=False, timeLimit=time_limit))
    opened = [j for j in candidates if y[j].value() > 0.5]
    assign = {i: max((j for j in J if (i, j) in allowed), key=lambda j: x[(i, j)].value() or 0)
              for i in I}
    obj = pulp.value(m.objective)
    log.info("status=%s new_sites=%s objective=%.0f", pulp.LpStatus[status], opened, obj)
    return {"opened": opened, "assign": assign, "objective": obj,
            "status": pulp.LpStatus[status]}


def evaluate(T, weight, open_sites) -> dict:
    nearest = T[open_sites].min(axis=1).to_numpy()
    w = (weight.reindex(T.index) / weight.sum()).to_numpy()
    order = np.argsort(nearest)
    p90 = nearest[order][np.searchsorted(np.cumsum(w[order]), 0.9)]
    return {"mean_min": float((nearest * w).sum()),
            "p90_min": float(p90),
            "share_over_30": float(w[nearest > 30].sum())}
```

Assignment variables are continuous here, not binary. For the uncapacitated p-median, the optimal solution assigns each demand point wholly to its nearest open site anyway, so relaxing the assignment variables is exact and makes the problem much faster to solve. For a capacitated version, where demand can be split across sites, the assignments must be made binary if split assignment is not acceptable.

The `evaluate` function reports more than the objective. The mean travel time is what the p-median minimises; the 90th percentile and the share of need beyond 30 minutes show what happens to the worst-served, which is where public health equity goals usually sit.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparison of status quo, p-median and p-median with a 30-minute floor on mean and 90th percentile travel time" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Efficiency and Equity Pull Apart</title>
  <desc>Three solutions compared. The status quo has a need-weighted mean travel time of twenty-two minutes and a ninetieth percentile of forty-eight minutes, with nineteen percent of need beyond thirty minutes. The unconstrained p-median cuts the mean to fourteen minutes and the ninetieth percentile to thirty-six, with nine percent beyond thirty. Adding a thirty-minute floor raises the mean slightly to fifteen minutes but brings the ninetieth percentile to twenty-eight and leaves no one beyond thirty minutes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A small efficiency cost buys the equity floor</text>
  <text x="250" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Mean</text>
  <text x="400" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">90th pct</text>
  <text x="560" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Beyond 30 min</text>
  <line x1="60" y1="68" x2="680" y2="68" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="70" y="98" font-size="10" fill="currentColor">Status quo</text>
  <text x="250" y="98" text-anchor="middle" font-size="10" fill="currentColor">22 min</text>
  <text x="400" y="98" text-anchor="middle" font-size="10" fill="currentColor">48 min</text>
  <text x="560" y="98" text-anchor="middle" font-size="10" fill="currentColor">19%</text>
  <text x="70" y="138" font-size="10" fill="currentColor">P-median</text>
  <text x="250" y="138" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">14 min</text>
  <text x="400" y="138" text-anchor="middle" font-size="10" fill="currentColor">36 min</text>
  <text x="560" y="138" text-anchor="middle" font-size="10" fill="currentColor">9%</text>
  <text x="70" y="178" font-size="10" fill="currentColor">P-median + 30-min floor</text>
  <text x="250" y="178" text-anchor="middle" font-size="10" fill="currentColor">15 min</text>
  <text x="400" y="178" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">28 min</text>
  <text x="560" y="178" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0%</text>
  <line x1="60" y1="194" x2="680" y2="194" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="370" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">need-weighted travel times; present all three to decision-makers</text>
</svg>

## Validation & Edge Cases

**Solver status.** Always check the status. "Optimal" means the solution is proven best; "Not Solved" with a time limit means CBC stopped with the best solution found so far and an optimality gap. Report the gap. For a few hundred demand points and 40 candidates, CBC normally proves optimality in seconds; thousands of demand points with hundreds of candidates may need a longer limit or aggregation.

**Infeasible coverage floors.** If some demand points have no candidate or existing site within the floor, the model is infeasible. The code detects this before solving and lists them; the planning answer is either to add candidates in that area or to relax the floor there explicitly.

**Sensitivity to p.** Solve for p from one to five and plot the objective. The marginal gain of each additional clinic usually falls steeply; showing the curve helps decision-makers see whether a fourth site is worth seeking funding for.

**Near-optimal alternatives.** Several site combinations are often within one or two percent of the optimum. Those alternatives matter because a planner may reject the optimal site for reasons outside the model — a lease falls through, a neighbourhood objects. Enumerate near-optimal solutions by adding a constraint that excludes the optimum and re-solving, and present the top few.

**Demand weights.** Weighting by total population and by uninsured population produce different answers. The choice encodes the policy goal, so it should be agreed with program leadership before the model runs, not chosen afterwards to match a preferred site.

**Travel mode.** Clinics for low-income populations are often reached by transit or on foot. A drive-time matrix will favour sites near highways. Build the matrix in the mode the target population uses, or in a mix weighted by vehicle availability, using [Building GTFS Travel-Time Matrices for Clinic Access](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/building-gtfs-travel-time-matrices-for-clinic-access/).

**Candidate lists that pre-decide the answer.** The optimiser can only choose among the sites it is given. If candidates cluster in one part of the county because that is where the facilities department owns buildings, the solution will too. Review the candidate map for gaps before solving, and where a high-need area has no candidate, add a notional site there to learn how much the missing option costs — even if it cannot be built, the difference is useful evidence for acquiring one.

**Capacity.** Without a capacity constraint, a site in a dense area may be assigned more patients than it can see. Add capacities per site and move to a capacitated formulation, as in [Balancing Facility Loads With Linear Assignment](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/balancing-facility-loads-with-linear-assignment/).

```text
INFO pmedian status=Optimal new_sites=['C07', 'C22', 'C31'] objective=412880
INFO pmedian floor=30 min: status=Optimal new_sites=['C07', 'C19', 'C31'] objective=438215
```

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diminishing returns in total weighted travel time as more clinics are added" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What Each Additional Clinic Buys</title>
  <desc>A curve of total need-weighted travel time against the number of new clinics, from zero to five. The first clinic reduces total travel time by about twenty percent, the second by about twelve percent more, the third by seven percent, and the fourth and fifth by three and two percent. The curve flattens after three, which is the budgeted number, suggesting a fourth clinic would bring much smaller gains.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Diminishing returns from each new site</text>
  <line x1="100" y1="210" x2="660" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="100" y1="50" x2="100" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M100,60 L210,100 L320,124 L430,138 L540,144 L650,148" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <circle cx="100" cy="60" r="4" fill="currentColor"/>
  <circle cx="210" cy="100" r="4" fill="currentColor"/>
  <circle cx="320" cy="124" r="4" fill="currentColor"/>
  <circle cx="430" cy="138" r="5" fill="currentColor"/>
  <circle cx="540" cy="144" r="4" fill="currentColor"/>
  <circle cx="650" cy="148" r="4" fill="currentColor"/>
  <text x="430" y="162" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">budgeted: 3</text>
  <text x="100" y="228" text-anchor="middle" font-size="9" fill="currentColor">0</text>
  <text x="210" y="228" text-anchor="middle" font-size="9" fill="currentColor">1</text>
  <text x="320" y="228" text-anchor="middle" font-size="9" fill="currentColor">2</text>
  <text x="430" y="228" text-anchor="middle" font-size="9" fill="currentColor">3</text>
  <text x="540" y="228" text-anchor="middle" font-size="9" fill="currentColor">4</text>
  <text x="650" y="228" text-anchor="middle" font-size="9" fill="currentColor">5</text>
  <text x="112" y="50" font-size="9" fill="currentColor">total weighted travel time</text>
  <text x="380" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">number of new clinics</text>
</svg>

## Compliance Notes

Record the candidate list and how it was vetted, the demand geography and need weight, the travel time matrix source, mode and date, the constraints, solver version, status and gap, the chosen sites, near-optimal alternatives, and the evaluation metrics for each.

Siting decisions are public decisions. Publish the objective, the weights and the constraints in plain language with the result, so residents can see that the choice followed stated goals. Where the final decision departs from the model's recommendation, record why; the model supports the decision, it does not make it.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Site New Clinics With P-Median Optimization",
  "description": "Formulate and solve a p-median integer program with existing clinics fixed and an optional coverage floor, then evaluate efficiency and equity of the chosen sites.",
  "step": [
    { "@type": "HowToStep", "name": "Assemble inputs", "text": "Prepare need-weighted demand points, vetted candidate sites, existing clinics and a travel time matrix in the target population's travel mode." },
    { "@type": "HowToStep", "name": "Formulate the model", "text": "Minimise need-weighted travel time with binary site variables, assignment variables, existing sites fixed open and exactly p new sites." },
    { "@type": "HowToStep", "name": "Add a coverage floor", "text": "Forbid assignments beyond a maximum travel time and check that every demand point can be covered." },
    { "@type": "HowToStep", "name": "Solve and check status", "text": "Solve with CBC, confirm optimality or report the gap, and record the chosen sites." },
    { "@type": "HowToStep", "name": "Evaluate and compare", "text": "Report mean, 90th percentile and share beyond the threshold for the status quo, the unconstrained and the constrained solutions." },
    { "@type": "HowToStep", "name": "Present alternatives", "text": "Enumerate near-optimal site sets and the gain curve for different numbers of clinics." }
  ]
}
</script>

## Related Topics

- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — the parent guide.
- [Modeling Hospital Bed Capacity With Network Analysis](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/modeling-hospital-bed-capacity-with-network-analysis/) — capacity on the supply side.
- [Comparing 2SFCA Variants for Provider Supply](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/comparing-2sfca-variants-for-provider-supply/) — measuring access before and after new sites open.
