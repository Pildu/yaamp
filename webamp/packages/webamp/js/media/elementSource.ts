import Emitter from "../emitter";
import { clamp } from "../utils";
import { MEDIA_STATUS } from "../constants";
import { MediaStatus } from "../types";
const { ipcRenderer } = window.require('electron');

// Yaamp: переходы между треками.
// - «Без паузы»: ссылка на следующий трек берётся заранее, и он
//   начинает играть сразу, как закончился текущий.
// - «Плавно»: за несколько секунд до конца следующий трек начинает играть
//   параллельно, громкости меняются по равномощной кривой.
// Для этого у источника две «деки» (audio-элемента), обе подключены к
// одной цепочке эквалайзера и громкости. Ручное переключение, повтор
// единственного трека и конец плейлиста работают как раньше.
export type TransitionMode = "gapless" | "fade3" | "fade6";

const FADE_SECONDS: Record<TransitionMode, number> = { gapless: 0, fade3: 3, fade6: 6 };
const PREFETCH_SECONDS = 15;
const CURVE_POINTS = 64;

type Deck = {
  audio: HTMLAudioElement;
  node: MediaElementAudioSourceNode;
  gain: GainNode;
  // Что загружено в деку: ID трека Яндекса или адрес файла.
  url: string | null;
};

function isYandexTrackId(url: string) {
  return /^\d+(:\d+)?$/.test(url) || /^.*-.*-.*-.*-.*$/.test(url);
}

function equalPowerCurve(fadeIn: boolean) {
  const curve = new Float32Array(CURVE_POINTS);
  for (let i = 0; i < CURVE_POINTS; i++) {
    const t = i / (CURVE_POINTS - 1);
    curve[i] = fadeIn ? Math.sin((t * Math.PI) / 2) : Math.cos((t * Math.PI) / 2);
  }
  return curve;
}

export default class ElementSource {
  _emitter: Emitter;
  _context: AudioContext;
  _destination: AudioNode;
  _decks: [Deck, Deck];
  _active: Deck;
  // Дека, которая доигрывает затухающий трек.
  _fading: Deck | null = null;
  _fadeTimer: number | null = null;
  // Следующий трек, заранее загруженный в свободную деку.
  _prepared: { url: string } | null = null;
  _preparing: string | null = null;
  // Свободная дека только что стала активной: следующая загрузка этого
  // же трека её подхватывает, а не грузит трек заново.
  _adopted: string | null = null;
  _skipNextPlay = false;
  _transition: TransitionMode = "gapless";
  _nextUrl: () => string | null = () => null;
  _stalled: boolean;
  _status: MediaStatus;

  on(eventType: string, cb: (...args: any[]) => void) {
    return this._emitter.on(eventType, cb);
  }

  constructor(context: AudioContext, destination: AudioNode) {
    this._emitter = new Emitter();
    this._context = context;
    this._destination = destination;
    this._stalled = false;
    this._status = MEDIA_STATUS.STOPPED;
    this._decks = [this._createDeck(), this._createDeck()];
    this._active = this._decks[0];
  }

  get _audio(): HTMLAudioElement {
    return this._active.audio;
  }

  _createDeck(): Deck {
    const audio = document.createElement("audio");
    audio.crossOrigin = "anonymous";
    const node = this._context.createMediaElementSource(audio);
    const gain = this._context.createGain();
    node.connect(gain);
    gain.connect(this._destination);
    const deck: Deck = { audio, node, gain, url: null };
    const isActive = () => deck === this._active;

    // TODO: #leak
    audio.addEventListener("suspend", () => {
      if (isActive()) this._setStalled(true);
    });

    // TODO: #leak
    audio.addEventListener("durationchange", () => {
      if (!isActive()) return;
      this._emitter.trigger("loaded");
      this._setStalled(false);
    });

    // TODO: #leak
    audio.addEventListener("ended", () => {
      if (!isActive()) return;
      if (this._startPrepared(0)) return;
      this._emitter.trigger("ended");
      this._setStatus(MEDIA_STATUS.STOPPED);
    });

    // TODO: Throttle to 50 (if needed)
    // TODO: #leak
    audio.addEventListener("timeupdate", () => {
      if (!isActive()) return;
      this._emitter.trigger("positionChange");
      this._checkTransition();
    });

    // TODO: #leak
    audio.addEventListener("error", (e) => {
      if (!isActive()) {
        // Не загрузился заранее взятый следующий трек: загрузим обычным путём.
        if (deck.url === this._prepared?.url) this._dropPrepared();
        return;
      }
      switch (audio.error!.code) {
        case 1:
          // The fetching of the associated resource was aborted by the user's request.
          console.error("MEDIA_ERR_ABORTED", e);
          break;
        case 2:
          console.error("MEDIA_ERR_NETWORK", e);
          break;
        case 3:
          // There is a bug in Chrome where improperly terminated mp3s can cuase this error.
          // https://bugs.chromium.org/p/chromium/issues/detail?id=794782
          console.error("PIPELINE_ERROR_DECODE", e);
          break;
        case 4:
          console.error("MEDIA_ERR_SRC_NOT_SUPPORTED", e);
          break;
      }
      // Rather than just geting stuck in this error state, we can just pretend this is
      // the end of the track.
      this._emitter.trigger("ended");
      this._setStatus(MEDIA_STATUS.STOPPED);
    });

    return deck;
  }

