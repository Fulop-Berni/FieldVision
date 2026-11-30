import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { LogUtilizationDto } from '$lib/server/dto/log-utilization.dto';
import { equipmentService } from '$lib/server/services/equipment';

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, LogUtilizationDto);
  return equipmentService.logUtilization(user, id, dto);
});