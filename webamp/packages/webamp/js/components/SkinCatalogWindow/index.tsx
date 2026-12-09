import { useCallback, useEffect, useRef, useState } from "react";
import classnames from "classnames";

import GenWindow from "../GenWindow";
import { WINDOWS } from "../../constants";
import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import { useActionCreator, useTypedSelector } from "../../hooks";

import "../../../css/skin-catalog-window.css";
import { useT } from "../../i18n";

// Yaamp: каталог скинов Winamp Skin Museum (skins.webamp.org).
// - Без запроса показывается подборка музея, с запросом — поиск по
//   классическим скинам. Скины с пометкой NSFW скрыты.
// - Клик по скину применяет его и сохраняет, как скин из файла.
// - Новые скины подгружаются при прокрутке к концу списка.

const API = "https://api.webamp.org/graphql";
const PAGE_SIZE = 24;
const SEARCH_DELAY_MS = 400;
// Случайный скин берётся из начала подборки музея: там лучшие.
const RANDOM_POOL = 3000;

type Skin = {
  md5: string;
  filename: string;
  download_url: string;
  screenshot_url: string;
  nsfw: boolean;
};

const FIELDS = "md5 filename download_url screenshot_url nsfw";

async function graphql(query: string, variables: Record<string, unknown>) {
  const response = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = await response.json();
  if (json.errors && !json.data) throw new Error(json.errors[0].message);
  return json.data;
}

async function fetchPage(search: string, offset: number, count = PAGE_SIZE): Promise<Skin[]> {
  if (search) {
    const data = await graphql(
      `query($q: String!, $first: Int!, $offset: Int!) {
        search_classic_skins(query: $q, first: $first, offset: $offset) { ${FIELDS} }
      }`,
      { q: search, first: count, offset }
    );
    return data.search_classic_skins || [];
  }
  const data = await graphql(
    `query($first: Int!, $offset: Int!) {
      skins(sort: MUSEUM, first: $first, offset: $offset) { nodes { ${FIELDS} } }
    }`,
    { first: count, offset }
  );
  return (data.skins && data.skins.nodes) || [];
}

// Только классические скины (.wsz) без пометки NSFW.
function usable(skins: Skin[]): Skin[] {
  return skins.filter(
    (skin) => skin && !skin.nsfw && /\.wsz$/i.test(skin.download_url || "")
  );
}

function skinName(filename: string) {
  return filename.replace(/\.(wsz|zip|wal)$/i, "").replace(/[_]+/g, " ");
}

type Status = "idle" | "loading" | "error" | "done";

