# Live vegetation — current contract and task index

Status: main development integration as of 2026-12-13 (`d7d0bdd`): grass [#38](https://github.com/5083-Studios/project-deadworld/pull/38), worldwide trees [#49](https://github.com/5083-Studios/project-deadworld/pull/49), fixed terrain grounding [#51](https://github.com/5083-Studios/project-deadworld/pull/51). Owner accepted visual integration; native package/browser/Canvas and matched Quest verification remain open. Current entry for progressive retrieval, not a new shared mechanism. Original detailed contracts and historical evidence remain at existing paths.

## Ownership and lifetime

Surface owns ecological recipes, geographic placement, phenology, geometry, visual grounding, GPU resources and device graphics semantics. Runtime owns lifecycle, scheduling, packaging and profiling; UI owns presentation. See [startup](game-startup.md), [Surface role](../architecture/agents/surface.md), [performance](../architecture/performance.md). No per-plant simulation, collision or persistence authority.

- Post-Play `loadLocalVegetation({signal})` in [vegetation-local.js](../../src/world-data/vegetation-local.js) returns frozen atlas, grass catalog and optional treeCatalog. Atlas/grass failure rejects; tree catalog failure leaves grass available. Each catalog bounded at 4 MiB; locally installed ECO1, no live ecology network dependency.
- Runtime invokes `render.setVegetationData(data)`, aborts/ignores stale completion and calls `render.disposeVegetation()` at teardown; active world survives XR transitions and persisted pagehide. Canvas fallback has no live vegetation. Shared WebGL frame and simulated UTC date for both eyes; no per-eye generation or upload.
- Ready terrain/soil gate both passes. Fixed triangle base elevations and common WebGL visual head datum after #51; see [terrain geometry](terrain-mesh-integration.md). Retained coarse adjacent layout may temporarily differ from full-resolution base samples. [ADR-011](../architecture/adr/011-terrain-elevation-grounding.md) Proposed, not implemented.

## Current grass

- [grass-ecoregions.json](../../assets/vegetation/grass-ecoregions.json): 847 ECO1 profiles incl. empty ID 0, v2 multi-cycle seasonal recipes. [grass-generator.js](../../src/rendering/grass-generator.js) validates and samples deterministic profiles, seasonal presence/height/color/seed heads and card atlas. Local land/soil gate, unique ecosystem membership, configurable ecotones; not surveyed habitat (urban areas can show grass).
- [grass-renderer.js](../../src/rendering/grass-renderer.js): bounded local 2 m lattice, up to 32 clumps/m² before graphics retention, max range 100 m, 24-byte instanced card. No global clump quota; range/lattice bound work. Shared batches/textures rebuild on relevant spatial/field/soil/appearance/settings changes; synchronous rebuild cost remains a risk. Low single card; medium/high crossed cards. Quality determines detail tiers independently of linear thinning beyond detail distance.
- [grass-graphics.js](../../src/rendering/grass-graphics.js) owns descriptors/presets/API. Balanced: range 40 m, density 40%, thinning 95%, detail 6 m, total ecotone width 1000 m, low quality. Zero thinning disables distance thinning; zero ecotone disables blending. Immutable atomic validation/apply/reset; no sandbox or world-state mutation.
- Tests: grass-generator.test.mjs, grass-renderer.test.mjs and graphics tests. [Detailed grass contract](grass-pilot.md#contract); [pilot history](grass-pilot.md) for specific regional/calibration evidence only. Earlier graphics defaults superseded by current source.

## Current worldwide trees

- [tree-ecoregions.json](../../assets/vegetation/tree-ecoregions.json): 847 profiles, 56 explicit empty incl. ID 0. [tree-ecoregions.js](../../src/world-data/tree-ecoregions.js) validates recipes, seeded patches and phenology. [tree-geographic.js](../../src/rendering/tree-geographic.js): latitude-band equal-area lattices, unique ECO1 membership, 500 m half-width ecotone, stable seeds/halo separation, antimeridian wrapping; highest latitude degree unsupported, metric approximation. No surveyed tree inventory or detailed road/building/local habitat masks. Render discovery depends on graphics range; not physical entity enumeration.
- [tree-renderer.js](../../src/rendering/tree-renderer.js) and [tree-visibility.js](../../src/rendering/tree-visibility.js): 12 m snapped discovery, 10 m padding; actual horizontal trunk distance drives range, thinning, priority and LOD. Stable density rank; squared outer-quarter thinning with gradual dither up to 2 m (10% of range for small ranges), zero coverage excluded before submission. Hard range/caps remain. Nearest cold low model prioritized, ready variants retained until desired ready; 1 m retreat hysteresis. Up to 600 selected trees, 54 resident variants (53 active + staging), six bark materials, one model build and one bark upload/shared frame; capacity/readiness may omit specimens.
- [tree-graphics.js](../../src/rendering/tree-graphics.js): Balanced 40 m, 60% density, 50% thinning, 5 m detailed, 15 m medium, low quality. Range 10–80 m, density 0–100%, thinning 0–95%; 0 thinning disables distance reduction, not hard range or caps. Low uses low geometry throughout; quality enables higher tiers. Same immutable atomic preference pattern as grass. #48 UI wording remains open. `?trees=0` diagnostic only.
- [presets.js](../../src/rendering/trees/presets.js) provides validated identity lookup and per-seed sampled geometry; [regional modules](../../src/rendering/trees/presets/) and [component modules](../../src/rendering/trees/) separate skeleton, foliage, clusters, bark and materials. Live bark cache bounded; missing texture uses fallback. Standalone tools excluded from gameplay release.
- [Global rendering evidence](tree-global-rendering.md), [#45](https://github.com/5083-Studios/project-deadworld/issues/45) visibility, [#46](https://github.com/5083-Studios/project-deadworld/issues/46) worldwide/dense tropical. Tests: tree-geographic.test.mjs, tree-visibility.test.mjs, tree-renderer.test.mjs and targeted component tests.

## Retrieve by task

Start with contributor/role/architecture contracts, then only affected paths and tests.

| Task | Next references |
| --- | --- |
| Lifecycle, packaging, offline | [startup](game-startup.md), [release tests](../../tools/README-release.md#worldwide-tree-rendering-release-tests-44-45-46), vegetation-local.js, narrow Runtime/inventory tests |
| Grass recipe/season | grass-generator.js, target ECO1 record, [grass contract](grass-pilot.md#contract), generator fixture; regional section only as needed |
| Grass graphics | grass-graphics.js, grass-renderer.js affected functions/tests, [historical UI handoff](grass-pilot.md#player-graphics-settings-owner-approved-ui-handoff) if needed |
| Tree recipe/placement | tree-ecoregions.js, tree-geographic.js, target ECO1 record, [global completion](tree-ecoregion-global-completion.md), affected regional record/tests |
| Tree graphics/visibility | tree-graphics.js, tree-visibility.js, tree-renderer.js, [visibility history](tree-global-rendering.md), targeted tests |
| Tree shape/foliage/bark | presets.js public interface, affected region/preset, specific component/tests; [local API](tree-skeleton-pilot.md#local-api), [pilot component detail](tree-skeleton-pilot.md) only relevant sections |
| Tree regional research | Matching tree-preset-*-research.md or tree-ecoregion-*-research.md, target source/data slice, not all presets |
| Terrain grounding | [terrain geometry](terrain-mesh-integration.md), [global terrain](terrain-global-runtime.md), [proposed ADR-011](../architecture/adr/011-terrain-elevation-grounding.md), mesh/grounding tests; no catalog bulk needed |

Current code and accepted decisions take precedence over historical stages, counts, settings and branch commands. Preserve historical paths/anchors for issue links. Maintain this concise current entry and direct contracts; keep detailed experiment history separately. Do not duplicate raw catalog data or omit necessary source/tests to fit nominal budget. Actual context not tokenizer-measured.

## Open verification and debt

- Runtime #46: packaged offline/re-entry, contrasting sites, no stale models; matched desktop/Quest captures including grass+trees, tree-off A/B, dense forest, motion, cold builds, terrain transitions and sustained runs. Existing vegetation/repeated-props GPU allocation 1 ms both eyes at 72 Hz; no budget increase or production acceptance.
- Surface #50: staged terrain discrepancy; tree-renderer imports grassCell from grass-renderer and tree-geographic imports createGrassTransition from grass-renderer. Extract narrow pure common helpers only when concretely authorized; do not expand sibling renderer coupling.
- Deferred #52: proposed graphics-independent physical placement/eligibility; no collision implementation and general physics ownership unresolved.
