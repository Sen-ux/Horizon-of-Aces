# Uploaded field-support assets

These three models were supplied by the user as local GLB and ZIP downloads. The originals are not changed. All are **CC BY 4.0**. Attribution is retained below and in the GLB metadata. The Jeep is generic ground support scenery; it does not establish a fictional military operator or combat designation.

## Jeep Wrangler (free)

**Creator:** [Dfuxxc / 3DFU_XXX](https://sketchfab.com/3DFU_XXX)

**Source:** https://sketchfab.com/3d-models/4528c95e2c0c425585fc3a3f49f6bad9

**License:** [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)

**Runtime file:** `jeep-wrangler.glb` — 10.06 MB, 49,718 original triangles.

- `jeep`: 2.371145 m wide × 2.355657 m high × 4.260389 m deep; 2 material batches; floor at Y=0.

- Baked source node transforms; retained every source triangle, normal, tangent and shared UV channel.
- Grounded and horizontally centred intact assemblies; metre units.
- Batched static parts by original material; no decimation.
- Capped vehicle/container images at 2048 without upscaling; resampled normal maps renormalized. Opaque colour uses JPEG 93 with 4:4:4 sampling; alpha, normal and packed data remain PNG.
- Packed original glass specular alpha into glass metallic/roughness texture alpha, removing one GPU texture. Glass-only maps use 1024: base has three source colours and normal is 90% flat; 2048 body maps retain hero detail.

Source SHA-256: `e6bfc8f8e91c5d5ce4698d2298c04ef7ae61070ad5591e4544c680ffda270a83`

Runtime SHA-256: `68b3356db9e8b0d87c3d065febd3a06bc1483c3ee843994f19fcccdc09e1f8fd`

## Military Container

**Creator:** [erlendbro](https://sketchfab.com/erlendbro)

**Source:** https://sketchfab.com/3d-models/246b8bbf724b40e5b6005391323fd462

**License:** [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)

**Runtime file:** `military-container.glb` — 4.33 MB, 4,292 original triangles.

- `container`: 2.674315 m wide × 2.760554 m high × 8.156212 m deep; 1 material batches; floor at Y=0.

- Baked source node transforms; retained every source triangle, normal, tangent and shared UV channel.
- Grounded and horizontally centred intact assemblies; metre units.
- Batched static parts by original material; no decimation.
- Capped vehicle/container images at 2048 without upscaling; resampled normal maps renormalized. Opaque colour uses JPEG 93 with 4:4:4 sampling; alpha, normal and packed data remain PNG.
- Converted actual source specular/glossiness: ORM=(source AO, 1-source gloss alpha, 0 metal). Constant source dielectric F0 retained by optional KHR_materials_specular; core PBR works without deprecated extension.

Source SHA-256: `54de93af3790480babe2f34419086b763507804cd69b96c9c50d6f7c78e1bd6e`

Runtime SHA-256: `09d955a4cd6f2224a306c0d4212fbe7039198c464a8ea999a88e0926705bebf7`

## Crates And Barrels

**Creator:** [SpatialNeglect / Mateusz Woliński](https://sketchfab.com/jeandiz)

**Source:** https://sketchfab.com/3d-models/5ae3c72285474862a89d69c2f2ad2246

**License:** [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)

**Runtime file:** `crates-and-barrels.glb` — 11.35 MB, 7,509 original triangles.

- `crates-covered`: 2.247677 m wide × 0.991462 m high × 2.347407 m deep; 2 material batches; floor at Y=0.
- `barrels-covered`: 2.206885 m wide × 1.065222 m high × 2.168378 m deep; 2 material batches; floor at Y=0.

- Baked source node transforms; retained every source triangle, normal, tangent and shared UV channel.
- Grounded and horizontally centred intact assemblies; metre units.
- Batched static parts by original material; no decimation.
- Capped small storage-prop images at 1024 without upscaling; resampled normal maps renormalized. Opaque colour uses JPEG 93 with 4:4:4 sampling; alpha, normal and packed data remain PNG.

Source SHA-256: `ad030760fa261ca580c3f7e6670b85fb35126d6d846cbb92f177f99617c6deba`

Runtime SHA-256: `024ccbf83514f1d854254b5cd2f6c15b4f546107bbb667d9f67e8d530b30167e`

## Reproduction and interpretation

`python tools/convert-field-support.py --source /path/to/user/uploads` (NumPy and Pillow). The manifest records original and output hashes, texture dimensions, encoding and original assembly names. The Jeep source unit was normalized by 0.01; container and storage source dimensions were retained. Jeep nose and container door end face -Z. Both use Y-up. Crates and barrels remain two complete covered assemblies with their original cloth and source positions relative to the enclosed props.

The separately linked Marbore jet engine is not part of these three converted uploads. No model or texture was extracted from its Sketchfab viewer. An authorised source upload is required before that engine can be imported; no substitute engine is shipped.

## GLB packaging and adjacent textures

Externalized the largest existing PNG image payloads to sibling files; all image bytes, geometry, UVs, materials and 2K dimensions are unchanged. The GLB resolves those files relative to its own URL.

Run `python tools/externalize-field-support-images.py` after the conversion command above. The deterministic packaging pass keeps each GLB below 11.5 MiB. It never decodes, resizes, filters or re-encodes an image. Retained buffer views are checked byte-for-byte; the manifest keeps the previous embedded-GLB hash and every adjacent-image hash.

Keep each listed PNG beside its GLB when publishing or copying the package. The standard glTF loader resolves each image URI from that GLB’s directory. The complete network payload is effectively unchanged; it is split across files.

| GLB | Adjacent image | Exact PNG bytes | SHA-256 |
| --- | --- | ---: | --- |
| `jeep-wrangler.glb` | `jeep-wrangler-image-1.png` | 5,497,958 | `1b886076a7685985cf6d00efb87d556da91af7f04e91f973640b05f9a7446a29` |
| `crates-and-barrels.glb` | `crates-and-barrels-image-6.png` | 2,083,678 | `e4ad4a5279e8bc7d9c174743401a6ec3b8d37ecd9b8a1b8c9f343b2de9bdb46d` |
