import 'reflect-metadata';
import { DataSource } from 'typeorm';
import type { MigrationInterface } from 'typeorm';
import { ENTITIES } from './entities/index.ts';
import { MIGRATIONS } from './migrations/index.ts';
import { SnakeNamingStrategy } from './naming.ts';

type Migration = new () => MigrationInterface;

/**
 * The database of the shop. The tables are never created from the entities (synchronize is off):
 * every change of the schema is a migration, run in order.
 */
export function createDataSource(url: string, migrations: Migration[] = MIGRATIONS): DataSource {
  return new DataSource({
    type: 'postgres',
    url,
    entities: ENTITIES,
    migrations,
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
  });
}
