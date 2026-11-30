<script lang="ts">
  import { onMount } from 'svelte'
  import {
    getUnreadCount,
    listNotifications,
    markRead,
    markAllRead,
    type NotificationItem,
  } from '$lib/notificationsApi'

  let items = $state<NotificationItem[]>([])
  let totalUnread = $state(0)
  let loading = $state(true)
  let err = $state<string | null>(null)
  let busyId = $state<string | null>(null)
  let busyAll = $state(false)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const [list, unread] = await Promise.all([listNotifications(50), getUnreadCount()])
      items = list
      totalUnread = unread.count
    } catch (e) {
      err = (e as Error).message
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  async function onMarkRead(n: NotificationItem): Promise<void> {
    if (n.read || busyId === n.id) return
    busyId = n.id
    try {
      const updated = await markRead(n.id)
      items = items.map((x) => (x.id === n.id ? updated : x))
      if (totalUnread > 0) totalUnread -= 1
    } catch (e) {
      err = (e as Error).message
    } finally {
      busyId = null
    }
  }

  async function onMarkAll(): Promise<void> {
    if (busyAll) return
    busyAll = true
    err = null
    try {
      await markAllRead()
      totalUnread = 0
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busyAll = false
    }
  }

  function fmtDate(iso: string): string {
    try {
      return new Date(iso).toLocaleString('hu-HU', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return iso
    }
  }

  const unreadCount = $derived(totalUnread)
</script>

<div class="nf">
  <header class="nf-head">
    <div>
      <h1 class="nf-h1">Értesítések</h1>
      <p class="nf-sub">
        {#if loading}
          Betöltés…
        {:else if items.length === 0}
          Nincs értesítésed.
        {:else if unreadCount > 0}
          {unreadCount} olvasatlan · {items.length} összesen
        {:else}
          Minden olvasott · {items.length} összesen
        {/if}
      </p>
    </div>
    {#if unreadCount > 0}
      <button type="button" class="nf-btn nf-btn--primary" onclick={onMarkAll} disabled={busyAll}>
        {busyAll ? 'Folyamatban…' : 'Mind olvasottnak jelöl'}
      </button>
    {/if}
  </header>

  {#if err}
    <p class="nf-err" role="alert">{err}</p>
  {/if}

  {#if items.length > 0}
    <ul class="nf-list">
      {#each items as n (n.id)}
        <li class="nf-row" class:nf-row--unread={!n.read}>
          <div class="nf-row-main">
            <p class="nf-row-title">{n.title}</p>
            <p class="nf-row-text">{n.text}</p>
            <p class="nf-row-meta">
              {fmtDate(n.createdAt)} · {n.kind}
              {#if n.relatedOperationId}
                · <a href="/operations?highlight={encodeURIComponent(n.relatedOperationId)}">művelet megnyitása →</a>
              {/if}
            </p>
          </div>
          {#if !n.read}
            <button
              type="button"
              class="nf-btn"
              onclick={() => void onMarkRead(n)}
              disabled={busyId === n.id}
            >
              {busyId === n.id ? 'Mentés…' : 'Olvasottnak jelöl'}
            </button>
          {:else}
            <span class="nf-pill">Olvasott</span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .nf {
    max-width: 56rem;
    margin: 0 auto;
  }

  .nf-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .nf-h1 {
    margin: 0 0 0.35rem;
    font-size: 1.4rem;
    font-weight: 800;
    color: #1a202c;
  }

  .nf-sub {
    margin: 0;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .nf-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .nf-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .nf-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    padding: 0.85rem 1rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .nf-row--unread {
    border-left: 4px solid #3182ce;
    background: #f0f7ff;
  }

  .nf-row-main {
    flex: 1;
    min-width: 0;
  }

  .nf-row-title {
    margin: 0 0 0.2rem;
    font-weight: 700;
    color: #1a202c;
  }

  .nf-row-text {
    margin: 0 0 0.35rem;
    color: #2d3748;
    font-size: 0.9rem;
    line-height: 1.4;
  }

  .nf-row-meta {
    margin: 0;
    font-size: 0.75rem;
    color: #718096;
  }

  .nf-row-meta a {
    color: #2b6cb0;
    text-decoration: none;
    border-bottom: 1px solid #bee3f8;
  }

  .nf-btn {
    flex-shrink: 0;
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

  .nf-btn:hover:not(:disabled) {
    border-color: #cbd5e0;
  }

  .nf-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .nf-btn--primary {
    background: #3182ce;
    color: #fff;
    border-color: #3182ce;
  }

  .nf-btn--primary:hover:not(:disabled) {
    filter: brightness(1.05);
  }

  .nf-pill {
    flex-shrink: 0;
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.2rem 0.5rem;
    border-radius: 999px;
    background: #edf2f7;
    color: #4a5568;
  }
</style>
