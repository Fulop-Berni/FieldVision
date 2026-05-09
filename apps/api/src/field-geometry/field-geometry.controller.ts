import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentExtractionService } from './document-extraction.service';
import { CreateFieldStereo70Dto } from './dto/create-field-stereo70.dto';
import { FieldGeometryService } from './field-geometry.service';

@Controller('field-geometry')
export class FieldGeometryController {
  constructor(
    private readonly fieldGeometryService: FieldGeometryService,
    private readonly documentExtraction: DocumentExtractionService,
  ) {}

  /** Új Stereo70 bevitel + azonnali WGS84 GeoJSON mentés (1:1). */
  @Post('stereo70')
  createStereo70(@Body() dto: CreateFieldStereo70Dto) {
    return this.fieldGeometryService.createFromStereo70(dto);
  }

  @Get('stereo70')
  listStereo70() {
    return this.fieldGeometryService.findAllStereo70();
  }

  @Get('stereo70/:id')
  getStereo70(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.findStereo70ById(id);
  }

  /** WGS84 rekord + kapcsolódó Stereo70 bevitel. */
  @Get('wgs84/:id')
  getWgs84(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.findWgs84ById(id);
  }

  /** Újra vetületi transzformáció ugyanarra a Stereo70 geometriára. */
  @Post('stereo70/:id/reproject')
  reproject(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.reprojectStereo70ToWgs84(id);
  }

  @Delete('stereo70/:id')
  removeStereo70(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.removeStereo70(id);
  }

  /**
   * Képből (Carte funciară / szegmenttábla) — Gemini ingyenes kvóta (GEMINI_API_KEY)
   * vagy helyi Ollama látomás modell (OLLAMA_URL). Ha nincs semmi, 200 + ok:false → kliens Tesseract.
   */
  @Post('document-extract')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 12 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const m = file.mimetype;
        const ok =
          m === 'image/jpeg' ||
          m === 'image/png' ||
          m === 'image/webp' ||
          m === 'image/gif' ||
          m === 'image/jpg';
        if (!ok) {
          return cb(
            new BadRequestException(
              'Csak kép: JPEG, PNG, WebP vagy GIF.',
            ) as Error,
            false,
          );
        }
        return cb(null, true);
      },
    }),
  )
  documentExtract(@UploadedFile() file: Express.Multer.File | undefined) {
    if (!file?.buffer) {
      throw new BadRequestException('Feltöltendő: image mező, max 12 MB.');
    }
    return this.documentExtraction.extractFromImageBuffer(
      file.buffer,
      file.mimetype,
    );
  }
}
