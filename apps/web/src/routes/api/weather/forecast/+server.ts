import { apiHandler } from '$lib/server/http/handle';
import { weatherService } from '$lib/server/services/weather';

export const GET = apiHandler(async (event) => {
  const lat = event.url.searchParams.get('lat') ?? '';
  const lng = event.url.searchParams.get('lng') ?? '';
  const days = event.url.searchParams.get('days') ?? undefined;
  return weatherService.forecast(lat, lng, days);
});