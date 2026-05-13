import { tesseractRecognizeDataUrl, tesseractRecognizeFile } from './tesseractOcr'
import {
  tryParseSegmentRowsFromText,
  type SegmentRowData,
} from './segmentTable'
import { parseStereoNumber } from './parseStereo70Text'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)
  ?.replace(/\/$/, '')
  ?.trim()

export type DocumentExtractMeta = {
  cadastralNo?: string | null
  landBookNo?: string | null
  locality?: string | null
  surfaceMp?: string | null
  category?: string | null
  intravilan?: string | null
  parcel?: string | null
  tarla?: string | null
  topo?: string | null
  owner?: string | null
}

const META_KEYS: Array<keyof DocumentExtractMeta> = [
  'cadastralNo',
  'landBookNo',
  'locality',
  'surfaceMp',
  'category',
  'intravilan',
  'parcel',
  'tarla',
  'topo',
  'owner',
]

export type DocumentExtractApiResponse = {
  ok: boolean
  method: 'gemini' | 'ollama' | 'none'
  text?: string
  rows?: SegmentRowData[]
  meta?: DocumentExtractMeta | null
  message?: string
}

export function rowsToLineText(rows: SegmentRowData[]): string {
  return rows
    .map(
      (r) =>
        `${r.punctInceput} ${r.startE} ${r.startN} ${r.punctSfarsit} ${r.endE} ${r.endN}`,
    )
    .join('\n')
}

export async function postDocumentExtract(
  file: File,
  signal?: AbortSignal,
): Promise<DocumentExtractApiResponse> {
  if (!API_BASE) {
    return { ok: false, method: 'none' }
  }
  const form = new FormData()
  form.append('image', file)
  const r = await fetch(
    `${API_BASE}/field-geometry/document-extract`,
    { method: 'POST', body: form, signal },
  )
  if (!r.ok) {
    return { ok: false, method: 'none' }
  }
  return (await r.json()) as DocumentExtractApiResponse
}

export async function dataUrlToFile(
  dataUrl: string,
  name: string,
): Promise<File> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return new File([blob], name, { type: blob.type || 'image/png' })
}

/**
 * 1) Ha a szerveren be van álítva Gemini (ingyenes kvóta) vagy Ollama, az fut először;
 * 2) különben / ha az AI üres, Tesseract.
 */
export async function extractTextFromImageFilePreferAi(
  file: File,
  signal?: AbortSignal,
): Promise<{
  text: string
  apiRows: SegmentRowData[] | null
  meta: DocumentExtractMeta | null
  used: 'gemini' | 'ollama' | 'tesseract' | 'none'
}> {
  if (API_BASE) {
    const r = await postDocumentExtract(file, signal)
    if (r.ok && r.rows && r.rows.length > 0) {
      return {
        text: rowsToLineText(r.rows),
        apiRows: r.rows.map((x) => ({ ...x })),
        meta: r.meta ?? null,
        used: r.method === 'ollama' ? 'ollama' : 'gemini',
      }
    }
    if (r.ok && r.text?.trim()) {
      const fromTable = tryParseSegmentRowsFromText(r.text.trim())
      if (fromTable && fromTable.length > 0) {
        return {
          text: rowsToLineText(fromTable),
          apiRows: fromTable.map((x) => ({ ...x })),
          meta: r.meta ?? null,
          used: r.method === 'ollama' ? 'ollama' : 'gemini',
        }
      }
    }
  }
  const t = await tesseractRecognizeFile(file)
  const trimmed = t?.trim() ?? ''
  const fromTess = trimmed ? tryParseSegmentRowsFromText(trimmed) : null
  if (fromTess && fromTess.length > 0) {
    return {
      text: rowsToLineText(fromTess),
      apiRows: fromTess.map((x) => ({ ...x })),
      meta: null,
      used: 'tesseract',
    }
  }
  return { text: t, apiRows: null, meta: null, used: t ? 'tesseract' : 'none' }
}

/**
 * Két bélyegkép (1. / 2. lap): szeletenként ugyanaz, mint a fájlfeltöltés, majd a szövegek egymás alá fűzve.
 */
