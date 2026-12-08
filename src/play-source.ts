// Плейлист текущего источника (см. src/node/play-sources.js): треки,
// название над плейлистом, автозапуск, бесконечная волна и отклики волне.

const { ipcRenderer } = window.require('electron');

type YandexTrack = {
  id: string | number;
  title: string;
  durationMs?: number;
  artists: { name: string }[];
};

type SourceInfo = {
  title?: string;
  autoplay?: boolean;
  endless?: boolean;
  myWave?: boolean;
};

// Сколько треков должно оставаться впереди, прежде чем догружать волну.
const WAVE_PREFETCH_TRACKS = 3;
// Трек считается дослушанным, если до конца осталось меньше стольких секунд.
const FINISHED_TAIL_SECONDS = 5;

export function setupPlaySource(webamp: any) {
  const store = webamp.store;
  let endless = false;
  // Трек, который сейчас играет, для откликов волне.
  let playing: { url: string; elapsed: number; duration: number } | null = null;
  // Защита от лишних запросов догрузки: повторяем, только когда плейлист
  // вырос или прошло достаточно времени.
  let lastMore = { length: -1, at: 0 };

  const toWebampTrack = (track: YandexTrack) => ({
    metaData: { artist: track.artists.map((a) => a.name).join(', '), title: track.title },
    url: track.id,
    duration: Math.floor((track.durationMs || 0) / 1000),
  });

  // Добавляет треки в конец плейлиста, пропуская те, что уже в нём есть.
  function appendTracks(data: YandexTrack[]) {
    const state = store.getState();
    const existingIds = new Set(
      state.playlist.trackOrder.map((id: number) => String(state.tracks[id]?.url))
    );
    const fresh = data.filter((track) => {
      if (!track?.durationMs || existingIds.has(String(track.id))) return false;
      existingIds.add(String(track.id));
      return true;
    });
    if (fresh.length > 0) webamp.appendTracks(fresh.map(toWebampTrack));
  }

  ipcRenderer.on('setTracks', (_event: unknown, data: YandexTrack[], info: SourceInfo = {}) => {
    // Прошлый трек не отправляем как пропуск: это уже другой источник.
    playing = null;
    endless = false;
    lastMore = { length: -1, at: 0 };
    webamp.setTracksToPlay([]);
    store.dispatch({ type: 'SET_PLAYLIST_SOURCE', source: info.title || null, myWave: !!info.myWave });
    endless = !!info.endless;
    appendTracks(data);
    // Shuffle включён: новый источник тоже показываем перемешанным.
    if (store.getState().media.shuffle) {
      store.dispatch({ type: 'SHUFFLE_TRACK_ORDER' });
    }

    const [first] = store.getState().playlist.trackOrder;
    if (info.autoplay && first != null) {
      store.dispatch({ type: 'PLAY_TRACK', id: first });
    }
  });

  ipcRenderer.on('appendTracks', (_event: unknown, data: YandexTrack[]) => {
    appendTracks(data);
  });

  // Отклики волне: начало трека, дослушивание или пропуск. Сервер
  // принимает их только пока играет волна, для остальных источников
  // запросы просто игнорируются.
  const sendFeedback = (type: string, trackId: string, totalPlayedSeconds?: number) => {
    ipcRenderer.invoke('waveFeedback', { type, trackId, totalPlayedSeconds }).catch(() => {});
  };

  function onStoreChange() {
    const state = store.getState();
    const currentId = state.playlist.currentTrack;
    const track = currentId == null ? null : state.tracks[currentId];
    const url = track ? String(track.url) : null;

    if (playing && playing.url !== url) {
      const played = Math.round(playing.elapsed);
      if (endless) {
        const finished = playing.duration > 0 && playing.elapsed >= playing.duration - FINISHED_TAIL_SECONDS;
        sendFeedback(finished ? 'trackFinished' : 'skip', playing.url, played);
      }
      playing = null;
    }

    if (url && state.media.status === 'PLAYING') {
      if (!playing) {
        playing = { url, elapsed: 0, duration: Number(track.duration) || 0 };
        if (endless) sendFeedback('trackStarted', url);
      }
      playing.elapsed = Number(state.media.timeElapsed) || playing.elapsed;
    }

    // Бесконечная волна: догружаем, когда впереди осталось мало треков.
    if (endless && currentId != null) {
      const order = state.playlist.trackOrder;
      const left = order.length - 1 - order.indexOf(currentId);
      const now = Date.now();
      if (left < WAVE_PREFETCH_TRACKS && (order.length !== lastMore.length || now - lastMore.at > 15000)) {
        lastMore = { length: order.length, at: now };
        ipcRenderer.invoke('waveMore').catch(() => {});
      }
    }
  }

  store.subscribe(onStoreChange);

  // Источник с прошлого запуска (или «Мне нравится»).
  ipcRenderer.invoke('restoreSource').catch((error: unknown) => {
    console.error('Failed to restore playlist source', error);
  });

  return {
    isEndless: () => endless,
  };
}
