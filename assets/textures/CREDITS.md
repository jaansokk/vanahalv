# Texture credits

Photo textures from [Poly Haven](https://polyhaven.com/), downloaded on 1 December 2026 at 1K: colour, OpenGL normal and roughness maps. And one picture of [thatch](#thatch), made for the project. The engine samples the photo textures triplanar in world space, tints them, and lays procedural patches over them in [`src/world/surface.ts`](../../src/world/surface.ts).

## Pine bark

`polyhaven/pine_bark/` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Pine Bark, Dimitrios Savva, Poly Haven.
- [Source](https://polyhaven.com/a/pine_bark) · CC0 1.0.
- Changes: used as published. Tinted and patched with moss in the shader. On spruce trunks, logs and the stump.

## Lichen rock

`polyhaven/lichen_rock/` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Lichen Rock, Rico Cilliers, Poly Haven.
- [Source](https://polyhaven.com/a/lichen_rock) · CC0 1.0.
- Changes: used as published. Tinted and patched in the shader. On the rocks and the fire's stones.

## Forest ground 03

`polyhaven/forrest_ground_03/` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Forest Ground 03, Rob Tuytel, Poly Haven.
- [Source](https://polyhaven.com/a/forrest_ground_03) · CC0 1.0.
- Changes: used as published. Multiplied by a layout of mossy, darker and trodden patches. On the ground.

## Thatch

`thatch/` · Licence not decided yet

- Reed thatch, a seamless texture set of 2 × 2 m, the weathered colour. Made with Claude for this project in December 2026, and supplied by Jaan Sokk, the project's owner.
- Changes: resized from 2K to 1024 × 1024 and saved as WebP at quality 82. The shader tints it to the roofs' old grey-brown straw, lays it down each slope with the stalks 1.4 times as long, and larger the further off it is seen. The set's other maps (fresh colour, normal, height, roughness, ambient occlusion) are not used and not in this repository. On the thatched roofs.

The birch bark, needles, leaves, bushes and tent canvas are procedural, with no source images.

No model generated the photo textures. They came over from the look slice in the research repository on 1 December 2026.
