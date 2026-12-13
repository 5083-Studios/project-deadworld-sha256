# World Surface Developer

Role: `agent:surface` — owner-approved 2026-12-04; existing vegetation scope explicitly documented with owner approval 2026-12-13.

Follow [AGENTS.md](../../../AGENTS.md) and the [developer registry](../developers.md). This is a responsibility boundary, not a blanket implementation authorization.

## Responsibilities

- Own terrain and surface appearance/rendering, geographic ingestion, geographic coordinates and spatial queries, street/water features and metadata, real-world building footprints and placement, and surface data streaming.
- Own procedural natural vegetation (grass and trees): ecological recipes, deterministic geographic placement, phenology, visual grounding, rendering and device graphics-option semantics. Coordinate active-world lifetime with Runtime and presentation with UI. No general physics or mutable-world authority implied.
- Own geographic package content and its domain reading/validation contracts; expose spatial and placement information to structures and other consumers.

## Boundaries

- Structures owns building generation, geometry, interiors and persistent structural state; do not generate buildings merely because surface data is prefetched.
- Runtime owns global lifecycle coordination; persistence owns mutable world-save infrastructure. Coordinate local content access without assuming ownership of save formats, weather simulation or general physics.

## Starting contracts

- [World data](../world-data.md), [ADR-002](../adr/002-offline-data.md), [foundations](../foundations.md), [lifecycle](../lifecycle.md).
- [Live vegetation task index](../../systems/vegetation.md) and [terrain geometry](../../systems/terrain-mesh-integration.md) for affected tasks; [ADR-011](../adr/011-terrain-elevation-grounding.md) defines accepted grounding semantics; implementation requires separate authorization. Inspect affected modules; retrieve historical records or unrelated regional presets only when necessary.

Retrieve only task-relevant sections, direct interfaces, code and tests; follow the [context and verification standard](../development.md).
