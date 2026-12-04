'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
function privateDirectory(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const state = fs.lstatSync(directory);
  if (!state.isDirectory() || state.isSymbolicLink() || state.uid !== process.getuid()) throw new Error('PRIVATE_DIRECTORY_INVALID');
  fs.chmodSync(directory, 0o700);
  return directory;
}
function location(environment = process.env, home = os.homedir()) {
  const root = environment.XDG_CONFIG_HOME || path.join(home, '.config');
  if (!path.isAbsolute(root)) throw new Error('CONFIG_PATH_INVALID');
  return path.join(root, 'magentatv-tv-linux');
}
function writePrivate(filename, content) {
  const fd = fs.openSync(filename, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW, 0o600);
  try {
    const state = fs.fstatSync(fd);
    if (!state.isFile() || state.uid !== process.getuid()) throw new Error('PRIVATE_FILE_INVALID');
    fs.fchmodSync(fd, 0o600); fs.writeFileSync(fd, content);
  } finally { fs.closeSync(fd); }
}
function identity(directory) {
  const file = path.join(directory, 'installation.json');
  if (!fs.existsSync(file)) {
    const id = crypto.randomUUID();
    fs.writeFileSync(file, JSON.stringify({ id }) + '\n', { mode: 0o600, flag: 'wx' });
    return id;
  }
  const state = fs.lstatSync(file);
  if (!state.isFile() || state.isSymbolicLink() || state.size > 256 || state.uid !== process.getuid() || (state.mode & 0o077)) throw new Error('INSTALLATION_ID_INVALID');
  const value = JSON.parse(fs.readFileSync(file, 'utf8')).id;
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error('INSTALLATION_ID_INVALID');
  return value;
}
module.exports = { privateDirectory, location, writePrivate, identity };
