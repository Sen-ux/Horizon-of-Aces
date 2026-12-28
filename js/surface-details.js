import * as T from './vendor/three.min.js';

/* Small, real service fasteners on existing parts. The original airframe skin,
   silhouette, markings, UVs and mechanisms are not rebuilt or displaced. Every
   head has a ray-tested footprint; batches follow the original part matrices.
   Wheels already contain modeled hub bolts and are deliberately left alone. */
const Z = new T.Vector3(0, 0, 1);
const NO_PICK = () => {};
const LIMIT = 224;

function socketHead() {
  const positions = [];
  const segments = 12;
  const ring = (radius, height, hex = false) => Array.from({length: segments}, (_, i) => {
    const a = i * Math.PI * 2 / segments;
    if (!hex) return new T.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, height);
    const k = Math.floor(i / 2), t = (i % 2) / 2;
    const a0 = k * Math.PI / 3, a1 = (k + 1) * Math.PI / 3;
    return new T.Vector3((Math.cos(a0) * (1 - t) + Math.cos(a1) * t) * radius,
      (Math.sin(a0) * (1 - t) + Math.sin(a1) * t) * radius, height);
  });
  const rings = [ring(1, 0), ring(.86, .82), ring(.34, .82, true), ring(.34, .28, true)];
  const tri = (a, b, c) => positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let r = 0; r < 3; r++) for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    tri(rings[r][i], rings[r][j], rings[r + 1][j]);
    tri(rings[r][i], rings[r + 1][j], rings[r + 1][i]);
  }
  for (let i = 0; i < segments; i++) tri(new T.Vector3(0, 0, .28), rings[3][i], rings[3][(i + 1) % segments]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

const paint = o => o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position &&
  (o.userData.k === 'paint' || (!o.userData.k && /^paint(?:\.|$)/.test(o.material?.name || '')));

function profile(node, item, mpu) {
  const u = node.u || node.o.userData, name = node.o.name, part = u.part || node.part;
  const label = u.label || node.label || '';
  const ground = item.cls === 'Ground', naval = item.cls === 'Naval';
  if (part === 'canopy' && /canopy/i.test(label + name)) return {kind: 'canopy', radius: .004 / mpu, height: .0011 / mpu, spacing: .21 / mpu, cap: 28};
  if (part === 'hatch' && /hatch/i.test(label)) return {kind: 'hatch', radius: (ground ? .006 : .0045) / mpu, height: .0014 / mpu, spacing: .23 / mpu, cap: 12};
  if (u.kind === 'gdoor') return {kind: 'panel', radius: .0035 / mpu, height: .0009 / mpu, spacing: .3 / mpu, cap: 10};
  if (part === 'fuel' || (/fuelling door|fuel door|service panel|access panel/i.test(label) && u.kind === 'hinge')) return {kind: 'panel', radius: .004 / mpu, height: .001 / mpu, spacing: .24 / mpu, cap: 10};
  if (part === 'radar' && (naval || ground)) return {kind: 'radar', radius: (naval ? .012 : .006) / mpu, height: (naval ? .004 : .0015) / mpu, spacing: (naval ? .8 : .24) / mpu, cap: 12};
  return null;
}

function basis(normal) {
  const u = new T.Vector3().crossVectors(Math.abs(normal.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0), normal).normalize();
  return {u, v: new T.Vector3().crossVectors(normal, u).normalize()};
}

/* Positions and normals are evaluated in the model's coordinate system, before
   its display scale. Quantised GLB mesh-local coordinates cannot be used as
   metres: their node transforms are included here and for every ray test. */
function surfaceContext(anchor, model, modelInverse) {
  const meshes = [], paints = [], points = [], triangles = [];
  anchor.traverse(o => {
    if (!o.isMesh || !o.visible || o.userData.surfaceDetail) return;
    let p = o.parent;
    while (p && p !== anchor && !p.userData.part) p = p.parent;
    if (p !== anchor) return;
    meshes.push(o);
    if (!paint(o)) return;
    paints.push(o);
    o.geometry.computeBoundingBox();
    const matrix = new T.Matrix4().multiplyMatrices(modelInverse, o.matrixWorld);
    const pAttr = o.geometry.attributes.position, index = o.geometry.index;
    const transformed = Array.from({length: pAttr.count}, (_, i) => new T.Vector3().fromBufferAttribute(pAttr, i).applyMatrix4(matrix));
    points.push(...transformed);
    const count = index ? index.count : pAttr.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = transformed[index ? index.getX(i) : i], b = transformed[index ? index.getX(i + 1) : i + 1], c = transformed[index ? index.getX(i + 2) : i + 2];
      const n = new T.Vector3().crossVectors(new T.Vector3().subVectors(b, a), new T.Vector3().subVectors(c, a));
      const area = n.length() * .5;
      if (area <= 1e-14) continue;
      n.normalize();
      triangles.push({p: a.clone().add(b).add(c).multiplyScalar(1 / 3), n, area});
    }
  });
  if (!points.length) return null;
  const box = new T.Box3().setFromPoints(points);
  return {anchor, meshes, paints, points, triangles, box, center: box.getCenter(new T.Vector3())};
}

