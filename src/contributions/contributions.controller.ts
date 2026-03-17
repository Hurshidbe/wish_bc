import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ContributionsService } from './contributions.service';
import { IsNumber, IsOptional, IsString, Min, Max } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';

class ContributeDto {
  @IsNumber({}, { message: 'Amount must be a number' })
  @Min(0.01, { message: 'Amount must be at least 0.01' })
  @Max(10000, { message: 'Amount cannot exceed 10000' })
  amount: number;

  @IsOptional()
  @IsString({ message: 'Contributor name must be a string' })
  @IsOptional()
  contributorName?: string;
}

@Controller('contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Post(':itemId')
  @UseGuards(JwtAuthGuard)
  contribute(
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: ContributeDto,
    @GetUser('id') userId: string,
  ) {
    return this.contributionsService.contribute(
      itemId,
      dto.amount,
      dto.contributorName,
      userId,
    );
  }

  @Get(':itemId/status')
  getStatus(@Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.contributionsService.getItemFundingStatus(itemId);
  }
}
