/**
 * Román Stereo 70 (EPSG:3844) szöveg: soronként E, N méter (keleti, északi).
 * Carte Funciară / PDF: gyakori az ezres elválasztó és a „431.532,226” alak.
 */

/** Egy token (egy cella / szám) értelmezése — vessző/pont ezres és tizedes kezelése */
export function parseStereoNumber(raw: string): number | null {
  let s = raw.trim().replace(/\u00a0/g, '')
  if (!s) return null

  // OCR elvesz tizedespontot: 9 jegy „431532226” → 431532.226 (m); 8 jegyűnél nem találgatunk
  if (
    s.length === 9 &&
    /^\d{9}$/.test(s) &&
    (s.startsWith('4') || s.startsWith('5'))
  ) {
    const p = Number.parseInt(s.slice(0, 3), 10)
    if (p >= 200 && p < 800) s = s.slice(0, -3) + '.' + s.slice(-3)
  }

  const comma = s.includes(',')
  const dot = s.includes('.')

  if (comma && dot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.')
    } else {
      s = s.replace(/,/g, '')
    }
  } else if (comma && !dot) {
    const parts = s.split(',')
    if (parts.length === 2 && parts[1]!.length >= 1 && parts[1]!.length <= 4) {
      s = parts[0]!.replace(/\./g, '') + '.' + parts[1]
    } else if (
      parts.length === 3 &&
      parts[0] &&
      parts[1] &&
      parts[2] &&
      /^\d+$/.test(parts[0]!) &&
      /^\d+$/.test(parts[1]!) &&
      /^\d+$/.test(parts[2]!) &&
      parts[2]!.length === 3
    ) {
      // OCR: mind vessző (ezres elválasztás hibásan): 544,683,127 → 544683.127; 431,548,951 → 431548.951
      s = parts[0]! + parts[1]! + '.' + parts[2]!
    } else {
      s = s.replace(/,/g, '')
    }
  } else if (dot && !comma) {
    const parts = s.split('.')
    if (parts.length > 2) {
      const last = parts[parts.length - 1]!
      if (last.length <= 3) {
        s = parts.slice(0, -1).join('') + '.' + last
      } else {
        s = parts.join('')
      }
    }
  }

  const n = Number.parseFloat(s)
  return Number.isFinite(n) ? n : null
}

function parseLineStereo(line: string): [number, number] | null {
  const t = line.trim()
  if (!t || t.startsWith('#')) return null

  let tokens = t.split(/[\s\t;]+/).filter(Boolean)
  if (tokens.length === 0) return null

  if (tokens.length >= 3) {
    const head = tokens[0]!.replace(/[.)\]]$/u, '')
    if (/^\d{1,3}$/.test(head)) {
      const a = parseStereoNumber(tokens[1]!)
      const b = parseStereoNumber(tokens[2]!)
      if (a !== null && b !== null && a > 10_000 && b > 10_000) {
        tokens = tokens.slice(1)
      }
    }
  }

  if (tokens.length < 2) return null

  const e = parseStereoNumber(tokens[0]!)
  const n = parseStereoNumber(tokens[1]!)
  if (e === null || n === null) return null
  return [e, n]
}

export type ParseStereo70Result =
  | { ok: true; points: [number, number][] }
  | { ok: false; message: string }

export function parseStereo70Text(text: string): ParseStereo70Result {
  const lines = text.split(/\r?\n/)
  const points: [number, number][] = []

  for (const line of lines) {
    const pair = parseLineStereo(line)
    if (pair) points.push(pair)
  }

  if (points.length < 3) {
    return {
      ok: false,
      message:
        'Legalább 3 érvényes pont kell. Soronként: keleti (E), északi (N) méter — ahogy a szelvény táblázatában balról jobbra (E, majd N).',
    }
  }

  return { ok: true, points }
}

/** Több parcella: blokkok `---` sorral elválasztva (vagy egyetlen blokk). */
export type ParseStereo70MultiResult =
  | { ok: true; rings: [number, number][][] }
  | { ok: false; message: string }

export function parseStereo70MultiText(text: string): ParseStereo70MultiResult {
  const raw = text.trim()
  if (!raw) {
    return { ok: false, message: 'Üres szöveg — adj meg koordinátákat vagy tölts fel dokumentumot.' }
  }

  const blocks = raw
    .split(/^\s*---+\s*$/m)
    .map((b) => b.trim())
    .filter((b) => b.length > 0)

  const rings: [number, number][][] = []
  for (const block of blocks) {
    const r = parseStereo70Text(block)
    if (!r.ok) return r
    rings.push(r.points)
  }

  if (rings.length === 0) {
    return { ok: false, message: 'Nem található érvényes koordináta-blokk.' }
  }

  return { ok: true, rings }
}
