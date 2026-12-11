import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const target = join(root, "_site");
const url = process.env.GABINETE_SUPABASE_URL ?? "";
const key = process.env.GABINETE_SUPABASE_PUBLISHABLE_KEY ?? "";
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
  throw new Error("Configure the Supabase URL and its publishable key in the GitHub repository variables.");
}
await mkdir(target, { recursive: true });
if ((await readdir(target)).length) {
  throw new Error("The Pages output must be built in a clean _site directory.");
}
const files = [
  "index.html", "novidades-nauctis.html", "assets/burocrata-estrellado.png",
  "assets/nauctis/precon-terrors-of-the-abyss.jpg", "assets/nauctis/vazamento-1.jpg",
  "assets/nauctis/vazamento-2.jpg", "assets/nauctis/vazamento-3.jpg",
  "assets/nauctis/vazamento-4.jpg", "assets/nauctis/xeketh.jpg",
  "assets/nauctis/ethereal-forager.jpg", "assets/nauctis/serpent-of-yawning-depths.jpg",
  "assets/nauctis/lista-1-criaturas.jpg", "assets/nauctis/lista-2-magicas.jpg", "assets/nauctis/lista-3-terrenos.jpg",
  "css/site.css", "css/artigo.css",
  "js/data.js", "js/backend.js", "js/app.js",
];
for (const file of files) {
  const output = join(target, file);
  await mkdir(dirname(output), { recursive: true });
  await copyFile(join(root, file), output);
}
await writeFile(join(target, "js/app-config.js"),
  "window.GabineteConfig = Object.freeze(" + JSON.stringify({ supabaseUrl: url, supabaseKey: key }) + ");\n");
