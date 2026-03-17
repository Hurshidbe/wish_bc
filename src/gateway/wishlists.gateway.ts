import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class WishlistsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WishlistsGateway.name);

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // Join wishlist room by public slug (for public wishlists)
  @SubscribeMessage('join:wishlist')
  handleJoinWishlist(
    @MessageBody() data: { wishlistSlug: string },
    @ConnectedSocket() client: Socket,
  ) {
    const room = `wishlist:${data.wishlistSlug}`;
    if (!client.rooms.has(room)) {
      client.join(room);
      this.logger.log(`Client ${client.id} joined ${room}`);
    }
    return { event: 'joined', data: { wishlistSlug: data.wishlistSlug } };
  }

  // Leave wishlist room
  @SubscribeMessage('leave:wishlist')
  handleLeaveWishlist(
    @MessageBody() data: { wishlistSlug: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(`wishlist:${data.wishlistSlug}`);
    return { event: 'left', data: { wishlistSlug: data.wishlistSlug } };
  }

  // Join user's private room (for their own wishlists)
  @SubscribeMessage('join:user')
  handleJoinUser(
    @MessageBody() data: { userId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const room = `user:${data.userId}`;
    client.join(room);
    this.logger.log(`Client ${client.id} joined ${room}`);
    return { event: 'user:joined', data: { userId: data.userId } };
  }

  // ============ BROADCAST METHODS ============

  // Emit to specific wishlist room (public wishlist)
  emitToWishlist(wishlistSlug: string, event: string, data: any) {
    this.server.to(`wishlist:${wishlistSlug}`).emit(event, data);
    this.logger.debug(`Emitted ${event} to wishlist:${wishlistSlug}`);
  }

  // Emit to user's private room
  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
    this.logger.debug(`Emitted ${event} to user:${userId}`);
  }

  // ============ SPECIFIC EVENTS ============

  // Wishlist events
  emitWishlistCreated(userId: string, wishlist: any) {
    this.emitToUser(userId, 'wishlist:created', wishlist);
  }

  emitWishlistUpdated(userId: string, wishlist: any) {
    this.emitToUser(userId, 'wishlist:updated', wishlist);
  }

  emitWishlistDeleted(userId: string, wishlistId: string) {
    this.emitToUser(userId, 'wishlist:deleted', { id: wishlistId });
  }

  // WishItem events
  emitItemCreated(wishlistSlug: string, item: any) {
    this.emitToWishlist(wishlistSlug, 'item:created', item);
    this.logger.log(`Item created: ${item.id} in wishlist ${wishlistSlug}`);
  }

  emitItemUpdated(wishlistSlug: string, item: any) {
    this.emitToWishlist(wishlistSlug, 'item:updated', item);
  }

  emitItemDeleted(wishlistSlug: string, itemId: string) {
    this.emitToWishlist(wishlistSlug, 'item:deleted', { id: itemId });
  }

  // Reservation events (anonymous - only shows status)
  emitItemReserved(
    wishlistSlug: string,
    itemId: string,
    reserved: boolean,
    itemName?: string,
    reserverName?: string,
  ) {
    this.emitToWishlist(wishlistSlug, 'item:reserved', {
      itemId,
      reserved,
      itemName,
      reserverName: reserved ? reserverName : null,
    });
    this.logger.log(`Item ${itemId} reserved: ${reserved}`);
  }

  // Contribution events (shows total, not individual contributors)
  emitContribution(
    wishlistSlug: string,
    itemId: string,
    totalContributed: number,
    targetPrice: number,
    isFunded: boolean,
    status: string,
  ) {
    this.emitToWishlist(wishlistSlug, 'item:contribution', {
      itemId,
      totalContributed,
      targetPrice,
      isFunded,
      status,
    });
    this.logger.log(
      `Contribution: ${totalContributed}/${targetPrice} for item ${itemId}, funded: ${isFunded}`,
    );
  }

  // Item availability (when scraped data shows unavailable)
  emitItemAvailability(
    wishlistSlug: string,
    itemId: string,
    isAvailable: boolean,
  ) {
    this.emitToWishlist(wishlistSlug, 'item:availability', {
      itemId,
      isAvailable,
    });
  }

  // Emit reservation to wishlist owner (personal dashboard update)
  emitReservationToOwner(
    ownerId: string,
    wishlistSlug: string,
    itemId: string,
    itemName: string,
    reserved: boolean,
    reserverName?: string,
  ) {
    this.emitToUser(ownerId, 'item:reserved', {
      itemId,
      reserved,
      itemName,
      reserverName: reserved ? reserverName : null,
      wishlistSlug,
    });
    this.logger.log(
      `Reservation event emitted to owner ${ownerId}: item ${itemId} reserved=${reserved}`,
    );
  }
}
