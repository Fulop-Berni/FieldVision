<script lang="ts">
  import {
    DASHBOARD_STATS,
    DEMO_FIELDS,
    CROP_STYLE,
    RECENT_ACTIVITY,
    WEATHER_FORECAST,
    WEATHER_NOW,
    DEMO_USER,
  } from './demoData'
</script>

<section class="db" aria-label="Irányítópult">
  <header class="db-hello">
    <div>
      <h1 class="db-title">Üdv újra, {DEMO_USER.name}.</h1>
      <p class="db-sub">
        Hétfő, 2024. október 28. · utolsó frissítés: 09:30
      </p>
    </div>
  </header>

  <div class="db-stats">
    {#each DASHBOARD_STATS as s (s.key)}
      <article class="db-stat db-stat--{s.tone}">
        <span class="db-stat-ico" aria-hidden="true">{s.icon}</span>
        <div class="db-stat-body">
          <p class="db-stat-label">{s.label}</p>
          <p class="db-stat-value">{s.value}</p>
          <p class="db-stat-sub">{s.sub}</p>
        </div>
      </article>
    {/each}
  </div>

  <div class="db-grid">
    <div class="db-map-card">
      <div class="db-map-head">
        <h2 class="db-card-title">Területek áttekintése</h2>
        <a class="db-link" href="/map">Térkép megnyitása →</a>
      </div>
      <div class="db-map-preview" role="img" aria-label="Demo térkép borító">
        <div class="db-map-preview-inner">
          {#each DEMO_FIELDS.slice(0, 5) as f, i (f.id)}
            <div
              class="db-parcel"
              style="
                --p:{20 + i * 9}%;
                --q:{15 + (i % 3) * 22}%;
                --w:{18 + (i % 2) * 8}%;
                --h:{12 + (i % 3) * 5}%;
                --fill:{CROP_STYLE[f.cropKey].fill};
                --stroke:{CROP_STYLE[f.cropKey].stroke};
              "
            >
              <span class="db-parcel-tag">{f.id}</span>
            </div>
          {/each}
        </div>
      </div>
      <div class="db-legend-inline">
        <span class="db-leg-title">Jelmagyarázat</span>
        {#each Object.entries(CROP_STYLE).slice(0, 4) as [k, v] (k)}
          <span class="db-leg-item"><i style="background:{v.stroke}"></i>{v.label}</span>
        {/each}
      </div>
    </div>

    <div class="db-col-right">
      <article class="db-widget">
        <h2 class="db-widget-title">Legutóbbi történések</h2>
        <ul class="db-feed">
          {#each RECENT_ACTIVITY as ev, i (i)}
            <li class="db-feed-item">
              <span class="db-feed-dot"></span>
              <div>
                <p class="db-feed-k">{ev.title}</p>
                <p class="db-feed-t">{ev.text}</p>
                <p class="db-feed-w">{ev.when}</p>
              </div>
            </li>
          {/each}
        </ul>
      </article>

      <article class="db-widget db-weather">
        <div class="db-weather-now">
          <span class="db-w-emoji" aria-hidden="true">☀️</span>
          <div>
            <p class="db-w-label">{WEATHER_NOW.label}</p>
            <p class="db-w-temp">{WEATHER_NOW.tempC}°C</p>
            <p class="db-w-meta">Szél {WEATHER_NOW.wind} · Páratartalom {WEATHER_NOW.humidity}</p>
          </div>
        </div>
        <div class="db-forecast">
          {#each WEATHER_FORECAST as d (d.day)}
            <div class="db-fc-day">
              <span class="db-fc-d">{d.day}</span>
              <span class="db-fc-i">{d.icon}</span>
              <span class="db-fc-t">{d.hi}° / {d.lo}°</span>
              <span class="db-fc-w">{d.w}</span>
            </div>
          {/each}
        </div>
      </article>
    </div>
  </div>
</section>

<style>
  .db {
    max-width: 72rem;
    margin: 0 auto;
  }

  .db-hello {
    margin-bottom: 1.25rem;
  }

  .db-title {
    margin: 0 0 0.35rem;
    font-size: clamp(1.35rem, 3vw, 1.65rem);
    font-weight: 700;
    color: #1a202c;
    letter-spacing: -0.02em;
  }

  .db-sub {
    margin: 0;
    font-size: 0.9rem;
    color: #718096;
  }

  .db-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  @media (max-width: 900px) {
    .db-stats {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  .db-stat {
    display: flex;
    gap: 0.75rem;
    padding: 1rem 1.1rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .db-stat--red .db-stat-value {
    color: #c53030;
  }

  .db-stat-ico {
    font-size: 1.5rem;
    line-height: 1;
  }

  .db-stat-label {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 600;
    color: #718096;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .db-stat-value {
    margin: 0.15rem 0 0;
    font-size: 1.45rem;
    font-weight: 800;
    color: #1a202c;
  }

  .db-stat-sub {
    margin: 0.1rem 0 0;
    font-size: 0.82rem;
    color: #4a5568;
  }

  .db-grid {
    display: grid;
    grid-template-columns: 1.2fr 0.8fr;
    gap: 1.25rem;
    align-items: start;
  }

  @media (max-width: 960px) {
    .db-grid {
      grid-template-columns: 1fr;
    }
  }

  .db-map-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    padding: 1rem 1.1rem 1.1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .db-map-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .db-card-title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1a202c;
  }

  .db-link {
    font-size: 0.85rem;
    font-weight: 600;
    color: #38a169;
    text-decoration: none;
  }

  .db-link:hover {
    text-decoration: underline;
  }

  .db-map-preview {
    border-radius: 12px;
    overflow: hidden;
    min-height: 280px;
    background:
      linear-gradient(135deg, rgba(45, 106, 79, 0.15), rgba(0, 0, 0, 0.35)),
      url('/hero-field.png');
    background-size: cover;
    background-position: center;
    position: relative;
  }

  .db-map-preview-inner {
    position: absolute;
    inset: 0;
  }

  .db-parcel {
    position: absolute;
    left: var(--p);
    top: var(--q);
    width: var(--w);
    height: var(--h);
    background: var(--fill);
    border: 2px solid var(--stroke);
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }

  .db-parcel-tag {
    font-size: 0.65rem;
    font-weight: 800;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  }

  .db-legend-inline {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 1rem;
    margin-top: 0.75rem;
    font-size: 0.78rem;
    color: #4a5568;
  }

  .db-leg-title {
    font-weight: 700;
    margin-right: 0.25rem;
  }

  .db-leg-item {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  .db-leg-item i {
    width: 0.65rem;
    height: 0.65rem;
    border-radius: 3px;
  }

  .db-col-right {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .db-widget {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    padding: 1rem 1.1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .db-widget-title {
    margin: 0 0 0.85rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: #1a202c;
  }

  .db-feed {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .db-feed-item {
    display: flex;
    gap: 0.65rem;
    padding: 0.5rem 0;
    border-left: 2px solid #e2e8f0;
    margin-left: 0.35rem;
    padding-left: 1rem;
    position: relative;
  }

  .db-feed-item:last-child {
    border-left-color: transparent;
  }

  .db-feed-dot {
    position: absolute;
    left: -0.42rem;
    top: 0.75rem;
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
    background: #48bb78;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px #e2e8f0;
  }

  .db-feed-k {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #718096;
  }

  .db-feed-t {
    margin: 0.2rem 0 0;
    font-size: 0.88rem;
    color: #1a202c;
  }

  .db-feed-w {
    margin: 0.25rem 0 0;
    font-size: 0.78rem;
    color: #a0aec0;
  }

  .db-weather-now {
    display: flex;
    gap: 1rem;
    align-items: center;
    margin-bottom: 1rem;
  }

  .db-w-emoji {
    font-size: 2.5rem;
    line-height: 1;
  }

  .db-w-label {
    margin: 0;
    font-size: 0.85rem;
    font-weight: 600;
    color: #4a5568;
  }

  .db-w-temp {
    margin: 0;
    font-size: 1.65rem;
    font-weight: 800;
    color: #1a202c;
  }

  .db-w-meta {
    margin: 0.2rem 0 0;
    font-size: 0.8rem;
    color: #718096;
  }

  .db-forecast {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.35rem;
  }

  @media (max-width: 600px) {
    .db-forecast {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }

  .db-fc-day {
    text-align: center;
    padding: 0.45rem 0.2rem;
    background: #f7fafc;
    border-radius: 8px;
    font-size: 0.68rem;
    color: #4a5568;
  }

  .db-fc-d {
    display: block;
    font-weight: 700;
    color: #1a202c;
  }

  .db-fc-i {
    display: block;
    font-size: 1rem;
    margin: 0.2rem 0;
  }

  .db-fc-t {
    display: block;
    font-weight: 600;
  }

  .db-fc-w {
    display: block;
    font-size: 0.62rem;
    margin-top: 0.15rem;
    opacity: 0.85;
  }
</style>
