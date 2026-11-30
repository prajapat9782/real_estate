import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SavedProperty } from '../saved/saved-property.entity';
import { SearchModule } from '../search/search.module';
import { Property } from './entities/property.entity';
import { PropertyImage } from './entities/property-image.entity';
import { PropertyView } from './entities/property-view.entity';
import { PropertiesController, SearchAlertsController } from './properties.controller';
import { PropertiesService } from './properties.service';

@Module({
  imports: [TypeOrmModule.forFeature([Property, PropertyImage, PropertyView, SavedProperty]), SearchModule],
  controllers: [PropertiesController, SearchAlertsController],
  providers: [PropertiesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
