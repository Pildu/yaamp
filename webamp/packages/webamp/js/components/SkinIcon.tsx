// Yaamp: понятные иконки поверх кнопок скина, у которых надписи нарисованы
// в самой картинке (O A I D V, ADD, REM и т. п.). Иконка закрывает надпись
// плашкой цвета самой кнопки: он берётся из картинки скина, поэтому иконки
// подходят к любому скину.
import { useEffect, useState } from "react";
import { useTypedSelector } from "../hooks";
import * as Selectors from "../selectors";

// Контуры иконок Tabler Icons (MIT), сетка 24×24.
const ICONS = {
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  heart: [
    "M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572",
  ],
  lyrics: [
    "M9 5a3 3 0 0 1 6 0v5a3 3 0 0 1 -6 0z",
    "M5 10a7 7 0 0 0 14 0",
    "M8 21h8",
    "M12 17v4",
  ],
  thumbDown: [
    "M7 13v-8a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v7a1 1 0 0 0 1 1h3a4 4 0 0 1 4 4v1a2 2 0 0 0 4 0v-5h3a2 2 0 0 0 2 -2l-1 -5a2 3 0 0 0 -2 -2h-7a3 3 0 0 0 -3 3",
  ],
  visualizer: ["M3 12h3l3 -8l6 16l3 -8h3"],
  music: [
    "M3 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
    "M13 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
    "M9 17v-13h10v13",
    "M9 8h10",
  ],
  trash: [
    "M4 7h16",
    "M10 11v6",
    "M14 11v6",
    "M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12",
    "M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3",
  ],
  search: ["M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0", "M21 21l-6 -6"],
  sliders: [
    "M12 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    "M4 6h8",
    "M16 6h4",
    "M6 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    "M4 12h2",
    "M10 12h10",
    "M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    "M4 18h11",
    "M19 18h1",
  ],
  playlist: [
    "M11 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
    "M17 17v-13h4",
    "M13 5h-10",
    "M3 9h10",
    "M9 13h-6",
  ],
};

export type IconName = keyof typeof ICONS;

export type SpriteRect = { x: number; y: number; width: number; height: number };

const LIKED_COLOR = "#ff5c8a";

// Самый частый цвет в прямоугольнике картинки — это фон кнопки: надпись
// занимает меньше пикселей.
const plateColors = new Map<string, Promise<string | null>>();

function getPlateColor(url: string, rect: SpriteRect): Promise<string | null> {
  const key = `${url}|${rect.x},${rect.y},${rect.width},${rect.height}`;
  let color = plateColors.get(key);
  if (color == null) {
    color = new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = rect.width;
        canvas.height = rect.height;
        const context = canvas.getContext("2d");
        if (context == null) {
          resolve(null);
          return;
        }
        context.drawImage(img, -rect.x, -rect.y);
        const data = context.getImageData(0, 0, rect.width, rect.height).data;
        const counts = new Map<number, number>();
        let best = -1;
        let bestCount = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
          const count = (counts.get(rgb) || 0) + 1;
          counts.set(rgb, count);
          if (count > bestCount) {
            best = rgb;
            bestCount = count;
          }
        }
        resolve(best < 0 ? null : `#${best.toString(16).padStart(6, "0")}`);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    plateColors.set(key, color);
  }
  return color;
}

function usePlateColor(sprite: string, rect: SpriteRect): string | null {
  const skinImages = useTypedSelector(Selectors.getSkinImages);
  const url = skinImages[sprite];
  const [color, setColor] = useState<string | null>(null);
  const { x, y, width, height } = rect;
  useEffect(() => {
    let alive = true;
    if (!url) {
      setColor(null);
      return;
    }
    getPlateColor(url, { x, y, width, height }).then((c) => alive && setColor(c));
    return () => {
      alive = false;
    };
  }, [url, x, y, width, height]);
  return color;
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

interface Props {
  icon: IconName;
  // Картинка скина и место кнопки в ней — по ним подбирается цвет плашки.
  sprite: string;
  rect: SpriteRect;
  // Включено (окно открыто и т. п.): иконка ярче.
  active?: boolean;
  // Лайк: закрашенное розовое сердце.
  liked?: boolean;
  // Отступ плашки от краёв кнопки, в пикселях скина.
  inset?: number;
}

export default function SkinIcon({ icon, sprite, rect, active, liked, inset = 0 }: Props) {
  const plate = usePlateColor(sprite, rect);
  if (plate == null) {
    // Пока цвет не известен, кнопка остаётся как в скине.
    return null;
  }
  const light = isLight(plate);
  let color = light ? (active ? "#000000" : "#3a3a48") : active ? "#ffffff" : "#c9c9d6";
  if (liked) {
    color = LIKED_COLOR;
  }
  return (
    <div
      className="yaamp-skin-icon"
      style={{
        position: "absolute",
        top: inset,
        left: inset,
        // Явные размеры: стили скина задают размеры всем div внутри кнопок.
        width: `calc(100% - ${2 * inset}px)`,
        height: `calc(100% - ${2 * inset}px)`,
        background: plate,
        pointerEvents: "none",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width="100%"
        height="100%"
        fill={liked ? color : "none"}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ display: "block" }}
      >
        {ICONS[icon].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </div>
  );
}
