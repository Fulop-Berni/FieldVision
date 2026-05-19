<script lang="ts">
  import { onMount } from 'svelte'
  import '$lib/forms/formStyles.css'
  import { authStore } from '$lib/authStore.svelte'
  import {
    createCropType,
    deleteCropType,
    listCropTypes,
    updateCropType,
    type CropTypeSummary,
  } from '$lib/cropTypesApi'
  import {
    createOperationType,
    deleteOperationType,
    listOperationTypes,
    updateOperationType,
    type OperationTypeSummary,
  } from '$lib/operationTypesApi'

  type Row = CropTypeSummary | OperationTypeSummary

  let crops = $state<CropTypeSummary[]>([])
  let ops = $state<OperationTypeSummary[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)

  // Inline add form state — one per section
  let cropKey = $state('')
  let cropLabel = $state('')
  let cropColor = $state('')
  let cropBusy = $state(false)

  let opKey = $state('')
  let opLabel = $state('')
  let opColor = $state('')
  let opBusy = $state(false)

  // Per-row edit / delete busy state, keyed by id
  let editingId = $state<string | null>(null)
  let editLabel = $state('')
  let editColor = $state('')
  let editBusy = $state(false)
  let busyDelete = $state<string | null>(null)

  const isOwner = $derived(authStore.user?.role === 'owner')

  const PALETTE: ReadonlyArray<{ hex: string; name: string }> = [
    { hex: '#2f855a', name: 'Zöld' },
    { hex: '#38a169', name: 'Világoszöld' },
    { hex: '#5c6b3a', name: 'Olív' },
    { hex: '#c9a227', name: 'Mustár' },
    { hex: '#d69e2e', name: 'Narancs' },
    { hex: '#dd6b20', name: 'Mély narancs' },
    { hex: '#8b7355', name: 'Barna' },
    { hex: '#c53030', name: 'Piros' },
    { hex: '#805ad5', name: 'Lila' },
    { hex: '#2b6cb0', name: 'Kék' },
    { hex: '#319795', name: 'Tengerzöld' },
    { hex: '#6b7280', name: 'Szürke' },
  ]

  function eqColor(a: string, b: string): boolean {
    return a.toLowerCase() === b.toLowerCase()
  }

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const [c, o] = await Promise.all([listCropTypes(), listOperationTypes()])
      crops = c
      ops = o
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

  function beginEdit(row: Row): void {
    editingId = row.id
    editLabel = row.label
    editColor = row.color ?? ''
  }

  function cancelEdit(): void {
    editingId = null
    editLabel = ''
    editColor = ''
  }

  async function submitCrop(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (cropBusy) return
    const key = cropKey.trim()
    const label = cropLabel.trim()
    if (!key || !label) return
    cropBusy = true
    err = null
    try {
      await createCropType({
        key,
        label,
        color: cropColor.trim() || undefined,
      })
      cropKey = ''
      cropLabel = ''
      cropColor = ''
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      cropBusy = false
    }
  }

  async function submitOp(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (opBusy) return
    const key = opKey.trim()
    const label = opLabel.trim()
    if (!key || !label) return
    opBusy = true
    err = null
    try {
      await createOperationType({
        key,
        label,
        color: opColor.trim() || undefined,
      })
      opKey = ''
      opLabel = ''
      opColor = ''
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      opBusy = false
    }
  }

  async function saveEdit(kind: 'crop' | 'op'): Promise<void> {
    if (!editingId || editBusy) return
    editBusy = true
    err = null
    try {
      const payload = {
        label: editLabel.trim(),
        color: editColor.trim() || undefined,
      }
      if (kind === 'crop') await updateCropType(editingId, payload)
      else await updateOperationType(editingId, payload)
      cancelEdit()
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      editBusy = false
    }
  }

  async function remove(kind: 'crop' | 'op', row: Row): Promise<void> {
    if (!confirm(`Törlöd: „${row.label}”?`)) return
    busyDelete = row.id
    err = null
    try {
      if (kind === 'crop') await deleteCropType(row.id)
      else await deleteOperationType(row.id)
      if (editingId === row.id) cancelEdit()
      await refresh()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busyDelete = null
    }
  }
</script>

