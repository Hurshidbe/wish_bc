import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WishlistsGateway } from '../gateway/wishlists.gateway';
import { ActivityHistoryService } from '../activity-history/activity-history.service';
import { AppLogger } from '../logger/logger.service';

@Injectable()
export class ContributionsService {
  constructor(
    private prisma: PrismaService,
    private gateway: WishlistsGateway,
    private activityHistory: ActivityHistoryService,
    private logger: AppLogger,
  ) {}

  async contribute(
    itemId: string,
    amount: number,
    contributorName?: string,
    userId?: string,
  ) {
    if (amount <= 0) throw new BadRequestException('Amount must be positive');

    const item = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: { wishlist: true, contributions: true },
    });

    if (!item) throw new NotFoundException('Item not found');
    if (!item.price) throw new BadRequestException('Item has no price set');

    if (userId && item.wishlist.ownerId === userId) {
      this.logger.contributionAction(
        userId,
        'CONTRIBUTE_FAILED',
        itemId,
        amount,
        {
          reason: 'Owner cannot contribute to own item',
        },
      );
      throw new ForbiddenException('You cannot contribute to your own item');
    }

    if (item.wishlist.deadline && new Date() > item.wishlist.deadline) {
      this.logger.contributionAction(
        userId || 'anonymous',
        'CONTRIBUTE_FAILED',
        itemId,
        amount,
        {
          reason: 'Deadline passed',
        },
      );
      throw new BadRequestException(
        'Cannot contribute - wishlist deadline has passed',
      );
    }

    const totalContributed = item.contributions.reduce(
      (sum, c) => sum + c.amount,
      0,
    );
    const remaining = item.price - totalContributed;

    if (remaining <= 0) {
      this.logger.contributionAction(
        userId || 'anonymous',
        'CONTRIBUTE_FAILED',
        itemId,
        amount,
        {
          reason: 'Already fully funded',
        },
      );
      throw new BadRequestException('Item is already fully funded');
    }
    if (amount > remaining) {
      this.logger.contributionAction(
        userId || 'anonymous',
        'CONTRIBUTE_FAILED',
        itemId,
        amount,
        {
          reason: 'Amount exceeds remaining',
          remaining,
        },
      );
      throw new BadRequestException(
        `Maximum contribution is $${remaining.toFixed(2)}`,
      );
    }

    const contribution = await this.prisma.contribution.create({
      data: {
        itemId,
        amount,
        contributorName,
      },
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
          type: 'CONTRIBUTED',
          amount,
        });
      } catch (error) {
        this.logger.error(`Error logging activity: ${error}`);
      }
    }

    const newTotal = totalContributed + amount;
    const isFunded = newTotal >= item.price;
    const status = isFunded
      ? 'fully_funded'
      : newTotal > 0
        ? 'partially_funded'
        : 'unfunded';

    this.logger.contributionAction(
      userId || 'anonymous',
      'CONTRIBUTE',
      itemId,
      amount,
      {
        wishlistId: item.wishlist.id,
        newTotal,
        isFunded,
      },
    );

    this.gateway.emitContribution(
      item.wishlist.publicSlug,
      itemId,
      newTotal,
      item.price,
      isFunded,
      status,
    );

    this.gateway.emitToUser(item.wishlist.ownerId, 'item:contribution', {
      itemId,
      totalContributed: newTotal,
      targetPrice: item.price,
      isFunded,
      status,
    });

    return {
      message: 'Contribution added',
      contributionId: contribution.id,
      totalContributed: newTotal,
      targetPrice: item.price,
      isFunded,
    };
  }

  async getItemFundingStatus(itemId: string) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id: itemId },
      include: {
        contributions: {
          select: { id: true, amount: true, createdAt: true },
        },
      },
    });

    if (!item) throw new NotFoundException('Item not found');

    const totalContributed = item.contributions.reduce(
      (sum, c) => sum + c.amount,
      0,
    );
    const isFunded = item.price ? totalContributed >= item.price : false;

    return {
      itemId,
      targetPrice: item.price,
      totalContributed,
      isFunded,
      status: isFunded
        ? 'fully_funded'
        : totalContributed > 0
          ? 'partially_funded'
          : 'unfunded',
      contributionsCount: item.contributions.length,
    };
  }
}
