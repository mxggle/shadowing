export interface View {
  x: number;
  y: number;
  scale: number;
}

export const minScale = 0.1;
export const maxScale = 4;

export function centerMap(width: number, height: number, mapWidth: number, mapHeight: number, fit: boolean): View {
  const scale = fit ? Math.min(1, width / mapWidth, height / mapHeight) : 1;
  return { x: (width - mapWidth * scale) / 2, y: (height - mapHeight * scale) / 2, scale };
}

/** Keep the same part of the map under the pointer (or the centre of the window). */
export function zoomAt(view: View, target: number, x: number, y: number): View {
  // Fit can go below the normal lower limit for very tall maps.
  const scale = Math.min(maxScale, Math.max(Math.min(minScale, view.scale), target));
  const ratio = scale / view.scale;
  return { x: x + (view.x - x) * ratio, y: y + (view.y - y) * ratio, scale };
}
