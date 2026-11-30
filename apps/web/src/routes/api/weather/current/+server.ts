import { apiHandler } from '$lib/server/http/handle';
import { weatherService } from '$lib/server/services/weather';

export const GET = apiHandler(async (event) => {
  const lat = event.url.searchParams.get('lat') ?? '';
  const lng = event.url.searchParams.get('lng') ?? '';
  return weatherService.current(lat, lng);
});