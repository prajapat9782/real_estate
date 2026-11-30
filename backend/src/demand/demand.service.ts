import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import { PropertyStatus, Role, SELLER_ROLES } from '../common/enums';
import { CITIES } from '../meta/cities';
import { NotificationsService } from '../notifications/notifications.service';
import { Property } from '../properties/entities/property.entity';
import { SavedSearch, SearchLog } from '../search/search.entity';
import { SearchService } from '../search/search.service';
import { User } from '../users/user.entity';
import { DemandNotification, SellerArea } from './demand.entity';

export interface DemandGroup {
  /** city|locality|listingType|category|gender */
  key: string;
  city: string;
  locality: string;
  listingType: string;
  category: string;
  gender: string;
  /** Different people (logged-in users, or distinct searches for guests). */
  people: number;
  searches: number;
  /** Alerts saved for this demand. */
  alerts: number;
  /** Typical budget people asked for (median), if any. */
  budget: number | null;
  food: boolean;
  lastAt: string;
  examples: string[];
  /** Live listings that match right now (demand still unmet when 0). */
  liveListings: number;
}

const CAT_WORD: Record<string, string> = { pg: 'PG', hostel: 'hostel', room: 'room', flat: 'flat', house: 'house', plot: 'plot', commercial: 'shop / office' };

/** "boys PG with food, up to ₹9,000" */
export function describeDemand(g: Pick<DemandGroup, 'category' | 'gender' | 'food' | 'budget' | 'listingType'>) {
  const who = g.gender === 'male' ? 'boys ' : g.gender === 'female' ? 'girls ' : '';
  const what = CAT_WORD[g.category] ?? (g.listingType === 'sale' ? 'property to buy' : 'place on rent');
  const food = g.food ? ' with food' : '';
  const budget = g.budget ? `, up to ₹${g.budget.toLocaleString('en-IN')}` : '';
  return `${who}${what}${food}${budget}`;
}

const cityName = (slug: string) => CITIES.find((c) => c.slug === slug)?.name ?? slug;
const areaName = (g: Pick<DemandGroup, 'city' | 'locality'>) => (g.locality ? `${g.locality}, ${cityName(g.city)}` : cityName(g.city));

@Injectable()
export class DemandService {
  private readonly logger = new Logger(DemandService.name);

