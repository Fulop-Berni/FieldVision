import { AUTH_TOKEN_STORAGE_KEY, ApiError } from './apiBase'
import { me, type AuthUser } from './authApi'
import { ledgerUnlockStore } from './ledger/unlockStore.svelte'
import { syncLedgerSessionFromServer } from './ledgerSession'

type State = {
  user: AuthUser | null
  token: string | null
  loaded: boolean
}

const state = $state<State>({ user: null, token: null, loaded: false })

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
    else localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

let initPromise: Promise<void> | null = null

export const authStore = {
  get user() {
    return state.user
  },
  get token() {
    return state.token
  },
  get loaded() {
    return state.loaded
  },
  async init(): Promise<void> {
    if (initPromise) return initPromise
    initPromise = (async () => {
      const stored = readStoredToken()
      if (!stored) {
        state.loaded = true
        return
      }
      state.token = stored
      try {
        state.user = await me()
        void syncLedgerSessionFromServer()
      } catch (e) {
        // Token invalid / expired — clear it.
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          writeStoredToken(null)
          state.token = null
          state.user = null
        }
        // For other errors (network, etc.) leave token in place; we'll retry next time.
      } finally {
        state.loaded = true
      }
    })()
    return initPromise
  },
  setSession(session: { token: string; user: AuthUser }): void {
    state.token = session.token
    state.user = session.user
    writeStoredToken(session.token)
    void syncLedgerSessionFromServer()
  },
  setUser(user: AuthUser): void {
    state.user = user
  },
  clear(): void {
    state.token = null
    state.user = null
    writeStoredToken(null)
    ledgerUnlockStore.clear()
  },
}
