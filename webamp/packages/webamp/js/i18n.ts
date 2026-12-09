// Yaamp: строки интерфейса на русском и английском.
// Компоненты берут строки через useT(), остальной код — через t().
import { useCallback } from "react";
import { useTypedSelector } from "./hooks";

export type Language = "ru" | "en";
export type LanguageSetting = Language | "auto";

const ru = {
  // Общее
  loading: "Загрузка…",
  nothingFound: "Ничего не нашлось",
  retry: "Повторить",
  play: "Играть",
  pause: "Пауза",
  stop: "Стоп",
  like: "Лайк",
  dislike: "Дизлайк",
  myWave: "Моя волна",
  liked: "Мне нравится",
  unlike: "Убрать из «Мне нравится»",
  dontRecommend: "Не рекомендовать",
  search: "Поиск",
  clear: "Очистить",

  // Что играть
  myPlaylists: "Мои плейлисты",
  albums: "Альбомы",
  artists: "Исполнители",
  stations: "Станции",
  collections: "Подборки",
  chart: "Чарт",
  newReleases: "Новые релизы",
  newPlaylists: "Новые плейлисты",
  podcasts: "Подкасты",
  audiobooks: "Аудиокниги",
  searchPlaceholder: "Исполнитель или альбом",
  wheel: "Колесо",
  resetWheel: "Сбросить колесо",
  playlistRecommendations: "Рекомендации по плейлисту",
  trackOrder: "Порядок треков",
  orderByTitle: "По названию",
  orderReverse: "В обратном порядке",
  orderShuffle: "Перемешать",
  removeSelected: "Убрать выбранные",
  keepSelected: "Оставить только выбранные",
  clearPlaylist: "Очистить плейлист",

  // Главное меню
  searchMenu: "Поиск...",
  nowPlaying: "Сейчас играет...",
  lyricsInMarquee: "Текст в бегущей строке",
  zoom: "Увеличение",
  smoothSkin: "Сглаживать скин",
  options: "Настройки",
  playback: "Воспроизведение",
  controls: "Управление",
  globalHotkeys: "Глобальные горячие клавиши",
  hotkeysHint: "{mod} + ← → пробел ↑ ↓ L",
  trayTitle: "Название трека в строке меню",
  enableApi: "Включить API",
  disableApi: "Выключить API",
  apiPort: "Порт (8080)",
  savePort: "Сохранить порт",
  donate: "Поддержать автора Yaamp",
  logout: "Выйти из аккаунта",
  exit: "Выход",
  language: "Язык / Language",
  languageAuto: "Как в системе",

  // Окна
  "window.main": "Главное окно",
  "window.equalizer": "Эквалайзер",
  "window.playlist": "Плейлист",
  "window.milkdrop": "Milkdrop",
  "window.nowplaying": "О треке",
  "window.history": "История",
  "window.lyrics": "Текст песни",
  "window.skins": "Каталог скинов",

  // Скины
  skins: "Скины",
  skinCatalog: "Каталог скинов…",
  loadSkin: "Открыть скин…",
  baseSkin: "<Базовый скин>",

  // Воспроизведение
  previous: "Предыдущий",
  next: "Следующий",
  back5: "Назад на 5 секунд",
  forward5: "Вперёд на 5 секунд",
  back10Tracks: "На 10 треков назад",
  forward10Tracks: "На 10 треков вперёд",
  transition: "Переход между треками",
  transitionGapless: "Без паузы",
  transitionFade3: "Плавно, 3 с",
  transitionFade6: "Плавно, 6 с",

  // Настройки
  timeElapsed: "Прошедшее время",
  timeRemaining: "Оставшееся время",
  doubleSize: "Двойной размер",
  repeat: "Повтор",
  shuffle: "Перемешивание",
  resetSettings: "Сбросить настройки",
  ctrlTToggles: "(Ctrl+T переключает)",
  keyLeft: "←",
  keyRight: "→",

  // Подсказки кнопок
  tipPrevious: "Предыдущий трек",
  tipNext: "Следующий трек",
  tipShuffle: "Перемешивание",
  tipRepeat: "Повтор",
  tipPlaylist: "Плейлист",
  tipEqualizer: "Эквалайзер",
  tipVolume: "Громкость",
  tipBalance: "Баланс",
  tipSeek: "Перемотка",
  tipMinimize: "Свернуть",
  tipClose: "Закрыть",
  tipShade: "Свернуть в полоску",
  tipMenu: "Меню",
  tipOpenInYandex: "Двойной клик — открыть в Яндекс Музыке",
  tipEject: "Моя волна (Shift+клик — открыть файлы)",
  tipLyrics: "Текст песни",
  tipDislikeSkip: "Не рекомендовать и пропустить",
  tipVisualization: "Визуализация",
  tipSourceHeader: "{source} — нажмите, чтобы выбрать, что играть",
  tipWhatToPlay: "Что играть",
  tipRemoveTracks: "Убрать треки",
  tipWaveSettings: "Настройки волны и порядок треков",

  // Бегущая строка
  marqueeVolume: "Громкость: {value}%",
  marqueeBalanceCenter: "Баланс: центр",
  marqueeBalanceLeft: "Баланс: {value}% влево",
  marqueeBalanceRight: "Баланс: {value}% вправо",
  marqueeSeek: "Перемотка: {time}/{duration} ({percent}%)",
  marqueeDoubleSizeOn: "Включить двойной размер",
  marqueeDoubleSizeOff: "Выключить двойной размер",

  // Эквалайзер и Milkdrop
  presetLoad: "Загрузить",
  presetFromEqf: "Из файла EQF…",
  presetSave: "Сохранить",
  fullscreen: "Во весь экран",
  lockPreset: "Закрепить пресет",
  selectPreset: "Выбрать пресет",
  quit: "Закрыть",

  // История
  historyEmpty: "История пуста",
  historyPlay: "Двойной клик — воспроизвести",
  historyCount: "{count} тр.",

  // Текст песни
  lyricsNothingPlaying: "Ничего не играет",
  lyricsLocalFile: "Для локальных файлов текста нет",
  lyricsError: "Не удалось загрузить текст",
  lyricsLoading: "Загрузка текста…",
  lyricsNone: "Текста для этого трека нет",
  lyricsSeek: "Перемотать сюда",
  lyricsWriters: "Авторы: {value}",
  lyricsSource: "Источник: {value}",

  // О треке
  artistTracks: "Треки исполнителя",
  share: "Поделиться",
  noTrack: "Нет активного трека",
  artist: "Исполнитель",
  album: "Альбом",
  type: "Тип",
  genre: "Жанр",
  year: "Год",
  release: "Релиз",
  label: "Лейбл",
  duration: "Длительность",

  // Каталог скинов
  catalogOffline: "Нет связи с каталогом скинов",
  catalogSearch: "Поиск скинов",
  catalogRandomTip: "Применить случайный скин из музея",
  catalogRandom: "Случайный",
  catalogApply: "{name} — применить",
  catalogLoadFailed: "Не удалось загрузить",
  catalogFooter: "Скины из Winamp Skin Museum",

  // Меню трека
  waveByTrack: "Моя волна по треку",
  similarTracks: "Похожие треки",
  addToPlaylist: "Добавить в плейлист",
  newPlaylist: "Новый плейлист… ⏎",
  artistName: "Исполнитель: {value}",
  albumTitle: "Альбом: {value}",
  copyLink: "Копировать ссылку",

  // Ошибки
  noCustomSkins: "Yaamp не настроен для загрузки скинов.",
  skinParserFailed: "Не удалось загрузить разбор скинов.",
  skinParseFailed: "Не удалось прочитать скин",
  skinDownloadFailed: "Не удалось скачать скин: {url}",
  notSupported: "В Yaamp это не поддерживается",
};

