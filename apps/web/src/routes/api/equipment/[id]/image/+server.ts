import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readImageFormFile } from '$lib/server/http/form-file';
import { equipmentService } from '$lib/server/services/equipment';

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const file = await readImageFormFile(event.request, {
    field: 'image',
    maxBytes: 8 * 1024 * 1024,
  });
  return equipmentService.attachImage(user, id, file);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return equipmentService.detachImage(user, id);
});