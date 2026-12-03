'use strict';

const TV_WIDTH = 1920;
const TV_HEIGHT = 1080;

function fitWindowLayout(bounds) {
  if (!bounds || !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height) ||
      bounds.width <= 0 || bounds.height <= 0 || bounds.width > 32768 || bounds.height > 32768) return null;
  return { zoomFactor: Math.min(bounds.width / TV_WIDTH, bounds.height / TV_HEIGHT) };
}

function installWindowLayout(win) {
  const contents = win.webContents;
  let disposed = false;
  let previousZoom = null;
  const alive = () => !disposed && !win.isDestroyed() && !contents.isDestroyed();
  function update(force = false) {
    if (!alive()) return;
    const layout = fitWindowLayout(win.getContentBounds());
    if (!layout || (!force && previousZoom === layout.zoomFactor)) return;
    contents.setZoomFactor(layout.zoomFactor);
    previousZoom = layout.zoomFactor;
  }
  const onResize = () => update();
  const onLoad = () => update(true);
  function onInput(event, input) {
    if (!alive() || input.type !== 'keyDown') return;
    if (input.key === 'F11' || input.code === 'F11') {
      event.preventDefault();
      if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen());
    } else if ((input.key === 'Escape' || input.code === 'Escape') && win.isFullScreen()) {
      // Outside native fullscreen, Escape belongs to the original TV back flow.
      event.preventDefault();
      win.setFullScreen(false);
    }
  }
  const events = ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'];
  for (const name of events) win.on(name, onResize);
  contents.on('did-finish-load', onLoad);
  contents.on('before-input-event', onInput);
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const name of events) win.removeListener(name, onResize);
    contents.removeListener('did-finish-load', onLoad);
    contents.removeListener('before-input-event', onInput);
    win.removeListener('closed', dispose);
  }
  win.once('closed', dispose);
  update(true);
  return { update, dispose };
}

module.exports = { fitWindowLayout, installWindowLayout };
