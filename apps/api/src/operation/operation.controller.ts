import {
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
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { OperationService } from './operation.service';

@UseGuards(JwtAuthGuard)
@Controller('operations')
export class OperationController {
  constructor(
    private readonly service: OperationService,
    private readonly auth: AuthService,
  ) {}

  private me(req: AuthedRequest) {
    return this.auth.findEntityById(req.user!.sub);
  }

  @Get()
  async list(
    @Req() req: AuthedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
    @Query('fieldId') fieldId?: string,
  ) {
    const u = await this.me(req);
    return this.service.list(u, { from, to, type, fieldId });
  }

  @Get('upcoming')
  async upcoming(
    @Req() req: AuthedRequest,
    @Query('limit', new DefaultValuePipe(3), ParseIntPipe) limit: number,
  ) {
    const u = await this.me(req);
    return this.service.upcoming(u, limit);
  }

  @Get('filters')
  async filters(
    @Req() req: AuthedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const u = await this.me(req);
    return this.service.filters(u, { from, to });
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
  async create(@Req() req: AuthedRequest, @Body() dto: CreateOperationDto) {
    const u = await this.me(req);
    return this.service.create(u, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOperationDto,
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
