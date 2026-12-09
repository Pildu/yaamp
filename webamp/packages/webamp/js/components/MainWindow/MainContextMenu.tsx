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
import { LanguageSetting, MessageKey, useT } from "../../i18n";

interface Props {
  filePickers: FilePicker[];
}

const IS_MAC = window.navigator.platform.startsWith("Mac");
const HOTKEYS_MODIFIER = IS_MAC ? "⌃⌥⌘" : "Ctrl+Alt";

const MainContextMenu = memo(({ filePickers }: Props) => {
  const t = useT();
  const networkConnected = useTypedSelector(Selectors.getNetworkConnected);
  const genWindows = useTypedSelector(Selectors.getGenWindows);
  const skinSmoothing = useTypedSelector(Selectors.getSkinSmoothing);
  const setSkinSmoothing = useActionCreator((enabled: boolean) => ({
    type: "SET_SKIN_SMOOTHING" as const,
    enabled,
  }));
  const languageSetting = useTypedSelector(Selectors.getLanguageSetting);
  const setLanguage = useActionCreator((setting: LanguageSetting) => ({
    type: "SET_LANGUAGE" as const,
    setting,
  }));
  const chooseLanguage = (setting: LanguageSetting) => {
    setLanguage(setting);
    ipcRenderer.invoke("setLanguage", { language: setting }).catch(() => {});
  };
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
          } } label={t("playlistRecommendations")} />
        </>
        ) : (
          <Node onClick={async () => {
            ipcRenderer.invoke("openLink", {link: "https://github.com/Pildu/yaamp"}).then(() => {})
          }} label="Yaamp" />
        )
      }
      <Hr />
      <SourceMenuItems />
      <Parent label={t("wheel")}>
        <WheelItems />
      </Parent>
      <Parent label={t("searchMenu")}>
        <SearchItems />
      </Parent>
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("openPlayNow").then(() => {})
      }} label={t("nowPlaying")} />
      <Node onClick={async () => {
        ipcRenderer.invoke("setLike").then(() => {})
      }} label={t("like")} />
      <Node onClick={async () => {
        ipcRenderer.invoke("setDislike").then(() => {})
      }} label={t("dislike")} />
      <Hr />
      {Object.keys(genWindows).map((i) => (
        <Node
          key={i}
          label={t(`window.${i}` as MessageKey)}
          checked={genWindows[i].open}
          onClick={() => toggleWindow(i)}
          hotkey={genWindows[i].hotkey}
        />
      ))}
      <Node
        label={t("lyricsInMarquee")}
        checked={lyricsInMarquee}
        onClick={() => {
          setLyricsInMarquee(!lyricsInMarquee);
          ipcRenderer.invoke("setLyricsInMarquee", { enabled: !lyricsInMarquee }).catch(() => {});
        }}
      />
      <Hr />
      <SkinsContextMenu />
      <Hr />
      <Parent label={t("zoom")}>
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
          label={t("smoothSkin")}
          checked={skinSmoothing}
        />
      </Parent>
      <Parent label={t("options")}>
        <OptionsContextMenu />
      </Parent>
      <Parent label={t("playback")}>
        <PlaybackContextMenu />
      </Parent>
      <Parent label={t("controls")}>
        <Node
          label={t("globalHotkeys")}
          checked={userSettings.globalHotkeys !== false}
          onClick={() => {
            const enabled = userSettings.globalHotkeys === false;
            setUserSettings({ ...userSettings, globalHotkeys: enabled });
            ipcRenderer.invoke("setGlobalHotkeys", { enabled }).catch(() => {});
          }}
        />
        <Node label={t("hotkeysHint", { mod: HOTKEYS_MODIFIER })} />
        {IS_MAC && (
          <>
            <Hr />
            <Node
              label={t("trayTitle")}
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
      <Parent label={t("language")}>
        <Node
          label={t("languageAuto")}
          checked={languageSetting === "auto"}
          onClick={() => chooseLanguage("auto")}
        />
        <Hr />
        <Node
          label="Русский"
          checked={languageSetting === "ru"}
          onClick={() => chooseLanguage("ru")}
        />
        <Node
          label="English"
          checked={languageSetting === "en"}
          onClick={() => chooseLanguage("en")}
        />
      </Parent>
      <Hr />
      <Parent label="API">
        <Node 
          onClick={handleApiToggle}
          label={userSettings.api?.enabled ? t("disableApi") : t("enableApi")}
          checked={userSettings.api?.enabled || false}
        />
        <Hr />
        <li className="input" id="notClose">
          <input 
            className="searchField" 
            type="number" 
            id="notClose" 
            placeholder={t("apiPort")} 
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
          label={t("savePort")}
        />
      </Parent>
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("openLink", {link: "https://yaamp.ru/donate.php"}).then(() => {})
      }} label={t("donate")} />
      <Hr />
      <Node onClick={async () => {
        ipcRenderer.invoke("logout").then(() => {})
      }} label={t("logout")} />
      <Node onClick={close} label={t("exit")} />
    </Fragment>
  );
});

export default MainContextMenu;
