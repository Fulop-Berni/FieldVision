import { checkStereo70Bounds } from './crs/stereo70'
import { parseStereoNumber } from './parseStereo70Text'

export type SegmentRowData = {
  punctInceput: string
  startE: string
  startN: string
  punctSfarsit: string
  endE: string
  endN: string
}

export type SegmentRingResult =
  | { ok: true; ring: [number, number][] }
  | { ok: false; message: string }

const EPS = 0.08

function closeEnough(a: [number, number], b: [number, number]): boolean {
  return Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS
}

/** Build a closed Stereo 70 polygon ring (E/N i.e. X/Y) from Carte Funciară "Lungime segmente" rows. */
export function segmentRowsToRing(rows: SegmentRowData[]): SegmentRingResult {
  type Parsed = { pi: number; e1: number; n1: number; e2: number; n2: number }
  const parsedRows: Parsed[] = []

  for (const r of rows) {
    const e1 = parseStereoNumber(r.startE)
    const n1 = parseStereoNumber(r.startN)
    const e2 = parseStereoNumber(r.endE)
    const n2 = parseStereoNumber(r.endN)
    if (e1 === null && n1 === null && e2 === null && n2 === null) continue
    if (e1 === null || n1 === null || e2 === null || n2 === null) {
      return {
        ok: false,
        message:
          'Hiányos sor — mind a négy koordinátát töltsd ki (X kezdő, Y kezdő, X vége, Y vége).',
      }
    }
    const pi = Number.parseFloat(String(r.punctInceput).replace(',', '.')) || 0
    parsedRows.push({ pi, e1, n1, e2, n2 })
  }

  if (parsedRows.length === 0) {
    return { ok: false, message: 'Adj meg legalább egy kitöltött szegmens sort.' }
  }

  parsedRows.sort((a, b) => a.pi - b.pi)

  const ring: [number, number][] = []
  for (const row of parsedRows) {
    const p1: [number, number] = [row.e1, row.n1]
    const p2: [number, number] = [row.e2, row.n2]
    if (ring.length === 0) {
      ring.push(p1)
    } else if (!closeEnough(ring[ring.length - 1]!, p1)) {
      ring.push(p1)
    }
    ring.push(p2)
  }

  const dedup: [number, number][] = []
  for (const p of ring) {
    if (dedup.length === 0 || !closeEnough(dedup[dedup.length - 1]!, p)) dedup.push(p)
  }

  if (dedup.length >= 3 && !closeEnough(dedup[0]!, dedup[dedup.length - 1]!)) {
    dedup.push([dedup[0]![0], dedup[0]![1]])
  }

  if (dedup.length < 3) {
    return { ok: false, message: 'Legalább 3 különböző pont kell a parcella határához.' }
  }

  for (const [e, n] of dedup) {
    const b = checkStereo70Bounds(e, n)
    if (b) return { ok: false, message: b }
  }

  return { ok: true, ring: dedup }
}

export function segmentLengthM(e1: number, n1: number, e2: number, n2: number): number {
  return Math.hypot(e2 - e1, n2 - n1)
}

/**
 * Format a Stereo 70 coordinate in Romanian/European notation (period = thousands,
 * comma = decimal), e.g. `431548.951` → `431.548,951`. Unparseable input is returned
 * as-is so the user can correct it in place.
 */
export function formatStereoEuropean(raw: string): string {
  const v = parseStereoNumber(raw)
  if (v === null) return raw
  const sign = v < 0 ? '-' : ''
  const abs = Math.abs(v)
  const intPart = Math.floor(abs)
  const fracPart = Math.round((abs - intPart) * 1000)
  const intStr = intPart.toString()
  // group thousands with period
  const grouped = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fracStr = fracPart.toString().padStart(3, '0')
  return `${sign}${grouped},${fracStr}`
}

