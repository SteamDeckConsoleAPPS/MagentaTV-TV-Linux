'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const SPEC = require('./provider-materials.json');

function locations(environment = process.env, appRoot = path.resolve(__dirname, '..')) {
  const ui = environment.MAGENTA_FRONTEND_DIR || path.join(appRoot, 'provider-ui');
  const config = environment.MAGENTA_CONFIG_DIR || path.join(appRoot, 'provider-config');
  if (!path.isAbsolute(ui) || !path.isAbsolute(config)) throw new Error('PROVIDER_PATH_INVALID');
  return { ui, config };
}
function verifyTree(directory, rows) {
  const root = fs.lstatSync(directory);
  if (!root.isDirectory() || root.isSymbolicLink()) throw new Error('PROVIDER_DIRECTORY_INVALID');
  const found = [];
  function walk(base) {
    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
      const file = path.join(base, entry.name);
      if (entry.isSymbolicLink()) throw new Error('PROVIDER_LINK_INVALID');
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile()) found.push(path.relative(directory, file).split(path.sep).join('/'));
      else throw new Error('PROVIDER_FILE_INVALID');
    }
  }
  walk(directory);
  if (found.sort().join('\n') !== rows.map(row => row.path).sort().join('\n')) throw new Error('PROVIDER_FILESET_MISMATCH');
  for (const row of rows) {
    if (!row.path || row.path.includes('\\') || row.path.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('PROVIDER_MANIFEST_INVALID');
    const file = path.join(directory, row.path), stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== row.bytes || stat.size > 64 * 1024 * 1024) throw new Error('PROVIDER_FILE_INVALID');
    if (crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== row.sha256) throw new Error('PROVIDER_HASH_MISMATCH');
  }
  return rows.length;
}
function verifyMaterials(directories) {
  return { frontendFiles: verifyTree(directories.ui, SPEC.frontend.files), configurationFiles: verifyTree(directories.config, SPEC.config.files) };
}
module.exports = { locations, verifyTree, verifyMaterials };
