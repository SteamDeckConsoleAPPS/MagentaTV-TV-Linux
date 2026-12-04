'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const authPolicy = require('../src/auth-policy.cjs');
const {createPlaybackPolicy} = require('../src/playback-policy.cjs');

const api = 'https://mwapi-prod.cosmotetvott.gr';
const account = 'https://account.cosmote.gr';
const preload = fs.readFileSync(path.join(__dirname, '../src/preload.cjs'), 'utf8');

// Execute the actual serialized preload adapters in their actual installation
// order. The fake browser boundary records requests without opening a network.
function installTransports() {
  const requests = [], installed = [];
  class XMLHttpRequest {
    open(method, url) { requests.push({method, url: String(url)}); }
  }
  const window = {
    fetch(input, options) {
      requests.push({method: options?.method || 'GET', url: String(input)});
      return Promise.resolve({headers: {get() { return null; }}});
    },
  };
  const contextBridge = {
    executeInMainWorld({func, args = []}) {
      if (['installExactPublicMetadataTransport', 'installPlaybackProxy'].includes(func.name)) {
        installed.push(func.name); func(...args);
      }
    },
    exposeInMainWorld() {},
  };
  vm.runInNewContext(preload, {
    require(name) {
      assert.equal(name, 'electron');
      return {contextBridge, ipcRenderer: {send() {}}};
    },
    window, XMLHttpRequest, URL, Request, WeakMap,
    location: {href: 'magenta-ui://app/index.html'},
  });
  assert.deepEqual(installed, ['installExactPublicMetadataTransport', 'installPlaybackProxy']);
  function lastRequest() {
    const request = requests.at(-1), url = new URL(request.url);
    assert.equal(url.origin, 'null');
    assert.equal(url.protocol, 'magenta-ui:');
    assert.equal(url.hostname, 'app');
    return {...request, route: url.pathname, target: url.searchParams.get('url')};
  }
  return {
    open(method, url) { new XMLHttpRequest().open(method, url); return lastRequest(); },
    async fetch(url, options) { await window.fetch(url, options); return lastRequest(); },
  };
}

test('composed preload sends QR initialization to authentication, not playback', () => {
  const source = `${account}/o/login-service/qr`;
  const request = installTransports().open('GET', source);
  assert.equal(request.route, '/__auth/proxy');
  assert.equal(request.target, source);
  assert.equal(authPolicy.role(request.target, request.method), 'QR_INITIALIZE');
});

test('composed preload preserves the entire opaque QR polling query for authentication', () => {
  const query = 'p_p_id=CosmoteLogin_INSTANCE_XQ2b6cwTiH8w&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_resource_id=doPolling&p_p_cacheability=cacheLevelPage&key=synthetic%2Bfixture%2Fvalue%3D';
  const source = `${account}/user-login?${query}`;
  const request = installTransports().open('get', source);
  assert.equal(request.route, '/__auth/proxy');
  assert.equal(request.target, source);
  assert.equal(authPolicy.role(request.target, request.method), 'QR_POLL');
});

test('composed preload keeps credential API requests under the existing authentication policy', () => {
  const source = `${api}/api/v3.4/users/auth/cerberus/cosmoid/gate/en`;
  const request = installTransports().open('POST', source);
  assert.equal(request.route, '/__auth/proxy');
  assert.equal(request.target, source);
  assert.equal(authPolicy.role(request.target, request.method), 'CREDENTIAL_LOGIN');
});

test('composed XHR and fetch still route source-selected media through playback', async () => {
  const source = 'https://link.eu.theplatform.com/s/synthetic/release?auth=synthetic-fixture';
  const policy = createPlaybackPolicy();
  policy.learn({entries: [{signedPublicUrl: source}]});
  const transports = installTransports();
  for (const request of [transports.open('GET', source), await transports.fetch(source)]) {
    assert.equal(request.route, '/__playback/proxy');
    assert.equal(request.target, source);
    assert.equal(policy.role(request.target, request.method), 'PLAYBACK_SMIL_GET');
  }
});

test('deferring QR reads does not authorize unrelated account POSTs or malformed QR reads', () => {
  const transports = installTransports(), playback = createPlaybackPolicy();
  for (const [method, source] of [
    ['POST', `${account}/o/login-service/qr`],
    ['POST', `${account}/user-login`],
    ['POST', `${account}/unrelated-action`],
    ['GET', `${account}/o/login-service/qr?unexpected=synthetic-fixture`],
    ['GET', `${account}/user-login?key=synthetic-fixture`],
  ]) {
    const request = transports.open(method, source);
    assert.equal(request.target, source);
    assert.equal(authPolicy.role(request.target, method), null);
    assert.equal(playback.role(request.target, method), null);
  }
});
