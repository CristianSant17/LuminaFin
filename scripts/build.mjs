import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const packageData = JSON.parse(await readFile('package.json', 'utf8'));
let revisionValue = process.env.GITHUB_SHA || '';
if (!revisionValue) {
  try {
    revisionValue = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    revisionValue = 'local';
  }
}
const commitRevision = /^[a-f0-9]{7,40}$/i.test(revisionValue) ? revisionValue.slice(0, 7) : 'local';
const buildRun = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_RUN_ID}-a${process.env.GITHUB_RUN_ATTEMPT || '1'}`
  : Date.now().toString(36);
const revision = `${commitRevision}-${buildRun}`;
const serviceWorkerCacheVersion = `${packageData.version}-${revision}`;

await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'style.css', 'script.js', 'manifest.json', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png']) {
  let contents = await readFile(file);
  if (file === 'sw.js') {
    const source = contents.toString('utf8');
    const updatedSource = source.replace(
      /^const CACHE_VERSION = '[^']+';$/m,
      `const CACHE_VERSION = '${serviceWorkerCacheVersion}';`
    );
    if (source === updatedSource) throw new Error('Não foi possível aplicar a versão ao cache do Service Worker.');
    contents = Buffer.from(updatedSource);
  } else if (file === 'index.html') {
    const source = contents.toString('utf8');
    const updatedSource = source.replace(
      /<meta name="app-revision" content="[^"]*" \/>/,
      `<meta name="app-revision" content="${revision}" />`
    );
    if (source === updatedSource) throw new Error('Não foi possível aplicar a revisão ao HTML.');
    contents = Buffer.from(updatedSource);
  }
  await writeFile(file, contents);
  await writeFile(`dist/${file}`, contents);
}
await mkdir('dist/src/core', { recursive: true });
await mkdir('dist/src/storage', { recursive: true });
await mkdir('dist/src/ui', { recursive: true });
for (const file of [
  'src/core/money.js',
  'src/core/finance.js',
  'src/core/fixed-expenses.js',
  'src/core/currency.js',
  'src/core/validation.js',
  'src/core/coffers.js',
  'src/core/credit-cards.js',
  'src/core/planning.js',
  'src/core/presets.js',
  'src/core/help.js',
  'src/core/demo-data.js',
  'src/core/missions.js',
  'src/core/device-sync.js',
  'src/core/backup.js',
  'src/core/destructive-actions.js',
  'src/core/month-close.js',
  'src/core/state-preview.js',
  'src/core/version.js',
  'src/core/appearance.js',
  'src/storage/schema.js',
  'src/storage/recovery.js',
  'src/ui/navigation.js',
  'src/ui/interface-mode.js',
  'src/ui/focus-management.js',
  'src/ui/service-worker-updates.js',
  'src/ui/shortcuts.js'
]) {
  const target = `dist/${file}`;
  await mkdir(target.slice(0, target.lastIndexOf('/')), { recursive: true });
  await writeFile(target, await readFile(file));
}
await mkdir('vendor', { recursive: true });
await mkdir('dist/vendor', { recursive: true });
const qrModule = await readFile('node_modules/qrcode-generator/dist/qrcode.mjs');
await writeFile('vendor/qrcode.mjs', qrModule);
await writeFile('dist/vendor/qrcode.mjs', qrModule);
const versionInfo = JSON.stringify({
  version: packageData.version,
  revision,
  builtAt: new Date().toISOString()
}, null, 2);
await writeFile('version.json', versionInfo);
await writeFile('dist/version.json', versionInfo);
console.log('LuminaFin build concluído em dist/');
