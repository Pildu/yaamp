import { BANDS } from "./constants";
import { GENRE_PROFILES, PROFILES, profileIdForGenre } from "./genrePresets";

// Все жанры из https://api.music.yandex.net/genres на декабрь 2026.
const API_GENRES = [
  "all", "pop", "ruspop", "disco", "kpop", "turkishpop", "uzbekpop",
  "japanesepop", "israelipop", "azerbaijanpop", "hyperpopgenre", "mizrahi",
  "arabicpop", "egyptianpop", "khaleejipop", "qazaqpop", "levantpop",
  "iraqipop", "moroccanpop", "punjabipopgenre", "urdupopgenre", "allrock",
  "rusrock", "rnr", "prog", "postrock", "newwave", "ukrrock", "folkrock",
  "stonerrock", "hardrock", "turkishrock", "rock", "israelirock", "indie",
  "local-indie", "metal", "progmetal", "epicmetal", "folkmetal", "gothicmetal",
  "industrial", "sludgemetal", "postmetal", "numetal", "metalcoregenre",
  "classicmetal", "thrashmetal", "deathmetal", "blackmetal", "doommetal",
  "alternativemetal", "alternative", "posthardcore", "hardcore",
  "turkishalternative", "dance", "phonkgenre", "edmgenre", "electronics",
  "techno", "house", "trance", "breakbeatgenre", "bassgenre", "dnb", "dubstep",
  "triphopgenre", "ukgaragegenre", "idmgenre", "ambientgenre", "newage",
  "lounge", "experimental", "rap", "rusrap", "foreignrap", "turkishrap",
  "israelirap", "arabicrap", "kazakhrap", "uzbekrap", "egyptrap", "khaleejirap",
  "levantrap", "moroccanrap", "urduhiphop", "rnb", "soul", "funk", "jazz",
  "tradjazz", "conjazz", "bebopgenre", "vocaljazz", "smoothjazz", "bigbands",
  "bestofjazz", "blues", "reggae", "reggaeton", "dub", "ska", "punk",
  "postpunk", "folk", "rusfolk", "tatar", "celtic", "balkan", "eurofolk",
  "jewish", "eastern", "african", "latinfolk", "amerfolk", "romances",
  "argentinetango", "armenian", "georgian", "azerbaijani", "caucasian",
  "turkishclassical", "arabesquemusic", "turkishfolk", "tarab", "mahraganat",
  "uzbekfolk", "kazakhfolk", "shelatgenre", "raigenre", "dabkegenre",
  "sufifolkgenre", "estrada", "rusestrada", "kazestrada", "uzretropop",
  "shanson", "country", "soundtrack", "films", "tvseries", "animated",
  "videogame", "animemusic", "musical", "bollywood", "relax", "meditation",
  "children", "arabickids", "naturesounds", "bard", "rusbards", "foreignbard",
  "forchildren", "lullaby", "fairytales", "poemsforchildren", "podcasts",
  "classicalmusic", "vocal", "modern", "classical", "classicalmasterpieces",
  "fiction", "romancenovel", "historicalfiction", "sciencefiction",
  "fantasyliterature", "actionandadventure", "horrorandthrillers",
  "dramaliterature", "poetrygenre", "crimeandmystery", "nonfictionliterature",
  "community", "work", "technologies", "hls", "selfdevelopment",
  "psychologyandphilosophy", "religionandspirituality", "biographyandmemoirs",
  "popularsciencebooks", "childrensliterature", "booksnotinrussian",
  "audiobooksinenglish", "arabicpoetry", "audiobooks", "folkgenre",
  "islamicgenre", "other", "sport", "holiday",
];

// Те же формулы, что у BiquadFilterNode в Chromium (Audio EQ Cookbook),
// и та же цепочка, что в media/index.ts.
const SAMPLE_RATE = 48000;

