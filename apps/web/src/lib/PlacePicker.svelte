<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import L from 'leaflet'
  import 'leaflet/dist/leaflet.css'
  import iconUrl from 'leaflet/dist/images/marker-icon.png'
  import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
  import shadowUrl from 'leaflet/dist/images/marker-shadow.png'
  import { reverseGeocode, searchPlaces, type PlaceMatch } from './geocodingApi'

  type Value = { label: string; lat: number; lng: number } | null

  type Props = {
    value: Value
    onChange: (next: Value) => void
    placeholder?: string
  }

  let { value, onChange, placeholder = 'Helység (pl. Istvánháza)' }: Props = $props()

  const ROMANIA_CENTER: [number, number] = [45.94, 24.97]

  const markerIcon = L.icon({
    iconUrl,
    iconRetinaUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  })

  let container: HTMLDivElement | undefined = $state()
  let map: L.Map | undefined
  let marker: L.Marker | undefined

  let query = $state(value?.label ?? '')
  let matches = $state<PlaceMatch[]>([])
  let listOpen = $state(false)
  let searching = $state(false)
  let reverseBusy = $state(false)
  let searchErr = $state<string | null>(null)

  let debounceTimer: ReturnType<typeof setTimeout> | undefined

  $effect(() => {
    const v = value
    query = v?.label ?? ''
    if (v && map) {
      placeMarker(v.lat, v.lng, false)
    }
  })

  function placeMarker(lat: number, lng: number, fly = true): void {
    if (!map) return
    if (!marker) {
      marker = L.marker([lat, lng], { icon: markerIcon, draggable: false }).addTo(map)
    } else {
      marker.setLatLng([lat, lng])
    }
    if (fly) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 12), { animate: true, duration: 0.6 })
    }
  }

  function commit(next: { label: string; lat: number; lng: number }): void {
    onChange(next)
    query = next.label
    listOpen = false
    placeMarker(next.lat, next.lng, true)
  }

  async function runSearch(text: string): Promise<void> {
    const t = text.trim()
    if (t.length < 2) {
      matches = []
      listOpen = false
      return
    }
    searching = true
    searchErr = null
    try {
      const results = await searchPlaces(t)
      matches = results
      listOpen = results.length > 0
    } catch (e) {
      matches = []
      listOpen = false
      searchErr = (e as Error).message
    } finally {
      searching = false
    }
  }

  function onInput(e: Event): void {
    const v = (e.currentTarget as HTMLInputElement).value
    query = v
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      void runSearch(v)
    }, 250)
  }

  async function onMapClick(e: L.LeafletMouseEvent): Promise<void> {
    const { lat, lng } = e.latlng
    placeMarker(lat, lng, false)
    listOpen = false
    reverseBusy = true
    searchErr = null
    try {
      const r = await reverseGeocode(lat, lng)
      onChange({ label: r.label, lat: r.lat, lng: r.lng })
      query = r.label
    } catch {
      // Even if reverse fails, commit the raw coordinates.
      onChange({ label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, lat, lng })
      query = `${lat.toFixed(4)}, ${lng.toFixed(4)}`
    } finally {
      reverseBusy = false
    }
  }

  onMount(() => {
    if (!container) return
    const initial: [number, number] = value
      ? [value.lat, value.lng]
      : ROMANIA_CENTER
    const initialZoom = value ? 12 : 6
    map = L.map(container, { zoomControl: true }).setView(initial, initialZoom)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    if (value) {
      placeMarker(value.lat, value.lng, false)
    }
    map.on('click', (ev) => {
      void onMapClick(ev as L.LeafletMouseEvent)
    })
  })

  onDestroy(() => {
    clearTimeout(debounceTimer)
    map?.remove()
    map = undefined
    marker = undefined
  })
</script>

