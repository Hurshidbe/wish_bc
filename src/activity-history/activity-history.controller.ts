import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActivityHistoryService } from './activity-history.service';

@Controller('activity')
export class ActivityHistoryController {
  constructor(private activityHistory: ActivityHistoryService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async getMyActivity(@Request() req: any) {
    return this.activityHistory.getUserActivity(req.user.id);
  }
}
