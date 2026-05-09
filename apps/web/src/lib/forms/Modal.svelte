<script lang="ts">
  type Props = {
    open: boolean
    title: string
    onClose: () => void
    children?: import('svelte').Snippet
  }

  let { open, title, onClose, children }: Props = $props()

  function onBack(e: MouseEvent) {
    if (e.target === e.currentTarget) onClose()
  }
</script>

{#if open}
  <div
    class="fv-modal-back"
    role="presentation"
    onclick={onBack}
  >
    <div class="fv-modal" role="dialog" aria-modal="true" aria-labelledby="fv-modal-title">
      <header class="fv-modal-h">
        <h2 id="fv-modal-title" class="fv-modal-title">{title}</h2>
        <button type="button" class="fv-modal-x" onclick={onClose} aria-label="Bezárás">×</button>
      </header>
      <div class="fv-modal-body">
        {#if children}
          {@render children()}
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .fv-modal-back {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    z-index: 2000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }

  .fv-modal {
    background: #fff;
    border-radius: 14px;
    max-width: 32rem;
    width: 100%;
    max-height: 90vh;
    overflow: auto;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
  }

  .fv-modal-h {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.85rem 1.1rem;
    border-bottom: 1px solid #e2e8f0;
  }

  .fv-modal-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 800;
    color: #1a202c;
  }

  .fv-modal-x {
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 8px;
    background: #f7fafc;
    font-size: 1.25rem;
    line-height: 1;
    cursor: pointer;
    color: #4a5568;
  }

  .fv-modal-body {
    padding: 1rem 1.1rem 1.15rem;
  }
</style>
