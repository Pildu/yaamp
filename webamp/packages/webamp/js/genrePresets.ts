// Yaamp: пресеты эквалайзера под жанры Яндекс Музыки (кнопка AUTO).
//
// Для каждого из 195 жанров, которые отдаёт https://api.music.yandex.net/genres,
// задан профиль. Похожие жанры делят один профиль: русская и турецкая
// поп-музыка звучат одинаково для эквалайзера.
//
// Значения ползунков в дБ подобраны под реальную цепочку фильтров плеера
// (lowshelf 60 Гц, peaking Q=1, highshelf 16 кГц): соседние полосы
// перекрываются, поэтому ползунки не равны итоговому отклику. Предусилитель
// опускает пик отклика до 0 дБ, чтобы громкие треки не клиппировали.
// Проверка: genrePresets.test.ts.

export type GenreProfile = {
  ru: string;
  en: string;
  preamp: number;
  // 60, 170, 310, 600, 1k, 3k, 6k, 12k, 14k, 16k Гц
  bands: number[];
};

export const PROFILES = {
  pop: { ru: "Поп", en: "Pop", preamp: -3.4, bands: [3, 3, -1, -1, 0.5, 0.5, 1.5, 1.5, 1.5, 2] },
  brightPop: { ru: "Яркий поп", en: "Bright pop", preamp: -4.5, bands: [3, 3, -1, -1, 0.5, 1.5, 2, 2, 2, 2.5] },
  worldPop: { ru: "Поп мира", en: "World pop", preamp: -2.4, bands: [2, 2.5, -1, -0.5, 1, 1.5, 1.5, 1, 1, 1.5] },
  disco: { ru: "Диско", en: "Disco", preamp: -3.5, bands: [3, 3.5, 0, -1, 0.5, 0.5, 1.5, 1.5, 1.5, 1] },
  estrada: { ru: "Эстрада", en: "Retro pop", preamp: -2.2, bands: [1, 2, 0.5, -1, 1, 1.5, 1.5, 0.5, 0, 0] },
  dance: { ru: "Танцевальная", en: "Dance", preamp: -5.1, bands: [5, 5, -1, -0.5, -1, -0.5, 2, 1.5, 1.5, 2] },
  electronic: { ru: "Электроника", en: "Electronic", preamp: -4.1, bands: [4, 4, -1.5, -1, 0.5, 0.5, 1.5, 1.5, 1.5, 2] },
  techno: { ru: "Техно и хаус", en: "Techno & house", preamp: -5.1, bands: [5, 5.5, -2, 0, -1, 0, 1, 1, 1, 1.5] },
  trance: { ru: "Транс", en: "Trance", preamp: -4.6, bands: [4, 4, -1.5, -1, 0.5, 0.5, 2.5, 2, 2, 2.5] },
  bass: { ru: "Бейс и драм-н-бэйс", en: "Bass & DnB", preamp: -6, bands: [6, 5, -2, 0, -1, 0, 1, 1, 1, 1.5] },
  phonk: { ru: "Фонк", en: "Phonk", preamp: -7, bands: [7, 5.5, -2, -1.5, -0.5, 0.5, 1.5, 1, 1, 1.5] },
  triphop: { ru: "Трип-хоп", en: "Trip-hop", preamp: -4.1, bands: [4, 4, -0.5, 0, 0, 0, 1, 0.5, 0.5, 0.5] },
  chill: { ru: "Лёгкая музыка", en: "Chill", preamp: -2.6, bands: [2, 2.5, 0, 0, 0, -1, 0, 0.5, 0.5, 0.5] },
  rap: { ru: "Рэп и хип-хоп", en: "Hip-hop", preamp: -5, bands: [5, 4.5, -1.5, -1, 0.5, 1.5, 1.5, 0.5, 0.5, 0.5] },
  rnb: { ru: "R&B и соул", en: "R&B & soul", preamp: -3.4, bands: [3, 3.5, -0.5, 0, 0, 0.5, 1.5, 1, 0.5, 0.5] },
  funk: { ru: "Фанк", en: "Funk", preamp: -3.4, bands: [3, 3.5, -0.5, -0.5, 1, 1.5, 1.5, 1, 0.5, 0.5] },
  rock: { ru: "Рок", en: "Rock", preamp: -3.2, bands: [3, 3, -1, -1, 0.5, 1.5, 2.5, 1, 0.5, 0.5] },
  hardRock: { ru: "Хард-рок", en: "Hard rock", preamp: -4.1, bands: [4, 4, -1.5, -1, 0.5, 1.5, 2.5, 1, 0.5, 0.5] },
  rnr: { ru: "Рок-н-ролл", en: "Rock'n'roll", preamp: -2.2, bands: [1, 2, 0.5, -1, 1, 1.5, 1.5, 0.5, 0, -0.5] },
  softRock: { ru: "Инди и мягкий рок", en: "Indie & soft rock", preamp: -2.4, bands: [2, 1.5, -0.5, 0, 0, 0.5, 1.5, 1, 1, 1.5] },
  punk: { ru: "Панк и альтернатива", en: "Punk & alternative", preamp: -3.2, bands: [2, 2.5, -0.5, -1, 0.5, 1.5, 2.5, 1, 0.5, 0.5] },
  metal: { ru: "Метал", en: "Metal", preamp: -3, bands: [3, 3, -1.5, -1.5, -0.5, 0.5, 2.5, 1.5, 0.5, 0] },
  heavyMetal: { ru: "Экстремальный метал", en: "Extreme metal", preamp: -4, bands: [4, 3.5, -1.5, -2.5, 0, 0.5, 2.5, 1, 0.5, 0.5] },
  doom: { ru: "Дум и сладж", en: "Doom & sludge", preamp: -5.1, bands: [5, 5, -1, -0.5, -1, 0.5, 1.5, 0.5, 0, 0] },
  epicMetal: { ru: "Эпический метал", en: "Epic metal", preamp: -3.2, bands: [3, 3, -1, -1, 0.5, 0.5, 1.5, 1.5, 1.5, 1] },
  jazz: { ru: "Джаз", en: "Jazz", preamp: -2.6, bands: [2, 2.5, 0, 0.5, -1, 0, 1, 1, 1, 1.5] },
  vocalJazz: { ru: "Вокальный джаз", en: "Vocal jazz", preamp: -2.1, bands: [1, 2, 0, 0, 0, 0.5, 1.5, 1, 0.5, 0.5] },
  blues: { ru: "Блюз", en: "Blues", preamp: -2.6, bands: [2, 2.5, 0, 0, 0, 0.5, 1.5, 0.5, 0, 0] },
  classical: { ru: "Классика", en: "Classical", preamp: -2.3, bands: [1, 1.5, -0.5, 0, 0, -0.5, 1, 1, 1, 1.5] },
  classicalVocal: { ru: "Классический вокал", en: "Classical vocal", preamp: -2.2, bands: [0, 0, 0, -0.5, 1, 1.5, 1.5, 0.5, 0.5, 0.5] },
  reggae: { ru: "Регги", en: "Reggae", preamp: -5.1, bands: [5, 5.5, -1.5, -1.5, -0.5, 0, 1, 0.5, 0.5, 0.5] },
  dub: { ru: "Даб", en: "Dub", preamp: -7, bands: [7, 6, -2, -1, -1.5, -1, 0, 0.5, 0.5, 0.5] },
  ska: { ru: "Ска", en: "Ska", preamp: -3.3, bands: [1, 1.5, -0.5, -0.5, 1, 1.5, 2.5, 1, 0.5, 0.5] },
  folk: { ru: "Музыка мира", en: "World music", preamp: -2, bands: [1, 1.5, -0.5, -0.5, 1, 0.5, 1.5, 1, 0.5, 0.5] },
  livelyFolk: { ru: "Живой фолк", en: "Lively folk", preamp: -2.3, bands: [2, 2.5, -1, -0.5, 1, 1.5, 1.5, 1, 0.5, 0.5] },
  eastern: { ru: "Восточная музыка", en: "Eastern music", preamp: -2.2, bands: [1, 1.5, -0.5, -0.5, 1, 1.5, 1.5, 0.5, 0.5, 0.5] },
  songwriter: { ru: "Шансон и авторская", en: "Singer-songwriter", preamp: -2.2, bands: [1, 2, 0.5, -1, 1, 1.5, 1.5, 0.5, 0, -0.5] },
  country: { ru: "Кантри", en: "Country", preamp: -2.3, bands: [1, 1.5, -0.5, -0.5, 1, 1.5, 1.5, 1, 0.5, 0.5] },
  soundtrack: { ru: "Саундтрек", en: "Soundtrack", preamp: -3, bands: [3, 2.5, 0, 0, 0, 0, 1, 1, 1, 1.5] },
  kids: { ru: "Детская", en: "Kids", preamp: -1.4, bands: [0, 0.5, 1, -1, 1, 1, 1, 0, -0.5, -1] },
  lullaby: { ru: "Колыбельные", en: "Lullaby", preamp: -1.3, bands: [0, 1, 0.5, 0, 0, -0.5, -1.5, -1.5, -1.5, -2] },
  speech: { ru: "Речь", en: "Speech", preamp: -3.2, bands: [-9.5, -4.5, 2, -0.5, 2, 2.5, 1.5, 0, -1, -2] },
};