<div class="pp">
  <div class="pp-search">
    <input
      type="text"
      class="pp-input"
      value={query}
      oninput={onInput}
      onfocus={() => (listOpen = matches.length > 0)}
      onblur={() => setTimeout(() => (listOpen = false), 150)}
      placeholder={placeholder}
      autocomplete="off"
      spellcheck="false"
    />
    {#if searching}
      <span class="pp-spinner" aria-hidden="true"></span>
    {/if}
    {#if listOpen && matches.length > 0}
      <ul class="pp-list" role="listbox">
        {#each matches as m, i (`${m.lat}-${m.lng}-${i}`)}
          <li>
            <button
              type="button"
              class="pp-list-item"
              onmousedown={(e) => {
                e.preventDefault()
                commit({ label: m.label, lat: m.lat, lng: m.lng })
              }}
            >
              <span class="pp-list-name">{m.name ?? m.label}</span>
              <span class="pp-list-sub">{[m.admin1, m.country].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  {#if searchErr}
    <p class="pp-err" role="alert">{searchErr}</p>
  {/if}

  <div bind:this={container} class="pp-map" role="application" aria-label="Helyszín kiválasztása térképen"></div>

  <div class="pp-status">
    {#if value}
      <span class="pp-ok-ico" aria-hidden="true">✓</span>
      <span class="pp-status-text">
        <strong>Választott hely:</strong> {value.label}
        <span class="pp-status-coord">({value.lat.toFixed(4)}, {value.lng.toFixed(4)})</span>
      </span>
    {:else if reverseBusy}
      <span class="pp-status-text">Helyszín lekérdezése…</span>
    {:else}
      <span class="pp-status-text">Keress a fenti mezőben, vagy kattints a térképen.</span>
    {/if}
  </div>
</div>

<style>
  .pp {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .pp-search {
    position: relative;
  }

  .pp-input {
    width: 100%;
    font: inherit;
    font-size: 0.95rem;
    padding: 0.6rem 0.85rem;
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 10px;
    background: #fff;
    color: var(--text-h, #2c2824);
  }

  .pp-input:focus {
    outline: 2px solid var(--accent, #3d6b47);
    outline-offset: -1px;
  }

  .pp-spinner {
    position: absolute;
    right: 0.85rem;
    top: 50%;
    width: 0.95rem;
    height: 0.95rem;
    margin-top: -0.5rem;
    border: 2px solid color-mix(in srgb, var(--accent, #3d6b47) 35%, transparent);
    border-top-color: var(--accent, #3d6b47);
    border-radius: 50%;
    animation: pp-spin 0.7s linear infinite;
  }

  @keyframes pp-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .pp-list {
    position: absolute;
    z-index: 10;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    margin: 0;
    padding: 0.25rem;
    list-style: none;
    background: #fff;
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    max-height: 18rem;
    overflow-y: auto;
  }

  .pp-list li + li {
    margin-top: 0.15rem;
  }

  .pp-list-item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.1rem;
    width: 100%;
    padding: 0.5rem 0.65rem;
    font: inherit;
    border: none;
    background: transparent;
    border-radius: 6px;
    cursor: pointer;
    text-align: left;
    color: var(--text-h, #2c2824);
  }

  .pp-list-item:hover {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 60%, #fff);
  }

  .pp-list-name {
    font-size: 0.92rem;
    font-weight: 700;
  }

  .pp-list-sub {
    font-size: 0.75rem;
    color: color-mix(in srgb, var(--text, #4a5568) 75%, transparent);
  }

  .pp-err {
    margin: 0;
    padding: 0.5rem 0.7rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .pp-map {
    width: 100%;
    height: 220px;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid var(--border, #dcd4c8);
    background: var(--bg, #f7f4ee);
  }

  .pp-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.55rem 0.75rem;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 45%, var(--nav-bg, #fff));
    border: 1px solid color-mix(in srgb, var(--accent, #3d6b47) 22%, var(--border, #dcd4c8));
    border-radius: 10px;
    font-size: 0.85rem;
    color: var(--text-h, #2c2824);
  }

  .pp-ok-ico {
    flex-shrink: 0;
    width: 1.3rem;
    height: 1.3rem;
    border-radius: 50%;
    background: var(--accent, #3d6b47);
    color: #fff;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.75rem;
  }

  .pp-status-text {
    flex: 1;
    line-height: 1.4;
  }

  .pp-status-coord {
    color: color-mix(in srgb, var(--text, #4a5568) 70%, transparent);
    font-size: 0.78rem;
    margin-left: 0.35rem;
  }
</style>
