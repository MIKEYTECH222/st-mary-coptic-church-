import { cp, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const destination = path.join(process.cwd(), "public");
const excluded = new Set([".git", ".github", "BACKUP", "nextjs", "node_modules", ".next"]);
const allowedExtensions = new Set([
  ".html", ".js", ".css", ".json", ".png", ".jpg", ".jpeg", ".webp",
  ".svg", ".ico", ".woff", ".woff2", ".ttf", ".mp3", ".mp4", ".webm"
]);
const allowedRootFiles = new Set(["manifest.json", "sw.js", "app-icon.svg"]);

async function copyWebAssets(source, target) {
  await mkdir(target, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      // Only ship browser assets and Bible content, never SQL dumps or server functions.
      if (entry.name === "bible-data") await cp(from, to, { recursive: true, force: true });
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (allowedExtensions.has(ext) || allowedRootFiles.has(entry.name)) {
      await cp(from, to, { force: true });
    }
  }
}

await mkdir(destination, { recursive: true });
await copyWebAssets(root, destination);
console.log("Copied existing church website pages, scripts, styles, PWA files and Bible data into Next.js public/.");
