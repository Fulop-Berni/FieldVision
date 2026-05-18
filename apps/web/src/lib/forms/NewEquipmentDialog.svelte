<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import {
    createEquipment,
    uploadEquipmentImage,
    validateEquipmentImage,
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
  let valueEur = $state('')
  let alert = $state('')
  let imageFile = $state<File | null>(null)
  let imagePreview = $state<string | null>(null)
  let fileInputKey = $state(0)
  let busy = $state(false)
  let err = $state<string | null>(null)

  function clearPreview(): void {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview)
      imagePreview = null
    }
    imageFile = null
  }

  $effect(() => {
    if (open) {
      name = ''
      status = 'available'
      specs = ''
      valueEur = ''
      alert = ''
      clearPreview()
      fileInputKey++
      err = null
      busy = false
    }
  })

  function onFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0] ?? null
    if (!file) {
      clearPreview()
      return
    }
    const reason = validateEquipmentImage(file)
    if (reason) {
      err = reason
      input.value = ''
      clearPreview()
      return
    }
    err = null
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    imageFile = file
    imagePreview = URL.createObjectURL(file)
  }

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
        valueEur: valueEur.trim()
          ? Number.parseFloat(valueEur.replace(',', '.'))
          : undefined,
        alert: alert.trim() || undefined,
      }
      const created = await createEquipment(payload)
      if (imageFile) {
        try {
          const withImage = await uploadEquipmentImage(created.id, imageFile)
          onCreated?.(withImage)
          onClose()
        } catch (uploadErr) {
          // The equipment row exists; surface the partial failure but keep
          // the dialog open so the user can retry or close.
          onCreated?.(created)
          err = `A gép létrejött, de a kép feltöltése sikertelen: ${(uploadErr as Error).message}`
          clearPreview()
          fileInputKey++
        }
      } else {
        onCreated?.(created)
        onClose()
      }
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
      <span>Kép (JPEG / PNG / WebP / GIF, max 8 MB)</span>
      {#key fileInputKey}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onchange={onFileChange}
        />
      {/key}
    </label>
    {#if imagePreview}
      <img src={imagePreview} alt="" class="fv-form-preview" />
    {/if}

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
