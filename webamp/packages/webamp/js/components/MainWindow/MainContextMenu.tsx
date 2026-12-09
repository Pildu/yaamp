import { memo, Fragment, useEffect, useState, SetStateAction } from "react";
const { ipcRenderer } = window.require('electron');
import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import { Hr, Node, Parent } from "../ContextMenu";
import PlaybackContextMenu from "../PlaybackContextMenu";
import OptionsContextMenu from "../OptionsContextMenu";
import SkinsContextMenu from "../SkinsContextMenu";
import { SourceMenuItems, SearchItems, WheelItems } from "../YandexMenus";
import { FilePicker } from "../../types";
import { useTypedSelector, useActionCreator } from "../../hooks";

interface Props {
  filePickers: FilePicker[];
}

const IS_MAC = window.navigator.platform.startsWith("Mac");
const HOTKEYS_HINT = IS_MAC
  ? "⌃⌥⌘ + ← → пробел ↑ ↓ L"
  : "Ctrl+Alt + ← → пробел ↑ ↓ L";

const MainContextMenu = memo(({ filePickers }: Props) => {
  const networkConnected = useTypedSelector(Selectors.getNetworkConnected);
  const genWindows = useTypedSelector(Selectors.getGenWindows);
  const skinSmoothing = useTypedSelector(Selectors.getSkinSmoothing);
  const setSkinSmoothing = useActionCreator((enabled: boolean) => ({
    type: "SET_SKIN_SMOOTHING" as const,
    enabled,
  }));
  const lyricsInMarquee = useTypedSelector(Selectors.getLyricsInMarquee);
  const setLyricsInMarquee = useActionCreator((enabled: boolean) => ({
    type: "SET_LYRICS_IN_MARQUEE" as const,
    enabled,
  }));

  const close = useActionCreator(Actions.close);
  const openMediaFileDialog = useActionCreator(Actions.openMediaFileDialog);
  const loadMediaFiles = useActionCreator(Actions.loadMediaFiles);
  const toggleWindow = useActionCreator(Actions.toggleWindowAndSave);
  const menuOpened = useActionCreator(() => ({
    type: "MAIN_CONTEXT_MENU_OPENED",
  }));
  const [playlistgetted, setPlaylistgetted] = useState(false);
  const [data, setData] = useState<any>([]);
  const [userSettings, setUserSettings] = useState<any>([]);
  const [apiPort, setApiPort] = useState<string>('8080');

  const handleApiPortChange = (event: { target: { value: SetStateAction<string>; }; }) => {
    const port = event.target.value.toString();
    setApiPort(port);
  };

  const handleApiPortSave = async () => {
    const port = parseInt(apiPort) || 8080;
    await ipcRenderer.invoke("setApiSettings", { port: port });
    ipcRenderer.invoke('getSettings').then((rs: any) => {
      setUserSettings(JSON.parse(rs));
    });
  };

  const handleApiToggle = async () => {
    const newEnabled = !(userSettings.api?.enabled || false);
    await ipcRenderer.invoke("setApiSettings", { enabled: newEnabled });
    ipcRenderer.invoke('getSettings').then((rs: any) => {
      setUserSettings(JSON.parse(rs));
    });
  };

  useEffect(() => {
    if (!playlistgetted) {
      setPlaylistgetted(true);
      ipcRenderer.invoke("nowPlaylist").then((data: any) => {
        setData(data);
      })
      ipcRenderer.invoke('getSettings').then((rs: any) => {
        const settings = JSON.parse(rs);
        setUserSettings(settings);
        if (settings.api?.port) {
          setApiPort(settings.api.port.toString());
        }
      })
    }

    menuOpened();
  }, [menuOpened]);

  return (
    <Fragment>
      {
        (data.uid) ? (
          <>
          <Node onClick={async () => {
            ipcRenderer.invoke("openLink", { link: `https://music.yandex.ru/users/${data.uid}/playlists/${data.kind}` }).then(() => { });
          } } label={data.title} />
          <Node onClick={async () => {
            ipcRenderer.invoke("setPlaylistRecomendation", { uid: data.uid, kind: data.kind, title: data.title }).then(() => { });
          } } label="Рекомендации по плейлисту" />
        </>
        ) : (
          <Node onClick={async () => {
            ipcRenderer.invoke("openLink", {link: "https://github.com/Pildu/yaamp"}).then(() => {})
          }} label="Yaamp" />
        )
      }
      <Hr />
      <SourceMenuItems />
      <Parent label="Колесо">
        <WheelItems />
      </Parent>
      <Parent label="Поиск...">
        <SearchItems />
      </Parent>
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("openPlayNow").then(() => {})
      }} label="Сейчас играет..." />
      <Node onClick={async () => {
        ipcRenderer.invoke("setLike").then(() => {})
      }} label="Лайк" />
      <Node onClick={async () => {
        ipcRenderer.invoke("setDislike").then(() => {})
      }} label="Дизлайк" />
      <Hr />
      {Object.keys(genWindows).map((i) => (
        <Node
          key={i}
          label={genWindows[i].title}
          checked={genWindows[i].open}
          onClick={() => toggleWindow(i)}
          hotkey={genWindows[i].hotkey}
        />
      ))}
      <Node
        label="Текст в бегущей строке"
        checked={lyricsInMarquee}
        onClick={() => {
          setLyricsInMarquee(!lyricsInMarquee);
          ipcRenderer.invoke("setLyricsInMarquee", { enabled: !lyricsInMarquee }).catch(() => {});
        }}
      />
      <Hr />
      <SkinsContextMenu />
      <Hr />
      <Parent label="Увеличение">
        <Node onClick={async () => {
          ipcRenderer.invoke("setRatio", {value: 1}).then(() => {})
        }}
          label="x1"
          checked={ userSettings.zoom === 1 }
         />
        <Node onClick={async () => {
          ipcRenderer.invoke("setRatio", {value: 1.2}).then(() => {})
        }}
          label="x1.2"
          checked={ userSettings.zoom === 1.2 }
        />
        <Node onClick={async () => {
          ipcRenderer.invoke("setRatio", {value: 1.4}).then(() => {})
        }}
          label="x1.4"
          checked={ userSettings.zoom === 1.4 }
        />
        <Node onClick={async () => {
          ipcRenderer.invoke("setRatio", {value: 1.6}).then(() => {})
        }}
          label="x1.6"
          checked={ userSettings.zoom === 1.6 }
        />
        <Node onClick={async () => {
          ipcRenderer.invoke("setRatio", {value: 1.8}).then(() => {})
        }}
          label="x1.8"
          checked={ userSettings.zoom === 1.8 }
        />
        <Hr />
        <Node onClick={() => {
          setSkinSmoothing(!skinSmoothing);
          ipcRenderer.invoke("setSkinSmoothing", { enabled: !skinSmoothing }).then(() => {})
        }}
          label="Сглаживать скин"
          checked={skinSmoothing}
        />
      </Parent>
      <Parent label="Options">
        <OptionsContextMenu />
      </Parent>
      <Parent label="Playback">
        <PlaybackContextMenu />
      </Parent>
      <Parent label="Управление">
        <Node
          label="Глобальные горячие клавиши"
          checked={userSettings.globalHotkeys !== false}
          onClick={() => {
            const enabled = userSettings.globalHotkeys === false;
            setUserSettings({ ...userSettings, globalHotkeys: enabled });
            ipcRenderer.invoke("setGlobalHotkeys", { enabled }).catch(() => {});
          }}
        />
        <Node label={HOTKEYS_HINT} />
        {IS_MAC && (
          <>
            <Hr />
            <Node
              label="Название трека в строке меню"
              checked={userSettings.trayTitle === true}
              onClick={() => {
                const enabled = userSettings.trayTitle !== true;
                setUserSettings({ ...userSettings, trayTitle: enabled });
                ipcRenderer.invoke("setTrayTitle", { enabled }).catch(() => {});
              }}
            />
          </>
        )}
      </Parent>
      <Hr />
      <Parent label="API">
        <Node 
          onClick={handleApiToggle}
          label={userSettings.api?.enabled ? "Выключить API" : "Включить API"}
          checked={userSettings.api?.enabled || false}
        />
        <Hr />
        <li className="input" id="notClose">
          <input 
            className="searchField" 
            type="number" 
            id="notClose" 
            placeholder="Порт (8080)" 
            value={apiPort}
            onChange={handleApiPortChange}
            onBlur={handleApiPortSave}
            min="1024"
            max="65535"
          />
        </li>
        <Hr />
        <Node 
          onClick={handleApiPortSave}
          label="Сохранить порт"
        />
      </Parent>
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("openLink", {link: "https://yaamp.ru/donate.php"}).then(() => {})
      }} label="Поддержать автора Yaamp" />
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("logout").then(() => {})
      }} label="Выйти из аккаунта" />
      <Node onClick={close} label="Exit" />
    </Fragment>
  );
});

export default MainContextMenu;
