import {
  Controller,
  DefaultValuePipe,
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
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { NotificationsService } from './notifications.service';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(
    @Req() req: AuthedRequest,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.service.list(req.user!.sub, limit);
  }

  @Get('unread-count')
  unread(@Req() req: AuthedRequest) {
    return this.service.unreadCount(req.user!.sub);
  }

  @Patch(':id/read')
  markRead(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.markRead(req.user!.sub, id);
  }

  @Post('read-all')
  markAllRead(@Req() req: AuthedRequest) {
    return this.service.markAllRead(req.user!.sub);
  }
}
