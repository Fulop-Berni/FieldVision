import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthedRequest, JwtAuthGuard } from '../auth/jwt.guard';
import { DashboardService } from './dashboard.service';

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly service: DashboardService,
    private readonly auth: AuthService,
  ) {}

  @Get('stats')
  async stats(@Req() req: AuthedRequest) {
    const u = await this.auth.findEntityById(req.user!.sub);
    return this.service.stats(u);
  }
}
