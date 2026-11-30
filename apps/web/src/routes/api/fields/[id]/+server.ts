import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateFieldDto } from '$lib/server/dto/update-field.dto';
import { fieldService } from '$lib/server/services/field';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return fieldService.detail(user, id);
});

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, UpdateFieldDto);
  return fieldService.update(user, id, dto);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return fieldService.remove(user, id);
});