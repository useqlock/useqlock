#!/usr/bin/env node
// Rendered artwork for the 13 Dec redesign: the two faces of the hero seal (dark green metal, embossed with SVG lighting,
// the front carries the owner's mark), four 3D icons for the flow cards and the share image. Run after
// scripts/apply-owner-assets.mjs (it reads public/brand/mark.webp, the owner's mark as a white mask). The mark is the owner's
// choice; the copy keeps saying QLOCK locks nothing.
//   node scripts/make-visuals.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const p = (x) => fileURLToPath(new URL(x, root));
mkdirSync(p("public/art"), { recursive: true });

// The owner's mark (square, white on transparent) recoloured and embedded as a data URI image.
const maskRaw = await sharp(p("public/brand/mark.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
async function markImage(hex, x, y, size) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const d = Buffer.from(maskRaw.data);
  for (let i = 0; i < d.length; i += 4) [d[i], d[i + 1], d[i + 2]] = [r, g, b];
  const png = await sharp(d, { raw: maskRaw.info }).resize(size, size).png().toBuffer();
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:image/png;base64,${png.toString("base64")}"/>`;
}

/**
 * Metal: a height map (white shapes on black, blurred) lit by a distant light (specular + diffuse), multiplied over a
 * dark green base with a fine brushed grain.
 */
const metal = ({ size, base, relief, lightAz = 225, lightEl = 38, spec = 1.5, clip }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="base" cx="38%" cy="30%" r="80%">${base}</radialGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9 0.012" numOctaves="2" seed="7" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/>
    </filter>
    <filter id="emboss" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="${size / 260}" result="h"/>
      <feSpecularLighting in="h" surfaceScale="${size / 90}" specularConstant="${spec}" specularExponent="22" lighting-color="#d9ffd0" result="s">
        <feDistantLight azimuth="${lightAz}" elevation="${lightEl}"/>
      </feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
      <feDiffuseLighting in="h" surfaceScale="${size / 90}" diffuseConstant="1" lighting-color="#ffffff" result="d">
        <feDistantLight azimuth="${lightAz}" elevation="${lightEl}"/>
      </feDiffuseLighting>
      <feComposite in="d" in2="SourceAlpha" operator="in" result="d2"/>
      <feBlend in="d2" in2="SourceGraphic" mode="multiply" result="m"/>
      <feComposite in="s2" in2="m" operator="arithmetic" k2="0.85" k3="1"/>
    </filter>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#eaffe0" stop-opacity=".16"/><stop offset=".38" stop-color="#eaffe0" stop-opacity=".03"/>
      <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/>
    </linearGradient>
    <clipPath id="clip">${clip}</clipPath>
  </defs>
  <g clip-path="url(#clip)">
    <rect width="${size}" height="${size}" fill="url(#base)"/>
    <rect width="${size}" height="${size}" filter="url(#grain)"/>
    <g filter="url(#emboss)">${relief}</g>
    <rect width="${size}" height="${size}" fill="url(#sheen)"/>
  </g>
</svg>`;

// ---- Seal faces (1024 px, round) ----
const S = 1024;
const C = S / 2;
const sealBase = `<stop offset="0" stop-color="#2f6a3a"/><stop offset=".45" stop-color="#143a1f"/><stop offset="1" stop-color="#05140a"/>`;
// Text around a ring, one glyph per rotated <text> (the renderer has no textPath).
const ringText = (txt, r, size) =>
  [...txt]
    .map((ch, i) => {
      const deg = (i / txt.length) * 360 - 90;
      const a = (deg * Math.PI) / 180;
      return `<text x="${(C + r * Math.cos(a)).toFixed(1)}" y="${(C + r * Math.sin(a)).toFixed(1)}" transform="rotate(${(deg + 90).toFixed(2)} ${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)})" text-anchor="middle" dominant-baseline="central" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${size}" fill="#2a5a33">${ch === " " ? "" : ch}</text>`;
    })
    .join("");
const ticks = (r1, r2, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `<line x1="${C + r1 * Math.cos(a)}" y1="${C + r1 * Math.sin(a)}" x2="${C + r2 * Math.cos(a)}" y2="${C + r2 * Math.sin(a)}" stroke="#1d4527" stroke-width="5" stroke-linecap="round"/>`;
  }).join("");
