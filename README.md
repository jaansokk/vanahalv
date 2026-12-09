# Vanahalv

Vanahalv is a 3D playable search game based on Seto wonder tales. The player's actions steer which tale episode comes next. This repository holds the game client.

```bash
npm install && npm run dev
```

The page opens on the dream: the camera stands back from the tent and tilts up to the moon and stars, and the conversation starts at the centre of the screen. Pick a line to play Elli in the first tale, at your own time of day, or, with `?dev`, press **Scene**.

- **Keys.** WASD or the arrow keys walk, Shift runs and Space jumps. E beside a figure opens the dialogue bar, where 1 or 2, or a click, chooses. Esc or P opens the menu, which pauses the game and lists every key, and so does the button in the top right. With `?dev`, V switches between the isometric and side views, B changes the backdrop (Shift+B goes back), and M switches between the dream and the scene.
- **Developer mode.** `?dev` shows the developer controls a player never sees: the backdrop menu, the view and screen switches, their keys, and the asset gallery. The gallery shows every model of the asset library, the heritage props and every backdrop, filtered by category and setting, each model in its own materials and muted in the scene's light, side by side on one orbit camera, with its licence and source. `?dev&gallery` opens it with the page, and `?dev&gallery=animal_fox` on one asset.
- **URL.** `?mode=scene` starts in the scene, `?view=side` in the side view, `?backdrop=lake` in front of a plate from [`assets/backdrops/`](assets/backdrops/README.md). `?debug` shows Elli's skeleton and a readout of her clip, speed and look target, and `?stats` the frame rate. `?start=x,z`, `?face=degrees` and `?hold=KeyD,ShiftLeft` place her, turn her and hold keys down, for screenshots and checks without a keyboard.
- **Checks.** `npm test` and `npm run typecheck`. `npm run build` bundles only the assets the app imports.

| Dream | Isometric | Side view |
| --- | --- | --- |
| ![The dream](screenshots/dream.jpg) | ![Isometric view](screenshots/isometric.jpg) | ![Side view, Elli by the fire](screenshots/side.jpg) |

The scene's plates in the side view, in the order of the Backdrop menu: [backdrops-side.jpg](screenshots/backdrops-side.jpg).

## What is in it

- **Stack.** Vite, React Three Fiber, Rapier and pmndrs postprocessing, in TypeScript.
- **The look.** A lit diorama: a low key light behind the trees, exponential fog thinned in the isometric view, drifting mist that lies flat when the camera looks down, a fire of shader particles whose point light flickers, AgX tone mapping, bloom, a light grade, a vignette and grain. [`src/lib/atmosphere.ts`](src/lib/atmosphere.ts) holds a preset for the dream (night) and one for a scene at each of six times of day, from early morning to night, which rain can fall through, and eases between them. None shows a clear sky. A walk starts at the player's own time of day, worked out in the browser from its clock and time zone, and moves on in blocks of two to five scenes ([`src/lib/blocks.ts`](src/lib/blocks.ts)). `?time=night&weather=rain` pins the time of day and its weather.
- **Views.** Both use a perspective camera, 34° in the isometric view and 38° in the side view. The side view locks the player to one plane and adds dark trunks and bushes in the foreground. [`src/lib/controls.ts`](src/lib/controls.ts) holds the movement and camera maths.
- **The world.** Trees from foliage cards, rocks, logs, a stump, the tent and grass are built in code, with photo textures from [`assets/textures/`](assets/textures/CREDITS.md) and procedural ones. They stand in for library assets.
- **Backdrops.** Painted bands far behind the trees, with parallax, tinted and hazed into the fog ([`src/world/Backdrop.tsx`](src/world/Backdrop.tsx)). The isometric camera doesn't frame them.
- **Elli.** The player, on Quaternius's CC0 humanoid rig, with idle, walk, jog and a three-part jump ([`assets/elli/`](assets/elli/CREDITS.md)). A small state machine picks and crossfades the clips, and playback matches the speed she moves at, so her feet don't slide. She turns her chest, neck and head towards the nearest thing of interest within 4 m: the fire, and a placeholder lantern by the tent. Her clothing is painted on by a shader, and she has no face.

## Limits

- Desktop browser only.
- When the browser tab is hidden, the browser throttles it and the scene hardly renders.
