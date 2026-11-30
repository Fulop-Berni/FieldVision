<script lang="ts">
  import { onMount } from 'svelte'
  import { page } from '$app/state'
  import {
    deleteOperation,
    getOperation,
    getOperationFilters,
    listOperations,
    listUpcomingOperations,
    updateOperation,
    type OperationFilter,
    type OperationSummary,
  } from './operationsApi'
  import { listFields, type FieldSummary } from './fieldsApi'
  import { authStore } from './authStore.svelte'
  import NewOperationDialog from './forms/NewOperationDialog.svelte'

  const SLOT_HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]

  function startOfWeek(d: Date): Date {
    const r = new Date(d)
    r.setHours(0, 0, 0, 0)
    const day = r.getDay()
    const offset = day === 0 ? -6 : 1 - day
    r.setDate(r.getDate() + offset)
    return r
  }

  function fmtDayLabel(d: Date): string {
    return new Intl.DateTimeFormat('hu-HU', {
      month: 'short',
      day: 'numeric',
    }).format(d)
  }

  function fmtRangeLabel(from: Date, to: Date): string {
    const f = new Intl.DateTimeFormat('hu-HU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    return `${f.format(from)} – ${f.format(to)}`
  }

  let weekStart = $state(startOfWeek(new Date()))
  const weekEnd = $derived.by(() => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + 6)
    d.setHours(23, 59, 59, 999)
    return d
  })

  const days = $derived.by(() => {
    const out: { date: Date; label: string }[] = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(weekStart.getDate() + i)
      out.push({ date: d, label: fmtDayLabel(d) })
    }
    return out
  })

  let ops = $state<OperationSummary[]>([])
  let filters = $state<OperationFilter[]>([])
  let upcoming = $state<OperationSummary[]>([])
  let fields = $state<FieldSummary[]>([])
  let filterOn = $state<Record<string, boolean>>({})
  let detail = $state<OperationSummary | null>(null)
  let statusNoteDraft = $state('')
  let statusNoteSaving = $state(false)
  let dialogOpen = $state(false)
  let loading = $state(true)
  let err = $state<string | null>(null)

  const isWorker = $derived(authStore.user?.role === 'worker')
  const highlightId = $derived(page.url.searchParams.get('highlight'))

  async function refresh(): Promise<void> {
    loading = true
    err = null
    try {
      const fromIso = weekStart.toISOString()
      const toIso = weekEnd.toISOString()
      const [o, f, u, fs] = await Promise.all([
        listOperations({ from: fromIso, to: toIso }),
        getOperationFilters({ from: fromIso, to: toIso }),
        listUpcomingOperations(3),
        listFields(),
      ])
      ops = o
      filters = f
      upcoming = u
      fields = fs
      const nextOn: Record<string, boolean> = { ...filterOn }
      for (const row of f) {
        if (nextOn[row.key] === undefined) nextOn[row.key] = true
      }
      filterOn = nextOn
    } catch (e) {
      err = (e as Error).message
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void refresh()
  })

  $effect(() => {
    if (detail) {
      statusNoteDraft = detail.statusNote ?? ''
    }
  })

  $effect(() => {
    const id = highlightId
    if (!id || loading) return
    if (detail?.id === id) return
    const found = ops.find((o) => o.id === id) ?? upcoming.find((o) => o.id === id)
    if (found) {
      detail = found
      return
    }
    void getOperation(id)
      .then((op) => {
        if (highlightId === id) detail = op
      })
      .catch(() => {
        /* ignore invalid highlight */
      })
  })

  function shiftWeek(deltaDays: number): void {
    const next = new Date(weekStart)
    next.setDate(weekStart.getDate() + deltaDays)
    weekStart = startOfWeek(next)
    void refresh()
  }

  function typeColor(t: string): string {
    const fromApi = filters.find((f) => f.key === t)?.color
    if (fromApi) return fromApi
    const m: Record<string, string> = {
      sowing: '#3182ce',
      fertilizing: '#38a169',
      irrigation: '#319795',
      harvesting: '#805ad5',
      pesticide: '#dd6b20',
    }
    return m[t] ?? '#718096'
  }

  /** Compute (dayIdx, startCol, endCol) within the visible week + slot grid. Returns null if out of view. */
  function placeOp(op: OperationSummary): {
    dayIdx: number
    startCol: number
    endCol: number
  } | null {
    const start = new Date(op.startAt)
    const end = new Date(op.endAt)
    if (end < weekStart || start > weekEnd) return null
    const dayIdx = Math.max(
      0,
      Math.min(
        6,
        Math.floor((start.getTime() - weekStart.getTime()) / 86_400_000),
      ),
    )
    const sH = start.getHours() + start.getMinutes() / 60
    const eH = end.getHours() + end.getMinutes() / 60
    const first = SLOT_HOURS[0]!
    const last = SLOT_HOURS[SLOT_HOURS.length - 1]!
    const sCol = Math.max(1, Math.round(sH - first) + 1)
    const eCol = Math.max(sCol, Math.min(SLOT_HOURS.length, Math.round(eH - first) + 1))
    if (eCol < 1 || sCol > SLOT_HOURS.length) return null
    return { dayIdx, startCol: sCol, endCol: eCol }
  }

  function isTypeVisible(t: string): boolean {
    return (filterOn[t] ?? true) !== false
  }

  function fmtOpDate(iso: string): string {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('hu-HU', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  }

  async function onDeleteDetail(): Promise<void> {
    if (!detail || isWorker) return
    if (!confirm(`Törlöd: „${detail.title}”?`)) return
    try {
      await deleteOperation(detail.id)
      detail = null
      await refresh()
    } catch (e) {
      err = (e as Error).message
    }
  }

  async function onSaveStatusNote(): Promise<void> {
    if (!detail || statusNoteSaving) return
    statusNoteSaving = true
    err = null
    try {
      const updated = await updateOperation(detail.id, {
        statusNote: statusNoteDraft.trim() || undefined,
      })
      detail = updated
      ops = ops.map((o) => (o.id === updated.id ? updated : o))
      upcoming = upcoming.map((o) => (o.id === updated.id ? updated : o))
    } catch (e) {
      err = (e as Error).message
    } finally {
      statusNoteSaving = false
    }
  }
</script>

<div class="op">
  {#if err}
    <p class="op-err" role="alert">{err}</p>
  {/if}
  <div class="op-layout">
    <aside class="op-filters" aria-label="Szűrők">
      <h2 class="op-f-h">Művelet típus</h2>
      {#each filters as f (f.key)}
        <label class="op-f-row">
          <input
            type="checkbox"
            checked={filterOn[f.key]}
            onchange={(e) => {
              filterOn = { ...filterOn, [f.key]: e.currentTarget.checked }
            }}
          />
          <span class="op-f-ico" style="color:{f.color}">■</span>
          <span class="op-f-lbl">{f.label}</span>
          <span class="op-f-count">{f.count}</span>
        </label>
      {/each}
    </aside>

    <div class="op-center">
      <header class="op-cal-head">
        <div>
          <h1 class="op-h1">Művelet naptár</h1>
          <p class="op-range">{fmtRangeLabel(weekStart, weekEnd)}</p>
        </div>
        <div class="op-week-nav">
          <button type="button" class="op-week-btn" onclick={() => shiftWeek(-7)}>← Előző</button>
          <button type="button" class="op-week-btn" onclick={() => shiftWeek(7)}>Köv. →</button>
        </div>
        {#if !isWorker}
          <button type="button" class="op-new" onclick={() => (dialogOpen = true)}>+ Új művelet</button>
        {/if}
      </header>

      <div class="op-grid-wrap">
        <div class="op-cal">
          <div class="op-cal-head-row">
            <div class="op-cal-corner"></div>
            {#each SLOT_HOURS as h (h)}
              <div class="op-cal-hour">{h}:00</div>
            {/each}
          </div>
          {#each days as day, di (day.date.toISOString())}
            <div class="op-cal-day">
              <div class="op-cal-day-label">{day.label}</div>
              <div class="op-cal-track" style="--cols: {SLOT_HOURS.length}">
                {#each SLOT_HOURS as _h (_h)}
                  <div class="op-cal-cell"></div>
                {/each}
                {#each ops as ev (ev.id)}
                  {@const place = placeOp(ev)}
                  {#if place && place.dayIdx === di && isTypeVisible(ev.type)}
                    <button
                      type="button"
                      class="op-block"
                      style="--c:{typeColor(ev.type)};grid-column:{place.startCol} / {place.endCol + 1};grid-row:1"
                      onclick={() => (detail = ev)}
                    >
                      <span class="op-block-t">
                        {ev.typeLabel}{ev.fieldName ? ` — ${ev.fieldName}` : ''}
                      </span>
                      {#if ev.machinery}
                        <span class="op-block-s">{ev.machinery}</span>
                      {/if}
                      {#if ev.statusNote}
                        <span class="op-block-st">{ev.statusNote}</span>
                      {/if}
                    </button>
                  {/if}
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>

      {#if !loading && ops.length === 0}
        <p class="op-empty">
          Ezen a héten nincs művelet. Hozz létre egyet a <strong>+ Új művelet</strong> gombbal.
        </p>
      {/if}
    </div>

    <aside class="op-up">
      <h2 class="op-f-h">Következő műveletek</h2>
      {#if upcoming.length === 0}
        <p class="op-empty-line">Nincs ütemezett művelet.</p>
      {:else}
        <ol class="op-up-list">
          {#each upcoming as u, i (u.id)}
            <li class="op-up-item">
              <span class="op-up-n">{i + 1}</span>
              <div>
                <p class="op-up-t">{u.title}</p>
                <p class="op-up-m">{fmtOpDate(u.startAt)}</p>
                {#if u.priority}
                  <p class="op-up-p" data-p={u.priority}>
                    {#if u.priority === 'high'}🔴 Magas{/if}
                    {#if u.priority === 'med'}🟠 Normál{/if}
                    {#if u.priority === 'low'}🟢 Alacsony{/if}
                  </p>
                {/if}
              </div>
            </li>
          {/each}
        </ol>
      {/if}
    </aside>
  </div>

  {#if detail}
    <div
      class="op-modal-back"
      role="presentation"
      onclick={(e) => e.target === e.currentTarget && (detail = null)}
    >
      <div class="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-detail-title">
        <header class="op-modal-h">
          <h2 id="op-detail-title" class="op-modal-title">Művelet részletei</h2>
          <button type="button" class="op-x" onclick={() => (detail = null)} aria-label="Bezárás">×</button>
        </header>
        <div class="op-modal-body">
          <div class="op-mod-hero">
            <span class="op-mod-ico" style="background:{typeColor(detail.type)}22;color:{typeColor(detail.type)}"
              >⏱</span
            >
            <div>
              <p class="op-mod-t">{detail.title}</p>
              <p class="op-mod-d">{fmtOpDate(detail.startAt)} – {fmtOpDate(detail.endAt)}</p>
            </div>
          </div>
          <div class="op-mod-grid">
            <div>
              <h3 class="op-mod-sec">Erőforrások</h3>
              <ul class="op-mod-ul">
                <li>Típus: <strong>{detail.typeLabel}</strong></li>
                {#if detail.fieldName}
                  <li>Terület: <strong>{detail.fieldName}</strong></li>
                {/if}
                {#if detail.machinery}
                  <li>Gép: <strong>{detail.machinery}</strong></li>
                {/if}
                {#if detail.crop}
                  <li>Növény: <strong>{detail.crop}</strong></li>
                {/if}
              </ul>
            </div>
            <div>
              <h3 class="op-mod-sec">Státusz</h3>
              <ul class="op-mod-ul">
                {#if detail.priority}
                  <li>Prioritás: <strong>{detail.priority}</strong></li>
                {/if}
                {#if isWorker}
                  <li>
                    <label class="op-status-label" for="op-status-note">Megjegyzés</label>
                    <textarea
                      id="op-status-note"
                      class="op-status-ta"
                      rows="3"
                      bind:value={statusNoteDraft}
                      placeholder="Állapot, megfigyelés…"
                    ></textarea>
                    <button
                      type="button"
                      class="op-status-save"
                      onclick={() => void onSaveStatusNote()}
                      disabled={statusNoteSaving}
                    >
                      {statusNoteSaving ? 'Mentés…' : 'Megjegyzés mentése'}
                    </button>
                  </li>
                {:else if detail.statusNote}
                  <li>{detail.statusNote}</li>
                {:else}
                  <li class="op-muted">— nincs megjegyzés —</li>
                {/if}
              </ul>
            </div>
          </div>
          <div class="op-modal-actions">
            {#if !isWorker}
              <button type="button" class="op-del" onclick={onDeleteDetail}>Törlés</button>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>

<NewOperationDialog
  open={dialogOpen}
  onClose={() => (dialogOpen = false)}
  fields={fields}
  onCreated={() => void refresh()}
/>

<style>
  .op {
    max-width: 88rem;
    margin: 0 auto;
  }

  .op-err {
    margin: 0 0 0.85rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .op-layout {
    display: grid;
    grid-template-columns: 14rem 1fr 15rem;
    gap: 1rem;
    align-items: start;
  }

  @media (max-width: 1100px) {
    .op-layout {
      grid-template-columns: 1fr;
    }
  }

  .op-filters,
  .op-up {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1rem;
  }

  .op-f-h {
    margin: 0 0 0.75rem;
    font-size: 0.68rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #718096;
  }

  .op-f-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.82rem;
    margin-bottom: 0.45rem;
    cursor: pointer;
    color: #2d3748;
  }

  .op-f-ico {
    font-size: 0.65rem;
    line-height: 1;
  }

  .op-f-lbl {
    flex: 1;
  }

  .op-f-count {
    font-weight: 700;
    color: #718096;
    font-size: 0.75rem;
  }

  .op-center {
    min-width: 0;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1rem 1rem 1.25rem;
  }

  .op-cal-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    justify-content: space-between;
    margin-bottom: 1rem;
  }

  .op-h1 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 800;
  }

  .op-range {
    margin: 0.15rem 0 0;
    font-size: 0.82rem;
    color: #718096;
  }

  .op-week-nav {
    display: flex;
    gap: 0.35rem;
  }

  .op-week-btn {
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.4rem 0.65rem;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #4a5568;
    border-radius: 8px;
    cursor: pointer;
  }

  .op-week-btn:hover {
    border-color: #cbd5e0;
  }

  .op-new {
    font: inherit;
    font-weight: 700;
    font-size: 0.82rem;
    padding: 0.5rem 1rem;
    border: none;
    border-radius: 8px;
    background: #38a169;
    color: #fff;
    cursor: pointer;
  }

  .op-grid-wrap {
    overflow-x: auto;
  }

  .op-cal {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 720px;
  }

  .op-cal-head-row {
    display: grid;
    grid-template-columns: 5rem repeat(13, minmax(2.6rem, 1fr));
    gap: 1px;
    align-items: stretch;
  }

  .op-cal-corner {
    border-radius: 6px 0 0 6px;
  }

  .op-cal-hour {
    background: #edf2f7;
    font-size: 0.65rem;
    font-weight: 700;
    color: #4a5568;
    text-align: center;
    padding: 0.4rem 0.2rem;
  }

  .op-cal-hour:last-child {
    border-radius: 0 6px 6px 0;
  }

  .op-cal-day {
    display: grid;
    grid-template-columns: 5rem 1fr;
    gap: 0.35rem;
    align-items: stretch;
  }

  .op-cal-day-label {
    font-size: 0.75rem;
    font-weight: 800;
    color: #1a202c;
    padding: 0.5rem 0.35rem;
    background: #f7fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    display: flex;
    align-items: center;
  }

  .op-cal-track {
    display: grid;
    grid-template-columns: repeat(var(--cols, 13), minmax(2.6rem, 1fr));
    grid-template-rows: minmax(2.85rem, auto);
    gap: 1px;
    background: #e2e8f0;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    position: relative;
  }

  .op-cal-cell {
    background: #fff;
    grid-row: 1;
  }

  .op-block {
    grid-row: 1;
    z-index: 1;
    align-self: stretch;
    margin: 2px;
    border: none;
    border-radius: 6px;
    padding: 0.35rem 0.45rem;
    text-align: left;
    cursor: pointer;
    font: inherit;
    color: #1a202c;
    background: color-mix(in srgb, var(--c) 28%, white);
    border-left: 3px solid var(--c);
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-height: 2.5rem;
  }

  .op-block:hover {
    filter: brightness(0.97);
  }

  .op-block-t {
    font-size: 0.72rem;
    font-weight: 700;
  }

  .op-block-s {
    font-size: 0.65rem;
    color: #4a5568;
  }

  .op-block-st {
    font-size: 0.62rem;
    font-weight: 600;
    color: #805ad5;
  }

  .op-empty {
    margin: 1rem 0 0;
    padding: 1rem;
    text-align: center;
    background: #f7fafc;
    border: 1px dashed #cbd5e0;
    border-radius: 10px;
    color: #4a5568;
    font-size: 0.88rem;
  }

  .op-empty-line {
    margin: 0;
    font-size: 0.85rem;
    color: #718096;
  }

  .op-up-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .op-up-item {
    display: flex;
    gap: 0.65rem;
    padding: 0.65rem 0;
    border-bottom: 1px solid #edf2f7;
  }

  .op-up-item:last-child {
    border-bottom: none;
  }

  .op-up-n {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 6px;
    background: #edf2f7;
    font-size: 0.75rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .op-up-t {
    margin: 0;
    font-size: 0.85rem;
    font-weight: 700;
  }

  .op-up-m {
    margin: 0.2rem 0 0;
    font-size: 0.72rem;
    color: #718096;
  }

  .op-up-p {
    margin: 0.25rem 0 0;
    font-size: 0.78rem;
  }

  .op-modal-back {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    z-index: 2000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }

  .op-modal {
    background: #fff;
    border-radius: 14px;
    max-width: 32rem;
    width: 100%;
    max-height: 90vh;
    overflow: auto;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
  }

  .op-modal-h {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.15rem;
    border-bottom: 1px solid #e2e8f0;
  }

  .op-modal-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 800;
  }

  .op-x {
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

  .op-modal-body {
    padding: 1.1rem 1.15rem 1.25rem;
  }

  .op-mod-hero {
    display: flex;
    gap: 1rem;
    align-items: center;
    margin-bottom: 1rem;
  }

  .op-mod-ico {
    width: 3rem;
    height: 3rem;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.25rem;
  }

  .op-mod-t {
    margin: 0;
    font-weight: 800;
    font-size: 1rem;
  }

  .op-mod-d {
    margin: 0.2rem 0 0;
    font-size: 0.82rem;
    color: #718096;
  }

  .op-mod-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  @media (max-width: 520px) {
    .op-mod-grid {
      grid-template-columns: 1fr;
    }
  }

  .op-mod-sec {
    margin: 0 0 0.35rem;
    font-size: 0.68rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #718096;
  }

  .op-mod-ul {
    margin: 0;
    padding-left: 1rem;
    font-size: 0.85rem;
    color: #2d3748;
    line-height: 1.5;
  }

  .op-muted {
    color: #a0aec0;
    list-style: none;
    padding-left: 0;
  }

  .op-modal-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 0.85rem;
  }

  .op-del {
    font: inherit;
    font-size: 0.85rem;
    font-weight: 700;
    padding: 0.5rem 1rem;
    border: 1px solid #fed7d7;
    border-radius: 8px;
    background: #fff5f5;
    color: #c53030;
    cursor: pointer;
  }

  .op-del:hover {
    background: #fff;
  }

  .op-status-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: #4a5568;
    margin-bottom: 0.35rem;
  }

  .op-status-ta {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    font-size: 0.85rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid #cbd5e0;
    border-radius: 8px;
    resize: vertical;
    min-height: 4.5rem;
  }

  .op-status-save {
    margin-top: 0.45rem;
    font: inherit;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 0.4rem 0.75rem;
    border: 1px solid #c6f6d5;
    border-radius: 8px;
    background: #f0fff4;
    color: #276749;
    cursor: pointer;
  }

  .op-status-save:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
</style>
