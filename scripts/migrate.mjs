import pg from 'pg';
import {readFile,readdir} from 'node:fs/promises';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try {
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(217174893)');
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY)');
  for (const name of (await readdir(new URL('../migrations/',import.meta.url))).sort()) {
    if (!name.endsWith('.sql')) continue;
    const result=await db.query('SELECT 1 FROM schema_migrations WHERE filename = $1',[name]);
    if (result.rowCount) continue;
    await db.query(await readFile(new URL('../migrations/'+name,import.meta.url),'utf8'));
    await db.query('INSERT INTO schema_migrations (filename) VALUES ($1)',[name]);
    console.log('Applied '+name);
  }
  await db.query('COMMIT');
} catch(error) {
  await db.query('ROLLBACK');
  throw error;
} finally { await db.end(); }
