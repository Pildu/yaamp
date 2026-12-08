// Dynamically set the css background images for all the sprites
import { LETTERS } from "../constants";
import { imageSelectors, cursorSelectors } from "../skinSelectors";
import { useTypedSelector } from "../hooks";
import * as Selectors from "../selectors";
import { SkinImages } from "../types";
import { createSelector } from "reselect";
import Css from "./Css";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  UpscaledSkin,
  upscaleSkinImages,
  releaseUpscaledSkin,
} from "../skinUpscale";
import ClipPaths from "./ClipPaths";
import { convertAniBinaryToCSS } from "ani-cursor";

const CSS_PREFIX = "#webamp";

const mapRegionNamesToIds: { [key: string]: string } = {
  normal: "mainWindowClipPath",
  windowshade: "shadeMainWindowClipPath",
  equalizer: "equalizerWindowClipPath",
  equalizerws: "shadeEqualizerWindowClipPath",
};

const mapRegionNamesToMatcher: { [key: string]: string } = {
  normal: "#main-window:not(.shade)",
  windowshade: "#main-window.shade",
  equalizer: "#equalizer-window:not(.shade)",
  equalizerws: "#equalizer-window.shade",
};

const numExIsUsed = (skinImages: SkinImages) => Boolean(skinImages.DIGIT_0_EX);

const FALLBACKS: { [key: string]: string } = {
  MAIN_BALANCE_BACKGROUND: "MAIN_VOLUME_BACKGROUND",
  MAIN_BALANCE_THUMB: "MAIN_VOLUME_THUMB",
  MAIN_BALANCE_THUMB_ACTIVE: "MAIN_VOLUME_THUMB_SELECTED",
  EQ_MAXIMIZE_BUTTON_ACTIVE: "EQ_MAXIMIZE_BUTTON_ACTIVE_FALLBACK",
};

// Cursors might appear in context menus which are not nested inside the window layout div.
function normalizeCursorSelector(selector: string): string {
  return `${
    // TODO: Fix this hack
    // Maybe our CSS name spacing should be based on some other class/id
    // than the one we use for defining the main div.
    // That way it could be shared by both the player and the context menu.
    selector.startsWith("#webamp-context-menu") ? "" : CSS_PREFIX
  } ${selector}`;
}

const getCssRules = createSelector(
  Selectors.getSkinImages,
  Selectors.getSkinCursors,
  Selectors.getSkinLetterWidths,
  Selectors.getSkinRegion,
  (skinImages, skinCursors, skinGenLetterWidths, skinRegion): string | null => {
    if (!skinImages || !skinCursors) {
      return null;
    }
    const cssRules = [];
    Object.keys(imageSelectors).forEach((imageName) => {
      const imageUrl =
        skinImages[imageName] || skinImages[FALLBACKS[imageName]];
      if (imageUrl) {
        imageSelectors[imageName].forEach((selector) => {
          cssRules.push(
            `${CSS_PREFIX} ${selector} {background-image: url(${imageUrl})}`
          );
        });
      }
    });

    if (skinGenLetterWidths != null) {
      LETTERS.forEach((letter) => {
        const width = skinGenLetterWidths[`GEN_TEXT_${letter}`];
        const selectedWidth =
          skinGenLetterWidths[`GEN_TEXT_SELECTED_${letter}`];
        cssRules.push(
          `${CSS_PREFIX} .gen-text-${letter.toLowerCase()} {width: ${width}px;}`
        );
        cssRules.push(
          `${CSS_PREFIX} .selected .gen-text-${letter.toLowerCase()} {width: ${selectedWidth}px;}`
        );
      });
    }

    Object.entries(cursorSelectors).forEach(([cursorName, cursorSelector]) => {
      const cursor = skinCursors[cursorName];
      if (cursor == null) {
        return;
      }
      const cursorRules = cursorSelector
        .map(normalizeCursorSelector)
        .map((selector) => {
          switch (cursor.type) {
            case "cur":
              return `${selector} {cursor: url(${cursor.url}), auto}`;
            case "ani": {
              return convertAniBinaryToCSS(selector, cursor.aniData);
            }
          }
        });
      cssRules.push(...cursorRules);
    });

    if (numExIsUsed(skinImages)) {
      // This alternate number file requires that the minus sign be
      // formatted differently.
      cssRules.push(
        `${CSS_PREFIX} .status #time #minus-sign { top: 0px; left: -1px; width: 9px; height: 13px; }`
      );
    }

    for (const [regionName, polygons] of Object.entries(skinRegion)) {
      if (polygons) {
        const matcher = mapRegionNamesToMatcher[regionName];
        const id = mapRegionNamesToIds[regionName];
        cssRules.push(`${CSS_PREFIX} ${matcher} { clip-path: url(#${id}); }`);
      }
    }

    return cssRules.join("\n");
  }
);

