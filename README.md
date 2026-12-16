# Vanahalv

Vanahalv is a 3D playable search game based on Seto wonder tales. You play Elli, who dreams her way from one recorded tale episode to the next, and what you do in a scene steers which tale comes next. We made it at the [CRASH hackathon](https://crash-this.github.io/) on searching cultural heritage, in Graz on 30 November and 1 December 2026, to ask whether a player can learn to steer a search through play.

## Try it

Use a desktop browser and Node.js 24, 22.12+, or 20.19+.

```bash
npm install && npm run dev
```

Open the [local demo](http://localhost:5173/?fixtures&time=daytime) to play three invented scenes. To play with Seto tales, run the [search service](backend/README.md) with your own corpus and open the game without `?fixtures`. We plan to release a reviewed dataset.

## How it plays

Pick a goal in Elli’s dream. In each scene, interact with characters or objects, then follow a lit path to the next tale. Your actions and the path you take shape which episode comes next, and the game shows why it matched.

- **Move with WASD** or **arrow keys**, run with **Shift**, and jump with **Space**. Press **E** to open dialogue and choose with the number keys or a click. **Esc** or **P** opens the pause menu and controls.

- **Developer mode.** `?dev` shows the developer controls a player never sees: the backdrop menu, the view and screen switches, their keys, and the asset gallery. The gallery shows every model of the asset library, the heritage props and every backdrop, filtered by category and setting, each model in its own materials and muted in the scene's light, side by side on one orbit camera, with its licence and source. `?dev&gallery` opens it with the page, and `?dev&gallery=animal_fox` on one asset.
- **URL.** `?mode=scene` starts in the scene, `?view=side` in the side view, `?backdrop=lake` in front of a plate from [`assets/backdrops/`](assets/backdrops/README.md). `?debug` shows Elli's skeleton and a readout of her clip, speed and look target, and `?stats` the frame rate. `?start=x,z`, `?face=degrees` and `?hold=KeyD,ShiftLeft` place her, turn her and hold keys down, for screenshots and checks without a keyboard.

| Dream | Isometric | Side view |
| --- | --- | --- |
| ![The dream](screenshots/dream.jpg) | ![Isometric view](screenshots/isometric.jpg) | ![Side view, Elli by the fire](screenshots/side.jpg) |

[All side-view backdrops](screenshots/backdrops-side.jpg)

## What is in it

- [3D client](_specs/game-client.md) built with TypeScript, Vite, React Three Fiber and Rapier. Add `&dev` to the demo URL for developer controls and the asset gallery. See [developer mode](_specs/game-client.md#developer-mode) for URL options.
- [Backend](backend/README.md) with the search service, text client and corpus indexing pipeline.

Run `npm run typecheck`, `npm test` and `npm run build` to check the client. The [Seto heritage assets](assets/heritage/CREDITS.md) await folklore review.

## Credits

- **Jaan Sokk** ([@jaansokk](https://github.com/jaansokk)) designed and developed the game.
- **Kaisa Langer** ([@KaisaLanger](https://github.com/KaisaLanger)) reviewed the corpus, corrected translations and found publicly usable Seto sources.
- **Amain Joe Binu** ([@binuamainjoe-collab](https://github.com/binuamainjoe-collab)) built the first episode index store, player signals and 3D asset library.
- **Maria Antonia Molina** ([@mmm54salto](https://github.com/mmm54salto)) proposed the [Control check](backend/README.md#the-control-check) user test and evaluated the playtest for control, trust and accessibility.

Jaan and Kaisa worked on the project at the [Estonian Literary Museum](https://www.kirmus.ee/).

**AI use.** Claude wrote much of the code under Jaan’s direction. OpenAI image models generated the [backdrops](assets/backdrops/CREDITS.md). Language models annotate tales and write scene text. The [search engine](backend/search/engine.py) selects the next episode.

## Licence

The code is released under the [Apache License 2.0](LICENSE). The [NOTICE](NOTICE) file names who holds the rights. The licence covers neither the assets, which keep their own, nor the name Vanahalv:

| Assets | Licence |
| --- | --- |
| [3D asset library](assets/library/CREDITS.md), [Elli](assets/elli/CREDITS.md), [textures](assets/textures/CREDITS.md) | CC0 1.0 |
| [Shirt sleeve pattern](assets/heritage/CREDITS.md#shirt-sleeve-pattern) | CC BY 4.0 |
| [Belt pattern](assets/heritage/CREDITS.md#belt-pattern) | No known copyright restrictions, as its museum marks it |
| [Farm buildings and household props](assets/heritage/CREDITS.md), built in code | Apache-2.0, as the code |
| [Backdrops](assets/backdrops/CREDITS.md) | Not decided yet |
