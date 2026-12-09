// Каталог Яндекс Музыки для меню «Что играть»: чарт, новые релизы,
// новые плейлисты, подкасты и аудиокниги. Списки кешируются на полчаса:
// меню открывается часто, а каталог меняется редко.

const { t } = require('../i18n');

const CACHE_MS = 30 * 60 * 1000;
const MENU_LIMIT = 40;

function albumTitle(album) {
  const artist = album.artists && album.artists[0] ? `${album.artists[0].name} — ` : '';
  return `${artist}${album.title}`;
}

// Альбом из элемента блока каталога: «album» или «album-chart-item».
function albumOfEntity(entity) {
  if (!entity || !entity.data) return null;
  if (entity.type === 'album') return entity.data;
  if (entity.type === 'album-chart-item') return entity.data.album || null;
  return null;
}

function registerCatalogHandlers({ client, handle, playSource }) {
  const cache = new Map();
  // Кешируется сам запрос: два меню, открытые одновременно, ждут один ответ.
  const cached = (key, load) => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.time < CACHE_MS) return hit.promise;
    const promise = load();
    cache.set(key, { time: Date.now(), promise });
    promise.catch(() => cache.delete(key));
    return promise;
  };

  const albumsByIds = async (ids) => {
    if (ids.length === 0) return [];
    const { result } = await client.albums.getAlbumsByIds({ 'album-ids': ids });
    return result.filter((album) => album && album.available !== false);
  };

  handle('setChart', async () => {
    await playSource({ type: 'chart' });
    return true;
  });

  handle('getNewReleases', async () => cached('newReleases', async () => {
    const { result } = await client.landing.getNewReleases();
    const albums = await albumsByIds(result.newReleases.slice(0, MENU_LIMIT));
    return albums.map((album) => ({ id: album.id, title: albumTitle(album) }));
  }), null);

  handle('getNewPlaylists', async () => cached('newPlaylists', async () => {
    const { result } = await client.landing.getNewPlaylists();
    const ids = result.newPlaylists.slice(0, MENU_LIMIT).map((p) => `${p.uid}:${p.kind}`);
    const response = await client.request.request({
      method: 'POST',
      url: '/playlists/list',
      formData: { 'playlist-ids': ids.join(',') },
      mediaType: 'application/x-www-form-urlencoded',
    });
    return (response.result || []).map((p) => ({ uid: p.uid, kind: p.kind, title: p.title }));
  }), null);

  // Подкасты и аудиокниги: разделы каталога «Подкасты и книги», в каждом
  // список альбомов. Подкасты дополняются общим списком с главной.
  handle('getNonMusic', async () => cached('nonMusic', async () => {
    const podcasts = [];
    const books = [];
    const { result } = await client.request.request({ method: 'GET', url: '/non-music/catalogue' });
    for (const block of result.blocks || []) {
      if (!block.title || block.type === 'recently-played' || block.type === 'continue-listen') continue;
      const albums = (block.entities || []).map(albumOfEntity).filter(Boolean);
      const items = (type) => albums
        .filter((album) => album.type === type)
        .map((album) => ({ id: album.id, title: albumTitle(album) }));
      const bookItems = items('audiobook');
      const podcastItems = items('podcast');
      if (bookItems.length > 0) books.push({ title: block.title.trim(), items: bookItems });
      if (podcastItems.length > 0) podcasts.push({ title: block.title.trim(), items: podcastItems });
    }

    const landing = await client.landing.getNewPodcasts();
    const popular = await albumsByIds(landing.result.podcasts.slice(0, MENU_LIMIT));
    const popularItems = popular
      .filter((album) => album.type === 'podcast')
      .map((album) => ({ id: album.id, title: albumTitle(album) }));
    if (popularItems.length > 0) podcasts.push({ title: t('sectionPopular'), items: popularItems });

    return { podcasts, books };
  }), null);
}

module.exports = { registerCatalogHandlers };
