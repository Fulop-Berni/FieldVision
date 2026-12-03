import { apiFetch } from './apiBase'
import { ledgerUnlockStore } from './ledger/unlockStore.svelte'

/**
 * After FieldVision login, obtain a ledger session token from the server
 * (uses LEDGER_MASTER_PASSWORD; password never exposed to the client).
 */
export async function syncLedgerSessionFromServer(): Promise<boolean> {
  try {
    const { token } = await apiFetch<{ token: string }>('/ledger/unlock', {
      method: 'POST',
    })
    ledgerUnlockStore.setToken(token)
    return true
  } catch (e) {
    console.warn('[ledger] auto-unlock skipped', e)
    return false
  }
}