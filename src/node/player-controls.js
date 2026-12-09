// Управление плеером из главного процесса: глобальные горячие клавиши и
// значок в трее/строке меню. Команды уходят в окно плеера; здесь же
// собирается состояние для меню трея: что играет, идёт ли воспроизведение,
// лайкнут ли трек.

const mainWindow = require('./main-window');
const { t } = require('./i18n');

const state = { title: '', playing: false, liked: false, trackId: null };
const listeners = new Set();
let likeApi = null;

function send(channel, ...args) {
  const win = mainWindow.get();
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

function update(patch) {
  let changed = false;
  for (const key of Object.keys(patch)) {
    if (state[key] !== patch[key]) {
      state[key] = patch[key];
      changed = true;
    }
  }
  if (changed) listeners.forEach((fn) => fn(state));
}

// Обработчики треков сообщают, как проверить и поменять лайк.
function setLikeApi(api) {
  likeApi = api;
}

async function trackChanged(trackId) {
  const id = trackId == null ? null : String(trackId).split(':')[0];
  update({ trackId: id, liked: false });
  if (!id || !likeApi) return;
  try {
    const liked = await likeApi.isLiked(id);
    if (state.trackId === id) update({ liked });
  } catch (error) {
    console.error('[player-controls] like state', error);
  }
}

function likeChanged(trackId, liked) {
  if (state.trackId != null && String(trackId) === state.trackId) update({ liked });
}

async function toggleLike() {
  if (!likeApi || !state.trackId) return;
  try {
    await likeApi.setLiked(state.trackId, !state.liked);
  } catch (error) {
    console.error('[player-controls] toggle like', error);
    send('showMessage', t('likeFailed'));
  }
}

module.exports = {
  state,
  onChange: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  update,
  setLikeApi,
  trackChanged,
  likeChanged,
  playPause: () => send('playPause'),
  next: () => send('nextTrack'),
  prev: () => send('prevTrack'),
  volumeStep: (delta) => send('volumeStep', delta),
  toggleLike,
};