  _otherDeck(): Deck {
    return this._decks[0] === this._active ? this._decks[1] : this._decks[0];
  }

  _setStalled(stalled: boolean) {
    this._stalled = stalled;
    this._emitter.trigger("stallChanged");
  }

  setTransition(mode: TransitionMode) {
    this._transition = FADE_SECONDS[mode] == null ? "gapless" : mode;
  }

  // Откуда брать следующий трек: ID или null, если перехода не будет
  // (конец плейлиста, повтор единственного трека, локальный файл).
  setNextUrlProvider(provider: () => string | null) {
    this._nextUrl = provider;
  }

  _nextTrackUrl(): string | null {
    const url = this._nextUrl();
    if (!url || !isYandexTrackId(url) || url === this._active.url) return null;
    return url;
  }

  _checkTransition() {
    if (this._status !== MEDIA_STATUS.PLAYING) return;
    const duration = this.getDuration();
    if (duration <= 0) return;
    const remaining = duration - this._active.audio.currentTime;

    if (!this._prepared && !this._preparing && !this._fading && remaining < PREFETCH_SECONDS) {
      const next = this._nextTrackUrl();
      if (next) this._prepare(next);
    }

    const fade = FADE_SECONDS[this._transition];
    if (fade > 0 && this._prepared && remaining <= fade) {
      this._startPrepared(Math.max(0.5, remaining));
    }
  }

  async _prepare(url: string) {
    this._preparing = url;
    const deck = this._otherDeck();
    try {
      const link = await ipcRenderer.invoke("resolveTrackUrl", url);
      if (this._preparing !== url || deck === this._active || this._fading) return;
      deck.url = url;
      deck.audio.preload = "auto";
      deck.audio.src = link;
      deck.audio.load();
      this._prepared = { url };
      this._checkTransition();
    } catch (error) {
      console.error("[transition] prefetch", error);
    } finally {
      if (this._preparing === url) this._preparing = null;
    }
  }

  _dropPrepared() {
    this._preparing = null;
    if (!this._prepared) return;
    this._prepared = null;
    const deck = this._otherDeck();
    if (deck !== this._fading) {
      deck.audio.removeAttribute("src");
      deck.audio.load();
      deck.url = null;
    }
  }

  // Запускает заранее загруженный трек; fade — длительность перехода в
  // секундах (0 — сразу). Возвращает false, если запускать нечего.
  _startPrepared(fade: number): boolean {
    if (!this._prepared) return false;
    // Плейлист мог измениться: играем только то, что и так шло бы следующим.
    if (this._prepared.url !== this._nextTrackUrl()) {
      this._dropPrepared();
      return false;
    }
    const next = this._otherDeck();
    const previous = this._active;
    this._prepared = null;

    const now = this._context.currentTime;
    next.gain.gain.cancelScheduledValues(now);
    previous.gain.gain.cancelScheduledValues(now);
    if (fade > 0) {
      next.gain.gain.setValueCurveAtTime(equalPowerCurve(true), now, fade);
      previous.gain.gain.setValueCurveAtTime(equalPowerCurve(false), now, fade);
    } else {
      next.gain.gain.setValueAtTime(1, now);
    }
    next.audio.currentTime = 0;
    next.audio.play().catch(() => {});

    this._active = next;
    this._adopted = next.url;
    if (fade > 0) {
      this._fading = previous;
      this._fadeTimer = window.setTimeout(() => this._finishFade(), fade * 1000 + 50);
    } else {
      this._silence(previous);
    }

    // Плеер переходит к следующему треку как обычно; загрузка этого же
    // трека подхватит уже играющую деку.
    this._emitter.trigger("ended");
    this._emitter.trigger("positionChange");
    return true;
  }

