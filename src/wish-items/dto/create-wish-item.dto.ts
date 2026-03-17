import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  IsNotEmpty,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateWishItemDto {
  @IsUUID('4', { message: 'wishlistId must be a valid UUID' })
  wishlistId: string;

  @IsString({ message: 'Name must be a string' })
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(500, { message: 'Name must not exceed 500 characters' })
  name: string;

  @IsOptional()
  @IsNumber({}, { message: 'Price must be a number' })
  @Min(0, { message: 'Price must be a positive number' })
  price?: number;

  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(2000, { message: 'Description must not exceed 2000 characters' })
  description?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsString({ message: 'Image URL must be a string' })
  imageUrl?: string | null;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsString({ message: 'Product URL must be a string' })
  productUrl?: string | null;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsString({ message: 'Product Link must be a string' })
  productLink?: string | null;
}
