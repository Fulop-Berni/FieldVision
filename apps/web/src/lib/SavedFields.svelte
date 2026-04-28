<script lang="ts">
  import { onMount } from 'svelte'
  import {
    deleteSavedField,
    hasSaveBackend,
    listSavedFields,
    type SavedFieldSummary,
  } from './fieldGeometryApi'

  let items = $state<SavedFieldSummary[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)
  let deleting = $state<string | null>(null)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      items = await listSavedFields()
    } catch (e) {
      err = (e as Error).message
      items = []
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  async function onDelete(id: string, name: string): Promise<void> {
    if (!confirm(`Törlöd: „${name}”?`)) return
    deleting = id
    err = null
    try {
      await deleteSavedField(id)
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      deleting = null
    }
  }

  function fmtDate(iso: string): string {
    try {
      const d = new Date(iso)
      return d.toLocaleString('hu-HU', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    } catch {
      return iso
    }
  }
</script>

<div class="saved-shell">
  <header class="saved-header">
    <h1 class="saved-title">Elmentett földek</h1>
    <p class="saved-sub">
      A térképen <strong>Mentés</strong> gombbal tárolt parcellák. Megnyitás: ugyanazok a <strong>Stereo 70</strong> gyűrűk
      töltődnek vissza.
      {#if !hasSaveBackend()}
        <span class="saved-local">Jelenleg böngészőben (localStorage) — a szerver nélkül is megmaradnak.</span>
      {/if}
    </p>
    <button type="button" class="btn btn-soft" onclick={() => refresh()} disabled={loading}>
      {loading ? 'Frissítés…' : 'Lista frissítése'}
    </button>
    {#if items.length > 0 && !loading}
      <p class="saved-count" aria-live="polite">
        Összesen <strong>{items.length}</strong> mentett föld (név szerinti kártyák lent).
      </p>
    {/if}
  </header>

  {#if err}
    <p class="saved-err" role="alert">{err}</p>
  {/if}

  {#if loading && items.length === 0}
    <p class="saved-hint">Betöltés…</p>
  {:else if items.length === 0}
    <p class="saved-empty">Még nincs mentett föld. A <a href="/map">Parcella</a> lapon add meg a határt, majd kattints a
      <strong>Mentés</strong> gombra.</p>
  {:else}
    <ul class="saved-list">
      {#each items as it (it.id)}
        <li class="saved-card">
          <div class="saved-card-body">
            <h2 class="saved-name">{it.name}</h2>
            <p class="saved-meta">
              {fmtDate(it.createdAt)} · {it.rings.length} parcella (gyűrű)
            </p>
          </div>
          <div class="saved-card-actions">
            <a class="btn btn-primary-agri" href="/map/load/{it.id}">Megnyitás térképen</a>
            <button
              type="button"
              class="btn btn-ghost small"
              onclick={() => onDelete(it.id, it.name)}
              disabled={deleting === it.id}
            >
              {deleting === it.id ? 'Törlés…' : 'Törlés'}
            </button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .saved-shell {
    max-width: 42rem;
    margin: 0 auto;
    padding: 1.25rem 1rem 2rem;
  }

  .saved-header {
    margin-bottom: 1.25rem;
  }

  .saved-title {
    margin: 0 0 0.5rem;
    font-size: 1.35rem;
    font-weight: 650;
    color: #2a3d32;
    font-family: var(--sans, system-ui, sans-serif);
  }

  @media (prefers-color-scheme: dark) {
    .saved-title {
      color: #e8ebe6;
    }
  }

  .saved-sub {
    margin: 0 0 0.75rem;
    font-size: 0.9rem;
    line-height: 1.5;
    color: #5a6b5f;
  }

  @media (prefers-color-scheme: dark) {
    .saved-sub {
      color: #a8b5aa;
    }
  }

  .saved-local {
    display: block;
    margin-top: 0.35rem;
    font-size: 0.85rem;
    color: #6b7d70;
  }

  .saved-count {
    margin: 0.75rem 0 0;
    font-size: 0.88rem;
    color: #4a5c52;
    line-height: 1.45;
  }

  @media (prefers-color-scheme: dark) {
    .saved-count {
      color: #b0bfb4;
    }
  }

  .saved-err {
    color: #b42318;
    font-size: 0.9rem;
  }

  @media (prefers-color-scheme: dark) {
    .saved-err {
      color: #f97066;
    }
  }

  .saved-hint,
  .saved-empty {
    font-size: 0.95rem;
    color: #5c5668;
    line-height: 1.5;
  }

  .saved-empty a {
    color: #2d6a4f;
    font-weight: 600;
  }

  .saved-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .saved-card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 1rem 1.1rem;
    border-radius: 16px;
    background: rgba(255, 252, 248, 0.92);
    border: 1px solid rgba(180, 160, 140, 0.35);
    box-shadow: 0 2px 12px rgba(60, 50, 40, 0.06);
  }

  @media (prefers-color-scheme: dark) {
    .saved-card {
      background: rgba(32, 36, 34, 0.92);
      border-color: rgba(120, 130, 120, 0.35);
    }
  }

  .saved-name {
    margin: 0 0 0.25rem;
    font-size: 1.05rem;
    font-weight: 650;
    color: #3d5c48;
  }

  @media (prefers-color-scheme: dark) {
    .saved-name {
      color: #b8cbb8;
    }
  }

  .saved-meta {
    margin: 0;
    font-size: 0.82rem;
    color: #6b7d70;
  }

  .saved-card-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .btn-ghost.small {
    font-size: 0.82rem;
    padding: 0.4rem 0.75rem;
  }
</style>
