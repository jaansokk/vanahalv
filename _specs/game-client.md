# Game client

Vanahalv is a playable search game based on Seto wonder tales. A player enters a short scene, interacts with characters or objects, and picks an exit. What they do and which exit they choose help determine the next tale episode. The player can see which part of their choice carried forward and why the next scene matched.

## Client and service

- The client renders the scene, collects player choices and displays the returned scene and match explanation.
- The service owns retrieval and scene composition. The client sends player choices using the signal contract and reads scenes using the scene contract.
- The 3D stack is Vite, React Three Fiber, Rapier and pmndrs postprocessing, in TypeScript. The client has two screens: the dream, and a scene with Elli in one forest clearing, in an isometric and a side view. The scene screen plays scene specs: the setting picks the backdrop plate, the mechanic picks the view (side for a chase, isometric otherwise), each interaction's options open their own exits, and taking an exit loads the next scene. A light slideout shows the excerpt: the Seto passage, its reading, why the scene matched and the archive reference as text. For now the specs are three linked invented fixtures in `src/lib/fixtures.ts`, with placeholder passages and `INVENTED` references. Connecting to the live service, sending signals back, and stand-in figures, interactable objects and paths in the 3D scene are still to be implemented.

## Examples and assets

Use synthetic scenes and signals for development examples and tests. Keep credentials, restricted source material and real session logs outside the repository. Record the source, creator and licence of each redistributed asset.

Painted backdrops for seven settings, the clearing's misty forest and the dream's night sky are in [`assets/backdrops/`](../assets/backdrops/README.md). Until lighting presets per setting exist, a scene's plate is picked by hand. Photo textures are in [`assets/textures/`](../assets/textures/CREDITS.md), and Elli's body, hair and clips in [`assets/elli/`](../assets/elli/CREDITS.md). Household props for Seto scenes, a mortar and pestle, a staved tub, a bucket and a chest, show in the clearing with `?heritage`. Their credits are in [`assets/heritage/`](../assets/heritage/CREDITS.md). They are pending Kaisa Langer's review, so they are never used on villains. Each folder of assets keeps its own `CREDITS.md`, which records the model, prompt and references of any generated image.

## Look

- **Two views.** Isometric and side, both with a perspective camera, moderately narrow. Any fog or mist effect has to be checked in both, since what suits a camera low in the side view can fill the frame from the isometric camera.
- **Backdrops.** Painted plates show in the side view and the dream. The isometric camera looks down on the ground and doesn't frame them.
- **Characters.** Faceless figures with real proportions. Elli, the player, is the one figure with more detail. Her body, clothing and face are open: she uses the free *Superhero* body with placeholder clothing painted on by a shader.
