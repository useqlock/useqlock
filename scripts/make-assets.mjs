#!/usr/bin/env node
// Placeholder brand art drawn here (no third-party art): the mark (white on transparent, used as a CSS mask), the favicon
// set and the share image. The owner's files replace them through scripts/apply-owner-assets.mjs; once that has run, do not
// run this script again (it would overwrite the owner's mark). Applied on 13 Dec 2026: do not run.
//   node scripts/make-assets.mjs
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const p = (x) => fileURLToPath(new URL(x, root));
mkdirSync(p("public/brand"), { recursive: true });

// The mark: a Q whose tail is the stroke of a tick (a signed address), no padlock (QLOCK locks nothing).
const mark = (fg, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  ${bg ? `<rect width="256" height="256" rx="56" fill="${bg}"/>` : ""}
  <path d="M198 146A74 74 0 1 0 146 198" fill="none" stroke="${fg}" stroke-width="28" stroke-linecap="round"/>
  <path d="M94 128l26 26 50 -50" fill="none" stroke="${fg}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M176 176l38 38" stroke="${fg}" stroke-width="28" stroke-linecap="round"/>
</svg>`;

await sharp(Buffer.from(mark("#ffffff"))).resize(256, 256).webp({ quality: 95 }).toFile(p("public/brand/mark.webp"));
const tile = Buffer.from(mark("#050605", "#ccff00"));
await sharp(tile).resize(192, 192).png().toFile(p("src/app/icon.png"));
await sharp(tile).resize(180, 180).png().toFile(p("src/app/apple-icon.png"));

// favicon.ico: one 48x48 RGBA PNG inside an ICO container.
const png48 = await sharp(tile).resize(48, 48).ensureAlpha().png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt8(0, 8);
head.writeUInt8(0, 9);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png48.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync(p("src/app/favicon.ico"), Buffer.concat([head, png48]));

// Share image 1200x630: wordmark, slogan and what it is, as drawn text (no handle, address or number about anyone).
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#000"/>
  <rect x="0" y="0" width="1200" height="430" fill="#ccff00"/>
  <g transform="translate(80 64) scale(.25)">${mark("#000").replace(/<\/?svg[^>]*>/g, "")}</g>
  <text x="156" y="110" font-family="Inter, Helvetica, Arial, sans-serif" font-size="40" font-weight="800" fill="#000">QLOCK</text>
  <text x="80" y="245" font-family="Inter, Helvetica, Arial, sans-serif" font-size="66" font-weight="800" fill="#000">Fake accounts post fake</text>
  <text x="80" y="320" font-family="Inter, Helvetica, Arial, sans-serif" font-size="66" font-weight="800" fill="#000">contract addresses every day.</text>
  <text x="80" y="515" font-family="Inter, Helvetica, Arial, sans-serif" font-size="30" font-weight="600" fill="#f4f6ef">A signed contract-address registry on Robinhood Chain.</text>
  <text x="80" y="562" font-family="Inter, Helvetica, Arial, sans-serif" font-size="26" fill="#f4f6ef" fill-opacity=".65">Paste a CA and an X handle: signed, revoked or not signed. It locks nothing.</text>
</svg>`;
await sharp(Buffer.from(og)).jpeg({ quality: 88 }).toFile(p("src/app/opengraph-image.jpg"));
console.log("assets written");
