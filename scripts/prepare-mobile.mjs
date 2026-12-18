import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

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
function protectPage(input, rootPage) {
  // The static site carries its own policy. Replace it for the WebView, where
  // the public barcode catalogue is fetched from a different origin.
  input = input.replace(/^[ \t]*<meta (?:http-equiv="Content-Security-Policy"|name="referrer") [^>]+>\r?\n/gim, '');
  // Capacitor injects its native bootstrap at the start of <head> on old WebViews.
  // Authorize only the bundled, static preload scripts after that point.
  const hashes = [...input.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(([, body]) =>
    "'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'");
  const policy = [
    "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'self'",
    "script-src 'self' 'wasm-unsafe-eval' " + hashes.join(' '),
    "style-src 'self' 'unsafe-inline'", "worker-src 'self' blob:",
    "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self' data:",
    rootPage ? "frame-src 'self'" : "frame-src 'none'",
    rootPage ? "connect-src 'self' blob: data: https://www.table-book.ru https://qshwxcxhxkchpdjaecdk.supabase.co" : "connect-src 'none'"
  ].join('; ');
  if (!input.includes('<head>')) throw Error('CSP injection point missing');
  return input.replace('<head>', '<head>\n<meta charset="utf-8">\n' +
    (rootPage ? '<meta name="tablebook-native" content="android">\n' : '') +
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">\n<meta name="referrer" content="no-referrer">')
    .replace(/<meta charset="utf-8"\s*\/>/i, '');
}
const html = protectPage(await readFile(index, 'utf8'), true);
const kitchen = join(output, 'mobile', 'kitchen', 'index.html');
await writeFile(kitchen, protectPage(await readFile(kitchen, 'utf8'), false));
if (!html.includes('</body>')) throw new Error('Missing mobile script insertion point');
await cp(join(root, 'scripts/android-updates.js'), join(output, 'android-updates.js'));
await writeFile(index, html
  .replace('</head>', '<link rel="stylesheet" href="./css/android-updates.css">\n</head>')
  .replace('</body>', '<script src="./android-updates.js" defer></script>\n</body>'));
console.log(`Mobile web assets prepared in ${output}`);
