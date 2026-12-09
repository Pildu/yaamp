// Yaamp: текст песни в бегущей строке главного окна.
//
// Показывается текущая строка синхронизированного текста шрифтом скина.
// - При смене строки старая уезжает вверх, новая выезжает снизу: по пикселю
//   за шаг, как в пиксельном интерфейсе Winamp.
// - Короткая строка стоит на месте. Длинная сначала стоит, затем
//   прокручивается так, чтобы конец стал виден до прихода следующей строки.
// - В проигрышах (пустая строка или долгая пауза до следующей) показывается
//   название трека, которое бежит по кругу, как обычная бегущая строка.
//
// Анимации идут таймерами с шагом в пиксель, а не каждым кадром экрана:
// каждый шаг заставляет перерисовать прозрачное окно плеера целиком.
import { useEffect, useMemo, useRef, useState } from "react";
import CharacterString from "../CharacterString";

const { ipcRenderer } = window.require("electron");

export type LyricsLine = { time: number | null; text: string };
export type Lyrics = { trackId: string; synced: boolean; lines: LyricsLine[] };

const CHAR_WIDTH = 5;
const ROW_HEIGHT = 6;
const MARQUEE_WIDTH = 155;
const SLIDE_STEP_MS = 30;
const HOLD_BEFORE_SCROLL_MS = 700;
const HOLD_AFTER_SCROLL_MS = 600;
const MIN_SCROLL_STEP_MS = 20;
const MAX_SCROLL_STEP_MS = 90;
const TITLE_STEP_MS = 220;
const TITLE_SEPARATOR = "  ***  ";
// Строка появляется чуть раньше своего времени: так текст не отстаёт от голоса.
const LEAD_SECONDS = 0.2;
// Сколько строка остаётся на экране, если до следующей долго.
const READ_BASE_SECONDS = 4;
const READ_PER_CHAR_SECONDS = 0.12;
const GAP_EXTRA_SECONDS = 4;

const lyricsCache = new Map<string, Promise<Lyrics | null>>();

function isYandexTrackId(url: string) {
  return /^\d+(:\d+)?$/.test(url) || /^[0-9a-f-]{36}$/i.test(url);
}

function loadLyrics(url: string): Promise<Lyrics | null> {
  const hit = lyricsCache.get(url);
  if (hit) return hit;
  const promise: Promise<Lyrics | null> = ipcRenderer
    .invoke("getLyrics", url)
    .then((lyrics: Lyrics) => (lyrics && lyrics.synced && lyrics.lines.length > 0 ? lyrics : null))
    .catch(() => {
      lyricsCache.delete(url);
      return null;
    });
  if (lyricsCache.size >= 50) {
    const oldest = lyricsCache.keys().next().value;
    if (oldest != null) lyricsCache.delete(oldest);
  }
  lyricsCache.set(url, promise);
  return promise;
}

// Синхронизированный текст трека или null, пока его нет.
export function useSyncedLyrics(url: string | null, enabled: boolean): Lyrics | null {
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  useEffect(() => {
    setLyrics(null);
    if (!enabled || !url || !isYandexTrackId(url)) return;
    let cancelled = false;
    loadLyrics(url).then((result) => {
      if (!cancelled) setLyrics(result);
    });
    return () => {
      cancelled = true;
    };
  }, [url, enabled]);
  return lyrics;
}

