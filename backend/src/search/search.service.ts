import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CITIES } from '../meta/cities';
import { normalize, parseQuery, type KeywordMeaning, type ParsedQuery } from './search-parser';
import { KeywordKind, SearchKeyword, SearchLog } from './search.entity';

const CACHE_MS = 5 * 60_000;

export interface Suggestion {
  text: string;
  kind: 'locality' | 'landmark' | 'popular' | 'tag';
  city?: string;
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private dict = new Map<string, KeywordMeaning>();
  private loadedAt = 0;

  constructor(
    @InjectRepository(SearchKeyword) private readonly keywords: Repository<SearchKeyword>,
    @InjectRepository(SearchLog) private readonly logs: Repository<SearchLog>,
  ) {}

  private async dictionary() {
    if (Date.now() - this.loadedAt > CACHE_MS) {
      const rows = await this.keywords.find();
      this.dict = new Map(rows.map((r) => [r.keyword, { kind: r.kind, value: r.value }]));
      this.loadedAt = Date.now();
    }
    return this.dict;
  }

  /**
   * Which locality a search is about, from the locality filter or the typed words
   * ("pg talwandi", "rajiv gandhi nagar room"). '' when it cannot tell.
   */
  areaOf(city: string | undefined, q: string | undefined, terms: string[], localityParam?: string): string {
    const cities = CITIES.filter((c) => !city || c.slug === city);
    const text = ` ${normalize([q ?? '', terms.join(' '), localityParam ?? ''].join(' '))} `;
    for (const c of cities) {
      for (const l of c.localities) {
        if (text.includes(` ${normalize(l)} `) || text.includes(` ${normalize(l)}`)) return l;
      }
    }
    return '';
  }

  async parse(q: string): Promise<ParsedQuery> {
    return parseQuery(q, await this.dictionary());
  }

  /** Fire-and-forget: a failed log must never break a search. */
  log(entry: Partial<SearchLog>) {
    this.logs.save(this.logs.create(entry)).catch((e: Error) => this.logger.warn(`search log failed: ${e.message}`));
  }

  /** Autocomplete for the search box: places, coaching/colleges, tags and searches that worked for others. */
  async suggest(q: string, city: string | undefined, tags: string[]): Promise<Suggestion[]> {
    const n = normalize(q);
    if (n.length < 2) return [];
    const has = (s: string) => normalize(s).includes(n) || normalize(s).split(' ').some((w) => w.startsWith(n));
    const cities = CITIES.filter((c) => !city || c.slug === city);
    const out: Suggestion[] = [];
    for (const c of cities) {
      for (const l of c.localities) if (has(l)) out.push({ text: l, kind: 'locality', city: c.slug });
      for (const l of c.landmarks) if (has(l)) out.push({ text: l, kind: 'landmark', city: c.slug });
    }
    for (const t of tags) if (has(t)) out.push({ text: t, kind: 'tag', city });

    const popular: { query: string }[] = await this.logs
      .createQueryBuilder('l')
      .select('lower(l.query)', 'query')
      .where('l.query ILIKE :q AND l.resultCount > 0', { q: `%${n.replace(/[\\%_]/g, '\\$&')}%` })
      .andWhere(city ? 'l.city = :city' : '1=1', { city })
      .andWhere(`l.createdAt > now() - interval '60 days'`)
      .groupBy('lower(l.query)')
      .orderBy('COUNT(*)', 'DESC')
      .limit(4)
      .getRawMany();
    for (const p of popular) out.push({ text: p.query, kind: 'popular', city });

    const seen = new Set<string>();
    return out.filter((s) => !seen.has(s.text.toLowerCase()) && seen.add(s.text.toLowerCase())).slice(0, 8);
  }

  // ------------------------------------------------------------------ admin

  /** Searches that found nothing (before relaxing): shows where people want rooms we do not have. */
  async insights(days = 30) {
    const since = `now() - interval '${Math.min(Math.max(days, 1), 365)} days'`;
    const zero = await this.logs
      .createQueryBuilder('l')
      .select(`coalesce(lower(l.query), '(filters only)')`, 'query')
      .addSelect('l.city', 'city')
      .addSelect('COUNT(*)', 'count')
      .addSelect('MAX(l.createdAt)', 'lastAt')
      .where(`l.createdAt > ${since} AND l.resultCount = 0`)
      .groupBy(`coalesce(lower(l.query), '(filters only)')`)
      .addGroupBy('l.city')
      .orderBy('count', 'DESC')
      .limit(50)
      .getRawMany();
    const top = await this.logs
      .createQueryBuilder('l')
      .select('lower(l.query)', 'query')
      .addSelect('COUNT(*)', 'count')
      .where(`l.createdAt > ${since} AND l.query IS NOT NULL`)
      .groupBy('lower(l.query)')
      .orderBy('count', 'DESC')
      .limit(20)
      .getRawMany();
    const totals = await this.logs
      .createQueryBuilder('l')
      .select('COUNT(*)', 'searches')
      .addSelect('COUNT(*) FILTER (WHERE l.resultCount = 0)', 'empty')
      .where(`l.createdAt > ${since}`)
      .getRawOne();
    const num = (r: Record<string, string>) => ({ ...r, count: Number(r.count) });
    return {
      days,
      searches: Number(totals?.searches ?? 0),
      emptySearches: Number(totals?.empty ?? 0),
      zeroResults: zero.map(num),
      topQueries: top.map(num),
    };
  }

  listKeywords(kind?: KeywordKind, q?: string) {
    const qb = this.keywords.createQueryBuilder('k').orderBy('k.kind').addOrderBy('k.keyword').limit(500);
    if (kind) qb.andWhere('k.kind = :kind', { kind });
    if (q) qb.andWhere('(k.keyword ILIKE :q OR k.value ILIKE :q)', { q: `%${q}%` });
    return qb.getMany();
  }

  async addKeyword(keyword: string, kind: KeywordKind, value: string) {
    const k = normalize(keyword);
    await this.keywords.upsert({ keyword: k, kind, value: kind === 'synonym' ? normalize(value) : value.trim() }, ['keyword']);
    this.loadedAt = 0;
    return this.keywords.findOneByOrFail({ keyword: k });
  }

  async removeKeyword(id: string) {
    const res = await this.keywords.delete({ id });
    if (!res.affected) throw new NotFoundException('Keyword not found');
    this.loadedAt = 0;
  }
}
