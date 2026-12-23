#!/usr/bin/env node
/**
 * Validate assets/library/manifest.v1.json against manifest.v1.schema.json rules,
 * verify every referenced .glb binary exists on disk (and no uncatalogued .glb
 * files sit in models/), and render or check assets/library/CREDITS.md.
 *
 * Usage:
 *   node assets/library/scripts/check_and_credits.mjs            # validate + check CREDITS.md
 *   node assets/library/scripts/check_and_credits.mjs --write    # validate + write CREDITS.md
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const LIB_DIR = path.resolve(SCRIPT_DIR, "..");
const SCHEMA_PATH = path.join(LIB_DIR, "manifest.v1.schema.json");
const MANIFEST_PATH = path.join(LIB_DIR, "manifest.v1.json");
const CREDITS_PATH = path.join(LIB_DIR, "CREDITS.md");
const MODELS_DIR = path.join(LIB_DIR, "models");

const writeMode = process.argv.includes("--write");

const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, "utf8"));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));

const defs = schema.$defs;
const ENUMS = {
  category: new Set(defs.category.enum),
  affordance: new Set(defs.affordance.enum),
  role: new Set(defs.role.enum),
  character_kind: new Set(defs.character_kind.enum),
  setting: new Set(defs.setting.enum),
  item_function: new Set(defs.item_function.enum),
  view: new Set(defs.view.enum),
};

const ROOT_KEYS = new Set(Object.keys(schema.properties));
const ASSET_KEYS = new Set(Object.keys(defs.asset.properties));
const LICENCE_KEYS = new Set(Object.keys(defs.licence.properties));
const SOURCE_KEYS = new Set(Object.keys(defs.source.properties));

const ID_RE = new RegExp(defs.id.pattern);
const PATH_RE = new RegExp(defs.asset.properties.path.pattern);

function walkGlb(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkGlb(full, base, acc);
    } else if (entry.isFile() && entry.name.endsWith(".glb")) {
      acc.push("models/" + path.relative(base, full).split(path.sep).join("/"));
    }
  }
  return acc;
}

function isValidUri(value) {
  if (typeof value !== "string" || value.length === 0) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function checkExtraKeys(obj, allowed, label, errors) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    errors.push(`${label}: expected object`);
    return;
  }
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${label}: unexpected property "${key}"`);
  }
}

function checkUniqueEnumArray(arr, enumSet, fieldName, label, minItems, errors) {
  if (!Array.isArray(arr)) {
    errors.push(`${label}: ${fieldName} must be an array`);
    return;
  }
  if (arr.length < minItems) {
    errors.push(`${label}: ${fieldName} requires at least ${minItems} item(s)`);
  }
  const seen = new Set();
  for (const v of arr) {
    if (enumSet && !enumSet.has(v)) errors.push(`${label}: invalid ${fieldName} value "${v}"`);
    if (typeof v !== "string" || v.trim().length === 0) {
      errors.push(`${label}: ${fieldName} entries must be non-empty strings`);
    }
    if (seen.has(v)) errors.push(`${label}: duplicate ${fieldName} value "${v}"`);
    seen.add(v);
  }
}

function validateManifest() {
  const errors = [];
  checkExtraKeys(manifest, ROOT_KEYS, "manifest", errors);

  if (manifest.version !== "v1") {
    errors.push(`version must be "v1", got ${JSON.stringify(manifest.version)}`);
  }
  checkUniqueEnumArray(manifest.covered_settings, ENUMS.setting, "covered_settings", "manifest", 5, errors);
  const coveredSet = new Set(Array.isArray(manifest.covered_settings) ? manifest.covered_settings : []);

  if (!manifest.setting_fallbacks || typeof manifest.setting_fallbacks !== "object" || Array.isArray(manifest.setting_fallbacks)) {
    errors.push("manifest: setting_fallbacks must be an object");
  } else {
    for (const [from, to] of Object.entries(manifest.setting_fallbacks)) {
      if (!ENUMS.setting.has(from)) errors.push(`unknown setting_fallbacks key: ${from}`);
      if (coveredSet.has(from)) {
        errors.push(`setting "${from}" cannot appear in both covered_settings and setting_fallbacks`);
      }
      if (!coveredSet.has(to)) {
        errors.push(`setting_fallbacks[${from}] = ${to} must target one of covered_settings`);
      }
    }
    for (const s of ENUMS.setting) {
      if (!coveredSet.has(s) && !(s in manifest.setting_fallbacks)) {
        errors.push(`setting "${s}" is neither in covered_settings nor in setting_fallbacks`);
      }
    }
  }

  if (!Array.isArray(manifest.assets) || manifest.assets.length === 0) {
    errors.push("manifest: assets must be a non-empty array");
    return errors;
  }

  const seenIds = new Set();
  const seenPaths = new Set();

  for (const [idx, asset] of manifest.assets.entries()) {
    const label = asset?.id || `assets[${idx}]`;
    checkExtraKeys(asset, ASSET_KEYS, label, errors);

    if (typeof asset.id !== "string" || !ID_RE.test(asset.id)) errors.push(`${label}: invalid id`);
    if (seenIds.has(asset.id)) errors.push(`${label}: duplicate id`);
    seenIds.add(asset.id);

    if (typeof asset.name !== "string" || asset.name.trim().length === 0) {
      errors.push(`${label}: name must be a non-empty string`);
    }
    if (typeof asset.path !== "string" || !PATH_RE.test(asset.path)) {
      errors.push(`${label}: invalid path ${asset.path}`);
    }
    if (seenPaths.has(asset.path)) errors.push(`${label}: duplicate path ${asset.path}`);
    seenPaths.add(asset.path);

    const diskPath = path.join(LIB_DIR, ...(asset.path || "").split("/"));
    if (!fs.existsSync(diskPath)) {
      errors.push(`${label}: missing file on disk ${asset.path}`);
    } else {
      const stat = fs.statSync(diskPath);
      if (stat.size < 12) {
        errors.push(`${label}: ${asset.path} is truncated (${stat.size} bytes)`);
      } else {
        const buf = Buffer.alloc(12);
        const fd = fs.openSync(diskPath, "r");
        fs.readSync(fd, buf, 0, 12, 0);
        fs.closeSync(fd);
        if (buf.toString("ascii", 0, 4) !== "glTF") {
          errors.push(`${label}: ${asset.path} does not start with glTF magic header`);
        }
        const glbVersion = buf.readUInt32LE(4);
        if (glbVersion !== 2) {
          errors.push(`${label}: ${asset.path} expected glTF binary v2, got v${glbVersion}`);
        }
        const declaredLength = buf.readUInt32LE(8);
        if (declaredLength !== stat.size) {
          errors.push(`${label}: ${asset.path} header length ${declaredLength} !== file size ${stat.size}`);
        }
      }
    }

    if (!ENUMS.category.has(asset.category)) {
      errors.push(`${label}: invalid category ${asset.category}`);
    }
    checkUniqueEnumArray(asset.tags, null, "tags", label, 1, errors);
    checkUniqueEnumArray(asset.affordances, ENUMS.affordance, "affordances", label, 0, errors);
    checkUniqueEnumArray(asset.suitable_roles, ENUMS.role, "suitable_roles", label, 0, errors);
    checkUniqueEnumArray(asset.character_kinds, ENUMS.character_kind, "character_kinds", label, 0, errors);
    checkUniqueEnumArray(asset.item_functions, ENUMS.item_function, "item_functions", label, 0, errors);
    checkUniqueEnumArray(asset.settings, ENUMS.setting, "settings", label, 1, errors);
    checkUniqueEnumArray(asset.suitable_views, ENUMS.view, "suitable_views", label, 1, errors);

    if (typeof asset.stand_in !== "boolean") {
      errors.push(`${label}: stand_in must be boolean`);
    }
    if (asset.category === "character") {
      if (!asset.suitable_roles?.length) errors.push(`${label}: character needs suitable_roles`);
      if (!asset.character_kinds?.length) errors.push(`${label}: character needs character_kinds`);
      if (asset.item_functions?.length) errors.push(`${label}: character must have empty item_functions`);
    } else {
      if (asset.suitable_roles?.length) errors.push(`${label}: non-character must have empty suitable_roles`);
      if (asset.character_kinds?.length) errors.push(`${label}: non-character must have empty character_kinds`);
    }
    if (asset.category === "item" && !asset.item_functions?.length) {
      errors.push(`${label}: item needs item_functions`);
    }

    if (asset.gaits !== undefined) {
      if (asset.category !== "character") errors.push(`${label}: only a character has gaits`);
      for (const [clip, speed] of Object.entries(asset.gaits)) {
        if (typeof speed !== "number" || !(speed > 0)) errors.push(`${label}: gaits.${clip} must be a number above 0`);
      }
    }

    checkExtraKeys(asset.licence, LICENCE_KEYS, `${label}.licence`, errors);
    if (
      typeof asset.licence?.name !== "string" ||
      !asset.licence.name.trim() ||
      typeof asset.licence?.spdx !== "string" ||
      !asset.licence.spdx.trim() ||
      !isValidUri(asset.licence?.url)
    ) {
      errors.push(`${label}: incomplete or invalid licence`);
    }

    if (!Array.isArray(asset.sources) || asset.sources.length === 0) {
      errors.push(`${label}: sources must be a non-empty array`);
    } else {
      for (const [sIdx, src] of asset.sources.entries()) {
        checkExtraKeys(src, SOURCE_KEYS, `${label}.sources[${sIdx}]`, errors);
        for (const req of ["title", "creator", "date", "rights_statement"]) {
          if (typeof src[req] !== "string" || src[req].trim().length === 0) {
            errors.push(`${label}.sources[${sIdx}]: missing ${req}`);
          }
        }
        for (const urlField of ["source_url", "download_url", "rights_url"]) {
          if (!isValidUri(src[urlField])) {
            errors.push(`${label}.sources[${sIdx}]: invalid URI in ${urlField}`);
          }
        }
        for (const nullableField of ["collection", "notice"]) {
          if (!(nullableField in src) || (src[nullableField] !== null && typeof src[nullableField] !== "string")) {
            errors.push(`${label}.sources[${sIdx}]: ${nullableField} must be string or null`);
          }
        }
      }
    }

    if (typeof asset.changes !== "string" || asset.changes.trim().length === 0) {
      errors.push(`${label}: missing changes`);
    }
  }

  const diskGlbs = walkGlb(MODELS_DIR);
  for (const rel of diskGlbs) {
    if (!seenPaths.has(rel)) {
      errors.push(`uncatalogued .glb file in models/: ${rel}`);
    }
  }

  return errors;
}

function withPeriod(text) {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function renderCredits() {
  const lines = [
    "# 3D asset library credits",
    "",
    "Generated from [`manifest.v1.json`](manifest.v1.json) by `node assets/library/scripts/check_and_credits.mjs --write`.",
    "Each model in `models/` keeps the licence given with it. Most came from open packs whose creators dedicated them to the public domain, CC0 1.0, and those changed here stay CC0. The animals built in code for Vanahalv are under the Apache License 2.0, as the code is.",
    "A source whose title starts with \"Reference:\" is a photo or a video that a model follows, for its shape or its movement. None of it is copied into the model or this repository.",
    "",
  ];

  for (const asset of manifest.assets) {
    lines.push(`### ${asset.name}`);
    lines.push("");
    lines.push(`assets/library/${asset.path} · ${asset.licence.name} (${asset.licence.url})`);
    lines.push("");
    for (const src of asset.sources) {
      const coll =
        src.collection && !src.title.startsWith(src.collection)
          ? ` ${withPeriod(src.collection)}`
          : "";
      lines.push(`- ${src.title}, ${src.creator}, ${src.date}.${coll}`);
      lines.push(`- [Source](${src.source_url}) · ${src.rights_statement} (${src.rights_url}).`);
      if (src.notice) {
        lines.push(`- Additional credit or notice: ${withPeriod(src.notice)}`);
      }
    }
    lines.push(`- Changes: ${withPeriod(asset.changes)}`);
    lines.push("");
  }

  return lines.join("\n");
}

const errors = validateManifest();
if (errors.length > 0) {
  console.error(`Manifest validation failed (${errors.length} error(s)):`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

const rendered = renderCredits();
if (writeMode) {
  fs.writeFileSync(CREDITS_PATH, rendered, "utf8");
  console.log(`Validated ${manifest.assets.length} assets and wrote ${path.relative(process.cwd(), CREDITS_PATH)}.`);
} else {
  if (!fs.existsSync(CREDITS_PATH)) {
    console.error("CREDITS.md is missing. Run with --write to generate it.");
    process.exit(1);
  }
  const existing = fs.readFileSync(CREDITS_PATH, "utf8").replace(/\r\n/g, "\n");
  if (existing !== rendered) {
    console.error("CREDITS.md is out of sync with manifest.v1.json. Run with --write to regenerate.");
    process.exit(1);
  }
  console.log(`OK: ${manifest.assets.length} assets valid and CREDITS.md is up to date.`);
}
