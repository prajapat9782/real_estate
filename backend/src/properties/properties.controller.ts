import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiProperty, ApiTags } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';
import { type AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { Role, SELLER_ROLES } from '../common/enums';
import {
  ChangeStatusDto,
  CreatePropertyDto,
  MyListingsQuery,
  SaveSearchDto,
  SearchPropertiesDto,
  UpdatePropertyDto,
} from './dto';
import { PropertiesService, visitorKey } from './properties.service';

class ReorderImagesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  imageIds!: string[];
}

const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

@ApiTags('Properties')
@Controller({ path: 'properties', version: '1' })
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  // ----- Buyer -----

  @Public()
  @Get()
  search(
    @Query() q: SearchPropertiesDto,
    @Ip() ip: string,
    @Headers('user-agent') ua = '',
    @Headers('x-device-id') deviceId?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.properties.search(q, user, visitorKey(deviceId, ip, ua));
  }

  // ----- Seller (declared before :id so "mine" is not read as an id) -----

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Get('mine')
  mine(@CurrentUser() user: AuthUser, @Query() q: MyListingsQuery) {
    return this.properties.mine(user, q);
  }

  @Public()
  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user?: AuthUser) {
    return this.properties.getOne(id, user);
  }

  /** Call when the detail screen opens. Counted once per viewer per day. */
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post(':id/view')
  @HttpCode(204)
  async trackView(
    @Param('id', ParseUUIDPipe) id: string,
    @Ip() ip: string,
    @Headers('user-agent') ua = '',
    @CurrentUser() user?: AuthUser,
  ) {
    await this.properties.trackView(id, user, ip, ua);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePropertyDto) {
    return this.properties.create(user, dto);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePropertyDto) {
    return this.properties.update(user, id, dto);
  }

  /** Pause / un-pause / mark rented / mark sold. */
  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Patch(':id/status')
  changeStatus(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStatusDto) {
    return this.properties.changeStatus(user, id, dto);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.properties.remove(user, id);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Get(':id/stats')
  stats(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.properties.stats(user, id);
  }

  // ----- Images -----

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES, Role.ADMIN)
  @Post(':id/images')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } },
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', 10, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, cb) =>
        IMAGE_MIME.has(file.mimetype)
          ? cb(null, true)
          : cb(new BadRequestException('Only JPG, PNG or WEBP images are allowed'), false),
    }),
  )
  addImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.properties.addImages(user, id, files);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Patch(':id/images/order')
  reorder(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReorderImagesDto) {
    return this.properties.reorderImages(user, id, dto.imageIds);
  }

  @ApiBearerAuth()
  @Roles(...SELLER_ROLES)
  @Delete(':id/images/:imageId')
  @HttpCode(204)
  async removeImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    await this.properties.removeImage(user, id, imageId);
  }
}

/** "Tell me when a place like this is listed." Any logged-in user. */
@ApiTags('Search')
@ApiBearerAuth()
@Controller({ path: 'search/alerts', version: '1' })
export class SearchAlertsController {
  constructor(private readonly properties: PropertiesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.properties.listSavedSearches(user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: SaveSearchDto) {
    return this.properties.saveSearch(user, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.properties.deleteSavedSearch(user, id);
  }
}
