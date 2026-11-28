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
import { ListingType, PropertyStatus, Role, SELLER_ROLES } from '../common/enums';
import { paginated } from '../common/pagination';
import { SavedProperty } from '../saved/saved-property.entity';
import { StorageService } from '../storage/storage.service';
import {
  ChangeStatusDto,
  CreatePropertyDto,
  MyListingsQuery,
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

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property) private readonly properties: Repository<Property>,
    @InjectRepository(PropertyImage) private readonly images: Repository<PropertyImage>,
    @InjectRepository(PropertyView) private readonly views: Repository<PropertyView>,
    @InjectRepository(SavedProperty) private readonly saved: Repository<SavedProperty>,
    private readonly storage: StorageService,
  ) {}

  // ---------------------------------------------------------------- buyer side

  async search(q: SearchPropertiesDto, viewer?: AuthUser | null) {
    const qb = this.properties
      .createQueryBuilder('p')
      .leftJoin('p.owner', 'owner')
      .addSelect(['owner.id', 'owner.isSellerVerified'])
      .where('p.status = :active', { active: PropertyStatus.ACTIVE });

    if (q.listingType) qb.andWhere('p.listingType = :lt', { lt: q.listingType });
    if (q.categories?.length) qb.andWhere('p.category IN (:...cats)', { cats: q.categories });
    if (q.city) qb.andWhere('p.city = :city', { city: q.city });
    if (q.locality) qb.andWhere('p.locality ILIKE :loc', { loc: `%${escapeLike(q.locality)}%` });
    if (q.q) {
      qb.andWhere(
        `(p.title ILIKE :q OR p.locality ILIKE :q OR array_to_string(p.nearbyLandmarks, ' ') ILIKE :q)`,
        { q: `%${escapeLike(q.q)}%` },
      );
    }
    if (q.minPrice !== undefined) qb.andWhere('p.price >= :minP', { minP: q.minPrice });
    if (q.maxPrice !== undefined) qb.andWhere('p.price <= :maxP', { maxP: q.maxPrice });
    if (q.bhk?.length) qb.andWhere('p.bhk IN (:...bhk)', { bhk: q.bhk });
    if (q.furnishing) qb.andWhere('p.furnishing = :furn', { furn: q.furnishing });
    if (q.gender && q.gender !== 'any') {
      qb.andWhere('p.genderPreference IN (:...genders)', { genders: [q.gender, 'any'] });
    }
    if (q.foodIncluded !== undefined) qb.andWhere('p.foodIncluded = :food', { food: q.foodIncluded });
    if (q.noBrokerage) qb.andWhere('p.brokerage = 0');
    if (q.verifiedOnly) qb.andWhere('owner.isSellerVerified = true');
    if (q.ownerOnly) qb.andWhere('p.postedAs <> :broker', { broker: Role.BROKER });
    if (q.availableBy) {
      qb.andWhere('(p.availableFrom IS NULL OR p.availableFrom <= :avail)', { avail: q.availableBy });
    }

    const hasPoint = q.lat !== undefined && q.lng !== undefined;
    if (hasPoint) {
      qb.setParameters({ lat: q.lat, lng: q.lng, radius: (q.radiusKm ?? 5) * 1000 });
      qb.andWhere('ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radius)');
      qb.addSelect('ST_Distance(p.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000', 'distance_km');
    } else if (q.sort === SearchSort.DISTANCE) {
      throw new BadRequestException('lat and lng are required for distance sort');
    }

    const total = await qb.getCount();

    switch (q.sort) {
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
    return paginated(items, total, q.page, q.limit);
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
      ownerId: user.id,
      postedAs,
      status: PropertyStatus.PENDING,
      location: { type: 'Point', coordinates: [lng, lat] },
      brokerage: dto.brokerage ?? 0,
      deposit: dto.deposit ?? 0,
    });
    const saved = await this.properties.save(p);
    return mapProperty(this.storage, { ...saved, images: [] } as Property, { privateView: true });
  }

  async update(user: AuthUser, id: string, dto: UpdatePropertyDto) {
    const p = await this.findOwned(user, id);
    const { lat, lng, ...rest } = dto;
    Object.assign(p, rest);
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