  _silence(deck: Deck) {
    deck.audio.pause();
    const now = this._context.currentTime;
    deck.gain.gain.cancelScheduledValues(now);
    deck.gain.gain.setValueAtTime(1, now);
  }

  _finishFade() {
    if (this._fadeTimer != null) {
      window.clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    if (this._fading) {
      this._silence(this._fading);
      this._fading = null;
    }
    // Если переход прервали, громкость активной деки — полная.
    const now = this._context.currentTime;
    this._active.gain.gain.cancelScheduledValues(now);
    this._active.gain.gain.setValueAtTime(1, now);
  }

  disconnect() {
    this._decks.forEach((deck) => deck.gain.disconnect());
  }

  // Async for now, for compatibility with BufferAudioSource
  // TODO: This does not need to be async
  async loadUrl(url: string) {
    // Трек уже играет после перехода: только сообщаем, что он начался.
    if (this._adopted != null && url === this._adopted && url === this._active.url) {
      this._adopted = null;
      this._skipNextPlay = true;
      ipcRenderer.invoke("trackStarted", url).catch(() => {});
      if (this.getDuration() > 0) this._emitter.trigger("loaded");
      this._setStalled(false);
      return;
    }
    this._adopted = null;
    this._skipNextPlay = false;
    this._finishFade();

    // Ручной переход на трек, который уже загружен заранее.
    if (this._prepared && url === this._prepared.url) {
      const next = this._otherDeck();
      this._silence(this._active);
      this._prepared = null;
      this._active = next;
      ipcRenderer.invoke("trackStarted", url).catch(() => {});
      if (this.getDuration() > 0) this._emitter.trigger("loaded");
      return;
    }

    this._dropPrepared();
    const deck = this._active;
    deck.url = url;
    if (isYandexTrackId(url)) {
      await ipcRenderer.invoke('getTrackByID', url).then((link: any) => {
        if (deck.url === url) deck.audio.src = link;
      });
    } else {
      deck.audio.src = url;
    }
  }

  async play() {
    // После перехода новый трек уже играет: не перематываем его в начало.
    if (this._skipNextPlay) {
      this._skipNextPlay = false;
      if (!this._audio.paused) {
        this._setStatus(MEDIA_STATUS.PLAYING);
        return;
      }
    }
    if (this._status !== MEDIA_STATUS.PAUSED) {
      this.seekToTime(0);
    }
    try {
      await this._audio.play();
      // TODO #race
    } catch (err) {
      //
    }
    this._setStatus(MEDIA_STATUS.PLAYING);
  }

  pause() {
    this._finishFade();
    this._audio.pause();
    this._setStatus(MEDIA_STATUS.PAUSED);
  }

  stop() {
    this._finishFade();
    this._dropPrepared();
    this._audio.pause();
    this._audio.currentTime = 0;
    this._setStatus(MEDIA_STATUS.STOPPED);
  }

  seekToTime(time: number) {
    this._audio.currentTime = clamp(time, 0, this.getDuration());
    this._emitter.trigger("positionChange");
  }

  getStalled() {
    return this._stalled;
  }

  getStatus() {
    return this._status;
  }

  getDuration() {
    const { duration } = this._audio;
    // Safari on iOS currently has a strange behavior where it reports
    // the duration as infinity if an Accept-Ranges header is not returned.
    // For now, 0 is better even though it's still wrong.
    return isNaN(duration) || duration === Infinity ? 0 : duration;
  }

  getTimeElapsed() {
    return this._audio.currentTime;
  }

  _setStatus(status: MediaStatus) {
    this._status = status;
    this._emitter.trigger("statusChange");
  }

  dispose() {
    // TODO: Dispose subscriptions to this.audio
    this.stop();
    this._emitter.dispose();
  }
}
