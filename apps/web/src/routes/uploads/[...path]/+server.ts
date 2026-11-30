import { error } from '@sveltejs/kit';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';

function uploadsRoot(): string {
  const dir = process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads');
  mkdirSync(join(dir, 'equipment'), { recursive: true });
  return dir;
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export const GET = async ({ params }) => {
  const segments = params.path?.split('/').filter(Boolean) ?? [];
  if (segments.length === 0) throw error(404, 'Not found');

  const root = uploadsRoot();
  const filePath = normalize(join(root, ...segments));
  if (!filePath.startsWith(normalize(root))) {
    throw error(403, 'Forbidden');
  }

  let body: Buffer;
  try {
    body = await readFile(filePath);
  } catch {
    throw error(404, 'Not found');
  }

  const ext = segments.at(-1)?.split('.').pop()?.toLowerCase() ?? '';
  const contentType = MIME[ext] ?? 'application/octet-stream';

  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    },
  });
};