import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { InviteWorkerDto } from './dto/invite-worker.dto';
import { WorkersService } from './workers.service';

@UseGuards(JwtAuthGuard)
@Controller('workers')
export class WorkersController {
  constructor(
    private readonly service: WorkersService,
    private readonly auth: AuthService,
  ) {}

  private currentUser(req: AuthedRequest) {
    return this.auth.findEntityById(req.user!.sub);
  }

  @Get()
  async list(@Req() req: AuthedRequest) {
    const me = await this.currentUser(req);
    return this.service.listWorkers(me);
  }

  @Delete(':id')
  async detach(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const me = await this.currentUser(req);
    return this.service.detachWorker(me, id);
  }

  @Get('invites')
  async invites(@Req() req: AuthedRequest) {
    const me = await this.currentUser(req);
    return this.service.listInvites(me);
  }

  @Post('invites')
  async createInvite(
    @Req() req: AuthedRequest,
    @Body() dto: InviteWorkerDto,
  ) {
    const me = await this.currentUser(req);
    return this.service.createInvite(me, dto);
  }

  @Delete('invites/:id')
  async revokeInvite(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const me = await this.currentUser(req);
    return this.service.revokeInvite(me, id);
  }
}
