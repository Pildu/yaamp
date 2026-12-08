// Медиа-клавиши и системная карточка «Сейчас играет» (macOS Now Playing,
// Windows SMTC, MPRIS в Linux) через Media Session API.
//
// Без своих обработчиков play/pause Chromium ставит на паузу сам <audio>
// в обход webamp: звук останавливается, а плеер продолжает показывать
// воспроизведение. Поэтому все действия идут через store webamp, а статус,
// метаданные и позиция отдаются системе из его состояния (#49).

const { ipcRenderer } = window.require('electron');

type YandexTrack = {
  id: string | number;
  title?: string;
  artists?: { name: string }[];
  albums?: { title?: string }[];
  coverUri?: string;
};

type Options = {
  webamp: any;
  // Пуск с учётом остановленного плеера и пустого текущего трека.
  resume: () => void;
};

const COVER_SIZES = ['200x200', '400x400', '1000x1000'];

function coverArtwork(coverUri?: string): MediaImage[] {
  if (!coverUri) return [];
  return COVER_SIZES.map((size) => ({
    src: `https://${coverUri.replace('%%', size)}`,
    sizes: size,
    type: 'image/jpeg',
  }));
}

export function setupMediaSession({ webamp, resume }: Options) {
  const ms = navigator.mediaSession;
  if (!ms) return;

  const store = webamp.store;
  const getState = () => store.getState();

  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => resume()],
    ['pause', () => {
      if (webamp.getMediaStatus() === 'PLAYING') webamp.pause();
    }],
    ['stop', () => webamp.stop()],
    ['nexttrack', () => webamp.nextTrack()],
    ['previoustrack', () => webamp.previousTrack()],
    ['seekto', (details) => {
      if (details.seekTime != null) webamp.seekToTime(details.seekTime);
    }],
    ['seekforward', (details) => webamp.seekForward(details.seekOffset || 10)],
    ['seekbackward', (details) => webamp.seekBackward(details.seekOffset || 10)],
  ];
  for (const [action, handler] of handlers) {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      // Действие не поддерживается этой версией Chromium.
    }
  }

  const currentTrack = () => {
    const state = getState();
    const id = state.playlist.currentTrack;
    return id == null ? null : state.tracks[id];
  };

  // Метаданные из плейлиста приходят сразу, обложка и альбом из Яндекса
  // чуть позже (событие trackMetadata). Подробные данные применяем, только
  // если они относятся к текущему треку.
  const setBasicMetadata = () => {
    const track = currentTrack();
    if (!track) {
      ms.metadata = null;
      return;
    }
    const meta = track.metaData || {};
    ms.metadata = new MediaMetadata({
      title: meta.title || track.defaultName || '',
      artist: meta.artist || '',
      album: meta.album || '',
    });
  };

  ipcRenderer.on('trackMetadata', (_event: unknown, data: YandexTrack) => {
    const track = currentTrack();
    if (!track || !data || String(track.url) !== String(data.id)) return;
    ms.metadata = new MediaMetadata({
      title: data.title || '',
      artist: (data.artists || []).map((a) => a.name).join(', '),
      album: data.albums?.[0]?.title || '',
      artwork: coverArtwork(data.coverUri),
    });
  });

  let lastTrackId: number | null | undefined;
  let lastStatus: string | undefined;
  let lastPosition = { duration: -1, elapsed: -1, at: 0 };

  const updatePosition = (force: boolean) => {
    if (!ms.setPositionState) return;
    const state = getState();
    const track = currentTrack();
    const duration = Number(track?.duration) || 0;
    const elapsed = Number(state.media.timeElapsed) || 0;
    if (!duration) return;

    // Система сама двигает позицию, пока идёт воспроизведение; обновляем
    // её только при смене трека/статуса или перемотке.
    const now = performance.now();
    const playing = state.media.status === 'PLAYING';
    const expected = lastPosition.elapsed + (playing ? (now - lastPosition.at) / 1000 : 0);
    if (!force && lastPosition.duration === duration && Math.abs(elapsed - expected) < 2) {
      return;
    }

    try {
      ms.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(Math.max(elapsed, 0), duration),
      });
      lastPosition = { duration, elapsed, at: now };
    } catch {
      // Некорректная позиция (например, длительность ещё не известна).
    }
  };

  const sync = () => {
    const state = getState();
    const trackId = state.playlist.currentTrack;
    const status = state.media.status;

    const trackChanged = trackId !== lastTrackId;
    const statusChanged = status !== lastStatus;

    if (trackChanged) {
      lastTrackId = trackId;
      setBasicMetadata();
    }
    if (statusChanged) {
      lastStatus = status;
      // Остановленный плеер с выбранным треком для системы «на паузе»:
      // так клавиша play продолжает воспроизведение.
      ms.playbackState =
        status === 'PLAYING' ? 'playing' : trackId != null ? 'paused' : 'none';
    }
    updatePosition(trackChanged || statusChanged);
  };

  store.subscribe(sync);
  sync();
}
