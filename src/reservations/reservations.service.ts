import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WishlistsGateway } from '../gateway/wishlists.gateway';
import { ActivityHistoryService } from '../activity-history/activity-history.service';
import { AppLogger } from '../logger/logger.service';

@Injectable()
export class ReservationsService {
  constructor(
    private prisma: PrismaService,
    private gateway: WishlistsGateway,
    private activityHistory: ActivityHistoryService,
    private logger: AppLogger,
  ) {}

  async reserve(itemId: string, reserverName?: string, userId?: string) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: {
        wishlist: {
          include: { owner: { select: { id: true, name: true } } },
        },
        reservation: true,
        contributions: true,
      },
    });

    if (!item) throw new NotFoundException('Item not found');

    const ownerId = item.wishlist.owner.id;

    if (userId && item.wishlist.ownerId === userId) {
      this.logger.reservationAction(userId, 'RESERVE_FAILED', itemId, {
        reason: 'Owner cannot reserve own item',
      });
      throw new ForbiddenException('You cannot reserve your own item');
    }

    if (item.reservation) {
      this.logger.reservationAction(
        userId || 'anonymous',
        'RESERVE_FAILED',
        itemId,
        {
          reason: 'Item already reserved',
        },
      );
      throw new ConflictException('Item already reserved');
    }

    if (item.wishlist.deadline && new Date() > item.wishlist.deadline) {
      this.logger.reservationAction(
        userId || 'anonymous',
        'RESERVE_FAILED',
        itemId,
        {
          reason: 'Deadline passed',
        },
      );
      throw new BadRequestException(
        'Cannot reserve item - wishlist deadline has passed',
      );
    }

    const totalContributed = item.contributions.reduce(
      (sum, c) => sum + c.amount,
      0,
    );

    if (totalContributed > 0) {
      await this.prisma.wishItem.update({
        where: { id: itemId },
        data: { price: totalContributed },
      });
    }

    const reservation = await this.prisma.reservation.create({
      data: {
        itemId,
        reserverName,
      },
    });

    const updatedItem = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: { wishlist: true, reservation: true, contributions: true },
    });

    if (userId) {
      try {
        const owner = await this.prisma.user.findUnique({
          where: { id: item.wishlist.ownerId },
          select: { name: true },
        });

        await this.activityHistory.createActivity({
          userId,
          wishlistId: item.wishlist.id,
          wishlistTitle: item.wishlist.title,
          wishlistOwnerName: owner?.name || 'Unknown',
          itemId,
          itemName: item.name,
          type: 'RESERVED',
        });
      } catch (error) {
        this.logger.error(`Error logging activity: ${error}`);
      }
    }

    this.logger.reservationAction(userId || 'anonymous', 'RESERVE', itemId, {
      wishlistId: item.wishlist.id,
      reserverName,
    });

    this.gateway.emitItemReserved(
      item.wishlist.publicSlug,
      itemId,
      true,
      item.name,
      reserverName,
    );

    this.gateway.emitReservationToOwner(
      ownerId,
      item.wishlist.publicSlug,
      itemId,
      item.name,
      true,
      reserverName,
    );

    return {
      message: 'Item reserved successfully',
      reservationId: reservation.id,
    };
  }

  async cancelReservation(itemId: string, userId?: string) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: {
        wishlist: {
          include: { owner: { select: { id: true } } },
        },
        reservation: true,
      },
    });

    if (!item) throw new NotFoundException('Item not found');
    if (!item.reservation) throw new NotFoundException('No reservation found');

    const ownerId = item.wishlist.owner.id;

    if (userId && item.wishlist.ownerId !== userId) {
      this.logger.reservationAction(userId, 'CANCEL_FAILED', itemId, {
        reason: 'Not owner',
      });
      throw new ForbiddenException(
        'Only the wishlist owner can cancel reservations',
      );
    }

    await this.prisma.reservation.delete({ where: { itemId } });

    const updatedItem = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: { wishlist: true, reservation: true, contributions: true },
    });

    this.logger.reservationAction(userId || 'anonymous', 'CANCEL', itemId, {
      wishlistId: item.wishlist.id,
    });

    this.gateway.emitItemReserved(
      item.wishlist.publicSlug,
      itemId,
      false,
      item.name,
    );
    if (updatedItem?.wishlist?.publicSlug) {
      this.gateway.emitItemUpdated(
        updatedItem.wishlist.publicSlug,
        updatedItem,
      );
    }

    this.gateway.emitReservationToOwner(
      ownerId,
      item.wishlist.publicSlug,
      itemId,
      item.name,
      false,
    );

    return { message: 'Reservation cancelled' };
  }
}
