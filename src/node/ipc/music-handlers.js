const { ipcMain } = require('electron');
const { getTrackUrl } = require('yandex-music-client/trackUrl');
const mainWindow = require('../main-window');
const playbackState = require('../playback-state');
const userData = require('../user-data');
const history = require('../history');
const { rpc, sessionId } = require('../discord');
const { createPlaySources } = require('../play-sources');
const { registerTrackHandlers } = require('./track-handlers');
const { registerLyricsHandlers } = require('./lyrics-handlers');
const { registerCatalogHandlers } = require('./catalog-handlers');
const controls = require('../player-controls');
const { normalizeRotorSeeds } = require('yandex-music-client/rotorSession');
const { t } = require('../i18n');

const DEFAULT_WHEEL_SEEDS = ['user:onyourwave'];
const RADIO_FROM = 'web-main-rup-radio-main';

function sendToRenderer(channel, ...args) {
  mainWindow.get()?.webContents.send(channel, ...args);
}

const API_ERROR_MESSAGE = () => t('apiError');

// Регистрирует IPC-обработчик, который при ошибке API убирает лоадер и
// показывает сообщение, а затем пробрасывает ошибку вызывающему коду.
function handle(channel, fn, errorMessage = API_ERROR_MESSAGE) {
  ipcMain.handle(channel, async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      console.error(`[${channel}]`, error);
      // errorMessage === null: вызывающий код сам показывает ошибку.
      if (errorMessage !== null) {
        sendToRenderer('hideLoader');
        sendToRenderer('showMessage', typeof errorMessage === 'function' ? errorMessage() : errorMessage);
      }
      throw error;
    }
  });
}

function logError(context) {
  return (error) => console.error(`[${context}]`, error);
}

