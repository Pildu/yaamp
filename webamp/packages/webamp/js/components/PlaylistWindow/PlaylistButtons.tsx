// Yaamp: кнопки внизу плейлиста. Вместо локальных файлов и выделения они
// открывают музыку Яндекса: источники, поиск, настройки волны, свои плейлисты.
// Надписи ADD, REM и т. п. закрыты иконками.
import { ReactNode } from "react";
import ContextMenuWrapper from "../ContextMenuWrapper";
import SkinIcon, { IconName, SpriteRect } from "../SkinIcon";
import {
  SourceMenuItems,
  SearchItems,
  WaveMenuItems,
  RemoveMenuItems,
  PlaylistItems,
} from "../YandexMenus";
import { useT } from "../../i18n";

interface ButtonProps {
  id: string;
  title: string;
  icon: IconName;
  sprite: string;
  rect: SpriteRect;
  renderMenu: () => ReactNode;
}

function PlaylistButton({ id, title, icon, sprite, rect, renderMenu }: ButtonProps) {
  return (
    <div id={id} className="playlist-menu yaamp-playlist-button" title={title}>
      <ContextMenuWrapper openOnClick renderContents={renderMenu}>
        <SkinIcon icon={icon} sprite={sprite} rect={rect} inset={2} />
      </ContextMenuWrapper>
    </div>
  );
}

// Положение кнопок в картинках нижних углов плейлиста (по стилям webamp:
// кнопка 22×18, 12 пикселей от низа угла высотой 38).
const LEFT = "PLAYLIST_BOTTOM_LEFT_CORNER";
const RIGHT = "PLAYLIST_BOTTOM_RIGHT_CORNER";
const rectAt = (x: number): SpriteRect => ({ x, y: 8, width: 22, height: 18 });

export function PlaylistLeftButtons() {
  const t = useT();
  return (
    <>
      <PlaylistButton
        id="playlist-add-menu"
        title={t("tipWhatToPlay")}
        icon="music"
        sprite={LEFT}
        rect={rectAt(14)}
        renderMenu={() => <SourceMenuItems />}
      />
      <PlaylistButton
        id="playlist-remove-menu"
        title={t("tipRemoveTracks")}
        icon="trash"
        sprite={LEFT}
        rect={rectAt(43)}
        renderMenu={() => <RemoveMenuItems />}
      />
      <PlaylistButton
        id="playlist-selection-menu"
        title={t("search")}
        icon="search"
        sprite={LEFT}
        rect={rectAt(72)}
        renderMenu={() => <SearchItems />}
      />
      <PlaylistButton
        id="playlist-misc-menu"
        title={t("tipWaveSettings")}
        icon="sliders"
        sprite={LEFT}
        rect={rectAt(101)}
        renderMenu={() => <WaveMenuItems />}
      />
    </>
  );
}

export function PlaylistListButton() {
  const t = useT();
  // Кнопка LIST OPTS: правый угол шириной 150, кнопка в 22 пикселях от края.
  return (
    <PlaylistButton
      id="playlist-list-menu"
      title={t("myPlaylists")}
      icon="playlist"
      sprite={RIGHT}
      rect={rectAt(150 - 22 - 22)}
      renderMenu={() => <PlaylistItems />}
    />
  );
}
