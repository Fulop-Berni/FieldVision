export type CurrentWeather = {
  label: string;
  tempC: number;
  wind: string;
  humidity: string;
  icon: string;
};

export type ForecastDay = {
  day: string;
  icon: string;
  hi: number;
  lo: number;
  w: string;
};

const CACHE_TTL_MS = 10 * 60 * 1000;

const HU_DAY_LABELS = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo'];

const WEATHER_CODE_MAP: Record<number, { label: string; icon: string }> = {
  0: { label: 'Napos', icon: '☀️' },
  1: { label: 'Túlnyomóan derült', icon: '🌤️' },
  2: { label: 'Részben felhős', icon: '⛅' },
  3: { label: 'Borult', icon: '☁️' },
  45: { label: 'Köd', icon: '🌫️' },
  48: { label: 'Zúzmarás köd', icon: '🌫️' },
  51: { label: 'Szitálás', icon: '🌦️' },
  53: { label: 'Szitálás', icon: '🌦️' },
  55: { label: 'Erős szitálás', icon: '🌦️' },
  61: { label: 'Eső', icon: '🌧️' },
  63: { label: 'Eső', icon: '🌧️' },
  65: { label: 'Heves eső', icon: '🌧️' },
  71: { label: 'Hó', icon: '🌨️' },
  73: { label: 'Hó', icon: '🌨️' },
  75: { label: 'Heves havazás', icon: '🌨️' },
  80: { label: 'Záporok', icon: '🌦️' },
  81: { label: 'Záporok', icon: '🌦️' },
  82: { label: 'Heves záporok', icon: '⛈️' },
  95: { label: 'Zivatar', icon: '⛈️' },
  96: { label: 'Zivatar jéggel', icon: '⛈️' },
  99: { label: 'Heves zivatar', icon: '⛈️' },
};

function describeCode(code: number): { label: string; icon: string } {
  return WEATHER_CODE_MAP[code] ?? { label: 'Időjárás', icon: '🌡️' };
}

function dayLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return HU_DAY_LABELS[d.getUTCDay()] ?? '?';
}

type OpenMeteoCurrent = {
  current?: {
    temperature_2m?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
  };
};

type OpenMeteoDaily = {
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    weather_code?: number[];
    wind_speed_10m_max?: number[];
  };
};

import { getDataSource } from '../db/data-source';
import { BadGatewayError, BadRequestError } from '../http/errors';

class WeatherService {
  private readonly cache = new Map<string, { ts: number; payload: unknown }>();

  private parseCoord(lat: string, lng: string): { lat: number; lng: number } {
    const a = Number.parseFloat(lat);
    const b = Number.parseFloat(lng);
    if (
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      a < -90 ||
      a > 90 ||
      b < -180 ||
      b > 180
    ) {
      throw new BadRequestError(
        'Érvénytelen koordináta: lat ∈ [-90,90], lng ∈ [-180,180].',
      );
    }
    return { lat: a, lng: b };
  }

  private getCached<T>(key: string): T | null {
    const hit = this.cache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.ts > CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }
    return hit.payload as T;
  }

  private setCached(key: string, payload: unknown): void {
    this.cache.set(key, { ts: Date.now(), payload });
  }

  async current(latRaw: string, lngRaw: string): Promise<CurrentWeather> {
    const { lat, lng } = this.parseCoord(latRaw, lngRaw);
    const key = `current:${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = this.getCached<CurrentWeather>(key);
    if (cached) return cached;

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m` +
      `&wind_speed_unit=kmh&timezone=auto`;
    let data: OpenMeteoCurrent;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      data = (await res.json()) as OpenMeteoCurrent;
    } catch (e) {
      throw new BadGatewayError(
        `Időjárás lekérése sikertelen: ${(e as Error).message}`,
      );
    }
    const c = data.current ?? {};
    const code = c.weather_code ?? 0;
    const desc = describeCode(code);
    const result: CurrentWeather = {
      label: desc.label,
      icon: desc.icon,
      tempC: Math.round(c.temperature_2m ?? 0),
      wind: `${Math.round(c.wind_speed_10m ?? 0)} km/h ${this.windDir(
        c.wind_direction_10m,
      )}`,
      humidity: `${Math.round(c.relative_humidity_2m ?? 0)}%`,
    };
    this.setCached(key, result);
    return result;
  }

  async forecast(
    latRaw: string,
    lngRaw: string,
    daysRaw?: string,
  ): Promise<ForecastDay[]> {
    const { lat, lng } = this.parseCoord(latRaw, lngRaw);
    const days = Math.max(
      1,
      Math.min(Number.parseInt(daysRaw ?? '5', 10) || 5, 7),
    );
    const key = `forecast:${lat.toFixed(4)},${lng.toFixed(4)},${days}`;
    const cached = this.getCached<ForecastDay[]>(key);
    if (cached) return cached;

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&daily=temperature_2m_max,temperature_2m_min,weather_code,wind_speed_10m_max` +
      `&forecast_days=${days}&wind_speed_unit=kmh&timezone=auto`;
    let data: OpenMeteoDaily;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      data = (await res.json()) as OpenMeteoDaily;
    } catch (e) {
      throw new BadGatewayError(
        `Időjárás lekérése sikertelen: ${(e as Error).message}`,
      );
    }
    const d = data.daily ?? {};
    const out: ForecastDay[] = [];
    const times = d.time ?? [];
    for (let i = 0; i < times.length; i++) {
      const code = d.weather_code?.[i] ?? 0;
      const desc = describeCode(code);
      out.push({
        day: dayLabel(times[i]!),
        icon: desc.icon,
        hi: Math.round(d.temperature_2m_max?.[i] ?? 0),
        lo: Math.round(d.temperature_2m_min?.[i] ?? 0),
        w: `${Math.round(d.wind_speed_10m_max?.[i] ?? 0)} km/h`,
      });
    }
    this.setCached(key, out);
    return out;
  }

  private windDir(deg?: number): string {
    if (deg === undefined || !Number.isFinite(deg)) return '';
    const dirs = ['É', 'ÉK', 'K', 'DK', 'D', 'DNY', 'NY', 'ÉNY'];
    const i = Math.round((deg % 360) / 45) % 8;
    return dirs[i] ?? '';
  }
}

export const weatherService = new WeatherService();