function biquad(type: string, f0: number, gain: number) {
  const A = Math.pow(10, gain / 40);
  const w = (2 * Math.PI * f0) / SAMPLE_RATE;
  const cos = Math.cos(w);
  const sin = Math.sin(w);
  if (type === "peaking") {
    const alpha = sin / 2; // Q = 1
    return [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  }
  const r = 2 * Math.sqrt(A) * (sin / 2) * Math.SQRT2;
  if (type === "lowshelf") {
    return [
      A * (A + 1 - (A - 1) * cos + r),
      2 * A * (A - 1 - (A + 1) * cos),
      A * (A + 1 - (A - 1) * cos - r),
      A + 1 + (A - 1) * cos + r,
      -2 * (A - 1 + (A + 1) * cos),
      A + 1 + (A - 1) * cos - r,
    ];
  }
  return [
    A * (A + 1 + (A - 1) * cos + r),
    -2 * A * (A - 1 + (A + 1) * cos),
    A * (A + 1 + (A - 1) * cos - r),
    A + 1 - (A - 1) * cos + r,
    2 * (A - 1 - (A + 1) * cos),
    A + 1 - (A - 1) * cos - r,
  ];
}

function magnitude(k: number[], f: number) {
  const w = (2 * Math.PI * f) / SAMPLE_RATE;
  const abs = (b0: number, b1: number, b2: number) =>
    Math.hypot(b0 + b1 * Math.cos(w) + b2 * Math.cos(2 * w), b1 * Math.sin(w) + b2 * Math.sin(2 * w));
  return abs(k[0], k[1], k[2]) / abs(k[3], k[4], k[5]);
}

function responseDb(preamp: number, bands: number[], f: number) {
  const filters = BANDS.map((band, i) =>
    biquad(i === 0 ? "lowshelf" : i === BANDS.length - 1 ? "highshelf" : "peaking", band, bands[i])
  );
  return preamp + 20 * Math.log10(filters.reduce((m, k) => m * magnitude(k, f), 1));
}

describe("genre presets", () => {
  it("cover every Yandex Music genre", () => {
    const missing = API_GENRES.filter((id) => !(id in GENRE_PROFILES));
    expect(missing).toEqual([]);
    for (const profile of Object.values(GENRE_PROFILES)) {
      if (profile != null) expect(PROFILES).toHaveProperty(profile);
    }
  });

  it("do not boost above 0 dB anywhere from 20 Hz to 20 kHz", () => {
    for (const [id, profile] of Object.entries(PROFILES)) {
      expect(profile.bands).toHaveLength(BANDS.length);
      let peak = -Infinity;
      for (let i = 0; i <= 400; i++) {
        const f = 20 * Math.pow(1000, i / 400);
        peak = Math.max(peak, responseDb(profile.preamp, profile.bands, f));
      }
      expect([id, peak <= 0.01]).toEqual([id, true]);
      // и не глушат зря: пик не ниже -0.2 дБ
      expect([id, peak > -0.2]).toEqual([id, true]);
    }
  });

  it("keep sliders and preamp in range", () => {
    for (const profile of Object.values(PROFILES)) {
      expect(profile.preamp).toBeGreaterThanOrEqual(-12);
      expect(profile.preamp).toBeLessThanOrEqual(0);
      for (const db of profile.bands) {
        expect(Math.abs(db)).toBeLessThanOrEqual(12);
      }
    }
  });

  it("pick a profile for known, unknown and empty genres", () => {
    expect(profileIdForGenre("rusrock")).toBe("rock");
    expect(profileIdForGenre("local-indie")).toBe("softRock");
    expect(profileIdForGenre("naturesounds")).toBeNull();
    expect(profileIdForGenre(null)).toBeNull();
    expect(profileIdForGenre("melodicdeathmetal")).toBe("heavyMetal");
    expect(profileIdForGenre("frenchpopgenre")).toBe("pop");
    expect(profileIdForGenre("nujazz")).toBe("jazz");
    expect(profileIdForGenre("somethingnew")).toBeNull();
  });
});
