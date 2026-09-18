---
title: "Producing an Audit Trail for a Spatial Data Release"
description: "What a regulator, a court or a journalist will ask about a published health map, and the evidence package that answers it: inputs, transformations, disclosure decisions per cell, approvals, and a hash chain that proves nothing changed afterwards."
slug: "producing-an-audit-trail-for-a-spatial-data-release"
type: "howto"
breadcrumb: "Release Audit Trail"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Producing an Audit Trail for a Spatial Data Release

This guide, part of [Compliance Mapping Frameworks for Spatial Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/), assembles the evidence package that lets an agency answer, months or years later, exactly how a published map or table was produced and why each of its cells looks the way it does.

## Problem Context & Constraints

Audit questions about a spatial data release arrive late and specifically. A resident claims a published tract map identified their family. A partner agency finds a figure that disagrees with its own. A legislative inquiry asks why a county's rate changed between two reports. In each case the agency needs to reconstruct a release that happened long ago, produced by people who may have moved on, from inputs that have since been updated.

Most agencies can produce the published file and a description of the method. Few can produce the evidence that actually answers the question: which vintage of the case data, which geocoder, which boundary file, which disclosure policy version, which cells were suppressed and why, who approved the release, and proof that the published file is the one that was approved.

Three constraints define a usable trail. **It must be assembled at release time**, from the pipeline's own records, not reconstructed afterwards from memory. **It must be tamper-evident**, so that the agency can show the files in the trail have not changed since the release was approved. And **it must not itself be a disclosure**: the trail records decisions and hashes of protected inputs, not the protected inputs themselves, so it can be shown to an auditor without widening access to case data.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Audit questions mapped to the evidence in a release trail that answers each one" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Questions That Arrive Late, and What Answers Them</title>
  <desc>Four realistic audit questions on the left, each connected to the part of the release trail that answers it. Did this map identify my family is answered by the per-cell disclosure decisions under a cited policy version. Why does your figure differ from ours is answered by input vintages and transformation parameters. Why did this county change between reports is answered by comparing two releases' manifests. Is this the file you approved is answered by the hash chain linking the approval to the published bytes. None of the answers requires exposing the protected case data.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every realistic question maps to evidence captured at release time</text>
  <rect x="30" y="50" width="300" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="180" y="76" text-anchor="middle" font-size="9.5" fill="currentColor">"Did this map identify my family?"</text>
  <rect x="30" y="104" width="300" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="180" y="130" text-anchor="middle" font-size="9.5" fill="currentColor">"Why does your figure differ from ours?"</text>
  <rect x="30" y="158" width="300" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="180" y="184" text-anchor="middle" font-size="9.5" fill="currentColor">"Why did this county change?"</text>
  <rect x="30" y="212" width="300" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="180" y="238" text-anchor="middle" font-size="9.5" fill="currentColor">"Is this the file you approved?"</text>
  <rect x="450" y="50" width="300" height="42" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="600" y="76" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">per-cell decisions + policy version</text>
  <rect x="450" y="104" width="300" height="42" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="600" y="130" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">input vintages + parameters</text>
  <rect x="450" y="158" width="300" height="42" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="600" y="184" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">diff of two release manifests</text>
  <rect x="450" y="212" width="300" height="42" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="600" y="238" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">hash chain to the approval</text>
  <line x1="330" y1="71" x2="450" y2="71" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="330" y1="125" x2="450" y2="125" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="330" y1="179" x2="450" y2="179" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="330" y1="233" x2="450" y2="233" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="390" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">none of these answers requires showing the auditor any case record</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `pyarrow` 16.1.0
- The run provenance record from the pipeline, including input vintages and parameters
- The per-cell disclosure decisions with reasons, from the policy application step
- The disclosure policy file with its version and hash
- A record of the approval: who reviewed the release and when
- Write-once storage for the finished trail

## Step-by-Step Solution

Assemble a manifest that hashes every input and output, embed the per-cell decisions and the approval, chain the manifest to the previous release, and write the whole package to write-once storage.

