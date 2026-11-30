import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateEquipmentDto } from '$lib/server/dto/update-equipment.dto';
import { equipmentService } from '$lib/server/services/equipment';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return equipmentService.getOne(user, id);
});

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, UpdateEquipmentDto);
  return equipmentService.update(user, id, dto);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return equipmentService.remove(user, id);
});