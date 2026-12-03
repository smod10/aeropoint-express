import { readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const source = path.resolve(process.argv[2] ?? 'src/assets/images');
const output = path.resolve('public/images/owner');
const manifest = [];

async function visit(directory, relative = '') {
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const subpath = path.join(relative, entry.name);
    if (entry.isDirectory()) {
      await visit(path.join(directory, entry.name), subpath);
    } else if (entry.isFile() && /\.(jpe?g|png)$/i.test(entry.name)) {
      const target = subpath.replace(/\.(jpe?g|png)$/i, '.webp');
      const destination = path.join(output, target);
      await mkdir(path.dirname(destination), { recursive: true });
      const info = await sharp(path.join(directory, entry.name)).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82 }).toFile(destination);
      manifest.push({
        original: subpath.split(path.sep).join('/'),
        src: `/images/owner/${target.split(path.sep).map(encodeURIComponent).join('/')}`,
        width: info.width,
        height: info.height,
      });
    }
  }
}

await visit(source);
if (!manifest.length) throw new Error(`No images found in ${source}`);
await writeFile('src/assets/owner-images.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Optimized ${manifest.length} images from ${source}.`);
