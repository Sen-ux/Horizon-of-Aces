# Hangar interior visibility — 29 December 2026

The packed hangars use single-sided outward-wound panels. CPU ray checks on the uploaded packed base geometry found back-facing side walls from an interior point in all 13 hangar templates, including both Crow's Rest secondary variants. Several roofs and back walls are likewise outward-facing. The existing opaque FrontSide material could omit those panels inside the building.

This update adds a separate DoubleSide opaque shader for the hangar shell parts, flips normals on their back faces for interior lighting, and uses a two-sided depth variant during the packed base shadow bake. The standard solid and vegetation materials are unchanged. The geometry, doorway openings, transparent windows, floor overlays, intentional inspection-mode cutaway and base placement are preserved. Opaque non-floor materials in the licensed replacement hangars receive two-sided rendering and shadowing as well.

Run `node tools/hangar-interior-check.mjs` for the narrow source regression assertions. This is a material/rendering correction, not a claim of a completed native GPU visual acceptance test. No model or texture files have been altered by this commit.
