# ADR-011: Terrain elevation and grounding contracts

Status: Accepted — 2026-12-13, explicitly approved by the project owner. Owner reports Surface agrees with the proposal in #50; its new reply was not visible in the repository issue readback at acceptance. Acceptance establishes the architectural semantics and ownership boundaries below, not authorization to implement, assign general physics authority or integrate production changes. Those require separate explicit scoped authorization. Related: [#50](https://github.com/5083-Studios/project-deadworld/issues/50), [#51](https://github.com/5083-Studios/project-deadworld/pull/51), deferred [#52](https://github.com/5083-Studios/project-deadworld/issues/52), R-04/R-11/R-12, F-02/F-06/F-07/F-08/F-10, [ADR-002](002-offline-data.md), [ADR-008](008-geometry-rendering.md).

## Context and problem

Main at `d7d0bdd` uses a 32 km camera-recentered reconstructed field, fixed terrain triangles with stitched LOD, bilinear geographic lookup and separate WebGL visual head datum. PR #51 removed the moving head-anchor fan and aligned terrain, grass and trees without changing gameplay authority. Grass and trees still use full-resolution `grassCell` interpolation; a retained compatible mesh can contain a coarser adjacent chunk. Synthetic fixture: 100.80 m vegetation vs 103.36 m rendered terrain at 72.1 m from the head (2.56 m difference), not reproduced in gameplay. See [terrain geometry](../../systems/terrain-mesh-integration.md) and [global terrain](../../systems/terrain-global-runtime.md). Future roads, buildings, props and collision need consistent semantics rather than consumer-local interpolation.

## Alternatives

- Consumer-local interpolation: minimal immediate change but duplicated math, inconsistent grounding and context dependencies; reject long-term.
- Live visual mesh as physical authority: aligns graphics but camera/LOD/staging/GPU-dependent physics and unstable saves/networking; reject.
- Only geographic/physical elevation for all drawing: stable but cannot match coarse/stitch triangles, curvature or temporary layouts; reject as sole grounding operation.
- Separate geographic, future physical and published visual semantics with shared pure mathematics: selected. Adds bounded snapshot bookkeeping and tests, supports local reasoning and stable future gameplay.

## Decision

Surface owns geographic sampling and terrain-specific grounding queries; Runtime coordinates publication and lifetime. Three semantics, not three required services:

| Kind | Meaning | Dependencies |
| --- | --- | --- |
| Geographic | Elevation reconstructed from immutable versioned geographic data; declared interpolation and source datum, not surveyed local accuracy | Installed data and canonical coordinates |
| Physical | Future stable authoritative walkable terrain, including only approved terrain modifications | Versioned physical surface definition/state, never GL or render snapshots |
| Visual | Height of exact published visual mesh triangles for a specified field/layout and frame | CPU-readable active layout, transform, head datum and curvature; never gameplay authority |

Existing recentered geographic lookup view MUST NOT be relabelled as stable physical authority. Distinguish source records from reconstructed elevation in provenance. Geographic and physical results MUST be invariant at fixed canonical point and respective revision across player motion, graphics settings, field rebuild, eye and visual LOD. Visual results MAY change with layout/anchor but MUST match the supplied actual drawn snapshot, not pending layout. No invariant visual height across LOD promised.

Illustrative operations, not mandated names/types:

- `sampleGeographic(point, dataRevision)`: absolute elevation metres in declared vertical datum.
- `samplePhysical(point, physicalRevision)`: reserved future operation, absolute elevation metres with declared datum. Do not implement now; modifications, normals, footprints require concrete approved consumers.
- `sampleVisual(point, publishedSnapshot)`: render-relative up metres; separately labelled absolute equivalent only if needed. Snapshot binds field and active layout identities, exact chunk step/stitch topology, coordinate transform, head anchor, shared visual ground datum and curvature model. Interpolate actual mesh vertex positions, including curvature at vertices and Float32 precision, not curvature evaluated at query point as if a triangle were curved. No GPU handles; same snapshot both eyes.

All results distinguish ready, loading, unavailable/outside coverage and invalid input. Ready carries kind, value, units, datum and relevant revision IDs. Zero/negative elevations valid. Invalid, missing or stale inputs MUST NOT silently substitute another elevation kind, zero, incompatible field, analytic loading sphere or a network fetch. Synchronous hot-path sampling only against available bounded data; no independent loading, global scans, GPU readback, per-eye work or indefinite snapshot pins. Retry/readiness via existing lifecycle. Define explicit lifetime and cancellation.

Canonical latitude/longitude degrees (±90 latitude, normalized longitude and antimeridian equivalence, explicit pole behavior); name metric field x/y, east/north and render up separately. Deterministic edge ownership/tie-breaking at cell, diagonal, stitched chunk and inclusive field boundary. Outside visual coverage unavailable. Geographic/physical revisions survive field recentering; visual IDs change on publication. Exact installed ETOPO-derived vertical datum and any conversion MUST be confirmed from source metadata before cross-domain absolute height contract is normative; do not infer ellipsoid/geoid equivalence.

## Scope and ownership

1. Surface proposes narrow pure terrain math extraction, first for current Surface consumers only: extract `grassCell` interpolation without behavior changes; separately verify exact active-layout triangle/stitch/curvature query. Trees also import `createGrassTransition` from grass renderer: independent shared ecology helper debt, not part of terrain API. No new global scheduler or graphics role.
2. Runtime reviews snapshot timing, shared frame, cancellation, stale references and bounds. Surface owns implementation after approval.
3. Input/Character review eye-height and ground-relative calibration; Structures reviews foundation/footprint needs. Existing movement, character state, saves, Canvas fallback and visual datum unchanged initially. No physical/collision implementation until concrete separate approval; general physics authority unassigned. No new entity ID/save/network schema.
4. Future #52: solid-tree placement/eligibility independent of graphics density, range, thinning, LOD and model readiness. Renderer is not collision source. Review softness, activation, invisible-obstacle policy and safe failure before approval.

## Validation requirements

- Independently interpolate actual mesh vertices; compare signed errors for nonplanar cells, both triangles, step 1/2/4/8, stitched edges/corners, rotated axes, curvature, Float32, zero/negative height, inclusive boundaries and geographic seams/poles as applicable. Reproduce #50 staged discrepancy; agree numerical tolerance before implementation acceptance.
- Active vs pending layouts, old compatible layout, publication, cancellation, field recenter/replacement, teleport, unavailable and failed data; no stale results, geometry mutation or per-eye variation. Preserve geographic lookup, eye calibration and fallback.
- After separate physical policy approval, verify identical physical/geographic samples at fixed points across movement, graphics changes and visual LOD, consistent footprints and collision eligibility independent of visual selection. Visual alignment does not establish physical correctness.
- Bound sampling, batching, queue/memory and snapshot lifetimes. No extra draws or unbounded scans. Matched browser/Canvas and Quest checks for transitions and full-frame cost under [performance](../performance.md); existing terrain and vegetation allocations unchanged. Native and hardware gates open.
- Minimal retrieval: this ADR, terrain geometry/global data, affected modules and tests; no need for full vegetation catalogs. Measure actual context or disclose estimate; no unverified 100k compliance claim.

## Consequences and unresolved questions

Explicit semantics avoid gameplay/render coupling, support stable future authority and local reasoning. Additional CPU bookkeeping and placement updates at layout publication require measured bounds. Physical vs visual discrepancies, near-field comfort, missing physical data, surface modifications, collision authority/activation, exact public API, datum and numeric tolerance require further review. Record outstanding domain feedback and implementation-specific contract details in #50 before requesting scoped implementation authorization. No production code change or budget exception authorized.