function SkinCatalog() {
  const t = useT();
  const style = useTypedSelector(Selectors.getSkinPlaylistStyle);
  const setSkinFromUrl = useActionCreator(Actions.setSkinFromUrl);

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [skins, setSkins] = useState<Skin[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [applied, setApplied] = useState<string | null>(null);
  const offset = useRef(0);
  const generation = useRef(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const loadMore = useCallback(async () => {
    if (status === "loading" || status === "done") return;
    const gen = generation.current;
    setStatus("loading");
    try {
      const page = await fetchPage(search, offset.current);
      if (gen !== generation.current) return;
      offset.current += page.length;
      const fresh = usable(page);
      setSkins((prev) => {
        const seen = new Set(prev.map((s) => s.md5));
        return prev.concat(fresh.filter((s) => !seen.has(s.md5)));
      });
      setStatus(page.length < PAGE_SIZE ? "done" : "idle");
    } catch (error) {
      if (gen !== generation.current) return;
      console.error("[skin catalog]", error);
      setStatus("error");
    }
  }, [search, status]);

  // Ввод в поиске применяется после паузы.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Новый запрос: список с начала.
  useEffect(() => {
    generation.current += 1;
    offset.current = 0;
    setSkins([]);
    setStatus("idle");
    listRef.current?.scrollTo({ top: 0 });
  }, [search]);

  // Первая страница и догрузка, пока список не заполнит окно.
  useEffect(() => {
    const list = listRef.current;
    if (status !== "idle" || !list) return;
    if (skins.length === 0 || list.scrollHeight - list.scrollTop - list.clientHeight < 200) {
      loadMore();
    }
  }, [status, skins.length, loadMore]);

  const handleScroll = () => {
    const list = listRef.current;
    if (list && list.scrollHeight - list.scrollTop - list.clientHeight < 200) {
      loadMore();
    }
  };

  const apply = (skin: Skin) => {
    setApplied(skin.md5);
    setSkinFromUrl(skin.download_url);
  };

  const [randomBusy, setRandomBusy] = useState(false);
  const applyRandom = async () => {
    if (randomBusy) return;
    setRandomBusy(true);
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const page = usable(await fetchPage("", Math.floor(Math.random() * RANDOM_POOL), 1));
        if (page.length > 0) {
          apply(page[0]);
          break;
        }
      }
    } catch (error) {
      console.error("[skin catalog] random", error);
      setStatus("error");
    } finally {
      setRandomBusy(false);
    }
  };

  const retry = () => {
    setStatus("idle");
  };

  const colors = {
    color: style.normal,
    backgroundColor: style.normalbg,
    fontFamily: `${style.font}, Arial, sans-serif`,
  };
  const inputColors = {
    color: style.normal,
    backgroundColor: style.normalbg,
    borderColor: style.normal,
  };

  let message: React.ReactNode = null;
  if (status === "error" && skins.length === 0) {
    message = (
      <>
        <div>{t("catalogOffline")}</div>
        <button className="skin-catalog-button" style={inputColors} onClick={retry}>
          {t("retry")}
        </button>
      </>
    );
  } else if (status === "done" && skins.length === 0) {
    message = <div>{t("nothingFound")}</div>;
  } else if (skins.length === 0) {
    message = <div>{t("loading")}</div>;
  }

  return (
    <div className="skin-catalog" style={colors}>
      <div className="skin-catalog-toolbar">
        <input
          className="skin-catalog-search"
          style={inputColors}
          type="search"
          placeholder={t("catalogSearch")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
        <button
          className="skin-catalog-button"
          style={inputColors}
          onClick={applyRandom}
          disabled={randomBusy}
          title={t("catalogRandomTip")}
        >
          {t("catalogRandom")}
        </button>
      </div>
      <div className="skin-catalog-list" ref={listRef} onScroll={handleScroll}>
        {message ? (
          <div className="skin-catalog-message">{message}</div>
        ) : (
          <div className="skin-catalog-grid">
            {skins.map((skin) => (
              <button
                key={skin.md5}
                className={classnames("skin-catalog-item", { applied: skin.md5 === applied })}
                style={skin.md5 === applied ? { outlineColor: style.current } : undefined}
                title={t("catalogApply", { name: skinName(skin.filename) })}
                onClick={() => apply(skin)}
              >
                <img src={skin.screenshot_url} alt="" loading="lazy" draggable={false} />
                <span className="skin-catalog-name">{skinName(skin.filename)}</span>
              </button>
            ))}
          </div>
        )}
        {skins.length > 0 && status === "loading" && (
          <div className="skin-catalog-more">{t("loading")}</div>
        )}
        {skins.length > 0 && status === "error" && (
          <div className="skin-catalog-more">
            {t("catalogLoadFailed")}{" "}
            <button className="skin-catalog-button" style={inputColors} onClick={retry}>
              {t("retry")}
            </button>
          </div>
        )}
      </div>
      <div className="skin-catalog-footer">{t("catalogFooter")}</div>
    </div>
  );
}

export default function SkinCatalogWindow() {
  return (
    <GenWindow
      title="Skins"
      windowId={WINDOWS.SKINS}
      domId="skin-catalog-window"
      resizeId="skin-catalog-resize-target"
    >
      {() => <SkinCatalog />}
    </GenWindow>
  );
}
