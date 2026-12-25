// Draws an animal as a sheet of pictures, to see its shape, a clip's moments, or how it looks in the game.
// It opens no window: Chrome draws it unseen. Set CHROME to the browser's path if it isn't found.
//
//   node scripts/animals/sheet.mjs hare --out hare.png                      its shape from every side
//   node scripts/animals/sheet.mjs hare --clip Run --out run.png            twelve moments of a clip
//   node scripts/animals/sheet.mjs hare --clip Run --speed 5 --out run.png  the same, over marked ground that goes by
//   node scripts/animals/sheet.mjs hare --game --out game.png               as the game shows it, in both views
//   node scripts/animals/sheet.mjs hare bear fox --together --out all.png   several side by side
//
// An animal is a name in the library or a path to a .glb. `--height` sets its height in metres, by default
// the one the game gives it. More: --view side|front|back|top|quarter|iso|side-game, --frames 12, --from 0 --to 1,
// --look own|muted|guide|black, --time sunset|night|daytime|…, --yaw 30, --zoom 2, --elli, --cell 360x300, --columns 4.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { build } from "esbuild";

const LIBRARY = fileURLToPath(new URL("../../assets/library/models/characters/", import.meta.url));
const CASTING = fileURLToPath(new URL("../../src/lib/casting.ts", import.meta.url));
const CHROME = process.env.CHROME ?? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

const text = { type: "string" };
const flag = { type: "boolean", default: false };
const { values: o, positionals: names } = parseArgs({
  allowPositionals: true,
  options: { out: text, height: text, clip: text, frames: { ...text, default: "12" }, from: { ...text, default: "0" }, to: { ...text, default: "1" }, view: text, look: text, time: text, yaw: text, speed: text, zoom: { ...text, default: "1" }, cell: text, columns: text, game: flag, together: flag, elli: flag },
});
if (!names.length || !o.out) throw new Error("Say which animal, and --out file.png");
if (!CHROME) throw new Error("Chrome wasn't found: set CHROME to its path");

const heights = readFileSync(CASTING, "utf8");
const models = names.map((name) => {
  const path = existsSync(name) ? name : `${LIBRARY}animal_${name}.glb`;
  const id = path.split("/").pop().replace(/\.glb$/, "");
  const own = new RegExp(`\\b${id}: ([\\d.]+)`).exec(heights)?.[1];
  return { name: id.replace(/^animal_/, ""), data: readFileSync(path).toString("base64"), height: o.height ? Number(o.height) : own ? Number(own) : null };
});
const yaw = Number(o.yaw ?? 0);
const extra = { ...(o.time ? { time: o.time } : {}), elli: o.elli };
let cells;
let size = [360, 300];
let columns = 4;
if (o.clip) {
  const [n, from, to] = [Number(o.frames), Number(o.from), Number(o.to)];
  const speed = o.speed ? Number(o.speed) : undefined;
  cells = Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - (to === 1 && from === 0 ? 0 : 1))).map((at) => ({
    label: `${o.clip} ${Math.round(at * 100)}%`, model: 0, clip: o.clip, at, view: o.view ?? "side", look: o.look ?? "own", yaw, speed, ...(speed ? { marks: (models[0].height ?? 1) / 4 } : {}), ...extra,
  }));
} else if (o.game) {
  const TIMES = o.time ? [o.time] : ["daytime", "sunset", "night"];
  cells = ["iso", "side-game"].flatMap((view) => TIMES.flatMap((time) => models.map((m, model) => ({ label: `${m.name}, ${view === "iso" ? "isometric" : "side"}, ${time}`, model, view, time, look: o.look ?? "muted", yaw: o.yaw ? yaw : view === "iso" ? 60 : 90, elli: true }))));
  columns = TIMES.length * models.length;
  size = [420, 340];
} else if (o.together) {
  cells = models.flatMap((m, model) => [{ label: `${m.name}, ${m.height ?? "its own"} m`, model, view: o.view ?? "side", look: o.look ?? "own", yaw, ...extra }]);
} else {
  const look = o.look ?? "own";
  cells = models.flatMap((m, model) => [
    ...["side", "quarter", "front", "back", "top"].map((view) => ({ label: `${m.name}, ${view}`, model, view, look, yaw, ...extra })),
    { label: `${m.name}, outline`, model, view: "side", look: "black", yaw },
    { label: `${m.name}, outline from the front`, model, view: "front", look: "black", yaw },
    { label: `${m.name}, beside Elli`, model, view: "side", look, yaw, elli: true },
  ]);
}
if (o.cell) size = o.cell.split("x").map(Number);
if (o.columns) columns = Number(o.columns);
columns = Math.min(columns, cells.length);

const dir = mkdtempSync(join(tmpdir(), "animal-sheet-"));
try {
  const page = await build({ entryPoints: [fileURLToPath(new URL("./sheet.page.ts", import.meta.url))], bundle: true, write: false, format: "esm", target: "es2022", logLevel: "error" });
  const spec = JSON.stringify({ cells, models: models.map(({ data, height }) => ({ data, height })), size, columns, zoom: Number(o.zoom) });
  writeFileSync(join(dir, "index.html"), `<!doctype html><style>html,body{margin:0;background:#222}canvas{display:block}</style><body><script>window.SPEC=${spec}</script><script type="module">${page.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>`);
  const [w, h] = [size[0] * columns, size[1] * Math.ceil(cells.length / columns)];
  const out = resolve(o.out);
  rmSync(out, { force: true });
  const args = ["--headless=new", `--user-data-dir=${join(dir, "profile")}`, "--no-first-run", "--hide-scrollbars", "--use-angle=metal", "--enable-unsafe-swiftshader", `--window-size=${w},${h}`, "--virtual-time-budget=20000", "--enable-logging=stderr", `--screenshot=${out}`, pathToFileURL(join(dir, "index.html")).href];
  let log = "";
  try {
    log = execFileSync(CHROME, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 90000 });
  } catch (e) {
    log = `${e.stdout ?? ""}${e.stderr ?? ""}`;
    if (!existsSync(out)) throw new Error(`Chrome drew nothing: ${log.slice(-1500)}`);
  }
  console.log(`${out}: ${cells.length} pictures, ${w} × ${h}`);
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
