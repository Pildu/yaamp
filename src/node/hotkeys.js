// Глобальные горячие клавиши: работают, даже когда плеер в фоне.
// На macOS — ⌃⌥⌘ + клавиша, на Windows и Linux — Ctrl+Alt + клавиша.
// Сочетание, уже занятое другой программой, просто пропускается.

const { globalShortcut } = require('electron');
const controls = require('./player-controls');

const MODIFIER = process.platform === 'darwin' ? 'Control+Alt+Command' : 'Control+Alt';
const VOLUME_STEP = 5;

const BINDINGS = [
  ['Left', controls.prev],
  ['Right', controls.next],
  ['Space', controls.playPause],
  ['Up', () => controls.volumeStep(VOLUME_STEP)],
  ['Down', () => controls.volumeStep(-VOLUME_STEP)],
  ['L', controls.toggleLike],
];

let registered = [];

function disableHotkeys() {
  registered.forEach((accelerator) => globalShortcut.unregister(accelerator));
  registered = [];
}

function enableHotkeys() {
  disableHotkeys();
  for (const [key, action] of BINDINGS) {
    const accelerator = `${MODIFIER}+${key}`;
    try {
      if (globalShortcut.register(accelerator, action)) {
        registered.push(accelerator);
      }
    } catch (error) {
      console.error('[hotkeys]', accelerator, error);
    }
  }
  return registered;
}

function setHotkeysEnabled(enabled) {
  if (enabled) enableHotkeys(); else disableHotkeys();
}

module.exports = { setHotkeysEnabled, disableHotkeys };
