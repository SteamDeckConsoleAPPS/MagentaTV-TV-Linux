'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
test('provider archive boundary rejects altered, unlisted, linked and incomplete payloads', () => {
  const result = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'packaging/test', '-p', 'test_stage_provider.py'], {
    cwd: path.resolve(__dirname, '../..'), encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /Ran 6 tests/);
});
