import { apiFetch } from './apiBase'

export type CurrentWeather = {
  label: string
  tempC: number
  wind: string
  humidity: string
  icon: string
}

export type ForecastDay = {
  day: string
  icon: string
  hi: number
  lo: number
  w: string
}

/** Default centred on Istvánháza so the dashboard has a sensible starting point. */
export const DEFAULT_WEATHER_LAT = 46.39
export const DEFAULT_WEATHER_LNG = 24.1

export function getCurrentWeather(
  lat = DEFAULT_WEATHER_LAT,
  lng = DEFAULT_WEATHER_LNG,
): Promise<CurrentWeather> {
  return apiFetch<CurrentWeather>(`/weather/current?lat=${lat}&lng=${lng}`)
}

export function getForecast(
  lat = DEFAULT_WEATHER_LAT,
  lng = DEFAULT_WEATHER_LNG,
  days = 5,
): Promise<ForecastDay[]> {
  return apiFetch<ForecastDay[]>(
    `/weather/forecast?lat=${lat}&lng=${lng}&days=${days}`,
  )
}
