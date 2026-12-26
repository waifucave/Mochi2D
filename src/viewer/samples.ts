/** The same samples can be served from a checkout, or by build:static --models. */
export function isRosette(path: string): boolean {
  return path === "samples/rosette/Rosette.model3.json" || path === "rosette/Rosette.model3.json";
}

export function viewerSample(files: readonly string[]) {
  const rosette = files.find(isRosette);
  if (rosette) return { name: "Rosette", path: rosette };
  // Older static sites may have bundled just Mochi.
  const mochi = files.find((path) => /(^|\/)mochi\/mochi\.model3\.json$/.test(path));
  return mochi ? { name: "Mochi", path: mochi } : undefined;
}

/**
 * Rosette's painting is 1 × 1.5 model units, centred 1/16 unit below the
 * origin. The larger transparent canvas leaves room for motion. Fit the
 * painting above the playback bar, with some space for the hair to swing.
 */
export function rosetteView(width: number, height: number, topOfBar: number, baseScale: number) {
  const space = topOfBar > 0 ? topOfBar : height;
  const scale = Math.min(width / 1.15, space / 1.63);
  return {
    zoom: scale / baseScale,
    dy: -1 / 16 - (height - space) / (2 * scale),
  };
}
