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
import { CreateFieldHistoryDto } from './dto/create-history.dto';
import { CreateFieldDto } from './dto/create-field.dto';
import { UpdateFieldDto } from './dto/update-field.dto';
import { FieldService } from './field.service';

@UseGuards(JwtAuthGuard)
@Controller('fields')
export class FieldController {
  constructor(
    private readonly service: FieldService,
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

  @Get(':id')
  async detail(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const u = await this.me(req);
    return this.service.detail(u, id);
  }

  @Post()
  async create(@Req() req: AuthedRequest, @Body() dto: CreateFieldDto) {
    const u = await this.me(req);
    return this.service.create(u, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFieldDto,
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

  @Post(':id/history')
  async addHistory(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateFieldHistoryDto,
  ) {
    const u = await this.me(req);
    return this.service.addHistory(u, id, dto);
  }

  @Delete(':id/history/:entryId')
  async removeHistory(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
  ) {
    const u = await this.me(req);
    return this.service.removeHistory(u, id, entryId);
  }
}
