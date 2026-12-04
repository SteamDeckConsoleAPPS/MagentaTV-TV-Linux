'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { fitWindowLayout, installWindowLayout } = require('./window-layout.cjs');

function fakeWindow() {
  const win = new EventEmitter();
  const contents = new EventEmitter();
  win.webContents = contents;
  win.bounds = { width: 1280, height: 720 };
  win.fullscreen = false;
  win.destroyed = false;
  contents.destroyed = false;
  contents.zooms = [];
  contents.isDestroyed = () => contents.destroyed;
  contents.setZoomFactor = zoom => contents.zooms.push(zoom);
  win.isDestroyed = () => win.destroyed;
  win.getContentBounds = () => win.bounds;
  win.isFullScreen = () => win.fullscreen;
  win.fullscreenChanges = [];
  win.setFullScreen = value => { win.fullscreen = value; win.fullscreenChanges.push(value); };
  return win;
}

test('TV scale uses actual content bounds uniformly across native window sizes', () => {
  for (const [width, height, zoom] of [[1280, 720, 2 / 3], [1920, 1080, 1], [3840, 2160, 2],
    [1280, 800, 2 / 3], [2560, 1080, 1], [960, 1080, 0.5]]) {
    assert.deepEqual(fitWindowLayout({ width, height }), { zoomFactor: zoom });
  }
  for (const bounds of [null, {}, { width: 0, height: 720 }, { width: 1280, height: -1 },
    { width: Infinity, height: 720 }, { width: '1280', height: 720 }]) assert.equal(fitWindowLayout(bounds), null);
});

test('resize and all native fullscreen/maximize transitions update scale without navigation or reload', () => {
  const win = fakeWindow();
  installWindowLayout(win);
  assert.deepEqual(win.webContents.zooms, [2 / 3]);
  for (const [name, width, height] of [['resize', 1440, 900], ['maximize', 1920, 1040],
    ['unmaximize', 1280, 720], ['enter-full-screen', 1920, 1080], ['leave-full-screen', 1280, 720]]) {
    win.bounds = { width, height };win.emit(name);
    assert.equal(win.webContents.zooms.at(-1), Math.min(width / 1920, height / 1080));
  }
  const count = win.webContents.zooms.length;
  win.emit('resize');assert.equal(win.webContents.zooms.length, count);
  win.webContents.emit('did-finish-load');assert.equal(win.webContents.zooms.length, count + 1);
});

test('F11 toggles native fullscreen while Escape only intercepts the fullscreen exit', () => {
  const win = fakeWindow();installWindowLayout(win);
  let prevented = 0;
  const event = { preventDefault() { prevented++; } };
  const input = values => win.webContents.emit('before-input-event', event, { type: 'keyDown', ...values });
  input({ key: 'Escape' });assert.equal(prevented, 0);assert.deepEqual(win.fullscreenChanges, []);
  input({ key: 'F11' });assert.equal(win.fullscreen, true);assert.equal(prevented, 1);
  input({ key: 'F11', isAutoRepeat: true });assert.equal(win.fullscreen, true);assert.equal(prevented, 2);
  input({ key: 'Escape' });assert.equal(win.fullscreen, false);assert.equal(prevented, 3);
  input({ code: 'F11' });input({ code: 'F11' });assert.deepEqual(win.fullscreenChanges, [true, false, true, false]);
  input({ key: 'ArrowLeft' });input({ key: 'Escape' });input({ type: 'keyUp', key: 'F11' });
  assert.equal(prevented, 5);
});

test('closed or destroyed native surfaces cannot receive delayed scaling or key events', () => {
  const win = fakeWindow();const layout = installWindowLayout(win);
  win.destroyed = true;win.emit('resize');layout.update(true);
  win.webContents.emit('before-input-event', { preventDefault() { throw Error('unreachable'); } }, { type: 'keyDown', key: 'F11' });
  assert.equal(win.webContents.zooms.length, 1);
  win.emit('closed');assert.equal(win.listenerCount('resize'), 0);
  assert.equal(win.webContents.listenerCount('before-input-event'), 0);
  assert.equal(win.webContents.listenerCount('did-finish-load'), 0);
  layout.dispose();
});
