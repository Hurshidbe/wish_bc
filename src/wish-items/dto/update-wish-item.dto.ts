import { IsString, IsOptional, IsNumber, Min, IsUrl } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateWishItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  imageUrl?: string | null;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  productUrl?: string | null;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  productLink?: string | null;
}
