<script lang="ts">
  import { DEMO_EQUIPMENT, FLEET_STATS, UTILIZATION_BARS } from './demoData'

  let filter = $state<'all' | 'available' | 'in_use' | 'maintenance'>('all')

  const counts = $derived.by(() => ({
    all: DEMO_EQUIPMENT.length,
    available: DEMO_EQUIPMENT.filter((e) => e.status === 'available').length,
    in_use: DEMO_EQUIPMENT.filter((e) => e.status === 'in_use').length,
    maintenance: DEMO_EQUIPMENT.filter((e) => e.status === 'maintenance').length,
  }))

  const filtered = $derived(
    filter === 'all' ? DEMO_EQUIPMENT : DEMO_EQUIPMENT.filter((e) => e.status === filter),
  )

  function statusClass(s: string): string {
    if (s === 'in_use') return 'mp-st--use'
    if (s === 'maintenance') return 'mp-st--maint'
    return 'mp-st--ok'
  }
</script>

<div class="mp">
  <header class="mp-head">
    <div>
      <h1 class="mp-h1">Géppark</h1>
      <p class="mp-sub">Demo flotta — később élő adatokra cserélhető.</p>
    </div>
    <button type="button" class="mp-add">+ Gép felvétele</button>
  </header>

  <div class="mp-search-row">
    <div class="mp-search">
      <span aria-hidden="true">⌕</span>
      <input type="search" placeholder="Keresés: azonosító, név, modell…" />
    </div>
  </div>

  <div class="mp-tabs">
    <button type="button" class="mp-tab" class:mp-tab--on={filter === 'all'} onclick={() => (filter = 'all')}>
      Összes ({counts.all})
    </button>
    <button
      type="button"
      class="mp-tab"
      class:mp-tab--on={filter === 'available'}
      onclick={() => (filter = 'available')}
    >
      Szabad ({counts.available})
    </button>
    <button type="button" class="mp-tab" class:mp-tab--on={filter === 'in_use'} onclick={() => (filter = 'in_use')}>
      Használatban ({counts.in_use})
    </button>
    <button
      type="button"
      class="mp-tab"
      class:mp-tab--on={filter === 'maintenance'}
      onclick={() => (filter = 'maintenance')}
    >
      Karbantartás ({counts.maintenance})
    </button>
  </div>

  <div class="mp-layout">
    <div class="mp-main">
      <div class="mp-grid">
        {#each filtered as eq (eq.id)}
          <article class="mp-card">
            <div class="mp-img-wrap">
              <img src={eq.image} alt="" class="mp-img" loading="lazy" />
            </div>
            <div class="mp-card-body">
              <div class="mp-card-top">
                <h2 class="mp-name">{eq.name}</h2>
                <span class="mp-st {statusClass(eq.status)}">{eq.statusLabel}</span>
              </div>
              <p class="mp-specs">{eq.specs}</p>
              {#if eq.assigned}
                <p class="mp-assign">Hozzárendelve: terület <strong>{eq.assigned}</strong></p>
              {/if}
              {#if eq.alert}
                <p class="mp-alert">⚠ {eq.alert}</p>
              {/if}
              <div class="mp-card-actions">
                <button type="button" class="mp-mini">Részletek</button>
                <button type="button" class="mp-mini">Szerkesztés</button>
                <button type="button" class="mp-mini">Ütemezés</button>
              </div>
            </div>
          </article>
        {/each}
      </div>

      <article class="mp-chart-card">
        <h2 class="mp-chart-title">Üzemóra eloszlás</h2>
        <p class="mp-chart-sub">Oszlop: gépenkénti órák (elmúlt 7 nap, demo)</p>
        <div class="mp-chart">
          {#each UTILIZATION_BARS as row (row.name)}
            <div class="mp-bar-row">
              <span class="mp-bar-name">{row.name}</span>
              <div class="mp-bar-track">
                <div class="mp-bar-fill" style="width: {(row.hours / 24) * 100}%"></div>
              </div>
              <span class="mp-bar-val">{row.hours} ó</span>
            </div>
          {/each}
        </div>
      </article>
    </div>

    <aside class="mp-side">
      <div class="mp-stat-card">
        <h3 class="mp-sc-h">Flotta érték</h3>
        <p class="mp-sc-val">{FLEET_STATS.totalValue}</p>
        <span class="mp-sc-trend mp-sc-trend--up">{FLEET_STATS.valueTrend}</span>
      </div>
      <div class="mp-stat-card">
        <h3 class="mp-sc-h">Üzemanyag (30 nap)</h3>
        <p class="mp-sc-val">{FLEET_STATS.fuelL}</p>
        <span class="mp-sc-trend mp-sc-trend--down">{FLEET_STATS.fuelTrend}</span>
        <div class="mp-spark" aria-hidden="true"></div>
      </div>
      <div class="mp-stat-card mp-stat-card--alert">
        <h3 class="mp-sc-h">Karbantartási figyelmeztetések</h3>
        <p class="mp-sc-val mp-sc-val--sm">{FLEET_STATS.alerts} aktív</p>
        <p class="mp-sc-note">{FLEET_STATS.alertSample}</p>
      </div>
    </aside>
  </div>
</div>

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

  .mp-search-row {
    margin-bottom: 0.85rem;
  }

  .mp-search {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    max-width: 28rem;
    padding: 0.5rem 0.85rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
  }

  .mp-search input {
    flex: 1;
    border: none;
    font: inherit;
    font-size: 0.9rem;
    min-width: 0;
  }

  .mp-search input:focus {
    outline: none;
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
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 1rem;
  }

  .mp-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .mp-img-wrap {
    aspect-ratio: 16 / 10;
    overflow: hidden;
    background: #edf2f7;
  }

  .mp-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .mp-card-body {
    padding: 0.85rem 1rem 1rem;
  }

  .mp-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.35rem;
  }

  .mp-name {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
    color: #1a202c;
    line-height: 1.3;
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

  .mp-specs {
    margin: 0;
    font-size: 0.8rem;
    color: #718096;
  }

  .mp-assign {
    margin: 0.45rem 0 0;
    font-size: 0.78rem;
    color: #744210;
    background: #fefcbf;
    padding: 0.35rem 0.5rem;
    border-radius: 6px;
  }

  .mp-alert {
    margin: 0.45rem 0 0;
    font-size: 0.78rem;
    color: #c53030;
    font-weight: 600;
  }

  .mp-card-actions {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 0.35rem;
    margin-top: 0.65rem;
  }

  .mp-mini {
    font: inherit;
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.35rem 0.25rem;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
    color: #4a5568;
  }

  .mp-mini:hover {
    border-color: #cbd5e0;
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
    grid-template-columns: 5rem 1fr 3rem;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.55rem;
  }

  .mp-bar-name {
    font-size: 0.8rem;
    color: #4a5568;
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

  .mp-sc-trend--down {
    background: #fed7d7;
    color: #822727;
  }

  .mp-sc-note {
    margin: 0.5rem 0 0;
    font-size: 0.82rem;
    color: #742a2a;
  }

  .mp-spark {
    margin-top: 0.65rem;
    height: 36px;
    border-radius: 6px;
    background: linear-gradient(
      180deg,
      rgba(49, 130, 206, 0.35) 0%,
      rgba(49, 130, 206, 0.05) 100%
    );
  }
</style>
