import { useCallback, useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { FeedPost } from '@/features/feed/types/feed.types';
import FeedPostCard from '@/features/feed/components/FeedPostCard';

interface FeedPostListProps {
  posts: FeedPost[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: boolean;
  onLoadMore: () => Promise<void>;
}

function FeedPostList({
  posts,
  hasMore,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
}: FeedPostListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  // TanStack Virtual exposes a mutable instance that React Compiler must not memoize.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: posts.length + (hasMore && !loadMoreError ? 1 : 0),
    getScrollElement: () => {
      const scrollContainer = listRef.current?.closest('main');
      return scrollContainer instanceof HTMLElement ? scrollContainer : null;
    },
    initialRect: { width: 576, height: 800 },
    estimateSize: (index) => (index === posts.length ? 48 : 420),
    measureElement: (element) => {
      const measuredHeight = element.getBoundingClientRect().height;
      if (measuredHeight > 0) {
        return measuredHeight;
      }

      return Number(element.getAttribute('data-index')) === posts.length
        ? 48
        : 420;
    },
    getItemKey: (index) => posts[index]?.id ?? 'load-more-sentinel',
    overscan: 5,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const setSentinelRef = useCallback((element: HTMLDivElement | null) => {
    setSentinel(element);
  }, []);

  useEffect(() => {
    const scrollContainer = listRef.current?.closest('main');
    if (
      !sentinel ||
      !hasMore ||
      isLoadingMore ||
      loadMoreError ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          void onLoadMore();
        }
      },
      {
        root: scrollContainer instanceof HTMLElement ? scrollContainer : null,
        rootMargin: '600px 0px',
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, loadMoreError, onLoadMore, sentinel]);

  return (
    <div>
      <div
        ref={listRef}
        className="relative w-full"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualItems.map((virtualItem) => {
          const isSentinel = virtualItem.index >= posts.length;
          const post = posts[virtualItem.index];

          return (
            <div
              key={virtualItem.key}
              ref={(element) => {
                virtualizer.measureElement(element);
                if (isSentinel) {
                  setSentinelRef(element);
                }
              }}
              data-index={virtualItem.index}
              className="absolute left-0 top-0 w-full pb-4"
              style={{ transform: `translateY(${virtualItem.start}px)` }}
            >
              {post ? (
                <FeedPostCard post={post} />
              ) : (
                <div
                  className="flex min-h-10 items-center justify-center py-2"
                >
                  {isLoadingMore ? (
                    <p role="status" className="text-sm text-content-muted">
                      Loading more posts…
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {loadMoreError ? (
        <div
          role="alert"
          className="rounded-lg border border-(--color-border) bg-(--color-surface) p-4 text-center text-sm text-(--color-content)"
        >
          <p className="mb-3">We couldn’t load more posts.</p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void onLoadMore()}
            disabled={isLoadingMore}
          >
            Try again
          </button>
        </div>
      ) : null}

      {!hasMore && !loadMoreError ? (
        <p
          role="status"
          className="py-2 text-center text-xs text-content-muted"
        >
          You’re all caught up.
        </p>
      ) : null}
    </div>
  );
}

export default FeedPostList;
