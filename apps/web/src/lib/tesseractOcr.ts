/**
 * Tesseract (tesseract.js) – ingyenes, böngészőben fut, nem kell felhő.
 * A „Lungime segmente” / Carte funciară táblás okmányokhoz: AUTO szegmentálás + megőrzött szóközök, magas effektív DPI.
 */
import Tesseract, { type Worker } from 'tesseract.js'

let workerPromise: Promise<Worker> | null = null
let queue: Promise<unknown> = Promise.resolve()

function chain<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(() => fn()) as Promise<T>
  queue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

async function getWorker(): Promise<Worker> {
  if (workerPromise) return workerPromise
  workerPromise = (async () => {
    const w = await Tesseract.createWorker(['ron', 'eng'])
    await w.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.AUTO,
      preserve_interword_spaces: '1',
      user_defined_dpi: '300',
    })
    return w
  })()
  return workerPromise
}

/** Ha el akarod venni a memóriát (pl. hosszú SPA session után) */
export async function terminateOcrEngine(): Promise<void> {
  const p = workerPromise
  workerPromise = null
  if (!p) return
  const w = await p.catch(() => null)
  if (w) await w.terminate()
}

/**
 * Táblás okmány: PSM 6 = egyenletes blokk, gyakran jobb sorrend a celláknál.
 * Utána visszaállítjuk a worker PSM.AUTO-ra (lásd getWorker).
 */
async function readText(
  w: Worker,
  image: Parameters<Worker['recognize']>[0],
  config?: { psm: number },
): Promise<string> {
  const psm = config?.psm ?? Tesseract.PSM.SINGLE_BLOCK
  await w.setParameters({ tessedit_pageseg_mode: String(psm) })
  const {
    data: { text },
  } = await w.recognize(image)
  await w.setParameters({ tessedit_pageseg_mode: String(Tesseract.PSM.AUTO) })
  return text?.trim() ?? ''
}

/**
 * Bármilyen kép: File (pl. fénykép okmányról) — a szöveget adja vissza.
 * Hívások sorba vannak állítva; egyetlen meleg worker.
 */
export function tesseractRecognizeFile(file: File): Promise<string> {
  return chain(async () => {
    const w = await getWorker()
    return readText(w, file)
  })
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('A kép nem tölthető be (OCR).'))
    img.src = src
  })
}

/** Data URL (base64) képről */
export function tesseractRecognizeDataUrl(dataUrl: string): Promise<string> {
  return chain(async () => {
    const w = await getWorker()
    const img = await loadImageElement(dataUrl)
    return readText(w, img)
  })
}

/**
 * 1. és 2. lap: üres helyet kihagyja. Ha `preferFile` adott, azt a slotot File-lal
 * ismeri (gyorsabb, nincs decode duplikáció).
 */
export function tesseractRecognizeDocumentSlots(
  photoSlots: [string | null, string | null],
  preferFile: { slot: 0 | 1; file: File } | null,
): Promise<string> {
  return chain(async () => {
    const w = await getWorker()
    const parts: string[] = []
    for (const slot of [0, 1] as const) {
      const u = photoSlots[slot]
      if (!u) continue
      if (preferFile && preferFile.slot === slot) {
        const t = await readText(w, preferFile.file)
        if (t) parts.push(t)
      } else {
        const img = await loadImageElement(u)
        const t = await readText(w, img)
        if (t) parts.push(t)
      }
    }
    return parts.join('\n\n')
  })
}
