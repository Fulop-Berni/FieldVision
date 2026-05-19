import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { CropTypeService } from './crop-type.service';
import { CreateCropTypeDto } from './dto/create-crop-type.dto';
import { UpdateCropTypeDto } from './dto/update-crop-type.dto';

@UseGuards(JwtAuthGuard)
@Controller('crop-types')
export class CropTypeController {
  constructor(
    private readonly service: CropTypeService,
    private readonly auth: AuthService,
  ) {}

  private me(req: AuthedRequest) {
    return this.auth.findEntityById(req.user!.sub);
  }

  @Get()
  async list(@Req() req: AuthedRequest) {
    const u = await this.me(req);
    return this.service.list(u);
  }

  @Post()
  async create(@Req() req: AuthedRequest, @Body() dto: CreateCropTypeDto) {
    const u = await this.me(req);
    return this.service.create(u, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCropTypeDto,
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
}
