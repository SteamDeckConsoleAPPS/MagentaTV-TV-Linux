'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
// Package owned code by exact regular-file allowlist, never by recursive copy.
const APP_FILES = Object.freeze([
  "src/main.cjs",
  "src/materials.cjs",
  "src/provider-materials.json",
  "src/storage.cjs",
  "src/window.html",
  "src/preload.cjs",
  "src/gamepad-input.cjs",
  "src/auth-policy.cjs",
  "src/auth-transport.cjs",
  "src/auth-shape.cjs",
  "src/session-fetch.cjs",
  "src/index-adapter.cjs",
  "src/playback-runtime.cjs",
  "src/playback-session-policy.cjs",
  "src/playback-policy.cjs",
  "src/playback-transport.cjs",
  "src/release-on-close.cjs",
  "src/linux-player-source.cjs",
  "src/linux-instance.cjs",
  "src/window-layout.cjs",
  "src/eme-observer.cjs",
  "src/concurrency-policy.cjs",
  "src/owned-uri-compat.js",
  "LICENSE",
  "packaging/NOTICE.md",
  "packaging/STEAM-DECK.md"
]);
function copyRegular(root, destination, relative) {
  const source = path.join(root, relative), target = path.join(destination, relative);
  const stat = fs.lstatSync(source);
  if (!stat.isFile() || stat.isSymbolicLink() || fs.realpathSync(source) !== source) throw Error('PACKAGE_SOURCE_NOT_REGULAR: ' + relative);
  if (stat.size > 2 * 1024 * 1024) throw Error('PACKAGE_SOURCE_TOO_LARGE: ' + relative);
  fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(source, target); fs.chmodSync(target, 0o644);
  return { path: relative, sha256: crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex') };
}
function stageApp({ root = ROOT, destination, revision = 'local', bootstrapFile } = {}) {
  root = fs.realpathSync(root);
  if (!destination || !path.isAbsolute(destination)) throw Error('PACKAGE_DESTINATION_REQUIRED');
  if (!/^(?:local|[0-9a-f]{40})$/.test(revision)) throw Error('PACKAGE_REVISION_INVALID');
  if (fs.existsSync(destination)) throw Error('PACKAGE_DESTINATION_EXISTS');
  if (bootstrapFile !== undefined) throw Error('PACKAGE_BOOTSTRAP_UNSUPPORTED');
  fs.mkdirSync(destination, { recursive: true });
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const packaged = { name: metadata.name, version: metadata.version, description: metadata.description,
    main: 'src/main.cjs', private: true, license: 'MIT',
    licenseScope: 'Owned host code only; bundled provider resources retain their original notices'  };
  const files = APP_FILES.map(file => copyRegular(root, destination, file));
  fs.writeFileSync(path.join(destination, 'package.json'), JSON.stringify(packaged, null, 2) + '\n');
  const manifest = { version: metadata.version, sourceRevision: revision, architecture: 'x86_64',
    credentialFree: true, bootstrapIncluded: true, containsAccountSession: false,
    originalWebAssetsIncluded: true, originalIPKIncluded: false,
    vendorAssetsLicense: 'Provider original notices; not covered by the host MIT license', files };
  fs.writeFileSync(path.join(destination, 'package-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
if (require.main === module) {
  const result = stageApp({ destination: process.argv[2], revision: process.argv[3] || 'local', bootstrapFile: process.env.TV_BOOTSTRAP_FILE });
  process.stdout.write(JSON.stringify({ staged: result.files.length, version: result.version }) + '\n');
}
module.exports = { APP_FILES, copyRegular, stageApp };
