export type PlaceMatch = {
  label: string;
  lat: number;
  lng: number;
  name?: string;
  admin1?: string;
  country?: string;
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const UA = 'FieldVision/1.0 (https://example.invalid)';

type OpenMeteoSearch = {
  results?: Array<{
    name?: string;
    latitude?: number;
    longitude?: number;
    country?: string;
    admin1?: string;
  }>;
};

type NominatimReverse = {
  display_name?: string;
  lat?: string;
  lon?: string;
};

import { getDataSource } from '../db/data-source';
import { BadGatewayError, BadRequestError } from '../http/errors';

class GeocodingService {
  private readonly cache = new Map<string, { ts: number; payload: unknown }>();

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

  async search(q: string): Promise<PlaceMatch[]> {
    const query = (q ?? '').trim();
    if (query.length < 2) return [];
    const key = `search:${query.toLowerCase()}`;
    const cached = this.getCached<PlaceMatch[]>(key);
    if (cached) return cached;

    const url =
      'https://geocoding-api.open-meteo.com/v1/search?name=' +
      encodeURIComponent(query) +
      '&count=8&language=hu&format=json';
    let data: OpenMeteoSearch;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = (await res.json()) as OpenMeteoSearch;
    } catch (e) {
      throw new BadGatewayError(
        `Helykeresés sikertelen: ${(e as Error).message}`,
      );
    }
    const out: PlaceMatch[] = [];
    for (const r of data.results ?? []) {
      if (
        typeof r.latitude !== 'number' ||
        typeof r.longitude !== 'number' ||
        !r.name
      ) {
        continue;
      }
      const parts = [r.name];
      if (r.admin1 && r.admin1 !== r.name) parts.push(r.admin1);
      if (r.country) parts.push(r.country);
      out.push({
        label: parts.join(', '),
        lat: r.latitude,
        lng: r.longitude,
        name: r.name,
        admin1: r.admin1,
        country: r.country,
      });
    }
    this.setCached(key, out);
    return out;
  }

  async reverse(
    latRaw: string | number,
    lngRaw: string | number,
  ): Promise<PlaceMatch> {
    const lat = typeof latRaw === 'number' ? latRaw : Number.parseFloat(latRaw);
    const lng = typeof lngRaw === 'number' ? lngRaw : Number.parseFloat(lngRaw);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new BadRequestError('Érvénytelen koordináta.');
    }
    const key = `reverse:${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = this.getCached<PlaceMatch>(key);
    if (cached) return cached;

    const url =
      'https://nominatim.openstreetmap.org/reverse?lat=' +
      lat +
      '&lon=' +
      lng +
      '&format=json&accept-language=hu';
    let data: NominatimReverse;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = (await res.json()) as NominatimReverse;
    } catch (e) {
      throw new BadGatewayError(
        `Fordított helykeresés sikertelen: ${(e as Error).message}`,
      );
    }
    const result: PlaceMatch = {
      label: data.display_name ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      lat,
      lng,
    };
    this.setCached(key, result);
    return result;
  }
}

export const geocodingService = new GeocodingService();
