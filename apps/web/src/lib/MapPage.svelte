<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte'
  import { goto } from '$app/navigation'
  import {
    clearMapSessionClearedMark,
    getActiveMapFieldId,
    getSavedField,
    listSavedFields,
    markMapSessionCleared,
    saveField,
    setActiveMapFieldId,
    wasMapSessionCleared,
  } from './fieldGeometryApi'
  import type { SavedFieldSummary } from './fieldGeometryApi'
  import { hasApiBase } from './apiBase'
  import L from 'leaflet'
  import 'leaflet/dist/leaflet.css'
  import './forms/formStyles.css'
  import iconUrl from 'leaflet/dist/images/marker-icon.png'
  import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
  import shadowUrl from 'leaflet/dist/images/marker-shadow.png'
  import { checkStereo70Bounds, latLngToStereo70, stereo70RingToLatLngs } from './crs/stereo70'
  import { parseStereo70MultiText, parseStereoNumber } from './parseStereo70Text'
  import {
    createEmptySegmentRow,
    formatLengthEuropean,
    formatStereoEuropean,
    segmentLengthM,
    segmentRowsToRing,
    stereoRingToSegmentRows,
    tryParseSegmentRowsFromText,
    type SegmentRowData,
  } from './segmentTable'
  import {
    extractSegmentRowsFromImageFiles,
    extractTextFromDocumentSlots,
    extractTextFromImageFilePreferAi,
    rowsToLineText,
    type DocumentExtractMeta,
    type ExtractMultiImagesResult,
  } from './documentExtractApi'
  import { terminateOcrEngine } from './tesseractOcr'
  import { CROP_STYLE, type CropKey } from './demoData'
  import { authStore } from './authStore.svelte'
  import { createField, listFields, type FieldSummary } from './fieldsApi'

  type OverlayField = {
    id: string
    name: string
    cropKey: string
    cropType: string
    sizeHa: number
    status: string
    harvestWindow: string | null
    farmName: string | null
    rings: [number, number][][]
    geometryInputId: string | null
  }

  function summaryToOverlay(f: FieldSummary): OverlayField | null {
    const g = f.geometry?.geojson
    if (!g) return null
    const ringsLngLat: [number, number][][] =
      g.type === 'Polygon'
        ? g.coordinates
        : g.type === 'MultiPolygon'
          ? g.coordinates.map((p) => p[0]!).filter(Boolean)
          : []
    if (ringsLngLat.length === 0) return null
    const ringsLatLng = ringsLngLat.map((r) => r.map(([lng, lat]) => [lat, lng] as [number, number]))
    return {
      id: f.id,
      name: f.name,
      cropKey: f.cropKey,
      cropType: f.cropType,
      sizeHa: f.sizeHa,
      status: f.status,
      harvestWindow: f.harvestWindow,
      farmName: f.farmName,
      rings: ringsLatLng,
      geometryInputId: f.geometry?.id ?? null,
    }
  }

  function cropStyleFor(key: string): { fill: string; stroke: string; label: string } {
    return CROP_STYLE[key as CropKey] ?? { fill: 'rgba(140,145,155,0.4)', stroke: '#6b7280', label: key }
  }

  let { loadFieldId = undefined }: { loadFieldId?: string } = $props()

  const defaultMarkerIcon = L.icon({
    iconUrl,
    iconRetinaUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    tooltipAnchor: [16, -28],
    shadowSize: [41, 41],
  })
  L.Marker.prototype.options.icon = defaultMarkerIcon

  const ISTVANHAZA: [number, number] = [46.3926786, 24.1052410]
  const VILLAGE_ZOOM = 14

  function defaultMapCenter(): [number, number] {
    const u = authStore.user
    if (
      u &&
      u.placeLat !== null &&
      u.placeLng !== null &&
      Number.isFinite(u.placeLat) &&
      Number.isFinite(u.placeLng)
    ) {
      return [u.placeLat, u.placeLng]
    }
    return ISTVANHAZA
  }

  const PLACEHOLDER = `# Több parcella: --- sorral válaszd el a blokkokat
431532.226 544683.127
431669.45 544547.832
431686.918 544556.046
431548.951 544692.074`

  const hasBackendForAi = hasApiBase()

  type ParcelBlock = { id: string; rows: SegmentRowData[]; photoDataUrls: [string | null, string | null] }

  function isParcelBlockEmpty(block: ParcelBlock): boolean {
    const r = segmentRowsToRing(block.rows)
    return !r.ok && r.message === 'Adj meg legalább egy kitöltött szegmens sort.'
  }

  function freshEmptyParcelBlock(): ParcelBlock {
    return {
      id: newParcelId(),
      rows: [
        createEmptySegmentRow(),
        createEmptySegmentRow(),
        createEmptySegmentRow(),
        createEmptySegmentRow(),
      ],
      photoDataUrls: [null, null],
    }
  }

  function newParcelId(): string {
    return `p-${Math.random().toString(36).slice(2, 11)}`
  }

  let container: HTMLDivElement | undefined = $state()
  let map: L.Map | undefined
  let demoFieldsLayer: L.LayerGroup | undefined
  let overlayFields = $state<OverlayField[]>([])
  let parcelLayer: L.LayerGroup | undefined
  let drawOverlayGroup: L.LayerGroup | undefined
  let tileOsm: L.TileLayer | undefined
  let tileSat: L.TileLayer | undefined
  let coordText = $state(PLACEHOLDER)
  let error = $state<string | null>(null)
  let isMobile = $state(false)
  let mobileTab = $state<'fields' | 'map'>('map')
  /** Top form is only shown after the user picks an option from the on-map "+" menu. */
  let showFormPanel = $state(false)
  let inputMode = $state<'coords' | 'file' | 'draw'>('coords')
  let drawActive = $state(false)
  let drawMapPan = $state(false)
  let drawLatLngs = $state<{ lat: number; lng: number }[]>([])
  let addMethodMenuOpen = $state(false)
  let addMethodFabEl: HTMLDivElement | undefined = $state()
  const showMapAddFab = $derived(!isMobile || mobileTab === 'map' || !showFormPanel)
  let ocrBusy = $state(false)
  let ocrInFlight = 0
  let fieldSaveName = $state('')
  let saveBusy = $state(false)
  let saveMessage = $state<string | null>(null)

  type WizardStep = 1 | 2 | 3
  type WizardEntry = 'upload' | 'manual' | 'draw' | null
  type WizardField = {
    name: string
    cropKey: CropKey
    sizeHa: string
    farmName: string
    status: string
  }
  function emptyWizardField(): WizardField {
    return { name: '', cropKey: 'wheat', sizeHa: '', farmName: '', status: 'Aktív' }
  }
  let wizardStep = $state<WizardStep>(1)
  let wizardEntry = $state<WizardEntry>(null)
  let wizardField = $state<WizardField>(emptyWizardField())

  /** Loaded existing geometry path (/map/load/[id]) → bypass wizard. */
  const isLoadedFlow = $derived(Boolean(loadFieldId))

  /** Planar shoelace area in m² for a Stereo70 ring (E,N) → ha. */
  function ringAreaHa(ring: [number, number][]): number {
    if (ring.length < 3) return 0
    let s = 0
    for (let i = 0; i < ring.length - 1; i++) {
      const [x1, y1] = ring[i]!
      const [x2, y2] = ring[i + 1]!
      s += x1 * y2 - x2 * y1
    }
    return Math.abs(s) / 2 / 10_000
  }

  function totalRingsAreaHa(): number {
    const cr = collectRingsFromForm()
    if (!cr.ok) return 0
    let total = 0
    for (const ring of cr.rings) total += ringAreaHa(ring)
    return total
  }

  function totalSegmentCount(): number {
    let total = 0
    for (const block of parcelBlocks) {
      for (const r of block.rows) {
        if (r.startE && r.startN && r.endE && r.endN) total++
      }
    }
    return total
  }

  const ringsValid = $derived.by(() => {
    void parcelBlocks
    return collectRingsFromForm().ok
  })

  let mapChromeSatellite = $state(true)
  let fieldListOpen = $state(true)
  let gridOverlayOn = $state(false)
  let cursorLabel = $state('—')
  let hoverParcel = $state<OverlayField | null>(null)
  let hoverParcelPos = $state({ x: 0, y: 0 })

  function setBaseLayer(satellite: boolean): void {
    if (!map || !tileOsm || !tileSat) return
    mapChromeSatellite = satellite
    if (satellite) {
      map.removeLayer(tileOsm)
      tileSat.addTo(map)
    } else {
      map.removeLayer(tileSat)
      tileOsm.addTo(map)
    }
  }

  function paintFieldOverlays(): void {
    if (!map || !demoFieldsLayer) return
    demoFieldsLayer.clearLayers()
    for (const f of overlayFields) {
      const st = cropStyleFor(f.cropKey)
      for (const ring of f.rings) {
        const poly = L.polygon(ring, {
          color: st.stroke,
          weight: 2,
          fillColor: st.stroke,
          fillOpacity: 0.38,
        }).addTo(demoFieldsLayer)
        poly.on('click', (e: L.LeafletMouseEvent) => {
          if (drawActive && !drawMapPan) {
            drawLatLngs = [
              ...drawLatLngs,
              { lat: e.latlng.lat, lng: e.latlng.lng },
            ]
            L.DomEvent.stopPropagation(e)
          }
        })
        poly.bindTooltip(
          `<div class="fv-lp-title">${f.name}</div><div class="fv-lp-sub">${f.cropType} · ${f.sizeHa.toFixed(2)} ha</div>`,
          {
            permanent: true,
            direction: 'center',
            className: 'fv-lp-tt',
          },
        )
        poly.on('mouseover', (e: L.LeafletMouseEvent) => {
          hoverParcel = f
          hoverParcelPos = { x: e.originalEvent.clientX + 14, y: e.originalEvent.clientY + 14 }
        })
        poly.on('mousemove', (e: L.LeafletMouseEvent) => {
          if (hoverParcel?.id === f.id) {
            hoverParcelPos = { x: e.originalEvent.clientX + 14, y: e.originalEvent.clientY + 14 }
          }
        })
        poly.on('mouseout', () => {
          if (hoverParcel?.id === f.id) hoverParcel = null
        })
      }
    }
  }

  async function loadOverlayFields(): Promise<void> {
    try {
      const list = await listFields()
      const next: OverlayField[] = []
      for (const f of list) {
        const o = summaryToOverlay(f)
        if (o) next.push(o)
      }
      overlayFields = next
      paintFieldOverlays()
    } catch {
      overlayFields = []
    }
  }

  function zoomStep(delta: number): void {
    if (!map) return
    if (delta > 0) map.zoomIn()
    else map.zoomOut()
  }

  function overlayFieldsBounds(): L.LatLngBounds {
    if (overlayFields.length === 0) {
      return L.latLngBounds(ISTVANHAZA, ISTVANHAZA)
    }
    const first = overlayFields[0]!.rings[0]?.[0] ?? ISTVANHAZA
    let b = L.latLngBounds(first, first)
    for (const f of overlayFields) {
      for (const ring of f.rings) {
        for (const p of ring) b = b.extend(p)
      }
    }
    return b
  }

  function openAddFieldPanel(): void {
    showFormPanel = true
    if (isMobile) mobileTab = 'fields'
    inputMode = 'coords'
    addMethodMenuOpen = false
  }

  /** Import mode: images selected by the user; OCR only fires on the parcel read button. */
  let pendingImportImages = $state<{ file: File; url: string }[]>([])
  let extractedMeta = $state<DocumentExtractMeta | null>(null)
  type ExtractUsed = ExtractMultiImagesResult['used']
  let extractResult = $state<{
    rows: number
    pages: number
    method: ExtractUsed
    dedup: number
  } | null>(null)
  let ocrProgress = $state<{ current: number; total: number } | null>(null)
  let dragHover = $state(false)

  function methodLabel(u: ExtractUsed): string {
    switch (u) {
      case 'gemini':
        return 'Gemini AI'
      case 'ollama':
        return 'Ollama AI'
      case 'tesseract':
        return 'Tesseract OCR'
      case 'mixed':
        return 'AI + Tesseract'
      default:
        return 'OCR'
    }
  }
  let editingRow = $state<{ blockId: string; rowIndex: number } | null>(null)
  let saveMessageTimer: ReturnType<typeof setTimeout> | undefined

  const MAX_IMPORT_IMAGES = 5

  function revokePendingImportUrls(): void {
    for (const x of pendingImportImages) {
      try {
        URL.revokeObjectURL(x.url)
      } catch {
        /* ignore */
      }
    }
  }

  function clearPendingImportImages(): void {
    revokePendingImportUrls()
    pendingImportImages = []
  }

  function clearExtractedMeta(): void {
    extractedMeta = null
    extractResult = null
  }

  function isEditingRow(blockId: string, rowIndex: number): boolean {
    return (
      editingRow !== null &&
      editingRow.blockId === blockId &&
      editingRow.rowIndex === rowIndex
    )
  }

  function startEditRow(blockId: string, rowIndex: number): void {
    editingRow = { blockId, rowIndex }
  }

  function stopEditRow(): void {
    editingRow = null
  }

  function metaEntries(m: DocumentExtractMeta | null): { key: string; label: string; value: string }[] {
    if (!m) return []
    const map: Array<[keyof DocumentExtractMeta, string]> = [
      ['cadastralNo', 'Nr. cadastral'],
      ['landBookNo', 'Carte Funciară'],
      ['locality', 'Helység'],
      ['surfaceMp', 'Suprafața'],
      ['category', 'Kategória'],
      ['intravilan', 'Intravilan'],
      ['tarla', 'Tarla'],
      ['parcel', 'Parcelă'],
      ['topo', 'Nr. topo'],
      ['owner', 'Megjegyzések'],
    ]
    const out: { key: string; label: string; value: string }[] = []
    for (const [k, label] of map) {
      const v = m[k]
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        let value = String(v)
        if (k === 'surfaceMp') value = `${value} m²`
        out.push({ key: k, label, value })
      }
    }
    return out
  }

  function beginOcrSession(): void {
    ocrInFlight += 1
    ocrBusy = true
  }
  function endOcrSession(): void {
    ocrInFlight = Math.max(0, ocrInFlight - 1)
    ocrBusy = ocrInFlight > 0
  }
  /** Coordinate input: structured segment table (Lungime segmente) or raw E/N list. */
  let coordSubMode = $state<'table' | 'raw'>('table')
  let parcelBlocks = $state<ParcelBlock[]>([
    {
      id: newParcelId(),
      rows: [createEmptySegmentRow(), createEmptySegmentRow(), createEmptySegmentRow(), createEmptySegmentRow()],
      photoDataUrls: [null, null],
    },
  ])

  const PARCEL_COLORS = [
    { stroke: '#2f5238', fill: '#7dae82' },
    { stroke: '#4a6238', fill: '#a8c678' },
    { stroke: '#6b5c32', fill: '#d4b87a' },
    { stroke: '#3d5a50', fill: '#8bc4a8' },
    { stroke: '#3a4f5c', fill: '#91b8c9' },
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
    parcelPhotoGroups?: [string | null, string | null][],
    options: { fitBounds?: boolean } = {},
  ): void {
    if (!map || !parcelLayer) return
    const fitBounds = options.fitBounds ?? true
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
      poly.on('click', (e: L.LeafletMouseEvent) => {
        if (drawActive && !drawMapPan) {
          drawLatLngs = [
            ...drawLatLngs,
            { lat: e.latlng.lat, lng: e.latlng.lng },
          ]
          L.DomEvent.stopPropagation(e)
          setTimeout(() => poly.closePopup(), 0)
        }
      })
      const group = parcelPhotoGroups?.[i] ?? [null, null]
      let popupHtml = `<strong>Parcella ${i + 1}</strong><br>Stereo 70 → WGS84`
      const imgStyle =
        'max-width:min(240px,85vw);max-height:180px;border-radius:10px;margin-top:8px;display:block;object-fit:contain;'
      group.forEach((photo, pageIdx) => {
        if (photo) {
          const pageLabel = pageIdx === 0 ? '1. lap' : '2. lap'
          const esc = photo.replace(/"/g, '&quot;')
          popupHtml += `<br><span style="font-size:0.75rem;opacity:0.85">${pageLabel}</span><br><img src="${esc}" alt="${pageLabel}" style="${imgStyle}"/>`
        }
      })
      poly.bindPopup(popupHtml)
      bounds.push(poly.getBounds())
    })
    if (fitBounds) {
      if (bounds.length === 1) {
        map.fitBounds(bounds[0]!.pad(0.12))
      } else if (bounds.length > 1) {
        let u = bounds[0]!
        for (let j = 1; j < bounds.length; j++) u = u.extend(bounds[j]!)
        map.fitBounds(u.pad(0.1))
      }
    }
  }

  /** Form → map sync; silent on invalid input (live editing) — invalid data just leaves the layer empty. */
  function applyMapFromForm(opts: { fitBounds: boolean }): void {
    if (!map || !parcelLayer || drawActive) return
    const cr = collectRingsFromForm()
    if (cr.ok) {
      drawRingsOnMap(cr.rings, parcelBlocks.map((b) => b.photoDataUrls), { fitBounds: opts.fitBounds })
    } else {
      parcelLayer.clearLayers()
    }
  }

  let mapApplyTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    void parcelBlocks
    void coordText
    void coordSubMode
    if (!map || drawActive) return
    clearTimeout(mapApplyTimer)
    mapApplyTimer = setTimeout(() => applyMapFromForm({ fitBounds: false }), 380)
    return () => clearTimeout(mapApplyTimer)
  })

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
      drawRingsOnMap(parsed.rings, undefined, { fitBounds: true })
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
    drawRingsOnMap(rings, parcelBlocks.map((b) => b.photoDataUrls), { fitBounds: true })
  }

  function collectRingsFromForm():
    | { ok: true; rings: [number, number][][] }
    | { ok: false; message: string } {
    if (coordSubMode === 'raw') {
      const parsed = parseStereo70MultiText(coordText)
      if (!parsed.ok) return { ok: false, message: parsed.message }
      for (const ring of parsed.rings) {
        for (const [e, n] of ring) {
          const b = checkStereo70Bounds(e, n)
          if (b) return { ok: false, message: b }
        }
      }
      if (parsed.rings.length === 0) {
        return { ok: false, message: 'Nincs érvényes poligon a mentéshez.' }
      }
      return { ok: true, rings: parsed.rings }
    }
    const rings: [number, number][][] = []
    for (const block of parcelBlocks) {
      const r = segmentRowsToRing(block.rows)
      if (!r.ok) return { ok: false, message: r.message }
      rings.push(r.ring)
    }
    if (rings.length === 0) {
      return { ok: false, message: 'Nincs kitöltött parcella a mentéshez.' }
    }
    return { ok: true, rings }
  }

  async function saveFieldToBackend(): Promise<void> {
    const cr = collectRingsFromForm()
    if (!cr.ok) {
      error = cr.message
      return
    }

    // For the wizard path we require name + crop. The legacy /map/load path
    // skips the wizard and uses the older single-input save (fieldSaveName).
    const useWizard = !isLoadedFlow
    let name: string
    let cropKey: CropKey
    if (useWizard) {
      name = wizardField.name.trim()
      cropKey = wizardField.cropKey
      if (!name) {
        error = 'Adj nevet a területnek.'
        return
      }
    } else {
      name = fieldSaveName.trim() || 'Föld'
      cropKey = 'wheat'
    }

    error = null
    saveMessage = null
    saveBusy = true
    try {
      const src = coordSubMode === 'raw' ? coordText : undefined
      const metaForStorage = extractedMeta
      const entry = await saveField({
        rings: cr.rings,
        name,
        sourceText: src,
        metadata: metaForStorage ?? undefined,
      })
      setActiveMapFieldId(entry.id)
      clearMapSessionClearedMark()

      // For new entries (wizard) always create the corresponding Field record
      // so the saved item appears in /fields (Területek). For the loaded path
      // we keep the legacy behavior — no auto Field creation.
      if (useWizard) {
        try {
          const sizeHaInput = wizardField.sizeHa.trim()
          const explicitSizeHa = sizeHaInput
            ? Number.parseFloat(sizeHaInput.replace(',', '.'))
            : null
          const sizeHa =
            explicitSizeHa !== null && Number.isFinite(explicitSizeHa)
              ? explicitSizeHa
              : Math.round(totalRingsAreaHa() * 100) / 100
          await createField({
            name,
            cropKey,
            cropType: CROP_STYLE[cropKey].label,
            sizeHa,
            farmName: wizardField.farmName.trim() || undefined,
            status: wizardField.status.trim() || undefined,
            geometryInputId: entry.id,
          })
          await loadOverlayFields()
        } catch (e) {
          error = `Geometria mentve, de a Terület felvétele nem sikerült: ${(e as Error).message}`
          return
        }
      }

      // Reset state and close the panel so the user immediately sees the new
      // polygon on the map.
      clearParcel()
      wizardStep = 1
      wizardEntry = null
      wizardField = emptyWizardField()
      showFormPanel = false
      saveMessage = useWizard
        ? 'Mentve a Területek közé.'
        : 'Elmentve.'
      clearTimeout(saveMessageTimer)
      saveMessageTimer = setTimeout(() => {
        saveMessage = null
      }, 3500)
    } catch (e) {
      error = (e as Error).message
    } finally {
      saveBusy = false
    }
  }

  async function applySavedFieldFromStorage(
    f: SavedFieldSummary,
    opts: { fitBounds: boolean; navigateToMapRoot?: boolean },
  ): Promise<void> {
    error = null
    saveMessage = null
    coordSubMode = 'table'
    inputMode = 'coords'
    fieldSaveName = f.name
    parcelBlocks = f.rings.map((ring) => ({
      id: newParcelId(),
      rows: stereoRingToSegmentRows(ring),
      photoDataUrls: [null, null] as [string | null, string | null],
    }))
    coordText = parcelBlocks.map((b) => rowsToLineText(b.rows)).join('\n\n---\n\n')
    showFormPanel = true
    if (isMobile) mobileTab = 'fields'
    await tick()
    const runFit = (): void => applyMapFromForm({ fitBounds: opts.fitBounds })
    if (map) runFit()
    else setTimeout(runFit, 120)
    if (opts.navigateToMapRoot) {
      void goto('/map', { replaceState: true, noScroll: true, keepFocus: true })
    }
  }

  $effect(() => {
    const id = loadFieldId
    if (!id) return
    let cancelled = false
    void (async () => {
      try {
        const f = await getSavedField(id)
        if (cancelled) return
        if (!f) {
          error = 'A mentett föld nem található.'
          return
        }
        setActiveMapFieldId(f.id)
        clearMapSessionClearedMark()
        await applySavedFieldFromStorage(f, { fitBounds: true, navigateToMapRoot: true })
      } catch (e) {
        if (!cancelled) error = (e as Error).message
      }
    })()
    return () => {
      cancelled = true
    }
  })

  function clearParcel(): void {
    error = null
    saveMessage = null
    fieldSaveName = ''
    setActiveMapFieldId(null)
    markMapSessionCleared()
    coordSubMode = 'table'
    inputMode = 'coords'
    coordText = PLACEHOLDER
    parcelBlocks = [
      {
        id: newParcelId(),
        rows: [
          createEmptySegmentRow(),
          createEmptySegmentRow(),
          createEmptySegmentRow(),
          createEmptySegmentRow(),
        ],
        photoDataUrls: [null, null],
      },
    ]
    clearPendingImportImages()
    clearExtractedMeta()
    extractResult = null
    ocrProgress = null
    editingRow = null
    parcelLayer?.clearLayers()
    if (map) {
      const b = overlayFieldsBounds()
      if (b.isValid() && overlayFields.length > 0) map.fitBounds(b.pad(0.11))
      else map.setView(defaultMapCenter(), VILLAGE_ZOOM)
    }
  }

  function addParcel(): void {
    parcelBlocks = [
      ...parcelBlocks,
      { id: newParcelId(), rows: [createEmptySegmentRow(), createEmptySegmentRow()], photoDataUrls: [null, null] },
    ]
  }

  function setParcelPhoto(blockIndex: number, slot: 0 | 1, dataUrl: string | null): void {
    const b = parcelBlocks[blockIndex]
    if (!b) return
    const next = [...parcelBlocks]
    const photos: [string | null, string | null] = [...b.photoDataUrls]
    photos[slot] = dataUrl
    next[blockIndex] = { ...b, photoDataUrls: photos }
    parcelBlocks = next
  }

  function onParcelPhotoPick(blockIndex: number, slot: 0 | 1, ev: Event): void {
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
      if (dataUrl) {
        setParcelPhoto(blockIndex, slot, dataUrl)
        void runOcrOnParcelAfterPhoto(blockIndex, slot, dataUrl, file)
      }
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
    error = null
    const parsed = tryParseSegmentRowsFromText(text)
    if (parsed && parsed.length > 0) {
      coordText = rowsToLineText(parsed)
      parcelBlocks = [{ id: newParcelId(), rows: parsed.map((r) => ({ ...r })), photoDataUrls: [null, null] }]
      coordSubMode = 'table'
    } else {
      coordText = text
      coordSubMode = 'raw'
      inputMode = 'coords'
    }
  }

  async function runOcrOnParcelAfterPhoto(
    blockIndex: number,
    slot: 0 | 1,
    newDataUrl: string,
    file: File,
  ): Promise<void> {
    beginOcrSession()
    error = null
    try {
      const b = parcelBlocks[blockIndex]
      if (!b) return
      const merged: [string | null, string | null] = [b.photoDataUrls[0], b.photoDataUrls[1]]
      merged[slot] = newDataUrl
      if (!merged[0] && !merged[1]) return
      const urlsSnapshot: [string | null, string | null] = [merged[0], merged[1]]
      const { text: raw, lastApiRows } = await extractTextFromDocumentSlots(
        merged,
        { slot, file },
      )
      const t = raw?.trim() ?? ''
      const curB = parcelBlocks[blockIndex]
      if (!curB) return
      if (curB.photoDataUrls[0] !== urlsSnapshot[0] || curB.photoDataUrls[1] !== urlsSnapshot[1]) {
        return
      }
      const fromApi = lastApiRows && lastApiRows.length >= 3 ? lastApiRows : null
      const parsed = t ? tryParseSegmentRowsFromText(t) : null
      const useRows = fromApi ?? (parsed && parsed.length > 0 ? parsed : null)
      if (!useRows && !t) {
        error =
          'Nem sikerült szöveget felismerni az okmányképen. Próbálj élesebb képet vagy tölts fel .txt / .csv exportot a „Dokumentum / kép” módban.'
        return
      }
      if (useRows && useRows.length > 0) {
        const next = [...parcelBlocks]
        const cur = next[blockIndex]
        if (cur) {
          next[blockIndex] = { ...cur, rows: useRows.map((r) => ({ ...r })) }
          parcelBlocks = next
        }
        coordText = rowsToLineText(useRows)
        coordSubMode = 'table'
      } else {
        error =
          'A Lungime segmente táblából nem sikerült szegmenssorokat kiolvasni. Próbálj élesebb képet, szöveges exportot, vagy írd be a táblát kézzel.'
      }
    } catch {
      error = 'Az okmány-OCR futtatása sikertelen — próbáld újra.'
    } finally {
      endOcrSession()
    }
  }

  async function runPendingImportRead(): Promise<void> {
    if (pendingImportImages.length === 0) return
    const files = pendingImportImages.map((x) => x.file)
    beginOcrSession()
    error = null
    extractResult = null
    ocrProgress = { current: 0, total: files.length }
    try {
      const { rows, meta, combinedLineText, used, duplicatesDropped } =
        await extractSegmentRowsFromImageFiles(files, undefined, (cur, tot) => {
          ocrProgress = { current: cur, total: tot }
        })
      if (meta) extractedMeta = meta
      if (rows && rows.length > 0) {
        coordText = rowsToLineText(rows)
        parcelBlocks = [
          { id: newParcelId(), rows: rows.map((r) => ({ ...r })), photoDataUrls: [null, null] },
        ]
        coordSubMode = 'table'
        editingRow = null
        extractResult = {
          rows: rows.length,
          pages: files.length,
          method: used,
          dedup: duplicatesDropped,
        }
        clearPendingImportImages()
        if (!isLoadedFlow) {
          wizardEntry = 'upload'
          wizardStep = 2
        }
        return
      }
      const t = combinedLineText?.trim() ?? ''
      if (!t) {
        error =
          'Nem sikerült a „Lungime segmente” táblát kiolvasni a képekről (a képen más szöveg és rajz is lehet — csak a táblázat kerül felismerésre). Próbálj élesebb képet, vagy tölts fel szöveges exportot, vagy állíts be GEMINI_API_KEY-t a `.env`-ben (Google AI Studio ingyenes kvótával).'
        return
      }
      applyFileContent(t)
      clearPendingImportImages()
      error =
        'A „Lungime segmente” táblázatot nem ismertem fel a képen, de a kiolvasott szöveget betöltöttem a „Nyers” nézetbe — kézzel ellenőrizd vagy javítsd a koordinátákat, vagy állíts be GEMINI_API_KEY-t a `.env`-ben a megbízhatóbb felismeréshez.'
    } catch {
      error =
        'Az OCR futtatása sikertelen — próbáld újra, vagy használj szöveges fájlt, vagy próbáld a kézi beírást alább.'
    } finally {
      ocrProgress = null
      endOcrSession()
    }
  }

  function isTextImportFile(file: File): boolean {
    const n = file.name.toLowerCase()
    if (file.type === 'text/plain' || file.type === 'text/csv' || file.type === 'application/csv') {
      return true
    }
    return /\.(txt|csv|coord)$/i.test(n)
  }

  function ingestPickedFiles(list: File[]): void {
    if (list.length === 0) return

    const texts = list.filter(isTextImportFile)
    const images = list.filter((f) => f.type.startsWith('image/'))
    const other = list.filter((f) => !isTextImportFile(f) && !f.type.startsWith('image/'))

    if (other.length > 0) {
      error = 'Csak kép (JPEG, PNG, …) vagy szöveges (.txt / .csv) fájl választható.'
      return
    }
    if (texts.length > 0 && images.length > 0) {
      error = 'Ne keverj szöveges fájlt és képet egy választásban — előbb az egyik, majd külön a másik.'
      return
    }
    if (texts.length > 1) {
      error = 'Egyszerre csak egy szöveges fájl tölthető fel.'
      return
    }

    if (texts.length === 1) {
      clearPendingImportImages()
      const file = texts[0]!
      const reader = new FileReader()
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : ''
        applyFileContent(text)
      }
      reader.onerror = () => {
        error = 'A fájl nem olvasható.'
      }
      reader.readAsText(file, 'UTF-8')
      return
    }

    const maxBytes = 12 * 1024 * 1024
    for (const f of images) {
      if (f.size > maxBytes) {
        error = 'Minden kép legfeljebb 12 MB lehet (OCR).'
        return
      }
    }

    const room = MAX_IMPORT_IMAGES - pendingImportImages.length
    let toAdd = images
    let capped = false
    if (toAdd.length > room) {
      toAdd = toAdd.slice(0, Math.max(0, room))
      capped = true
    }
    if (toAdd.length === 0) {
      error = `Legfeljebb ${MAX_IMPORT_IMAGES} oldal tölthető fel egy földhöz.`
      return
    }
    error = capped ? `Legfeljebb ${MAX_IMPORT_IMAGES} oldal — a többit kihagytuk.` : null

    pendingImportImages = [
      ...pendingImportImages,
      ...toAdd.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]
  }

  function onFilePick(ev: Event): void {
    const input = ev.currentTarget as HTMLInputElement
    const list = input.files ? Array.from(input.files) : []
    ingestPickedFiles(list)
    input.value = ''
  }

  function onDropZone(ev: DragEvent): void {
    ev.preventDefault()
    dragHover = false
    const list = ev.dataTransfer?.files ? Array.from(ev.dataTransfer.files) : []
    ingestPickedFiles(list)
  }

  function removePendingImage(index: number): void {
    const next = [...pendingImportImages]
    const [removed] = next.splice(index, 1)
    if (removed) {
      try {
        URL.revokeObjectURL(removed.url)
      } catch {
        /* ignore */
      }
    }
    pendingImportImages = next
  }

  function selectAddMethod(mode: 'coords' | 'file' | 'draw'): void {
    error = null
    showFormPanel = true
    inputMode = mode
    addMethodMenuOpen = false
    if (isMobile) mobileTab = 'fields'
    void tick().then(() => {
      document.querySelector('.map-form .input-mode')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  $effect(() => {
    if (!addMethodMenuOpen) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (addMethodFabEl && !addMethodFabEl.contains(t)) addMethodMenuOpen = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') addMethodMenuOpen = false
    }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  })

  function goToMapDraw(): void {
    error = null
    if (parcelBlocks.every(isParcelBlockEmpty)) {
      parcelBlocks = [freshEmptyParcelBlock()]
    }
    drawActive = true
    drawMapPan = false
    drawLatLngs = []
    showFormPanel = false
    if (isMobile) mobileTab = 'map'
    void tick().then(() => {
      map?.invalidateSize()
    })
  }

  function cancelDraw(): void {
    drawActive = false
    drawMapPan = false
    drawLatLngs = []
    drawOverlayGroup?.clearLayers()
    showFormPanel = true
    if (map) {
      map.dragging.enable()
      map.doubleClickZoom.enable()
    }
    void tick().then(() => {
      map?.invalidateSize()
    })
  }

  function undoDrawPoint(): void {
    if (drawLatLngs.length === 0) return
    drawLatLngs = drawLatLngs.slice(0, -1)
  }

  function finishDrawPolygon(): void {
    error = null
    if (drawLatLngs.length < 3) {
      error = 'Legalább 3 pont kell a poligonhoz.'
      return
    }
    const ring: [number, number][] = drawLatLngs.map((p) => latLngToStereo70(p.lat, p.lng))
    for (const [e, n] of ring) {
      const b = checkStereo70Bounds(e, n)
      if (b) {
        error =
          b +
          ' — a rajzolt terület nem esik a ROM Stereo 70 tartományába. Nagyíts Romániára, vagy ellenőrizd a koordinátákat.'
        return
      }
    }
    const rows = stereoRingToSegmentRows(ring)
    if (rows.length === 0) {
      error = 'A poligon nem alakítható táblázattá.'
      return
    }
    const newBlock: ParcelBlock = {
      id: newParcelId(),
      rows,
      photoDataUrls: [null, null],
    }
    if (parcelBlocks.length === 1 && isParcelBlockEmpty(parcelBlocks[0]!)) {
      parcelBlocks = [newBlock]
    } else {
      parcelBlocks = [...parcelBlocks.filter((b) => !isParcelBlockEmpty(b)), newBlock]
    }
    coordSubMode = 'table'
    inputMode = 'coords'
    cancelDraw()
    if (isMobile) mobileTab = 'fields'
    drawAll()
    if (!isLoadedFlow) {
      wizardEntry = 'draw'
      wizardStep = 2
    }
  }

  $effect(() => {
    if (!map || !drawActive || drawMapPan) return
    const m = map
    const onClick = (e: L.LeafletMouseEvent) => {
      drawLatLngs = [...drawLatLngs, { lat: e.latlng.lat, lng: e.latlng.lng }]
    }
    m.on('click', onClick)
    return () => {
      m.off('click', onClick)
    }
  })

  $effect(() => {
    if (!map || !drawOverlayGroup) return
    drawOverlayGroup.clearLayers()
    if (!drawActive || drawLatLngs.length === 0) return
    const latlngs = drawLatLngs.map((p) => [p.lat, p.lng] as [number, number])
    if (drawLatLngs.length >= 3) {
      L.polygon(latlngs, {
        color: '#b91c1c',
        weight: 2,
        fillColor: '#ef4444',
        fillOpacity: 0.22,
        dashArray: '6 4',
      }).addTo(drawOverlayGroup)
    } else if (drawLatLngs.length === 2) {
      L.polyline(latlngs, { color: '#b91c1c', weight: 2, dashArray: '6 4' }).addTo(drawOverlayGroup)
    }
    for (const p of drawLatLngs) {
      L.circleMarker([p.lat, p.lng], {
        radius: 7,
        color: '#7f1d1d',
        weight: 2,
        fillColor: '#ef4444',
        fillOpacity: 0.95,
      }).addTo(drawOverlayGroup)
    }
  })

  /** Live area of the in-progress drawn polygon, in ha. 0 while < 3 points. */
  const drawingAreaHa = $derived.by((): number => {
    if (!drawActive || drawLatLngs.length < 3) return 0
    try {
      const ring: [number, number][] = drawLatLngs.map((p) =>
        latLngToStereo70(p.lat, p.lng),
      )
      return ringAreaHa(ring)
    } catch {
      return 0
    }
  })

  $effect(() => {
    if (!map) return
    if (drawActive && !drawMapPan) {
      map.dragging.disable()
      map.doubleClickZoom.disable()
    } else {
      map.dragging.enable()
      map.doubleClickZoom.enable()
    }
  })

  $effect(() => {
    if (!map) return
    if (!isMobile || mobileTab === 'map' || !showFormPanel) {
      const id = requestAnimationFrame(() => map?.invalidateSize())
      const t = window.setTimeout(() => map?.invalidateSize(), 220)
      return () => {
        cancelAnimationFrame(id)
        clearTimeout(t)
      }
    }
  })

  onMount(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const syncMobile = () => {
      isMobile = mq.matches
    }
    syncMobile()
    mq.addEventListener('change', syncMobile)

    if (container) {
      const centerLatLng = defaultMapCenter()
      map = L.map(container, { zoomControl: false }).setView(
        centerLatLng,
        VILLAGE_ZOOM,
      )
      tileOsm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      })
      tileSat = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution:
            'Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Sentinel-2, aerial, CNES / Airbus',
          maxZoom: 19,
        },
      )
      tileSat.addTo(map)

      const homeLabel =
        authStore.user?.placeLabel?.trim() || 'Istvánháza, Maros megye'
      L.marker(centerLatLng)
        .addTo(map)
        .bindPopup(`<strong>${homeLabel}</strong>`)

      demoFieldsLayer = L.layerGroup().addTo(map)
      parcelLayer = L.layerGroup().addTo(map)
      drawOverlayGroup = L.layerGroup().addTo(map)

      void (async () => {
        await loadOverlayFields()
        const db = overlayFieldsBounds()
        if (db.isValid() && overlayFields.length > 0) {
          map?.fitBounds(db.pad(0.11))
        }
      })()

      map.on('mousemove', (e) => {
        cursorLabel = `${e.latlng.lat.toFixed(5)}°, ${e.latlng.lng.toFixed(5)}°`
      })

      const skipRestore = Boolean(loadFieldId) || /^\/map\/load\//.test(window.location.pathname)
      if (!skipRestore) {
        void (async () => {
          let id = getActiveMapFieldId()
          if (!id && !wasMapSessionCleared()) {
            try {
              const list = await listSavedFields()
              id = list[0]?.id ?? null
              if (id) setActiveMapFieldId(id)
            } catch {
              return
            }
          }
          if (!id) return
          try {
            const f = await getSavedField(id)
            if (!f) {
              setActiveMapFieldId(null)
              return
            }
            setActiveMapFieldId(f.id)
            clearMapSessionClearedMark()
            await applySavedFieldFromStorage(f, { fitBounds: true, navigateToMapRoot: false })
          } catch {
            /* ignore */
          }
        })()
      }
    }

    return () => mq.removeEventListener('change', syncMobile)
  })

  onDestroy(() => {
    revokePendingImportUrls()
    void terminateOcrEngine()
    map?.remove()
    map = undefined
    demoFieldsLayer = undefined
    parcelLayer = undefined
    drawOverlayGroup = undefined
    tileOsm = undefined
    tileSat = undefined
  })
