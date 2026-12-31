import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { portalServer } from './server.mjs'

// The repository's full Vitest run also discovers *.test.mjs.
const { test } = process.env.VITEST ? await import('vitest') : await import('node:test')
const ownerId = '00000000-0000-0000-0000-000000000009'
const project = 'https://synthetic.supabase.co'
const origin = 'https://admin.example.org'
const config = {
  url: project, key: 'sb_publishable_syntheticTestOnly',
  adminDomain: 'admin.example.org', shopDomain: 'shop.example.org',
  company: 'Example Company', brand: 'Example', name: 'Owner',
  businessEmail: 'office@example.org', supportEmail: 'support@example.org',
  mobile: '+919876543210', phone: '+919876543210', address: 'Test address',
  currency: 'INR', language: 'en', timezone: 'Asia/Kolkata', integrations: ['SMTP'],
}

function session(age = 0, method = 'totp') {
  const amr = [{ method, timestamp: Math.floor(Date.now() / 1000) - age }]
  return 'synthetic.' + Buffer.from(JSON.stringify({ amr })).toString('base64url') + '.test'
}

// Exercise the actual Supabase client, replacing only the external HTTP transport.
// Local requests still reach the real Node server and a fresh on-disk SQLite store.
async function fixture(run) {
  const dir = mkdtempSync(join(tmpdir(), 'shopos-portal-'))
  const credential = randomBytes(32).toString('hex')
  const env = {
    PORTAL_PROJECT: project, PORTAL_OWNER_ID: ownerId, PORTAL_SETUP_TOKEN: credential,
    PORTAL_ORIGIN: origin, PORTAL_DOMAINS: [config.adminDomain, config.shopDomain].join(','),
    PORTAL_STATE: join(dir, 'installation.sqlite'), PORTAL_SMTP_REF: 'private-ref',
  }
  const auth = { id: ownerId, confirmed: true, role: 'founder', version: 1 }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    const target = new URL(url)
    assert.equal(target.origin, project)
    if (target.pathname === '/rest/v1/rpc/portal_compatibility') return Response.json(auth.version)
    assert.match(new Headers(init.headers).get('authorization'), /^Bearer synthetic\./)
    if (target.pathname === '/auth/v1/user') {
      return Response.json({ id: auth.id, email_confirmed_at: auth.confirmed ? new Date().toISOString() : null })
    }
    assert.equal(target.pathname, '/rest/v1/rpc/portal_role')
    return Response.json(auth.role)
  }
  let server
  async function start() {
    if (server) await new Promise(done => server.close(done))
    server = portalServer(env)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
  }
  async function request(path, body = {}, { cookie, token, headers, status = 200 } = {}) {
    const response = await originalFetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: 'POST',
      headers: {
        Origin: origin, 'Content-Type': 'application/json',
        ...(cookie && { Cookie: cookie }), ...(token && { Authorization: 'Bearer ' + token }), ...headers,
      },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    assert.equal(response.status, status, path + ': ' + JSON.stringify(result))
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.ok(!JSON.stringify(result).includes(credential))
    assert.ok(!JSON.stringify(result).includes(env.PORTAL_SMTP_REF))
    return { result, setCookie: response.headers.get('set-cookie') }
  }
  async function unlock() {
    const { setCookie } = await request('unlock', { credential })
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api']) assert.ok(setCookie.includes(flag))
    return setCookie.split(';')[0]
  }
  try {
    await start()
    await run({ request, restart: start, unlock, credential, auth })
  } finally {
    globalThis.fetch = originalFetch
    if (server) await new Promise(done => server.close(done))
    rmSync(dir, { force: true, recursive: true })
  }
}

