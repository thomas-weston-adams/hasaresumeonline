/**
 * Makes web-sized copies of every photo the site uses. Runs before each build.
 * Finds each file in docs/images/ whose name appears in the source, and writes
 * a large (1800px) and small (800px) WebP to docs/images/web/ if missing or stale.
 * Originals are never touched.
 */
import { readdirSync, readFileSync, mkdirSync, statSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import sharp from 'sharp';
import { slug } from '../src/images.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const images = join(here, '../../docs/images');
const out = join(images, 'web');
mkdirSync(out, { recursive: true });

const src = join(here, '../src');
const source = readdirSync(src).filter((f) => /\.(svelte|json)$/.test(f)).map((f) => readFileSync(join(src, f), 'utf8')).join('\n');

const seen = {};
let made = 0;
for (const file of readdirSync(images)) {
  if (!/\.(jpe?g|png)$/i.test(file)) continue;
  if (!source.includes(`'${file}'`) && !source.includes(`"${file}"`)) continue;
  const name = slug(file);
  if (seen[name]) throw new Error(`"${file}" and "${seen[name]}" would share a web name. Rename one.`);
  seen[name] = file;
  const from = join(images, file);
  for (const [suffix, size] of [['', 1800], ['-s', 800]]) {
    const to = join(out, `${name}${suffix}.webp`);
    if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs) continue;
    await sharp(from).rotate().resize({ width: size, height: size, fit: 'outside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(to);
    made++;
  }
}
console.log(`Web photos: ${Object.keys(seen).length} in use, ${made} files written.`);
