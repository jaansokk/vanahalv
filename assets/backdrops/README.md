# Backdrops

Painted plates that stand far behind the 3D world, one or two per setting of the scene contract. The engine places each as a low band of distant landscape: it repeats the plate mirrored across the width, fades it out at the top so the live sky shows above, tints it towards the setting's lighting preset, and hazes it into the fog. So the plates are not painted to match a scene's colours.

[CREDITS.md](CREDITS.md) lists each plate with its model, prompt and reference photographers.

## Plates

| Plate | Setting |
| --- | --- |
| `mossy-forest.jpg` | forest |
| `dark-misty-forest.jpg` | forest, a darker variant |
| `forest-road.jpg` | road |
| `lake.jpg` | water |
| `bog-at-dawn.jpg` | field |
| `village-edge.jpg` | house, and yard |
| `far-castle.jpg` | castle |
| `misty-forest.jpg` | forest, the look slice's clearing and the default |
| `night-sky.jpg` | the dream, a tall band of night sky |

Settings without a plate of their own fall back to one through their lighting preset (still to come). Until then, the scene's backdrop is picked by hand: `?backdrop=PLATE` in the URL, or with `?dev`, the HUD's Backdrop menu or `B` (`Shift+B` goes back). Developer mode's asset gallery shows every plate as painted. [`src/lib/backdrops.ts`](../../src/lib/backdrops.ts) lists the plates and their settings.

The isometric camera looks down on the ground and doesn't frame the backdrop, so the plates show in the side view and the dream only.

## Generating

```bash
cd generation
OPENAI_API_KEY=... INSPO_DIR=/path/to/landscapes ./generate-all.sh [PLATE ...]
```

- `plates.tsv` lists each plate, its setting and its reference photos. `prompts/PLATE.txt` holds its prompt.
- Each plate is generated with two image models, `gpt-image-2.6-flare` and `gpt-image-2.6-sunburst`, at 1536 × 1024, quality `medium`, JPEG. Pick one and copy it here without the model suffix.
- With reference photos, the script calls the image edits endpoint, and the prompt tells the model to use them for mood, light and depth only. Without any, it calls the generations endpoint.
- The reference photos are Unsplash photos kept outside this repository. Never commit them. The script scales them into `generation/out/`, which git ignores, along with the raw results.
- `usage.json` records each call's token usage.
- The scripts need macOS, for `sips`.

## Prompts

Each prompt has four blocks, in this order:

1. The reference rule, where there are references: use the photos only as inspiration for mood, light and depth, and don't copy their compositions.
2. The subject: what the plate shows and where the light comes from, with depth as layered planes, each paler and softer than the one in front.
3. The style, the same for every plate except for two or three colours from the setting: a painterly matte painting with simplified shapes and soft brush edges, quiet and cinematic, like the backdrop of a lit diorama. Not photographic, not anime, no outlines.
4. The composition: an even spread across the width, a calm and hazy lower third, and no people, animals, buildings, paths, fences, text, signatures or frames.

The village and castle plates allow buildings, but only small, distant and plain. They leave out churches, domes, crosses, carvings and ornament. Seto dress, ornament and Orthodox imagery are living heritage, and don't belong in a generated backdrop.
