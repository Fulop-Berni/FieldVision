import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  DocumentExtractMetaDto,
  DocumentExtractRowDto,
} from './dto/document-extract-response.dto';

const EXTRACTION_PROMPT = `You are reading a Romanian land registry / cadastre extract ("Carte Funciară" / "Anexa Nr. 1 La Partea I"). The document contains:
1) A header table "Date referitoare la teren" with columns:
   - "Nr. cadastral" (cadastral number, e.g. "52517")
   - "Suprafața (mp)" (surface area in square meters, e.g. "4.600")
   - "Categorie folosință" (land-use category, e.g. "arabil", "fânețe", "pășune", "vie", "livadă", "pădure")
   - "Intra vilan" ("DA" or "NU")
   - "Tarla", "Parcelă", "Nr. topo" (parcel/field identifiers)
   - "Observații / Referințe" (free text — usually owner / property reference)
2) A "Date referitoare la construcții" header (sometimes empty) — IGNORE entirely.
3) The MAIN coordinate table "Lungime Segmente" / "Lungimea Segmentelor" with columns:
   - Punct început (start point number)
   - X / Y for the start (Romanian Stereo 70, meters)
   - Punct sfârșit (end point number)
   - X / Y for the end
   - Lungime segment (m) — the segment length
4) Sometimes a property/owner block above the segment table.

Coordinate format is European: PERIOD = thousands separator, COMMA = decimal separator (e.g. "431.532,226"). Keep coordinate strings exactly as printed in the document.

STRICT IGNORE LIST: page sketches / drawings of parcels, signatures, stamps, ANCPI / ancpi.ro / epay.ancpi.ro URLs, "Pagina X din Y", "Data și ora generării", legal boilerplate, footer text, file headers, watermarks. Do not invent data — if a field is not visible on this page, return null for that field. The document is often photographed on paper, sometimes rotated, sometimes split across multiple pages.

If the segment table is split across pages and only some rows are visible on this image, return ONLY the rows visible here. The client merges rows from multiple pages.

Output ONLY a single JSON object, no markdown, no extra keys, no surrounding prose:
{
  "meta": {
    "cadastralNo": "52517" | null,
    "landBookNo": "Carte Funciară Nr. 52517 Comuna/Oraș/Municipiu Atintis" | null,
    "locality": "Comuna Atintis" | null,
    "surfaceMp": "4.600" | null,
    "category": "arabil" | null,
    "intravilan": "DA" | "NU" | null,
    "tarla": "12" | null,
    "parcel": "449/118" | null,
    "topo": "—" | null,
    "owner": "..." | null
  },
  "rows": [
    { "punctInceput": "1", "startE": "431.548,951", "startN": "544.692,074",
      "punctSfarsit": "2", "endE": "431.686,918", "endN": "544.556,046" },
    ...
  ]
}

If the document is unreadable or not a cadastre, return exactly { "meta": null, "rows": [] }. Do NOT return narrative text. All keys inside a non-empty row must be present.`;

const META_KEY_ALIASES: Record<keyof DocumentExtractMetaDto, string[]> = {
  cadastralNo: ['cadastralNo', 'cadastral_no', 'nrCadastral', 'nr_cadastral'],
  landBookNo: ['landBookNo', 'land_book_no', 'carteFunciara', 'carte_funciara'],
  locality: ['locality', 'comuna', 'oras', 'municipiu'],
  surfaceMp: ['surfaceMp', 'surface_mp', 'suprafata', 'suprafataMp'],
  category: [
    'category',
    'categorie',
    'categorieFolosinta',
    'categorie_folosinta',
  ],
  intravilan: ['intravilan', 'intraVilan', 'intra_vilan'],
  parcel: ['parcel', 'parcela', 'parcelă'],
  tarla: ['tarla'],
  topo: ['topo', 'nrTopo', 'nr_topo'],
  owner: ['owner', 'observatii', 'observații', 'observatie', 'proprietar'],
};

function readMetaField(
  obj: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (v === null || v === undefined) continue;
    const s = String(v).trim();
    if (s && s !== '-' && s !== '—' && s.toLowerCase() !== 'null') {
      return s;
    }
  }
  return null;
}

@Injectable()
export class DocumentExtractionService {
  constructor(private readonly config: ConfigService) {}

