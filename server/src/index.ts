import { createApp } from './app.ts';
import { createCache } from './cache.ts';
import { today } from './clock.ts';
import { databaseUrl, port, redisUrl } from './config.ts';
import { isInitialized, openDatabase, resetDatabase } from './db.ts';

const dataSource = await openDatabase(databaseUrl());
const cache = await createCache(redisUrl());
// The first start on a new database: create the tables and the sample shop.
if (!(await isInitialized(dataSource))) {
  await resetDatabase(dataSource, today(), cache);
}

createApp({ dataSource, cache }).listen(port, '0.0.0.0', () => {
  console.log(`CartWorks API on http://localhost:${port}`);
});
