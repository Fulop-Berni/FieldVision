const TOKEN_KEY = 'fv_ledger_token'

function readToken(): string | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage.getItem(TOKEN_KEY)
}

function writeToken(token: string | null): void {
  if (typeof sessionStorage === 'undefined') return
  if (token) sessionStorage.setItem(TOKEN_KEY, token)
  else sessionStorage.removeItem(TOKEN_KEY)
}

class LedgerUnlockStore {
  token = $state<string | null>(readToken())

  setToken(token: string): void {
    this.token = token
    writeToken(token)
  }

  clear(): void {
    this.token = null
    writeToken(null)
  }

  get hasSession(): boolean {
    return !!this.token
  }
}

export const ledgerUnlockStore = new LedgerUnlockStore()
