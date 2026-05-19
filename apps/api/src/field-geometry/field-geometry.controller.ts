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

  /** Stores a new Stereo 70 input and reprojects it to WGS84 in the same call. */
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

  @Get('wgs84/:id')
  getWgs84(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.findWgs84ById(id);
  }

  /** Re-runs the Stereo70→WGS84 projection on an existing geometry (idempotent). */
  @Post('stereo70/:id/reproject')
  reproject(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.reprojectStereo70ToWgs84(id);
  }

  @Delete('stereo70/:id')
  removeStereo70(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.removeStereo70(id);
  }

  /**
   * OCR a Carte Funciară / segment-length image: tries Gemini first (GEMINI_API_KEY),
   * then a local Ollama vision model (OLLAMA_URL). If neither is configured, returns
   * 200 with ok:false so the web client falls back to Tesseract.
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
