import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { fieldGeometryService } from '$lib/server/services/field-geometry';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return fieldGeometryService.findWgs84ById(user, id);
});