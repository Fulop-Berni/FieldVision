import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateFieldDto } from '$lib/server/dto/create-field.dto';
import { fieldService } from '$lib/server/services/field';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return fieldService.list(user);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateFieldDto);
  return fieldService.create(user, dto);
});