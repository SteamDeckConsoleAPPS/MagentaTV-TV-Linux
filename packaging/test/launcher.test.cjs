'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const { APP_FILES, stageApp } = require('../stage-app.cjs');
const ROOT = path.resolve(__dirname, '../..');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magenta-package-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const appdir = path.join(root, 'App With Spaces'), runtime = path.join(appdir, 'opt/electron/electron');
  fs.mkdirSync(path.dirname(runtime), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'packaging/AppRun'), path.join(appdir, 'AppRun')); fs.chmodSync(path.join(appdir, 'AppRun'), 0o755);
  fs.writeFileSync(runtime, '#!/bin/sh\nprintf "node=%s\\n" "${ELECTRON_RUN_AS_NODE:-0}"\nprintf "inject=%s:%s:%s\\n" "${NODE_OPTIONS:-empty}" "${ELECTRON_DISABLE_SANDBOX:-empty}" "${LD_PRELOAD:-empty}"\nprintf "arg=%s\\n" "$@"\nif [ "${FAKE_ERROR:-0}" = 1 ]; then echo "No usable sandbox!" >&2; exit 42; fi\n', { mode: 0o755 });
  fs.appendFileSync(runtime, 'if [ -n "${FAKE_RESTART:-}" ]; then\n count=0\n if [ -f "$HOME/restart-count" ]; then read -r count < "$HOME/restart-count"; fi\n count=$((count + 1))\n printf "%s\\n" "$count" > "$HOME/restart-count"\n if [ "$FAKE_RESTART" = always ] || [ "$count" -eq 1 ]; then exit 75; fi\nfi\n');
  const state = path.join(root, 'state');
  const run = (args = [], extra = {}) => cp.spawnSync(path.join(appdir, 'AppRun'), args, {
    env: { PATH: process.env.PATH, HOME: root, XDG_STATE_HOME: state, ...extra }, encoding: 'utf8' });
  return { root, appdir, runtime, state, run };
}
test('check is headless and does not create user state or choose a sandbox override', t => {
  const f = fixture(t), out = f.run(['--check']);
  assert.equal(out.status, 0, out.stderr); assert.match(out.stdout, /^node=1/m); assert.match(out.stdout, /arg=--check/);
  assert.doesNotMatch(out.stdout, /--no-sandbox|--disable-setuid-sandbox/); assert.equal(fs.existsSync(f.state), false);
});
test('help requires no runtime launch or display and documents FUSE-free use', t => {
  const f = fixture(t), out = f.run(['--help']);
  assert.equal(out.status, 0); assert.match(out.stdout, /--appimage-extract-and-run/); assert.equal(fs.existsSync(f.state), false);
});
test('graphical launch strips runtime injection and selects namespace sandbox without disabling renderer sandbox', t => {
  const f = fixture(t), out = f.run([], { DISPLAY: ':1', ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: '--inspect', ELECTRON_DISABLE_SANDBOX: '1' });
  assert.equal(out.status, 0, out.stderr); assert.match(out.stdout, /^node=0/m); assert.match(out.stdout, /^inject=empty:empty:empty/m);
  assert.match(out.stdout, /arg=--ozone-platform=x11/); assert.match(out.stdout, /arg=--disable-setuid-sandbox/);
  assert.doesNotMatch(out.stdout, /arg=--no-sandbox|arg=--disable-namespace-sandbox|arg=--disable-seccomp-filter-sandbox/);
  assert.equal(fs.statSync(path.join(f.state, 'magentatv-tv-linux')).mode & 0o777, 0o700);
  assert.equal(fs.statSync(path.join(f.state, 'magentatv-tv-linux/startup.log')).mode & 0o777, 0o600);
});
test('Gaming Mode requests fullscreen and Wayland-only sessions select Wayland', t => {
  const f = fixture(t), out = f.run([], { WAYLAND_DISPLAY: 'wayland-0', XDG_RUNTIME_DIR: f.root, SteamGamepadUI: '1' });
  assert.equal(out.status, 0); assert.match(out.stdout, /arg=--fullscreen/); assert.match(out.stdout, /arg=--ozone-platform=wayland/);
});
test('arbitrary browser flags are rejected before creating state or launching', t => {
  const f = fixture(t), out = f.run(['--no-sandbox'], { DISPLAY: ':1' });
  assert.equal(out.status, 64); assert.match(out.stderr, /MAGENTA_TV_ARGUMENT_INVALID/); assert.equal(out.stdout, ''); assert.equal(fs.existsSync(f.state), false);
});
test('an untrusted explicit sandbox helper fails before launch', t => {
  const f = fixture(t), helper = path.join(f.root, 'chrome-sandbox'); fs.writeFileSync(helper, 'not a root helper', { mode: 0o755 });
  const out = f.run([], { DISPLAY: ':1', CHROME_DEVEL_SANDBOX: helper });
  assert.equal(out.status, 73); assert.match(out.stderr, /MAGENTA_TV_SANDBOX_HELPER_INVALID/); assert.equal(out.stdout, '');
});
test('sandbox failure is propagated with no insecure retry', t => {
  const f = fixture(t), out = f.run([], { DISPLAY: ':1', FAKE_ERROR: '1' });
  assert.equal(out.status, 42); assert.match(out.stderr, /MAGENTA_TV_SANDBOX_UNAVAILABLE/); assert.equal((out.stdout.match(/^node=/gm) || []).length, 1);
});
test('component provisioning performs one real restart and never loops indefinitely', t => {
  const f = fixture(t), out = f.run([], { DISPLAY: ':1', FAKE_RESTART: 'once' });
  assert.equal(out.status, 0); assert.equal((out.stdout.match(/^node=/gm) || []).length, 2);
  const g = fixture(t), repeated = g.run([], { DISPLAY: ':1', FAKE_RESTART: 'always' });
  assert.equal(repeated.status, 75); assert.equal((repeated.stdout.match(/^node=/gm) || []).length, 2); assert.match(repeated.stderr, /MAGENTA_TV_COMPONENT_RESTART_LIMIT/);
});
test('owned-code staging cannot copy build state or unapproved package metadata', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magenta-stage-test-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'), dest = path.join(root, 'dest');
  for (const file of APP_FILES) { const p = path.join(source, file); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'owned fixture'); }
  fs.writeFileSync(path.join(source, 'package.json'), JSON.stringify({ name: 'magentatv-tv-linux', version: '0.1.0-preview.1', secret: 'private-value' }));
  fs.mkdirSync(path.join(source, 'build/private'), { recursive: true }); fs.writeFileSync(path.join(source, 'build/private/account.json'), 'private-value');
  const manifest = stageApp({ root: source, destination: dest });
  assert.equal(manifest.files.length, APP_FILES.length); assert.equal(manifest.containsAccountSession, false); assert.equal(manifest.bootstrapIncluded, true);
  assert.equal(manifest.originalWebAssetsIncluded, true); assert.equal(manifest.originalIPKIncluded, false);
  assert.match(manifest.vendorAssetsLicense, /not covered by the host MIT/);
  assert.equal(fs.existsSync(path.join(dest, 'build')), false); assert.doesNotMatch(fs.readFileSync(path.join(dest, 'package.json'), 'utf8'), /secret|private-value/);
  assert.throws(() => stageApp({ root: source, destination: dest }), /DESTINATION_EXISTS/);
  fs.unlinkSync(path.join(source, APP_FILES[0])); fs.symlinkSync(path.join(source, APP_FILES[1]), path.join(source, APP_FILES[0]));
  assert.throws(() => stageApp({ root: source, destination: path.join(root, 'linked') }), /NOT_REGULAR/);
  assert.throws(() => stageApp({ root: source, destination: path.join(root, 'bootstrap'), bootstrapFile: '/private/not-read' }), /BOOTSTRAP_UNSUPPORTED/);
});
test('the actual staged host resolves all local resources with no profile or network', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magenta-real-stage-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const destination = path.join(root, 'app'); stageApp({ destination });
  const spec = require('../../src/provider-materials.json');
  const source = path.join(ROOT, 'build/distribution-inputs');
  const frontend = process.env.MAGENTA_FRONTEND_ARCHIVE || path.join(source, spec.frontend.filename);
  const config = process.env.MAGENTA_CONFIG_ARCHIVE || path.join(source, spec.config.filename);
  if (!fs.existsSync(frontend) || !fs.existsSync(config)) { t.skip('Pinned generic asset archives required for actual complete host staging'); return; }
  const stagedProvider = cp.spawnSync('python3', [path.join(ROOT, 'packaging/stage-provider.py'), '--manifest',
    path.join(ROOT, 'src/provider-materials.json'), '--frontend', frontend, '--config', config, '--destination', destination], { encoding: 'utf8' });
  assert.equal(stagedProvider.status, 0, stagedProvider.stderr);
  const out = cp.spawnSync(process.execPath, [path.join(destination, 'src/main.cjs'), '--check'], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: root, XDG_CONFIG_HOME: path.join(root, 'config') } });
  assert.equal(out.status, 0, out.stderr); const result = JSON.parse(out.stdout); assert.equal(result.status, 'resources-ready'); assert.deepEqual(result.missing, []);
  assert.equal(fs.existsSync(path.join(root, 'config')), false);
});
