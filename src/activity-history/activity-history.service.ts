import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ActivityHistoryService {
  constructor(private prisma: PrismaService) {}

  async createActivity(data: {
    userId: string;
    wishlistId: string;
    wishlistTitle: string;
    wishlistOwnerName: string;
    itemId: string;
    itemName: string;
    type: 'RESERVED' | 'CONTRIBUTED';
    amount?: number;
  }) {
    return this.prisma.activityHistory.create({
      data: {
        userId: data.userId,
        wishlistId: data.wishlistId,
        wishlistTitle: data.wishlistTitle,
        wishlistOwnerName: data.wishlistOwnerName,
        itemId: data.itemId,
        itemName: data.itemName,
        type: data.type,
        amount: data.amount || null,
      },
    });
  }

  async getUserActivity(userId: string) {
    const activities = await this.prisma.activityHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    
    // Map to include legacy actionType for backward compatibility
    return activities.map(activity => ({
      ...activity,
      actionType: activity.type === 'RESERVED' ? 'reserve' : 'contribute',
    }));
  }
}