function flatCandidates(ctx, cfg, modelCenter) {
  const clusters = new Map();
  for (const t of ctx.triangles) {
    const key = t.n.toArray().map(v => Math.round(v * 5)).join(',');
    let c = clusters.get(key);
    if (!c) { c = {n: new T.Vector3(), area: 0}; clusters.set(key, c); }
    c.n.addScaledVector(t.n, t.area); c.area += t.area;
  }
  const outside = cfg.kind === 'hatch' ? new T.Vector3(0, 1, 0) : ctx.center.clone().sub(modelCenter).normalize();
  const ranked = [...clusters.values()].map(c => ({n: c.n.normalize(), area: c.area}));
  ranked.sort((a, b) => b.area * (.55 + .45 * Math.max(0, b.n.dot(outside))) - a.area * (.55 + .45 * Math.max(0, a.n.dot(outside))));
  if (!ranked.length) return [];
  const n = ranked[0].n, {u, v} = basis(n);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, front = -Infinity;
  for (const p of ctx.points) { const x = p.dot(u), y = p.dot(v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); front = Math.max(front, p.dot(n)); }
  const w = x1 - x0, h = y1 - y0;
  if (Math.min(w, h) < cfg.radius * 12) return [];
  const inset = Math.max(cfg.radius * 4, Math.min(w, h) * .14), coords = [];
  if (cfg.kind === 'hatch' && w / h > .75 && w / h < 1.34) {
    const count = Math.min(cfg.cap, Math.max(6, Math.floor(Math.PI * (w + h) / (2 * cfg.spacing))));
    for (let i = 0; i < count; i++) { const a = (i + .5) * Math.PI * 2 / count; coords.push([(x0 + x1) * .5 + Math.cos(a) * (w * .5 - inset), (y0 + y1) * .5 + Math.sin(a) * (h * .5 - inset)]); }
  } else {
    const nx = Math.max(1, Math.min(5, Math.round((w - 2 * inset) / cfg.spacing))), ny = Math.max(1, Math.min(5, Math.round((h - 2 * inset) / cfg.spacing)));
    for (let i = 0; i <= nx; i++) for (const y of [y0 + inset, y1 - inset]) coords.push([x0 + inset + (w - 2 * inset) * i / nx, y]);
    for (let i = 1; i < ny; i++) for (const x of [x0 + inset, x1 - inset]) coords.push([x, y0 + inset + (h - 2 * inset) * i / ny]);
  }
  // Interleave the ends of a long row so a cap never decorates just one edge.
  const ordered = [];
  while (coords.length) { ordered.push(coords.shift()); if (coords.length) ordered.push(coords.pop()); }
  const depth = ctx.box.getSize(new T.Vector3()).length() + cfg.radius * 8;
  return ordered.map(([x, y]) => ({p: u.clone().multiplyScalar(x).addScaledVector(v, y).addScaledVector(n, front + cfg.radius * 4), n, depth}));
}

function canopyCandidates(ctx, cfg) {
  const candidates = [], seen = new Set();
  for (const t of ctx.triangles) {
    if (t.area < cfg.radius * cfg.radius * 2 || t.n.y < -.15) continue;
    if (t.n.dot(t.p.clone().sub(ctx.center)) < -cfg.radius * 4) continue;
    const key = t.p.toArray().map(v => Math.round(v / (cfg.spacing * .18))).join(',');
    if (seen.has(key)) continue;
    seen.add(key); candidates.push({...t, depth: cfg.radius * 20});
  }
  // Largest faces give reliable first choices. Subsequent choices are spread
  // over the frame rather than concentrated on the most densely tessellated end.
  candidates.sort((a, b) => b.area - a.area);
  const ordered = [], chosen = [];
  while (candidates.length && ordered.length < 160) {
    let index = 0;
    if (chosen.length) {
      let best = -Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        let distance = Infinity;
        for (const p of chosen) distance = Math.min(distance, c.p.distanceToSquared(p));
        if (distance > best) { best = distance; index = i; }
      }
    }
    const c = candidates.splice(index, 1)[0];
    ordered.push(c); chosen.push(c.p);
  }
  return ordered;
}

