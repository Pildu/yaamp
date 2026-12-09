// Источники плейлиста: «Мне нравится», плейлист, альбом, исполнитель, волна...
//
// Источник загружает треки, отдаёт их плейлисту вместе с названием и
// запоминается в настройках, чтобы при следующем запуске открыть его снова.
// Волны (Моя волна, волна по треку, станции, колесо) работают через сессии
// ротора: треки догружаются по мере прослушивания, а пропуски, дослушивания
// и лайки отправляются обратно, чтобы волна подстраивалась.

const { t } = require('./i18n');

const WAVE_FROM = 'desktop_win-home-playlist_of_the_day-playlist-default';

function trackIdsOf(items) {
  return items.map((item) => (item && item.id !== undefined ? item.id : item));
}

function createPlaySources({ client, accountData, userData, sendToRenderer, accountReady }) {
  const getUid = async () => {
    if (!accountData.uid && accountReady) await accountReady;
    return accountData.uid;
  };

  // Растёт при каждой смене источника: по нему устаревшие загрузки
  // понимают, что пользователь уже переключился.
  let generation = 0;
  let current = null;
  // Сессия волны: { sessionId, batchId, queueHead, ids, loading }.
  let wave = null;

  const getTracks = async (ids) => {
    if (ids.length === 0) return [];
    const { result } = await client.tracks.getTracks({ 'track-ids': ids });
    return result;
  };

  const startWave = async (seeds) => {
    const session = (await client.rotor.createRotorSession({
      seeds,
      includeTracksInResponse: true,
      includeWaveModel: true,
      interactive: true,
    })).result;
    const tracks = session.sequence.map((item) => item.track).filter(Boolean);
    wave = {
      sessionId: session.radioSessionId,
      batchId: session.batchId,
      queueHead: tracks[0] && tracks[0].id,
      ids: new Set(tracks.map((track) => String(track.id))),
      loading: false,
    };
    sendFeedback('radioStarted');
    return { tracks, waveName: session.wave && session.wave.name };
  };

  const loaders = {
    async liked() {
      const { result } = await client.tracks.getLikedTracksIds(await getUid());
      return { tracks: await getTracks(trackIdsOf(result.library.tracks)), title: t('liked') };
    },

    async playlist(source) {
      const { result } = await client.playlists.getPlaylistById(source.uid, source.kind);
      return { tracks: await getTracks(trackIdsOf(result.tracks)), title: result.title };
    },

    async album(source) {
      const { result } = await client.albums.getAlbumsWithTracks(source.id);
      const tracks = await getTracks(trackIdsOf(result.volumes.flat()));
      const artist = result.artists && result.artists[0] ? `${result.artists[0].name} — ` : '';
      return { tracks, title: `${artist}${result.title}` };
    },

    async artist(source) {
      const { result } = await client.artists.getPopularTracks(source.id);
      const tracks = await getTracks(result.tracks);
      const artist = tracks
        .flatMap((track) => track.artists || [])
        .find((a) => String(a.id) === String(source.id));
      return { tracks, title: source.title || (artist && artist.name) || t('sourceArtist') };
    },

    async chart() {
      const { result } = await client.landing.getChart('russia');
      const tracks = (result.chart.tracks || []).map((item) => item.track).filter(Boolean);
      return { tracks, title: t('sourceChart') };
    },

    async similar(source) {
      const { result } = await client.tracks.getSimilarTracks(source.trackId);
      const title = result.track ? t('sourceSimilarTo', { title: result.track.title }) : t('sourceSimilar');
      return { tracks: result.similarTracks || [], title };
    },

    async recommendations(source) {
      const REQUESTS = 25;
      const CONCURRENCY = 5;
      const ids = [];
      for (let i = 0; i < REQUESTS; i += CONCURRENCY) {
        const batch = Array.from({ length: Math.min(CONCURRENCY, REQUESTS - i) }, () =>
          client.playlists.getRecommendations(source.uid, source.kind)
        );
        for (const { result } of await Promise.all(batch)) {
          ids.push(...trackIdsOf(result.tracks));
        }
      }
      return { tracks: await getTracks([...new Set(ids)]), title: source.title || t('sourceRecommendations') };
    },

    async wave(source) {
      const { tracks, waveName } = await startWave(source.seeds);
      return { tracks, title: source.title || waveName || t('sourceMyWave') };
    },
  };

  // Загружает источник и заменяет им плейлист. autoplay: сразу играть
  // первый трек (при восстановлении на старте не играем).
  // persist: запомнить как источник для следующего запуска.
  async function play(source, { autoplay = true, persist = true } = {}) {
    const loader = loaders[source && source.type];
    if (!loader) throw new Error(t('unknownSource', { type: source && source.type }));

    const myGeneration = ++generation;
    wave = null;
    sendToRenderer('setLoader');
    try {
      const { tracks, title } = await loader(source);
      if (myGeneration !== generation) return false;

      current = { ...source, title };
      const myWave = source.type === 'wave' && (source.seeds || []).includes('user:onyourwave');
      sendToRenderer('setTracks', tracks, { title, autoplay, endless: wave != null, myWave });

      if (persist) {
        userData.settingsData.lastSource = current;
        userData.saveSettings();
      }
      return true;
    } finally {
      if (myGeneration === generation) sendToRenderer('hideLoader');
    }
  }

  // Догружает следующую порцию треков волны в конец плейлиста.
  async function loadMore() {
    if (!wave || wave.loading) return false;
    const session = wave;
    const myGeneration = generation;
    session.loading = true;
    try {
      const { result } = await client.rotor.getRotorSessionTracks(session.sessionId, [session.queueHead]);
      if (myGeneration !== generation || wave !== session) return false;

      const tracks = result.sequence
        .map((item) => item.track)
        .filter((track) => track && !session.ids.has(String(track.id)));
      if (result.batchId) session.batchId = result.batchId;
      if (result.sequence[0] && result.sequence[0].track) {
        session.queueHead = result.sequence[0].track.id;
      }
      tracks.forEach((track) => session.ids.add(String(track.id)));
      if (tracks.length > 0) sendToRenderer('appendTracks', tracks);
      return tracks.length > 0;
    } finally {
      session.loading = false;
    }
  }

  // Отклик волне: trackStarted, trackFinished, skip, like, dislike...
  function sendFeedback(type, trackId, extra = {}) {
    if (!wave) return;
    const event = { type, timestamp: new Date().toISOString(), from: WAVE_FROM, ...extra };
    if (trackId) event.trackId = String(trackId);
    client.request.request({
      method: 'POST',
      url: '/rotor/session/{radioSessionId}/feedback',
      path: { radioSessionId: wave.sessionId },
      body: { event, batchId: wave.batchId },
      mediaType: 'application/json',
    }).catch((error) => console.error(`[waveFeedback ${type}]`, error));
  }

  // Источник с прошлого запуска; по умолчанию «Мне нравится».
  function restore() {
    const last = userData.settingsData.lastSource;
    const source = last && loaders[last.type] ? last : { type: 'liked' };
    return play(source, { autoplay: false }).catch((error) => {
      if (source.type === 'liked') throw error;
      // Запасной вариант не перезаписывает сохранённый источник: при
      // следующем запуске попробуем восстановить его снова.
      console.error('[restoreSource]', error);
      return play({ type: 'liked' }, { autoplay: false, persist: false });
    });
  }

  return {
    play,
    loadMore,
    sendFeedback,
    restore,
    get current() { return current; },
    get isWave() { return wave != null; },
  };
}

module.exports = { createPlaySources };
