# Game client

Vanahalv is a playable search game based on Seto wonder tales. A player enters a short scene, interacts with characters or objects, and picks an exit. What they do and which exit they choose help determine the next tale episode. The player can see which part of their choice carried forward and why the next scene matched.

## Client and service

- The client renders the scene, collects player choices and displays the returned scene and match explanation.
- The service owns retrieval and scene composition. The client sends player choices using the signal contract and reads scenes using the scene contract.
- The intended 3D stack is React Three Fiber with Rapier. This repository starts with specs. The runtime and integration are still to be implemented.

## Examples and assets

Use synthetic scenes and signals for development examples and tests. Keep credentials, restricted source material and real session logs outside the repository. Record the source, creator and licence of each redistributed asset.

Painted backdrops for seven settings are in [`assets/backdrops/`](../assets/backdrops/README.md). Each folder of assets keeps its own `CREDITS.md`, which records the model, prompt and references of any generated image.
