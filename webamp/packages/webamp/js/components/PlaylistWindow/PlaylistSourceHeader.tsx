import * as Selectors from "../../selectors";
import { useTypedSelector } from "../../hooks";
import ContextMenuWrapper from "../ContextMenuWrapper";
import { SourceMenuItems } from "../YandexMenus";
import { useT } from "../../i18n";

// Yaamp: строка над треками с названием источника плейлиста
// («Моя волна», «Мне нравится», имя плейлиста или альбома).
// Клик по ней открывает выбор, что играть.
export default function PlaylistSourceHeader() {
  const t = useT();
  const source = useTypedSelector(Selectors.getPlaylistSource);
  const style = useTypedSelector(Selectors.getSkinPlaylistStyle);
  if (!source) {
    return null;
  }
  return (
    <ContextMenuWrapper
      openOnClick
      className="playlist-source"
      title={t("tipSourceHeader", { source })}
      style={{ color: style.current }}
      renderContents={() => <SourceMenuItems />}
    >
      {source} ▾
    </ContextMenuWrapper>
  );
}
