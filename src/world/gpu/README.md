# Drawing with WebGPU

The game draws with three.js's `WebGPURenderer`, and its shaders are written in TSL, three's own shader language, which becomes WGSL for WebGPU and GLSL for WebGL 2. `?webgl` in the address draws with WebGL 2 instead, to compare.

| File | What it has |
| --- | --- |
| [renderer.ts](renderer.ts) | The renderer, for every canvas's `gl`: `gpu` with the finish below, and `plainGpu` for a page that shows the scene as it is drawn. |
| [pace.ts](pace.ts) | The loop of play: hand a picture over, work the next one out while the chip draws, and show a picture only once it is finished. What goes wrong with one picture doesn't end it. |
| [lost.ts](lost.ts) | Notices when the browser takes the graphics away. |
| [finish.ts](finish.ts) | Smooth edges, bloom, colours, vignette and grain, and putting the finished picture on the screen. |
| [lit.ts](lit.ts) | The one lit material, with the rooms' light and the limit on highlights. Models' own materials become it too. |
| [nearFirst.ts](nearFirst.ts) | The order solid things are drawn in: the nearest first, and what is cut out of a picture after all that is whole. |
| [tsl.ts](tsl.ts) | What the shaders share: noise, soft steps, bumps, and values that each thing has its own of. |
| [roundShadow.ts](roundShadow.ts) | How the shadows of a light that shines all round are read, as the camp's fire. |
| [standIns.ts](standIns.ts) | Has every shader of a level or the camp made while it opens, and of a scene of the search walk under the veil before it. |
| [sideBySide.ts](sideBySide.ts) | Has the shaders of a world made several at a time while it opens, in Safari by hidden pages. |
| [keep.ts](keep.ts) | Keeps the camp's shaders while the search walk is elsewhere, as its menu leads back to the camp with no veil. |
| [building.ts](building.ts) | Builds a material's shader without a graphics chip, for tests. |

Three hands each pass to the chip as it is written. Keeping them back, to hand a whole picture over at once, was tried and taken out: on an iPhone 16 it made play no faster, and Safari refused some pictures (`Validation failure.`). It checks all that is handed over together, and refuses the whole of it if one piece is no longer good.

## When something goes wrong

- **The browser takes the graphics away,** as when its graphics process ends. Three doesn't make them anew, so the game is put away at once and the page is loaded again, and play goes on from the save ([what the player meets](../../../_specs/game-client.md#when-the-picture-is-gone)). [WatchGraphics.tsx](../WatchGraphics.tsx) stands in each canvas of the game, and the developer pages have none. Safari gives the reason "destroyed" for it, as it does when three lets its own device go, and three says nothing of a loss with that reason. So go by whether the canvas is still in the page: its parts go before React Three Fiber lets the device go. Lead from one page of the game to another with `leaveFor` ([lost.ts](../../lost.ts)): a loss on the way would otherwise load the page that is being left.
- **Something throws** while a picture is drawn, worked out or shown. It is told in the console, once for each message while play runs, and the next picture comes at the screen's next refresh. Three changes the renderer and the scene as it draws and puts them back only at the end, so an error halfway would leave every later picture black. `Finish` puts them back then ([finish.ts](finish.ts)), by names of three's own, which a test checks.
- **A picture is never finished.** After 10 s play goes on without it. The longest honest wait known is 1.8 s. After 60 s without one that is finished, the graphics count as taken away, even if the browser hasn't said so.
- **A hidden page that makes shaders loses its graphics.** It has none of the game's code and does nothing about it. What it had in hand, the game's page makes by itself at once.

## What a picture costs

- What is worked out at each point of the picture costs the most, and not the number of triangles. Spend least on what covers much of the picture or lies in many layers over itself.
- The chip has 33 ms for a picture at 30 a second. Play is worked out while it draws, so that costs nothing until it takes longer than the drawing. Only handing a picture over keeps the chip waiting, about 4 ms on an iPhone 16. Keep that short: with 3 ms more of waiting, a test page there fell from 43 pictures a second to 15.
- Measure, then change. [The measuring mode](../bench/README.md) says how fast a place runs on a device, and what each part of it costs there.

## What else WebGPU offers

