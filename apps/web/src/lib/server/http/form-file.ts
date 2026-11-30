import { BadRequestError } from './errors';

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export async function readImageFormFile(
  request: Request,
  opts: { field: string; maxBytes: number },
): Promise<{ buffer: Buffer; mimetype: string }> {
  const form = await request.formData();
  const entry = form.get(opts.field);
  if (!entry || !(entry instanceof File)) {
    throw new BadRequestError(
      `Feltöltendő: ${opts.field} mező, max ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`,
    );
  }
  if (!IMAGE_MIMES.has(entry.type)) {
    throw new BadRequestError('Csak kép: JPEG, PNG, WebP vagy GIF.');
  }
  const buffer = Buffer.from(await entry.arrayBuffer());
  if (buffer.length > opts.maxBytes) {
    throw new BadRequestError(
      `Feltöltendő: ${opts.field} mező, max ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`,
    );
  }
  return { buffer, mimetype: entry.type };
}