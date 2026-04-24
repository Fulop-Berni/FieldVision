import proj4 from 'proj4'

/** Romániai Stereo 70 / Stereo 1970 (EPSG:3844). */
export const EPSG_3844_DEF =
  '+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000 +ellps=krass +towgs84=28,-121,-77,0,0,0,0 +units=m +no_defs'

let registered = false

export function ensureEPSG3844(): void {
  if (!registered) {
    proj4.defs('EPSG:3844', EPSG_3844_DEF)
    registered = true
  }
}

/** Stereo 70 (E,N) → GeoJSON pozíció [lng, lat]. */
export function stereo70ToLngLat(e: number, n: number): [number, number] {
  ensureEPSG3844()
  return proj4('EPSG:3844', 'EPSG:4326', [e, n]) as [number, number]
}
