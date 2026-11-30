import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateEquipmentDto } from '$lib/server/dto/create-equipment.dto';
import { equipmentService } from '$lib/server/services/equipment';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const status = event.url.searchParams.get('status') ?? undefined;
  return equipmentService.list(user, status);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateEquipmentDto);
  return equipmentService.create(user, dto);
});