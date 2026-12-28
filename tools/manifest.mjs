// Writes docs/ASSET_STATUS.md from the data and the files on disk.  Run: node tools/manifest.mjs
import fs from 'fs';import path from 'path';import vm from 'vm';import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),w={};w.window=w;vm.createContext(w);for(const f of['world','people','equipment','tracks','portraits'])vm.runInContext(fs.readFileSync(path.join(root,'data',f+'.js'),'utf8'),w);const H=w.HOA,has=p=>fs.existsSync(path.join(root,p));
const veh=H.equipment.filter(e=>!e.weapon),wp=H.equipment.filter(e=>e.weapon),own=e=>e.model&&!e.model.use,name=e=>`${e.code}${e.name&&e.name!==e.code?' '+e.name:''}`;
const no3=veh.filter(e=>!e.model),by={};no3.forEach(e=>(by[e.cls]??=[]).push(name(e)));
const size=d=>{let n=0,b=0;const go=p=>fs.readdirSync(p,{withFileTypes:true}).forEach(f=>{const q=path.join(p,f.name);if(f.isDirectory())go(q);else if(!f.name.startsWith('.')){n++;b+=fs.statSync(q).size}});go(path.join(root,d));return`${n} files, ${(b/1048576).toFixed(1)} MB`};
const co=H.companies.filter(c=>!c.img).map(c=>c.short);
fs.writeFileSync(path.join(root,'docs/ASSET_STATUS.md'),`# Asset status

## In place

| Folder | Holds | Size | Source |
|---|---|---|---|
| assets/equipment | Artwork for ${H.equipment.filter(e=>has(`assets/equipment/${e.id}.webp`)).length} of ${H.equipment.length} records, with thumbnails | ${size('assets/equipment')} | Vehicles: your artwork, enlarged to 2560 px with Real-ESRGAN. Armaments: rendered from the 3D models made for this site |
| assets/bases | Base and hangar scenes, with thumbnails | ${size('assets/bases')} | Your artwork, enlarged the same way |
| assets/flags, assets/emblems | Nine flags, six company emblems | ${size('assets/flags')}; ${size('assets/emblems')} | Your artwork |
| assets/map | World picture at three sizes, clouds | ${size('assets/map')} | Generated for this site |
| assets/models | ${H.equipment.filter(own).length} original 3D models and one scale figure | ${size('assets/models')} | Made for this site in Blender |
| assets/audio/engines | Engine loops, one for each aircraft and each ground vehicle | ${size('assets/audio/engines')} | Made for this site from openly licensed recordings, see AUDIO_CREDITS.md |
| assets/audio/ambience | Four original environmental beds: apron, hangar, sea and altitude | ${size('assets/audio/ambience')} | Generated for this site with OpenAI Sound, see AMBIENCE_CREDITS.md |
| assets/ui | Interface mark, sea, high-altitude and orbital skies | ${size('assets/ui')} | Made for this site |
| assets/fonts | Saira, B612, B612 Mono | ${size('assets/fonts')} | SIL Open Font Licence |

## Still missing

- **Portraits:** ${H.people.length-H.portraits.length} of ${H.people.length}. Placeholders are drawn by the site from each person's trade and colours. No downtime art is shown.
- **Music:** ${H.tracks.length} songs loaded.
- **Company facilities:** no base picture for ${co.join(', ')||'none'}. Those pages show the emblem instead.
- **Public story address:** not supplied, so there is no Play button.
${no3.length?`- **3D models:** ${no3.length} vehicle records show artwork only. Their pages say so and offer the full-size picture.`:'- **3D models:** none missing. Every record has one.'}

${no3.length?`### Vehicles without a 3D model\n\n${Object.entries(by).map(([k,a])=>`- **${k}:** ${a.join(', ')}`).join('\n')}\n`:''}
### Vehicles with a 3D model

${veh.filter(e=>e.model).map(name).join(', ')}. All ${wp.filter(e=>e.model).length} armaments also have one.
`);console.log('written',no3.length,'vehicles without 3D');
