import { readFile } from 'node:fs/promises';
import pg from 'pg';

export type Db = pg.Pool;

export const connect = (connectionString: string): Db => new pg.Pool({ connectionString });

/** Create the tables the first time. There is one version of the schema, so no migrations yet. */
export async function createSchema(db: Db): Promise<void> {
  const schema = await readFile(new URL('schema.sql', import.meta.url), 'utf8');
  await transaction(db, async (client) => {
    // Several servers may start at once: the others wait here and then find the tables.
    await client.query('SELECT pg_advisory_xact_lock(1)');
    const { rows } = await client.query("SELECT to_regclass('bookings') AS found");
    if (!rows[0].found) await client.query(schema);
  });
}

export async function transaction<T>(
  db: Db,
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
