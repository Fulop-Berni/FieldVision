import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateFieldStereo70Dto } from '$lib/server/dto/create-field-stereo70.dto';
import { fieldGeometryService } from '$lib/server/services/field-geometry';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return fieldGeometryService.findAllStereo70(user);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateFieldStereo70Dto);
  return fieldGeometryService.createFromStereo70(user, dto);
});