/** Segment row — matches the web client's `SegmentRowData` JSON keys. */
export type DocumentExtractRowDto = {
  punctInceput: string;
  startE: string;
  startN: string;
  punctSfarsit: string;
  endE: string;
  endN: string;
};

/** `Date referitoare la teren` + page header. Every field is optional — null when missing on the page. */
export type DocumentExtractMetaDto = {
  cadastralNo?: string | null;
  landBookNo?: string | null;
  locality?: string | null;
  surfaceMp?: string | null;
  category?: string | null;
  intravilan?: string | null;
  parcel?: string | null;
  tarla?: string | null;
  topo?: string | null;
  owner?: string | null;
};

export class DocumentExtractResponseDto {
  ok: boolean;
  method: 'gemini' | 'ollama' | 'none';
  text?: string;
  rows?: DocumentExtractRowDto[];
  meta?: DocumentExtractMetaDto | null;
  message?: string;
}
