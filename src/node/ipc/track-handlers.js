// Действия с отдельным треком: меню по правому клику в плейлисте и кнопка
// лайка. Лайки и дизлайки во время волны отправляются ей как отклик.

const playbackState = require('../playback-state');
const controls = require('../player-controls');
const { t } = require('../i18n');

function registerTrackHandlers({ client, handle, sendToRenderer, sources, playSource }) {
  const { accountData } = playbackState;
  const uid = () => accountData.uid;
  const ready = async () => {
    if (!accountData.uid && playbackState.accountReady) await playbackState.accountReady;
  };

  // ID лайкнутых треков; загружается при первом открытии меню и
  // обновляется нашими же лайками.
  let likedIds = null;
  const getLikedIds = async () => {
    await ready();
    if (!likedIds) {
      const { result } = await client.tracks.getLikedTracksIds(uid());
      likedIds = new Set(result.library.tracks.map((track) => String(track.id)));
    }
    return likedIds;
  };

  const getTrack = async (trackId) => {
    const { result } = await client.tracks.getTracks({ 'track-ids': [trackId] });
    if (!result[0]) throw new Error(t('trackNotFound', { id: trackId }));
    return result[0];
  };

  const setLiked = async (trackId, like) => {
    const id = String(trackId);
    if (like) {
      await client.tracks.likeTracks(uid(), { 'track-ids': id });
    } else {
      await client.tracks.removeLikedTracks(uid(), { 'track-ids': id });
    }
    const ids = await getLikedIds();
    if (like) ids.add(id); else ids.delete(id);
    sources.sendFeedback(like ? 'like' : 'unlike', id);
    sendToRenderer('likeChanged', { trackId: id, liked: like });
    controls.likeChanged(id, like);
    sendToRenderer('showMessage', like ? t('addedToLiked') : t('removedFromLiked'));
  };

  const dislike = async (trackId) => {
    const id = String(trackId);
    await client.tracks.dislikeTracks(uid(), { 'track-ids': id });
    (await getLikedIds()).delete(id);
    sources.sendFeedback('dislike', id);
    sendToRenderer('likeChanged', { trackId: id, liked: false });
    controls.likeChanged(id, false);
    sendToRenderer('showMessage', t('wontRecommend'));
  };

  // Собственные плейлисты пользователя, в которые можно добавлять треки.
  const getOwnPlaylists = async () => {
    await ready();
    const { result } = await client.playlists.getPlayLists(uid());
    return result
      .filter((p) => String(p.uid) === String(uid()))
      .map((p) => ({ uid: p.uid, kind: p.kind, title: p.title }));
  };

  const insertTrack = async (kind, revision, at, track) => {
    const albumId = track.albums && track.albums[0] && track.albums[0].id;
    const diff = [{ op: 'insert', at, tracks: [{ id: String(track.id), albumId }] }];
    await client.playlists.changePlaylistTracks(uid(), kind, {
      diff: JSON.stringify(diff),
      revision,
    });
  };

  handle('getTrackMenuInfo', async (event, trackId) => {
    const [track, liked, playlists] = await Promise.all([
      getTrack(trackId),
      getLikedIds(),
      getOwnPlaylists(),
    ]);
    return {
      id: String(track.id),
      title: track.title,
      liked: liked.has(String(track.id)),
      artists: (track.artists || []).map((a) => ({ id: a.id, name: a.name })),
      albums: (track.albums || []).slice(0, 1).map((a) => ({ id: a.id, title: a.title })),
      playlists,
    };
  });

  handle('isTrackLiked', async (event, { trackId }) => (await getLikedIds()).has(String(trackId)), null);
  handle('likeTrack', async (event, { trackId, like }) => setLiked(trackId, like));
  handle('dislikeTrack', async (event, { trackId }) => dislike(trackId));

  handle('trackWave', async (event, { trackId, title }) => {
    await playSource({
      type: 'wave',
      seeds: [`track:${trackId}`],
      title: title ? t('sourceTrackWaveFor', { title }) : t('sourceTrackWave'),
    });
    return true;
  });

  handle('similarTracks', async (event, { trackId }) => {
    await playSource({ type: 'similar', trackId });
    return true;
  });

  handle('addToPlaylist', async (event, { trackId, kind }) => {
    const [track, { result: playlist }] = await Promise.all([
      getTrack(trackId),
      client.playlists.getPlaylistById(uid(), kind),
    ]);
    await insertTrack(kind, playlist.revision, playlist.trackCount, track);
    sendToRenderer('showMessage', t('addedToPlaylist', { title: playlist.title }));
    return true;
  });

  handle('createPlaylistWithTrack', async (event, { trackId, title }) => {
    const name = String(title || '').trim();
    if (!name) return false;
    const [track, { result: playlist }] = await Promise.all([
      getTrack(trackId),
      client.playlists.createPlaylist(uid(), { title: name, visibility: 'private' }),
    ]);
    await insertTrack(playlist.kind, playlist.revision, 0, track);
    sendToRenderer('showMessage', t('playlistCreated', { title: name }));
    return true;
  });

  // Кнопка лайка на главном окне и в меню: действуют на играющий трек.
  controls.setLikeApi({
    isLiked: async (trackId) => (await getLikedIds()).has(String(trackId)),
    setLiked,
  });

  handle('setLike', async () => setLiked(playbackState.nowPlaying, true));
  handle('setDislike', async () => dislike(playbackState.nowPlaying));
}

module.exports = { registerTrackHandlers };
