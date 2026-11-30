import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import sharp from 'sharp';
import { In, Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { plainToInstance } from 'class-transformer';
import { Furnishing, GenderPreference, ListingType, PropertyCategory, PropertyStatus, Role, SELLER_ROLES } from '../common/enums';
import { NotificationsService } from '../notifications/notifications.service';
import type { ParsedQuery } from '../search/search-parser';
import { SavedSearch } from '../search/search.entity';
import { SearchService } from '../search/search.service';
import { paginated } from '../common/pagination';
import { SavedProperty } from '../saved/saved-property.entity';
import { StorageService } from '../storage/storage.service';
import {
  ChangeStatusDto,
  CreatePropertyDto,
  ALERT_PARAMS,
  MyListingsQuery,
  SaveSearchDto,
  SearchPropertiesDto,
  SearchSort,
  UpdatePropertyDto,
} from './dto';
import { Property } from './entities/property.entity';
import { PropertyImage } from './entities/property-image.entity';
import { PropertyView } from './entities/property-view.entity';
import { mapProperty } from './property.mapper';

export const MAX_IMAGES_PER_PROPERTY = 15;

/** Editing these on a live listing does NOT send it back for admin review. */
const REVIEW_FREE_FIELDS = new Set([
  'price', 'deposit', 'brokerage', 'priceNegotiable', 'availableFrom',
  'lockInMonths', 'noticePeriodDays', 'totalBeds',
]);

const isStaff = (u?: AuthUser | null) =>
  !!u && (u.roles.includes(Role.ADMIN) || u.roles.includes(Role.SUPPORT));

/** Calendar date in India (IST), YYYY-MM-DD. daysAgo=0 → today. */
const istDate = (daysAgo = 0) =>
  new Date(Date.now() + 5.5 * 3600_000 - daysAgo * 86400_000).toISOString().slice(0, 10);

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Who searched, for counting demand without a login: the app/browser device id when sent
 * (people in one hostel share one WiFi IP), else a hash of IP + browser. Never stored raw.
 */
export function visitorKey(deviceId: string | undefined, ip: string, userAgent: string): string {
  const id = (deviceId ?? '').trim();
  if (/^[A-Za-z0-9-]{8,64}$/.test(id)) return `d:${createHash('sha256').update(id).digest('hex').slice(0, 32)}`;
  return `i:${createHash('sha256').update(`${ip}|${userAgent}`).digest('hex').slice(0, 32)}`;
}

/** Effective filters after reading the typed text. */
interface Filters {
  listingType?: ListingType | 'rent' | 'sale';
  categories?: (PropertyCategory | string)[];
  city?: string;
  locality?: string;
  minPrice?: number;
  maxPrice?: number;
  bhk?: number[];
  furnishing?: Furnishing;
  gender?: GenderPreference;
  foodIncluded?: boolean;
  noBrokerage?: boolean;
  ownerOnly?: boolean;
  verifiedOnly?: boolean;
  amenities?: string[];
  availableBy?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

/** Clean up seller tags: trimmed, single spaces, no duplicates, max 10. */
export const cleanTags = (tags?: string[]) => {
  if (!tags) return undefined;
  const seen = new Set<string>();
  return tags
    .map((t) => t.replace(/\s+/g, ' ').trim())
    .filter((t) => t.length >= 2 && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
    .slice(0, 10);
};

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property) private readonly properties: Repository<Property>,
    @InjectRepository(PropertyImage) private readonly images: Repository<PropertyImage>,
    @InjectRepository(PropertyView) private readonly views: Repository<PropertyView>,
    @InjectRepository(SavedProperty) private readonly saved: Repository<SavedProperty>,
    @InjectRepository(SavedSearch) private readonly savedSearches: Repository<SavedSearch>,
    private readonly storage: StorageService,
    private readonly search_: SearchService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------- buyer side

  /**
   * Buyer search. Free text is understood first ("boys pg talwandi under 8k" → filters + words),
   * words may be misspelt, and if nothing matches the search is relaxed step by step so the
   * buyer never sees an empty page (the response says which step was used in `relaxed`).
   */
  async search(q: SearchPropertiesDto, viewer?: AuthUser | null, visitor?: string) {
    const parsed: ParsedQuery = q.q ? await this.search_.parse(q.q) : { terms: [] };
    const categories = q.categories?.length ? q.categories : parsed.categories;
    // "pg", "room", "hostel" or a monthly-sized budget means rent, not buy
    const impliedRent =
      (categories?.length && categories.every((c) => ['pg', 'hostel', 'room'].includes(c))) ||
      (parsed.maxPrice !== undefined && parsed.maxPrice <= 1_00_000);
    const f: Filters = {
      listingType: parsed.listingType ?? q.listingType ?? (impliedRent ? ListingType.RENT : undefined),
      categories,
      // A city typed in the box ("pg in jaipur") beats the city picked in the app
      city: parsed.city ?? q.city,
      locality: q.locality,
      minPrice: q.minPrice ?? parsed.minPrice,
      maxPrice: q.maxPrice ?? parsed.maxPrice,
      bhk: q.bhk?.length ? q.bhk : parsed.bhk,
      furnishing: q.furnishing ?? (parsed.furnishing as Furnishing | undefined),
      gender: q.gender ?? (parsed.gender as GenderPreference | undefined),
      foodIncluded: q.foodIncluded ?? parsed.foodIncluded,
      noBrokerage: q.noBrokerage || parsed.noBrokerage,
      ownerOnly: q.ownerOnly || parsed.ownerOnly,
      verifiedOnly: q.verifiedOnly || parsed.verifiedOnly,
      amenities: [...new Set([...(q.amenities ?? []), ...(parsed.amenities ?? [])])],
      availableBy: q.availableBy,
      lat: q.lat,
      lng: q.lng,
      radiusKm: q.radiusKm,
    };
    let sort = q.sort ?? (parsed.sort as SearchSort | undefined) ?? SearchSort.NEWEST;
    if (sort === SearchSort.DISTANCE && (f.lat === undefined || f.lng === undefined)) {
      throw new BadRequestException('lat and lng are required for distance sort');
    }

    let used = { f, terms: parsed.terms, anyTerm: false };
    let total = await this.buildQuery(used.f, used.terms, used.anyTerm).getCount();
    const exactTotal = total;
    let relaxed: string | null = null;

    if (total === 0 && q.page === 1 && !q.exact) {
      const loose: Filters = {
        ...f,
        maxPrice: f.maxPrice ? Math.round(f.maxPrice * 1.25) : undefined,
        minPrice: undefined, bhk: undefined, furnishing: undefined, foodIncluded: undefined,
        noBrokerage: undefined, ownerOnly: undefined, verifiedOnly: undefined, amenities: [],
        availableBy: undefined, locality: undefined,
      };
      const ladder: [string, Filters, string[], boolean][] = [];
      if (parsed.terms.length > 1) ladder.push(['some_words', f, parsed.terms, true]);
      if (parsed.terms.length) ladder.push(['without_words', f, [], false]);
      ladder.push(['fewer_filters', loose, [], false]);
      if (f.lat !== undefined) ladder.push(['wider_area', { ...loose, radiusKm: Math.min((f.radiusKm ?? 5) * 3, 50) }, [], false]);
      const wide = f.lat !== undefined ? Math.min((f.radiusKm ?? 5) * 3, 50) : undefined;
      if (f.maxPrice !== undefined) ladder.push(['higher_budget', { ...loose, maxPrice: undefined, radiusKm: wide }, [], false]);
      ladder.push(['other_types', { ...loose, categories: undefined, radiusKm: wide }, [], false]);
      ladder.push(['any_in_city', { city: f.city, listingType: f.listingType, gender: f.gender }, [], false]);
      for (const [code, lf, terms, anyTerm] of ladder) {
        const n = await this.buildQuery(lf, terms, anyTerm).getCount();
        if (n > 0) {
          used = { f: lf, terms, anyTerm };
          total = n;
          relaxed = code;
          break;
        }
      }
    }

    if (q.page === 1 && !q.exact && (q.q || exactTotal === 0)) {
      this.search_.log({
        query: q.q?.trim().slice(0, 100) || null,
        city: f.city ?? null,
        params: Object.fromEntries(Object.entries(q).filter(([k, v]) => v !== undefined && !['page', 'limit'].includes(k))),
        resultCount: exactTotal,
        parsed: {
          city: f.city ?? null,
          locality: this.search_.areaOf(f.city, q.q, parsed.terms, f.locality),
          listingType: f.listingType ?? null,
          categories: f.categories ?? [],
          gender: f.gender && f.gender !== GenderPreference.ANY ? f.gender : null,
          maxPrice: f.maxPrice ?? null,
          foodIncluded: f.foodIncluded ?? null,
        },
        relaxed,
        userId: viewer?.id ?? null,
        visitorKey: visitor ?? null,
      });
    }

    const qb = this.buildQuery(used.f, used.terms, used.anyTerm);
    // Over budget results: show the cheapest first so the closest to the budget comes on top
    if ((relaxed === 'higher_budget' || relaxed === 'any_in_city') && f.maxPrice !== undefined && !q.sort) sort = SearchSort.PRICE_ASC;
    const hasPoint = used.f.lat !== undefined && used.f.lng !== undefined;
    switch (sort) {
      case SearchSort.PRICE_ASC: qb.orderBy('p.price', 'ASC'); break;
      case SearchSort.PRICE_DESC: qb.orderBy('p.price', 'DESC'); break;
      case SearchSort.DISTANCE: qb.orderBy('distance_km', 'ASC'); break;
      default: qb.orderBy('p.approvedAt', 'DESC', 'NULLS LAST');
    }
    qb.addOrderBy('p.listingNo', 'DESC').offset((q.page - 1) * q.limit).limit(q.limit);

    const { entities, raw } = await qb.getRawAndEntities();
    await this.attachImages(entities);
    const savedIds = await this.savedIdsFor(viewer, entities.map((e) => e.id));

    const items = entities.map((p, i) =>
      mapProperty(this.storage, p, {
        isSaved: viewer ? savedIds.has(p.id) : undefined,
        distanceKm: hasPoint ? Number(raw[i]?.distance_km) : undefined,
      }),
    );
    const { terms, ...understood } = parsed;
    return {
      ...paginated(items, total, q.page, q.limit),
      /** Filters read from the typed text, so the app can show "Showing: PG · Boys · under ₹8,000". */
      understood: q.q ? { ...understood, words: terms } : undefined,
      /** null = exact match. Otherwise: some_words | without_words | fewer_filters | wider_area | higher_budget | other_types | any_in_city */
      relaxed,
    };
  }

  /** Shared by search, relaxed search and saved-search alerts. */
  buildQuery(f: Filters, terms: string[], anyTerm: boolean) {
    const qb = this.properties
      .createQueryBuilder('p')
      .leftJoin('p.owner', 'owner')
      .addSelect(['owner.id', 'owner.isSellerVerified'])
      .where('p.status = :active', { active: PropertyStatus.ACTIVE });

    if (f.listingType) qb.andWhere('p.listingType = :lt', { lt: f.listingType });
    if (f.categories?.length) qb.andWhere('p.category IN (:...cats)', { cats: f.categories });
    if (f.city) qb.andWhere('p.city = :city', { city: f.city });
    if (f.locality) qb.andWhere('p.locality ILIKE :loc', { loc: `%${escapeLike(f.locality)}%` });
    if (f.minPrice !== undefined) qb.andWhere('p.price >= :minP', { minP: f.minPrice });
    if (f.maxPrice !== undefined) qb.andWhere('p.price <= :maxP', { maxP: f.maxPrice });
    if (f.bhk?.length) qb.andWhere('p.bhk IN (:...bhk)', { bhk: f.bhk });
    if (f.furnishing) qb.andWhere('p.furnishing = :furn', { furn: f.furnishing });
    if (f.gender && f.gender !== GenderPreference.ANY) {
      qb.andWhere('p.genderPreference IN (:...genders)', { genders: [f.gender, GenderPreference.ANY] });
    }
    if (f.foodIncluded !== undefined) qb.andWhere('p.foodIncluded = :food', { food: f.foodIncluded });
    if (f.noBrokerage) qb.andWhere('p.brokerage = 0');
    if (f.verifiedOnly) qb.andWhere('owner.isSellerVerified = true');
    if (f.ownerOnly) qb.andWhere('p.postedAs <> :broker', { broker: Role.BROKER });
    if (f.amenities?.length) qb.andWhere('p.amenities @> ARRAY[:...ams]::text[]', { ams: f.amenities });
    if (f.availableBy) {
      qb.andWhere('(p.availableFrom IS NULL OR p.availableFrom <= :avail)', { avail: f.availableBy });
    }

    if (terms.length) {
      // Each word: plain substring, or (for 4+ letters) close enough to a word in the listing text
      const parts = terms.map((t, i) => {
        qb.setParameter(`t${i}`, `%${escapeLike(t)}%`);
        qb.setParameter(`w${i}`, t);
        return t.length >= 4
          ? `(p.searchText LIKE :t${i} OR word_similarity(:w${i}, p.searchText) >= 0.5)`
          : `p.searchText LIKE :t${i}`;
      });
      qb.andWhere(`(${parts.join(anyTerm ? ' OR ' : ' AND ')})`);
    }

    if (f.lat !== undefined && f.lng !== undefined) {
      qb.setParameters({ lat: f.lat, lng: f.lng, radius: (f.radiusKm ?? 5) * 1000 });
      qb.andWhere('ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radius)');
      qb.addSelect('ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000', 'distance_km');
    }
    return qb;
  }

  // ---------------------------------------------------------------- search alerts

  async saveSearch(user: AuthUser, dto: SaveSearchDto) {
    const count = await this.savedSearches.count({ where: { userId: user.id } });
    if (count >= 20) throw new BadRequestException('You can keep up to 20 alerts. Delete one first.');
    const params = Object.fromEntries(
      Object.entries(dto.params).filter(([k, v]) => ALERT_PARAMS.includes(k) && typeof v === 'string' && v !== '').map(([k, v]) => [k, String(v).slice(0, 100)]),
    );
    return this.savedSearches.save(this.savedSearches.create({ userId: user.id, params, label: dto.label.slice(0, 120) }));
  }

  listSavedSearches(user: AuthUser) {
    return this.savedSearches.find({ where: { userId: user.id }, order: { createdAt: 'DESC' } });
  }

  async deleteSavedSearch(user: AuthUser, id: string) {
    const res = await this.savedSearches.delete({ id, userId: user.id });
    if (!res.affected) throw new NotFoundException('Alert not found');
  }

  /** Called when a listing goes live: tells everyone whose alert matches (at most once a day per alert). */
  async notifySavedSearches(propertyId: string) {
    const p = await this.properties.findOne({ where: { id: propertyId } });
    if (!p) return 0;
    const alerts = await this.savedSearches
      .createQueryBuilder('s')
      .where(`(s.params->>'city' IS NULL OR s.params->>'city' = :city)`, { city: p.city })
      .andWhere(`(s.lastNotifiedAt IS NULL OR s.lastNotifiedAt < now() - interval '1 day')`)
      .andWhere('s.userId <> :owner', { owner: p.ownerId })
      .limit(500)
      .getMany();
    let sent = 0;
    for (const a of alerts) {
      const dto = plainToInstance(SearchPropertiesDto, { ...a.params, page: 1, limit: 1 });
      const parsed: ParsedQuery = dto.q ? await this.search_.parse(dto.q) : { terms: [] };
      const f: Filters = {
        listingType: parsed.listingType ?? dto.listingType,
        categories: dto.categories?.length ? dto.categories : parsed.categories,
        city: parsed.city ?? dto.city,
        maxPrice: dto.maxPrice ?? parsed.maxPrice,
        gender: dto.gender ?? (parsed.gender as GenderPreference | undefined),
        foodIncluded: dto.foodIncluded ?? parsed.foodIncluded,
        noBrokerage: dto.noBrokerage || parsed.noBrokerage,
        lat: dto.lat, lng: dto.lng, radiusKm: dto.radiusKm,
      };
      const match = await this.buildQuery(f, parsed.terms, true).andWhere('p.id = :pid', { pid: p.id }).getCount();
      if (!match) continue;
      await this.notifications.sendToUser(a.userId, {
        title: 'New place for your search',
        body: `${p.title} · ${a.label}`,
        data: { type: 'search_alert', propertyId: p.id, route: `/property/${p.id}` },
      });
      await this.savedSearches.update({ id: a.id }, { lastNotifiedAt: new Date() });
      sent++;
    }
    return sent;
  }

  /** Detail page. Does not count a view: clients call trackView() (POST /:id/view) for that. */
  async getOne(id: string, viewer: AuthUser | null | undefined) {
    const p = await this.findWithImages(id);
    const canSeePrivate = viewer?.id === p.ownerId || isStaff(viewer);

    if (p.status !== PropertyStatus.ACTIVE && !canSeePrivate) {
      throw new NotFoundException('Property not found');
    }

    const isSaved = viewer
      ? (await this.saved.count({ where: { userId: viewer.id, propertyId: p.id } })) > 0
      : undefined;
    return mapProperty(this.storage, p, { privateView: canSeePrivate, isSaved });
  }

  /**
   * Counts a view once per viewer per day. Called by the browser / app when the detail screen opens
   * (not by server-side rendering, which would make every visitor look like the same viewer).
   * Owner and staff views are not counted.
   */
  async trackView(id: string, viewer: AuthUser | null | undefined, ip: string, userAgent: string) {
    const p = await this.properties.findOne({ where: { id }, select: { id: true, ownerId: true, status: true } });
    if (!p || p.status !== PropertyStatus.ACTIVE) throw new NotFoundException('Property not found');
    if (viewer?.id === p.ownerId || isStaff(viewer)) return;
    const viewerKey = viewer
      ? `u:${viewer.id}`
      : `a:${createHash('sha256').update(`${ip}|${userAgent}`).digest('hex').slice(0, 40)}`;
    await this.recordView(p.id, viewerKey);
  }

  private async recordView(propertyId: string, viewerKey: string) {
    const viewDate = istDate();
    const res = await this.views
      .createQueryBuilder()
      .insert()
      .into(PropertyView)
      .values({ propertyId, viewerKey, viewDate })
      .orIgnore()
      .returning(['id'])
      .execute();
    if (Array.isArray(res.raw) && res.raw.length > 0) {
      await this.properties.increment({ id: propertyId }, 'viewsCount', 1);
    }
  }

  // ---------------------------------------------------------------- seller side

  async create(user: AuthUser, dto: CreatePropertyDto) {
    const postedAs = this.resolvePostedAs(user, dto.postedAs);
    const { lat, lng, postedAs: _ignored, ...rest } = dto;

    const p = this.properties.create({
      ...rest,
      tags: cleanTags(dto.tags) ?? [],
      ownerId: user.id,
      postedAs,
      status: PropertyStatus.PENDING,
      location: { type: 'Point', coordinates: [lng, lat] },
      brokerage: dto.brokerage ?? 0,
      deposit: dto.deposit ?? 0,
    });
    const saved = await this.properties.save(p);
    return mapProperty(this.storage, Object.assign(saved, { images: [] }), { privateView: true });
  }

  async update(user: AuthUser, id: string, dto: UpdatePropertyDto) {
    const p = await this.findOwned(user, id);
    const { lat, lng, ...rest } = dto;
    Object.assign(p, rest);
    if (dto.tags) p.tags = cleanTags(dto.tags)!;
    if (lat !== undefined || lng !== undefined) {
      const [oldLng, oldLat] = p.location.coordinates;
      p.location = { type: 'Point', coordinates: [lng ?? oldLng, lat ?? oldLat] };
    }

    const needsReview = Object.keys(dto).some((k) => !REVIEW_FREE_FIELDS.has(k));
    if (
      needsReview &&
      [PropertyStatus.ACTIVE, PropertyStatus.REJECTED, PropertyStatus.PAUSED].includes(p.status)
    ) {
      p.status = PropertyStatus.PENDING;
      p.rejectionReason = null;
    }

    await this.properties.save(p);
    return mapProperty(this.storage, await this.findWithImages(id), { privateView: true });
  }

  async changeStatus(user: AuthUser, id: string, dto: ChangeStatusDto) {
    const p = await this.findOwned(user, id);
    const to = dto.status;
    const from = p.status;
    const live = [PropertyStatus.ACTIVE, PropertyStatus.PAUSED];

    const ok =
      (to === PropertyStatus.PAUSED && from === PropertyStatus.ACTIVE) ||
      (to === PropertyStatus.ACTIVE && from === PropertyStatus.PAUSED && !!p.approvedAt) ||
      (to === PropertyStatus.RENTED && p.listingType === ListingType.RENT && live.includes(from)) ||
      (to === PropertyStatus.SOLD && p.listingType === ListingType.SALE && live.includes(from)) ||
      // A rented flat becomes available again
      (to === PropertyStatus.ACTIVE && from === PropertyStatus.RENTED && !!p.approvedAt);

    if (!ok) throw new BadRequestException(`Cannot change status from ${from} to ${to}`);
    p.status = to;
    await this.properties.save(p);
    return { id: p.id, status: p.status };
  }

  async remove(user: AuthUser, id: string) {
    const p = await this.findOwned(user, id);
    const imgs = await this.images.find({ where: { propertyId: id } });
    await this.properties.delete({ id: p.id });
    await Promise.all(imgs.flatMap((i) => [this.storage.delete(i.key), this.storage.delete(i.thumbKey)]));
  }

  async mine(user: AuthUser, q: MyListingsQuery) {
    const [rows, total] = await this.properties.findAndCount({
      where: { ownerId: user.id, ...(q.status ? { status: q.status } : {}) },
      relations: { images: true, owner: true },
      order: { createdAt: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((p) => mapProperty(this.storage, p, { privateView: true })),
      total,
      q.page,
      q.limit,
    );
  }

  /** Seller analytics: totals + daily unique views for the last 30 days. */
  async stats(user: AuthUser, id: string) {
    const p = await this.findOwned(user, id);
    const since = istDate(29);
    const daily: { day: string; views: string }[] = await this.views
      .createQueryBuilder('v')
      .select(`to_char(v.viewDate, 'YYYY-MM-DD')`, 'day')
      .addSelect('COUNT(*)', 'views')
      .where('v.propertyId = :id AND v.viewDate >= :since', { id, since })
      .groupBy('v.viewDate')
      .orderBy('v.viewDate', 'ASC')
      .getRawMany();

    const byDay = new Map(daily.map((d) => [d.day, Number(d.views)]));
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const day = istDate(29 - i);
      return { day, views: byDay.get(day) ?? 0 };
    });

    return {
      id: p.id,
      status: p.status,
      totals: { views: p.viewsCount, saves: p.savesCount, enquiries: p.enquiriesCount },
      last30Days,
    };
  }

  // ---------------------------------------------------------------- images

  async addImages(user: AuthUser, id: string, files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('No images uploaded');
    const p = await this.findOwned(user, id);
    const existing = await this.images.count({ where: { propertyId: id } });
    if (existing + files.length > MAX_IMAGES_PER_PROPERTY) {
      throw new BadRequestException(`Maximum ${MAX_IMAGES_PER_PROPERTY} images per property`);
    }

    const created: PropertyImage[] = [];
    for (const [i, file] of files.entries()) {
      let full: Buffer;
      let thumb: Buffer;
      try {
        // rotate() applies EXIF orientation; sharp drops all metadata (incl. GPS) on output.
        const img = sharp(file.buffer, { failOn: 'error' }).rotate();
        full = await img.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
        thumb = await img.clone().resize({ width: 480, height: 480, fit: 'cover' }).webp({ quality: 70 }).toBuffer();
      } catch {
        throw new BadRequestException(`"${file.originalname}" is not a valid image`);
      }

      const name = randomUUID();
      const key = `properties/${id}/${name}.webp`;
      const thumbKey = `properties/${id}/${name}_thumb.webp`;
      await this.storage.put(key, full, 'image/webp');
      await this.storage.put(thumbKey, thumb, 'image/webp');
      created.push(
        await this.images.save(this.images.create({ propertyId: id, key, thumbKey, sortOrder: existing + i })),
      );
    }

    if (p.status === PropertyStatus.ACTIVE) {
      await this.properties.update({ id }, { status: PropertyStatus.PENDING });
    }
    return mapProperty(this.storage, await this.findWithImages(id), { privateView: true }).images;
  }

  async removeImage(user: AuthUser, id: string, imageId: string) {
    await this.findOwned(user, id);
    const img = await this.images.findOne({ where: { id: imageId, propertyId: id } });
    if (!img) throw new NotFoundException('Image not found');
    await this.images.delete({ id: img.id });
    await this.storage.delete(img.key);
    await this.storage.delete(img.thumbKey);
  }

  async reorderImages(user: AuthUser, id: string, imageIds: string[]) {
    await this.findOwned(user, id);
    const imgs = await this.images.find({ where: { propertyId: id } });
    if (imgs.length !== imageIds.length || !imgs.every((i) => imageIds.includes(i.id))) {
      throw new BadRequestException('Send all image ids of this property, in the new order');
    }
    await Promise.all(imageIds.map((imgId, idx) => this.images.update({ id: imgId }, { sortOrder: idx })));
    return mapProperty(this.storage, await this.findWithImages(id), { privateView: true }).images;
  }

  // ---------------------------------------------------------------- helpers

  private resolvePostedAs(user: AuthUser, requested?: Role): Role {
    const sellerRoles = user.roles.filter((r) => SELLER_ROLES.includes(r));
    if (sellerRoles.length === 0) {
      throw new ForbiddenException('Register as a seller first (POST /api/v1/users/me/seller-role)');
    }
    if (requested) {
      if (!sellerRoles.includes(requested)) throw new ForbiddenException(`You are not registered as ${requested}`);
      return requested;
    }
    if (sellerRoles.length > 1) throw new BadRequestException('postedAs is required: you have more than one seller role');
    return sellerRoles[0];
  }

  async findWithImages(id: string): Promise<Property> {
    const p = await this.properties.findOne({
      where: { id },
      relations: { images: true, owner: true },
    });
    if (!p) throw new NotFoundException('Property not found');
    return p;
  }

  /** Loads a property the user is allowed to manage (its owner, or an admin). */
  private async findOwned(user: AuthUser, id: string): Promise<Property> {
    const p = await this.properties.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Property not found');
    if (p.ownerId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('This is not your listing');
    }
    return p;
  }

  async attachImages(list: Property[]) {
    if (!list.length) return;
    const imgs = await this.images.find({
      where: { propertyId: In(list.map((p) => p.id)) },
      order: { sortOrder: 'ASC' },
    });
    for (const p of list) p.images = imgs.filter((i) => i.propertyId === p.id);
  }

  private async savedIdsFor(viewer: AuthUser | null | undefined, ids: string[]) {
    if (!viewer || !ids.length) return new Set<string>();
    const rows = await this.saved.find({ where: { userId: viewer.id, propertyId: In(ids) } });
    return new Set(rows.map((r) => r.propertyId));
  }
}
