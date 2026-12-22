# Elli credits

The models of Elli, the player. The code that loads and animates them is ours, under the repository's licence.

## Body, hair and skeleton

`elli-body.glb` and `elli-hair-buns.glb` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Universal Base Characters, Standard version, Quaternius.
- [Source](https://quaternius.com/packs/universalbasecharacters.html), downloaded on 1 December 2026 from [itch.io](https://quaternius.itch.io/universal-base-characters) as `Universal Base Characters[Standard].zip`, 122 MB · CC0 1.0, per the pack's `License_Standard.txt`.
- Body: `Base Characters/Godot - UE/Superhero_Female_FullBody.gltf`. Changes: its eyes, eyebrows and textures removed, scaled to 1.66 m in the app, and painted with placeholder clothing by a shader.
- Hair: `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/Hair_Buns.gltf`. Changes: textures resized to 512 px JPEG.

## Animation clips

`elli-clips.glb` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Universal Animation Library, Standard version, Quaternius.
- [Source](https://quaternius.com/packs/universalanimationlibrary.html), downloaded on 1 December 2026 from [OpenGameArt](https://opengameart.org/content/universal-animation-library) as `universal_animation_librarystandard.zip`, 14.5 MB · CC0 1.0, per the pack's `License.txt`.
- From `Godot/AnimationLibrary_Godot_Standard.glb`: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Jump_Start`, `Jump_Loop` and `Jump_Land`. Changes: the mannequin mesh removed, bones renamed from Rigify names to the base characters' names, only rotations kept apart from the pelvis's position, and keyframes resampled.

## The child's own bodies

`elli-child-10.glb`, `elli-child-8.glb` and `elli-child-6.glb` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

A trial of the character's design: a child's body of her own at 10, 8 and 6, as the other way to make the child Elli beside reshaping the grown body. Each is loaded only when it is chosen.

- MakeHuman's base mesh, default skeleton, skin weights and age targets, by the MakeHuman team.
- [Source](https://github.com/makehumancommunity/makehuman), the repository `makehumancommunity/makehuman` at commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`, downloaded on 22 December 2026 · CC0 1.0, per the repository's [`LICENSE.ASSETS.md`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md) and each file's own header.
- Seven files, all under `makehuman/data/` there:
  - `3dobjs/base.obj`, the base mesh. Its header: released as CC0 in September 2020; Copyright (C) 2020 Data Collection AB, Joel Palmius and Jonas Hauquier.
  - `rigs/default.mhskel`, the default skeleton. Its header: licence CC0; (c) 2020 Data Collection AB, Joel Palmius, Jonas Hauquier.
  - `rigs/default_weights.mhw`, that skeleton's skin weights. Its header: licence CC0; (c) 2021 Data Collection AB, Joel Palmius, Jonas Hauquier.
  - `targets/macrodetails/caucasian-female-child.target` and `targets/macrodetails/caucasian-female-baby.target`, a girl of 10 and a girl of 1.
  - `targets/macrodetails/universal-female-child-averagemuscle-averageweight.target` and `targets/macrodetails/universal-female-baby-averagemuscle-averageweight.target`, which move no point.
  - Each target's header: released as CC0 in September 2020; original copyright (C) 2014 Manuel Bastioni, transferred to other team members in 2016; Copyright (C) 2020 Data Collection AB, Joel Palmius and Jonas Hauquier.
- Changes, all made by [build-child-models.mjs](../../scripts/build-child-models.mjs):
  - The age targets are applied to the base mesh as MakeHuman blends them by age: the child target in full at 10, the child at 0.778 with the baby at 0.222 at 8, and the child at 0.556 with the baby at 0.444 at 6.
  - Only the body is kept, as 26,756 triangles. The eyes, teeth, tongue, eyelashes, clothes helpers and joint markers are left out, and so are textures and texture coordinates.
  - She is scaled to 1.39, 1.27 or 1.15 m, the median height of a girl of her age, which is taller than MakeHuman makes her, and stood on the ground facing forwards.
  - She is skinned again to the 65 bones of `elli-body.glb`, by name, so its clips and its hair fit her. Her joints are MakeHuman's. Each of MakeHuman's bones gives its weights to the bone of ours that plays its part, and a point keeps its four largest. MakeHuman's body stands with its arms lowered and its legs apart, so each limb's bone is bound turned from our rest pose on to her own limb.
  - Her chest is rounded and the body between her legs is evened out, since her clothes are painted onto a body modelled bare.
  - Each file carries her measures: her height, her hips' height, where her clothes' lines lie, the nightgown's hoops and how the hair fits her head.

## What a model did

No model generated any asset here. Claude wrote the code, the build scripts and the tests, chose the packs and clips with Jaan, and took the screenshots. Jaan chose the walk and the hair.

The body, the hair and the clips are also what the reshaped child Elli of the character trial is drawn from, unchanged. Code that Claude wrote reshapes the body as it loads, by scaling its bones and rounding its chest, and darkens the hair ([reshape.ts](../../src/lib/reshape.ts)). It moves the points of a copy of its mesh to give her trunk and her face a child's lines ([sculpt.ts](../../src/lib/sculpt.ts)). It poses a reshaped child's idle, walk, run and jumps again from the kit's clips, as new tracks ([gait.ts](../../src/lib/gait.ts)). And it builds what she wears with the nightgown, measured from the body's own mesh: a gown cut to it from her neck to below her knees ([gown.ts](../../src/lib/gown.ts)) and placed for each pose as cloth her legs push out ([drape.ts](../../src/lib/drape.ts)), loose sleeves ([sleeves.ts](../../src/lib/sleeves.ts)) and wellington boots ([wellies.ts](../../src/lib/wellies.ts)). No garment is a mesh from a pack or from a model. The shape, gait and clothing numbers are Claude's trial values.

For the child's own bodies, Claude wrote the script that builds them from MakeHuman's files and chose which of MakeHuman's bones stands for each of ours, how each is bound, and the measures the files carry. Those are Claude's trial values too. Every point of the mesh is MakeHuman's, moved by MakeHuman's targets and then by the script's arithmetic. Jaan asked for the route to be tried and approved the download.

## Rebuilding the models

Download and unzip both Standard packs, then run:

```bash
npm run models -- "<path>/Universal Base Characters[Standard]" "<path>/Animation Library[Standard]"
```

The script uses macOS `sips` to resize the hair textures.

For the child's own bodies, put the seven MakeHuman files named above in one folder, by their file names, then run:

```bash
npm run models:child -- "<path to that folder>"
```

It needs `elli-body.glb`, for the rig, and writes the three files. It installs nothing, runs nothing from the folder and gives the same files each time.