</script>

<div
  class="map-shell"
  class:shell-mobile-fields={isMobile && showFormPanel && mobileTab === 'fields'}
  class:shell-mobile-map={isMobile && (!showFormPanel || mobileTab === 'map')}
  class:draw-mode-active={drawActive}
>
  <div
    class="map-panel agri-panel"
    class:map-panel-hidden={!showFormPanel}
    class:panel-hidden-mobile={isMobile && mobileTab === 'map'}
  >
    <div class="agri-panel-inner">
      <header class="agri-header">
        <span class="agri-leaf" aria-hidden="true">🌾</span>
        <div>
          <h2 class="agri-title">Parcella hozzáadása</h2>
          <p class="map-hint map-hint-title agri-sub">
            OpenStreetMap — <strong>Istvánháza</strong> (Maros megye). <strong>Stereo 70</strong> (E/N). A 6 oszlopos
            <strong>Lungime segmente</strong> táblázatnak megfelelően is megadhatod a határt, vagy képről / rajzból pótolod.
            Több mint 4 pontnál a Carte Funciară-n gyakori a <strong>2 oldal</strong> (ide mindkét lapot töltsd fel).
          </p>
        </div>
      </header>

      <div class="map-form agri-form">
        {#if isLoadedFlow}
          <!-- Loaded existing field via /map/load/[id] — legacy single-screen layout -->
          {#if extractedMeta}
            {@const entries = metaEntries(extractedMeta)}
            {#if entries.length > 0}
              <section class="ip-meta-card" aria-label="Telekkönyvi adatok">
                <header class="ip-meta-head">
                  <span class="ip-meta-eye">Telekkönyvi adatok</span>
                  <button type="button" class="ip-meta-x" onclick={clearExtractedMeta} aria-label="Adatok elrejtése">×</button>
                </header>
                <dl class="ip-meta-dl">
                  {#each entries as e (e.key)}
                    <div><dt>{e.label}</dt><dd>{e.value}</dd></div>
                  {/each}
                </dl>
              </section>
            {/if}
          {/if}

          {#each parcelBlocks as block, bi (block.id)}
            <section class="ip-parcel">
              <header class="ip-parcel-head">
                <h3 class="ip-parcel-title">{bi + 1}. parcella</h3>
                <span class="ip-parcel-meta">{block.rows.filter((r) => r.startE && r.endE).length} szegmens</span>
                {#if parcelBlocks.length > 1}
                  <button type="button" class="ip-parcel-del" onclick={() => removeParcel(bi)}>Parcella törlése</button>
                {/if}
              </header>
              <div class="ip-table-wrap">
                <table class="ip-seg-table">
                  <thead>
                    <tr>
                      <th class="ip-th-num">#</th>
                      <th class="ip-th-coord">Kezdőpont E</th>
                      <th class="ip-th-coord">Kezdőpont N</th>
                      <th class="ip-th-coord">Végpont E</th>
                      <th class="ip-th-coord">Végpont N</th>
                      <th class="ip-th-len">Hossz</th>
                      <th class="ip-th-act"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each block.rows as row, ri (`${block.id}-${ri}`)}
                      {@const editing = isEditingRow(block.id, ri)}
                      <tr class:ip-tr--editing={editing}>
                        <td class="ip-td-num">
                          {#if editing}
                            <input class="cell-in ip-in-num" type="text" bind:value={row.punctInceput} placeholder="1" />
                          {:else}
                            <span class="ip-num">{row.punctInceput || ri + 1}</span>
                          {/if}
                        </td>
                        {#if editing}
                          <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.startE} placeholder="431.548,951" /></td>
                          <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.startN} placeholder="544.692,074" /></td>
                          <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.endE} placeholder="431.686,918" /></td>
                          <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.endN} placeholder="544.556,046" /></td>
                        {:else}
                          <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.startE ? formatStereoEuropean(row.startE) : '—'}</td>
                          <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.startN ? formatStereoEuropean(row.startN) : '—'}</td>
                          <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.endE ? formatStereoEuropean(row.endE) : '—'}</td>
                          <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.endN ? formatStereoEuropean(row.endN) : '—'}</td>
                        {/if}
                        <td class="ip-td-len mono">
                          {#if rowLengthLabel(row) === '—'}—{:else}{formatLengthEuropean(Number.parseFloat(rowLengthLabel(row)))}{/if}
                        </td>
                        <td class="ip-td-act">
                          {#if editing}
                            <button type="button" class="ip-row-btn ip-row-btn--ok" title="Kész" onclick={stopEditRow}>✓</button>
                          {:else}
                            <button type="button" class="ip-row-btn" title="Szerkesztés" onclick={() => startEditRow(block.id, ri)}>✎</button>
                          {/if}
                          {#if block.rows.length > 1}
                            <button type="button" class="ip-row-btn ip-row-btn--del" title="Sor törlése" onclick={() => removeRow(bi, ri)}>×</button>
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
              <div class="ip-parcel-toolbar">
                <button type="button" class="btn btn-soft" onclick={() => addRow(bi)}>+ Új szegmens sor</button>
              </div>
            </section>
          {/each}

          {#if error}<p class="coord-error" role="alert">{error}</p>{/if}

          <div class="save-block">
            <label class="map-label" for="field-save-name">Mentés (új másolat)</label>
            <div class="save-row-inner">
              <input id="field-save-name" class="cell-in save-name-input" type="text" bind:value={fieldSaveName} placeholder="Név" maxlength="120" />
              <button type="button" class="btn btn-primary-agri" onclick={() => void saveFieldToBackend()} disabled={saveBusy}>
                {saveBusy ? 'Mentés…' : 'Mentés'}
              </button>
            </div>
            {#if saveMessage}<p class="save-ok" role="status">{saveMessage}</p>{/if}
          </div>

          <div class="map-actions">
            <button type="button" class="btn btn-primary-agri" onclick={drawAll}>Közelítés a földre</button>
            <button type="button" class="btn btn-ghost-agri" onclick={clearParcel}>Térkép ürítése</button>
          </div>
        {:else}
          <!-- New entry — 3-step wizard -->
          <div class="wz" role="region" aria-label="Új terület varázsló">
            <header class="wz-stepper" aria-label="Lépések">
              <div class="wz-step" class:wz-step--on={wizardStep === 1} class:wz-step--done={wizardStep > 1}>
                <span class="wz-step-dot">1</span>
                <span class="wz-step-label">Feltöltés</span>
              </div>
              <span class="wz-step-line" class:wz-step-line--done={wizardStep > 1}></span>
              <div class="wz-step" class:wz-step--on={wizardStep === 2} class:wz-step--done={wizardStep > 2}>
                <span class="wz-step-dot">2</span>
                <span class="wz-step-label">Ellenőrzés</span>
              </div>
              <span class="wz-step-line" class:wz-step-line--done={wizardStep > 2}></span>
              <div class="wz-step" class:wz-step--on={wizardStep === 3}>
                <span class="wz-step-dot">3</span>
                <span class="wz-step-label">Mentés</span>
              </div>
            </header>

            {#if wizardStep === 1}
              <div class="wz-body">
                <div class="ip-upload-card wz-upload">
                  <header class="ip-upload-head">
                    <h3 class="ip-upload-title">Carte Funciară lapok</h3>
                    <p class="ip-upload-sub">
                      Tölts fel max. {MAX_IMPORT_IMAGES} oldalt (JPG, PNG). A rendszer kinyeri a
                      <em>Lungime segmente</em> tábla pontjait, és összefűzi az oldalakat egy parcellává — az ismétlődő
                      sorokat automatikusan kiszűri. Aláírás, pecsét, rajz figyelmen kívül marad.
                    </p>
                  </header>
                  <label
                    class="ip-dropzone"
                    class:ip-dropzone--hover={dragHover}
                    class:ip-dropzone--full={pendingImportImages.length >= MAX_IMPORT_IMAGES}
                    ondragenter={(e) => { e.preventDefault(); dragHover = true }}
                    ondragover={(e) => { e.preventDefault(); dragHover = true }}
                    ondragleave={() => (dragHover = false)}
                    ondrop={onDropZone}
                  >
                    <span class="ip-dropzone-ico" aria-hidden="true">⤓</span>
                    <span class="ip-dropzone-title">Húzd ide az oldalakat, vagy kattints a tallózáshoz</span>
                    <span class="ip-dropzone-sub">{pendingImportImages.length} / {MAX_IMPORT_IMAGES} oldal</span>
                    <input type="file" accept="image/*,.txt,.csv" class="ip-dropzone-input" multiple onchange={onFilePick} />
                  </label>

                  {#if pendingImportImages.length > 0}
                    <div class="ip-thumbs" role="region" aria-label="Kiválasztott oldalak">
                      {#each pendingImportImages as item, ii (item.url)}
                        <figure class="ip-thumb">
                          <img src={item.url} alt="{ii + 1}. oldal" class="ip-thumb-img" />
                          <figcaption class="ip-thumb-cap">
                            <span class="ip-thumb-idx">{ii + 1}</span>
                            <span class="ip-thumb-name" title={item.file.name}>{item.file.name}</span>
                            <button type="button" class="ip-thumb-x" aria-label="Eltávolítás" onclick={() => removePendingImage(ii)} disabled={ocrBusy}>×</button>
                          </figcaption>
                        </figure>
                      {/each}
                    </div>
                  {/if}

                  <div class="ip-upload-actions">
                    <button
                      type="button"
                      class="btn btn-primary-agri"
                      disabled={ocrBusy || pendingImportImages.length === 0}
                      onclick={() => void runPendingImportRead()}
                    >
                      {#if ocrBusy}
                        <span class="ip-spinner" aria-hidden="true"></span>
                        {#if ocrProgress && ocrProgress.total > 1}
                          OCR fut… {ocrProgress.current}/{ocrProgress.total} oldal
                        {:else}
                          OCR fut…
                        {/if}
                      {:else}
                        Tábla kiolvasása ({pendingImportImages.length} oldal)
                      {/if}
                    </button>
                    {#if pendingImportImages.length > 0}
                      <button type="button" class="btn btn-ghost-agri" disabled={ocrBusy} onclick={() => clearPendingImportImages()}>Törlés</button>
                    {/if}
                  </div>

                  {#if ocrBusy && ocrProgress && ocrProgress.total > 1}
                    <p class="ip-info" role="status" aria-live="polite">
                      Olvasás folyamatban: {ocrProgress.current} / {ocrProgress.total} oldal
                    </p>
                  {/if}
                </div>

                <div class="wz-divider"><span>Vagy másik módszer</span></div>

                <div class="wz-method-row">
                  <button
                    type="button"
                    class="wz-method"
                    onclick={() => {
                      wizardEntry = 'manual'
                      coordSubMode = 'table'
                      inputMode = 'coords'
                      wizardStep = 2
                    }}
                  >
                    <span class="wz-method-ico" aria-hidden="true">⌨</span>
                    <span class="wz-method-text">
                      <span class="wz-method-title">Kézi beírás</span>
                      <span class="wz-method-sub">Töltsd ki a szegmens táblázatot</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    class="wz-method"
                    onclick={() => {
                      wizardEntry = 'draw'
                      goToMapDraw()
                    }}
                  >
                    <span class="wz-method-ico" aria-hidden="true">✎</span>
                    <span class="wz-method-text">
                      <span class="wz-method-title">Rajzolás</span>
                      <span class="wz-method-sub">Pontok elhelyezése a térképen</span>
                    </span>
                  </button>
                </div>

                {#if error}<p class="coord-error" role="alert">{error}</p>{/if}
              </div>

              <footer class="wz-actions">
                <button type="button" class="btn btn-ghost-agri" onclick={() => { clearParcel(); showFormPanel = false }}>Mégse</button>
                <button
                  type="button"
                  class="btn btn-primary-agri"
                  disabled={!ringsValid}
                  onclick={() => (wizardStep = 2)}
                >
                  Tovább →
                </button>
              </footer>
            {/if}

            {#if wizardStep === 2}
              <div class="wz-body">
                {#if extractResult && wizardEntry === 'upload'}
                  <section class="wz-ok" role="status" aria-live="polite">
                    <span class="wz-ok-ico" aria-hidden="true">✓</span>
                    <p class="wz-ok-text">
                      <strong>{extractResult.rows} szegmens</strong> kiolvasva
                      <strong>{extractResult.pages}</strong>
                      {extractResult.pages === 1 ? 'oldalból' : 'oldalból'}
                      · {methodLabel(extractResult.method)}
                      {#if extractResult.dedup > 0}
                        · {extractResult.dedup} ismétlődést kiszűrtünk
                      {/if}
                    </p>
                    <button
                      type="button"
                      class="wz-ok-x"
                      onclick={() => (extractResult = null)}
                      aria-label="Üzenet bezárása"
                    >×</button>
                  </section>
                {/if}

                {#if extractedMeta && wizardEntry === 'upload'}
                  {@const entries = metaEntries(extractedMeta)}
                  {#if entries.length > 0}
                    <section class="ip-meta-card" aria-label="Telekkönyvi adatok">
                      <header class="ip-meta-head">
                        <span class="ip-meta-eye">Telekkönyvi adatok</span>
                        <button type="button" class="ip-meta-x" onclick={clearExtractedMeta} aria-label="Elrejt">×</button>
                      </header>
                      <dl class="ip-meta-dl">
                        {#each entries as e (e.key)}
                          <div><dt>{e.label}</dt><dd>{e.value}</dd></div>
                        {/each}
                      </dl>
                    </section>
                  {/if}
                {/if}

                {#each parcelBlocks as block, bi (block.id)}
                  <section class="ip-parcel">
                    <header class="ip-parcel-head">
                      <h3 class="ip-parcel-title">{bi + 1}. parcella</h3>
                      <span class="ip-parcel-meta">{block.rows.filter((r) => r.startE && r.endE).length} szegmens</span>
                      {#if parcelBlocks.length > 1}
                        <button type="button" class="ip-parcel-del" onclick={() => removeParcel(bi)}>Parcella törlése</button>
                      {/if}
                    </header>
                    <div class="ip-table-wrap">
                      <table class="ip-seg-table">
                        <thead>
                          <tr>
                            <th class="ip-th-num">#</th>
                            <th class="ip-th-coord">Kezdőpont E</th>
                            <th class="ip-th-coord">Kezdőpont N</th>
                            <th class="ip-th-coord">Végpont E</th>
                            <th class="ip-th-coord">Végpont N</th>
                            <th class="ip-th-len">Hossz</th>
                            <th class="ip-th-act"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {#each block.rows as row, ri (`${block.id}-${ri}`)}
                            {@const editing = isEditingRow(block.id, ri)}
                            <tr class:ip-tr--editing={editing}>
                              <td class="ip-td-num">
                                {#if editing}
                                  <input class="cell-in ip-in-num" type="text" bind:value={row.punctInceput} placeholder="1" />
                                {:else}
                                  <span class="ip-num">{row.punctInceput || ri + 1}</span>
                                {/if}
                              </td>
                              {#if editing}
                                <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.startE} placeholder="431.548,951" /></td>
                                <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.startN} placeholder="544.692,074" /></td>
                                <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.endE} placeholder="431.686,918" /></td>
                                <td><input class="cell-in mono ip-in-coord" type="text" bind:value={row.endN} placeholder="544.556,046" /></td>
                              {:else}
                                <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.startE ? formatStereoEuropean(row.startE) : '—'}</td>
                                <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.startN ? formatStereoEuropean(row.startN) : '—'}</td>
                                <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.endE ? formatStereoEuropean(row.endE) : '—'}</td>
                                <td class="ip-td-coord mono" onclick={() => startEditRow(block.id, ri)} role="button" tabindex="0">{row.endN ? formatStereoEuropean(row.endN) : '—'}</td>
                              {/if}
                              <td class="ip-td-len mono">
                                {#if rowLengthLabel(row) === '—'}—{:else}{formatLengthEuropean(Number.parseFloat(rowLengthLabel(row)))}{/if}
                              </td>
                              <td class="ip-td-act">
                                {#if editing}
                                  <button type="button" class="ip-row-btn ip-row-btn--ok" title="Kész" onclick={stopEditRow}>✓</button>
                                {:else}
                                  <button type="button" class="ip-row-btn" title="Szerkesztés" onclick={() => startEditRow(block.id, ri)}>✎</button>
                                {/if}
                                {#if block.rows.length > 1}
                                  <button type="button" class="ip-row-btn ip-row-btn--del" title="Sor törlése" onclick={() => removeRow(bi, ri)}>×</button>
                                {/if}
                              </td>
                            </tr>
                          {/each}
                        </tbody>
                      </table>
                    </div>
                    <div class="ip-parcel-toolbar">
                      <button type="button" class="btn btn-soft" onclick={() => addRow(bi)}>+ Új szegmens sor</button>
                      {#if editingRow && editingRow.blockId === block.id}
                        <button type="button" class="btn btn-ghost-agri" onclick={stopEditRow}>Szerkesztés vége</button>
                      {/if}
                    </div>
                  </section>
                {/each}

                <button type="button" class="btn btn-outline-dashed" onclick={addParcel}>+ Új parcella (külön föld)</button>

                {#if error}<p class="coord-error" role="alert">{error}</p>{/if}
              </div>

              <footer class="wz-actions">
                <button type="button" class="btn btn-ghost-agri" onclick={() => (wizardStep = 1)}>← Vissza</button>
                <button
                  type="button"
                  class="btn btn-primary-agri"
                  disabled={!ringsValid}
                  onclick={() => {
                    if (!wizardField.sizeHa) {
                      const a = totalRingsAreaHa()
                      if (a > 0) wizardField.sizeHa = (Math.round(a * 100) / 100).toString().replace('.', ',')
                    }
                    wizardStep = 3
                  }}
                >
                  Tovább →
                </button>
              </footer>
            {/if}

            {#if wizardStep === 3}
              <div class="wz-body">
                <section class="wz-summary" aria-label="Összegzés">
                  <div>
                    <span class="wz-summary-k">Szegmensek</span>
                    <span class="wz-summary-v">{totalSegmentCount()}</span>
                  </div>
                  <div>
                    <span class="wz-summary-k">Becsült méret</span>
                    <span class="wz-summary-v">{formatLengthEuropean(totalRingsAreaHa(), 2).replace(' m', ' ha')}</span>
                  </div>
                  <div>
                    <span class="wz-summary-k">Parcellák</span>
                    <span class="wz-summary-v">{parcelBlocks.length}</span>
                  </div>
                </section>

                <form
                  class="fv-form wz-form"
                  onsubmit={(e) => {
                    e.preventDefault()
                    void saveFieldToBackend()
                  }}
                >
                  <label class="fv-form-row">
                    <span>Név <em class="wz-required">*</em></span>
                    <input type="text" bind:value={wizardField.name} placeholder="pl. T-01, Zöldvölgy észak" required maxlength="80" />
                  </label>

                  <div class="fv-form-row-grid">
                    <label class="fv-form-row">
                      <span>Növény <em class="wz-required">*</em></span>
                      <select bind:value={wizardField.cropKey} required>
                        {#each Object.entries(CROP_STYLE) as [k, v] (k)}
                          <option value={k}>{v.label}</option>
                        {/each}
                      </select>
                    </label>
                    <label class="fv-form-row">
                      <span>Méret (ha)</span>
                      <input type="text" inputmode="decimal" bind:value={wizardField.sizeHa} placeholder="auto a poligon alapján" />
                    </label>
                  </div>

                  <div class="fv-form-row-grid">
                    <label class="fv-form-row">
                      <span>Major / gazdaság</span>
                      <input type="text" bind:value={wizardField.farmName} placeholder="pl. Zöldvölgy major" maxlength="120" />
                    </label>
                    <label class="fv-form-row">
                      <span>Státusz</span>
                      <input type="text" bind:value={wizardField.status} placeholder="Aktív" maxlength="32" />
                    </label>
                  </div>

                  {#if error}<p class="coord-error" role="alert">{error}</p>{/if}
                  {#if saveMessage}<p class="save-ok" role="status">{saveMessage}</p>{/if}

                  <footer class="wz-actions">
                    <button type="button" class="btn btn-ghost-agri" onclick={() => (wizardStep = 2)} disabled={saveBusy}>← Vissza</button>
                    <button
                      type="submit"
                      class="btn btn-primary-agri"
                      disabled={saveBusy || !wizardField.name.trim() || !wizardField.cropKey}
                    >
                      {saveBusy ? 'Mentés…' : 'Mentés a Területek közé'}
                    </button>
                  </footer>
                </form>
              </div>
            {/if}
          </div>

          <div class="map-actions wz-map-actions">
            <button type="button" class="btn btn-soft" onclick={drawAll}>Közelítés a poligonra</button>
          </div>
        {/if}
      </div>
    </div>
  </div>

  {#if drawActive}
    <div class="draw-toolbar" role="toolbar" aria-label="Poligon rajzolása">
      <p class="draw-toolbar-hint">
        <strong>Rajz mód:</strong>
        {#if drawMapPan}
          Húzd a térképet a megfelelő helyre, majd kapcsolj vissza „Pontok” módba.
        {:else}
          Koppints a csúcsok helyére. <strong>Mozgatás:</strong> „Térkép mozgatása”.
        {/if}
        Pontok: {drawLatLngs.length}
        {#if drawLatLngs.length >= 3}
          · <strong>Becsült terület:</strong> {drawingAreaHa.toFixed(2)} ha
        {/if}
      </p>
      <div class="draw-toolbar-actions">
        <button
          type="button"
          class="btn btn-soft"
          class:active-soft={drawMapPan}
          onclick={() => (drawMapPan = !drawMapPan)}
        >
          {drawMapPan ? 'Pontok hozzáadása' : 'Térkép mozgatása'}
        </button>
        <button type="button" class="btn btn-soft" onclick={undoDrawPoint} disabled={drawLatLngs.length === 0}>
          Utolsó pont törlése
        </button>
        <button
          type="button"
          class="btn btn-primary-agri"
          onclick={finishDrawPolygon}
          disabled={drawLatLngs.length < 3}
        >
          Poligon mentése
        </button>
        <button type="button" class="btn btn-ghost-agri" onclick={cancelDraw}>Mégse</button>
      </div>
    </div>
  {/if}

  <div class="map-stage">
    <div class="map-canvas" bind:this={container} role="application" aria-label="Térkép"></div>
    {#if gridOverlayOn}
      <div class="map-grid-overlay" aria-hidden="true"></div>
    {/if}

    <header class="map-glass-top" class:overlay-muted={drawActive} aria-label="Térkép eszköztár">
      <a class="map-glass-brand" href="/">
        <span class="map-glass-logo" aria-hidden="true">🌾</span> FieldVision
      </a>
      <div class="map-glass-search">
        <span class="map-glass-search-ico" aria-hidden="true">⌕</span>
        <input type="search" placeholder="Keresés: területek, növények, gazdaságok…" />
      </div>
      <div class="map-glass-filters">
        <select class="map-glass-select" aria-label="Növény szűrő">
          <option>Összes növény</option>
          <option>Búza</option>
          <option>Kukorica</option>
          <option>Árpa</option>
        </select>
        <select class="map-glass-select" aria-label="Státusz">
          <option>Aktív</option>
          <option>Összes státusz</option>
        </select>
        <select class="map-glass-select" aria-label="Méret">
          <option>Méret: mind</option>
          <option>&gt; 40 ha</option>
        </select>
      </div>
      <button type="button" class="map-glass-add" onclick={openAddFieldPanel}>+ Terület</button>
      <div class="map-glass-user">
        <button type="button" class="map-glass-bell" aria-label="Értesítések">🔔</button>
        <span class="map-glass-av" aria-hidden="true">KA</span>
      </div>
    </header>

    <div class="map-legend" class:overlay-muted={drawActive} aria-label="Növény jelmagyarázat">
      <p class="map-legend-title">Növények</p>
      {#each Object.entries(CROP_STYLE) as [k, v] (k)}
        <div class="map-leg-row">
          <i style="background:{v.stroke}"></i>
          <span>{v.label}</span>
        </div>
      {/each}
    </div>

    {#if fieldListOpen}
      <aside class="map-field-drawer" class:overlay-muted={drawActive} aria-label="Terület lista">
        <div class="map-fd-head">
          <h2 class="map-fd-title">Területek ({overlayFields.length})</h2>
          <button type="button" class="map-fd-x" onclick={() => (fieldListOpen = false)} aria-label="Panel bezárása"
            >×</button
          >
        </div>
        <div class="map-fd-list">
          {#if overlayFields.length === 0}
            <p class="map-fd-empty">
              Még nincs geometriával rögzített terület. <a href="/fields">Vegyél fel egyet</a>, vagy rajzolj a térképre.
            </p>
          {/if}
          {#each overlayFields as f (f.id)}
            <a class="map-fd-card" href="/fields/{f.id}" data-sveltekit-preload-data="hover">
              <span
                class="map-fd-thumb"
                style="background:{cropStyleFor(f.cropKey).stroke}33;border-color:{cropStyleFor(f.cropKey).stroke}"
              ></span>
              <div>
                <p class="map-fd-id">{f.name}</p>
                <p class="map-fd-crop">{f.cropType}</p>
                <p class="map-fd-ha">{f.sizeHa.toFixed(2)} ha</p>
              </div>
            </a>
          {/each}
        </div>
      </aside>
    {:else}
      <button type="button" class="map-fd-open" class:overlay-muted={drawActive} onclick={() => (fieldListOpen = true)} aria-label="Terület lista"
        >☰</button
      >
    {/if}

    <div class="map-dock" class:overlay-muted={drawActive} aria-label="Térkép vezérlők">
      <div class="map-dock-grp">
        <button type="button" class="map-dock-btn" onclick={() => zoomStep(1)} aria-label="Nagyítás">+</button>
        <button type="button" class="map-dock-btn" onclick={() => zoomStep(-1)} aria-label="Kicsinyítés">−</button>
      </div>
      <span class="map-dock-compass" aria-hidden="true">🧭</span>
      <div class="map-dock-grp map-dock-grp--wide">
        <span class="map-dock-label">Térkép:</span>
        <button
          type="button"
          class="map-dock-pill"
          class:map-dock-pill--on={mapChromeSatellite}
          onclick={() => setBaseLayer(true)}
        >
          Műhold
        </button>
        <button
          type="button"
          class="map-dock-pill"
          class:map-dock-pill--on={!mapChromeSatellite}
          onclick={() => setBaseLayer(false)}
        >
          UT
        </button>
        <label class="map-dock-toggle">
          <input type="checkbox" bind:checked={gridOverlayOn} />
          Rács
        </label>
      </div>
      <div class="map-dock-grp">
        <button type="button" class="map-dock-icon" title="Poligon (rajz / tábla)" disabled>⬡</button>
        <button type="button" class="map-dock-icon" title="Vonal" disabled>╱</button>
      </div>
      <div class="map-dock-coords">
        <span aria-hidden="true">📐</span>
        <span class="map-dock-ll mono">{cursorLabel}</span>
      </div>
    </div>

    {#if hoverParcel}
      <div
        class="map-hover-card"
        class:overlay-muted={drawActive}
        style="left:{hoverParcelPos.x}px;top:{hoverParcelPos.y}px"
        role="tooltip"
      >
        <p class="map-hc-title">{hoverParcel.name} · {hoverParcel.cropType}</p>
        <p class="map-hc-sub">{hoverParcel.sizeHa.toFixed(2)} ha · {hoverParcel.status}</p>
        {#if hoverParcel.harvestWindow}
          <p class="map-hc-meta">Aratás: {hoverParcel.harvestWindow}</p>
        {/if}
        {#if hoverParcel.farmName}
          <p class="map-hc-farm">{hoverParcel.farmName}</p>
        {/if}
        <div class="map-hc-actions">
          <a class="map-hc-a map-hc-a--pri" href="/fields/{hoverParcel.id}">Részletek</a>
        </div>
      </div>
    {/if}

    {#if showMapAddFab}
      <div class="map-add-fab-host" class:overlay-muted={drawActive} bind:this={addMethodFabEl}>
        <button
          type="button"
          class="map-add-fab"
          aria-label="Parcella hozzáadása — módszer választása"
          aria-expanded={addMethodMenuOpen}
          aria-haspopup="true"
          aria-controls="map-add-method-menu"
          id="map-add-fab-button"
          onclick={() => (addMethodMenuOpen = !addMethodMenuOpen)}
        >
          <span class="map-add-fab-icon" aria-hidden="true">+</span>
        </button>
        {#if addMethodMenuOpen}
          <ul
            id="map-add-method-menu"
            class="map-add-menu"
            role="menu"
            aria-labelledby="map-add-fab-button"
          >
            <li role="none">
              <button
                type="button"
                class="map-add-menu-item"
                role="menuitem"
                onclick={() => selectAddMethod('coords')}
              >
                <span class="map-add-menu-text">Koordináták / tábla</span>
              </button>
            </li>
            <li role="none">
              <button
                type="button"
                class="map-add-menu-item"
                role="menuitem"
                onclick={() => selectAddMethod('file')}
              >
                <span class="map-add-menu-text">Import fájlból / kép</span>
              </button>
            </li>
            <li role="none">
              <button
                type="button"
                class="map-add-menu-item"
                role="menuitem"
                onclick={() => selectAddMethod('draw')}
              >
                <span class="map-add-menu-text">Rajzolás a térképen</span>
              </button>
            </li>
          </ul>
        {/if}
      </div>
    {/if}
  </div>

  {#if isMobile && showFormPanel}
    <nav class="map-bottom-tabs" aria-label="Parcella adatok és térkép">
      <button
        type="button"
        class="map-bottom-tab"
        class:active={mobileTab === 'fields'}
        aria-current={mobileTab === 'fields' ? 'page' : undefined}
        onclick={() => (mobileTab = 'fields')}
      >
        <span class="map-bottom-tab-icon" aria-hidden="true">🌾</span>
        Parcella
      </button>
      <button
        type="button"
        class="map-bottom-tab"
        class:active={mobileTab === 'map'}
        aria-current={mobileTab === 'map' ? 'page' : undefined}
        onclick={() => (mobileTab = 'map')}
      >
        <span class="map-bottom-tab-icon" aria-hidden="true">🗺️</span>
        Térkép
      </button>
    </nav>
  {/if}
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
    font-size: 1.28rem;
    font-weight: 650;
    letter-spacing: -0.02em;
    color: var(--text-h);
    font-family: var(--heading, serif);
  }

  .agri-sub {
    padding: 0 !important;
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.45;
    color: var(--text);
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

  .parcel-photo-section-title {
    margin: 0 0 0.45rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: #4a6352;
  }

  @media (prefers-color-scheme: dark) {
    .parcel-photo-section-title {
      color: #a8b8a8;
    }
  }

  .parcel-photo-slots {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem 0.75rem;
    align-items: start;
  }

  @media (max-width: 520px) {
    .parcel-photo-slots {
      grid-template-columns: 1fr;
    }
  }

  .parcel-photo-slot {
    min-width: 0;
  }

  .parcel-photo-slot-label {
    margin: 0 0 0.3rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: #5a6b5e;
  }

  @media (prefers-color-scheme: dark) {
    .parcel-photo-slot-label {
      color: #8a9a8a;
    }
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

  .btn-text:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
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

  .btn-outline-dashed:disabled {
    opacity: 0.45;
    cursor: not-allowed;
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

  .save-block {
    margin-top: 0.5rem;
    margin-bottom: 0.5rem;
    padding: 0.75rem 0 0.25rem;
    border-top: 1px solid rgba(100, 120, 100, 0.2);
  }

  .save-row-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .save-name-input {
    flex: 1 1 12rem;
    min-width: 0;
    max-width: 22rem;
  }

  .save-ok {
    margin: 0.4rem 0 0;
    font-size: 0.85rem;
    color: #3d5c48;
  }

  .save-ok a {
    color: #2d6a4f;
    font-weight: 600;
  }

  @media (prefers-color-scheme: dark) {
    .save-ok {
      color: #a8c4a8;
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

  .mode-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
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

  .file-panel-after.ocr-table-hint {
    margin: 0.75rem 0 0;
    font-size: 0.8rem;
    line-height: 1.45;
    color: #3d5c48;
  }

  @media (prefers-color-scheme: dark) {
    .file-panel-after.ocr-table-hint {
      color: #a8c4a8;
    }
  }

  .pending-import-strip {
    margin: 0.75rem 0 0;
    padding: 0.65rem 0.75rem;
    border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--border, #c9c6cf) 75%, transparent);
    background: rgba(255, 255, 255, 0.45);
  }

  .pending-import-label {
    margin: 0 0 0.55rem;
    font-size: 0.78rem;
    line-height: 1.45;
    color: var(--text, #5c5668);
  }

  .pending-import-thumbs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin-bottom: 0.65rem;
  }

  .pending-import-fig {
    margin: 0;
    max-width: 112px;
  }

  .pending-import-img {
    display: block;
    width: 100%;
    max-height: 96px;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid rgba(0, 0, 0, 0.08);
  }

  .pending-import-cap {
    margin: 0.25rem 0 0;
    font-size: 0.68rem;
    line-height: 1.25;
    color: var(--text-muted, #7a7388);
    word-break: break-all;
  }

  .pending-import-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  .ocr-status {
    margin: 0 0 0.5rem;
    font-size: 0.88rem;
    font-weight: 600;
    color: #3d5c48;
  }

  .parcel-ocr-status {
    margin: 0.35rem 0 0;
  }

  @media (prefers-color-scheme: dark) {
    .ocr-status {
      color: #b8cbb8;
    }
  }

  .draw-mode-panel {
    margin-bottom: 0.85rem;
  }

  .draw-start-btn {
    width: 100%;
    margin-top: 0.25rem;
  }

  .mode-toggle-soft {
    flex-wrap: wrap;
    width: 100%;
    max-width: 100%;
  }

  .mode-toggle-soft .mode-btn {
    flex: 1 1 auto;
    min-width: 5.5rem;
  }

  .panel-hidden-mobile {
    display: none !important;
  }

  .map-panel-hidden {
    display: none !important;
  }

  .shell-mobile-fields .map-stage {
    display: none;
  }

  .shell-mobile-fields .map-panel {
    flex: 1;
    min-height: 0;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
  }

  .shell-mobile-map .map-stage {
    display: flex;
    flex: 1;
    min-height: min(68vh, 720px);
  }

  .shell-mobile-map .map-stage .map-canvas {
    min-height: min(62vh, 680px);
  }

  .draw-toolbar {
    flex-shrink: 0;
    padding: 0.65rem 1rem;
    background: color-mix(in srgb, var(--nav-bg, #fff) 92%, #c8d9c4);
    border-bottom: 1px solid rgba(90, 118, 90, 0.25);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
  }

  @media (prefers-color-scheme: dark) {
    .draw-toolbar {
      background: color-mix(in srgb, var(--nav-bg, #18191f) 88%, #2d4a38);
      border-bottom-color: rgba(120, 140, 120, 0.35);
    }
  }

  .draw-toolbar-hint {
    margin: 0 0 0.5rem;
    font-size: 0.82rem;
    line-height: 1.4;
    color: var(--text, #5c5668);
  }

  .draw-toolbar-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    align-items: center;
  }

  .btn-soft.active-soft {
    background: rgba(200, 220, 200, 0.95);
    border-color: rgba(80, 120, 90, 0.65);
    color: var(--text-h, #0d0b12);
  }

  @media (prefers-color-scheme: dark) {
    .btn-soft.active-soft {
      background: rgba(70, 95, 78, 0.75);
      border-color: rgba(130, 160, 140, 0.55);
      color: #e8ebe6;
    }
  }

  .map-bottom-tabs {
    flex-shrink: 0;
    display: flex;
    gap: 0;
    border-top: 1px solid rgba(90, 118, 90, 0.28);
    background: var(--nav-bg, #fff);
    padding: 0.35rem 0.5rem calc(0.35rem + env(safe-area-inset-bottom, 0));
    box-shadow: 0 -4px 18px rgba(0, 0, 0, 0.06);
    z-index: 500;
  }

  .map-bottom-tab {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    padding: 0.45rem 0.35rem;
    border: none;
    border-radius: 12px;
    background: transparent;
    color: var(--text, #5c5668);
    font-family: inherit;
    font-size: 0.78rem;
    font-weight: 650;
    cursor: pointer;
    transition:
      background 0.15s ease,
      color 0.15s ease;
  }

  .map-bottom-tab:hover {
    background: var(--code-bg, #f0efe8);
    color: var(--text-h, #0d0b12);
  }

  .map-bottom-tab.active {
    background: color-mix(in srgb, var(--accent, #2d6a4f) 16%, transparent);
    color: var(--text-h, #0d0b12);
  }

  .map-bottom-tab-icon {
    font-size: 1.25rem;
    line-height: 1;
  }

  @media (min-width: 768px) {
    .map-bottom-tabs {
      display: none;
    }
  }

  .map-add-fab-host {
    position: absolute;
    top: 0.65rem;
    right: 0.65rem;
    z-index: 1300;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.35rem;
    pointer-events: none;
  }

  .map-add-fab-host > * {
    pointer-events: auto;
  }

  .map-add-fab {
    width: 3rem;
    height: 3rem;
    border: none;
    border-radius: 50%;
    background: linear-gradient(
      145deg,
      color-mix(in srgb, var(--accent, #3d6b47) 88%, #1a3020),
      color-mix(in srgb, var(--accent, #3d6b47) 72%, #c9a227)
    );
    color: #fff;
    font-size: 1.65rem;
    font-weight: 300;
    line-height: 1;
    cursor: pointer;
    box-shadow:
      0 4px 16px rgba(45, 90, 60, 0.45),
      0 0 0 1px rgba(255, 255, 255, 0.2) inset;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: inherit;
    transition:
      transform 0.15s ease,
      filter 0.15s ease;
  }

  .map-add-fab:hover {
    filter: brightness(1.06);
    transform: scale(1.04);
  }

  .map-add-fab:focus-visible {
    outline: 2px solid var(--accent, #2d6a4f);
    outline-offset: 3px;
  }

  .map-add-fab-icon {
    display: block;
    margin-top: -2px;
  }

  .map-add-menu {
    margin: 0;
    padding: 0.35rem 0;
    list-style: none;
    min-width: min(17.5rem, calc(100vw - 2rem));
    border-radius: 14px;
    background: var(--nav-bg, #fff);
    border: 1px solid rgba(90, 118, 90, 0.28);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.14);
  }

  @media (prefers-color-scheme: dark) {
    .map-add-menu {
      background: var(--nav-bg, #18191f);
      border-color: rgba(120, 140, 120, 0.35);
    }
  }

  .map-add-menu-item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    width: 100%;
    padding: 0.65rem 1rem;
    border: none;
    background: transparent;
    cursor: pointer;
    text-align: left;
    font-family: inherit;
    transition: background 0.12s ease;
  }

  .map-add-menu-item:hover,
  .map-add-menu-item:focus-visible {
    background: color-mix(in srgb, var(--accent, #2d6a4f) 12%, transparent);
  }

  .map-add-menu-item:focus-visible {
    outline: none;
  }

  .map-add-menu-text {
    font-size: 0.92rem;
    font-weight: 650;
    color: var(--text-h, #0d0b12);
  }

  :global(.leaflet-tooltip.fv-lp-tt) {
    background: rgba(15, 23, 42, 0.82);
    color: #f8fafc;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    padding: 0.35rem 0.55rem;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    font-weight: 600;
    font-size: 0.72rem;
  }

  :global(.leaflet-tooltip.fv-lp-tt::before) {
    display: none;
  }

  :global(.fv-lp-title) {
    font-weight: 800;
    font-size: 0.8rem;
  }

  :global(.fv-lp-sub) {
    opacity: 0.88;
    font-weight: 500;
    margin-top: 0.1rem;
  }

  .map-grid-overlay {
    position: absolute;
    inset: 0;
    z-index: 350;
    pointer-events: none;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.09) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.09) 1px, transparent 1px);
    background-size: 48px 48px;
  }

  .map-glass-top {
    position: absolute;
    top: 0.65rem;
    left: 0.65rem;
    right: 0.65rem;
    z-index: 1200;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.65rem;
    padding: 0.55rem 0.75rem;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.55);
    border: 1px solid rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
    pointer-events: auto;
  }

  .map-glass-brand {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-weight: 800;
    font-size: 1rem;
    color: #fff;
    text-decoration: none;
    letter-spacing: -0.02em;
  }

  .map-glass-brand:hover {
    color: #86efac;
  }

  .map-glass-logo {
    font-size: 1.15rem;
  }

  .map-glass-search {
    flex: 1 1 12rem;
    min-width: 8rem;
    max-width: 22rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.65rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.15);
  }

  .map-glass-search-ico {
    opacity: 0.7;
    color: #e2e8f0;
  }

  .map-glass-search input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    font: inherit;
    font-size: 0.82rem;
    color: #f8fafc;
  }

  .map-glass-search input::placeholder {
    color: rgba(248, 250, 252, 0.55);
  }

  .map-glass-search input:focus {
    outline: none;
  }

  .map-glass-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .map-glass-select {
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    padding: 0.3rem 0.5rem;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(255, 255, 255, 0.1);
    color: #f8fafc;
    cursor: pointer;
  }

  .map-glass-add {
    font: inherit;
    font-weight: 700;
    font-size: 0.8rem;
    padding: 0.45rem 0.9rem;
    border: none;
    border-radius: 999px;
    background: #f8fafc;
    color: #0f172a;
    cursor: pointer;
    white-space: nowrap;
  }

  .map-glass-add:hover {
    filter: brightness(1.06);
  }

  .map-glass-user {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .map-glass-bell {
    width: 2.25rem;
    height: 2.25rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.1);
    cursor: pointer;
  }

  .map-glass-av {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #34d399, #3b82f6);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid rgba(255, 255, 255, 0.35);
  }

  .map-legend {
    position: absolute;
    left: 0.65rem;
    bottom: 5rem;
    z-index: 1100;
    padding: 0.65rem 0.75rem;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(12px);
    color: #e2e8f0;
    font-size: 0.72rem;
    max-width: 11rem;
    pointer-events: auto;
  }

  .map-legend-title {
    margin: 0 0 0.4rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.62rem;
    opacity: 0.85;
  }

  .map-leg-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 0.25rem;
  }

  .map-leg-row i {
    width: 0.65rem;
    height: 0.65rem;
    border-radius: 4px;
    flex-shrink: 0;
  }

  .map-field-drawer {
    position: absolute;
    top: 4.5rem;
    right: 0.65rem;
    bottom: 5.5rem;
    width: min(17rem, calc(100vw - 1.5rem));
    z-index: 1150;
    display: flex;
    flex-direction: column;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.52);
    border: 1px solid rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(14px);
    overflow: hidden;
    pointer-events: auto;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
  }

  .map-fd-head {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.65rem 0.75rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    color: #f8fafc;
  }

  .map-fd-title {
    margin: 0;
    font-size: 0.88rem;
    font-weight: 800;
  }

  .map-fd-x {
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
  }

  .map-fd-list {
    flex: 1;
    overflow: auto;
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .map-fd-card {
    display: flex;
    gap: 0.55rem;
    align-items: center;
    padding: 0.55rem 0.6rem;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.08);
    text-decoration: none;
    color: #f8fafc;
    transition: background 0.15s ease;
  }

  .map-fd-card:hover {
    background: rgba(255, 255, 255, 0.14);
  }

  .map-fd-thumb {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 8px;
    border: 2px solid #fff;
    flex-shrink: 0;
  }

  .map-fd-id {
    margin: 0;
    font-weight: 800;
    font-size: 0.85rem;
  }

  .map-fd-crop {
    margin: 0.08rem 0 0;
    font-size: 0.75rem;
    opacity: 0.9;
  }

  .map-fd-ha {
    margin: 0.08rem 0 0;
    font-size: 0.68rem;
    opacity: 0.7;
  }

  .map-fd-open {
    position: absolute;
    top: 4.6rem;
    right: 0.65rem;
    z-index: 1150;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.55);
    color: #fff;
    font-size: 1.1rem;
    cursor: pointer;
    border: 1px solid rgba(255, 255, 255, 0.15);
  }

  .map-dock {
    position: absolute;
    left: 50%;
    bottom: 0.85rem;
    transform: translateX(-50%);
    z-index: 1100;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.45rem 0.55rem;
    padding: 0.5rem 0.65rem;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.55);
    border: 1px solid rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(14px);
    color: #e2e8f0;
    font-size: 0.75rem;
    pointer-events: auto;
    max-width: calc(100vw - 1.5rem);
  }

  .map-dock-grp {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .map-dock-grp--wide {
    flex-wrap: wrap;
  }

  .map-dock-btn {
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
  }

  .map-dock-compass {
    padding: 0 0.25rem;
    opacity: 0.85;
  }

  .map-dock-label {
    margin-right: 0.15rem;
    opacity: 0.75;
    font-size: 0.68rem;
  }

  .map-dock-pill {
    font: inherit;
    font-size: 0.68rem;
    font-weight: 700;
    padding: 0.25rem 0.45rem;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: transparent;
    color: #e2e8f0;
    cursor: pointer;
  }

  .map-dock-pill--on {
    background: rgba(52, 211, 153, 0.35);
    border-color: #6ee7b7;
    color: #ecfdf5;
  }

  .map-dock-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-left: 0.35rem;
    font-size: 0.68rem;
    cursor: pointer;
    user-select: none;
  }

  .map-dock-icon {
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.06);
    color: rgba(248, 250, 252, 0.45);
    cursor: not-allowed;
  }

  .map-dock-coords {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0.45rem;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.25);
    font-size: 0.65rem;
    color: #cbd5e1;
  }

  .map-dock-ll {
    font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
    font-size: 0.68rem;
  }

  .map-hover-card {
    position: fixed;
    z-index: 2000;
    min-width: 14rem;
    max-width: min(18rem, calc(100vw - 2rem));
    padding: 0.75rem 0.85rem;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(12px);
    color: #f8fafc;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.45);
    pointer-events: auto;
  }

  .map-hc-title {
    margin: 0;
    font-weight: 800;
    font-size: 0.9rem;
  }

  .map-hc-sub {
    margin: 0.25rem 0 0;
    font-size: 0.78rem;
    opacity: 0.9;
  }

  .map-hc-meta,
  .map-hc-farm {
    margin: 0.2rem 0 0;
    font-size: 0.72rem;
    opacity: 0.8;
  }

  .map-hc-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.65rem;
  }

  .map-hc-a {
    font: inherit;
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.35rem 0.55rem;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: transparent;
    color: #f8fafc;
    cursor: pointer;
    text-decoration: none;
    text-align: center;
  }

  .map-hc-a--pri {
    background: #f8fafc;
    color: #0f172a;
    border-color: #f8fafc;
  }

  @media (max-width: 767px) {
    .map-glass-filters {
      display: none;
    }

    .map-field-drawer {
      top: auto;
      bottom: 4.5rem;
      height: 40vh;
      max-height: 320px;
    }

    .map-legend {
      display: none;
    }
  }

  .save-also-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin-top: 0.55rem;
    font-size: 0.82rem;
    color: var(--text, #4a5568);
    cursor: pointer;
  }

  .map-fd-empty {
    margin: 0;
    padding: 0.85rem;
    text-align: center;
    font-size: 0.82rem;
    color: var(--text, #4a5568);
    background: rgba(0, 0, 0, 0.04);
    border-radius: 8px;
  }

  .map-fd-empty a {
    color: #38a169;
    font-weight: 700;
  }

  /* ===== Add Land Area panel — refreshed UI ===== */

  /* Mode tabs (coords / file / draw) — segmented pill matching .op-seg */
  .ip-seg {
    display: inline-flex;
    border: 1px solid var(--border, #e2e8f0);
    border-radius: 10px;
    overflow: hidden;
    background: var(--nav-bg, #fff);
    margin-bottom: 0.85rem;
  }

  .ip-seg-btn {
    font: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 0.5rem 0.95rem;
    border: none;
    background: transparent;
    color: var(--text, #4a5568);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .ip-seg-btn + .ip-seg-btn {
    border-left: 1px solid var(--border, #e2e8f0);
  }

  .ip-seg-btn:hover {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 65%, transparent);
  }

  .ip-seg-btn--on {
    background: var(--accent, #3d6b47);
    color: #fff;
  }

  .ip-seg-btn--on:hover {
    background: var(--accent-hover, #2d5236);
    color: #fff;
  }

  .ip-seg-ico {
    font-size: 0.95rem;
    line-height: 1;
  }

  /* Upload card */
  .ip-upload-card {
    background: var(--nav-bg, #fff);
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 14px;
    padding: 1.1rem 1.15rem;
    margin-bottom: 1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .ip-upload-head {
    margin-bottom: 0.85rem;
  }

  .ip-upload-title {
    margin: 0 0 0.3rem;
    font-size: 1.02rem;
    font-weight: 700;
    color: var(--text-h, #2c2824);
  }

  .ip-upload-sub {
    margin: 0;
    font-size: 0.85rem;
    color: var(--text, #4a5568);
    line-height: 1.5;
  }

  .ip-upload-sub em {
    font-style: italic;
    color: var(--accent, #3d6b47);
  }

  .ip-dropzone {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    padding: 1.5rem 1rem;
    border: 2px dashed color-mix(in srgb, var(--accent, #3d6b47) 35%, var(--border, #dcd4c8));
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 35%, var(--nav-bg, #fff));
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
    text-align: center;
    color: var(--text, #4a5568);
  }

  .ip-dropzone:hover,
  .ip-dropzone--hover {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 65%, var(--nav-bg, #fff));
    border-color: var(--accent, #3d6b47);
  }

  .ip-dropzone--full {
    cursor: not-allowed;
    opacity: 0.7;
  }

  .ip-dropzone-ico {
    font-size: 2rem;
    line-height: 1;
    color: var(--accent, #3d6b47);
  }

  .ip-dropzone-title {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--text-h, #2c2824);
  }

  .ip-dropzone-sub {
    font-size: 0.78rem;
    color: var(--text, #4a5568);
  }

  .ip-dropzone-input {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .ip-thumbs {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 0.55rem;
    margin-top: 0.85rem;
  }

  .ip-thumb {
    margin: 0;
    background: #fff;
    border: 1px solid var(--border, #e2e8f0);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  }

  .ip-thumb-img {
    width: 100%;
    height: 96px;
    object-fit: cover;
    background: #f7fafc;
  }

  .ip-thumb-cap {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.5rem;
    font-size: 0.72rem;
    color: var(--text, #4a5568);
    background: var(--nav-bg, #fff);
    border-top: 1px solid var(--border, #e2e8f0);
  }

  .ip-thumb-idx {
    flex-shrink: 0;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 999px;
    background: var(--accent-soft, #e8f0e4);
    color: var(--accent, #3d6b47);
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.65rem;
  }

  .ip-thumb-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ip-thumb-x {
    flex-shrink: 0;
    width: 1.4rem;
    height: 1.4rem;
    border: 1px solid var(--border, #e2e8f0);
    border-radius: 6px;
    background: #fff;
    color: var(--text, #4a5568);
    cursor: pointer;
    line-height: 1;
    font-size: 0.95rem;
  }

  .ip-thumb-x:hover:not(:disabled) {
    border-color: #c53030;
    color: #c53030;
  }

  .ip-thumb-x:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .ip-upload-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    margin-top: 0.85rem;
  }

  .ip-upload-foot {
    margin: 0.65rem 0 0;
    font-size: 0.72rem;
    color: color-mix(in srgb, var(--text, #4a5568) 70%, transparent);
  }

  .ip-info {
    margin: 0.55rem 0 0;
    padding: 0.55rem 0.7rem;
    border-radius: 8px;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 70%, transparent);
    border: 1px solid color-mix(in srgb, var(--accent, #3d6b47) 30%, var(--border, #dcd4c8));
    color: var(--text-h, #2c2824);
    font-size: 0.85rem;
  }

  .ip-spinner {
    display: inline-block;
    width: 0.85rem;
    height: 0.85rem;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #fff;
    border-radius: 50%;
    animation: ip-spin 0.7s linear infinite;
    vertical-align: -0.15rem;
    margin-right: 0.35rem;
  }

  @keyframes ip-spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* Meta card */
  .ip-meta-card {
    margin-bottom: 0.85rem;
    background: var(--nav-bg, #fff);
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 12px;
    padding: 0.85rem 1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .ip-meta-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.55rem;
  }

  .ip-meta-eye {
    font-size: 0.7rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent, #3d6b47);
  }

  .ip-meta-x {
    width: 1.6rem;
    height: 1.6rem;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text, #4a5568);
    cursor: pointer;
    font-size: 1rem;
    line-height: 1;
  }

  .ip-meta-x:hover {
    background: var(--code-bg, #ebe6dc);
  }

  .ip-meta-dl {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 0.5rem 1rem;
  }

  .ip-meta-dl > div {
    min-width: 0;
  }

  .ip-meta-dl dt {
    margin: 0 0 0.1rem;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: color-mix(in srgb, var(--text, #4a5568) 70%, transparent);
  }

  .ip-meta-dl dd {
    margin: 0;
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--text-h, #2c2824);
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Parcel + segment table (read mode + per-row edit toggle) */
  .ip-parcel {
    background: var(--nav-bg, #fff);
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 14px;
    padding: 0.95rem 1rem 1rem;
    margin-bottom: 0.85rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .ip-parcel-head {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    margin-bottom: 0.7rem;
  }

  .ip-parcel-title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 800;
    color: var(--text-h, #2c2824);
    flex-shrink: 0;
  }

  .ip-parcel-meta {
    flex: 1;
    font-size: 0.78rem;
    color: color-mix(in srgb, var(--text, #4a5568) 75%, transparent);
  }

  .ip-parcel-del {
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    padding: 0.3rem 0.65rem;
    border: 1px solid color-mix(in srgb, #c53030 40%, var(--border, #dcd4c8));
    border-radius: 6px;
    background: #fff;
    color: #c53030;
    cursor: pointer;
  }

  .ip-parcel-del:hover {
    background: #fff5f5;
  }

  .ip-table-wrap {
    overflow-x: auto;
    border: 1px solid var(--border, #e2e8f0);
    border-radius: 10px;
    background: #fff;
  }

  .ip-seg-table {
    width: 100%;
    min-width: 640px;
    border-collapse: collapse;
    font-size: 0.86rem;
  }

  .ip-seg-table th {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 50%, var(--nav-bg, #fff));
    font-size: 0.7rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: color-mix(in srgb, var(--text, #4a5568) 80%, var(--accent, #3d6b47));
    padding: 0.55rem 0.65rem;
    text-align: left;
    border-bottom: 1px solid var(--border, #e2e8f0);
    white-space: nowrap;
  }

  .ip-th-num {
    width: 2.5rem;
    text-align: center !important;
  }

  .ip-th-coord {
    text-align: right !important;
  }

  .ip-th-len {
    text-align: right !important;
    width: 5.5rem;
  }

  .ip-th-act {
    width: 5rem;
  }

  .ip-seg-table tbody tr.ip-tr--editing td {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 65%, #fff);
  }

  @media (prefers-color-scheme: dark) {
    .ip-table-wrap {
      background: #1f2937;
      border-color: #374151;
    }
    .ip-seg-table th {
      background: #111827;
      color: #e2e8f0;
      border-bottom-color: #374151;
    }
    .ip-seg-table td {
      color: #e2e8f0;
      border-bottom-color: #2d3744;
    }
    .ip-seg-table tbody tr.ip-tr--editing td {
      background: color-mix(in srgb, #2f855a 25%, #1f2937);
    }
  }

  .ip-seg-table td {
    padding: 0.5rem 0.65rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border, #e2e8f0) 60%, transparent);
    color: var(--text-h, #2c2824);
    vertical-align: middle;
  }

  .ip-seg-table tbody tr:last-child td {
    border-bottom: none;
  }

  .ip-td-num {
    text-align: center;
  }

  .ip-num {
    display: inline-block;
    min-width: 1.3rem;
    font-size: 0.8rem;
    font-weight: 700;
    color: color-mix(in srgb, var(--text, #4a5568) 85%, var(--accent, #3d6b47));
  }

  .ip-td-coord {
    text-align: right;
    font-size: 0.85rem;
    cursor: text;
    transition: background 0.1s ease;
    border-radius: 4px;
  }

  .ip-td-coord:hover {
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 65%, transparent) !important;
    outline: 1px dashed color-mix(in srgb, var(--accent, #3d6b47) 50%, transparent);
    outline-offset: -2px;
  }

  .ip-td-len {
    text-align: right;
    font-size: 0.82rem;
    color: color-mix(in srgb, var(--text, #4a5568) 85%, transparent);
  }

  .ip-td-act {
    white-space: nowrap;
    text-align: right;
  }

  .ip-row-btn {
    width: 1.7rem;
    height: 1.7rem;
    margin-left: 0.2rem;
    border: 1px solid var(--border, #e2e8f0);
    border-radius: 6px;
    background: #fff;
    color: var(--text, #4a5568);
    cursor: pointer;
    font-size: 0.85rem;
    line-height: 1;
  }

  .ip-row-btn:hover {
    border-color: var(--accent, #3d6b47);
    color: var(--accent, #3d6b47);
  }

  .ip-row-btn--ok {
    background: var(--accent, #3d6b47);
    color: #fff;
    border-color: var(--accent, #3d6b47);
  }

  .ip-row-btn--ok:hover {
    background: var(--accent-hover, #2d5236);
    color: #fff;
  }

  .ip-row-btn--del:hover {
    border-color: #c53030;
    color: #c53030;
  }

  .ip-in-num,
  .ip-in-coord {
    width: 100%;
    text-align: right;
  }

  .ip-in-num {
    text-align: center;
  }

  .ip-parcel-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.7rem;
  }

  /* ===== Wizard (3-step Field creation flow) ===== */

  .wz {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .wz-stepper {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.85rem 0.95rem;
    background: var(--nav-bg, #fff);
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .wz-step {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    color: color-mix(in srgb, var(--text, #4a5568) 65%, transparent);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .wz-step--on {
    color: var(--text-h, #2c2824);
  }

  .wz-step--done {
    color: var(--accent, #3d6b47);
  }

  .wz-step-dot {
    flex-shrink: 0;
    width: 1.55rem;
    height: 1.55rem;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--border, #dcd4c8) 80%, transparent);
    background: var(--nav-bg, #fff);
    color: color-mix(in srgb, var(--text, #4a5568) 75%, transparent);
    font-size: 0.78rem;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
  }

  .wz-step--on .wz-step-dot {
    background: var(--accent, #3d6b47);
    border-color: var(--accent, #3d6b47);
    color: #fff;
  }

  .wz-step--done .wz-step-dot {
    background: color-mix(in srgb, var(--accent, #3d6b47) 18%, var(--nav-bg, #fff));
    border-color: var(--accent, #3d6b47);
    color: var(--accent, #3d6b47);
  }

  .wz-step-line {
    flex: 1;
    height: 2px;
    background: color-mix(in srgb, var(--border, #dcd4c8) 80%, transparent);
    border-radius: 2px;
  }

  .wz-step-line--done {
    background: color-mix(in srgb, var(--accent, #3d6b47) 70%, var(--border, #dcd4c8));
  }

  @media (max-width: 480px) {
    .wz-step-label {
      display: none;
    }
  }

  .wz-body {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .wz-actions {
    display: flex;
    justify-content: space-between;
    gap: 0.55rem;
    padding-top: 0.5rem;
    border-top: 1px solid color-mix(in srgb, var(--border, #dcd4c8) 60%, transparent);
  }

  .wz-actions .btn {
    min-width: 7rem;
  }

  /* Step 1 alternates */
  .wz-divider {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    margin: 0.35rem 0;
    color: color-mix(in srgb, var(--text, #4a5568) 65%, transparent);
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .wz-divider::before,
  .wz-divider::after {
    content: '';
    flex: 1;
    height: 1px;
    background: color-mix(in srgb, var(--border, #dcd4c8) 80%, transparent);
  }

  .wz-method-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
  }

  @media (max-width: 480px) {
    .wz-method-row {
      grid-template-columns: 1fr;
    }
  }

  .wz-method {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.85rem 1rem;
    background: var(--nav-bg, #fff);
    border: 1px solid var(--border, #dcd4c8);
    border-radius: 12px;
    cursor: pointer;
    text-align: left;
    font: inherit;
    transition: border-color 0.15s ease, background 0.15s ease, transform 0.06s ease;
  }

  .wz-method:hover {
    border-color: var(--accent, #3d6b47);
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 30%, var(--nav-bg, #fff));
  }

  .wz-method:active {
    transform: translateY(1px);
  }

  .wz-method-ico {
    width: 2.2rem;
    height: 2.2rem;
    flex-shrink: 0;
    border-radius: 10px;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 70%, var(--nav-bg, #fff));
    color: var(--accent, #3d6b47);
    font-size: 1.1rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .wz-method-text {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
  }

  .wz-method-title {
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--text-h, #2c2824);
  }

  .wz-method-sub {
    font-size: 0.75rem;
    color: color-mix(in srgb, var(--text, #4a5568) 75%, transparent);
  }

  /* Step 3 summary */
  .wz-summary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.55rem;
    padding: 0.85rem 1rem;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 35%, var(--nav-bg, #fff));
    border: 1px solid color-mix(in srgb, var(--accent, #3d6b47) 25%, var(--border, #dcd4c8));
    border-radius: 12px;
  }

  .wz-summary > div {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
  }

  .wz-summary-k {
    font-size: 0.68rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: color-mix(in srgb, var(--text, #4a5568) 75%, transparent);
  }

  .wz-summary-v {
    font-size: 1rem;
    font-weight: 800;
    color: var(--text-h, #2c2824);
  }

  .wz-form {
    margin-top: 0.25rem;
  }

  .wz-required {
    color: #c53030;
    font-style: normal;
    font-weight: 800;
  }

  .wz-map-actions {
    margin-top: 0.5rem;
  }

  /* Success banner shown on step 2 after OCR completes */
  .wz-ok {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.6rem 0.85rem;
    background: color-mix(in srgb, var(--accent-soft, #e8f0e4) 70%, var(--nav-bg, #fff));
    border: 1px solid color-mix(in srgb, var(--accent, #3d6b47) 35%, var(--border, #dcd4c8));
    border-radius: 10px;
    color: var(--text-h, #2c2824);
    font-size: 0.88rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .wz-ok-ico {
    flex-shrink: 0;
    width: 1.55rem;
    height: 1.55rem;
    border-radius: 50%;
    background: var(--accent, #3d6b47);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 0.85rem;
  }

  .wz-ok-text {
    margin: 0;
    flex: 1;
    line-height: 1.4;
  }

  .wz-ok-x {
    width: 1.6rem;
    height: 1.6rem;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-size: 1rem;
    line-height: 1;
  }

  .wz-ok-x:hover {
    background: var(--code-bg, #ebe6dc);
  }

  /* Draw mode: every map overlay with this class lets clicks pass through
     to the Leaflet canvas. Each overlay element opts in via
     class:overlay-muted={drawActive}. The draw-toolbar itself stays
     interactive and is lifted with a high z-index. */
  .overlay-muted {
    pointer-events: none !important;
    opacity: 0.4 !important;
    transition:
      opacity 0.18s ease,
      filter 0.18s ease;
  }
  .draw-toolbar {
    z-index: 2000;
  }
</style>
