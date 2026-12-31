import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite, type Transaction } from '@electric-sql/pglite'

const root = join(process.cwd(), 'supabase')
const readSql = (path: string) => readFileSync(join(root, path), 'utf8')

/** Isolated, in-memory fixture. There is deliberately no connection URL option. */
export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite()
  try {
    await db.exec(readSql('tests/bootstrap.sql'))
    const versions = new Set<string>()
    const files = readdirSync(join(root, 'migrations')).filter(name => name.endsWith('.sql')).sort()
    for (const name of files) {
      const version = /^(\d{14})_.+\.sql$/.exec(name)?.[1]
      if (!version || versions.has(version)) throw new Error(`Invalid or duplicate migration: ${name}`)
      versions.add(version)
      await db.exec(readSql(join('migrations', name)))
    }
    await db.exec(readSql('seed.sql'))
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}

/** Run one parameterized request. Never leak a simulated JWT or role to the next request. */
export async function queryAsUser<T = Record<string, unknown>>(
  db: PGlite | Transaction,
  userId: string | null,
  sql: string,
  params: unknown[] = [],
  aal: 'aal1' | 'aal2' = 'aal1',
): Promise<T[]> {
  if ('transaction' in db) {
    return db.transaction(tx => queryAsUser<T>(tx, userId, sql, params, aal))
  }
  return withTestIdentity(db, userId, async () => (await db.query<T>(sql, params)).rows, aal)
}

/** Service adapters can issue multiple queries as a single isolated test identity. */
export async function withTestIdentity<T>(
  db: Transaction,
  userId: string | null,
  run: () => Promise<T>,
  aal: 'aal1' | 'aal2' = 'aal1',
): Promise<T> {
  await db.exec('SAVEPOINT request_identity')
  try {
    const { rows: [previous] } = await db.query<{ role: string, sub: string, claims: string }>(`
      SELECT current_setting('role') AS role,
             coalesce(current_setting('request.jwt.claim.sub', true), '') AS sub,
             coalesce(current_setting('request.jwt.claims', true), '') AS claims
    `)
    await db.exec(userId === null ? 'SET LOCAL ROLE anon' : 'SET LOCAL ROLE authenticated')
    const claims = userId === null ? { role: 'anon' } : { role: 'authenticated', sub: userId, aal,
      amr: aal === 'aal2' ? [{ method: 'totp', timestamp: Math.floor(Date.now()/1000) }] : [] }
    await db.query(`
      SELECT set_config('request.jwt.claim.sub', $1, true),
             set_config('request.jwt.claims', $2, true)
    `, [userId ?? '', JSON.stringify(claims)])
    const result = await run()
    await db.query(`
      SELECT set_config('role', $1, true),
             set_config('request.jwt.claim.sub', $2, true),
             set_config('request.jwt.claims', $3, true)
    `, [previous.role, previous.sub, previous.claims])
    await db.exec('RELEASE SAVEPOINT request_identity')
    return result
  } catch (error) {
    await db.exec('ROLLBACK TO SAVEPOINT request_identity; RELEASE SAVEPOINT request_identity')
    throw error
  }
}