  constructor(
    @InjectRepository(SellerArea) private readonly areas: Repository<SellerArea>,
    @InjectRepository(DemandNotification) private readonly sent: Repository<DemandNotification>,
    @InjectRepository(SearchLog) private readonly logs: Repository<SearchLog>,
    @InjectRepository(SavedSearch) private readonly alerts: Repository<SavedSearch>,
    @InjectRepository(Property) private readonly properties: Repository<Property>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly search: SearchService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  private get minPeople() {
    return Number(this.config.get('DEMAND_MIN_PEOPLE') ?? 3);
  }

  // ------------------------------------------------------------------ seller areas

  async myAreas(userId: string) {
    const rows = await this.areas.find({ where: { userId }, order: { city: 'ASC', locality: 'ASC' } });
    return rows.map((a) => ({ city: a.city, locality: a.locality }));
  }

  async setAreas(userId: string, list: { city: string; locality?: string }[]) {
    const clean = new Map<string, { city: string; locality: string }>();
    for (const a of list) {
      const city = CITIES.find((c) => c.slug === a.city);
      if (!city) continue;
      const loc = (a.locality ?? '').trim();
      const locality = loc ? (city.localities.find((l) => l.toLowerCase() === loc.toLowerCase()) ?? loc.slice(0, 100)) : '';
      clean.set(`${city.slug}|${locality.toLowerCase()}`, { city: city.slug, locality });
    }
    await this.areas.manager.transaction(async (m) => {
      await m.delete(SellerArea, { userId });
      if (clean.size) await m.insert(SellerArea, [...clean.values()].slice(0, 20).map((a) => ({ ...a, userId })));
    });
    return this.myAreas(userId);
  }

  // ------------------------------------------------------------------ demand

  /**
   * Unmet demand by area: searches that found nothing (before relaxing) plus saved alerts,
   * grouped by city + locality + type + boys/girls.
   */
  async groups(days = 7): Promise<DemandGroup[]> {
    const since = new Date(Date.now() - days * 86400_000);
    const logs = await this.logs.find({ where: { resultCount: 0, createdAt: MoreThan(since) }, order: { createdAt: 'DESC' }, take: 5000 });
    const saved = await this.alerts.find({ where: { createdAt: MoreThan(new Date(Date.now() - 30 * 86400_000)) }, take: 2000 });

    type Rec = { key: string; g: Omit<DemandGroup, 'people' | 'searches' | 'alerts' | 'budget' | 'food' | 'lastAt' | 'examples' | 'liveListings' | 'key'>; person: string; budget?: number; food?: boolean; at: Date; query?: string | null; alert: boolean };
    const recs: Rec[] = [];
    const push = (p: Record<string, unknown>, person: string, at: Date, query: string | null | undefined, alert: boolean) => {
      const city = (p.city as string) || '';
      if (!city) return; // no city, no area to send to
      const cats = (p.categories as string[] | undefined) ?? [];
      const g = {
        city,
        locality: (p.locality as string) || '',
        listingType: (p.listingType as string) || 'rent',
        category: cats.length === 1 ? cats[0] : cats.length === 2 && cats.includes('pg') && cats.includes('hostel') ? 'pg' : '',
        gender: (p.gender as string) || '',
      };
      const key = [g.city, g.locality.toLowerCase(), g.listingType, g.category, g.gender].join('|');
      recs.push({ key, g, person, budget: (p.maxPrice as number) || undefined, food: (p.foodIncluded as boolean) ?? undefined, at, query, alert });
    };
    for (const l of logs) push(l.parsed ?? {}, l.userId ? `u:${l.userId}` : `q:${(l.query ?? '').toLowerCase()}|${l.id.slice(0, 4)}`, l.createdAt, l.query, false);
    for (const a of saved) {
      const parsed = a.params.q ? await this.search.parse(a.params.q) : { terms: [] as string[] };
      const city = parsed.city ?? a.params.city;
      push(
        {
          city,
          locality: this.search.areaOf(city, a.params.q, parsed.terms),
          listingType: parsed.listingType ?? a.params.listingType,
          categories: parsed.categories ?? a.params.categories?.split(','),
          gender: parsed.gender ?? a.params.gender,
          maxPrice: parsed.maxPrice ?? (a.params.maxPrice ? Number(a.params.maxPrice) : undefined),
          foodIncluded: parsed.foodIncluded ?? (a.params.foodIncluded === 'true' || undefined),
        },
        `u:${a.userId}`,
        a.createdAt,
        a.label,
        true,
      );
    }

    const byKey = new Map<string, Rec[]>();
    for (const r of recs) byKey.set(r.key, [...(byKey.get(r.key) ?? []), r]);

    const out: DemandGroup[] = [];
    for (const [key, list] of byKey) {
      const g = list[0].g;
      const budgets = list.map((r) => r.budget).filter((b): b is number => !!b).sort((a, b) => a - b);
      const foods = list.filter((r) => r.food !== undefined);
      out.push({
        key,
        ...g,
        people: new Set(list.map((r) => r.person)).size,
        searches: list.filter((r) => !r.alert).length,
        alerts: list.filter((r) => r.alert).length,
        budget: budgets.length ? budgets[Math.floor((budgets.length - 1) / 2)] : null,
        food: foods.length > 0 && foods.filter((r) => r.food).length * 2 >= foods.length,
        lastAt: new Date(Math.max(...list.map((r) => r.at.getTime()))).toISOString(),
        examples: [...new Set(list.map((r) => r.query).filter((q): q is string => !!q))].slice(0, 3),
        liveListings: 0,
      });
    }
    // Is it still unmet? Count live listings that would answer it.
    for (const d of out) d.liveListings = await this.liveCount(d);
    return out.sort((a, b) => b.people - a.people || b.lastAt.localeCompare(a.lastAt));
  }

  private liveCount(d: DemandGroup) {
    const qb = this.properties.createQueryBuilder('p').where('p.status = :s', { s: PropertyStatus.ACTIVE }).andWhere('p.city = :city', { city: d.city }).andWhere('p.listingType = :lt', { lt: d.listingType });
    if (d.locality) qb.andWhere('p.locality ILIKE :loc', { loc: d.locality });
    if (d.category) qb.andWhere('p.category = :cat', { cat: d.category });
    if (d.gender) qb.andWhere(`p.genderPreference IN (:...g)`, { g: [d.gender, 'any'] });
    if (d.budget) qb.andWhere('p.price <= :b', { b: d.budget });
    return qb.getCount();
  }

  /** Sellers whose areas cover this demand. A whole-city area matches every locality; a city-wide demand matches every area in that city. */
  private async sellersFor(d: Pick<DemandGroup, 'city' | 'locality'>) {
    const qb = this.areas
      .createQueryBuilder('a')
      .innerJoin('a.user', 'u')
      .select('DISTINCT a.userId', 'userId')
      .where('a.city = :city', { city: d.city })
      .andWhere('u.isBlocked = false')
      .andWhere('u.roles && ARRAY[:...roles]::users_roles_enum[]', { roles: SELLER_ROLES as Role[] });
    if (d.locality) qb.andWhere(`(a.locality = '' OR lower(a.locality) = lower(:loc))`, { loc: d.locality });
    return (await qb.getRawMany<{ userId: string }>()).map((r) => r.userId);
  }

  /** Demand in my areas (for the seller's "Demand" tab). */
  async forSeller(userId: string, days = 14) {
    const mine = await this.areas.find({ where: { userId } });
    if (!mine.length) return { areas: [], items: [] };
    const groups = await this.groups(days);
    const items = groups.filter(
      (g) => g.liveListings === 0 && mine.some((a) => a.city === g.city && (!a.locality || !g.locality || a.locality.toLowerCase() === g.locality.toLowerCase())),
    );
    return { areas: mine.map((a) => ({ city: a.city, locality: a.locality })), items: items.map((g) => ({ ...g, text: describeDemand(g) })) };
  }

  private async notify(userId: string, d: DemandGroup, by: 'auto' | 'admin') {
    const prefill = new URLSearchParams({
      city: d.city,
      ...(d.locality ? { locality: d.locality } : {}),
      listingType: d.listingType,
      ...(d.category ? { category: d.category } : {}),
      ...(d.gender ? { gender: d.gender } : {}),
      ...(d.food ? { food: 'true' } : {}),
    }).toString();
    await this.notifications.sendToUser(userId, {
      title: `${d.people} people looking in ${areaName(d)}`,
      body: `They want a ${describeDemand(d)}. No listing yet. Add yours and our team will connect them.`,
      data: { type: 'area_demand', demandKey: d.key, route: `/seller/new?${prefill}`, prefill },
    });
    await this.sent.insert({ userId, demandKey: d.key, people: d.people, sentBy: by });
  }

  /**
   * Daily: each seller gets at most one demand message a day, the biggest unmet demand in their
   * areas that they have not been told about in the last 7 days.
   */
  async runDaily() {
    const groups = (await this.groups(7)).filter((g) => g.people >= this.minPeople && g.liveListings === 0);
    if (!groups.length) return { sent: 0, demands: 0 };
    const weekAgo = new Date(Date.now() - 7 * 86400_000);
    const dayAgo = new Date(Date.now() - 20 * 3600_000);
    const recent = await this.sent.find({ where: { sentAt: MoreThan(weekAgo) } });
    const gotToday = new Set(recent.filter((r) => r.sentAt > dayAgo).map((r) => r.userId));
    const known = new Set(recent.map((r) => `${r.userId}#${r.demandKey}`));
    let sent = 0;
    for (const d of groups) {
      for (const userId of await this.sellersFor(d)) {
        if (gotToday.has(userId) || known.has(`${userId}#${d.key}`)) continue;
        await this.notify(userId, d, 'auto');
        gotToday.add(userId);
        sent++;
      }
    }
    this.logger.log(`Area demand: ${sent} sellers told about ${groups.length} demands`);
    return { sent, demands: groups.length };
  }

  /** Admin button: tell every seller in the area now (still never the same demand twice in 7 days). */
  async sendNow(key: string) {
    const d = (await this.groups(30)).find((g) => g.key === key);
    if (!d) throw new NotFoundException('This demand is no longer there');
    const weekAgo = new Date(Date.now() - 7 * 86400_000);
    const sellers = await this.sellersFor(d);
    const already = new Set(
      (await this.sent.find({ where: { demandKey: key, sentAt: MoreThan(weekAgo), ...(sellers.length ? { userId: In(sellers) } : {}) } })).map((r) => r.userId),
    );
    let sent = 0;
    for (const userId of sellers) {
      if (already.has(userId)) continue;
      await this.notify(userId, d, 'admin');
      sent++;
    }
    return { sent, sellersInArea: sellers.length, alreadyTold: already.size };
  }

  /** Admin view: demand with how many sellers cover it and how many were told. */
  async adminList(days = 7) {
    const groups = await this.groups(days);
    const out = [];
    for (const g of groups.slice(0, 60)) {
      const sellers = await this.sellersFor(g);
      const told = await this.sent.count({ where: { demandKey: g.key, sentAt: MoreThan(new Date(Date.now() - 7 * 86400_000)) } });
      out.push({ ...g, text: describeDemand(g), area: areaName(g), sellersInArea: sellers.length, toldThisWeek: told });
    }
    return out;
  }

  /** Every day at 10:00 India time. Turn off with DEMAND_ALERTS=off. */
  @Cron('0 0 10 * * *', { timeZone: 'Asia/Kolkata', name: 'area-demand' })
  async scheduled() {
    if (this.config.get('DEMAND_ALERTS') === 'off') return;
    try {
      await this.runDaily();
    } catch (e) {
      this.logger.error(`Area demand run failed: ${(e as Error).message}`);
    }
  }
}
