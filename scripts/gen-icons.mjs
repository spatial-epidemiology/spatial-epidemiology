import { readFile, writeFile, mkdir } from "node:fs/promises";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const SVG = "assets/logo.svg";
const OUT = "assets/icons";
const BG = "#0e7c86";
const DENSITY = 512;

async function main() {
  await mkdir(OUT, { recursive: true });
  const svg = await readFile(SVG);

  // Standard icons (the logo carries its own rounded background).
  await sharp(svg, { density: DENSITY }).resize(192, 192).png().toFile(`${OUT}/icon-192.png`);
  await sharp(svg, { density: DENSITY }).resize(512, 512).png().toFile(`${OUT}/icon-512.png`);

  // Maskable: full-bleed solid square so platform masks never reveal transparency.
  const maskLogo = await sharp(svg, { density: DENSITY }).resize(410, 410).png().toBuffer();
  await sharp({ create: { width: 512, height: 512, channels: 4, background: BG } })
    .composite([{ input: maskLogo, gravity: "center" }])
    .png()
    .toFile(`${OUT}/maskable-512.png`);

  // Apple touch icon: opaque background (iOS does not honor transparency).
  const appleLogo = await sharp(svg, { density: DENSITY }).resize(152, 152).png().toBuffer();
  await sharp({ create: { width: 180, height: 180, channels: 4, background: BG } })
    .composite([{ input: appleLogo, gravity: "center" }])
    .png()
    .toFile(`${OUT}/apple-touch-icon.png`);

  // favicon.ico (16/32/48) at project root.
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(
    sizes.map((s) => sharp(svg, { density: DENSITY }).resize(s, s).png().toBuffer())
  );
  const ico = await pngToIco(pngs);
  await writeFile("favicon.ico", ico);

  console.log("Icons generated: icon-192, icon-512, maskable-512, apple-touch-icon, favicon.ico");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
