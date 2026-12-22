import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectSite = fileURLToPath(new URL('../site/', import.meta.url));
const sourceStylesheet = 'assets/styles.css';
const digest = value => createHash('sha256').update(value).digest('hex');

export async function buildPages(output, source = projectSite) {
  const stylesheet = await readFile(path.join(source, sourceStylesheet));
  const versionedPath = `assets/styles.${digest(stylesheet).slice(0, 16)}.css`;

  const files = await readdir(source, { recursive: true, withFileTypes: true });
  const appFiles = files.filter(file => file.isFile())
    .map(file => path.relative(source, path.join(file.parentPath, file.name)))
    .filter(file => file !== sourceStylesheet)
    .sort();
  const appHashes = await Promise.all(appFiles.map(async file => [
    file, digest(await readFile(path.join(source, file)))
  ]));
  const release = { appVersion: digest(JSON.stringify(appHashes)), stylesheet: versionedPath };

  const html = await readFile(path.join(source, 'index.html'), 'utf8');
  const worker = await readFile(path.join(source, 'sw.js'), 'utf8');
  const htmlMarker = 'id="tracker-styles" href="./assets/styles.css"';
  const workerMarker = "const SHELL_STYLESHEET = './assets/styles.css';";
  if (!html.includes(htmlMarker) || !worker.includes(workerMarker)) {
    throw new Error('Could not find the Pages stylesheet references');
  }

  await mkdir(output);
  await cp(source, output, { recursive: true });
  await Promise.all([
    writeFile(path.join(output, versionedPath), stylesheet),
    writeFile(path.join(output, 'release.json'), JSON.stringify(release) + '\n'),
    writeFile(path.join(output, 'index.html'), html.replace(htmlMarker,
      `id="tracker-styles" data-app-version="${release.appVersion}" href="./${versionedPath}"`)),
    writeFile(path.join(output, 'sw.js'), worker.replace(workerMarker,
      `const SHELL_STYLESHEET = './${versionedPath}';`))
  ]);
  return release;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) throw new Error('Usage: node scripts/build-pages.mjs <new-output-directory>');
  await buildPages(process.argv[2]);
}
