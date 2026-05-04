<script lang="ts">
  import { DEMO_FIELDS, CROP_STYLE } from '$lib/demoData'
</script>

<div class="fl">
  <header class="fl-head">
    <h1 class="fl-h1">Területek</h1>
    <p class="fl-sub">Demo lista ({DEMO_FIELDS.length}) — részletek egy kattintással.</p>
  </header>
  <div class="fl-grid">
    {#each DEMO_FIELDS as f (f.id)}
      <a class="fl-card" href="/fields/{f.id}">
        <span class="fl-thumb" style="--c:{CROP_STYLE[f.cropKey].stroke}"></span>
        <div class="fl-body">
          <p class="fl-id">{f.id}</p>
          <p class="fl-crop">{f.cropType}</p>
          <p class="fl-ha">{f.sizeHa.toFixed(1)} ha</p>
        </div>
      </a>
    {/each}
  </div>
</div>

<style>
  .fl {
    max-width: 56rem;
    margin: 0 auto;
  }

  .fl-head {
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
</style>
