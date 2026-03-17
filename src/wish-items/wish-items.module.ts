import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { WishItemsService } from './wish-items.service';
import { WishItemsController } from './wish-items.controller';
import { ScraperModule } from '../scraper/scraper.module';
import { GatewayModule } from '../gateway/gateway.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';

@Module({
  imports: [
    ScraperModule, 
    GatewayModule,
    CloudinaryModule,
    MulterModule.register({
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
      },
    }),
  ],
  controllers: [WishItemsController],
  providers: [WishItemsService],
})
export class WishItemsModule {}
