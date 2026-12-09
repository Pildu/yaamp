import { useEffect, useState } from "react";

import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import { useActionCreator, useTypedSelector } from "../../hooks";
import { Hr, Node, Parent } from "../ContextMenu";
import { useT } from "../../i18n";

const { ipcRenderer, clipboard } = window.require("electron");

// Yaamp: меню по правому клику на треке плейлиста.

type TrackMenuInfo = {
  id: string;
  title: string;
  liked: boolean;
  artists: { id: number; name: string }[];
  albums: { id: number; title: string }[];
  playlists: { uid: number; kind: number; title: string }[];
};

// Треки Яндекса хранятся в плейлисте по ID (число или UUID у загруженных
// пользователем), локальные файлы — по blob-ссылке.
function isYandexTrackId(url: string) {
  return /^\d+(:\d+)?$/.test(url) || /^[0-9a-f-]{36}$/i.test(url);
}

const invoke = (channel: string, data?: unknown) =>
  ipcRenderer.invoke(channel, data).catch(() => {});

interface Props {
  trackId: number;
}

export default function TrackContextMenu({ trackId }: Props) {
  const t = useT();
  const track = useTypedSelector(Selectors.getTracks)[trackId];
  const currentTrackId = useTypedSelector(Selectors.getCurrentTrackId);
  const playTrackNow = useActionCreator(Actions.playTrackNow);
  const next = useActionCreator(Actions.next);
  const [info, setInfo] = useState<TrackMenuInfo | null>(null);
  const [newPlaylist, setNewPlaylist] = useState("");

  const url = track ? String(track.url) : "";
  const yandex = isYandexTrackId(url);

  useEffect(() => {
    if (!yandex) return;
    let cancelled = false;
    ipcRenderer
      .invoke("getTrackMenuInfo", url)
      .then((data: TrackMenuInfo) => {
        if (!cancelled) setInfo(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [url, yandex]);

  if (!track) {
    return null;
  }

  const play = <Node onClick={() => playTrackNow(trackId)} label={t("play")} />;
  if (!yandex) {
    return play;
  }

  const title = info?.title ?? track.title ?? "";

  const dislike = async () => {
    await invoke("dislikeTrack", { trackId: url });
    // Как в официальном приложении: дизлайк играющего трека пропускает его.
    if (currentTrackId === trackId) next();
  };

  const createPlaylist = async () => {
    if (newPlaylist.trim()) {
      await invoke("createPlaylistWithTrack", { trackId: url, title: newPlaylist });
      setNewPlaylist("");
    }
  };

  return (
    <>
      {play}
      <Hr />
      <Node
        checked={info?.liked}
        onClick={() => invoke("likeTrack", { trackId: url, like: !info?.liked })}
        label={info?.liked ? t("unlike") : t("liked")}
      />
      <Node onClick={dislike} label={t("dontRecommend")} />
      <Hr />
      <Node
        onClick={() => invoke("trackWave", { trackId: url, title })}
        label={t("waveByTrack")}
      />
      <Node
        onClick={() => invoke("similarTracks", { trackId: url })}
        label={t("similarTracks")}
      />
      <Hr />
      <Parent label={t("addToPlaylist")}>
        {(info?.playlists ?? []).map((playlist) => (
          <Node
            key={playlist.kind}
            onClick={() =>
              invoke("addToPlaylist", { trackId: url, kind: playlist.kind })
            }
            label={playlist.title}
          />
        ))}
        {info && info.playlists.length > 0 && <Hr />}
        <li className="input" id="notClose">
          <input
            className="searchField"
            id="notClose"
            type="text"
            placeholder={t("newPlaylist")}
            value={newPlaylist}
            onChange={(e) => setNewPlaylist(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createPlaylist();
            }}
          />
        </li>
      </Parent>
      <Hr />
      {(info?.artists ?? []).map((artist) => (
        <Node
          key={artist.id}
          onClick={() => invoke("setArtist", { id: artist.id, title: artist.name })}
          label={t("artistName", { value: artist.name })}
        />
      ))}
      {(info?.albums ?? []).map((album) => (
        <Node
          key={album.id}
          onClick={() => invoke("setAlbum", { id: album.id })}
          label={t("albumTitle", { value: album.title })}
        />
      ))}
      <Node
        onClick={() =>
          clipboard.writeText(`https://music.yandex.ru/track/${url.split(":")[0]}`)
        }
        label={t("copyLink")}
      />
    </>
  );
}