/** Format a segment length in European notation: `193.7` → `193,7 m`. */
export function formatLengthEuropean(meters: number, decimals = 1): string {
  if (!Number.isFinite(meters)) return '—'
  const sign = meters < 0 ? '-' : ''
  const abs = Math.abs(meters)
  const factor = Math.pow(10, decimals)
  const rounded = Math.round(abs * factor) / factor
  const intPart = Math.floor(rounded)
  const fracPart = Math.round((rounded - intPart) * factor)
  const intStr = intPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fracStr = decimals > 0 ? `,${fracPart.toString().padStart(decimals, '0')}` : ''
  return `${sign}${intStr}${fracStr} m`
}

export function createEmptySegmentRow(): SegmentRowData {
  return {
    punctInceput: '',
    startE: '',
    startN: '',
    punctSfarsit: '',
    endE: '',
    endN: '',
  }
}

const COORD_LO = 200_000
const E_N_SPLIT = 520_000
const CHAIN_TOL = 1.0

/**
 * Text → segment rows; tolerant of three known input shapes:
 *  1. Strict Lungime export: 6+ fields per line — `punct început, X, Y, punct sfârșit, X, Y[, length]`.
 *  2. Legacy: plain `E N` lines for a polygon (doesn't populate the segment table).
 *  3. OCR-mangled Lungime: alternating two-N / two-E lines like `2] 431,… 3[ 431,…| 19,3`.
 */
export function tryParseSegmentRowsFromText(text: string): SegmentRowData[] | null {
  const strict = tryParseSegmentRowsFromTextStrict(text)
  if (strict) return strict
  const nnEe = tryParseLungimeOcrNNEE(text)
  if (nnEe) return nnEe
  const fuzzy = tryParseSegmentRowsFuzzyTokenWalk(text)
  if (fuzzy && fuzzy.length > 0) return fuzzy
  return tryParseSegmentRowsFuzzyByLines(text)
}

function tryParseSegmentRowsFromTextStrict(text: string): SegmentRowData[] | null {
  const lines = text.split(/\r?\n/)
  const out: SegmentRowData[] = []

  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const tokens = t.split(/[\s\t;]+/).filter(Boolean)
    if (tokens.length < 6) continue

    const eStart = parseStereoNumber(tokens[1]!)
    const nStart = parseStereoNumber(tokens[2]!)
    const eEnd = parseStereoNumber(tokens[4]!)
    const nEnd = parseStereoNumber(tokens[5]!)
    if (
      eStart !== null &&
      nStart !== null &&
      eEnd !== null &&
      nEnd !== null &&
      eStart > 50_000 &&
      nStart > 50_000 &&
      eEnd > 50_000 &&
      nEnd > 50_000
    ) {
      out.push({
        punctInceput: tokens[0] ?? '',
        startE: tokens[1] ?? '',
        startN: tokens[2] ?? '',
        punctSfarsit: tokens[3] ?? '',
        endE: tokens[4] ?? '',
        endN: tokens[5] ?? '',
      })
    }
  }

  return out.length > 0 ? out : null
}

function feq(a: number, b: number): boolean {
  return Math.abs(a - b) < CHAIN_TOL
}

/** Extract coord-shaped numbers from a single line; segment lengths under ~2 km are filtered out. */
function extractBigCoordsFromLine(line: string): number[] {
  const cleaned = line
    .replaceAll('|', ' ')
    .replaceAll('[', ' ')
    .replaceAll(']', ' ')
    .replaceAll('(', ' ')
    .replaceAll(')', ' ')
  const parts = cleaned.split(/[\s\t;]+/).filter(Boolean)
  const out: number[] = []
  for (const p of parts) {
    const n = parseStereoNumber(p.replace(/^[|]|[|]$/g, ''))
    if (n === null) continue
    if (n >= COORD_LO && n < 800_000) {
      out.push(n)
    }
  }
  return out
}

/**
 * Classify a two-number line as either an east-east pair (400-500k) or a north-north pair (520k+).
 * (Romanian Stereo 70 typically lands around E ~ 431k, N ~ 544k.)
 */
