import 'dotenv/config';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from './typeorm.options';

/** Used by the TypeORM CLI (migrations) and the seed script. */
export default new DataSource(buildTypeOrmOptions(process.env));
