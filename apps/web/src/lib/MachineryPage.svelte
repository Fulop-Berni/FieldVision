<script lang="ts">
  import { onMount } from 'svelte'
  import {
    getFleetStats,
    getUtilization,
    listEquipment,
    resolveEquipmentImageUrl,
    type EquipmentStatus,
    type EquipmentSummary,
    type FleetStats,
    type UtilizationRow,
  } from './equipmentApi'
  import NewEquipmentDialog from './forms/NewEquipmentDialog.svelte'

  let filter = $state<'all' | EquipmentStatus>('all')
  let items = $state<EquipmentSummary[]>([])
  let stats = $state<FleetStats | null>(null)
  let utilization = $state<UtilizationRow[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)
  let dialogOpen = $state(false)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const [it, st, ut] = await Promise.all([
        listEquipment(filter === 'all' ? undefined : filter),
        getFleetStats(),
        getUtilization(7),
      ])
      items = it
      stats = st
      utilization = ut
    } catch (e) {
      err = (e as Error).message
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  async function refreshList(next: 'all' | EquipmentStatus): Promise<void> {
    filter = next
    err = null
    try {
      items = await listEquipment(next === 'all' ? undefined : next)
    } catch (e) {
      err = (e as Error).message
    }
  }

  function statusClass(s: EquipmentStatus): string {
    if (s === 'in_use') return 'mp-st--use'
    if (s === 'maintenance') return 'mp-st--maint'
    return 'mp-st--ok'
  }

  function fmtEur(v: number | null): string {
    if (v === null) return '—'
    return new Intl.NumberFormat('hu-HU', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(v)
  }

  const counts = $derived({
    all: stats?.byStatus.all ?? 0,
    available: stats?.byStatus.available ?? 0,
    in_use: stats?.byStatus.in_use ?? 0,
    maintenance: stats?.byStatus.maintenance ?? 0,
  })

  const maxHours = $derived(
    Math.max(8, ...utilization.map((u) => u.hours)),
  )
</script>

<div class="mp">
  <header class="mp-head">
    <div>
      <h1 class="mp-h1">Géppark</h1>
      <p class="mp-sub">A flotta áttekintése a Postgres-ből.</p>
    </div>
    <button type="button" class="mp-add" onclick={() => (dialogOpen = true)}>+ Gép felvétele</button>
  </header>

  {#if err}
    <p class="mp-err" role="alert">{err}</p>
  {/if}

  <div class="mp-tabs">
    <button type="button" class="mp-tab" class:mp-tab--on={filter === 'all'} onclick={() => void refreshList('all')}>
      Összes ({counts.all})
    </button>
    <button
      type="button"
      class="mp-tab"
      class:mp-tab--on={filter === 'available'}
      onclick={() => void refreshList('available')}
    >
      Szabad ({counts.available})
    </button>
    <button
      type="button"
      class="mp-tab"
      class:mp-tab--on={filter === 'in_use'}
      onclick={() => void refreshList('in_use')}
    >
      Használatban ({counts.in_use})
    </button>
    <button
      type="button"
      class="mp-tab"
      class:mp-tab--on={filter === 'maintenance'}
      onclick={() => void refreshList('maintenance')}
    >
      Karbantartás ({counts.maintenance})
    </button>
  </div>

  <div class="mp-layout">
    <div class="mp-main">
      {#if loading && items.length === 0}
        <p class="mp-empty">Betöltés…</p>
      {:else if items.length === 0}
        <p class="mp-empty">
          Még nincs gép a flottában. Vegyél fel egyet a <strong>+ Gép felvétele</strong> gombbal.
        </p>
      {:else}
        <div class="mp-grid">
          {#each items as eq (eq.id)}
            <a class="mp-card" href="/machinery/{eq.id}">
              <div class="mp-img-wrap">
                {#if eq.imageUrl}
                  <img
                    src={resolveEquipmentImageUrl(eq.imageUrl) ?? ''}
                    alt=""
                    class="mp-img"
                    loading="lazy"
                  />
                {:else}
                  <div class="mp-img-empty">Nincs kép</div>
                {/if}
              </div>
              <div class="mp-card-foot">
                <h2 class="mp-name">{eq.name}</h2>
                <span class="mp-st {statusClass(eq.status)}">{eq.statusLabel}</span>
              </div>
            </a>
          {/each}
        </div>
      {/if}

      {#if utilization.length > 0}
        <article class="mp-chart-card">
          <h2 class="mp-chart-title">Üzemóra eloszlás</h2>
          <p class="mp-chart-sub">Oszlop: gépenkénti órák (elmúlt 7 nap)</p>
          <div class="mp-chart">
            {#each utilization as row (row.equipmentId)}
              <div class="mp-bar-row">
                <span class="mp-bar-name">{row.name}</span>
                <div class="mp-bar-track">
                  <div class="mp-bar-fill" style="width: {(row.hours / maxHours) * 100}%"></div>
                </div>
                <span class="mp-bar-val">{row.hours} ó</span>
              </div>
            {/each}
          </div>
        </article>
      {/if}
    </div>

    <aside class="mp-side">
      <div class="mp-stat-card">
        <h3 class="mp-sc-h">Flotta érték</h3>
        <p class="mp-sc-val">{fmtEur(stats?.totalValue ?? null)}</p>
        {#if stats && stats.totalValue !== null}
          <span class="mp-sc-trend mp-sc-trend--up">élő összesítés</span>
        {/if}
      </div>
      <div class="mp-stat-card mp-stat-card--alert" class:mp-stat-card--ok={(stats?.alerts ?? 0) === 0}>
        <h3 class="mp-sc-h">Karbantartási figyelmeztetések</h3>
        <p class="mp-sc-val mp-sc-val--sm">{stats?.alerts ?? 0} aktív</p>
        {#if stats?.alertSample}
          <p class="mp-sc-note">{stats.alertSample}</p>
        {/if}
      </div>
    </aside>
  </div>
</div>

<NewEquipmentDialog
  open={dialogOpen}
  onClose={() => (dialogOpen = false)}
  onCreated={() => void refresh()}
/>

<style>
  .mp {
    max-width: 80rem;
    margin: 0 auto;
  }

  .mp-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .mp-h1 {
    margin: 0 0 0.25rem;
    font-size: 1.45rem;
    font-weight: 800;
    color: #1a202c;
  }

  .mp-sub {
    margin: 0;
    font-size: 0.88rem;
    color: #718096;
  }

  .mp-add {
    font: inherit;
    font-weight: 700;
    font-size: 0.88rem;
    padding: 0.55rem 1.1rem;
    border: none;
    border-radius: 10px;
    background: #3182ce;
    color: #fff;
    cursor: pointer;
  }

  .mp-add:hover {
    filter: brightness(1.05);
  }

  .mp-err {
    margin: 0 0 0.85rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .mp-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin-bottom: 1.1rem;
  }

  .mp-tab {
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.4rem 0.85rem;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #4a5568;
    cursor: pointer;
  }

  .mp-tab:hover {
    border-color: #cbd5e0;
  }

  .mp-tab--on {
    background: #3182ce;
    color: #fff;
    border-color: #3182ce;
  }

  .mp-layout {
    display: grid;
    grid-template-columns: 1fr 16.5rem;
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 960px) {
    .mp-layout {
      grid-template-columns: 1fr;
    }
  }

  .mp-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 1rem;
  }

  .mp-empty {
    margin: 0 0 1rem;
    padding: 1.25rem;
    text-align: center;
    background: #fff;
    border: 1px dashed #cbd5e0;
    border-radius: 12px;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .mp-card {
    display: flex;
    flex-direction: column;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    text-decoration: none;
    color: inherit;
    cursor: pointer;
    transition:
      border-color 120ms ease,
      box-shadow 120ms ease,
      transform 120ms ease;
  }

  .mp-card:hover {
    border-color: #cbd5e0;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
    transform: translateY(-1px);
  }

  .mp-card:focus-visible {
    outline: 2px solid #3182ce;
    outline-offset: 2px;
  }

  .mp-img-wrap {
    aspect-ratio: 16 / 10;
    background: #edf2f7;
    overflow: hidden;
  }

  .mp-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .mp-img-empty {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #a0aec0;
    font-size: 0.78rem;
    font-weight: 600;
  }

  .mp-card-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 0.75rem 1rem 0.85rem;
  }

  .mp-name {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1a202c;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mp-st {
    flex-shrink: 0;
    font-size: 0.68rem;
    font-weight: 700;
    padding: 0.2rem 0.45rem;
    border-radius: 6px;
  }

  .mp-st--ok {
    background: #bee3f8;
    color: #2c5282;
  }

  .mp-st--use {
    background: #c6f6d5;
    color: #22543d;
  }

  .mp-st--maint {
    background: #feebc8;
    color: #9c4221;
  }

  .mp-chart-card {
    margin-top: 1.25rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1.1rem 1.2rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .mp-chart-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 800;
    color: #1a202c;
  }

  .mp-chart-sub {
    margin: 0.25rem 0 1rem;
    font-size: 0.82rem;
    color: #718096;
  }

  .mp-bar-row {
    display: grid;
    grid-template-columns: 6rem 1fr 3rem;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.55rem;
  }

  .mp-bar-name {
    font-size: 0.8rem;
    color: #4a5568;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mp-bar-track {
    height: 0.65rem;
    background: #edf2f7;
    border-radius: 6px;
    overflow: hidden;
  }

  .mp-bar-fill {
    height: 100%;
    background: #1a2b4b;
    border-radius: 6px;
    min-width: 4px;
  }

  .mp-bar-val {
    font-size: 0.78rem;
    font-weight: 700;
    color: #1a202c;
    text-align: right;
  }

  .mp-side {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .mp-stat-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .mp-stat-card--alert {
    border-color: #feb2b2;
    background: #fff5f5;
  }

  .mp-stat-card--ok {
    border-color: #c6f6d5;
    background: #f0fff4;
  }

  .mp-sc-h {
    margin: 0 0 0.35rem;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #718096;
  }

  .mp-sc-val {
    margin: 0;
    font-size: 1.35rem;
    font-weight: 800;
    color: #1a202c;
  }

  .mp-sc-val--sm {
    font-size: 1.1rem;
    color: #c53030;
  }

  .mp-sc-trend {
    display: inline-block;
    margin-top: 0.35rem;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0.15rem 0.45rem;
    border-radius: 6px;
  }

  .mp-sc-trend--up {
    background: #c6f6d5;
    color: #22543d;
  }

  .mp-sc-note {
    margin: 0.5rem 0 0;
    font-size: 0.82rem;
    color: #742a2a;
  }
</style>
