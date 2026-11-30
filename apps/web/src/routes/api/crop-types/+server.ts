import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateCropTypeDto } from '$lib/server/dto/create-crop-type.dto';
import { cropTypeService } from '$lib/server/services/crop-type';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return cropTypeService.list(user);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateCropTypeDto);
  return cropTypeService.create(user, dto);
});