/* Three's general mesh picker repeatedly decodes normalised GLB attributes.
   For these short construction-time probes, cache transformed vertices and a
   conservative triangle grid instead. Long triangles stay in an overflow list,
   so acceleration never drops a possible occluder. Nothing is retained after
   mounting and the runtime viewer's picking implementation is untouched. */
function triangleIndex(mesh, modelInverse) {
  const geometry = mesh.geometry, matrix = new T.Matrix4().multiplyMatrices(modelInverse, mesh.matrixWorld);
  const attr = geometry.attributes.position, index = geometry.index;
  const points = Array.from({length: attr.count}, (_, i) => new T.Vector3().fromBufferAttribute(attr, i).applyMatrix4(matrix));
  const box = new T.Box3().setFromPoints(points), size = box.getSize(new T.Vector3());
  const cell = Math.max(size.x, size.y, size.z, .001) / 32;
  const dim = size.toArray().map(n => Math.max(1, Math.ceil(n / cell) + 1));
  const grid = new Map(), overflow = [], triangles = [];
  const key = (x, y, z) => x + dim[0] * (y + dim[1] * z);
  const coord = (value, axis) => Math.max(0, Math.min(dim[axis] - 1, Math.floor((value - box.min.getComponent(axis)) / cell)));
  const count = index ? index.count : attr.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = points[index ? index.getX(i) : i], b = points[index ? index.getX(i + 1) : i + 1], c = points[index ? index.getX(i + 2) : i + 2];
    const triangle = {a, b, c, stamp: 0}; triangles.push(triangle);
    const min = [coord(Math.min(a.x, b.x, c.x), 0), coord(Math.min(a.y, b.y, c.y), 1), coord(Math.min(a.z, b.z, c.z), 2)];
    const max = [coord(Math.max(a.x, b.x, c.x), 0), coord(Math.max(a.y, b.y, c.y), 1), coord(Math.max(a.z, b.z, c.z), 2)];
    if ((max[0] - min[0] + 1) * (max[1] - min[1] + 1) * (max[2] - min[2] + 1) > 80) { overflow.push(triangle); continue; }
    for (let x = min[0]; x <= max[0]; x++) for (let y = min[1]; y <= max[1]; y++) for (let z = min[2]; z <= max[2]; z++) {
      const k = key(x, y, z); let bucket = grid.get(k);
      if (!bucket) { bucket = []; grid.set(k, bucket); } bucket.push(triangle);
    }
  }
  return {box, dim, key, coord, triangles, grid, overflow};
}

