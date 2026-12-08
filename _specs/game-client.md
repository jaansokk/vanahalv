# Game client

Vanahalv is a playable search game based on Seto wonder tales. A player enters a short scene, interacts with characters or objects, and picks an exit. What they do and which exit they choose help determine the next tale episode. The player can see which part of their choice carried forward and why the next scene matched.

## Client and service

- The client renders the scene, collects player choices and displays the returned scene and match explanation.
- The service owns retrieval and scene composition. The client sends player choices using the signal contract and reads scenes using the scene contract.
- The 3D stack is Vite, React Three Fiber, Rapier and pmndrs postprocessing, in TypeScript. The client has two screens: the dream, and a scene with Elli in one forest clearing, in an isometric and a side view. The client plays scene specs from the selection prototype's service, through the dev server's `/api` proxy (`VANAHALV_SERVICE` points it elsewhere than `http://127.0.0.1:8000`). With `?fixtures`, for development, it plays three linked invented fixtures in `src/lib/fixtures.ts`, with placeholder passages and `INVENTED` references, and the title says so. When the service doesn't answer, or doesn't start a session within ten seconds, the dream says the tales can't be reached and offers to try again. One page load starts one session, even when React's StrictMode runs the starting effect twice. It never falls back to the fixtures, as Jaan decided on 8 December 2026, so that nobody plays the invented scenes by mistake. The client reports only the options picked and the exits taken; the service owns the signals.

Decided by Jaan on 1 December 2026 (#36): Elli's actions, not text, trigger the choices.

- **The dream** shows the service's line and goal cards. A card starts the first scene.
- **A scene** stands in the clearing. Its setting picks the backdrop plate and the view: side for places one travels through (road, field, water, sea, underworld, sky), isometric for the rest. That split is Claude's assumption, to revisit. Elli stands in for the scene's player character. The rest of the cast are figures from the asset library, cast by the tags that name their type, then their gloss, keeping to their kind, with a stand-in of the right kind and role when nothing matches (`src/lib/casting.ts`). They render faceless in one muted material, scaled to a height per figure, giants taller, and turn to face Elli. The animals and the knight play their own idle clips. The other humans have no clips, so they stand in their rest pose, as Jaan chose on 1 December 2026, with the arms lowered most of the way from the rig's T-pose (`src/lib/pose.ts`) until clips are retargeted onto them. A capsule shows while a figure loads. The items are small boxes.
- **Options are verbs**, from the action of each option's choice signal: go up to the character or item and press E, walk away from them (refusal, escape, departure), or step into the hiding place (hiding). When both options share a verb, pressing E opens two short verbs above the figure, picked with 1 or 2.
- **Exits are lit paths** that appear once they are open. Walking onto one takes it and loads the next scene. Each stands farther from the subject than walking away reaches, so a walk away never takes an exit.
- **The panel** names the place, the prompt, the outcome and what Elli can do. The excerpt slideout shows the Seto passage, its reading, why the scene matched and the archive reference as text.

Still to be implemented: the meter, the arrival question and the survey, the dream's free-text conversation, scene transitions, lighting per setting, and figures that walk off down the exit they lead.

## Hosting

- **The build.** The hosted game is the static build from `npm run build`, with the default base `/`, served at the root of its site. Its `/api` calls reach the service on the same site. `VANAHALV_BASE` builds it for a path instead, such as `/game/`, where the game was served before it moved to the root in December 2026. Links to `/game/` and anything under it now redirect to the root, keeping their query.
- **The text prototype** shares the site, under `/proto/`. Links made for it when it had the root carry `session`, `seed` or `cohort`, or a `start` that names an episode rather than a position, and the site redirects them to `/proto/`. So the game reads none of those parameters, apart from its own `start=x,z`. Change the site's redirect before the game reads one, for example `session` to recover a walk after a reload.

## Examples and assets

Use synthetic scenes and signals for development examples and tests. Keep credentials, restricted source material and real session logs outside the repository. Record the source, creator and licence of each redistributed asset.

Painted backdrops for seven settings, the clearing's misty forest and the dream's night sky are in [`assets/backdrops/`](../assets/backdrops/README.md). Until lighting presets per setting exist, a scene's plate is picked by hand. Photo textures are in [`assets/textures/`](../assets/textures/CREDITS.md), and Elli's body, hair and clips in [`assets/elli/`](../assets/elli/CREDITS.md). Household props for Seto scenes, a mortar and pestle, a staved tub, a bucket and a chest, show in the clearing with `?heritage`. Their credits are in [`assets/heritage/`](../assets/heritage/CREDITS.md). They are pending Kaisa Langer's review, so they are never used on villains. The v0 3D asset library for casting scenes across the five most common settings (`house`, `castle`, `forest`, `road` and `water`), generic cast figures and item functions is in [`assets/library/`](../assets/library/README.md), with [`manifest.v1.json`](../assets/library/manifest.v1.json) validated against [`manifest.v1.schema.json`](../assets/library/manifest.v1.schema.json) and credits generated in [`assets/library/CREDITS.md`](../assets/library/CREDITS.md). Each folder of assets keeps its own `CREDITS.md`, which records the model, prompt and references of any generated image.

## Look

- **Two views.** Isometric and side, both with a perspective camera, moderately narrow. Any fog or mist effect has to be checked in both, since what suits a camera low in the side view can fill the frame from the isometric camera.
- **Backdrops.** Painted plates show in the side view and the dream. The isometric camera looks down on the ground and doesn't frame them.
- **Characters.** Faceless figures with real proportions. Elli, the player, is the one figure with more detail. Her body, clothing and face are open: she uses the free *Superhero* body with placeholder clothing painted on by a shader.
