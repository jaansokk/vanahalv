# Elli credits

The models of Elli, the player. The code that loads and animates them is ours, under the repository's licence.

## Body, hair and skeleton

`elli-body.glb` and `elli-hair-buns.glb` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Universal Base Characters, Standard version, Quaternius.
- [Source](https://quaternius.com/packs/universalbasecharacters.html), downloaded on 1 December 2026 from [itch.io](https://quaternius.itch.io/universal-base-characters) as `Universal Base Characters[Standard].zip`, 122 MB · CC0 1.0, per the pack's `License_Standard.txt`.
- Body: `Base Characters/Godot - UE/Superhero_Female_FullBody.gltf`. Changes: its eyes, eyebrows and textures removed, and in the app reshaped to Elli, a child of six 1.15 m tall, as described below; as the grown Elli it is scaled to 1.66 m and painted with placeholder clothing by a shader.
- Hair: `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/Hair_Buns.gltf`. Changes: textures resized to 512 px JPEG.

## Animation clips

`elli-clips.glb` · CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- Universal Animation Library, Standard version, Quaternius.
- [Source](https://quaternius.com/packs/universalanimationlibrary.html), downloaded on 1 December 2026 from [OpenGameArt](https://opengameart.org/content/universal-animation-library) as `universal_animation_librarystandard.zip`, 14.5 MB · CC0 1.0, per the pack's `License.txt`.
- From `Godot/AnimationLibrary_Godot_Standard.glb`: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Jump_Start`, `Jump_Loop` and `Jump_Land`. Changes: the mannequin mesh removed, bones renamed from Rigify names to the base characters' names, only rotations kept apart from the pelvis's position, and keyframes resampled.

## What a model did

No model generated any asset here. Claude wrote the code, the build scripts and the tests, chose the packs and clips with Jaan, and took the screenshots. Jaan chose the walk and the hair.

Elli, the child the game plays, is drawn from the body, the hair and the clips, whose files are unchanged. Code that Claude wrote reshapes the body as it loads, by scaling its bones and rounding its chest, and darkens the hair ([reshape.ts](../../src/lib/reshape.ts)). It moves the points of a copy of its mesh to give her trunk and her face a child's lines ([sculpt.ts](../../src/lib/sculpt.ts)). It poses her idle, walk, run and jumps again from the kit's clips, as new tracks ([gait.ts](../../src/lib/gait.ts)). And it builds what she wears, measured from the body's own mesh: a gown cut to it from her neck to below her knees ([gown.ts](../../src/lib/gown.ts)) and placed for each pose as cloth her legs push out ([drape.ts](../../src/lib/drape.ts)), loose sleeves ([sleeves.ts](../../src/lib/sleeves.ts)) and wellington boots ([wellies.ts](../../src/lib/wellies.ts)). No garment is a mesh from a pack or from a model. The shape, gait and clothing numbers are Claude's trial values.

## Rebuilding the models

Download and unzip both Standard packs, then run:

```bash
npm run models -- "<path>/Universal Base Characters[Standard]" "<path>/Animation Library[Standard]"
```

The script uses macOS `sips` to resize the hair textures.