// Relief shapes: drawn in a dark tone (they take the base colour through the multiply), their alpha is the height.
const faceRelief = (center) => `
  <circle cx="${C}" cy="${C}" r="${C - 6}" fill="none" stroke="#2a5a33" stroke-width="34"/>
  <circle cx="${C}" cy="${C}" r="${C - 64}" fill="none" stroke="#24502d" stroke-width="7"/>
  ${ringText("SIGNED CONTRACT ADDRESS · QLOCK · ROBINHOOD CHAIN · ", C - 112, 40)}
  <circle cx="${C}" cy="${C}" r="${C - 160}" fill="none" stroke="#24502d" stroke-width="7"/>
  ${ticks(C - 182, C - 200, 72)}
  ${center}`;
const front = metal({
  size: S,
  base: sealBase,
  clip: `<circle cx="${C}" cy="${C}" r="${C}"/>`,
  relief: faceRelief(await markImage("#2c6637", C - 205, C - 205, 410)),
});
const back = metal({
  size: S,
  base: sealBase,
  lightAz: 300,
  clip: `<circle cx="${C}" cy="${C}" r="${C}"/>`,
  relief: faceRelief(`<text x="${C}" y="${C + 62}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="210" letter-spacing="-6" fill="#2c6637">CA</text>
    <path d="M${C - 150} ${C + 120} c 60 -30 110 30 170 0 s 90 -20 130 -6" fill="none" stroke="#2c6637" stroke-width="16" stroke-linecap="round"/>`),
});
await sharp(Buffer.from(front)).webp({ quality: 88 }).toFile(p("public/art/seal-front.webp"));
await sharp(Buffer.from(back)).webp({ quality: 88 }).toFile(p("public/art/seal-back.webp"));

// ---- Flow icons (512 px, rounded tiles / shapes) ----
const I = 512;
const iconBase = `<stop offset="0" stop-color="#3c7f47"/><stop offset=".5" stop-color="#18452a"/><stop offset="1" stop-color="#061a0d"/>`;
const tile = `<rect x="16" y="16" width="480" height="480" rx="118"/>`;
const tileRim = `<rect x="24" y="24" width="464" height="464" rx="110" fill="none" stroke="#2f6a3a" stroke-width="18"/>`;
const g = (d) => `<g fill="none" stroke="#2f6a3a" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
const icons = {
  // Register signer: a wallet key card with a handle "@".
  "icon-signer": { clip: tile, relief: `${tileRim}${g(`<rect x="120" y="150" width="272" height="212" rx="40"/><path d="M120 214h272"/><circle cx="330" cy="288" r="20"/>`)}<text x="196" y="318" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="110" fill="#2f6a3a">@</text>` },
  // Post proof on X: a post card with text lines and a tick seal.
  "icon-post": { clip: tile, relief: `${tileRim}${g(`<rect x="112" y="120" width="288" height="272" rx="40"/><circle cx="170" cy="182" r="24"/><path d="M216 172h120M216 200h70M150 262h210M150 306h150"/>`)}` },
  // Announce CA: a stamp seal with a tick (announce = the signer stamps its address).
  "icon-announce": {
    clip: `<circle cx="256" cy="256" r="240"/>`,
    relief: `<circle cx="256" cy="256" r="226" fill="none" stroke="#2f6a3a" stroke-width="20"/>${ticks.toString() && ""}${g(`<circle cx="256" cy="256" r="150"/><path d="M190 258l46 46 92 -96"/>`)}`,
  },
  // Anyone checks: a magnifier over an address bar.
  "icon-check": { clip: tile, relief: `${tileRim}${g(`<rect x="96" y="150" width="250" height="70" rx="35"/><circle cx="300" cy="300" r="76"/><path d="M356 356l58 58"/><path d="M270 300l22 22 40 -42"/>`)}` },
};
for (const [name, { clip, relief }] of Object.entries(icons)) {
  await sharp(Buffer.from(metal({ size: I, base: iconBase, clip, relief, spec: 1.8 }))).resize(256, 256).webp({ quality: 90 }).toFile(p(`public/art/${name}.webp`));
}

// ---- Fluid backgrounds (quote slider, CTA band): displaced noise mapped onto a black-to-green ramp ----
const fluid = (seed, freq) => `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1300">
<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}" result="n"/>
 <feDisplacementMap in="n" in2="n" scale="260" xChannelSelector="R" yChannelSelector="G" result="d"/>
 <feColorMatrix in="d" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="g"/>
 <feComponentTransfer in="g">
  <feFuncR type="table" tableValues="0.0 0.01 0.02 0.05 0.30 0.80"/>
  <feFuncG type="table" tableValues="0.01 0.04 0.12 0.30 0.72 1.0"/>
  <feFuncB type="table" tableValues="0.01 0.02 0.04 0.06 0.12 0.30"/>
 </feComponentTransfer>
