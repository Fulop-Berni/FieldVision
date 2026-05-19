import proj4 from 'proj4'

/** Romanian Stereo 70 / Stereo 1970 (EPSG:3844). Not to be confused with HD72 / EOV (Hungary). */
export const EPSG_3844_DEF =
  '+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000 +ellps=krass +towgs84=28,-121,-77,0,0,0,0 +units=m +no_defs'

let registered = false

export function ensureEPSG3844(): void {
  if (!registered) {
    proj4.defs('EPSG:3844', EPSG_3844_DEF)
    registered = true
  }
}

/** Expected Romania-wide envelope; sized for typical agricultural exports. */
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

/** Stereo 70 (E, N) → [lat, lng] for Leaflet. */
export function stereo70ToLatLng(e: number, n: number): [number, number] {
  ensureEPSG3844()
  const [lng, lat] = proj4('EPSG:3844', 'EPSG:4326', [e, n])
  return [lat, lng]
}

/** WGS84 (Leaflet: lat, lng) → Stereo 70 (E, N) in meters. */
export function latLngToStereo70(lat: number, lng: number): [number, number] {
  ensureEPSG3844()
  const [e, n] = proj4('EPSG:4326', 'EPSG:3844', [lng, lat])
  return [e, n]
}

export function stereo70RingToLatLngs(ring: [number, number][]): [number, number][] {
  return ring.map(([e, n]) => stereo70ToLatLng(e, n))
}