export function mountSurfaceDetails({model, item = {}, nodes, quality = 0} = {}) {
  if (!model) throw new TypeError('mountSurfaceDetails requires a model');
  const group = new T.Group(); group.name = 'surface-service-details'; group.userData.surfaceDetail = true;
  const stats = {fasteners: 0, triangles: 0, drawCalls: 0, anchors: [], rejected: 0, originalGeometryChanged: false};
  const batches = [], geometry = socketHead();
  const material = new T.MeshPhysicalMaterial({name: 'satin-service-fasteners', color: '#596165', metalness: .7, roughness: .43, clearcoat: .06, clearcoatRoughness: .42});
  const mpu = Math.max(.001, Number(item.model?.mpu) || 1);
  const modelInverse = new T.Matrix4(), ray = new T.Ray();
  const end = new T.Vector3(), intersection = new T.Vector3(), segmentBox = new T.Box3();
  const meshBounds = new Map(), triangleCache = new Map(); let stamp = 0;
  let disposed = false, lastWire = false, lastQuality = quality;
  model.updateWorldMatrix(true, true);
  modelInverse.copy(model.matrixWorld).invert();
  const originalMeshes = [], modelBounds = new T.Box3();
  model.traverse(o => {
    if (!o.isMesh || !o.visible || o.userData.surfaceDetail || o.isInstancedMesh || !o.geometry?.attributes.position) return;
    if (o.userData.k === 'plume' || o.userData.k === 'glow') return;
    o.geometry.computeBoundingBox(); originalMeshes.push(o);
    const box = o.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(modelInverse, o.matrixWorld)); modelBounds.union(box); meshBounds.set(o, box);
  });
  const modelCenter = modelBounds.isEmpty() ? new T.Vector3() : modelBounds.getCenter(new T.Vector3());
  const parts = nodes || [];
  if (!nodes) model.traverse(o => { if (o.userData.part) parts.push({o, u: o.userData}); });

  const hit = (p, n, range, meshes) => {
    ray.origin.copy(p); ray.direction.copy(n).negate();
    end.copy(p).addScaledVector(n, -range);
    segmentBox.min.copy(p).min(end); segmentBox.max.copy(p).max(end); segmentBox.expandByScalar(1e-7);
    let nearest = range * range + 1e-12, result = null; stamp++;
    for (const mesh of meshes) {
      if (!meshBounds.get(mesh)?.intersectsBox(segmentBox)) continue;
      let data = triangleCache.get(mesh);
      if (!data) { data = triangleIndex(mesh, modelInverse); triangleCache.set(mesh, data); }
      const side = mesh.material?.side ?? T.FrontSide;
      const examine = triangle => {
        if (triangle.stamp === stamp) return; triangle.stamp = stamp;
        const {a, b, c} = triangle;
        const at = side === T.BackSide ? ray.intersectTriangle(c, b, a, true, intersection) : ray.intersectTriangle(a, b, c, side !== T.DoubleSide, intersection);
        if (!at) return;
        const distance = at.distanceToSquared(p);
        if (distance > nearest) return;
        nearest = distance;
        result = {p: at.clone(), n: new T.Vector3().crossVectors(new T.Vector3().subVectors(b, a), new T.Vector3().subVectors(c, a)).normalize(), object: mesh};
      };
      const min = [data.coord(segmentBox.min.x, 0), data.coord(segmentBox.min.y, 1), data.coord(segmentBox.min.z, 2)];
      const max = [data.coord(segmentBox.max.x, 0), data.coord(segmentBox.max.y, 1), data.coord(segmentBox.max.z, 2)];
      if ((max[0] - min[0] + 1) * (max[1] - min[1] + 1) * (max[2] - min[2] + 1) > 512) {
        for (const triangle of data.triangles) examine(triangle);
      } else {
        for (const triangle of data.overflow) examine(triangle);
        for (let x = min[0]; x <= max[0]; x++) for (let y = min[1]; y <= max[1]; y++) for (let z = min[2]; z <= max[2]; z++) {
          const bucket = data.grid.get(data.key(x, y, z)); if (bucket) for (const triangle of bucket) examine(triangle);
        }
      }
    }
    return result;
  };
  const footprint = (candidate, ctx, cfg, accepted) => {
    const offset = cfg.radius * 7, start = candidate.p.clone().addScaledVector(candidate.n, offset);
    const center = hit(start, candidate.n, candidate.depth + offset * 2, ctx.meshes);
    if (!center || !paint(center.object) || center.n.dot(candidate.n) < .88) return null;
    if (accepted.some(p => p.p.distanceTo(center.p) < cfg.spacing * .78)) return null;
    const {u, v} = basis(center.n), margin = cfg.radius * 1.08;
    for (const tangent of [u, v]) for (const sign of [-1, 1]) {
      const point = center.p.clone().addScaledVector(tangent, margin * sign).addScaledVector(center.n, offset);
      const edge = hit(point, center.n, offset * 2, ctx.meshes);
      if (!edge || edge.object !== center.object || edge.n.dot(center.n) < .94 || Math.abs(edge.p.clone().sub(center.p).dot(center.n)) > cfg.height * .45) return null;
    }
    // Reject covered frame sections and joints which would put a screw through
    // another closed part, instead of hiding such an error behind its paint.
    const clear = hit(center.p.clone().addScaledVector(center.n, offset), center.n, offset * 1.8, originalMeshes);
    if (!clear || clear.object !== center.object || clear.p.distanceTo(center.p) > cfg.height * .6) return null;
    return center;
  };

  for (const node of parts) {
    if (stats.fasteners >= LIMIT) break;
    const cfg = profile(node, item, mpu);
    if (!cfg) continue;
    const ctx = surfaceContext(node.o, model, modelInverse);
    if (!ctx) continue;
    // A clipped actuator/cover needs its own matching cut shader. Such parts
    // keep their authored hardware rather than gaining an unclipped overlay.
    if (ctx.paints.some(o => o.material?.clippingPlanes?.length)) continue;
    const candidates = cfg.kind === 'canopy' ? canopyCandidates(ctx, cfg) : flatCandidates(ctx, cfg, modelCenter);
    const accepted = [];
    for (const candidate of candidates) {
      if (accepted.length >= cfg.cap || stats.fasteners + accepted.length >= LIMIT) break;
      const placement = footprint(candidate, ctx, cfg, accepted);
      if (placement) accepted.push(placement); else stats.rejected++;
    }
    if (!accepted.length) continue;
    const branch = new T.Group(); branch.name = 'details-on-' + node.o.name; branch.matrixAutoUpdate = false;
    branch.userData.surfaceDetail = true; branch.userData.anchorName = node.o.name;
    const mesh = new T.InstancedMesh(geometry, material, accepted.length);
    mesh.name = node.o.name + '-service-fasteners'; mesh.userData.k = 'surface-detail'; mesh.userData.surfaceDetail = true;
    mesh.raycast = NO_PICK; mesh.castShadow = true; mesh.receiveShadow = true;
    const anchorInverse = new T.Matrix4().copy(node.o.matrixWorld).invert().multiply(model.matrixWorld);
    const rotation = new T.Quaternion(), matrix = new T.Matrix4(), scale = new T.Vector3(cfg.radius, cfg.radius, cfg.height);
    for (let i = 0; i < accepted.length; i++) {
      const {p, n} = accepted[i]; rotation.setFromUnitVectors(Z, n);
      // Sink the bevel into the existing skin. Only 0.42 of the head height is
      // above it; this is a flush fixing, not a decorative stud.
      matrix.compose(p.clone().addScaledVector(n, -cfg.height * .4), rotation, scale).premultiply(anchorInverse);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingBox(); mesh.computeBoundingSphere();
    branch.add(mesh); group.add(branch);
    const anchorCenter = ctx.center.clone().applyMatrix4(anchorInverse);
    const radius = ctx.box.getSize(new T.Vector3()).length() * .5;
    batches.push({branch, anchor: node.o, sources: ctx.paints, center: anchorCenter, radius, headRadius: cfg.radius});
    stats.fasteners += accepted.length;
    stats.anchors.push({part: node.o.name, kind: cfg.kind, fasteners: accepted.length, headDiameterMm: Number((cfg.radius * mpu * 2000).toFixed(1)), exposedHeightMm: Number((cfg.height * mpu * .42 * 1000).toFixed(3))});
  }
  stats.drawCalls = batches.length; stats.triangles = stats.fasteners * (geometry.attributes.position.count / 3);
  triangleCache.clear(); meshBounds.clear();
  model.add(group);
  const inv = new T.Matrix4(), camPoint = new T.Vector3(), centerWorld = new T.Vector3(), worldScale = new T.Vector3();

  function update({camera, quality: q = lastQuality, wire = lastWire, xray = false, viewportHeight = 900} = {}) {
    if (disposed) return {shadowDirty: false, visible: false};
    lastQuality = q;
    if (wire !== lastWire) { material.wireframe = !!wire; material.needsUpdate = true; lastWire = !!wire; }
    const wasVisible = group.visible; group.visible = !xray;
    let shadowDirty = wasVisible !== group.visible;
    model.updateWorldMatrix(true, false); inv.copy(model.matrixWorld).invert();
    model.getWorldScale(worldScale); const factor = Math.max(Math.abs(worldScale.x), Math.abs(worldScale.y), Math.abs(worldScale.z));
    if (camera) camera.getWorldPosition(camPoint);
    for (const batch of batches) {
      batch.anchor.updateWorldMatrix(true, false);
      batch.branch.matrix.multiplyMatrices(inv, batch.anchor.matrixWorld);
      batch.branch.matrixWorldNeedsUpdate = true;
      let visible = true;
      for (let p = batch.anchor; p; p = p.parent) if (!p.visible) { visible = false; break; }
      if (batch.sources.some(o => !o.visible || o.material?.clippingPlanes?.length)) visible = false;
      if (camera && !wire && camera.isPerspectiveCamera) {
        centerWorld.copy(batch.center).applyMatrix4(batch.anchor.matrixWorld);
        const distance = Math.max(.001, camPoint.distanceTo(centerWorld) - batch.radius * factor);
        const pixels = batch.headRadius * factor * Math.max(1, viewportHeight) / (Math.tan(T.MathUtils.degToRad(camera.fov * .5)) * distance);
        visible = visible && pixels >= (q >= 3 ? .95 : q >= 2 ? .7 : .35);
      }
      if (batch.branch.visible !== visible) { batch.branch.visible = visible; shadowDirty = true; }
    }
    group.updateMatrixWorld(true);
    return {shadowDirty, visible: group.visible && batches.some(b => b.branch.visible)};
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    // InstancedMesh owns its instance buffers separately from shared geometry.
    // Its disposal event releases those buffers in the renderer as well.
    for (const batch of batches) for (const mesh of batch.branch.children) mesh.dispose();
    group.removeFromParent(); group.clear(); geometry.dispose(); material.dispose(); batches.length = 0;
  }
  update({quality});
  return {group, stats, update, dispose};
}