</filter>
<rect width="2000" height="1300" filter="url(#f)"/>
</svg>`;
for (const [name, seed, freq] of [["fluid-a", 3, "0.0018 0.0045"], ["fluid-b", 11, "0.0025 0.0012"]]) {
  await sharp(Buffer.from(fluid(seed, freq))).extract({ left: 200, top: 200, width: 1600, height: 900 }).webp({ quality: 80 }).toFile(p(`public/art/${name}.webp`));
}

// ---- Chip (security section): stacked dark tiles, the owner's mark embossed in the die ----
const chipRelief = `
  <rect x="40" y="40" width="944" height="944" rx="120" fill="none" stroke="#1d3a24" stroke-width="40"/>
  <rect x="150" y="150" width="724" height="724" rx="90" fill="none" stroke="#21462a" stroke-width="30"/>
  <rect x="262" y="262" width="500" height="500" rx="70" fill="#1d3a24"/>
  ${await markImage("#2c6637", 382, 372, 260)}`;
await sharp(Buffer.from(metal({ size: 1024, base: `<stop offset="0" stop-color="#26302a"/><stop offset=".55" stop-color="#121714"/><stop offset="1" stop-color="#070908"/>`, clip: `<rect x="20" y="20" width="984" height="984" rx="130"/>`, relief: chipRelief, spec: 1.2 })))
  .resize(720, 720)
  .webp({ quality: 88 })
  .toFile(p("public/art/chip.webp"));

// ---- Share image 1200x630: near-black, scanlines, the seal right, white headline with the green word ----
const seal = await sharp(p("public/art/seal-front.webp")).resize(500, 500).png().toBuffer();
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <radialGradient id="glow" cx="78%" cy="52%" r="55%"><stop offset="0" stop-color="#0f3a19"/><stop offset="1" stop-color="#030403"/></radialGradient>
    <linearGradient id="w" x1="0" x2="1" y1="0" y2=".3"><stop offset="0" stop-color="#00c805"/><stop offset=".55" stop-color="#9dff2a"/><stop offset="1" stop-color="#ccff00"/></linearGradient>
    <pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#ffffff" fill-opacity=".035"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect width="1200" height="630" fill="url(#scan)"/>
  ${await markImage("#ccff00", 66, 62, 52)}
  <text x="124" y="102" font-family="Helvetica, Arial, sans-serif" font-size="32" font-weight="800" fill="#ffffff">QLOCK</text>
  <text x="72" y="268" font-family="Helvetica, Arial, sans-serif" font-size="64" fill="#f5f7f2" letter-spacing="-2">Contract addresses,</text>
  <text x="72" y="344" font-family="Helvetica, Arial, sans-serif" font-size="64" fill="#f5f7f2" letter-spacing="-2"><tspan fill="url(#w)">signed</tspan> at the source.</text>
  <text x="72" y="470" font-family="Helvetica, Arial, sans-serif" font-size="25" fill="#b3b9b1">A signed contract-address registry on Robinhood Chain.</text>
  <text x="72" y="508" font-family="Helvetica, Arial, sans-serif" font-size="25" fill="#b3b9b1">Paste a CA and an X handle. It locks nothing.</text>
</svg>`;
await sharp(Buffer.from(ogSvg))
  .composite([{ input: seal, left: 690, top: 70 }])
  .jpeg({ quality: 88 })
  .toFile(p("src/app/opengraph-image.jpg"));
console.log("visuals written");
