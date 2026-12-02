'use strict';

// Software frontend compatibility only. This does not describe physical hardware.
const ORIGIN = 'https://mwapi-prod.cosmotetvott.gr';
const PATHS = Object.freeze({
  root: '/api/v3.4/content/root',
  start: '/api/v3.4/content/start/en',
  terminalParameters: '/api/v3.4/content/apps/parameters/SmartTVWebOS',
});

function parse(value) {
  if (typeof value !== 'string' || value.length > 8192) return null;
  try {
    const url = new URL(value);
    if (url.origin !== ORIGIN || url.username || url.password || url.hash) return null;
    return url;
  } catch { return null; }
}

function exactKeys(url, expected) {
  const keys = [...url.searchParams.keys()].sort();
  return keys.length === expected.length && keys.every((key, index) => key === [...expected].sort()[index]);
}

function canonical(url) {
  const copy = new URL(url.href);
  copy.searchParams.sort();
  return copy.href;
}

function validRole(url, role) {
  if (!url || url.pathname !== PATHS[role]) return false;
  if (role === 'root') {
    return exactKeys(url, ['apiKey', 'clientVersion', 'language', 'model', 'udid']) &&
      !!url.searchParams.get('apiKey') && url.searchParams.get('apiKey').length <= 512 &&
      url.searchParams.get('clientVersion') === '59' && url.searchParams.get('language') === 'en' &&
      url.searchParams.get('model') === 'SmartTVWebOS' && url.searchParams.get('udid') === 'test';
  }
  if (role === 'start') return exactKeys(url, ['device']) && !!url.searchParams.get('device');
  return !url.search;
}

/**
 * A deliberately small transport policy, not a generic proxy or response cache.
 * URLs must come from the user's original frontend/configuration at runtime.
 * No provider configuration, app key, anonymous context or response is bundled.
 */
function createPublicMetadataTransport(config) {
  const urls = {};
  for (const role of Object.keys(PATHS)) {
    const url = parse(config?.[role]);
    if (!validRole(url, role)) throw new Error('PUBLIC_METADATA_CONFIG_INVALID');
    urls[role] = url;
  }
  const exact = new Map(Object.entries(urls).map(([role, url]) => [canonical(url), role]));
  return Object.freeze({
    routeFor(value, method = 'GET') {
      if (typeof method !== 'string' || method.toUpperCase() !== 'GET') return null;
      const url = parse(value);
      return url ? exact.get(canonical(url)) || null : null;
    },
    requestFor(role) {
      if (!Object.hasOwn(urls, role)) throw new Error('PUBLIC_METADATA_ROLE_INVALID');
      return Object.freeze({
        url: urls[role].href,
        method: 'GET',
        headers: Object.freeze({
          'User-Agent': 'MagentaTV-Linux-UI-Research/0.1 (Linux)',
          'X-DeviceAlias': 'SmartTVWebOS',
          'X-Client-Version': '59',
        }),
      });
    },
    allowsStartRedirect(value, redirectsTaken = 0) {
      const url = parse(value);
      return Number.isInteger(redirectsTaken) && redirectsTaken >= 0 && redirectsTaken < 2 &&
        !!url && url.pathname === '/api/v3.4/users/auth/en' &&
        exactKeys(url, ['c', 'returnUri']) && !!url.searchParams.get('c') &&
        !!url.searchParams.get('returnUri');
    },
  });
}

module.exports = { createPublicMetadataTransport };
