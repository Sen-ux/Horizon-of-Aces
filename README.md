# Horizon of Aces: world archive

A static website. No build step, no server code, no trackers, no external requests: open it through any web server or GitHub Pages.

## Put it live

1. On a new branch of `Sen-ux/Horizon-of-Aces` (for example `overhaul`), delete `app.js`, `data.js`, `style.css`, `assets/hero.svg` and `assets/mark.svg`, then unzip this folder over the top. There are nearly 900 files and GitHub's web page takes about 100 at a time, so GitHub Desktop or git is easier.
2. Open a pull request, look it over, merge. GitHub Pages serves it from `/Horizon-of-Aces/`; every path is relative.
3. To run it on your computer: `python -m http.server` in this folder, then open http://localhost:8000. Double-clicking `index.html` shows most pages, but browsers block the 3D models without a server.

`node tools/validate.mjs` checks canon counts and that every file the site refers to exists.
`node tools/model-check.mjs` reads every 3D model and reports broken points, bad indices and triangles without area.
`node tools/manifest.mjs` rewrites `docs/ASSET_STATUS.md` after you add things.

## Add things later

| To add | Do this |
|---|---|
| A song | Put the file in `assets/audio/`, add a line to `data/tracks.js`. Give it a `cue` such as `atlas` and it follows that page. |
| A finished portrait | Save a 4:5 picture as `assets/personnel/<id>.webp`, add the id to `data/portraits.js`. |
| New base art | Replace `assets/bases/<name>.webp` and `assets/bases/thumb/<name>.webp`. These pictures are used on the country and company pages. The 3D bases are separate. |
| The light on a 3D base | Edit that base's line in `BASES`, in `js/bases.js`: sun, haze, wetness, lamps and exposure. |
| A different engine sound | Replace `assets/audio/engines/<id>.mp3`, keeping the layout described in `docs/AUDIO_CREDITS.md`, and update the credit there and in `data/engines.js`. |
| A vehicle's size | Change `fit` for that vehicle in `data/equipment.js`: width, height and length multipliers. |
| New vehicle art | Replace `assets/equipment/<id>.webp` and its `thumb`. |
| A person, place or term | Edit one line in `data/people.js`, `data/world.js` or `data/lore.js`. |
| The public story link | Not supplied yet, so there is no Play button. Add it to `#foot` in `index.html` and the modes section in `js/pages.js` once confirmed. |

## Addresses

`#home #atlas #factions #personnel #armaments #lattice #archive`, and records as `#nation-veyra`, `#company-vulture-aviation`, `#file-eleanor-mercer`, `#equip-ca-43`, `#inspect-ca-43`, `#atlas-darsen`. The old `#equipment` address still works.

## Layout

    index.html          page shell
    css/site.css        all styling
    js/core.js          helpers, preferences, router, page doors
    js/pages.js         page templates
    js/doors.js         hangar doors   js/xray.js   X-ray view and close-up surfaces
    js/atlas.js         map        js/viewer.js   3D hangar
    js/player.js        music      js/portraits.js placeholders
    js/engine.js        engine sound   js/bases.js   the modelled bases
    js/sound.js         master mute, gun and effect sounds
    js/boot.js          start-up   js/app.js      search, panels, shortcuts
    data/               the archive itself, one record per line
    assets/             art, map, models, fonts
    docs/               change log, asset status, canon notes, audio credits, test report

## Licences

three.js r188 (MIT) and the Saira and B612 typefaces (SIL Open Font Licence) are bundled; licence texts sit beside the files. Vehicle, base, flag and emblem artwork was supplied by the project owner. Terrain, skies and all 3D models were made for this site. Engine sounds were built from openly licensed recordings, credited in `docs/AUDIO_CREDITS.md`.
