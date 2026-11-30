import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateProfileDto } from '$lib/server/dto/update-profile.dto';
import { authService } from '$lib/server/services/auth';

export const GET = apiHandler(async (event) => {
  const payload = await requireUser(event);
  return authService.findById(payload.id);
});

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, UpdateProfileDto);
  return authService.updateProfile(user.id, dto);
});