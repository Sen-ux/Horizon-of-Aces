# Horizon of Aces

A static world archive for the Horizon of Aces setting. The website combines a theatre atlas, national and company profiles, 237 personnel files, 101 equipment records, interactive vehicle inspection, walkable base environments, and an expanded historical collection.

**Website:** https://sen-ux.github.io/Horizon-of-Aces/

## Run and check

No build step or application server is required. From the repository directory:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Use a local server rather than opening `index.html` directly, because browsers restrict module and model loading from file URLs.

```sh
node tools/validate.mjs
node tools/model-check.mjs
node tools/rendering-check.mjs
node tools/texture-check.mjs
node tools/performance-check.mjs
node tools/perimeter-check.mjs
node tools/base-tour-check.mjs
node tools/base-tour-layout-check.mjs
node tools/living-airfield-check.mjs
node tools/landscape-assets-check.mjs
node tools/airfield-support-check.mjs
node tools/exhaust-check.mjs
node tools/engine-audio-check.mjs
node tools/gun-audio-check.mjs
node tools/viewer-engine-state-check.mjs
node tools/engineering-check.mjs
node tools/airflow-check.mjs
node tools/horizon-volume-check.mjs
```

The first command checks the source registers, references, historical chapters, personnel dossier coverage, scripts, styles, music and model assets. The second examines the existing model geometry. Geometry checks do not replace viewing a model and testing its moving parts in a WebGL-capable browser.

The DOM-based gun-control regression is `node tools/viewer-gun-state-check.mjs`.
It uses the actual packed aircraft models and needs jsdom 26.1.0. Set
`HOA_JSDOM_MODULE` to its absolute `lib/api.js` path when jsdom is installed
outside this repository, as with the other DOM checks documented below.

The deployed site is served from this repository through GitHub Pages. Preserve `.nojekyll` and relative asset paths. After publishing changes, verify the live page and the Pages deployment; a successful commit alone does not establish that a new deployment is visible yet.

The combined release and verification summary is in [docs/CONTINUATION_RELEASE.md](docs/CONTINUATION_RELEASE.md). Aircraft audio, canopy access steps and exhaust are covered in [docs/AIRCRAFT_EFFECTS_UPDATE.md](docs/AIRCRAFT_EFFECTS_UPDATE.md). The latest walking, wind, volumetric rendering and survey tools are documented in [docs/LIVING_BASES_UPDATE.md](docs/LIVING_BASES_UPDATE.md), including CAD/CFD scope, DOM-test setup and visual-review limits. Terrain, sourced assets and the GPU scheduling layer are covered in [docs/TERRAIN_GPU_UPDATE.md](docs/TERRAIN_GPU_UPDATE.md). Earlier rendering, environment, music and validation notes are in [docs/IMMERSION_UPDATE.md](docs/IMMERSION_UPDATE.md). The expanded historical collection and dossiers are documented in [docs/UX_LORE_UPDATE.md](docs/UX_LORE_UPDATE.md).

The supplied Jeep, workshop storage, winter trees, bushes and natural clutter are
documented in [docs/UPLOADED_ASSETS_UPDATE.md](docs/UPLOADED_ASSETS_UPDATE.md).
The actual Sketchfab source geometry and credits are retained. Bus and cargo
truck models still require their source archives; the Marboré engine remains a
reference pending an authorised source upload.

## Explore

| Section | Address |
| --- | --- |
| Overview | `#home` |
| Theatre atlas | `#atlas` |
| Base records and walking scenes | `#bases` |
| Nations and companies | `#factions` |
| Personnel | `#personnel` |
| Aircraft, ground vehicles, ships and armaments | `#armaments` |
| The civilian Lattice | `#lattice` |
| National histories and historical collections | `#lore` |
| Chronology, glossary and play guide | `#archive` |

Records have stable links such as `#nation-veyra`, `#company-vulture-aviation`, `#file-eleanor-mercer`, `#equip-ca-43`, and `#inspect-ca-43`. Bases use `#base-fort-halden` for a record and `#tour-fort-halden` for walking. Historical chapters can be linked directly, for example `#lore-veyra~aviation`, `#lore-aviation~turbines`, or `#lore-conflicts~karskan-war`.

