<script lang="ts">
  import { onMount } from 'svelte'
  import { CROP_STYLE, type CropKey } from './demoData'
  import { listActivity, type ActivityItem } from './activityApi'
  import { getDashboardStats, type DashboardStats } from './dashboardApi'
  import { listFields, type FieldSummary } from './fieldsApi'
  import { authStore } from './authStore.svelte'
  import {
    DEFAULT_WEATHER_LAT,
    DEFAULT_WEATHER_LNG,
    getCurrentWeather,
    getForecast,
    type CurrentWeather,
    type ForecastDay,
  } from './weatherApi'

  let stats = $state<DashboardStats | null>(null)
  let fields = $state<FieldSummary[]>([])
  let activity = $state<ActivityItem[]>([])
  let weather = $state<CurrentWeather | null>(null)
  let forecast = $state<ForecastDay[]>([])
  let weatherErr = $state<string | null>(null)
  let dataErr = $state<string | null>(null)
  let loading = $state(true)

  function fmtRelative(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    const diffMs = Date.now() - d.getTime()
    const min = Math.round(diffMs / 60_000)
    if (min < 1) return 'most'
    if (min < 60) return `${min} perce`
    const h = Math.round(min / 60)
    if (h < 48) return `${h} órája`
    const days = Math.round(h / 24)
    return `${days} napja`
  }

  function todayHu(): string {
    const f = new Intl.DateTimeFormat('hu-HU', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    const t = new Intl.DateTimeFormat('hu-HU', {
      hour: '2-digit',
      minute: '2-digit',
    })
    const now = new Date()
    return `${f.format(now)} · utolsó frissítés: ${t.format(now)}`
  }

  async function loadCore(): Promise<void> {
    dataErr = null
    try {
      const [s, f, a] = await Promise.all([
        getDashboardStats(),
        listFields(),
        listActivity(5),
      ])
      stats = s
      fields = f
      activity = a
    } catch (e) {
      dataErr = (e as Error).message
    }
  }

  async function loadWeather(): Promise<void> {
    weatherErr = null
    try {
      const [now, fc] = await Promise.all([
        getCurrentWeather(
          authStore.user?.placeLat ?? DEFAULT_WEATHER_LAT,
          authStore.user?.placeLng ?? DEFAULT_WEATHER_LNG,
        ),
        getForecast(
          authStore.user?.placeLat ?? DEFAULT_WEATHER_LAT,
          authStore.user?.placeLng ?? DEFAULT_WEATHER_LNG,
          5,
        ),
      ])
      weather = now
      forecast = fc
    } catch (e) {
      weatherErr = (e as Error).message
    }
  }

  onMount(() => {
    void (async () => {
      await Promise.all([loadCore(), loadWeather()])
      loading = false
    })()
  })

  function cropStyleFor(key: string) {
    return CROP_STYLE[key as CropKey] ?? null
  }

  const totalSizeHa = $derived(
    fields.reduce((acc, f) => acc + (Number.isFinite(f.sizeHa) ? f.sizeHa : 0), 0),
  )

  const statCards = $derived([
    {
      key: 'fields',
      label: 'Összes terület',
      value: stats ? String(stats.fieldsCount) : '0',
      sub: `${totalSizeHa.toFixed(1)} ha`,
      icon: '📍',
      tone: 'green',
    },
    {
      key: 'machinery',
      label: 'Aktív gépek',
      value: stats ? String(stats.equipmentCount) : '0',
      sub: stats ? `${stats.equipmentInUse} használatban` : '—',
      icon: '🚜',
      tone: 'green',
    },
    {
      key: 'ops',
      label: 'Függő műveletek',
      value: stats ? String(stats.activeOperationsCount) : '0',
      sub: stats ? `${stats.upcomingHigh} sürgős` : '—',
      icon: '📋',
      tone: stats && stats.upcomingHigh > 0 ? 'red' : 'green',
    },
    {
      key: 'yield',
      label: 'Becsült éves hozam',
      value: stats ? `${stats.totalYieldT.toLocaleString('hu-HU')} t` : '0 t',
      sub: stats && stats.totalYieldT > 0 ? 'becslés a területek alapján' : 'add meg a hozamot a területeknél',
      icon: '🌾',
      tone: 'amber',
    },
  ])
</script>

<section class="db" aria-label="Irányítópult">
  <header class="db-hello">
    <div>
      <h1 class="db-title">Üdv újra, {authStore.user?.name ?? '—'}.</h1>
      <p class="db-sub">{todayHu()}</p>
    </div>
  </header>

  {#if dataErr}
    <p class="db-err" role="alert">Adatok betöltése sikertelen: {dataErr}</p>
  {/if}

  <div class="db-stats">
    {#each statCards as s (s.key)}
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
      <div class="db-map-preview" role="img" aria-label="Területek borító">
        <div class="db-map-preview-inner">
          {#if fields.length === 0 && !loading}
            <div class="db-empty">
              <p>Még nincs terület rögzítve.</p>
              <a class="db-empty-cta" href="/fields">Új terület felvétele →</a>
            </div>
          {/if}
          {#each fields.slice(0, 5) as f, i (f.id)}
            <a
              class="db-parcel"
              href="/fields/{f.id}"
              style="
                --p:{20 + i * 9}%;
                --q:{15 + (i % 3) * 22}%;
                --w:{18 + (i % 2) * 8}%;
                --h:{12 + (i % 3) * 5}%;
                --fill:{cropStyleFor(f.cropKey)?.fill ?? 'rgba(140,145,155,0.4)'};
                --stroke:{cropStyleFor(f.cropKey)?.stroke ?? '#6b7280'};
              "
            >
              <span class="db-parcel-tag">{f.name}</span>
            </a>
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
        {#if activity.length === 0}
          <p class="db-empty-line">Még nincs tevékenység rögzítve.</p>
        {:else}
          <ul class="db-feed">
            {#each activity as ev (ev.id)}
              <li class="db-feed-item">
                <span class="db-feed-dot"></span>
                <div>
                  <p class="db-feed-k">{ev.title}</p>
                  <p class="db-feed-t">{ev.text}</p>
                  <p class="db-feed-w">{fmtRelative(ev.happenedAt)}</p>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      </article>

      <article class="db-widget db-weather">
        {#if weatherErr}
          <p class="db-empty-line">Időjárás nem érhető el: {weatherErr}</p>
        {:else if !weather}
          <p class="db-empty-line">Időjárás betöltése…</p>
        {:else}
          <div class="db-weather-now">
            <span class="db-w-emoji" aria-hidden="true">{weather.icon}</span>
            <div>
              <p class="db-w-label">{weather.label}</p>
              <p class="db-w-temp">{weather.tempC}°C</p>
              <p class="db-w-meta">Szél {weather.wind} · Páratartalom {weather.humidity}</p>
            </div>
          </div>
          <div class="db-forecast">
            {#each forecast as d, i (d.day + i)}
              <div class="db-fc-day">
                <span class="db-fc-d">{d.day}</span>
                <span class="db-fc-i">{d.icon}</span>
                <span class="db-fc-t">{d.hi}° / {d.lo}°</span>
                <span class="db-fc-w">{d.w}</span>
              </div>
            {/each}
          </div>
        {/if}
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

  .db-err {
    margin: 0 0 1rem;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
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

  .db-empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #fff;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    gap: 0.5rem;
    text-align: center;
    padding: 1rem;
  }

  .db-empty-cta {
    color: #fff;
    text-decoration: underline;
    font-weight: 700;
  }

  .db-empty-line {
    margin: 0;
    font-size: 0.85rem;
    color: #718096;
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
    text-decoration: none;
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
