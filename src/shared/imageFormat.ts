/**
 * PERF-06 — WebP/AVIF image format detection.
 *
 * Detects browser support for WebP and AVIF image formats so the app can
 * serve optimized images where supported and fall back to JPEG/PNG otherwise.
 */

let webpSupport: boolean | null = null
let avifSupport: boolean | null = null

/**
 * Detect WebP support by attempting to decode a WebP data URL to canvas.
 * Returns false in non-browser environments.
 */
export function isWebPSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  if (webpSupport !== null) return webpSupport

  const canvas = document.createElement('canvas')
  if (canvas.getContext == null) {
    webpSupport = false
    return false
  }
  const dataUrl =
    'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAz0AAA=='
  const result = canvas.toDataURL(dataUrl)
  webpSupport = typeof result === 'string' && result.indexOf('data:image/webp') === 0
  return webpSupport
}

/**
 * Detect AVIF support similarly.
 */
export function isAVIFSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  if (avifSupport !== null) return avifSupport

  const canvas = document.createElement('canvas')
  if (canvas.getContext == null) {
    avifSupport = false
    return false
  }
  const dataUrl =
    'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZ1AAABAAAAEwAAA='
  const result = canvas.toDataURL(dataUrl)
  avifSupport = typeof result === 'string' && result.indexOf('data:image/avif') === 0
  return avifSupport
}

/**
 * Get the best supported image format for a given list of candidates.
 * Returns the first supported format, or 'jpeg' as fallback.
 */
export function bestImageFormat(candidates: ('webp' | 'avif' | 'jpeg' | 'png')[]): 'webp' | 'avif' | 'jpeg' | 'png' {
  for (const format of candidates) {
    if (format === 'webp' && isWebPSupported()) return 'webp'
    if (format === 'avif' && isAVIFSupported()) return 'avif'
    if (format === 'jpeg' || format === 'png') return format
  }
  return 'jpeg'
}
