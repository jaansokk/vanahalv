# Drawing with WebGPU

The game draws with three.js's `WebGPURenderer`, and its shaders are written in TSL, three's own shader language, which becomes WGSL for WebGPU and GLSL for WebGL 2. `?webgl` in the address draws with WebGL 2 instead, to compare.

| File | What it has |
| --- | --- |
| [renderer.ts](renderer.ts) | The renderer, for every canvas's `gl`. |
| [pace.ts](pace.ts) | The loop of play: hand a picture over, work the next one out while the chip draws, and show a picture only once it is finished. |
| [finish.ts](finish.ts) | Smooth edges, bloom, colours, vignette and grain, and putting the finished picture on the screen. |
| [lit.ts](lit.ts) | The one lit material, with the rooms' light and the limit on highlights. Models' own materials become it too. |
| [tsl.ts](tsl.ts) | What the shaders share: noise, soft steps, bumps, and values that each thing has its own of. |
| [standIns.ts](standIns.ts) | Has every shader of a level made while it opens. |
| [building.ts](building.ts) | Builds a material's shader without a graphics chip, for tests. |

Three hands each pass to the chip as it is written. Keeping them back, to hand a whole picture over at once, was tried and taken out: on an iPhone 16 it made play no faster, and Safari refused some pictures (`Validation failure.`). It checks all that is handed over together, and refuses the whole of it if one piece is no longer good.

## Not moved yet

The regular game's fire, forest and stars still have GLSL, which WebGPU can't draw. A `ShaderMaterial` is drawn blank, and three says it "is not compatible". What is taught with `onBeforeCompile` is drawn without it. Everything of the levels is moved.

## Writing a shader

- Add a new material to [building.test.ts](building.test.ts). It fails on anything three complains about.
- Give what the colour, roughness and bumps share to a `property()` and assign it in the colour's `Fn`, which runs first. Otherwise it is worked out again for each.
- Write no loops: write what is in one out as often as it is needed. The ones over the rooms and their lamps took half of what a clearing cost to draw on a Mac, and written out they cost next to nothing. The likely reason is that browsers guard every loop in a shader against running on for ever. [building.test.ts](building.test.ts) fails on one.
- Work a pattern that never changes out once, and read it from a picture, as [the ground's](../landscape/patterns.ts) pebbles and noise are. Worked out at every point, the ground's were a quarter of what a clearing cost to draw. The noise of wood and stone is [a block of numbers](../../lib/noise.ts) for the same reason: worked out, it was a third of what a room cost. Give a picture of shapes some height beyond their edges, or the edges come out ragged.
- Time a change against a fixed piece of work drawn beside it. The chip slows itself as soon as it has less to do, so a shader made cheaper can take as many ms as before: reading the noise from a block first looked like no gain at all.
- Don't draw what has faded away. At no strength it costs as much as when it shows, and hides nothing behind it. What fades goes to a layer that only the lights' shadows look at ([faders.ts](../faders.ts)).
- Have no shader first made during play: every picture waits for it, on an iPhone 16 for up to 1.8 s. Safari holds the pictures back even for one it is asked to make aside (`createRenderPipelineAsync`). [standIns.ts](standIns.ts) has those made that the level's things wear as it opens, hidden or out of sight too. Three cases it has to be told of:
  - a thing that will wear another material, as a see-through one while it fades or Elli's glow while she carries it: `willWear`.
  - an object of the level that is away or hidden as it opens: `LevelToCome` in [LevelWorld.tsx](../LevelWorld.tsx) has those.
  - anything else that isn't in the world yet, such as a burst of smoke: `coming` of [Opening.tsx](../Opening.tsx).
- Share a material between all that wear it. What fades shares one see-through copy of each material ([seeThrough.ts](../seeThrough.ts)), and every burst the one material of its dust: a second copy has the shader of its shadow, or all of it, put together anew, 3 to 5 ms for each surface on a Mac.
- Do what is worked out once and kept, and takes more than a few ms, while the level opens: `ahead` in [ahead.ts](../ahead.ts). How people make their movements and what hides Elli are done so.
- Ask for a picture as its material is made, not inside the `Fn` that draws it. A level waits for those asked for ([surface.ts](../surface.ts) `picturesHere`) before it has its shaders made, and the chip takes them then. One that comes later is decoded as it is first seen, 17 ms on a Mac. One that only play asks for goes through [picture.ts](../picture.ts).
- Look for what was missed with [the measuring mode](../bench/README.md), which names each shader first made during play. A computer keeps the shaders it has made before, so only the first run of a new build shows the wait, and the name shows each time.
- Don't turn a material from solid to see-through during play. Three puts its shader together anew for that, and play stands still. Give the mesh a second material.
- Use `ease` and not `smoothstep` where the first edge may be the greater: WGSL has no falling `smoothstep`.
- Put a condition on the normal inside a function made with `fn`. In the open it makes three report a recursion.
- `positionNode` is applied after a copy's own matrix. Take that matrix from `referenceAttribute("instanceMatrix", "mat4")`.
- A point is always one pixel wide in WebGPU, so draw dust as small sheets that face the camera ([Burst.tsx](../Burst.tsx)).
- Don't name anything by a word WGSL keeps for itself, such as `from`.
- Give a value that many things share, and that changes from picture to picture, `setGroup(renderGroup)`. Three leaves a thing with a plain material as it was until the material itself changes, so it never hears of a new value of its own.
- Draw what is alike in one material, and give what each has its own of with `ownOf` ([tsl.ts](tsl.ts)), as how far each of five people has turned to ice. A new material has its shader put together anew in play, even where the chip has the very same one already.
- What shows the picture behind it, bent or blurred (`viewportOpaqueMipTexture`), has the whole picture copied, with all its smaller sizes, and the scene's own pass cut in two: a copy and 11 passes more for a picture 1704 wide, however small the thing is. Draw it before all else that is see-through (`renderOrder`), or that is in the copy too, and only while some of it is seen ([ice.ts](../ice.ts)).
