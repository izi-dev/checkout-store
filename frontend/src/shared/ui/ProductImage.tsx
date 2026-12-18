import { useEffect, useRef, useState } from 'react';
import './ProductImage.css';

const CDN = 'https://images.unsplash.com/';
const WIDTHS = [320, 480, 640, 960];

/**
 * Asks the image CDN for a cropped image of the given width (square by default),
 * in WebP/AVIF when the browser supports them.
 */
export const imageUrl = (src: string, width: number, ratio = 1): string =>
  src.startsWith(CDN) ? `${src}?auto=format&fit=crop&w=${width}&h=${Math.round(width * ratio)}&q=70` : src;

export const imageSrcSet = (src: string, ratio = 1): string | undefined =>
  src.startsWith(CDN)
    ? WIDTHS.map((width) => `${imageUrl(src, width, ratio)} ${width}w`).join(', ')
    : undefined;

interface ProductImageProps {
  src: string;
  alt: string;
  /** Rendered width hint for the browser to pick the smallest good image. */
  sizes?: string;
  /** Above the fold: load now with high priority (LCP), the rest load lazily. */
  priority?: boolean;
  /** Height / width. Products are square; banners are wider. */
  ratio?: number;
  className?: string;
}

/** Image with a shimmer placeholder that fades in once decoded. Lazy by default. */
export function ProductImage({
  src,
  alt,
  sizes = '(min-width: 1200px) 25vw, (min-width: 900px) 33vw, (min-width: 480px) 50vw, 100vw',
  priority = false,
  ratio = 1,
  className = '',
}: ProductImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const ref = useRef<HTMLImageElement>(null);

  // Already in the browser cache: onLoad may have fired before React attached it.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setStatus('loaded');
  }, [src]);

  return (
    <div
      className={`product-image product-image--${status} ${className}`}
      style={{ aspectRatio: `${1 / ratio}` }}
    >
      <img
        ref={ref}
        src={imageUrl(src, 640, ratio)}
        srcSet={imageSrcSet(src, ratio)}
        sizes={sizes}
        alt={alt}
        width={640}
        height={Math.round(640 * ratio)}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
      />
    </div>
  );
}
