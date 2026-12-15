# Vanahalv

Vanahalv is a 3D playable search game based on Seto wonder tales. The player's actions steer which tale episode comes next.

- Start with the [spec index](_specs/spec-index.md). Update affected specs when you change client behaviour or its service contract. Mark proposals as such.
- The service, its scene and signal contracts, the text client and the annotation pipeline are in [`backend/`](backend/README.md). Change a contract there, in both clients and in the tests together.
- Use invented scenes and signals for committed examples and tests. Keep restricted corpus material, real session logs, private issue links and credentials out of commits, pull requests and fixtures.
- Use assets with permission for redistribution and preserve their attribution and licence details. Ask the maintainers before using living heritage elements to depict villains.
- Run `npm run typecheck`, `npm test`, `node --test assets/library/scripts/library.test.mjs` and `npm run build` before opening a pull request, and for the backend `uv run pytest` in `backend/` and `npm run typecheck && npm test` in `backend/client/`.
