// Temporary switch to custom webamp build
// import Webamp from 'webamp'
import Webamp from './webamp/webamp.bundle.js'
import {
  DEFAULT_WINDOW_LAYOUT,
  applySavedWindows,
  normalizeWindowPositions,
} from './yaamp-layout';
import { setupMediaSession } from './media-session';
import { setupPlaySource } from './play-source';

const { ipcRenderer } = window.require('electron');

const DEFAULT_DOCUMENT_TITLE = document.title;

let trackList: { metaData: { artist: string; title: any; }; url: string; duration: number; }[] = [];

const webamp = new Webamp({
  initialTracks: trackList,
  availableSkins: [
    { url: './skins/base-2.91.wsz', name: 'Base v2.91' },
    { url: './skins/Green-Dimension-V2.wsz', name: 'Green Dimension V2' },
    { url: './skins/MacOSXAqua1-5.wsz', name: 'Mac OSX v1.5 (Aqua)' },
    { url: './skins/Skinner_Atlas.wsz', name: 'Skinner Atlas' },
    { url: './skins/TopazAmp1-2.wsz', name: 'TopazAmp v1.2' },
    { url: './skins/Vizor1-01.wsz', name: 'Vizor v1.01' },
    { url: './skins/XMMS-Turquoise.wsz', name: 'XMMS Turquoise' },
    { url: './skins/ZaxonRemake1-0.wsz', name: 'Zaxon Remake v1.0' },
  ],
  enableHotkeys: true,
  // Prevents stackWindows(); only resizable windows include size.
  __initialWindowLayout: DEFAULT_WINDOW_LAYOUT,
});

const unsubscribeOnMinimize = webamp.onMinimize(() => {
  window.minimizeElectronWindow();
});

const unsubscribeOnClose = webamp.onClose(() => {
  window.closeElectronWindow();
  unsubscribeOnMinimize();
  unsubscribeOnClose();
});

webamp.onTrackDidChange((track: any) => {
  window.webampOnTrackDidChange(track);

  if (track && 'metaData' in track && track.metaData.title && track.metaData.artist) {
    document.title = `${track.metaData.title} - ${track.metaData.artist}`;
  } else if (track && 'defaultName' in track) {
    document.title = track.defaultName;
  } else {
    document.title = DEFAULT_DOCUMENT_TITLE;
  }

  ipcRenderer.invoke('nowPlaying', document.title);
});

async function restoreSavedLayout() {
  try {
    const settingsRaw = await ipcRenderer.invoke('getSettings');
    const settings = JSON.parse(settingsRaw);
    webamp.store.dispatch({ type: 'SET_SKIN_SMOOTHING', enabled: settings.skinSmoothing !== false });
    webamp.store.dispatch({ type: 'SET_LYRICS_IN_MARQUEE', enabled: settings.lyricsInMarquee !== false });
    if (['ru', 'en'].includes(settings.language)) {
      webamp.store.dispatch({ type: 'SET_LANGUAGE', setting: settings.language });
    }
    if (['gapless', 'fade3', 'fade6'].includes(settings.transition)) {
      webamp.store.dispatch({ type: 'SET_TRANSITION', mode: settings.transition });
    }
    applySavedWindows(webamp.store, settings.windows);
    restoreMediaSettings(settings);

    await ipcRenderer.invoke('movingWindowStarted');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await ipcRenderer.invoke('movingWindowEndedWithoutSave');
  } catch (error) {
    console.error('Failed to restore window layout', error);
  }
}

// После перетаскивания возвращает окна из-за верхнего/левого края и сохраняет
// текущие позиции окон.
ipcRenderer.on('lockWindow', () => {
  const genWindows = webamp.store.getState().windows.genWindows;
  const { positions, shift } = normalizeWindowPositions(
    Object.fromEntries(
      Object.entries(genWindows).map(([windowId, w]: [string, any]) => [windowId, w.position])
    ),
    (windowId) => !!genWindows[windowId]?.open
  );

  if (shift.x || shift.y) {
    webamp.store.dispatch({ type: 'UPDATE_WINDOW_POSITIONS', positions, absolute: false });
    ipcRenderer.invoke('moveWindowBy', { dx: -shift.x, dy: -shift.y });
  }

  for (const [windowId, position] of Object.entries(positions)) {
    ipcRenderer.invoke('saveWindowState', { windowId, x: position.x, y: position.y });
  }
});

