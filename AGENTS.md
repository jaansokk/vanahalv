# Vanahalv

- Start at the [spec index](_specs/spec-index.md). Update affected specs when behaviour or contracts change. Mark proposals as such.
- Update shared contracts in the [backend](backend/README.md), both clients and their tests together.
- Use invented scenes and signals in committed examples and tests. Keep restricted corpus material, real session logs, private issue links and credentials out of commits, pull requests and fixtures.
- Use assets cleared for redistribution and preserve attribution and licence details. Ask the maintainers before using living heritage elements to depict villains.

Before opening a pull request, run these checks.

- From the repository root, run `npm run typecheck`, `npm test`, `node --test assets/library/scripts/library.test.mjs` and `npm run build`.
- In `backend/`, run `uv run pytest`. In `backend/client/`, run `npm run typecheck && npm test`.
