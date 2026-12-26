# 3D asset library (v0)

Openly licensed `.glb` models and their structured manifest for casting scenes in *Vanahalv*. Both the scene creator and the 3D client read [`manifest.v1.json`](manifest.v1.json), which conforms to [`manifest.v1.schema.json`](manifest.v1.schema.json).

[CREDITS.md](CREDITS.md) is generated automatically from the manifest. The game's developer mode shows every model with `?dev&gallery`, in its own materials and as the cast is muted in a scene, with its licence and source.

## Coverage design

- **Five primary setting kits (`covered_settings`):** `house`, `castle`, `forest`, `road` and `water` (52 buildings, interiors, trees, paths, boats and props). Every other setting in the scene contract maps to its closest kit through `setting_fallbacks` (`yard`, `sauna` and `village` → `house`; `field` → `road`; `sea` → `water`; `underworld` → `castle`; `sky` and `other` → `forest`).
- **Characters (`models/characters/`):** 24 rigged figures: a crowned ruler and 23 animals, with generic `stand_in: true` fallbacks for rare animals. All other people of a scene are [built in code](../../src/lib/made/README.md), and the [casting rules](../../src/lib/casting.ts) say who stands for whom. All the animals include embedded glTF animation clips. The animals that follow real ones closely are made or reshaped in code, from photos and videos credited in the manifest ([how](../../scripts/animals/README.md)); the ruler, from Quaternius's modular people, carries a humanoid rig in bind pose for shared animation clips. At runtime, generic cast figures are intended to render with muted, faceless silhouette materials unified by scene lighting and fog (Elli, the present-day researcher, has her own detailed figure outside this generic cast).
- **Items (`models/items/` and dual-use setting props):** 42 handheld/interactable items covering all 14 `item_function` values (`decoy`, `token`, `tool`, `weapon`, `food`, `gift`, `treasure`, `trace`, `obstacle`, `disguise`, `container`, `clothing`, `material`, `other`, including `item_glowing_crystal` as the generic magic/item stand-in). Setting props, buildings and foliage that episodes also treat as named items (such as a doorway, rowboat, campfire or berry bush) declare matching `item_functions` as well.
- **Heritage separation:** Seto dress, textiles, architecture and ritual props belong to a dedicated reviewed heritage layer, not to these generic open-pack models.

## Episode casting coverage (v0)

Evaluated across 3,793 indexed episodes (including 1,191 episodes with a playable template), when the library still had people of its own in place of those built in code:

| Dimension | All episodes (3,793) — direct match | All episodes — with fallbacks / stand-ins | Template episodes (1,191) — direct match | Template episodes — with fallbacks / stand-ins |
| --- | --- | --- | --- | --- |
| **Setting** (`covered_settings` vs `setting_fallbacks`) | 2,692 (71.0%) | 3,793 (100.0%) | 867 (72.8%) | 1,191 (100.0%) |
| **Cast** (tag + role + kind vs `stand_in` for kind + role) | 3,061 (80.7%) | 3,793 (100.0%) | 931 (78.2%) | 1,191 (100.0%) |
| **Key items** (tag + function vs `stand_in` for function) | 1,922 (50.7%) | 3,793 (100.0%) | 576 (48.4%) | 1,191 (100.0%) |
| **All three together** (strict specific only) | 1,162 (30.6%) | — | 355 (29.8%) | — |
| **All three together** (5 primary settings + role/item stand-ins) | — | 2,692 (71.0%) | — | 867 (72.8%) |
| **All three together** (setting fallbacks + role/item stand-ins) | — | 3,793 (100.0%) | — | 1,191 (100.0%) |

## Manifest fields

Each entry in `manifest.v1.json` records:

- `id`, `name`, `path` (`models/.../*.glb`) and `category` (`character`, `building`, `prop`, `foliage`, `terrain`, `item`)
- `tags` (nouns and descriptors used when matching character `type_en` and item `gloss_en`)
- `affordances` (`pickup`, `give`, `hide_in`, `throwable`, `container`, `blocks_path`, `sit`, `light_source`, `exit_way`, `examine`)
- `suitable_roles`, `character_kinds` and `item_functions` (using the scene and signal contract vocabularies)
- `settings`, `suitable_views` (`isometric`, `side`) and `stand_in`
- `licence`, `sources` (title, creator, date, upstream URL, download URL, rights) and `changes`

## Validating and regenerating credits

```bash
node assets/library/scripts/check_and_credits.mjs --write
node assets/library/scripts/check_and_credits.mjs
node --test assets/library/scripts/library.test.mjs
```

The script checks every field and enum against `manifest.v1.schema.json`, verifies that every catalogued `.glb` exists on disk with a valid glTF v2 binary header and exact byte length (and that no uncatalogued `.glb` sits in `models/`), and renders `CREDITS.md`.
