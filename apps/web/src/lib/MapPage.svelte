<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import L from 'leaflet'
  import 'leaflet/dist/leaflet.css'
  import iconUrl from 'leaflet/dist/images/marker-icon.png'
  import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
  import shadowUrl from 'leaflet/dist/images/marker-shadow.png'
  import { checkStereo70Bounds, stereo70RingToLatLngs } from './crs/stereo70'
  import { parseStereo70MultiText, parseStereoNumber } from './parseStereo70Text'
  import {
    createEmptySegmentRow,
    segmentLengthM,
    segmentRowsToRing,
    tryParseSegmentRowsFromText,
    type SegmentRowData,
  } from './segmentTable'

  L.Icon.Default.mergeOptions({
    iconUrl,
    iconRetinaUrl,
    shadowUrl,
  })

  const ISTVANHAZA: [number, number] = [46.3926786, 24.1052410]
  const VILLAGE_ZOOM = 14

  const PLACEHOLDER = `# Több parcella: --- sorral válaszd el a blokkokat
431532.226 544683.127
431669.45 544547.832
431686.918 544556.046
431548.951 544692.074`

  type ParcelBlock = { id: string; rows: SegmentRowData[]; photoDataUrl: string | null }

  function newParcelId(): string {
    return `p-${Math.random().toString(36).slice(2, 11)}`
  }

  const initialSampleRows: SegmentRowData[] = [
    {
      punctInceput: '1',
      startE: '431532.226',
      startN: '544683.127',
      punctSfarsit: '2',
      endE: '431669.45',
      endN: '544547.832',
    },
    {
      punctInceput: '2',
      startE: '431669.45',
      startN: '544547.832',
      punctSfarsit: '3',
      endE: '431686.918',
      endN: '544556.046',
    },
    {
      punctInceput: '3',
      startE: '431686.918',
      startN: '544556.046',
      punctSfarsit: '4',
      endE: '431548.951',
      endN: '544692.074',
    },
    {
      punctInceput: '4',
      startE: '431548.951',
      startN: '544692.074',
      punctSfarsit: '1',
      endE: '431532.226',
      endN: '544683.127',
    },
  ]

  let container: HTMLDivElement | undefined = $state()
  let map: L.Map | undefined
  let parcelLayer: L.LayerGroup | undefined
  let coordText = $state(PLACEHOLDER)
  let error = $state<string | null>(null)
  let inputMode = $state<'coords' | 'file'>('coords')
  /** Táblázat (Lungime segmente) vagy nyers E/N lista */
  let coordSubMode = $state<'table' | 'raw'>('table')
  let parcelBlocks = $state<ParcelBlock[]>([
    { id: newParcelId(), rows: initialSampleRows.map((r) => ({ ...r })), photoDataUrl: null },
  ])

  const PARCEL_COLORS = [
    { stroke: '#2d4a3e', fill: '#6b9b7a' },
    { stroke: '#3d5a4a', fill: '#8fbc8f' },
    { stroke: '#5c4a3a', fill: '#c4a574' },
    { stroke: '#4a3d5c', fill: '#a896c8' },
    { stroke: '#2a4a5a', fill: '#7eb8c9' },
  ]

  function rowLengthLabel(row: SegmentRowData): string {
    const e1 = parseStereoNumber(row.startE)
    const n1 = parseStereoNumber(row.startN)
    const e2 = parseStereoNumber(row.endE)
    const n2 = parseStereoNumber(row.endN)
    if (e1 === null || n1 === null || e2 === null || n2 === null) return '—'
    return `${segmentLengthM(e1, n1, e2, n2).toFixed(3)}`
  }

  function drawRingsOnMap(
    rings: [number, number][][],
    parcelPhotos?: (string | null)[],
  ): void {
    if (!map || !parcelLayer) return
    const layerGroup = parcelLayer
    layerGroup.clearLayers()
    const bounds: L.LatLngBounds[] = []
    rings.forEach((ring, i) => {
      const latlngs = stereo70RingToLatLngs(ring)
      const c = PARCEL_COLORS[i % PARCEL_COLORS.length]!
      const poly = L.polygon(latlngs, {
        color: c.stroke,
        weight: 2,
        fillColor: c.fill,
        fillOpacity: 0.42,
      }).addTo(layerGroup)
      const photo = parcelPhotos?.[i] ?? null
      let popupHtml = `<strong>Parcella ${i + 1}</strong><br>Stereo 70 → WGS84`
      if (photo) {
        popupHtml += `<br><img src="${photo.replace(/"/g, '&quot;')}" alt="" style="max-width:min(240px,85vw);max-height:180px;border-radius:10px;margin-top:8px;display:block;object-fit:contain;"/>`
      }
      poly.bindPopup(popupHtml)
      bounds.push(poly.getBounds())
    })
    if (bounds.length === 1) {
      map.fitBounds(bounds[0]!.pad(0.12))
    } else if (bounds.length > 1) {
      let u = bounds[0]!
      for (let j = 1; j < bounds.length; j++) u = u.extend(bounds[j]!)
      map.fitBounds(u.pad(0.1))
    }
  }

  function drawAll(): void {
    error = null
    if (coordSubMode === 'raw') {
      const parsed = parseStereo70MultiText(coordText)
      if (!parsed.ok) {
        error = parsed.message
        return
      }
      for (const ring of parsed.rings) {
        for (const [e, n] of ring) {
          const b = checkStereo70Bounds(e, n)
          if (b) {
            error = b
            return
          }
        }
      }
      drawRingsOnMap(parsed.rings)
      return
    }

    const rings: [number, number][][] = []
    for (const block of parcelBlocks) {
      const r = segmentRowsToRing(block.rows)
      if (!r.ok) {
        error = r.message
        return
      }
      rings.push(r.ring)
    }
    if (rings.length === 0) {
      error = 'Nincs megjeleníthető parcella.'
      return
    }
    drawRingsOnMap(
      rings,
      parcelBlocks.map((b) => b.photoDataUrl),
    )
  }

  function clearParcel(): void {
    error = null
    parcelLayer?.clearLayers()
    if (map) map.setView(ISTVANHAZA, VILLAGE_ZOOM)
  }

  function addParcel(): void {
    parcelBlocks = [
      ...parcelBlocks,
      { id: newParcelId(), rows: [createEmptySegmentRow(), createEmptySegmentRow()], photoDataUrl: null },
    ]
  }

  function setParcelPhoto(blockIndex: number, dataUrl: string | null): void {
    const b = parcelBlocks[blockIndex]
    if (!b) return
    const next = [...parcelBlocks]
    next[blockIndex] = { ...b, photoDataUrl: dataUrl }
    parcelBlocks = next
  }

  function onParcelPhotoPick(blockIndex: number, ev: Event): void {
    const input = ev.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      error = 'Csak képfájl választható (pl. JPG, PNG, WebP).'
      input.value = ''
      return
    }
    const maxBytes = 5 * 1024 * 1024
    if (file.size > maxBytes) {
      error = 'A kép legfeljebb 5 MB lehet.'
      input.value = ''
      return
    }
    error = null
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null
      if (dataUrl) setParcelPhoto(blockIndex, dataUrl)
    }
    reader.onerror = () => {
      error = 'A kép nem olvasható.'
    }
    reader.readAsDataURL(file)
    input.value = ''
  }

  function removeParcel(i: number): void {
    if (parcelBlocks.length <= 1) return
    parcelBlocks = parcelBlocks.filter((_, j) => j !== i)
  }

  function addRow(blockIndex: number): void {
    const b = parcelBlocks[blockIndex]
    if (!b) return
    const next = [...parcelBlocks]
    next[blockIndex] = { ...b, rows: [...b.rows, createEmptySegmentRow()] }
    parcelBlocks = next
  }

  function removeRow(blockIndex: number, rowIndex: number): void {
    const b = parcelBlocks[blockIndex]
    if (!b || b.rows.length <= 1) return
    const next = [...parcelBlocks]
    next[blockIndex] = { ...b, rows: b.rows.filter((_, j) => j !== rowIndex) }
    parcelBlocks = next
  }

  function applyFileContent(text: string): void {
    coordText = text
    error = null
    const parsed = tryParseSegmentRowsFromText(text)
    if (parsed && parsed.length > 0) {
      parcelBlocks = [{ id: newParcelId(), rows: parsed.map((r) => ({ ...r })), photoDataUrl: null }]
      coordSubMode = 'table'
    } else {
      coordSubMode = 'raw'
    }
  }

  function onFilePick(ev: Event): void {
    const input = ev.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      applyFileContent(text)
    }
    reader.onerror = () => {
      error = 'A fájl nem olvasható.'
    }
    reader.readAsText(file, 'UTF-8')
    input.value = ''
  }

  onMount(() => {
    if (!container) return
    map = L.map(container, { zoomControl: true }).setView(ISTVANHAZA, VILLAGE_ZOOM)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)
    L.marker(ISTVANHAZA)
      .addTo(map)
      .bindPopup('<strong>Istvánháza</strong><br>Maros megye (Mureș)')
    parcelLayer = L.layerGroup().addTo(map)
  })

  onDestroy(() => {
    map?.remove()
    map = undefined
    parcelLayer = undefined
  })
