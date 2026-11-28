import { createClient } from 'redis';

/** Opens the connection. The tests use another database of the same server, so they never touch the shop's. */
export async function createCache(url: string, database = 0) {
  const client = createClient({ url, database });
  // A lost connection shows on the command that needed it; without a listener the process would stop.
  client.on('error', () => {});
  await client.connect();
  return client;
}

/** The connection to Redis, where the sessions and the product cache live. */
export type Cache = Awaited<ReturnType<typeof createCache>>;