// Знаки, которых нет в шрифте скина, заменяются похожими.
function normalize(text: string): string {
  return text
    .replace(/[—–−]/g, "-")
    .replace(/[«»„“”]/g, '"')
    .replace(/[’‘ʼ`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

type Slot = {
  key: string;
  text: string;
  kind: "line" | "title";
  // Сколько секунд строка будет на экране (для прокрутки длинных строк).
  duration: number;
  // Через сколько секунд содержимое сменится.
  changeIn: number;
};

function slotAt(lines: LyricsLine[], t: number, title: string): Slot {
  const timed = lines.filter((line) => line.time != null) as Array<{ time: number; text: string }>;
  let index = -1;
  for (let i = 0; i < timed.length; i++) {
    if (timed[i].time > t + LEAD_SECONDS) break;
    index = i;
  }
  const titleSlot = (changeAt: number): Slot => ({
    key: "title",
    text: title,
    kind: "title",
    duration: Infinity,
    changeIn: changeAt - t,
  });

  if (index < 0) {
    return titleSlot(timed.length > 0 ? timed[0].time - LEAD_SECONDS : Infinity);
  }
  const line = timed[index];
  const nextTime = index + 1 < timed.length ? timed[index + 1].time - LEAD_SECONDS : Infinity;
  const text = normalize(line.text);
  if (!text) {
    return titleSlot(nextTime);
  }
  const readTime = READ_BASE_SECONDS + READ_PER_CHAR_SECONDS * text.length;
  const start = line.time - LEAD_SECONDS;
  const hasGap = nextTime - start > readTime + GAP_EXTRA_SECONDS;
  const end = hasGap ? start + readTime : nextTime;
  if (t >= end) {
    return titleSlot(nextTime);
  }
  return { key: `line-${index}`, text, kind: "line", duration: end - start, changeIn: end - t };
}

function textWidth(text: string) {
  return text.length * CHAR_WIDTH;
}

type Props = {
  lyrics: Lyrics;
  title: string;
  elapsed: number;
  playing: boolean;
};

export default function LyricsMarquee({ lyrics, title, elapsed, playing }: Props) {
  // Время между обновлениями от плеера (они приходят ~4 раза в секунду)
  // досчитываем сами, чтобы строка менялась вовремя.
  const clock = useRef({ elapsed, at: performance.now() });
  useEffect(() => {
    clock.current = { elapsed, at: performance.now() };
  }, [elapsed]);
  const [tick, setTick] = useState(0);
  const now = () =>
    playing ? clock.current.elapsed + (performance.now() - clock.current.at) / 1000 : clock.current.elapsed;

  const normalizedTitle = useMemo(() => normalize(title), [title]);
  const slot = useMemo(
    () => slotAt(lyrics.lines, now(), normalizedTitle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lyrics, elapsed, tick, normalizedTitle, playing]
  );

  // Пересчитать строку точно к моменту её смены.
  useEffect(() => {
    if (!playing || !isFinite(slot.changeIn)) return;
    const timer = window.setTimeout(() => setTick((n) => n + 1), Math.max(0, slot.changeIn * 1000) + 5);
    return () => window.clearTimeout(timer);
  }, [slot, playing]);

  // Смена строки: прежняя уезжает вверх, новая выезжает снизу.
  const [current, setCurrent] = useState<Slot>(slot);
  const [previous, setPrevious] = useState<Slot | null>(null);
  const [slide, setSlide] = useState(ROW_HEIGHT);
  useEffect(() => {
    if (slot.key === current.key && slot.text === current.text) return;
    setCurrent(slot);
    // В скрытом окне таймеры замедляются до раза в секунду: анимацию
    // пропускаем, чтобы строка не отставала, когда окно снова покажут.
    if (document.visibilityState === "hidden") {
      setPrevious(null);
      setSlide(ROW_HEIGHT);
      return;
    }
    setPrevious(current);
    setSlide(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot]);
  useEffect(() => {
    if (slide >= ROW_HEIGHT) {
      setPrevious(null);
      return;
    }
    const timer = window.setTimeout(() => setSlide((s) => s + 1), SLIDE_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [slide]);

  // Горизонтальная прокрутка текущей строки.
  const [scrollX, setScrollX] = useState(0);
  const sliding = slide < ROW_HEIGHT;
  const overflow = textWidth(current.text) - MARQUEE_WIDTH;
  useEffect(() => {
    setScrollX(0);
  }, [current.key, current.text]);
  useEffect(() => {
    if (sliding || overflow <= 0 || !playing || document.visibilityState === "hidden") return;
    let timer: number;
    if (current.kind === "title") {
      // Название бежит по кругу, как обычная бегущая строка Winamp.
      const loop = textWidth(current.text + TITLE_SEPARATOR);
      timer = window.setTimeout(
        () => setScrollX((x) => (x + CHAR_WIDTH) % loop),
        scrollX === 0 ? HOLD_BEFORE_SCROLL_MS : TITLE_STEP_MS
      );
    } else {
      if (scrollX >= overflow) return;
      const scrollMs =
        current.duration * 1000 - HOLD_BEFORE_SCROLL_MS - HOLD_AFTER_SCROLL_MS - ROW_HEIGHT * SLIDE_STEP_MS;
      const stepMs = Math.min(MAX_SCROLL_STEP_MS, Math.max(MIN_SCROLL_STEP_MS, scrollMs / overflow));
      timer = window.setTimeout(
        () => setScrollX((x) => Math.min(overflow, x + 1)),
        scrollX === 0 ? HOLD_BEFORE_SCROLL_MS : stepMs
      );
    }
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sliding, overflow, playing, scrollX, current.key, current.text]);

  const rowText = (s: Slot) =>
    s.kind === "title" && textWidth(s.text) > MARQUEE_WIDTH ? s.text + TITLE_SEPARATOR + s.text : s.text;

  return (
    <div className="yaamp-lyrics-marquee">
      {previous && (
        <div className="yaamp-lyrics-row" style={{ transform: `translate(0px, ${-slide}px)` }}>
          <CharacterString>{rowText(previous)}</CharacterString>
        </div>
      )}
      <div
        className="yaamp-lyrics-row"
        style={{ transform: `translate(${-scrollX}px, ${ROW_HEIGHT - slide}px)` }}
      >
        <CharacterString>{rowText(current)}</CharacterString>
      </div>
    </div>
  );
}
