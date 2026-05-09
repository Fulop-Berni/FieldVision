import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FieldGeometryWgs84 } from './field-geometry-wgs84.entity';
import { FieldGeometryController } from './field-geometry.controller';
import { DocumentExtractionService } from './document-extraction.service';
import { FieldGeometryService } from './field-geometry.service';
import { FieldInputStereo70 } from './field-input-stereo70.entity';

@Module({
  imports: [TypeOrmModule.forFeature([FieldInputStereo70, FieldGeometryWgs84])],
  controllers: [FieldGeometryController],
  providers: [FieldGeometryService, DocumentExtractionService],
  exports: [FieldGeometryService, DocumentExtractionService],
})
export class FieldGeometryModule {}
