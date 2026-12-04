'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { verifyTree, locations } = require('./materials.cjs');
const { preparePreload, check } = require('./main.cjs');
const storage = require('./storage.cjs');

test('provider material validation rejects changed files, extras and symbolic links', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'magenta-material-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'index.html'); fs.writeFileSync(file, 'original');
  const rows = [{ path: 'index.html', bytes: 8, sha256: crypto.createHash('sha256').update('original').digest('hex') }];
  assert.equal(verifyTree(directory, rows), 1);
  fs.writeFileSync(file, 'modified'); assert.throws(() => verifyTree(directory, rows), /PROVIDER_HASH_MISMATCH/);
  fs.writeFileSync(file, 'original'); fs.writeFileSync(path.join(directory, 'profile.json'), '{}');
  assert.throws(() => verifyTree(directory, rows), /PROVIDER_FILESET_MISMATCH/);
  fs.unlinkSync(path.join(directory, 'profile.json')); fs.unlinkSync(file); fs.symlinkSync('/etc/passwd', file);
  assert.throws(() => verifyTree(directory, rows), /PROVIDER_LINK_INVALID/);
});

test('packaged provider paths and fresh private profile do not reuse research paths', () => {
  assert.deepEqual(locations({}, '/opt/magentatv-tv'), { ui: '/opt/magentatv-tv/provider-ui', config: '/opt/magentatv-tv/provider-config' });
  assert.throws(() => locations({ MAGENTA_FRONTEND_DIR: 'relative' }), /PROVIDER_PATH_INVALID/);
  assert.equal(storage.location({}, '/home/test'), '/home/test/.config/magentatv-tv-linux');
});

test('generated preload always includes actual working adapters and controller installer', () => {
  const scripts = [], globals = {};
  const instance = '9c880560-fb0e-41f3-97ac-b427e721c1a8';
  const source = preparePreload([{ url: 'https://example.invalid/start', path: '/__public/start' }], instance);
  const fakeElectron = { contextBridge: { executeInMainWorld(value) { scripts.push(value); }, exposeInMainWorld(name, value) { globals[name] = value; } }, ipcRenderer: { send() {} } };
  vm.runInNewContext(source, { require(name) { assert.equal(name, 'electron'); return fakeElectron; }, Object });
  assert.equal(scripts[0].func.name, 'installUnavailableLinuxBridge');
  assert.equal(scripts[1].func.name, 'installExactPublicMetadataTransport');
  assert.equal(scripts.at(-1).func.name, 'installGamepadInput');
  assert.equal(globals.__magentaLinuxInstance.id, instance);
  assert.equal(globals.__magentaLinuxInstance.platform, 'Linux PC');
  assert.equal(source.includes('/*__LINUX_INSTANCE_ID__*/null'), false);
});

test('headless resource check reports missing provider data without creating a profile', () => {
  const result = check({}, '/nonexistent/magentatv-app-test');
  assert.equal(result.status, 'resources-missing');
  assert.deepEqual(result.missing, ['provider-materials']);
  assert.equal(result.accountRead, false); assert.equal(result.networkRequested, false);
});