export type ProfileId = keyof typeof PROFILES;

// null: у жанра нет своего звука (микс, звуки природы), остаются настройки пользователя.
export const GENRE_PROFILES: Record<string, ProfileId | null> = {
  all: null, naturesounds: null, other: null, pop: "pop", ruspop: "pop", disco: "disco",
  kpop: "brightPop", japanesepop: "brightPop", hyperpopgenre: "brightPop",
  turkishpop: "worldPop", uzbekpop: "worldPop", israelipop: "worldPop",
  azerbaijanpop: "worldPop", mizrahi: "worldPop", arabicpop: "worldPop",
  egyptianpop: "worldPop", khaleejipop: "worldPop", qazaqpop: "worldPop",
  levantpop: "worldPop", iraqipop: "worldPop", moroccanpop: "worldPop",
  punjabipopgenre: "worldPop", urdupopgenre: "worldPop", allrock: "rock",
  rusrock: "rock", rock: "rock", ukrrock: "rock", turkishrock: "rock",
  israelirock: "rock", rnr: "rnr", prog: "softRock", postrock: "softRock",
  newwave: "softRock", folkrock: "softRock", stonerrock: "doom", hardrock: "hardRock",
  indie: "softRock", "local-indie": "softRock", metal: "metal", progmetal: "metal",
  classicmetal: "metal", alternativemetal: "metal", numetal: "metal",
  epicmetal: "epicMetal", folkmetal: "epicMetal", gothicmetal: "epicMetal",
  industrial: "heavyMetal", metalcoregenre: "heavyMetal", thrashmetal: "heavyMetal",
  deathmetal: "heavyMetal", blackmetal: "heavyMetal", sludgemetal: "doom",
  postmetal: "doom", doommetal: "doom", alternative: "punk", posthardcore: "heavyMetal",
  hardcore: "heavyMetal", turkishalternative: "punk", punk: "punk", postpunk: "punk",
  dance: "dance", edmgenre: "dance", phonkgenre: "phonk", electronics: "electronic",
  techno: "techno", house: "techno", trance: "trance", breakbeatgenre: "bass",
  bassgenre: "bass", dnb: "bass", dubstep: "bass", ukgaragegenre: "bass",
  triphopgenre: "triphop", idmgenre: "electronic", ambientgenre: "chill",
  newage: "chill", lounge: "chill", experimental: "electronic", rap: "rap",
  rusrap: "rap", foreignrap: "rap", turkishrap: "rap", israelirap: "rap",
  arabicrap: "rap", kazakhrap: "rap", uzbekrap: "rap", egyptrap: "rap",
  khaleejirap: "rap", levantrap: "rap", moroccanrap: "rap", urduhiphop: "rap",
  rnb: "rnb", soul: "rnb", funk: "funk", jazz: "jazz", tradjazz: "jazz",
  conjazz: "jazz", bebopgenre: "jazz", bigbands: "jazz", bestofjazz: "jazz",
  vocaljazz: "vocalJazz", smoothjazz: "vocalJazz", blues: "blues", reggae: "reggae",
  reggaeton: "dance", dub: "dub", ska: "ska", folk: "folk", rusfolk: "folk",
  tatar: "folk", celtic: "folk", eurofolk: "folk", jewish: "folk",
  african: "livelyFolk", amerfolk: "folk", armenian: "folk", georgian: "folk",
  azerbaijani: "folk", caucasian: "folk", uzbekfolk: "folk", kazakhfolk: "folk",
  turkishfolk: "folk", folkgenre: "folk", balkan: "livelyFolk", latinfolk: "livelyFolk",
  argentinetango: "livelyFolk", eastern: "eastern", turkishclassical: "eastern",
  arabesquemusic: "eastern", tarab: "eastern", shelatgenre: "eastern",
  sufifolkgenre: "eastern", islamicgenre: "eastern", mahraganat: "dance",
  raigenre: "dance", dabkegenre: "dance", romances: "songwriter", shanson: "songwriter",
  bard: "songwriter", rusbards: "songwriter", foreignbard: "songwriter",
  estrada: "estrada", rusestrada: "estrada", kazestrada: "estrada",
  uzretropop: "estrada", country: "country", soundtrack: "soundtrack",
  films: "soundtrack", tvseries: "soundtrack", animated: "soundtrack",
  videogame: "soundtrack", musical: "soundtrack", animemusic: "brightPop",
  bollywood: "worldPop", relax: "chill", meditation: "chill", children: "kids",
  arabickids: "kids", forchildren: "kids", lullaby: "lullaby",
  classicalmusic: "classical", classical: "classical", modern: "classical",
  classicalmasterpieces: "classical", vocal: "classicalVocal", sport: "dance",
  holiday: "pop", fairytales: "speech", poemsforchildren: "speech", podcasts: "speech",
  audiobooks: "speech", fiction: "speech", romancenovel: "speech",
  historicalfiction: "speech", sciencefiction: "speech", fantasyliterature: "speech",
  actionandadventure: "speech", horrorandthrillers: "speech", dramaliterature: "speech",
  poetrygenre: "speech", crimeandmystery: "speech", nonfictionliterature: "speech",
  community: "speech", work: "speech", technologies: "speech", hls: "speech",
  selfdevelopment: "speech", psychologyandphilosophy: "speech",
  religionandspirituality: "speech", biographyandmemoirs: "speech",
  popularsciencebooks: "speech", childrensliterature: "speech",
  booksnotinrussian: "speech", audiobooksinenglish: "speech", arabicpoetry: "speech",
};

