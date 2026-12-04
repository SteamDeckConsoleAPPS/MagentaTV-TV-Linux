'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const storage = require('./storage.cjs');
const materials = require('./materials.cjs');
const { preparePlaybackRuntime } = require('./playback-runtime.cjs');
const { createPlaybackPolicy } = require('./playback-session-policy.cjs');
const { createPlaybackTransport } = require('./playback-transport.cjs');
const { createCloseRelease } = require('./release-on-close.cjs');
const { adaptPlayerSource } = require('./linux-player-source.cjs');
const { sanitizeEme } = require('./eme-observer.cjs');
const { installWindowLayout } = require('./window-layout.cjs');
const { installGamepadInput } = require('./gamepad-input.cjs');
const { createSessionFetch } = require('./session-fetch.cjs');
const authPolicy = require('./auth-policy.cjs');
const authTransport = require('./auth-transport.cjs');
const { appendAuthStage } = require('./auth-shape.cjs');
const { adaptIndexHtml } = require('./index-adapter.cjs');
const VERSION = '0.1.0-preview.2';
const REQUIRED = ['main.cjs', 'materials.cjs', 'provider-materials.json', 'storage.cjs', 'window.html',
  'preload.cjs', 'gamepad-input.cjs', 'auth-policy.cjs', 'auth-transport.cjs', 'auth-shape.cjs', 'session-fetch.cjs',
  'index-adapter.cjs', 'playback-runtime.cjs', 'playback-session-policy.cjs', 'playback-policy.cjs', 'playback-transport.cjs',
  'release-on-close.cjs', 'linux-player-source.cjs', 'linux-instance.cjs', 'window-layout.cjs', 'eme-observer.cjs',
  'concurrency-policy.cjs', 'owned-uri-compat.js'];

function check(environment = process.env, appRoot = path.resolve(__dirname, '..')) {
  const missing = REQUIRED.filter(name => !fs.existsSync(path.join(__dirname, name)));
  let provider = null;
  try { provider = materials.verifyMaterials(materials.locations(environment, appRoot)); }
  catch { missing.push('provider-materials'); }
  return { status: missing.length ? 'resources-missing' : 'resources-ready', version: VERSION, missing, provider,
    accountRead: false, networkRequested: false, protectedPlaybackVerified: false };
}
function preparePreload(routeTable, instanceId) {
  return fs.readFileSync(path.join(__dirname, 'preload.cjs'), 'utf8')
    .replace('/*__ROUTE_TABLE__*/[]', JSON.stringify(routeTable))
    .replace('/*__LINUX_INSTANCE_ID__*/null', JSON.stringify(instanceId))
    .replace('/*__GAMEPAD_INSTALLER__*/function() {}', installGamepadInput.toString());
}

