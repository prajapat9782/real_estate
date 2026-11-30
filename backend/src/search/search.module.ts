import { Body, Controller, Delete, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { Public, Roles } from '../common/decorators';
import { PropertyStatus, Role } from '../common/enums';
import { CITIES, GENERAL_TAGS } from '../meta/cities';
import { Property } from '../properties/entities/property.entity';
import { KEYWORD_KINDS, type KeywordKind, SavedSearch, SearchKeyword, SearchLog } from './search.entity';
import { SearchService } from './search.service';

const CITY_SLUGS = CITIES.map((c) => c.slug);

class SuggestQuery {
  @ApiProperty({ example: 'tal' }) @IsString() @MaxLength(60) q!: string;
  @ApiPropertyOptional({ enum: CITY_SLUGS }) @IsOptional() @IsIn(CITY_SLUGS) city?: string;
}

class TagsQuery {
  @ApiPropertyOptional({ enum: CITY_SLUGS }) @IsOptional() @IsIn(CITY_SLUGS) city?: string;
}

class KeywordsQuery {
  @ApiPropertyOptional({ enum: KEYWORD_KINDS }) @IsOptional() @IsIn(KEYWORD_KINDS) kind?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) q?: string;
}

class AddKeywordDto {
  @ApiProperty({ example: 'ladko ka pg', description: 'What people type' }) @IsString() @Length(1, 60) keyword!: string;
  @ApiProperty({ enum: KEYWORD_KINDS }) @IsIn(KEYWORD_KINDS) kind!: string;
  @ApiProperty({ example: 'male', description: 'What it means (see kinds)' }) @IsString() @MaxLength(60) value!: string;
}

class InsightsQuery {
  @ApiPropertyOptional({ default: 30 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(365) days = 30;
}

@ApiTags('Search')
@Public()
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(
    private readonly search: SearchService,
    @InjectRepository(Property) private readonly properties: Repository<Property>,
  ) {}

  /** Tags for the "Add property" form: ready-made ones for the city plus tags other sellers use most. */
  @Get('tags')
  async tags(@Query() q: TagsQuery) {
    const city = CITIES.find((c) => c.slug === q.city);
    const rows: { tag: string }[] = await this.properties
      .createQueryBuilder('p')
      .select('unnest(p.tags)', 'tag')
      .where('p.status = :s', { s: PropertyStatus.ACTIVE })
      .andWhere(q.city ? 'p.city = :city' : '1=1', { city: q.city })
      .groupBy('tag')
      .orderBy('COUNT(*)', 'DESC')
      .limit(20)
      .getRawMany();
    return {
      suggested: [...(city?.landmarks ?? []).map((l) => `Near ${l}`), ...GENERAL_TAGS],
      popular: rows.map((r) => r.tag),
    };
  }

  /** Autocomplete for the search box. */
  @Get('suggest')
  async suggest(@Query() q: SuggestQuery) {
    const { popular } = await this.tags({ city: q.city });
    return this.search.suggest(q.q, q.city, popular);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller({ path: 'admin/search', version: '1' })
export class SearchAdminController {
  constructor(private readonly search: SearchService) {}

  /** What people searched, and which searches found nothing. */
  @Get('insights')
  insights(@Query() q: InsightsQuery) {
    return this.search.insights(q.days);
  }

  @Get('keywords')
  keywords(@Query() q: KeywordsQuery) {
    return this.search.listKeywords(q.kind as KeywordKind | undefined, q.q);
  }

  @Post('keywords')
  addKeyword(@Body() dto: AddKeywordDto) {
    return this.search.addKeyword(dto.keyword, dto.kind as KeywordKind, dto.value);
  }

  @Delete('keywords/:id')
  @HttpCode(204)
  removeKeyword(@Param('id', ParseUUIDPipe) id: string) {
    return this.search.removeKeyword(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SearchKeyword, SearchLog, SavedSearch, Property])],
  controllers: [SearchController, SearchAdminController],
  providers: [SearchService],
  exports: [SearchService, TypeOrmModule],
})
export class SearchModule {}