export async function extractTextFromDocumentSlots(
  photoSlots: [string | null, string | null],
  preferFile: { slot: 0 | 1; file: File } | null,
  signal?: AbortSignal,
): Promise<{
  text: string
  lastApiRows: SegmentRowData[] | null
  used: 'gemini' | 'ollama' | 'tesseract' | 'mixed' | 'none'
}> {
  const parts: string[] = []
  let lastApiRows: SegmentRowData[] | null = null
  let anyAi = false
  let anyTess = false
  let lastAiMethod: 'gemini' | 'ollama' = 'gemini'

  for (const slot of [0, 1] as const) {
    const u = photoSlots[slot]
    if (!u) continue

    const file: File | null =
      preferFile && preferFile.slot === slot
        ? preferFile.file
        : await dataUrlToFile(
            u,
            slot === 0 ? 'parcel-a.png' : 'parcel-b.png',
          ).catch(() => null)
    if (!file) {
      const t = await tesseractRecognizeDataUrl(u)
      if (t) {
        parts.push(t)
        anyTess = true
      }
      continue
    }

    if (API_BASE) {
      const r = await postDocumentExtract(file, signal)
      if (r.ok && r.rows && r.rows.length > 0) {
        parts.push(rowsToLineText(r.rows))
        lastApiRows = r.rows.map((x) => ({ ...x }))
        anyAi = true
        lastAiMethod = r.method === 'ollama' ? 'ollama' : 'gemini'
        continue
      }
      if (r.ok && r.text?.trim()) {
        const fromTable = tryParseSegmentRowsFromText(r.text.trim())
        if (fromTable && fromTable.length > 0) {
          parts.push(rowsToLineText(fromTable))
          lastApiRows = fromTable.map((x) => ({ ...x }))
          anyAi = true
          lastAiMethod = r.method === 'ollama' ? 'ollama' : 'gemini'
          continue
        }
      }
    }

    const t =
      preferFile && preferFile.slot === slot
        ? await tesseractRecognizeFile(preferFile.file)
        : await tesseractRecognizeDataUrl(u)
    if (t) {
      const p = t.trim() ? tryParseSegmentRowsFromText(t.trim()) : null
      if (p && p.length > 0) {
        parts.push(rowsToLineText(p))
        lastApiRows = p.map((x) => ({ ...x }))
        anyTess = true
      } else {
        parts.push(t)
        anyTess = true
      }
    }
  }

  if (parts.length === 0) {
    return { text: '', lastApiRows: null, used: 'none' }
  }
  if (anyAi && anyTess) {
    return { text: parts.join('\n\n'), lastApiRows, used: 'mixed' }
  }
  if (anyAi) {
    return { text: parts.join('\n\n'), lastApiRows, used: lastAiMethod }
  }
  return { text: parts.join('\n\n'), lastApiRows, used: 'tesseract' }
}

export type ExtractMultiImagesResult = {
  rows: SegmentRowData[] | null
  meta: DocumentExtractMeta | null
  combinedLineText: string
  used: 'gemini' | 'ollama' | 'tesseract' | 'mixed' | 'none'
  /** Sorok száma, amelyeket a deduplikáció dobott (csak az AI-rows úton). */
  duplicatesDropped: number
}

/** Két meta-objektum összefűzése: első nem-null érték nyer mezőnként. */
export function mergeMeta(
  a: DocumentExtractMeta | null,
  b: DocumentExtractMeta | null,
): DocumentExtractMeta | null {
  if (!a && !b) return null
  const out: DocumentExtractMeta = {}
  let any = false
  for (const k of META_KEYS) {
    const va = a?.[k]
    const vb = b?.[k]
    const v = (va !== null && va !== undefined && String(va).trim() !== '')
      ? va
      : (vb !== null && vb !== undefined && String(vb).trim() !== '')
        ? vb
        : null
    if (v !== null && v !== undefined) {
      out[k] = String(v)
      any = true
    }
  }
  return any ? out : null
}

const DEDUP_TOL_M = 0.001 // 1 mm

function rowKey(r: SegmentRowData): string | null {
  const e1 = parseStereoNumber(r.startE)
  const n1 = parseStereoNumber(r.startN)
  const e2 = parseStereoNumber(r.endE)
  const n2 = parseStereoNumber(r.endN)
  if (e1 === null || n1 === null || e2 === null || n2 === null) return null
  // Quantize to mm to make near-equal floats compare equal as keys.
  const q = (x: number) => Math.round(x / DEDUP_TOL_M)
  return `${q(e1)}|${q(n1)}|${q(e2)}|${q(n2)}`
}

