// Тексты песен из Яндекс.Музыки. Синхронизированный текст (LRC) берём,
// если он есть, иначе обычный. Запрос к /lyrics подписывается HMAC-SHA256
// от «ID трека + время» ключом официального клиента.

const crypto = require('crypto');
const axios = require('axios');

const SIGN_KEY = 'p93jhgh689SBReK6ghtw62';
// Без заголовка клиента эндпоинт отвечает 403.
const CLIENT_HEADER = 'YandexMusicAndroid/24023621';
const API = 'https://api.music.yandex.net';
const CACHE_SIZE = 50;

// «[01:23.45] строка» -> { time: 83.45, text: 'строка' }. В одной строке
// может быть несколько меток времени.
function parseLrc(lrc) {
  const lines = [];
  for (const raw of String(lrc).split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (stamps.length === 0) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const [, min, sec] of stamps) {
      lines.push({ time: Number(min) * 60 + Number(sec), text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function registerLyricsHandlers({ client, handle, getToken }) {
  const cache = new Map();

  const fetchLyrics = async (trackId, format) => {
    const timeStamp = Math.floor(Date.now() / 1000);
    const sign = crypto.createHmac('sha256', SIGN_KEY).update(`${trackId}${timeStamp}`).digest('base64');
    const { data: { result } } = await axios.get(`${API}/tracks/${trackId}/lyrics`, {
      params: { format, timeStamp, sign },
      headers: {
        Authorization: `OAuth ${getToken()}`,
        'X-Yandex-Music-Client': CLIENT_HEADER,
      },
    });
    const { data } = await axios.get(result.downloadUrl, { responseType: 'text' });
    return { text: data, writers: result.writers || [], provider: result.major && (result.major.prettyName || result.major.name) };
  };

  const loadLyrics = async (trackId) => {
    const { result } = await client.tracks.getTracks({ 'track-ids': [trackId] });
    const track = result[0];
    const info = (track && track.lyricsInfo) || {};
    const base = { trackId: String(trackId) };

    if (info.hasAvailableSyncLyrics) {
      const { text, writers, provider } = await fetchLyrics(trackId, 'LRC');
      const lines = parseLrc(text);
      if (lines.length > 0) return { ...base, synced: true, lines, writers, provider };
    }
    if (info.hasAvailableTextLyrics) {
      const { text, writers, provider } = await fetchLyrics(trackId, 'TEXT');
      const lines = String(text).split(/\r?\n/).map((line) => ({ time: null, text: line.trim() }));
      return { ...base, synced: false, lines, writers, provider };
    }
    return { ...base, synced: false, lines: [], writers: [] };
  };

  // Без всплывающего сообщения об ошибке: окно текста само покажет, что
  // текст не загрузился.
  handle('getLyrics', async (event, trackId) => {
    const id = String(trackId).split(':')[0];
    if (cache.has(id)) return cache.get(id);
    const lyrics = await loadLyrics(id);
    cache.set(id, lyrics);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
    return lyrics;
  }, null);
}

module.exports = { registerLyricsHandlers, parseLrc };