function classTwoCoordLine(a: number, b: number): 'ee' | 'nn' | null {
  if (a < COORD_LO || b < COORD_LO) return null
  if (a >= E_N_SPLIT && b >= E_N_SPLIT) return 'nn'
  if (a < E_N_SPLIT && b < E_N_SPLIT) return 'ee'
  return null
}

function tryParseLungimeOcrNNEE(text: string): SegmentRowData[] | null {
  const lines = text.split(/\r?\n/)
  const nn: [number, number][] = []
  const ee: [number, number][] = []

  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    if (/^lungime\b/i.test(t) && t.length < 30) continue
    if (/valorile\s+lungimilor/i.test(t)) continue
    if (/^1\)\s*valorile/i.test(t)) continue
    if (/\bx[\/\s]?\s*y\b/i.test(t) && /\bsegment\b/i.test(t)) continue
    if (/^=\s*\(?\s*m\s*\)?/i.test(t)) continue
    if (/^x[\/\s]y/i.test(t) && t.length < 20) continue

    const bigs = extractBigCoordsFromLine(t)
    if (bigs.length < 2) continue

    if (bigs.length === 2) {
      const k = classTwoCoordLine(bigs[0]!, bigs[1]!)
      if (k === 'nn') nn.push([bigs[0]!, bigs[1]!])
      else if (k === 'ee') ee.push([bigs[0]!, bigs[1]!])
      continue
    }

    for (let i = 0; i + 1 < bigs.length; i += 1) {
      const a = bigs[i]!
      const b = bigs[i + 1]!
      if (a < COORD_LO || b < COORD_LO) continue
      const k = classTwoCoordLine(a, b)
      if (k === 'nn') {
        nn.push([a, b])
        i += 1
      } else if (k === 'ee') {
        ee.push([a, b])
        i += 1
      }
    }
  }

  if (nn.length < 3 || ee.length < 2) return null

  const nN = nn.length
  for (let i = 0; i + 1 < nN; i++) {
    if (!feq(nn[i]![1], nn[i + 1]![0])) return null
  }
  if (nN >= 4) {
    if (!feq(nn[nN - 1]![1], nn[0]![0])) return null
  }

  if (nN !== 4) return null
  if (ee.length !== 3) return null

  if (!feq(ee[0]![1], ee[1]![0]) || !feq(ee[1]![1], ee[2]![0])) return null

  const E1 = ee[2]![1]!
  const N1 = nn[0]![0]!
  const E2 = ee[0]![0]!
  const N2 = nn[0]![1]!
  const E3 = ee[0]![1]!
  const N3 = nn[1]![1]!
  const E4 = ee[1]![1]!
  const N4 = nn[2]![1]!

  if (!feq(N2, nn[1]![0]) || !feq(N3, nn[2]![0]) || !feq(N4, nn[3]![0]) || !feq(N1, nn[3]![1])) {
    return null
  }

  const pts: [number, number][] = [
    [E1, N1],
    [E2, N2],
    [E3, N3],
    [E4, N4],
  ]

  const rows: SegmentRowData[] = []
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const [e1, n1] = pts[i]!
    const [e2, n2] = pts[j]!
    rows.push({
      punctInceput: String(i + 1),
      startE: fmtStereoCoord(e1),
      startN: fmtStereoCoord(n1),
      punctSfarsit: String(j + 1),
      endE: fmtStereoCoord(e2),
      endN: fmtStereoCoord(n2),
    })
  }
  return rows
}

/** Typical 10–2000 m; requires an explicit decimal mark so plain `431` isn't misread as a length. */
function isLikelySegmentLengthMeters(token: string): boolean {
  if (isSmallPointId(token)) return false
  const t = token.replace(/^[=~]/, '')
  if (!/\d[.,]\d/.test(t) && !/[.,]\d/.test(t)) return false
  const n = parseStereoNumber(t)
  if (n === null) return false
  return n > 0.05 && n < 2_000
}

