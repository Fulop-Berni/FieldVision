<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import {
    createEquipment,
    type CreateEquipmentPayload,
    type EquipmentStatus,
    type EquipmentSummary,
  } from '../equipmentApi'

  type Props = {
    open: boolean
    onClose: () => void
    onCreated?: (e: EquipmentSummary) => void
  }

  let { open, onClose, onCreated }: Props = $props()

  let name = $state('')
  let status = $state<EquipmentStatus>('available')
  let specs = $state('')
  let imageUrl = $state('')
  let valueEur = $state('')
  let alert = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  $effect(() => {
    if (open) {
      name = ''
      status = 'available'
      specs = ''
      imageUrl = ''
      valueEur = ''
      alert = ''
      err = null
      busy = false
    }
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    err = null
    if (!name.trim()) {
      err = 'A név kötelező.'
      return
    }
    busy = true
    try {
      const payload: CreateEquipmentPayload = {
        name: name.trim(),
        status,
        specs: specs.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        valueEur: valueEur.trim()
          ? Number.parseFloat(valueEur.replace(',', '.'))
          : undefined,
        alert: alert.trim() || undefined,
      }
      const created = await createEquipment(payload)
      onCreated?.(created)
      onClose()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<Modal {open} {onClose} title="Új gép">
  <form class="fv-form" onsubmit={submit}>
    {#if err}
      <p class="fv-form-err" role="alert">{err}</p>
    {/if}

    <label class="fv-form-row">
      <span>Név</span>
      <input type="text" bind:value={name} placeholder="pl. John Deere 6R 250" required />
    </label>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Státusz</span>
        <select bind:value={status}>
          <option value="available">Szabad</option>
          <option value="in_use">Használatban</option>
          <option value="maintenance">Karbantartás</option>
        </select>
      </label>
      <label class="fv-form-row">
        <span>Érték (EUR)</span>
        <input type="text" inputmode="decimal" bind:value={valueEur} placeholder="pl. 120000" />
      </label>
    </div>

    <label class="fv-form-row">
      <span>Specifikáció</span>
      <input type="text" bind:value={specs} placeholder="pl. 250 LE · 2019" />
    </label>

    <label class="fv-form-row">
      <span>Kép URL</span>
      <input type="url" bind:value={imageUrl} placeholder="https://…" />
    </label>

    <label class="fv-form-row">
      <span>Figyelmeztetés (ha van)</span>
      <input type="text" bind:value={alert} placeholder="pl. Szerviz 4 nap múlva" />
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
