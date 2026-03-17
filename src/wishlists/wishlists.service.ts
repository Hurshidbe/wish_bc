import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WishlistsGateway } from '../gateway/wishlists.gateway';
import { CreateWishlistDto } from './dto/create-wishlist.dto';
import { AppLogger } from '../logger/logger.service';

@Injectable()
export class WishlistsService {
  constructor(
    private prisma: PrismaService,
    private gateway: WishlistsGateway,
    private logger: AppLogger,
  ) {}

  async create(userId: string, dto: CreateWishlistDto) {
    const wishlist = await this.prisma.wishlist.create({
      data: {
        title: dto.title,
        description: dto.description,
        deadline: dto.deadline ? new Date(dto.deadline) : null,
        isPublic: dto.isPublic ?? true,
        ownerId: userId,
      },
      include: { items: true },
    });

    this.logger.wishlistAction(userId, 'CREATE', wishlist.id, {
      title: wishlist.title,
      isPublic: wishlist.isPublic,
    });

    this.gateway.emitWishlistCreated(userId, wishlist);

    return wishlist;
  }

  async findAllByUser(userId: string) {
    const wishlists = await this.prisma.wishlist.findMany({
      where: { ownerId: userId },
      include: {
        items: {
          include: {
            reservation: true,
            contributions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return wishlists.map((wishlist) => ({
      ...wishlist,
      isExpired: wishlist.deadline ? new Date() > wishlist.deadline : false,
      items: wishlist.items.map((item) => {
        const totalContributed = item.contributions.reduce(
          (sum, c) => sum + c.amount,
          0,
        );
        const isReserved = !!item.reservation;
        const effectiveTotal = isReserved ? item.price || 0 : totalContributed;
        const isFunded = item.price ? effectiveTotal >= item.price : false;

        return {
          ...item,
          totalContributed: effectiveTotal,
          isReserved,
          fundingStatus: isReserved
            ? 'reserved'
            : isFunded
              ? 'fully_funded'
              : totalContributed > 0
                ? 'partially_funded'
                : 'unfunded',
        };
      }),
    }));
  }

  async findBySlug(slug: string) {
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { publicSlug: slug },
      include: {
        owner: {
          select: { id: true, name: true, avatar: true },
        },
        items: {
          include: {
            reservation: {
              select: { id: true, createdAt: true },
            },
            contributions: {
              select: { id: true, amount: true, createdAt: true },
            },
          },
        },
      },
    });

    if (!wishlist) throw new NotFoundException('Wishlist not found');
    if (!wishlist.isPublic)
      throw new ForbiddenException('This wishlist is private');

    const isExpired = wishlist.deadline
      ? new Date() > wishlist.deadline
      : false;

    const itemsWithFunding = wishlist.items.map((item) => {
      const totalContributed = item.contributions.reduce(
        (sum, c) => sum + c.amount,
        0,
      );
      const isReserved = !!item.reservation;
      const effectiveTotal = isReserved ? item.price || 0 : totalContributed;
      const isFunded = item.price ? effectiveTotal >= item.price : false;

      return {
        ...item,
        totalContributed: effectiveTotal,
        isReserved,
        fundingStatus: isReserved
          ? 'reserved'
          : isFunded
            ? 'fully_funded'
            : totalContributed > 0
              ? 'partially_funded'
              : 'unfunded',
      };
    });

    return { ...wishlist, items: itemsWithFunding, isExpired };
  }

  async findOne(id: string, userId: string) {
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            reservation: true,
            contributions: true,
          },
        },
      },
    });

    if (!wishlist) throw new NotFoundException('Wishlist not found');
    if (wishlist.ownerId !== userId)
      throw new ForbiddenException('You do not have access to this wishlist');

    const itemsWithFunding = wishlist.items.map((item) => {
      const totalContributed = item.contributions.reduce(
        (sum, c) => sum + c.amount,
        0,
      );
      const isReserved = !!item.reservation;
      const effectiveTotal = isReserved ? item.price || 0 : totalContributed;
      const isFunded = item.price ? effectiveTotal >= item.price : false;

      return {
        ...item,
        totalContributed: effectiveTotal,
        isReserved,
        fundingStatus: isReserved
          ? 'reserved'
          : isFunded
            ? 'fully_funded'
            : totalContributed > 0
              ? 'partially_funded'
              : 'unfunded',
      };
    });

    return { ...wishlist, items: itemsWithFunding };
  }

  async findItemsByWishlistId(wishlistId: string) {
    const items = await this.prisma.wishItem.findMany({
      where: { wishlistId },
      include: {
        reservation: true,
        contributions: true,
      },
    });

    return items.map((item) => {
      const totalContributed = item.contributions.reduce(
        (sum, c) => sum + c.amount,
        0,
      );
      const isReserved = !!item.reservation;
      const effectiveTotal = isReserved ? item.price || 0 : totalContributed;
      const isFunded = item.price ? effectiveTotal >= item.price : false;

      return {
        ...item,
        totalContributed: effectiveTotal,
        isReserved,
        fundingStatus: isReserved
          ? 'reserved'
          : isFunded
            ? 'fully_funded'
            : totalContributed > 0
              ? 'partially_funded'
              : 'unfunded',
      };
    });
  }

  async update(id: string, userId: string, dto: Partial<CreateWishlistDto>) {
    const wishlist = await this.prisma.wishlist.findUnique({ where: { id } });
    if (!wishlist) throw new NotFoundException('Wishlist not found');
    if (wishlist.ownerId !== userId)
      throw new ForbiddenException(
        'You do not have permission to update this wishlist',
      );

    const updated = await this.prisma.wishlist.update({
      where: { id },
      data: dto,
      include: { items: true },
    });

    this.logger.wishlistAction(userId, 'UPDATE', id, { title: updated.title });
    this.gateway.emitWishlistUpdated(userId, updated);

    return updated;
  }

  async remove(id: string, userId: string) {
    const wishlist = await this.prisma.wishlist.findUnique({ where: { id } });
    if (!wishlist) throw new NotFoundException('Wishlist not found');
    if (wishlist.ownerId !== userId)
      throw new ForbiddenException(
        'You do not have permission to delete this wishlist',
      );

    await this.prisma.wishlist.delete({ where: { id } });

    this.logger.wishlistAction(userId, 'DELETE', id, { title: wishlist.title });
    this.gateway.emitWishlistDeleted(userId, id);

    return { message: 'Wishlist deleted' };
  }
}
