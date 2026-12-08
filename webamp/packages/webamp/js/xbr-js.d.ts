declare module "xbr-js" {
  type XbrOptions = { blendColors?: boolean; scaleAlpha?: boolean };
  type Xbr = (
    pixelView: Uint32Array,
    width: number,
    height: number,
    options?: XbrOptions
  ) => Uint32Array;
  export const xbr2x: Xbr;
  export const xbr3x: Xbr;
  export const xbr4x: Xbr;
}
