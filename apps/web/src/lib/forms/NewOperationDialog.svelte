<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import {
    createOperation,
    type CreateOperationPayload,
    type OperationPriority,
    type OperationSummary,
    type OperationType,
  } from '../operationsApi'
  import type { FieldSummary } from '../fieldsApi'

  type Props = {
    open: boolean
    onClose: () => void
    onCreated?: (op: OperationSummary) => void
    fields: FieldSummary[]
  }

  let { open, onClose, onCreated, fields }: Props = $props()

  const TYPE_LABELS: Record<OperationType, string> = {
    sowing: 'Vetés',
    fertilizing: 'Trágyázás',
    irrigation: 'Öntözés',
    harvesting: 'Aratás',
    pesticide: 'Növényvédő',
  }

  let title = $state('')
  let type = $state<OperationType>('sowing')
  let fieldId = $state('')
  let crop = $state('')
  let dayStr = $state('')
  let startTime = $state('08:00')
  let endTime = $state('12:00')
  let machinery = $state('')
  let priority = $state<OperationPriority | ''>('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  $effect(() => {
    if (open) {
      title = ''
      type = 'sowing'
      fieldId = ''
      crop = ''
      const now = new Date()
      dayStr = now.toISOString().slice(0, 10)
      startTime = '08:00'
      endTime = '12:00'
      machinery = ''
      priority = ''
      err = null
      busy = false
    }
  })

  function buildIso(day: string, time: string): string {
    return new Date(`${day}T${time}:00`).toISOString()
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    err = null
    if (!title.trim()) {
      err = 'A megnevezés kötelező.'
      return
    }
    if (!dayStr) {
      err = 'A dátum kötelező.'
      return
    }
    busy = true
    try {
      const payload: CreateOperationPayload = {
        title: title.trim(),
        type,
        typeLabel: TYPE_LABELS[type],
        fieldId: fieldId || undefined,
        crop: crop.trim() || undefined,
        startAt: buildIso(dayStr, startTime),
        endAt: buildIso(dayStr, endTime),
        machinery: machinery.trim() || undefined,
        priority: priority || undefined,
      }
      const created = await createOperation(payload)
      onCreated?.(created)
      onClose()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<Modal {open} {onClose} title="Új művelet">
  <form class="fv-form" onsubmit={submit}>
    {#if err}
      <p class="fv-form-err" role="alert">{err}</p>
    {/if}

    <label class="fv-form-row">
      <span>Megnevezés</span>
      <input type="text" bind:value={title} placeholder="pl. Vetés — A-01" required />
    </label>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Típus</span>
        <select bind:value={type}>
          {#each Object.entries(TYPE_LABELS) as [k, label] (k)}
            <option value={k}>{label}</option>
          {/each}
        </select>
      </label>
      <label class="fv-form-row">
        <span>Terület</span>
        <select bind:value={fieldId}>
          <option value="">— nincs —</option>
          {#each fields as f (f.id)}
            <option value={f.id}>{f.name} ({f.cropType})</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Dátum</span>
        <input type="date" bind:value={dayStr} required />
      </label>
      <label class="fv-form-row">
        <span>Növény (opcionális)</span>
        <input type="text" bind:value={crop} placeholder="pl. Búza" />
      </label>
    </div>

    <div class="fv-form-row-grid">
      <label class="fv-form-row">
        <span>Kezdés</span>
        <input type="time" bind:value={startTime} />
      </label>
      <label class="fv-form-row">
        <span>Vég</span>
        <input type="time" bind:value={endTime} />
      </label>
    </div>

    <label class="fv-form-row">
      <span>Gép / erőforrás</span>
      <input type="text" bind:value={machinery} placeholder="pl. JD 6R" />
    </label>

    <label class="fv-form-row">
      <span>Prioritás</span>
      <select bind:value={priority}>
        <option value="">— nincs —</option>
        <option value="low">Alacsony</option>
        <option value="med">Normál</option>
        <option value="high">Magas</option>
      </select>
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
