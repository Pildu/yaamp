// Yaamp: сглаживание скина при увеличении.
//
// Спрайты скина — мелкие картинки, рассчитанные на масштаб 1:1. При дробном
// масштабе (x1.4, x1.6 на Retina) каждый пиксель растягивается на разное
// число точек экрана, и края выходят рваными. Здесь каждый спрайт заранее
// увеличивается в 4 раза алгоритмом xBR (он сглаживает диагонали и скругления,
// не размывая картинку), а браузер потом лишь слегка уменьшает его до нужного
// размера.
import { xbr4x } from "xbr-js";
import { SkinImages } from "./types";

export const UPSCALE_FACTOR = 4;

export type UpscaledSprite = { url: string; width: number; height: number };
// Ключ — исходный URL спрайта: одинаковые картинки обрабатываются один раз.
export type UpscaledSkin = Map<string, UpscaledSprite>;

// Сколько миллисекунд подряд можно занимать главный поток, прежде чем
// отдать управление: обработка всего скина занимает пару секунд, и интерфейс
// не должен при этом подвисать.
const FRAME_BUDGET_MS = 12;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))));
  });
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

export function releaseUpscaledSkin(skin: UpscaledSkin) {
  skin.forEach((sprite) => URL.revokeObjectURL(sprite.url));
}

// Возвращает увеличенные спрайты или null, если обработку отменили.
export async function upscaleSkinImages(
  images: SkinImages,
  isCancelled: () => boolean
): Promise<UpscaledSkin | null> {
  const result: UpscaledSkin = new Map();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context == null) {
    return null;
  }
  let sliceStart = performance.now();

  for (const src of new Set(Object.values(images))) {
    if (isCancelled()) {
      releaseUpscaledSkin(result);
      return null;
    }
    if (!src) {
      continue;
    }
    try {
      const img = await loadImage(src);
      const { width, height } = img;
      if (width === 0 || height === 0) {
        continue;
      }
      canvas.width = width;
      canvas.height = height;
      context.drawImage(img, 0, 0);
      const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
      const scaled = xbr4x(pixels, width, height, { blendColors: true, scaleAlpha: false });

      canvas.width = width * UPSCALE_FACTOR;
      canvas.height = height * UPSCALE_FACTOR;
      context.putImageData(
        new ImageData(new Uint8ClampedArray(scaled.buffer as ArrayBuffer), canvas.width, canvas.height),
        0,
        0
      );
      const blob = await canvasToBlob(canvas);
      result.set(src, { url: URL.createObjectURL(blob), width, height });
    } catch (error) {
      // Спрайт, который не удалось обработать, остаётся как есть.
      console.warn("Skin sprite upscale failed", error);
    }

    if (performance.now() - sliceStart > FRAME_BUDGET_MS) {
      await nextTask();
      sliceStart = performance.now();
    }
  }
  return result;
}
