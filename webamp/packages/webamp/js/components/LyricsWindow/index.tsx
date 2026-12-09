import { useEffect, useMemo, useRef, useState } from "react";
import classnames from "classnames";

import GenWindow from "../GenWindow";
import { WINDOWS } from "../../constants";
import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import { useActionCreator, useTypedSelector } from "../../hooks";

import "../../../css/lyrics-window.css";
import { useT } from "../../i18n";

const { ipcRenderer } = window.require("electron");

// Yaamp: окно с текстом играющей песни. Синхронизированный текст
// подсвечивает текущую строку и прокручивается сам; клик по строке
// перематывает трек на неё.

type LyricsLine = { time: number | null; text: string };

type Lyrics = {
  trackId: string;
  synced: boolean;
  lines: LyricsLine[];
  writers: string[];
  provider?: string;
};

type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; lyrics: Lyrics };

function isYandexTrackId(url: string) {
  return /^\d+(:\d+)?$/.test(url) || /^[0-9a-f-]{36}$/i.test(url);
}

// Индекс последней строки, время которой уже наступило.
function activeLineIndex(lines: LyricsLine[], elapsed: number): number {
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    const { time } = lines[i];
    if (time == null || time > elapsed) break;
    active = i;
  }
  return active;
}

function LyricsContent() {
  const t = useT();
  const currentTrackId = useTypedSelector(Selectors.getCurrentTrackId);
  const tracks = useTypedSelector(Selectors.getTracks);
  const elapsed = useTypedSelector(Selectors.getTimeElapsed);
  const style = useTypedSelector(Selectors.getSkinPlaylistStyle);
  const seekToTime = useActionCreator(Actions.seekToTime);

  const url = currentTrackId == null ? "" : String(tracks[currentTrackId]?.url ?? "");
  const [state, setState] = useState<LoadState>({ status: "idle" });

  useEffect(() => {
    if (!url || !isYandexTrackId(url)) {
      setState({ status: "idle" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    ipcRenderer
      .invoke("getLyrics", url)
      .then((lyrics: Lyrics) => {
        if (!cancelled) setState({ status: "ready", lyrics });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  // Текст предыдущего трека, пока загружается новый, не показываем.
  const lyrics =
    state.status === "ready" && state.lyrics.trackId === url.split(":")[0]
      ? state.lyrics
      : null;
  const active = useMemo(
    () => (lyrics?.synced ? activeLineIndex(lyrics.lines, elapsed) : -1),
    [lyrics, elapsed]
  );

  // Держим текущую строку в центре окна.
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const list = listRef.current;
    if (!list || active < 0) return;
    const line = list.querySelector<HTMLElement>(`[data-line="${active}"]`);
    if (!line) return;
    const top = line.offsetTop - list.clientHeight / 2 + line.clientHeight / 2;
    list.scrollTo({ top, behavior: "smooth" });
  }, [active]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [url]);

  const colors = {
    color: style.normal,
    backgroundColor: style.normalbg,
    fontFamily: `${style.font}, Arial, sans-serif`,
  };

  let message: string | null = null;
  if (!url) message = t("lyricsNothingPlaying");
  else if (!isYandexTrackId(url)) message = t("lyricsLocalFile");
  else if (state.status === "error") message = t("lyricsError");
  else if (!lyrics) message = t("lyricsLoading");
  else if (lyrics.lines.length === 0) message = t("lyricsNone");

  return (
    <div className="lyrics-content" style={colors}>
      {message || !lyrics ? (
        <div className="lyrics-message">{message}</div>
      ) : (
        <div className="lyrics-lines" ref={listRef}>
          {lyrics.lines.map((line, i) => (
            <div
              key={i}
              data-line={i}
              className={classnames("lyrics-line", {
                active: i === active,
                past: lyrics.synced && i < active,
                seekable: line.time != null,
                empty: !line.text,
              })}
              style={i === active ? { color: style.current } : undefined}
              title={line.time != null ? t("lyricsSeek") : undefined}
              onClick={() => {
                if (line.time != null) seekToTime(line.time);
              }}
            >
              {line.text || " "}
            </div>
          ))}
          {(lyrics.writers.length > 0 || lyrics.provider) && (
            <div className="lyrics-credits">
              {lyrics.writers.length > 0 && <div>{t("lyricsWriters", { value: lyrics.writers.join(", ") })}</div>}
              {lyrics.provider && <div>{t("lyricsSource", { value: lyrics.provider })}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LyricsWindow() {
  return (
    <GenWindow
      title="Lyrics"
      windowId={WINDOWS.LYRICS}
      domId="lyrics-window"
      resizeId="lyrics-resize-target"
    >
      {() => <LyricsContent />}
    </GenWindow>
  );
}