Three.js 0.188 has these, and the game doesn't use them yet. None has been tried here, so none is known to help. Try one when a measurement shows the cost that it takes away, and time it before and after on a phone.

| What | What it is for | Worth a try when |
| --- | --- | --- |
| Render bundles: `BundleGroup` | Things that stand still are written down for the chip once, and handed over again as they are. After a change they need `needsUpdate`. Lights stay outside | Handing a picture over takes long, which `?bench` tells, with hundreds of still things in it |
| Work on the chip without a picture: `renderer.compute` with `instancedArray` | Thousands of small things that move by rules, as dust, rain or a flock, worked out on the chip and never sent to it | Moving them takes much of the game's own work |
| Drawing by the chip's own list: `setIndirect` with an `IndirectStorageBufferAttribute` | A step on the chip decides which plants of a group are seen, and only those are drawn | Many plants are drawn beyond the edges of the picture, or behind a hill |
| Timing by the chip: `GPUTimer` | How long the passes between two moments took. Not every browser lets a page ask | A single pass is to be timed on a computer |

WebGL 2 stands in for browsers without WebGPU. There a bundle brings nothing, a list by the chip isn't possible, and `compute` has less to work with. Whatever is built on these has to look right with `?webgl` too.

## Writing a shader

- Add a new material to [building.test.ts](building.test.ts). It fails on anything three complains about.
- Give what the colour, roughness and bumps share to a `property()` and assign it in the colour's `Fn`, which runs first. Otherwise it is worked out again for each.
- Write no loops: write what is in one out as often as it is needed. The ones over the rooms and their lamps took half of what a clearing cost to draw on a Mac, and written out they cost next to nothing. The likely reason is that browsers guard every loop in a shader against running on for ever. [building.test.ts](building.test.ts) fails on one.
- Work a pattern that never changes out once, and read it from a picture, as [the ground's](../landscape/patterns.ts) pebbles and noise are. Worked out at every point, the ground's were a quarter of what a clearing cost to draw. The noise of wood and stone is [a block of numbers](../../lib/noise.ts) for the same reason: worked out, it was a third of what a room cost. Give a picture of shapes some height beyond their edges, or the edges come out ragged.
- Time a change against a fixed piece of work drawn beside it. The chip slows itself as soon as it has less to do, so a shader made cheaper can take as many ms as before: reading the noise from a block first looked like no gain at all.
- Leave out what can't show, with an `If` round it: the fine grain of what is too small for it, a patch that a first look at the noise rules out (`sFbmOver`), a lamp past its reach, mist past the edge of its sheet, and the shine of leaves, which have none (`matt` of [lit.ts](lit.ts)). The picture looks the same. Take a width or a slope (`fwidth`, `dFdx`) before the `If`, as they compare a point with those beside it, which may have gone the other way.
- Small leaves and needles cost many times what they cover, as each point of the picture is lit anew for every leaf that touches it. A pine and a wooded slope built of them cost more than all the ground of their valley. Keep their surface simple, before their number.
- Don't draw what has faded away. At no strength it costs as much as when it shows, and hides nothing behind it. What fades goes to a layer that only the lights' shadows look at ([faders.ts](../faders.ts)).
- Have no shader first made during play: every picture waits for it, on an iPhone 16 for up to 1.8 s. During play Safari holds the pictures back even for one it is asked to make aside (`createRenderPipelineAsync`), and it makes those of one page one after another. Only hidden pages of their own make several at a time, which is done while a world opens and nobody sees it ([sideBySide.ts](sideBySide.ts)). [standIns.ts](standIns.ts) has those made that the level's things wear as it opens, hidden or out of sight too. Three cases it has to be told of:
  - a thing that will wear another material, as a see-through one while it fades or Elli's glow while she carries it: `willWear`.
  - an object of the level that is away or hidden as it opens: `LevelToCome` in [LevelWorld.tsx](../LevelWorld.tsx) has those.
  - anything else that isn't in the world yet, such as a burst of smoke: `coming` of [Opening.tsx](../Opening.tsx).
- Share a material between all that wear it. What fades shares one see-through copy of each material ([seeThrough.ts](../seeThrough.ts)), and every burst the one material of its dust: a second copy has the shader of its shadow, or all of it, put together anew, 3 to 5 ms for each surface on a Mac.
- Do what is worked out once and kept, and takes more than a few ms, while the level opens: `ahead` in [ahead.ts](../ahead.ts). How people make their movements and what hides Elli are done so.
- Have all that a world waits for, its models and its physics, there before it is put together: `LoadModels` ([LoadModels.tsx](../LoadModels.tsx)) holds it back until then. React puts a world that waits for anything together, throws it away, and puts it together again. The camp made its ground four times and a level its land twice.
- Ask for a picture as its material is made, not inside the `Fn` that draws it. A level waits for those asked for ([surface.ts](../surface.ts) `picturesHere`) before it has its shaders made, and the chip takes them then. One that comes later is decoded as it is first seen, 17 ms on a Mac. One that only play asks for goes through [picture.ts](../picture.ts).
- Look for what was missed with [the measuring mode](../bench/README.md), which names each shader first made during play. A computer keeps the shaders it has made before, so only the first run of a new build shows the wait, and the name shows each time.
- Don't turn a material from solid to see-through during play. Three puts its shader together anew for that, and play stands still. Give the mesh a second material.
- Use `ease` and not `smoothstep` where the first edge may be the greater: WGSL has no falling `smoothstep`.
- Put a condition on the normal inside a function made with `fn`. In the open it makes three report a recursion.
- `positionNode` is applied after a copy's own matrix. Take that matrix from `referenceAttribute("instanceMatrix", "mat4")`.
- Write shaders in TSL only. WebGPU can't draw GLSL: a `ShaderMaterial` is drawn blank, and three says it "is not compatible". What is taught with `onBeforeCompile` is drawn without it.
- A point is always one pixel wide in WebGPU, so draw dust as small sheets that face the camera ([Burst.tsx](../Burst.tsx)).
- Don't name anything by a word WGSL keeps for itself, such as `from`.
- Give a value that many things share, and that changes from picture to picture, `setGroup(renderGroup)`. Three leaves a thing with a plain material as it was until the material itself changes, so it never hears of a new value of its own.
- Give what comes into the world during play its place and its look as it is mounted, in a layout effect, and not only in its first `useFrame`. The same goes for what has to change along with the world's state. The loop ([pace.ts](pace.ts)) draws what React has just changed before the next frame is worked out, so anything else shows wrong for one picture ([asMounted.test.tsx](../asMounted.test.tsx)).
- Keep the same lights during play. With one more or one fewer, three puts the shader of every lit thing together anew. A light that comes later is there from the start at no strength, as those of the walk's exits are ([SceneStage.tsx](../SceneStage.tsx)). One that goes and comes back is the same light each time, as the camp's fire is ([Fire.tsx](../Fire.tsx)): for a new one every shader is made again.
- Use `Lit` for what is taught anything ([lit.ts](lit.ts)). Three's own `MeshStandardMaterial` is drawn as a new `Lit`, which knows nothing of what the other was told. Ask whether light falls on a material by `isMeshStandardMaterial`, which both have, and not by its class.
- Let go of a model that is put into the world with `<primitive>` as it is taken away, with `discardCopy` ([libraryModel.ts](../libraryModel.ts)). Three keeps what it drew each thing with until the thing says that it is gone, and React Three Fiber says so only for what it makes itself.
- Give a light that shines all round and casts shadows `shadow-filterNode={roundShadow}`, as three's own way has a loop. Its shadows are drawn to six sides, so leave out what stands beyond their reach: of the camp's forest that was most of the trees ([Forest.tsx](../Forest.tsx)).
- Smoke lies in many sheets over one another, and each is paid for at every point. Work out at a sheet's corners what is the same all over it, as its colour and its fog, and read its noise (`sFbm2`).
- Draw what is alike in one material, and give what each has its own of with `ownOf` ([tsl.ts](tsl.ts)), as how far each of five people has turned to ice. A new material has its shader put together anew in play, even where the chip has the very same one already.
- What shows the picture behind it, bent or blurred (`viewportOpaqueMipTexture`), has the whole picture copied, with all its smaller sizes, and the scene's own pass cut in two: a copy and 11 passes more for a picture 1704 wide, however small the thing is. Draw it before all else that is see-through (`renderOrder`), or that is in the copy too, and only while some of it is seen ([ice.ts](../ice.ts)).
