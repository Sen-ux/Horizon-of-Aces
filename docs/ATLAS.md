# How the atlas is stored

- `assets/map/world-1k.webp`, `world-4k.webp` and eight `world-8k-<column>-<row>.webp` tiles are the same picture at rising detail. World units run x 0 to 1000, y -40 to 460; 8.192 pixels per unit at full size.
- `data/geo.js` holds vector arcs, delta-encoded at 100 units per world unit. A border shared by two countries is one arc used by both, so edges cannot drift apart. `land` lists rings of arc numbers (negative means reversed), `rivers` start with a width class.
- Places live in `data/world.js` under `points`, in the same units.
