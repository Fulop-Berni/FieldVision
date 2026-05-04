<script lang="ts">
  import {
    CALENDAR_OPS,
    OPERATION_FILTERS,
    UPCOMING_OPS,
    type CalendarOp,
  } from './demoData'

  const slotLabels = ['6:00', '7:00', '8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00']
  const days = ['Okt 23', 'Okt 24', 'Okt 25', 'Okt 26', 'Okt 27', 'Okt 28', 'Okt 29']

  let filterOn = $state(
    Object.fromEntries(
      OPERATION_FILTERS.map((f) => [
        f.key,
        f.key === 'sowing' || f.key === 'irrigation' || f.key === 'harvesting',
      ]),
    ) as Record<CalendarOp['type'], boolean>,
  )

  function typeColor(t: CalendarOp['type']): string {
    const m: Record<CalendarOp['type'], string> = {
      sowing: '#3182ce',
      fertilizing: '#38a169',
      irrigation: '#319795',
      harvesting: '#805ad5',
      pesticide: '#dd6b20',
    }
    return m[t]
  }

  let detail = $state<CalendarOp | null>(null)

  function isTypeVisible(op: CalendarOp): boolean {
    return filterOn[op.type] !== false
  }
</script>

<div class="op">
  <div class="op-layout">
    <aside class="op-filters" aria-label="Szűrők">
      <h2 class="op-f-h">Művelet típus</h2>
      {#each OPERATION_FILTERS as f (f.key)}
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
          <p class="op-range">2023. okt. 23. – okt. 29.</p>
        </div>
        <div class="op-seg">
          <button type="button" class="op-seg-btn op-seg-btn--on">Naptár</button>
          <button type="button" class="op-seg-btn" disabled>Lista</button>
          <button type="button" class="op-seg-btn" disabled>Gantt</button>
        </div>
        <button type="button" class="op-new">+ Új művelet</button>
      </header>

      <div class="op-grid-wrap">
        <div class="op-cal">
          <div class="op-cal-head-row">
            <div class="op-cal-corner"></div>
            {#each slotLabels as h (h)}
              <div class="op-cal-hour">{h}</div>
            {/each}
          </div>
          {#each days as day, di (day)}
            <div class="op-cal-day">
              <div class="op-cal-day-label">{day}</div>
              <div class="op-cal-track">
                {#each slotLabels as __ (__)}
                  <div class="op-cal-cell"></div>
                {/each}
                {#each CALENDAR_OPS.filter((o) => o.dayIndex === di && isTypeVisible(o)) as ev (ev.id)}
                  <button
                    type="button"
                    class="op-block"
                    style="--c:{typeColor(ev.type)};grid-column:{ev.startCol} / {ev.endCol + 1};grid-row:1"
                    onclick={() => (detail = ev)}
                  >
                    <span class="op-block-t">{ev.typeLabel} — {ev.fieldId}</span>
                    <span class="op-block-s">{ev.machinery}</span>
                    {#if ev.statusNote}
                      <span class="op-block-st">{ev.statusNote}</span>
                    {/if}
                  </button>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <aside class="op-up">
      <h2 class="op-f-h">Következő műveletek</h2>
      <ol class="op-up-list">
        {#each UPCOMING_OPS as u, i (i)}
          <li class="op-up-item">
            <span class="op-up-n">{i + 1}</span>
            <div>
              <p class="op-up-t">{u.title}</p>
              <p class="op-up-m">{u.meta}</p>
              <p class="op-up-p" data-p={u.priority}>
                {#if u.priority === 'high'}🔴{/if}
                {#if u.priority === 'med'}🟠{/if}
                {#if u.priority === 'low'}🟢{/if}
              </p>
            </div>
          </li>
        {/each}
      </ol>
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
              <p class="op-mod-d">2023. okt. {23 + detail.dayIndex}. · időpont (demo)</p>
            </div>
          </div>
          <div class="op-mod-grid">
            <div>
              <h3 class="op-mod-sec">Erőforrások</h3>
              <ul class="op-mod-ul">
                <li>Kezelő: <strong>Mike Davies</strong></li>
                <li>Gép: <strong>{detail.machinery}</strong></li>
                <li>Forrás: <strong>Tározó A</strong></li>
              </ul>
            </div>
            <div>
              <h3 class="op-mod-sec">Anyagok</h3>
              <ul class="op-mod-ul">
                <li>Víz: <strong>15 000 l</strong> (példa)</li>
              </ul>
            </div>
          </div>
          <div class="op-steps">
            <span>Tervezett</span>
            <span class="op-steps-on">Folyamatban</span>
            <span>Kész</span>
          </div>
          <label class="op-notes-l">
            Megjegyzés
            <textarea readonly rows="3" class="op-notes">Ellenőrizd a talajnedvességet. Szivattyú üzem optimalizálása.</textarea>
          </label>
          <div class="op-att">
            <span class="op-att-f">📄 Talaj_C02.pdf</span>
            <span class="op-att-f">📊 Gép_napló.xlsx</span>
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .op {
    max-width: 88rem;
    margin: 0 auto;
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

  .op-filters {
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

  .op-seg {
    display: flex;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
  }

  .op-seg-btn {
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.4rem 0.65rem;
    border: none;
    background: #fff;
    color: #4a5568;
    cursor: pointer;
  }

  .op-seg-btn + .op-seg-btn {
    border-left: 1px solid #e2e8f0;
  }

  .op-seg-btn--on {
    background: #edf2f7;
    color: #1a202c;
  }

  .op-seg-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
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
    min-width: 620px;
  }

  .op-cal-head-row {
    display: grid;
    grid-template-columns: 5rem repeat(9, minmax(3.2rem, 1fr));
    gap: 1px;
    align-items: stretch;
  }

  .op-cal-corner {
    border-radius: 6px 0 0 6px;
  }

  .op-cal-hour {
    background: #edf2f7;
    font-size: 0.68rem;
    font-weight: 700;
    color: #4a5568;
    text-align: center;
    padding: 0.4rem 0.2rem;
    border-radius: 0;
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
    grid-template-columns: repeat(9, minmax(3.2rem, 1fr));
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

  .op-up {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1rem;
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
    font-size: 0.8rem;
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

  .op-steps {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
    font-size: 0.75rem;
  }

  .op-steps span {
    padding: 0.35rem 0.55rem;
    border-radius: 999px;
    background: #f7fafc;
    color: #718096;
  }

  .op-steps-on {
    background: #3182ce !important;
    color: #fff !important;
    font-weight: 700;
  }

  .op-notes-l {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: #718096;
  }

  .op-notes {
    font: inherit;
    padding: 0.55rem 0.65rem;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    resize: vertical;
  }

  .op-att {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .op-att-f {
    font-size: 0.8rem;
    padding: 0.35rem 0.55rem;
    background: #f7fafc;
    border-radius: 6px;
    color: #2b6cb0;
    font-weight: 600;
  }
</style>
