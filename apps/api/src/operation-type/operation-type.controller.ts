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
import { CreateOperationTypeDto } from './dto/create-operation-type.dto';
import { UpdateOperationTypeDto } from './dto/update-operation-type.dto';
import { OperationTypeService } from './operation-type.service';

@UseGuards(JwtAuthGuard)
@Controller('operation-types')
export class OperationTypeController {
  constructor(
    private readonly service: OperationTypeService,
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
  async create(@Req() req: AuthedRequest, @Body() dto: CreateOperationTypeDto) {
    const u = await this.me(req);
    return this.service.create(u, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOperationTypeDto,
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
