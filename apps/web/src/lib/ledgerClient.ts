import { ledgerUnlockStore } from './ledger/unlockStore.svelte'
import type { LedgerEventRecord } from './ledger/eventMapper'

const baseUrl = (): string =>
  import.meta.env.VITE_LEDGER_URL ?? 'http://localhost:8000'

export type ChainVerifyResult = {
  ok: boolean
  block_count: number
  merkle_root: string | null
  errors: string[]
  aead_ok?: boolean | null
}

export type InclusionProof = {
  event_id: string
  leaf_hash: string
  proof: Array<{ sibling: string; position: string }>
  root: string
  block_index: number
}

function ledgerHeaders(password?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (password) {
    headers['X-Ledger-Password'] = password
  } else if (ledgerUnlockStore.token) {
    headers['X-Ledger-Token'] = ledgerUnlockStore.token
  }
  return headers
}

async function ledgerFetch<T>(
  path: string,
  init?: RequestInit & { password?: string | null },
): Promise<T> {
  const { password, ...rest } = init ?? {}
  const res = await fetch(`${baseUrl()}${path}`, {
    ...rest,
    headers: {
      ...ledgerHeaders(password),
      ...(rest.headers as Record<string, string> | undefined),
    },
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = (await res.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return (await res.json()) as T
}

export async function unlockLedger(password: string): Promise<void> {
  const res = await fetch(`${baseUrl()}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  if (!res.ok) throw new Error('Ledger unlock failed')
  const data = (await res.json()) as { token: string }
  ledgerUnlockStore.setToken(data.token)
}

/** Best-effort append; failures are logged and not rethrown. */
export async function appendEventBestEffort(
  record: LedgerEventRecord,
): Promise<void> {
  if (!ledgerUnlockStore.hasSession) return
  try {
    await ledgerFetch<{ block_index: number }>('/events', {
      method: 'POST',
      body: JSON.stringify(record),
    })
  } catch (e) {
    console.warn('[ledger] append failed', e)
  }
}

export function appendEvent(
  record: LedgerEventRecord,
  password?: string,
): Promise<{ block_index: number; leaf_hash: string; block_hash: string }> {
  return ledgerFetch('/events', {
    method: 'POST',
    body: JSON.stringify(record),
    password: password ?? null,
  })
}

export function verifyChain(password?: string): Promise<ChainVerifyResult> {
  return ledgerFetch('/chain/verify', { password: password ?? null })
}

export function getProof(eventId: string): Promise<InclusionProof> {
  return ledgerFetch(
    `/events/${encodeURIComponent(eventId)}/proof`,
  )
}
