/** Szegmenssor, megegyezik a front `SegmentRowData` + JSON-kulcsok */
export type DocumentExtractRowDto = {
  punctInceput: string
  startE: string
  startN: string
  punctSfarsit: string
  endE: string
  endN: string
}

export class DocumentExtractResponseDto {
  ok: boolean
  method: 'gemini' | 'ollama' | 'none'
  text?: string
  rows?: DocumentExtractRowDto[]
  message?: string
}