```python
# Assemble a tamper-evident audit trail for one spatial data release.
# Pinned: pandas==2.2.2, pyarrow==16.1.0
import hashlib
import json
import logging
import os
from datetime import datetime, timezone

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("audit.release")


def sha256_file(path: str, chunk: int = 1 << 20) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(chunk), b""):
            h.update(block)
    return h.hexdigest()


def build_manifest(release_id: str, provenance: dict, policy_path: str,
                   decisions: pd.DataFrame, outputs: list[str],
                   approval: dict, previous_manifest_sha: str | None) -> dict:
    """One JSON document that answers every audit question about this release.

    Protected inputs are referenced by identifier and hash, never embedded.
    """
    decision_summary = (decisions.groupby(["level", "decision"]).size()
                        .rename("cells").reset_index().to_dict("records"))
    manifest = {
        "release_id": release_id,
        "assembled_utc": datetime.now(timezone.utc).isoformat(),
        "run_id": provenance["run_id"],
        "code_commit": provenance["code_commit"],
        "libraries": provenance["libraries"],
        "inputs": [{"name": i["name"], "vintage": i["vintage"], "sha256": i["sha256"]}
                   for i in provenance["inputs"]],        # hashes, not contents
        "parameters": provenance["params"],
        "seeds": provenance["seeds"],
        "policy": {"path": os.path.basename(policy_path),
                   "sha256": sha256_file(policy_path)},
        "disclosure_summary": decision_summary,
        "outputs": [{"file": os.path.basename(o), "sha256": sha256_file(o),
                     "bytes": os.path.getsize(o)} for o in outputs],
        "approval": {"approver_role": approval["role"],
                     "approved_utc": approval["when"],
                     "reference": approval["reference"]},
        "previous_manifest_sha256": previous_manifest_sha,
    }
    return manifest


def write_trail(manifest: dict, decisions: pd.DataFrame, trail_dir: str) -> str:
    """Write per-cell decisions and the manifest; return the manifest's own hash."""
    os.makedirs(trail_dir, exist_ok=True)
    dpath = os.path.join(trail_dir, "cell_decisions.parquet")
    decisions[["geoid", "level", "condition_group", "decision"]].to_parquet(dpath, index=False)
    manifest["cell_decisions_sha256"] = sha256_file(dpath)
    body = json.dumps(manifest, sort_keys=True, indent=2).encode()
    mpath = os.path.join(trail_dir, "manifest.json")
    with open(mpath, "wb") as fh:
        fh.write(body)
    msha = hashlib.sha256(body).hexdigest()
    log.info("audit trail %s written: %d inputs, %d outputs, %d cell decisions, "
             "manifest sha256=%s chained to %s", manifest["release_id"],
             len(manifest["inputs"]), len(manifest["outputs"]), len(decisions),
             msha[:16], (manifest["previous_manifest_sha256"] or "none")[:16])
    return msha


def verify_release(trail_dir: str, published_dir: str) -> bool:
    """Prove the published files are byte-identical to what the trail recorded."""
    m = json.load(open(os.path.join(trail_dir, "manifest.json")))
    ok = True
    for o in m["outputs"]:
        actual = sha256_file(os.path.join(published_dir, o["file"]))
        if actual != o["sha256"]:
            log.error("MISMATCH %s: trail %s, published %s", o["file"],
                      o["sha256"][:16], actual[:16])
            ok = False
    log.info("release %s verification %s", m["release_id"], "PASSED" if ok else "FAILED")
    return ok
```

The per-cell decision table records the geography, level, condition group and decision for every published cell, but not the underlying count. That is deliberate: it lets an auditor confirm that a specific tract was suppressed under a specific rule without the trail itself containing the small number that the rule was protecting. The count stays in the protected environment, retrievable through the run identifier by someone with access.

