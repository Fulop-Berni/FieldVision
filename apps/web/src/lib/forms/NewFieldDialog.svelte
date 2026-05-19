<script lang="ts">
  import { onMount } from 'svelte'
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import { createField, type CreateFieldPayload, type FieldDetail } from '../fieldsApi'
  import { listCropTypes, type CropTypeSummary } from '../cropTypesApi'
  import { BUILTIN_CROPS } from '../builtinTypes'

  type Props = {
    open: boolean
    onClose: () => void
    onCreated?: (f: FieldDetail) => void
    geometryInputId?: string
    initialName?: string
  }

  let { open, onClose, onCreated, geometryInputId, initialName }: Props = $props()

  let name = $state('')
  let cropKey = $state<string>('wheat')
  let cropType = $state('Búza')
  let sizeHa = $state('')
  let status = $state('Aktív')
  let farmName = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  // Built-ins are immediately available; the server list will replace this
  // once /crop-types returns (it includes built-ins + the owner's custom rows).
  let cropTypes = $state<CropTypeSummary[]>(
    BUILTIN_CROPS.map((b) => ({
      id: `builtin:${b.key}`,
      key: b.key,
      label: b.label,
      color: b.color,
      builtin: true,
      createdAt: null,
    })),
  )

  onMount(() => {
    void listCropTypes()
      .then((list) => {
        cropTypes = list
      })
      .catch(() => {
        /* keep built-ins fallback */
      })
  })

  $effect(() => {
    if (open) {
      name = initialName ?? ''
      cropKey = 'wheat'
      cropType = cropTypes.find((c) => c.key === 'wheat')?.label ?? 'Búza'
      sizeHa = ''
      status = 'Aktív'
      farmName = ''
      err = null
      busy = false
    }
  })

  function onCropKeyChange(next: string) {
    cropKey = next
    const match = cropTypes.find((c) => c.key === next)
    if (match) cropType = match.label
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
      const fallbackLabel = cropTypes.find((c) => c.key === cropKey)?.label ?? cropKey
      const payload: CreateFieldPayload = {
        name: name.trim(),
        cropKey,
        cropType: cropType.trim() || fallbackLabel,
        sizeHa: sizeHa.trim() ? Number.parseFloat(sizeHa.replace(',', '.')) : 0,
        status: status.trim() || 'Aktív',
        farmName: farmName.trim() || undefined,
        geometryInputId,
      }
      const created = await createField(payload)
      onCreated?.(created)
      onClose()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<Modal {open} {onClose} title="Új terület">
  <form class="fv-form" onsubmit={submit}>
    {#if err}
      <p class="fv-form-err" role="alert">{err}</p>
    {/if}

    <label class="fv-form-row">
      <span>Név</span>
      <input type="text" bind:value={name} placeholder="pl. A-01" required />
    </label>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Növény típus</span>
        <select
          value={cropKey}
          onchange={(e) => onCropKeyChange(e.currentTarget.value)}
        >
          {#each cropTypes as c (c.key)}
            <option value={c.key}>{c.label}</option>
          {/each}
        </select>
      </label>
      <label class="fv-form-row">
        <span>Növény címke</span>
        <input type="text" bind:value={cropType} placeholder="pl. Őszi búza" />
      </label>
    </div>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Méret (ha)</span>
        <input type="text" inputmode="decimal" bind:value={sizeHa} placeholder="pl. 32.5" />
      </label>
      <label class="fv-form-row">
        <span>Státusz</span>
        <input type="text" bind:value={status} placeholder="Aktív" />
      </label>
    </div>

    <label class="fv-form-row">
      <span>Gazdaság / major</span>
      <input type="text" bind:value={farmName} placeholder="pl. Zöldvölgy major" />
    </label>

    {#if geometryInputId}
      <p class="fv-form-row" style="font-weight: 500; color: #4a5568;">
        ✓ Geometria csatolva: {geometryInputId.slice(0, 8)}…
      </p>
    {/if}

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
