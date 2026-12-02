'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createPublicMetadataTransport} = require('../src/public-metadata-transport.cjs');
const origin = 'https://mwapi-prod.cosmotetvott.gr';
const fixture = () => ({
  root: `${origin}/api/v3.4/content/root?apiKey=synthetic-fixture&udid=test&model=SmartTVWebOS&language=en&clientVersion=59`,
  start: `${origin}/api/v3.4/content/start/en?device=synthetic-context`,
  terminalParameters: `${origin}/api/v3.4/content/apps/parameters/SmartTVWebOS`,
});

test('only the three supplied source-defined metadata URLs match', () => {
  const config = fixture(); const transport = createPublicMetadataTransport(config);
  for (const [role, url] of Object.entries(config)) assert.equal(transport.routeFor(url), role);
  const root = new URL(config.root); root.searchParams.sort();
  assert.equal(transport.routeFor(root.href, 'get'), 'root');
  assert.equal(transport.routeFor(config.root, 'POST'), null);
  assert.equal(transport.routeFor(`${config.root}&unexpected=value`), null);
  assert.equal(transport.routeFor(config.start.replace('synthetic-context', 'other-context')), null);
});

test('no account, media, other origins, credentials or duplicate query keys are routed', () => {
  const transport = createPublicMetadataTransport(fixture());
  for (const url of [
    `${origin}/api/v3.4/users/profiles/cosmoteid`, `${origin}/api/v3.4/users/auth/en`,
    `${origin}/video.mpd`, fixture().root.replace(origin, 'https://unrelated.invalid'),
    fixture().root.replace('https://', 'https://user:secret@'), `${fixture().root}#secret`,
    `${fixture().root}&apiKey=synthetic-fixture`, 'not-a-url', 'x'.repeat(8193),
  ]) assert.equal(transport.routeFor(url), null);
});

test('configuration fails with a fixed error and never echoes a runtime value', () => {
  for (const mutate of [
    x => { x.root = x.root.replace('SmartTVWebOS', 'Linux'); },
    x => { x.root = x.root.replace('udid=test', 'udid=hardware-id'); },
    x => { x.start += '&account=private-value'; },
    x => { x.terminalParameters += '?token=private-value'; },
    x => { x.root = 'https://private-value.invalid/'; },
  ]) {
    const config = fixture(); mutate(config);
    assert.throws(() => createPublicMetadataTransport(config), {message: 'PUBLIC_METADATA_CONFIG_INVALID'});
  }
});

test('request policy uses Linux identity and software profile without cookies or authorization', () => {
  const transport = createPublicMetadataTransport(fixture());
  const request = transport.requestFor('root');
  assert.equal(request.method, 'GET');
  assert.match(request.headers['User-Agent'], /Linux/);
  assert.equal(request.headers['X-DeviceAlias'], 'SmartTVWebOS');
  assert.deepEqual(Object.keys(request.headers).sort(), ['User-Agent', 'X-Client-Version', 'X-DeviceAlias']);
  assert.ok(Object.isFrozen(request)); assert.ok(Object.isFrozen(request.headers));
  assert.throws(() => transport.requestFor('login'), {message: 'PUBLIC_METADATA_ROLE_INVALID'});
});

test('only the observed anonymous same-provider start discovery redirect is eligible', () => {
  const transport = createPublicMetadataTransport(fixture());
  const url = `${origin}/api/v3.4/users/auth/en?returnUri=synthetic-return&c=synthetic-context`;
  assert.equal(transport.allowsStartRedirect(url), true);
  assert.equal(transport.allowsStartRedirect(url, 1), true);
  for (const [value, count] of [[url, 2], [url, -1], [url, NaN], [url + '&token=no', 0],
    [url.replace(origin, 'https://unrelated.invalid'), 0],
    [url.replace('/users/auth/en', '/users/profiles/en'), 0]]) {
    assert.equal(transport.allowsStartRedirect(value, count), false);
  }
});
