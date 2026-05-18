import {
  BadRequestException,
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthService } from '../auth/auth.service';
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { LogUtilizationDto } from './dto/log-utilization.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { EquipmentService } from './equipment.service';

@UseGuards(JwtAuthGuard)
@Controller('equipment')
export class EquipmentController {
  constructor(
    private readonly service: EquipmentService,
    private readonly auth: AuthService,
  ) {}

  private me(req: AuthedRequest) {
    return this.auth.findEntityById(req.user!.sub);
  }

  @Get()
  async list(@Req() req: AuthedRequest, @Query('status') status?: string) {
    const u = await this.me(req);
    return this.service.list(u, status);
  }

  @Get('stats')
  async stats(@Req() req: AuthedRequest) {
    const u = await this.me(req);
    return this.service.stats(u);
  }

  @Get('utilization')
  async utilization(
    @Req() req: AuthedRequest,
    @Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number,
  ) {
    const u = await this.me(req);
    return this.service.utilization(u, days);
  }

  @Get(':id')
  async getOne(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const u = await this.me(req);
    return this.service.getOne(u, id);
  }

  @Post()
  async create(@Req() req: AuthedRequest, @Body() dto: CreateEquipmentDto) {
    const u = await this.me(req);
    return this.service.create(u, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEquipmentDto,
  ) {
    const u = await this.me(req);
    return this.service.update(u, id, dto);
  }

  @Delete(':id')
  async remove(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const u = await this.me(req);
    return this.service.remove(u, id);
  }

  @Post(':id/utilization')
  async logUtilization(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LogUtilizationDto,
  ) {
    const u = await this.me(req);
    return this.service.logUtilization(u, id, dto);
  }

  @Post(':id/image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 8 * 1024 * 1024 },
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
  async uploadImage(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('Feltöltendő: image mező, max 8 MB.');
    }
    const u = await this.me(req);
    return this.service.attachImage(u, id, file);
  }

  @Delete(':id/image')
  async deleteImage(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const u = await this.me(req);
    return this.service.detachImage(u, id);
  }
}
