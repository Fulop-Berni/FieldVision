import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { DocumentExtractRowDto } from './dto/document-extract-response.dto'

const EXTRACTION_PROMPT = `You are reading a land survey / cadastre (Romania, Stereo 70) document, often a table "Lungime segmente" or "Lungime Segmente" with:
- Punct început (start point number), start X, start Y, Punct sfârșit (end point), end X, end Y, and sometimes segment length in meters.
- Coordinates in European format: period as THOUSANDS separator, comma for decimals (e.g. 431.532,226).
Read ONLY the coordinate table; ignore header/footer, URLs, and legal text outside the table. Read the table layout even when X and Y are stacked in cells.

Output ONLY a single JSON object, no markdown, no extra keys, no surrounding prose:
{ "rows": [ { "punctInceput": "1", "startE": "431.532,226", "startN": "544.683,127", "punctSfarsit": "2", "endE": "431.669,45", "endN": "544.547,832" }, ... ] }
Include every legible segment row. If the table is unreadable, return exactly { "rows": [] } — do NOT return full-page or narrative text, only the rows array.
Keep coordinate strings as given in the document (commas, periods). All keys must be present in each non-empty row.`

@Injectable()
export class DocumentExtractionService {
  constructor(private readonly config: ConfigService) {}

  private stripJsonFences(s: string): string {
    let t = s.trim()
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (m?.[1]) t = m[1]!.trim()
    return t
  }

  private parseModelJson(text: string): { rows: DocumentExtractRowDto[] } | null {
    const t = this.stripJsonFences(text)
    let parsed: unknown
    try {
      parsed = JSON.parse(t) as unknown
    } catch {
      return null
    }
    if (!parsed || typeof parsed !== 'object' || !('rows' in parsed)) {
      return null
    }
    const rows = (parsed as { rows: unknown }).rows
    if (!Array.isArray(rows)) {
      return null
    }
    const out: DocumentExtractRowDto[] = []
    for (const r of rows) {
      if (!r || typeof r !== 'object') continue
      const o = r as Record<string, unknown>
      const row: DocumentExtractRowDto = {
        punctInceput: String(o.punctInceput ?? o.punct_inceput ?? ''),
        startE: String(o.startE ?? o.start_e ?? o.x0 ?? ''),
        startN: String(o.startN ?? o.start_n ?? o.y0 ?? ''),
        punctSfarsit: String(
          o.punctSfarsit ?? o.punct_sfarsit ?? o.punctSfârșit ?? '',
        ),
        endE: String(o.endE ?? o.end_e ?? o.x1 ?? ''),
        endN: String(o.endN ?? o.end_n ?? o.y1 ?? ''),
      }
      if (row.startE && row.startN && row.endE && row.endN) {
        out.push(row)
      }
    }
    return { rows: out }
  }

  async extractFromImageBuffer(
    buffer: Buffer,
    mimeType: string,
  ): Promise<{
    ok: boolean
    method: 'gemini' | 'ollama' | 'none'
    text?: string
    rows?: DocumentExtractRowDto[]
    message?: string
  }> {
    const b64 = buffer.toString('base64')

    const key = this.config.get<string>('GEMINI_API_KEY')
    if (key) {
      try {
        const out = await this.callGemini(key, b64, mimeType)
        if (out) return { ok: true, method: 'gemini', ...out }
      } catch (e) {
        const err = e as Error
        // eslint-disable-next-line no-console
        console.warn('Gemini extract failed, trying Ollama if configured:', err.message)
      }
    }

    const ollama = this.config.get<string>('OLLAMA_URL', '')
    if (ollama) {
      try {
        const out = await this.callOllama(ollama, b64, mimeType)
        if (out) return { ok: true, method: 'ollama', ...out }
      } catch (e) {
        const err = e as Error
        // eslint-disable-next-line no-console
        console.warn('Ollama extract failed:', err.message)
      }
    }

    return {
      ok: false,
      method: 'none',
      message:
        'Nincs beállított AI: állítsd be a `GEMINI_API_KEY`-t (Google AI Studio ingyenes kvóta) vagy futsd a helyi Ollama látens modellt, és a `OLLAMA_URL`-t a szerveren.',
    }
  }

  private async callGemini(
    apiKey: string,
    b64: string,
    mimeType: string,
  ): Promise<{ rows: DocumentExtractRowDto[] } | null> {
    const modelName =
      this.config.get<string>('GEMINI_MODEL') || 'gemini-1.5-flash'
    const gen = new GoogleGenerativeAI(apiKey)
    const model = gen.getGenerativeModel({ model: modelName })
    const { response } = await model.generateContent([
      {
        inlineData: { mimeType: this.normalizeMime(mimeType), data: b64 },
      },
      { text: EXTRACTION_PROMPT },
    ])
    const outText = response.text()
    if (!outText?.trim()) return null
    const parsed = this.parseModelJson(outText)
    if (parsed) return { rows: parsed.rows }
    return null
  }

  private normalizeMime(m: string): string {
    if (m === 'image/jpg') return 'image/jpeg'
    if (!m || m === 'application/octet-stream') return 'image/png'
    return m
  }

  private async callOllama(
    base: string,
    b64: string,
    _mime: string,
  ): Promise<{ rows: DocumentExtractRowDto[] } | null> {
    const model = this.config.get<string>('OLLAMA_VISION_MODEL') || 'llava:7b'
    const url = new URL('api/chat', base.endsWith('/') ? base : `${base}/`)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          {
            role: 'user',
            content: EXTRACTION_PROMPT,
            images: [b64],
          },
        ],
      }),
    })
    if (!res.ok) {
      const t = await res.text()
      throw new Error(`Ollama HTTP ${res.status}: ${t.slice(0, 200)}`)
    }
    const data = (await res.json()) as { message?: { content?: string } }
    const outText = data?.message?.content
    if (!outText?.trim()) return null
    const parsed = this.parseModelJson(outText)
    if (parsed) return { rows: parsed.rows }
    return null
  }
}
