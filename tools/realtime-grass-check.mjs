/* The exact uploaded Sketchfab cards, not a procedural stand-in, are exercised
   here through the bundled GLTFLoader and the real packed base floors. PNG
   pixels are decoded and fingerprinted in Node. The ImageBitmap stand-in is
   only for loader metadata: this script does not claim browser/GPU rendering. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import * as T from '../js/vendor/three.min.js';
import {BASES, uni} from '../js/bases.js';
import {createTerrain} from '../js/terrain.js';
import {GRASS_QUALITY} from '../js/grass-layer.js';

export {T, createTerrain};
export const repo = new URL('../', import.meta.url);
export const grassURL = 'https://hoa.test/assets/vendor/hoa-realtime-grass/realtime-grass.glb';
const sourcePNGs = new Map([
  ['737f79ec43d7cb80cb616afb97af042c139dee9a3792354dabba916815b38a66', 'Plate1.png'],
  ['aed647be5e3168f96595863a625d06f636d31dec8b64ae2da78d86066757dfa7', 'Plate2.png'],
  ['b6bee49cf8accd79004304554cefd97f98a95d48a66fc4adef116ad357c6196a', 'Plate3.png'],
]);
const sourcePixels = new Set([
  'c82c893cc579f980a441905dff8c62ff09740f67314611507df966887eab8dcc',
  'fbf9e8cfe31f58c97ead1a52d4168b63ccf7e570060a8286749beda71702b62c',
  '4abb745d33758406588c12de478ac3a882394adfb54faabb89617f9e8c58586f',
]);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function decodePNG(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const parts = [];
  let width, height;
  for (let offset = 8; offset < png.length;) {
    const size = png.readUInt32BE(offset), kind = png.toString('ascii', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + size);
    if (kind === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      assert.deepEqual([...data.subarray(8)], [8, 6, 0, 0, 0], 'Source PNG stays eight-bit, non-interlaced RGBA');
    }
    if (kind === 'IDAT') parts.push(data);
    offset += size + 12;
  }
  const rows = zlib.inflateSync(Buffer.concat(parts)), stride = width * 4, rgba = Buffer.alloc(stride * height);
  assert.equal(rows.length, (stride + 1) * height);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1), filter = rows[row];
    assert(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x, a = x >= 4 ? rgba[index - 4] : 0;
      const b = y ? rgba[index - stride] : 0, c = y && x >= 4 ? rgba[index - stride - 4] : 0;
      const predictor = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? Math.floor((a + b) / 2) : paeth(a, b, c);
      rgba[index] = (rows[row + 1 + x] + predictor) & 255;
    }
  }
  return {width, height, rgba};
}

function readGLB() {
  const bytes = fs.readFileSync(new URL('assets/vendor/hoa-realtime-grass/realtime-grass.glb', repo));
  assert.equal(bytes.readUInt32LE(0), 0x46546c67); assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  let json, binary;
  for (let offset = 12; offset < bytes.length;) {
    const size = bytes.readUInt32LE(offset), kind = bytes.readUInt32LE(offset + 4);
    if (kind === 0x4e4f534a) json = JSON.parse(bytes.toString('utf8', offset + 8, offset + 8 + size));
    if (kind === 0x004e4942) binary = bytes.subarray(offset + 8, offset + 8 + size);
    offset += size + 8;
  }
  assert(json && binary); return {json, binary, bytes};
}

export function auditAsset() {
  const {json, binary, bytes} = readGLB(), names = [], textures = [];
  assert.equal(json.meshes.length, 6, 'Only the six authored population cards are shipped');
  assert.equal(json.images.length, 3, 'The opaque display ground is excluded');
  assert.equal(json.materials.length, 3);
  for (const image of json.images) {
    assert.equal(image.mimeType, 'image/png'); assert.equal(image.uri, undefined);
    const view = json.bufferViews[image.bufferView], png = binary.subarray(view.byteOffset, view.byteOffset + view.byteLength);
    const name = sourcePNGs.get(digest(png)); assert(name, 'Embedded texture is byte-for-byte from the supplied ZIP');
    const {width, height, rgba} = decodePNG(png);
    assert.deepEqual([width, height], [960, 374], 'Native source resolution is retained without upscaling');
    assert(sourcePixels.has(digest(rgba)), name + ' decoded pixels match the original');
    let transparent = 0, solid = 0, partial = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 16) transparent++;
      if (rgba[i] >= 115) solid++;
      if (rgba[i] >= 16 && rgba[i] < 240) partial++;
    }
    const pixels = width * height;
    assert(transparent / pixels > .65 && transparent / pixels < .85, name + ' has transparent space between the grass blades');
    assert(solid / pixels > .18 && solid / pixels < .28, name + ' retains the authored alpha silhouette');
    assert(partial / pixels > .05, name + ' retains edge antialiasing');
    textures.push({name, width, height, cutoutCoverage: Number((solid / pixels).toFixed(5))});
  }
  assert.equal(new Set(textures.map(t => t.name)).size, 3);
  for (const material of json.materials) {
    assert.equal(material.alphaMode, 'MASK'); assert(material.alphaCutoff >= .35 && material.alphaCutoff <= .55);
    assert.equal(material.doubleSided, true);
    const texture = json.textures[material.pbrMetallicRoughness?.baseColorTexture?.index];
    assert(texture && json.images[texture.source], 'Every grass material uses its supplied RGBA plate');
    assert.equal(material.pbrMetallicRoughness.metallicFactor, 0);
  }
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    names.push(node.name);
    assert.match(node.name, /^GrassPlate[123]_(Upright|Bent)$/);
    const mesh = json.meshes[node.mesh]; assert.equal(mesh.primitives.length, 1);
    const primitive = mesh.primitives[0], a = primitive.attributes;
    assert.equal(json.accessors[primitive.indices].count, 18, 'Each real source card retains its six triangles');
    for (const key of ['POSITION', 'NORMAL', 'TEXCOORD_0', '_WIND', '_ROOT']) assert(a[key] !== undefined, node.name + ' ' + key);
    const positions = json.accessors[a.POSITION];
    assert.equal(positions.count, 12, 'Source corner normals are retained across the three curved quads');
    assert(Math.abs(positions.min[1]) < 1e-6, node.name + ' is rooted at Y=0');
    assert(positions.max[0] - positions.min[0] > 1.15 && positions.max[0] - positions.min[0] < 1.18);
    assert(positions.max[2] - positions.min[2] > .1, node.name + ' retains the source bend');
    assert(Math.abs(positions.max[1] - (node.name.endsWith('_Upright') ? .45 : .275)) < .014);
  }
  assert.equal(new Set(names).size, 6);
  return {bytes: bytes.length, triangles: 36, variants: names, textures};
}

export function installLoaderEnvironment() {
  globalThis.self = globalThis;
  globalThis.ProgressEvent = class {constructor(type, init) {this.type = type; Object.assign(this, init);}};
  globalThis.createImageBitmap = async blob => {
    const {width, height} = decodePNG(Buffer.from(await blob.arrayBuffer()));
    return {width, height, close() {}};
  };
}
export async function loadGLTF(url = grassURL) {
  const bytes = fs.readFileSync(new URL('.' + new URL(url).pathname, repo));
  return new T.GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

// Read the shipped quantized floor, including the original surface classes;
// simplified mock planes would miss roads, coastal water and terrain relief.
export function baseAt(name) {
  const baseSource = fs.readFileSync(new URL('js/bases.js', repo), 'utf8');
  const vertex = baseSource.match(/const VS=`([\s\S]*?)`;/)?.[1]; assert(vertex);
  const material = new T.ShaderMaterial({uniforms: uni, vertexShader: vertex, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}'});
  const packed = JSON.parse(fs.readFileSync(new URL('assets/bases/3d/' + name + '.json', repo)));
  const bytes = zlib.gunzipSync(Buffer.from(packed.gz, 'base64'));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), length = new DataView(buffer).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, length))), offset = 8 + length;
  const g = new T.Group, solids = [], floors = [], matrix = new T.Matrix4, position = new T.Vector3, rotation = new T.Quaternion, scale = new T.Vector3, up = new T.Vector3(0, 1, 0);
  for (const p of header.p) {
    const geometry = new T.BufferGeometry, v = offset + p.v;
    geometry.setAttribute('position', new T.BufferAttribute(new Int16Array(buffer, v, p.n * 4), 4));
    geometry.setAttribute('normal', new T.BufferAttribute(new Int8Array(buffer, v + p.n * 8, p.n * 4), 4, true));
    geometry.setAttribute('uv', new T.BufferAttribute(new Int16Array(buffer, v + p.n * 12, p.n * 2), 2));
    for (const [key, shift] of [['dat', 16], ['tin', 20], ['bnc', 24]]) geometry.setAttribute(key, new T.BufferAttribute(new Uint8Array(buffer, v + p.n * shift, p.n * 4), 4, true));
    geometry.setIndex(new T.BufferAttribute(p.big ? new Uint32Array(buffer, offset + p.x, p.i) : new Uint16Array(buffer, offset + p.x, p.i), 1));
    let mesh;
    if (p.inst) {
      mesh = new T.InstancedMesh(geometry, material, p.inst.length);
      p.inst.forEach(([x, y, z, r, k], i) => mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), rotation.setFromAxisAngle(up, r), scale.setScalar(k * p.sc))));
    } else {mesh = new T.Mesh(geometry, material); mesh.scale.set(p.sc, p.sy, p.sc);}
    mesh.userData.basePart = p.id; mesh.userData.cut = p.cut;
    g.add(mesh); (p.g ? floors : solids).push(mesh);
  }
  return {g, solids, floors, meta: header.meta, B: BASES[name], dispose() {
    for (const mesh of [...solids, ...floors]) {mesh.geometry.dispose(); mesh.dispose?.();}
    material.dispose(); g.removeFromParent();
  }};
}

function sourceResources(root) {
  const resources = new Set;
  root.traverse(o => {
    if (!o.isMesh) return;
    resources.add(o.geometry);
    for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  return resources;
}
function countDisposals(resources) {
  const counts = new Map;
  for (const resource of resources) resource.addEventListener('dispose', () => counts.set(resource, (counts.get(resource) || 0) + 1));
  return () => {for (const resource of resources) assert.equal(counts.get(resource), 1, 'Every owned source/render resource is released exactly once');};
}
function tileKeys(terrain) {return new Set(terrain.grass.children.map(o => o.userData.tile));}
function settle(terrain, camera) {
  let frames = 0;
  do {
    const before = tileKeys(terrain);
    terrain.update({dt: 1 / 60, camera, walking: true});
    assert([...tileKeys(terrain)].filter(key => !before.has(key)).length <= 2, 'Placement work finishes at most two spatial tiles per frame');
    frames++;
  } while (terrain.stats.grassPending && frames < 800);
  assert.equal(terrain.stats.grassPending, 0, 'Cooperative placement eventually fills the walking neighbourhood');
  return frames;
}
function cameraAt(terrain, x, z) {
  const camera = new T.PerspectiveCamera(55, 1.5, .05, 5000), y = (terrain.sampleFloor(x, z)?.height || 0) + 1.7;
  camera.position.set(x, y, z); camera.lookAt(x, y - .15, z - 40); return camera;
}

async function auditRuntime() {
  const reports = [], matrix = new T.Matrix4, point = new T.Vector3;
  let rootChecks = 0, footprintChecks = 0, refillFrames = 0, disposedResources = 0;
  for (const name of ['fort-halden', 'shiosaki', 'highland']) {
    delete globalThis.document;
    const scene = new T.Scene, base = baseAt(name); scene.add(base.g);
    const terrain = createTerrain({scene}); terrain.setEnvironment({name, base});
    assert.equal(terrain.grass.children.length, 0, 'Before source loading there is ground, never a procedural spike substitute');
    assert(terrain.ground.children.length > 0);
    const source = (await loadGLTF()).scene, ownedSource = sourceResources(source), disposedSource = countDisposals(ownedSource);
    assert.equal(terrain.useGrassAsset(source), true); assert.equal(terrain.useGrassAsset(source), true);
    const camera = cameraAt(terrain, -68, 24); refillFrames += settle(terrain, camera);
    assert.equal(terrain.stats.grassState, 'ready');
    assert(terrain.stats.grassInstances > 1000 && terrain.stats.grassInstances <= 24 * 1536);
    assert(terrain.stats.grassChunks > 0 && terrain.stats.grassChunks <= 24);
    assert(terrain.stats.grassDrawGroups <= 72);
    assert.equal(terrain.stats.grassTriangles, terrain.stats.grassInstances * 6);
    assert.equal(terrain.stats.grassAssetTextureBytes, 3 * 960 * 374 * 4 * 4 / 3);

    const textures = new Set, shapeCounts = [0, 0], immutable = new Map;
    let measuredBytes = 0;
    for (const mesh of terrain.grass.children) {
      assert(mesh.isInstancedMesh && mesh.userData.authoredGrass, 'All primary grass meshes are source-card instances');
      assert.equal(mesh.geometry.index.count, 18); assert.equal(mesh.userData.terrainKind, 'grass');
      assert(mesh.frustumCulled && Number.isFinite(mesh.boundingSphere.radius));
      assert(mesh.boundingSphere.radius < 30, 'Spatial bounds remain local to a tile');
      const [uprightName, bentName] = mesh.userData.sourceNames, upright = source.getObjectByName(uprightName), bent = source.getObjectByName(bentName);
      assert(upright && bent);
      assert.deepEqual(mesh.geometry.attributes.position.array, upright.geometry.attributes.position.array, 'Rendered upright positions are the supplied mesh');
      assert.deepEqual(mesh.geometry.attributes.normal.array, upright.geometry.attributes.normal.array);
      assert.deepEqual(mesh.geometry.attributes.uv.array, upright.geometry.attributes.uv.array);
      assert.deepEqual(mesh.geometry.attributes.grassBentPosition.array, bent.geometry.attributes.position.array, 'Bent instances retain the separately authored shape');
      assert.deepEqual(mesh.geometry.attributes.grassBentNormal.array, bent.geometry.attributes.normal.array);
      const material = mesh.material, map = material.uniforms.grassMap.value;
      textures.add(map); assert.equal(map, upright.material.map); assert.equal(map.colorSpace, T.SRGBColorSpace);
      assert.equal(map.flipY, false); assert.equal(material.side, T.DoubleSide); assert.equal(material.transparent, false); assert.equal(material.depthWrite, true);
      assert.equal(material.uniforms.grassAlpha.value, .45);
      assert.equal(material.map, map); assert.equal(material.alphaTest, .45, 'Three shadow-pass material overrides retain the source cutout');
      assert.equal(mesh.customDepthMaterial.map, map); assert.equal(mesh.customDepthMaterial.alphaTest, .45);
      for (const [key, uniform] of Object.entries(terrain.wind.uniforms)) assert.equal(material.uniforms[key], uniform, 'Grass uses the exact shared field uniforms');
      const shapes = mesh.geometry.attributes.grassShape;
      assert(shapes.isInstancedBufferAttribute);
      const coverage = mesh.geometry.attributes.grassCoverage;
      assert(coverage?.isInstancedBufferAttribute && coverage.itemSize === 2, 'Source-card boundary coverage and seed are instanced');
      assert([...coverage.array].every(value => Number.isFinite(value) && value >= 0 && value <= 1));
      for (let i = 0; i < mesh.userData.capacity; i++) {assert(shapes.getX(i) === 0 || shapes.getX(i) === 1); shapeCounts[shapes.getX(i)]++;}
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, ...Object.values(mesh.geometry.attributes)]) {
        immutable.set(attribute, attribute.version); measuredBytes += attribute.array.byteLength;
      }
      measuredBytes += mesh.geometry.index.array.byteLength;
      const roots = mesh.geometry.attributes.grassRoot, weights = mesh.geometry.attributes.grassWeight;
      for (let i = 0; i < mesh.userData.capacity; i += 29) {
        mesh.getMatrixAt(i, matrix); assert(matrix.determinant() > 0);
        for (let j = 0; j < roots.count; j++) {
          if (weights.getX(j) > 1e-6) continue;
          point.fromBufferAttribute(roots, j).applyMatrix4(matrix);
          const surface = terrain.surfaceAt(point.x, point.z); assert.equal(surface?.layer, 11, 'Actual card roots stay on grass surfaces');
          assert(Math.abs(point.y - surface.height) < (name === 'highland' ? .006 : .06), 'Tilted card roots follow terrain relief'); rootChecks++;
        }
      }
    }
    assert.equal(textures.size, 3); assert(shapeCounts.every(count => count > 0));
    assert.equal(measuredBytes, terrain.stats.grassInstanceBytes, 'Reported resident geometry/matrix memory includes actual instance attributes');
    for (const [i, p] of terrain.stats.grassPlacements.entries()) {
      const surface = terrain.sampleFloor(p.x, p.z); assert.equal(surface?.layer, 11, 'No grass grows on pavement, snow or water');
      assert(Math.abs(surface.height - p.y) < .006);
      if (i % 31) continue;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const hit = terrain.surfaceAt(p.x + dx * p.margin, p.z + dz * p.margin);
        assert.equal(hit?.layer, 11, 'The complete card and wind clearance stay off roads and water'); footprintChecks++;
      }
    }
    const beforeWind = terrain.wind.time.value;
    terrain.setWeatherVisible(false);
    for (let i = 0; i < 40; i++) terrain.update({dt: 1 / 60, camera});
    assert(terrain.wind.time.value > beforeWind, 'Visual weather visibility does not stop physical grass wind');
    for (const [attribute, version] of immutable) assert.equal(attribute.version, version, 'Wind never uploads the card or instance buffers');
    const pose = terrain.wind.time.value;
    for (let i = 0; i < 10; i++) terrain.update({dt: 1 / 60, camera, calm: true});
    assert.equal(terrain.wind.time.value, pose, 'Reduced motion retains the exact grass pose');
    terrain.setVisible(false); terrain.update({dt: 1, camera}); assert.equal(terrain.wind.time.value, pose); assert.equal(terrain.stats.visibleGrassInstances, 0);
    terrain.setVisible(true);
    const quality = [];
    for (let level = 0; level < 4; level++) {
      terrain.update({dt: 0, camera, quality: level, calm: true});
      assert(terrain.stats.visibleGrassInstances <= GRASS_QUALITY[level].cards);
      assert(terrain.stats.visibleGrassDrawCalls <= GRASS_QUALITY[level].tiles * 3);
      assert.equal(terrain.stats.visibleGrassTriangles, terrain.stats.visibleGrassInstances * 6);
      if (level >= 2) assert(terrain.grass.children.every(mesh => !mesh.castShadow));
      quality.push(terrain.stats.visibleGrassInstances);
    }
    assert(quality[0] > 0 && quality.every((count, i) => i === 0 || count <= quality[i - 1]));
    if (name === 'fort-halden') {
      camera.position.set(-540, terrain.sampleFloor(-540, 320).height + 1.7, 320); camera.lookAt(-540, camera.position.y - .15, 280);
      refillFrames += settle(terrain, camera); assert(terrain.stats.grassAnchor[0] < -224);
      camera.position.set(-1230, terrain.sampleFloor(-1230, 320).height + 1.7, 320); camera.lookAt(-1230, camera.position.y - .15, 280);
      refillFrames += settle(terrain, camera); assert(terrain.stats.grassAnchor[0] < -1200 && terrain.stats.grassInstances > 1000, 'Source cards follow the walker onto contiguous horizon land');
      assert(terrain.stats.grassChunks <= 24 && terrain.stats.grassInstances <= 24 * 1536, 'Long walks evict old tiles and bound resident memory');
    }
    const ownedRendered = sourceResources(terrain.group);
    for (const pair of terrain.foliage.pairs) {ownedRendered.add(pair.geometry); ownedRendered.add(pair.material); ownedRendered.add(pair.depth);}
    for (const mesh of terrain.grass.children) ownedRendered.add(mesh);
    for (const resource of ownedSource) ownedRendered.delete(resource);
    const disposedRendered = countDisposals(ownedRendered);
    reports.push({name, residentCards: terrain.stats.grassInstances, drawGroups: terrain.stats.grassDrawGroups, qualityVisibleCards: quality,
      sourceShapeCounts: shapeCounts, instanceBytes: terrain.stats.grassInstanceBytes});
    terrain.dispose(); terrain.dispose(); disposedSource(); disposedRendered();
    disposedResources += ownedSource.size + ownedRendered.size;
    assert(!scene.children.includes(terrain.group)); base.dispose();
  }
  return {reports, rootChecks, footprintChecks, refillFrames, disposedResources};
}

async function auditFailureLifetime() {
  delete globalThis.document;
  const scene = new T.Scene, base = baseAt('fort-halden'); scene.add(base.g);
  let recover = false, requests = 0;
  const failing = createTerrain({scene, loadGLTF: async url => {requests++; if (!recover) throw Error('Intentional missing source'); return loadGLTF(url);}});
  failing.setEnvironment({name: 'fort-halden', base});
  assert.equal(await failing.loadAssets({grassURL}), false); assert.equal(failing.stats.grassState, 'failed');
  assert.equal(failing.grass.children.length, 0); assert(failing.ground.children.length > 0, 'Source failure retains usable textured ground');
  recover = true; assert.equal(await failing.loadAssets({grassURL}), true); assert.equal(failing.stats.grassState, 'ready');
  await failing.loadAssets({grassURL}); assert.equal(requests, 2, 'A ready source is reused rather than downloaded on every visit');
  failing.dispose();

  let resolve;
  const late = createTerrain({scene, loadGLTF: () => new Promise(done => {resolve = done;})});
  late.setEnvironment({name: 'fort-halden', base}); const pending = late.loadAssets({grassURL}); await Promise.resolve();
  const source = (await loadGLTF()).scene, assertFreed = countDisposals(sourceResources(source));
  late.setEnvironment({name: 'studio'}); late.dispose(); resolve({scene: source}); await pending;
  assertFreed(); assert.equal(late.grass.children.length, 0); assert(!scene.children.includes(late.group), 'Late asset completion cannot recreate a disposed layer');

  const winterBase = baseAt('severograd'), winter = createTerrain({scene});
  winter.setEnvironment({name: 'severograd', base: winterBase}); winter.useGrassAsset((await loadGLTF()).scene);
  winter.update({camera: cameraAt(winter, -68, 24), walking: true});
  assert.equal(winter.grass.children.length, 0); assert.equal(winter.stats.grassInstances, 0, 'Winter floors never receive green source cards');
  winter.setEnvironment({name: 'studio'}); assert.equal(winter.grass.children.length, 0);
  winter.dispose(); winterBase.dispose(); base.dispose();
  return ['load failure leaves ground without spikes', 'explicit retry and cache reuse', 'late completion releases source once', 'winter/studio exclusion'];
}

async function run() {
  installLoaderEnvironment();
  const asset = auditAsset(), runtime = await auditRuntime(), lifecycle = await auditFailureLifetime();
  console.log(JSON.stringify({scope: 'Exact supplied mesh and decoded source pixels, actual-base placement, budgets and lifecycle; GPU appearance is a separate native/browser check', asset, runtime, lifecycle}, null, 2));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL('file:' + process.argv[1]))) await run();
