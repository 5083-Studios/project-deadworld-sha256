# Bark textures — local CC0 asset library

All 18 material pairs are installed for the isolated tree pilot. Each material directory contains `albedo.png` (512×512 RGB8, sRGB), `normal.png` (256×512 RGB8, OpenGL Y-up), and `provenance.json`. The files were prepared from the 18 owner-uploaded source archives (recoverable from commit `a52e0a5077dcfe4fbb8e125f3f81269c19071459d50c24701c58f36a176567bd`). The original ZIPs are not needed for the preview and are excluded from the current asset library.

## Test the installed library

From the repository root on `surface/tree-pilot`:

```sh
python -m http.server 8000
```

Open http://localhost:8000/tools/vegetation/tree-preview.html and select bark materials. No texture downloads, import step, or Python dependency beyond the HTTP server are needed. Review seamlessness, orientation, texture scale, normal detail, trunk/branch mapping and suitability for each visual family. The preview never downloads third-party images; if a pair is missing or invalid, it explicitly uses a flat diagnostic color.

Optional offline integrity check (requires Pillow):

```sh
python -m pip install Pillow
python tools/vegetation/import_bark.py --verify
```

All 36 committed PNGs were fetched back through GitHub and matched their recorded SHA-256 hashes and expected dimensions. ZIP CRCs, decoded source images, output dimensions and lossless RGB output round trips were checked during import. The installed source catalogue and per-material provenance record the provider, license declaration, original archive/member names, archive/source/output hashes, normal convention and source/output dimensions. These checks do not substitute for visual or browser/WebGL acceptance.

## Rebuild or replace assets

The installed textures were built offline using `tools/vegetation/bark-archive-codec.js` with injected build-time pako, UPNG.js and jpeg-js codecs. It accepts the original ZIP bytes, checks selected member CRCs, downsamples albedo in linear light, averages and renormalizes OpenGL normal vectors, and encodes RGB PNGs. These codecs are not runtime dependencies. The Python importer remains an optional alternate tool for acquisition and manual replacement:

```sh
python tools/vegetation/import_bark.py --manual green-succulent-epidermis PATH_TO_BODY_COLOR PATH_TO_BODY_NORMAL
```

Append `--normal-dx` only for DirectX Y-down maps. Do not use arbitrary files or label unverified sources CC0. The manual import command records a user-supplied source association and cannot independently establish copyright. Recheck source rights and visually inspect replacements before distribution.

## Licensing

Sources: [Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/), [CC0 Materials](https://cc0materials.com/faq), [TextureCan](https://www.texturecan.com/terms/). The source catalog records each asset page and the provider's CC0 1.0 declaration. Birch and cork archive READMEs also state CC0 and identify the OpenGL normal convention. The cactus pair uses the body-only maps from [Plants 0006](https://www.texturecan.com/details/257/). No synthesized bark or extra spine maps were installed. CC0 dedication: https://creativecommons.org/publicdomain/zero/1.0/.

Some materials are qualitative related-species proxies; these are not verified species-specific bark records. Source provenance is retained even though CC0 does not require attribution.
