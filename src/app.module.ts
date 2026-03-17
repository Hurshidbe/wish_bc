import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { WishlistsModule } from './wishlists/wishlists.module';
import { WishItemsModule } from './wish-items/wish-items.module';
import { ReservationsModule } from './reservations/reservations.module';
import { ContributionsModule } from './contributions/contributions.module';
import { GatewayModule } from './gateway/gateway.module';
import { ScraperModule } from './scraper/scraper.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { ActivityHistoryModule } from './activity-history/activity-history.module';
import { LoggerModule } from './logger/logger.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule,
    PrismaModule,
    AuthModule,
    WishlistsModule,
    WishItemsModule,
    ReservationsModule,
    ContributionsModule,
    GatewayModule,
    ScraperModule,
    CloudinaryModule,
    ActivityHistoryModule,
  ],
})
export class AppModule {}
