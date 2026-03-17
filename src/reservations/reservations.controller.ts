import {
  Controller,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';

class ReserveDto {
  @IsOptional()
  @IsString({ message: 'Reserver name must be a string' })
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  reserverName?: string;
}

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post(':itemId')
  @UseGuards(JwtAuthGuard)
  reserve(
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: ReserveDto,
    @GetUser('id') userId: string,
  ) {
    return this.reservationsService.reserve(itemId, dto.reserverName, userId);
  }

  @Delete(':itemId')
  @UseGuards(JwtAuthGuard)
  cancel(
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @GetUser('id') userId: string,
  ) {
    return this.reservationsService.cancelReservation(itemId, userId);
  }
}