Chaining each manifest to the previous one by hash is what makes the history tamper-evident. Altering an old release's manifest changes its hash, which no longer matches the reference in the next release's manifest, so an edit anywhere in the chain is detectable from the chain itself.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Release manifests chained by hash, with an altered manifest breaking the chain" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Hash Chain Makes Quiet Edits Visible</title>
  <desc>Four release manifests in sequence, each containing the hash of the one before it. When the second manifest is edited after the fact, its hash changes, and the third manifest's stored reference no longer matches. Verification walks the chain from the newest manifest backwards and stops at the first mismatch, identifying exactly which release was altered. No external service is needed; the evidence is in the chain itself.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Change one old manifest and the next one no longer points at it</text>
  <rect x="30" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="105" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">release 36</text>
  <text x="105" y="126" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">sha 1a4f…</text>
  <text x="105" y="144" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">prev: 77c0…</text>
  <rect x="210" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3" opacity="0.8"/>
  <text x="285" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">release 37</text>
  <text x="285" y="126" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">edited: sha now 9e2b…</text>
  <text x="285" y="144" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">prev: 1a4f…</text>
  <rect x="390" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="465" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">release 38</text>
  <text x="465" y="126" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">sha 4c77…</text>
  <text x="465" y="144" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">prev: d310… ≠ 9e2b</text>
  <rect x="570" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="645" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">release 39</text>
  <text x="645" y="126" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">sha b812…</text>
  <text x="645" y="144" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">prev: 4c77…</text>
  <line x1="180" y1="120" x2="210" y2="120" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="360" y1="120" x2="390" y2="120" stroke="currentColor" stroke-width="1.5" opacity="0.6" stroke-dasharray="4 3"/>
  <line x1="540" y1="120" x2="570" y2="120" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="375" y="198" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">verification walks back from 39 and stops at the break between 37 and 38</text>
  <text x="375" y="226" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the altered release is identified without any external timestamping service</text>
</svg>

## Validation & Edge Cases

**Approval recorded after publication.** An approval timestamp later than the publication timestamp is a process failure the trail should surface, not hide. Record both and flag the inversion.

**Outputs regenerated after approval.** A table re-exported to fix a formatting issue has a different hash, and verification will fail against the trail. That is correct: the fix is a new release with its own manifest, even if the numbers did not change.

**Trails that embed protected data.** A manifest that includes a sample of input rows "for context" is a disclosure. Assert that the trail contains hashes and decisions only, and review the manifest schema whenever it changes.

**Named individuals in approvals.** Record the approving role and a reference to the internal approval record rather than a person's name, so the trail can be shared with auditors without exposing staff details that the approval system already holds.

**Releases assembled from several runs.** A report that combines this week's surveillance run with
last month's exposure surface and a quarterly denominator refresh has three provenance records, not
one. The manifest must reference every contributing run by identifier, or the trail will explain
part of the release and leave the rest to memory.

**A trail nobody has ever tried to use.** The first real audit request is a bad time to discover the
trail omits the one thing it needed. Once a quarter, pick a past release at random and answer the four
questions above using only its trail; any question that cannot be answered is a gap in the manifest
schema, and it is far cheaper to find it in a drill than under a deadline.

**Superseded releases.** When a correction replaces a release, the original's trail stays, and the
correction's manifest references it as superseded. Deleting or overwriting the original trail
removes the evidence of what was published in between, which is often exactly what an inquiry is
about.

**Storage that allows overwrite.** A trail on ordinary storage can be edited without breaking anything except the chain. Write-once storage makes the edit impossible rather than merely detectable, and the two together are the defensible configuration.

