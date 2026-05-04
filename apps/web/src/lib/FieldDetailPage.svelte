<script lang="ts">
  import { FIELD_DETAIL_A01 } from './demoData'

  let { fieldId = 'A-01' }: { fieldId?: string } = $props()

  const d = FIELD_DETAIL_A01
</script>

<div class="fd">
  <header class="fd-topbar">
    <div class="fd-breadcrumb">
      <a href="/">Irányítópult</a>
      <span class="fd-bc-sep">›</span>
      <a href="/fields">Területek</a>
      <span class="fd-bc-sep">›</span>
      <span class="fd-bc-here">{fieldId}</span>
    </div>
    <div class="fd-head-row">
      <div class="fd-titles">
        <h1 class="fd-h1">Terület {d.name}</h1>
        <span class="fd-badge-ha">{d.sizeHa.toFixed(2)} ha</span>
      </div>
      <div class="fd-actions">
        <button type="button" class="fd-btn fd-btn--ghost">Szerkesztés</button>
        <button type="button" class="fd-btn fd-btn--ghost">Megosztás</button>
        <button type="button" class="fd-btn fd-btn--primary">+ Megjegyzés</button>
      </div>
    </div>
  </header>

  <div class="fd-grid">
    <article class="fd-card fd-card--map">
      <div class="fd-map-mock" role="img" aria-label="Terület a térképen">
        <span class="fd-map-label">{d.name}</span>
      </div>
      <div class="fd-map-tools">
        <span>+ −</span>
        <span>Térkép · Műhold</span>
      </div>
    </article>

    <article class="fd-card">
      <h2 class="fd-card-h">Terület áttekintés</h2>
      <dl class="fd-dl">
        <div><dt>Név</dt><dd>{d.name}</dd></div>
        <div><dt>Méret</dt><dd>{d.sizeHa} ha</dd></div>
        <div><dt>Növény</dt><dd>{d.crop}</dd></div>
        <div><dt>Státusz</dt><dd><span class="fd-pill">{d.status}</span></dd></div>
        <div><dt>Tulajdonos</dt><dd>{d.owner}</dd></div>
      </dl>
    </article>

    <article class="fd-card">
      <h2 class="fd-card-h">Növénytörténet</h2>
      <ul class="fd-timeline">
        {#each d.history as h, i (h.year)}
          <li class:fd-tl--first={i === 0}>
            <span class="fd-tl-dot" class:fd-tl-dot--on={i === 0}></span>
            <div>
              <p class="fd-tl-year">{h.year}</p>
              <p class="fd-tl-crop">{h.crop}</p>
              <p class="fd-tl-note">{h.note}</p>
            </div>
          </li>
        {/each}
      </ul>
    </article>

    <article class="fd-card">
      <h2 class="fd-card-h">Aktuális szezon</h2>
      <p class="fd-muted">{d.seasonTitle}</p>
      <dl class="fd-dl fd-dl--tight">
        <div><dt>Vetés</dt><dd>{d.planting}</dd></div>
        <div><dt>Várható aratás</dt><dd>{d.harvest}</dd></div>
        <div><dt>Hozam becslés</dt><dd>{d.yieldEst}</dd></div>
        <div><dt>Növekedés</dt><dd>{d.growth}</dd></div>
      </dl>
    </article>

    <article class="fd-card">
      <h2 class="fd-card-h">Talaj · környezet</h2>
      <dl class="fd-dl fd-dl--tight">
        <div><dt>Talaj</dt><dd>{d.soil}</dd></div>
        <div><dt>Utolsó minta</dt><dd>{d.lastSample}</dd></div>
        <div><dt>Időjárás</dt><dd>{d.weatherNote}</dd></div>
      </dl>
      <p class="fd-note">{d.soilNote}</p>
    </article>
  </div>

  <article class="fd-card fd-card--wide">
    <h2 class="fd-card-h">Művelet napló</h2>
    <div class="fd-table-wrap">
      <table class="fd-table">
        <thead>
          <tr>
            <th>Dátum</th>
            <th>Típus</th>
            <th>Gép</th>
            <th>Végző</th>
            <th>Megjegyzés</th>
          </tr>
        </thead>
        <tbody>
          {#each d.operations as row (row.date + row.type)}
            <tr>
              <td>{row.date}</td>
              <td>{row.type}</td>
              <td>{row.machine}</td>
              <td>{row.operator}</td>
              <td>{row.notes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="fd-table-actions">
      <button type="button" class="fd-btn fd-btn--primary">📅 Művelet ütemezése</button>
      <button type="button" class="fd-btn fd-btn--ghost">Jelentések</button>
      <button type="button" class="fd-btn fd-btn--ghost">Export</button>
    </div>
  </article>
</div>

<style>
  .fd {
    max-width: 72rem;
    margin: 0 auto;
  }

  .fd-topbar {
    background: linear-gradient(135deg, #2d6a4f 0%, #40916c 100%);
    color: #fff;
    border-radius: 12px;
    padding: 1rem 1.25rem 1.15rem;
    margin-bottom: 1.25rem;
    box-shadow: 0 4px 20px rgba(45, 106, 79, 0.25);
  }

  .fd-breadcrumb {
    font-size: 0.78rem;
    opacity: 0.9;
    margin-bottom: 0.65rem;
  }

  .fd-breadcrumb a {
    color: #fff;
    text-decoration: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  }

  .fd-breadcrumb a:hover {
    border-bottom-color: #fff;
  }

  .fd-bc-sep {
    margin: 0 0.35rem;
    opacity: 0.7;
  }

  .fd-bc-here {
    font-weight: 600;
  }

  .fd-head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .fd-titles {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .fd-h1 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .fd-badge-ha {
    font-size: 0.8rem;
    font-weight: 700;
    padding: 0.25rem 0.65rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    border: 1px solid rgba(255, 255, 255, 0.35);
  }

  .fd-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .fd-btn {
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.45rem 0.9rem;
    border-radius: 8px;
    cursor: pointer;
    border: 1px solid transparent;
  }

  .fd-btn--ghost {
    background: rgba(255, 255, 255, 0.15);
    color: #fff;
    border-color: rgba(255, 255, 255, 0.35);
  }

  .fd-btn--ghost:hover {
    background: rgba(255, 255, 255, 0.25);
  }

  .fd-btn--primary {
    background: #fff;
    color: #2d6a4f;
    border-color: #fff;
  }

  .fd-btn--primary:hover {
    filter: brightness(1.05);
  }

  .fd-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  @media (max-width: 1100px) {
    .fd-grid {
      grid-template-columns: 1fr 1fr;
    }
  }

  @media (max-width: 700px) {
    .fd-grid {
      grid-template-columns: 1fr;
    }
  }

  .fd-card {
    background: #fff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 1rem 1.1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .fd-card--map {
    grid-row: span 2;
    padding: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-height: 260px;
  }

  @media (max-width: 1100px) {
    .fd-card--map {
      grid-row: auto;
      grid-column: 1 / -1;
      min-height: 220px;
    }
  }

  .fd-map-mock {
    flex: 1;
    background:
      linear-gradient(to bottom, rgba(64, 145, 108, 0.2), rgba(0, 0, 0, 0.35)),
      url('/hero-field.png');
    background-size: cover;
    background-position: center;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    min-height: 200px;
  }

  .fd-map-mock::after {
    content: '';
    position: absolute;
    inset: 12%;
    border: 3px solid #48bb78;
    border-radius: 10px;
    pointer-events: none;
  }

  .fd-map-label {
    position: relative;
    z-index: 1;
    font-weight: 800;
    color: #fff;
    font-size: 1rem;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  }

  .fd-map-tools {
    display: flex;
    justify-content: space-between;
    font-size: 0.72rem;
    color: #6b7280;
    padding: 0.45rem 0.75rem;
    border-top: 1px solid #e5e7eb;
    background: #f9fafb;
  }

  .fd-card-h {
    margin: 0 0 0.75rem;
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: #374151;
  }

  .fd-dl {
    margin: 0;
    display: grid;
    gap: 0.55rem;
  }

  .fd-dl--tight {
    gap: 0.45rem;
  }

  .fd-dl dt {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    color: #9ca3af;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .fd-dl dd {
    margin: 0.1rem 0 0;
    font-size: 0.9rem;
    color: #111827;
    font-weight: 600;
  }

  .fd-pill {
    display: inline-block;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: #d1fae5;
    color: #065f46;
    font-size: 0.78rem;
    font-weight: 700;
  }

  .fd-muted {
    margin: 0 0 0.65rem;
    font-size: 0.85rem;
    color: #6b7280;
  }

  .fd-timeline {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;
  }

  .fd-timeline::before {
    content: '';
    position: absolute;
    left: 0.3rem;
    top: 0.4rem;
    bottom: 0.4rem;
    width: 2px;
    background: #e5e7eb;
  }

  .fd-timeline li {
    position: relative;
    padding-left: 1.35rem;
    margin-bottom: 1rem;
  }

  .fd-tl-dot {
    position: absolute;
    left: 0;
    top: 0.35rem;
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
    background: #d1d5db;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px #e5e7eb;
  }

  .fd-tl-dot--on {
    background: #40916c;
  }

  .fd-tl-year {
    margin: 0;
    font-weight: 800;
    font-size: 0.95rem;
  }

  .fd-tl-crop {
    margin: 0.15rem 0 0;
    font-size: 0.88rem;
    color: #374151;
  }

  .fd-tl-note {
    margin: 0.1rem 0 0;
    font-size: 0.78rem;
    color: #9ca3af;
  }

  .fd-note {
    margin: 0.85rem 0 0;
    padding: 0.65rem 0.75rem;
    background: #f9fafb;
    border-radius: 8px;
    font-size: 0.85rem;
    color: #4b5563;
    border-left: 3px solid #40916c;
  }

  .fd-card--wide {
    margin-top: 0.25rem;
  }

  .fd-table-wrap {
    overflow-x: auto;
    margin: 0 -0.25rem;
  }

  .fd-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
  }

  .fd-table th,
  .fd-table td {
    text-align: left;
    padding: 0.55rem 0.65rem;
    border-bottom: 1px solid #e5e7eb;
  }

  .fd-table th {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    font-weight: 700;
  }

  .fd-table-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    justify-content: flex-end;
    margin-top: 1rem;
  }

  .fd-table-actions .fd-btn--primary {
    background: #40916c;
    color: #fff;
    border-color: #40916c;
  }

  .fd-table-actions .fd-btn--ghost {
    background: #fff;
    color: #374151;
    border-color: #d1d5db;
  }
</style>