/**
 * Több lapból érkező szegmens-listák egyesítése: a numerikus (E,N) tuple alapján
 * azonos sorokat egyszer tartja meg. Az első előfordulás nyer (megőrzi az adott lap
 * `punctInceput` / `punctSfarsit` címkéit).
 */
export function mergeAndDedupeRows(
  rowsByImage: SegmentRowData[][],
): SegmentRowData[] {
  const seen = new Set<string>()
  const out: SegmentRowData[] = []
  for (const list of rowsByImage) {
    for (const r of list) {
      const key = rowKey(r)
      if (key === null) {
        // Unparseable row: keep it as-is so the user can fix; key it on the strings.
        const fallback = `${r.startE}|${r.startN}|${r.endE}|${r.endN}`
        if (seen.has(fallback)) continue
        seen.add(fallback)
        out.push({ ...r })
        continue
      }
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ ...r })
    }
  }
  return out
}

/**
 * Több okmánykép sorrendben (pl. tördelt „Lungime segmente” tábla): képenként AI/OCR,
 * majd a szegmens-sorok deduplikált egyesítése — csak a táblázat értékei.
 *
 * `onProgress` opcionális — minden kép feldolgozása ELŐTT meghívjuk
 * `(current, total)` 1-indexed számokkal, hogy a hívó UI haladás-jelzőt mutathasson.
 */
export async function extractSegmentRowsFromImageFiles(
  files: File[],
  signal?: AbortSignal,
  onProgress?: (current: number, total: number) => void,
): Promise<ExtractMultiImagesResult> {
  if (files.length === 0) {
    return {
      rows: null,
      meta: null,
      combinedLineText: '',
      used: 'none',
      duplicatesDropped: 0,
    }
  }

  const rowsByImage: SegmentRowData[][] = []
  const rawChunks: string[] = []
  let mergedMeta: DocumentExtractMeta | null = null
  let anyGemini = false
  let anyOllama = false
  let anyTess = false

  for (let i = 0; i < files.length; i++) {
    if (onProgress) {
      try {
        onProgress(i + 1, files.length)
      } catch {
        /* ignore consumer errors */
      }
    }
    const file = files[i]!
    const r = await extractTextFromImageFilePreferAi(file, signal)
    const label = `[${i + 1}/${files.length}]`

    if (r.meta) mergedMeta = mergeMeta(mergedMeta, r.meta)

    if (r.apiRows && r.apiRows.length > 0) {
      rowsByImage.push(r.apiRows.map((x) => ({ ...x })))
      if (r.used === 'ollama') anyOllama = true
      else if (r.used === 'gemini') anyGemini = true
      else if (r.used === 'tesseract') anyTess = true
      continue
    }

    const trimmed = r.text?.trim() ?? ''
    if (trimmed) {
      const fromTable = tryParseSegmentRowsFromText(trimmed)
      if (fromTable && fromTable.length > 0) {
        rowsByImage.push(fromTable.map((x) => ({ ...x })))
        if (r.used === 'tesseract') anyTess = true
        continue
      }
      rawChunks.push(`${label}\n${trimmed}`)
    }
    if (r.used === 'tesseract' && trimmed) anyTess = true
  }

  const totalBeforeDedup = rowsByImage.reduce((acc, l) => acc + l.length, 0)
  const merged = mergeAndDedupeRows(rowsByImage)
  const duplicatesDropped = Math.max(0, totalBeforeDedup - merged.length)
  let rows: SegmentRowData[] | null = merged.length > 0 ? merged : null

  const joinedFallback = rawChunks.join('\n\n')
  if ((!rows || rows.length < 3) && joinedFallback) {
    const parsed = tryParseSegmentRowsFromText(joinedFallback)
    if (parsed && parsed.length > 0) {
      rows = mergeAndDedupeRows([rows ?? [], parsed])
    }
  }

  const combinedLineText = rows?.length
    ? rowsToLineText(rows)
    : joinedFallback

  let used: ExtractMultiImagesResult['used'] = 'none'
  if (anyGemini || anyOllama || anyTess) {
    const aiParts = Number(anyGemini) + Number(anyOllama)
    if (aiParts && anyTess) used = 'mixed'
    else if (anyGemini || anyOllama) used = anyOllama ? 'ollama' : 'gemini'
    else used = 'tesseract'
  }

  return { rows, meta: mergedMeta, combinedLineText, used, duplicatesDropped }
}