async function launch() {
  process.umask(0o077);
  const { app, BrowserWindow, session, protocol, net, components, ipcMain } = require('electron');
  app.enableSandbox(); app.setName('MagentaTV for Linux');
  const root = storage.privateDirectory(storage.location());
  const profile = storage.privateDirectory(path.join(root, 'chromium'));
  app.setPath('userData', profile);
  app.setPath('crashDumps', storage.privateDirectory(path.join(root, 'crash-dumps')));
  app.commandLine.appendSwitch('disk-cache-size', '16777216');
  app.commandLine.appendSwitch('disable-logging'); app.commandLine.appendSwitch('log-level', '3');
  app.commandLine.appendSwitch('disable-crash-reporter');
  if (!app.requestSingleInstanceLock()) { app.quit(); return; }
  protocol.registerSchemesAsPrivileged([{ scheme: 'magenta-ui', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
  let win = null, statusWindow = null, releaseAtQuit = null, releaseComplete = false, releasePending = false;
  const generatedPreload = path.join(root, 'owned-preload.cjs');
  const result = { schemaVersion: 1, version: VERSION, runtime: { electron: process.versions.electron, chromium: process.versions.chrome },
    sandbox: true, contextIsolation: true, nodeIntegration: false, counts: { loaded: 0, resourceBlocked: 0, localFailures: 0, consoleErrors: 0, rendererGone: 0 }, safeErrors: [] };
  function save() { try { storage.writePrivate(path.join(root, 'diagnostic.json'), JSON.stringify(result) + '\n'); } catch {} }
  app.on('second-instance', () => { const target = win || statusWindow; if (target && !target.isDestroyed()) { target.restore(); target.show(); target.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if (!releaseAtQuit || releaseComplete) return;
    event.preventDefault(); if (releasePending) return; releasePending = true;
    releaseAtQuit().catch(() => {}).finally(() => { releaseComplete = true; app.quit(); });
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.quit());
  app.on('quit', () => { try { fs.unlinkSync(generatedPreload); } catch {} });
  await app.whenReady();
  statusWindow = new BrowserWindow({ width: 900, height: 560, title: 'MagentaTV', backgroundColor: '#000000', autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false } });
  statusWindow.setMenu(null); await statusWindow.loadFile(path.join(__dirname, 'window.html'));
  const resourceCheck = check();
  if (resourceCheck.missing.length) { result.code = 'PROVIDER_MATERIALS_INVALID'; save(); throw new Error(result.code); }
  if (process.versions.electron !== '44.10.1' || !components) { result.code = 'ECS_RUNTIME_REQUIRED'; save(); throw new Error(result.code); }
  const directories = materials.locations();
  const original = directories.ui;
  const readConfig = filename => fs.readFileSync(path.join(directories.config, filename));
  const metadataBytes = readConfig('source-software-profile-response.bin');
  const publicMetadata = JSON.parse(metadataBytes.toString('utf8'));
  const extraResponses = [
    { url: publicMetadata.start.href, path: '/__public/start', bytes: readConfig('auth-discovery-response.bin') },
    { url: publicMetadata.terminalParameters.href, path: '/__public/terminal-parameters', bytes: readConfig('terminalParameters-response.bin') },
  ];
  authPolicy.learn(JSON.parse(extraResponses[0].bytes.toString('utf8')));
  const linuxInstance = require('./linux-instance.cjs').ownInstance(profile);
  storage.writePrivate(generatedPreload, preparePreload(extraResponses.map(({ url, path }) => ({ url, path })), linuxInstance));
  const ready = await preparePlaybackRuntime({ components, configDir: profile, runtimeVersion: process.versions.electron,
    onProgress: code => { result.runtimeStages = [...(result.runtimeStages || []).slice(-15), code]; save(); } });
  result.runtimeReadiness = { status: ready.status, code: ready.code, componentVersion: ready.componentVersion || null }; save();
  if (ready.status === 'restart-required') { app.exit(75); return; }
  if (ready.status !== 'ready') { app.exit(78); return; }
  const playbackPolicy = createPlaybackPolicy();
  const s = session.fromPartition('persist:magentatv');
  const recordAuth = entry => { appendAuthStage(result, entry); save(); };
  const playbackForward = createPlaybackTransport({ request: net.request, session: s, policy: playbackPolicy, record: recordAuth });
  releaseAtQuit = createCloseRelease({ policy: playbackPolicy, forward: playbackForward, record: recordAuth, timeoutMs: 2500 });
  const safeSessionFetch = createSessionFetch({ request: net.request, session: s, allowRedirect: authPolicy.allowRedirect,
    redirectTargetRole: authPolicy.redirectTargetRole, record: recordAuth });
  function networkClass(value, method, resourceType) {
    let u; try { u = new URL(value); } catch { return 'BLOCKED'; }
    if (u.protocol === 'magenta-ui:' && u.hostname === 'app') return 'LOCAL_UI';
    if (u.protocol === 'data:') return 'LOCAL_UI';
    if (u.protocol === 'blob:' && u.href.startsWith('blob:magenta-ui://app/') && ['image', 'font', 'media'].includes(resourceType) && method === 'GET') return 'UI_ASSET';
    if (u.protocol !== 'https:') return 'BLOCKED';
    if (['GET', 'HEAD', 'OPTIONS'].includes(method) && ['image', 'font', 'stylesheet'].includes(resourceType) && !u.username && !u.password && !u.port && /^(?:[a-z0-9-]+\.)*cosmotetvott\.gr$/.test(u.hostname)) return 'UI_ASSET';
    if (playbackPolicy.role(value, method)) return 'PLAYBACK_SERVICE';
    if (/license|rightsmanager|modulardrm|\.mpd$|\.m3u8$|\.m4s$|\.mp4$|playout|playback/i.test(u.pathname)) return 'BLOCKED';
    if (authPolicy.role(value, method)) return 'AUTH_SERVICE';
    if (/\/auth\/|token|login|activation|association|device|users\//i.test(u.pathname) && !(u.hostname === 'account.cosmote.gr' && u.pathname === '/modalLogin/login.js')) return 'BLOCKED';
    const preflight = method === 'OPTIONS'; if (method !== 'GET' && !preflight) return 'BLOCKED';
    if (u.hostname === 'mwapi-prod.cosmotetvott.gr' && /^\/api\/v[0-9.]+\/(?:content|system|settings|config|version|public|help|translations)(?:\/|$)/.test(u.pathname)) return 'UI_METADATA';
    if (u.hostname === 'qms.cosmotetvott.gr' && u.pathname === '/tenant/qm/v2/surfaces') return 'UI_METADATA';
    if (u.hostname === 'account.cosmote.gr' && u.pathname === '/modalLogin/login.js') return 'UI_LIBRARY';
    return 'BLOCKED';
  }
  s.protocol.handle('magenta-ui', async request => {
    try {
      const u = new URL(request.url); if (u.hostname !== 'app') return new Response(null, { status: 403 });
      if (u.pathname === '/__linux/uri-compat.js' && request.method === 'GET' && !u.search && !u.hash)
        return new Response(fs.readFileSync(path.join(__dirname, 'owned-uri-compat.js')), { headers: { 'Content-Type': 'application/javascript; charset=utf-8' } });
      if (u.pathname === '/__playback/proxy' || u.pathname === '/__auth/proxy') {
        const target = u.searchParams.get('url');
        if ([...u.searchParams.keys()].join(',') !== 'url') return new Response(null, { status: 403 });
        const bytes = request.method === 'POST' ? Buffer.from(await request.arrayBuffer()) : Buffer.alloc(0);
        if (u.pathname === '/__playback/proxy') {
          if (!playbackPolicy.role(target, request.method)) return new Response(null, { status: 403 });
          return playbackForward({ target, method: request.method, bytes, headers: Object.fromEntries(request.headers) });
        }
        const kind = authPolicy.role(target, request.method);
        if (!kind || !authPolicy.validBody(kind, bytes)) return new Response(null, { status: 403 });
        return authTransport.forward({ target, method: request.method, bytes, fetchImpl: safeSessionFetch, record: recordAuth,
          onProviderDocument: document => playbackPolicy.learn(document) });
      }
      const extra = extraResponses.find(row => row.path === u.pathname);
      if (extra && request.method === 'GET' && !u.search && !u.hash) return new Response(extra.bytes, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
      if (u.pathname === '/__public/content-root' && request.method === 'GET' && !u.search && !u.hash) return new Response(metadataBytes, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
      const file = path.resolve(original, '.' + decodeURIComponent(u.pathname));
      if (!file.startsWith(original + path.sep)) return new Response(null, { status: 403 });
      const actual = fs.realpathSync(file);
      if (!actual.startsWith(original + path.sep) || !fs.statSync(actual).isFile()) return new Response(null, { status: 403 });
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
        '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
      let served = fs.readFileSync(actual);
      const relative = path.relative(original, actual);
      if (relative === 'index.html') served = Buffer.from(adaptIndexHtml(served.toString('utf8')));
      else if (['app/js/angular.all.min.js', 'app/js/components.all.min.js', 'app/js/libraries.all.min.js'].includes(relative)) served = Buffer.from(adaptPlayerSource(relative, served.toString('utf8')));
      return new Response(served, { headers: { 'Content-Type': types[path.extname(actual).toLowerCase()] || 'application/octet-stream' } });
    } catch { result.counts.localFailures++; save(); return new Response(null, { status: 404 }); }
  });
  s.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    const blocked = networkClass(details.url, details.method, details.resourceType) === 'BLOCKED';
    if (blocked) { result.counts.resourceBlocked++; save(); } callback({ cancel: blocked });
  });
  const permissionAllowed = (contents, name) => ['fullscreen', 'mediaKeySystem'].includes(name) && Boolean(contents && !contents.isDestroyed() && contents.getURL().startsWith('magenta-ui://app/'));
  s.setPermissionCheckHandler((contents, name) => permissionAllowed(contents, name));
  s.setPermissionRequestHandler((contents, name, callback) => callback(permissionAllowed(contents, name)));
  s.on('will-download', event => event.preventDefault());
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 360, useContentSize: true, resizable: true,
    maximizable: true, fullscreenable: true, title: 'MagentaTV', backgroundColor: '#000000', autoHideMenuBar: true,
    webPreferences: { preload: generatedPreload, partition: 'persist:magentatv', sandbox: true, contextIsolation: true,
      nodeIntegration: false, webviewTag: false, devTools: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.setMenu(null); win.setTitle('MagentaTV');
  const wc = win.webContents; wc.setAudioMuted(false); installWindowLayout(win);
  if (process.argv.includes('--fullscreen') || process.env.SteamGamepadUI === '1' || process.env.GAMESCOPE_WAYLAND_DISPLAY) win.setFullScreen(true);
  if (!statusWindow.isDestroyed()) statusWindow.close();
  ipcMain.on('magenta-safe-error', (event, value) => {
    if (event.sender !== wc || event.senderFrame !== wc.mainFrame || !['TypeError', 'ReferenceError', 'NotSupportedError', 'RUNTIME_ERROR'].includes(value?.kind)) return;
    result.safeErrors = [...new Set([...result.safeErrors, value.kind])].slice(-8); save();
  });
  ipcMain.on('magenta-eme-diagnostic', (event, value) => {
    if (event.sender !== wc || event.senderFrame !== wc.mainFrame) return;
    const safe = sanitizeEme(value); if (safe) { result.emeEvents = [...(result.emeEvents || []).slice(-127), safe]; save(); }
  });
  wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-attach-webview', event => event.preventDefault());
  for (const name of ['will-navigate', 'will-redirect']) wc.on(name, (event, url) => { if (!url.startsWith('magenta-ui://app/')) event.preventDefault(); });
  wc.on('console-message', event => { event.preventDefault(); if (event.level === 'error' || event.level === 3) { result.counts.consoleErrors++; save(); } });
  wc.on('did-finish-load', () => { result.counts.loaded++; save(); });
  wc.on('render-process-gone', () => { result.counts.rendererGone++; save(); });
  await wc.loadURL('magenta-ui://app/index.html');
  save();
}

module.exports = { check, preparePreload, REQUIRED };
const electronEntry = process.type === 'browser' && typeof process.versions.electron === 'string';
if (require.main === module || electronEntry) {
  if (process.argv.includes('--check')) {
    const result = check(); process.stdout.write(JSON.stringify(result) + '\n');
    if (electronEntry) require('electron').app.exit(result.missing.length ? 1 : 0); else process.exitCode = result.missing.length ? 1 : 0;
  } else launch().catch(() => { process.stderr.write('MAGENTA_TV_START_FAILED\n'); if (electronEntry) require('electron').app.exit(78); else process.exitCode = 78; });
}
