import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateFieldHistoryDto } from './dto/create-history.dto';
import { CreateFieldDto } from './dto/create-field.dto';
import { UpdateFieldDto } from './dto/update-field.dto';
import { FieldService } from './field.service';

@Controller('fields')
export class FieldController {
  constructor(private readonly service: FieldService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.detail(id);
  }

  @Post()
  create(@Body() dto: CreateFieldDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateFieldDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }

  @Post(':id/history')
  addHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateFieldHistoryDto,
  ) {
    return this.service.addHistory(id, dto);
  }

  @Delete(':id/history/:entryId')
  removeHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
  ) {
    return this.service.removeHistory(id, entryId);
  }
}
