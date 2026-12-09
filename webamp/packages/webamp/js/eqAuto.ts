// Yaamp: кнопка AUTO в эквалайзере. Для каждого трека берётся жанр альбома
// из Яндекс Музыки и подбирается один из встроенных пресетов Winamp.
//
// - При включении AUTO запоминаются собственные настройки пользователя;
//   для жанров без пресета (и при выключении AUTO) они возвращаются.
// - Ползунки доезжают до новых значений плавно.
// - Если пользователь сам двигает ползунок или выбирает пресет, AUTO
//   выключается, а его настройки остаются.
import builtin from "../presets/builtin.json";
import { BANDS } from "./constants";
import * as Utils from "./utils";
import {
  SET_BAND_VALUE,
  SET_EQ_AUTO,
  SET_EQ_ON,
  SET_USER_MESSAGE,
  UNSET_USER_MESSAGE,
} from "./actionTypes";
import { Slider, Store } from "./types";

const { ipcRenderer } = window.require("electron");

const ANIMATION_MS = 300;
const MESSAGE_MS = 1500;

// Порядок важен: dubstep должен попасть в Techno раньше, чем dub в Reggae.
const GENRE_PRESETS: Array<[RegExp, string]> = [
  [/techno|trance|industrial|dnb|drumandbass|dubstep|electronic|edm|breakbeat/, "Techno"],
  [/house|club/, "Club"],
  [/dance|disco|eurodance/, "Dance"],
  [/postrock|indie|shoegaze/, "Soft Rock"],
  [/metal|rock|punk|grunge|alternative|hardcore/, "Rock"],
  [/rap|hiphop|trap|phonk|grime/, "Full Bass"],
  [/rnb|soul|funk/, "Full Bass & Treble"],
  [/jazz|blues|swing/, "Live"],
  [/classical|opera|baroque|symphon/, "Classical"],
  [/reggae|dub/, "Reggae"],
  [/^ska$/, "Ska"],
  [/soundtrack|films|tvseries|videogame|musical|animated/, "Large hall"],
  [/lounge|relax|ambient|newage|chill|meditation|folk|country|bard|shanson|romance|acoustic/, "Soft"],
  [/pop|estrada|kpop|jpop/, "Pop"],
];

type Sliders = Record<Slider, number>;
type Preset = { name: string; preamp: number; [hz: string]: number | string };

const SLIDERS: Slider[] = ["preamp", ...BANDS];

export function presetNameForGenre(genre: string | null | undefined): string | null {
  if (!genre) return null;
  const normalized = genre.toLowerCase().replace(/[^a-z]/g, "");
  const match = GENRE_PRESETS.find(([pattern]) => pattern.test(normalized));
  return match ? match[1] : null;
}

function presetSliders(name: string): Sliders | null {
  const preset = (builtin.presets as Preset[]).find((p) => p.name === name);
  if (!preset) return null;
  const sliders = { preamp: Utils.normalizeEqBand(Number(preset.preamp)) } as Sliders;
  for (const band of BANDS) {
    sliders[band] = Utils.normalizeEqBand(Number(preset[`hz${band}`]));
  }
  return sliders;
}

function genreOfTrack(track: any): string | null {
  if (!track) return null;
  const album = Array.isArray(track.albums) ? track.albums[0] : null;
  return (album && album.genre) || track.genre || null;
}

export function startEqAuto(store: Store) {
  let applying = false;
  let offByUser = false;
  let manual: Sliders | null = null;
  let animation: number | null = null;
  let messageTimer: number | null = null;
  let currentTrack: any = null;
  let lastAuto = store.getState().equalizer.auto;
  let lastSliders = store.getState().equalizer.sliders;

  const setSliders = (values: Partial<Sliders>) => {
    applying = true;
    try {
      for (const slider of SLIDERS) {
        const value = values[slider];
        if (value != null && store.getState().equalizer.sliders[slider] !== value) {
          store.dispatch({ type: SET_BAND_VALUE, band: slider, value });
        }
      }
    } finally {
      applying = false;
      lastSliders = store.getState().equalizer.sliders;
    }
  };

  const cancelAnimation = () => {
    if (animation != null) {
      cancelAnimationFrame(animation);
      animation = null;
    }
  };

  const animateTo = (target: Sliders) => {
    cancelAnimation();
    // Свёрнутое окно не получает кадров анимации: ставим значения сразу.
    if (document.visibilityState === "hidden") {
      setSliders(target);
      return;
    }
    const from = { ...store.getState().equalizer.sliders };
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ANIMATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      const values = {} as Sliders;
      for (const slider of SLIDERS) {
        values[slider] = Math.round(from[slider] + (target[slider] - from[slider]) * eased);
      }
      setSliders(values);
      animation = t < 1 ? requestAnimationFrame(step) : null;
    };
    animation = requestAnimationFrame(step);
  };

  const showMessage = (message: string) => {
    store.dispatch({ type: SET_USER_MESSAGE, message });
    if (messageTimer != null) window.clearTimeout(messageTimer);
    messageTimer = window.setTimeout(() => {
      messageTimer = null;
      if (store.getState().userInput.userMessage === message) {
        store.dispatch({ type: UNSET_USER_MESSAGE });
      }
    }, MESSAGE_MS);
  };

  let lastPreset: string | null = null;
  const applyForTrack = (track: any) => {
    if (!store.getState().equalizer.auto || manual == null) return;
    const name = presetNameForGenre(genreOfTrack(track));
    const target = (name && presetSliders(name)) || manual;
    if (!store.getState().equalizer.on) {
      store.dispatch({ type: SET_EQ_ON });
    }
    animateTo(target);
    if (name && name !== lastPreset) {
      showMessage(`EQ: ${name}`);
    }
    lastPreset = name;
  };

  ipcRenderer.on("trackMetadata", (_event: unknown, track: any) => {
    currentTrack = track;
    applyForTrack(track);
  });

  store.subscribe(() => {
    const state = store.getState();
    const { auto, sliders } = state.equalizer;

    // Пользователь сам поменял ползунки или выбрал пресет.
    if (sliders !== lastSliders) {
      lastSliders = sliders;
      if (!applying && auto) {
        cancelAnimation();
        offByUser = true;
        store.dispatch({ type: SET_EQ_AUTO, value: false });
        return;
      }
    }

    if (auto === lastAuto) return;
    lastAuto = auto;
    ipcRenderer.invoke("setEqAuto", { enabled: auto }).catch(() => {});

    if (auto) {
      manual = { ...sliders };
      lastPreset = null;
      if (currentTrack) {
        applyForTrack(currentTrack);
      } else {
        ipcRenderer
          .invoke("getCurrentTrackMetadata")
          .then((track: any) => {
            currentTrack = currentTrack || track;
            applyForTrack(currentTrack);
          })
          .catch(() => {});
      }
    } else {
      if (!offByUser && manual) {
        animateTo(manual);
      }
      offByUser = false;
      manual = null;
      lastPreset = null;
    }
  });
}
