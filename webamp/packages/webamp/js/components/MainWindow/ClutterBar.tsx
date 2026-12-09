import { memo, useEffect, useState } from "react";

import * as Actions from "../../actionCreators";
import OptionsContextMenu from "../OptionsContextMenu";
import ContextMenuTarget from "../ContextMenuTarget";
import SkinIcon, { SpriteRect } from "../SkinIcon";
import { useActionCreator, useTypedSelector } from "../../hooks";
import * as Selectors from "../../selectors";
import { WINDOWS } from "../../constants";
import { useT } from "../../i18n";

const { ipcRenderer } = window.require("electron");

// Yaamp: кнопки O A I D V слева от часов. Буквы скина закрыты иконками:
// настройки, лайк, текст песни, дизлайк, визуализация.
const SPRITE = "MAIN_CLUTTER_BAR_BACKGROUND";
const SLOTS: { [button: string]: SpriteRect } = {
  o: { x: 0, y: 3, width: 8, height: 8 },
  a: { x: 0, y: 11, width: 8, height: 7 },
  i: { x: 0, y: 18, width: 8, height: 7 },
  d: { x: 0, y: 25, width: 8, height: 8 },
  v: { x: 0, y: 33, width: 8, height: 7 },
};

// ID играющего трека в Яндекс Музыке.
function useCurrentTrackId(): string | null {
  const track = useTypedSelector(Selectors.getCurrentTrack);
  const url = track ? String((track as any).url ?? "") : "";
  return url && !url.includes(":") ? url : null;
}

// Лайкнут ли играющий трек. Обновляется и при лайках из других мест.
function useLiked(trackId: string | null): [boolean, (liked: boolean) => void] {
  const [liked, setLiked] = useState(false);
  useEffect(() => {
    setLiked(false);
    if (trackId == null) {
      return;
    }
    let alive = true;
    ipcRenderer
      .invoke("isTrackLiked", { trackId })
      .then((value: boolean) => alive && setLiked(Boolean(value)))
      .catch(() => {});
    const onChange = (_event: unknown, data: { trackId: string; liked: boolean }) => {
      if (String(data.trackId) === trackId) {
        setLiked(data.liked);
      }
    };
    ipcRenderer.on("likeChanged", onChange);
    return () => {
      alive = false;
      ipcRenderer.removeListener("likeChanged", onChange);
    };
  }, [trackId]);
  return [liked, setLiked];
}

const ClutterBar = memo(() => {
  const t = useT();
  const genWindows = useTypedSelector(Selectors.getGenWindows);
  const toggleWindow = useActionCreator(Actions.toggleWindowAndSave);
  const next = useActionCreator(Actions.next);
  const trackId = useCurrentTrackId();
  const [liked, setLiked] = useLiked(trackId);

  const lyricsOpen = Boolean(genWindows[WINDOWS.LYRICS]?.open);
  const milkdropOpen = Boolean(genWindows[WINDOWS.MILKDROP]?.open);

  const toggleLike = () => {
    if (trackId == null) return;
    const like = !liked;
    setLiked(like);
    ipcRenderer.invoke("likeTrack", { trackId, like }).catch(() => setLiked(!like));
  };

  const dislike = () => {
    if (trackId == null) return;
    ipcRenderer.invoke("dislikeTrack", { trackId }).catch(() => {});
    next();
  };

  return (
    <div id="clutter-bar">
      <ContextMenuTarget bottom renderMenu={() => <OptionsContextMenu />}>
        <div id="button-o" title={t("options")}>
          <SkinIcon icon="menu" sprite={SPRITE} rect={SLOTS.o} />
        </div>
      </ContextMenuTarget>
      <div
        id="button-a"
        title={liked ? t("unlike") : t("liked")}
        onClick={toggleLike}
      >
        <SkinIcon icon="heart" sprite={SPRITE} rect={SLOTS.a} liked={liked} />
      </div>
      <div
        id="button-i"
        title={t("tipLyrics")}
        onClick={() => toggleWindow(WINDOWS.LYRICS)}
      >
        <SkinIcon icon="lyrics" sprite={SPRITE} rect={SLOTS.i} active={lyricsOpen} />
      </div>
      <div id="button-d" title={t("tipDislikeSkip")} onClick={dislike}>
        <SkinIcon icon="thumbDown" sprite={SPRITE} rect={SLOTS.d} />
      </div>
      <div
        id="button-v"
        title={t("tipVisualization")}
        onClick={() => toggleWindow(WINDOWS.MILKDROP)}
      >
        <SkinIcon icon="visualizer" sprite={SPRITE} rect={SLOTS.v} active={milkdropOpen} />
      </div>
    </div>
  );
});

export default ClutterBar;
