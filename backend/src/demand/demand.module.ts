import { Body, Controller, Get, Module, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { type AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role, SELLER_ROLES } from '../common/enums';
import { CITIES } from '../meta/cities';
import { Property } from '../properties/entities/property.entity';
import { SearchModule } from '../search/search.module';
import { User } from '../users/user.entity';
import { DemandNotification, SellerArea } from './demand.entity';
import { DemandService } from './demand.service';

const CITY_SLUGS = CITIES.map((c) => c.slug);

class AreaDto {
  @ApiProperty({ enum: CITY_SLUGS, example: 'kota' }) @IsIn(CITY_SLUGS) city!: string;
  @ApiPropertyOptional({ example: 'Talwandi', description: 'Empty = whole city' }) @IsOptional() @IsString() @MaxLength(100) locality?: string;
}

class SetAreasDto {
  @ApiProperty({ type: [AreaDto] }) @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => AreaDto) areas!: AreaDto[];
}

class DaysQuery {
  @ApiPropertyOptional({ default: 7 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90) days = 7;
}

class SendDto {
  @ApiProperty({ example: 'kota|talwandi|rent|pg|male' }) @IsString() @MaxLength(200) key!: string;
}

/** Sellers: where I work, and what people are looking for there. */
@ApiTags('Seller')
@ApiBearerAuth()
@Roles(...SELLER_ROLES)
@Controller({ path: 'seller', version: '1' })
export class SellerDemandController {
  constructor(private readonly demand: DemandService) {}

  @Get('areas')
  areas(@CurrentUser() user: AuthUser) {
    return this.demand.myAreas(user.id);
  }

  @Put('areas')
  setAreas(@CurrentUser() user: AuthUser, @Body() dto: SetAreasDto) {
    return this.demand.setAreas(user.id, dto.areas);
  }

  /** Unmet demand in my areas (no matching live listing yet). */
  @Get('demand')
  demandHere(@CurrentUser() user: AuthUser) {
    return this.demand.forSeller(user.id);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller({ path: 'admin/demand', version: '1' })
export class AdminDemandController {
  constructor(private readonly demand: DemandService) {}

  @Get()
  list(@Query() q: DaysQuery) {
    return this.demand.adminList(q.days);
  }

  /** Tell every seller in that area now. */
  @Post('send')
  send(@Body() dto: SendDto) {
    return this.demand.sendNow(dto.key);
  }

  /** Run the daily job now (it also runs by itself at 10:00 IST). */
  @Post('run')
  run() {
    return this.demand.runDaily();
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SellerArea, DemandNotification, Property, User]), SearchModule],
  controllers: [SellerDemandController, AdminDemandController],
  providers: [DemandService],
})
export class DemandModule {}
