import { Module } from '@nestjs/common';
import { ContributionsService } from './contributions.service';
import { ContributionsController } from './contributions.controller';
import { GatewayModule } from '../gateway/gateway.module';
import { ActivityHistoryModule } from '../activity-history/activity-history.module';

@Module({
  imports: [GatewayModule, ActivityHistoryModule],
  controllers: [ContributionsController],
  providers: [ContributionsService],
})
export class ContributionsModule {}
