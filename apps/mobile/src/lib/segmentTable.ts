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

/** Szegmens-sorokból (Carte Funciară — Lungime segmente) zárt poligon gyűrű, E/N (X/Y) Stereo 70. */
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

/**
 * Szöveges export: soronként 6+ mező — punct început, X, Y, punct sfârșit, X, Y [, hossz].
 * Vagy régi formátum: csak E N sorok poligonhoz (nem tölti a táblát).
 */
export function tryParseSegmentRowsFromText(text: string): SegmentRowData[] | null {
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
