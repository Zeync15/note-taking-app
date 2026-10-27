// Build the app icon (the navy journal cover with the signature) as an SVG
// favicon plus the PNGs iOS "Add to Home Screen" and the manifest need.
// Run with: pnpm gen:icons
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sig = readFileSync(resolve(root, "public/assets/covers/ze-yen-signature.png")).toString("base64");
const meta = await sharp(resolve(root, "public/assets/covers/ze-yen-signature.png")).metadata();

// Same seeded speckles as the cover, scaled to a 512 square.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
let specks = "";
for (let i = 0; i < 150; i++) {
  const gold = rnd() < 0.42, big = rnd() < 0.18;
  const w = ((big ? 2.6 : 1.4) + rnd() * 1.4) * 2.4;
  const x = (4 + rnd() * 94) * 5.12, y = (1 + rnd() * 97.5) * 5.12;
  const h = w * (0.6 + rnd() * 0.6);
  const round = rnd() < 0.5 ? 1 : w / 2;
  const rot = Math.round(rnd() * 180);
  const op = (0.65 + rnd() * 0.35).toFixed(2);
  specks += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${round.toFixed(1)}" fill="${gold ? "#C9A85A" : "#8FD3E8"}" opacity="${op}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
}
const sw = 330, sh = Math.round((sw * meta.height) / meta.width);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#2A2C49"/>${specks}
<rect x="404" y="0" width="24" height="512" fill="#171829"/>
<image x="${(512 - sw) / 2 - 20}" y="${(512 - sh) / 2}" width="${sw}" height="${sh}" xlink:href="data:image/png;base64,${sig}"/>
</svg>`;
writeFileSync(resolve(root, "public/favicon.svg"), svg);

for (const { file, size } of [
  { file: "apple-touch-icon.png", size: 180 },
  { file: "icon-192.png", size: 192 },
  { file: "icon-512.png", size: 512 },
]) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(resolve(root, "public", file));
  console.log(`wrote public/${file} (${size}x${size})`);
}
