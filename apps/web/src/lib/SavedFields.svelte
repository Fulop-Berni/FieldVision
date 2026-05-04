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
    <p class="saved-eyebrow">Archívum</p>
    <h1 class="saved-title">Elmentett földek</h1>
    <p class="saved-sub">
      A térképen <strong>Mentés</strong> gombbal tárolt parcellák. Megnyitáskor ugyanazok a <strong>Stereo 70</strong> gyűrűk
      töltődnek vissza.
      {#if !hasSaveBackend()}
        <span class="saved-local">Jelenleg böngészőben (localStorage) — szerver nélkül is megmaradnak.</span>
      {/if}
    </p>
    <button type="button" class="btn btn-soft" onclick={() => refresh()} disabled={loading}>
      {loading ? 'Frissítés…' : 'Lista frissítése'}
    </button>
    {#if items.length > 0 && !loading}
      <p class="saved-count" aria-live="polite">
        Összesen <strong>{items.length}</strong> mentett parcella (név szerinti kártyák lent).
      </p>
    {/if}
  </header>

  {#if err}
    <p class="saved-err" role="alert">{err}</p>
  {/if}

  {#if loading && items.length === 0}
    <p class="saved-hint">Betöltés…</p>
  {:else if items.length === 0}
    <p class="saved-empty">
      Még nincs mentett föld. A <a href="/map">térképes Parcella</a> lapon add meg a határt, majd kattints a
      <strong>Mentés</strong> gombra.
    </p>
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
    max-width: 44rem;
    margin: 0 auto;
    padding: 1.75rem 1.15rem 3rem;
  }

  .saved-header {
    margin-bottom: 1.35rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 80%, var(--accent) 15%);
  }

  .saved-eyebrow {
    margin: 0 0 0.35rem;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--soil);
    font-family: var(--sans);
  }

  @media (prefers-color-scheme: dark) {
    .saved-eyebrow {
      color: color-mix(in srgb, var(--wheat) 55%, var(--text));
    }
  }

  .saved-title {
    margin: 0 0 0.55rem;
    font-family: var(--heading);
    font-size: clamp(1.45rem, 4vw, 1.85rem);
    font-weight: 650;
    letter-spacing: -0.02em;
    color: var(--text-h);
  }

  .saved-sub {
    margin: 0 0 1rem;
    font-size: 0.94rem;
    line-height: 1.55;
    color: var(--text);
  }

  .saved-local {
    display: block;
    margin-top: 0.45rem;
    font-size: 0.86rem;
    color: color-mix(in srgb, var(--text) 82%, var(--accent));
  }

  .saved-count {
    margin: 1rem 0 0;
    font-size: 0.88rem;
    color: var(--text);
    line-height: 1.45;
  }

  .saved-err {
    margin: 0 0 1rem;
    padding: 0.65rem 0.85rem;
    border-radius: 12px;
    border: 1px solid color-mix(in srgb, #c62828 35%, var(--border));
    background: color-mix(in srgb, #ffebee 35%, var(--nav-bg));
    color: #b42318;
    font-size: 0.9rem;
  }

  @media (prefers-color-scheme: dark) {
    .saved-err {
      border-color: color-mix(in srgb, #f97066 45%, var(--border));
      background: color-mix(in srgb, #f97066 12%, var(--code-bg));
      color: #fca5a5;
    }
  }

  .saved-hint,
  .saved-empty {
    font-size: 0.96rem;
    color: var(--text);
    line-height: 1.55;
  }

  .saved-empty a {
    font-weight: 650;
  }

  .saved-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .saved-card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    padding: 1.15rem 1.2rem;
    border-radius: 18px;
    background: linear-gradient(
      145deg,
      color-mix(in srgb, var(--nav-bg) 92%, var(--accent-soft)),
      color-mix(in srgb, var(--nav-bg) 97%, var(--wheat))
    );
    border: 1px solid color-mix(in srgb, var(--border) 75%, var(--accent) 18%);
    box-shadow:
      0 4px 18px color-mix(in srgb, var(--soil) 12%, transparent),
      inset 0 1px 0 color-mix(in srgb, #fff 65%, transparent);
  }

  @media (prefers-color-scheme: dark) {
    .saved-card {
      background: linear-gradient(145deg, var(--code-bg), color-mix(in srgb, var(--code-bg) 88%, var(--accent)));
      border-color: color-mix(in srgb, var(--border) 85%, var(--accent));
      box-shadow: 0 4px 22px rgba(0, 0, 0, 0.35);
    }
  }

  .saved-name {
    margin: 0 0 0.28rem;
    font-family: var(--heading);
    font-size: 1.08rem;
    font-weight: 650;
    letter-spacing: -0.015em;
    color: var(--text-h);
  }

  .saved-meta {
    margin: 0;
    font-size: 0.82rem;
    color: color-mix(in srgb, var(--text) 92%, var(--accent));
  }

  .saved-card-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem;
  }
</style>
