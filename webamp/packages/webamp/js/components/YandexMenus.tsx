// Yaamp: пункты меню с музыкой Яндекса. Одни и те же пункты показываются
// в главном меню, в кнопках внизу плейлиста и по клику на название плейлиста.
import { useEffect, useRef, useState } from "react";
import { Hr, Node, Parent } from "./ContextMenu";
import * as Actions from "../actionCreators";
import { useActionCreator } from "../hooks";
import { useT } from "../i18n";

const { ipcRenderer } = window.require("electron");

// Загружает данные один раз за открытие меню.
function useInvoke<T>(channel: string, fallback: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    let alive = true;
    ipcRenderer
      .invoke(channel)
      .then((result: T) => alive && result != null && setValue(result))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [channel]);
  return [value, setValue];
}

function LoadingNode() {
  const t = useT();
  return <Node label={t("loading")} />;
}

const play = (channel: string, data?: unknown) => {
  ipcRenderer.invoke(channel, data).catch(() => {});
};

export function PlaylistItems() {
  const [playlists] = useInvoke<any[]>("getUserPlaylists", []);
  if (playlists.length === 0) {
    return <LoadingNode />;
  }
  return (
    <>
      {playlists.map((playlist) => (
        <Node
          key={`${playlist.uid}:${playlist.kind}`}
          label={playlist.title}
          onClick={() => play("setPlaylist", { uid: playlist.uid, kind: playlist.kind })}
        />
      ))}
    </>
  );
}

function ArtistItems() {
  const [artists] = useInvoke<any[]>("getUserArtists", []);
  return (
    <>
      {artists.map((artist) => (
        <Node
          key={artist.id}
          label={artist.title}
          onClick={() => play("setArtist", { id: artist.id, title: artist.title })}
        />
      ))}
    </>
  );
}

function AlbumItems() {
  const [albums] = useInvoke<any[]>("getUserAlbums", []);
  return (
    <>
      {albums.map((album) => (
        <Node key={album.id} label={album.title} onClick={() => play("setAlbum", { id: album.id })} />
      ))}
    </>
  );
}

function StationItems() {
  const [rotors] = useInvoke<any[]>("getRotor", []);
  return (
    <>
      {rotors.map((rotor) => (
        <Node
          key={rotor.id}
          label={rotor.title}
          onClick={() => play("setRotor", { id: rotor.id, title: rotor.title })}
        />
      ))}
    </>
  );
}

function LandingItems() {
  const [lendings] = useInvoke<any[]>("lendings", []);
  return (
    <>
      {lendings.map((result) => {
        const playlist = result.data.data;
        return (
          <Node
            key={`${playlist.uid}:${playlist.kind}`}
            label={playlist.title}
            onClick={() =>
              play("setPlaylist", { uid: playlist.uid, kind: playlist.kind, title: playlist.title })
            }
          />
        );
      })}
    </>
  );
}

function NewReleaseItems() {
  const [albums] = useInvoke<any[]>("getNewReleases", []);
  if (albums.length === 0) return <LoadingNode />;
  return (
    <>
      {albums.map((album) => (
        <Node key={album.id} label={album.title} onClick={() => play("setAlbum", { id: album.id })} />
      ))}
    </>
  );
}

function NewPlaylistItems() {
  const [playlists] = useInvoke<any[]>("getNewPlaylists", []);
  if (playlists.length === 0) return <LoadingNode />;
  return (
    <>
      {playlists.map((playlist) => (
        <Node
          key={`${playlist.uid}:${playlist.kind}`}
          label={playlist.title}
          onClick={() =>
            play("setPlaylist", { uid: playlist.uid, kind: playlist.kind, title: playlist.title })
          }
        />
      ))}
    </>
  );
}

type NonMusicSection = { title: string; items: { id: number; title: string }[] };

// Подкасты и аудиокниги: разделы каталога, внутри — альбомы. Выпуски
// подкаста и главы книги играют как треки альбома.
function NonMusicItems({ kind }: { kind: "podcasts" | "books" }) {
  const t = useT();
  const [catalog] = useInvoke<{ podcasts: NonMusicSection[]; books: NonMusicSection[] } | null>(
    "getNonMusic",
    null
  );
  if (catalog == null) return <LoadingNode />;
  const sections = catalog[kind];
  if (sections.length === 0) return <Node label={t("nothingFound")} />;
  return (
    <>
      {sections.map((section) => (
        <Parent key={section.title} label={section.title}>
          {section.items.map((item) => (
            <Node key={item.id} label={item.title} onClick={() => play("setAlbum", { id: item.id })} />
          ))}
        </Parent>
      ))}
    </>
  );
}

