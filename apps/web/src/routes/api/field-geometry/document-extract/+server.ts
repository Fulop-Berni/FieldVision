import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readImageFormFile } from '$lib/server/http/form-file';
import { documentExtractionService } from '$lib/server/services/document-extraction';

export const POST = apiHandler(async (event) => {
  await requireUser(event);
  const { buffer, mimetype } = await readImageFormFile(event.request, {
    field: 'image',
    maxBytes: 12 * 1024 * 1024,
  });
  return documentExtractionService.extractFromImageBuffer(buffer, mimetype);
});