  private stripJsonFences(s: string): string {
    let t = s.trim();
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m?.[1]) t = m[1]!.trim();
    return t;
  }

  private parseMeta(raw: unknown): DocumentExtractMetaDto | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const out: DocumentExtractMetaDto = {};
    let any = false;
    for (const key of Object.keys(META_KEY_ALIASES) as Array<
      keyof DocumentExtractMetaDto
    >) {
      const v = readMetaField(obj, META_KEY_ALIASES[key]);
      if (v !== null) {
        out[key] = v;
        any = true;
      }
    }
    return any ? out : null;
  }

  private parseModelJson(text: string): {
    rows: DocumentExtractRowDto[];
    meta: DocumentExtractMetaDto | null;
  } | null {
    const t = this.stripJsonFences(text);
    let parsed: unknown;
    try {
      parsed = JSON.parse(t) as unknown;
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const rowsRaw = (parsed as { rows?: unknown }).rows;
    const metaRaw = (parsed as { meta?: unknown }).meta;
    const rowsArr = Array.isArray(rowsRaw) ? rowsRaw : [];
    const out: DocumentExtractRowDto[] = [];
    for (const r of rowsArr) {
      if (!r || typeof r !== 'object') continue;
      const o = r as Record<string, unknown>;
      const row: DocumentExtractRowDto = {
        punctInceput: String(o.punctInceput ?? o.punct_inceput ?? '').trim(),
        startE: String(o.startE ?? o.start_e ?? o.x0 ?? '').trim(),
        startN: String(o.startN ?? o.start_n ?? o.y0 ?? '').trim(),
        punctSfarsit: String(
          o.punctSfarsit ?? o.punct_sfarsit ?? o.punctSfârșit ?? '',
        ).trim(),
        endE: String(o.endE ?? o.end_e ?? o.x1 ?? '').trim(),
        endN: String(o.endN ?? o.end_n ?? o.y1 ?? '').trim(),
      };
      if (row.startE && row.startN && row.endE && row.endN) {
        out.push(row);
      }
    }
    return { rows: out, meta: this.parseMeta(metaRaw) };
  }

  async extractFromImageBuffer(
    buffer: Buffer,
    mimeType: string,
  ): Promise<{
    ok: boolean;
    method: 'gemini' | 'ollama' | 'none';
    text?: string;
    rows?: DocumentExtractRowDto[];
    meta?: DocumentExtractMetaDto | null;
    message?: string;
  }> {
    const b64 = buffer.toString('base64');

    const key = this.config.get<string>('GEMINI_API_KEY');
    if (key) {
      try {
        const out = await this.callGemini(key, b64, mimeType);
        if (out) return { ok: true, method: 'gemini', ...out };
      } catch (e) {
        const err = e as Error;
        // eslint-disable-next-line no-console
        console.warn(
          'Gemini extract failed, trying Ollama if configured:',
          err.message,
        );
      }
    }

    const ollama = this.config.get<string>('OLLAMA_URL', '');
    if (ollama) {
      try {
        const out = await this.callOllama(ollama, b64);
        if (out) return { ok: true, method: 'ollama', ...out };
      } catch (e) {
        const err = e as Error;
        // eslint-disable-next-line no-console
        console.warn('Ollama extract failed:', err.message);
      }
    }

    return {
      ok: false,
      method: 'none',
      message:
        'Nincs beállított AI: állítsd be a `GEMINI_API_KEY`-t (Google AI Studio ingyenes kvóta) vagy futsd a helyi Ollama látens modellt, és a `OLLAMA_URL`-t a szerveren.',
    };
  }

  private async callGemini(
    apiKey: string,
    b64: string,
    mimeType: string,
  ): Promise<{
    rows: DocumentExtractRowDto[];
    meta: DocumentExtractMetaDto | null;
  } | null> {
    const modelName =
      this.config.get<string>('GEMINI_MODEL') || 'gemini-1.5-flash';
    const gen = new GoogleGenerativeAI(apiKey);
    const model = gen.getGenerativeModel({ model: modelName });
    const { response } = await model.generateContent([
      {
        inlineData: { mimeType: this.normalizeMime(mimeType), data: b64 },
      },
      { text: EXTRACTION_PROMPT },
    ]);
    const outText = response.text();
    if (!outText?.trim()) return null;
    return this.parseModelJson(outText);
  }

  private normalizeMime(m: string): string {
    if (m === 'image/jpg') return 'image/jpeg';
    if (!m || m === 'application/octet-stream') return 'image/png';
    return m;
  }

  private async callOllama(
    base: string,
    b64: string,
  ): Promise<{
    rows: DocumentExtractRowDto[];
    meta: DocumentExtractMetaDto | null;
  } | null> {
    const model = this.config.get<string>('OLLAMA_VISION_MODEL') || 'llava:7b';
    const url = new URL('api/chat', base.endsWith('/') ? base : `${base}/`);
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
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Ollama HTTP ${res.status}: ${t.slice(0, 200)}`);
    }
    const data = (await res.json()) as { message?: { content?: string } };
    const outText = data?.message?.content;
    if (!outText?.trim()) return null;
    return this.parseModelJson(outText);
  }
}
