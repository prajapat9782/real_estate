import { Controller, Get, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators';
import {
  Furnishing,
  GenderPreference,
  ListingType,
  PriceUnit,
  PropertyCategory,
  SELLER_ROLES,
} from '../common/enums';
import { AMENITIES, CITIES, REQUIREMENTS } from './cities';

/** Static data the apps need to build forms and filters. Cache it on the client. */
@ApiTags('Meta')
@Public()
@Controller({ path: 'meta', version: '1' })
export class MetaController {
  constructor(private readonly config: ConfigService) {}

  @Get('cities')
  cities() {
    return CITIES;
  }

  @Get('options')
  options() {
    return {
      listingTypes: Object.values(ListingType),
      categories: Object.values(PropertyCategory),
      furnishing: Object.values(Furnishing),
      genderPreferences: Object.values(GenderPreference),
      priceUnits: Object.values(PriceUnit),
      sellerTypes: SELLER_ROLES,
      amenities: AMENITIES,
      requirements: REQUIREMENTS,
    };
  }

  /** The "Call Support" / WhatsApp buttons in the apps read this. */
  @Get('support')
  support() {
    return {
      phone: this.config.get<string>('SUPPORT_PHONE'),
      whatsapp: this.config.get<string>('SUPPORT_WHATSAPP'),
    };
  }
}

@Module({ controllers: [MetaController] })
export class MetaModule {}