// Выбор, что играть: кнопка ADD, клик по названию плейлиста, главное меню.
export function SourceMenuItems() {
  const t = useT();
  return (
    <>
      <Node label={t("myWave")} onClick={() => play("setMywave")} />
      <Node label={t("liked")} onClick={() => play("setMyloved")} />
      <Hr />
      <Parent label={t("myPlaylists")}>
        <PlaylistItems />
      </Parent>
      <Parent label={t("albums")}>
        <AlbumItems />
      </Parent>
      <Parent label={t("artists")}>
        <ArtistItems />
      </Parent>
      <Parent label={t("stations")}>
        <StationItems />
      </Parent>
      <Parent label={t("collections")}>
        <LandingItems />
      </Parent>
      <Hr />
      <Node label={t("chart")} onClick={() => play("setChart")} />
      <Parent label={t("newReleases")}>
        <NewReleaseItems />
      </Parent>
      <Parent label={t("newPlaylists")}>
        <NewPlaylistItems />
      </Parent>
      <Parent label={t("podcasts")}>
        <NonMusicItems kind="podcasts" />
      </Parent>
      <Parent label={t("audiobooks")}>
        <NonMusicItems kind="books" />
      </Parent>
    </>
  );
}

// Поиск исполнителей и альбомов: поле ввода прямо в меню.
export function SearchItems() {
  const t = useT();
  const [results, setResults] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  // Меню сначала появляется скрытым и только потом встаёт на место,
  // поэтому autoFocus не срабатывает: ставим фокус чуть позже.
  useEffect(() => {
    const timer = setTimeout(() => {
      const input = inputRef.current;
      if (input && input.offsetParent !== null) input.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const searchText = event.target.value;
    if (!searchText.trim()) {
      setResults([]);
      return;
    }
    ipcRenderer
      .invoke("search", { searchText })
      .then((rs: any[]) => setResults(rs || []))
      .catch(() => {});
  };
  return (
    <>
      <li className="input" id="notClose">
        <input
          className="searchField"
          type="text"
          id="notClose"
          placeholder={t("searchPlaceholder")}
          ref={inputRef}
          onChange={handleChange}
        />
      </li>
      {results.length > 0 && <Hr />}
      {results.map((result) => (
        <Node
          key={`${result.type}:${result.id}`}
          label={result.name}
          onClick={() => {
            if (result.type === "artist") play("setArtist", { id: result.id });
            if (result.type === "album") play("setAlbum", { id: result.id });
          }}
        />
      ))}
    </>
  );
}

// «Колесо» — настройки Моей волны: занятие, характер, настроение.
export function WheelItems() {
  const t = useT();
  const [waves, setWaves] = useInvoke<any[]>("getWheelWaves", []);
  return (
    <>
      <Node
        label={t("resetWheel")}
        onClick={() => {
          ipcRenderer.invoke("resetWheel").then((rs: any[]) => setWaves(rs || []));
        }}
      />
      <Hr />
      {waves.map((wave) => (
        <Node key={wave.name} label={wave.name} onClick={() => play("setWave", wave)} />
      ))}
    </>
  );
}

// Кнопка MISC: настройки волны, рекомендации, порядок треков.
export function WaveMenuItems() {
  const t = useT();
  const [current] = useInvoke<any>("nowPlaylist", {});
  const reverseList = useActionCreator(Actions.reverseList);
  const randomizeList = useActionCreator(Actions.randomizeList);
  const sortListByTitle = useActionCreator(Actions.sortListByTitle);
  return (
    <>
      <Parent label={t("wheel")}>
        <WheelItems />
      </Parent>
      {current && current.uid && (
        <Node
          label={t("playlistRecommendations")}
          onClick={() =>
            play("setPlaylistRecomendation", { uid: current.uid, kind: current.kind, title: current.title })
          }
        />
      )}
      <Hr />
      <Parent label={t("trackOrder")}>
        <Node label={t("orderByTitle")} onClick={sortListByTitle} />
        <Node label={t("orderReverse")} onClick={reverseList} />
        <Node label={t("orderShuffle")} onClick={randomizeList} />
      </Parent>
    </>
  );
}

// Кнопка REM.
export function RemoveMenuItems() {
  const t = useT();
  const removeSelected = useActionCreator(Actions.removeSelectedTracks);
  const crop = useActionCreator(Actions.cropPlaylist);
  const removeAll = useActionCreator(Actions.removeAllTracks);
  return (
    <>
      <Node label={t("removeSelected")} onClick={removeSelected} />
      <Node label={t("keepSelected")} onClick={crop} />
      <Hr />
      <Node label={t("clearPlaylist")} onClick={removeAll} />
    </>
  );
}
