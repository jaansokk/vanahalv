# Backdrops

Painted plates that stand far behind the 3D world, one or two per setting of the scene contract, each with a variant for each time of day. The engine places each as a low band of distant landscape: it repeats the plate mirrored across the width, fades it out at the top so the live sky shows above, tints it towards the light of the time of day, and hazes it into the fog. A variant painted for its time of day takes a little of that tint, and a plate shown at a time it wasn't painted for takes all of it.

[CREDITS.md](CREDITS.md) lists each plate with its model, prompt and reference photographers, and each variant with its model and prompt.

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
| `river-valley.jpg` | forest, for levels only |
| `reed-shore.jpg` | water, for levels only |
| `snowy-fields.jpg` | field, in winter, for levels only |

A scene's stage picks its plate from the plates that match it, many to many, with the session's seed and the scene's index ([`src/lib/stages.ts`](../../src/lib/stages.ts)). By hand, `?backdrop=PLATE` in the URL picks the first, and with `?dev`, the HUD's Backdrop menu or `B` (`Shift+B` goes back) picks another. Developer mode's asset gallery shows every plate and variant as painted. [`src/lib/backdrops.ts`](../../src/lib/backdrops.ts) lists the plates and the settings they were painted for.

## Variants for each time of day

`TIME/PLATE.jpg`, such as `night/lake.jpg`, is the plate repainted for one of the six times of day, early morning, sunrise, daytime, sunset, evening and night, with no clear sky and no sun or moon disc: the game draws its own sky above the band. A scene shows the variant for its time of day. Where one is missing, it shows the plate itself, graded for the time of day. The dream's night sky has no variants.

The isometric camera looks down on the ground and doesn't frame the backdrop, so the plates show in the side view and the dream only.

## Generating

```bash
cd generation
OPENAI_API_KEY=... INSPO_DIR=/path/to/landscapes ./generate-all.sh [PLATE ...]
```

- `plates.tsv` lists each plate, its setting and its reference photos. `prompts/PLATE.txt` holds its prompt.
- Each plate is generated with two image models, `gpt-image-2.6-flare` and `gpt-image-2.6-sunburst`, at 1536 × 1024, quality `medium`, JPEG. Pick one and copy it here without the model suffix.
- With reference photos, the script calls the image edits endpoint, and the prompt tells the model to use them for mood, light and depth only. Without any, it calls the generations endpoint.
- The reference photos are kept outside this repository: Unsplash photos, and photos from Wikimedia Commons for the levels' plates. Never commit them. The script scales them into `generation/out/`, which git ignores, along with the raw results.
- `usage.json` records each call's token usage.
- The scripts need macOS, for `sips`.

### Painted by a script

`snowy-fields` and all its variants are painted by [`paint-snowy-fields.py`](generation/paint-snowy-fields.py), with no image model and no photo in it: `python3 generation/paint-snowy-fields.py`, which needs numpy and Pillow and takes a quarter of a minute. The country is drawn once, as layers that each say where they are and how much of them is snow, and each time of day gives them its own colours. So the script is where to change it. Look at it in a level's side view with `open: true`, where its fields show below the wood. Without it they lie in the fog, and only the tops of the wood come out of it.

### Variants for each time of day

```bash
cd generation
python3 compose-times.py
OPENAI_API_KEY=... ./generate-times.sh [PLATE.TIME ...]
```

- `compose-times.py` writes each variant's prompt to `prompts/times/TIME/PLATE.txt`, from what the plate shows and the light of the time of day, after its preset in `src/lib/atmosphere.ts`.
- `generate-times.sh` sends the plate itself to the image edits endpoint with that prompt, with `gpt-image-2.6-sunburst` only, at the same size and quality. The result lands in `generation/out/PLATE.TIME.jpg`. Look at each, and reject one that breaks its plate's composition or shows a clear sky. Copy a variant you keep to `TIME/PLATE.jpg`.

## Prompts

Each prompt has four blocks, in this order:

1. The reference rule, where there are references: use the photos only as inspiration for mood, light and depth, and don't copy their compositions.
2. The subject: what the plate shows and where the light comes from, with depth as layered planes, each paler and softer than the one in front.
3. The style, the same for every plate except for two or three colours from the setting: a painterly matte painting with simplified shapes and soft brush edges, quiet and cinematic, like the backdrop of a lit diorama. Not photographic, not anime, no outlines.
4. The composition: an even spread across the width, a calm and hazy lower third, and no people, animals, buildings, paths, fences, text, signatures or frames.

A variant's prompt has the same four blocks, but its first asks the model to keep the plate's composition exactly and change only the light, the sky and the air, its subject is the plate at the time of day, its palette comes from that time's light, and its composition rules out a clear sky and any sun, moon or stars.

The village and castle plates allow buildings, but only small, distant and plain. They leave out churches, domes, crosses, carvings and ornament. Seto dress, ornament and Orthodox imagery are living heritage, and don't belong in a generated backdrop.
