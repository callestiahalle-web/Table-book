import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'www');
const directories = ['assets', 'css', 'js', 'data', 'mobile'];
const requiredFiles = ['index.html', 'site.webmanifest'];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const directory of directories) {
  await cp(join(root, directory), join(output, directory), { recursive: true });
}

for (const file of requiredFiles) {
  await cp(join(root, file), join(output, file));
}

// Keep native update controls out of the web edition.
const index = join(output, 'index.html');
const html = await readFile(index, 'utf8');
if (!html.includes('</body>')) throw new Error('Missing mobile script insertion point');
await cp(join(root, 'scripts/android-updates.js'), join(output, 'android-updates.js'));
await writeFile(index, html
  .replace('</head>', '<link rel="stylesheet" href="./css/android-updates.css">\n<link rel="stylesheet" href="./mobile/kitchen-host.css">\n</head>')
  .replace('</body>', '<script src="./android-updates.js" defer></script>\n<script src="./mobile/kitchen-host.js" defer></script>\n</body>'));
console.log(`Mobile web assets prepared in ${output}`);
