import { Module } from '@nestjs/common';
import { WishlistsGateway } from './wishlists.gateway';

@Module({
  providers: [WishlistsGateway],
  exports: [WishlistsGateway],
})
export class GatewayModule {}
