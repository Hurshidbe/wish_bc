import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Get,
  Query,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';
import { WishItemsService } from './wish-items.service';
import { CreateWishItemDto } from './dto/create-wish-item.dto';
import { UpdateWishItemDto } from './dto/update-wish-item.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { FileInterceptor } from '@nestjs/platform-express';

@Controller('wish-items')
export class WishItemsController {
  private readonly logger = new Logger(WishItemsController.name);

  constructor(
    private readonly wishItemsService: WishItemsService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@GetUser('id') userId: string, @Body() dto: CreateWishItemDto) {
    return this.wishItemsService.create(userId, dto);
  }

  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  async uploadImage(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
    ];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only image files are allowed');
    }

    try {
      const imageUrl = await this.cloudinaryService.uploadImage(file);
      return { imageUrl };
    } catch (error) {
      this.logger.error(`Cloudinary upload error: ${error.message}`);
      throw new BadRequestException('Failed to upload image');
    }
  }

  @Get('scrape')
  scrapeUrl(@Query('url') url: string) {
    return this.wishItemsService.scrapeUrl(url);
  }

  @Patch(':id/unavailable')
  @UseGuards(JwtAuthGuard)
  markUnavailable(@Param('id', ParseUUIDPipe) id: string) {
    return this.wishItemsService.markUnavailable(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @GetUser('id') userId: string,
    @Body() dto: UpdateWishItemDto,
  ) {
    return this.wishItemsService.update(id, userId, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @GetUser('id') userId: string,
  ) {
    return this.wishItemsService.remove(id, userId);
  }
}
