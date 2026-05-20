# TEST-004 — Make the OCR pipeline mockable

| | |
|--|--|
| **Category** | Testing (TEST) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/field-geometry/document-extraction.service.ts` |

## Description

`DocumentExtractionService` calls the Gemini SDK and the Ollama HTTP
endpoint directly. There is no underlying interface that would make
mocking straightforward in tests. As a result every e2e or integration
test that touches OCR makes **real AI calls** — slow and costly.

## Rationale / Impact

Tests that call external AI services are non-deterministic (Gemini
responses vary) and consume quota.

## Proposed solution

1. **OCR provider abstraction:**
   ```ts
   interface OcrProvider {
     name: 'gemini' | 'ollama';
     extract(image: Buffer, mime: string): Promise<DocumentExtractResult>;
   }
   ```
2. Concrete classes `GeminiOcrProvider` and `OllamaOcrProvider`.
3. `DocumentExtractionService` takes an `OcrProvider[]` and walks the
   fallback chain.
4. In tests, inject a `MockOcrProvider` that returns fixed
   `SegmentRowData`.
5. In e2e the `GEMINI_API_KEY` / `OLLAMA_URL` env vars are unset, so
   the server returns `ok:false`, which forces the client's Tesseract
   fallback (also stubbable via a fixed Worker).

## Acceptance criteria

- [ ] `OcrProvider` interface exists.
- [ ] Two concrete providers (`GeminiOcrProvider`,
      `OllamaOcrProvider`).
- [ ] `DocumentExtractionService` accepts an array of providers and
      walks them in order.
- [ ] Mock provider used in tests.
- [ ] Unit tests covering FK-OCR-* requirements run without any real
      Gemini calls.

## Affected files

- `apps/api/src/field-geometry/ocr/ocr.types.ts` (new)
- `apps/api/src/field-geometry/ocr/gemini.provider.ts` (new)
- `apps/api/src/field-geometry/ocr/ollama.provider.ts` (new)
- `apps/api/src/field-geometry/document-extraction.service.ts`

## Related issues

- [TEST-001](./TEST-001-playwright-e2e.md)
- [TEST-002](./TEST-002-service-unit-tests.md)
