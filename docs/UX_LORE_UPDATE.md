# World lore, personnel dossiers and usability update

Review date: 28 December 2026. Content snapshot: 17 September 2038, the setting's Day Zero.

This update expands the existing static GitHub Pages website. It retains the supplied artwork, original national and personnel facts, vehicle models, music files and compact continuous player.

## Historical collection

- Nine national histories, with seven substantial chapters per country: foundations, government, society, technological development, aviation, conflict history and the Day Zero position.
- A ten-part world chronology, eight aviation-development essays and five conflict studies.
- Approximately 8,293 words of national prose, excluding the milestone lists. The shared collections add further context.
- Aircraft links in the aviation essays, related national histories in the conflict studies, and routes back to each country's personnel, equipment and atlas location.
- Chapter contents, direct chapter addresses, reading-time estimates, Pin and Copy link actions.

The historical additions are authored setting material. New internal-history anchors include the Veyran Federal War of 1886–1891 and the Ostavian Emergency of 2011–2014. They do not change the modern map or Day Zero belligerents. The 1999 Karskan War, 2008 Eastern Maritime Crisis, 2016 Darsen expansion, 2024 civilian Lattice programme and subsequent breakdown remain consistent with the earlier timeline. Prototypes remain distinct from operational fleets.

Entry points:

- `#lore`
- `#lore-veyra` (substitute another nation ID)
- `#lore-aviation`
- `#lore-conflicts`
- `#lore-timeline`

## Personnel records

All 237 original personnel IDs now have an expanded record in `data/dossiers.js`. The new material adds approximately 64,715 words, around 249–317 words per person alongside the existing identity and appearance fields.

Each file presents six navigable sections: overview, service record, qualifications, command assessment, current assignment, and personal or identification notes. Records include a unique reference, review date, branch, appointment, status, three service phases, individual career and assessment text, strengths, development concerns, current tasking, equipment responsibilities and professional contacts. Shared professional standards are consistent within an occupation; career paragraphs, assessment summaries and watchpoints are individually authored.

The dossier toolbar keeps Previous, Next, Pin, Copy link and Close available. Desktop visitors can print the open dossier with a dedicated paper layout. Section buttons scroll and focus the relevant heading. Original names, ages, ranks, roles, callsigns, appearance and faction membership remain in `data/people.js`.

The chronology avoids giving childhood-aged personnel adult service in the 1999 war. Existing veteran descriptions are preserved without inventing unsupported early commission dates.

## Interface and quality of life

- Added World lore to the main navigation, home page, nation pages, footer, search and saved-record presentation. Existing keyboard shortcuts 1–7 retain their meaning; 8 opens World lore.
- Updated the historical and dossier layouts with flag-led nation cards, clear section hierarchy, more readable labels, restrained borders and responsive spacing that fit the existing airfield theme.
- Kept chapter navigation, Pin and Copy actions usable in a horizontally scrollable mobile contents strip.
- Made card actions visible on touch layouts; added explicit Previous and Next controls to the featured-aircraft rail.
- Corrected callsign sorting when some personnel have no callsign, and preserved loaded list pages when returning through browser history.
- Linked glossary search results directly to their definitions and cancelled deferred section jumps after navigation changes.
- Improved mobile-menu closing and focus behavior, search announcements, active result tracking, modal focus containment and return focus.
- Added a visible return control while a 3D hangar is loading. Failed WebGL initialization continues to show the artwork fallback, retry and back actions.
- Made the equipment comparison tray collapsible, clearable and height-aware so it reserves space above the page bottom.
- Separated display-preference reset from clearing saved activity. Saved pins, filters and music position are not erased by a display reset.
- Rejected inherited object-property names in record routes so invalid addresses reach the missing-record page instead of throwing a rendering exception.

## Validation performed

| Check | Result |
| --- | --- |
| `node tools/validate.mjs` | All 28 checks pass, including all referenced assets, 237 dossiers, nine national histories and valid related IDs |
| JavaScript syntax | All ten added or modified JavaScript files pass `node --check` |
| Git diff whitespace | Pass |
| Application behavior checks | 13 focused DOM checks pass for preferences, search, shortcuts and modal behavior |
| Data and navigation integration | 12 groups pass, including every national history and every dossier, valid internal links, direct chapter/definition focus, list restoration and invalid-route handling |
| Continuous music regression | Four groups pass: blocked initial playback is handled, collapse retains playback and focus, navigation retains the selected song, and a fresh page restores the saved track position |

The DOM checks use JSDOM. Canvas, renderer and media APIs are test doubles where a browser service is required. These tests establish data and event behavior; they do not certify visual layout, audible sound quality, real browser autoplay permission or 3D geometry.

The available live review browser reports WebGL disabled. Its artwork fallback and return path were observed, but animated models, clipping, moving parts and lighting cannot be visually certified in that environment. No model-geometry repairs are claimed by this update. Responsive source rules were reviewed; a physical-phone test remains distinct from desktop inspection or DOM simulation.

## Maintenance

`data/history.js` and `data/dossiers.js` hold the new content. `js/lore-ui.js`, `js/dossier-ui.js` and `css/archive.css` hold their presentation. The validator now checks their coverage and cross-references, and it decodes URL-encoded local asset names before checking file existence. This corrects false missing-file reports for the existing root MP3 filenames.

No new music was generated or fetched. The seven user-supplied tracks continue through the existing persistent audio element, with page soundtrack switching off by default and a remembered playback position. A browser may require the first eligible user interaction before audible playback begins.

The older `QA_REPORT.md` describes the 26 December model-correction work and should be read as a historical report, separate from the results above.
