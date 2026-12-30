/**
 * PERF-04 — LazyImage component.
 *
 * Image with native lazy loading (`loading="lazy"`) so offscreen images are
 * not fetched until they are near the viewport. Provides a single typed
 * component for all image usage across ShopOS.
 */

import { type ImgHTMLAttributes } from 'react'

export interface LazyImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string
  alt: string
  width?: number | string
  height?: number | string
}

/**
 * LazyImage — renders an img with `loading="lazy"` and `decoding="async"`.
 */
export function LazyImage({
  src,
  alt,
  width,
  height,
  className = '',
  ...props
}: LazyImageProps) {
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className={className}
      {...props}
    />
  )
}
