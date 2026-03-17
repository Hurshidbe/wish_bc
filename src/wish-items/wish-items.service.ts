import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ScraperService } from '../scraper/scraper.service';
import { WishlistsGateway } from '../gateway/wishlists.gateway';
import { CreateWishItemDto } from './dto/create-wish-item.dto';
import { UpdateWishItemDto } from './dto/update-wish-item.dto';
import { AppLogger } from '../logger/logger.service';

@Injectable()
export class WishItemsService {
  constructor(
    private prisma: PrismaService,
    private scraper: ScraperService,
    private gateway: WishlistsGateway,
    private logger: AppLogger,
  ) {}

  async create(userId: string, dto: CreateWishItemDto) {
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { id: dto.wishlistId },
    });
    if (!wishlist) throw new NotFoundException('Wishlist not found');
    if (wishlist.ownerId !== userId)
      throw new ForbiddenException(
        'You do not have permission to add items to this wishlist',
      );

    if (wishlist.deadline && new Date() > wishlist.deadline) {
      throw new BadRequestException(
        'Cannot add items to wishlist - deadline has passed',
      );
    }

    let itemData: any = {
      wishlistId: dto.wishlistId,
      name: dto.name || 'Unnamed item',
      description: dto.description,
      price: dto.price,
      imageUrl: dto.imageUrl,
      productUrl: dto.productUrl,
    };

    if (dto.productUrl) {
      try {
        const scraped = await this.scraper.scrapeProduct(dto.productUrl);
        itemData = {
          ...itemData,
          name: dto.name || scraped.name || 'Unnamed item',
          description: dto.description || scraped.description,
          price: dto.price ?? scraped.price,
          imageUrl: dto.imageUrl || scraped.imageUrl,
        };
      } catch (error) {
        this.logger.warn(`Failed to scrape product URL: ${dto.productUrl}`);
      }
    }

    if (!itemData.price) {
      throw new BadRequestException(
        'Price is required. Please provide a price or a product URL to scrape from.',
      );
    }

    const item = await this.prisma.wishItem.create({
      data: itemData,
      include: { reservation: true, contributions: true },
    });

    this.logger.itemAction(userId, 'CREATE', item.id, {
      wishlistId: dto.wishlistId,
      name: item.name,
    });

    this.gateway.emitItemCreated(wishlist.publicSlug, item);
    this.gateway.emitToUser(userId, 'item:created', item);

    return item;
  }

  async scrapeUrl(url: string) {
    return this.scraper.scrapeProduct(url);
  }

  async update(id: string, userId: string, dto: UpdateWishItemDto) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id },
      include: { wishlist: true },
    });
    if (!item) throw new NotFoundException('Item not found');
    if (item.wishlist.ownerId !== userId)
      throw new ForbiddenException(
        'You do not have permission to update this item',
      );

    const updated = await this.prisma.wishItem.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        price: dto.price,
        imageUrl: dto.imageUrl,
        productUrl: dto.productUrl,
      },
      include: { reservation: true, contributions: true },
    });

    this.logger.itemAction(userId, 'UPDATE', id);

    this.gateway.emitItemUpdated(item.wishlist.publicSlug, updated);
    this.gateway.emitToUser(userId, 'item:updated', updated);

    return updated;
  }

  async remove(id: string, userId: string) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id },
      include: { wishlist: true },
    });
    if (!item) throw new NotFoundException('Item not found');
    if (item.wishlist.ownerId !== userId)
      throw new ForbiddenException(
        'You do not have permission to delete this item',
      );

    await this.prisma.wishItem.delete({ where: { id } });

    this.logger.itemAction(userId, 'DELETE', id, {
      wishlistId: item.wishlist.id,
    });

    this.gateway.emitItemDeleted(item.wishlist.publicSlug, id);
    this.gateway.emitToUser(userId, 'item:deleted', { id });

    return { message: 'Item deleted' };
  }

  async markUnavailable(id: string) {
    const item = await this.prisma.wishItem.findUnique({
      where: { id },
      include: { wishlist: true },
    });

    if (!item) throw new NotFoundException('Item not found');

    const updated = await this.prisma.wishItem.update({
      where: { id },
      data: { isAvailable: false },
    });

    this.logger.itemAction('system', 'MARK_UNAVAILABLE', id);

    this.gateway.emitItemAvailability(item.wishlist.publicSlug, id, false);

    return updated;
  }
}
