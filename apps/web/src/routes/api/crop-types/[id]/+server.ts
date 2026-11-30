import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateCropTypeDto } from '$lib/server/dto/update-crop-type.dto';
import { cropTypeService } from '$lib/server/services/crop-type';

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, UpdateCropTypeDto);
  return cropTypeService.update(user, id, dto);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return cropTypeService.remove(user, id);
});