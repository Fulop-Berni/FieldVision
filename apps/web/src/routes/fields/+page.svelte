<script lang="ts">
  import { onMount } from 'svelte'
  import { CROP_STYLE, type CropKey } from '$lib/demoData'
  import { listFields, type FieldSummary } from '$lib/fieldsApi'
  import NewFieldDialog from '$lib/forms/NewFieldDialog.svelte'

  let items = $state<FieldSummary[]>([])
  let loading = $state(true)
  let err = $state<string | null>(null)
  let dialogOpen = $state(false)

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      items = await listFields()
    } catch (e) {
      err = (e as Error).message
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  function styleFor(k: string) {
    return CROP_STYLE[k as CropKey] ?? null
  }
</script>

<div class="fl">
  <header class="fl-head">
    <div>
      <h1 class="fl-h1">Területek</h1>
      <p class="fl-sub">
        {items.length === 0 && !loading
          ? 'Még nincs felvett terület — vegyél fel egyet a jobbra lévő gombbal.'
          : `${items.length} terület tárolva.`}
      </p>
    </div>
    <button type="button" class="fl-add" onclick={() => (dialogOpen = true)}>+ Új terület</button>
  </header>

  {#if err}
    <p class="fl-err" role="alert">{err}</p>
  {/if}

  {#if loading && items.length === 0}
    <p class="fl-info">Betöltés…</p>
  {:else if items.length === 0}
    <div class="fl-empty">
      <p>Üres a területek listája. Hozz létre egy új parcellát, vagy <a href="/map">rajzolj egyet a térképen</a> és mentsd el.</p>
    </div>
  {:else}
    <div class="fl-grid">
      {#each items as f (f.id)}
        <a class="fl-card" href="/fields/{f.id}">
          <span class="fl-thumb" style="--c:{styleFor(f.cropKey)?.stroke ?? '#9ca3af'}"></span>
          <div class="fl-body">
            <p class="fl-id">{f.name}</p>
            <p class="fl-crop">{f.cropType}</p>
            <p class="fl-ha">{f.sizeHa.toFixed(2)} ha · {f.status}</p>
            {#if f.farmName}
              <p class="fl-farm">{f.farmName}</p>
            {/if}
          </div>
        </a>
      {/each}
    </div>
  {/if}
</div>

<NewFieldDialog
  open={dialogOpen}
  onClose={() => (dialogOpen = false)}
  onCreated={() => void refresh()}
/>

<style>
  .fl {
    max-width: 56rem;
    margin: 0 auto;
  }

  .fl-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .fl-h1 {
    margin: 0 0 0.35rem;
    font-size: 1.35rem;
    font-weight: 800;
    color: #1a202c;
  }

  .fl-sub {
    margin: 0;
    font-size: 0.9rem;
    color: #718096;
  }

  .fl-add {
    font: inherit;
    font-weight: 700;
    font-size: 0.88rem;
    padding: 0.55rem 1.1rem;
    border: none;
    border-radius: 10px;
    background: #38a169;
    color: #fff;
    cursor: pointer;
  }

  .fl-add:hover {
    filter: brightness(1.05);
  }

  .fl-err {
    margin: 0 0 0.85rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .fl-info,
  .fl-empty {
    margin: 0 0 1rem;
    padding: 1.25rem;
    text-align: center;
    background: #fff;
    border: 1px dashed #cbd5e0;
    border-radius: 12px;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .fl-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
    gap: 0.85rem;
  }

  .fl-card {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    padding: 0.85rem 1rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    text-decoration: none;
    color: inherit;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .fl-card:hover {
    border-color: #48bb78;
    box-shadow: 0 4px 14px rgba(72, 187, 120, 0.15);
  }

  .fl-thumb {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 8px;
    background: color-mix(in srgb, var(--c) 35%, white);
    border: 2px solid var(--c);
    flex-shrink: 0;
  }

  .fl-id {
    margin: 0;
    font-weight: 800;
    font-size: 1rem;
    color: #1a202c;
  }

  .fl-crop {
    margin: 0.15rem 0 0;
    font-size: 0.82rem;
    color: #4a5568;
  }

  .fl-ha {
    margin: 0.2rem 0 0;
    font-size: 0.78rem;
    color: #718096;
  }

  .fl-farm {
    margin: 0.18rem 0 0;
    font-size: 0.72rem;
    color: #a0aec0;
    font-style: italic;
  }
</style>
