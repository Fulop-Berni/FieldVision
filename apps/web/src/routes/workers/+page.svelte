<script lang="ts">
  import { onMount } from 'svelte'
  import '$lib/forms/formStyles.css'
  import { authStore } from '$lib/authStore.svelte'
  import { roleLabel, type UserRole } from '$lib/authApi'
  import {
    detachWorker,
    inviteWorker,
    listInvites,
    listWorkers,
    revokeInvite,
    type WorkerInviteSummary,
    type WorkerSummary,
  } from '$lib/workersApi'

  let workers = $state<WorkerSummary[]>([])
  let invites = $state<WorkerInviteSummary[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)

  let inviteEmail = $state('')
  let inviteRole = $state<UserRole>('worker')
  let inviteBusy = $state(false)
  let busyDetach = $state<string | null>(null)
  let busyRevoke = $state<string | null>(null)

  const isOwner = $derived(authStore.user?.role === 'owner')

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const [w, i] = await Promise.all([listWorkers(), listInvites()])
      workers = w
      invites = i
    } catch (e) {
      err = (e as Error).message
    } finally {
      loading = false
    }
  }

  onMount(() => {
    if (isOwner) void refresh()
    else loading = false
  })

  async function submitInvite(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (inviteBusy) return
    const email = inviteEmail.trim()
    if (!email) return
    inviteBusy = true
    err = null
    try {
      await inviteWorker({ email, role: inviteRole })
      inviteEmail = ''
      inviteRole = 'worker'
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      inviteBusy = false
    }
  }

  async function onDetach(w: WorkerSummary): Promise<void> {
    if (!confirm(`Eltávolítod ${w.name}-t a csapatból?`)) return
    busyDetach = w.id
    try {
      await detachWorker(w.id)
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busyDetach = null
    }
  }

  async function onRevoke(i: WorkerInviteSummary): Promise<void> {
    if (!confirm(`Visszavonod a meghívót: ${i.email}?`)) return
    busyRevoke = i.id
    try {
      await revokeInvite(i.id)
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busyRevoke = null
    }
  }

  function fmtDate(iso: string): string {
    try {
      return new Date(iso).toLocaleDateString('hu-HU', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return iso
    }
  }
</script>

<div class="wk">
  <header class="wk-head">
    <div>
      <h1 class="wk-h1">Munkások</h1>
      <p class="wk-sub">Hívd meg a csapatod e-mailben, és oszd ki nekik a munkákat.</p>
    </div>
  </header>

  {#if !isOwner}
    <p class="wk-block" role="status">
      Csak tulajdonosok férnek hozzá a munkás-kezeléshez.
    </p>
  {:else}
    {#if err}
      <p class="wk-err" role="alert">{err}</p>
    {/if}

    <section class="wk-card">
      <h2 class="wk-card-h">Új meghívó</h2>
      <p class="wk-card-sub">
        Add meg a munkás e-mail címét. Amikor ezzel az e-maillel regisztrál, automatikusan a csapatodhoz kerül.
      </p>
      <form class="fv-form wk-invite-form" onsubmit={submitInvite}>
        <div class="wk-invite-row">
          <label class="fv-form-row wk-invite-email">
            <span>E-mail</span>
            <input
              type="email"
              bind:value={inviteEmail}
              placeholder="munkas@example.hu"
              required
              maxlength="160"
            />
          </label>
          <label class="fv-form-row wk-invite-role">
            <span>Szerep</span>
            <select bind:value={inviteRole}>
              <option value="worker">Dolgozó</option>
              <option value="maintainer">Fenntartó</option>
            </select>
          </label>
          <button
            type="submit"
            class="fv-form-btn fv-form-btn--primary wk-invite-btn"
            disabled={inviteBusy || !inviteEmail.trim()}
          >
            {inviteBusy ? 'Küldés…' : '+ Meghívó küldése'}
          </button>
        </div>
      </form>
    </section>

    <section class="wk-card">
      <h2 class="wk-card-h">Aktív munkások {workers.length > 0 ? `(${workers.length})` : ''}</h2>
      {#if loading && workers.length === 0}
        <p class="wk-info">Betöltés…</p>
      {:else if workers.length === 0}
        <p class="wk-info">Még nincs munkás a csapatban. Küldj egy meghívót.</p>
      {:else}
        <ul class="wk-list">
          {#each workers as w (w.id)}
            <li class="wk-row">
              <div class="wk-row-main">
                <p class="wk-row-name">{w.name}</p>
                <p class="wk-row-meta">{w.email} · {roleLabel(w.role)} · csatlakozva {fmtDate(w.createdAt)}</p>
              </div>
              <button
                type="button"
                class="wk-btn wk-btn--danger"
                onclick={() => onDetach(w)}
                disabled={busyDetach === w.id}
              >
                {busyDetach === w.id ? 'Eltávolítás…' : 'Eltávolítás'}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="wk-card">
      <h2 class="wk-card-h">Függő meghívók {invites.length > 0 ? `(${invites.length})` : ''}</h2>
      {#if loading && invites.length === 0}
        <p class="wk-info">Betöltés…</p>
      {:else if invites.length === 0}
        <p class="wk-info">Nincs függőben lévő meghívó.</p>
      {:else}
        <ul class="wk-list">
          {#each invites as i (i.id)}
            <li class="wk-row">
              <div class="wk-row-main">
                <p class="wk-row-name">{i.email}</p>
                <p class="wk-row-meta">{roleLabel(i.role)} · meghívva {fmtDate(i.createdAt)}</p>
              </div>
              <button
                type="button"
                class="wk-btn"
                onclick={() => onRevoke(i)}
                disabled={busyRevoke === i.id}
              >
                {busyRevoke === i.id ? 'Visszavonás…' : 'Visszavonás'}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</div>

<style>
  .wk {
    max-width: 56rem;
    margin: 0 auto;
  }

  .wk-head {
    margin-bottom: 1.25rem;
  }

  .wk-h1 {
    margin: 0 0 0.35rem;
    font-size: 1.4rem;
    font-weight: 800;
    color: #1a202c;
  }

  .wk-sub {
    margin: 0;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .wk-block {
    margin: 0;
    padding: 1.5rem;
    background: #fff;
    border: 1px dashed #cbd5e0;
    border-radius: 12px;
    color: #4a5568;
    text-align: center;
  }

  .wk-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .wk-card {
    margin-bottom: 1rem;
    padding: 1.1rem 1.2rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .wk-card-h {
    margin: 0 0 0.35rem;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1a202c;
  }

  .wk-card-sub {
    margin: 0 0 0.85rem;
    font-size: 0.84rem;
    color: #718096;
    line-height: 1.5;
  }

  .wk-invite-row {
    display: grid;
    grid-template-columns: 1fr 12rem 10rem;
    gap: 0.65rem;
    align-items: end;
  }

  @media (max-width: 640px) {
    .wk-invite-row {
      grid-template-columns: 1fr;
    }
  }

  .wk-invite-btn {
    min-height: 2.4rem;
  }

  .wk-info {
    margin: 0;
    padding: 0.85rem 1rem;
    background: #f7fafc;
    border-radius: 10px;
    color: #4a5568;
    font-size: 0.88rem;
  }

  .wk-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .wk-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    padding: 0.65rem 0.85rem;
    background: #f7fafc;
    border: 1px solid #edf2f7;
    border-radius: 10px;
  }

  .wk-row-main {
    flex: 1;
    min-width: 0;
  }

  .wk-row-name {
    margin: 0;
    font-weight: 700;
    color: #1a202c;
  }

  .wk-row-meta {
    margin: 0.2rem 0 0;
    font-size: 0.78rem;
    color: #718096;
  }

  .wk-btn {
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.4rem 0.85rem;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #4a5568;
    border-radius: 8px;
    cursor: pointer;
  }

  .wk-btn:hover:not(:disabled) {
    border-color: #cbd5e0;
  }

  .wk-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .wk-btn--danger {
    color: #c53030;
    border-color: #fed7d7;
  }

  .wk-btn--danger:hover:not(:disabled) {
    background: #fff5f5;
  }
</style>
