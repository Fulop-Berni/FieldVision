import { tesseractRecognizeDataUrl, tesseractRecognizeFile } from './tesseractOcr'
import {
  tryParseSegmentRowsFromText,
  type SegmentRowData,
} from './segmentTable'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)
  ?.replace(/\/$/, '')
  ?.trim()

export type DocumentExtractApiResponse = {
  ok: boolean
  method: 'gemini' | 'ollama' | 'none'
  text?: string
  rows?: SegmentRowData[]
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
  used: 'gemini' | 'ollama' | 'tesseract' | 'none'
}> {
  if (API_BASE) {
    const r = await postDocumentExtract(file, signal)
    if (r.ok && r.rows && r.rows.length > 0) {
      return {
        text: rowsToLineText(r.rows),
        apiRows: r.rows.map((x) => ({ ...x })),
        used: r.method === 'ollama' ? 'ollama' : 'gemini',
      }
    }
    if (r.ok && r.text?.trim()) {
      const fromTable = tryParseSegmentRowsFromText(r.text.trim())
      if (fromTable && fromTable.length > 0) {
        return {
          text: rowsToLineText(fromTable),
          apiRows: fromTable.map((x) => ({ ...x })),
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
      used: 'tesseract',
    }
  }
  return { text: t, apiRows: null, used: t ? 'tesseract' : 'none' }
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
  combinedLineText: string
  used: 'gemini' | 'ollama' | 'tesseract' | 'mixed' | 'none'
}

/**
 * Több okmánykép sorrendben (pl. tördelt „Lungime segmente” tábla): képenként AI/OCR,
 * majd a szegmens-sorok összefűzése — csak a táblázat értékei, nem a rajz/szöveg.
 */
export async function extractSegmentRowsFromImageFiles(
  files: File[],
  signal?: AbortSignal,
): Promise<ExtractMultiImagesResult> {
  if (files.length === 0) {
    return { rows: null, combinedLineText: '', used: 'none' }
  }

  const merged: SegmentRowData[] = []
  const rawChunks: string[] = []
  let anyGemini = false
  let anyOllama = false
  let anyTess = false

  for (let i = 0; i < files.length; i++) {
    const file = files[i]!
    const r = await extractTextFromImageFilePreferAi(file, signal)
    const label = `[${i + 1}/${files.length}]`

    if (r.apiRows && r.apiRows.length > 0) {
      merged.push(...r.apiRows.map((x) => ({ ...x })))
      if (r.used === 'ollama') anyOllama = true
      else if (r.used === 'gemini') anyGemini = true
      else if (r.used === 'tesseract') anyTess = true
      continue
    }

    const trimmed = r.text?.trim() ?? ''
    if (trimmed) {
      const fromTable = tryParseSegmentRowsFromText(trimmed)
      if (fromTable && fromTable.length > 0) {
        merged.push(...fromTable.map((x) => ({ ...x })))
        if (r.used === 'tesseract') anyTess = true
        continue
      }
      rawChunks.push(`${label}\n${trimmed}`)
    }
    if (r.used === 'tesseract' && trimmed) anyTess = true
  }

  let rows: SegmentRowData[] | null =
    merged.length > 0 ? merged : null

  const joinedFallback = rawChunks.join('\n\n')
  if ((!rows || rows.length < 3) && joinedFallback) {
    const parsed = tryParseSegmentRowsFromText(joinedFallback)
    if (parsed && parsed.length > 0) rows = parsed.map((x) => ({ ...x }))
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

  return { rows, combinedLineText, used }
}
