/** Romanian Stereo 70 — expected Romania-wide envelope for agricultural cadastre. */
export const STEREO70_RO_BOUNDS = {
  minX: 150_000,
  maxX: 850_000,
  minY: 50_000,
  maxY: 720_000,
} as const

export function checkStereo70Bounds(x: number, y: number): string | null {
  const { minX, maxX, minY, maxY } = STEREO70_RO_BOUNDS
  if (x < minX || x > maxX || y < minY || y > maxY) {
    return `Stereo 70 koordináta a várt ROM-tartományon kívül: E=${x}, N=${y}`
  }
  return null
}