import { useEffect, useRef, useState } from 'react';

/** How far before the end of the list the next page starts loading. */
export const PRELOAD_MARGIN = '800px 0px';

/**
 * Calls onLoadMore when the returned sentinel element gets near the viewport.
 * Does nothing while disabled (no more pages, or a page already loading).
 */
export const useInfiniteScroll = (onLoadMore: () => void, enabled: boolean) => {
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);
  const latest = useRef(onLoadMore);

  useEffect(() => {
    latest.current = onLoadMore;
  });

  useEffect(() => {
    if (!enabled || !sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) latest.current();
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, sentinel]);

  return setSentinel;
};
