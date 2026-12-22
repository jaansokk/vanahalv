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

## What a model did

No model generated any asset here. Claude wrote the code, the build script and the tests, chose the packs and clips with Jaan, and took the screenshots. Jaan chose the walk and the hair.

The files here are also what the child Elli of the character trial is drawn from, unchanged. Code that Claude wrote reshapes the body as it loads, by scaling its bones and rounding its chest, darkens the hair, and builds the nightgown's skirt ([reshape.ts](../../src/lib/reshape.ts), [outfit.ts](../../src/lib/outfit.ts)). The shape numbers are Claude's trial values.

## Rebuilding the models

Download and unzip both Standard packs, then run:

```bash
npm run models -- "<path>/Universal Base Characters[Standard]" "<path>/Animation Library[Standard]"
```

The script uses macOS `sips` to resize the hair textures.
