import { apiHandler } from '$lib/server/http/handle';
import { geocodingService } from '$lib/server/services/geocoding';

export const GET = apiHandler(async (event) => {
  const lat = event.url.searchParams.get('lat') ?? '';
  const lng = event.url.searchParams.get('lng') ?? '';
  return geocodingService.reverse(lat, lng);
});