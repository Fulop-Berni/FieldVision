import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common'
import { CreateFieldStereo70Dto } from './dto/create-field-stereo70.dto'
import { FieldGeometryService } from './field-geometry.service'

@Controller('field-geometry')
export class FieldGeometryController {
  constructor(private readonly fieldGeometryService: FieldGeometryService) {}

  /** Új Stereo70 bevitel + azonnali WGS84 GeoJSON mentés (1:1). */
  @Post('stereo70')
  createStereo70(@Body() dto: CreateFieldStereo70Dto) {
    return this.fieldGeometryService.createFromStereo70(dto)
  }

  @Get('stereo70')
  listStereo70() {
    return this.fieldGeometryService.findAllStereo70()
  }

  @Get('stereo70/:id')
  getStereo70(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.findStereo70ById(id)
  }

  /** WGS84 rekord + kapcsolódó Stereo70 bevitel. */
  @Get('wgs84/:id')
  getWgs84(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.findWgs84ById(id)
  }

  /** Újra vetületi transzformáció ugyanarra a Stereo70 geometriára. */
  @Post('stereo70/:id/reproject')
  reproject(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.reprojectStereo70ToWgs84(id)
  }

  @Delete('stereo70/:id')
  removeStereo70(@Param('id', ParseUUIDPipe) id: string) {
    return this.fieldGeometryService.removeStereo70(id)
  }
}
