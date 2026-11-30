import type { Handle } from '@sveltejs/kit';
import { ensureDataSource } from '$lib/server/db/data-source';

let dbReady: Promise<void> | null = null;

function ensureDb(): Promise<void> {
  if (!dbReady) {
    dbReady = ensureDataSource().then(() => undefined);
  }
  return dbReady;
}

export const handle: Handle = async ({ event, resolve }) => {
  if (event.url.pathname.startsWith('/api') || event.url.pathname.startsWith('/uploads')) {
    await ensureDb();
  }
  return resolve(event);
};