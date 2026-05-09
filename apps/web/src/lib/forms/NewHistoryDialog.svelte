<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import { addFieldHistory, type FieldHistoryItem } from '../fieldsApi'

  type Props = {
    open: boolean
    onClose: () => void
    fieldId: string
    onCreated?: (h: FieldHistoryItem) => void
  }

  let { open, onClose, fieldId, onCreated }: Props = $props()

  let season = $state('')
  let crop = $state('')
  let note = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  $effect(() => {
    if (open) {
      season = String(new Date().getFullYear())
      crop = ''
      note = ''
      err = null
      busy = false
    }
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    err = null
    if (!season.trim() || !crop.trim()) {
      err = 'Évszak és növény kötelező.'
      return
    }
    busy = true
    try {
      const created = await addFieldHistory(fieldId, {
        season: season.trim(),
        crop: crop.trim(),
        note: note.trim() || undefined,
      })
      onCreated?.(created)
      onClose()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<Modal {open} {onClose} title="Új növénytörténet bejegyzés">
  <form class="fv-form" onsubmit={submit}>
    {#if err}
      <p class="fv-form-err" role="alert">{err}</p>
    {/if}

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Évszak / év</span>
        <input type="text" bind:value={season} placeholder="2024" required />
      </label>
      <label class="fv-form-row">
        <span>Növény</span>
        <input type="text" bind:value={crop} placeholder="pl. Búza" required />
      </label>
    </div>

    <label class="fv-form-row">
      <span>Megjegyzés</span>
      <textarea rows="3" bind:value={note} placeholder="pl. Aratás: 2024 júl."></textarea>
    </label>

    <div class="fv-form-actions">
      <button type="button" class="fv-form-btn fv-form-btn--ghost" onclick={onClose} disabled={busy}>
        Mégse
      </button>
      <button type="submit" class="fv-form-btn fv-form-btn--primary" disabled={busy}>
        {busy ? 'Mentés…' : 'Mentés'}
      </button>
    </div>
  </form>
</Modal>
