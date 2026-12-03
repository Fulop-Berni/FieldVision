import { BadGatewayError, HttpError } from '../http/errors';

function ledgerBaseUrl(): string {
  return (process.env.LEDGER_URL ?? 'http://localhost:8000').replace(/\/$/, '');
}

function masterPassword(): string | null {
  const p = process.env.LEDGER_MASTER_PASSWORD?.trim();
  return p || null;
}

/** Server-side unlock using shared farm key (never sent to the browser). */
export async function unlockLedgerForSession(): Promise<{ token: string }> {
  const password = masterPassword();
  if (!password) {
    throw new HttpError(
      503,
      'Nincs beállítva a LEDGER_MASTER_PASSWORD — kézi feloldás a Kripto napló oldalon.',
    );
  }

  const res = await fetch(`${ledgerBaseUrl()}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      /* ignore */
    }
    throw new BadGatewayError(`Ledger feloldás sikertelen: ${detail}`);
  }

  const data = (await res.json()) as { token: string };
  if (!data.token) {
    throw new BadGatewayError('Ledger feloldás: hiányzó token.');
  }
  return { token: data.token };
}