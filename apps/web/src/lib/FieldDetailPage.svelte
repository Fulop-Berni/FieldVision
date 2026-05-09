<script lang="ts">
  import { onMount } from 'svelte'
  import {
    deleteField,
    getField,
    removeFieldHistory,
    type FieldDetail,
  } from './fieldsApi'
  import { listOperations, type OperationSummary } from './operationsApi'
  import NewHistoryDialog from './forms/NewHistoryDialog.svelte'

  let { fieldId }: { fieldId: string } = $props()

  let data = $state<FieldDetail | null>(null)
  let ops = $state<OperationSummary[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)
  let dialogOpen = $state(false)
  let removingHistory = $state<string | null>(null)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const [d, o] = await Promise.all([
        getField(fieldId),
        listOperations({ fieldId }).catch(() => [] as OperationSummary[]),
      ])
      data = d
      ops = o
    } catch (e) {
      err = (e as Error).message
      data = null
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  async function onDeleteField(): Promise<void> {
    if (!data) return
    if (!confirm(`Törlöd a területet: „${data.name}”?`)) return
    try {
      await deleteField(data.id)
      window.location.href = '/fields'
    } catch (e) {
      err = (e as Error).message
    }
  }

  async function onRemoveHistory(entryId: string): Promise<void> {
    if (!data) return
    if (!confirm('Törlöd ezt az előzményt?')) return
    removingHistory = entryId
    try {
      await removeFieldHistory(data.id, entryId)
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      removingHistory = null
    }
  }

  function fmtDate(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return new Intl.DateTimeFormat('hu-HU', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d)
  }
</script>

<div class="fd">
  {#if loading}
    <p class="fd-info">Betöltés…</p>
  {:else if err && !data}
    <p class="fd-err" role="alert">{err}</p>
  {:else if !data}
    <p class="fd-info">Nincs ilyen terület.</p>
  {:else}
    <header class="fd-topbar">
      <div class="fd-breadcrumb">
        <a href="/">Irányítópult</a>
        <span class="fd-bc-sep">›</span>
        <a href="/fields">Területek</a>
        <span class="fd-bc-sep">›</span>
        <span class="fd-bc-here">{data.name}</span>
      </div>
      <div class="fd-head-row">
        <div class="fd-titles">
          <h1 class="fd-h1">Terület {data.name}</h1>
          <span class="fd-badge-ha">{data.sizeHa.toFixed(2)} ha</span>
        </div>
        <div class="fd-actions">
          <button type="button" class="fd-btn fd-btn--ghost" onclick={onDeleteField}>Törlés</button>
          <button type="button" class="fd-btn fd-btn--primary" onclick={() => (dialogOpen = true)}>+ Előzmény</button>
        </div>
      </div>
    </header>

    {#if err}
      <p class="fd-err" role="alert">{err}</p>
    {/if}

    <div class="fd-grid">
      <article class="fd-card fd-card--map">
        <div class="fd-map-mock" role="img" aria-label="Terület a térképen">
          <span class="fd-map-label">{data.name}</span>
        </div>
        <div class="fd-map-tools">
          {#if data.geometry?.id}
            <a href="/map/load/{data.geometry.id}" class="fd-map-link">Megnyitás térképen →</a>
          {:else}
            <span class="fd-muted-inline">Nincs csatolt geometria</span>
          {/if}
        </div>
      </article>

      <article class="fd-card">
        <h2 class="fd-card-h">Terület áttekintés</h2>
        <dl class="fd-dl">
          <div><dt>Név</dt><dd>{data.name}</dd></div>
          <div><dt>Méret</dt><dd>{data.sizeHa.toFixed(2)} ha</dd></div>
          <div><dt>Növény</dt><dd>{data.cropType}</dd></div>
          <div><dt>Státusz</dt><dd><span class="fd-pill">{data.status}</span></dd></div>
          {#if data.owner}
            <div><dt>Tulajdonos</dt><dd>{data.owner}</dd></div>
          {/if}
          {#if data.farmName}
            <div><dt>Major</dt><dd>{data.farmName}</dd></div>
          {/if}
        </dl>
      </article>

      <article class="fd-card">
        <h2 class="fd-card-h">Növénytörténet</h2>
        {#if data.history.length === 0}
          <p class="fd-muted">Még nincs rögzített előzmény.</p>
        {:else}
          <ul class="fd-timeline">
            {#each data.history as h, i (h.id)}
              <li class:fd-tl--first={i === 0}>
                <span class="fd-tl-dot" class:fd-tl-dot--on={i === 0}></span>
                <div>
                  <p class="fd-tl-year">{h.season}</p>
                  <p class="fd-tl-crop">{h.crop}</p>
                  {#if h.note}
                    <p class="fd-tl-note">{h.note}</p>
                  {/if}
                  <button
                    type="button"
                    class="fd-tl-del"
                    onclick={() => onRemoveHistory(h.id)}
                    disabled={removingHistory === h.id}
                  >
                    {removingHistory === h.id ? 'Törlés…' : 'Törlés'}
                  </button>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      </article>

      {#if data.seasonTitle || data.planting || data.harvest || data.yieldEst || data.growth}
        <article class="fd-card">
          <h2 class="fd-card-h">Aktuális szezon</h2>
          {#if data.seasonTitle}
            <p class="fd-muted">{data.seasonTitle}</p>
          {/if}
          <dl class="fd-dl fd-dl--tight">
            {#if data.planting}<div><dt>Vetés</dt><dd>{data.planting}</dd></div>{/if}
            {#if data.harvest}<div><dt>Várható aratás</dt><dd>{data.harvest}</dd></div>{/if}
            {#if data.yieldEst}<div><dt>Hozam becslés</dt><dd>{data.yieldEst}</dd></div>{/if}
            {#if data.growth}<div><dt>Növekedés</dt><dd>{data.growth}</dd></div>{/if}
          </dl>
        </article>
      {/if}

      {#if data.soil || data.lastSample || data.weatherNote || data.soilNote}
        <article class="fd-card">
          <h2 class="fd-card-h">Talaj · környezet</h2>
          <dl class="fd-dl fd-dl--tight">
            {#if data.soil}<div><dt>Talaj</dt><dd>{data.soil}</dd></div>{/if}
            {#if data.lastSample}<div><dt>Utolsó minta</dt><dd>{data.lastSample}</dd></div>{/if}
            {#if data.weatherNote}<div><dt>Időjárás</dt><dd>{data.weatherNote}</dd></div>{/if}
          </dl>
          {#if data.soilNote}
            <p class="fd-note">{data.soilNote}</p>
          {/if}
        </article>
      {/if}
    </div>

    <article class="fd-card fd-card--wide">
      <h2 class="fd-card-h">Művelet napló</h2>
      {#if ops.length === 0}
        <p class="fd-muted">
          Még nincs művelet rögzítve ehhez a területhez. Hozz létre egyet a <a href="/operations">Műveletek</a> oldalon.
        </p>
      {:else}
        <div class="fd-table-wrap">
          <table class="fd-table">
            <thead>
              <tr>
                <th>Dátum</th>
                <th>Típus</th>
                <th>Gép</th>
                <th>Növény</th>
                <th>Megjegyzés</th>
              </tr>
            </thead>
            <tbody>
              {#each ops as row (row.id)}
                <tr>
                  <td>{fmtDate(row.startAt)}</td>
                  <td>{row.typeLabel}</td>
                  <td>{row.machinery ?? '—'}</td>
                  <td>{row.crop ?? '—'}</td>
                  <td>{row.statusNote ?? ''}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </article>
  {/if}
</div>

<NewHistoryDialog
  open={dialogOpen}
  onClose={() => (dialogOpen = false)}
  fieldId={fieldId}
  onCreated={() => void refresh()}
/>

<style>
  .fd {
    max-width: 72rem;
    margin: 0 auto;
  }

  .fd-info {
    margin: 1rem;
    padding: 1rem;
    text-align: center;
    color: #4a5568;
  }

  .fd-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .fd-topbar {
    background: linear-gradient(135deg, #2d6a4f 0%, #40916c 100%);
    color: #fff;
    border-radius: 12px;
    padding: 1rem 1.25rem 1.15rem;
    margin-bottom: 1.25rem;
    box-shadow: 0 4px 20px rgba(45, 106, 79, 0.25);
  }

  .fd-breadcrumb {
    font-size: 0.78rem;
    opacity: 0.9;
    margin-bottom: 0.65rem;
  }

  .fd-breadcrumb a {
    color: #fff;
    text-decoration: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  }

  .fd-bc-sep {
    margin: 0 0.35rem;
    opacity: 0.7;
  }

  .fd-bc-here {
    font-weight: 600;
  }

  .fd-head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .fd-titles {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .fd-h1 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .fd-badge-ha {
    font-size: 0.8rem;
    font-weight: 700;
    padding: 0.25rem 0.65rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    border: 1px solid rgba(255, 255, 255, 0.35);
  }

  .fd-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .fd-btn {
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.45rem 0.9rem;
    border-radius: 8px;
    cursor: pointer;
    border: 1px solid transparent;
  }

  .fd-btn--ghost {
    background: rgba(255, 255, 255, 0.15);
    color: #fff;
    border-color: rgba(255, 255, 255, 0.35);
  }

  .fd-btn--primary {
    background: #fff;
    color: #2d6a4f;
    border-color: #fff;
  }

  .fd-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  @media (max-width: 1100px) {
    .fd-grid {
      grid-template-columns: 1fr 1fr;
    }
  }

  @media (max-width: 700px) {
    .fd-grid {
      grid-template-columns: 1fr;
    }
  }

  .fd-card {
    background: #fff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 1rem 1.1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .fd-card--map {
    grid-row: span 2;
    padding: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-height: 260px;
  }

  @media (max-width: 1100px) {
    .fd-card--map {
      grid-row: auto;
      grid-column: 1 / -1;
      min-height: 220px;
    }
  }

  .fd-map-mock {
    flex: 1;
    background:
      linear-gradient(to bottom, rgba(64, 145, 108, 0.2), rgba(0, 0, 0, 0.35)),
      url('/hero-field.png');
    background-size: cover;
    background-position: center;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    min-height: 200px;
  }

  .fd-map-mock::after {
    content: '';
    position: absolute;
    inset: 12%;
    border: 3px solid #48bb78;
    border-radius: 10px;
    pointer-events: none;
  }

  .fd-map-label {
    position: relative;
    z-index: 1;
    font-weight: 800;
    color: #fff;
    font-size: 1rem;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  }

  .fd-map-tools {
    display: flex;
    justify-content: center;
    font-size: 0.8rem;
    color: #4a5568;
    padding: 0.55rem 0.75rem;
    border-top: 1px solid #e5e7eb;
    background: #f9fafb;
  }

  .fd-map-link {
    color: #2d6a4f;
    text-decoration: none;
    font-weight: 700;
  }

  .fd-map-link:hover {
    text-decoration: underline;
  }

  .fd-muted-inline {
    color: #a0aec0;
    font-style: italic;
  }

  .fd-card-h {
    margin: 0 0 0.75rem;
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: #374151;
  }

  .fd-dl {
    margin: 0;
    display: grid;
    gap: 0.55rem;
  }

  .fd-dl--tight {
    gap: 0.45rem;
  }

  .fd-dl dt {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    color: #9ca3af;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .fd-dl dd {
    margin: 0.1rem 0 0;
    font-size: 0.9rem;
    color: #111827;
    font-weight: 600;
  }

  .fd-pill {
    display: inline-block;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: #d1fae5;
    color: #065f46;
    font-size: 0.78rem;
    font-weight: 700;
  }

  .fd-muted {
    margin: 0 0 0.65rem;
    font-size: 0.85rem;
    color: #6b7280;
  }

  .fd-timeline {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;
  }

  .fd-timeline::before {
    content: '';
    position: absolute;
    left: 0.3rem;
    top: 0.4rem;
    bottom: 0.4rem;
    width: 2px;
    background: #e5e7eb;
  }

  .fd-timeline li {
    position: relative;
    padding-left: 1.35rem;
    margin-bottom: 1rem;
  }

  .fd-tl-dot {
    position: absolute;
    left: 0;
    top: 0.35rem;
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
    background: #d1d5db;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px #e5e7eb;
  }

  .fd-tl-dot--on {
    background: #40916c;
  }

  .fd-tl-year {
    margin: 0;
    font-weight: 800;
    font-size: 0.95rem;
  }

  .fd-tl-crop {
    margin: 0.15rem 0 0;
    font-size: 0.88rem;
    color: #374151;
  }

  .fd-tl-note {
    margin: 0.1rem 0 0;
    font-size: 0.78rem;
    color: #9ca3af;
  }

  .fd-tl-del {
    margin-top: 0.35rem;
    font: inherit;
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.2rem 0.45rem;
    border-radius: 6px;
    border: 1px solid #fed7d7;
    background: #fff5f5;
    color: #c53030;
    cursor: pointer;
  }

  .fd-tl-del:hover:not(:disabled) {
    background: #fff;
  }

  .fd-tl-del:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .fd-note {
    margin: 0.85rem 0 0;
    padding: 0.65rem 0.75rem;
    background: #f9fafb;
    border-radius: 8px;
    font-size: 0.85rem;
    color: #4b5563;
    border-left: 3px solid #40916c;
  }

  .fd-card--wide {
    margin-top: 0.25rem;
  }

  .fd-table-wrap {
    overflow-x: auto;
    margin: 0 -0.25rem;
  }

  .fd-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
  }

  .fd-table th,
  .fd-table td {
    text-align: left;
    padding: 0.55rem 0.65rem;
    border-bottom: 1px solid #e5e7eb;
  }

  .fd-table th {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    font-weight: 700;
  }
</style>
