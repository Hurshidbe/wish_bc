import { Module } from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { ReservationsController } from './reservations.controller';
import { GatewayModule } from '../gateway/gateway.module';
import { ActivityHistoryModule } from '../activity-history/activity-history.module';

@Module({
  imports: [GatewayModule, ActivityHistoryModule],
  controllers: [ReservationsController],
  providers: [ReservationsService],
})
export class ReservationsModule {}
