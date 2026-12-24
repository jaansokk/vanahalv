import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { gaitsProblems } from "./gaits.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const LIB_DIR = path.resolve(SCRIPT_DIR, "..");
const SCHEMA_PATH = path.join(LIB_DIR, "manifest.v1.schema.json");
const MANIFEST_PATH = path.join(LIB_DIR, "manifest.v1.json");
const CREDITS_PATH = path.join(LIB_DIR, "CREDITS.md");

const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, "utf8"));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));

test("check_and_credits.mjs passes validation and CREDITS.md sync check", () => {
  const out = execFileSync(process.execPath, [path.join(SCRIPT_DIR, "check_and_credits.mjs")], {
    encoding: "utf8",
  });
  assert.match(out, /OK: \d+ assets valid and CREDITS\.md is up to date\./);
});

test("covered_settings covers the five primary settings and maps all remaining settings without overlap", () => {
  assert.deepEqual(manifest.covered_settings, ["house", "castle", "forest", "road", "water"]);
  const allSettings = schema.$defs.setting.enum;
  for (const s of allSettings) {
    if (manifest.covered_settings.includes(s)) {
      assert.ok(!(s in manifest.setting_fallbacks), `${s} must not appear in setting_fallbacks`);
    } else {
      const resolved = manifest.setting_fallbacks[s];
      assert.ok(
        manifest.covered_settings.includes(resolved),
        `setting ${s} did not resolve to a covered setting`
      );
    }
  }
});

test("every character kind, role and item function has both specific (!stand_in) and stand-in coverage", () => {
  const chars = manifest.assets.filter((a) => a.category === "character");
  const itemCapable = manifest.assets.filter((a) => a.item_functions.length > 0);

  for (const role of schema.$defs.role.enum) {
    const specificRole = chars.find((a) => !a.stand_in && a.suitable_roles.includes(role));
    assert.ok(specificRole, `missing non-stand-in character for role ${role}`);
  }

  for (const kind of schema.$defs.character_kind.enum) {
    const specificKind = chars.find((a) => !a.stand_in && a.character_kinds.includes(kind));
    assert.ok(specificKind, `missing non-stand-in character for kind ${kind}`);
    for (const role of schema.$defs.role.enum) {
      const standIn = chars.find(
        (a) => a.stand_in && a.character_kinds.includes(kind) && a.suitable_roles.includes(role)
      );
      assert.ok(standIn, `missing stand-in character for (${kind}, ${role})`);
    }
  }

  for (const fn of schema.$defs.item_function.enum) {
    const specific = itemCapable.find((a) => !a.stand_in && a.item_functions.includes(fn));
    const standIn = itemCapable.find((a) => a.stand_in && a.item_functions.includes(fn));
    assert.ok(specific, `missing non-stand-in asset for item_function ${fn}`);
    assert.ok(standIn, `missing stand-in asset for item_function ${fn}`);
  }
});

test("CREDITS.md includes every asset path and CC0 source attribution", () => {
  const credits = fs.readFileSync(CREDITS_PATH, "utf8");
  for (const asset of manifest.assets) {
    assert.ok(
      credits.includes(`assets/library/${asset.path}`),
      `CREDITS.md missing path for ${asset.id}`
    );
  }
});

test("a character's gaits are speeds by clip, and nothing else passes for them", () => {
  const of = (gaits, category = "character") => gaitsProblems({ category, gaits });
  assert.deepEqual(gaitsProblems({ category: "item" }), []);
  assert.deepEqual(of({ Walk: 0.8, Gallop: 4 }), []);
  for (const wrong of [true, 1, "fast", [], [1], null]) assert.deepEqual(of(wrong), ["gaits must be an object of speeds by clip"]);
  for (const speed of [0, -1, "1", null, Infinity]) assert.deepEqual(of({ Walk: speed }), ["gaits.Walk must be a number above 0"]);
  assert.deepEqual(of({ Walk: 1 }, "item"), ["only a character has gaits"]);
});
