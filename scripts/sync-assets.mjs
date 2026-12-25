// Puts the figures from content/ into public/content/<book-slug>/ so Next.js can
// serve them. Each SVG is written twice, name.svg for the light theme and
// name.dark.svg for the dark one; see figure-colors.mjs. Only new or changed
// files are written, and figures that no longer exist are removed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recolor } from "./figure-colors.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const books = JSON.parse(fs.readFileSync(path.join(here, "../lib/books.json"), "utf8"));
const contentRoot = path.resolve(here, "../content");
const publicRoot = path.resolve(here, "../public/content");
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"]);

let written = 0;
let same = 0;
function put(file, data) {
  if (fs.existsSync(file) && fs.readFileSync(file).equals(data)) return void same++;
  fs.writeFileSync(file, data);
  written++;
}

for (const book of books) {
  const src = path.join(contentRoot, book.folder);
  const dest = path.join(publicRoot, book.slug);
  fs.mkdirSync(dest, { recursive: true });
  const keep = new Set();
  for (const name of fs.readdirSync(src)) {
    if (name.startsWith("._") || !IMAGE_EXT.has(path.extname(name).toLowerCase())) continue;
    const data = fs.readFileSync(path.join(src, name));
    const files = name.toLowerCase().endsWith(".svg")
      ? { [name]: Buffer.from(recolor(data.toString("utf8"), "light")), [name.replace(/\.svg$/i, ".dark.svg")]: Buffer.from(recolor(data.toString("utf8"), "dark")) }
      : { [name]: data };
    for (const [to, bytes] of Object.entries(files)) {
      keep.add(to);
      put(path.join(dest, to), bytes);
    }
  }
  for (const name of fs.readdirSync(dest)) if (!keep.has(name)) fs.rmSync(path.join(dest, name));
}
console.log(`sync-assets: ${written} written, ${same} up to date`);
