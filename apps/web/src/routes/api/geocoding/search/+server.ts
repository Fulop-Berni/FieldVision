import { apiHandler } from '$lib/server/http/handle';
import { geocodingService } from '$lib/server/services/geocoding';

export const GET = apiHandler(async (event) => {
  const q = event.url.searchParams.get('q') ?? '';
  return geocodingService.search(q);
});