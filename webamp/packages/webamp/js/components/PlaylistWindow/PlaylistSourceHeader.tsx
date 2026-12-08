import * as Selectors from "../../selectors";
import { useTypedSelector } from "../../hooks";

// Yaamp: строка над треками с названием источника плейлиста
// («Моя волна», «Мне нравится», имя плейлиста или альбома).
export default function PlaylistSourceHeader() {
  const source = useTypedSelector(Selectors.getPlaylistSource);
  const style = useTypedSelector(Selectors.getSkinPlaylistStyle);
  if (!source) {
    return null;
  }
  return (
    <div className="playlist-source" title={source} style={{ color: style.current }}>
      {source}
    </div>
  );
}
