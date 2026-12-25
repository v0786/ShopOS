#!/usr/bin/env node
/**
 * PERF-03 — Brotli compression of built static assets.
 *
 * Compresses the Vite production build output (`dist/`) with Brotli so a
 * CDN or origin that supports content negotiation can serve `.br` variants.
 * Original files are preserved; `.br` files are written alongside them.
 * This supplements (does not replace) managed compression provided by the
 * hosting platform (Vercel/Supabase).
 *
 * Usage: node scripts/brotli-compress.js [distDir]
 */

import { createBrotliCompress } from 'node:zlib'
import { createReadStream, createWriteStream, promises as fs } from 'node:fs'
import { join } from 'node:path'
import { pipeline } from 'node:stream'
import { promisify } from 'node:util'

const streamPipeline = promisify(pipeline)

async function compressFile(filePath) {
  const brPath = filePath + '.br'
  await streamPipeline(
    createReadStream(filePath),
    createBrotliCompress(),
    createWriteStream(brPath),
  )
}

async function main() {
  const distDir = process.argv[2] ?? 'dist'
  const entries = await fs.readdir(distDir, { recursive: true })
  let count = 0
  for (const rel of entries) {
    const full = join(distDir, rel)
    const stat = await fs.stat(full)
    if (!stat.isFile()) continue
    // Only compress text-based assets that benefit from Brotli.
    if (!/\.(js|mjs|css|html|json|svg|txt|woff2?)$/.test(rel)) continue
    // Skip if a .br already exists (idempotent re-runs).
    try {
      await fs.stat(full + '.br')
      continue
    } catch {
      // not present, compress
    }
    await compressFile(full)
    count += 1
  }
  console.log(`Brotli compression: ${count} files compressed in ${distDir}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