// Громкость, баланс и повтор переживают перезапуск (#2). Shuffle не
// восстанавливаем: в Yaamp он перемешивает сам плейлист.
function restoreMediaSettings(settings: any) {
  const { store } = webamp;
  if (typeof settings.volume === 'number') {
    store.dispatch({ type: 'SET_VOLUME', volume: Math.max(0, Math.min(100, Math.round(settings.volume))) });
  }
  if (typeof settings.balance === 'number') {
    store.dispatch({ type: 'SET_BALANCE', balance: Math.max(-100, Math.min(100, Math.round(settings.balance))) });
  }
  if (typeof settings.repeat === 'boolean' && settings.repeat !== store.getState().media.repeat) {
    store.dispatch({ type: 'TOGGLE_REPEAT' });
  }
}

// Ползунок громкости шлёт много изменений подряд: пишем на диск, когда он
// остановился.
function persistMediaSettings() {
  const pick = () => {
    const { volume, balance, repeat } = webamp.store.getState().media;
    return { volume, balance, repeat };
  };
  let last = pick();
  let timer: number | undefined;
  webamp.store.subscribe(() => {
    const next = pick();
    if (next.volume === last.volume && next.balance === last.balance && next.repeat === last.repeat) {
      return;
    }
    last = next;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      ipcRenderer.invoke('setMediaSettings', last).catch(() => {});
    }, 400);
  });
}

// Сохраняет видимость окон при любом её изменении: кнопки EQ/PL, крестики
// окон, контекстное меню, хоткеи. Раньше часть этих путей состояние не
// сохраняла, и закрытые окна открывались снова после перезапуска (#82).
function persistWindowVisibility() {
  const getOpenWindows = () => {
    const genWindows = webamp.store.getState().windows.genWindows;
    return Object.fromEntries(
      Object.entries(genWindows).map(([windowId, w]: [string, any]) => [windowId, !!w.open])
    );
  };

  let lastOpen = getOpenWindows();
  webamp.store.subscribe(() => {
    const open = getOpenWindows();
    for (const [windowId, visible] of Object.entries(open)) {
      if (lastOpen[windowId] !== visible) {
        ipcRenderer.invoke('saveWindowState', { windowId, visible });
      }
    }
    lastOpen = open;
  });
}

webamp.renderWhenReady(document.getElementById('app')).then(() => {
  // Раскладку восстанавливаем первой: ошибка в интеграциях с ОС (превью,
  // кнопки панели задач) не должна оставлять окна в раскладке по умолчанию.
  // Подписку на видимость ставим после восстановления, чтобы раскладка по
  // умолчанию не перезаписала сохранённую.
  restoreSavedLayout().then(() => {
    persistWindowVisibility();
    persistMediaSettings();
  });
  try {
    window.webampRendered();
  } catch (error) {
    console.error('Failed to set up window integrations', error);
  }
});

window.webampPlay = function () {
  webamp.play();
};

window.webampPause = function () {
  webamp.pause();
};

window.webampNext = function () {
  webamp.nextTrack();
};

window.webampPrevious = function () {
  webamp.previousTrack();
};

window.centerWindowsInView = function () {
  webamp.centerWindowsInView();
};

window.webampSetVolume = function (volume: number) {
  if (webamp.store) {
    webamp.store.dispatch({ type: 'SET_VOLUME', volume: Math.max(0, Math.min(100, volume)) });
  }
};

window.webampPlayFirstTrack = function () {
  if (webamp.store) {
    const state = webamp.store.getState();
    const trackOrder = state.playlist.trackOrder;
    if (trackOrder && trackOrder.length > 0) {
      const firstTrackId = trackOrder[0];
      webamp.store.dispatch({ type: 'PLAY_TRACK', id: firstTrackId });
    }
  }
};

ipcRenderer.invoke('getSkin').then((rs: any) => {
  if (rs) {
    webamp.setSkinFromClient(rs);
  }
});

ipcRenderer.invoke('getEq').then(async (rs: any) => {
  if (rs) {
    await webamp.setEqFromClient(rs);
  }
  // AUTO включаем после сохранённого эквалайзера: иначе его загрузка
  // выглядела бы как ручная правка и сразу выключила бы AUTO.
  const settings = JSON.parse(await ipcRenderer.invoke('getSettings'));
  if (settings.eqAuto) {
    webamp.store.dispatch({ type: 'SET_EQ_AUTO', value: true });
  }
});

