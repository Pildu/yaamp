import { Slider } from "./types";

import * as Utils from "./utils";
import { t } from "./i18n";

export const getBalanceText = (balance: number): string => {
  if (balance === 0) {
    return t("marqueeBalanceCenter");
  }
  const value = Math.abs(balance);
  return balance > 0
    ? t("marqueeBalanceRight", { value })
    : t("marqueeBalanceLeft", { value });
};

export const getVolumeText = (volume: number): string =>
  t("marqueeVolume", { value: volume });

export const getPositionText = (
  duration: number,
  seekToPercent: number
): string => {
  const newElapsedStr = Utils.getTimeStr(
    (duration * seekToPercent) / 100,
    false
  );
  const durationStr = Utils.getTimeStr(duration, false);
  return t("marqueeSeek", {
    time: newElapsedStr,
    duration: durationStr,
    percent: seekToPercent,
  });
};

export const getDoubleSizeModeText = (enabled: boolean): string =>
  enabled ? t("marqueeDoubleSizeOff") : t("marqueeDoubleSizeOn");

const formatHz = (hz: number): string =>
  hz < 1000 ? `${hz}HZ` : `${hz / 1000}KHZ`;

// Format a number as a string, ensuring it has a + or - sign
const ensureSign = (num: number | string): string =>
  num > 0 ? `+${num}` : num.toString();

// Round to 1 and exactly 1 decimal point
const roundToTenths = (num: number): string =>
  (Math.round(num * 10) / 10).toFixed(1);

export const getEqText = (band: Slider, level: number): string => {
  const db = roundToTenths(((level - 50) / 50) * 12);
  const label = band === "preamp" ? "Preamp" : formatHz(band);
  return `EQ: ${label} ${ensureSign(db)} DB`;
};
