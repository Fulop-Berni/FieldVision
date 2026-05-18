<script lang="ts">
  import { onMount } from 'svelte'
  import {
    deleteEquipment,
    deleteEquipmentImage,
    getEquipment,
    resolveEquipmentImageUrl,
    uploadEquipmentImage,
    validateEquipmentImage,
    type EquipmentStatus,
    type EquipmentSummary,
  } from './equipmentApi'

  let { equipmentId }: { equipmentId: string } = $props()

  let data = $state<EquipmentSummary | null>(null)
  let loading = $state(true)
  let err = $state<string | null>(null)
  let imageBusy = $state(false)
  let deleting = $state(false)
  let fileInputEl: HTMLInputElement | null = $state(null)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      data = await getEquipment(equipmentId)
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

  function statusClass(s: EquipmentStatus): string {
    if (s === 'in_use') return 'ed-st--use'
    if (s === 'maintenance') return 'ed-st--maint'
    return 'ed-st--ok'
  }

  function fmtEur(v: number | null): string {
    if (v === null) return '—'
    return new Intl.NumberFormat('hu-HU', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(v)
  }

  function pickImage(): void {
    if (imageBusy) return
    fileInputEl?.click()
  }

  async function onImageChosen(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0] ?? null
    input.value = ''
    if (!file || !data) return
    const reason = validateEquipmentImage(file)
    if (reason) {
      err = reason
      return
    }
    err = null
    imageBusy = true
    try {
      data = await uploadEquipmentImage(data.id, file)
    } catch (uploadErr) {
      err = (uploadErr as Error).message
    } finally {
      imageBusy = false
    }
  }

  async function onDeleteImage(): Promise<void> {
    if (imageBusy || !data) return
    if (!confirm(`Törlöd a képet: „${data.name}”?`)) return
    err = null
    imageBusy = true
    try {
      data = await deleteEquipmentImage(data.id)
    } catch (deleteErr) {
      err = (deleteErr as Error).message
    } finally {
      imageBusy = false
    }
  }

  async function onDelete(): Promise<void> {
    if (!data) return
    if (!confirm(`Törlöd a gépet: „${data.name}”?`)) return
    deleting = true
    try {
      await deleteEquipment(data.id)
      window.location.href = '/machinery'
    } catch (e) {
      err = (e as Error).message
      deleting = false
    }
  }
</script>