const getClipPaths = createSelector(Selectors.getSkinRegion, (skinRegion) => {
  const clipPaths: { [id: string]: string[] } = {};
  for (const [regionName, polygons] of Object.entries(skinRegion)) {
    if (polygons) {
      const id = mapRegionNamesToIds[regionName];
      clipPaths[id] = polygons;
    }
  }
  return clipPaths;
});

// Yaamp: увеличенные (сглаженные) спрайты текущего скина. Пока они
// готовятся, скин показывается как есть.
function useUpscaledSkin(skinImages: SkinImages, enabled: boolean): UpscaledSkin | null {
  const [ready, setReady] = useState<{ source: SkinImages; skin: UpscaledSkin } | null>(null);
  const current = useRef<UpscaledSkin | null>(null);

  useEffect(() => {
    if (!enabled || !skinImages) {
      return;
    }
    let cancelled = false;
    upscaleSkinImages(skinImages, () => cancelled)
      .then((skin) => {
        if (skin == null) {
          return;
        }
        if (cancelled) {
          releaseUpscaledSkin(skin);
          return;
        }
        const previous = current.current;
        current.current = skin;
        setReady({ source: skinImages, skin });
        // Старые картинки освобождаем, когда стили уже переключились на новые.
        if (previous) {
          setTimeout(() => releaseUpscaledSkin(previous), 1000);
        }
      })
      .catch((error) => console.error("Skin upscale failed", error));
    return () => {
      cancelled = true;
    };
  }, [skinImages, enabled]);

  useEffect(
    () => () => {
      if (current.current) {
        releaseUpscaledSkin(current.current);
      }
    },
    []
  );

  if (!enabled || ready == null || ready.source !== skinImages) {
    return null;
  }
  return ready.skin;
}

// Правила поверх обычных: увеличенная картинка, ужатая до исходного размера
// спрайта. background-size в исходных пикселях, поэтому background-position
// и повторение фона работают как раньше.
function getSmoothCssRules(skinImages: SkinImages, upscaled: UpscaledSkin): string {
  const cssRules = [
    // Полоски визуализации и графика эквалайзера остаются чёткими.
    `${CSS_PREFIX} canvas {image-rendering: pixelated}`,
  ];
  Object.keys(imageSelectors).forEach((imageName) => {
    const imageUrl = skinImages[imageName] || skinImages[FALLBACKS[imageName]];
    const sprite = imageUrl ? upscaled.get(imageUrl) : undefined;
    if (sprite) {
      imageSelectors[imageName].forEach((selector) => {
        cssRules.push(
          `${CSS_PREFIX} ${selector} {background-image: url(${sprite.url}); background-size: ${sprite.width}px ${sprite.height}px; image-rendering: auto}`
        );
      });
    }
  });
  return cssRules.join("\n");
}

export default function Skin() {
  const cssRules = useTypedSelector(getCssRules);
  const clipPaths = useTypedSelector(getClipPaths);
  const skinImages = useTypedSelector(Selectors.getSkinImages);
  const smoothing = useTypedSelector(Selectors.getSkinSmoothing);
  const upscaled = useUpscaledSkin(skinImages, smoothing);
  const smoothRules = useMemo(
    () => (upscaled ? getSmoothCssRules(skinImages, upscaled) : null),
    [skinImages, upscaled]
  );
  if (cssRules == null) {
    return null;
  }
  return (
    <>
      <Css id="webamp-skin">
        {smoothRules ? `${cssRules}\n${smoothRules}` : cssRules}
      </Css>
      <ClipPaths>{clipPaths}</ClipPaths>
    </>
  );
}
