# Animals made in code

Each file beside this one builds one of the library's animals: `hare.mjs` makes `assets/library/models/characters/animal_hare.glb`. Some are made whole, and some change a pack's model. No modelling program is needed.

```bash
npm run animals -- hare                                        # build it into the library
npm run animals -- hare --out /tmp/hare.glb                    # or somewhere else
npm run animals                                                # every animal, each as it comes out alone
node scripts/animals/check.mjs hare                            # size, clips, and how much its feet slide
node scripts/animals/sheet.mjs hare --out hare.png             # its shape from every side, drawn by Chrome
node scripts/animals/sheet.mjs hare --clip Run --out run.png   # a clip's moments
node scripts/animals/sheet.mjs hare --game --out game.png      # as the game shows it, in both views
npx vitest run scripts/animals                                  # the kit's tests, and what every animal promises the game
```

## What the game needs of an animal

- **It faces +z, stands on y = 0, and is in metres,** at the height [casting.ts](../../src/lib/casting.ts) gives it. The game scales a model by the height of its rest pose, so the rest pose is how it stands, wings folded. A swimmer's is afloat, and a level sinks it to its waterline, which its file names.
- **What carries something says where.** The stork and the dung beetle have a bone named `Load`, which moves as what they carry would.
- **Its outline carries it.** In a scene every animal wears one dark, muted colour, and the isometric camera is 18 m away: a hare is about 50 pixels high. Make ears, beaks, legs and tails a little thicker than life. Colours show only in the gallery.
- **Flat faces,** as the library's other animals have. About 2,000 to 4,000 triangles, at most 600 KB, and the fewest bones that carry its clips.
- **Clips are found by name:** `Idle` standing or perched, `Walk`, `Run` or `Gallop`, `Crawl`, `Swim` and `Flying`. What never stands still swims or flies on the spot instead of an `Idle`. Others have plain names, such as `Sleep` or `TakeOff`. A loop's last key is its first. A clip that ends elsewhere, such as `StartUp`, starts and ends in the pose of the clip that comes before and after it.
- **Feet don't slide.** `check.mjs` says how fast each clip goes when its feet stay put, in heights of the animal a second. Those speeds go in the animal's `gaits` in the [manifest](../../assets/library/manifest.v1.json), which the game plays its clips by.
- **It steps round by its bones' names.** The game turns an animal by bending its trunk and neck and stepping its feet by code, so no clip is needed for it, but the bones must have the names [footing.ts](../../src/lib/footing.ts) lists: `Spine` and `Chest`, `Neck` and `Head`, and for each leg a joint, a knee and a foot, such as `Thigh.L`, `Shin.L` and `Foot.L`. How far its head and body turn goes in [turning.ts](../../src/lib/turning.ts), where one that only flies or swims is listed too. On the wing the game leans a bird into its turn by code as well ([banking.ts](../../src/lib/banking.ts)): it needs a `Chest` to lean about, and a `Neck` and a `Head` to hold level. Their tests go through every animal.

## The kit

- [shape.mjs](kit/shape.mjs): `body` blends balls and limbs into one skin, meshes, thins and mirrors it, and ties it to the bones it was drawn on. `tube` makes beaks, horns and birds' legs, `leaf` feathers, ears and fins, `bead` eyes.
- [rig.mjs](kit/rig.mjs): skeletons, poses in degrees about the animal's own axes, and `plant`, which bends a leg so its foot stands where it is told.
- [motion.mjs](kit/motion.mjs): `gait` works out where each foot is from the speed, `keyed` runs values through keys, and `clip` samples a movement.
- [glb.mjs](kit/glb.mjs): writes the file, and opens a pack's animal as its maker published it, from this repository's history.
- [pack.mjs](kit/pack.mjs): reshapes such an animal: moves its points and joints, and colours its planes anew. [canine.mjs](kit/canine.mjs) has what the wolf and the fox share, and [cattle.mjs](kit/cattle.mjs) what the cow and the oxen do.
- [wing.mjs](kit/wing.mjs): a bird's wings and tail, which fold and spread.
- [measure.mjs](kit/measure.mjs): what the checks measure.

Reference photos and video frames never go in the repository. Each reference an animal follows is credited in the manifest.