<div class="ed">
  {#if loading}
    <p class="ed-info">Betöltés…</p>
  {:else if err && !data}
    <p class="ed-err" role="alert">{err}</p>
  {:else if !data}
    <p class="ed-info">Nincs ilyen gép.</p>
  {:else}
    <header class="ed-topbar">
      <div class="ed-breadcrumb">
        <a href="/">Irányítópult</a>
        <span class="ed-bc-sep">›</span>
        <a href="/machinery">Géppark</a>
        <span class="ed-bc-sep">›</span>
        <span class="ed-bc-here">{data.name}</span>
      </div>
      <div class="ed-head-row">
        <div class="ed-titles">
          <h1 class="ed-h1">{data.name}</h1>
          <span class="ed-pill {statusClass(data.status)}">{data.statusLabel}</span>
        </div>
        <div class="ed-actions">
          <button
            type="button"
            class="ed-btn ed-btn--ghost"
            onclick={onDelete}
            disabled={deleting}
          >
            {deleting ? 'Törlés…' : 'Törlés'}
          </button>
        </div>
      </div>
    </header>

    {#if err}
      <p class="ed-err" role="alert">{err}</p>
    {/if}

    <div class="ed-grid">
      <article class="ed-card ed-card--media">
        <div class="ed-img-wrap">
          {#if data.imageUrl}
            <img
              src={resolveEquipmentImageUrl(data.imageUrl) ?? ''}
              alt=""
              class="ed-img"
              loading="lazy"
            />
          {:else}
            <div class="ed-img-empty">Nincs kép</div>
          {/if}
        </div>
        <div class="ed-media-actions">
          <button
            type="button"
            class="ed-btn ed-btn--primary"
            onclick={pickImage}
            disabled={imageBusy}
          >
            {imageBusy ? 'Feltöltés…' : data.imageUrl ? 'Kép cseréje' : 'Kép feltöltése'}
          </button>
          {#if data.imageUrl}
            <button
              type="button"
              class="ed-btn ed-btn--ghost"
              onclick={onDeleteImage}
              disabled={imageBusy}
            >
              Kép törlése
            </button>
          {/if}
        </div>
      </article>

      <article class="ed-card">
        <h2 class="ed-card-h">Áttekintés</h2>
        <dl class="ed-dl">
          <div><dt>Név</dt><dd>{data.name}</dd></div>
          <div><dt>Státusz</dt><dd>{data.statusLabel}</dd></div>
          {#if data.specs}
            <div><dt>Specifikáció</dt><dd>{data.specs}</dd></div>
          {/if}
          <div><dt>Érték</dt><dd>{fmtEur(data.valueEur)}</dd></div>
          {#if data.assigned}
            <div>
              <dt>Hozzárendelt terület</dt>
              <dd><a href="/fields/{data.assigned.id}">{data.assigned.name}</a></dd>
            </div>
          {/if}
        </dl>
        {#if data.alert}
          <p class="ed-alert">⚠ {data.alert}</p>
        {/if}
      </article>
    </div>
  {/if}
</div>

<input
  bind:this={fileInputEl}
  type="file"
  accept="image/jpeg,image/png,image/webp,image/gif"
  hidden
  onchange={onImageChosen}
/>

<style>
  .ed {
    max-width: 72rem;
    margin: 0 auto;
  }

  .ed-info {
    margin: 1rem;
    padding: 1rem;
    text-align: center;
    color: #4a5568;
  }

  .ed-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .ed-topbar {
    background: linear-gradient(135deg, #2d6a4f 0%, #40916c 100%);
    color: #fff;
    border-radius: 12px;
    padding: 1rem 1.25rem 1.15rem;
    margin-bottom: 1.25rem;
    box-shadow: 0 4px 20px rgba(45, 106, 79, 0.25);
  }

  .ed-breadcrumb {
    font-size: 0.78rem;
    opacity: 0.9;
    margin-bottom: 0.65rem;
  }

  .ed-breadcrumb a {
    color: #fff;
    text-decoration: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  }

  .ed-bc-sep {
    margin: 0 0.35rem;
    opacity: 0.7;
  }

  .ed-bc-here {
    font-weight: 600;
  }

  .ed-head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .ed-titles {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  .ed-h1 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 800;
  }

  .ed-pill {
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
  }

  .ed-st--ok {
    background: #bee3f8;
    color: #2c5282;
  }

  .ed-st--use {
    background: #c6f6d5;
    color: #22543d;
  }

  .ed-st--maint {
    background: #feebc8;
    color: #9c4221;
  }

  .ed-actions {
    display: flex;
    gap: 0.45rem;
  }

  .ed-btn {
    font: inherit;
    font-size: 0.8rem;
    font-weight: 700;
    padding: 0.45rem 0.95rem;
    border-radius: 8px;
    border: 1px solid transparent;
    cursor: pointer;
  }

  .ed-btn--primary {
    background: #38a169;
    color: #fff;
  }

  .ed-btn--primary:hover:not(:disabled) {
    filter: brightness(1.05);
  }

  .ed-btn--ghost {
    background: rgba(255, 255, 255, 0.95);
    color: #2d3748;
    border-color: #e2e8f0;
  }

  .ed-btn--ghost:hover:not(:disabled) {
    border-color: #cbd5e0;
  }

  .ed-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .ed-grid {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    gap: 1rem;
    align-items: start;
  }

  @media (max-width: 800px) {
    .ed-grid {
      grid-template-columns: 1fr;
    }
  }

  .ed-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1rem 1.15rem 1.1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .ed-card--media {
    padding: 0.75rem 0.75rem 0.85rem;
  }

  .ed-card-h {
    margin: 0 0 0.65rem;
    font-size: 0.95rem;
    font-weight: 800;
    color: #1a202c;
  }

  .ed-img-wrap {
    aspect-ratio: 16 / 10;
    border-radius: 8px;
    overflow: hidden;
    background: #edf2f7;
  }

  .ed-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .ed-img-empty {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #a0aec0;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .ed-media-actions {
    display: flex;
    gap: 0.45rem;
    margin-top: 0.65rem;
    padding: 0 0.25rem;
  }

  .ed-dl {
    margin: 0;
    display: grid;
    gap: 0.5rem;
  }

  .ed-dl > div {
    display: grid;
    grid-template-columns: 9rem 1fr;
    gap: 0.5rem;
    font-size: 0.85rem;
  }

  .ed-dl dt {
    color: #718096;
    font-weight: 600;
  }

  .ed-dl dd {
    margin: 0;
    color: #1a202c;
  }

  .ed-dl dd a {
    color: #2b6cb0;
    text-decoration: none;
    border-bottom: 1px solid #bee3f8;
  }

  .ed-alert {
    margin: 0.85rem 0 0;
    padding: 0.55rem 0.7rem;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    border-radius: 8px;
    color: #c53030;
    font-size: 0.85rem;
    font-weight: 600;
  }
</style>
