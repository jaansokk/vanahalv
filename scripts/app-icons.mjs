// Draws the installed app's icons from assets/app/icon.svg, the logotype's first pair, VΛ:
//   CHROME=/path/to/chrome node scripts/app-icons.mjs
// Any Chromium will do. Only this script needs one; the build takes the pictures as they are.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const chrome = process.env.CHROME;
if (!chrome) throw new Error("Name a Chromium to draw with, as CHROME=/path/to/chrome.");
const folder = fileURLToPath(new URL("../assets/app/", import.meta.url));
const drawn = readFileSync(join(folder, "icon.svg"), "utf8");
const letters = /<g class="pair">[\s\S]*<\/g>/.exec(drawn)?.[0];
if (!letters) throw new Error("icon.svg has no letters.");

/** How wide the letters are and where their middle is, in the font's units, as icon.svg has them. */
const PAIR = { width: 1432, x: 736, y: -355 };
const GROUND = "#050912";

/** The letters in the middle of a square that is `share` of them wide, on a ground that fills it: a phone cuts the corners itself. */
function filled(share) {
  const side = PAIR.width / share;
  const [x, y] = [PAIR.x - side / 2, PAIR.y - side / 2];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${side} ${side}"><style>.pair { fill: #f2ece2; stroke: #f2ece2; stroke-width: 14; stroke-linejoin: round }</style><rect x="${x}" y="${y}" width="${side}" height="${side}" fill="${GROUND}"/>${letters}</svg>`;
}

const ICONS = [
  ["icon-192.png", 192, drawn],
  ["icon-512.png", 512, drawn],
  // Android may cut it to a circle of 80% of its side, which the letters have to fit in.
  ["icon-maskable-512.png", 512, filled(0.6)],
  ["apple-touch-icon.png", 180, filled(0.7)],
];

const work = mkdtempSync(join(tmpdir(), "vanahalv-icons-"));
try {
  for (const [name, size, svg] of ICONS) {
    const page = join(work, "icon.html");
    writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    execFileSync(chrome, ["--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000", `--window-size=${size},${size}`, `--screenshot=${join(folder, name)}`, `file://${page}`], { stdio: "ignore" });
    console.log(name);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
