import { apiFetch } from './apiBase'

export type PlaceMatch = {
  label: string
  lat: number
  lng: number
  name?: string
  admin1?: string
  country?: string
}

export function searchPlaces(q: string): Promise<PlaceMatch[]> {
  const trimmed = q.trim()
  if (trimmed.length < 2) return Promise.resolve([])
  return apiFetch<PlaceMatch[]>(
    `/geocoding/search?q=${encodeURIComponent(trimmed)}`,
  )
}

export function reverseGeocode(lat: number, lng: number): Promise<PlaceMatch> {
  return apiFetch<PlaceMatch>(`/geocoding/reverse?lat=${lat}&lng=${lng}`)
}