test('setup rejects cross-origin, wrong content type, missing credentials and replay', () =>
  fixture(async ({ request, credential, unlock }) => {
    assert.deepEqual((await request('status')).result, { installed: false, ready: true })
    for (const headers of [{ Origin: 'https://other.example.org' }, { 'Content-Type': 'text/plain' }]) {
      await request('unlock', { credential }, { headers, status: 403 })
    }
    await request('unlock', { credential: 'wrong' }, { status: 403 })
    await request('draft', { config, step: 3 }, { status: 403 })
    await request('finish', { config }, { token: session(), status: 403 })
    await unlock()
    await request('unlock', { credential }, { status: 403 })
  }))

test('only the setup session sees the resumable draft, including after a server restart', () =>
  fixture(async ({ request, restart, unlock }) => {
    const cookie = await unlock()
    await request('draft', { config, step: 8 }, { cookie, status: 400 })
    await request('draft', { config, step: 4 }, { cookie })
    await restart()
    assert.equal((await request('status')).result.draft, undefined)
    const { draft } = (await request('status', {}, { cookie })).result
    assert.equal(draft.step, 4)
    assert.equal(draft.config.company, config.company)
    assert.deepEqual(draft.available, ['SMTP'])
  }))

test('installation requires compatible schema, public key, verified owner, founder role and fresh TOTP', () =>
  fixture(async ({ request, unlock, auth }) => {
    const cookie = await unlock()
    const finish = (status, token = session(), override = {}) =>
      request('finish', { config: { ...config, ...override } }, { cookie, token, status })
    await finish(400, session(), { url: 'https://unapproved.supabase.co' })
    await finish(400, session(), { key: 'sb_secret_syntheticTestOnly' })
    auth.version = 0
    await finish(422)
    auth.version = 1
    auth.id = '00000000-0000-0000-0000-000000000001'
    await finish(403)
    auth.id = ownerId
    auth.confirmed = false
    await finish(403)
    auth.confirmed = true
    auth.role = 'support'
    await finish(403)
    auth.role = 'founder'
    await finish(403, session(360))
    await finish(403, session(0, 'password'))
    assert.equal((await request('status')).result.installed, false)
    await finish(200, session(0,'mfa/totp'))
  }))

test('completion closes setup persistently and owner settings enforce revision, freshness and safe disclosure', () =>
  fixture(async ({ request, unlock, restart, credential, auth }) => {
    const cookie = await unlock()
    const token = session()
    await request('finish', { config }, { cookie, token })
    await restart()
    await request('unlock', { credential }, { status: 410 })
    await request('finish', { config }, { cookie, token, status: 410 })
    await request('draft', { config, step: 1 }, { cookie, status: 410 })
    const publicView = (await request('status', {}, { cookie })).result
    assert.equal(publicView.installed, true)
    assert.equal(publicView.brand, config.brand)
    for (const field of ['config', 'history', 'draft', 'address', 'mobile', 'businessEmail']) {
      assert.equal(publicView[field], undefined)
    }
    await request('settings', {}, { cookie, status: 403 })
    auth.role = null
    await request('settings', {}, { token, status: 403 })
    auth.role = 'founder'
    const current = (await request('settings', {}, { token })).result
    const update = { config: { ...config, brand: 'Changed' }, revision: current.history.length }
    await request('update', update, { token: session(360), status: 403 })
    await request('update', update, { token })
    await request('update', update, { token, status: 409 })
    const saved = (await request('settings', {}, { token })).result
    assert.equal(saved.config.brand, 'Changed')
    assert.deepEqual(saved.history.at(-1).fields, ['brand'])
    assert.equal(saved.history.at(-1).actor, ownerId)
    assert.equal(saved.history.at(-1).previous, undefined)
    await request('previous', { revision: 1 }, { status: 403 })
    const old = (await request('previous', { revision: 1 }, { token })).result
    assert.equal(old.brand, config.brand)
    assert.equal((await request('status')).result.brand, 'Changed')
    await request('update', { config: old, revision: saved.history.length }, { token })
    assert.equal((await request('status')).result.brand, config.brand)
  }))
