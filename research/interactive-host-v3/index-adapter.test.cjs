'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { adaptIndexHtml } = require('./index-adapter.cjs');
// Matches the significant shipped index ordering: application scripts are after
// </body>. A before-body injection reproduces the observed unregistered adapter.
const original = '<html><body ng-app="mainApp"><div ng-view></div></body>\n' +
  '<script src="app/js/libraries.all.min.js"></script>\n' +
  '<script src="app/js/angular.all.min.js"></script>\n' +
  '<script src="app/js/components.all.min.js"></script>\n' +
  '<script src="app/js/services.all.min.js"></script>\n</html>';

test('owned adapter follows framework/application definitions and precedes parser completion', () => {
  const result = adaptIndexHtml(original);
  assert.ok(result.indexOf('/__linux/uri-compat.js') > result.indexOf('app/js/services.all.min.js'));
  assert.ok(result.indexOf('/__linux/uri-compat.js') > result.indexOf('</body>'));
  assert.ok(result.indexOf('/__linux/uri-compat.js') < result.lastIndexOf('</html>'));
  assert.equal(result.replace('<script src="/__linux/uri-compat.js"></script>\n', ''), original);
});

test('synchronous parser model registers module config before DOM-ready bootstrap', () => {
  function parse(html) {
    let framework = false, module = false, registered = false, configured = false;
    const configQueue = [];
    for (const [, src] of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
      if (src === 'app/js/libraries.all.min.js') framework = true;
      if (src === 'app/js/angular.all.min.js') { assert.equal(framework, true); module = true; }
      if (src === '/__linux/uri-compat.js' && framework && module) {
        registered = true; configQueue.push(() => { configured = true; });
      }
    }
    // EOF/DOMContentLoaded causes the framework to invoke queued configs.
    configQueue.forEach(config => config());
    return { registered, configured };
  }
  assert.deepEqual(parse(adaptIndexHtml(original)), { registered: true, configured: true });
  assert.deepEqual(parse(original.replace('</body>', '<script src="/__linux/uri-compat.js"></script></body>')),
    { registered: false, configured: false });
});

test('adapter is idempotent and repairs only its own earlier misplaced tag', () => {
  const once = adaptIndexHtml(original);
  assert.equal(adaptIndexHtml(once), once);
  const misplaced = original.replace('</body>', '<script src="/__linux/uri-compat.js"></script></body>');
  assert.equal(adaptIndexHtml(misplaced), once);
});

test('unrecognized source ordering fails with fixed errors', () => {
  for (const source of ['', '<html></html>', original.replace('</html>', ''),
    original.replace('app/js/services.all.min.js', 'unknown.js')]) {
    assert.throws(() => adaptIndexHtml(source), { message: 'INDEX_SCRIPT_ORDER_UNSUPPORTED' });
  }
  assert.throws(() => adaptIndexHtml(null), { message: 'INDEX_INPUT_INVALID' });
});