function isSmallPointId(token: string): boolean {
  const t = token.replace(/^[#*•]/, '')
  if (!/^\d{1,3}$/.test(t)) return false
  const v = Number.parseInt(t, 10)
  return v >= 1 && v <= 999
}

function isStereoishCoordValue(n: number): boolean {
  return n >= COORD_LO && n < 800_000
}

/**
 * Fragmented OCR: sliding window over all tokens in the document, looking for
 * (Punct început, E, N, Punct sfârșit, E, N). An optional "Lungime (m)" may appear at
 * the end of the row or between n1 and p2.
 */
function tryParseSegmentRowsFuzzyTokenWalk(text: string): SegmentRowData[] | null {
  const tokens = tokenizeSegmentOcrText(text)
  if (tokens.length < 6) return null
  const rows: SegmentRowData[] = []
  let i = 0
  const seen = new Set<string>()
  while (i + 5 < tokens.length) {
    if (!isSmallPointId(tokens[i]!)) {
      i += 1
      continue
    }
    const pi = tokens[i]!.replace(/^[#*•]/, '')
    const e1s = cleanCoordToken(tokens[i + 1]!)
    const n1s = cleanCoordToken(tokens[i + 2]!)
    let k = i + 3
    if (k >= tokens.length) break
    if (isLikelySegmentLengthMeters(tokens[k]!)) k += 1
    if (k >= tokens.length) {
      i += 1
      continue
    }
    if (!isSmallPointId(tokens[k]!)) {
      i += 1
      continue
    }
    const ps = tokens[k]!.replace(/^[#*•]/, '')
    if (k + 2 >= tokens.length) break
    const e2s = cleanCoordToken(tokens[k + 1]!)
    const n2s = cleanCoordToken(tokens[k + 2]!)
    const e1 = parseStereoNumber(e1s)
    const n1 = parseStereoNumber(n1s)
    const e2 = parseStereoNumber(e2s)
    const n2 = parseStereoNumber(n2s)
    if (e1 === null || n1 === null || e2 === null || n2 === null) {
      i += 1
      continue
    }
    if (
      !isStereoishCoordValue(e1) ||
      !isStereoishCoordValue(n1) ||
      !isStereoishCoordValue(e2) ||
      !isStereoishCoordValue(n2)
    ) {
      i += 1
      continue
    }
    const key = `${e1.toFixed(2)},${n1.toFixed(2)}|${e2.toFixed(2)},${n2.toFixed(2)}`
    if (seen.has(key)) {
      i = k + 3
      continue
    }
    seen.add(key)
    rows.push({
      punctInceput: pi,
      startE: e1s,
      startN: n1s,
      punctSfarsit: ps,
      endE: e2s,
      endN: n2s,
    })
    i = k + 3
  }
  return rows.length > 0 ? rows : null
}

function cleanCoordToken(s: string): string {
  return s
    .replace(/^[XxYy][:\s]*/u, '')
    .replace(/^[|]|[|]$/g, '')
    .replace(/^[=~]/, '')
    .trim()
}

function tokenizeSegmentOcrText(text: string): string[] {
  const noNotes = text
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trim()
      if (/^lungime\b/i.test(t) && t.length < 40) return ''
      if (/valorile\s+lungimilor/i.test(t)) return ''
      if (/^x[\/\s]y/i.test(t) && t.length < 20) return ''
      if (/punct\s+(î|i)nceput/i.test(t)) return ''
      if (/^segment\b/i.test(t) && t.length < 20) return ''
      if (/^1\)\s*valorile/i.test(t)) return ''
      if (/\bx[\/\s]?\s*y\b/i.test(t) && /\bsegment\b/i.test(t)) return ''
      return line
    })
    .join('\n')
  const parts: string[] = []
  for (const raw of noNotes.split(/[\s\t|]+/)) {
    const t = raw.replace(/[()[\]]/g, ' ').trim()
    if (t) parts.push(t)
  }
  return parts
}

type SegmentAt = { row: SegmentRowData; end: number }

function tryFirstSegmentAt(tokens: string[], start: number): SegmentAt | null {
  for (let s = start; s + 5 < tokens.length; s += 1) {
    if (!isSmallPointId(tokens[s]!)) continue
    const pi = tokens[s]!.replace(/^[#*•]/, '')
    const e1s = cleanCoordToken(tokens[s + 1]!)
    const n1s = cleanCoordToken(tokens[s + 2]!)
    let p2 = s + 3
    if (isLikelySegmentLengthMeters(tokens[p2]!)) p2 += 1
    if (p2 + 2 >= tokens.length) continue
    if (!isSmallPointId(tokens[p2]!)) continue
    const ps = tokens[p2]!.replace(/^[#*•]/, '')
    const e2s = cleanCoordToken(tokens[p2 + 1]!)
    const n2s = cleanCoordToken(tokens[p2 + 2]!)
    const e1 = parseStereoNumber(e1s)
    const n1 = parseStereoNumber(n1s)
    const e2 = parseStereoNumber(e2s)
    const n2 = parseStereoNumber(n2s)
    if (e1 === null || n1 === null || e2 === null || n2 === null) continue
    if (
      !isStereoishCoordValue(e1) ||
      !isStereoishCoordValue(n1) ||
      !isStereoishCoordValue(e2) ||
      !isStereoishCoordValue(n2)
    ) {
      continue
    }
    return {
      row: {
        punctInceput: pi,
        startE: e1s,
        startN: n1s,
        punctSfarsit: ps,
        endE: e2s,
        endN: n2s,
      },
      end: p2 + 3,
    }
  }
  return null
}

/**
 * Per-line: 6+ tokens `p1 e1 n1 p2 e2 n2 [length]` — a single long line may carry multiple segments.
 */
function tryParseSegmentRowsFuzzyByLines(text: string): SegmentRowData[] | null {
  const lines = text.split(/\r?\n/)
  const out: SegmentRowData[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    if (/^lungime\b/i.test(t) && t.length < 50) continue
    if (/^punct\s/i.test(t) && t.length < 30) continue
    const rawTok = t.split(/[\s\t|;]+/).filter(Boolean)
    if (rawTok.length < 6) continue
    const cands: string[] = rawTok.map((x) => cleanCoordToken(x))
    let i = 0
    while (i < cands.length) {
      const hit = tryFirstSegmentAt(cands, i)
      if (!hit) {
        i += 1
        continue
      }
      const e1 = parseStereoNumber(hit.row.startE)
      const n1 = parseStereoNumber(hit.row.startN)
      const e2 = parseStereoNumber(hit.row.endE)
      const n2 = parseStereoNumber(hit.row.endN)
      if (e1 === null || n1 === null || e2 === null || n2 === null) {
        i = hit.end
        continue
      }
      const key = `${e1.toFixed(2)},${n1.toFixed(2)}|${e2.toFixed(2)},${n2.toFixed(2)}`
      if (seen.has(key)) {
        i = hit.end
        continue
      }
      seen.add(key)
      out.push(hit.row)
      i = hit.end
    }
  }
  return out.length > 0 ? out : null
}

function fmtStereoCoord(x: number): string {
  if (Math.abs(x - Math.round(x)) < 1e-4) return String(Math.round(x))
  return x.toFixed(3)
}

/** Closed Stereo 70 ring → Lungime segmente rows (for drawn or imported polygons). */
export function stereoRingToSegmentRows(ring: [number, number][]): SegmentRowData[] {
  if (ring.length < 3) return []
  let pts = [...ring]
  if (pts.length >= 2 && closeEnough(pts[0]!, pts[pts.length - 1]!)) {
    pts = pts.slice(0, -1)
  }
  if (pts.length < 3) return []
  const rows: SegmentRowData[] = []
  for (let i = 0; i < pts.length; i++) {
    const next = (i + 1) % pts.length
    const [e1, n1] = pts[i]!
    const [e2, n2] = pts[next]!
    rows.push({
      punctInceput: String(i + 1),
      startE: fmtStereoCoord(e1),
      startN: fmtStereoCoord(n1),
      punctSfarsit: String(next + 1),
      endE: fmtStereoCoord(e2),
      endN: fmtStereoCoord(n2),
    })
  }
  return rows
}