```text
INFO audit.release audit trail REL-2026-37 written: 6 inputs, 3 outputs, 2184 cell decisions, manifest sha256=9e2b04c1a8f37d20 chained to 1a4f55e092bc3d71
INFO audit.release release REL-2026-37 verification PASSED
```

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Contents of the audit trail package separated into what is included and what is only referenced" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What the Trail Contains, and What It Only References</title>
  <desc>Two columns describing an audit trail package. Included directly: the manifest with input identifiers, vintages and hashes; transformation parameters and seeds; the policy file hash; the per-cell decision table with geography, level, condition group and decision; output file hashes; and the approval role and reference. Referenced only, never embedded: the case records, geocoded addresses, unsuppressed counts and the names of approvers. The referenced items stay in the protected environment and are retrievable by run identifier by someone with access.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The trail can be shown to an auditor because of what it leaves out</text>
  <rect x="30" y="48" width="330" height="180" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="195" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Included</text>
  <text x="50" y="96" font-size="9.5" fill="currentColor">input identifiers, vintages, hashes</text>
  <text x="50" y="118" font-size="9.5" fill="currentColor">parameters and seeds</text>
  <text x="50" y="140" font-size="9.5" fill="currentColor">policy file hash</text>
  <text x="50" y="162" font-size="9.5" fill="currentColor">per-cell decisions, no counts</text>
  <text x="50" y="184" font-size="9.5" fill="currentColor">output hashes</text>
  <text x="50" y="206" font-size="9.5" fill="currentColor">approval role and reference</text>
  <rect x="380" y="48" width="330" height="180" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="545" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Referenced only</text>
  <text x="400" y="96" font-size="9.5" fill="currentColor">case records</text>
  <text x="400" y="118" font-size="9.5" fill="currentColor">geocoded addresses</text>
  <text x="400" y="140" font-size="9.5" fill="currentColor">unsuppressed counts</text>
  <text x="400" y="162" font-size="9.5" fill="currentColor">approver names</text>
  <text x="400" y="200" font-size="9" fill="currentColor" opacity="0.75">retrievable by run id, with access</text>
</svg>

## Compliance Notes

Retain audit trails for at least as long as the longest retention period that applies to any product in the release, and longer where the release informed a regulatory or legal decision. The trail is small — manifests and decision tables are measured in kilobytes — so indefinite retention is inexpensive and usually the right default.

Review the manifest schema with the disclosure officer whenever a field is added. The trail's usefulness depends on it containing enough to answer the questions above, and its safety depends on it containing nothing that would itself need disclosure review. Those two requirements pull in opposite directions, and the schema is where the balance is set.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Produce a Tamper-Evident Audit Trail for a Spatial Data Release",
  "description": "Assemble a manifest of input hashes, parameters, policy version, per-cell disclosure decisions, output hashes and approval, chain it to the previous release, and store it write-once.",
  "step": [
    { "@type": "HowToStep", "name": "Collect provenance at release time", "text": "Take input identifiers, vintages and hashes, code commit, libraries, parameters and seeds from the run's provenance record rather than reconstructing them later." },
    { "@type": "HowToStep", "name": "Record disclosure decisions per cell", "text": "Store the geography, level, condition group and decision reason for every published cell, without the underlying counts." },
    { "@type": "HowToStep", "name": "Hash the policy and outputs", "text": "Include the content hash of the disclosure policy file and of every published output file in the manifest." },
    { "@type": "HowToStep", "name": "Record the approval", "text": "Add the approving role, timestamp and internal reference, and flag any approval recorded after publication." },
    { "@type": "HowToStep", "name": "Chain and store write-once", "text": "Include the previous release manifest's hash so edits break the chain, and write the package to storage that forbids overwrite." },
    { "@type": "HowToStep", "name": "Verify published files", "text": "Recompute hashes of the published files and compare them to the manifest to prove they are the approved bytes." }
  ]
}
</script>

## Related Topics

- [Compliance Mapping Frameworks for Spatial Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — the parent guide on compliance controls in the pipeline.
- [Mapping State Small-Cell Rules Into a Policy File](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/mapping-state-small-cell-rules-into-a-policy-file/) — the policy whose version and decisions the trail records.
- [Documenting Residual Disclosure Risk for a Release](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/documenting-residual-disclosure-risk-for-a-release/) — the risk statement that belongs alongside the trail.
