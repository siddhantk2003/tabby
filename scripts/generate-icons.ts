/**
 * Regenerates the app icons from lib/logo-svg.ts.
 *   node --experimental-strip-types scripts/generate-icons.ts
 * Writes public/icons/*.png, public/icons/favicon.svg and public/splash/*.png. Commit the results.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { IPHONE_SPLASHES, iconSvg, splashFile, splashSvg } from "../lib/logo-svg.ts";

mkdirSync("public/icons", { recursive: true });
mkdirSync("public/splash", { recursive: true });

const png = (svg: string, size: number, file: string) =>
  sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

// "any" icons: rounded tile, big detailed coin (85% of the tile, as in the design).
await png(iconSvg({ variant: "icon", shape: "rounded", glyph: 0.85 }), 192, "public/icons/192.png");
await png(iconSvg({ variant: "icon", shape: "rounded", glyph: 0.85 }), 512, "public/icons/512.png");
// Maskable (Android crops to a circle/squircle): full-bleed tile, coin inside the 80% safe zone.
await png(iconSvg({ variant: "icon", shape: "square", glyph: 0.66 }), 512, "public/icons/maskable-512.png");
// iOS home screen: full bleed (iOS rounds it), slightly smaller coin.
await png(iconSvg({ variant: "icon", shape: "square", glyph: 0.78 }), 180, "public/icons/apple-touch-icon.png");
// Browser tab: the simplified mark, which stays readable at 16-32px.
writeFileSync("public/icons/favicon.svg", iconSvg({ variant: "small", shape: "rounded", glyph: 0.86 }));

// iPhone launch screens (iOS has no automatic splash for web apps).
for (const s of IPHONE_SPLASHES) {
  const w = s.w * s.dpr;
  const h = s.h * s.dpr;
  await sharp(Buffer.from(splashSvg(w, h))).png({ compressionLevel: 9, palette: true }).toFile(`public${splashFile(s)}`);
}

console.log("icons written");