function registerMusicHandlers(client) {
  const { accountData } = playbackState;
  const sources = createPlaySources({
    client, accountData, userData, sendToRenderer, accountReady: playbackState.accountReady,
  });

  // Сменить источник плейлиста; nowPlaylist нужен меню («Рекомендации по
  // плейлисту»), он заполнен только для плейлистов.
  const playSource = (source) => {
    playbackState.nowPlaylist = source.type === 'playlist'
      ? { uid: source.uid, kind: source.kind, title: source.title }
      : [];
    return sources.play(source);
  };

  registerTrackHandlers({ client, handle, sendToRenderer, sources, playSource });
  registerLyricsHandlers({ client, handle, getToken: () => userData.yaAuthToken });
  registerCatalogHandlers({ client, handle, playSource });

  handle('restoreSource', async () => sources.restore());
  handle('waveMore', async () => sources.loadMore());
  handle('waveFeedback', async (event, { type, trackId, totalPlayedSeconds }) => {
    sources.sendFeedback(type, trackId, totalPlayedSeconds != null ? { totalPlayedSeconds } : {});
  });

  handle('getLikedTracks', async () => {
    playbackState.nowPlaylist = [];
    const likeTrackIDs = [];

    await client.tracks.getLikedTracksIds(client, accountData.uid).then((data) => {
      data.result.library.tracks.forEach((element) => {
        likeTrackIDs.push(element.id);
      });
    });

    return client.tracks.getTracks({ 'track-ids': likeTrackIDs });
  });

  const updateTrackMetadata = async (trackid) => {
    const trackData = await client.tracks.getTracks({ 'track-ids': [trackid] });
    const element = trackData.result[0];
    if (!element) return;

    playbackState.currentTrackMetadata = element;
    sendToRenderer('trackMetadata', element);
    if (history.addTrack(element)) {
      sendToRenderer('historyUpdated', history.entries);
    }

    const artist = element.artists.map((a) => a.name);
    rpc.setActivity({
      details: `${element.title}`,
      state: `${artist.join(', ')}`,
      largeImageKey: 'https://' + element.coverUri.replace('%%', '200x200'),
      largeImageText: `${artist.join(', ')} - ${element.title}`,
      smallImageKey: 'https://raw.githubusercontent.com/Pildu/yaamp/main/res/icon.png',
      smallImageText: 'Yaamp',
      buttons: [
        {
          label: 'Listen to this track',
          url: `https://music.yandex.ru/track/${element.id}`,
        },
      ],
    }).catch(logError('discord'));
  };

  // Трек начал играть: «сейчас играет», статистика прослушивания и
  // метаданные (они же уходят в Discord и окно «Сейчас играет»).
  const trackStarted = (trackid) => {
    playbackState.nowPlaying = trackid;
    controls.trackChanged(trackid);

    // Статистика прослушивания и метаданные не должны задерживать или
    // ломать воспроизведение, поэтому их ошибки только логируются.
    client.tracks.playAudio({
      'track-id': trackid,
      from: RADIO_FROM,
      timestamp: new Date().toISOString(),
      uid: accountData.uid,
      'play-id': sessionId,
    }).catch(logError('playAudio'));

    if (!/^.*-.*-.*-.*-.*$/.test(trackid)) {
      updateTrackMetadata(trackid).catch(logError('trackMetadata'));
    }
  };

  handle('getTrackByID', async (event, trackid) => {
    if (trackid.includes('blob')) {
      return trackid;
    }
    playbackState.nowPlaying = trackid;
    const data = await getTrackUrl(client, trackid);
    trackStarted(trackid);
    return data;
  }, () => t('trackLoadFailed'));

  // Ссылка на следующий трек заранее, для перехода без паузы: без
  // побочных эффектов, трек ещё не играет. Ошибку покажет обычная загрузка.
  handle('resolveTrackUrl', async (event, trackid) => getTrackUrl(client, trackid), null);

  // Заранее загруженный трек начал играть.
  handle('trackStarted', async (event, trackid) => {
    trackStarted(trackid);
    return true;
  }, null);

  handle('getUserPlaylists', async () => {
    const userPlaylists = [];

    await client.playlists.getPlayLists(client, accountData.uid).then((data) => {
      data.result.forEach((element) => {
        userPlaylists.push({ title: element.title, uid: element.uid, kind: element.kind });
      });
    });

    return userPlaylists;
  });

  const getWheelSeeds = () => userData.settingsData.wheelSeeds || DEFAULT_WHEEL_SEEDS;

  const saveWheelSeeds = (seeds) => {
    userData.settingsData.wheelSeeds = seeds;
    userData.saveSettings();
  };

  const fetchWheelWaves = async () => {
    const { waves } = await client.wheel.getNewWheelWaves({
      context: {
        type: 'WAVE',
        data: { seeds: getWheelSeeds() },
      },
      feedbacks: [],
    });
    return waves;
  };

  handle('getWheelWaves', async () => fetchWheelWaves());

  handle('resetWheel', async () => {
    saveWheelSeeds(DEFAULT_WHEEL_SEEDS);
    return fetchWheelWaves();
  });

  handle('setWave', async (event, data) => {
    if (data.seeds) {
      saveWheelSeeds(data.seeds);
    }
    await playSource({ type: 'wave', seeds: normalizeRotorSeeds(data), title: data.name });
    return true;
  });

  handle('setPlaylist', async (event, data) => {
    await playSource({ type: 'playlist', uid: data.uid, kind: data.kind, title: data.title });
    return true;
  });

  handle('getUserArtists', async () => {
    const userArtists = [];

    await client.artists.getArtists(client, accountData.uid).then((data) => {
      data.result.forEach((element) => {
        userArtists.push({ title: element.name, id: element.id });
      });
    });

    return userArtists;
  });

  handle('setArtist', async (event, data) => {
    await playSource({ type: 'artist', id: data.id, title: data.title });
    return true;
  });

  handle('getUserAlbums', async () => {
    const userAlbumsIds = [];
    const userAlbums = [];

    await client.albums.getAlbums(client, accountData.uid).then((data) => {
      data.result.forEach((element) => {
        userAlbumsIds.push(element.id);
      });
    });

    await client.albums.getAlbumsByIds({ 'album-ids': userAlbumsIds }).then((data) => {
      data.result.forEach((element) => {
        if (element.type !== 'podcast') {
          userAlbums.push({
            title: element.artists[0].name + ' - ' + element.title,
            id: element.id,
          });
        }
      });
    });

    return userAlbums;
  });

  handle('setAlbum', async (event, data) => {
    await playSource({ type: 'album', id: data.id });
    return true;
  });

  handle('getRotor', async () => {
    const stations = [];

    await client.rotor.getStationsList('ru').then((data) => {
      data.result.forEach((element) => {
        stations.push({
          title: element.station.name,
          id: element.station.id.type + ':' + element.station.id.tag,
        });
      });
    });

    return stations;
  });

  handle('setRotor', async (event, data) => {
    await playSource({ type: 'wave', seeds: [data.id], title: data.title });
    return true;
  });

  handle('setMywave', async () => {
    await playSource({ type: 'wave', seeds: ['user:onyourwave'], title: t('sourceMyWave') });
    return true;
  });

  handle('setMyloved', async () => {
    await playSource({ type: 'liked' });
    return true;
  });

  handle('search', async (event, data) => {
    let best = [];

    await client.search.getSearchSuggest(data.searchText).then((searchData) => {
      if (searchData.result.best) {
        if (searchData.result.best.type === 'artist') {
          best = [{
            type: searchData.result.best.type,
            id: searchData.result.best.result.id,
            name: searchData.result.best.result.name,
          }];
        }
        if (searchData.result.best.type === 'album') {
          best = [{
            type: searchData.result.best.type,
            id: searchData.result.best.result.id,
            name: searchData.result.best.result.title,
          }];
        }
      }
    });

    return best;
  });

  handle('lendings', async () => {
    const ALL_LANDING_BLOCKS = ['personalplaylists'];
    const allBlocks = ALL_LANDING_BLOCKS.join(',');

    return client.landing.getLandingBlocks(allBlocks).then((data) => {
      return data.result.blocks[0].entities;
    });
  });



  handle('nowPlaylist', async () => playbackState.nowPlaylist);

  handle('getCurrentTrackMetadata', async () => playbackState.currentTrackMetadata);

  handle('getHistory', async () => history.entries);

  handle('clearHistory', async () => {
    history.clearHistory();
    sendToRenderer('historyUpdated', history.entries);
    return true;
  });

  handle('setPlaylistRecomendation', async (event, data) => {
    await playSource({ type: 'recommendations', uid: data.uid, kind: data.kind, title: data.title && t('sourceRecommendationsFor', { title: data.title }) });
    return true;
  });
}

module.exports = { registerMusicHandlers };