Search supports names, callsigns, aircraft, places, glossary terms, and the historical collection. Pins, list filters, recent records, 3D preferences and playback position are saved in the current browser. Display preferences can be reset separately from that saved activity.

## Maintain the content

| Content | Source |
| --- | --- |
| Original national, company and place facts | `data/world.js` |
| Original character identity, rank, role and appearance | `data/people.js` |
| Expanded service records, assessments and current appointments | `data/dossiers.js` |
| National histories, wars and aviation development | `data/history.js` |
| Equipment and model configuration | `data/equipment.js` |
| Base explorer records and scene variants | `data/base-tours.js` |
| Glossary, original timeline and play commands | `data/lore.js` |
| Approved portrait IDs | `data/portraits.js` |
| Music playlist and optional page cues | `data/tracks.js` |
| Engine profiles and attribution | `data/engines.js` |

The expanded histories and dossiers are authored fiction, not records about real people or countries. They retain the original identities and the Day Zero viewpoint. The civilian purpose of the Lattice, the separation between contracts and state allegiance, and the distinction between prototypes and operational fleets should remain consistent across files. See `docs/CANON_NOTES.md` for the existing source constraints.

Add a finished 4:5 portrait at `assets/personnel/<id>.webp` and list its ID in `data/portraits.js`. Until then, the site uses an identification placeholder. New art should retain the established character design.

The public interactive-story link has not been supplied to this repository. Add the confirmed link to the footer and the home page's play-mode section when it is available.

## Music and sound

The current seven tracks are user-supplied MP3s in the repository root, referenced with encoded relative URLs in `data/tracks.js`. New files can also be placed in `assets/audio/` and registered there.

The compact header player collapses without replacing the audio element. It remembers the selected track and position. Page soundtrack switching is opt-in through Preferences; it is off by default so navigation continues the current track. The site attempts playback on entry and retries on the first eligible interaction if the browser requires one.

The header's labelled Music control and the viewer's Music dialog use the same player. Engine, effect and environmental ambience volumes are independent. The master mute remains available while audio is active. Engine sources and licence requirements are documented in `docs/AUDIO_CREDITS.md`; the four original environment beds are described in `docs/AMBIENCE_CREDITS.md`.

## Main presentation files

- `index.html`: page shell and script order.
- `css/site.css`: original airfield theme, atlas and hangar styling.
- `css/archive.css`: reading views, service dossier presentation and usability refinements.
- `css/immersion.css`: instrument graphics, transitions and accessible music controls.
- `js/core.js`: routing, search index, storage and navigation history.
- `js/pages.js`: core page templates and personnel-file shell.
- `js/lore-ui.js`: historical collection and chapter navigation.
- `js/dossier-ui.js`: service-record sections.
- `js/app.js`: search, menus, comparison, preferences and modal behavior.
- `js/player.js`: continuous soundtrack playback.
- `js/viewer.js`, `js/bases.js`, `js/xray.js`: 3D inspection and base lighting.
- `js/rendering.js`: physical materials, water geometry and adaptive rendering budget.
- `js/atmosphere.js`: clouds, fog, light shafts and model-aware ground equipment.
- `js/base-perimeter.js`: terrain-following military security fencing and access gates at operational bases.
- `js/ambience.js`: scene ambience, crossfades, visibility and mixer integration.

## Licences

The bundled Three.js library is MIT licensed; Saira and B612 use the SIL Open Font Licence. Their licence files sit beside the assets. Vehicle, original base, flag and emblem artwork was supplied by the project owner. The new hangar, pallet, boulder and grass-clump assets are adapted CC0 models from tevy.dev; the scanned ground surfaces are CC0 textures from Poly Haven. The supplied woodland, meadow, forest-floor and stick assets retain the attribution notices beside their files; see [the landscape credits](docs/LIVING_BASES_UPDATE.md#supplied-landscape-assets). Source records are stored alongside those assets. See [docs/TERRAIN_GPU_UPDATE.md](docs/TERRAIN_GPU_UPDATE.md) for provenance, preparation and rendering limits. Engine recordings and derived mixes retain the credits and licences listed in `docs/AUDIO_CREDITS.md`.