export type MessageKey = keyof typeof ru;

const en: Record<MessageKey, string> = {
  loading: "Loading…",
  nothingFound: "Nothing found",
  retry: "Retry",
  play: "Play",
  pause: "Pause",
  stop: "Stop",
  like: "Like",
  dislike: "Dislike",
  myWave: "My Wave",
  liked: "Liked",
  unlike: "Remove from Liked",
  dontRecommend: "Don't recommend",
  search: "Search",
  clear: "Clear",

  myPlaylists: "My playlists",
  albums: "Albums",
  artists: "Artists",
  stations: "Stations",
  collections: "Collections",
  chart: "Chart",
  newReleases: "New releases",
  newPlaylists: "New playlists",
  podcasts: "Podcasts",
  audiobooks: "Audiobooks",
  searchPlaceholder: "Artist or album",
  wheel: "Wheel",
  resetWheel: "Reset wheel",
  playlistRecommendations: "Recommendations for this playlist",
  trackOrder: "Track order",
  orderByTitle: "By title",
  orderReverse: "Reverse",
  orderShuffle: "Shuffle",
  removeSelected: "Remove selected",
  keepSelected: "Keep only selected",
  clearPlaylist: "Clear playlist",

  searchMenu: "Search...",
  nowPlaying: "Now playing...",
  lyricsInMarquee: "Lyrics in the marquee",
  zoom: "Zoom",
  smoothSkin: "Smooth skin",
  options: "Options",
  playback: "Playback",
  controls: "Controls",
  globalHotkeys: "Global hotkeys",
  hotkeysHint: "{mod} + ← → Space ↑ ↓ L",
  trayTitle: "Track title in the menu bar",
  enableApi: "Enable API",
  disableApi: "Disable API",
  apiPort: "Port (8080)",
  savePort: "Save port",
  donate: "Support the Yaamp author",
  logout: "Log out",
  exit: "Exit",
  language: "Язык / Language",
  languageAuto: "System default",

  "window.main": "Main Window",
  "window.equalizer": "Equalizer",
  "window.playlist": "Playlist Editor",
  "window.milkdrop": "Milkdrop",
  "window.nowplaying": "Track Info",
  "window.history": "History",
  "window.lyrics": "Lyrics",
  "window.skins": "Skin Catalog",

  skins: "Skins",
  skinCatalog: "Skin catalog…",
  loadSkin: "Load Skin…",
  baseSkin: "<Base Skin>",

  previous: "Previous",
  next: "Next",
  back5: "Back 5 seconds",
  forward5: "Fwd 5 seconds",
  back10Tracks: "10 tracks back",
  forward10Tracks: "10 tracks fwd",
  transition: "Track transition",
  transitionGapless: "Gapless",
  transitionFade3: "Crossfade, 3 s",
  transitionFade6: "Crossfade, 6 s",

  timeElapsed: "Time elapsed",
  timeRemaining: "Time remaining",
  doubleSize: "Double Size",
  repeat: "Repeat",
  shuffle: "Shuffle",
  resetSettings: "Reset settings",
  ctrlTToggles: "(Ctrl+T toggles)",
  keyLeft: "Left",
  keyRight: "Right",

  tipPrevious: "Previous Track",
  tipNext: "Next Track",
  tipShuffle: "Toggle Shuffle",
  tipRepeat: "Toggle Repeat",
  tipPlaylist: "Toggle Playlist Editor",
  tipEqualizer: "Toggle Graphical Equalizer",
  tipVolume: "Volume Bar",
  tipBalance: "Balance",
  tipSeek: "Seeking Bar",
  tipMinimize: "Minimize",
  tipClose: "Close",
  tipShade: "Toggle Windowshade Mode",
  tipMenu: "Main Menu",
  tipOpenInYandex: "Double-click to open in Yandex Music",
  tipEject: "My Wave (Shift+click to open files)",
  tipLyrics: "Lyrics",
  tipDislikeSkip: "Don't recommend and skip",
  tipVisualization: "Visualization",
  tipSourceHeader: "{source}: click to choose what to play",
  tipWhatToPlay: "What to play",
  tipRemoveTracks: "Remove tracks",
  tipWaveSettings: "Wave settings and track order",

  marqueeVolume: "Volume: {value}%",
  marqueeBalanceCenter: "Balance: Center",
  marqueeBalanceLeft: "Balance: {value}% Left",
  marqueeBalanceRight: "Balance: {value}% Right",
  marqueeSeek: "Seek to: {time}/{duration} ({percent}%)",
  marqueeDoubleSizeOn: "Enable doublesize mode",
  marqueeDoubleSizeOff: "Disable doublesize mode",

  presetLoad: "Load",
  presetFromEqf: "From Eqf…",
  presetSave: "Save",
  fullscreen: "Fullscreen",
  lockPreset: "Lock preset",
  selectPreset: "Select preset",
  quit: "Quit",

  historyEmpty: "History is empty",
  historyPlay: "Double-click to play",
  historyCount: "{count} tracks",

  lyricsNothingPlaying: "Nothing is playing",
  lyricsLocalFile: "No lyrics for local files",
  lyricsError: "Couldn't load the lyrics",
  lyricsLoading: "Loading lyrics…",
  lyricsNone: "No lyrics for this track",
  lyricsSeek: "Seek here",
  lyricsWriters: "Writers: {value}",
  lyricsSource: "Source: {value}",

  artistTracks: "Artist's tracks",
  share: "Share",
  noTrack: "Nothing is playing",
  artist: "Artist",
  album: "Album",
  type: "Type",
  genre: "Genre",
  year: "Year",
  release: "Released",
  label: "Label",
  duration: "Duration",

  catalogOffline: "Can't reach the skin catalog",
  catalogSearch: "Search skins",
  catalogRandomTip: "Apply a random skin from the museum",
  catalogRandom: "Random",
  catalogApply: "Apply {name}",
  catalogLoadFailed: "Couldn't load more",
  catalogFooter: "Skins from the Winamp Skin Museum",

  waveByTrack: "My Wave from this track",
  similarTracks: "Similar tracks",
  addToPlaylist: "Add to playlist",
  newPlaylist: "New playlist… ⏎",
  artistName: "Artist: {value}",
  albumTitle: "Album: {value}",
  copyLink: "Copy link",

  noCustomSkins: "Yaamp has not been configured to support custom skins.",
  skinParserFailed: "Failed to load the skin parser.",
  skinParseFailed: "Failed to parse skin",
  skinDownloadFailed: "Failed to download skin from {url}",
  notSupported: "Not supported in Yaamp",
};