<div class="tp">
  <header class="tp-head">
    <div>
      <h1 class="tp-h1">Típusok</h1>
      <p class="tp-sub">Növény- és művelet-típusok kezelése. A beépítettek mindenkinek látszanak; a sajátjaid csak a te csapatodnak.</p>
    </div>
  </header>

  {#if !isOwner}
    <p class="tp-block" role="status">Csak tulajdonosok láthatják ezt az oldalt.</p>
  {:else}
    {#if err}
      <p class="tp-err" role="alert">{err}</p>
    {/if}

    <section class="tp-card">
      <h2 class="tp-card-h">Növény típusok {crops.length > 0 ? `(${crops.length})` : ''}</h2>
      <form class="fv-form tp-add" onsubmit={submitCrop}>
        <div class="tp-add-row">
          <label class="fv-form-row tp-key">
            <span>Kulcs (pl. canola)</span>
            <input type="text" bind:value={cropKey} placeholder="canola" maxlength="32" required />
          </label>
          <label class="fv-form-row tp-label">
            <span>Címke (pl. Repce)</span>
            <input type="text" bind:value={cropLabel} placeholder="Repce" maxlength="80" required />
          </label>
          <button
            type="submit"
            class="fv-form-btn fv-form-btn--primary tp-add-btn"
            disabled={cropBusy || !cropKey.trim() || !cropLabel.trim()}
          >
            {cropBusy ? 'Mentés…' : '+ Új típus'}
          </button>
        </div>
        <div class="tp-palette-block">
          <span class="tp-palette-label">Szín</span>
          <div class="tp-palette">
            {#each PALETTE as p (p.hex)}
              <button
                type="button"
                class="tp-swatch-btn"
                class:tp-swatch-btn--on={eqColor(cropColor, p.hex)}
                style="background: {p.hex}"
                onclick={() => (cropColor = p.hex)}
                title={p.name}
                aria-label={p.name}
              ></button>
            {/each}
            <button
              type="button"
              class="tp-swatch-btn tp-swatch-btn--none"
              class:tp-swatch-btn--on={!cropColor}
              onclick={() => (cropColor = '')}
              title="Nincs szín"
              aria-label="Nincs szín"
            >×</button>
          </div>
        </div>
      </form>

      {#if loading && crops.length === 0}
        <p class="tp-info">Betöltés…</p>
      {:else}
        <ul class="tp-list">
          {#each crops as c (c.id)}
            <li class="tp-row">
              <span class="tp-swatch" style="background: {c.color ?? '#cbd5e0'}"></span>
              <div class="tp-row-main">
                {#if editingId === c.id}
                  <div class="tp-edit-row">
                    <input class="tp-edit-label" type="text" bind:value={editLabel} maxlength="80" />
                    <div class="tp-palette tp-palette--compact">
                      {#each PALETTE as p (p.hex)}
                        <button
                          type="button"
                          class="tp-swatch-btn tp-swatch-btn--sm"
                          class:tp-swatch-btn--on={eqColor(editColor, p.hex)}
                          style="background: {p.hex}"
                          onclick={() => (editColor = p.hex)}
                          title={p.name}
                          aria-label={p.name}
                        ></button>
                      {/each}
                      <button
                        type="button"
                        class="tp-swatch-btn tp-swatch-btn--sm tp-swatch-btn--none"
                        class:tp-swatch-btn--on={!editColor}
                        onclick={() => (editColor = '')}
                        title="Nincs szín"
                        aria-label="Nincs szín"
                      >×</button>
                    </div>
                  </div>
                {:else}
                  <p class="tp-name">{c.label}</p>
                  <p class="tp-meta"><code>{c.key}</code>{c.builtin ? '' : ` · ${c.color ?? '—'}`}</p>
                {/if}
              </div>
              {#if c.builtin}
                <span class="tp-pill">Beépített</span>
              {:else if editingId === c.id}
                <div class="tp-actions">
                  <button type="button" class="tp-btn" onclick={() => void saveEdit('crop')} disabled={editBusy}>
                    {editBusy ? 'Mentés…' : 'Mentés'}
                  </button>
                  <button type="button" class="tp-btn" onclick={cancelEdit} disabled={editBusy}>Mégse</button>
                </div>
              {:else}
                <div class="tp-actions">
                  <button type="button" class="tp-btn" onclick={() => beginEdit(c)}>Átnevezés</button>
                  <button
                    type="button"
                    class="tp-btn tp-btn--danger"
                    onclick={() => void remove('crop', c)}
                    disabled={busyDelete === c.id}
                  >
                    {busyDelete === c.id ? 'Törlés…' : 'Törlés'}
                  </button>
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="tp-card">
      <h2 class="tp-card-h">Művelet típusok {ops.length > 0 ? `(${ops.length})` : ''}</h2>
      <form class="fv-form tp-add" onsubmit={submitOp}>
        <div class="tp-add-row">
          <label class="fv-form-row tp-key">
            <span>Kulcs (pl. plowing)</span>
            <input type="text" bind:value={opKey} placeholder="plowing" maxlength="32" required />
          </label>
          <label class="fv-form-row tp-label">
            <span>Címke (pl. Szántás)</span>
            <input type="text" bind:value={opLabel} placeholder="Szántás" maxlength="80" required />
          </label>
          <button
            type="submit"
            class="fv-form-btn fv-form-btn--primary tp-add-btn"
            disabled={opBusy || !opKey.trim() || !opLabel.trim()}
          >
            {opBusy ? 'Mentés…' : '+ Új típus'}
          </button>
        </div>
        <div class="tp-palette-block">
          <span class="tp-palette-label">Szín</span>
          <div class="tp-palette">
            {#each PALETTE as p (p.hex)}
              <button
                type="button"
                class="tp-swatch-btn"
                class:tp-swatch-btn--on={eqColor(opColor, p.hex)}
                style="background: {p.hex}"
                onclick={() => (opColor = p.hex)}
                title={p.name}
                aria-label={p.name}
              ></button>
            {/each}
            <button
              type="button"
              class="tp-swatch-btn tp-swatch-btn--none"
              class:tp-swatch-btn--on={!opColor}
              onclick={() => (opColor = '')}
              title="Nincs szín"
              aria-label="Nincs szín"
            >×</button>
          </div>
        </div>
      </form>

      {#if loading && ops.length === 0}
        <p class="tp-info">Betöltés…</p>
      {:else}
        <ul class="tp-list">
          {#each ops as o (o.id)}
            <li class="tp-row">
              <span class="tp-swatch" style="background: {o.color ?? '#cbd5e0'}"></span>
              <div class="tp-row-main">
                {#if editingId === o.id}
                  <div class="tp-edit-row">
                    <input class="tp-edit-label" type="text" bind:value={editLabel} maxlength="80" />
                    <div class="tp-palette tp-palette--compact">
                      {#each PALETTE as p (p.hex)}
                        <button
                          type="button"
                          class="tp-swatch-btn tp-swatch-btn--sm"
                          class:tp-swatch-btn--on={eqColor(editColor, p.hex)}
                          style="background: {p.hex}"
                          onclick={() => (editColor = p.hex)}
                          title={p.name}
                          aria-label={p.name}
                        ></button>
                      {/each}
                      <button
                        type="button"
                        class="tp-swatch-btn tp-swatch-btn--sm tp-swatch-btn--none"
                        class:tp-swatch-btn--on={!editColor}
                        onclick={() => (editColor = '')}
                        title="Nincs szín"
                        aria-label="Nincs szín"
                      >×</button>
                    </div>
                  </div>
                {:else}
                  <p class="tp-name">{o.label}</p>
                  <p class="tp-meta"><code>{o.key}</code>{o.builtin ? '' : ` · ${o.color ?? '—'}`}</p>
                {/if}
              </div>
              {#if o.builtin}
                <span class="tp-pill">Beépített</span>
              {:else if editingId === o.id}
                <div class="tp-actions">
                  <button type="button" class="tp-btn" onclick={() => void saveEdit('op')} disabled={editBusy}>
                    {editBusy ? 'Mentés…' : 'Mentés'}
                  </button>
                  <button type="button" class="tp-btn" onclick={cancelEdit} disabled={editBusy}>Mégse</button>
                </div>
              {:else}
                <div class="tp-actions">
                  <button type="button" class="tp-btn" onclick={() => beginEdit(o)}>Átnevezés</button>
                  <button
                    type="button"
                    class="tp-btn tp-btn--danger"
                    onclick={() => void remove('op', o)}
                    disabled={busyDelete === o.id}
                  >
                    {busyDelete === o.id ? 'Törlés…' : 'Törlés'}
                  </button>
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</div>

<style>
  .tp {
    max-width: 56rem;
    margin: 0 auto;
  }

  .tp-head {
    margin-bottom: 1.25rem;
  }

  .tp-h1 {
    margin: 0 0 0.35rem;
    font-size: 1.4rem;
    font-weight: 800;
    color: #1a202c;
  }

  .tp-sub {
    margin: 0;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .tp-block {
    margin: 0;
    padding: 1.5rem;
    background: #fff;
    border: 1px dashed #cbd5e0;
    border-radius: 12px;
    color: #4a5568;
    text-align: center;
  }

  .tp-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .tp-card {
    margin-bottom: 1rem;
    padding: 1.1rem 1.2rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .tp-card-h {
    margin: 0 0 0.85rem;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1a202c;
  }

  .tp-add {
    margin-bottom: 0.85rem;
  }

  .tp-add-row {
    display: grid;
    grid-template-columns: 1fr 1.4fr 9rem;
    gap: 0.65rem;
    align-items: end;
  }

  @media (max-width: 720px) {
    .tp-add-row {
      grid-template-columns: 1fr;
    }
  }

  .tp-add-btn {
    min-height: 2.4rem;
  }

  .tp-palette-block {
    margin-top: 0.6rem;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  .tp-palette-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: #4a5568;
  }

  .tp-palette {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tp-palette--compact {
    margin-top: 0.1rem;
  }

  .tp-swatch-btn {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    border: 2px solid rgba(0, 0, 0, 0.08);
    padding: 0;
    cursor: pointer;
    background-clip: padding-box;
    transition:
      transform 80ms ease,
      box-shadow 120ms ease,
      border-color 120ms ease;
  }

  .tp-swatch-btn:hover:not(:disabled) {
    transform: scale(1.08);
  }

  .tp-swatch-btn--on {
    border-color: #1a202c;
    box-shadow: 0 0 0 2px #fff inset;
  }

  .tp-swatch-btn--none {
    background: #fff !important;
    color: #a0aec0;
    font: inherit;
    font-weight: 700;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-style: dashed;
    border-color: #cbd5e0;
  }

  .tp-swatch-btn--none.tp-swatch-btn--on {
    border-color: #1a202c;
    color: #1a202c;
  }

  .tp-swatch-btn--sm {
    width: 1.25rem;
    height: 1.25rem;
    border-width: 2px;
    font-size: 0.7rem;
  }

  .tp-info {
    margin: 0;
    padding: 0.85rem 1rem;
    background: #f7fafc;
    border-radius: 10px;
    color: #4a5568;
    font-size: 0.88rem;
  }

  .tp-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .tp-row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.6rem 0.85rem;
    background: #f7fafc;
    border: 1px solid #edf2f7;
    border-radius: 10px;
  }

  .tp-swatch {
    flex-shrink: 0;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    border: 1px solid rgba(0, 0, 0, 0.05);
  }

  .tp-row-main {
    flex: 1;
    min-width: 0;
  }

  .tp-name {
    margin: 0;
    font-weight: 700;
    color: #1a202c;
  }

  .tp-meta {
    margin: 0.15rem 0 0;
    font-size: 0.76rem;
    color: #718096;
  }

  .tp-meta code {
    background: #edf2f7;
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
    font-size: 0.74rem;
  }

  .tp-pill {
    flex-shrink: 0;
    font-size: 0.68rem;
    font-weight: 700;
    padding: 0.2rem 0.5rem;
    border-radius: 999px;
    background: #edf2f7;
    color: #4a5568;
  }

  .tp-actions {
    flex-shrink: 0;
    display: flex;
    gap: 0.35rem;
  }

  .tp-btn {
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.35rem 0.7rem;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #4a5568;
    border-radius: 8px;
    cursor: pointer;
  }

  .tp-btn:hover:not(:disabled) {
    border-color: #cbd5e0;
  }

  .tp-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .tp-btn--danger {
    color: #c53030;
    border-color: #fed7d7;
  }

  .tp-btn--danger:hover:not(:disabled) {
    background: #fff5f5;
  }

  .tp-edit-row {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .tp-edit-label {
    font: inherit;
    font-size: 0.85rem;
    padding: 0.35rem 0.5rem;
    border: 1px solid #cbd5e0;
    border-radius: 6px;
    background: #fff;
    color: #1a202c;
  }
</style>
