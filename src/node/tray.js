// Значок в строке меню (macOS) или в трее (Windows, Linux) с управлением
// плеером: что играет, пауза, переключение треков, лайк.
// На macOS рядом со значком по желанию показывается название трека.
// На Windows и Linux клик по значку прячет и показывает окно плеера.

const path = require('path');
const { app, Menu, Tray, nativeImage } = require('electron');
const mainWindow = require('./main-window');
const userData = require('./user-data');
const controls = require('./player-controls');
const { t } = require('./i18n');

const IS_MAC = process.platform === 'darwin';
const MAX_LABEL = 60;
const MAX_TITLE = 32;

let tray = null;

function iconPath() {
  const name = IS_MAC ? 'trayTemplate.png' : 'tray.png';
  return path.join(__dirname, '../../res/tray', name);
}

function shorten(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function showWindow() {
  const win = mainWindow.get();
  if (!win || win.isDestroyed()) {
    // Окно закрыто (на macOS приложение при этом продолжает работать):
    // создаёт его заново обработчик activate в main.js.
    app.emit('activate');
    return;
  }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function toggleWindow() {
  const win = mainWindow.get();
  if (!win || win.isDestroyed()) return;
  if (win.isVisible() && !win.isMinimized()) win.hide(); else showWindow();
}

function buildMenu(state) {
  const hasTrack = !!state.trackId;
  return Menu.buildFromTemplate([
    { label: shorten(state.title || t('nothingPlaying'), MAX_LABEL), enabled: false },
    { type: 'separator' },
    { label: state.playing ? t('pause') : t('play'), click: controls.playPause },
    { label: t('nextTrack'), click: controls.next },
    { label: t('previousTrack'), click: controls.prev },
    { type: 'separator' },
    {
      label: t('liked'),
      type: 'checkbox',
      checked: state.liked,
      enabled: hasTrack,
      click: controls.toggleLike,
    },
    { type: 'separator' },
    { label: t('showYaamp'), click: showWindow },
    { label: t('quit'), role: 'quit' },
  ]);
}

function refresh() {
  if (!tray) return;
  const { state } = controls;
  tray.setContextMenu(buildMenu(state));
  tray.setToolTip(state.title || 'Yaamp');
  if (IS_MAC) {
    const showTitle = userData.settingsData.trayTitle === true && state.title;
    tray.setTitle(showTitle ? ` ${shorten(state.title, MAX_TITLE)}` : '');
  }
}

function createTray() {
  if (tray) return tray;
  const image = nativeImage.createFromPath(iconPath());
  if (IS_MAC) image.setTemplateImage(true);
  tray = new Tray(image);
  if (!IS_MAC) {
    tray.on('click', toggleWindow);
  }
  controls.onChange(refresh);
  refresh();
  app.on('before-quit', () => {
    if (tray) tray.destroy();
    tray = null;
  });
  return tray;
}

function setTrayTitleEnabled(enabled) {
  userData.settingsData.trayTitle = !!enabled;
  userData.saveSettings();
  refresh();
}

module.exports = { createTray, setTrayTitleEnabled, refreshTray: refresh };