const MESSAGES: Record<Language, Record<MessageKey, string>> = { ru, en };

export function systemLanguage(): Language {
  const locale = typeof navigator === "undefined" ? "" : navigator.language;
  return /^ru\b/i.test(locale) ? "ru" : "en";
}

export function resolveLanguage(setting: LanguageSetting): Language {
  return setting === "auto" ? systemLanguage() : setting;
}

type Vars = Record<string, string | number>;

export function translate(
  language: Language,
  key: MessageKey,
  vars?: Vars
): string {
  const text = MESSAGES[language][key];
  return vars
    ? text.replace(/\{(\w+)\}/g, (match, name) =>
        name in vars ? String(vars[name]) : match
      )
    : text;
}

// Язык для кода вне компонентов; webampLazy держит его в ладу с хранилищем.
let currentLanguage: Language = systemLanguage();

export function setCurrentLanguage(language: Language) {
  currentLanguage = language;
}

// Локаль для дат и времени.
export function dateLocale(): string {
  return currentLanguage === "ru" ? "ru-RU" : "en-US";
}

export function t(key: MessageKey, vars?: Vars): string {
  return translate(currentLanguage, key, vars);
}

// Для компонентов: перерисовывает их при смене языка.
export function useT() {
  const language = useTypedSelector((state) => state.display.language);
  return useCallback(
    (key: MessageKey, vars?: Vars) => translate(language, key, vars),
    [language]
  );
}