</script>

<div class="map-shell">
  <div class="map-panel agri-panel">
    <div class="agri-panel-inner">
      <header class="agri-header">
        <span class="agri-leaf" aria-hidden="true">🌾</span>
        <div>
          <h2 class="agri-title">Parcella adatok</h2>
          <p class="map-hint map-hint-title agri-sub">
            OpenStreetMap — <strong>Istvánháza</strong> (Maros megye). A Carte Funciară
            <strong>Lungime segmente</strong> táblázatának megfelelően: minden oszlop külön mező. Stereo 70 (E/N, X/Y).
          </p>
        </div>
      </header>

      <div class="map-form agri-form">
        <div class="input-mode" role="group" aria-label="Adatmegadás módja">
          <span class="input-mode-label">Adat megadása</span>
          <div class="mode-toggle mode-toggle-soft">
            <button
              type="button"
              class="mode-btn"
              class:active={inputMode === 'coords'}
              aria-pressed={inputMode === 'coords'}
              onclick={() => (inputMode = 'coords')}
            >
              Koordináták
            </button>
            <button
              type="button"
              class="mode-btn"
              class:active={inputMode === 'file'}
              aria-pressed={inputMode === 'file'}
              onclick={() => (inputMode = 'file')}
            >
              Dokumentum feltöltése
            </button>
          </div>
        </div>

        {#if inputMode === 'file'}
          <div class="file-panel file-panel-soft">
            <p class="file-panel-hint">
              Válassz szöveges exportot (.txt, .csv). Ha a sorokban szerepel a 6 szám (punct început, X, Y, punct
              sfârșit, X, Y), a táblázat automatikusan kitöltődik.
            </p>
            <label class="btn btn-upload">
              <span class="btn-upload-icon" aria-hidden="true">📄</span>
              Fájl kiválasztása
              <input
                type="file"
                accept=".txt,.csv,.coord,text/plain,application/octet-stream"
                class="file-hidden"
                onchange={onFilePick}
              />
            </label>
          </div>
        {/if}

        {#if inputMode === 'coords'}
          <div class="sub-mode">
            <span class="sub-mode-label">Megjelenítés</span>
            <div class="mode-toggle mode-toggle-pill">
              <button
                type="button"
                class="mode-btn"
                class:active={coordSubMode === 'table'}
                aria-pressed={coordSubMode === 'table'}
                onclick={() => (coordSubMode = 'table')}
              >
                Táblázat (szegmensek)
              </button>
              <button
                type="button"
                class="mode-btn"
                class:active={coordSubMode === 'raw'}
                aria-pressed={coordSubMode === 'raw'}
                onclick={() => (coordSubMode = 'raw')}
              >
                Nyers szöveg
              </button>
            </div>
          </div>
        {/if}

        {#if inputMode === 'coords' && coordSubMode === 'table'}
          {#each parcelBlocks as block, bi (block.id)}
            <section class="parcel-card">
              <div class="parcel-card-head">
                <h3 class="parcel-title">{bi + 1}. parcella</h3>
                <div class="parcel-card-actions">
                  {#if parcelBlocks.length > 1}
                    <button type="button" class="btn-text" onclick={() => removeParcel(bi)}>Parcella eltávolítása</button>
                  {/if}
                </div>
              </div>

              <div class="parcel-photo-row">
                {#if block.photoDataUrl}
                  <div class="parcel-photo-preview">
                    <img src={block.photoDataUrl} alt="Parcella feltöltött képe" class="parcel-photo-thumb" />
                    <div class="parcel-photo-actions">
                      <label class="btn btn-soft parcel-photo-replace">
                        Kép cseréje
                        <input
                          type="file"
                          accept="image/*"
                          class="file-hidden"
                          onchange={(e) => onParcelPhotoPick(bi, e)}
                        />
                      </label>
                      <button type="button" class="btn-text" onclick={() => setParcelPhoto(bi, null)}>
                        Kép eltávolítása
                      </button>
                    </div>
                  </div>
                {:else}
                  <label class="btn btn-soft parcel-photo-btn">
                    <span class="parcel-photo-icon" aria-hidden="true">📷</span>
                    Kép feltöltése a parcellához
                    <input
                      type="file"
                      accept="image/*"
                      class="file-hidden"
                      onchange={(e) => onParcelPhotoPick(bi, e)}
                    />
                  </label>
                  <p class="parcel-photo-hint">Opcionális; a térképen a parcellára kattintva látható.</p>
                {/if}
              </div>

              <div class="table-scroll">
                <table class="segment-table">
                  <thead>
                    <tr>
                      <th>Punct început</th>
                      <th colspan="2">X / Y (kezdő)</th>
                      <th>Punct sfârșit</th>
                      <th colspan="2">X / Y (vég)</th>
                      <th class="th-len">Lungime (m)</th>
                      <th class="th-actions"></th>
                    </tr>
                    <tr class="subhead">
                      <th></th>
                      <th>E (X)</th>
                      <th>N (Y)</th>
                      <th></th>
                      <th>E (X)</th>
                      <th>N (Y)</th>
                      <th></th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each block.rows as row, ri (`${block.id}-${ri}`)}
                      <tr>
                        <td>
                          <input class="cell-in" type="text" bind:value={row.punctInceput} placeholder="1" />
                        </td>
                        <td>
                          <input class="cell-in mono" type="text" bind:value={row.startE} placeholder="431.532,226" />
                        </td>
                        <td>
                          <input class="cell-in mono" type="text" bind:value={row.startN} placeholder="544.683,127" />
                        </td>
                        <td>
                          <input class="cell-in" type="text" bind:value={row.punctSfarsit} placeholder="2" />
                        </td>
                        <td>
                          <input class="cell-in mono" type="text" bind:value={row.endE} placeholder="431.669,45" />
                        </td>
                        <td>
                          <input class="cell-in mono" type="text" bind:value={row.endN} placeholder="544.547,832" />
                        </td>
                        <td class="td-len mono">{rowLengthLabel(row)}</td>
                        <td class="td-row-actions">
                          {#if block.rows.length > 1}
                            <button type="button" class="btn-icon" title="Sor törlése" onclick={() => removeRow(bi, ri)}
                              >×</button
                            >
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>

              <div class="parcel-toolbar">
                <button type="button" class="btn btn-soft" onclick={() => addRow(bi)}>+ Új szegmens sor</button>
              </div>
            </section>
          {/each}

          <button type="button" class="btn btn-outline-dashed" onclick={addParcel}>+ Új parcella (külön föld)</button>
        {:else if inputMode === 'coords' && coordSubMode === 'raw'}
          <label class="map-label" for="coord-input">Nyers lista — E, N (méter; több parcella: <code>---</code>)</label>
          <textarea
            id="coord-input"
            class="coord-input coord-input-soft"
            rows="8"
            bind:value={coordText}
            spellcheck="false"
            autocomplete="off"
            aria-describedby="coord-help"
          ></textarea>
          <p id="coord-help" class="coord-help">
            Poligon pontjai soronként. Több parcella: <code>---</code> elválasztó. A román okmány
            <strong>E, N</strong> sorrendje.
          </p>
        {/if}

        {#if error}
          <p class="coord-error" role="alert">{error}</p>
        {/if}

        <div class="map-actions">
          <button type="button" class="btn btn-primary-agri" onclick={drawAll}>Megjelenítés a térképen</button>
          <button type="button" class="btn btn-ghost-agri" onclick={clearParcel}>Térkép ürítése</button>
          {#if inputMode === 'coords'}
            <label class="btn btn-soft file-label-agri">
              Import fájlból
              <input
                type="file"
                accept=".txt,.csv,.coord,text/plain"
                class="file-hidden"
                onchange={onFilePick}
              />
            </label>
          {/if}
        </div>
      </div>
    </div>
  </div>
  <div class="map-canvas" bind:this={container} role="application" aria-label="Térkép"></div>
</div>

<style>
  .map-panel.agri-panel {
    border-bottom: none;
    background: linear-gradient(165deg, #f6f3ee 0%, #eef4ec 45%, #f0ebe4 100%);
    background-image:
      linear-gradient(165deg, rgba(246, 243, 238, 0.94) 0%, rgba(238, 244, 236, 0.92) 50%, rgba(240, 235, 228, 0.95) 100%),
      url('/cadastral-texture.png');
    background-size: auto, min(520px, 90vw);
    background-position: 0 0, 100% -20%;
    background-repeat: no-repeat, no-repeat;
    border-bottom: 1px solid rgba(90, 118, 90, 0.2);
  }

  @media (prefers-color-scheme: dark) {
    .map-panel.agri-panel {
      background: linear-gradient(165deg, #1a1d1c 0%, #1e2420 100%);
      background-image: linear-gradient(165deg, rgba(26, 29, 28, 0.97) 0%, rgba(30, 36, 32, 0.98) 100%);
    }
  }

  .agri-panel-inner {
    max-width: 72rem;
    margin: 0 auto;
    padding: 1rem 1rem 1.1rem;
  }

  .agri-header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .agri-leaf {
    font-size: 1.75rem;
    line-height: 1;
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08));
  }

  .agri-title {
    margin: 0 0 0.35rem;
    font-size: 1.25rem;
    font-weight: 650;
    letter-spacing: -0.02em;
    color: #2a3d32;
    font-family: var(--sans, system-ui, sans-serif);
  }

  @media (prefers-color-scheme: dark) {
    .agri-title {
      color: #e8ebe6;
    }
  }

  .agri-sub {
    padding: 0 !important;
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.45;
    color: #5a6b5f;
  }

  @media (prefers-color-scheme: dark) {
    .agri-sub {
      color: #a8b5aa;
    }
  }

  .agri-form {
    padding: 0;
  }

  .sub-mode {
    margin: 0.85rem 0 0.65rem;
  }

  .sub-mode-label {
    display: block;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #6b7d70;
    margin-bottom: 0.35rem;
  }

  .mode-toggle-pill {
    border-radius: 999px;
  }

  .mode-toggle-soft {
    border-radius: 14px;
    border-color: rgba(107, 142, 107, 0.35);
    box-shadow: 0 2px 12px rgba(60, 90, 70, 0.08);
  }

  .parcel-card {
    margin-bottom: 1rem;
    padding: 1rem 1rem 0.85rem;
    border-radius: 18px;
    background: rgba(255, 252, 248, 0.88);
    border: 1px solid rgba(180, 160, 140, 0.35);
    box-shadow:
      0 4px 20px rgba(80, 60, 40, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(6px);
  }

  @media (prefers-color-scheme: dark) {
    .parcel-card {
      background: rgba(32, 36, 34, 0.92);
      border-color: rgba(120, 130, 120, 0.35);
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.25);
    }
  }

  .parcel-photo-row {
    margin-bottom: 0.65rem;
  }

  .parcel-photo-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }

  .parcel-photo-icon {
    font-size: 1rem;
  }

  .parcel-photo-hint {
    margin: 0.35rem 0 0;
    font-size: 0.78rem;
    color: #6b7d70;
    line-height: 1.4;
  }

  @media (prefers-color-scheme: dark) {
    .parcel-photo-hint {
      color: #98a898;
    }
  }

  .parcel-photo-preview {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.65rem;
  }

  .parcel-photo-thumb {
    max-width: min(200px, 100%);
    max-height: 120px;
    border-radius: 12px;
    border: 1px solid rgba(140, 150, 130, 0.4);
    object-fit: cover;
    background: rgba(0, 0, 0, 0.04);
  }

  .parcel-photo-actions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.35rem;
  }

  .parcel-photo-replace {
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }

  .parcel-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.65rem;
  }

  .parcel-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 650;
    color: #3d5c48;
  }

  @media (prefers-color-scheme: dark) {
    .parcel-title {
      color: #b8cbb8;
    }
  }

  .btn-text {
    border: none;
    background: none;
    font-size: 0.82rem;
    color: #8b6b7a;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
    font-family: inherit;
  }

  .btn-text:hover {
    color: #5c3d4d;
  }

  .table-scroll {
    overflow-x: auto;
    margin: 0 -0.25rem;
    padding-bottom: 0.25rem;
  }

  .segment-table {
    width: 100%;
    min-width: 720px;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 0.8rem;
  }

  .segment-table th {
    text-align: left;
    font-weight: 600;
    color: #4a5e52;
    padding: 0.35rem 0.4rem;
    background: linear-gradient(180deg, rgba(200, 215, 195, 0.45) 0%, rgba(220, 230, 215, 0.25) 100%);
    border-bottom: 1px solid rgba(120, 140, 120, 0.25);
  }

  @media (prefers-color-scheme: dark) {
    .segment-table th {
      color: #c5d4c8;
      background: rgba(50, 60, 55, 0.6);
      border-bottom-color: rgba(100, 120, 100, 0.35);
    }
  }

  .segment-table .subhead th {
    font-size: 0.72rem;
    font-weight: 500;
    padding-top: 0.2rem;
    padding-bottom: 0.45rem;
  }

  .segment-table td {
    padding: 0.35rem 0.3rem;
    vertical-align: middle;
    border-bottom: 1px solid rgba(180, 170, 155, 0.2);
  }

  .th-len {
    width: 5.5rem;
  }

  .th-actions {
    width: 2rem;
  }

  .td-len {
    font-size: 0.78rem;
    color: #5a6b60;
    text-align: right;
    padding-right: 0.5rem;
  }

  .td-row-actions {
    text-align: center;
  }

  .cell-in {
    width: 100%;
    min-width: 0;
    padding: 0.45rem 0.5rem;
    border-radius: 10px;
    border: 1px solid rgba(160, 150, 140, 0.45);
    background: rgba(255, 255, 255, 0.95);
    color: var(--text-h, #0d0b12);
    font-size: 0.82rem;
    font-family: inherit;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.04);
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .cell-in:focus {
    outline: none;
    border-color: rgba(120, 160, 130, 0.85);
    box-shadow:
      0 0 0 3px rgba(140, 180, 150, 0.25),
      inset 0 1px 2px rgba(0, 0, 0, 0.04);
  }

  .cell-in.mono {
    font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
    font-size: 0.78rem;
  }

  @media (prefers-color-scheme: dark) {
    .cell-in {
      background: rgba(24, 28, 26, 0.95);
      border-color: rgba(90, 100, 95, 0.5);
      color: #f0f2ef;
    }
  }

  .btn-icon {
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: 8px;
    background: rgba(200, 160, 170, 0.25);
    color: #7a4a58;
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .btn-icon:hover {
    background: rgba(200, 160, 170, 0.45);
  }

  .parcel-toolbar {
    margin-top: 0.5rem;
    padding-bottom: 0.15rem;
  }

  .btn-soft {
    padding: 0.45rem 0.85rem;
    font-size: 0.85rem;
    font-weight: 600;
    border-radius: 999px;
    border: 1px solid rgba(120, 150, 125, 0.45);
    background: rgba(230, 240, 228, 0.6);
    color: #2d4a38;
    cursor: pointer;
    font-family: inherit;
  }

  .btn-soft:hover {
    background: rgba(220, 235, 218, 0.95);
  }

  @media (prefers-color-scheme: dark) {
    .btn-soft {
      background: rgba(45, 55, 48, 0.8);
      border-color: rgba(100, 120, 105, 0.5);
      color: #c8dcc8;
    }
  }

  .btn-outline-dashed {
    width: 100%;
    margin-bottom: 0.75rem;
    padding: 0.55rem 1rem;
    font-size: 0.88rem;
    font-weight: 600;
    border-radius: 14px;
    border: 2px dashed rgba(140, 130, 120, 0.45);
    background: transparent;
    color: #5a6055;
    cursor: pointer;
    font-family: inherit;
  }

  .btn-outline-dashed:hover {
    border-color: rgba(100, 140, 110, 0.65);
    background: rgba(255, 255, 255, 0.35);
    color: #3d4a3e;
  }

  .coord-input-soft {
    border-radius: 14px;
    border: 1px solid rgba(160, 150, 140, 0.4);
    background: rgba(255, 255, 255, 0.9);
  }

  .file-panel-soft {
    border-radius: 16px;
    border: 2px dashed rgba(160, 180, 155, 0.55);
    background: rgba(255, 255, 255, 0.55);
  }

  .btn-upload {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.75rem 1rem;
    border-radius: 14px;
    background: linear-gradient(135deg, #c8d9c4 0%, #e2ebd8 100%);
    border: 1px solid rgba(100, 130, 100, 0.35);
    color: #2a4034;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    box-shadow: 0 4px 14px rgba(60, 90, 70, 0.12);
    position: relative;
    overflow: hidden;
  }

  .btn-upload:hover {
    filter: brightness(1.03);
  }

  .btn-upload-icon {
    font-size: 1.2rem;
  }

  .btn-primary-agri {
    padding: 0.6rem 1.15rem;
    border-radius: 999px;
    border: none;
    background: linear-gradient(135deg, #5a8f6a 0%, #7aaf88 50%, #8fbc90 100%);
    color: #fff;
    font-weight: 650;
    font-size: 0.95rem;
    cursor: pointer;
    font-family: inherit;
    box-shadow: 0 4px 18px rgba(70, 110, 80, 0.35);
  }

  .btn-primary-agri:hover {
    filter: brightness(1.05);
  }

  .btn-ghost-agri {
    padding: 0.55rem 1rem;
    border-radius: 999px;
    border: 1px solid rgba(120, 130, 120, 0.45);
    background: rgba(255, 255, 255, 0.5);
    color: #4a5548;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }

  .file-label-agri {
    position: relative;
    overflow: hidden;
    border-radius: 999px;
    padding: 0.55rem 1rem;
    border: 1px solid rgba(200, 175, 185, 0.55);
    background: linear-gradient(180deg, #faf0f2 0%, #f5e8ec 100%);
    color: #6b4a58;
    font-weight: 600;
    cursor: pointer;
    font-size: 0.88rem;
  }

  .file-label-agri:hover {
    filter: brightness(1.02);
  }

  /* base map-form pieces */
  .map-panel {
    border-bottom: 1px solid var(--border, #e5e4e7);
    background: var(--nav-bg, #fff);
  }

  .map-hint-title {
    margin: 0;
    padding: 0.75rem 1.25rem 0;
    font-size: 0.9rem;
    color: var(--text, #5c5668);
    border: none;
    background: transparent;
  }

  .map-form {
    padding: 0.75rem 1.25rem 1rem;
  }

  .map-label {
    display: block;
    font-size: 0.85rem;
    font-weight: 600;
    margin-bottom: 0.35rem;
    color: var(--text-h, #0d0b12);
  }

  .coord-input {
    width: 100%;
    font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
    font-size: 0.85rem;
    line-height: 1.45;
    padding: 0.6rem 0.75rem;
    border-radius: 8px;
    border: 1px solid var(--border, #e5e4e7);
    background: var(--code-bg, #f0efe8);
    color: var(--text-h, #0d0b12);
    resize: vertical;
    min-height: 6rem;
  }

  .coord-help {
    margin: 0.4rem 0 0.65rem;
    font-size: 0.8rem;
    color: var(--text, #5c5668);
  }

  .coord-help code {
    font-size: 0.78rem;
    padding: 0.1rem 0.25rem;
    border-radius: 4px;
    background: var(--code-bg, #f0efe8);
  }

  .coord-error {
    margin: 0 0 0.5rem;
    font-size: 0.85rem;
    color: #b42318;
  }

  @media (prefers-color-scheme: dark) {
    .coord-error {
      color: #f97066;
    }
  }

  .map-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .file-hidden {
    position: absolute;
    width: 0;
    height: 0;
    opacity: 0;
    pointer-events: none;
  }

  .input-mode {
    margin-bottom: 0.75rem;
  }

  .input-mode-label {
    display: block;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #6b7d70;
    margin-bottom: 0.4rem;
  }

  .mode-toggle {
    display: flex;
    flex-wrap: wrap;
    gap: 0;
    border-radius: 10px;
    border: 1px solid var(--border, #e5e4e7);
    overflow: hidden;
    width: fit-content;
    max-width: 100%;
  }

  .mode-btn {
    padding: 0.5rem 1rem;
    font-size: 0.88rem;
    font-weight: 600;
    font-family: inherit;
    border: none;
    background: rgba(255, 255, 255, 0.75);
    color: var(--text, #5c5668);
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .mode-btn + .mode-btn {
    border-left: 1px solid var(--border, #e5e4e7);
  }

  .mode-btn:hover {
    background: rgba(230, 240, 228, 0.85);
    color: var(--text-h, #0d0b12);
  }

  .mode-btn.active {
    background: linear-gradient(180deg, rgba(200, 220, 200, 0.65) 0%, rgba(220, 235, 218, 0.5) 100%);
    color: var(--text-h, #0d0b12);
  }

  @media (prefers-color-scheme: dark) {
    .mode-btn {
      background: rgba(40, 44, 42, 0.9);
    }

    .mode-btn.active {
      background: rgba(60, 85, 70, 0.55);
    }
  }

  .file-panel {
    margin-bottom: 0.85rem;
    padding: 0.75rem 1rem;
    border-radius: 10px;
    border: 1px dashed var(--border, #e5e4e7);
    background: color-mix(in srgb, var(--code-bg, #f0efe8) 88%, transparent);
  }

  .file-panel-hint {
    margin: 0 0 0.65rem;
    font-size: 0.82rem;
    color: var(--text, #5c5668);
    line-height: 1.45;
  }
</style>
