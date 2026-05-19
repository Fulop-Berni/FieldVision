/**
 * Browser-side OCR with tesseract.js — no cloud required.
 * Tuned for "Lungime segmente" / Carte Funciară tabular documents: PSM AUTO + preserved
 * inter-word spaces + high effective DPI.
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

/** Release the worker (and its memory) — useful after a long SPA session. */
export async function terminateOcrEngine(): Promise<void> {
  const p = workerPromise
  workerPromise = null
  if (!p) return
  const w = await p.catch(() => null)
  if (w) await w.terminate()
}

/**
 * Tabular documents: PSM 6 = single uniform block, gives better cell ordering.
 * After recognition the worker is restored to PSM.AUTO (see getWorker).
 */
async function readText(
  w: Worker,
  image: Parameters<Worker['recognize']>[0],
): Promise<string> {
  await w.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK })
  const {
    data: { text },
  } = await w.recognize(image)
  await w.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.AUTO })
  return text?.trim() ?? ''
}

/**
 * Recognize any image File (e.g. a photo of a document) and return its text.
 * Calls are serialized; a single hot worker is reused.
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

/** Recognize text from a data URL (base64) image. */
export function tesseractRecognizeDataUrl(dataUrl: string): Promise<string> {
  return chain(async () => {
    const w = await getWorker()
    const img = await loadImageElement(dataUrl)
    return readText(w, img)
  })
}

/**
 * Recognize document pages 1 and 2; empty slots are skipped. If `preferFile` is given,
 * that slot is read from the File directly (faster — avoids decoding the data URL again).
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