setupPlaySource(webamp);

ipcRenderer.on("setLoader", (event:any) => {
  const el = document.createElement('div');
  el.classList.add('spinner');
  const box = document.getElementById('playlist-window');
  box?.appendChild(el);
});

ipcRenderer.on("hideLoader", (event:any) => {
  document.querySelector(".spinner")?.remove();
});

ipcRenderer.on("showMessage", (event:any, data: any) => {
  const el = document.createElement('div');
  el.classList.add('message');
  el.innerHTML = data;
  const box = document.getElementById('playlist-window');
  box?.appendChild(el);

  setTimeout(() => document.querySelector(".message")?.remove(), 1000);
});

// Запускает воспроизведение: продолжает с паузы, а у остановленного плеера
// без текущего трека начинает с первого трека плейлиста.
function resumePlayback() {
  const status = webamp.getMediaStatus();
  if (status === "PAUSED") {
    webamp.play();
  } else if (status === "STOPPED") {
    const state = webamp.store.getState();
    const trackOrder = state.playlist.trackOrder;
    const currentTrack = state.playlist.currentTrack;

    if (currentTrack !== null && currentTrack !== undefined) {
      webamp.play();
    } else if (trackOrder && trackOrder.length > 0) {
      const firstTrackId = trackOrder[0];
      webamp.store.dispatch({ type: 'PLAY_TRACK', id: firstTrackId });
    }
  }
}

ipcRenderer.on("playPause", (event:any) => {
  if (webamp.getMediaStatus() === "PLAYING") {
    webamp.pause();
  } else {
    resumePlayback();
  }
});

setupMediaSession({ webamp, resume: resumePlayback });

// Обновляет кнопку воспроизведения на Touch Bar только при смене статуса.
let lastMediaStatus: string | null = null;
function syncPlayButton() {
  const status = webamp.getMediaStatus();
  if (status === lastMediaStatus) return;
  lastMediaStatus = status;
  ipcRenderer.invoke('isPlay', status === "PLAYING" ? 0 : 1);
}
webamp.store.subscribe(syncPlayButton);
syncPlayButton();

// Название текущего трека для трея и строки меню.
let lastTrackTitle: string | null = null;
function syncTrackTitle() {
  const state = webamp.store.getState();
  const id = state.playlist.currentTrack;
  const track = id == null ? null : state.tracks[id];
  const title = track
    ? [track.artist, track.title].filter(Boolean).join(' — ') || track.defaultName || ''
    : '';
  if (title === lastTrackTitle) return;
  lastTrackTitle = title;
  ipcRenderer.invoke('currentTrackTitle', title);
}
webamp.store.subscribe(syncTrackTitle);

// <html lang> — язык интерфейса; по нему подписаны кнопки на панели задач Windows.
function syncDocumentLanguage() {
  const language = webamp.store.getState().display.language;
  if (document.documentElement.lang !== language) document.documentElement.lang = language;
}
syncDocumentLanguage();
webamp.store.subscribe(syncDocumentLanguage);
syncTrackTitle();

ipcRenderer.on("prevTrack", (event:any) => {
  webamp.previousTrack();
});

ipcRenderer.on("nextTrack", (event:any) => {
  webamp.nextTrack();
});

ipcRenderer.on("setVolume", (event:any, volume: number) => {
  window.webampSetVolume(volume);
});

// Глобальные клавиши громкости: шаг громкости и подпись в бегущей строке.
let volumeMessageTimer: number | undefined;
ipcRenderer.on("volumeStep", (event:any, delta: number) => {
  const volume = Math.max(0, Math.min(100, webamp.store.getState().media.volume + delta));
  window.webampSetVolume(volume);
  const message = webamp.store.getState().display.language === 'ru'
    ? `Громкость: ${volume}%`
    : `Volume: ${volume}%`;
  webamp.store.dispatch({ type: 'SET_USER_MESSAGE', message });
  window.clearTimeout(volumeMessageTimer);
  volumeMessageTimer = window.setTimeout(() => {
    if (webamp.store.getState().userInput.userMessage === message) {
      webamp.store.dispatch({ type: 'UNSET_USER_MESSAGE' });
    }
  }, 1000);
});