// Для жанров, которых ещё нет в таблице: Яндекс иногда добавляет новые.
const FALLBACKS: Array<[RegExp, ProfileId]> = [
  [/book|literature|fiction|podcast|poem|poetry|audio|spoken/, "speech"],
  [/lullab/, "lullaby"],
  [/kid|child/, "kids"],
  [/doom|sludge|stoner/, "doom"],
  [/death|black|thrash|grind|metalcore|hardcore/, "heavyMetal"],
  [/metal/, "metal"],
  [/punk|alternative|grunge|emo/, "punk"],
  [/rock/, "rock"],
  [/phonk/, "phonk"],
  [/rap|hiphop|trap|drill|grime/, "rap"],
  [/techno|house/, "techno"],
  [/trance/, "trance"],
  [/dnb|drumandbass|dubstep|bass|garage|breakbeat|jungle/, "bass"],
  [/dub/, "dub"],
  [/reggae/, "reggae"],
  [/electro|edm|idm/, "electronic"],
  [/disco/, "disco"],
  [/dance|club/, "dance"],
  [/jazz|swing/, "jazz"],
  [/blues/, "blues"],
  [/funk/, "funk"],
  [/soul|rnb/, "rnb"],
  [/opera|vocal/, "classicalVocal"],
  [/classic|symphon|baroque|orchestr/, "classical"],
  [/ambient|chill|lounge|relax|meditat|newage/, "chill"],
  [/soundtrack|film|series|game|musical/, "soundtrack"],
  [/anime|kpop|jpop/, "brightPop"],
  [/bard|shanson|chanson|romance|songwriter/, "songwriter"],
  [/country/, "country"],
  [/folk|ethnic|world/, "folk"],
  [/estrada/, "estrada"],
  [/pop/, "pop"],
];

export function profileIdForGenre(genre: string | null | undefined): ProfileId | null {
  if (!genre) return null;
  const id = genre.toLowerCase();
  if (id in GENRE_PROFILES) return GENRE_PROFILES[id];
  const normalized = id.replace(/genre$/, "").replace(/[^a-z]/g, "");
  if (normalized in GENRE_PROFILES) return GENRE_PROFILES[normalized];
  const match = FALLBACKS.find(([pattern]) => pattern.test(normalized));
  return match ? match[1] : null;
}
