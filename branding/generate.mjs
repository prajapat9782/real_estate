// Makes every app icon size from branding/propzy-icon.svg (and propzy-monochrome.svg).
// Run from the repo root:  node branding/generate.mjs   (uses sharp from backend/node_modules)
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire(join(root, 'backend/package.json'))('sharp');

const master = readFileSync(join(root, 'branding/propzy-icon.svg'), 'utf8');
const mono = readFileSync(join(root, 'branding/propzy-monochrome.svg'));
const MARK_TRANSFORM = 'translate(512 512) scale(1.08) translate(-512 -505)';
// Android adaptive foreground: the launcher crops to the middle 2/3 and masks it, so the mark is smaller
const foreground = Buffer.from(
  master
    .replace(MARK_TRANSFORM, 'translate(512 512) scale(0.74) translate(-512 -505)')
    .replace(/<rect id="background"[^>]*\/>\s*<rect[^>]*fill="url\(#glow\)"\/>/, ''),
);
const background = Buffer.from(master.replace(/<g id="mark"[\s\S]*<\/g>\s*<\/svg>/, '</svg>'));
const full = Buffer.from(master);

const out = (p) => {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  return f;
};
const shape = (n, kind) =>
  Buffer.from(
    kind === 'circle'
      ? `<svg width="${n}" height="${n}"><circle cx="${n / 2}" cy="${n / 2}" r="${n / 2}" fill="#fff"/></svg>`
      : `<svg width="${n}" height="${n}"><rect width="${n}" height="${n}" rx="${Math.round(n * 0.225)}" fill="#fff"/></svg>`,
  );
const png = (svg, n) => sharp(svg, { density: 300 }).resize(n, n).png();
const masked = async (n, kind) =>
  sharp(await png(full, n).toBuffer()).composite([{ input: shape(n, kind), blend: 'dest-in' }]).png();

// ---------- Android
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  const res = `mobile/android/app/src/main/res/mipmap-${d}`;
  await (await masked(48 * k, 'rounded')).toFile(out(`${res}/ic_launcher.png`));
  await (await masked(48 * k, 'circle')).toFile(out(`${res}/ic_launcher_round.png`));
  await png(foreground, 108 * k).toFile(out(`${res}/ic_launcher_foreground.png`));
  await png(background, 108 * k).toFile(out(`${res}/ic_launcher_background.png`));
  await png(mono, 108 * k).toFile(out(`${res}/ic_launcher_monochrome.png`));
}
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
writeFileSync(out('mobile/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
writeFileSync(out('mobile/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);

// ---------- iOS (square, no transparency: iOS rounds the corners itself)
const iosDir = 'mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset';
const contents = JSON.parse(readFileSync(join(root, iosDir, 'Contents.json'), 'utf8'));
for (const img of contents.images) {
  const n = Math.round(parseFloat(img.size) * parseFloat(img.scale));
  await png(full, n).flatten({ background: '#0F766E' }).removeAlpha().toFile(out(`${iosDir}/${img.filename}`));
}

// ---------- In-app logos
await (await masked(512, 'rounded')).toFile(out('mobile/assets/brand/logo.png'));
await (await masked(256, 'rounded')).toFile(out('web/public/brand/propzy-icon.png'));

// ---------- Website favicons (Next.js app router picks these up)
await (await masked(512, 'rounded')).toFile(out('web/src/app/icon.png'));
await png(full, 180).flatten({ background: '#0F766E' }).toFile(out('web/src/app/apple-icon.png'));
const ico = await Promise.all([16, 32, 48].map(async (n) => (await masked(n, 'rounded')).toBuffer()));
writeFileSync(out('web/src/app/favicon.ico'), toIco(ico, [16, 32, 48]));

console.log('Icons written for Android, iOS, app logo and website.');

/** Minimal .ico writer with PNG entries. */
function toIco(pngs, sizes) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach((p, i) => {
    const e = 6 + i * 16;
    head.writeUInt8(sizes[i] % 256, e);
    head.writeUInt8(sizes[i] % 256, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(p.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += p.length;
  });
  return Buffer.concat([head, ...pngs]);
}
